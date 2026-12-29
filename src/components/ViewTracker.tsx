"use client";

import { useEffect } from "react";

export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    if (!slug) return;
    const key = `gp_viewed_${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Ignore sessionStorage restrictions
    }

    const referrer = typeof document !== "undefined" ? document.referrer || "" : "";

    fetch("/api/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, referrer }),
      keepalive: true,
    }).catch(() => {});
  }, [slug]);

  return null;
}
