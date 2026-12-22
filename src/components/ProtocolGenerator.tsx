"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Download,
  Image as ImageIcon,
  Plus,
  Printer,
  Save,
  ShieldCheck,
  Stamp,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { MobileA4PreviewSheet } from "@/components/MobileA4PreviewSheet";
import { SaveToast } from "@/components/SaveToast";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { safeSetLocalStorageItem } from "@/lib/localStorageHealth";
import { useDebouncedSave } from "@/lib/useDebouncedSave";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";

const StampCreatorModal = dynamic(
  () => import("@/components/StampCreatorModal").then((m) => m.StampCreatorModal),
  { ssr: false }
);

interface ProtocolPhoto {
  id: string;
  dataUrl: string;
  caption: string;
}

interface ProtocolCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

const DEFAULT_PROTOCOL_CHECKLIST: ProtocolCheckItem[] = [
  { id: "chk_1", label: "Zgodność wymiarów i materiałów z umową / projektem", checked: true },
  { id: "chk_2", label: "Powierzchnie oczyszczone, bez uszkodzeń i zarysowań", checked: true },
  { id: "chk_3", label: "Próba szczelności / uruchomienie instalacji pod obciążeniem", checked: true },
  { id: "chk_4", label: "Uprzątnięcie terenu robót i wywóz odpadów", checked: true },
];

interface ProtocolGeneratorProps {
  onBack: () => void;
}

const PROTOCOL_DRAFT_KEY = "calcupdf_protocol_draft_v1";

