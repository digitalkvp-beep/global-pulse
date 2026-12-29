interface AdSlotProps {
  slotName: string;
  format?: "leaderboard" | "rectangle" | "in-article";
}

export function AdSlot({ slotName, format = "leaderboard" }: AdSlotProps) {
  const heightClass =
    format === "rectangle"
      ? "min-h-[250px]"
      : format === "in-article"
      ? "min-h-[120px]"
      : "min-h-[90px]";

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
