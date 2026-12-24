"use client";

import React, { useState } from "react";
import { BookOpen } from "lucide-react";

interface BlogCoverImageProps {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
  fallbackLabel?: string;
}

/**
 * Resilient 16:9 editorial cover image for CalcuPDF Blog.
 * Uses pre-optimized local WebP assets with lazy loading below the fold,
 * high priority only for actual hero frames, and a clean architectural
 * brand fallback if an image ever fails to load.
 */
export function BlogCoverImage({
  src,
  alt,
  priority = false,
  className = "",
  fallbackLabel = "CalcuPDF Editorial",
}: BlogCoverImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#20252B] via-[#2B323A] to-[#1F4E4A] p-6 text-center text-[#F6F3EE] ${className}`}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E98636]/40 bg-[#E98636]/15 text-[#E98636]">
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        </div>
        <span className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-[#F5D6B8]">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      width={1280}
      height={720}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      fetchPriority={priority ? "high" : undefined}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
