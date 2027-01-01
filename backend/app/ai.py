"""AI provider layer.

The service talks to OpenAI-compatible chat-completions endpoints, so Groq is the
default and OpenAI / OpenRouter / Gemini's OpenAI-compatible endpoint / a local
gateway can be configured with environment variables only.

Providers
---------
``groq`` (default)  https://api.groq.com/openai/v1  (model: openai/gpt-oss-20b)
``openai``          OPENAI_BASE_URL / OPENAI_MODEL
``openrouter``      OPENAI_BASE_URL / OPENAI_MODEL (OPENAI_API_KEY = OpenRouter key)
``gemini``          OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
``fake``            deterministic offline double for tests — never the default

Security rules enforced here:
* the API key is read from the environment, sent only in the ``Authorization``
  header of the outbound request and never logged or returned;
* no request or response body is logged (only provider, model, status, error code);
* the timeout and the retry budget are bounded — a failing provider never hangs
  the request and never retries forever.
"""

from __future__ import annotations

import json
import logging
import re
import time
from dataclasses import dataclass
from typing import Any, Protocol

import httpx

from . import errors
from .config import Settings
from .text import parse_number
from .prompts import COMPOSE_SCHEMA, COMPOSE_SCHEMA_NAME, PLAN_SCHEMA, PLAN_SCHEMA_NAME

logger = logging.getLogger("melkino.ai")

RETRYABLE_STATUS = {408, 409, 425, 429, 500, 502, 503, 504, 529}
MAX_BACKOFF_SECONDS = 2.0


@dataclass(frozen=True)
class Completion:
    text: str
    provider: str
    model: str


class Provider(Protocol):
    name: str
    model: str
    supports_json_schema: bool

    def complete(
        self,
        messages: list[dict],
        *,
        schema: dict | None = None,
        schema_name: str = "",
        json_object: bool = False,
        temperature: float = 0.2,
        max_tokens: int = 900,
        timeout: float = 40.0,
        max_retries: int = 1,
    ) -> Completion:
        ...


def _error_code_from_body(text: str) -> str:
    """Extract only the machine-readable error code/type (never the message text)."""
    try:
        payload = json.loads(text)
    except Exception:
        return ""
    error = payload.get("error") if isinstance(payload, dict) else None
    if isinstance(error, dict):
        return str(error.get("code") or error.get("type") or "")
    if isinstance(error, str):
        return error[:40]
    return ""


