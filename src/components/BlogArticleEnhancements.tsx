"use client";

import React, { useEffect, useState } from "react";
import { Check, Link2, List } from "lucide-react";
import { useSiteLang } from "@/lib/useSiteLang";

interface TocItem {
  id: string;
  text: string;
}

/**
 * Enhances blog articles with:
 * - Discreet top reading progress hairline
 * - Auto-generated jump navigation (Table of Contents) with active heading tracking
 * - One-click copy-link button with PL/EN labels
 */
export function BlogArticleEnhancements() {
  const lang = useSiteLang();
  const pl = lang === "pl";
  const [progress, setProgress] = useState(0);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const headings = Array.from(
      document.querySelectorAll<HTMLHeadingElement>("article h2[data-toc-section='true'], article .prose-sections h2")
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
          className="h-full bg-[#E98636] transition-[width] duration-150 ease-out motion-reduce:transition-none"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Compact inline TOC + Copy Link bar */}
      {toc.length > 0 && (
        <nav
          aria-label={pl ? "Spis treści artykułu" : "Article table of contents"}
          className="mb-6 rounded-2xl border border-[#20252B]/10 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(32,37,43,0.03)]"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#20252B]">
              <List className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              {pl ? "W tym poradniku" : "In this guide"}
            </span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#20252B]/12 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] hover:bg-[#FDF1E5] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
                  <span>{pl ? "Skopiowano link" : "Link copied"}</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3 w-3 text-[#A94D0E]" aria-hidden="true" />
                  <span>{pl ? "Kopiuj link" : "Copy link"}</span>
                </>
              )}
            </button>
          </div>
          <ol className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
            {toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`transition-colors hover:text-[#A94D0E] ${
                    activeId === item.id
                      ? "font-extrabold text-[#A94D0E] underline underline-offset-4"
                      : "text-[#4E5866]"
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
