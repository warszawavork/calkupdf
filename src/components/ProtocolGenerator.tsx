"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface ProtocolGeneratorProps {
  onBack: () => void;
}

export function ProtocolGenerator({ onBack }: ProtocolGeneratorProps) {
  const [protocolNo, setProtocolNo] = useState("PO/2026/12/001");
  const [date, setDate] = useState("2026-12-18");

  useEffect(() => {
    setDate(new Date().toISOString().slice(0, 10));
  }, []);
  const [location, setLocation] = useState("Warszawa, ul. Przykładowa 12");
  const [contractor, setContractor] = useState("TWOJA FIRMA SP. Z O.O., NIP: 123-456-78-90");
  const [client, setClient] = useState("Jan Kowalski");
  const [scope, setScope] = useState(
    "1. Przygotowanie podłoża i gruntowanie powierzchni.\n2. Układanie płytek gresowych w łazience i korytarzu.\n3. Fugowanie, silikonowanie i sprzątanie po pracach."
  );
  const [status, setStatus] = useState("Bez zastrzeżeń i usterek");
  const [remarks, setRemarks] = useState("Brak uwag. Prace wykonano zgodnie ze sztuką budowlaną i umową.");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `protokol_${protocolNo}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `protokol_${protocolNo}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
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
              Protokół Odbioru Prac → PDF / JPG
            </h1>
            <p className="text-sm text-slate-500">
              Gotowy druk odbioru robót budowlanych, remontowych i zleceń usługowych.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            <Download className="h-4 w-4" />
            Pobierz PDF
          </button>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Numer protokołu</label>
            <input type="text" value={protocolNo} onChange={(e) => setProtocolNo(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Data odbioru</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Miejsce realizacji</label>
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Wykonawca</label>
            <input type="text" value={contractor} onChange={(e) => setContractor(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Zamawiający / Inwestor</label>
            <input type="text" value={client} onChange={(e) => setClient(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Zakres odebranych prac</label>
          <textarea rows={4} value={scope} onChange={(e) => setScope(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Wynik odbioru</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="Bez zastrzeżeń i usterek">Bez zastrzeżeń i usterek</option>
              <option value="Z drobnymi uwagami do poprawy">Z drobnymi uwagami do poprawy</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Uwagi / Usterki</label>
            <input type="text" value={remarks} onChange={(e) => setRemarks(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
      </section>

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#0F172A", padding: "48px", fontFamily: "sans-serif", display: "flex", flexDirection: "column", justifyContent: "space-between" }}
        >
          <div>
            <div style={{ fontSize: "22px", fontWeight: 800, borderBottom: "2px solid #0F172A", paddingBottom: "12px" }}>
              PROTOKÓŁ ODBIORU PRAC · {protocolNo}
            </div>
            <div style={{ marginTop: "14px", fontSize: "12px", color: "#475569" }}>
              Data odbioru: <strong>{date}</strong> · Miejsce: <strong>{location}</strong>
            </div>
            <div style={{ marginTop: "20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", fontSize: "12px" }}>
              <div style={{ border: "1px solid #CBD5E1", padding: "12px", borderRadius: "6px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#D97706" }}>WYKONAWCA</div>
                <div style={{ marginTop: "4px", fontWeight: 700 }}>{contractor}</div>
              </div>
              <div style={{ border: "1px solid #CBD5E1", padding: "12px", borderRadius: "6px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#D97706" }}>ZAMAWIAJĄCY</div>
                <div style={{ marginTop: "4px", fontWeight: 700 }}>{client}</div>
              </div>
            </div>
            <div style={{ marginTop: "24px", fontSize: "13px" }}>
              <div style={{ fontWeight: 700, marginBottom: "6px" }}>Zakres wykonanych i odebranych prac:</div>
              <div style={{ whiteSpace: "pre-line", border: "1px solid #E2E8F0", padding: "14px", borderRadius: "6px", lineHeight: 1.6 }}>{scope}</div>
            </div>
            <div style={{ marginTop: "20px", fontSize: "13px" }}>
              <div>Wynik odbioru: <strong style={{ color: "#15803D" }}>{status}</strong></div>
              <div style={{ marginTop: "6px" }}>Uwagi: {remarks}</div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "80px", paddingTop: "40px", fontSize: "11px", textAlign: "center" }}>
            <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px" }}>Podpis Wykonawcy</div>
            <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px" }}>Podpis Zamawiającego</div>
          </div>
        </div>
      </div>
    </div>
  );
}
