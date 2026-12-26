"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp, Check, ChevronDown, ListTree, Share2 } from "lucide-react";
import type { Lang } from "@/lib/i18n";

export function BlogReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      if (total <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-[#A94D0E] via-[#E98636] to-[#1F4E4A] transition-[width] duration-150 ease-out motion-reduce:transition-none"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export function BlogShareButton({
  title,
  lang,
}: {
  title: string;
  lang: Lang;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (!url) return;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      /* user cancelled share */
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E] hover:bg-[#FAF8F4] cursor-pointer"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
          <span className="text-[#1F4E4A]">
            {lang === "pl" ? "Skopiowano link" : "Link copied"}
          </span>
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
          <span>{lang === "pl" ? "Udostępnij" : "Share"}</span>
        </>
      )}
    </button>
  );
}

export interface BlogTocItem {
  id: string;
  heading: string;
}

export function BlogToc({
  items,
  lang,
  collapsible = false,
}: {
  items: BlogTocItem[];
  lang: Lang;
  collapsible?: boolean;
}) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0.05 }
    );

    items.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  const listEl = (
    <ol className="mt-3.5 space-y-1.5 text-xs">
      {items.map((item) => {
        const isActive = activeId === item.id;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={`block rounded-lg px-2.5 py-1.5 leading-snug transition-colors ${
                isActive
                  ? "bg-[#20252B] font-bold text-white"
                  : "font-medium text-[#4E5866] hover:bg-white hover:text-[#20252B]"
              }`}
            >
              {item.heading}
            </a>
          </li>
        );
      })}
    </ol>
  );

  if (collapsible) {
    return (
      <details className="group rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#20252B]">
          <span className="inline-flex items-center gap-2">
            <ListTree className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
            <span>
              {lang === "pl"
                ? `Spis treści (${items.length})`
                : `Table of contents (${items.length})`}
            </span>
          </span>
          <ChevronDown
            className="h-4 w-4 text-[#5A626C] transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <nav aria-label={lang === "pl" ? "Spis treści artykułu" : "Table of contents"}>
          {listEl}
        </nav>
      </details>
    );
  }

  return (
    <nav
      aria-label={lang === "pl" ? "Spis treści artykułu" : "Table of contents"}
      className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-5"
    >
      <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#20252B]">
        <ListTree className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
        <span>{lang === "pl" ? "Spis treści" : "Table of contents"}</span>
      </div>
      {listEl}
    </nav>
  );
}

export function BlogBackToTop({ lang }: { lang: Lang }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 480);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={lang === "pl" ? "Wróć na początek artykułu" : "Back to top"}
      className="fixed left-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#20252B]/18 bg-white/95 px-3.5 py-2 text-xs font-bold text-[#20252B] shadow-md backdrop-blur-xs transition-colors hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer print:hidden"
    >
      <ArrowUp className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
      <span className="hidden sm:inline">
        {lang === "pl" ? "Na początek" : "Back to top"}
      </span>
    </button>
  );
}
