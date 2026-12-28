"use client";

import React, { useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  BookMarked,
  Check,
  Eye,
  FileText,
  FileUp,
  Loader2,
  MessageSquare,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from "lucide-react";
import {
  KNOWLEDGE_TILE_CATEGORY_OPTIONS,
  MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT,
  type AssistantKnowledgeBookRef,
  type AssistantProfileRecord,
  type KnowledgeTileCategory,
} from "@/lib/assistantStudioTypes";
import {
  chunkBookPages,
  MAX_BOOK_PAGES,
  packBookChunksIntoBundles,
  type KnowledgeBookChunk,
} from "@/lib/knowledgeBookChunker";
import {
  MAX_CLIENT_BOOK_FILE_BYTES,
  readFullBookFileInBrowser,
  type ClientReadProgress,
} from "@/lib/clientDocumentReader";

export interface AssistantKnowledgeBooksLibraryProps {
  user: User | null;
  books: AssistantKnowledgeBookRef[];
  onProfileUpdated: (nextProfile: AssistantProfileRecord) => void;
  onOpenChat?: () => void;
}

function makeBookId(): string {
  return `book_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function classifyBookCategory(title: string, sample: string): KnowledgeTileCategory {
  const norm = `${title} ${sample}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
  if (/(cennik|cena|koszt|stawk|pln|eur|netto|brutto)/.test(norm)) return "cennik";
  if (/(dostaw|transport|wysylk|kurier|hds)/.test(norm)) return "dostawa";
  if (/(produkcj|montaz|instrukcj|technicz|konstrukcj)/.test(norm)) return "produkcja";
  if (/(ofert|katalog|produkt|promocj)/.test(norm)) return "oferty";
  if (/(regulamin|umow|gwarancj|zasad|praw|kodeks)/.test(norm)) return "zasady";
  if (/(biuro|kontakt|godziny|obslug)/.test(norm)) return "biuro";
  return "inne";
}

export function AssistantKnowledgeBooksLibrary({
  user,
  books,
  onProfileUpdated,
  onOpenChat,
}: AssistantKnowledgeBooksLibraryProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ClientReadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mutatingBookId, setMutatingBookId] = useState<string | null>(null);

  // Book inspector modal/drawer state
  const [inspectBookId, setInspectBookId] = useState<string | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectChunks, setInspectChunks] = useState<KnowledgeBookChunk[]>([]);
  const [inspectTotalChunks, setInspectTotalChunks] = useState(0);
  const [inspectQuery, setInspectQuery] = useState("");
  const [inspectPage, setInspectPage] = useState("");
  const [inspectError, setInspectError] = useState<string | null>(null);

  const activeBookCount = useMemo(
    () => books.filter((b) => b.active !== false).length,
    [books]
  );
  const totalPagesStored = useMemo(
    () => books.reduce((sum, b) => sum + (b.pageCount || 0), 0),
    [books]
  );

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 6500);
  };

  const handleUploadFullBook = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setNotice(null);

    if (!user) {
      setError("Zaloguj się przez Google, aby wgrać pełną książkę lub dokument do biblioteki bota.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (books.length >= MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT) {
      setError(
        `Osiągnięto limit ${MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT} pełnych dokumentów w bibliotece. Usuń starszy dokument, aby dodać kolejny.`
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_CLIENT_BOOK_FILE_BYTES) {
      setError("Plik przekracza maksymalny rozmiar 50 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setBusy(true);
    setProgress({
      phase: "reading",
      label: `Otwieram plik „${file.name}” w przeglądarce...`,
      current: 0,
      total: 1,
      percent: 5,
    });

    try {
      const readRes = await readFullBookFileInBrowser(file, (p) => setProgress(p));
      if (!readRes.ok) {
        setError(readRes.error);
        return;
      }

      let pagesToIndex = readRes.pages;
      let pageCount = readRes.pageCount;

      // Smart scanned-PDF fallback for small scanned PDFs (<= 4 MB)
      if (readRes.isLikelyScannedPdf) {
        if (file.size <= 4 * 1024 * 1024) {
          setProgress({
            phase: "reading",
            label: "Wykryto skan PDF bez warstwy tekstu - uruchamiam odczyt OCR AI...",
            current: 1,
            total: 1,
            percent: 45,
          });
          const idToken = await user.getIdToken();
          const fd = new FormData();
          fd.append("file", file);
          fd.append("lang", "pl");
          fd.append("mode", "whole_document");
          const ocrRes = await fetch("/api/ai-assistants/knowledge/extract-tiles", {
            method: "POST",
            headers: { Authorization: `Bearer ${idToken}` },
            body: fd,
          });
          const ocrJson = (await ocrRes.json().catch(() => ({}))) as {
            ok?: boolean;
            tiles?: Array<{ content: string }>;
            error?: string;
          };
          if (ocrRes.ok && ocrJson.ok && Array.isArray(ocrJson.tiles) && ocrJson.tiles.length > 0) {
            pagesToIndex = ocrJson.tiles.map((t, idx) => ({
              page: idx + 1,
              text: t.content,
            }));
            pageCount = Math.max(pageCount, pagesToIndex.length);
          } else {
            setError(
              ocrJson.error ||
                "Ten plik PDF składa się ze skanów obrazów bez warstwy tekstowej. Zapisz wersję PDF z tekstem (OCR) lub jako DOCX/TXT."
            );
            return;
          }
        } else {
          setError(
            `Ten plik PDF (${readRes.pageCount} str., ${(file.size / 1024 / 1024).toFixed(1)} MB) składa się ze skanów obrazów bez warstwy tekstowej. Przepuść go najpierw przez narzędzie OCR (PDF z warstwą tekstu) lub zapisz jako DOCX/TXT, a wczytamy 100% wszystkich stron.`
          );
          return;
        }
      }

      setProgress({
        phase: "chunking",
        label: `Dzielę cały dokument (${pageCount} str.) na indeksowane sekcje z numerami stron...`,
        current: 1,
        total: 1,
        percent: 70,
      });

      const chunked = chunkBookPages(pagesToIndex);
      if (chunked.chunks.length === 0) {
        setError("Nie znaleziono czytelnego tekstu w tym dokumencie.");
        return;
      }

      const bundles = packBookChunksIntoBundles(chunked.chunks);
      const bookId = makeBookId();
      const idToken = await user.getIdToken();

      // Upload compact bundles sequentially with live progress
      for (let bIdx = 0; bIdx < bundles.length; bIdx++) {
        setProgress({
          phase: "uploading",
          label: `Zapisuję 100% treści w chmurze: paczka ${bIdx + 1} z ${bundles.length}...`,
          current: bIdx + 1,
          total: bundles.length,
          percent: 72 + Math.round(((bIdx + 1) / bundles.length) * 20),
        });

        const res = await fetch("/api/ai-assistants/knowledge/books", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action: "save_bundle",
            bookId,
            bundleIndex: bIdx,
            chunks: bundles[bIdx],
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          setError(data.error || `Nie udało się zapisać paczki ${bIdx + 1}/${bundles.length} w chmurze.`);
          return;
        }
      }

      setProgress({
        phase: "committing",
        label: "Finalizuję indeks książki i podpinam do pamięci asystenta...",
        current: 1,
        total: 1,
        percent: 96,
      });

      const todayIso = new Date().toISOString().slice(0, 10);
      const category = classifyBookCategory(readRes.title, chunked.chunks[0]?.text ?? "");
      const commitRes = await fetch("/api/ai-assistants/knowledge/books", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "commit_book",
          book: {
            id: bookId,
            title: readRes.title,
            fileName: readRes.fileName,
            fileType: readRes.fileType,
            category,
            pageCount: chunked.pageCount,
            chunkCount: chunked.chunks.length,
            bundleCount: bundles.length,
            totalChars: chunked.totalChars,
            validAsOf: todayIso,
            outline: chunked.outline,
          },
        }),
      });
      const commitData = (await commitRes.json().catch(() => ({}))) as {
        ok?: boolean;
        profile?: AssistantProfileRecord;
        error?: string;
      };
      if (!commitRes.ok || !commitData.ok || !commitData.profile) {
        setError(commitData.error || "Nie udało się zatwierdzić dokumentu w bibliotece bota.");
        return;
      }

      onProfileUpdated(commitData.profile);
      const truncNote = chunked.truncated
        ? ` (osiągnięto bezpieczny limit ${MAX_BOOK_PAGES} stron / 1000 sekcji)`
        : " - zapisano 100% treści";
      showNotice(
        `Zapisano cały dokument „${readRes.title}” (${chunked.pageCount} str., ${chunked.chunks.length} sekcji, ${chunked.totalChars.toLocaleString("pl-PL")} znaków${truncNote}). Bot już zna całą książkę!`
      );
    } catch {
      setError("Wystąpił błąd podczas odczytu lub zapisu dokumentu. Spróbuj ponownie.");
    } finally {
      setBusy(false);
      setProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleToggleBookActive = async (book: AssistantKnowledgeBookRef) => {
    if (!user) return;
    setError(null);
    setMutatingBookId(book.id);
    try {
      const idToken = await user.getIdToken();
      const nextActive = book.active === false;
      const res = await fetch("/api/ai-assistants/knowledge/books", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ bookId: book.id, active: nextActive }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        profile?: AssistantProfileRecord;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.profile) {
        setError(data.error || "Nie udało się zmienić statusu dokumentu.");
        return;
      }
      onProfileUpdated(data.profile);
      showNotice(
        nextActive
          ? `Włączono dokument „${book.title}” w pamięci asystenta.`
          : `Wstrzymano dokument „${book.title}” (asystent chwilowo go nie używa).`
      );
    } finally {
      setMutatingBookId(null);
    }
  };

  const handleDeleteBook = async (book: AssistantKnowledgeBookRef) => {
    if (!user) return;
    setError(null);
    setMutatingBookId(book.id);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(
        `/api/ai-assistants/knowledge/books?bookId=${encodeURIComponent(book.id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${idToken}` },
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        profile?: AssistantProfileRecord;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.profile) {
        setError(data.error || "Nie udało się usunąć dokumentu z biblioteki.");
        return;
      }
      if (inspectBookId === book.id) {
        setInspectBookId(null);
        setInspectChunks([]);
      }
      onProfileUpdated(data.profile);
      showNotice(`Usunięto dokument „${book.title}” oraz wszystkie jego sekcje z chmury.`);
    } finally {
      setMutatingBookId(null);
    }
  };

  const loadBookPreview = async (bookId: string, q = "", page = "") => {
    if (!user) return;
    setInspectBookId(bookId);
    setInspectLoading(true);
    setInspectError(null);
    try {
      const idToken = await user.getIdToken();
      const params = new URLSearchParams({ bookId });
      if (q.trim()) params.set("q", q.trim());
      if (page.trim()) params.set("page", page.trim());
      const res = await fetch(`/api/ai-assistants/knowledge/books?${params.toString()}`, {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        chunks?: KnowledgeBookChunk[];
        totalChunks?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setInspectError(data.error || "Nie udało się wczytać podglądu stron.");
        return;
      }
      setInspectChunks(data.chunks ?? []);
      setInspectTotalChunks(data.totalChunks ?? 0);
    } catch {
      setInspectError("Błąd połączenia podczas pobierania stron dokumentu.");
    } finally {
      setInspectLoading(false);
    }
  };

  return (
    <section className="space-y-4 rounded-3xl border-2 border-[#E98636]/35 bg-gradient-to-br from-white via-[#FFFDF9] to-[#FDF5EB]/70 p-5 sm:p-6 shadow-[0_16px_38px_-26px_rgba(32,37,43,0.2)]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#20252B]/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E98636] text-[#20252B] shadow-xs">
            <BookMarked className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#20252B]">
                Biblioteka pełnych książek i dokumentów (PDF / DOCX / TXT)
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2.5 py-0.5 text-[11px] font-bold text-[#1F4E4A]">
                Do 500 stron · 100% treści
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
              Wgraj całą książkę (np. 66, 150 lub 400 stron), katalog albo podręcznik do 50 MB.
              Przeglądarka czyta każdą stronę z zachowaniem numerów stron i rozdziałów, zapisuje
              100% tekstu w chmurze, a asystent sam znajduje właściwe fragmenty przy każdym pytaniu
              (możesz pytać nawet o konkretną stronę, np. „co jest na stronie 42?”).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv"
            className="hidden"
            onChange={(e) => void handleUploadFullBook(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            disabled={busy || books.length >= MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#20252B] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#313840] disabled:opacity-55 cursor-pointer"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#E98636]" aria-hidden="true" />
                <span>Przetwarzam całą książkę...</span>
              </>
            ) : (
              <>
                <FileUp className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                <span>Wgraj całą książkę / PDF (do 500 stron)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-lg border border-[#20252B]/10 bg-white px-2.5 py-1 font-bold text-[#20252B] tabular-nums">
          Zapisane dokumenty: {activeBookCount} / {MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT}
        </span>
        {totalPagesStored > 0 && (
          <span className="rounded-lg border border-[#1F4E4A]/20 bg-[#EDF4F2] px-2.5 py-1 font-bold text-[#1F4E4A] tabular-nums">
            Łącznie zindeksowanych stron: {totalPagesStored.toLocaleString("pl-PL")}
          </span>
        )}
        <span className="text-[11px] font-medium text-[#5A626C]">
          Bez obcinania do 20 kafelków - pełna pamięć dokumentu w osobnej bazie chmurowej
        </span>
      </div>

      {/* Live progress bar */}
      {progress && (
        <div
          role="status"
          className="space-y-2 rounded-2xl border border-[#E98636]/40 bg-[#FDF3E8] p-4"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#20252B]">
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#A94D0E]" aria-hidden="true" />
              <span>{progress.label}</span>
            </span>
            <span className="tabular-nums text-[#A94D0E]">{progress.percent}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/90 border border-[#E98636]/25">
            <div
              className="h-full rounded-full bg-[#E98636] transition-all duration-200"
              style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {/* Notices & Errors */}
      {notice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/80 px-4 py-3 text-xs font-bold text-[#1F4E4A]"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </span>
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F4E4A] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#173D3A] cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zapytaj bota o książkę</span>
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-2xl border border-[#9A2C22]/25 bg-[#FBEAE8] px-4 py-3 text-xs font-semibold text-[#9A2C22]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="shrink-0 text-[#9A2C22] hover:opacity-75 cursor-pointer"
            aria-label="Zamknij komunikat"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Empty state or Books list */}
      {books.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#20252B]/20 bg-white/80 p-5 text-center space-y-2">
          <p className="text-xs font-bold text-[#20252B]">
            Brak wgranych pełnych książek lub obszernych dokumentów PDF.
          </p>
          <p className="mx-auto max-w-xl text-[11.5px] leading-relaxed text-[#5A626C]">
            Kliknij <strong>„Wgraj całą książkę / PDF (do 500 stron)”</strong> powyżej, aby zapisać
            cały podręcznik, cennik lub specyfikację w 100% bez skracania. Do krótkich szybkich
            reguł (np. stawka za km) użyj sekcji Kafelków poniżej.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {books.map((book) => {
            const catLabel =
              KNOWLEDGE_TILE_CATEGORY_OPTIONS.find((c) => c.id === book.category)?.label ?? "Inne";
            const isActive = book.active !== false;
            const isInspecting = inspectBookId === book.id;
            const isMutating = mutatingBookId === book.id;

            return (
              <div
                key={book.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  isActive
                    ? "border-[#20252B]/14 bg-white shadow-2xs"
                    : "border-[#20252B]/10 bg-[#F6F3EE]/80 opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#20252B] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#F5D6B8]">
                        <FileText className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
                        {book.fileType}
                      </span>
                      <span className="rounded-md border border-[#20252B]/12 bg-[#FAF8F4] px-2 py-0.5 text-[10.5px] font-bold text-[#4E5866]">
                        {catLabel}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                          isActive
                            ? "bg-[#DCE8E6] text-[#1F4E4A]"
                            : "bg-[#EFEBE3] text-[#5A626C]"
                        }`}
                      >
                        {isActive ? "Aktywna w czacie" : "Wstrzymana"}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-extrabold text-[#20252B] break-words">
                      {book.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold text-[#4E5866] tabular-nums">
                      <span>{book.pageCount} stron</span>
                      <span>·</span>
                      <span>{book.chunkCount} sekcji w pamięci</span>
                      <span>·</span>
                      <span>{book.totalChars.toLocaleString("pl-PL")} znaków</span>
                      {book.validAsOf && (
                        <>
                          <span>·</span>
                          <span>Zapisano: {book.validAsOf}</span>
                        </>
                      )}
                    </div>

                    {book.outline && (
                      <p className="line-clamp-2 text-[11px] leading-relaxed text-[#5A626C]">
                        <strong className="text-[#20252B]">Spis / struktura:</strong> {book.outline}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => {
                        if (isInspecting) {
                          setInspectBookId(null);
                        } else {
                          setInspectQuery("");
                          setInspectPage("");
                          void loadBookPreview(book.id, "", "");
                        }
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-1.5 text-[11.5px] font-bold text-[#20252B] hover:border-[#E98636] hover:bg-white cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                      <span>{isInspecting ? "Ukryj strony" : "Podgląd stron"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => void handleToggleBookActive(book)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#20252B]/14 bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
                      title={isActive ? "Wstrzymaj w czacie" : "Aktywuj w czacie"}
                    >
                      {isActive ? (
                        <ToggleRight className="h-4 w-4 text-[#1F4E4A]" aria-hidden="true" />
                      ) : (
                        <ToggleLeft className="h-4 w-4 text-[#7A838E]" aria-hidden="true" />
                      )}
                      <span>{isActive ? "Włączona" : "Wyłączona"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => void handleDeleteBook(book)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#9A2C22]/20 bg-[#FBEAE8]/70 px-2.5 py-1.5 text-[11.5px] font-bold text-[#9A2C22] hover:bg-[#FBEAE8] cursor-pointer"
                      title="Usuń książkę z bazy wiedzy"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Usuń</span>
                    </button>
                  </div>
                </div>

                {/* Interactive Page & Full-Text Book Inspector */}
                {isInspecting && (
                  <div className="mt-4 space-y-3 border-t border-[#20252B]/10 pt-3.5">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void loadBookPreview(book.id, inspectQuery, inspectPage);
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <div className="relative flex-1 min-w-[180px]">
                        <Search
                          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#626C7A]"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={inspectQuery}
                          onChange={(e) => setInspectQuery(e.target.value)}
                          placeholder="Szukaj słowa lub frazy w całej książce..."
                          className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] py-2 pl-8 pr-3 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={book.pageCount}
                        value={inspectPage}
                        onChange={(e) => setInspectPage(e.target.value)}
                        placeholder={`Strona (1-${book.pageCount})`}
                        className="w-32 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={inspectLoading}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#313840] cursor-pointer"
                      >
                        {inspectLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Search className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                        )}
                        <span>Filtruj</span>
                      </button>
                    </form>

                    {inspectError && (
                      <div className="rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] px-3 py-2 text-xs font-semibold text-[#9A2C22]">
                        {inspectError}
                      </div>
                    )}

                    {inspectLoading ? (
                      <div className="flex items-center gap-2 py-4 text-xs font-semibold text-[#5A626C]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#E98636]" aria-hidden="true" />
                        <span>Wczytuję zapisane strony książki z chmury...</span>
                      </div>
                    ) : inspectChunks.length === 0 ? (
                      <p className="py-3 text-xs text-[#5A626C]">
                        Brak pasujących fragmentów dla tego filtra. Wyczyść wyszukiwanie, aby zobaczyć wszystkie sekcje.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold text-[#5A626C]">
                          Wyświetlono {inspectChunks.length} z {inspectTotalChunks} zapisanych sekcji dokumentu:
                        </p>
                        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                          {inspectChunks.map((ch) => (
                            <div
                              key={ch.seq}
                              className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3 text-xs"
                            >
                              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-extrabold text-[#A94D0E]">
                                  {ch.pageEnd > ch.pageStart
                                    ? `Strony ${ch.pageStart}-${ch.pageEnd}`
                                    : `Strona ${ch.pageStart}`}
                                  {ch.sectionTitle ? ` · ${ch.sectionTitle}` : ""}
                                </span>
                                <span className="text-[10.5px] font-semibold text-[#626C7A] tabular-nums">
                                  Sekcja #{ch.seq + 1} · {ch.text.length} zn.
                                </span>
                              </div>
                              <p className="whitespace-pre-wrap leading-relaxed text-[#20252B]">
                                {ch.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
