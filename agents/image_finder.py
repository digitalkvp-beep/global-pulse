"""Smart image resolver for Global Pulse news articles.

Priority order:
1. Original article's og:image / twitter:image / RSS media:content (captures original person/event photos)
2. Wikipedia / Wikimedia Commons API lookup for named persons or key subjects in the headline
3. Category-matched editorial fallback image
"""

import re
from typing import Any, Dict, List, Optional
from urllib.parse import quote, urljoin

import requests
from bs4 import BeautifulSoup

USER_AGENT = (
    "Mozilla/5.0 (compatible; GlobalPulseBot/1.0; +https://globalpulsedaily.co.in)"
)

BLOCKED_IMAGE_PATTERNS = (
    "favicon",
    "logo",
    "brand",
    "sprite",
    "placeholder",
    "1x1",
    "pixel",
    "googleusercontent.com/s2/favicons",
    "lh3.googleusercontent.com",
    "news.google.com",
    ".svg",
)


def _is_valid_image_url(url: str) -> bool:
    if not url or not url.startswith("http"):
        return False
    lower = url.lower()
    return not any(bad in lower for bad in BLOCKED_IMAGE_PATTERNS)


def _extract_rss_image(entry: Dict[str, Any]) -> Optional[str]:
    for key in ("media_content", "media_thumbnail", "enclosures"):
        items = entry.get(key) or []
        if isinstance(items, list):
            for item in items:
                if isinstance(item, dict):
                    url = item.get("url") or item.get("href") or ""
                    if _is_valid_image_url(url):
                        return url
    return None


def _extract_og_image(article_url: str) -> Optional[str]:
    """Follow redirects on the source URL and extract og:image or twitter:image."""
    if not article_url:
        return None
    try:
        resp = requests.get(
            article_url,
            headers={"User-Agent": USER_AGENT},
            timeout=10,
            allow_redirects=True,
        )
        if resp.status_code >= 400 or "text/html" not in resp.headers.get("content-type", ""):
            return None

        soup = BeautifulSoup(resp.text[:150000], "html.parser")
        for attr, val in (
            ("property", "og:image"),
            ("name", "twitter:image"),
            ("property", "og:image:secure_url"),
            ("name", "twitter:image:src"),
        ):
            tag = soup.find("meta", attrs={attr: val})
            if tag and tag.get("content"):
                candidate = urljoin(resp.url, str(tag["content"]).strip())
                if _is_valid_image_url(candidate):
                    return candidate
    except Exception:
        return None
    return None


def _extract_wikipedia_entity_image(headline: str) -> Optional[Dict[str, str]]:
    """Search Wikipedia for a named person or primary subject in the headline and return its thumbnail."""
    # Strip trailing publisher name (" - BBC", " - CNN", etc.)
    clean_title = re.sub(r"\s+[-|–—]\s+[^-|–—]+$", "", headline).strip()

    # Only search capitalized proper nouns (persons, organizations, places, products)
    proper_nouns = re.findall(r"\b[A-Z][a-zA-Z0-9]+(?:\s+[A-Z][a-zA-Z0-9]+){1,2}\b", clean_title)
    candidates: List[str] = proper_nouns[:3]

    for query in candidates:
        if len(query) < 4:
            continue
        try:
            search_resp = requests.get(
                "https://en.wikipedia.org/w/api.php",
                params={
                    "action": "query",
                    "list": "search",
                    "srsearch": query,
                    "srlimit": 2,
                    "format": "json",
                },
                headers={"User-Agent": USER_AGENT},
                timeout=8,
            )
            if search_resp.status_code != 200:
                continue
            results = search_resp.json().get("query", {}).get("search", [])
            for item in results:
                page_title = item.get("title")
                if not page_title:
                    continue
                summary_resp = requests.get(
                    f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(page_title)}",
                    headers={"User-Agent": USER_AGENT},
                    timeout=8,
                )
                if summary_resp.status_code != 200:
                    continue
                data = summary_resp.json()
                img = (
                    data.get("originalimage", {}).get("source")
                    or data.get("thumbnail", {}).get("source")
                )
                if img and _is_valid_image_url(img):
                    return {
                        "url": img,
                        "credit": f"Wikimedia Commons / {page_title}",
                        "alt": f"{page_title} — {clean_title}",
                    }
        except Exception:
            continue
    return None


def resolve_story_image(
    headline: str,
    source_url: str,
    publisher: str,
    rss_entry: Optional[Dict[str, Any]] = None,
    fallback_url: str = "/images/hero-summit.jpg",
) -> Dict[str, str]:
    """Resolve the best related image for a news story."""
    # Priority 1A: RSS enclosure / media:content
    if rss_entry:
        rss_img = _extract_rss_image(rss_entry)
        if rss_img:
            return {
                "url": rss_img,
                "alt": headline,
                "caption": f"Photo via {publisher}",
                "credit": publisher,
            }

    # Priority 1B: Original article og:image / twitter:image (often contains original person/event photo)
    og_img = _extract_og_image(source_url)
    if og_img:
        return {
            "url": og_img,
            "alt": headline,
            "caption": f"Reported by {publisher}",
            "credit": publisher,
        }

    # Priority 2: Wikipedia / Wikimedia photo of named person or subject in headline
    wiki_img = _extract_wikipedia_entity_image(headline)
    if wiki_img:
        return {
            "url": wiki_img["url"],
            "alt": wiki_img["alt"],
            "caption": headline,
            "credit": wiki_img["credit"],
        }

    # Priority 3: Editorial fallback
    return {
        "url": fallback_url,
        "alt": headline,
        "caption": f"Editorial illustration for: {headline}",
        "credit": "Global Pulse Editorial",
    }
