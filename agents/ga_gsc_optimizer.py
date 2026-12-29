"""Combined Google Analytics 4 + Google Search Console Content Optimizer for Global Pulse.

Pulls:
1. GA4 Data API (screenPageViews, activeUsers, averageSessionDuration, engagementRate)
2. Google Search Console API (queries, pages, impressions, clicks, CTR, position)

Outputs actionable SEO & engagement recommendations to boost rankings and traffic.
"""

import argparse
from datetime import date, timedelta
import json
import os
import requests
from google.oauth2 import service_account
from google.auth.transport.requests import Request


SCOPES = [
    "https://www.googleapis.com/auth/webmasters.readonly",
    "https://www.googleapis.com/auth/analytics.readonly",
]


def get_access_token(sa_path: str) -> str:
    creds = service_account.Credentials.from_service_account_file(
        sa_path, scopes=SCOPES
    )
    creds.refresh(Request())
    return creds.token


def fetch_ga4_report(property_id: str, token: str, days: int = 28):
    url = f"https://analyticsdata.googleapis.com/v1beta/properties/{property_id}:runReport"
    resp = requests.post(
        url,
        headers={"Authorization": f"Bearer {token}"},
        json={
            "dateRanges": [{"startDate": f"{days}daysAgo", "endDate": "today"}],
            "dimensions": [{"name": "pagePath"}, {"name": "pageTitle"}],
            "metrics": [
                {"name": "screenPageViews"},
                {"name": "activeUsers"},
                {"name": "averageSessionDuration"},
                {"name": "engagementRate"},
            ],
            "orderBys": [{"metric": {"metricName": "screenPageViews"}, "desc": True}],
            "limit": 30,
        },
        timeout=30,
    )
    resp.raise_for_status()
    rows = []
    for row in resp.json().get("rows", []):
        dims = row.get("dimensionValues", [])
        mets = row.get("metricValues", [])
        rows.append(
            {
                "path": dims[0]["value"] if len(dims) > 0 else "",
                "title": dims[1]["value"] if len(dims) > 1 else "",
                "views": int(float(mets[0]["value"])) if len(mets) > 0 else 0,
                "users": int(float(mets[1]["value"])) if len(mets) > 1 else 0,
                "avgDurationSec": round(float(mets[2]["value"]), 1) if len(mets) > 2 else 0.0,
                "engagementRate": round(float(mets[3]["value"]) * 100, 1) if len(mets) > 3 else 0.0,
            }
        )
    return rows


def fetch_gsc_report(site_url: str, token: str, days: int = 28):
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
    parser = argparse.ArgumentParser(description="Analyze GA4 + Search Console data.")
    parser.add_argument("--site", default=os.getenv("NEXT_PUBLIC_SITE_URL", "https://globalpulsedaily.co.in/"))
    parser.add_argument("--ga4-property", default=os.getenv("GA4_PROPERTY_ID", ""))
    parser.add_argument("--sa-file", default=os.getenv("GOOGLE_APPLICATION_CREDENTIALS", ""))
    args = parser.parse_args()

    if not args.sa_file or not os.path.exists(args.sa_file):
        print("Provide --sa-file path to your Google service account JSON.")
        return

    token = get_access_token(args.sa_file)

    if args.ga4_property:
        ga_rows = fetch_ga4_report(args.ga4_property, token)
        print(f"=== GA4 Top Pages ({len(ga_rows)} rows) ===")
        for r in ga_rows[:10]:
            print(json.dumps(r))
        low_eng = [r for r in ga_rows if r["views"] >= 20 and r["engagementRate"] < 40.0]
        if low_eng:
            print("\n--- High-Traffic / Low-Engagement Pages (Expand Content & Internal Links) ---")
            for r in low_eng[:5]:
                print(json.dumps(r))
    else:
        print("GA4_PROPERTY_ID not set; skipping GA4 report.")

    gsc_rows = fetch_gsc_report(args.site, token)
    print(f"\n=== Search Console Queries ({len(gsc_rows)} rows) ===")
    striking = [r for r in gsc_rows if 8.0 <= r.get("position", 99) <= 20.0 and r.get("impressions", 0) >= 10]
    low_ctr = [r for r in gsc_rows if r.get("impressions", 0) >= 50 and r.get("ctr", 0) < 0.02]
    print("Striking Distance (Pos 8-20):", len(striking))
    for r in striking[:10]:
        print(json.dumps(r))
    print("Low CTR (<2%):", len(low_ctr))
    for r in low_ctr[:10]:
        print(json.dumps(r))


if __name__ == "__main__":
    main()
