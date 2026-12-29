"""Orchestrator for Global Pulse automated news & SEO agents (Agent 1 -> 2 -> 3)."""

import argparse
import os
from dotenv import load_dotenv

from agent1_fetcher import fetch_trending_stories
from agent2_rewriter import rewrite_and_fact_check
from agent3_seo import optimize_seo
from api_store import fetch_agent_context, post_draft_article
from firebase_store import (
    get_existing_source_hashes,
    get_firestore_client,
    get_published_articles_index,
    load_automation_config,
    save_draft_article,
)


def main() -> None:
    load_dotenv()
    load_dotenv(".env.local")
    parser = argparse.ArgumentParser(description="Run Global Pulse news automation pipeline.")
    parser.add_argument("--dry-run", action="store_true", help="Run without writing to database.")
    args = parser.parse_args()

    use_api = bool(os.getenv("GLOBAL_PULSE_API_URL") and os.getenv("AGENTS_API_KEY"))

    if not args.dry_run and use_api:
        print("[Pipeline] Connected to Global Pulse Cloudflare D1 API.")
        ctx = fetch_agent_context() or {}
        feeds = ctx.get("feeds", [])
        settings = ctx.get("settings", {})
        existing_hashes = set(ctx.get("existingHashes", []))
        published_index = ctx.get("publishedIndex", [])
        db = None
    else:
        db = None if args.dry_run else get_firestore_client()
        if not args.dry_run and db is None:
            print("[Pipeline] No API/Firebase credentials found. Running in dry-run mode.")
        config = load_automation_config(db)
        feeds = config["feeds"]
        settings = config["settings"]
        existing_hashes = get_existing_source_hashes(db)
        published_index = get_published_articles_index(db)

    print(f"[Agent 1] Fetching from {len(feeds)} feed(s)...")
    stories = fetch_trending_stories(
        feeds=feeds,
        existing_hashes=existing_hashes,
        excluded_keywords=settings.get("excludedKeywords", []),
        max_items=int(settings.get("maxArticlesPerRun", 5)),
    )
    print(f"[Agent 1] Found {len(stories)} new unique story/stories.")

    for idx, story in enumerate(stories, start=1):
        print(f"[Agent 2] Rewriting ({idx}/{len(stories)}): {story['raw_title']}")
        draft = rewrite_and_fact_check(story)

        print("[Agent 3] Optimizing SEO & internal links...")
        optimized = optimize_seo(draft, published_index)

        if not args.dry_run and use_api:
            doc_id = post_draft_article(optimized)
        else:
            doc_id = save_draft_article(db, optimized)

        print(f"[Pipeline] Saved draft '{optimized['title']}' -> {doc_id} (status=draft)")

    print("Pipeline complete.")


if __name__ == "__main__":
    main()
