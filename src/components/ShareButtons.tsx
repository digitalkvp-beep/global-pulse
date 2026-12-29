"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

interface ShareButtonsProps {
  title: string;
  url: string;
}

export function ShareButtons({ title, url }: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 py-3">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500 mr-1">
        <Share2 className="w-3.5 h-3.5" />
        Share
      </span>
      <a
        href={`https://api.whatsapp.com/send?text=${encodedTitle}%20${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-xs font-medium text-stone-700 transition-colors"
      >
        WhatsApp
      </a>
      <a
        href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:bg-stone-100 text-xs font-medium text-stone-700 transition-colors"
      >
        X / Twitter
      </a>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-xs font-medium text-stone-700 transition-colors"
      >
        LinkedIn
      </a>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:bg-stone-100 text-xs font-medium text-stone-700 transition-colors cursor-pointer"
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
