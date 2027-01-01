"""Chat orchestration: plan → deterministic search → compose.

The model never touches the data. It produces a strict-JSON *plan*; this module
validates it, runs the deterministic search against the real dataset, and only
then asks the model to phrase the answer from the real results. Every Persian
string that can reach the browser is either produced by the model from that
context or by the deterministic fallbacks below.
"""

from __future__ import annotations

import json
import logging
import re
import time
import uuid
from dataclasses import dataclass, field

from . import errors, listings
from .ai import Completion, Provider, parse_json_object
from .config import Settings
from .knowledge import KnowledgeBase
from .prompts import (
    COMPOSE_SCHEMA,
    COMPOSE_SCHEMA_NAME,
    PLAN_SCHEMA,
    PLAN_SCHEMA_NAME,
    build_compose_messages,
    build_plan_messages,
)
from .text import scrub_personal_data, to_persian_digits

logger = logging.getLogger("melkino.chat")

NO_MATCH_MESSAGE = "در حال حاضر آگهی منطبق با این شرایط در اطلاعات موجود پیدا نکردم. می‌تونی محدوده قیمت یا محله رو تغییر بدی."
ACTIONS = {"search", "answer", "property", "clarify", "smalltalk"}
MAX_SUGGESTIONS = 3
MAX_SUGGESTION_CHARS = 40
CONVERSATION_TTL_SECONDS = 3600
MAX_CONVERSATIONS = 500
MAX_LISTING_ID_CHARS = 32


@dataclass
class ChatRequest:
    message: str = ""
    conversation_id: str = ""
    history: list[dict] = field(default_factory=list)
    previous_filters: dict | None = None


@dataclass
class ConversationState:
    filters: dict = field(default_factory=dict)
    updated_at: float = field(default_factory=time.time)


def _clean_suggestions(raw) -> list[str]:
    out: list[str] = []
    if not isinstance(raw, list):
        return out
    for item in raw:
        if not isinstance(item, str):
            continue
        value = re.sub(r"\s+", " ", item).strip()[:MAX_SUGGESTION_CHARS]
        if value and value not in out:
            out.append(value)
        if len(out) >= MAX_SUGGESTIONS:
            break
    return out


def _clean_history(history, settings: Settings) -> list[dict]:
    """Keep only the last few messages, scrub personal data, drop anything odd."""
    cleaned: list[dict] = []
    total_chars = 0
    for item in list(history or [])[-settings.max_history_messages :]:
        if not isinstance(item, dict):
            continue
        role = item.get("role")
        if role not in {"user", "assistant"}:
            continue
        content = scrub_personal_data(str(item.get("content") or ""))[: settings.max_message_chars].strip()
        if not content:
            continue
        if total_chars + len(content) > settings.max_history_chars:
            break
        total_chars += len(content)
        cleaned.append({"role": role, "content": content})
    return cleaned


