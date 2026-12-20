"use client";

import React, { useEffect, useState } from "react";
import { Check, Link2, List } from "lucide-react";

interface TocItem {
  id: string;
  text: string;
}

/**
 * Enhances blog articles with:
 * - Discreet top reading progress hairline
 * - Auto-generated jump navigation (Table of Contents) with active heading tracking
 * - One-click copy-link button
 */
export function BlogArticleEnhancements() {
  const [progress, setProgress] = useState(0);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const headings = Array.from(
      document.querySelectorAll<HTMLHeadingElement>("article h2")
    );
    const items: TocItem[] = headings.map((h, idx) => {
      if (!h.id) {
        h.id = `sekcja-${idx + 1}`;
      }
      return { id: h.id, text: (h.textContent || "").trim() };
    });
    const timer = window.setTimeout(() => setToc(items), 0);

    const onScroll = () => {
      const article = document.querySelector("article");
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const total = Math.max(1, article.offsetHeight - window.innerHeight * 0.65);
      const passed = Math.max(0, -rect.top);
      setProgress(Math.min(100, Math.round((passed / total) * 100)));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-18% 0px -65% 0px", threshold: 0 }
    );

    headings.forEach((h) => observer.observe(h));
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore clipboard denied */
    }
  };

  return (
    <>
      {/* Discreet top reading progress hairline */}
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-50 h-[3px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-amber-600 dark:bg-[#E4AB52] transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Compact inline TOC + Copy Link bar */}
      {toc.length > 0 && (
        <nav
          aria-label="Spis treści artykułu"
          className="mb-6 rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white/95 dark:bg-[#10141B] px-5 py-4"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-[#F4F5F7]">
              <List className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
              W tym poradniku
            </span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#C5CCD8] hover:border-amber-400 dark:hover:border-[#E4AB52]/60 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  Skopiowano link
                </>
              ) : (
                <>
                  <Link2 className="h-3 w-3" />
                  Kopiuj link
                </>
              )}
            </button>
          </div>
          <ol className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
            {toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`transition-colors hover:text-amber-800 dark:hover:text-[#F5DCAB] ${
                    activeId === item.id
                      ? "font-bold text-amber-800 dark:text-[#E4AB52] underline underline-offset-4"
                      : "text-slate-600 dark:text-[#9CA6B8]"
                  }`}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </>
  );
}
