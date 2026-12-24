"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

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
      aria-labelledby="email-copy-modal-title"
      aria-label={pl ? "Gotowa treść wiadomości e-mail" : "Client email draft"}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#20252B]/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="studio-panel-reveal w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6 shadow-[0_32px_72px_-20px_rgba(32,37,43,0.42)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#20252B]/8 pb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
              <Mail className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="email-copy-modal-title" className="text-sm font-extrabold text-[#20252B]">
                {pl ? "Wyślij dokument mailem do klienta" : "Send document to client via email"}
              </h3>
              <p className="text-[11px] text-[#626C7A]">
                {pl
                  ? "Otwórz gotową wiadomość w poczcie lub skopiuj treść i załącz PDF A4."
                  : "Open ready email in your mail app or copy text and attach A4 PDF."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label={pl ? "Język wiadomości" : "Email language"}
              className="inline-flex rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] p-0.5 text-[11px] font-bold"
            >
              <button
                type="button"
                aria-pressed={lang === "pl"}
                onClick={() => setLang("pl")}
                className={`min-h-[28px] rounded-lg px-2.5 py-0.5 cursor-pointer transition-colors ${
                  lang === "pl" ? "bg-[#20252B] text-white" : "text-[#4E5866] hover:text-[#20252B]"
                }`}
              >
                PL
              </button>
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => setLang("en")}
                className={`min-h-[28px] rounded-lg px-2.5 py-0.5 cursor-pointer transition-colors ${
                  lang === "en" ? "bg-[#20252B] text-white" : "text-[#4E5866] hover:text-[#20252B]"
                }`}
              >
                EN
              </button>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={pl ? "Zamknij" : "Close"}
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[#626C7A] hover:bg-[#FAF8F4] hover:text-[#20252B] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="email-copy-recipient"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#4E5866]"
            >
              {pl ? "Do (adres e-mail klienta)" : "To (client email)"}
            </label>
            <input
              id="email-copy-recipient"
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder={pl ? "np. klient@firma.pl" : "e.g. client@company.com"}
              className="w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#20252B] focus:bg-white focus:border-[#A94D0E]"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#4E5866]">
                {pl ? "Temat wiadomości" : "Subject"}
              </span>
              <button
                type="button"
                onClick={() => void copyText(draft.subject, "subject")}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A94D0E] hover:underline cursor-pointer"
              >
                {copiedField === "subject" ? <Check className="h-3 w-3 text-[#1F4E4A]" /> : <Copy className="h-3 w-3" />}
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
            <div className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#20252B]">
              {draft.subject}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="email-copy-body"
                className="text-[11px] font-bold uppercase tracking-wider text-[#4E5866]"
              >
                {pl ? "Treść wiadomości" : "Message body"}
              </label>
              <button
                type="button"
                onClick={() => void copyText(draft.body, "body")}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A94D0E] hover:underline cursor-pointer"
              >
                {copiedField === "body" ? <Check className="h-3 w-3 text-[#1F4E4A]" /> : <Copy className="h-3 w-3" />}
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
              id="email-copy-body"
              readOnly
              rows={8}
              value={draft.body}
              className="w-full rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2.5 text-xs leading-relaxed text-[#20252B]"
            />
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[#E98636]/30 bg-[#FDF1E5] px-3 py-2 text-[11px] font-semibold text-[#20252B]">
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
            <span>
              {pl
                ? "Pamiętaj załączyć pobrany plik PDF A4 przed kliknięciem Wyślij w poczcie."
                : "Remember to attach the downloaded A4 PDF before clicking Send."}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/8 pt-4">
          <button
            type="button"
            onClick={() => void copyText(`${draft.subject}\n\n${draft.body}`, "all")}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] hover:border-[#E98636] hover:bg-[#FAF8F4] transition-colors cursor-pointer"
          >
            {copiedField === "all" ? (
              <Check className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#4E5866]" aria-hidden="true" />
            )}
            <span aria-live="polite">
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
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2E353E] transition-colors"
          >
            <Send className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
            <span>{pl ? "Otwórz w programie pocztowym" : "Open email app"}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
