"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Blinds,
  Camera,
  Check,
  ChefHat,
  Download,
  Image as ImageIcon,
  KeyRound,
  Save,
  SunMedium,
} from "lucide-react";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import {
  saveConfiguratorToDesk,
  stage3dAttachmentForOffer,
  stageOfferItemsForNavigation,
} from "@/lib/calcStorage";

const Configurator3DCanvas = dynamic(
  () =>
    import("@/components/Configurator3DCanvas").then((m) => m.Configurator3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[290px] sm:h-[350px] items-center justify-center rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] text-xs font-semibold text-[#4E5866]">
        Ładowanie sceny 3D…
      </div>
    ),
  }
);
import {
  ConfiguratorModuleId,
  DEFAULT_KITCHEN_CONFIG,
  DEFAULT_SOLAR_CONFIG,
  DEFAULT_TURNKEY_CONFIG,
  DEFAULT_WINDOWS_CONFIG,
  estimateKitchen,
  estimateSolar,
  estimateTurnkey,
  estimateWindows,
  KitchenConfig,
  SolarConfig,
  TurnkeyConfig,
  WindowsConfig,
} from "@/lib/configuratorMath";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

interface IndustryConfiguratorProps {
  lang?: Lang;
  allowedModules?: ConfiguratorModuleId[];
}

