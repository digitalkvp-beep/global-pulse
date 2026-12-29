"""Orchestrator for Global Pulse automated news, SEO Pass Gate, and Web Stories pipeline."""

import argparse
import os
from dotenv import load_dotenv

from agent1_fetcher import fetch_trending_stories
from agent2_rewriter import rewrite_and_fact_check
from agent3_seo import optimize_seo
from agent4_webstory import build_web_story
from api_store import fetch_agent_context, post_article_with_gate, post_web_story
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
        published_today = int(ctx.get("publishedToday", 0))
        web_stories_today = int(ctx.get("webStoriesToday", 0))
        schedule = ctx.get("schedule", {})
        daily_limit = int(schedule.get("dailyArticleLimit", 10))
        ws_limit = int(schedule.get("dailyWebStoryLimit", 5))
        day_num = int(schedule.get("dayNumber", 1))
        print(
            f"[Schedule] Ramp Day {day_num}: Articles today {published_today}/{daily_limit} | "
            f"Web Stories today {web_stories_today}/{ws_limit}"
        )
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
        published_today = 0
        web_stories_today = 0
        daily_limit = 10
        ws_limit = 5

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
            allow_publish = published_today < daily_limit
            res = post_article_with_gate(optimized, auto_publish=allow_publish)
            final_status = res.get("status", "draft")
            gate = res.get("gate", {})
            published_today = int(res.get("publishedToday", published_today))
            print(
                f"[Pass Gate] '{optimized['title'][:60]}' -> status={final_status} "
                f"(score={gate.get('score', 0)}%, passed={gate.get('passed')})"
            )
            if not gate.get("passed") and gate.get("reasons"):
                print(f"            Reasons held as draft: {', '.join(gate['reasons'])}")

            # Agent 4: Auto-create up to 5 Web Stories/day
            if web_stories_today < ws_limit:
                ws = build_web_story(res.get("article", optimized))
                ws_res = post_web_story(ws)
                if not ws_res.get("skipped"):
                    web_stories_today = int(ws_res.get("webStoriesToday", web_stories_today + 1))
                    print(f"[Agent 4] Published Web Story ({web_stories_today}/{ws_limit}): {ws['slug']}")
        else:
            doc_id = save_draft_article(db, optimized)
            print(f"[Pipeline] Saved draft '{optimized['title']}' -> {doc_id}")

    print("Pipeline complete.")


if __name__ == "__main__":
    main()
