"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, FileText, Calculator, ArrowUpRight, X } from "lucide-react";
import {
  loadWorkspaceShortcuts,
  WorkspaceShortcut,
} from "@/lib/workspaceShortcuts";
import { STORAGE_KEY_HISTORY, STORAGE_KEY_STYLES_LIST } from "@/types/offer";
import { Lang } from "@/lib/i18n";

interface MyWorkspaceBarProps {
  lang: Lang;
}

/**
 * Personalized "Moje Biuro" shortcuts bar on the Start page.
 * Completely hidden for first-time visitors; appears automatically once
 * the user saves at least 1 style, offer template, fuel log, or house budget.
 */
export function MyWorkspaceBar({ lang }: MyWorkspaceBarProps) {
  const [shortcuts, setShortcuts] = useState<WorkspaceShortcut[]>([]);

  useEffect(() => {
    setShortcuts(loadWorkspaceShortcuts());
  }, []);

  const removeShortcut = (item: WorkspaceShortcut) => {
    try {
      if (item.kind === "style") {
        const rawId = item.id.replace("style-", "");
        const raw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
        if (raw) {
          const next = JSON.parse(raw).filter((s: { id: string }) => s.id !== rawId);
          localStorage.setItem(STORAGE_KEY_STYLES_LIST, JSON.stringify(next));
        }
      } else if (item.kind === "offer") {
        const rawId = item.id.replace("offer-", "");
        const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
        if (raw) {
          const next = JSON.parse(raw).filter((o: { id: string }) => o.id !== rawId);
          localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
        }
      }
    } catch {
      /* ignore */
    }
    setShortcuts(loadWorkspaceShortcuts());
  };

  if (shortcuts.length === 0) return null;

  return (
    <section className="mb-6 animate-fade-in">
      <div className="obsidian-2k27 relative overflow-hidden rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 text-white ring-1 ring-inset ring-white/10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-amber-500/20 blur-2xl"
        />
        <div className="relative mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              {lang === "pl"
                ? "Twoje Biuro · Zapisane skróty"
                : "My Workspace · Saved Shortcuts"}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            {lang === "pl"
              ? "100% lokalnie w Twojej przeglądarce"
              : "100% local in your browser"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shortcuts.map((item) => (
            <div
              key={item.id}
              className="inline-flex items-center overflow-hidden rounded-xl border border-white/15 bg-white/10 text-xs font-semibold text-white transition-all hover:border-amber-400/60"
            >
              <Link
                href={item.href}
                className="group inline-flex items-center gap-2 px-3 py-1.5 hover:bg-white/10"
              >
                {item.kind === "style" ? (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/60"
                    style={{ backgroundColor: item.accentColor || "#F59E0B" }}
                  />
                ) : item.kind === "offer" ? (
                  <FileText className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                ) : (
                  <Calculator className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                )}

                <span className="max-w-[180px] truncate">{item.label}</span>

                {item.sub && (
                  <span className="hidden sm:inline text-[10px] font-medium text-slate-300">
                    · {item.sub}
                  </span>
                )}

                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-300" />
              </Link>

              {(item.kind === "style" || item.kind === "offer") && (
                <button
                  type="button"
                  onClick={() => removeShortcut(item)}
                  title={lang === "pl" ? "Usuń skrót" : "Remove shortcut"}
                  className="border-l border-white/10 px-2 py-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
