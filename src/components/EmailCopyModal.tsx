"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Mail, X } from "lucide-react";
import { buildDocumentEmailDraft, DocumentEmailParams } from "@/lib/emailTemplate";

interface EmailCopyModalProps {
  open: boolean;
  onClose: () => void;
  params: Omit<DocumentEmailParams, "lang">;
  defaultLang?: "pl" | "en";
}

export function EmailCopyModal({
  open,
  onClose,
  params,
  defaultLang = "pl",
}: EmailCopyModalProps) {
  const [lang, setLang] = useState<"pl" | "en">(defaultLang);
  const [copiedField, setCopiedField] = useState<"all" | "subject" | "body" | null>(null);

  const draft = useMemo(
    () => buildDocumentEmailDraft({ ...params, lang }),
    [params, lang]
  );

  if (!open) return null;

  const pl = lang === "pl";

  const copyText = async (text: string, field: "all" | "subject" | "body") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2200);
    } catch {
      /* ignore clipboard denial */
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pl ? "Gotowa treść wiadomości e-mail" : "Client email draft"}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 dark:bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#DFA44C]/30 bg-white dark:bg-[#10141B] p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/15 text-amber-400 dark:text-[#E4AB52]">
              <Mail className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-950 dark:text-[#F6F5F2]">
                {pl ? "Gotowy e-mail do klienta" : "Ready-to-send client email"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                {pl
                  ? "Skopiuj temat i treść, a następnie dołącz pobrany plik PDF."
                  : "Copy subject and message, then attach the downloaded PDF."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setLang("pl")}
                className={`rounded-md px-2 py-0.5 ${
                  lang === "pl"
                    ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                    : "text-slate-500 dark:text-[#9CA6B8]"
                }`}
              >
                PL
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-md px-2 py-0.5 ${
                  lang === "en"
                    ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                    : "text-slate-500 dark:text-[#9CA6B8]"
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={pl ? "Zamknij" : "Close"}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8]">
                {pl ? "Temat wiadomości" : "Subject"}
              </span>
              <button
                type="button"
                onClick={() => copyText(draft.subject, "subject")}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-[#E4AB52] hover:underline"
              >
                {copiedField === "subject" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedField === "subject" ? (pl ? "Skopiowano" : "Copied") : pl ? "Kopiuj temat" : "Copy subject"}</span>
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-[#F4F5F7]">
              {draft.subject}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8]">
                {pl ? "Treść wiadomości" : "Message body"}
              </span>
              <button
                type="button"
                onClick={() => copyText(draft.body, "body")}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-[#E4AB52] hover:underline"
              >
                {copiedField === "body" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedField === "body" ? (pl ? "Skopiowano" : "Copied") : pl ? "Kopiuj treść" : "Copy body"}</span>
              </button>
            </div>
            <textarea
              readOnly
              rows={9}
              value={draft.body}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-2.5 text-xs leading-relaxed text-slate-800 dark:text-[#E5E8EE] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-white/[0.08] pt-4">
          <a
            href={`mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#DCE2EC] hover:bg-slate-50 dark:hover:bg-[#19202D]"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>{pl ? "Otwórz w programie pocztowym" : "Open email app"}</span>
          </a>
          <button
            type="button"
            onClick={() => copyText(`${draft.subject}\n\n${draft.body}`, "all")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:from-[#F0C173] dark:hover:to-[#DFA44C]"
          >
            {copiedField === "all" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>
              {copiedField === "all"
                ? pl
                  ? "Skopiowano całość!"
                  : "Copied all!"
                : pl
                  ? "Kopiuj temat i treść"
                  : "Copy subject & body"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
