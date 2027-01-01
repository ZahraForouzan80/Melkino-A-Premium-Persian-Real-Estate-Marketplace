"""MELKINO AI service — isolated FastAPI backend for the chat assistant.

Run locally:
    uvicorn app.main:app --app-dir backend --port 8001
    (or: python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8001)

Endpoints
---------
GET  /api/health                      service + provider status (never exposes secrets)
POST /api/chat                        { message, conversation_id?, history?, previous_filters? }
GET  /api/listings                    deterministic search (same rules as the website)
GET  /api/listings/{listing_id}       one listing

Security notes
--------------
* The AI provider key is read from the environment only and never appears in a
  response, a log line or a file in this repository.
* Message content is not logged; only status codes and error codes are.
* Requests are rate limited per client IP.
* All model output is validated as strict JSON and the search itself runs in
  this process against the local dataset — the model cannot run queries.
"""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import errors, listings
from .ai import build_provider
from .chat import ChatRequest, ChatService
from .config import Settings
from .knowledge import KnowledgeBase
from .ratelimit import SlidingWindowLimiter

logger = logging.getLogger("melkino.api")

settings: Settings = Settings.from_env()
dataset: listings.Dataset = listings.Dataset.load(settings.data_file)
knowledge: KnowledgeBase = KnowledgeBase.from_file(settings.knowledge_file)
provider = build_provider(settings)
chat = ChatService(settings, dataset, knowledge, provider)
limiter = SlidingWindowLimiter(settings.rate_limit_per_minute, settings.rate_limit_window_seconds)

app = FastAPI(
    title="MELKINO AI service",
    version="1.0.0",
    description="Isolated AI backend for the MELKINO real-estate assistant (frontend stays static).",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

if "*" in settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    if request.url.path.startswith("/api"):
        # chat replies are per-user: never cacheable by a shared cache
        response.headers.setdefault("Cache-Control", "no-store")
    else:
        response.headers.setdefault("Cache-Control", "no-cache")
    response.headers.setdefault("X-MELKINO-AI-MODE", chat.mode)
    return response


class ChatIn(BaseModel):
    message: str = Field(default="", max_length=10000)
    conversation_id: str = Field(default="", max_length=64)
    history: list[dict] = Field(default_factory=list)
    previous_filters: dict | None = None


@app.get("/api/health")
def health() -> dict:
    info = settings.redacted()
    info.update(
        {
            "status": "ok" if info["key_configured"] or info["provider"] == "fake" else "unconfigured",
            "listings": len(dataset.listings),
            "dataset_source": dataset.source,
            "dataset_hash": dataset.source_hash[:12],
            "knowledge_sections": len(knowledge.sections),
        }
    )
    return info


@app.post("/api/chat")
def chat_endpoint(payload: ChatIn, request: Request) -> JSONResponse:
    client_ip = request.client.host if request.client else "unknown"
    allowed, retry_after = limiter.check(client_ip)
    if not allowed:
        error = errors.client_rate_limited(retry_after)
        return JSONResponse(status_code=429, content=error.to_dict(), headers={"Retry-After": str(retry_after)})
    try:
        result = chat.handle(
            ChatRequest(
                message=payload.message,
                conversation_id=payload.conversation_id,
                history=payload.history,
                previous_filters=payload.previous_filters,
            )
        )
    except errors.AIError as error:
        logger.info("chat rejected code=%s status=%s", error.code, error.status)
        headers = {"Retry-After": "30"} if error.code == "provider_rate_limit" else None
        return JSONResponse(status_code=error.status, content=error.to_dict(), headers=headers)
    return JSONResponse(status_code=200, content=result)


@app.get("/api/listings")
def listings_endpoint(
    transaction: str = "",
    city: str = "",
    type: str = "",
    neighborhood: str = "",
    min_price: float | None = None,
    max_price: float | None = None,
    min_area: float | None = None,
    max_area: float | None = None,
    bedrooms: int | None = None,
    amenities: str = "",
    limit: int = 12,
) -> dict:
    filters = listings.parse_filters(
        {
            "transaction_type": transaction,
            "property_type": type,
            "city": city,
            "neighborhood": neighborhood,
            "min_price": min_price,
            "max_price": max_price,
            "min_area": min_area,
            "max_area": max_area,
            "bedrooms": bedrooms,
            "amenities": [item for item in amenities.split(",") if item],
        }
    )
    results = listings.search(dataset, filters, sort="relevant", limit=max(0, min(limit, 50)))
    return {
        "filters": filters.to_dict(),
        "count": len(results),
        "results": [listings.card(item) for item in results],
    }


@app.get("/api/listings/{listing_id}")
def listing_endpoint(listing_id: str) -> JSONResponse:
    listing = dataset.get(listing_id)
    if listing is None:
        return JSONResponse(status_code=404, content={"error": {"code": "not_found", "message": "آگهی با این شناسه در اطلاعات موجود نیست."}})
    return JSONResponse(status_code=200, content={"listing": listings.card(listing), "details": listings.property_payload(listing)})

# ---------------------------------------------------------------------------
# Optional static hosting of the MELKINO site (same origin as the API).
# The API routes above are registered first, so /api/* always wins.
# ---------------------------------------------------------------------------
if settings.serve_static and settings.site_root.is_dir():
    from fastapi.staticfiles import StaticFiles

    app.mount("/", StaticFiles(directory=str(settings.site_root), html=True), name="site")
