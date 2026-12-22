"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Mail, Paperclip, Send, X } from "lucide-react";
import { buildDocumentEmailDraft, DocumentEmailParams } from "@/lib/emailTemplate";

interface EmailCopyModalProps {
  open: boolean;
  onClose: () => void;
  params: Omit<DocumentEmailParams, "lang">;
  defaultLang?: "pl" | "en";
  defaultRecipientEmail?: string;
}

export function EmailCopyModal({
  open,
  onClose,
  params,
  defaultLang = "pl",
  defaultRecipientEmail = "",
}: EmailCopyModalProps) {
  const [lang, setLang] = useState<"pl" | "en">(defaultLang);
  const [recipientEmail, setRecipientEmail] = useState(defaultRecipientEmail);
  const [copiedField, setCopiedField] = useState<"all" | "subject" | "body" | null>(null);

  const draft = useMemo(
    () => buildDocumentEmailDraft({ ...params, lang }),
    [params, lang]
  );

  if (!open) return null;

  const pl = lang === "pl";
  const cleanRecipient = recipientEmail.trim();
  const mailtoHref = `mailto:${encodeURIComponent(cleanRecipient)}?subject=${encodeURIComponent(
    draft.subject
  )}&body=${encodeURIComponent(draft.body)}`;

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
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
              <Mail className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-950">
                {pl ? "Wyślij dokument mailem do klienta" : "Send document to client via email"}
              </h3>
              <p className="text-[11px] text-slate-500">
                {pl
                  ? "Otwórz gotową wiadomość w poczcie lub skopiuj treść i załącz PDF A4."
                  : "Open ready email in your mail app or copy text and attach A4 PDF."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setLang("pl")}
                className={`rounded-md px-2 py-0.5 cursor-pointer ${
                  lang === "pl" ? "bg-slate-950 text-white" : "text-slate-500"
                }`}
              >
                PL
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-md px-2 py-0.5 cursor-pointer ${
                  lang === "en" ? "bg-slate-950 text-white" : "text-slate-500"
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={pl ? "Zamknij" : "Close"}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {/* Recipient email */}
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {pl ? "Do (adres e-mail klienta)" : "To (client email)"}
            </label>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder={pl ? "np. klient@firma.pl" : "e.g. client@company.com"}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {pl ? "Temat wiadomości" : "Subject"}
              </span>
              <button
                type="button"
                onClick={() => void copyText(draft.subject, "subject")}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer"
              >
                {copiedField === "subject" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>
                  {copiedField === "subject"
                    ? pl
                      ? "Skopiowano"
                      : "Copied"
                    : pl
                      ? "Kopiuj temat"
                      : "Copy subject"}
                </span>
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900">
              {draft.subject}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {pl ? "Treść wiadomości" : "Message body"}
              </span>
              <button
                type="button"
                onClick={() => void copyText(draft.body, "body")}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer"
              >
                {copiedField === "body" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>
                  {copiedField === "body"
                    ? pl
                      ? "Skopiowano"
                      : "Copied"
                    : pl
                      ? "Kopiuj treść"
                      : "Copy body"}
                </span>
              </button>
            </div>
            <textarea
              readOnly
              rows={8}
              value={draft.body}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-800 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-semibold text-amber-950">
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              {pl
                ? "Pamiętaj załączyć pobrany plik PDF A4 przed kliknięciem Wyślij w poczcie."
                : "Remember to attach the downloaded A4 PDF before clicking Send."}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => void copyText(`${draft.subject}\n\n${draft.body}`, "all")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {copiedField === "all" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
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
          <a
            href={mailtoHref}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-600 transition-colors"
          >
            <Send className="h-3.5 w-3.5 text-amber-400" />
            <span>{pl ? "Otwórz w programie pocztowym" : "Open email app"}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
