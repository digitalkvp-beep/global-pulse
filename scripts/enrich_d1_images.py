"""Enrich existing Cloudflare D1 articles that still use default /images/ placeholders."""

import json
import subprocess
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "agents"))
from image_finder import resolve_story_image


def run_d1_sql(sql: str):
    res = subprocess.run(
        ["npx", "wrangler", "d1", "execute", "global-pulse-db", "--remote", "--json", "--command", sql],
        capture_output=True,
        text=True,
        check=True,
    )
    data = json.loads(res.stdout)
    return data[0].get("results", [])


def esc(val: str) -> str:
    return "'" + str(val).replace("'", "''") + "'"


def main():
    rows = run_d1_sql("SELECT id, title, featuredImage, sourceUrls FROM articles;")
    print(f"Found {len(rows)} articles in D1.")

    updated = 0
    for row in rows:
        img_obj = json.loads(row.get("featuredImage") or "{}")
        current_url = img_obj.get("url", "")
        if not current_url.startswith("/images/"):
            continue

        sources = json.loads(row.get("sourceUrls") or "[]")
        source_url = sources[0].get("url", "") if sources else ""
        publisher = sources[0].get("publisher", "Global Pulse") if sources else "Global Pulse"

        resolved = resolve_story_image(
            headline=row["title"],
            source_url=source_url,
            publisher=publisher,
            fallback_url=current_url,
        )

        if resolved["url"] != current_url:
            sql = (
                f"UPDATE articles SET featuredImage = {esc(json.dumps(resolved))} "
                f"WHERE id = {esc(row['id'])};"
            )
            run_d1_sql(sql)
            updated += 1
            print(f"  ✓ Updated {row['id']}: {resolved['url'][:80]} ({resolved['credit']})")
        else:
            print(f"  - Kept fallback for {row['id']}")

    print(f"Done! Enriched {updated} article(s) with related/person photos.")


if __name__ == "__main__":
    main()
