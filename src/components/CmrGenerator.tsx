"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Image as ImageIcon,
  Eye,
  Edit3,
  Plus,
  Trash2,
  Save,
  Check,
  Printer,
} from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface CmrGeneratorProps {
  onBack: () => void;
}

interface CmrCargoRow {
  id: string;
  marks: string;
  packages: string;
  packing: string;
  nature: string;
  weightKg: number;
  volumeM3: number;
}

type CmrCopyType = "red" | "blue" | "green" | "black";

const CMR_COPY_STYLES: Record<
  CmrCopyType,
  { label: string; copyTitle: string; color: string; bgTint: string }
> = {
  red: {
    label: "1. Czerwony (Nadawca)",
    copyTitle: "1 — EGZEMPLARZ DLA NADAWCY / COPY FOR SENDER",
    color: "#DC2626",
    bgTint: "#FEF2F2",
  },
  blue: {
    label: "2. Niebieski (Odbiorca)",
    copyTitle: "2 — EGZEMPLARZ DLA ODBIORCY / COPY FOR CONSIGNEE",
    color: "#1D4ED8",
    bgTint: "#EFF6FF",
  },
  green: {
    label: "3. Zielony (Przewoźnik)",
    copyTitle: "3 — EGZEMPLARZ DLA PRZEWOŹNIKA / COPY FOR CARRIER",
    color: "#15803D",
    bgTint: "#F0FDF4",
  },
  black: {
    label: "4. Czarny (Archiwum)",
    copyTitle: "4 — EGZEMPLARZ DODATKOWY / ARCHIVE COPY",
    color: "#0F172A",
    bgTint: "#F8FAFC",
  },
};

const CMR_PROFILE_KEY = "calcupdf_cmr_profile_v1";

