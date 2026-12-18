"use client";

import React, { useEffect, useRef, useState } from "react";
import { toJpeg, toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  Download,
  Image as ImageIcon,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  Upload,
  Check,
  Eye,
  Edit3,
  Palette,
  Sliders,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import {
  DEFAULT_OFFER_DATA,
  DEFAULT_OFFER_STYLE,
  OfferData,
  OfferItem,
  OfferStyle,
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_STYLE,
  STYLE_PALETTES,
} from "@/types/offer";
import { OfferPreviewA4 } from "./OfferPreviewA4";

export type OfferMode = "quick" | "custom";

interface OfferGeneratorProps {
  initialMode: OfferMode;
  onBack: () => void;
}

const QUICK_WHITE_STYLE: OfferStyle = {
  ...DEFAULT_OFFER_STYLE,
  paletteId: "slate-minimal",
  accentColor: "#334155",
  accentDark: "#0F172A",
  badgeBg: "#0F172A",
  badgeText: "#FFFFFF",
  showLogo: false,
  logoDataUrl: null,
  showCompanySubtitle: false,
  showGuaranteeLine: false,
  showContactBar: true,
  showClientCard: true,
  showParamsCard: false,
  showSignatures: true,
  showWatermark: false,
};

export function OfferGenerator({ initialMode, onBack }: OfferGeneratorProps) {
  const [mode, setMode] = useState<OfferMode>(initialMode);
  const [data, setData] = useState<OfferData>(DEFAULT_OFFER_DATA);
  const [style, setStyle] = useState<OfferStyle>(
    initialMode === "quick" ? QUICK_WHITE_STYLE : DEFAULT_OFFER_STYLE
  );
  const [activeView, setActiveView] = useState<"edit" | "preview">("edit");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const exportRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const watermarkFileInputRef = useRef<HTMLInputElement>(null);

  // Load saved style & company profile from localStorage on mount (only apply saved style in custom mode)
  useEffect(() => {
    try {
      if (initialMode === "custom") {
        const savedStyle = localStorage.getItem(STORAGE_KEY_STYLE);
        if (savedStyle) {
          setStyle((prev) => ({ ...prev, ...JSON.parse(savedStyle) }));
        }
      }
      const savedCompany = localStorage.getItem(STORAGE_KEY_COMPANY);
      if (savedCompany) {
        const parsed = JSON.parse(savedCompany);
        setData((prev) => ({
          ...prev,
          companyName: parsed.companyName ?? prev.companyName,
          companySubtitle: parsed.companySubtitle ?? prev.companySubtitle,
          guaranteeLine: parsed.guaranteeLine ?? prev.guaranteeLine,
          contactAddress: parsed.contactAddress ?? prev.contactAddress,
          contactPhone: parsed.contactPhone ?? prev.contactPhone,
          contactEmail: parsed.contactEmail ?? prev.contactEmail,
          issuerSignatureLabel:
            parsed.issuerSignatureLabel ?? prev.issuerSignatureLabel,
        }));
      }
    } catch {
      // Ignore storage errors
    }
  }, [initialMode]);

  const switchToCustomMode = () => {
    setMode("custom");
    try {
      const savedStyle = localStorage.getItem(STORAGE_KEY_STYLE);
      if (savedStyle) {
        setStyle((prev) => ({ ...prev, ...JSON.parse(savedStyle) }));
      } else {
        setStyle(DEFAULT_OFFER_STYLE);
      }
    } catch {
      setStyle(DEFAULT_OFFER_STYLE);
    }
  };

  const handleSaveToBrowser = () => {
    try {
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(style));
      localStorage.setItem(
        STORAGE_KEY_COMPANY,
        JSON.stringify({
          companyName: data.companyName,
          companySubtitle: data.companySubtitle,
          guaranteeLine: data.guaranteeLine,
          contactAddress: data.contactAddress,
          contactPhone: data.contactPhone,
          contactEmail: data.contactEmail,
          issuerSignatureLabel: data.issuerSignatureLabel,
        })
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      alert("Nie udało się zapisać stylu (np. zbyt duży plik logo).");
    }
  };

  const handleResetStyle = () => {
    setStyle(DEFAULT_OFFER_STYLE);
    try {
      localStorage.removeItem(STORAGE_KEY_STYLE);
    } catch {
      // Ignore
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      alert("Plik logo jest za duży (maks. 1.5 MB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setStyle((prev) => ({
          ...prev,
          logoDataUrl: reader.result as string,
          showLogo: true,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleWatermarkImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      alert("Plik znaku wodnego jest za duży (maks. 1.5 MB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setStyle((prev) => ({
          ...prev,
          watermarkImageDataUrl: reader.result as string,
          watermarkMode: "image",
          showWatermark: true,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const updateItem = (id: string, patch: Partial<OfferItem>) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const addItem = () => {
    setData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: String(Date.now()),
          title: "",
          description: "",
          netPrice: 0,
          vatRate: 23,
        },
      ],
    }));
  };

  const removeItem = (id: string) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      const dataUrl = await toPng(exportRef.current, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        cacheBust: true,
      });
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(dataUrl, "PNG", 0, 0, pageWidth, pageHeight);
      const safeName = (data.docNumber || "oferta")
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .toLowerCase();
      pdf.save(`calkupdf_${safeName}.pdf`);
    } catch (err) {
      console.error(err);
      alert("Wystąpił błąd podczas generowania PDF. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      const dataUrl = await toJpeg(exportRef.current, {
        quality: 0.95,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        cacheBust: true,
      });
      const link = document.createElement("a");
      const safeName = (data.docNumber || "oferta")
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .toLowerCase();
      link.download = `calkupdf_${safeName}.jpg`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error(err);
      alert("Wystąpił błąd podczas generowania JPG. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Top Action Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50 hover:text-slate-900"
            title="Wróć do wyboru trybu"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {mode === "quick"
                  ? "Szybka Oferta PDF (Biała kartka)"
                  : "Generator Ofert — Indywidualny Design"}
              </h1>
            </div>
            <p className="text-sm text-slate-500">
              {mode === "quick"
                ? "Tylko najważniejsze informacje — czysta kartka A4 gotowa do pobrania w minutę."
                : "Dopasuj kolory, logo firmy, znak wodny i zapisz swój styl w przeglądarce."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveView("edit")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeView === "edit"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Edit3 className="h-4 w-4" />
              Edytuj dane
            </button>
            <button
              type="button"
              onClick={() => setActiveView("preview")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeView === "preview"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Eye className="h-4 w-4" />
              Podgląd A4
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <ImageIcon className="h-4 w-4" />
            {exporting === "jpg" ? "Generowanie..." : "Pobierz JPG"}
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting === "pdf" ? "Generowanie..." : "Pobierz PDF"}
          </button>
        </div>
      </div>

      {/* Quick Mode Upsell Banner to Custom Design */}
      {mode === "quick" && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm text-slate-700">
            <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              Chcesz dodać <strong>logo firmy</strong>, wybrać <strong>paletę kolorów</strong>,{" "}
              <strong>znak wodny</strong> lub zapisać swój styl?
            </span>
          </div>
          <button
            type="button"
            onClick={switchToCustomMode}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Przełącz na Indywidualny Design →
          </button>
        </div>
      )}

      {/* Main Layout: 1-column in Quick mode, 2-column with Right Style Sidebar in Custom mode */}
      <div
        className={
          mode === "custom"
            ? "grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]"
            : "mx-auto max-w-4xl"
        }
      >
        {/* LEFT / MAIN AREA */}
        <div className="min-w-0">
          {activeView === "edit" ? (
            <div className="space-y-5">
              {/* Section 1: Company & Document Meta */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-700">
                  1. Nagłówek firmy i dokumentu
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Nazwa firmy
                    </label>
                    <input
                      type="text"
                      value={data.companyName}
                      onChange={(e) =>
                        setData({ ...data, companyName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Nazwa dokumentu (etykieta w rogu)
                    </label>
                    <input
                      type="text"
                      value={data.docBadge}
                      onChange={(e) =>
                        setData({ ...data, docBadge: e.target.value })
                      }
                      placeholder="np. OFERTA HANDLOWA / KOSZTORYS"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {style.showCompanySubtitle && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Podtytuł / branża firmy
                      </label>
                      <input
                        type="text"
                        value={data.companySubtitle}
                        onChange={(e) =>
                          setData({ ...data, companySubtitle: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  )}

                  {style.showGuaranteeLine && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Wyróżnik / gwarancja (zielona linia)
                      </label>
                      <input
                        type="text"
                        value={data.guaranteeLine}
                        onChange={(e) =>
                          setData({ ...data, guaranteeLine: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Numer oferty
                      </label>
                      <input
                        type="text"
                        value={data.docNumber}
                        onChange={(e) =>
                          setData({ ...data, docNumber: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Data wystawienia
                      </label>
                      <input
                        type="date"
                        value={data.issueDate}
                        onChange={(e) =>
                          setData({ ...data, issueDate: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Ważność oferty
                      </label>
                      <input
                        type="text"
                        value={data.validityText}
                        onChange={(e) =>
                          setData({ ...data, validityText: e.target.value })
                        }
                        placeholder="np. 7 dni"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  {style.showContactBar && (
                    <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Adres firmy
                        </label>
                        <input
                          type="text"
                          value={data.contactAddress}
                          onChange={(e) =>
                            setData({ ...data, contactAddress: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Telefon
                        </label>
                        <input
                          type="text"
                          value={data.contactPhone}
                          onChange={(e) =>
                            setData({ ...data, contactPhone: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          E-mail
                        </label>
                        <input
                          type="text"
                          value={data.contactEmail}
                          onChange={(e) =>
                            setData({ ...data, contactEmail: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Section 2: Client & Optional Parameters */}
              {(style.showClientCard || style.showParamsCard) && (
                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-700">
                    2. Dane klienta i parametry
                  </h2>
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    {style.showClientCard && (
                      <div className="space-y-3">
                        <div className="text-xs font-semibold uppercase text-amber-600">
                          Dane klienta
                        </div>
                        <input
                          type="text"
                          value={data.clientName}
                          onChange={(e) =>
                            setData({ ...data, clientName: e.target.value })
                          }
                          placeholder="Imię i nazwisko / Firma klienta"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={data.clientPhone}
                          onChange={(e) =>
                            setData({ ...data, clientPhone: e.target.value })
                          }
                          placeholder="Telefon klienta"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={data.clientEmail}
                          onChange={(e) =>
                            setData({ ...data, clientEmail: e.target.value })
                          }
                          placeholder="E-mail klienta"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={data.clientLocation}
                          onChange={(e) =>
                            setData({ ...data, clientLocation: e.target.value })
                          }
                          placeholder="Lokalizacja / Adres"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                    )}

                    {style.showParamsCard && (
                      <div className="space-y-3">
                        <div className="text-xs font-semibold uppercase text-amber-600">
                          Parametry / Szczegóły (opcjonalne)
                        </div>
                        <input
                          type="text"
                          value={data.paramsHighlight}
                          onChange={(e) =>
                            setData({
                              ...data,
                              paramsHighlight: e.target.value,
                            })
                          }
                          placeholder="Nagłówek główny (np. Zakres: Kompleksowy)"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                        {data.params.map((param, idx) => (
                          <div key={param.id} className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={param.label}
                              onChange={(e) => {
                                const next = [...data.params];
                                next[idx] = { ...param, label: e.target.value };
                                setData({ ...data, params: next });
                              }}
                              placeholder="Etykieta"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={param.value}
                              onChange={(e) => {
                                const next = [...data.params];
                                next[idx] = { ...param, value: e.target.value };
                                setData({ ...data, params: next });
                              }}
                              placeholder="Wartość"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Section 3: Line Items */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    3. Pozycje oferty (ręczne dodawanie)
                  </h2>
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Dodaj pozycję
                  </button>
                </div>

                {/* Editable & toggleable Table Heading */}
                <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-600">
                      Nagłówek nad tabelą pozycji
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={style.showTableTitle}
                        onChange={(e) =>
                          setStyle({
                            ...style,
                            showTableTitle: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300"
                      />
                      Pokaż na A4
                    </label>
                  </div>
                  {style.showTableTitle && (
                    <input
                      type="text"
                      value={data.tableTitle}
                      onChange={(e) =>
                        setData({ ...data, tableTitle: e.target.value })
                      }
                      placeholder="np. Szczegółowe zestawienie zakresu prac i kosztów (zostaw puste, aby ukryć)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  )}
                </div>

                <div className="space-y-3">
                  {data.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_130px_90px_36px]">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            Pozycja #{idx + 1} — Nazwa
                          </label>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              updateItem(item.id, { title: e.target.value })
                            }
                            placeholder="Nazwa usługi lub produktu"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            Netto ({data.currency})
                          </label>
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
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            VAT (%)
                          </label>
                          <select
                            value={item.vatRate}
                            onChange={(e) =>
                              updateItem(item.id, {
                                vatRate: Number(e.target.value),
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                          >
                            <option value={23}>23%</option>
                            <option value={8}>8%</option>
                            <option value={5}>5%</option>
                            <option value={0}>0%</option>
                          </select>
                        </div>
                        <div className="flex items-end">
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            title="Usuń pozycję"
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateItem(item.id, { description: e.target.value })
                          }
                          placeholder="Opcjonalny krótki opis szczegółowy pod nazwą pozycji..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            /* A4 Preview View */
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-200/70 p-4 sm:p-6">
              <div className="mx-auto w-[794px] shadow-xl">
                <OfferPreviewA4 data={data} style={style} />
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: Twój styl oferty (only in Custom Design mode) */}
        {mode === "custom" && (
          <aside className="space-y-4">
          {/* Palette Picker */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Palette className="h-4 w-4 text-amber-600" />
              Twój styl oferty
            </div>

            <div className="grid grid-cols-2 gap-2">
              {STYLE_PALETTES.map((p) => {
                const active = style.paletteId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setStyle((prev) => ({
                        ...prev,
                        paletteId: p.id,
                        accentColor: p.accentColor,
                        accentDark: p.accentDark,
                        badgeBg: p.badgeBg,
                        badgeText: p.badgeText,
                      }))
                    }
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                      active
                        ? "border-slate-900 bg-slate-50 text-slate-900 ring-1 ring-slate-900"
                        : "border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full"
                      style={{ backgroundColor: p.accentColor }}
                    />
                    <span className="truncate">{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Logo & Watermark */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
            {/* Logo */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Logo firmy
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={style.showLogo}
                    onChange={(e) =>
                      setStyle({ ...style, showLogo: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  Pokaż
                </label>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {style.logoDataUrl ? "Zmień logo" : "Wgraj logo (PNG/JPG)"}
                </button>
                {style.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setStyle({ ...style, logoDataUrl: null })}
                    className="rounded-lg border border-slate-200 px-2.5 text-xs text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    Usuń
                  </button>
                )}
              </div>
            </div>

            <hr className="border-slate-100" />

            {/* Watermark */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Znak wodny
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={style.showWatermark}
                    onChange={(e) =>
                      setStyle({ ...style, showWatermark: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  Włącz
                </label>
              </div>
              {style.showWatermark && (
                <div className="space-y-3">
                  {/* Mode Switch: Text vs Image */}
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setStyle({ ...style, watermarkMode: "text" })
                      }
                      className={`rounded-md py-1 text-xs font-semibold transition-colors ${
                        style.watermarkMode === "text"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Tekst
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStyle({ ...style, watermarkMode: "image" })
                      }
                      className={`rounded-md py-1 text-xs font-semibold transition-colors ${
                        style.watermarkMode === "image"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Obrazek (PNG/JPG)
                    </button>
                  </div>

                  {style.watermarkMode === "text" ? (
                    <input
                      type="text"
                      value={style.watermarkText}
                      onChange={(e) =>
                        setStyle({ ...style, watermarkText: e.target.value })
                      }
                      placeholder="Tekst znaku wodnego"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  ) : (
                    <div>
                      <input
                        ref={watermarkFileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml,image/webp"
                        onChange={handleWatermarkImageUpload}
                        className="hidden"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => watermarkFileInputRef.current?.click()}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {style.watermarkImageDataUrl
                            ? "Zmień plik"
                            : "Wgraj znak wodny"}
                        </button>
                        {style.watermarkImageDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setStyle({
                                ...style,
                                watermarkImageDataUrl: null,
                              })
                            }
                            className="rounded-lg border border-slate-200 px-2.5 text-xs text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            Usuń
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Widoczność</span>
                      <span>{Math.round(style.watermarkOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.04}
                      max={0.3}
                      step={0.01}
                      value={style.watermarkOpacity}
                      onChange={(e) =>
                        setStyle({
                          ...style,
                          watermarkOpacity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Rozmiar znaku wodnego</span>
                      <span>{Math.round((style.watermarkScale || 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.6}
                      step={0.05}
                      value={style.watermarkScale || 1}
                      onChange={(e) =>
                        setStyle({
                          ...style,
                          watermarkScale: parseFloat(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Optional Sections Toggles */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <Sliders className="h-3.5 w-3.5 text-amber-600" />
              Elementy na stronie A4
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              {[
                { key: "showCompanySubtitle", label: "Podtytuł / branża firmy" },
                { key: "showGuaranteeLine", label: "Zielona linia gwarancji" },
                { key: "showContactBar", label: "Pasek kontaktowy (adres/tel)" },
                { key: "showClientCard", label: "Karta: Dane klienta" },
                { key: "showParamsCard", label: "Karta: Parametry realizacji" },
                { key: "showTableTitle", label: "Nagłówek nad tabelą pozycji" },
                { key: "showSignatures", label: "Miejsca na podpisy na dole" },
                { key: "showFooter", label: "Stopka na dole strony" },
                { key: "showFooterPhone", label: "Stopka: numer telefonu" },
                { key: "showFooterEmail", label: "Stopka: adres e-mail" },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 hover:bg-slate-50"
                >
                  <span>{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={style[opt.key as keyof OfferStyle] as boolean}
                    onChange={(e) =>
                      setStyle({ ...style, [opt.key]: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Save Style to Browser */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
            <button
              type="button"
              onClick={handleSaveToBrowser}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              {savedNotice ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  Zapisano styl w przeglądarce!
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Zapisz mój styl w przeglądarce
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetStyle}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Przywróć domyślny styl
            </button>
          </div>
          </aside>
        )}
      </div>

      {/* Off-screen A4 node used for instant PDF/JPG export regardless of active tab */}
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
        <OfferPreviewA4 ref={exportRef} data={data} style={style} />
      </div>
    </div>
  );
}
