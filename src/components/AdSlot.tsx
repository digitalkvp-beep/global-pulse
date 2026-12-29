"use client";

import { useEffect } from "react";

interface AdSlotProps {
  slotName: string;
  slotId?: string;
  format?: "leaderboard" | "rectangle" | "in-article";
}

export function AdSlot({
  slotName,
  slotId,
  format = "leaderboard",
}: AdSlotProps) {
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;

  useEffect(() => {
    if (!clientId || !slotId) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense push errors in dev/adblockers
    }
  }, [clientId, slotId]);

  const heightClass =
    format === "rectangle"
      ? "min-h-[250px]"
      : format === "in-article"
      ? "min-h-[120px]"
      : "min-h-[90px]";

  if (clientId && slotId) {
    return (
      <aside
        aria-label={`Advertisement - ${slotName}`}
        className={`my-6 w-full flex flex-col items-center justify-center overflow-hidden ${heightClass}`}
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-400 mb-1">
          Advertisement
        </span>
        <ins
          className="adsbygoogle block w-full"
          style={{ display: "block" }}
          data-ad-client={clientId}
          data-ad-slot={slotId}
          data-ad-format={format === "in-article" ? "fluid" : "auto"}
          data-full-width-responsive="true"
        />
      </aside>
    );
  }

  return (
    <aside
      aria-label={`Advertisement - ${slotName}`}
      className={`my-6 w-full rounded-md border border-dashed border-stone-300 bg-stone-100/70 flex flex-col items-center justify-center px-4 py-3 text-center ${heightClass}`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-400">
        Advertisement
      </span>
      <span className="text-xs text-stone-500 mt-1">
        AdSense Responsive Slot · {slotName}
      </span>
    </aside>
  );
}