class OpenAICompatibleProvider:
    """Chat-completions client for Groq / OpenAI / OpenRouter / Gemini / vLLM."""

    def __init__(
        self,
        *,
        name: str,
        base_url: str,
        api_key: str,
        model: str,
        supports_json_schema: bool = True,
        json_schema_mode: str = "auto",
        extra_options: dict[str, Any] | None = None,
    ) -> None:
        self.name = name
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.supports_json_schema = supports_json_schema
        self.json_schema_mode = json_schema_mode
        self.extra_options = extra_options or {}

    # -- helpers ------------------------------------------------------------
    def _response_format(self, schema: dict | None, schema_name: str, json_object: bool) -> dict | None:
        if self.json_schema_mode == "off":
            return None
        if schema and (self.json_schema_mode == "on" or self.supports_json_schema):
            return {
                "type": "json_schema",
                "json_schema": {"name": schema_name or "response", "strict": True, "schema": schema},
            }
        if schema or json_object:
            return {"type": "json_object"}
        return None

    def _payload(self, messages, schema, schema_name, json_object, temperature, max_tokens) -> dict:
        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": False,
        }
        response_format = self._response_format(schema, schema_name, json_object)
        if response_format:
            payload["response_format"] = response_format
        payload.update(self.extra_options)
        return payload

    def _map_http_error(self, status: int, body: str) -> errors.AIError:
        code = _error_code_from_body(body)
        if status in (401, 403):
            return errors.auth_error(detail=f"status={status} code={code}")
        if status == 404:
            return errors.unavailable(detail=f"status=404 model={self.model} code={code}")
        if status == 429:
            return errors.provider_rate_limit(detail=f"status=429 code={code}")
        if status == 408:
            return errors.timeout(detail="status=408")
        if status in (400, 422):
            # Bad request usually means the request shape is not accepted by
            # this provider/model (for example strict JSON schema unsupported).
            return errors.unavailable(detail=f"status={status} code={code}")
        return errors.unavailable(detail=f"status={status} code={code}")

    # -- public API ---------------------------------------------------------
    def complete(
        self,
        messages: list[dict],
        *,
        schema: dict | None = None,
        schema_name: str = "",
        json_object: bool = False,
        temperature: float = 0.2,
        max_tokens: int = 900,
        timeout: float = 40.0,
        max_retries: int = 1,
    ) -> Completion:
        if not self.api_key:
            raise errors.not_configured(detail=f"provider={self.name} has no API key")

        payload = self._payload(messages, schema, schema_name, json_object, temperature, max_tokens)
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "melkino-ai-service/1.0",
        }
        url = f"{self.base_url}/chat/completions"
        attempts = max(1, max_retries + 1)
        last_error: errors.AIError | None = None

        for attempt in range(attempts):
            started = time.monotonic()
            delay = 0.0
            try:
                with httpx.Client(timeout=timeout, follow_redirects=False) as client:
                    response = client.post(url, headers=headers, json=payload)
            except httpx.TimeoutException:
                last_error = errors.timeout(detail=f"provider={self.name} attempt={attempt + 1}")
                logger.warning("ai timeout provider=%s attempt=%s", self.name, attempt + 1)
            except httpx.HTTPError as error:  # connect errors, TLS, protocol…
                last_error = errors.unavailable(detail=f"provider={self.name} transport={type(error).__name__}")
                logger.warning("ai transport error provider=%s error=%s", self.name, type(error).__name__)
            else:
                elapsed = time.monotonic() - started
                if response.status_code == 200:
                    text = self._extract_text(response)
                    logger.info(
                        "ai ok provider=%s model=%s status=200 elapsed=%.2fs",
                        self.name,
                        self.model,
                        elapsed,
                    )
                    return Completion(text=text, provider=self.name, model=self.model)
                last_error = self._map_http_error(response.status_code, response.text)
                logger.warning(
                    "ai error provider=%s model=%s status=%s detail=%s",
                    self.name,
                    self.model,
                    response.status_code,
                    last_error.detail,
                )
                if response.status_code not in RETRYABLE_STATUS:
                    raise last_error
                retry_after = response.headers.get("Retry-After")
                if retry_after:
                    try:
                        delay = min(MAX_BACKOFF_SECONDS, max(0.0, float(retry_after)))
                    except ValueError:
                        delay = 0.0

            if attempt + 1 >= attempts:
                break
            time.sleep(delay or min(MAX_BACKOFF_SECONDS, 0.4 * (2**attempt)))

        raise last_error or errors.unavailable(detail="provider failed")

    @staticmethod
    def _extract_text(response: httpx.Response) -> str:
        try:
            data = response.json()
        except ValueError as error:
            raise errors.bad_response(detail="response is not JSON") from error
        choices = data.get("choices") if isinstance(data, dict) else None
        if not isinstance(choices, list) or not choices:
            raise errors.bad_response(detail="response has no choices")
        message = choices[0].get("message") if isinstance(choices[0], dict) else None
        content = message.get("content") if isinstance(message, dict) else None
        if isinstance(content, list):  # some gateways return content parts
            content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
        if not isinstance(content, str) or not content.strip():
            raise errors.bad_response(detail="empty response content")
        return content


