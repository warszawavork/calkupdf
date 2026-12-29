"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileImage,
  FolderOpen,
  LayoutList,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { formatPln } from "@/lib/norvil/norvilEngine";
import {
  calculatePipelineEstimate,
  createInitialPipelineAnswers,
  getVisibleFieldsForStep,
  getVisiblePipelineSteps,
  type PipelineAnswers,
  type PipelineConfiguratorSchema,
  type PipelineField,
  type PipelineManualOfferItem,
} from "@/lib/pipelineConfigurator";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { DocumentPreviewPanel } from "@/components/documents/DocumentPreviewPanel";
import { ScaledA4Canvas } from "@/components/documents/ScaledA4Canvas";
import { OfferPreviewA4 } from "@/components/OfferPreviewA4";
import { UnifiedOfferStylePanel } from "@/components/UnifiedOfferStylePanel";
import { computeOfferSummary } from "@/lib/offerMath";
import {
  mergeConfiguratorOfferStyle,
  pipelineToOfferData,
  sanitizeOfferOverrides,
  saveConfiguratorOfferToDeskHistory,
  type ConfiguratorOfferOverrides,
} from "@/lib/configuratorOfferAdapter";
import type { OfferStyle } from "@/types/offer";

interface SavedPipelineOffer {
  id: string;
  savedAt: string;
  quoteNumber: string;
  clientName: string;
  totalGross: number;
  answers: PipelineAnswers;
  manualItems?: PipelineManualOfferItem[];
}

interface PipelineConfiguratorRuntimeProps {
  configuratorId: string;
  title: string;
  schema: PipelineConfiguratorSchema;
  userEmail?: string | null;
}

function buildQuoteNo(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const seq = String(Math.floor(100 + (now.getTime() % 900)));
  return `${prefix || "OF"}-${y}-${m}-${seq}`;
}

