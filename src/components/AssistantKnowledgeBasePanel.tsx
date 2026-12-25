"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Database,
  FileText,
  Info,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  KnowledgeDocumentRecord,
  KnowledgeFeatureFlags,
  KnowledgeLimitsConfig,
  KnowledgeOverviewStats,
  KnowledgeReleaseGateResult,
  StructuredCompanyFact,
  StructuredFaqEntry,
} from "@/lib/knowledgeBaseTypes";

interface KnowledgeApiResponse {
  ok: boolean;
  error?: string;
  flags: KnowledgeFeatureFlags;
  limits: KnowledgeLimitsConfig;
  gates: KnowledgeReleaseGateResult;
  stats: KnowledgeOverviewStats;
  documents: KnowledgeDocumentRecord[];
  faqs: StructuredFaqEntry[];
  facts: StructuredCompanyFact[];
}

const STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  ready: { label: "Gotowy", tone: "bg-[#DCE8E6] text-[#1F4E4A]" },
  disabled: { label: "Wylaczony", tone: "bg-[#ECE8E1] text-[#4E5866]" },
  failed: { label: "Blad", tone: "bg-[#FBEAE8] text-[#9A2C22]" },
  rejected: { label: "Odrzucony", tone: "bg-[#FBEAE8] text-[#9A2C22]" },
  quarantined: { label: "Kwarantanna", tone: "bg-[#FDF5EC] text-[#A94D0E]" },
  processing: { label: "Przetwarzanie", tone: "bg-[#FDF5EC] text-[#A94D0E]" },
  embedding: { label: "Embeddingi", tone: "bg-[#FDF5EC] text-[#A94D0E]" },
  indexing: { label: "Indeksowanie", tone: "bg-[#FDF5EC] text-[#A94D0E]" },
  deleting: { label: "Usuwanie", tone: "bg-[#FBEAE8] text-[#9A2C22]" },
};

