"""Google Search Console SEO Auditor for Global Pulse.

Fetches Search Analytics (queries, pages, CTR, position) and Sitemap status
via the Google Search Console API using a Google Service Account.
"""

import argparse
from datetime import date, timedelta
import json
import os
import requests
from google.oauth2 import service_account
from google.auth.transport.requests import Request


SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly"]


def get_access_token(sa_path: str) -> str:
    creds = service_account.Credentials.from_service_account_file(
        sa_path, scopes=SCOPES
    )
    creds.refresh(Request())
    return creds.token


def fetch_search_analytics(site_url: str, token: str, days: int = 28):
    end = date.today()
    start = end - timedelta(days=days)
    api = (
        "https://www.googleapis.com/webmasters/v3/sites/"
        f"{requests.utils.quote(site_url, safe='')}/searchAnalytics/query"
    )
    resp = requests.post(
        api,
        headers={"Authorization": f"Bearer {token}"},
        json={
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "dimensions": ["query", "page"],
            "rowLimit": 50,
        },
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json().get("rows", [])


def main():
    parser = argparse.ArgumentParser(description="Audit Google Search Console SEO metrics.")
    parser.add_argument(
        "--site",
        default=os.getenv("NEXT_PUBLIC_SITE_URL", "https://globalpulsedaily.co.in/"),
    )
    parser.add_argument(
        "--sa-file",
        default=os.getenv("GOOGLE_APPLICATION_CREDENTIALS", ""),
    )
    args = parser.parse_args()

    if not args.sa_file or not os.path.exists(args.sa_file):
        print("Provide --sa-file path to your service account JSON.")
        return

    token = get_access_token(args.sa_file)
    rows = fetch_search_analytics(args.site, token)

    print(f"Found {len(rows)} Search Console query/page rows for {args.site}.")
    striking_distance = [
        r for r in rows if 8.0 <= r.get("position", 99) <= 20.0 and r.get("impressions", 0) >= 10
    ]
    low_ctr = [
        r for r in rows if r.get("impressions", 0) >= 50 and r.get("ctr", 0) < 0.02
    ]

    print("\n--- Striking Distance Keywords (Pos 8-20) ---")
    for r in striking_distance[:10]:
        print(json.dumps(r))

    print("\n--- Low CTR Pages (Impressions >= 50, CTR < 2%) ---")
    for r in low_ctr[:10]:
        print(json.dumps(r))


if __name__ == "__main__":
    main()
