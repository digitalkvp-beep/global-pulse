"""Agent 2 (Rewriter & Fact-Checker): Produce original, neutral journalistic drafts."""

import json
import os
from datetime import datetime, timezone
from typing import Any, Dict

import requests


DEFAULT_AUTHORS = {
    "politics": ("author-elena-vance", "elena-vance", "Elena Vance", "/images/hero-summit.jpg"),
    "world": ("author-elena-vance", "elena-vance", "Elena Vance", "/images/hero-summit.jpg"),
    "tech": ("author-marcus-chen", "marcus-chen", "Marcus Chen", "/images/tech-chips.jpg"),
    "science": ("author-david-okafor", "david-okafor", "David Okafor", "/images/tech-chips.jpg"),
    "business": ("author-priya-nair", "priya-nair", "Priya Nair", "/images/markets-finance.jpg"),
    "sports": ("author-david-okafor", "david-okafor", "David Okafor", "/images/hero-summit.jpg"),
    "trending": ("author-marcus-chen", "marcus-chen", "Marcus Chen", "/images/hero-summit.jpg"),
}


def _call_gemini(prompt: str, api_key: str) -> str:
    if api_key.startswith("AQ."):
        url = (
            "https://aiplatform.googleapis.com/v1/publishers/google/models/"
            f"gemini-2.5-flash:generateContent?key={api_key}"
        )
        headers = {"Content-Type": "application/json"}
        payload = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.3,
                "responseMimeType": "application/json",
            },
        }
    else:
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            "gemini-2.5-flash:generateContent"
        )
        headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.3,
                "responseMimeType": "application/json",
            },
        }

    resp = requests.post(url, headers=headers, json=payload, timeout=45)
    resp.raise_for_status()
    data = resp.json()
    return data["candidates"][0]["content"]["parts"][0]["text"]


def _call_openai(prompt: str, api_key: str) -> str:
    resp = requests.post(
        "https://api.openai.com/v1/chat/completions",
        headers={"Authorization": f"Bearer {api_key}"},
        json={
            "model": "gpt-4o-mini",
            "temperature": 0.3,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "system",
                    "content": "You are a senior wire editor. Return valid JSON only.",
                },
                {"role": "user", "content": prompt},
            ],
        },
        timeout=45,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"]


def rewrite_and_fact_check(story: Dict[str, Any]) -> Dict[str, Any]:
    """Rewrite a fetched story into an original, neutral draft (status='draft')."""
    category = story.get("category", "trending")
    author_id, author_slug, author_name, fallback_img = DEFAULT_AUTHORS.get(
        category, DEFAULT_AUTHORS["trending"]
    )

    prompt = f"""
You are a senior journalist at Global Pulse. Rewrite the following news dispatch into an original,
value-added news article that strictly complies with Google News E-E-A-T and AdSense policies.

Rules:
- NO copy-pasting from the source. Synthesize facts in neutral, objective journalistic prose.
- Include 2-3 clear ## subheadings and short, readable paragraphs.
- Do NOT invent quotes or unverified statistics. Stick strictly to the facts provided.
- Return JSON with keys: "title", "subtitle", "excerpt", "content" (Markdown).

Source Title: {story['raw_title']}
Source Publisher: {story['publisher']}
Source Summary: {story['raw_summary']}
Source URL: {story['source_url']}
""".strip()

    gemini_key = os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")

    parsed: Dict[str, str] = {}
    try:
        if gemini_key:
            parsed = json.loads(_call_gemini(prompt, gemini_key))
        elif openai_key:
            parsed = json.loads(_call_openai(prompt, openai_key))
    except Exception as exc:
        status = getattr(getattr(exc, "response", None), "status_code", None)
        print(f"[Agent 2] AI API fallback triggered ({type(exc).__name__}, status={status})")

    title = parsed.get("title") or story["raw_title"]
    subtitle = parsed.get("subtitle") or (
        story["raw_summary"][:180] if story["raw_summary"] else f"Developing report from {story['publisher']}."
    )
    excerpt = parsed.get("excerpt") or subtitle
    content = parsed.get("content") or (
        f"{subtitle}\n\n"
        f"## Key Developments\n\n"
        f"According to initial reporting from {story['publisher']}, officials and industry observers are tracking this development closely.\n\n"
        f"## Context & Outlook\n\n"
        f"Editors should verify primary institutional statements via the attributed source link below before publishing."
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    word_count = len(content.split())

    resolved_img = story.get("resolved_image") or {
        "url": fallback_img,
        "alt": title,
        "caption": f"Editorial illustration for: {title}",
        "credit": "Global Pulse AI Desk (Pending Review)",
    }

    return {
        "id": f"art-{story['source_hash'][:12]}",
        "title": title,
        "subtitle": subtitle,
        "excerpt": excerpt,
        "content": content,
        "category": category,
        "tags": [category.capitalize()],
        "featuredImage": {
            "url": resolved_img.get("url", fallback_img),
            "alt": resolved_img.get("alt") or title,
            "caption": resolved_img.get("caption") or f"Editorial illustration for: {title}",
            "credit": resolved_img.get("credit") or "Global Pulse",
        },
        "authorId": author_id,
        "authorSlug": author_slug,
        "authorName": author_name,
        "status": "draft",  # STRICT: Never auto-publish
        "isBreaking": False,
        "isFeatured": False,
        "publishedAt": now_iso,
        "updatedAt": now_iso,
        "createdAt": now_iso,
        "sourceUrls": [
            {
                "title": story["raw_title"],
                "url": story["source_url"],
                "publisher": story["publisher"],
            }
        ],
        "sourceHash": story["source_hash"],
        "readingTimeMinutes": max(1, round(word_count / 220)),
        "aiGenerated": True,
    }