export function PipelineConfiguratorRuntime({
  configuratorId,
  title,
  schema,
  userEmail,
}: PipelineConfiguratorRuntimeProps) {
  const storageKey = `calcupdf_pipeline_offers_${configuratorId}`;
  const userStyleStorageKey = `calcupdf_pipeline_user_style_${configuratorId}`;
  const [answers, setAnswers] = useState<PipelineAnswers>(() =>
    createInitialPipelineAnswers(schema)
  );
  const [stylePanelOpen, setStylePanelOpen] = useState(false);

  const companyDefaultStyle = useMemo<OfferStyle>(
    () =>
      mergeConfiguratorOfferStyle({
        companyStyle: schema.offerStyle,
        legacyDesign: schema.design,
        fallbackLogoUrl: schema.branding.logoDataUrl || null,
        defaultWatermarkText: schema.branding.brandName.slice(0, 24).toUpperCase() || "OFERTA",
      }),
    [schema.offerStyle, schema.design, schema.branding.logoDataUrl, schema.branding.brandName]
  );

  const companyDefaultOverrides = useMemo<ConfiguratorOfferOverrides>(
    () => sanitizeOfferOverrides(schema.offerOverrides),
    [schema.offerOverrides]
  );

  const [offerStyle, setOfferStyle] = useState<OfferStyle>(() => {
    try {
      const raw = localStorage.getItem(userStyleStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { style?: Partial<OfferStyle> };
        if (parsed?.style) {
          return mergeConfiguratorOfferStyle({
            companyStyle: schema.offerStyle,
            legacyDesign: schema.design,
            userStyle: parsed.style,
            fallbackLogoUrl: schema.branding.logoDataUrl || null,
            defaultWatermarkText:
              schema.branding.brandName.slice(0, 24).toUpperCase() || "OFERTA",
          });
        }
      }
    } catch {
      /* ignore */
    }
    return companyDefaultStyle;
  });

  const [offerOverrides, setOfferOverrides] = useState<ConfiguratorOfferOverrides>(() => {
    try {
      const raw = localStorage.getItem(userStyleStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { overrides?: ConfiguratorOfferOverrides };
        if (parsed?.overrides) {
          return {
            ...companyDefaultOverrides,
            ...sanitizeOfferOverrides(parsed.overrides),
          };
        }
      }
    } catch {
      /* ignore */
    }
    return companyDefaultOverrides;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        userStyleStorageKey,
        JSON.stringify({ style: offerStyle, overrides: offerOverrides })
      );
    } catch {
      /* ignore */
    }
  }, [userStyleStorageKey, offerStyle, offerOverrides]);
  const [manualItems, setManualItems] = useState<PipelineManualOfferItem[]>([]);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualLabel, setManualLabel] = useState("");
  const [manualDetails, setManualDetails] = useState("");
  const [manualQty, setManualQty] = useState("1");
  const [manualUnit, setManualUnit] = useState("szt.");
  const [manualUnitPrice, setManualUnitPrice] = useState("");
  const [manualVat, setManualVat] = useState<0.08 | 0.23>(0.23);

  const [stepIdx, setStepIdx] = useState<number>(0);
  const [viewMode, setViewMode] = useState<"pipeline" | "all">("pipeline");
  const [fullPreviewOpen, setFullPreviewOpen] = useState<boolean>(false);
  const [quoteNumber, setQuoteNumber] = useState<string>(() =>
    buildQuoteNo(schema.branding.quotePrefix)
  );
  const [quoteDate, setQuoteDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [pricingView, setPricingView] = useState<"pelny" | "tylko_suma">(
    schema.defaultPricingView || "pelny"
  );
  const [advisorDiscountPercent, setAdvisorDiscountPercent] = useState<number>(0);
  const [savedOffers, setSavedOffers] = useState<SavedPipelineOffer[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as SavedPipelineOffer[];
      }
    } catch {
      /* ignore */
    }
    return [];
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Full-resolution 794px offscreen A4 ref for crisp PDF/JPG export regardless of sidebar scale
  const offerExportRef = useRef<HTMLDivElement | null>(null);

  const visibleSteps = useMemo(
    () => getVisiblePipelineSteps(schema, answers),
    [schema, answers]
  );

  const safeStepIdx = Math.min(stepIdx, Math.max(0, visibleSteps.length - 1));
  const activeStep = visibleSteps[safeStepIdx] ?? visibleSteps[0];

  const estimate = useMemo(
    () =>
      calculatePipelineEstimate(schema, answers, {
        quoteDate,
        advisorDiscountPercent,
        manualItems,
      }),
    [schema, answers, quoteDate, advisorDiscountPercent, manualItems]
  );

  const offerData = useMemo(
    () =>
      pipelineToOfferData({
        schema,
        estimate,
        quoteNumber,
        quoteDate,
        pricingView,
        overrides: offerOverrides,
      }),
    [schema, estimate, quoteNumber, quoteDate, pricingView, offerOverrides]
  );

  const offerSummary = useMemo(() => computeOfferSummary(offerData), [offerData]);

  const handleResetToCompanyStyle = () => {
    setOfferStyle(companyDefaultStyle);
    setOfferOverrides(companyDefaultOverrides);
    try {
      localStorage.removeItem(userStyleStorageKey);
    } catch {
      /* ignore */
    }
    flash("Przywrocono domyslny styl firmowy oferty.");
  };

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 3000);
  };

  const setAnswer = (fieldId: string, val: PipelineAnswers[string]) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: val }));
  };

  const toggleMultiChoice = (fieldId: string, optValue: string) => {
    setAnswers((prev) => {
      const curr = Array.isArray(prev[fieldId]) ? (prev[fieldId] as string[]) : [];
      const next = curr.includes(optValue)
        ? curr.filter((v) => v !== optValue)
        : [...curr, optValue];
      return { ...prev, [fieldId]: next };
    });
  };

  const handleAddManualItem = () => {
    const qty = Math.max(1, Number(manualQty) || 1);
    const unitPrice = Number(manualUnitPrice);
    if (!manualLabel.trim() || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      flash("Podaj nazwe pozycji oraz cene netto wieksza od 0.");
      return;
    }
    const next: PipelineManualOfferItem = {
      id: `manual_${Date.now()}`,
      label: manualLabel.trim(),
      details: manualDetails.trim(),
      quantity: qty,
      unit: manualUnit.trim() || "szt.",
      unitNetPrice: unitPrice,
      netPrice: Math.round(qty * unitPrice),
      vatRate: manualVat,
    };
    setManualItems((prev) => [...prev, next]);
    setManualLabel("");
    setManualDetails("");
    setManualQty("1");
    setManualUnitPrice("");
    flash("Dodano reczna pozycje - podglad oferty po prawej zaktualizowany.");
  };

  const handleSaveOffer = () => {
    const entry: SavedPipelineOffer = {
      id: `po-${Date.now()}`,
      savedAt: new Date().toISOString(),
      quoteNumber,
      clientName: estimate.boundClient.clientName || "Klient Indywidualny",
      totalGross: offerSummary.totalGross,
      answers: structuredClone(answers),
      manualItems: structuredClone(manualItems),
    };
    const next = [entry, ...savedOffers.filter((o) => o.quoteNumber !== quoteNumber)].slice(0, 30);
    setSavedOffers(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    saveConfiguratorOfferToDeskHistory({
      data: offerData,
      style: offerStyle,
      customName: `${title || schema.branding.brandName} - ${entry.clientName}`,
    });
    flash(`Zapisano oferte ${quoteNumber} (widoczna tez w Moim Biurku).`);
  };

  const handleReset = () => {
    setAnswers(createInitialPipelineAnswers(schema));
    setManualItems([]);
    setAdvisorDiscountPercent(0);
    setQuoteNumber(buildQuoteNo(schema.branding.quotePrefix));
    setStepIdx(0);
    flash("Rozpoczeto nowa wycene.");
  };

  const buildFilename = () => {
    const client = (estimate.boundClient.clientName || "Klient").replace(/\s+/g, "_").slice(0, 28);
    const nr = quoteNumber.replace(/[^\w-]+/g, "-");
    return `${schema.branding.quotePrefix || "Oferta"}_${client}_${nr}`;
  };

  const handleExportPdf = async () => {
    if (!offerExportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(offerExportRef.current, buildFilename());
      handleSaveOffer();
      flash("Wygenerowano gotowy plik PDF A4.");
    } catch {
      flash("Nie udalo sie wygenerowac pliku PDF.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJpg = async () => {
    if (!offerExportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(offerExportRef.current, buildFilename());
      flash("Pobrano podglad JPG A4.");
    } catch {
      flash("Nie udalo sie wygenerowac pliku JPG.");
    } finally {
      setExporting(null);
    }
  };

  const renderField = (field: PipelineField) => {
    const val = answers[field.id];
    const priceHint = (price: number) => {
      if (field.pricingMode === "none" || price === 0) return null;
      if (field.pricingMode === "multiplier_on_base") return `x${price}`;
      if (field.pricingMode === "per_ref_field" || field.pricingMode === "per_sum_fields") {
        return `${price.toLocaleString("pl-PL")} zl/${field.unit || "m2"}`;
      }
      return `${formatPln(price)} netto`;
    };

    if (field.type === "single_choice") {
      return (
        <div key={field.id} className="space-y-2.5">
          <div>
            <div className="text-sm font-extrabold text-[#20252B]">{field.label}</div>
            {field.description && (
              <p className="mt-0.5 text-xs text-[#5A626C]">{field.description}</p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(field.options || []).map((opt) => {
              const active = String(val ?? "") === opt.value;
              const hint = priceHint(opt.price);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnswer(field.id, opt.value)}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? "border-[#E98636] bg-[#FDF3E8] shadow-xs"
                      : "border-[#20252B]/10 bg-[#FAF8F4] hover:border-[#20252B]/30 hover:bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#20252B]">{opt.label}</span>
                    {opt.badge && (
                      <span className="rounded-full bg-[#20252B] px-2 py-0.5 text-[9.5px] font-bold text-[#F5D6B8]">
                        {opt.badge}
                      </span>
                    )}
                  </div>
                  {opt.description && (
                    <p className="mt-1 text-xs text-[#5A626C] leading-snug">{opt.description}</p>
                  )}
                  {hint && (
                    <div className="mt-2 text-xs font-extrabold text-[#A94D0E] tabular-nums">
                      {hint}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (field.type === "multi_choice") {
      const selected = Array.isArray(val) ? val.map(String) : [];
      return (
        <div key={field.id} className="space-y-2.5">
          <div>
            <div className="text-sm font-extrabold text-[#20252B]">{field.label}</div>
            {field.description && (
              <p className="mt-0.5 text-xs text-[#5A626C]">{field.description}</p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(field.options || []).map((opt) => {
              const checked = selected.includes(opt.value);
              const hint = priceHint(opt.price);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleMultiChoice(field.id, opt.value)}
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    checked
                      ? "border-[#1F4E4A] bg-[#EDF4F2] shadow-xs"
                      : "border-[#20252B]/10 bg-[#FAF8F4] hover:bg-white"
                  }`}
                >
                  <div>
                    <div className="text-sm font-extrabold text-[#20252B]">{opt.label}</div>
                    {opt.description && (
                      <p className="mt-0.5 text-xs text-[#5A626C]">{opt.description}</p>
                    )}
                    {hint && (
                      <div className="mt-1.5 text-xs font-extrabold text-[#A94D0E] tabular-nums">
                        +{hint}
                      </div>
                    )}
                  </div>
                  <div
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      checked
                        ? "border-[#1F4E4A] bg-[#1F4E4A] text-white"
                        : "border-[#B7AFA2] bg-white"
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (field.type === "number_slider") {
      const numVal = Number(val ?? field.min ?? 0);
      const min = field.min ?? 0;
      const max = field.max ?? 250;
      const stp = field.step ?? 1;
      return (
        <div
          key={field.id}
          className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-[#20252B]">{field.label}</div>
              {field.description && (
                <div className="text-xs text-[#5A626C]">{field.description}</div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={min}
                max={max}
                step={stp}
                value={numVal}
                onChange={(e) =>
                  setAnswer(field.id, Math.max(min, Math.min(max, Number(e.target.value) || 0)))
                }
                className="w-24 rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-right text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
              />
              {field.unit && <span className="text-xs font-bold text-[#5A626C]">{field.unit}</span>}
            </div>
          </div>
          <input
            type="range"
            min={min}
            max={max}
            step={stp}
            value={numVal}
            onChange={(e) => setAnswer(field.id, Number(e.target.value))}
            className="w-full accent-[#E98636] cursor-pointer"
          />
          {field.pricingMode === "per_unit" && (field.unitPrice || 0) > 0 && (
            <div className="flex justify-between text-xs text-[#5A626C] tabular-nums">
              <span>
                Stawka: {formatPln(field.unitPrice || 0)} / {field.unit || "szt."}
              </span>
              <span className="font-extrabold text-[#A94D0E]">
                {formatPln(numVal * (field.unitPrice || 0))} netto
              </span>
            </div>
          )}
        </div>
      );
    }

    if (field.type === "yes_no") {
      const checked = Boolean(val);
      return (
        <div
          key={field.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4"
        >
          <div>
            <div className="text-sm font-extrabold text-[#20252B]">{field.label}</div>
            {field.description && (
              <div className="mt-0.5 text-xs text-[#5A626C]">{field.description}</div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAnswer(field.id, true)}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold cursor-pointer ${
                checked
                  ? "bg-[#1F4E4A] text-white"
                  : "border border-[#D8D1C6] bg-white text-[#4E5866]"
              }`}
            >
              Tak
            </button>
            <button
              type="button"
              onClick={() => setAnswer(field.id, false)}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold cursor-pointer ${
                !checked
                  ? "bg-[#20252B] text-white"
                  : "border border-[#D8D1C6] bg-white text-[#4E5866]"
              }`}
            >
              Nie
            </button>
          </div>
        </div>
      );
    }

    if (field.type === "textarea") {
      return (
        <label key={field.id} className="block">
          <span className="text-sm font-extrabold text-[#20252B]">{field.label}</span>
          <textarea
            rows={3}
            value={String(val ?? "")}
            onChange={(e) => setAnswer(field.id, e.target.value)}
            placeholder={field.placeholder || ""}
            className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] p-3 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
          />
        </label>
      );
    }

    return (
      <label key={field.id} className="block">
        <span className="text-sm font-extrabold text-[#20252B]">{field.label}</span>
        <input
          type="text"
          value={String(val ?? "")}
          onChange={(e) => setAnswer(field.id, e.target.value)}
          placeholder={field.placeholder || ""}
          className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
        />
      </label>
    );
  };

  return (
    <div className="space-y-5">
      {/* TOP BAR (IDENTICAL STUDIO RHYTHM TO OFFER GENERATOR) */}
      <div className="rounded-3xl border border-[#20252B]/12 bg-white p-4 sm:p-5 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.16)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-[#20252B] sm:text-xl">
                {title || schema.branding.brandName}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/20 bg-[#EDF4F2] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1F4E4A]">
                <Lock className="h-3 w-3" />
                <span>Cennik chroniony (tylko Admin)</span>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#5A626C]">
              {schema.branding.brandName} · Nr oferty:{" "}
              <strong className="text-[#20252B] tabular-nums">{quoteNumber}</strong>
              {userEmail ? ` · ${userEmail}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStylePanelOpen((v) => !v)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-extrabold transition-colors cursor-pointer ${
                stylePanelOpen
                  ? "border-[#20252B] bg-[#20252B] text-white"
                  : "border-[#E98636] bg-[#FDF3E8] text-[#A94D0E] hover:bg-[#F9E3CA]"
              }`}
            >
              <Palette className={`h-3.5 w-3.5 ${stylePanelOpen ? "text-[#E98636]" : "text-[#A94D0E]"}`} />
              <span>{stylePanelOpen ? "Wroc do pytan" : "Styl, Pieczatka i Znak wodny"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStylePanelOpen(false);
                setViewMode((m) => (m === "pipeline" ? "all" : "pipeline"));
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
            >
              {viewMode === "pipeline" ? (
                <>
                  <LayoutList className="h-3.5 w-3.5 text-[#A94D0E]" />
                  <span>Cala lista</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#A94D0E]" />
                  <span>Krok po kroku</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-3 py-1 text-xs font-bold text-[#20252B] cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#1F4E4A]" />
              <span>Zapisane ({savedOffers.length})</span>
            </button>
            <button
              type="button"
              onClick={handleSaveOffer}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#DCE8E6] px-3 py-1 text-xs font-bold text-[#1F4E4A] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Zapisz</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#20252B] px-3 py-1 text-xs font-extrabold text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#E98636]" />
              <span>Nowa</span>
            </button>
          </div>
        </div>

        {toast && (
          <div className="mt-3 rounded-2xl border border-[#1F4E4A]/20 bg-[#EDF4F2] px-4 py-2 text-xs font-bold text-[#1F4E4A]">
            {toast}
          </div>
        )}

        {drawerOpen && (
          <div className="mt-3 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5 space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              Zapisane wyceny ({savedOffers.length})
            </div>
            {savedOffers.length === 0 ? (
              <p className="text-xs text-[#5A626C]">Brak zapisanych wycen dla tego konfiguratora.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {savedOffers.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAnswers(structuredClone(item.answers));
                        setManualItems(structuredClone(item.manualItems || []));
                        setQuoteNumber(item.quoteNumber);
                        setDrawerOpen(false);
                        flash(`Wczytano wycene ${item.quoteNumber}.`);
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="truncate font-extrabold text-[#20252B]">
                        {item.quoteNumber} - {item.clientName}
                      </div>
                      <div className="text-[11px] text-[#5A626C] tabular-nums">
                        {formatPln(item.totalGross)} brutto
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = savedOffers.filter((x) => x.id !== item.id);
                        setSavedOffers(next);
                        try {
                          localStorage.setItem(storageKey, JSON.stringify(next));
                        } catch {
                          /* ignore */
                        }
                      }}
                      className="p-1 text-[#9A2C22] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP PILLS */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[#20252B]/8 pt-3.5">
          {visibleSteps.map((s, idx) => {
            const active = !stylePanelOpen && viewMode === "pipeline" && idx === safeStepIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setStylePanelOpen(false);
                  setViewMode("pipeline");
                  setStepIdx(idx);
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#20252B] text-white"
                    : "border border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636]"
                }`}
              >
                {s.title}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFullPreviewOpen(true)}
            className="lg:hidden ml-auto inline-flex items-center gap-1 rounded-full bg-[#E98636] px-3.5 py-1 text-xs font-extrabold text-[#20252B] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Podglad A4 ({formatPln(offerSummary.totalGross)})</span>
          </button>
        </div>
      </div>

      {/* SPLIT-SCREEN WORKSPACE IDENTICAL TO GENERATOR OFERT: QUESTIONS / STYLE LEFT + LIVE A4 OFFER RIGHT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_460px] xl:grid-cols-[1fr_540px]">
        {/* LEFT COLUMN: INTERACTIVE QUESTIONS OR UNIFIED STYLE STUDIO + OPTIONAL MANUAL EXTRA ITEMS */}
        <div className="space-y-5">
          <div className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
            {stylePanelOpen ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                      Studio Wygladu Oferty A4
                    </div>
                    <h2 className="mt-0.5 text-lg font-extrabold text-[#20252B]">
                      Pieczatka, Znak Wodny, Podpis i Zapisane Style
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStylePanelOpen(false)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-1 text-xs font-bold text-[#20252B] hover:border-[#20252B] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Wroc do pytan</span>
                  </button>
                </div>
                <UnifiedOfferStylePanel
                  style={offerStyle}
                  onChangeStyle={setOfferStyle}
                  overrides={offerOverrides}
                  onChangeOverrides={setOfferOverrides}
                  previewData={offerData}
                  onResetToCompanyDefault={handleResetToCompanyStyle}
                  onNotify={flash}
                />
              </div>
            ) : viewMode === "all" ? (
              <div className="space-y-7">
                {visibleSteps.map((s) => (
                  <section
                    key={s.id}
                    className="space-y-4 border-b border-[#20252B]/8 pb-6 last:border-b-0"
                  >
                    <div>
                      <h2 className="text-base font-extrabold text-[#20252B]">{s.title}</h2>
                      {s.subtitle && <p className="text-xs text-[#5A626C]">{s.subtitle}</p>}
                    </div>
                    <div className="space-y-4">
                      {getVisibleFieldsForStep(s, answers).map(renderField)}
                    </div>
                  </section>
                ))}
              </div>
            ) : activeStep ? (
              <div className="space-y-5">
                <div className="border-b border-[#20252B]/8 pb-3">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                    Etap {safeStepIdx + 1} z {visibleSteps.length}
                  </div>
                  <h2 className="mt-0.5 text-lg font-extrabold text-[#20252B]">
                    {activeStep.title}
                  </h2>
                  {activeStep.subtitle && (
                    <p className="mt-1 text-xs text-[#5A626C]">{activeStep.subtitle}</p>
                  )}
                </div>

                <div className="space-y-4">
                  {getVisibleFieldsForStep(activeStep, answers).map(renderField)}
                </div>

                <div className="flex items-center justify-between border-t border-[#20252B]/8 pt-4">
                  <button
                    type="button"
                    disabled={safeStepIdx <= 0}
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-4 py-1.5 text-xs font-bold text-[#20252B] disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Wstecz</span>
                  </button>
                  {safeStepIdx < visibleSteps.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setStepIdx((i) => Math.min(visibleSteps.length - 1, i + 1))}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#20252B] px-5 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] cursor-pointer"
                    >
                      <span>Dalej</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() => void handleExportPdf()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#E98636] px-5 py-1.5 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{exporting === "pdf" ? "Generowanie..." : "Pobierz PDF A4"}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* OPTIONAL MANUAL EXTRA ITEMS IN THIS OFFER */}
          <div className="rounded-3xl border border-[#20252B]/10 bg-white shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setManualOpen((o) => !o)}
              className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[#FAF8F4] transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-extrabold text-[#20252B]">
                  + Dodaj recznie dodatkowa opcje / pozycje do tej oferty (opcjonalnie)
                </div>
                <div className="text-[11px] text-[#5A626C]">
                  Pozycje indywidualne pojawiaja sie natychmiast na podgladzie A4 po prawej ({manualItems.length})
                </div>
              </div>
              {manualOpen ? (
                <ChevronUp className="h-4 w-4 text-[#5A626C]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#5A626C]" />
              )}
            </button>

            {manualOpen && (
              <div className="border-t border-[#20252B]/8 bg-[#FAF8F4] p-4 space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    placeholder="Nazwa opcji (np. Montaz rolet)"
                    className="sm:col-span-5 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={manualDetails}
                    onChange={(e) => setManualDetails(e.target.value)}
                    placeholder="Opis (opcjonalnie)"
                    className="sm:col-span-7 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={manualQty}
                    onChange={(e) => setManualQty(e.target.value)}
                    placeholder="Ilosc"
                    className="sm:col-span-2 rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-2 text-xs font-bold tabular-nums"
                  />
                  <input
                    type="text"
                    value={manualUnit}
                    onChange={(e) => setManualUnit(e.target.value)}
                    placeholder="Jedn. (szt./m2)"
                    className="sm:col-span-2 rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={manualUnitPrice}
                    onChange={(e) => setManualUnitPrice(e.target.value)}
                    placeholder="Cena netto / jedn."
                    className="sm:col-span-4 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs font-extrabold tabular-nums"
                  />
                  <select
                    value={manualVat}
                    onChange={(e) => setManualVat(Number(e.target.value) === 0.08 ? 0.08 : 0.23)}
                    className="sm:col-span-2 rounded-xl border border-[#D8D1C6] bg-white px-2 py-2 text-xs font-bold"
                  >
                    <option value={0.23}>VAT 23%</option>
                    <option value={0.08}>VAT 8%</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddManualItem}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-[#20252B] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#313840] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#E98636]" />
                    <span>Dodaj</span>
                  </button>
                </div>

                {manualItems.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#20252B]/8">
                    {manualItems.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#20252B]">{it.label}</span>
                          {it.details && <span className="text-[#5A626C]"> - {it.details}</span>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold text-[#A94D0E] tabular-nums">
                            {formatPln(it.netPrice)} netto
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setManualItems((prev) => prev.filter((x) => x.id !== it.id))
                            }
                            className="p-1 text-[#9A2C22] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* OFFER METADATA & BOUNDED ADVISOR DISCOUNT */}
          <div className="rounded-3xl border border-[#20252B]/10 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">Numer oferty</span>
                <input
                  type="text"
                  value={quoteNumber}
                  onChange={(e) => setQuoteNumber(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-extrabold tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">Data wystawienia</span>
                <input
                  type="date"
                  value={quoteDate}
                  onChange={(e) => setQuoteDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">Tryb cen na PDF</span>
                <select
                  value={pricingView}
                  onChange={(e) =>
                    setPricingView(e.target.value === "tylko_suma" ? "tylko_suma" : "pelny")
                  }
                  className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold"
                >
                  <option value="pelny">Pelny kosztorys (ceny + VAT)</option>
                  <option value="tylko_suma">Tylko zakres i suma koncowa</option>
                </select>
              </label>
            </div>

            {schema.maxAdvisorDiscountPercent > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E98636]/30 bg-[#FDF3E8]/60 px-3.5 py-2.5 text-xs">
                <span className="font-bold text-[#8E3F0A]">
                  Rabat doradcy (limit Admina: maks. {schema.maxAdvisorDiscountPercent}%):
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={schema.maxAdvisorDiscountPercent}
                    step={1}
                    value={advisorDiscountPercent}
                    onChange={(e) => setAdvisorDiscountPercent(Number(e.target.value))}
                    className="w-28 accent-[#E98636]"
                  />
                  <span className="w-10 text-right font-extrabold text-[#20252B] tabular-nums">
                    -{advisorDiscountPercent}%
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT STICKY COLUMN: LIVE SCALED A4 OFFER PREVIEW (CANONICAL OfferPreviewA4) */}
        <aside className="hidden lg:block lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar lg:pr-1.5 pb-6">
          <DocumentPreviewPanel
            title={offerData.clientName || quoteNumber}
            subtitle={`Podglad A4 na zywo · ${quoteNumber}`}
            onExpand={() => setFullPreviewOpen(true)}
            expandLabel="Powieksz A4"
            headerControls={
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleExportPdf()}
                  className="flex-1 inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-3 py-1.5 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{exporting === "pdf" ? "Generowanie..." : "Pobierz PDF A4"}</span>
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleExportJpg()}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#20252B] disabled:opacity-50 cursor-pointer"
                >
                  <FileImage className="h-3.5 w-3.5 text-[#1F4E4A]" />
                  <span>JPG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStylePanelOpen((v) => !v)}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    stylePanelOpen
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#E98636]/50 bg-[#FDF3E8] text-[#A94D0E]"
                  }`}
                  title="Pieczatka, znak wodny, podpis i zapisane style"
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span>Styl</span>
                </button>
              </div>
            }
            metrics={[
              { label: "Netto", value: formatPln(offerSummary.totalNet) },
              { label: "Podatek VAT", value: formatPln(offerSummary.totalVat) },
              { label: "Brutto", value: formatPln(offerSummary.totalGross), highlight: true },
            ]}
          >
            <ScaledA4Canvas
  pageBreakMode={offerStyle.pageBreakMode ?? "single"}
  onPageBreakModeChange={(mode) => setOfferStyle((prev) => ({ ...prev, pageBreakMode: mode }))}
>
              <OfferPreviewA4 data={offerData} style={offerStyle} />
            </ScaledA4Canvas>
          </DocumentPreviewPanel>
        </aside>
      </div>

      {/* FULLSCREEN A4 MODAL (DESKTOP EXPAND & MOBILE PREVIEW) */}
      {fullPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Podglad oferty A4"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#20252B]/70 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setFullPreviewOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#20252B]/15 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/10 bg-[#FAF8F4] px-5 py-3.5">
              <div className="text-sm font-extrabold text-[#20252B]">
                Podglad gotowej oferty A4 - {quoteNumber}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleExportJpg()}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#D8D1C6] bg-white px-3.5 py-1 text-xs font-bold text-[#20252B] cursor-pointer"
                >
                  <FileImage className="h-3.5 w-3.5 text-[#1F4E4A]" />
                  <span>JPG A4</span>
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => void handleExportPdf()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#E98636] px-4 py-1 text-xs font-extrabold text-[#20252B] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{exporting === "pdf" ? "Generowanie..." : "Pobierz PDF A4"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullPreviewOpen(false)}
                  aria-label="Zamknij podglad"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#D8D1C6] bg-white text-[#4E5866] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#ECE7DF] p-4">
              <div className="mx-auto w-[794px]">
                <OfferPreviewA4 data={offerData} style={offerStyle} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OFFSCREEN UNSCALED 794px EXPORT TARGET */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0"
      >
        <OfferPreviewA4 ref={offerExportRef} data={offerData} style={offerStyle} />
      </div>
    </div>
  );
}
