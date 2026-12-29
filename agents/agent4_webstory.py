"""Agent 4 (Web Story Generator): Build 5-slide visual Web Stories (max 5/day)."""

import re
from typing import Any, Dict, List


def _split_sentences(text: str) -> List[str]:
    clean = re.sub(r"#{1,6}\s+", "", text)
    clean = re.sub(r"\*\*|\*|`|>", "", clean)
    clean = re.sub(r"\s+", " ", clean).strip()
    sentences = re.split(r"(?<=[.!?])\s+", clean)
    return [s.strip() for s in sentences if len(s.strip()) > 25]


def build_web_story(article: Dict[str, Any]) -> Dict[str, Any]:
    """Convert an article into a 4-5 slide visual Web Story."""
    title = article["title"]
    subtitle = article.get("subtitle") or article.get("excerpt") or title
    img = article.get("featuredImage", {})
    cover_url = img.get("url") or "/images/hero-summit.jpg"
    credit = img.get("credit") or "Global Pulse"

    sentences = _split_sentences(article.get("content", ""))
    slides = [
        {
            "headline": title,
            "text": subtitle[:180],
            "imageUrl": cover_url,
            "credit": credit,
        }
    ]

    slide_titles = ["Key Development", "Context & Impact", "What Happens Next"]
    for i, heading in enumerate(slide_titles):
        if i < len(sentences):
            slides.append(
                {
                    "headline": heading,
                    "text": sentences[i][:190],
                    "imageUrl": cover_url,
                    "credit": credit,
                }
            )

    slides.append(
        {
            "headline": "Read Full Report",
            "text": f"By {article.get('authorName', 'Global Pulse Desk')} · Tap below for full sources and analysis.",
            "imageUrl": cover_url,
            "credit": "Global Pulse Daily",
        }
    )

    return {
        "id": f"ws-{article['id']}",
        "slug": article["slug"],
        "title": title,
        "coverImage": cover_url,
        "category": article.get("category", "trending"),
        "authorName": article.get("authorName", "Sofia Alvarez"),
        "authorSlug": article.get("authorSlug", "sofia-alvarez"),
        "articleSlug": article["slug"] if article.get("status") == "published" else None,
        "slides": slides,
    }