class FakeProvider:
    """Deterministic offline provider used by the automated tests.

    It is only selected when ``AI_PROVIDER=fake`` is set explicitly. It never
    pretends to be a language model: the API response carries
    ``meta.mode = "fake"`` and the README documents it as a test double.
    """

    name = "fake"
    model = "fake-deterministic"
    supports_json_schema = False

    def complete(
        self,
        messages: list[dict],
        *,
        schema: dict | None = None,
        schema_name: str = "",
        json_object: bool = False,
        temperature: float = 0.2,
        max_tokens: int = 900,
        timeout: float = 40.0,
        max_retries: int = 1,
    ) -> Completion:
        user_text = ""
        for message in reversed(messages):
            if message.get("role") == "user":
                user_text = message.get("content", "")
                break
        if schema is COMPOSE_SCHEMA or schema_name == COMPOSE_SCHEMA_NAME:
            return Completion(text=self._compose(user_text), provider=self.name, model=self.model)
        has_previous = "## فیلترهای جستجوی قبلی" in user_text
        return Completion(text=self._plan(self._current_message(user_text), has_previous=has_previous), provider=self.name, model=self.model)

    @staticmethod
    def _current_message(user_text: str) -> str:
        """The text the user typed (the prompt wraps it in a «## پیام کاربر» block)."""
        marker = "## پیام کاربر\n"
        if marker in user_text:
            tail = user_text.split(marker, 1)[1]
            return tail.split("\n\nخروجی:", 1)[0].strip()
        return user_text.strip()

    # -- canned outputs -----------------------------------------------------
    @classmethod
    def _plan(cls, text: str, *, has_previous: bool = False) -> str:
        filters = {
            "transaction_type": "",
            "property_type": "",
            "city": "",
            "neighborhood": "",
            "min_price": 0,
            "max_price": 0,
            "min_rent": 0,
            "max_rent": 0,
            "min_area": 0,
            "max_area": 0,
            "bedrooms": 0,
            "parking": False,
            "elevator": False,
            "storage": False,
            "amenities": [],
            "status": "",
            "features": [],
        }
        plan = {
            "action": "search",
            "filters": filters,
            "merge_previous": False,
            "property_id": "",
            "suggestions": ["تغییر محدوده قیمت", "مشاهده همه نتایج"],
        }
        lowered = text.lower()

        if "چطور" in text and "آگهی" in text:
            plan.update(action="answer", suggestions=["چطور آگهی ثبت کنم؟", "راهنمای خرید ملک"])
            return json.dumps(plan, ensure_ascii=False)
        if "ملکینو چیه" in text or "ملکینو چیست" in text:
            plan.update(action="answer", suggestions=["چطور آگهی ثبت کنم؟", "آپارتمان در تهران می‌خوام"])
            return json.dumps(plan, ensure_ascii=False)
        if text.strip() in {"سلام", "درود"} or text.strip().lower() == "hello":
            plan.update(action="smalltalk", suggestions=["آپارتمان در تهران می‌خوام", "چطور آگهی ثبت کنم؟"])
            return json.dumps(plan, ensure_ascii=False)
        if "p01" in lowered or "۱۴۰۳۸۲" in text:
            plan.update(action="property", property_id="p01", suggestions=["آگهی‌های مشابه", "چطور آگهی ثبت کنم؟"])
            return json.dumps(plan, ensure_ascii=False)

        # search intents
        if "پنت" in text:
            filters.update(
                transaction_type="buy",
                property_type="apartment",
                city="tehran",
                neighborhood="نیاوران",
                max_price=10,
            )
        elif "زعفرانیه" in text:
            filters.update(
                transaction_type="buy",
                property_type="apartment",
                city="tehran",
                neighborhood="زعفرانیه",
                max_price=30,
                bedrooms=2,
                parking=True,
                elevator=True,
            )
        elif "تهران" in text:
            filters["city"] = "tehran"
            if "آپارتمان" in text or "خونه" in text or "خانه" in text:
                filters["property_type"] = "apartment"
                filters["transaction_type"] = "buy"
            if "دوخوابه" in text or "۲ خواب" in text or "2 خواب" in text:
                filters["bedrooms"] = 2
        if "پارکینگ" in text and "زعفرانیه" not in text and "پنت" not in text:
            filters["parking"] = True
        if "رهن" in text or "اجاره" in text:
            filters["transaction_type"] = "rent"
            filters["property_type"] = filters["property_type"] or "apartment"
        # follow-up filters («تا ۱۵ میلیارد», «فقط پارکینگ‌دارها», «بدون استخر»)
        price_match = re.search(r"تا\s*([0-9۰-۹]+)\s*میلیارد", text)
        if price_match:
            filters["max_price"] = int(parse_number(price_match.group(1)) or 0)
        if price_match or text.strip().startswith("فقط") or text.strip().startswith("بدون"):
            plan["merge_previous"] = has_previous
        if "پارکینگ" in text:
            filters["parking"] = True
        return json.dumps(plan, ensure_ascii=False)

    @staticmethod
    def _compose(user_text: str) -> str:
        """Canned reply that mirrors the real contract (reply/suggestions/show_results)."""
        if "نتیجه‌ای یافت نشد" in user_text or "نتایج جستجوی واقعی (خالی)" in user_text:
            reply = "در حال حاضر آگهی منطبق با این شرایط در اطلاعات موجود پیدا نکردم. می‌تونی محدوده قیمت یا محله رو تغییر بدی."
            suggestions = ["تغییر محدوده قیمت", "مشاهده همه نتایج"]
            show_results = False
        elif "اطلاعات آگهی" in user_text:
            reply = "این آگهی در اطلاعات ملکینو موجود است؛ مشخصات کامل آن در کارت و صفحه آگهی نمایش داده شده است."
            suggestions = ["آگهی‌های مشابه", "چطور آگهی ثبت کنم؟"]
            show_results = True
        elif "id=" in user_text:
            reply = "بر اساس اطلاعات موجود در ملکینو، آگهی‌هایی با این شرایط پیدا شد. برای دیدن جزئیات هر آگهی روی کارت آن بزن."
            suggestions = ["تغییر محدوده قیمت", "مشاهده همه نتایج"]
            show_results = True
        else:
            reply = (
                "برای ثبت آگهی در ملکینو اول وارد حساب کاربری شو و بعد از دکمه «ثبت آگهی رایگان» در بالای صفحه استفاده کن. "
                "فرم ثبت آگهی شش مرحله دارد: نوع معامله، اطلاعات ملک، مشخصات و امکانات، تصاویر و موقعیت، اطلاعات تماس و پیش‌نمایش. "
                "در پایان، پیش‌نمایش آگهی را می‌بینی و بعد از تأیید، درخواستت در حالت آزمایشی ثبت می‌شود."
            )
            suggestions = ["چطور آگهی ثبت کنم؟", "ملکینو چیه؟"]
            show_results = False
        return json.dumps({"reply": reply, "suggestions": suggestions, "show_results": show_results}, ensure_ascii=False)