const FACT_CATEGORY_LABELS: Record<StructuredCompanyFact["category"], string> = {
  company: "Firma",
  hours: "Godziny",
  products: "Produkty",
  services: "Uslugi",
  terms: "Warunki",
  service_area: "Obszar",
  pricing: "Cennik",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AssistantKnowledgeBasePanel({ user }: { user: User }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"documents" | "faq" | "facts">("documents");

  const [data, setData] = useState<KnowledgeApiResponse | null>(null);
  const [faqs, setFaqs] = useState<StructuredFaqEntry[]>([]);
  const [facts, setFacts] = useState<StructuredCompanyFact[]>([]);
  const [kbQuery, setKbQuery] = useState("");
  const [docStatusFilter, setDocStatusFilter] = useState<"all" | "ready" | "disabled" | "failed">("all");
  const [selectedTitle, setSelectedTitle] = useState("");
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  // New FAQ draft
  const [faqCategory, setFaqCategory] = useState("Oferta");
  const [faqTags, setFaqTags] = useState("");
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");

  // New Company Fact draft
  const [factCategory, setFactCategory] = useState<StructuredCompanyFact["category"]>("company");
  const [factLabel, setFactLabel] = useState("");
  const [factContent, setFactContent] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const loadKnowledge = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/knowledge", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = (await res.json()) as KnowledgeApiResponse;
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie wczytac Bazy wiedzy.");
        return;
      }
      setData(json);
      setFaqs(json.faqs || []);
      setFacts(json.facts || []);
    } catch {
      setErrorMsg("Blad polaczenia podczas ladowania Bazy wiedzy.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadKnowledge();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadKnowledge]);

  const handleUploadFile = async (file: File | null) => {
    if (!file) return;
    setBusy("upload");
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const form = new FormData();
      form.append("file", file);
      if (selectedTitle.trim()) {
        form.append("title", selectedTitle.trim());
      }
      const res = await fetch("/api/ai-assistants/knowledge/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        deduplicated?: boolean;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Przesylanie dokumentu zostalo odrzucone.");
        return;
      }
      setSelectedTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      showNotice(
        json.deduplicated
          ? "Ten dokument znajduje sie juz w bazie wiedzy (wykryto identyczny skrot SHA-256)."
          : "Dokument zostal przeslany i przetworzony."
      );
      await loadKnowledge();
    } catch {
      setErrorMsg("Blad sieci podczas przesylania pliku.");
    } finally {
      setBusy(null);
    }
  };

  const handleDocAction = async (
    documentId: string,
    method: "PATCH" | "DELETE",
    body?: Record<string, unknown>,
    successMsg?: string
  ) => {
    setBusy(documentId);
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/ai-assistants/knowledge/${encodeURIComponent(documentId)}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Operacja na dokumencie nie powiodla sie.");
        return;
      }
      setEditingDocId(null);
      if (successMsg) showNotice(successMsg);
      await loadKnowledge();
    } catch {
      setErrorMsg("Blad sieci podczas aktualizacji dokumentu.");
    } finally {
      setBusy(null);
    }
  };

  const saveStructuredKnowledge = async (
    nextFaqs: StructuredFaqEntry[],
    nextFacts: StructuredCompanyFact[],
    msg: string
  ) => {
    setBusy("structured");
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/knowledge", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ faqs: nextFaqs, facts: nextFacts }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie zapisac danych strukturalnych.");
        return;
      }
      setFaqs(nextFaqs);
      setFacts(nextFacts);
      showNotice(msg);
      await loadKnowledge();
    } catch {
      setErrorMsg("Blad sieci podczas zapisywania FAQ/faktow.");
    } finally {
      setBusy(null);
    }
  };

  const handleAddFaq = () => {
    if (!faqQuestion.trim() || !faqAnswer.trim()) return;
    const entry: StructuredFaqEntry = {
      id: `faq_${Date.now().toString(36)}`,
      category: faqCategory.trim() || "Ogolne",
      tags: faqTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8),
      question: faqQuestion.trim(),
      answer: faqAnswer.trim(),
      order: faqs.length,
      status: "active",
      updatedAt: new Date().toISOString(),
    };
    setFaqQuestion("");
    setFaqAnswer("");
    setFaqTags("");
    void saveStructuredKnowledge([...faqs, entry], facts, "Dodano wpis FAQ do bazy wiedzy.");
  };

  const handleAddFact = () => {
    if (!factLabel.trim() || !factContent.trim()) return;
    const entry: StructuredCompanyFact = {
      id: `fact_${Date.now().toString(36)}`,
      category: factCategory,
      label: factLabel.trim(),
      content: factContent.trim(),
      updatedAt: new Date().toISOString(),
    };
    setFactLabel("");
    setFactContent("");
    void saveStructuredKnowledge(faqs, [...facts, entry], "Dodano fakt firmowy do bazy wiedzy.");
  };

  if (loading && !data) {
    return (
      <section className="rounded-3xl border border-[#20252B]/14 bg-white p-6 text-xs font-semibold text-[#4E5866]">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 animate-spin text-[#A94D0E]" aria-hidden="true" />
          <span>Ladowanie modulu Baza wiedzy...</span>
        </div>
      </section>
    );
  }

  const stats = data?.stats;
  const gates = data?.gates;
  const docs = data?.documents ?? [];
  const uploadBlocked = !gates?.allowedForUpload;

  return (
    <section
      aria-labelledby="kb-heading"
      className="overflow-hidden rounded-3xl border border-[#20252B]/14 bg-white shadow-[0_20px_50px_-34px_rgba(32,37,43,0.16)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/10 bg-[#FAF8F4] px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
            <Database className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="kb-heading" className="text-base font-extrabold text-[#20252B]">
              Baza wiedzy
            </h2>
            <p className="text-xs text-[#4E5866]">
              Dokumenty firmowe (PDF, DOCX, TXT, MD, CSV), FAQ i kluczowe fakty do odpowiedzi ze zrodlami.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadKnowledge()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#20252B]/16 bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Odswiez</span>
        </button>
      </div>

      <div className="space-y-5 p-6">
        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-4 py-2.5 text-xs font-bold text-[#1F4E4A]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#9A2C22]/30 bg-[#FBEAE8] px-4 py-3 text-xs font-semibold text-[#9A2C22]"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Fail-closed gate notice */}
        {gates && !gates.allowedForPublicRag && (
          <div className="rounded-2xl border border-[#A94D0E]/30 bg-[#FDF5EC] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#7F3609]">
              <Lock className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
              <span>Baza wiedzy w trybie bezpiecznym (oczekiwanie na zewnetrzne bindingi i flagi)</span>
            </div>
            <ul className="list-disc space-y-0.5 pl-5 text-[11px] text-[#7F3609]">
              {gates.blockers.slice(0, 5).map((b) => (
                <li key={b.code}>{b.label}</li>
              ))}
            </ul>
            <p className="flex items-center gap-1.5 text-[11px] text-[#7F3609]">
              <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Skanowanie antywirusowe (malware scanner): niedostepne w tym srodowisku - obowiazuje walidacja sygnatur, zip-bomb, XXE i limitow.
              </span>
            </p>
          </div>
        )}

        {/* Overview KPI Row */}
        {stats && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
              <p className="text-[11px] font-bold text-[#4E5866]">Dokumenty</p>
              <p className="mt-0.5 text-lg font-extrabold text-[#20252B] tabular-nums">
                {stats.totalDocuments} / {stats.maxFiles}
              </p>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
              <p className="text-[11px] font-bold text-[#4E5866]">Gotowe fragmenty</p>
              <p className="mt-0.5 text-lg font-extrabold text-[#1F4E4A] tabular-nums">
                {stats.totalChunks}
              </p>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
              <p className="text-[11px] font-bold text-[#4E5866]">Zajete miejsce</p>
              <p className="mt-0.5 text-lg font-extrabold text-[#20252B] tabular-nums">
                {formatBytes(stats.usedBytes)} / {formatBytes(stats.maxTotalBytes)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
              <p className="text-[11px] font-bold text-[#4E5866]">Bledy / Wylaczone</p>
              <p className="mt-0.5 text-lg font-extrabold text-[#20252B] tabular-nums">
                {stats.failedDocuments} / {stats.disabledDocuments}
              </p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Sekcje Bazy wiedzy"
          className="flex flex-wrap gap-2 border-b border-[#20252B]/10 pb-3"
        >
          {[
            { id: "documents" as const, label: `Dokumenty (${docs.length})` },
            { id: "faq" as const, label: `FAQ (${faqs.length})` },
            { id: "facts" as const, label: `Fakty firmowe (${facts.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[36px] rounded-xl px-4 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#20252B] text-white"
                  : "border border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B] hover:border-[#A94D0E]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* DOCUMENTS TAB */}
        {activeTab === "documents" && (
          <div className="space-y-4">
            {/* Upload Bar */}
            <div className="rounded-2xl border border-dashed border-[#20252B]/25 bg-[#FAF8F4] p-4 space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-[200px] flex-1 space-y-1 text-[11px] font-bold text-[#4E5866]">
                  <span>Opcjonalny tytul dokumentu</span>
                  <input
                    type="text"
                    maxLength={140}
                    value={selectedTitle}
                    onChange={(e) => setSelectedTitle(e.target.value)}
                    disabled={uploadBlocked || busy === "upload"}
                    placeholder="np. Cennik uslug 2026"
                    className="w-full rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B] disabled:opacity-55"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.csv"
                    disabled={uploadBlocked || busy === "upload"}
                    onChange={(e) => void handleUploadFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                    id="kb-file-upload"
                  />
                  <label
                    htmlFor="kb-file-upload"
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold ${
                      uploadBlocked || busy === "upload"
                        ? "cursor-not-allowed bg-[#20252B]/35 text-white"
                        : "cursor-pointer bg-[#20252B] text-white hover:bg-[#A94D0E]"
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{busy === "upload" ? "Przesylanie..." : "Dodaj plik (PDF/DOCX/TXT/MD/CSV)"}</span>
                  </label>
                </div>
              </div>
              <p className="text-[11px] text-[#4E5866]">
                Limity poczatkowe: maks. {formatBytes(data?.limits.maxFileBytes ?? 5 * 1024 * 1024)} na plik,{" "}
                {data?.limits.maxFilesPerAssistant ?? 20} plikow na asystenta. Nie przesylaj hasel, PESEL ani danych kart platniczych.
              </p>
            </div>

            {/* Filter & Search Bar */}
            {docs.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] px-3.5 py-2.5">
                <input
                  type="search"
                  value={kbQuery}
                  onChange={(e) => setKbQuery(e.target.value)}
                  placeholder="Szukaj po nazwie lub pliku..."
                  className="min-w-[180px] flex-1 rounded-xl border border-[#20252B]/14 bg-white px-3 py-1.5 text-xs text-[#20252B]"
                />
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: "all", label: "Wszystkie" },
                      { id: "ready", label: "Gotowe" },
                      { id: "disabled", label: "Wylaczone" },
                      { id: "failed", label: "Bledy" },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setDocStatusFilter(st.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        docStatusFilter === st.id
                          ? "bg-[#20252B] text-white"
                          : "border border-[#20252B]/14 bg-white text-[#4E5866] hover:border-[#A94D0E]"
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Empty State or Document List */}
            {docs.length === 0 ? (
              <div className="rounded-2xl border border-[#20252B]/10 bg-white px-6 py-8 text-center space-y-2">
                <BookOpen className="mx-auto h-7 w-7 text-[#A94D0E]" aria-hidden="true" />
                <p className="text-sm font-bold text-[#20252B]">
                  Dodaj dokumenty swojej firmy, aby asystent odpowiadal na podstawie Twoich danych.
                </p>
                <p className="text-xs text-[#4E5866]">
                  Obslugiwane formaty: PDF (warstwa tekstowa), DOCX, TXT, Markdown oraz CSV.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#20252B]/10 rounded-2xl border border-[#20252B]/12">
                {docs
                  .filter((doc) => {
                    if (docStatusFilter === "ready" && doc.status !== "ready") return false;
                    if (docStatusFilter === "disabled" && doc.enabled && doc.status !== "disabled") return false;
                    if (
                      docStatusFilter === "failed" &&
                      !["failed", "rejected", "quarantined"].includes(doc.status)
                    ) {
                      return false;
                    }
                    const q = kbQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      doc.title.toLowerCase().includes(q) ||
                      doc.originalFileName.toLowerCase().includes(q)
                    );
                  })
                  .map((doc) => {
                  const st = STATUS_LABELS[doc.status] ?? {
                    label: doc.status,
                    tone: "bg-[#ECE8E1] text-[#20252B]",
                  };
                  return (
                    <div key={doc.documentId} className="space-y-2 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                            {editingDocId === doc.documentId ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={editingTitle}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  maxLength={140}
                                  className="rounded-lg border border-[#20252B]/25 px-2.5 py-1 text-xs text-[#20252B]"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDocAction(
                                      doc.documentId,
                                      "PATCH",
                                      { action: "rename", title: editingTitle },
                                      "Zmieniono nazwe dokumentu."
                                    )
                                  }
                                  className="rounded-lg bg-[#20252B] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                                >
                                  Zapisz
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingDocId(null)}
                                  className="rounded-lg border border-[#20252B]/20 px-2.5 py-1 text-[11px] font-bold text-[#4E5866] cursor-pointer"
                                >
                                  Anuluj
                                </button>
                              </div>
                            ) : (
                              <p className="truncate text-sm font-extrabold text-[#20252B]">
                                {doc.title}
                              </p>
                            )}
                            <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${st.tone}`}>
                              {st.label}
                            </span>
                            <span className="rounded-md bg-[#FAF8F4] px-2 py-0.5 font-mono text-[10.5px] text-[#4E5866]">
                              v{doc.activeVersion ?? doc.version} · {doc.fileType.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4E5866]">
                            Plik: {doc.originalFileName} · {formatBytes(doc.sizeBytes)} · Fragmenty: {doc.chunkCount}
                            {doc.pageCount ? ` · Strony: ${doc.pageCount}` : ""} · Jezyk: {doc.languageHint}
                          </p>
                          {doc.requiresOcr && (
                            <p className="flex items-center gap-1 text-[11px] font-semibold text-[#A94D0E]">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Ten plik PDF wymaga OCR (brak warstwy tekstowej).</span>
                            </p>
                          )}
                          {doc.errorMessage && (
                            <p className="text-[11px] font-semibold text-[#9A2C22]">
                              {doc.errorMessage}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy === doc.documentId}
                            onClick={() => {
                              setEditingDocId(doc.documentId);
                              setEditingTitle(doc.title);
                            }}
                            className="rounded-lg border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                          >
                            Zmien nazwe
                          </button>
                          <button
                            type="button"
                            disabled={busy === doc.documentId}
                            onClick={() =>
                              void handleDocAction(
                                doc.documentId,
                                "PATCH",
                                { action: "toggle", enabled: !doc.enabled },
                                doc.enabled ? "Dokument wylaczony." : "Dokument wlaczony."
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                          >
                            {doc.enabled ? (
                              <ToggleRight className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
                            ) : (
                              <ToggleLeft className="h-3.5 w-3.5 text-[#4E5866]" aria-hidden="true" />
                            )}
                            <span>{doc.enabled ? "Aktywny" : "Wylaczony"}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy === doc.documentId || uploadBlocked}
                            onClick={() =>
                              void handleDocAction(
                                doc.documentId,
                                "PATCH",
                                { action: "reprocess" },
                                "Dokument zostal ponownie przetworzony."
                              )
                            }
                            className="rounded-lg border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] disabled:opacity-45 cursor-pointer"
                          >
                            Przetworz ponownie
                          </button>
                          <button
                            type="button"
                            disabled={busy === doc.documentId}
                            onClick={() =>
                              void handleDocAction(
                                doc.documentId,
                                "DELETE",
                                undefined,
                                "Dokument oraz powiazane wektory zostaly usuniete."
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#9A2C22]/30 bg-[#FBEAE8] px-2.5 py-1.5 text-[11px] font-bold text-[#9A2C22] hover:bg-[#f6d9d5] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Usun</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STRUCTURED FAQ TAB */}
        {activeTab === "faq" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-3">
              <p className="text-xs font-extrabold text-[#20252B]">Dodaj ustrukturyzowane FAQ</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={faqCategory}
                  onChange={(e) => setFaqCategory(e.target.value)}
                  placeholder="Kategoria (np. Dostawa, Cennik)"
                  className="rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B]"
                />
                <input
                  type="text"
                  value={faqTags}
                  onChange={(e) => setFaqTags(e.target.value)}
                  placeholder="Tagi po przecinku (np. kurier, zwrot)"
                  className="rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B]"
                />
              </div>
              <input
                type="text"
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                placeholder="Pytanie klienta..."
                className="w-full rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B]"
              />
              <textarea
                rows={2}
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                placeholder="Precyzyjna odpowiedz..."
                className="w-full rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B]"
              />
              <button
                type="button"
                disabled={busy === "structured" || !faqQuestion.trim() || !faqAnswer.trim() || !data?.flags.AI_KNOWLEDGE_BASE_ENABLED}
                onClick={handleAddFaq}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-45 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Zapisz FAQ</span>
              </button>
            </div>

            {faqs.length === 0 ? (
              <p className="text-xs text-[#4E5866]">Brak wpisow FAQ w bazie wiedzy.</p>
            ) : (
              <ul className="divide-y divide-[#20252B]/10 rounded-2xl border border-[#20252B]/12">
                {faqs.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] font-bold text-[#A94D0E]">
                        {item.category}
                        {item.tags.length > 0 ? ` · ${item.tags.join(", ")}` : ""}
                      </p>
                      <p className="text-xs font-extrabold text-[#20252B]">{item.question}</p>
                      <p className="text-xs text-[#4E5866]">{item.answer}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void saveStructuredKnowledge(
                          faqs.filter((f) => f.id !== item.id),
                          facts,
                          "Usunieto wpis FAQ."
                        )
                      }
                      className="rounded-lg border border-[#9A2C22]/30 bg-[#FBEAE8] px-2.5 py-1 text-[11px] font-bold text-[#9A2C22] cursor-pointer"
                    >
                      Usun
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* COMPANY FACTS TAB */}
        {activeTab === "facts" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-3">
              <p className="text-xs font-extrabold text-[#20252B]">Dodaj krotki fakt firmowy</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  value={factCategory}
                  onChange={(e) => setFactCategory(e.target.value as StructuredCompanyFact["category"])}
                  className="rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B]"
                >
                  {Object.entries(FACT_CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={factLabel}
                  onChange={(e) => setFactLabel(e.target.value)}
                  placeholder="Etykieta (np. Godziny pracy)"
                  className="rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B] sm:col-span-2"
                />
              </div>
              <textarea
                rows={2}
                value={factContent}
                onChange={(e) => setFactContent(e.target.value)}
                placeholder="np. Pon-Pt 8:00-16:00, Sobota zamkniete."
                className="w-full rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs text-[#20252B]"
              />
              <button
                type="button"
                disabled={busy === "structured" || !factLabel.trim() || !factContent.trim() || !data?.flags.AI_KNOWLEDGE_BASE_ENABLED}
                onClick={handleAddFact}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-45 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Zapisz fakt</span>
              </button>
            </div>

            {facts.length === 0 ? (
              <p className="text-xs text-[#4E5866]">Brak dodanych faktow firmowych.</p>
            ) : (
              <ul className="divide-y divide-[#20252B]/10 rounded-2xl border border-[#20252B]/12">
                {facts.map((fact) => (
                  <li key={fact.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] font-bold text-[#1F4E4A]">
                        {FACT_CATEGORY_LABELS[fact.category]}
                      </p>
                      <p className="text-xs font-extrabold text-[#20252B]">{fact.label}</p>
                      <p className="text-xs text-[#4E5866]">{fact.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void saveStructuredKnowledge(
                          faqs,
                          facts.filter((f) => f.id !== fact.id),
                          "Usunieto fakt firmowy."
                        )
                      }
                      className="rounded-lg border border-[#9A2C22]/30 bg-[#FBEAE8] px-2.5 py-1 text-[11px] font-bold text-[#9A2C22] cursor-pointer"
                    >
                      Usun
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
