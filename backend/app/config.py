"""Configuration for the MELKINO AI service.

Every value comes from an environment variable (see ``backend/.env.example``).
Nothing is hard-coded except safe defaults, and the API key is only ever read
from the environment — it is never exposed to the browser, never logged and
never stored in a file inside the repository.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent


def _env(name: str, default: str = "") -> str:
    value = os.environ.get(name)
    return default if value is None else value.strip()


def _env_int(name: str, default: int) -> int:
    raw = _env(name)
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _env_float(name: str, default: float) -> float:
    raw = _env(name)
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _env_bool(name: str, default: bool) -> bool:
    raw = _env(name).lower()
    if not raw:
        return default
    return raw in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    # --- provider selection -------------------------------------------------
    # groq (default) · openai · gemini · openrouter · fake (tests only)
    provider: str = "groq"

    # Groq (OpenAI-compatible) — https://console.groq.com/docs/openai
    groq_api_key: str = ""
    groq_base_url: str = "https://api.groq.com/openai/v1"
    groq_model: str = "openai/gpt-oss-20b"

    # Generic OpenAI-compatible provider (OpenAI, OpenRouter, Gemini's
    # OpenAI-compatible endpoint, a local vLLM/Ollama gateway, …)
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"

    # --- request shaping ----------------------------------------------------
    # auto → JSON-schema mode when the provider supports it, JSON object mode otherwise
    json_schema_mode: str = "auto"  # auto | on | off
    temperature: float = 0.2
    max_tokens: int = 900
    timeout_seconds: float = 40.0
    max_retries: int = 1
    reasoning_effort: str = ""  # e.g. "low" for gpt-oss on Groq; empty = not sent
    max_history_messages: int = 8
    max_message_chars: int = 1200
    max_history_chars: int = 6000

    # --- abuse protection ---------------------------------------------------
    rate_limit_per_minute: int = 20
    rate_limit_window_seconds: int = 60
    max_results: int = 6

    # --- data ---------------------------------------------------------------
    data_file: Path = BACKEND_DIR / "data" / "listings.json"
    knowledge_file: Path = REPO_ROOT / "knowledge" / "melkino_knowledge.md"
    knowledge_top_k: int = 3

    # --- service ------------------------------------------------------------
    cors_origins: tuple[str, ...] = ("*",)
    host: str = "127.0.0.1"
    port: int = 8001
    log_level: str = "info"
    # Serve the static MELKINO site from the same origin as the API so the
    # widget can call /api/chat relatively (handy for local use and previews).
    serve_static: bool = True
    site_root: Path = REPO_ROOT

    @classmethod
    def from_env(cls) -> "Settings":
        cors_raw = _env("CORS_ORIGINS", "*")
        cors = tuple(item.strip() for item in cors_raw.split(",") if item.strip()) or ("*",)
        return cls(
            provider=_env("AI_PROVIDER", "groq").lower(),
            groq_api_key=_env("GROQ_API_KEY"),
            groq_base_url=_env("GROQ_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/"),
            groq_model=_env("GROQ_MODEL", "openai/gpt-oss-20b"),
            openai_api_key=_env("OPENAI_API_KEY"),
            openai_base_url=_env("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/"),
            openai_model=_env("OPENAI_MODEL", "gpt-4o-mini"),
            json_schema_mode=_env("AI_JSON_SCHEMA", "auto").lower(),
            temperature=_env_float("AI_TEMPERATURE", 0.2),
            max_tokens=_env_int("AI_MAX_TOKENS", 900),
            timeout_seconds=_env_float("AI_TIMEOUT_SECONDS", 40.0),
            max_retries=_env_int("AI_MAX_RETRIES", 1),
            reasoning_effort=_env("AI_REASONING_EFFORT", ""),
            max_history_messages=_env_int("AI_MAX_HISTORY_MESSAGES", 8),
            max_message_chars=_env_int("AI_MAX_MESSAGE_CHARS", 1200),
            max_history_chars=_env_int("AI_MAX_HISTORY_CHARS", 6000),
            rate_limit_per_minute=_env_int("RATE_LIMIT_PER_MINUTE", 20),
            rate_limit_window_seconds=_env_int("RATE_LIMIT_WINDOW_SECONDS", 60),
            max_results=_env_int("AI_MAX_RESULTS", 6),
            data_file=Path(_env("DATA_FILE", str(BACKEND_DIR / "data" / "listings.json"))),
            knowledge_file=Path(_env("KNOWLEDGE_FILE", str(REPO_ROOT / "knowledge" / "melkino_knowledge.md"))),
            knowledge_top_k=_env_int("KNOWLEDGE_TOP_K", 3),
            cors_origins=cors,
            host=_env("SERVICE_HOST", "127.0.0.1"),
            port=_env_int("SERVICE_PORT", 8001),
            log_level=_env("LOG_LEVEL", "info").lower(),
            serve_static=_env_bool("SERVE_STATIC", True),
            site_root=Path(_env("SITE_ROOT", str(REPO_ROOT))),
        )

    def provider_config(self) -> dict:
        """Return the resolved provider credentials/endpoint for the chosen provider."""
        provider = self.provider
        if provider == "groq":
            return {
                "name": "groq",
                "api_key": self.groq_api_key,
                "base_url": self.groq_base_url,
                "model": self.groq_model,
                "supports_json_schema": True,
            }
        if provider in {"openai", "openrouter", "gemini", "openai-compatible"}:
            supports_schema = provider != "gemini"
            return {
                "name": provider,
                "api_key": self.openai_api_key,
                "base_url": self.openai_base_url,
                "model": self.openai_model,
                "supports_json_schema": supports_schema,
            }
        if provider == "fake":
            return {
                "name": "fake",
                "api_key": "",
                "base_url": "",
                "model": "fake-deterministic",
                "supports_json_schema": False,
            }
        raise ValueError(f"unknown AI_PROVIDER: {provider!r}")

    def redacted(self) -> dict:
        """Settings as shown on /api/health — never includes credentials."""
        config = self.provider_config()
        return {
            "provider": config["name"],
            "model": config["model"],
            "base_url": config["base_url"],
            "key_configured": bool(config["api_key"]),
            "json_schema_mode": self.json_schema_mode,
            "timeout_seconds": self.timeout_seconds,
            "rate_limit_per_minute": self.rate_limit_per_minute,
            "mode": "fake" if config["name"] == "fake" else ("live" if config["api_key"] else "unconfigured"),
        }