export function IndustryConfigurator({
  lang: propLang,
  allowedModules,
}: IndustryConfiguratorProps) {
  const router = useRouter();
  const [syncedLang, setSyncedLang] = useState<Lang>("pl");
  const lang = propLang ?? syncedLang;
  const pl = lang === "pl";

  const initialTab: ConfiguratorModuleId =
    allowedModules && allowedModules.length > 0 ? allowedModules[0] : "kitchen";
  const [activeTab, setActiveTab] = useState<ConfiguratorModuleId>(initialTab);
  const [kitchen, setKitchen] = useState<KitchenConfig>(DEFAULT_KITCHEN_CONFIG);
  const [windowsCfg, setWindowsCfg] = useState<WindowsConfig>(DEFAULT_WINDOWS_CONFIG);
  const [solar, setSolar] = useState<SolarConfig>(DEFAULT_SOLAR_CONFIG);
  const [turnkey, setTurnkey] = useState<TurnkeyConfig>(DEFAULT_TURNKEY_CONFIG);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncLang = () => {
      if (propLang) return;
      try {
        if (window.location.pathname.startsWith("/en")) {
          setSyncedLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") setSyncedLang(saved);
      } catch {
        /* ignore */
      }
    };
    const timer = window.setTimeout(() => {
      syncLang();
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (
        (tab === "kitchen" || tab === "windows" || tab === "solar" || tab === "turnkey") &&
        (!allowedModules || allowedModules.length === 0 || allowedModules.includes(tab))
      ) {
        setActiveTab(tab);
      } else if (allowedModules && allowedModules.length > 0) {
        setActiveTab(allowedModules[0]);
      }
    }, 0);
    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
    };
  }, [propLang, allowedModules]);

  const currentResult =
    activeTab === "kitchen"
      ? estimateKitchen(kitchen)
      : activeTab === "windows"
      ? estimateWindows(windowsCfg)
      : activeTab === "solar"
      ? estimateSolar(solar)
      : estimateTurnkey(turnkey);

  const activeTitle = pl ? currentResult.titlePl : currentResult.titleEn;
  const activeHeadline = pl ? currentResult.headlineMetricPl : currentResult.headlineMetricEn;
  const activeSecondary = pl ? currentResult.secondaryMetricPl : currentResult.secondaryMetricEn;

  const allTabMeta: Array<{
    id: ConfiguratorModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "kitchen", label: pl ? "01. Kuchnia i Meble" : "01. Custom Kitchen", icon: ChefHat },
    { id: "windows", label: pl ? "02. Okna i Rolety" : "02. Windows & Doors", icon: Blinds },
    { id: "solar", label: pl ? "03. Fotowoltaika i PC" : "03. Solar PV & Heat Pump", icon: SunMedium },
    { id: "turnkey", label: pl ? "04. Pod Klucz" : "04. Turnkey Fit-Out", icon: KeyRound },
  ];
  const tabMeta =
    allowedModules && allowedModules.length > 0
      ? allTabMeta.filter((t) => allowedModules.includes(t.id))
      : allTabMeta;

  const handleSaveToDesk = () => {
    saveConfiguratorToDesk({
      id: `cfg-${activeTab}`,
      moduleId: activeTab,
      title: activeTitle,
      meta: `${Math.round(currentResult.totalGross).toLocaleString(pl ? "pl-PL" : "en-US")} ${
        pl ? "zł brutto" : "PLN gross"
      } · ${currentResult.items.length} ${pl ? "poz." : "items"}`,
      href: `/konfiguratory?tab=${activeTab}`,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleTransferToOffer = () => {
    handleSaveToDesk();
    try {
      const canvas = document.querySelector<HTMLCanvasElement>(
        'canvas[data-canvas-3d="configurator"]'
      );
      if (canvas && canvas.width > 0 && canvas.height > 0) {
        const snapshot = canvas.toDataURL("image/png");
        if (snapshot && snapshot.startsWith("data:image/png")) {
          stage3dAttachmentForOffer(
            snapshot,
            `${activeTitle} · ${activeHeadline}`
          );
        }
      }
    } catch {
      /* ignore WebGL readback failures */
    }
    stageOfferItemsForNavigation(currentResult.items);
    router.push("/generator-ofert?fromTransfer=1");
  };

  const handleExportPdf = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `konfigurator_${activeTab}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJpg = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `konfigurator_${activeTab}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Module Switcher & Actions */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {tabMeta.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                data-testid={`config-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] items-center justify-center sm:justify-start gap-2 whitespace-nowrap rounded-xl border px-3 sm:px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "border-[#20252B] bg-[#20252B] text-white shadow-xs"
                    : "border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#E98636]" : "text-[#4E5866]"}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="config-save-desk"
            onClick={handleSaveToDesk}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/15 bg-[#20252B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
          >
            {savedNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                {pl ? "Zapisano w Moim Biurku" : "Saved to My Desk"}
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-[#E98636]" />
                {pl ? "Zapisz w Biurku" : "Save to Desk"}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportJpg}
            disabled={exporting !== null}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] hover:border-[#E98636] hover:bg-[#FAF8F4] cursor-pointer"
          >
            <ImageIcon className="h-4 w-4 text-[#4E5866]" />
            JPG
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting !== null}
            className="inline-flex min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E98636] px-4 py-2 text-xs sm:text-sm font-bold text-[#20252B] shadow-xs hover:bg-[#DF7928] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {pl ? "Pobierz Specyfikację PDF" : "Download PDF Spec"}
          </button>
        </div>
      </div>

      {/* Main Split: Mobile shows 3D Viewport first, Desktop keeps Form left + Sticky 3D right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="order-2 lg:order-1 lg:col-span-6 space-y-4">
          {activeTab === "kitchen" && (
            <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 space-y-4 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                {pl ? "Parametry zabudowy kuchennej" : "Kitchen Cabinetry Parameters"}
              </h2>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  {pl ? "Układ zabudowy" : "Kitchen Layout"}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "linear", label: pl ? "Jednorzędowa" : "Linear" },
                      { id: "L", label: pl ? "Narożna (L)" : "L-Shape" },
                      { id: "U", label: pl ? "Kształt (U)" : "U-Shape" },
                    ] as const
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      aria-pressed={kitchen.layout === l.id}
                      onClick={() => setKitchen((p) => ({ ...p, layout: l.id }))}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        kitchen.layout === l.id
                          ? "border-[#20252B] bg-[#20252B] text-white"
                          : "border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Długość zabudowy (mb)" : "Run Length (m)"}
                  </label>
                  <input
                    type="number"
                    min={1.5}
                    max={14}
                    step="0.2"
                    value={kitchen.lengthMeters}
                    onChange={(e) =>
                      setKitchen((p) => ({
                        ...p,
                        lengthMeters: Math.max(1.5, parseFloat(e.target.value) || 1.5),
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Wykończenie frontów" : "Front Material"}
                  </label>
                  <select
                    value={kitchen.frontMaterial}
                    onChange={(e) =>
                      setKitchen((p) => ({
                        ...p,
                        frontMaterial: e.target.value as KitchenConfig["frontMaterial"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value="laminate">{pl ? "Laminat Egger / Kronospan" : "HPL Laminate"}</option>
                    <option value="acrylic">{pl ? "Akryl Połysk / Anti-Fingerprint" : "Acrylic Gloss / Matt"}</option>
                    <option value="lacquer">{pl ? "MDF Lakier Mat Premium" : "Lacquered MDF"}</option>
                    <option value="veneer">{pl ? "Fornir Dębowy Naturalny" : "Natural Oak Veneer"}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Blat roboczy" : "Countertop Material"}
                  </label>
                  <select
                    value={kitchen.countertop}
                    onChange={(e) =>
                      setKitchen((p) => ({
                        ...p,
                        countertop: e.target.value as KitchenConfig["countertop"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value="laminate">{pl ? "Blat laminowany HPL" : "HPL Laminate"}</option>
                    <option value="quartz">{pl ? "Konglomerat kwarcowy" : "Engineered Quartz"}</option>
                    <option value="sintered">{pl ? "Spiek kwarcowy 12/20 mm" : "Sintered Stone"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "System okuć" : "Hardware Tier"}
                  </label>
                  <select
                    value={kitchen.hardwareTier}
                    onChange={(e) =>
                      setKitchen((p) => ({
                        ...p,
                        hardwareTier: e.target.value as KitchenConfig["hardwareTier"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value="standard">{pl ? "Standard (prowadnice rolkowe)" : "Standard"}</option>
                    <option value="premium">{pl ? "Premium (Blum / Hettich cichy domyk)" : "Premium Soft-Close"}</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-slate-700 dark:text-[#C5CDD9]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={kitchen.hasIsland}
                    onChange={(e) => setKitchen((p) => ({ ...p, hasIsland: e.target.checked }))}
                    className="h-4 w-4 accent-amber-600"
                  />
                  {pl ? "Wyspa kuchenna wolnostojąca" : "Kitchen Island"}
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={kitchen.includeInstallAndAppliancesFit}
                    onChange={(e) =>
                      setKitchen((p) => ({
                        ...p,
                        includeInstallAndAppliancesFit: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-amber-600"
                  />
                  {pl ? "Transport + montaż + podłączenie AGD" : "Delivery & Installation"}
                </label>
              </div>
            </section>
          )}

          {activeTab === "windows" && (
            <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 space-y-4 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                {pl ? "Stolarka otworowa i osłony zewnętrzne" : "Windows, Patio Doors & Shutters"}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Liczba okien (szt.)" : "Windows Count"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={windowsCfg.windowCount}
                    onChange={(e) =>
                      setWindowsCfg((p) => ({ ...p, windowCount: Math.max(1, parseInt(e.target.value, 10) || 1) }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Szer. śr. (cm)" : "Avg Width (cm)"}
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={300}
                    step="5"
                    value={windowsCfg.avgWidthCm}
                    onChange={(e) =>
                      setWindowsCfg((p) => ({ ...p, avgWidthCm: parseInt(e.target.value, 10) || 120 }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Wys. śr. (cm)" : "Avg Height (cm)"}
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={280}
                    step="5"
                    value={windowsCfg.avgHeightCm}
                    onChange={(e) =>
                      setWindowsCfg((p) => ({ ...p, avgHeightCm: parseInt(e.target.value, 10) || 140 }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Drzwi tarasowe HST" : "Patio HST Doors"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={windowsCfg.patioHstCount}
                    onChange={(e) =>
                      setWindowsCfg((p) => ({ ...p, patioHstCount: parseInt(e.target.value, 10) || 0 }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Rolety zewnętrzne elektr. (szt.)" : "Electric Shutters"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={windowsCfg.electricShuttersCount}
                    onChange={(e) =>
                      setWindowsCfg((p) => ({
                        ...p,
                        electricShuttersCount: parseInt(e.target.value, 10) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Pakiet szybowy" : "Glazing"}
                  </label>
                  <select
                    value={windowsCfg.glazing}
                    onChange={(e) =>
                      setWindowsCfg((p) => ({
                        ...p,
                        glazing: e.target.value as WindowsConfig["glazing"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value="double">{pl ? "2-szybowy (Ug = 1,0)" : "Double Glazing"}</option>
                    <option value="triple">{pl ? "3-szybowy pasywny (Ug = 0,5)" : "Triple Passive Glazing"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Kolor profilu" : "Frame Color"}
                  </label>
                  <select
                    value={windowsCfg.frameColor}
                    onChange={(e) =>
                      setWindowsCfg((p) => ({
                        ...p,
                        frameColor: e.target.value as WindowsConfig["frameColor"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value="white">{pl ? "Biały klasyczny" : "Classic White"}</option>
                    <option value="anthracite">{pl ? "Antracyt RAL 7016" : "Anthracite Grey"}</option>
                    <option value="oak">{pl ? "Złoty Dąb / Winchester" : "Golden Oak"}</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-[#C5CDD9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={windowsCfg.warmInstall}
                  onChange={(e) => setWindowsCfg((p) => ({ ...p, warmInstall: e.target.checked }))}
                  className="h-4 w-4 accent-amber-600"
                />
                {pl ? "Ciepły montaż warstwowy (taśmy SWS + XPS)" : "Warm Layered Tape Installation"}
              </label>
            </section>
          )}

          {activeTab === "solar" && (
            <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 space-y-4 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                {pl ? "Dobór instalacji PV i pompy ciepła" : "Solar PV & Heat Pump Sizing"}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Roczne zużycie energii (kWh)" : "Annual Usage (kWh)"}
                  </label>
                  <input
                    type="number"
                    min={2000}
                    max={35000}
                    step="250"
                    value={solar.annualKwhUsage}
                    onChange={(e) =>
                      setSolar((p) => ({
                        ...p,
                        annualKwhUsage: parseFloat(e.target.value) || 2000,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Cena prądu (zł / kWh)" : "Electricity Tariff (PLN / kWh)"}
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={3.5}
                    step="0.05"
                    value={solar.electricityPricePln}
                    onChange={(e) =>
                      setSolar((p) => ({
                        ...p,
                        electricityPricePln: parseFloat(e.target.value) || 1.15,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Rodzaj dachu" : "Roof Type"}
                  </label>
                  <select
                    value={solar.roofType}
                    onChange={(e) =>
                      setSolar((p) => ({
                        ...p,
                        roofType: e.target.value as SolarConfig["roofType"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value="pitched">{pl ? "Dach skośny" : "Pitched Roof"}</option>
                    <option value="flat">{pl ? "Dach płaski (balast)" : "Flat Roof"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Magazyn energii" : "Battery Storage"}
                  </label>
                  <select
                    value={solar.batteryKwh}
                    onChange={(e) =>
                      setSolar((p) => ({
                        ...p,
                        batteryKwh: Number(e.target.value) as SolarConfig["batteryKwh"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value={0}>{pl ? "Brak" : "None"}</option>
                    <option value={5}>5 kWh LiFePO4</option>
                    <option value={10}>10 kWh LiFePO4</option>
                    <option value={15}>15 kWh LiFePO4</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Pompa ciepła" : "Heat Pump"}
                  </label>
                  <select
                    value={solar.heatPumpKw}
                    onChange={(e) =>
                      setSolar((p) => ({
                        ...p,
                        heatPumpKw: Number(e.target.value) as SolarConfig["heatPumpKw"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm"
                  >
                    <option value={0}>{pl ? "Brak" : "None"}</option>
                    <option value={8}>8 kW R290</option>
                    <option value={12}>12 kW R290</option>
                    <option value={16}>16 kW R290</option>
                  </select>
                </div>
              </div>
            </section>
          )}

          {activeTab === "turnkey" && (
            <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 space-y-4 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                {pl ? "Standard wykończenia mieszkania / domu" : "Turnkey Fit-Out Specification"}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Powierzchnia lokalu (m²)" : "Floor Area (m²)"}
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={450}
                    value={turnkey.areaM2}
                    onChange={(e) =>
                      setTurnkey((p) => ({
                        ...p,
                        areaM2: parseFloat(e.target.value) || 20,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    {pl ? "Liczba łazienek" : "Bathrooms"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={turnkey.bathroomsCount}
                    onChange={(e) =>
                      setTurnkey((p) => ({
                        ...p,
                        bathroomsCount: Math.max(1, parseInt(e.target.value, 10) || 1),
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  {pl ? "Pakiet standardu prac" : "Finish Standard Tier"}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "eco", label: pl ? "Ekonomiczny" : "Essential" },
                      { id: "comfort", label: pl ? "Komfort" : "Comfort" },
                      { id: "architect", label: pl ? "Architekt Premium" : "Architect" },
                    ] as const
                  ).map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      aria-pressed={turnkey.tier === tier.id}
                      onClick={() => setTurnkey((p) => ({ ...p, tier: tier.id }))}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        turnkey.tier === tier.id
                          ? "border-[#20252B] bg-[#20252B] text-white"
                          : "border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-slate-700 dark:text-[#C5CDD9]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={turnkey.includeDoorsAndTrim}
                    onChange={(e) =>
                      setTurnkey((p) => ({ ...p, includeDoorsAndTrim: e.target.checked }))
                    }
                    className="h-4 w-4 accent-amber-600"
                  />
                  {pl ? "Drzwi bezprzylgowe z montażem" : "Interior Doors & Trim"}
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={turnkey.includeLightingAndBuiltIns}
                    onChange={(e) =>
                      setTurnkey((p) => ({
                        ...p,
                        includeLightingAndBuiltIns: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-amber-600"
                  />
                  {pl ? "Sufity, LED i zabudowy szaf" : "LED Lighting & Built-ins"}
                </label>
              </div>
            </section>
          )}

          {/* Itemized Generated Specification Table */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
            <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#20252B]">
              {pl ? "Pozycje specyfikacji do oferty" : "Generated Quote Line Items"}
            </h2>
            <div className="divide-y divide-[#20252B]/8">
              {currentResult.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <div className="font-bold text-[#20252B]">{item.title}</div>
                    {item.description && (
                      <div className="mt-0.5 text-[11px] text-[#4E5866]">{item.description}</div>
                    )}
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-bold text-[#20252B]">
                      {Math.round(item.quantity * item.netPrice).toLocaleString("pl-PL")} zł
                    </div>
                    <div className="text-[10.5px] text-[#4E5866]">
                      {item.quantity} {item.unit} × {item.netPrice.toLocaleString("pl-PL")} zł (VAT {item.vatRate}%)
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Right Column: Live 3D Scene + Pricing Summary (shown first on mobile) */}
        <div className="order-1 lg:order-2 lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <Configurator3DCanvas
            activeTab={activeTab}
            kitchen={kitchen}
            windows={windowsCfg}
            solar={solar}
            turnkey={turnkey}
            lang={lang}
          />

          <div className="rounded-3xl border border-[#20252B]/12 bg-[#20252B] p-6 text-white shadow-[0_18px_36px_-26px_rgba(32,37,43,0.45)] space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F3BA83]">
                {activeTitle}
              </span>
              <span className="text-xs text-white/75">{activeHeadline}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-2xl bg-white/6 border border-white/10 p-3.5">
                <div className="text-[10.5px] uppercase tracking-wider text-white/65">
                  {pl ? "Wartość netto" : "Net Total"}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-white">
                  {Math.round(currentResult.totalNet).toLocaleString("pl-PL")} zł
                </div>
              </div>
              <div className="rounded-2xl bg-[#E98636]/18 border border-[#E98636]/40 p-3.5">
                <div className="text-[10.5px] uppercase tracking-wider text-[#F3BA83]">
                  {pl ? "Wartość brutto" : "Gross Total"}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-[#F3BA83]">
                  {Math.round(currentResult.totalGross).toLocaleString("pl-PL")} zł
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-white/75">
              {currentResult.specs.map((spec, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E98636]" />
                  <strong className="text-white">{pl ? spec.labelPl : spec.labelEn}:</strong>{" "}
                  {pl ? spec.valuePl : spec.valueEn}
                </span>
              ))}
            </div>

            <button
              type="button"
              data-testid="config-transfer-to-offer"
              onClick={handleTransferToOffer}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E98636] px-5 py-3 text-sm font-extrabold text-[#20252B] shadow-xs hover:bg-[#DF7928] transition-colors cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              {pl ? "Przenieś wycenę + rzut 3D do Oferty A4" : "Transfer Spec + 3D View to A4 Offer"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Off-screen A4 Executive Specification PDF */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge={pl ? "CALCUPDF · KONFIGURATOR BRANŻOWY A4" : "CALCUPDF · INDUSTRY CONFIGURATOR A4"}
          title={activeTitle}
          subtitle={`${activeHeadline} · ${activeSecondary}`}
          metrics={[
            { label: pl ? "Wartość netto" : "Net Total", value: `${Math.round(currentResult.totalNet).toLocaleString("pl-PL")} zł` },
            { label: pl ? "Wartość brutto" : "Gross Total", value: `${Math.round(currentResult.totalGross).toLocaleString("pl-PL")} zł`, highlight: true },
            { label: pl ? "Pozycje" : "Items", value: `${currentResult.items.length} ${pl ? "poz." : "items"}` },
          ]}
          rows={currentResult.items.map((i) => ({
            label: i.title,
            detail: i.description,
            value: `${i.quantity} ${i.unit} × ${i.netPrice.toLocaleString("pl-PL")} zł = ${Math.round(
              i.quantity * i.netPrice
            ).toLocaleString("pl-PL")} zł netto`,
          }))}
          summaryTitle={pl ? "Podsumowanie wyceny z konfiguracją" : "Configurator Quote Summary"}
          summaryLeft={activeSecondary}
          summaryRight={`${Math.round(currentResult.totalGross).toLocaleString("pl-PL")} zł brutto`}
        />
      </div>
    </div>
  );
}
