"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import type { WebStory } from "@/types/news";

interface WebStoryPlayerProps {
  story: WebStory;
}

export function WebStoryPlayer({ story }: WebStoryPlayerProps) {
  const [index, setIndex] = useState(0);
  const slides = story.slides || [];
  const current = slides[index] || slides[0];

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev < slides.length - 1 ? prev + 1 : 0));
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (!current) return null;

  return (
    <div className="min-h-screen bg-stone-950 flex items-center justify-center p-0 sm:p-6">
      <div className="relative w-full max-w-[420px] h-screen sm:h-[760px] sm:rounded-2xl overflow-hidden bg-black shadow-2xl border border-stone-800 flex flex-col justify-between">
        {/* Background Image */}
        <img
          src={current.imageUrl || story.coverImage}
          alt={current.headline}
          className="absolute inset-0 w-full h-full object-cover opacity-85 transition-opacity duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/70" />

        {/* Top Progress Bars & Header */}
        <div className="relative z-20 p-4 space-y-3">
          <div className="flex gap-1.5">
            {slides.map((_, i) => (
              <div
                key={i}
                className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    i <= index ? "w-full bg-white" : "w-0 bg-white"
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-red-700 text-[10px] font-bold uppercase tracking-wider">
                {story.category}
              </span>
              <span className="text-xs text-stone-200 font-medium">
                By {story.authorName}
              </span>
            </div>
            <Link
              href="/web-stories"
              aria-label="Close Web Story"
              className="p-1.5 rounded-full bg-black/40 hover:bg-black/70 text-white"
            >
              <X className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Tap Zones */}
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="absolute inset-y-16 left-0 w-1/3 z-10 cursor-pointer"
        />
        <button
          type="button"
          aria-label="Next slide"
          onClick={() =>
            setIndex((i) => (i < slides.length - 1 ? i + 1 : 0))
          }
          className="absolute inset-y-16 right-0 w-2/3 z-10 cursor-pointer"
        />

        {/* Bottom Content Card */}
        <div className="relative z-20 p-6 text-white space-y-3">
          <h1 className="font-serif text-2xl font-bold leading-snug">
            {current.headline}
          </h1>
          <p className="text-sm text-stone-200 leading-relaxed">
            {current.text}
          </p>
          {current.credit && (
            <p className="text-[11px] text-stone-400">
              Source / Credit: {current.credit}
            </p>
          )}

          <div className="pt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                disabled={index === 0}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setIndex((i) => (i < slides.length - 1 ? i + 1 : 0))
                }
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-stone-300">
                {index + 1} / {slides.length}
              </span>
            </div>

            {story.articleSlug && (
              <Link
                href={`/article/${story.articleSlug}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-700 hover:bg-red-800 text-xs font-semibold text-white transition-colors"
              >
                Read Full Story
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
