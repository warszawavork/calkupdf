"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Eye, Edit3 } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface CmrGeneratorProps {
  onBack: () => void;
}

export function CmrGenerator({ onBack }: CmrGeneratorProps) {
  const [cmrNumber, setCmrNumber] = useState("CMR/2026/12/001");
  const [sender, setSender] = useState(
    "TWOJA FIRMA SP. Z O.O.\nul. Przykładowa 12, 00-001 Warszawa, POLSKA"
  );
  const [consignee, setConsignee] = useState(
    "EURO LOGISTICS GMBH\nIndustriestrasse 44, 10115 Berlin, NIEMCY"
  );
  const [deliveryPlace, setDeliveryPlace] = useState("10115 Berlin, NIEMCY");
  const [loadingPlaceDate, setLoadingPlaceDate] = useState(
    "Warszawa, POLSKA · 2026-12-18"
  );

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setLoadingPlaceDate(`Warszawa, POLSKA · ${today}`);
  }, []);
  const [carrier, setCarrier] = useState(
    "TRANS-EXPERT SP. Z O.O.\nNr rej.: WX 12345 / WX 67890"
  );
  const [goodsDesc, setGoodsDesc] = useState(
    "Towar handlowy na europaletach (EPAL) — zabezpieczony folią stretch i pasami"
  );
  const [packagesCount, setPackagesCount] = useState("12 palet EPAL");
  const [grossWeightKg, setGrossWeightKg] = useState("4 800 kg");
  const [volumeM3, setVolumeM3] = useState("18,5 m³");
  const [instructions, setInstructions] = useState(
    "Awizacja telefoniczna 2h przed rozładunkiem. Dokumenty: faktura + specyfikacja."
  );

  const [activeView, setActiveView] = useState<"edit" | "preview">("edit");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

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
      <div style={{ height: "6px", backgroundColor: "#1D4ED8" }} />
      <div style={{ padding: "28px 40px", flex: 1 }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "2px solid #1D4ED8",
            paddingBottom: "12px",
            marginBottom: "16px",
          }}
        >
          <div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: "#1D4ED8" }}>
              CMR — MIĘDZYNARODOWY LIST PRZEWOZOWY
            </div>
            <div style={{ fontSize: "10.5px", color: "#475569" }}>
              INTERNATIONAL CONSIGNMENT NOTE · CONVENTION RELATIVE AU CONTRAT DE
              TRANSPORT INTERNATIONAL
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                backgroundColor: "#1D4ED8",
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

        {/* CMR Boxes Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            border: "1.5px solid #94A3B8",
            fontSize: "11px",
          }}
        >
          {/* Box 1 */}
          <div style={{ padding: "12px", borderRight: "1px solid #94A3B8", borderBottom: "1px solid #94A3B8" }}>
            <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#1D4ED8" }}>
              1. Nadawca (Sender / Absender)
            </div>
            <div style={{ marginTop: "6px", whiteSpace: "pre-line", fontWeight: 600 }}>
              {sender}
            </div>
          </div>

          {/* Box 16 Carrier */}
          <div style={{ padding: "12px", borderBottom: "1px solid #94A3B8" }}>
            <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#1D4ED8" }}>
              16. Przewoźnik (Carrier / Frachtführer)
            </div>
            <div style={{ marginTop: "6px", whiteSpace: "pre-line", fontWeight: 600 }}>
              {carrier}
            </div>
          </div>

          {/* Box 2 */}
          <div style={{ padding: "12px", borderRight: "1px solid #94A3B8", borderBottom: "1px solid #94A3B8" }}>
            <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#1D4ED8" }}>
              2. Odbiorca (Consignee / Empfänger)
            </div>
            <div style={{ marginTop: "6px", whiteSpace: "pre-line", fontWeight: 600 }}>
              {consignee}
            </div>
          </div>

          {/* Box 3 & 4 */}
          <div style={{ padding: "12px", borderBottom: "1px solid #94A3B8" }}>
            <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#1D4ED8" }}>
              3. Miejsce przeznaczenia (Place of delivery)
            </div>
            <div style={{ marginTop: "4px", fontWeight: 600 }}>{deliveryPlace}</div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                color: "#1D4ED8",
                marginTop: "10px",
              }}
            >
              4. Miejsce i data załadowania (Place & date of taking over)
            </div>
            <div style={{ marginTop: "4px", fontWeight: 600 }}>{loadingPlaceDate}</div>
          </div>
        </div>

        {/* Goods Table (Boxes 6-12) */}
        <table
          style={{
            width: "100%",
            marginTop: "16px",
            borderCollapse: "collapse",
            border: "1.5px solid #94A3B8",
            fontSize: "11px",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#EFF6FF", borderBottom: "1px solid #94A3B8" }}>
              <th style={{ padding: "8px", textAlign: "left", borderRight: "1px solid #94A3B8" }}>
                6–9. Rodzaj towaru i opis (Nature of goods)
              </th>
              <th style={{ padding: "8px", textAlign: "left", width: "130px", borderRight: "1px solid #94A3B8" }}>
                7. Ilość sztuk / palet
              </th>
              <th style={{ padding: "8px", textAlign: "right", width: "110px", borderRight: "1px solid #94A3B8" }}>
                11. Waga brutto
              </th>
              <th style={{ padding: "8px", textAlign: "right", width: "100px" }}>
                12. Objętość
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: "12px 8px", borderRight: "1px solid #94A3B8", verticalAlign: "top" }}>
                {goodsDesc}
              </td>
              <td style={{ padding: "12px 8px", borderRight: "1px solid #94A3B8", fontWeight: 600, verticalAlign: "top" }}>
                {packagesCount}
              </td>
              <td style={{ padding: "12px 8px", textAlign: "right", borderRight: "1px solid #94A3B8", fontWeight: 700, verticalAlign: "top" }}>
                {grossWeightKg}
              </td>
              <td style={{ padding: "12px 8px", textAlign: "right", fontWeight: 600, verticalAlign: "top" }}>
                {volumeM3}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Box 13 Instructions */}
        <div
          style={{
            marginTop: "16px",
            border: "1px solid #94A3B8",
            padding: "12px",
            fontSize: "11px",
          }}
        >
          <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#1D4ED8" }}>
            13. Instrukcje nadawcy (Sender&apos;s instructions)
          </div>
          <div style={{ marginTop: "4px" }}>{instructions}</div>
        </div>

        {/* Signatures (Boxes 22, 23, 24) */}
        <div
          style={{
            marginTop: "36px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "16px",
            fontSize: "10px",
          }}
        >
          <div style={{ border: "1px solid #94A3B8", padding: "10px", minHeight: "96px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, color: "#1D4ED8" }}>22. Podpis i pieczęć nadawcy</span>
            <span style={{ color: "#94A3B8" }}>Data / Podpis</span>
          </div>
          <div style={{ border: "1px solid #94A3B8", padding: "10px", minHeight: "96px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, color: "#1D4ED8" }}>23. Podpis i pieczęć przewoźnika</span>
            <span style={{ color: "#94A3B8" }}>Data / Podpis</span>
          </div>
          <div style={{ border: "1px solid #94A3B8", padding: "10px", minHeight: "96px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, color: "#1D4ED8" }}>24. Potwierdzenie odbioru towaru</span>
            <span style={{ color: "#94A3B8" }}>Miejscowość / Data / Podpis</span>
          </div>
        </div>
      </div>

      <div
        style={{
          padding: "10px 40px",
          borderTop: "1px solid #E2E8F0",
          fontSize: "9.5px",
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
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
              Generator CMR (List Przewozowy)
            </h1>
            <p className="text-sm text-slate-500">
              Międzynarodowy list przewozowy CMR dla transportu i logistyki — gotowy do druku A4 PDF / JPG.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {activeView === "edit" ? (
        <div className="mx-auto max-w-4xl space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Numer CMR
              </label>
              <input
                type="text"
                value={cmrNumber}
                onChange={(e) => setCmrNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                4. Miejsce i data załadowania
              </label>
              <input
                type="text"
                value={loadingPlaceDate}
                onChange={(e) => setLoadingPlaceDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                1. Nadawca (Sender)
              </label>
              <textarea
                rows={3}
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                2. Odbiorca (Consignee)
              </label>
              <textarea
                rows={3}
                value={consignee}
                onChange={(e) => setConsignee(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                16. Przewoźnik i nr rejestracyjne
              </label>
              <textarea
                rows={2}
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                3. Miejsce przeznaczenia (Delivery place)
              </label>
              <input
                type="text"
                value={deliveryPlace}
                onChange={(e) => setDeliveryPlace(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                6–9. Opis towaru
              </label>
              <input
                type="text"
                value={goodsDesc}
                onChange={(e) => setGoodsDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  7. Ilość sztuk / palet
                </label>
                <input
                  type="text"
                  value={packagesCount}
                  onChange={(e) => setPackagesCount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  11. Waga brutto
                </label>
                <input
                  type="text"
                  value={grossWeightKg}
                  onChange={(e) => setGrossWeightKg(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  12. Objętość (m³)
                </label>
                <input
                  type="text"
                  value={volumeM3}
                  onChange={(e) => setVolumeM3(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                13. Instrukcje nadawcy
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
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
