"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bath,
  Check,
  Download,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  Flame,
  FolderOpen,
  Home,
  Layers,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Truck,
  Upload,
  User,
  X,
} from "lucide-react";
import {
  calculateModelPreviewPrices,
  calculateNorvilCost,
  createInitialNorvilConfig,
  formatPln,
  getFoundationTotalArea,
  getRecommendedTrucks,
  sanitizeNorvilPricingRates,
} from "@/lib/norvil/norvilEngine";
import type {
  ArchitectPackage,
  BathroomPackage,
  ConstructionStandard,
  FireplaceOption,
  FoundationType,
  FurniturePackage,
  InsulationType,
  NorvilBootstrapPayload,
  NorvilConfigurationState,
  NorvilPricingRates,
  NorvilSavedQuote,
  RoofOption,
  StoreyType,
  TransportType,
} from "@/lib/norvil/norvilTypes";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import {
  listPrivateConfigurators,
  NORVIL_CONFIGURATOR_DOC_ID,
  savePrivateConfigurator,
} from "@/lib/adminConfig";
import { DocumentPreviewPanel } from "@/components/documents/DocumentPreviewPanel";
import { ScaledA4Canvas } from "@/components/documents/ScaledA4Canvas";
import { OfferPreviewA4 } from "@/components/OfferPreviewA4";
import { UnifiedOfferStylePanel } from "@/components/UnifiedOfferStylePanel";
import { computeOfferSummary } from "@/lib/offerMath";
import {
  mergeConfiguratorOfferStyle,
  norvilToOfferData,
  sanitizeOfferOverrides,
  sanitizeOfferStyleForStorage,
  saveConfiguratorOfferToDeskHistory,
  type ConfiguratorOfferOverrides,
} from "@/lib/configuratorOfferAdapter";
import type { OfferStyle } from "@/types/offer";
import { NorvilPricingModal } from "./NorvilPricingModal";

const STORAGE_KEY_NORVIL_QUOTES = "calcupdf_norvil_saved_quotes_v1";
const STORAGE_KEY_NORVIL_DRAFT = "calcupdf_norvil_active_draft_v1";
const STORAGE_KEY_NORVIL_USER_STYLE = "calcupdf_norvil_user_style_v1";

const STEPS = [
  { id: 1, short: "1. Inwestor", title: "Dane Inwestora i oferty", icon: User },
  { id: 2, short: "2. Metraz", title: "Metraz, model i konstrukcja", icon: Home },
  { id: 3, short: "3. Projekt", title: "Projekt i formalnosci", icon: FileText },
  { id: 4, short: "4. Ogrzewanie", title: "Ogrzewanie i klimatyzacja", icon: Flame },
  { id: 5, short: "5. Fundament", title: "Posadowienie i fundament", icon: Layers },
  { id: 6, short: "6. Lazienka", title: "Wykonczenie lazienki", icon: Bath },
  { id: 7, short: "7. Tarasy", title: "Tarasy drewniane", icon: Sun },
  { id: 8, short: "8. Transport", title: "Transport i logistyka", icon: Truck },
  { id: 9, short: "9. Dodatki", title: "Opcje dodatkowe i rabaty", icon: Sparkles },
  { id: 10, short: "10. PDF i VAT", title: "Podsumowanie, VAT i eksport PDF", icon: Download },
] as const;

interface NorvilConfiguratorStudioProps {
  bootstrap: NorvilBootstrapPayload;
}

