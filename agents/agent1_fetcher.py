"""Agent 1 (Fetcher): Fetch trending stories from RSS/Google News feeds & deduplicate."""

import hashlib
import re
from typing import Any, Dict, List, Set

import feedparser
from bs4 import BeautifulSoup
from image_finder import resolve_story_image


def compute_source_hash(url: str, title: str) -> str:
    """Create a deterministic SHA-256 hash from normalized URL + title."""
    norm_title = re.sub(r"\s+", " ", title.strip().lower())
    norm_url = url.strip().lower().split("?")[0]
    raw = f"{norm_url}::{norm_title}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]


def clean_html(raw_html: str) -> str:
    """Strip HTML tags from RSS summaries."""
    if not raw_html:
        return ""
    soup = BeautifulSoup(raw_html, "html.parser")
    return re.sub(r"\s+", " ", soup.get_text(" ", strip=True))


def fetch_trending_stories(
    feeds: List[Dict[str, Any]],
    existing_hashes: Set[str],
    excluded_keywords: List[str],
    max_items: int = 5,
) -> List[Dict[str, Any]]:
    """Fetch RSS entries, filter blocked keywords, and prevent duplicates."""
    collected: List[Dict[str, Any]] = []
    seen_in_run: Set[str] = set()
    blocked = [k.lower() for k in excluded_keywords if k.strip()]

    for feed_cfg in feeds:
        if not feed_cfg.get("enabled", True):
            continue
        feed_url = feed_cfg.get("url", "")
        if not feed_url:
            continue

        parsed = feedparser.parse(feed_url)
        for entry in parsed.entries[:10]:
            raw_entry_title = (entry.get("title") or "").strip()
            title = re.sub(r"\s+[-|–—]\s+[^-|–—]{2,50}$", "", raw_entry_title).strip() or raw_entry_title
            link = (entry.get("link") or "").strip()
            summary = clean_html(entry.get("summary") or entry.get("description") or "")

            if not title or not link:
                continue

            lower_blob = f"{title} {summary}".lower()
            if any(bad in lower_blob for bad in blocked):
                continue

            source_hash = compute_source_hash(link, title)
            if source_hash in existing_hashes or source_hash in seen_in_run:
                continue

            seen_in_run.add(source_hash)
            publisher = ""
            if isinstance(entry.get("source"), dict):
                publisher = entry["source"].get("title", "")

            pub_name = publisher or feed_cfg.get("name", "News Wire")
            resolved_image = resolve_story_image(
                headline=title,
                source_url=link,
                publisher=pub_name,
                rss_entry=entry,
            )

            collected.append(
                {
                    "raw_title": title,
                    "raw_summary": summary,
                    "source_url": link,
                    "publisher": pub_name,
                    "category": feed_cfg.get("category", "trending"),
                    "source_hash": source_hash,
                    "resolved_image": resolved_image,
                }
            )

            if len(collected) >= max_items:
                return collected

    return collected
