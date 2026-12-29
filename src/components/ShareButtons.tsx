"use client";

import { useState } from "react";
import { Check, Link2, MessageCircle, Share2 } from "lucide-react";

interface ShareButtonsProps {
  title: string;
  url: string;
  compact?: boolean;
  stickyMobile?: boolean;
}

export function ShareButtons({
  title,
  url,
  compact = false,
  stickyMobile = false,
}: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const whatsappHref = `https://api.whatsapp.com/send?text=${encodedTitle}%20${encodedUrl}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`;
  const linkedinHref = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // User cancelled or share failed
      }
    }
    await handleCopy();
  }

  if (stickyMobile) {
    return (
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-stone-200 px-3 py-2 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <div className="max-w-lg mx-auto flex items-center gap-2">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#16a34a] text-white text-xs font-bold shadow-sm active:scale-[0.99]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>
          <a
            href={xHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-stone-900 text-white text-xs font-bold shadow-sm active:scale-[0.99]"
          >
            <span className="font-black text-[13px] leading-none">𝕏</span>
            Post on X
          </a>
          <button
            type="button"
            onClick={handleNativeShare}
            aria-label="Share article"
            className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg border border-stone-300 bg-stone-50 text-stone-800 text-xs font-semibold cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Share2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${
        compact ? "pt-3 mt-3 border-t border-stone-100" : "py-3"
      }`}
    >
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500 mr-0.5">
        <Share2 className="w-3.5 h-3.5" />
        Share
      </span>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#ecfdf5] border border-[#86efac] hover:bg-[#16a34a] hover:text-white hover:border-[#16a34a] text-xs font-bold text-[#15803d] transition-colors"
      >
        <MessageCircle className="w-3.5 h-3.5" />
        WhatsApp
      </a>
      <a
        href={xHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-stone-900 border border-stone-900 hover:bg-stone-800 text-xs font-bold text-white transition-colors"
      >
        <span className="font-black text-[12px] leading-none">𝕏</span>
        Share on X
      </a>
      {!compact && (
        <a
          href={linkedinHref}
          target="_blank"
          rel="noopener noreferrer"
          className="px-2.5 py-1.5 rounded-md border border-stone-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-xs font-semibold text-stone-700 transition-colors"
        >
          LinkedIn
        </a>
      )}
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-200 bg-white hover:bg-stone-100 text-xs font-semibold text-stone-700 transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            Copied
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5" />
            Copy Link
          </>
        )}
      </button>
    </div>
  );
}