export function NorvilConfiguratorStudio({ bootstrap }: NorvilConfiguratorStudioProps) {
  const canEditPricing = Boolean(bootstrap.canEditPricing);
  const [step, setStep] = useState<number>(1);
  // Official pricing always comes from server/Firestore; advisors cannot override unit prices locally
  const [rates, setRates] = useState<NorvilPricingRates>(() =>
    structuredClone(bootstrap.defaultPricingRates)
  );

  const [config, setConfig] = useState<NorvilConfigurationState>(() => {
    const initial = createInitialNorvilConfig(bootstrap.defaultItemVatRates);
    try {
      const raw = localStorage.getItem(STORAGE_KEY_NORVIL_DRAFT);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<NorvilConfigurationState>;
        if (parsed && typeof parsed === "object") {
          return {
            ...initial,
            ...parsed,
            itemVatRates: {
              ...bootstrap.defaultItemVatRates,
              ...(parsed.itemVatRates || {}),
            },
            hiddenItemPriceIds: Array.isArray(parsed.hiddenItemPriceIds)
              ? parsed.hiddenItemPriceIds
              : [],
            excludedItemIds: Array.isArray(parsed.excludedItemIds)
              ? parsed.excludedItemIds
              : [],
            customPdfItems: Array.isArray(parsed.customPdfItems) ? parsed.customPdfItems : [],
            customAgreements: Array.isArray(parsed.customAgreements)
              ? parsed.customAgreements
              : [],
          };
        }
      }
    } catch {
      /* ignore */
    }
    return initial;
  });

  const [savedQuotes, setSavedQuotes] = useState<NorvilSavedQuote[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_NORVIL_QUOTES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as NorvilSavedQuote[];
      }
    } catch {
      /* ignore */
    }
    return [];
  });

  const [pricingOpen, setPricingOpen] = useState(false);
  const [stylePanelOpen, setStylePanelOpen] = useState(false);
  const [savingCompanyStyle, setSavingCompanyStyle] = useState(false);
  const [quotesDrawerOpen, setQuotesDrawerOpen] = useState(false);
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);

  const companyDefaultStyle = useMemo<OfferStyle>(
    () =>
      mergeConfiguratorOfferStyle({
        companyStyle: bootstrap.offerStyle,
        legacyDesign: bootstrap.offerDesign,
        fallbackLogoUrl: bootstrap.logoDataUrl,
        defaultWatermarkText: "NORVIL",
      }),
    [bootstrap.offerStyle, bootstrap.offerDesign, bootstrap.logoDataUrl]
  );

  const companyDefaultOverrides = useMemo<ConfiguratorOfferOverrides>(
    () => sanitizeOfferOverrides(bootstrap.offerOverrides),
    [bootstrap.offerOverrides]
  );

  const [offerStyle, setOfferStyle] = useState<OfferStyle>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_NORVIL_USER_STYLE);
      if (raw) {
        const parsed = JSON.parse(raw) as { style?: Partial<OfferStyle> };
        if (parsed?.style) {
          return mergeConfiguratorOfferStyle({
            companyStyle: bootstrap.offerStyle,
            legacyDesign: bootstrap.offerDesign,
            userStyle: parsed.style,
            fallbackLogoUrl: bootstrap.logoDataUrl,
            defaultWatermarkText: "NORVIL",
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
      const raw = localStorage.getItem(STORAGE_KEY_NORVIL_USER_STYLE);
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

  // Manual custom item draft fields (Step 9)
  const [manualLabel, setManualLabel] = useState("");
  const [manualDetails, setManualDetails] = useState("");
  const [manualNet, setManualNet] = useState("");
  const [manualVat, setManualVat] = useState<0.08 | 0.23>(0.23);

  // Custom agreement draft (Step 9)
  const [agreementDraft, setAgreementDraft] = useState("");

  const offerDocRef = useRef<HTMLDivElement | null>(null);

  // Auto-save active draft locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_NORVIL_DRAFT, JSON.stringify(config));
    } catch {
      /* ignore quota errors */
    }
  }, [config]);

  // Auto-save user's personal offer style (stamp, watermark, signature, colors, overrides) locally
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_NORVIL_USER_STYLE,
        JSON.stringify({ style: offerStyle, overrides: offerOverrides })
      );
    } catch {
      /* ignore quota errors */
    }
  }, [offerStyle, offerOverrides]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const updateConfig = (patch: Partial<NorvilConfigurationState>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const result = useMemo(
    () => calculateNorvilCost(config, rates, bootstrap.defaultItemVatRates),
    [config, rates, bootstrap.defaultItemVatRates]
  );

  const offerData = useMemo(
    () =>
      norvilToOfferData({
        config,
        result,
        companyData: bootstrap.companyData,
        legacyDesign: bootstrap.offerDesign,
        overrides: offerOverrides,
      }),
    [config, result, bootstrap.companyData, bootstrap.offerDesign, offerOverrides]
  );

  const offerSummary = useMemo(() => computeOfferSummary(offerData), [offerData]);

  const handleResetToCompanyStyle = () => {
    setOfferStyle(companyDefaultStyle);
    setOfferOverrides(companyDefaultOverrides);
    try {
      localStorage.removeItem(STORAGE_KEY_NORVIL_USER_STYLE);
    } catch {
      /* ignore */
    }
    showToast("Przywrocono domyslny styl firmowy NORVIL.");
  };

  const handleSaveCompanyOfferStyle = async () => {
    if (!canEditPricing) return;
    setSavingCompanyStyle(true);
    try {
      const existing = (await listPrivateConfigurators()).find(
        (c) => c.id === NORVIL_CONFIGURATOR_DOC_ID
      );
      await savePrivateConfigurator({
        id: NORVIL_CONFIGURATOR_DOC_ID,
        slug: NORVIL_CONFIGURATOR_DOC_ID,
        title: existing?.title || "NORVIL Domy Modulowe",
        clientCompany: existing?.clientCompany || "NORVIL DOMY MODULOWE",
        engine: "norvil",
        category: "domy",
        moduleScope: "all",
        allowedEmails:
          existing && existing.allowedEmails.length > 0
            ? existing.allowedEmails
            : ["norvil.ndm.pl@gmail.com"],
        active: existing ? existing.active : true,
        notes:
          existing?.notes ||
          "Zamkniety konfigurator domow modulowych NORVIL. Edycja cennika wylacznie dla Administratora.",
        norvilRatesOverride: existing?.norvilRatesOverride || rates,
        norvilDesignOverride: existing?.norvilDesignOverride,
        norvilOfferStyle: sanitizeOfferStyleForStorage(offerStyle),
        norvilOfferOverrides: sanitizeOfferOverrides(offerOverrides),
        createdAt: existing?.createdAt,
      });
      showToast("Zapisano staly styl oferty NORVIL w chmurze dla wszystkich doradcow.");
    } catch {
      showToast("Nie udalo sie zapisac stylu firmowego w Firestore.");
    } finally {
      setSavingCompanyStyle(false);
    }
  };

  const foundationInfo = useMemo(() => getFoundationTotalArea(config), [config]);

  const handleSelectModel = (area: number, trucks: number) => {
    setConfig((prev) => ({
      ...prev,
      houseArea: area,
      underfloorHeatingArea: prev.underfloorHeatingEnabled ? area : prev.underfloorHeatingArea,
      transportTrucksCount: trucks,
    }));
  };

  const handleSaveRates = async (nextRates: NorvilPricingRates) => {
    if (!canEditPricing) return;
    const clean = sanitizeNorvilPricingRates(nextRates, bootstrap.defaultPricingRates);
    setRates(clean);
    try {
      const existing = (await listPrivateConfigurators()).find(
        (c) => c.id === NORVIL_CONFIGURATOR_DOC_ID
      );
      await savePrivateConfigurator({
        id: NORVIL_CONFIGURATOR_DOC_ID,
        slug: NORVIL_CONFIGURATOR_DOC_ID,
        title: existing?.title || "NORVIL Domy Modulowe",
        clientCompany: existing?.clientCompany || "NORVIL DOMY MODULOWE",
        engine: "norvil",
        category: "domy",
        moduleScope: "all",
        allowedEmails:
          existing && existing.allowedEmails.length > 0
            ? existing.allowedEmails
            : ["norvil.ndm.pl@gmail.com"],
        active: existing ? existing.active : true,
        notes:
          existing?.notes ||
          "Zamkniety konfigurator domow modulowych NORVIL. Edycja cennika wylacznie dla Administratora.",
        norvilRatesOverride: clean,
        norvilDesignOverride: existing?.norvilDesignOverride,
        norvilOfferStyle: existing?.norvilOfferStyle,
        norvilOfferOverrides: existing?.norvilOfferOverrides,
        createdAt: existing?.createdAt,
      });
      showToast("Zapisano oficjalny cennik NORVIL w chmurze (widoczny dla doradcow).");
    } catch {
      showToast("Zaktualizowano cennik w podgladzie (sprawdz polaczenie Firestore).");
    }
  };

  const handleResetRates = () => {
    if (!canEditPricing) return;
    const fresh = structuredClone(bootstrap.defaultPricingRates);
    void handleSaveRates(fresh);
  };

  const handleSaveQuote = () => {
    const entry: NorvilSavedQuote = {
      id: `norvil-${Date.now()}`,
      savedAt: new Date().toISOString(),
      quoteNumber: config.quoteNumber || "NOR-2026",
      clientName: config.clientName.trim() || "Klient Indywidualny",
      houseArea: config.houseArea,
      totalGross: offerSummary.totalGross,
      config: structuredClone(config),
    };
    const next = [entry, ...savedQuotes.filter((q) => q.quoteNumber !== entry.quoteNumber)].slice(
      0,
      30
    );
    setSavedQuotes(next);
    try {
      localStorage.setItem(STORAGE_KEY_NORVIL_QUOTES, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    saveConfiguratorOfferToDeskHistory({
      data: offerData,
      style: offerStyle,
      customName: `NORVIL ${config.houseArea} m2 - ${entry.clientName}`,
    });
    showToast(`Zapisano oferte ${entry.quoteNumber} (widoczna tez w Moim Biurku).`);
  };

  const handleDeleteQuote = (id: string) => {
    const next = savedQuotes.filter((q) => q.id !== id);
    setSavedQuotes(next);
    try {
      localStorage.setItem(STORAGE_KEY_NORVIL_QUOTES, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const handleNewQuote = () => {
    const fresh = createInitialNorvilConfig(bootstrap.defaultItemVatRates);
    setConfig(fresh);
    setStep(1);
    showToast(`Rozpoczeto nowa wycene ${fresh.quoteNumber}.`);
  };

  const handleSketchUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      showToast("Plik szkicu jest za duzy (maks. 3 MB).");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateConfig({
        uploadedSketchUrl: String(reader.result || ""),
        uploadedSketchName: file.name,
      });
      showToast("Zalaczono szkic 2D do oferty.");
    };
    reader.readAsDataURL(file);
  };

  const handleAddManualItem = () => {
    const net = Number(manualNet);
    if (!manualLabel.trim() || !Number.isFinite(net) || net === 0) {
      showToast("Podaj nazwe oraz kwote netto pozycji.");
      return;
    }
    const newItem = {
      id: `custom_item_${Date.now()}`,
      label: manualLabel.trim(),
      details: manualDetails.trim(),
      netPrice: net,
      vatRate: manualVat,
    };
    updateConfig({
      customPdfItems: [...config.customPdfItems, newItem],
    });
    setManualLabel("");
    setManualDetails("");
    setManualNet("");
    showToast("Dodano pozycje indywidualna do kosztorysu.");
  };

  const handleToggleItemVat = (itemId: string, currentRate: number) => {
    const nextRate = Math.abs(currentRate - 0.08) < 0.01 ? 0.23 : 0.08;
    updateConfig({
      itemVatRates: {
        ...config.itemVatRates,
        [itemId]: nextRate,
      },
    });
  };

  const handleToggleHidePrice = (itemId: string) => {
    const set = new Set(config.hiddenItemPriceIds);
    if (set.has(itemId)) set.delete(itemId);
    else set.add(itemId);
    updateConfig({ hiddenItemPriceIds: Array.from(set) });
  };

  const handleToggleExcludeItem = (itemId: string) => {
    const set = new Set(config.excludedItemIds);
    if (set.has(itemId)) set.delete(itemId);
    else set.add(itemId);
    updateConfig({ excludedItemIds: Array.from(set) });
  };

  const buildExportFilename = () => {
    const clientSlug = (config.clientName.trim() || "Klient")
      .replace(/\s+/g, "_")
      .slice(0, 32);
    const num = (config.quoteNumber || "NOR-2026").replace(/[^\w-]+/g, "-");
    return `Kosztorys_NORVIL_${config.houseArea}m2_${clientSlug}_${num}`;
  };

  const handleExportPdf = async () => {
    if (!offerDocRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(offerDocRef.current, buildExportFilename());
      handleSaveQuote();
      showToast("Wygenerowano plik PDF A4 NORVIL.");
    } catch {
      showToast("Nie udalo sie wygenerowac pliku PDF. Sprobuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJpg = async () => {
    if (!offerDocRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(offerDocRef.current, buildExportFilename());
      showToast("Pobrano podglad JPG A4 NORVIL.");
    } catch {
      showToast("Nie udalo sie wygenerowac pliku JPG.");
    } finally {
      setExporting(null);
    }
  };

  const activeStepMeta = STEPS[step - 1] ?? STEPS[0];

  return (
    <div className="space-y-5">
      {/* EXECUTIVE NORVIL TOP BAR */}
      <div className="rounded-3xl border border-[#20252B]/12 bg-white p-4 sm:p-5 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.16)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {bootstrap.logoDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={bootstrap.logoDataUrl}
                alt="NORVIL"
                className="h-12 w-auto shrink-0 object-contain rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-1.5"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-lg font-black text-[#E98636]">
                N
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-[#20252B] sm:text-xl">
                  {bootstrap.companyData.brandName}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE8E6] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#1F4E4A]">
                  <ShieldCheck className="h-3 w-3" />
                  <span>
                    {bootstrap.role === "norvil_company"
                      ? "Dedykowany dostep NORVIL"
                      : "Podglad Administratora"}
                  </span>
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[#5A626C]">
                {bootstrap.companyData.showroomAddress} · Nr oferty:{" "}
                <strong className="text-[#20252B] tabular-nums">{config.quoteNumber}</strong> ·{" "}
                {bootstrap.userEmail}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStylePanelOpen((v) => !v)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                stylePanelOpen
                  ? "border-[#20252B] bg-[#20252B] text-white"
                  : "border-[#E98636] bg-[#FDF3E8] text-[#A94D0E] hover:bg-[#F9E3CA]"
              }`}
            >
              <Palette className={`h-3.5 w-3.5 ${stylePanelOpen ? "text-[#E98636]" : "text-[#A94D0E]"}`} />
              <span>{stylePanelOpen ? "Wroc do pytan" : "Styl, Pieczatka i Znak wodny"}</span>
            </button>
            {canEditPricing ? (
              <button
                type="button"
                onClick={() => setPricingOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#20252B] hover:border-[#E98636] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#A94D0E]" />
                <span>Edytuj Cennik (Admin)</span>
              </button>
            ) : (
              <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#20252B]/12 bg-[#FAF8F4] px-3 py-1.5 text-[11px] font-bold text-[#5A626C]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#1F4E4A]" />
                <span>Cennik zatwierdzony przez Admina</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setQuotesDrawerOpen((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-3.5 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#20252B] transition-colors cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#1F4E4A]" />
              <span>Zapisane ({savedQuotes.length})</span>
            </button>
            <button
              type="button"
              onClick={handleSaveQuote}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#1F4E4A]/25 bg-[#DCE8E6] px-3.5 py-1.5 text-xs font-bold text-[#1F4E4A] hover:bg-[#CDE0DD] transition-colors cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Zapisz oferte</span>
            </button>
            <button
              type="button"
              onClick={handleNewQuote}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#20252B] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#E98636]" />
              <span>Nowa wycena</span>
            </button>
          </div>
        </div>

        {/* Toast banner */}
        {toast && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/70 px-4 py-2 text-xs font-bold text-[#1F4E4A]">
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" />
              {toast}
            </span>
            <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Saved quotes drawer */}
        {quotesDrawerOpen && (
          <div className="mt-4 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
                Zapisane oferty NORVIL (lokalnie)
              </span>
              <button
                type="button"
                onClick={() => setQuotesDrawerOpen(false)}
                className="text-xs font-bold text-[#5A626C] hover:text-[#20252B] cursor-pointer"
              >
                Zamknij
              </button>
            </div>
            {savedQuotes.length === 0 ? (
              <p className="text-xs text-[#5A626C]">
                Brak zapisanych ofert. Kliknij &quot;Zapisz oferte&quot; lub wygeneruj PDF, aby dodac ja tutaj.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {savedQuotes.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setConfig(structuredClone(q.config));
                        setQuotesDrawerOpen(false);
                        showToast(`Wczytano oferte ${q.quoteNumber}.`);
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="truncate text-xs font-extrabold text-[#20252B]">
                        {q.quoteNumber} - {q.clientName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5A626C] tabular-nums">
                        {q.houseArea} m2 · {formatPln(q.totalGross)} brutto
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuote(q.id)}
                      aria-label={`Usun oferte ${q.quoteNumber}`}
                      className="rounded-lg p-1.5 text-[#7A838E] hover:bg-[#FBEAE8] hover:text-[#9A2C22] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 10-STEP PILL NAVIGATION */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[#20252B]/8 pt-4">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = !stylePanelOpen && step === s.id;
            const passed = !stylePanelOpen && step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setStylePanelOpen(false);
                  setStep(s.id);
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#20252B] text-white shadow-xs"
                    : passed
                      ? "border border-[#1F4E4A]/20 bg-[#EDF4F2] text-[#1F4E4A] hover:border-[#1F4E4A]"
                      : "border border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{s.short}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFullPreviewOpen(true)}
            className="lg:hidden ml-auto inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#E98636] px-3.5 py-1 text-xs font-extrabold text-[#20252B] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Podglad A4 ({formatPln(offerSummary.totalGross)})</span>
          </button>
        </div>
      </div>

      {/* SPLIT-SCREEN WORKSPACE IDENTICAL TO GENERATOR OFERT: QUESTIONS / STYLE LEFT + LIVE A4 OFFER RIGHT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_460px] xl:grid-cols-[1fr_540px]">
        {/* LEFT: ACTIVE STEP PANEL OR UNIFIED OFFER STYLE & BRANDING STUDIO */}
        <div className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
          {stylePanelOpen ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3.5">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#A94D0E]">
                    Studio Wygladu Oferty A4
                  </div>
                  <h2 className="mt-0.5 text-lg font-extrabold text-[#20252B] sm:text-xl">
                    Pieczatka, Znak Wodny, Podpis i Zapisane Style
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStylePanelOpen(false)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#20252B] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Wroc do kroku {step}</span>
                </button>
              </div>
              <UnifiedOfferStylePanel
                style={offerStyle}
                onChangeStyle={setOfferStyle}
                overrides={offerOverrides}
                onChangeOverrides={setOfferOverrides}
                previewData={offerData}
                onResetToCompanyDefault={handleResetToCompanyStyle}
                onSaveAsCompanyDefault={canEditPricing ? handleSaveCompanyOfferStyle : undefined}
                savingCompanyDefault={savingCompanyStyle}
                onNotify={showToast}
              />
            </div>
          ) : (
            <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3.5">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#A94D0E]">
                Krok {step} z {STEPS.length}
              </div>
              <h2 className="mt-0.5 text-lg font-extrabold text-[#20252B] sm:text-xl">
                {activeStepMeta.title}
              </h2>
            </div>
            <div className="text-xs font-bold text-[#5A626C] tabular-nums">
              Metraz: <span className="text-[#20252B]">{config.houseArea} m2</span>
            </div>
          </div>

          {/* STEP 1: INVESTOR */}
          {step === 1 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold text-[#20252B]">Imie i nazwisko / Firma Inwestora</span>
                <input
                  type="text"
                  value={config.clientName}
                  onChange={(e) => updateConfig({ clientName: e.target.value })}
                  placeholder="np. Jan Kowalski"
                  className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#20252B]">Telefon kontaktowy</span>
                <input
                  type="tel"
                  value={config.clientPhone}
                  onChange={(e) => updateConfig({ clientPhone: e.target.value })}
                  placeholder="+48 600 000 000"
                  className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#20252B]">E-mail Inwestora</span>
                <input
                  type="email"
                  value={config.clientEmail}
                  onChange={(e) => updateConfig({ clientEmail: e.target.value })}
                  placeholder="klient@firma.pl"
                  className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#20252B]">Lokalizacja inwestycji (miejscowosc)</span>
                <input
                  type="text"
                  value={config.clientLocation}
                  onChange={(e) => updateConfig({ clientLocation: e.target.value })}
                  placeholder="np. Piaseczno / mazowieckie"
                  className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-[#20252B]">Numer kosztorysu / oferty</span>
                <input
                  type="text"
                  value={config.quoteNumber}
                  onChange={(e) => updateConfig({ quoteNumber: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-[#20252B]">Data oferty</span>
                  <input
                    type="date"
                    value={config.quoteDate}
                    onChange={(e) => updateConfig({ quoteDate: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2.5 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-[#20252B]">Waznosc (dni)</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={config.offerValidityDays}
                    onChange={(e) =>
                      updateConfig({ offerValidityDays: Math.max(1, Number(e.target.value) || 30) })
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 2: METRAZ I KONSTRUKCJA */}
          {step === 2 && (
            <div className="space-y-5">
              {/* 8 NORVIL House Models */}
              <div>
                <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#5A626C]">
                  Gotowe modele NORVIL (1-klik)
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {bootstrap.houseModels.map((m) => {
                    const selected = config.houseArea === m.area;
                    const preview = calculateModelPreviewPrices(m, rates);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectModel(m.area, m.recommendedTrucks)}
                        className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                          selected
                            ? "border-[#E98636] bg-[#FDF3E8] shadow-xs"
                            : "border-[#20252B]/10 bg-[#FAF8F4] hover:border-[#20252B]/30 hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-[#20252B]">{m.name}</span>
                          {m.badge && (
                            <span className="rounded-full bg-[#20252B] px-2 py-0.5 text-[9.5px] font-bold text-[#F5D6B8]">
                              {m.badge}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-[#5A626C]">
                          {m.dimensions} · PUM {m.usableAreaPUM} m2
                        </div>
                        <div className="mt-1.5 text-xs font-extrabold text-[#A94D0E] tabular-nums">
                          od {formatPln(preview.podKluczNet)} netto
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Area slider + exact numeric input */}
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#20252B]">
                    Powierzchnia zabudowy (0 - 250 m2)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={250}
                      value={config.houseArea}
                      onChange={(e) => {
                        const area = Math.max(0, Math.min(250, Number(e.target.value) || 0));
                        setConfig((prev) => ({
                          ...prev,
                          houseArea: area,
                          underfloorHeatingArea: prev.underfloorHeatingEnabled
                            ? area
                            : prev.underfloorHeatingArea,
                          transportTrucksCount: getRecommendedTrucks(area),
                        }));
                      }}
                      className="w-24 rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-right text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                    />
                    <span className="text-xs font-bold text-[#5A626C]">m2</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={250}
                  step={1}
                  value={config.houseArea}
                  onChange={(e) => {
                    const area = Number(e.target.value);
                    setConfig((prev) => ({
                      ...prev,
                      houseArea: area,
                      underfloorHeatingArea: prev.underfloorHeatingEnabled
                        ? area
                        : prev.underfloorHeatingArea,
                      transportTrucksCount: getRecommendedTrucks(area),
                    }));
                  }}
                  className="mt-3 w-full accent-[#E98636] cursor-pointer"
                />
              </div>

              {/* Standard + Insulation + Storey */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-[#20252B]">Standard wykonczenia</div>
                  {(
                    [
                      {
                        id: "pod_klucz",
                        label: "Pod Klucz (NORVIL)",
                        sub: `${rates.baseM2Price.pod_klucz} zl/m2 netto`,
                      },
                      {
                        id: "deweloperski",
                        label: "Deweloperski",
                        sub: `${rates.baseM2Price.deweloperski} zl/m2 netto`,
                      },
                    ] as Array<{ id: ConstructionStandard; label: string; sub: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateConfig({ constructionStandard: opt.id })}
                      className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        config.constructionStandard === opt.id
                          ? "border-[#E98636] bg-[#FDF3E8]"
                          : "border-[#D8D1C6] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="text-xs font-extrabold text-[#20252B]">{opt.label}</div>
                      <div className="text-[11px] font-semibold text-[#A94D0E] tabular-nums">
                        {opt.sub}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-[#20252B]">Izolacja termiczna</div>
                  {(
                    [
                      {
                        id: "wt2021",
                        label: "Caloroczny WT2021",
                        sub: "Standard bazowy",
                      },
                      {
                        id: "rekreacyjny",
                        label: "Rekreacyjny",
                        sub: `${rates.insulationM2Diff.rekreacyjny} zl/m2`,
                      },
                    ] as Array<{ id: InsulationType; label: string; sub: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateConfig({ insulationType: opt.id })}
                      className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        config.insulationType === opt.id
                          ? "border-[#E98636] bg-[#FDF3E8]"
                          : "border-[#D8D1C6] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="text-xs font-extrabold text-[#20252B]">{opt.label}</div>
                      <div className="text-[11px] font-semibold text-[#5A626C] tabular-nums">
                        {opt.sub}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-[#20252B]">Uklad kondygnacji</div>
                  {(
                    [
                      { id: "parter", label: "Parter", mult: rates.storeyMultiplier.parter },
                      {
                        id: "poddasze",
                        label: "Poddasze uzytkowe",
                        mult: rates.storeyMultiplier.poddasze,
                      },
                      { id: "pietro", label: "Pietro", mult: rates.storeyMultiplier.pietro },
                    ] as Array<{ id: StoreyType; label: string; mult: number }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateConfig({ storeyType: opt.id })}
                      className={`w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        config.storeyType === opt.id
                          ? "border-[#E98636] bg-[#FDF3E8]"
                          : "border-[#D8D1C6] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[#20252B]">{opt.label}</span>
                        <span className="text-[11px] font-bold text-[#A94D0E] tabular-nums">
                          x{opt.mult}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional 2D sketch upload */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[#D8D1C6] bg-[#FAF8F4] p-4">
                <div>
                  <div className="text-xs font-extrabold text-[#20252B]">
                    Opcjonalny szkic / rzut 2D (widoczny na PDF oferty)
                  </div>
                  <div className="text-[11px] text-[#5A626C]">
                    {config.uploadedSketchName
                      ? `Zalaczono: ${config.uploadedSketchName}`
                      : "PNG, JPG lub WebP (maks. 3 MB)"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#20252B]/15 bg-white px-3.5 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer">
                    <Upload className="h-3.5 w-3.5 text-[#A94D0E]" />
                    <span>Dodaj szkic</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSketchUpload}
                      className="hidden"
                    />
                  </label>
                  {config.uploadedSketchUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({ uploadedSketchUrl: null, uploadedSketchName: null })
                      }
                      className="inline-flex min-h-[36px] items-center rounded-full border border-[#9A2C22]/25 bg-[#FBEAE8] px-3 py-1.5 text-xs font-bold text-[#9A2C22] cursor-pointer"
                    >
                      Usun
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PROJEKT ARCHITEKTONICZNY */}
          {step === 3 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    id: "letniskowy",
                    title: "Projekt letniskowy do 70 m2",
                    desc: "Dokumentacja do zgloszenia budynku rekreacyjnego.",
                    price: rates.architect.letniskowy,
                  },
                  {
                    id: "mieszkalny_70",
                    title: "Projekt budowlany mieszkalny do 70 m2",
                    desc: "Projekt architektoniczno-budowlany i techniczny WT2021.",
                    price: rates.architect.mieszkalny_70,
                  },
                  {
                    id: "mieszkalny_120",
                    title: "Projekt mieszkalny 70-120 m2",
                    desc: "Pelny projekt wielobranzowy pod pozwolenie na budowe.",
                    price: rates.architect.mieszkalny_120,
                  },
                  {
                    id: "premium",
                    title: "Projekt indywidualny Premium + formalnosci",
                    desc: "Pelna obsluga formalna oraz adaptacja PZT.",
                    price: rates.architect.premium,
                  },
                  {
                    id: "wlasny",
                    title: "Wlasny projekt Inwestora",
                    desc: "Inwestor dostarcza wlasny zatwierdzony projekt.",
                    price: 0,
                  },
                ] as Array<{ id: ArchitectPackage; title: string; desc: string; price: number }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateConfig({ architectPackage: opt.id })}
                  className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    config.architectPackage === opt.id
                      ? "border-[#E98636] bg-[#FDF3E8] shadow-xs"
                      : "border-[#20252B]/10 bg-[#FAF8F4] hover:bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#20252B]">{opt.title}</span>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#A94D0E] tabular-nums border border-[#20252B]/10">
                      {opt.price > 0 ? `${formatPln(opt.price)} netto` : "0 zl"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#5A626C]">{opt.desc}</p>
                </button>
              ))}
            </div>
          )}

          {/* STEP 4: OGRZEWANIE I KLIMATYZACJA */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                  <div className="text-sm font-extrabold text-[#20252B]">
                    Grzejniki elektryczne WiFi
                  </div>
                  <div className="text-xs text-[#5A626C]">
                    {formatPln(rates.radiatorUnit)} netto / szt.
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({ radiatorsCount: Math.max(0, config.radiatorsCount - 1) })
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8D1C6] bg-white text-[#20252B] cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-10 text-center text-base font-extrabold text-[#20252B] tabular-nums">
                      {config.radiatorsCount}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({ radiatorsCount: Math.min(30, config.radiatorsCount + 1) })
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#20252B] text-white cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <span className="ml-auto text-xs font-extrabold text-[#A94D0E] tabular-nums">
                      {formatPln(config.radiatorsCount * rates.radiatorUnit)} netto
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                  <div className="text-sm font-extrabold text-[#20252B]">
                    Klimatyzacja Split Inverter (grzanie/chlodzenie)
                  </div>
                  <div className="text-xs text-[#5A626C]">
                    {formatPln(rates.acUnit)} netto / jedn.
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => updateConfig({ acCount: Math.max(0, config.acCount - 1) })}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8D1C6] bg-white text-[#20252B] cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-10 text-center text-base font-extrabold text-[#20252B] tabular-nums">
                      {config.acCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateConfig({ acCount: Math.min(10, config.acCount + 1) })}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#20252B] text-white cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <span className="ml-auto text-xs font-extrabold text-[#A94D0E] tabular-nums">
                      {formatPln(config.acCount * rates.acUnit)} netto
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-[#20252B]">
                      Ogrzewanie podlogowe (maty + termostaty WiFi)
                    </div>
                    <div className="text-xs text-[#5A626C]">
                      {formatPln(rates.underfloorHeatingM2)} netto / m2
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig({
                        underfloorHeatingEnabled: !config.underfloorHeatingEnabled,
                        underfloorHeatingArea: !config.underfloorHeatingEnabled
                          ? config.houseArea
                          : config.underfloorHeatingArea,
                      })
                    }
                    className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                      config.underfloorHeatingEnabled
                        ? "bg-[#1F4E4A] text-white"
                        : "border border-[#D8D1C6] bg-white text-[#4E5866]"
                    }`}
                  >
                    {config.underfloorHeatingEnabled ? "Aktywne" : "Wylaczone"}
                  </button>
                </div>

                {config.underfloorHeatingEnabled && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#20252B]/8 pt-3">
                    <label className="flex items-center gap-2 text-xs font-bold text-[#20252B]">
                      <span>Metraz podlogowki:</span>
                      <input
                        type="number"
                        min={0}
                        max={250}
                        value={config.underfloorHeatingArea}
                        onChange={(e) =>
                          updateConfig({
                            underfloorHeatingArea: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-24 rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-right text-sm font-extrabold tabular-nums"
                      />
                      <span>m2</span>
                    </label>
                    <span className="ml-auto text-sm font-extrabold text-[#A94D0E] tabular-nums">
                      {formatPln(config.underfloorHeatingArea * rates.underfloorHeatingM2)} netto
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 5: FUNDAMENT */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#1F4E4A]/20 bg-[#EDF4F2] px-4 py-3 text-xs font-semibold text-[#1F4E4A]">
                Powierzchnia fundamentu liczona automatycznie:{" "}
                <strong className="tabular-nums">{foundationInfo.totalArea} m2</strong> (dom{" "}
                {foundationInfo.houseArea} m2 + tarasy {foundationInfo.terraceArea} m2).
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      id: "slupy",
                      title: "Fundament punktowy (slupy / geowkrety)",
                      desc: "Szybki montaz bez ciezkich prac ziemnych, idealny na dzialki ze spadkiem.",
                      rate: rates.foundationM2Price.slupy,
                    },
                    {
                      id: "lawy",
                      title: "Lawy fundamentowe zelbetowe",
                      desc: "Klasyczne posadowienie na lawach betonowych i scianach z bloczkow.",
                      rate: rates.foundationM2Price.lawy,
                    },
                    {
                      id: "plyta",
                      title: "Plyta fundamentowa ocieplona",
                      desc: "Styrodur XPS + zbrojony beton C25/30 - najwyzsza stabilnosc i izolacja.",
                      rate: rates.foundationM2Price.plyta,
                    },
                    {
                      id: "brak",
                      title: "Po stronie Inwestora (Brak)",
                      desc: "Inwestor przygotowuje fundament wedlug wytycznych NORVIL.",
                      rate: 0,
                    },
                  ] as Array<{ id: FoundationType; title: string; desc: string; rate: number }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateConfig({ foundationType: opt.id })}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      config.foundationType === opt.id
                        ? "border-[#E98636] bg-[#FDF3E8] shadow-xs"
                        : "border-[#20252B]/10 bg-[#FAF8F4] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#20252B]">{opt.title}</span>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#A94D0E] tabular-nums border border-[#20252B]/10">
                        {opt.rate > 0 ? `${opt.rate} zl/m2` : "0 zl"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#5A626C]">{opt.desc}</p>
                    {opt.rate > 0 && (
                      <div className="mt-2 text-xs font-bold text-[#20252B] tabular-nums">
                        Lacznie: {formatPln(opt.rate * foundationInfo.totalArea)} netto
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 6: LAZIENKA */}
          {step === 6 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    id: "podstawowy",
                    title: "Pakiet Podstawowy",
                    desc: "Prysznic/wanna, bojler, geberit, umywalka z szafka, lustro.",
                    price: rates.bathroom.podstawowy,
                  },
                  {
                    id: "premium",
                    title: "Pakiet Rozszerzony Premium",
                    desc: "Armatura podtynkowa, odplyw liniowy, gres wielkoformatowy.",
                    price: rates.bathroom.premium,
                  },
                  {
                    id: "brak",
                    title: "Bez bialego montazu",
                    desc: "Wlasne wykonczenie lazienki po stronie Inwestora.",
                    price: 0,
                  },
                ] as Array<{ id: BathroomPackage; title: string; desc: string; price: number }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateConfig({ bathroomPackage: opt.id })}
                  className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    config.bathroomPackage === opt.id
                      ? "border-[#E98636] bg-[#FDF3E8] shadow-xs"
                      : "border-[#20252B]/10 bg-[#FAF8F4] hover:bg-white"
                  }`}
                >
                  <div className="text-sm font-extrabold text-[#20252B]">{opt.title}</div>
                  <div className="mt-1 text-xs font-extrabold text-[#A94D0E] tabular-nums">
                    {opt.price > 0 ? `${formatPln(opt.price)} netto` : "0 zl"}
                  </div>
                  <p className="mt-2 text-xs text-[#5A626C]">{opt.desc}</p>
                </button>
              ))}
            </div>
          )}

          {/* STEP 7: TARASY */}
          {step === 7 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                <div className="text-sm font-extrabold text-[#20252B]">Taras drewniany zadaszony</div>
                <div className="text-xs text-[#5A626C]">
                  {formatPln(rates.coveredTerraceM2Price)} netto / m2 (zwieksza tez fundament)
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={config.coveredTerraceArea}
                    onChange={(e) =>
                      updateConfig({
                        coveredTerraceArea: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-28 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-right text-sm font-extrabold tabular-nums"
                  />
                  <span className="text-xs font-bold text-[#5A626C]">m2</span>
                  <span className="ml-auto text-sm font-extrabold text-[#A94D0E] tabular-nums">
                    {formatPln(config.coveredTerraceArea * rates.coveredTerraceM2Price)} netto
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                <div className="text-sm font-extrabold text-[#20252B]">Taras drewniany otwarty</div>
                <div className="text-xs text-[#5A626C]">
                  {formatPln(rates.openTerraceM2Price)} netto / m2 (zwieksza tez fundament)
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={config.openTerraceArea}
                    onChange={(e) =>
                      updateConfig({
                        openTerraceArea: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-28 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-right text-sm font-extrabold tabular-nums"
                  />
                  <span className="text-xs font-bold text-[#5A626C]">m2</span>
                  <span className="ml-auto text-sm font-extrabold text-[#A94D0E] tabular-nums">
                    {formatPln(config.openTerraceArea * rates.openTerraceM2Price)} netto
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 8: TRANSPORT */}
          {step === 8 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      id: "fabryczny",
                      title: "Transport fabryczny z Laz (CARGO)",
                      desc: `${rates.transportKmPerTruck} zl netto / km / auto niskopodwoziowe`,
                    },
                    {
                      id: "odbior_wlasny",
                      title: "Odbior wlasny z fabryki",
                      desc: "Inwestor organizuje transport we wlasnym zakresie (0 zl).",
                    },
                  ] as Array<{ id: TransportType; title: string; desc: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateConfig({ transportType: opt.id })}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      config.transportType === opt.id
                        ? "border-[#E98636] bg-[#FDF3E8]"
                        : "border-[#20252B]/10 bg-[#FAF8F4] hover:bg-white"
                    }`}
                  >
                    <div className="text-sm font-extrabold text-[#20252B]">{opt.title}</div>
                    <p className="mt-1 text-xs text-[#5A626C]">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {config.transportType === "fabryczny" && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                  <label className="block">
                    <span className="text-xs font-bold text-[#20252B]">
                      Odleglosc od fabryki w Lazach (km)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={2500}
                      value={config.transportDistanceKm}
                      onChange={(e) =>
                        updateConfig({
                          transportDistanceKm: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-sm font-extrabold tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-[#20252B]">
                      Liczba zestawow / ciezarowek (zalecane dla {config.houseArea} m2:{" "}
                      {getRecommendedTrucks(config.houseArea)})
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={config.transportTrucksCount}
                      onChange={(e) =>
                        updateConfig({
                          transportTrucksCount: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-sm font-extrabold tabular-nums"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* STEP 9: DODATKI, POZYCJE RECZNE I RABATY */}
          {step === 9 && (
            <div className="space-y-6">
              {/* Furniture, Fireplace, Roof */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-[#20252B]">Kuchnia i meble</div>
                  {(
                    [
                      { id: "brak", label: "Brak", price: 0 },
                      { id: "kuchnia", label: "Kuchnia z AGD", price: rates.furniture.kuchnia },
                      {
                        id: "kuchnia_meble",
                        label: "Kuchnia + Meble",
                        price: rates.furniture.kuchnia_meble,
                      },
                      { id: "meble", label: "Tylko Meble", price: rates.furniture.meble },
                    ] as Array<{ id: FurniturePackage; label: string; price: number }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateConfig({ furniturePackage: opt.id })}
                      className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                        config.furniturePackage === opt.id
                          ? "border-[#E98636] bg-[#FDF3E8]"
                          : "border-[#D8D1C6] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="flex justify-between font-bold text-[#20252B]">
                        <span>{opt.label}</span>
                        <span className="text-[#A94D0E] tabular-nums">
                          {opt.price > 0 ? formatPln(opt.price) : "0 zl"}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-[#20252B]">Pakiet kominkowy</div>
                  {(
                    [
                      { id: "brak", label: "Brak", price: 0 },
                      { id: "koza", label: "Kominek Koza + komin", price: rates.fireplace.koza },
                      {
                        id: "przygotowanie",
                        label: "Przygotowanie komina",
                        price: rates.fireplace.przygotowanie,
                      },
                    ] as Array<{ id: FireplaceOption; label: string; price: number }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateConfig({ fireplaceOption: opt.id })}
                      className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                        config.fireplaceOption === opt.id
                          ? "border-[#E98636] bg-[#FDF3E8]"
                          : "border-[#D8D1C6] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="flex justify-between font-bold text-[#20252B]">
                        <span>{opt.label}</span>
                        <span className="text-[#A94D0E] tabular-nums">
                          {opt.price > 0 ? formatPln(opt.price) : "0 zl"}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-[#20252B]">Konstrukcja dachu</div>
                  {(
                    [
                      { id: "standard", label: "Dach standardowy", sub: "0 zl" },
                      {
                        id: "mpzp",
                        label: "Dach dwuspadowy MPZP",
                        sub: `${rates.roofMpzpM2Price} zl/m2`,
                      },
                    ] as Array<{ id: RoofOption; label: string; sub: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateConfig({ roofOption: opt.id })}
                      className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                        config.roofOption === opt.id
                          ? "border-[#E98636] bg-[#FDF3E8]"
                          : "border-[#D8D1C6] bg-white hover:bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="font-bold text-[#20252B]">{opt.label}</div>
                      <div className="text-[11px] font-semibold text-[#A94D0E]">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual custom items */}
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
                  Dodaj wlasna pozycje do kosztorysu
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <input
                    type="text"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    placeholder="Nazwa pozycji (np. Rolety zewnetrzne)"
                    className="sm:col-span-5 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={manualDetails}
                    onChange={(e) => setManualDetails(e.target.value)}
                    placeholder="Opis (opcjonalnie)"
                    className="sm:col-span-3 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={manualNet}
                    onChange={(e) => setManualNet(e.target.value)}
                    placeholder="Netto zl"
                    className="sm:col-span-2 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs font-bold tabular-nums"
                  />
                  <select
                    value={manualVat}
                    onChange={(e) => setManualVat(Number(e.target.value) === 0.08 ? 0.08 : 0.23)}
                    className="sm:col-span-2 rounded-xl border border-[#D8D1C6] bg-white px-2 py-2 text-xs font-bold"
                  >
                    <option value={0.23}>VAT 23%</option>
                    <option value={0.08}>VAT 8%</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddManualItem}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#20252B] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#313840] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#E98636]" />
                  <span>Dodaj pozycje</span>
                </button>

                {config.customPdfItems.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#20252B]/8">
                    {config.customPdfItems.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs border border-[#20252B]/10"
                      >
                        <div>
                          <span className="font-bold text-[#20252B]">{it.label}</span>
                          {it.details && <span className="text-[#5A626C]"> - {it.details}</span>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold text-[#A94D0E] tabular-nums">
                            {formatPln(it.netPrice)} ({Math.round(it.vatRate * 100)}%)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig({
                                customPdfItems: config.customPdfItems.filter((x) => x.id !== it.id),
                              })
                            }
                            className="text-[#9A2C22] hover:underline cursor-pointer"
                          >
                            Usun
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3 Discount layers */}
              <div className="rounded-2xl border border-[#E98636]/30 bg-[#FDF3E8]/55 p-4 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
                  Rabaty i korekty netto (wpisz ujemna kwote dla rabatu, np. -5000)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="text-[11px] font-bold text-[#4E5866]">Rabat Inwestorski (zl)</span>
                    <input
                      type="number"
                      value={config.customDiscountAmount}
                      onChange={(e) =>
                        updateConfig({ customDiscountAmount: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-[#4E5866]">Rabat Specjalny (zl)</span>
                    <input
                      type="number"
                      value={config.specialDiscountAmount}
                      onChange={(e) =>
                        updateConfig({ specialDiscountAmount: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-[#4E5866]">Rabat Koncowy (zl)</span>
                    <input
                      type="number"
                      value={config.finalOfferDiscountAmount}
                      onChange={(e) =>
                        updateConfig({ finalOfferDiscountAmount: Number(e.target.value) || 0 })
                      }
                      className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-sm font-bold tabular-nums"
                    />
                  </label>
                </div>
              </div>

              {/* Agreements & Notes */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-[#20252B]">
                    Dodatkowe ustalenia ofertowe
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={agreementDraft}
                      onChange={(e) => setAgreementDraft(e.target.value)}
                      placeholder="np. Termin realizacji 90 dni od zaliczki"
                      className="flex-1 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!agreementDraft.trim()) return;
                        updateConfig({
                          customAgreements: [...config.customAgreements, agreementDraft.trim()],
                        });
                        setAgreementDraft("");
                      }}
                      className="rounded-xl bg-[#20252B] px-3 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Dodaj
                    </button>
                  </div>
                  {config.customAgreements.map((agr, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3 py-1.5 text-xs"
                    >
                      <span>{agr}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig({
                            customAgreements: config.customAgreements.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-[#9A2C22] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <label className="block">
                  <span className="text-xs font-extrabold text-[#20252B]">Notatki na ofercie</span>
                  <textarea
                    rows={4}
                    value={config.notes}
                    onChange={(e) => updateConfig({ notes: e.target.value })}
                    placeholder="Dodatkowe informacje dla Inwestora..."
                    className="mt-1.5 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] p-3 text-xs focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 10: PODSUMOWANIE, VAT PER POZYCJA I EKSPORT PDF */}
          {step === 10 && (
            <div className="space-y-5">
              {/* PDF Mode & Quick Export Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateConfig({ pdfPricingMode: "pelny" })}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                      config.pdfPricingMode === "pelny"
                        ? "bg-[#20252B] text-white"
                        : "border border-[#D8D1C6] bg-white text-[#4E5866]"
                    }`}
                  >
                    Pelny kosztorys (ceny + VAT)
                  </button>
                  <button
                    type="button"
                    onClick={() => updateConfig({ pdfPricingMode: "tylko_suma" })}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                      config.pdfPricingMode === "tylko_suma"
                        ? "bg-[#20252B] text-white"
                        : "border border-[#D8D1C6] bg-white text-[#4E5866]"
                    }`}
                  >
                    Tylko zakres i suma koncowa
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => void handleExportJpg()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-4 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#20252B] disabled:opacity-50 cursor-pointer"
                  >
                    <FileImage className="h-3.5 w-3.5 text-[#1F4E4A]" />
                    <span>{exporting === "jpg" ? "Zapisywanie..." : "Pobierz JPG A4"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => void handleExportPdf()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#E98636] px-5 py-1.5 text-xs font-extrabold text-[#20252B] shadow-xs hover:bg-[#DC7524] disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{exporting === "pdf" ? "Generowanie PDF..." : "Pobierz PDF A4 NORVIL"}</span>
                  </button>
                </div>
              </div>

              {/* Interactive VAT / Visibility Controls per Line Item */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#5A626C]">
                  Kontrola pozycji (VAT 8% / 23% oraz widocznosc cen)
                </div>
                <div className="divide-y divide-[#ECE7DF] rounded-2xl border border-[#20252B]/10 bg-white overflow-hidden">
                  {result.items.map((item) => {
                    const priceHidden = config.hiddenItemPriceIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-[#20252B]">{item.label}</div>
                          <div className="text-[11px] text-[#5A626C]">{item.calculationDetails}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleItemVat(item.id, item.vatRate)}
                            className="rounded-lg border border-[#D8D1C6] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-extrabold text-[#20252B] hover:border-[#E98636] cursor-pointer tabular-nums"
                          >
                            VAT {Math.round(item.vatRate * 100)}%
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleHidePrice(item.id)}
                            title={priceHidden ? "Pokaz cene pozycji" : "Ukryj cene pozycji (W cenie)"}
                            className={`rounded-lg border p-1.5 cursor-pointer ${
                              priceHidden
                                ? "border-[#E98636] bg-[#FDF3E8] text-[#A94D0E]"
                                : "border-[#D8D1C6] bg-white text-[#5A626C]"
                            }`}
                          >
                            {priceHidden ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleExcludeItem(item.id)}
                            title="Wyklucz pozycje z tej oferty"
                            className="rounded-lg border border-[#D8D1C6] bg-white p-1.5 text-[#7A838E] hover:border-[#9A2C22]/40 hover:text-[#9A2C22] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-24 text-right font-extrabold text-[#20252B] tabular-nums">
                            {formatPln(item.grossPrice)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {config.excludedItemIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => updateConfig({ excludedItemIds: [] })}
                    className="text-xs font-bold text-[#A94D0E] underline cursor-pointer"
                  >
                    Przywroc wykluczone pozycje ({config.excludedItemIds.length})
                  </button>
                )}
              </div>

              {/* Mobile preview trigger button on Step 10 */}
              <div className="lg:hidden rounded-2xl border border-[#20252B]/12 bg-[#ECE7DF] p-3 overflow-x-auto">
                <div className="mx-auto w-[794px]">
                  <OfferPreviewA4 data={offerData} style={offerStyle} />
                </div>
              </div>
            </div>
          )}

          {/* STEP FOOTER NAVIGATION */}
          <div className="flex items-center justify-between gap-3 border-t border-[#20252B]/8 pt-4">
            <button
              type="button"
              disabled={step <= 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Wstecz</span>
            </button>
            {step < STEPS.length ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(STEPS.length, s + 1))}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#313840] cursor-pointer"
              >
                <span>Dalej: {STEPS[step]?.short}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" />
              </button>
            ) : (
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExportPdf()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#E98636] px-5 py-2 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exporting === "pdf" ? "Generowanie..." : "Pobierz PDF A4"}</span>
              </button>
            )}
          </div>
            </>
          )}
        </div>

        {/* RIGHT STICKY COLUMN: LIVE SCALED A4 OFFER PREVIEW (CANONICAL OfferPreviewA4) */}
        <aside className="hidden lg:block lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar lg:pr-1.5 pb-6">
          <DocumentPreviewPanel
            title={offerData.clientName || config.quoteNumber || "Oferta NORVIL"}
            subtitle={`Podglad A4 na zywo · ${config.houseArea} m2 · ${config.quoteNumber}`}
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

      {/* FULLSCREEN A4 MODAL */}
      {fullPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Podglad oferty A4 NORVIL"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#20252B]/70 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setFullPreviewOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#20252B]/15 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/10 bg-[#FAF8F4] px-5 py-3.5">
              <div className="text-sm font-extrabold text-[#20252B]">
                Podglad oferty A4 NORVIL - {config.quoteNumber}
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

      {/* OFFSCREEN UNSCALED 794px EXPORT TARGET (AVAILABLE FROM ANY STEP 1-10) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0"
      >
        <OfferPreviewA4 ref={offerDocRef} data={offerData} style={offerStyle} />
      </div>

      {/* PRICING MODAL (STRICTLY ADMIN-ONLY) */}
      {canEditPricing && (
        <NorvilPricingModal
          open={pricingOpen}
          rates={rates}
          defaultRates={bootstrap.defaultPricingRates}
          onSave={(next) => void handleSaveRates(next)}
          onReset={handleResetRates}
          onClose={() => setPricingOpen(false)}
        />
      )}
    </div>
  );
}
