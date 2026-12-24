"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Check, Send, ShieldCheck, X } from "lucide-react";
import { PROPOSED_LEAD_CONSENT_COPY_PL } from "@/lib/agentTypes";

interface ConfirmationPreview {
  actionId: string;
  confirmationToken: string;
  expiresAt: string;
  summary: {
    title: string;
    recipient: string;
    purpose: string;
    fields: Array<{ label: string; value: string }>;
  };
  toolId: "create_customer_lead" | "request_human_handoff";
  args: Record<string, unknown>;
}

export function AssistantLeadHandoffModal({
  open,
  mode,
  publicId,
  conversationId,
  assistantName,
  onClose,
}: {
  open: boolean;
  mode: "lead" | "handoff";
  publicId: string;
  conversationId: string;
  assistantName: string;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false); // Strictly unchecked by default
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);
  const [preview, setPreview] = useState<ConfirmationPreview | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toolId: "create_customer_lead" | "request_human_handoff" =
    mode === "lead" ? "create_customer_lead" : "request_human_handoff";

  const makeIdempotencyKey = () =>
    `ui_${mode}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const handlePrepare = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!consent) {
      setErrorMsg("Zaznacz zgode przed przygotowaniem wysylki.");
      return;
    }
    if (mode === "lead" && !email.trim() && !phone.trim()) {
      setErrorMsg("Podaj adres e-mail lub numer telefonu.");
      return;
    }

    const args: Record<string, unknown> =
      mode === "lead"
        ? {
            name: name.trim(),
            ...(email.trim() ? { email: email.trim() } : {}),
            ...(phone.trim() ? { phone: phone.trim() } : {}),
            subject: subject.trim(),
            message: message.trim(),
            preferredContactMethod: email.trim() && phone.trim() ? "either" : email.trim() ? "email" : "phone",
            consentGranted: true,
            idempotencyKey: makeIdempotencyKey(),
          }
        : {
            reason: subject.trim() || "Prosba o kontakt z czlowiekiem",
            priority: "normal",
            subject: subject.trim() || "Prosba o kontakt z czlowiekiem",
            customerSummary: message.trim(),
            requestedContactMethod: email.trim() && phone.trim() ? "either" : email.trim() ? "email" : "phone",
            ...(email.trim() ? { contactEmail: email.trim() } : {}),
            ...(phone.trim() ? { contactPhone: phone.trim() } : {}),
            consentGranted: true,
            idempotencyKey: makeIdempotencyKey(),
          };

    setBusy(true);
    try {
      const res = await fetch("/api/ai-assistants/agent/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicId,
          conversationId,
          clientSessionId: conversationId,
          toolId,
          args,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        mode?: string;
        actionId?: string;
        confirmationToken?: string;
        expiresAt?: string;
        summary?: ConfirmationPreview["summary"];
        error?: string;
      };
      if (!res.ok || !json.ok || json.mode !== "confirmation_required" || !json.actionId || !json.confirmationToken || !json.summary) {
        setErrorMsg(json.error || "Funkcja kontaktu nie jest jeszcze aktywna dla tego asystenta.");
      } else {
        setPreview({
          actionId: json.actionId,
          confirmationToken: json.confirmationToken,
          expiresAt: json.expiresAt || "",
          summary: json.summary,
          toolId,
          args,
        });
      }
    } catch {
      setErrorMsg("Nie udalo sie polaczyc z serwerem.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai-assistants/agent/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicId,
          conversationId,
          clientSessionId: conversationId,
          toolId: preview.toolId,
          args: preview.args,
          actionId: preview.actionId,
          confirmationToken: preview.confirmationToken,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { leadId?: string; handoffId?: string };
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie potwierdzic wysylki.");
      } else {
        setSuccessRef(json.data?.leadId || json.data?.handoffId || "potwierdzono");
        setPreview(null);
      }
    } catch {
      setErrorMsg("Blad sieci podczas potwierdzania.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-handoff-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#A94D0E]">
              {assistantName}
            </p>
            <h2 id="lead-handoff-title" className="text-lg font-extrabold text-[#20252B]">
              {mode === "lead"
                ? "Zostaw zapytanie do wlasciciela"
                : "Popros o kontakt z czlowiekiem"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#20252B]/14 text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {errorMsg && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-900">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successRef ? (
          <div className="space-y-4 rounded-2xl border border-[#1F4E4A]/25 bg-[#DCE8E6] p-4 text-[#1F4E4A]">
            <div className="flex items-center gap-2 font-extrabold text-sm">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Zgloszenie zostalo wyslane</span>
            </div>
            <p className="text-xs">
              Numer referencyjny: <code className="font-mono font-bold">{successRef}</code>
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl bg-[#1F4E4A] px-4 text-xs font-bold text-white cursor-pointer"
            >
              Zamknij
            </button>
          </div>
        ) : preview ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E98636]/40 bg-[#FDF5EC] p-4 space-y-2 text-xs text-[#20252B]">
              <p className="font-extrabold text-[#A94D0E] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {preview.summary.title}
              </p>
              <p><strong>Odbiorca:</strong> {preview.summary.recipient}</p>
              <p><strong>Cel:</strong> {preview.summary.purpose}</p>
              <ul className="space-y-1 border-t border-[#E98636]/25 pt-2">
                {preview.summary.fields.map((f) => (
                  <li key={f.label}>
                    <strong>{f.label}:</strong> {f.value}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPreview(null)}
                disabled={busy}
                className="min-h-[42px] rounded-xl border border-[#20252B]/18 px-4 text-xs font-bold text-[#20252B] cursor-pointer"
              >
                Wroc do edycji
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={busy}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#20252B] px-5 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Potwierdzam wyslanie zapytania
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePrepare} className="space-y-3">
            {mode === "lead" && (
              <label className="block space-y-1 text-xs font-bold text-[#20252B]">
                <span>Imie lub nazwa firmy</span>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 px-3 text-sm"
                />
              </label>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-bold text-[#20252B]">
                <span>E-mail</span>
                <input
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 px-3 text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-bold text-[#20252B]">
                <span>Telefon</span>
                <input
                  type="tel"
                  maxLength={24}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 px-3 text-sm"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-bold text-[#20252B]">
              <span>{mode === "lead" ? "Temat zapytania" : "Powod przekazania"}</span>
              <input
                required
                minLength={3}
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 px-3 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-bold text-[#20252B]">
              <span>{mode === "lead" ? "Tresc wiadomosci" : "Krotkie podsumowanie sprawy"}</span>
              <textarea
                required
                minLength={5}
                maxLength={1200}
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-[#20252B]/18 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-start gap-2 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] p-3 text-[11px] leading-relaxed text-[#20252B] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>{PROPOSED_LEAD_CONSENT_COPY_PL}</span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-xl border border-[#20252B]/18 px-4 text-xs font-bold text-[#20252B] cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] rounded-xl bg-[#20252B] px-4 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
              >
                Przejdz do potwierdzenia
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