def build_provider(settings: Settings) -> Provider:
    """Create the provider selected by ``AI_PROVIDER`` (raises on unknown names)."""
    config = settings.provider_config()
    if config["name"] == "fake":
        return FakeProvider()
    extra: dict[str, Any] = {}
    if settings.reasoning_effort:
        extra["reasoning_effort"] = settings.reasoning_effort
    return OpenAICompatibleProvider(
        name=config["name"],
        base_url=config["base_url"],
        api_key=config["api_key"],
        model=config["model"],
        supports_json_schema=config["supports_json_schema"],
        json_schema_mode=settings.json_schema_mode,
        extra_options=extra,
    )


def parse_json_object(text: str, *, what: str = "response") -> dict:
    """Parse a model JSON object, tolerating code fences and stray prose."""
    raw = (text or "").strip()
    if raw.startswith("```"):
        lines = raw.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        raw = "\n".join(lines).strip()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start == -1 or end <= start:
            raise errors.bad_response(detail=f"{what}: no JSON object in model output")
        try:
            data = json.loads(raw[start : end + 1])
        except json.JSONDecodeError as error:
            raise errors.bad_response(detail=f"{what}: invalid JSON ({error.msg})") from error
    if not isinstance(data, dict):
        raise errors.bad_response(detail=f"{what}: JSON is not an object")
    return data