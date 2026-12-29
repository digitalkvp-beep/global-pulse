"""HTTP API client for Global Pulse automation agents (Cloudflare D1 backend)."""

import os
from typing import Any, Dict, List, Optional, Set

import requests


def is_api_configured() -> bool:
    return Boolean(os.getenv("GLOBAL_PULSE_API_URL") and os.getenv("AGENTS_API_KEY"))


def _headers() -> Dict[str, str]:
    key = os.getenv("AGENTS_API_KEY", "")
    return {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }


def _endpoint() -> str:
    base = os.getenv("GLOBAL_PULSE_API_URL", "").rstrip("/")
    return f"{base}/api/agents"


def fetch_agent_context() -> Optional[Dict[str, Any]]:
    """Fetch enabled feeds, settings, existing sourceHashes, and published articles index."""
    if not (os.getenv("GLOBAL_PULSE_API_URL") and os.getenv("AGENTS_API_KEY")):
        return None
    resp = requests.get(_endpoint(), headers=_headers(), timeout=30)
    resp.raise_for_status()
    return resp.json()


def post_draft_article(article: Dict[str, Any]) -> str:
    """Save an AI-generated draft to Cloudflare D1 via POST /api/agents."""
    article["status"] = "draft"
    article["aiGenerated"] = True
    resp = requests.post(_endpoint(), headers=_headers(), json=article, timeout=30)
    resp.raise_for_status()
    data = resp.json()
    return data.get("id", article["id"])
