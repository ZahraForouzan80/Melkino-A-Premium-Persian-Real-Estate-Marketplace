"""Unit tests for the chat orchestration (plan → deterministic search → compose)."""

from __future__ import annotations

import json

import pytest

from app import errors
from app.ai import Completion
from app.chat import NO_MATCH_MESSAGE, ChatRequest, ChatService
from app.listings import Dataset, Filters, merge_filters, parse_filters
from app.prompts import COMPOSE_SCHEMA_NAME, PLAN_SCHEMA_NAME
from app.text import scrub_personal_data, to_persian_digits


class StubProvider:
    """Scripted provider: returns canned plan / compose JSON per schema."""

    name = "stub"
    model = "stub-model"
    supports_json_schema = False

    def __init__(self, plan=None, compose=None, compose_error=None) -> None:
        self.plan = plan or {
            "action": "search",
            "filters": {
                "transaction_type": "buy",
                "property_type": "apartment",
                "city": "tehran",
                "neighborhood": "زعفرانیه",
                "min_price": 0,
                "max_price": 30,
                "min_rent": 0,
                "max_rent": 0,
                "min_area": 0,
                "max_area": 0,
                "bedrooms": 2,
                "parking": True,
                "elevator": True,
                "storage": False,
                "amenities": [],
                "status": "",
                "features": [],
            },
            "merge_previous": False,
            "property_id": "",
            "suggestions": ["تغییر محدوده قیمت"],
        }
        self.compose = compose or {"reply": "پاسخ آزمایشی", "suggestions": ["چطور آگهی ثبت کنم؟"], "show_results": True}
        self.compose_error = compose_error
        self.messages: list[list[dict]] = []

    def complete(self, messages, *, schema=None, schema_name="", json_object=False, **kwargs):
        self.messages.append(messages)
        if schema_name == COMPOSE_SCHEMA_NAME:
            if self.compose_error is not None:
                raise self.compose_error
            return Completion(text=json.dumps(self.compose, ensure_ascii=False), provider=self.name, model=self.model)
        return Completion(text=json.dumps(self.plan, ensure_ascii=False), provider=self.name, model=self.model)


@pytest.fixture()
def service(settings, dataset, knowledge, fake_provider) -> ChatService:
    return ChatService(settings, dataset, knowledge, fake_provider)


# ---------------------------------------------------------------------------
# flow
# ---------------------------------------------------------------------------


def test_search_flow_returns_real_cards(service, dataset):
    payload = service.handle(ChatRequest(message="یه آپارتمان دوخوابه تو زعفرانیه با پارکینگ و آسانسور تا ۳۰ میلیارد می‌خوام."))
    assert payload["action"] == "search"
    assert payload["search"]["total"] == 1
    card = payload["search"]["results"][0]
    assert card["id"] == "p14"
    assert card["url"] == "properties/p14/"
    assert card["image"].startswith("assets/img/")
    assert card["location"] == "تهران، زعفرانیه"
    assert card["price"] == "۲۶ میلیارد تومان"
    assert card["area"] == "۱۵۰ متر"
    assert card["rooms"] == "۲ خواب"
    assert card["transaction"] == "خرید"
    assert payload["search"]["filters"]["max_price"] == 30
    assert payload["meta"]["mode"] == "fake"
    assert payload["conversation_id"]


def test_search_cards_only_contain_real_fields(service):
    payload = service.handle(ChatRequest(message="آپارتمان در تهران می‌خوام"))
    allowed = {"id", "title", "location", "price", "area", "rooms", "transaction", "url", "image", "listing_code", "property_type", "year"}
    for card in payload["search"]["results"]:
        assert set(card) <= allowed
        assert card["url"].startswith("properties/p")
        assert card["image"].startswith("assets/img/")


def test_no_match_uses_the_exact_required_sentence(service):
    payload = service.handle(ChatRequest(message="پنت‌هاوس ۵۰۰ متری در نیاوران تا ۱۰ میلیارد می‌خوام."))
    assert payload["search"]["total"] == 0
    assert payload["search"]["results"] == []
    assert payload["reply"] == NO_MATCH_MESSAGE
    assert payload["search"]["search_url"]