export function CmrGenerator({ onBack }: CmrGeneratorProps) {
  const [copyType, setCopyType] = useState<CmrCopyType>("red");
  const [cmrNumber, setCmrNumber] = useState("CMR/2026/12/001");
  const [sender, setSender] = useState(
    "TWOJA FIRMA SP. Z O.O.\nul. Przykładowa 12, 00-001 Warszawa, POLSKA\nNIP: PL1234567890"
  );
  const [consignee, setConsignee] = useState(
    "EURO LOGISTICS GMBH\nIndustriestrasse 44, 10115 Berlin, NIEMCY"
  );
  const [deliveryPlace, setDeliveryPlace] = useState("10115 Berlin, NIEMCY");
  const [loadingPlaceDate, setLoadingPlaceDate] = useState(
    "Warszawa, POLSKA · 2026-12-18"
  );
  const [attachedDocs, setAttachedDocs] = useState(
    "Faktura VAT, Specyfikacja wysyłkowa (Packing List)"
  );
  const [carrier, setCarrier] = useState(
    "TRANS-EXPERT SP. Z O.O.\nul. Transportowa 8, 60-001 Poznań, POLSKA"
  );
  const [tractorPlate, setTractorPlate] = useState("WX 12345");
  const [trailerPlate, setTrailerPlate] = useState("WX 67890");
  const [reservations, setReservations] = useState("Brak zastrzeżeń / No reservations");
  const [instructions, setInstructions] = useState(
    "Awizacja telefoniczna 2h przed rozładunkiem. Wymiana palet EPAL: NIE."
  );
  const [paymentTerms, setPaymentTerms] = useState("Przewoźne opłacone (Franco)");
  const [establishedIn, setEstablishedIn] = useState("Warszawa, 2026-12-18");

  const [cargoRows, setCargoRows] = useState<CmrCargoRow[]>([
    {
      id: "c1",
      marks: "PAL-01..12",
      packages: "12 szt.",
      packing: "Europalety EPAL",
      nature: "Towar handlowy — zabezpieczony folią stretch i pasami",
      weightKg: 4800,
      volumeM3: 18.5,
    },
  ]);

  const [activeView, setActiveView] = useState<"edit" | "preview">("edit");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [savedProfile, setSavedProfile] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setLoadingPlaceDate(`Warszawa, POLSKA · ${today}`);
    setEstablishedIn(`Warszawa, ${today}`);
    try {
      const saved = localStorage.getItem(CMR_PROFILE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (p.sender) setSender(p.sender);
        if (p.carrier) setCarrier(p.carrier);
        if (p.tractorPlate) setTractorPlate(p.tractorPlate);
        if (p.trailerPlate) setTrailerPlate(p.trailerPlate);
      }
    } catch {
      // Ignore
    }
  }, []);

  const saveProfile = () => {
    try {
      localStorage.setItem(
        CMR_PROFILE_KEY,
        JSON.stringify({ sender, carrier, tractorPlate, trailerPlate })
      );
      setSavedProfile(true);
      setTimeout(() => setSavedProfile(false), 2000);
    } catch {
      // Ignore
    }
  };

  const addCargoRow = () => {
    setCargoRows((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        marks: "",
        packages: "1 szt.",
        packing: "Paleta",
        nature: "",
        weightKg: 0,
        volumeM3: 0,
      },
    ]);
  };

  const updateCargo = (id: string, patch: Partial<CmrCargoRow>) => {
    setCargoRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  };

  const removeCargo = (id: string) => {
    setCargoRows((prev) => prev.filter((r) => r.id !== id));
  };

  const totalWeight = cargoRows.reduce((s, r) => s + (Number(r.weightKg) || 0), 0);
  const totalVolume = cargoRows.reduce((s, r) => s + (Number(r.volumeM3) || 0), 0);

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, cmrNumber || "cmr");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, cmrNumber || "cmr");
    } finally {
      setExporting(null);
    }
  };

  const theme = CMR_COPY_STYLES[copyType];

  const renderCmrSheet = (refProp?: React.Ref<HTMLDivElement>) => (
    <div
      ref={refProp}
      style={{
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        fontFamily:
          'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div style={{ height: "6px", backgroundColor: theme.color }} />
      <div style={{ padding: "24px 36px", flex: 1 }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: `2px solid ${theme.color}`,
            paddingBottom: "10px",
            marginBottom: "12px",
          }}
        >
          <div>
            <div style={{ fontSize: "18px", fontWeight: 800, color: theme.color }}>
              CMR — MIĘDZYNARODOWY LIST PRZEWOZOWY
            </div>
            <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#475569", marginTop: "2px" }}>
              {theme.copyTitle}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                backgroundColor: theme.color,
                color: "#FFFFFF",
                fontWeight: 800,
                fontSize: "12px",
                padding: "5px 12px",
                borderRadius: "4px",
              }}
            >
              {cmrNumber}
            </div>
          </div>
        </div>

        {/* CMR Boxes 1-5 & 16-18 */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            border: `1.5px solid ${theme.color}`,
            fontSize: "10.5px",
          }}
        >
          <div style={{ padding: "10px", borderRight: `1px solid ${theme.color}`, borderBottom: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              1. Nadawca (Sender / Absender)
            </div>
            <div style={{ marginTop: "4px", whiteSpace: "pre-line", fontWeight: 600 }}>
              {sender}
            </div>
          </div>

          <div style={{ padding: "10px", borderBottom: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              16. Przewoźnik (Carrier / Frachtführer)
            </div>
            <div style={{ marginTop: "4px", whiteSpace: "pre-line", fontWeight: 600 }}>
              {carrier}
            </div>
            <div style={{ marginTop: "6px", fontSize: "10px", color: "#334155" }}>
              Ciągnik: <strong>{tractorPlate}</strong> · Naczepa: <strong>{trailerPlate}</strong>
            </div>
          </div>

          <div style={{ padding: "10px", borderRight: `1px solid ${theme.color}`, borderBottom: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              2. Odbiorca (Consignee / Empfänger)
            </div>
            <div style={{ marginTop: "4px", whiteSpace: "pre-line", fontWeight: 600 }}>
              {consignee}
            </div>
          </div>

          <div style={{ padding: "10px", borderBottom: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              18. Zastrzeżenia i uwagi przewoźnika (Carrier&apos;s reservations)
            </div>
            <div style={{ marginTop: "4px", fontWeight: 500 }}>{reservations}</div>
          </div>

          <div style={{ padding: "10px", borderRight: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              3. Miejsce przeznaczenia (Place of delivery)
            </div>
            <div style={{ marginTop: "2px", fontWeight: 600 }}>{deliveryPlace}</div>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color, marginTop: "8px" }}>
              4. Miejsce i data załadowania (Place & date of taking over)
            </div>
            <div style={{ marginTop: "2px", fontWeight: 600 }}>{loadingPlaceDate}</div>
          </div>

          <div style={{ padding: "10px" }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              5. Załączone dokumenty (Documents attached)
            </div>
            <div style={{ marginTop: "2px", fontWeight: 600 }}>{attachedDocs}</div>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color, marginTop: "8px" }}>
              14. Postanowienia odnośnie przewoźnego (Payment instructions)
            </div>
            <div style={{ marginTop: "2px", fontWeight: 600 }}>{paymentTerms}</div>
          </div>
        </div>

        {/* Cargo Table (Boxes 6-12) */}
        <table
          style={{
            width: "100%",
            marginTop: "12px",
            borderCollapse: "collapse",
            border: `1.5px solid ${theme.color}`,
            fontSize: "10.5px",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: theme.bgTint, borderBottom: `1px solid ${theme.color}` }}>
              <th style={{ padding: "6px", textAlign: "left", borderRight: `1px solid ${theme.color}`, width: "86px" }}>6. Cechy i nr</th>
              <th style={{ padding: "6px", textAlign: "left", borderRight: `1px solid ${theme.color}`, width: "74px" }}>7. Ilość</th>
              <th style={{ padding: "6px", textAlign: "left", borderRight: `1px solid ${theme.color}`, width: "110px" }}>8. Opakowanie</th>
              <th style={{ padding: "6px", textAlign: "left", borderRight: `1px solid ${theme.color}` }}>9. Rodzaj towaru</th>
              <th style={{ padding: "6px", textAlign: "right", borderRight: `1px solid ${theme.color}`, width: "86px" }}>11. Waga kg</th>
              <th style={{ padding: "6px", textAlign: "right", width: "74px" }}>12. Obj. m³</th>
            </tr>
          </thead>
          <tbody>
            {cargoRows.map((row) => (
              <tr key={row.id} style={{ borderBottom: "1px solid #CBD5E1" }}>
                <td style={{ padding: "7px 6px", borderRight: `1px solid ${theme.color}` }}>{row.marks}</td>
                <td style={{ padding: "7px 6px", borderRight: `1px solid ${theme.color}`, fontWeight: 600 }}>{row.packages}</td>
                <td style={{ padding: "7px 6px", borderRight: `1px solid ${theme.color}` }}>{row.packing}</td>
                <td style={{ padding: "7px 6px", borderRight: `1px solid ${theme.color}` }}>{row.nature}</td>
                <td style={{ padding: "7px 6px", textAlign: "right", borderRight: `1px solid ${theme.color}`, fontWeight: 700 }}>{row.weightKg} kg</td>
                <td style={{ padding: "7px 6px", textAlign: "right" }}>{row.volumeM3} m³</td>
              </tr>
            ))}
            <tr style={{ backgroundColor: theme.bgTint, fontWeight: 800 }}>
              <td colSpan={4} style={{ padding: "6px", textAlign: "right", borderRight: `1px solid ${theme.color}` }}>
                RAZEM / TOTAL:
              </td>
              <td style={{ padding: "6px", textAlign: "right", borderRight: `1px solid ${theme.color}`, color: theme.color }}>
                {totalWeight.toLocaleString("pl-PL")} kg
              </td>
              <td style={{ padding: "6px", textAlign: "right", color: theme.color }}>
                {totalVolume.toFixed(1)} m³
              </td>
            </tr>
          </tbody>
        </table>

        {/* Box 13 & Box 21 */}
        <div
          style={{
            marginTop: "12px",
            display: "grid",
            gridTemplateColumns: "2fr 1fr",
            border: `1px solid ${theme.color}`,
            fontSize: "10.5px",
          }}
        >
          <div style={{ padding: "10px", borderRight: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              13. Instrukcje nadawcy (Sender&apos;s instructions)
            </div>
            <div style={{ marginTop: "4px" }}>{instructions}</div>
          </div>
          <div style={{ padding: "10px" }}>
            <div style={{ fontSize: "9px", fontWeight: 700, color: theme.color }}>
              21. Wystawiono w (Established in)
            </div>
            <div style={{ marginTop: "4px", fontWeight: 600 }}>{establishedIn}</div>
          </div>
        </div>

        {/* Signatures (Boxes 22, 23, 24) */}
        <div
          style={{
            marginTop: "24px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "14px",
            fontSize: "9.5px",
          }}
        >
          <div style={{ border: `1px solid ${theme.color}`, padding: "10px", minHeight: "94px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, color: theme.color }}>22. Podpis i pieczęć nadawcy</span>
            <span style={{ color: "#94A3B8" }}>Data / Podpis</span>
          </div>
          <div style={{ border: `1px solid ${theme.color}`, padding: "10px", minHeight: "94px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, color: theme.color }}>23. Podpis i pieczęć przewoźnika</span>
            <span style={{ color: "#94A3B8" }}>Data / Podpis</span>
          </div>
          <div style={{ border: `1px solid ${theme.color}`, padding: "10px", minHeight: "94px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, color: theme.color }}>24. Potwierdzenie odbioru towaru</span>
            <span style={{ color: "#94A3B8" }}>Miejscowość / Data / Podpis</span>
          </div>
        </div>
      </div>

      <div
        style={{
          padding: "10px 36px",
          borderTop: "1px solid #E2E8F0",
          fontSize: "9px",
          color: "#64748B",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>Dokument pomocniczy CMR · Wygenerowano w CalcuPDF</span>
        <span>Strona 1 z 1</span>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Generator CMR — Międzynarodowy List Przewozowy
            </h1>
            <p className="text-sm text-slate-500">
              Pełny europejski standard CMR (pola 1–24, 4 kolory egzemplarzy, wielopozycyjny ładunek) → PDF / JPG.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={saveProfile}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {savedProfile ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Zapisano profil!
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                Zapisz dane firmy/floty
              </>
            )}
          </button>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveView("edit")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeView === "edit" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edytuj
            </button>
            <button
              type="button"
              onClick={() => setActiveView("preview")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeView === "preview" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Podgląd A4
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Drukuj
          </button>

          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4" />
            JPG
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Download className="h-4 w-4" />
            {exporting === "pdf" ? "Generowanie..." : "Pobierz PDF"}
          </button>
        </div>
      </div>

      {/* 4 Official CMR Copy Color Selector */}
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
          Kolor egzemplarza CMR:
        </span>
        {(Object.keys(CMR_COPY_STYLES) as CmrCopyType[]).map((key) => {
          const item = CMR_COPY_STYLES[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCopyType(key)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                copyType === key
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </button>
          );
        })}

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400">Trasa:</span>
          {[
            { label: "PL → DE", dest: "10115 Berlin, NIEMCY", consignee: "EURO LOGISTICS GMBH\nIndustriestrasse 44, 10115 Berlin, NIEMCY" },
            { label: "PL → NL", dest: "3011 Rotterdam, HOLANDIA", consignee: "DUTCH PORT CARGO B.V.\nMaasvlakte 12, 3011 Rotterdam, HOLANDIA" },
            { label: "PL → PL", dest: "50-001 Wrocław, POLSKA", consignee: "CENTRUM DYSTRYBUCJI SP. Z O.O.\nul. Magazynowa 5, 50-001 Wrocław, POLSKA" },
          ].map((route) => (
            <button
              key={route.label}
              type="button"
              onClick={() => {
                setDeliveryPlace(route.dest);
                setConsignee(route.consignee);
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-blue-600 hover:text-blue-700"
            >
              {route.label}
            </button>
          ))}
        </div>
      </div>

      {activeView === "edit" ? (
        <div className="mx-auto max-w-5xl space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Numer CMR</label>
              <input type="text" value={cmrNumber} onChange={(e) => setCmrNumber(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">21. Wystawiono w (Miejsce i data)</label>
              <input type="text" value={establishedIn} onChange={(e) => setEstablishedIn(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">1. Nadawca (Sender)</label>
              <textarea rows={3} value={sender} onChange={(e) => setSender(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">2. Odbiorca (Consignee)</label>
              <textarea rows={3} value={consignee} onChange={(e) => setConsignee(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">16. Przewoźnik (Carrier)</label>
              <textarea rows={2} value={carrier} onChange={(e) => setCarrier(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Nr rej. ciągnika</label>
                <input type="text" value={tractorPlate} onChange={(e) => setTractorPlate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Nr rej. naczepy</label>
                <input type="text" value={trailerPlate} onChange={(e) => setTrailerPlate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">3. Miejsce przeznaczenia</label>
              <input type="text" value={deliveryPlace} onChange={(e) => setDeliveryPlace(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">4. Miejsce i data załadowania</label>
              <input type="text" value={loadingPlaceDate} onChange={(e) => setLoadingPlaceDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">5. Załączone dokumenty</label>
              <input type="text" value={attachedDocs} onChange={(e) => setAttachedDocs(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">14. Postanowienia odnośnie przewoźnego</label>
              <select value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="Przewoźne opłacone (Franco)">Przewoźne opłacone (Franco)</option>
                <option value="Przewoźne nieopłacone (Do zapłaty przy odbiorze)">Przewoźne nieopłacone (Do zapłaty)</option>
              </select>
            </div>
          </section>

          {/* Cargo Rows */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Pola 6–12: Specyfikacja ładunku (Łącznie: {totalWeight} kg · {totalVolume.toFixed(1)} m³)
              </h2>
              <button
                type="button"
                onClick={addCargoRow}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Dodaj ładunek
              </button>
            </div>

            {cargoRows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[90px_80px_110px_1fr_90px_80px_36px]"
              >
                <input type="text" value={row.marks} onChange={(e) => updateCargo(row.id, { marks: e.target.value })} placeholder="Cechy/nr" className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                <input type="text" value={row.packages} onChange={(e) => updateCargo(row.id, { packages: e.target.value })} placeholder="Ilość" className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                <input type="text" value={row.packing} onChange={(e) => updateCargo(row.id, { packing: e.target.value })} placeholder="Opakowanie" className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                <input type="text" value={row.nature} onChange={(e) => updateCargo(row.id, { nature: e.target.value })} placeholder="Rodzaj towaru" className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                <input type="number" min={0} value={row.weightKg} onChange={(e) => updateCargo(row.id, { weightKg: parseFloat(e.target.value) || 0 })} placeholder="Waga kg" className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                <input type="number" min={0} step="0.1" value={row.volumeM3} onChange={(e) => updateCargo(row.id, { volumeM3: parseFloat(e.target.value) || 0 })} placeholder="m³" className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs" />
                <button type="button" onClick={() => removeCargo(row.id)} className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-400 hover:text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">13. Instrukcje nadawcy</label>
                <input type="text" value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">18. Zastrzeżenia i uwagi przewoźnika</label>
                <input type="text" value={reservations} onChange={(e) => setReservations(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-200/70 p-4">
          <div className="mx-auto w-[794px] shadow-xl">{renderCmrSheet()}</div>
        </div>
      )}

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        {renderCmrSheet(exportRef)}
      </div>
    </div>
  );
}
