"""Groq adapter tests against a local mock of the real API contract."""

from __future__ import annotations

import json

import pytest

from app import errors
from app.ai import parse_json_object
from app.prompts import COMPOSE_SCHEMA, PLAN_SCHEMA, PLAN_SCHEMA_NAME
from tests.conftest import _completion, make_provider


def _ok(content: str) -> dict:
    return {"status": 200, "body": json.dumps(_completion(content))}


def test_request_shape_matches_groq_openai_api(groq_mock):
    groq_mock.state.body = json.dumps(_completion('{"action":"search"}')).encode()
    provider = make_provider(groq_mock.base_url)
    result = provider.complete([{"role": "user", "content": "سلام"}], schema=PLAN_SCHEMA, schema_name=PLAN_SCHEMA_NAME)
    assert result.text == '{"action":"search"}'
    assert result.provider == "groq"
    assert result.model == "openai/gpt-oss-20b"
    request = groq_mock.state.requests[0]
    assert request["path"] == "/openai/v1/chat/completions"
    assert request["headers"]["authorization"] == "Bearer test-key-not-a-secret"
    assert request["headers"]["content-type"] == "application/json"
    body = request["body"]
    assert body["model"] == "openai/gpt-oss-20b"
    assert body["stream"] is False
    assert body["messages"][0]["role"] == "user"
    assert body["response_format"]["type"] == "json_schema"
    assert body["response_format"]["json_schema"]["strict"] is True
    assert body["response_format"]["json_schema"]["name"] == PLAN_SCHEMA_NAME
    assert body["response_format"]["json_schema"]["schema"] == PLAN_SCHEMA
    assert "api_key" not in json.dumps(body).lower()


def test_key_is_never_sent_anywhere_but_the_header(groq_mock):
    groq_mock.state.body = json.dumps(_completion("{}")).encode()
    provider = make_provider(groq_mock.base_url)
    provider.complete([{"role": "user", "content": "hi"}], schema=COMPOSE_SCHEMA)
    request = groq_mock.state.requests[0]
    assert request["headers"]["authorization"] == "Bearer test-key-not-a-secret"
    assert "test-key-not-a-secret" not in json.dumps(request["body"])
    assert request["path"].startswith("/openai/v1/")


def test_json_object_mode_when_schema_not_supported(groq_mock):
    groq_mock.state.body = json.dumps(_completion('{"reply":"سلام"}')).encode()
    provider = make_provider(groq_mock.base_url, supports_json_schema=False)
    provider.complete([{"role": "user", "content": "hi"}], schema=COMPOSE_SCHEMA)
    assert groq_mock.state.requests[0]["body"]["response_format"] == {"type": "json_object"}


def test_schema_mode_off_sends_no_response_format(groq_mock):
    groq_mock.state.body = json.dumps(_completion("{}")).encode()
    provider = make_provider(groq_mock.base_url, json_schema_mode="off")
    provider.complete([{"role": "user", "content": "hi"}], schema=COMPOSE_SCHEMA)
    assert "response_format" not in groq_mock.state.requests[0]["body"]


def test_extra_options_are_forwarded(groq_mock):
    groq_mock.state.body = json.dumps(_completion("{}")).encode()
    provider = make_provider(groq_mock.base_url, extra_options={"reasoning_effort": "low"})
    provider.complete([{"role": "user", "content": "hi"}])
    assert groq_mock.state.requests[0]["body"]["reasoning_effort"] == "low"


def test_missing_api_key_raises_not_configured():
    provider = make_provider("http://127.0.0.1:1", api_key="")
    with pytest.raises(errors.AIError) as error:
        provider.complete([{"role": "user", "content": "hi"}])
    assert error.value.code == "not_configured"
    assert error.value.status == 503
    assert error.value.retryable is False
    assert "GROQ_API_KEY" in error.value.message_fa


@pytest.mark.parametrize(
    "status,expected_code,retryable",
    [
        (401, "auth_error", False),
        (403, "auth_error", False),
        (429, "provider_rate_limit", True),
        (500, "unavailable", True),
        (502, "unavailable", True),
        (400, "unavailable", True),
    ],
)
def test_http_errors_are_mapped(groq_mock, status, expected_code, retryable):
    groq_mock.state.status = status
    groq_mock.state.body = json.dumps({"error": {"code": "mock_code", "message": "secret-looking text"}}).encode()
    provider = make_provider(groq_mock.base_url)
    with pytest.raises(errors.AIError) as error:
        provider.complete([{"role": "user", "content": "hi"}], max_retries=0)
    assert error.value.code == expected_code
    assert error.value.retryable is retryable
    # the provider's raw message text never reaches the user
    assert "secret-looking text" not in error.value.message_fa


def test_transient_errors_are_retried_once_then_give_up(groq_mock):
    groq_mock.state.responses = [
        {"status": 500, "body": "{}"},
        {"status": 500, "body": "{}"},
    ]
    provider = make_provider(groq_mock.base_url)
    with pytest.raises(errors.AIError):
        provider.complete([{"role": "user", "content": "hi"}], max_retries=1)
    assert len(groq_mock.state.requests) == 2


def test_retry_succeeds_when_the_second_attempt_works(groq_mock):
    groq_mock.state.responses = [
        {"status": 429, "body": "{}", "headers": {"Retry-After": "0"}},
        _ok('{"reply":"سلام"}'),
    ]
    provider = make_provider(groq_mock.base_url)
    result = provider.complete([{"role": "user", "content": "hi"}], schema=COMPOSE_SCHEMA)
    assert result.text == '{"reply":"سلام"}'
    assert len(groq_mock.state.requests) == 2


def test_client_errors_are_not_retried(groq_mock):
    groq_mock.state.status = 401
    groq_mock.state.body = b"{}"
    provider = make_provider(groq_mock.base_url)
    with pytest.raises(errors.AIError):
        provider.complete([{"role": "user", "content": "hi"}], max_retries=2)
    assert len(groq_mock.state.requests) == 1


def test_timeout_is_reported_as_timeout(groq_mock):
    groq_mock.state.delay_seconds = 1.0
    groq_mock.state.body = json.dumps(_completion("{}")).encode()
    provider = make_provider(groq_mock.base_url)
    with pytest.raises(errors.AIError) as error:
        provider.complete([{"role": "user", "content": "hi"}], timeout=0.2, max_retries=0)
    assert error.value.code == "timeout"
    assert "دوباره تلاش کنید" in error.value.message_fa


@pytest.mark.parametrize(
    "body",
    [
        "not json at all",
        json.dumps({"choices": []}),
        json.dumps({"choices": [{"message": {"content": ""}}]}),
        json.dumps({"choices": [{"message": {"content": None}}]}),
    ],
)
def test_malformed_or_empty_responses_raise_bad_response(groq_mock, body):
    groq_mock.state.body = body.encode()
    provider = make_provider(groq_mock.base_url)
    with pytest.raises(errors.AIError) as error:
        provider.complete([{"role": "user", "content": "hi"}], max_retries=0)
    assert error.value.code == "bad_response"
    assert error.value.status == 502


def test_parse_json_object_tolerates_code_fences_and_prose():
    assert parse_json_object('```json\n{"reply": "سلام"}\n```') == {"reply": "سلام"}
    assert parse_json_object('here you go: {"reply": "سلام"} done') == {"reply": "سلام"}
    with pytest.raises(errors.AIError):
        parse_json_object("no json here")
    with pytest.raises(errors.AIError):
        parse_json_object("[1, 2, 3]")