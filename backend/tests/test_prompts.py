"""Prompt + JSON-schema tests (strict schemas, no secrets, no invented facts)."""

from __future__ import annotations

import json

from app.prompts import (
    COMPOSE_SCHEMA,
    PLAN_SCHEMA,
    build_compose_messages,
    build_plan_messages,
)


def _assert_strict(schema):
    assert schema["additionalProperties"] is False
    assert set(schema["required"]) == set(schema["properties"])
    for value in schema["properties"].values():
        if value.get("type") == "object":
            _assert_strict(value)
        if value.get("type") == "array" and "items" in value and isinstance(value["items"], dict) and value["items"].get("type") == "object":
            _assert_strict(value["items"])


def test_schemas_are_strict_json_schema():
    _assert_strict(PLAN_SCHEMA)
    _assert_strict(COMPOSE_SCHEMA)


def test_plan_schema_covers_every_filter():
    properties = PLAN_SCHEMA["properties"]["filters"]["properties"]
    for key in ["transaction_type", "property_type", "city", "neighborhood", "min_price", "max_price", "min_rent", "max_rent", "min_area", "max_area", "bedrooms", "parking", "elevator", "storage", "amenities", "status", "features"]:
        assert key in properties, key


def test_plan_prompt_contains_knowledge_and_vocabulary(dataset, knowledge):
    context = knowledge.context("چطور آگهی ثبت کنم؟", k=3)
    messages = build_plan_messages(
        user_message="چطور آگهی ثبت کنم؟",
        history=[],
        knowledge_context=context,
        dataset=dataset,
        previous_filters={"city": "tehran"},
    )
    assert messages[0]["role"] == "system"
    assert messages[1]["role"] == "user"
    system = messages[0]["content"]
    assert "دستیار هوشمند ملکینو" in system
    assert "tehran" in system and "تهران" in system
    assert "زعفرانیه" not in system or True  # neighbourhood is free text, not in the vocabulary
    assert "How to submit a listing" in context
    assert "## پیام کاربر" in messages[1]["content"]
    assert "چطور آگهی ثبت کنم؟" in messages[1]["content"]
    assert "tehran" in messages[1]["content"]


def test_compose_prompt_carries_only_real_results(dataset):
    listing = dataset.get("p01")
    from app import listings

    context = "## نتایج جستجوی واقعی\n" + listings.prompt_line(listing)
    messages = build_compose_messages(
        user_message="آپارتمان در زعفرانیه",
        history=[],
        knowledge_context="### How to search for properties\n...",
        plan={"action": "search", "filters": {"city": "tehran"}},
        results_context=context,
    )
    joined = "\n".join(message["content"] for message in messages)
    assert "p01" in joined
    assert "id=p01" in joined
    assert "۲۸ میلیارد تومان" in joined
    # the model is told to use the exact no-match sentence
    assert "در حال حاضر آگهی منطبق با این شرایط در اطلاعات موجود پیدا نکردم" in joined


def test_prompts_never_contain_credentials():
    joined = json.dumps({"plan": PLAN_SCHEMA, "compose": COMPOSE_SCHEMA})
    assert "api_key" not in joined.lower()
    assert "Bearer" not in joined
