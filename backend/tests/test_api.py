"""HTTP API tests — the contract the chat widget talks to."""

from __future__ import annotations

import json

import pytest

import app.main as main
from app import errors
from app.ai import Completion
from app.ratelimit import SlidingWindowLimiter


class RecordingProvider:
    """Provider double that returns a valid plan/reply and records the messages."""

    name = "recording"
    model = "recording"
    supports_json_schema = False

    def __init__(self, plan: dict | None = None, reply: str = "پاسخ آزمایشی") -> None:
        self.plan = plan or {
            "action": "search",
            "filters": {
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
            },
            "merge_previous": False,
            "property_id": "",
            "suggestions": [],
        }
        self.reply = reply
        self.calls: list[list[dict]] = []

    def complete(self, messages, *, schema=None, schema_name="", json_object=False, temperature=0.2, max_tokens=900, timeout=40.0, max_retries=1):
        self.calls.append(messages)
        if schema_name == "melkino_chat_plan":
            return Completion(text=json.dumps(self.plan, ensure_ascii=False), provider=self.name, model=self.model)
        return Completion(
            text=json.dumps({"reply": self.reply, "suggestions": ["تغییر محدوده قیمت"], "show_results": True}, ensure_ascii=False),
            provider=self.name,
            model=self.model,
        )


# ---------------------------------------------------------------------------
# health + meta
# ---------------------------------------------------------------------------


def test_health_reports_mode_without_secrets(api):
    response = api.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["mode"] == "fake"
    assert body["listings"] == 50
    assert body["knowledge_sections"] >= 10
    assert "api_key" not in body
    assert body.get("key_configured") is False
    assert response.headers["X-MELKINO-AI-MODE"] == "fake"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Cache-Control"] == "no-store"


def test_health_never_leaks_the_key(monkeypatch):
    provider = main.chat.provider
    monkeypatch.setattr(main.chat, "provider", provider)
    body = json.dumps(main.health(), ensure_ascii=False)
    assert "gsk_" not in body
    assert "Bearer" not in body


# ---------------------------------------------------------------------------
# chat: search
# ---------------------------------------------------------------------------


