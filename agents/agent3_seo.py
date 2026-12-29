"""Agent 3 (SEO Optimizer): Generate Meta Title, Meta Description, Slug, Tags, and Internal Links."""

import re
from typing import Any, Dict, List


STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "from", "into", "over",
    "after", "amid", "says", "will", "have", "has", "are", "was", "were",
}


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9\s-]", "", text.lower().strip())
    s = re.sub(r"\s+", "-", s)
    s = re.sub(r"-+", "-", s).strip("-")
    return s[:120] or "news-dispatch"


def extract_keywords(title: str, category: str) -> List[str]:
    words = re.findall(r"[A-Za-z0-9]{3,}", title)
    tags: List[str] = [category.capitalize()]
    for w in words:
        lw = w.lower()
        if lw not in STOP_WORDS and w.capitalize() not in tags:
            tags.append(w.capitalize())
        if len(tags) >= 5:
            break
    return tags


def optimize_seo(
    draft: Dict[str, Any],
    published_index: List[Dict[str, str]],
) -> Dict[str, Any]:
    """Attach SEO metadata, URL slug, tags, and 2-3 internal link suggestions."""
    title = draft["title"]
    excerpt = draft.get("excerpt") or draft.get("subtitle") or title

    slug = slugify(title)
    meta_title = title[:57].rstrip() + "..." if len(title) > 60 else title
    meta_desc = excerpt[:157].rstrip() + "..." if len(excerpt) > 160 else excerpt
    tags = extract_keywords(title, draft.get("category", "trending"))
    focus_keyword = " ".join(tags[1:3]).lower() if len(tags) >= 3 else tags[0].lower()

    # Match 2-3 existing published articles by category or overlapping keywords
    draft_tokens = set(re.findall(r"[a-z0-9]{4,}", title.lower()))
    scored = []
    for pub in published_index:
        if pub.get("slug") == slug:
            continue
        score = 0
        if pub.get("category") == draft.get("category"):
            score += 3
        pub_tokens = set(
            re.findall(r"[a-z0-9]{4,}", f"{pub.get('title', '')} {pub.get('tags', '')}".lower())
        )
        score += len(draft_tokens & pub_tokens) * 2
        if score > 0:
            scored.append((score, pub))

    scored.sort(key=lambda x: x[0], reverse=True)
    internal_links = [
        {"title": item["title"], "slug": item["slug"]}
        for _, item in scored[:3]
    ]

    draft["slug"] = slug
    draft["tags"] = tags
    draft["seo"] = {
        "metaTitle": meta_title,
        "metaDescription": meta_desc,
        "focusKeyword": focus_keyword,
        "internalLinks": internal_links,
    }
    return draft
