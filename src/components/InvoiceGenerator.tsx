"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Image as ImageIcon,
  Plus,
  Trash2,
  Eye,
  Edit3,
} from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { amountToPolishWords } from "@/lib/numberToPolishWords";
import { CURRENCIES, STORAGE_KEY_STYLE } from "@/types/offer";
import { PdfDesignBar } from "./PdfDesignBar";

export type InvoiceSubtypeId =
  | "vat-invoice"
  | "proforma"
  | "receipt"
  | "purchase-order"
  | "packing-slip"
  | "custom-doc";

type VatRateOption = number | "zw" | "np";

interface InvoiceItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
  netPrice: number;
  vatRate: VatRateOption;
}

interface InvoiceGeneratorProps {
  subtype: InvoiceSubtypeId;
  onBack: () => void;
}

const SUBTYPE_CONFIG: Record<
  InvoiceSubtypeId,
  {
    title: string;
    badge: string;
    prefix: string;
    sellerLabel: string;
    buyerLabel: string;
    showPrices: boolean;
    paidBadge?: string;
  }
> = {
  "vat-invoice": {
    title: "Generator Faktury VAT",
    badge: "FAKTURA VAT",
    prefix: "FV/2026/12/001",
    sellerLabel: "SPRZEDAWCA",
    buyerLabel: "NABYWCA",
    showPrices: true,
  },
  proforma: {
    title: "Generator Faktury Proforma",
    badge: "FAKTURA PROFORMA",
    prefix: "PRO/2026/12/001",
    sellerLabel: "WYSTAWCA",
    buyerLabel: "NABYWCA",
    showPrices: true,
  },
  receipt: {
    title: "Generator Rachunku / Receipt",
    badge: "RACHUNEK / RECEIPT",
    prefix: "RACH/2026/12/001",
    sellerLabel: "WYSTAWCA",
    buyerLabel: "PŁATNIK / KLIENT",
    showPrices: true,
    paidBadge: "OPŁACONO",
  },
  "purchase-order": {
    title: "Generator Zamówienia Zakupu (PO)",
    badge: "PURCHASE ORDER (PO)",
    prefix: "PO/2026/12/001",
    sellerLabel: "ZAMAWIAJĄCY",
    buyerLabel: "DOSTAWCA",
    showPrices: true,
  },
  "packing-slip": {
    title: "Specyfikacja Wysyłkowa / WZ",
    badge: "PACKING SLIP / WZ",
    prefix: "WZ/2026/12/001",
    sellerLabel: "NADAWCA",
    buyerLabel: "ODBIORCA",
    showPrices: false,
  },
  "custom-doc": {
    title: "Uniwersalny Invoice Maker (Dowolny PDF A4)",
    badge: "INVOICE / DOKUMENT",
    prefix: "DOC/2026/12/001",
    sellerLabel: "WYSTAWCA / FROM",
    buyerLabel: "ODBIORCA / BILL TO",
    showPrices: true,
  },
};