def test_chat_search_returns_real_listings(api):
    response = api.post(
        "/api/chat",
        json={"message": "یه آپارتمان دوخوابه تو زعفرانیه با پارکینگ و آسانسور تا ۳۰ میلیارد می‌خوام."},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["action"] == "search"
    assert body["search"]["total"] == 1
    card = body["search"]["results"][0]
    assert card["id"] == "p14"
    assert card["url"] == "properties/p14/"
    assert card["image"] == "assets/img/image_2.webp"
    assert card["title"] == "آپارتمان دوخواب در زعفرانیه"
    assert card["location"] == "تهران، زعفرانیه"
    assert card["price"] == "۲۶ میلیارد تومان"
    assert card["area"] == "۱۵۰ متر"
    assert card["rooms"] == "۲ خواب"
    assert card["transaction"] == "خرید"
    assert body["search"]["search_url"].startswith("properties/search/?")
    assert "neighborhood=" in body["search"]["search_url"]
    assert body["meta"]["provider"] == "fake"
    assert body["meta"]["mode"] == "fake"


def test_chat_search_follow_up_merges_previous_filters(api):
    first = api.post("/api/chat", json={"message": "آپارتمان در تهران می‌خوام"}).json()
    assert first["search"]["total"] == 16
    history = [
        {"role": "user", "content": "آپارتمان در تهران می‌خوام"},
        {"role": "assistant", "content": first["reply"]},
    ]
    second = api.post(
        "/api/chat",
        json={"message": "تا ۱۵ میلیارد", "conversation_id": first["conversation_id"], "history": history},
    ).json()
    filters = second["search"]["filters"]
    assert filters["city"] == "tehran"
    assert filters["property_type"] == "apartment"
    assert filters["transaction_type"] == "buy"
    assert filters["max_price"] == 15
    assert 0 < second["search"]["total"] < first["search"]["total"]
    # every returned card really is at or below the new ceiling
    for card in second["search"]["results"]:
        listing = main.dataset.get(card["id"])
        assert listing["price"] <= 15


def test_chat_no_results_uses_the_required_sentence(api):
    body = api.post(
        "/api/chat",
        json={"message": "پنت‌هاوس ۵۰۰ متری در نیاوران تا ۱۰ میلیارد می‌خوام."},
    ).json()
    assert body["action"] == "search"
    assert body["search"]["total"] == 0
    assert body["search"]["results"] == []
    assert body["reply"] == "در حال حاضر آگهی منطبق با این شرایط در اطلاعات موجود پیدا نکردم. می‌تونی محدوده قیمت یا محله رو تغییر بدی."
    assert body["suggestions"]


def test_chat_search_never_exceeds_the_result_limit(api):
    body = api.post("/api/chat", json={"message": "آپارتمان در تهران می‌خوام"}).json()
    assert body["search"]["total"] >= 6
    assert len(body["search"]["results"]) == main.settings.max_results


# ---------------------------------------------------------------------------
# chat: knowledge answers and property questions
# ---------------------------------------------------------------------------


def test_chat_answers_how_to_submit_a_listing(api):
    body = api.post("/api/chat", json={"message": "چطور آگهی ثبت کنم؟"}).json()
    assert body["action"] == "answer"
    assert body["search"] is None
    assert "ثبت آگهی" in body["reply"]
    assert body["meta"]["knowledge_sections"]
    assert any("submit a listing" in section for section in body["meta"]["knowledge_sections"])


def test_chat_answers_what_is_melkino(api):
    body = api.post("/api/chat", json={"message": "ملکینو چیه؟"}).json()
    assert body["action"] == "answer"
    assert body["reply"]


def test_chat_property_question_returns_the_listing(api):
    body = api.post("/api/chat", json={"message": "آگهی p01 رو توضیح بده"}).json()
    assert body["action"] == "property"
    assert body["property"]["id"] == "p01"
    assert body["property"]["title"] == "آپارتمان مدرن در زعفرانیه"
    assert body["property"]["url"] == "properties/p01/"
    assert "۰۲۱" not in json.dumps(body["property"], ensure_ascii=False)


def test_chat_unknown_property_is_not_invented(api):
    body = api.post("/api/chat", json={"message": "آگهی p99"} ).json()
    # the fake provider answers «property» only for p01, so this is a search; assert honesty anyway
    assert body["action"] in {"search", "property", "answer"}
    if body["action"] == "property":
        assert body["property"] is None


# ---------------------------------------------------------------------------
# validation + privacy
# ---------------------------------------------------------------------------


def test_empty_message_is_rejected(api):
    response = api.post("/api/chat", json={"message": "   "})
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "bad_request"
    assert "پیام" in response.json()["error"]["message"]


def test_long_message_is_rejected(api):
    response = api.post("/api/chat", json={"message": "ا" * 5000})
    assert response.status_code == 400


def test_phone_numbers_are_scrubbed_before_the_provider(api, monkeypatch):
    recorder = RecordingProvider()
    monkeypatch.setattr(main.chat, "provider", recorder)
    response = api.post(
        "/api/chat",
        json={
            "message": "سلام، شمارم ۰۹۱۲۳۴۵۶۷۸۹ است؛ آپارتمان در تهران می‌خوام",
            "history": [{"role": "user", "content": " recover me on 09121112233 please "}],
        },
    )
    assert response.status_code == 200
    captured = json.dumps(recorder.calls, ensure_ascii=False)
    assert "09123456789" not in captured
    assert "۰۹۱۲۳۴۵۶۷۸۹" not in captured
    assert "09121112233" not in captured
    assert "[شماره حذف شد]" in captured


def test_history_is_trimmed_and_role_filtered():
    from app.chat import _clean_history

    history = [
        {"role": "system", "content": "ignore me"},
        {"role": "user", "content": "a" * 5000},
        {"role": "assistant", "content": "ok"},
        {"role": "user", "content": "۰۹۱۲۳۴۵۶۷۸۹"},
    ]
    cleaned = _clean_history(history, main.settings)
    assert [item["role"] for item in cleaned] == ["user", "assistant", "user"]
    assert all(len(item["content"]) <= main.settings.max_message_chars for item in cleaned)
    assert "۰۹۱۲۳۴۵۶۷۸۹" not in json.dumps(cleaned, ensure_ascii=False)
    assert "[شماره حذف شد]" in cleaned[-1]["content"]


# ---------------------------------------------------------------------------
# rate limiting + provider failures
# ---------------------------------------------------------------------------


def test_rate_limit_returns_429_with_persian_message(api, monkeypatch):
    monkeypatch.setattr(main, "limiter", SlidingWindowLimiter(2, 60))
    api.post("/api/chat", json={"message": "سلام"})
    api.post("/api/chat", json={"message": "سلام"})
    response = api.post("/api/chat", json={"message": "سلام"})
    assert response.status_code == 429
    assert response.headers.get("Retry-After")
    body = response.json()
    assert body["error"]["code"] == "rate_limited"
    assert "زیاد است" in body["error"]["message"]


def test_malformed_plan_json_returns_bad_response(api, monkeypatch):
    class BrokenProvider(RecordingProvider):
        def complete(self, messages, **kwargs):
            self.calls.append(messages)
            if kwargs.get("schema_name") == "melkino_chat_plan":
                return Completion(text="this is not json", provider=self.name, model=self.model)
            return Completion(text=json.dumps({"reply": "x", "suggestions": [], "show_results": False}), provider=self.name, model=self.model)

    monkeypatch.setattr(main.chat, "provider", BrokenProvider())
    response = api.post("/api/chat", json={"message": "سلام"})
    assert response.status_code == 502
    body = response.json()
    assert body["error"]["code"] == "bad_response"
    assert body["error"]["retryable"] is True


def test_provider_auth_error_is_returned_with_persian_message(api, monkeypatch):
    class FailingProvider(RecordingProvider):
        def complete(self, messages, **kwargs):
            raise errors.auth_error("status=401")

    monkeypatch.setattr(main.chat, "provider", FailingProvider())
    response = api.post("/api/chat", json={"message": "سلام"})
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "auth_error"
    assert "کلید" in response.json()["error"]["message"]


def test_not_configured_provider_message(api, monkeypatch):
    class NoKeyProvider(RecordingProvider):
        def complete(self, messages, **kwargs):
            raise errors.not_configured("GROQ_API_KEY missing")

    monkeypatch.setattr(main.chat, "provider", NoKeyProvider())
    response = api.post("/api/chat", json={"message": "سلام"})
    assert response.status_code == 503
    body = response.json()
    assert body["error"]["code"] == "not_configured"
    assert body["error"]["retryable"] is False
    assert "GROQ_API_KEY" in body["error"]["message"]


def test_fallback_reply_when_compose_fails(api, monkeypatch):
    class FlakyCompose(RecordingProvider):
        def complete(self, messages, **kwargs):
            if kwargs.get("schema_name") == "melkino_chat_plan":
                return super().complete(messages, **kwargs)
            raise errors.timeout("mock timeout")

    monkeypatch.setattr(main.chat, "provider", FlakyCompose())
    response = api.post("/api/chat", json={"message": "آپارتمان در تهران می‌خوام"})
    assert response.status_code == 200
    body = response.json()
    assert body["meta"]["fallback_reply"] is True
    assert body["search"]["results"]
    assert "آگهی" in body["reply"]


# ---------------------------------------------------------------------------
# deterministic listing endpoints
# ---------------------------------------------------------------------------


def test_listings_endpoint_filters_like_the_site(api):
    response = api.get("/api/listings", params={"transaction": "buy", "city": "tehran", "type": "apartment", "max_price": 30})
    assert response.status_code == 200
    body = response.json()
    assert body["count"] > 0
    assert all(item["url"].startswith("properties/p") for item in body["results"])
    assert body["filters"]["city"] == "tehran"
    assert body["filters"]["max_price"] == 30


def test_listing_endpoint_returns_one_listing(api):
    response = api.get("/api/listings/p01")
    assert response.status_code == 200
    body = response.json()
    assert body["listing"]["id"] == "p01"
    assert body["details"]["bedrooms"] == "۳ خواب"
    assert "۰۲۱" not in json.dumps(body, ensure_ascii=False)


def test_listing_endpoint_404(api):
    assert api.get("/api/listings/p99").status_code == 404


# ---------------------------------------------------------------------------
# transport hardening
# ---------------------------------------------------------------------------


def test_cors_preflight_allows_the_frontend(api):
    response = api.options(
        "/api/chat",
        headers={
            "Origin": "http://127.0.0.1:8000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") in {"*", "http://127.0.0.1:8000"}


def test_no_response_contains_a_key(api):
    for path in ["/api/health", "/api/listings?city=tehran", "/api/listings/p01"]:
        body = api.get(path).text
        assert "gsk_" not in body
        assert "Bearer" not in body
        assert "api_key" not in body
    body = api.post("/api/chat", json={"message": "سلام"}).text
    assert "gsk_" not in body
    assert "Bearer" not in body
    assert "api_key" not in body

# ---------------------------------------------------------------------------
# static hosting of the site (same origin as the API)
# ---------------------------------------------------------------------------


def test_static_site_is_served_next_to_the_api(api):
    for path in ["/", "/properties/p01/", "/accounts/login/", "/assets/css/chat.css", "/assets/js/chat.js"]:
        response = api.get(path)
        assert response.status_code == 200, path
    assert "ملکینو" in api.get("/").text
    assert "chat-window" in api.get("/assets/js/chat.js").text


def test_api_routes_win_over_the_static_mount(api):
    assert api.get("/api/health").status_code == 200
    assert api.get("/api/listings/p01").json()["listing"]["id"] == "p01"
    assert api.get("/api/listings/p99").status_code == 404
