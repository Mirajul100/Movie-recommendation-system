"""
Watchmode integration -- "Where to Watch" (legal streaming availability).

This is deliberately NOT a video source: Watchmode doesn't host or stream
any video. It's a metadata API that tells you which legitimate services
(Netflix, Prime Video, iTunes, Tubi, ...) currently carry a given title, and
under what model (subscription / free-with-ads / rent / buy), plus a link
out to that provider. We use it to render "Stream on Netflix" / "Rent on
Prime Video -- $3.99" badges that deep-link off-site; we never proxy,
embed, or download the underlying video ourselves.

Mirrors tmdb.py's shape on purpose: one pooled httpx client, a semaphore to
stay under Watchmode's rate limit, and the cache's get_or_set_variable_ttl
so a genuine result is cached longer than an error/miss (which retries
sooner instead of pinning a transient failure in place).
"""
import asyncio
import logging
import os
from typing import Optional, Tuple
from urllib.parse import urlsplit

import httpx
from dotenv import load_dotenv

from .cache import watch_mode_cache

load_dotenv()

WATCHMODE_API_KEY = os.getenv("WATCHMODE_API")
WATCHMODE_BASE = (
    os.getenv("WATCHMODE_BASE") or "https://api.watchmode.com/v1"
).rstrip("/")
WATCHMODE_REGION = (
    os.getenv("WATCHMODE_REGION") or os.getenv("WATCHMODE_REGIOAN") or "US"
).upper()

logger = logging.getLogger(__name__)

CACHE_TTL = 60 * 60 * 12   # 12h -- source lineups shift daily at most
ERROR_CACHE_TTL = 60       # 1min for errors/failures, so we retry soon

# Watchmode's raw `type` field -> the bucket label we group badges under.
# Anything not in this map (e.g. regional oddities) is dropped rather than
# shown, so the UI only ever offers users well-understood categories.
SOURCE_TYPE_LABELS = {
    "sub": "Stream",   # included with an existing subscription
    "free": "Free",    # free, ad-supported (Tubi, Pluto, etc.)
    "rent": "Rent",
    "buy": "Buy",
}

_EMPTY = {"available": False, "providers": {}}

_client: Optional[httpx.AsyncClient] = None
_semaphore = asyncio.Semaphore(10)


def get_client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(
            timeout=6.0,
            limits=httpx.Limits(max_connections=30, max_keepalive_connections=10),
        )
    return _client


async def close_client() -> None:
    """Call from the app's shutdown hook, same as tmdb.close_client()."""
    global _client
    if _client is not None:
        await _client.aclose()
        _client = None


async def _search_watchmode_id(client: httpx.AsyncClient, title: str) -> Optional[int]:
    resp = await client.get(
        f"{WATCHMODE_BASE}/search/",
        params={
            "apiKey": WATCHMODE_API_KEY,
            "search_field": "name",
            "search_value": title,
            "types": "movie",
        },
    )
    resp.raise_for_status()
    results = resp.json().get("title_results", [])
    return results[0]["id"] if results else None


async def _fetch_sources_raw(client: httpx.AsyncClient, watchmode_id: int) -> list:
    resp = await client.get(
        f"{WATCHMODE_BASE}/title/{watchmode_id}/sources/",
        params={"apiKey": WATCHMODE_API_KEY, "regions": WATCHMODE_REGION},
    )
    resp.raise_for_status()
    return resp.json()


def _normalize(raw_sources: list) -> dict:
    """Group raw Watchmode rows into Stream/Free/Rent/Buy buckets: configured
    region only, deduped per (bucket, provider) keeping the cheapest price,
    shaped as plain link-out badges for the frontend."""
    buckets = {"Stream": [], "Free": [], "Rent": [], "Buy": []}
    seen = set()
    for s in raw_sources:
        region = s.get("region")
        if region and region != WATCHMODE_REGION:
            continue
        label = SOURCE_TYPE_LABELS.get(s.get("type"))
        url = s.get("web_url")
        try:
            parsed_url = urlsplit(url) if isinstance(url, str) else None
        except ValueError:
            continue
        if (
            not label
            or not parsed_url
            or parsed_url.scheme != "https"
            or not parsed_url.netloc
            or parsed_url.username
            or parsed_url.password
        ):
            continue
        dedupe_key = (label, s.get("name"))
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        buckets[label].append({
            "provider": s.get("name"),
            "url": url,
            "price": s.get("price"),
            "format": s.get("format"),
        })
    for label, rows in buckets.items():
        rows.sort(key=lambda r: (r["price"] is None, r["price"] or 0))
    return buckets


async def _fetch_from_watchmode(title: str) -> Tuple[dict, float]:
    """Actual network calls. Only runs on a cache miss -- concurrent callers
    for the same title share one in-flight lookup via the cache's lock."""
    client = get_client()
    async with _semaphore:
        try:
            wm_id = await _search_watchmode_id(client, title)
            if wm_id is None:
                logger.info("Watchmode: no match for %r", title)
                return dict(_EMPTY), CACHE_TTL

            raw = await _fetch_sources_raw(client, wm_id)
            buckets = _normalize(raw)
            available = any(buckets.values())
            return {"available": available, "providers": buckets}, CACHE_TTL

        except httpx.HTTPStatusError as e:
            logger.warning(
                "Watchmode HTTP %s for %r: %s",
                e.response.status_code, title, e.response.text[:300],
            )
            return dict(_EMPTY), ERROR_CACHE_TTL

        except httpx.HTTPError as e:
            logger.warning("Watchmode request failed for %r: %s", title, e)
            return dict(_EMPTY), ERROR_CACHE_TTL

        except (KeyError, IndexError) as e:
            logger.warning("Watchmode response shape unexpected for %r: %s", title, e)
            return dict(_EMPTY), ERROR_CACHE_TTL


async def get_watch_providers(title: str) -> dict:
    """Returns {"available": bool, "providers": {"Stream": [...], "Free": [...],
    "Rent": [...], "Buy": [...]}} for a title. Empty/unavailable if Watchmode
    has no match, the key isn't configured, or the request fails.

    Cached (success 12h, failure 1min) with stampede protection, same
    pattern as tmdb.enrich_by_title.
    """
    if not WATCHMODE_API_KEY:
        logger.warning("WATCHMODE_API env var is not set; skipping lookup for %r", title)
        return dict(_EMPTY)

    key = ("watch_mode_title", title)

    async def factory() -> Tuple[dict, float]:
        return await _fetch_from_watchmode(title)

    result = await watch_mode_cache.get_or_set_variable_ttl(key, factory)
    # Shallow-copy so a caller mutating the dict never corrupts the shared
    # cached entry (same defensive copy tmdb.enrich_by_title does).
    out = dict(result)
    out["providers"] = {k: list(v) for k, v in out.get("providers", {}).items()}
    return out
