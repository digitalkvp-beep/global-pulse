"""HTTP API client for Global Pulse automation agents (Cloudflare D1 backend)."""

import os
from typing import Any, Dict, Optional

import requests


def is_api_configured() -> bool:
    return bool(os.getenv("GLOBAL_PULSE_API_URL") and os.getenv("AGENTS_API_KEY"))


def _headers() -> Dict[str, str]:
    key = os.getenv("AGENTS_API_KEY", "")
    return {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }


def _base_url() -> str:
    return os.getenv("GLOBAL_PULSE_API_URL", "").rstrip("/")


def fetch_agent_context() -> Optional[Dict[str, Any]]:
    """Fetch enabled feeds, settings, hashes, published index, and daily ramp limits."""
    if not is_api_configured():
        return None
    resp = requests.get(f"{_base_url()}/api/agents", headers=_headers(), timeout=30)
    resp.raise_for_status()
    return resp.json()


def post_article_with_gate(article: Dict[str, Any], auto_publish: bool = True) -> Dict[str, Any]:
    """Submit article to /api/agents where SEO Pass Gate & daily ramp cap decide published vs draft."""
    payload = {**article, "autoPublish": auto_publish}
    resp = requests.post(
        f"{_base_url()}/api/agents",
        headers=_headers(),
        json=payload,
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


def post_web_story(story: Dict[str, Any]) -> Dict[str, Any]:
    """Submit a Web Story to /api/agents/web-stories (enforces 5/day cap)."""
    resp = requests.post(
        f"{_base_url()}/api/agents/web-stories",
        headers=_headers(),
        json=story,
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()