export function ProtocolGenerator({ onBack }: ProtocolGeneratorProps) {
  const [protocolNo, setProtocolNo] = useState("PO/2026/12/001");
  const [date, setDate] = useState("2026-12-18");
  const [location, setLocation] = useState("Warszawa, ul. Przykładowa 12");
  const [contractRef, setContractRef] = useState("Umowa / Zlecenie nr 12/2026");
  const [contractor, setContractor] = useState(
    "TWOJA FIRMA SP. Z O.O., NIP: 123-456-78-90"
  );
  const [client, setClient] = useState("Jan Kowalski");
  const [scope, setScope] = useState(
    "1. Przygotowanie podłoża i gruntowanie powierzchni.\n2. Układanie płytek gresowych w łazience i korytarzu.\n3. Fugowanie, silikonowanie i sprzątanie po pracach."
  );
  const [status, setStatus] = useState("Bez zastrzeżeń i usterek");
  const [remarks, setRemarks] = useState(
    "Brak uwag. Prace wykonano zgodnie ze sztuką budowlaną i umową."
  );
  const [warrantyMonths, setWarrantyMonths] = useState("24 miesiące");
  const [settlementAmount, setSettlementAmount] = useState("");
  const [handoverKeys, setHandoverKeys] = useState(false);
  const [handoverDocs, setHandoverDocs] = useState(true);
  const [handoverWarrantyCard, setHandoverWarrantyCard] = useState(true);
  const router = useRouter();
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [lastSavedSig, setLastSavedSig] = useState<string | null>(null);
  const [photos, setPhotos] = useState<ProtocolPhoto[]>([]);
  const [checklist, setChecklist] = useState<ProtocolCheckItem[]>(DEFAULT_PROTOCOL_CHECKLIST);
  const [newCheckLabel, setNewCheckLabel] = useState("");
  const [stampDataUrl, setStampDataUrl] = useState<string | null>(null);
  const [stampModalOpen, setStampModalOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const currentSig = JSON.stringify({
    protocolNo,
    date,
    location,
    contractRef,
    contractor,
    client,
    scope,
    status,
    remarks,
    warrantyMonths,
    settlementAmount,
    handoverKeys,
    handoverDocs,
    handoverWarrantyCard,
  });
  const isDirty = lastSavedSig !== null && currentSig !== lastSavedSig;
  useUnsavedGuard(isDirty);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = new Date().toISOString().slice(0, 10);
      setDate(today);
      let loadedSig = JSON.stringify({
        protocolNo,
        date: today,
        location,
        contractRef,
        contractor,
        client,
        scope,
        status,
        remarks,
        warrantyMonths,
        settlementAmount,
        handoverKeys,
        handoverDocs,
        handoverWarrantyCard,
      });
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("draft") === "1") {
          const raw = localStorage.getItem(PROTOCOL_DRAFT_KEY);
          if (raw) {
            const p = JSON.parse(raw);
            if (p.protocolNo) setProtocolNo(p.protocolNo);
            if (p.date) setDate(p.date);
            if (p.location) setLocation(p.location);
            if (p.contractRef) setContractRef(p.contractRef);
            if (p.contractor) setContractor(p.contractor);
            if (p.client) setClient(p.client);
            if (p.scope) setScope(p.scope);
            if (p.status) setStatus(p.status);
            if (p.remarks) setRemarks(p.remarks);
            if (p.warrantyMonths) setWarrantyMonths(p.warrantyMonths);
            if (typeof p.settlementAmount === "string") setSettlementAmount(p.settlementAmount);
            if (typeof p.handoverKeys === "boolean") setHandoverKeys(p.handoverKeys);
            if (typeof p.handoverDocs === "boolean") setHandoverDocs(p.handoverDocs);
            if (typeof p.handoverWarrantyCard === "boolean") {
              setHandoverWarrantyCard(p.handoverWarrantyCard);
            }
            loadedSig = JSON.stringify({
              protocolNo: p.protocolNo ?? protocolNo,
              date: p.date ?? today,
              location: p.location ?? location,
              contractRef: p.contractRef ?? contractRef,
              contractor: p.contractor ?? contractor,
              client: p.client ?? client,
              scope: p.scope ?? scope,
              status: p.status ?? status,
              remarks: p.remarks ?? remarks,
              warrantyMonths: p.warrantyMonths ?? warrantyMonths,
              settlementAmount: typeof p.settlementAmount === "string" ? p.settlementAmount : settlementAmount,
              handoverKeys: typeof p.handoverKeys === "boolean" ? p.handoverKeys : handoverKeys,
              handoverDocs: typeof p.handoverDocs === "boolean" ? p.handoverDocs : handoverDocs,
              handoverWarrantyCard: typeof p.handoverWarrantyCard === "boolean" ? p.handoverWarrantyCard : handoverWarrantyCard,
            });
          }
        }
      } catch {
        /* ignore */
      }
      setLastSavedSig(loadedSig);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistDraft = (): boolean => {
    const res = safeSetLocalStorageItem(PROTOCOL_DRAFT_KEY, currentSig);
    if (res.ok) {
      setSaveError(null);
      setLastSavedSig(currentSig);
      return true;
    }
    setSaveError(
      res.quotaExceeded
        ? "Brak miejsca w przeglądarce — wyczyść stare szkice w Moim Biurku → Dostosuj."
        : "Nie udało się zapisać protokołu w przeglądarce."
    );
    return false;
  };

  useDebouncedSave(isDirty, currentSig, persistDraft, 550);

  const handleSaveToDesk = () => {
    if (persistDraft()) {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3800);
    }
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    persistDraft();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `protokol_${protocolNo}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    persistDraft();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `protokol_${protocolNo}`);
    } finally {
      setExporting(null);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const slotsLeft = Math.max(0, 4 - photos.length);
    if (slotsLeft === 0) {
      setSaveError("Możesz dodać maksymalnie 4 zdjęcia do jednego protokołu A4.");
      return;
    }
    const batch = files.slice(0, slotsLeft);
    for (const file of batch) {
      if (file.size > 6 * 1024 * 1024) {
        setSaveError("Zdjęcie jest za duże (maks. 6 MB).");
        continue;
      }
      try {
        const compressed = await compressImageFileToDataUrl(file, {
          maxWidth: 720,
          maxHeight: 540,
          quality: 0.74,
        });
        setPhotos((prev) => [
          ...prev,
          {
            id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            dataUrl: compressed,
            caption: `Zdjęcie ${prev.length + 1} — stan po wykonaniu prac`,
          },
        ]);
        setSaveError(null);
      } catch {
        setSaveError("Nie udało się przetworzyć zdjęcia.");
      }
    }
  };

  const addChecklistItem = () => {
    const trimmed = newCheckLabel.trim();
    if (!trimmed) return;
    setChecklist((prev) => [
      ...prev,
      { id: `chk_${Date.now()}`, label: trimmed, checked: true },
    ]);
    setNewCheckLabel("");
  };

  useGeneratorShortcuts({
    onSave: handleSaveToDesk,
    onPrint: () => void handleExportPDF(),
  });

  const handedItems: string[] = [];
  if (handoverDocs) handedItems.push("dokumentacja powykonawcza / instrukcje");
  if (handoverWarrantyCard) handedItems.push("karta gwarancyjna / atesty");
  if (handoverKeys) handedItems.push("komplet kluczy / pilotów");

  const isCleanAcceptance = status === "Bez zastrzeżeń i usterek";

  const renderProtocolSheet = (refProp?: React.Ref<HTMLDivElement>) => (
    <div
      ref={refProp}
      style={{
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        padding: "46px 52px",
        fontFamily: 'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: "11.5px",
        lineHeight: 1.55,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
      }}
    >
      <div>
        {/* Top Meta Bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "2px solid #0F172A",
            paddingBottom: "10px",
            marginBottom: "18px",
          }}
        >
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "#B45309", letterSpacing: "0.06em" }}>
              DOKUMENT ODBIORU ROBÓT I USŁUG
            </div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: "#0F172A", marginTop: "2px" }}>
              PROTOKÓŁ ODBIORU PRAC
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                backgroundColor: "#0F172A",
                color: "#FFFFFF",
                fontWeight: 800,
                fontSize: "12px",
                padding: "5px 12px",
                borderRadius: "4px",
              }}
            >
              {protocolNo}
            </div>
            <div style={{ marginTop: "4px", fontSize: "10.5px", color: "#475569" }}>
              Data: <strong>{date}</strong>
            </div>
          </div>
        </div>

        {/* Metadata Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "12px",
            backgroundColor: "#F8FAFC",
            border: "1px solid #E2E8F0",
            borderRadius: "6px",
            padding: "10px 14px",
            marginBottom: "18px",
            fontSize: "11px",
          }}
        >
          <div>
            <span style={{ color: "#64748B" }}>Miejsce realizacji: </span>
            <strong style={{ color: "#0F172A" }}>{location}</strong>
          </div>
          <div>
            <span style={{ color: "#64748B" }}>Podstawa wykonania: </span>
            <strong style={{ color: "#0F172A" }}>{contractRef || "Zlecenie ustne / pisemne"}</strong>
          </div>
        </div>

        {/* Parties */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "16px",
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              border: "1px solid #CBD5E1",
              borderRadius: "6px",
              padding: "12px 14px",
              backgroundColor: "#FAF9F7",
            }}
          >
            <div style={{ fontSize: "9.5px", fontWeight: 800, color: "#B45309", letterSpacing: "0.05em" }}>
              WYKONAWCA (PRZEKAZUJĄCY PRACE)
            </div>
            <div style={{ marginTop: "5px", fontWeight: 700, fontSize: "11.5px", whiteSpace: "pre-line" }}>
              {contractor}
            </div>
          </div>
          <div
            style={{
              border: "1px solid #CBD5E1",
              borderRadius: "6px",
              padding: "12px 14px",
              backgroundColor: "#FFFFFF",
            }}
          >
            <div style={{ fontSize: "9.5px", fontWeight: 800, color: "#334155", letterSpacing: "0.05em" }}>
              ZAMAWIAJĄCY / INWESTOR (ODBIERAJĄCY)
            </div>
            <div style={{ marginTop: "5px", fontWeight: 700, fontSize: "11.5px", whiteSpace: "pre-line" }}>
              {client}
            </div>
          </div>
        </div>

        {/* Scope */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontSize: "12px", fontWeight: 800, color: "#0F172A", marginBottom: "6px" }}>
            § 1. Zakres wykonanych i przekazanych prac
          </div>
          <div
            style={{
              whiteSpace: "pre-line",
              border: "1px solid #CBD5E1",
              borderRadius: "6px",
              padding: "12px 14px",
              backgroundColor: "#FFFFFF",
              lineHeight: 1.6,
            }}
          >
            {scope}
          </div>
        </div>

        {/* Acceptance status & warranty table */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontSize: "12px", fontWeight: 800, color: "#0F172A", marginBottom: "6px" }}>
            § 2. Ustalenia komisji odbiorowej i gwarancja
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
            <tbody>
              <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td style={{ padding: "7px 10px", width: "36%", backgroundColor: "#F8FAFC", fontWeight: 600, color: "#475569" }}>
                  Wynik odbioru:
                </td>
                <td
                  style={{
                    padding: "7px 10px",
                    fontWeight: 800,
                    color: isCleanAcceptance ? "#15803D" : "#B45309",
                  }}
                >
                  {status}
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 600, color: "#475569" }}>
                  Okres gwarancji / rękojmi:
                </td>
                <td style={{ padding: "7px 10px", fontWeight: 700, color: "#0F172A" }}>
                  {warrantyMonths} (od daty podpisania protokołu)
                </td>
              </tr>
              {settlementAmount.trim() !== "" && (
                <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                  <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 600, color: "#475569" }}>
                    Wartość odebranych prac:
                  </td>
                  <td style={{ padding: "7px 10px", fontWeight: 800, color: "#0F172A" }}>
                    {settlementAmount}
                  </td>
                </tr>
              )}
              <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 600, color: "#475569" }}>
                  Przekazane załączniki:
                </td>
                <td style={{ padding: "7px 10px", color: "#0F172A" }}>
                  {handedItems.length > 0 ? handedItems.join(", ") : "Brak dodatkowych załączników"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Remarks */}
        <div>
          <div style={{ fontSize: "12px", fontWeight: 800, color: "#0F172A", marginBottom: "6px" }}>
            § 3. Uwagi końcowe i ewentualne usterki
          </div>
          <div
            style={{
              border: "1px solid #E2E8F0",
              borderRadius: "6px",
              padding: "10px 14px",
              backgroundColor: "#FAF9F7",
              color: "#1E293B",
            }}
          >
            {remarks}
          </div>
          {checklist.length > 0 && (
            <div style={{ marginTop: "12px", breakInside: "avoid" }}>
              <div style={{ fontSize: "11px", fontWeight: 800, color: "#0F172A", marginBottom: "5px" }}>
                Lista kontrolna odbioru (checklista techniczna):
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "4px 12px",
                  border: "1px solid #E2E8F0",
                  borderRadius: "6px",
                  padding: "8px 12px",
                  backgroundColor: "#FFFFFF",
                  fontSize: "10px",
                }}
              >
                {checklist.map((item) => (
                  <div key={item.id} style={{ display: "flex", alignItems: "flex-start", gap: "6px" }}>
                    <span
                      style={{
                        fontWeight: 800,
                        color: item.checked ? "#15803D" : "#94A3B8",
                        fontSize: "11px",
                        lineHeight: 1.2,
                      }}
                    >
                      {item.checked ? "☑" : "☐"}
                    </span>
                    <span style={{ color: item.checked ? "#0F172A" : "#64748B" }}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {photos.length > 0 && (
            <div style={{ marginTop: "12px", breakInside: "avoid" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#0F172A", marginBottom: "6px" }}>
                Dokumentacja fotograficzna ({photos.length} {photos.length === 1 ? "zdjęcie" : "zdjęcia"}):
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: photos.length === 1 ? "1fr" : "1fr 1fr",
                  gap: "8px",
                }}
              >
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    style={{
                      border: "1px solid #CBD5E1",
                      borderRadius: "6px",
                      padding: "5px",
                      backgroundColor: "#FFFFFF",
                      textAlign: "center",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.dataUrl}
                      alt={photo.caption}
                      style={{
                        maxHeight: photos.length === 1 ? "180px" : "120px",
                        width: "100%",
                        objectFit: "cover",
                        margin: "0 auto",
                        display: "block",
                        borderRadius: "4px",
                      }}
                    />
                    {photo.caption.trim() && (
                      <div style={{ marginTop: "4px", fontSize: "9px", color: "#475569" }}>
                        {photo.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <p style={{ marginTop: "10px", fontSize: "10px", color: "#475569" }}>
            Niniejszy protokół sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron, i stanowi on podstawę do końcowego rozliczenia prac.
          </p>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "72px",
          paddingTop: stampDataUrl ? "22px" : "48px",
          fontSize: "10.5px",
          textAlign: "center",
          color: "#475569",
          alignItems: "end",
        }}
      >
        <div>
          {stampDataUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={stampDataUrl}
              alt="Pieczątka wykonawcy"
              style={{ maxHeight: "56px", maxWidth: "190px", objectFit: "contain", margin: "0 auto 6px" }}
            />
          )}
          <div style={{ borderTop: "1px solid #64748B", paddingTop: "8px" }}>
            Czytelny podpis Wykonawcy
          </div>
        </div>
        <div style={{ borderTop: "1px solid #64748B", paddingTop: "8px" }}>
          Czytelny podpis Zamawiającego / Inwestora
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] shadow-xs hover:bg-slate-50 hover:text-slate-950"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
              Budowa · Remont · Usługi B2B
            </div>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Protokół Odbioru Prac → PDF / JPG
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#9CA6B8]">
              Kompletny protokół zdawczo-odbiorczy z okresem gwarancji, załącznikami i podglądem A4 na żywo.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStampModalOpen(true)}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <Stamp className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
            <span>{stampDataUrl ? "Zmień pieczątkę" : "Pieczątka PNG"}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveToDesk}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50 dark:bg-[#DFB36B]/15 px-3.5 py-2 text-xs font-bold text-amber-950 dark:text-[#F5DCAB] hover:border-amber-400 hover:bg-amber-100 transition-colors cursor-pointer"
          >
            {savedNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                <span>Zapisano!</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
                <span>{isDirty ? "Zapisz do Biurka •" : "Zapisz do Biurka"}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Drukuj
          </button>
          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4" />
            {exporting === "jpg" ? "Eksport..." : "JPG"}
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-amber-700 hover:to-orange-600"
          >
            <Download className="h-4 w-4" />
            {exporting === "pdf" ? "Generuję..." : "Pobierz PDF A4"}
          </button>
        </div>
      </div>

      {/* Main Split Editor + Live Sticky A4 Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6 space-y-4">
          <section className="card-3d rounded-2xl border border-slate-200/85 border-l-4 border-l-slate-900 bg-white p-5 space-y-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
              Dane nagłówkowe i strony odbioru
            </h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Numer protokołu
                </label>
                <input
                  type="text"
                  value={protocolNo}
                  onChange={(e) => setProtocolNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Data odbioru
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Miejsce realizacji
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Podstawa wykonania (nr umowy / zlecenia)
                </label>
                <input
                  type="text"
                  value={contractRef}
                  onChange={(e) => setContractRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Wykonawca (firma / NIP)
                </label>
                <textarea
                  rows={2}
                  value={contractor}
                  onChange={(e) => setContractor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Zamawiający / Inwestor
                </label>
                <textarea
                  rows={2}
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          <section className="card-3d rounded-2xl border border-slate-200/85 border-l-4 border-l-slate-900 bg-white p-5 space-y-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
              Zakres prac, wynik odbioru i gwarancja
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Zakres odebranych robót / usług
              </label>
              <textarea
                rows={4}
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Wynik odbioru
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                >
                  <option value="Bez zastrzeżeń i usterek">Bez zastrzeżeń i usterek</option>
                  <option value="Z drobnymi uwagami do poprawy">Z drobnymi uwagami do poprawy</option>
                  <option value="Odbiór warunkowy (termin poprawek)">Odbiór warunkowy</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Gwarancja / rękojmia
                </label>
                <select
                  value={warrantyMonths}
                  onChange={(e) => setWarrantyMonths(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                >
                  <option value="12 miesięcy">12 miesięcy</option>
                  <option value="24 miesiące">24 miesiące (standard)</option>
                  <option value="36 miesięcy">36 miesięcy</option>
                  <option value="60 miesięcy">60 miesięcy</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Wartość prac (opcjonalnie)
                </label>
                <input
                  type="text"
                  value={settlementAmount}
                  onChange={(e) => setSettlementAmount(e.target.value)}
                  placeholder="np. 14 500,00 zł netto"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Interactive Handover Checklist */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0D1118] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-[#F4F5F7]">
                  <CheckSquare className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
                  Checklista odbioru technicznego ({checklist.filter((c) => c.checked).length}/{checklist.length})
                </span>
              </div>
              <div className="space-y-1.5">
                {checklist.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-700 dark:text-[#C5CDD9] cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) =>
                          setChecklist((prev) =>
                            prev.map((c) =>
                              c.id === item.id ? { ...c, checked: e.target.checked } : c
                            )
                          )
                        }
                        className="h-4 w-4 accent-amber-600 shrink-0"
                      />
                      <span className={item.checked ? "" : "line-through opacity-60"}>
                        {item.label}
                      </span>
                    </label>
                    <button
                      type="button"
                      aria-label="Usuń punkt checklisty"
                      onClick={() =>
                        setChecklist((prev) => prev.filter((c) => c.id !== item.id))
                      }
                      className="text-slate-400 hover:text-red-500 p-0.5 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newCheckLabel}
                  onChange={(e) => setNewCheckLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addChecklistItem();
                    }
                  }}
                  placeholder="Dodaj własny punkt kontroli…"
                  className="flex-1 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addChecklistItem}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-[#DFA44C] px-2.5 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0D11] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Dodaj
                </button>
              </div>
            </div>

            {/* Multi-photo documentation (up to 4 in 2x2 A4 grid) */}
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/70 dark:bg-[#0D1118] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#C5CDD9]">
                  Dokumentacja zdjęciowa na A4 ({photos.length}/4 · siatka 2×2)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={photos.length >= 4}
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-[#DFA44C] px-2.5 py-1 text-[11px] font-bold text-white dark:text-[#0B0D11] disabled:opacity-40 cursor-pointer"
                  >
                    <ImageIcon className="h-3 w-3" />
                    Dodaj zdjęcie ({photos.length}/4)
                  </button>
                  {stampDataUrl && (
                    <button
                      type="button"
                      onClick={() => setStampDataUrl(null)}
                      className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      Usuń pieczątkę
                    </button>
                  )}
                </div>
              </div>
              {photos.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {photos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-1.5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption}
                        className="h-10 w-12 shrink-0 rounded object-cover"
                      />
                      <input
                        type="text"
                        value={photo.caption}
                        onChange={(e) =>
                          setPhotos((prev) =>
                            prev.map((p) =>
                              p.id === photo.id ? { ...p, caption: e.target.value } : p
                            )
                          )
                        }
                        placeholder={`Podpis zdjęcia ${idx + 1}…`}
                        className="min-w-0 flex-1 rounded border border-slate-200 dark:border-white/10 bg-transparent px-2 py-1 text-[11px] text-slate-900 dark:text-[#F4F5F7]"
                      />
                      <button
                        type="button"
                        aria-label="Usuń zdjęcie"
                        onClick={() =>
                          setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                        }
                        className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Przekazane wraz z pracami:
              </label>
              <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700 dark:text-[#C5CDD9]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={handoverDocs}
                    onChange={(e) => setHandoverDocs(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  Dokumentacja / instrukcje
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={handoverWarrantyCard}
                    onChange={(e) => setHandoverWarrantyCard(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  Karta gwarancyjna / atesty
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={handoverKeys}
                    onChange={(e) => setHandoverKeys(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  Komplet kluczy / pilotów
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Uwagi / Lista usterek i termin usunięcia
              </label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
          </section>

          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 text-xs text-slate-700 dark:text-[#C5CDD9]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <p className="leading-relaxed">
              Podpisany protokół odbioru końcowego (art. 647 KC) stanowi podstawę do wystawienia
              faktury końcowej i wyznacza początek biegu dobrowolnej gwarancji wykonawcy (niezależnej od ustawowej rękojmi — art. 556 / 568 § 1 / 638 KC: 2 lata dla dzieła/usługi, 5 lat dla wad nieruchomości).
            </p>
          </div>
        </div>

        {/* Sticky Live Scaled A4 Preview */}
        <div className="lg:col-span-6 lg:sticky lg:top-24">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA6B8]">
            <span className="font-bold text-slate-700 dark:text-[#C5CDD9]">Podgląd dokumentu A4 na żywo</span>
            <span className="tabular-nums">Format 210 × 297 mm</span>
          </div>
          <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-100/70 dark:bg-[#141923] p-2 sm:p-3">
            <ScaledA4Preview>{renderProtocolSheet()}</ScaledA4Preview>
          </div>
        </div>
      </div>

      {/* Off-screen 1:1 A4 export */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        {renderProtocolSheet(exportRef)}
      </div>

      <MobileA4PreviewSheet
        triggerLabel="Podgląd A4"
        title="Protokół odbioru"
        onDownloadPdf={handleExportPDF}
        onDownloadJpg={handleExportJPG}
        busy={exporting}
      >
        {renderProtocolSheet()}
      </MobileA4PreviewSheet>

      {stampModalOpen && (
        <StampCreatorModal
          open={stampModalOpen}
          onClose={() => setStampModalOpen(false)}
          onApply={(pngDataUrl) => setStampDataUrl(pngDataUrl)}
          initialCompany={contractor.split(",")[0] || ""}
        />
      )}

      <SaveToast
        message={saveError || (savedNotice ? "Protokół zapisany w Moim Biurku" : null)}
        variant={saveError ? "error" : "success"}
        actionLabel={saveError ? undefined : "Otwórz Biurko"}
        onAction={saveError ? undefined : () => router.push("/#moje-biurko")}
        onDismiss={() => {
          setSavedNotice(false);
          setSaveError(null);
        }}
      />
    </div>
  );
}
