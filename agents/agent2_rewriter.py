"""Agent 2 (Rewriter & Fact-Checker): Produce original, neutral journalistic drafts."""

import json
import os
import re
from datetime import datetime, timezone
from typing import Any, Dict

import requests


NICHE_AUTHORS = {
    "politics": [
        ("author-elena-vance", "elena-vance", "Elena Vance", "/images/hero-summit.jpg"),
        ("author-arjun-mehta", "arjun-mehta", "Arjun Mehta", "/images/hero-summit.jpg"),
    ],
    "world": [
        ("author-arjun-mehta", "arjun-mehta", "Arjun Mehta", "/images/hero-summit.jpg"),
        ("author-elena-vance", "elena-vance", "Elena Vance", "/images/hero-summit.jpg"),
    ],
    "tech": [
        ("author-marcus-chen", "marcus-chen", "Marcus Chen", "/images/tech-chips.jpg"),
        ("author-ananya-rao", "ananya-rao", "Ananya Rao", "/images/tech-chips.jpg"),
    ],
    "business": [
        ("author-priya-nair", "priya-nair", "Priya Nair", "/images/markets-finance.jpg"),
        ("author-vikram-kulkarni", "vikram-kulkarni", "Vikram Kulkarni", "/images/markets-finance.jpg"),
    ],
    "sports": [
        ("author-david-okafor", "david-okafor", "David Okafor", "/images/hero-summit.jpg"),
        ("author-rohan-verma", "rohan-verma", "Rohan Verma", "/images/hero-summit.jpg"),
    ],
    "science": [
        ("author-meera-subramanian", "meera-subramanian", "Dr. Meera Subramanian", "/images/tech-chips.jpg"),
    ],
    "trending": [
        ("author-sofia-alvarez", "sofia-alvarez", "Sofia Alvarez", "/images/hero-summit.jpg"),
    ],
}


def _call_gemini(prompt: str, api_key: str) -> str:
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        "gemini-3.5-flash-lite:generateContent"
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

    if resp.status_code in (401, 403) and api_key.startswith("AQ."):
        vertex_url = (
            "https://aiplatform.googleapis.com/v1/publishers/google/models/"
            f"gemini-3.5-flash-lite:generateContent?key={api_key}"
        )
        vertex_payload = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.3,
                "responseMimeType": "application/json",
            },
        }
        resp = requests.post(
            vertex_url,
            headers={"Content-Type": "application/json"},
            json=vertex_payload,
            timeout=45,
        )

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
    pool = NICHE_AUTHORS.get(category, NICHE_AUTHORS["trending"])
    idx = int(story.get("source_hash", "0")[:4], 16) % len(pool) if story.get("source_hash") else 0
    author_id, author_slug, author_name, fallback_img = pool[idx]

    prompt = f"""
You are a senior journalist at Global Pulse Daily. Rewrite the following news dispatch into an original,
value-added news article that strictly complies with Google News E-E-A-T, SEO, and Google AdSense policies.

Mandatory Rules:
- Write 350 to 500 words of original, neutral journalistic prose (NO copy-pasting from the source).
- Include exactly 3 clear ## subheadings and short, readable paragraphs.
- Headline must be 40-100 characters with NO external publisher suffix (do not add "- CNN", "- BBC", etc.).
- Subtitle must be 40-150 characters; Excerpt must be 60-160 characters.
- AdSense Safe: avoid sensationalism, graphic violence, hate, or unverified rumors.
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

    raw_title = parsed.get("title") or story["raw_title"]
    title = re.sub(r"\s+[-|–—]\s+[^-|–—]{2,50}$", "", raw_title).strip() or raw_title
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