function fmt(val: number, currency: string) {
  return `${(Math.round(val * 100) / 100).toLocaleString("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function InvoiceGenerator({ subtype, onBack }: InvoiceGeneratorProps) {
  const cfg = SUBTYPE_CONFIG[subtype];

  const [docNumber, setDocNumber] = useState(cfg.prefix);
  const [customBadge, setCustomBadge] = useState(cfg.badge);
  const [showPricesState, setShowPricesState] = useState(cfg.showPrices);
  const [issuePlace, setIssuePlace] = useState("Warszawa");
  const [issueDate, setIssueDate] = useState("2026-12-18");
  const [saleDate, setSaleDate] = useState("2026-12-18");
  const [dueDate, setDueDate] = useState("2026-12-25");

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setIssueDate(today);
    setSaleDate(today);
    const due = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    setDueDate(due);
  }, []);
  const [paymentMethod, setPaymentMethod] = useState("Przelew bankowy");
  const [paymentStatus, setPaymentStatus] = useState(
    subtype === "receipt" ? "Zapłacono" : "Do zapłaty"
  );
  const [bankAccount, setBankAccount] = useState(
    "PL 00 0000 0000 0000 0000 0000 0000"
  );
  const [notes, setNotes] = useState("");
  const [currency, setCurrency] = useState("zł");

  const [sellerName, setSellerName] = useState("TWOJA FIRMA SP. Z O.O.");
  const [sellerNip, setSellerNip] = useState("123-456-78-90");
  const [sellerAddress, setSellerAddress] = useState(
    "ul. Przykładowa 12, 00-001 Warszawa"
  );

  const [buyerName, setBuyerName] = useState("KLIENT BIZNESOWY SP. Z O.O.");
  const [buyerNip, setBuyerNip] = useState("987-654-32-10");
  const [buyerAddress, setBuyerAddress] = useState(
    "ul. Odbiorcza 5, 30-001 Kraków"
  );

  const [items, setItems] = useState<InvoiceItem[]>([
    {
      id: "1",
      name: "Usługa projektowa / realizacja zlecenia",
      qty: 1,
      unit: "szt.",
      netPrice: 2500,
      vatRate: subtype === "receipt" ? 0 : 23,
    },
    {
      id: "2",
      name: "Dostawa i materiały pomocnicze",
      qty: 2,
      unit: "kpl.",
      netPrice: 450,
      vatRate: subtype === "receipt" ? 0 : 23,
    },
  ]);

  const [activeView, setActiveView] = useState<"edit" | "preview">("edit");
  const [accentColor, setAccentColor] = useState("#D97706");
  const [badgeBg, setBadgeBg] = useState("#0F172A");
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [showWatermark, setShowWatermark] = useState(false);
  const [watermarkText, setWatermarkText] = useState(
    subtype === "receipt" ? "OPŁACONO" : "ORYGINAŁ"
  );
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STYLE);
      if (saved) {
        const s = JSON.parse(saved);
        if (s.accentColor) setAccentColor(s.accentColor);
        if (s.badgeBg) setBadgeBg(s.badgeBg);
        if (s.showLogo && s.logoDataUrl) setLogoDataUrl(s.logoDataUrl);
      }
    } catch {
      // Ignore
    }
  }, []);

  const rows = items.map((i) => {
    const net = (Number(i.qty) || 0) * (Number(i.netPrice) || 0);
    const numericRate = typeof i.vatRate === "number" ? i.vatRate : 0;
    const vat = (net * numericRate) / 100;
    const vatLabel = typeof i.vatRate === "number" ? `${i.vatRate}%` : `${i.vatRate}.`;
    return { ...i, net, vat, gross: net + vat, vatLabel };
  });

  const totalNet = rows.reduce((s, r) => s + r.net, 0);
  const totalVat = rows.reduce((s, r) => s + r.vat, 0);
  const totalGross = totalNet + totalVat;

  // Polish Art. 106e mandatory VAT summary grouped by tax rate
  const vatSummaryByRate = rows.reduce<
    Record<string, { label: string; net: number; vat: number; gross: number }>
  >((acc, r) => {
    if (!acc[r.vatLabel]) {
      acc[r.vatLabel] = { label: r.vatLabel, net: 0, vat: 0, gross: 0 };
    }
    acc[r.vatLabel].net += r.net;
    acc[r.vatLabel].vat += r.vat;
    acc[r.vatLabel].gross += r.gross;
    return acc;
  }, {});

  const updateItem = (id: string, patch: Partial<InvoiceItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        name: "",
        qty: 1,
        unit: "szt.",
        netPrice: 0,
        vatRate: subtype === "receipt" ? 0 : 23,
      },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, docNumber || subtype);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, docNumber || subtype);
    } finally {
      setExporting(null);
    }
  };

  const renderA4Sheet = (refProp?: React.Ref<HTMLDivElement>) => (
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
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div style={{ height: "6px", backgroundColor: accentColor }} />
      {showWatermark && watermarkText.trim() !== "" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            zIndex: 1,
          }}
        >
          <span
            style={{
              fontSize: "84px",
              fontWeight: 800,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: accentColor,
              opacity: 0.08,
              transform: "rotate(-30deg)",
              whiteSpace: "nowrap",
            }}
          >
            {watermarkText}
          </span>
        </div>
      )}
      <div style={{ padding: "36px 46px", flex: 1, position: "relative", zIndex: 2 }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            borderBottom: "1px solid #E2E8F0",
            paddingBottom: "18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
            {logoDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoDataUrl}
                alt="Logo"
                style={{ width: "44px", height: "44px", objectFit: "contain", borderRadius: "6px" }}
              />
            )}
            <div>
            <div
              style={{
                display: "inline-block",
                backgroundColor: badgeBg,
                color: "#FFFFFF",
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                padding: "6px 14px",
                borderRadius: "4px",
              }}
            >
              {customBadge || cfg.badge}
            </div>
            <div style={{ fontSize: "20px", fontWeight: 800, marginTop: "8px" }}>
              Nr: {docNumber}
            </div>
            {cfg.paidBadge && (
              <div
                style={{
                  display: "inline-block",
                  marginTop: "6px",
                  border: "1.5px solid #15803D",
                  color: "#15803D",
                  fontSize: "10px",
                  fontWeight: 800,
                  padding: "2px 8px",
                  borderRadius: "4px",
                }}
              >
                ✓ {cfg.paidBadge}
              </div>
            )}
          </div>
          </div>

          <div style={{ textAlign: "right", fontSize: "11px", color: "#475569", lineHeight: 1.6 }}>
            <div>
              Miejsce wystawienia: <strong style={{ color: "#0F172A" }}>{issuePlace}</strong>
            </div>
            <div>
              Data wystawienia: <strong style={{ color: "#0F172A" }}>{issueDate}</strong>
            </div>
            <div>
              Data sprzedaży / wydania: <strong style={{ color: "#0F172A" }}>{saleDate}</strong>
            </div>
            {showPricesState && (
              <div>
                Termin płatności: <strong style={{ color: "#0F172A" }}>{dueDate}</strong>
              </div>
            )}
          </div>
        </div>

        {/* Seller / Buyer */}
        <div
          style={{
            marginTop: "20px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "18px",
          }}
        >
          <div style={{ border: "1px solid #E2E8F0", borderRadius: "8px", padding: "14px" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "#D97706" }}>
              {cfg.sellerLabel}
            </div>
            <div style={{ fontSize: "14px", fontWeight: 800, marginTop: "4px" }}>
              {sellerName}
            </div>
            <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px" }}>
              {sellerAddress}
            </div>
            {sellerNip && (
              <div style={{ fontSize: "11px", color: "#0F172A", marginTop: "4px" }}>
                NIP / Tax ID: <strong>{sellerNip}</strong>
              </div>
            )}
          </div>

          <div style={{ border: "1px solid #E2E8F0", borderRadius: "8px", padding: "14px" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "#D97706" }}>
              {cfg.buyerLabel}
            </div>
            <div style={{ fontSize: "14px", fontWeight: 800, marginTop: "4px" }}>
              {buyerName}
            </div>
            <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px" }}>
              {buyerAddress}
            </div>
            {buyerNip && (
              <div style={{ fontSize: "11px", color: "#0F172A", marginTop: "4px" }}>
                NIP / Tax ID: <strong>{buyerNip}</strong>
              </div>
            )}
          </div>
        </div>

        {/* Items Table */}
        <table
          style={{
            width: "100%",
            marginTop: "24px",
            borderCollapse: "collapse",
            fontSize: "11px",
            border: "1px solid #CBD5E1",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1.5px solid #CBD5E1" }}>
              <th style={{ padding: "7px 5px", textAlign: "center", width: "28px" }}>Lp.</th>
              <th style={{ padding: "7px 8px", textAlign: "left" }}>Nazwa towaru / usługi</th>
              <th style={{ padding: "7px 6px", textAlign: "right", width: "60px" }}>Ilość</th>
              {showPricesState && (
                <>
                  <th style={{ padding: "7px 6px", textAlign: "right", width: "80px" }}>Cena netto</th>
                  <th style={{ padding: "7px 6px", textAlign: "right", width: "86px" }}>Wart. netto</th>
                  <th style={{ padding: "7px 5px", textAlign: "center", width: "42px" }}>VAT</th>
                  <th style={{ padding: "7px 6px", textAlign: "right", width: "76px" }}>Kwota VAT</th>
                  <th style={{ padding: "7px 8px", textAlign: "right", width: "92px" }}>Wart. brutto</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td style={{ padding: "7px 5px", textAlign: "center", color: "#64748B" }}>
                  {idx + 1}
                </td>
                <td style={{ padding: "7px 8px", fontWeight: 600 }}>
                  {r.name || "Pozycja"}
                </td>
                <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap" }}>
                  {r.qty} {r.unit}
                </td>
                {showPricesState && (
                  <>
                    <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap" }}>
                      {fmt(r.netPrice, currency)}
                    </td>
                    <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap" }}>
                      {fmt(r.net, currency)}
                    </td>
                    <td style={{ padding: "7px 5px", textAlign: "center" }}>{r.vatLabel}</td>
                    <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap" }}>
                      {fmt(r.vat, currency)}
                    </td>
                    <td
                      style={{
                        padding: "7px 8px",
                        textAlign: "right",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {fmt(r.gross, currency)}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Mandatory Polish Art. 106e VAT Summary Table by Rate */}
        {showPricesState && (
          <div style={{ marginTop: "18px", display: "flex", justifyContent: "flex-end" }}>
            <table
              style={{
                width: "420px",
                borderCollapse: "collapse",
                fontSize: "10.5px",
                border: "1px solid #CBD5E1",
              }}
            >
              <thead>
                <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #CBD5E1" }}>
                  <th style={{ padding: "6px 8px", textAlign: "left" }}>Stawka VAT</th>
                  <th style={{ padding: "6px 8px", textAlign: "right" }}>Wartość netto</th>
                  <th style={{ padding: "6px 8px", textAlign: "right" }}>Kwota VAT</th>
                  <th style={{ padding: "6px 8px", textAlign: "right" }}>Wartość brutto</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(vatSummaryByRate).map((row) => (
                  <tr key={row.label} style={{ borderBottom: "1px solid #E2E8F0" }}>
                    <td style={{ padding: "5px 8px", fontWeight: 600 }}>{row.label}</td>
                    <td style={{ padding: "5px 8px", textAlign: "right" }}>{fmt(row.net, currency)}</td>
                    <td style={{ padding: "5px 8px", textAlign: "right" }}>{fmt(row.vat, currency)}</td>
                    <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 600 }}>{fmt(row.gross, currency)}</td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: "#F8FAFC", fontWeight: 800 }}>
                  <td style={{ padding: "6px 8px" }}>RAZEM</td>
                  <td style={{ padding: "6px 8px", textAlign: "right" }}>{fmt(totalNet, currency)}</td>
                  <td style={{ padding: "6px 8px", textAlign: "right" }}>{fmt(totalVat, currency)}</td>
                  <td style={{ padding: "6px 8px", textAlign: "right", color: "#D97706" }}>{fmt(totalGross, currency)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Summary */}
        {showPricesState && (
          <div
            style={{
              marginTop: "22px",
              border: "1.5px solid #0F172A",
              borderRadius: "6px",
              padding: "14px 18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11.5px" }}>
              <span>Razem netto:</span>
              <strong>{fmt(totalNet, currency)}</strong>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "11.5px",
                marginTop: "4px",
              }}
            >
              <span>Podatek VAT:</span>
              <strong>{fmt(totalVat, currency)}</strong>
            </div>
            <div
              style={{
                marginTop: "10px",
                paddingTop: "10px",
                borderTop: "1.5px solid #D97706",
                display: "flex",
                justifyContent: "space-between",
                fontSize: "16px",
                fontWeight: 800,
                color: "#D97706",
              }}
            >
              <span>{paymentStatus === "Zapłacono" ? "ZAPŁACONO BRUTTO:" : "DO ZAPŁATY BRUTTO:"}</span>
              <span>{fmt(totalGross, currency)}</span>
            </div>
            <div style={{ marginTop: "6px", fontSize: "10.5px", color: "#334155" }}>
              Słownie: <strong>{amountToPolishWords(totalGross, currency)}</strong>
            </div>
            <div style={{ marginTop: "6px", fontSize: "10.5px", color: "#475569" }}>
              Metoda płatności: <strong>{paymentMethod}</strong> · Status:{" "}
              <strong>{paymentStatus}</strong> · Konto:{" "}
              <strong>{bankAccount}</strong>
            </div>
            {notes.trim() !== "" && (
              <div style={{ marginTop: "6px", fontSize: "10px", color: "#475569" }}>
                Uwagi: {notes}
              </div>
            )}
          </div>
        )}

        {/* Legal Signatures */}
        <div
          style={{
            marginTop: "42px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "80px",
            textAlign: "center",
            fontSize: "10px",
            color: "#64748B",
          }}
        >
          <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px" }}>
            Osoba upoważniona do wystawienia dokumentu
          </div>
          <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px" }}>
            Osoba upoważniona do odbioru dokumentu
          </div>
        </div>
      </div>

      <div
        style={{
          padding: "12px 46px",
          borderTop: "1px solid #E2E8F0",
          fontSize: "9.5px",
          color: "#64748B",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>{sellerName} · Dokument wygenerowany pomocniczo w CalcuPDF</span>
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
              {cfg.title}
            </h1>
            <p className="text-sm text-slate-500">
              Wypełnij dane i pobierz gotowy dokument A4 w PDF lub JPG.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveView("edit")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeView === "edit"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600"
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edytuj
            </button>
            <button
              type="button"
              onClick={() => setActiveView("preview")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeView === "preview"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <ImageIcon className="h-4 w-4" />
            {exporting === "jpg" ? "Generowanie..." : "JPG"}
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting === "pdf" ? "Generowanie..." : "Pobierz PDF"}
          </button>
        </div>
      </div>

      {/* Norvil-style PDF Design Bar (6 palettes + Watermark + auto-loaded Logo) */}
      <PdfDesignBar
        accentColor={accentColor}
        badgeBg={badgeBg}
        onSelectPalette={(acc, bg) => {
          setAccentColor(acc);
          setBadgeBg(bg);
        }}
        showWatermark={showWatermark}
        onToggleWatermark={setShowWatermark}
        watermarkText={watermarkText}
        onWatermarkTextChange={setWatermarkText}
      />

      {activeView === "edit" ? (
        <div className="mx-auto max-w-4xl space-y-5">
          {/* Custom Document Title & Price Toggle for Universal Mode */}
          {subtype === "custom-doc" && (
            <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[220px]">
                <label className="mb-1 block text-xs font-bold text-amber-900">
                  Własny tytuł dokumentu (np. INVOICE, RACHUNEK, ZESTAWIENIE)
                </label>
                <input
                  type="text"
                  value={customBadge}
                  onChange={(e) => setCustomBadge(e.target.value)}
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-bold text-slate-900"
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 pt-4">
                <input
                  type="checkbox"
                  checked={showPricesState}
                  onChange={(e) => setShowPricesState(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Pokaż kolumny cenowe i VAT
              </label>
            </section>
          )}

          {/* Meta */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs grid grid-cols-1 gap-4 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Numer dokumentu
              </label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Miejsce wystawienia
              </label>
              <input
                type="text"
                value={issuePlace}
                onChange={(e) => setIssuePlace(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Data wystawienia
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Data sprzedaży
              </label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Termin płatności
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </section>

          {/* Seller & Buyer */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase text-amber-600">
                {cfg.sellerLabel}
              </div>
              <input
                type="text"
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                placeholder="Nazwa firmy"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={sellerNip}
                onChange={(e) => setSellerNip(e.target.value)}
                placeholder="NIP / Tax ID"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={sellerAddress}
                onChange={(e) => setSellerAddress(e.target.value)}
                placeholder="Adres"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase text-amber-600">
                {cfg.buyerLabel}
              </div>
              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Nazwa nabywcy"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={buyerNip}
                onChange={(e) => setBuyerNip(e.target.value)}
                placeholder="NIP / Tax ID"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={buyerAddress}
                onChange={(e) => setBuyerAddress(e.target.value)}
                placeholder="Adres"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </section>

          {/* Items */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Pozycje dokumentu
              </h2>
              <div className="flex items-center gap-2">
                {showPricesState && (
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Dodaj pozycję
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[1fr_72px_72px_108px_76px_36px]"
                >
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateItem(item.id, { name: e.target.value })}
                    placeholder="Nazwa towaru lub usługi"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    min={0.01}
                    step="any"
                    value={item.qty}
                    onChange={(e) =>
                      updateItem(item.id, { qty: parseFloat(e.target.value) || 1 })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  />
                  <input
                    type="text"
                    value={item.unit}
                    onChange={(e) => updateItem(item.id, { unit: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  />
                  {showPricesState ? (
                    <>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.netPrice}
                        onChange={(e) =>
                          updateItem(item.id, {
                            netPrice: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        list="calcupdf-invoice-vat-presets"
                        value={String(item.vatRate)}
                        onChange={(e) => {
                          const v = e.target.value.trim().toLowerCase();
                          if (v === "zw" || v === "np") {
                            updateItem(item.id, { vatRate: v });
                          } else {
                            const num = parseFloat(v.replace(",", "."));
                            updateItem(item.id, {
                              vatRate: Number.isNaN(num)
                                ? 0
                                : Math.max(0, Math.min(100, num)),
                            });
                          }
                        }}
                        placeholder="VAT %"
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                      />
                      <datalist id="calcupdf-invoice-vat-presets">
                        <option value="23">23% (PL)</option>
                        <option value="8">8% (PL)</option>
                        <option value="5">5% (PL)</option>
                        <option value="0">0%</option>
                        <option value="zw">zw. (zwolniony)</option>
                        <option value="np">np. (nie podlega)</option>
                        <option value="21">21% (LT / CZ / NL / ES)</option>
                        <option value="20">20% (UK / FR / AT)</option>
                        <option value="19">19% (DE)</option>
                        <option value="9">9% (LT / NL)</option>
                      </datalist>
                    </>
                  ) : (
                    <div className="sm:col-span-2" />
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            {showPricesState && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Przelew bankowy">Przelew bankowy</option>
                  <option value="Gotówka">Gotówka</option>
                  <option value="Karta płatnicza">Karta płatnicza</option>
                  <option value="BLIK">BLIK</option>
                </select>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Do zapłaty">Status: Do zapłaty</option>
                  <option value="Zapłacono">Status: Zapłacono</option>
                </select>
                <input
                  type="text"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  placeholder="Numer konta bankowego"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Uwagi (np. Mechanizm podzielonej płatności / zwolnienie z VAT art. 113 ust. 1)"
                  className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-200/70 p-4">
          <div className="mx-auto w-[794px] shadow-xl">{renderA4Sheet()}</div>
        </div>
      )}

      {/* Off-screen export copy */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        {renderA4Sheet(exportRef)}
      </div>
    </div>
  );
}
