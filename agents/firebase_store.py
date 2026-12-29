"""Shared Firestore & configuration helper for Global Pulse automation agents."""

import os
from typing import Any, Dict, List, Optional, Set

import firebase_admin
from firebase_admin import credentials, firestore


def get_firestore_client() -> Optional[firestore.Client]:
    """Initialize and return a Firestore client if Firebase Admin env vars are set."""
    project_id = os.getenv("FIREBASE_PROJECT_ID")
    client_email = os.getenv("FIREBASE_CLIENT_EMAIL")
    private_key = os.getenv("FIREBASE_PRIVATE_KEY", "").replace("\\n", "\n")

    if not (project_id and client_email and private_key):
        return None

    if not firebase_admin._apps:
        cred = credentials.Certificate(
            {
                "type": "service_account",
                "project_id": project_id,
                "private_key_id": "env-key",
                "private_key": private_key,
                "client_email": client_email,
                "client_id": "",
                "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                "token_uri": "https://oauth2.googleapis.com/token",
            }
        )
        firebase_admin.initialize_app(cred)

    return firestore.client()


def load_automation_config(db: Optional[firestore.Client]) -> Dict[str, Any]:
    """Load enabled RSS feed sources and automation settings from Firestore or defaults."""
    default_feeds = [
        {
            "id": "feed-1",
            "name": "Google News - Top Stories",
            "url": "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en",
            "category": "trending",
            "enabled": True,
        },
        {
            "id": "feed-2",
            "name": "Google News - Technology",
            "url": "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en",
            "category": "tech",
            "enabled": True,
        },
        {
            "id": "feed-3",
            "name": "Google News - Business",
            "url": "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en",
            "category": "business",
            "enabled": True,
        },
    ]
    default_settings = {
        "keywords": ["artificial intelligence", "semiconductors", "central bank", "global trade"],
        "excludedKeywords": ["sponsored", "casino", "betting", "celebrity gossip"],
        "maxArticlesPerRun": 5,
        "defaultAuthorId": "author-marcus-chen",
    }

    if db is None:
        return {"feeds": default_feeds, "settings": default_settings}

    feeds: List[Dict[str, Any]] = []
    for doc in db.collection("feed_sources").where("enabled", "==", True).stream():
        data = doc.to_dict()
        data["id"] = doc.id
        feeds.append(data)

    settings_doc = db.collection("settings").document("default").get()
    settings = settings_doc.to_dict() if settings_doc.exists else default_settings

    return {
        "feeds": feeds or default_feeds,
        "settings": settings or default_settings,
    }


def get_existing_source_hashes(db: Optional[firestore.Client]) -> Set[str]:
    """Return set of sourceHash values already stored in Firestore for deduplication."""
    if db is None:
        return set()
    hashes: Set[str] = set()
    for doc in db.collection("articles").select(["sourceHash"]).stream():
        h = doc.to_dict().get("sourceHash")
        if h:
            hashes.add(h)
    return hashes


def get_published_articles_index(db: Optional[firestore.Client]) -> List[Dict[str, str]]:
    """Fetch published article titles, slugs, and tags for internal linking."""
    if db is None:
        return []
    results: List[Dict[str, str]] = []
    query = db.collection("articles").where("status", "==", "published").limit(50)
    for doc in query.stream():
        data = doc.to_dict()
        results.append(
            {
                "title": data.get("title", ""),
                "slug": data.get("slug", ""),
                "category": data.get("category", ""),
                "tags": " ".join(data.get("tags", [])),
            }
        )
    return results


def save_draft_article(db: Optional[firestore.Client], article: Dict[str, Any]) -> str:
    """Persist an AI-generated article strictly as status='draft' (never auto-publish)."""
    article["status"] = "draft"
    article["aiGenerated"] = True

    if db is None:
        print(f"[DRY-RUN] Would save draft: {article['title']} (slug={article['slug']})")
        return article["id"]

    doc_ref = db.collection("articles").document(article["id"])
    doc_ref.set(article, merge=True)
    return article["id"]
