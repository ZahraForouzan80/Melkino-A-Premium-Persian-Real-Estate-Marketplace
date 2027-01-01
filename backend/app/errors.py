"""Error taxonomy shared by the AI provider layer and the HTTP API.

Every error carries a stable ``code``, an HTTP status, a Persian message that
is safe to show to the user and a ``retryable`` flag. The Persian messages are
the only text the browser ever sees; provider payloads are never forwarded.
"""

from __future__ import annotations


class AIError(Exception):
    def __init__(
        self,
        code: str,
        message_fa: str,
        *,
        status: int = 502,
        retryable: bool = True,
        detail: str = "",
    ) -> None:
        super().__init__(detail or message_fa)
        self.code = code
        self.message_fa = message_fa
        self.status = status
        self.retryable = retryable
        self.detail = detail

    def to_dict(self) -> dict:
        return {
            "error": {
                "code": self.code,
                "message": self.message_fa,
                "retryable": self.retryable,
            }
        }


class ValidationErrorAI(AIError):
    """Client-side problem (bad request body, oversized message, …)."""

    def __init__(self, message_fa: str, *, detail: str = "") -> None:
        super().__init__("bad_request", message_fa, status=400, retryable=False, detail=detail)


def not_configured(detail: str = "") -> AIError:
    return AIError(
        "not_configured",
        "کلید سرویس هوش مصنوعی تنظیم نشده است. مسئول سایت باید متغیر GROQ_API_KEY را در فایل .env قرار دهد.",
        status=503,
        retryable=False,
        detail=detail,
    )


def auth_error(detail: str = "") -> AIError:
    return AIError(
        "auth_error",
        "کلید سرویس هوش مصنوعی نامعتبر است یا دسترسی آن محدود شده است. لطفاً تنظیمات را بررسی کنید.",
        status=502,
        retryable=False,
        detail=detail,
    )


def provider_rate_limit(detail: str = "") -> AIError:
    return AIError(
        "provider_rate_limit",
        "سرویس هوش مصنوعی در حال حاضر شلوغ است و درخواست ما را نپذیرفت. چند لحظه بعد دوباره تلاش کنید.",
        status=429,
        retryable=True,
        detail=detail,
    )


def timeout(detail: str = "") -> AIError:
    return AIError(
        "timeout",
        "پاسخ سرویس هوش مصنوعی بیش از حد طول کشید. لطفاً دوباره تلاش کنید.",
        status=504,
        retryable=True,
        detail=detail,
    )


def unavailable(detail: str = "") -> AIError:
    return AIError(
        "unavailable",
        "سرویس هوش مصنوعی در دسترس نیست. چند لحظه بعد دوباره تلاش کنید.",
        status=502,
        retryable=True,
        detail=detail,
    )


def bad_response(detail: str = "") -> AIError:
    return AIError(
        "bad_response",
        "پاسخ نامعتبر از سرویس هوش مصنوعی دریافت شد. لطفاً دوباره تلاش کنید.",
        status=502,
        retryable=True,
        detail=detail,
    )


def client_rate_limited(retry_after: int) -> AIError:
    return AIError(
        "rate_limited",
        "تعداد پیام‌های شما در این بازه زمانی زیاد است. کمی صبر کنید و دوباره تلاش کنید.",
        status=429,
        retryable=True,
        detail=f"retry_after={retry_after}",
    )