class ChatService:
    def __init__(self, settings: Settings, dataset: listings.Dataset, knowledge: KnowledgeBase, provider: Provider) -> None:
        self.settings = settings
        self.dataset = dataset
        self.knowledge = knowledge
        self.provider = provider
        self._conversations: dict[str, ConversationState] = {}

    # -- helpers ------------------------------------------------------------
    @property
    def mode(self) -> str:
        return "fake" if self.provider.name == "fake" else "live"

    def _conversation(self, conversation_id: str) -> ConversationState:
        self._prune()
        state = self._conversations.get(conversation_id)
        if state is None:
            state = ConversationState()
            self._conversations[conversation_id] = state
        return state

    def _prune(self) -> None:
        now = time.time()
        if len(self._conversations) < MAX_CONVERSATIONS:
            expired = [key for key, state in self._conversations.items() if now - state.updated_at > CONVERSATION_TTL_SECONDS]
            for key in expired:
                self._conversations.pop(key, None)
            return
        for key in sorted(self._conversations, key=lambda k: self._conversations[k].updated_at)[: len(self._conversations) - MAX_CONVERSATIONS]:
            self._conversations.pop(key, None)

    def _complete(self, messages: list[dict], *, schema: dict, schema_name: str) -> Completion:
        return self.provider.complete(
            messages,
            schema=schema,
            schema_name=schema_name,
            temperature=self.settings.temperature,
            max_tokens=self.settings.max_tokens,
            timeout=self.settings.timeout_seconds,
            max_retries=self.settings.max_retries,
        )

    # -- entry point --------------------------------------------------------
    def handle(self, request: ChatRequest) -> dict:
        message = (request.message or "").strip()
        if not message:
            raise errors.ValidationErrorAI("پیامی ارسال نشده است. لطفاً سؤالتان را بنویسید.")
        if len(message) > self.settings.max_message_chars:
            raise errors.ValidationErrorAI(
                f"پیام شما بیش از حد طولانی است (حداکثر {to_persian_digits(self.settings.max_message_chars)} نویسه). لطفاً کوتاه‌تر بنویسید."
            )

        conversation_id = self._conversation_id(request.conversation_id)
        history = _clean_history(request.history, self.settings)
        conversation = self._conversation(conversation_id)

        previous = listings.parse_filters(request.previous_filters) if request.previous_filters else listings.parse_filters(conversation.filters or None)

        # --- knowledge retrieval (site facts for the system prompt) ---------
        query = " ".join([message] + [item["content"] for item in history[-2:]])
        sections = self.knowledge.retrieve(query, k=self.settings.knowledge_top_k)
        knowledge_context = "\n\n".join(section.as_prompt() for section in sections)

        # --- plan: the model only decides what to search ---------------------
        plan_messages = build_plan_messages(
            user_message=scrub_personal_data(message),
            history=history,
            knowledge_context=knowledge_context,
            dataset=self.dataset,
            previous_filters=previous.to_dict() if not previous.is_empty() else None,
        )
        plan_completion = self._complete(plan_messages, schema=PLAN_SCHEMA, schema_name=PLAN_SCHEMA_NAME)
        plan = self._parse_plan(plan_completion.text)
        action = plan["action"]

        # --- deterministic execution ----------------------------------------
        results: list[dict] = []
        total = 0
        filters = plan["filters"]
        listing = None
        if action == "search":
            merged = listings.merge_filters(previous, filters) if plan["merge_previous"] else filters
            filters = merged
            all_results = listings.search(self.dataset, filters, sort="relevant", limit=None)
            total = len(all_results)
            results = all_results[: self.settings.max_results]
        elif action == "property":
            listing = self.dataset.get(plan["property_id"])

        search_payload = None
        if action == "search":
            search_payload = {
                "filters": filters.to_dict(),
                "total": total,
                "results": [listings.card(item) for item in results],
                "search_url": listings.search_url(filters),
            }

        results_context = self._results_context(action, results, total, listing, plan)
        compose_messages = build_compose_messages(
            user_message=scrub_personal_data(message),
            history=history,
            knowledge_context=knowledge_context,
            plan={"action": action, "filters": filters.to_dict() if action == "search" else None, "property_id": plan["property_id"]},
            results_context=results_context,
        )

        # --- compose: the model phrases the answer from the real data -------
        fallback_used = False
        try:
            compose_completion = self._complete(compose_messages, schema=COMPOSE_SCHEMA, schema_name=COMPOSE_SCHEMA_NAME)
            composed = parse_json_object(compose_completion.text, what="compose")
            reply = str(composed.get("reply") or "").strip()
            if not reply:
                raise errors.bad_response(detail="compose: empty reply")
            suggestions = _clean_suggestions(composed.get("suggestions"))
            show_results = bool(composed.get("show_results"))
        except errors.AIError as error:
            logger.warning("compose failed, using deterministic fallback: %s", error.code)
            fallback_used = True
            reply, suggestions, show_results = self._fallback(action, results, total, listing)

        if action == "search" and total == 0:
            show_results = False
            reply = reply or NO_MATCH_MESSAGE
        if action == "search" and total == 0 and reply.strip() == "":
            reply = NO_MATCH_MESSAGE

        # --- store the search context for follow-up questions ---------------
        conversation.filters = filters.to_dict() if action == "search" else conversation.filters
        conversation.updated_at = time.time()

        payload: dict = {
            "conversation_id": conversation_id,
            "action": action,
            "reply": reply,
            "suggestions": suggestions,
            "search": search_payload,
            "property": listings.card(listing) if listing else None,
            "meta": {
                "provider": self.provider.name,
                "model": self.provider.model,
                "mode": self.mode,
                "knowledge_sections": [section.title for section in sections],
                "fallback_reply": fallback_used,
            },
        }
        if action == "property" and listing is not None:
            payload["property"] = listings.card(listing)
        return payload

    # -- parsing ------------------------------------------------------------
    def _parse_plan(self, text: str) -> dict:
        raw = parse_json_object(text, what="plan")
        action = raw.get("action")
        if action not in ACTIONS:
            raise errors.bad_response(detail=f"plan: unknown action {action!r}")
        raw_filters = raw.get("filters")
        if not isinstance(raw_filters, dict):
            raise errors.bad_response(detail="plan: filters is not an object")
        filters = listings.parse_filters(raw_filters)
        merge_previous = raw.get("merge_previous") is True
        property_id = raw.get("property_id")
        property_id = property_id.strip()[:MAX_LISTING_ID_CHARS] if isinstance(property_id, str) else ""
        suggestions = _clean_suggestions(raw.get("suggestions"))
        return {
            "action": action,
            "filters": filters,
            "merge_previous": merge_previous,
            "property_id": property_id,
            "suggestions": suggestions,
        }

    @staticmethod
    def _conversation_id(value: str) -> str:
        if isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_-]{8,64}", value):
            return value
        return uuid.uuid4().hex

    # -- context + fallback -------------------------------------------------
    @staticmethod
    def _results_context(action: str, results: list[dict], total: int, listing: dict | None, plan: dict) -> str:
        if action == "search":
            if not results:
                return "## نتایج جستجوی واقعی (خالی)\nنتیجه‌ای یافت نشد"
            lines = "\n".join(listings.prompt_line(item) for item in results)
            more = "" if total <= len(results) else f"\n(در مجموع {to_persian_digits(total)} آگهی موجود است؛ همین‌ها برای این گفتگو انتخاب شده‌اند.)"
            return "## نتایج جستجوی واقعی\n" + lines + more
        if action == "property":
            if listing is None:
                return f"## اطلاعات آگهی\nآگهی با شناسه «{plan['property_id']}» در اطلاعات موجود نیست"
            return "## اطلاعات آگهی\n" + json.dumps(listings.property_payload(listing), ensure_ascii=False)
        if action == "answer":
            return "## دانش وبسایت\nاز بخش‌های دانش وبسایت که در پیام سیستمی آمده استفاده کن."
        return "—"

    @staticmethod
    def _fallback(action: str, results: list[dict], total: int, listing: dict | None) -> tuple[str, list[str], bool]:
        if action == "search":
            if total == 0:
                return NO_MATCH_MESSAGE, ["تغییر محدوده قیمت", "مشاهده همه نتایج"], False
            reply = f"بر اساس اطلاعات موجود در ملکینو، {to_persian_digits(total)} آگهی با این شرایط پیدا شد"
            if total > len(results):
                reply += f"؛ {to_persian_digits(len(results))} آگهی اول در این گفتگو نمایش داده شده است"
            reply += ". برای دیدن جزئیات هر آگهی روی کارت آن بزن."
            return reply, ["تغییر محدوده قیمت", "مشاهده همه نتایج"], True
        if action == "property" and listing is not None:
            reply = f"«{listing.get('title')}» — {listings.price_text(listing)}، {listings.area_text(listing)}، {listings.bedrooms_text(listing)} در {listing.get('cityLabel')}، {listing.get('neighborhood')}."
            return reply, ["آگهی‌های مشابه", "چطور آگهی ثبت کنم؟"], True
        if action == "property":
            return "آگهی با این مشخصات در اطلاعات موجود پیدا نشد. می‌تونی کد آگهی یا عنوان دقیق‌تری بگی.", ["جستجوی آگهی"], False
        if action == "answer":
            return (
                "پاسخ دقیق آماده نشد. می‌توانی از بخش‌های راهنمای سایت استفاده کنی: «ثبت آگهی رایگان» در بالای صفحه، "
                "«جستجوی ملک» و صفحه هر آگهی. لطفاً دوباره تلاش کن.",
                ["چطور آگهی ثبت کنم؟", "آپارتمان در تهران می‌خوام"],
                False,
            )
        return "در خدمتم؛ درباره ملکینو یا آگهی‌های موجود بپرس.", ["آپارتمان در تهران می‌خوام", "چطور آگهی ثبت کنم؟"], False