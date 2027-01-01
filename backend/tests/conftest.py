"""Pytest fixtures for the MELKINO AI service.

The whole suite runs offline: the default provider is the deterministic
``fake`` double, and the Groq adapter is exercised against a local mock HTTP
server that mimics the real API contract. No test needs a real API key.
"""

from __future__ import annotations

import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# The application reads its settings at import time.
os.environ["AI_PROVIDER"] = "fake"
os.environ["RATE_LIMIT_PER_MINUTE"] = "1000"
os.environ["AI_MAX_RESULTS"] = "6"
os.environ.setdefault("KNOWLEDGE_FILE", str(BACKEND_DIR.parent / "knowledge" / "melkino_knowledge.md"))
os.environ.setdefault("DATA_FILE", str(BACKEND_DIR / "data" / "listings.json"))

from fastapi.testclient import TestClient  # noqa: E402

import app.main as main  # noqa: E402
from app import listings  # noqa: E402
from app.ai import FakeProvider, OpenAICompatibleProvider  # noqa: E402
from app.config import Settings  # noqa: E402
from app.knowledge import KnowledgeBase  # noqa: E402
from app.ratelimit import SlidingWindowLimiter  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture()
def api(client):
    """Client with a fresh, generous rate limiter for each test."""
    main.limiter = SlidingWindowLimiter(1000, 60)
    return client


@pytest.fixture()
def dataset() -> listings.Dataset:
    return main.dataset


@pytest.fixture()
def knowledge() -> KnowledgeBase:
    return main.knowledge


@pytest.fixture()
def settings() -> Settings:
    return main.settings


@pytest.fixture()
def fake_provider() -> FakeProvider:
    return FakeProvider()


class _MockGroqState:
    def __init__(self) -> None:
        self.requests: list[dict] = []
        self.responses: list[dict] = []
        self.status = 200
        self.body: bytes = b"{}"
        self.delay_seconds = 0.0
        self.headers: dict[str, str] = {"Content-Type": "application/json"}


def _completion(content: str) -> dict:
    return {"choices": [{"message": {"role": "assistant", "content": content}}]}


@pytest.fixture()
def groq_mock():
    """A local HTTP server that mimics https://api.groq.com/openai/v1/chat/completions."""
    state = _MockGroqState()

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):  # noqa: N802
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length)
            state.requests.append(
                {
                    "path": self.path,
                    "headers": {key.lower(): value for key, value in self.headers.items()},
                    "body": json.loads(raw.decode("utf-8") or "{}"),
                }
            )
            if state.delay_seconds:
                import time

                time.sleep(state.delay_seconds)
            status, payload, headers = state.status, state.body, dict(state.headers)
            if state.responses:
                queued = state.responses.pop(0)
                status = queued.get("status", 200)
                body = queued.get("body", "{}")
                payload = body.encode("utf-8") if isinstance(body, str) else body
                headers = {"Content-Type": "application/json", **queued.get("headers", {})}
            self.send_response(status)
            for key, value in headers.items():
                self.send_header(key, value)
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def log_message(self, *args):  # silence the test server
            return

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{server.server_address[1]}/openai/v1"
    try:
        yield type("MockGroq", (), {"state": state, "base_url": base_url, "server": server})()
    finally:
        server.shutdown()
        server.server_close()


def make_provider(base_url: str, **overrides) -> OpenAICompatibleProvider:
    values = {
        "name": "groq",
        "base_url": base_url,
        "api_key": "test-key-not-a-secret",
        "model": "openai/gpt-oss-20b",
        "supports_json_schema": True,
        "json_schema_mode": "auto",
    }
    values.update(overrides)
    return OpenAICompatibleProvider(**values)