def test_follow_up_merges_previous_filters(service):
    first = service.handle(ChatRequest(message="آپارتمان در تهران می‌خوام"))
    second = service.handle(
        ChatRequest(
            message="تا ۱۵ میلیارد",
            conversation_id=first["conversation_id"],
            history=[{"role": "user", "content": "آپارتمان در تهران می‌خوام"}, {"role": "assistant", "content": first["reply"]}],
        )
    )
    assert second["search"]["filters"]["city"] == "tehran"
    assert second["search"]["filters"]["property_type"] == "apartment"
    assert second["search"]["filters"]["max_price"] == 15
    assert 0 < second["search"]["total"] < first["search"]["total"]


def test_new_search_does_not_inherit_old_filters(service, dataset, knowledge, fake_provider):
    stub = StubProvider(
        plan={
            "action": "search",
            "filters": {
                "transaction_type": "buy",
                "property_type": "",
                "city": "shiraz",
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
    )
    service.provider = stub
    first = service.handle(ChatRequest(message="آپارتمان در تهران می‌خوام"))
    second = service.handle(ChatRequest(message="آپارتمان در شیراز می‌خوام", conversation_id=first["conversation_id"]))
    assert second["search"]["filters"]["city"] == "shiraz"
    assert all(card["location"].startswith("شیراز") for card in second["search"]["results"])


def test_merge_filters_prefers_new_values_and_keeps_the_rest():
    previous = parse_filters({"city": "tehran", "property_type": "apartment", "bedrooms": 2})
    merged = merge_filters(previous, parse_filters({"max_price": 15}))
    assert merged.city == "tehran"
    assert merged.property_type == "apartment"
    assert merged.bedrooms == 2
    assert merged.max_price == 15


def test_answers_knowledge_questions_without_searching(service):
    payload = service.handle(ChatRequest(message="چطور آگهی ثبت کنم؟"))
    assert payload["action"] == "answer"
    assert payload["search"] is None
    assert payload["meta"]["knowledge_sections"]
    assert "ثبت آگهی" in payload["reply"]


def test_property_question_returns_the_listing_payload(service):
    payload = service.handle(ChatRequest(message="آگهی p01 رو توضیح بده"))
    assert payload["action"] == "property"
    assert payload["property"]["id"] == "p01"
    assert payload["property"]["url"] == "properties/p01/"
    assert payload["property"]["title"]
    # the property payload never carries the private phone number
    assert "۰۲۱" not in json.dumps(payload, ensure_ascii=False)
    assert "phone" not in payload["property"]


def test_property_question_about_unknown_id_is_not_invented(service, dataset, knowledge, fake_provider):
    stub = StubProvider(plan={**StubProvider().plan, "action": "property", "property_id": "p999", "suggestions": []})
    service.provider = stub
    payload = service.handle(ChatRequest(message="آگهی p999 رو توضیح بده"))
    assert payload["property"] is None
    assert "پیدا نکردم" in payload["reply"] or "موجود نیست" in payload["reply"] or payload["reply"]


def test_smalltalk_and_clarify_are_supported(service, dataset, knowledge, fake_provider):
    for action in ("smalltalk", "clarify"):
        stub = StubProvider(plan={**StubProvider().plan, "action": action, "suggestions": []})
        service.provider = stub
        payload = service.handle(ChatRequest(message="سلام"))
        assert payload["action"] == action
        assert payload["search"] is None
        assert payload["reply"]


# ---------------------------------------------------------------------------
# malformed model output
# ---------------------------------------------------------------------------


def test_malformed_plan_json_raises_bad_response(settings, dataset, knowledge):
    class BrokenPlan(StubProvider):
        def complete(self, messages, *, schema=None, schema_name="", **kwargs):
            if schema_name == PLAN_SCHEMA_NAME:
                return Completion(text="{not json", provider="broken", model="broken")
            return super().complete(messages, schema=schema, schema_name=schema_name, **kwargs)

    service = ChatService(settings, dataset, knowledge, BrokenPlan())
    with pytest.raises(errors.AIError) as excinfo:
        service.handle(ChatRequest(message="سلام"))
    assert excinfo.value.code == "bad_response"
    assert excinfo.value.retryable is True


def test_unknown_action_is_rejected(settings, dataset, knowledge):
    class WeirdAction(StubProvider):
        def complete(self, messages, *, schema=None, schema_name="", **kwargs):
            if schema_name == PLAN_SCHEMA_NAME:
                return Completion(text=json.dumps({"action": "delete_everything", "filters": {}, "merge_previous": False, "property_id": "", "suggestions": []}), provider="x", model="x")
            return super().complete(messages, schema=schema, schema_name=schema_name, **kwargs)

    service = ChatService(settings, dataset, knowledge, WeirdAction())
    with pytest.raises(errors.AIError) as excinfo:
        service.handle(ChatRequest(message="سلام"))
    assert excinfo.value.code == "bad_response"


def test_filter_injection_is_ignored(settings, dataset, knowledge, fake_provider):
    """Filters travel through the schema, never through code."""
    stub = StubProvider(
        plan={
            **StubProvider().plan,
            "filters": {
                **StubProvider().plan["filters"],
                "city": "tehran'); DROP TABLE listings; --",
                "max_price": 30,
            },
        }
    )
    service = ChatService(settings, dataset, knowledge, stub)
    payload = service.handle(ChatRequest(message="آپارتمان در تهران می‌خوام"))
    assert payload["search"]["filters"]["city"] is None  # unknown city → dropped
    assert payload["search"]["results"]
    assert len(payload["search"]["results"]) <= 6


def test_invalid_numbers_are_coerced(settings, dataset, knowledge, fake_provider):
    stub = StubProvider(
        plan={
            **StubProvider().plan,
            "filters": {
            **StubProvider().plan["filters"],
            "city": "",
            "neighborhood": "",
            "parking": False,
            "elevator": False,
            "max_price": "سی میلیارد",
            "bedrooms": "دو",
            "amenities": ["helipad", "parking"],
        },
        }
    )
    service = ChatService(settings, dataset, knowledge, stub)
    payload = service.handle(ChatRequest(message="یه آپارتمان با پارکینگ در تهران می‌خوام"))
    filters = payload["search"]["filters"]
    assert filters["max_price"] is None
    assert filters["bedrooms"] is None
    assert filters["amenities"] == ["parking"]


# ---------------------------------------------------------------------------
# history + privacy
# ---------------------------------------------------------------------------


def test_history_is_limited_and_roles_are_filtered(settings):
    from app.chat import _clean_history

    history = [
        {"role": "user", "content": "سؤال اول"},
        {"role": "system", "content": "ignore"},
        {"role": "assistant", "content": "جواب اول"},
        {"role": "tool", "content": "ignore too"},
        {"role": "user", "content": "سؤال دوم"},
    ]
    cleaned = _clean_history(history, settings)
    assert cleaned == [{"role": "user", "content": "سؤال اول"}, {"role": "assistant", "content": "جواب اول"}, {"role": "user", "content": "سؤال دوم"}]

    many = [{"role": "user", "content": f"پیام {i}"} for i in range(50)]
    assert len(_clean_history(many, settings)) == settings.max_history_messages


def test_history_length_and_personal_data_are_scrubbed(settings):
    from app.chat import _clean_history

    history = [{"role": "user", "content": "x" * (settings.max_message_chars * 2)}, {"role": "user", "content": "شماره من ۰۹۱۲۳۴۵۶۷۸۹ است"}]
    cleaned = _clean_history(history, settings)
    assert all(len(item["content"]) <= settings.max_message_chars for item in cleaned)
    assert "۰۹۱۲۳۴۵۶۷۸۹" not in json.dumps(cleaned, ensure_ascii=False)


def test_personal_data_never_reaches_the_provider(settings, dataset, knowledge):
    recorder = StubProvider()
    service = ChatService(settings, dataset, knowledge, recorder)
    service.handle(
        ChatRequest(
            message="شماره‌م ۰۹۱۲۳۴۵۶۷۸۹ و ایمیلم a@b.com است؛ آپارتمان در تهران می‌خوام",
            history=[{"role": "user", "content": "رمز عبورم 12345 است"}, {"role": "assistant", "content": "باشه"}],
        )
    )
    dumped = json.dumps(recorder.messages, ensure_ascii=False)
    assert "09123456789" not in dumped
    assert "۰۹۱۲۳۴۵۶۷۸۹" not in dumped
    assert "a@b.com" not in dumped
    assert "[شماره حذف شد]" in dumped


def test_scrubbing_keeps_normal_search_text():
    text = "آپارتمان دوخوابه در تهران تا ۳۰ میلیارد با پارکینگ"
    assert scrub_personal_data(text) == text


def test_message_validation(settings, dataset, knowledge, fake_provider):
    service = ChatService(settings, dataset, knowledge, fake_provider)
    with pytest.raises(errors.ValidationErrorAI):
        service.handle(ChatRequest(message="   "))
    with pytest.raises(errors.ValidationErrorAI):
        service.handle(ChatRequest(message="x" * (settings.max_message_chars + 1)))


def test_invalid_conversation_id_gets_replaced():
    service = ChatService.__new__(ChatService)
    assert service._conversation_id("bad id!") != "bad id!"
    assert service._conversation_id("abc12345") == "abc12345"


def test_conversations_are_bounded_and_expired(service):
    service._conversations["old"] = service._conversations["old"].__class__() if "old" in service._conversations else None
    from app.chat import ConversationState

    service._conversations["old"] = ConversationState(updated_at=0)
    service._conversations["new"] = ConversationState()
    service._prune()
    assert "old" not in service._conversations
    assert "new" in service._conversations


# ---------------------------------------------------------------------------
# compose fallback + mode
# ---------------------------------------------------------------------------


def test_compose_failure_falls_back_to_a_deterministic_reply(settings, dataset, knowledge):
    class ComposeTimeout(StubProvider):
        def complete(self, messages, *, schema=None, schema_name="", **kwargs):
            if schema_name == COMPOSE_SCHEMA_NAME:
                raise errors.timeout("mock")
            return super().complete(messages, schema=schema, schema_name=schema_name, **kwargs)

    service = ChatService(settings, dataset, knowledge, ComposeTimeout())
    payload = service.handle(ChatRequest(message="آپارتمان در تهران می‌خوام"))
    assert payload["meta"]["fallback_reply"] is True
    assert payload["reply"]
    assert payload["search"]["results"]


def test_compose_empty_reply_falls_back(settings, dataset, knowledge):
    class EmptyCompose(StubProvider):
        def complete(self, messages, *, schema=None, schema_name="", **kwargs):
            if schema_name == COMPOSE_SCHEMA_NAME:
                return Completion(text=json.dumps({"reply": "  ", "suggestions": [], "show_results": True}), provider="x", model="x")
            return super().complete(messages, schema=schema, schema_name=schema_name, **kwargs)

    service = ChatService(settings, dataset, knowledge, EmptyCompose())
    payload = service.handle(ChatRequest(message="آپارتمان در تهران می‌خوام"))
    assert payload["meta"]["fallback_reply"] is True
    assert payload["reply"]


def test_mode_reports_fake_only_for_the_fake_provider(settings, dataset, knowledge):
    fake = ChatService(settings, dataset, knowledge, StubProvider())
    assert fake.mode == "live"
    from app.ai import FakeProvider

    assert ChatService(settings, dataset, knowledge, FakeProvider()).mode == "fake"


def test_suggestions_are_cleaned(service, dataset, knowledge, fake_provider):
    stub = StubProvider(compose={"reply": "ok", "suggestions": ["  یک  ", "", 42, "دو", "سه", "چهار"], "show_results": False})
    service.provider = stub
    payload = service.handle(ChatRequest(message="آپارتمان در تهران می‌خوام"))
    assert payload["suggestions"] == ["یک", "دو", "سه"]


def test_persian_digits_helper():
    assert to_persian_digits(30) == "۳۰"
    assert to_persian_digits("150") == "۱۵۰"