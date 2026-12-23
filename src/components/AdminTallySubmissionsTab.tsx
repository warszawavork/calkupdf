"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  Copy,
  Download,
  FileText,
  Inbox,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Webhook,
} from "lucide-react";
import { deleteTallySubmission, updateTallySubmissionStatus } from "@/lib/adminConfig";
import { stageOfferItemsForNavigation } from "@/lib/calcStorage";
import type { TallySubmissionRecord, TallySubmissionStatus } from "@/lib/tallyWebhook";
import type { OfferItem } from "@/types/offer";

interface AdminTallySubmissionsTabProps {
  submissions: TallySubmissionRecord[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const STATUS_BADGES: Record<
  TallySubmissionStatus,
  { label: string; cls: string }
> = {
  new: { label: "● Nowe", cls: "bg-amber-100 text-amber-900 border-amber-200" },
  quoted: { label: "✓ Wycenione", cls: "bg-emerald-100 text-emerald-900 border-emerald-200" },
  archived: { label: "Archiwum", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

function formatDateTime(iso: string): string {
  if (!iso) return "—";
  return iso.slice(0, 16).replace("T", " ");
}

function buildOfferItemsFromSubmission(sub: TallySubmissionRecord): OfferItem[] {
  const summaryLines = sub.answers
    .map((a) => `${a.label}: ${a.value}`)
    .join(" | ");

  if (sub.answers.length === 0) {
    return [
      {
        id: `tally-${sub.id}-1`,
        title: `${sub.formName}${sub.company ? ` (${sub.company})` : ""}`,
        description: `Zgłoszenie z konfiguratora Tally · ${sub.userEmail || sub.clientName || "Klient"}`,
        quantity: 1,
        unit: "kpl.",
        netPrice: 0,
        vatRate: 23,
        itemDiscountPercent: 0,
      },
    ];
  }

  return [
    {
      id: `tally-${sub.id}-main`,
      title: `${sub.formName}${sub.company ? ` — ${sub.company}` : ""}`,
      description: summaryLines.slice(0, 420),
      quantity: 1,
      unit: "kpl.",
      netPrice: 0,
      vatRate: 23,
      itemDiscountPercent: 0,
    },
  ];
}

export function AdminTallySubmissionsTab({
  submissions,
  onNotice,
  onError,
}: AdminTallySubmissionsTabProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TallySubmissionStatus>("all");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/tally-webhook`
      : "https://calcupdf.com/api/tally-webhook";

  const counts = useMemo(() => {
    let n = 0;
    let q = 0;
    let a = 0;
    for (const s of submissions) {
      if (s.status === "new") n++;
      else if (s.status === "quoted") q++;
      else a++;
    }
    return { new: n, quoted: q, archived: a };
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return submissions.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.formName.toLowerCase().includes(q) ||
        s.company.toLowerCase().includes(q) ||
        s.userEmail.toLowerCase().includes(q) ||
        s.clientName.toLowerCase().includes(q) ||
        s.cfgSlug.toLowerCase().includes(q) ||
        s.answers.some(
          (ans) =>
            ans.label.toLowerCase().includes(q) || ans.value.toLowerCase().includes(q)
        )
      );
    });
  }, [submissions, query, statusFilter]);

  const handleCreateOffer = async (sub: TallySubmissionRecord) => {
    try {
      const items = buildOfferItemsFromSubmission(sub);
      stageOfferItemsForNavigation(items);
      if (sub.status === "new") {
        await updateTallySubmissionStatus(sub.id, "quoted");
      }
      router.push("/generator-ofert?fromTransfer=1");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Nie udało się przenieść do oferty.");
    }
  };

  const handleStatusChange = async (
    sub: TallySubmissionRecord,
    next: TallySubmissionStatus
  ) => {
    try {
      await updateTallySubmissionStatus(sub.id, next);
      onNotice(`Zmieniono status zgłoszenia na „${STATUS_BADGES[next].label}”.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Błąd zmiany statusu zgłoszenia.");
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      onNotice("Brak zgłoszeń do wyeksportowania.");
      return;
    }
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "ID",
      "Data",
      "Status",
      "Formularz",
      "Firma",
      "E-mail Google",
      "Imię / Nazwisko",
      "Telefon",
      "Odpowiedzi",
    ];
    const rows = filtered.map((s) => [
      esc(s.id),
      esc(formatDateTime(s.submittedAt)),
      esc(s.status),
      esc(s.formName),
      esc(s.company),
      esc(s.userEmail),
      esc(s.clientName),
      esc(s.clientPhone),
      esc(s.answers.map((a) => `${a.label}: ${a.value}`).join(" | ")),
    ]);
    // UTF-8 BOM so Polish diacritics open cleanly in Microsoft Excel
    const csv = "\uFEFF" + [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calcupdf-zgloszenia-tally-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotice(`Wyeksportowano ${filtered.length} zgłoszeń do pliku CSV.`);
  };

  const handleSendTestWebhook = async () => {
    setSendingTest(true);
    try {
      const testId = `test-${Date.now()}`;
      const res = await fetch("/api/tally-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: testId,
          eventType: "FORM_RESPONSE",
          createdAt: new Date().toISOString(),
          data: {
            responseId: testId,
            formId: "test-demo",
            formName: "Testowy Konfigurator Domu (CalcuPDF)",
            createdAt: new Date().toISOString(),
            fields: [
              { key: "h1", label: "user_email", type: "HIDDEN_FIELDS", value: "klient.testowy@gmail.com" },
              { key: "h2", label: "company", type: "HIDDEN_FIELDS", value: "Firma Testowa Sp. z o.o." },
              { key: "h3", label: "cfg_slug", type: "HIDDEN_FIELDS", value: "test-demo" },
              { key: "q1", label: "Powierzchnia zabudowy", type: "INPUT_TEXT", value: "70 m² (dom modułowy)" },
              { key: "q2", label: "Standard wykończenia", type: "MULTIPLE_CHOICE", value: ["opt1"], options: [{ id: "opt1", text: "Stan deweloperski Plus" }] },
              { key: "q3", label: "Lokalizacja inwestycji", type: "INPUT_TEXT", value: "Warszawa / Mazowieckie" },
            ],
          },
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(
          json.error || `HTTP ${res.status} — upewnij się, że opublikowałeś firestore.rules.`
        );
      }
      onNotice("Wysłano testowe zgłoszenie! Powinno natychmiast pojawić się na liście poniżej.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Nie udało się wysłać testowego zgłoszenia.");
    } finally {
      setSendingTest(false);
    }
  };

  const handleDelete = async (sub: TallySubmissionRecord) => {
    try {
      await deleteTallySubmission(sub.id);
      setConfirmDeleteId(null);
      onNotice("Usunięto zgłoszenie z Firestore.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Błąd usuwania zgłoszenia.");
    }
  };

  return (
    <div className="space-y-5">
      {/* WEBHOOK SETUP CARD */}
      <section className="rounded-2xl border border-amber-300/90 border-l-4 border-l-amber-500 bg-amber-50/40 p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
              <Webhook className="h-5 w-5 text-amber-600" />
              Webhook Tally → CalcuPDF (automatyczny zapis zgłoszeń)
            </h2>
            <p className="text-xs text-slate-600">
              W <strong>Tally.so → Twój formularz → Integrations → Webhooks → Connect</strong>{" "}
              wklej poniższy adres. Każde wysłane zgłoszenie natychmiast pojawi się tutaj na żywo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sendingTest}
              onClick={() => void handleSendTestWebhook()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
            >
              {sendingTest ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-600" />
              ) : (
                <Send className="h-3.5 w-3.5 text-amber-600" />
              )}
              Wyślij testowe zgłoszenie
            </button>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(webhookUrl);
                setCopiedUrl(true);
                onNotice("Skopiowano adres webhooka Tally!");
                window.setTimeout(() => setCopiedUrl(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-600 cursor-pointer"
            >
              {copiedUrl ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-amber-400" />
              )}
              {copiedUrl ? "Skopiowano!" : "Kopiuj URL webhooka"}
            </button>
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 font-mono text-xs font-bold text-slate-900 select-all">
          {webhookUrl}
        </div>
      </section>

      {/* SEARCH & FILTERS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Szukaj po formularzu, firmie, e-mailu lub treści odpowiedzi..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `Wszystkie (${submissions.length})` },
              { id: "new", label: `Nowe (${counts.new})` },
              { id: "quoted", label: `Wycenione (${counts.quoted})` },
              { id: "archived", label: `Archiwum (${counts.archived})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                statusFilter === f.id
                  ? "bg-slate-950 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-900 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Eksportuj CSV
          </button>
        </div>
      </div>

      {/* SUBMISSIONS LIST */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
          <Inbox className="mx-auto h-7 w-7 text-slate-400" />
          <div className="text-sm font-extrabold text-slate-800">
            Brak zgłoszeń z Tally
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Podłącz powyższy adres webhooka w Tally.so i upewnij się, że opublikowałeś nowe reguły{" "}
            <code className="font-mono">firestore.rules</code> w Firebase Console.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => {
            const badge = STATUS_BADGES[sub.status] || STATUS_BADGES.new;
            return (
              <article
                key={sub.id}
                className={`rounded-2xl border border-l-4 bg-white p-5 shadow-xs space-y-3.5 ${
                  sub.status === "new"
                    ? "border-slate-200 border-l-amber-500"
                    : sub.status === "quoted"
                      ? "border-slate-200 border-l-emerald-600"
                      : "border-slate-200 border-l-slate-400 opacity-85"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-950">
                        {sub.formName}
                      </h3>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      {sub.company && (
                        <strong className="text-indigo-700">{sub.company}</strong>
                      )}
                      {sub.userEmail && <span>{sub.userEmail}</span>}
                      {sub.clientName && <span>· {sub.clientName}</span>}
                      {sub.clientPhone && <span>· {sub.clientPhone}</span>}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                    {formatDateTime(sub.submittedAt)}
                  </span>
                </div>

                {sub.answers.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                    {sub.answers.map((ans, idx) => (
                      <div key={`${ans.key}-${idx}`} className="rounded-lg bg-white p-2.5 border border-slate-100">
                        <div className="text-[10.5px] font-bold uppercase text-slate-500 truncate">
                          {ans.label}
                        </div>
                        <div className="mt-0.5 font-semibold text-slate-900 break-words">
                          {ans.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCreateOffer(sub)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-600 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-amber-400" />
                      Utwórz ofertę PDF A4
                    </button>
                    {sub.status !== "quoted" && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(sub, "quoted")}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Oznacz wycenione
                      </button>
                    )}
                    {sub.status !== "archived" && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(sub, "archived")}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archiwizuj
                      </button>
                    )}
                  </div>

                  {confirmDeleteId === sub.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(sub)}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Potwierdź usunięcie
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Anuluj
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(sub.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Usuń zgłoszenie"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
