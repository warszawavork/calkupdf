"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Bookmark,
  Droplets,
  Image as ImageIcon,
  LayoutGrid,
  Move,
  Palette,
  PenTool,
  RotateCcw,
  Save,
  ShieldCheck,
  Stamp,
  Trash2,
  Upload,
} from "lucide-react";
import {
  STYLE_PALETTES,
  type OfferData,
  type OfferStyle,
  type SavedStylePreset,
} from "@/types/offer";
import {
  deleteSharedOfferStylePreset,
  loadSharedOfferStylePresets,
  saveSharedOfferStylePreset,
  type ConfiguratorOfferOverrides,
} from "@/lib/configuratorOfferAdapter";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { OfferPreviewA4 } from "./OfferPreviewA4";

const SignaturePad = dynamic(
  () => import("./SignaturePad").then((m) => m.SignaturePad),
  { ssr: false }
);
const WatermarkConstructorModal = dynamic(
  () => import("./WatermarkConstructorModal").then((m) => m.WatermarkConstructorModal),
  { ssr: false }
);
const StampCreatorModal = dynamic(
  () => import("./StampCreatorModal").then((m) => m.StampCreatorModal),
  { ssr: false }
);

type StylePanelTab = "presets" | "colors" | "stamp" | "watermark" | "sections";

export interface UnifiedOfferStylePanelProps {
  style: OfferStyle;
  onChangeStyle: (next: OfferStyle) => void;
  overrides: ConfiguratorOfferOverrides;
  onChangeOverrides: (next: ConfiguratorOfferOverrides) => void;
  previewData: OfferData;
  onResetToCompanyDefault?: () => void;
  onSaveAsCompanyDefault?: () => void | Promise<void>;
  savingCompanyDefault?: boolean;
  onNotify?: (msg: string) => void;
  /** Optional default active tab */
  initialTab?: StylePanelTab;
}

const STAMP_COLOR_SWATCHES = [
  { id: "navy", label: "Granatowy", hex: "#1E3A8A" },
  { id: "black", label: "Czarny", hex: "#0F172A" },
  { id: "crimson", label: "Karmazynowy", hex: "#991B1B" },
  { id: "emerald", label: "Szmaragdowy", hex: "#065F46" },
];

const PANEL_INPUT_CLS =
  "mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#20252B] placeholder:text-[#7A838E] focus:bg-white focus:border-[#20252B] focus:outline-none";

export function UnifiedOfferStylePanel({
  style,
  onChangeStyle,
  overrides,
  onChangeOverrides,
  previewData,
  onResetToCompanyDefault,
  onSaveAsCompanyDefault,
  savingCompanyDefault = false,
  onNotify,
  initialTab = "presets",
}: UnifiedOfferStylePanelProps) {
  const [activeTab, setActiveTab] = useState<StylePanelTab>(initialTab);
  const [savedStyles, setSavedStyles] = useState<SavedStylePreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [watermarkModalOpen, setWatermarkModalOpen] = useState(false);
  const [stampModalOpen, setStampModalOpen] = useState(false);

  useEffect(() => {
    setSavedStyles(loadSharedOfferStylePresets());
  }, []);

  const notify = (msg: string) => {
    onNotify?.(msg);
  };

  const patchStyle = (patch: Partial<OfferStyle>) => {
    onChangeStyle({ ...style, ...patch });
  };

  const patchOverrides = (patch: Partial<ConfiguratorOfferOverrides>) => {
    onChangeOverrides({ ...overrides, ...patch });
  };

  const handleSavePreset = () => {
    const cleanName =
      presetName.trim() ||
      `${previewData.companyName.trim().slice(0, 24) || "Moj styl"} - styl oferty`;
    const next = saveSharedOfferStylePreset({
      name: cleanName,
      style,
      company: {
        companyName: previewData.companyName,
        companyNip: previewData.companyNip || "",
        companySubtitle: previewData.companySubtitle,
        guaranteeLine: previewData.guaranteeLine,
        contactAddress: previewData.contactAddress,
        contactPhone: previewData.contactPhone,
        contactEmail: previewData.contactEmail,
        issuerSignatureLabel: previewData.issuerSignatureLabel,
      },
    });
    setSavedStyles(next);
    setPresetName("");
    notify(`Zapisano styl "${cleanName}" (dostepny w Konfiguratorach i Generatorze Ofert).`);
  };

  const handleLoadPreset = (preset: SavedStylePreset) => {
    onChangeStyle({ ...style, ...preset.style });
    if (preset.company) {
      onChangeOverrides({
        ...overrides,
        companyName: preset.company.companyName || overrides.companyName,
        companyNip: preset.company.companyNip || overrides.companyNip,
        companySubtitle: preset.company.companySubtitle || overrides.companySubtitle,
        guaranteeLine: preset.company.guaranteeLine || overrides.guaranteeLine,
        contactAddress: preset.company.contactAddress || overrides.contactAddress,
        contactPhone: preset.company.contactPhone || overrides.contactPhone,
        contactEmail: preset.company.contactEmail || overrides.contactEmail,
        issuerSignatureLabel:
          preset.company.issuerSignatureLabel || overrides.issuerSignatureLabel,
      });
    }
    notify(`Wczytano zapisany styl "${preset.name}".`);
  };

  const handleDeletePreset = (id: string) => {
    const next = deleteSharedOfferStylePreset(id);
    setSavedStyles(next);
    notify("Usunieto zapisany styl.");
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "logo" | "stamp" | "signature" | "watermark"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify("Plik obrazu jest za duzy (maks. 5 MB).");
      return;
    }
    try {
      const dims =
        kind === "watermark"
          ? { maxWidth: 960, maxHeight: 960, quality: 0.8 }
          : kind === "logo"
            ? { maxWidth: 560, maxHeight: 320, quality: 0.84 }
            : { maxWidth: 540, maxHeight: 260, quality: 0.86 };
      const dataUrl = await compressImageFileToDataUrl(file, dims);
      if (kind === "logo") {
        patchStyle({ logoDataUrl: dataUrl, showLogo: true });
        notify("Wgrano logo firmy na oferte A4.");
      } else if (kind === "stamp") {
        patchStyle({ stampImageDataUrl: dataUrl, showStamp: true });
        notify("Wgrano obraz pieczatki firmowej.");
      } else if (kind === "signature") {
        patchStyle({ signatureDataUrl: dataUrl, showSignatures: true });
        notify("Wgrano skan podpisu.");
      } else {
        patchStyle({
          watermarkImageDataUrl: dataUrl,
          watermarkMode: "image",
          showWatermark: true,
        });
        setWatermarkModalOpen(true);
      }
    } catch {
      notify("Nie udalo sie wczytac wybranego obrazu.");
    }
  };

  const tabs: Array<{ id: StylePanelTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "presets", label: `Moje Style (${savedStyles.length})`, icon: Bookmark },
    { id: "colors", label: "Kolory i Logo", icon: Palette },
    { id: "stamp", label: "Pieczatka i Podpis", icon: Stamp },
    { id: "watermark", label: "Znak wodny", icon: Droplets },
    { id: "sections", label: "Dane i Sekcje", icon: LayoutGrid },
  ];

  return (
    <div className="space-y-4">
      {/* Header banner explaining unified engine */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1F4E4A]/20 bg-[#EDF4F2] px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Wspolny silnik ofert CalcuPDF A4</span>
          </div>
          <p className="mt-0.5 text-xs text-[#2E3A46]">
            Pelne opcje jak w Generatorze Ofert: pieczatka, podpis odreczny, znak wodny, logo, kolory i
            zapis wlasnych stylow. Ceny cennikowe pozostaja chronione.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onResetToCompanyDefault && (
            <button
              type="button"
              onClick={onResetToCompanyDefault}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-3 py-1 text-xs font-bold text-[#20252B] hover:border-[#20252B] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#5A626C]" />
              <span>Przywroc styl firmowy</span>
            </button>
          )}
          {onSaveAsCompanyDefault && (
            <button
              type="button"
              disabled={savingCompanyDefault}
              onClick={() => void onSaveAsCompanyDefault()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#20252B] px-3.5 py-1 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-[#E98636]" />
              <span>
                {savingCompanyDefault ? "Zapisywanie..." : "Zapisz jako staly styl firmowy (Admin)"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                active
                  ? "bg-[#20252B] text-white shadow-xs"
                  : "border border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-[#E98636]" : "text-[#A94D0E]"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SAVED STYLES (SHARED WITH GENERATOR OFERT!) */}
      {activeTab === "presets" && (
        <div className="space-y-4 rounded-2xl border border-[#20252B]/10 bg-white p-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              Zapisz swoj styl oferty (wspolny dla calej aplikacji)
            </div>
            <p className="mt-0.5 text-xs text-[#5A626C]">
              Zapisuje kolory, logo, pieczatke, podpis, znak wodny i dane naglowka. Styl pojawi sie
              takze w Generatorze Ofert oraz innych konfiguratorach na tym urzadzeniu.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Nazwa stylu (np. Moj styl NORVIL z pieczatka)"
                className="flex-1 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B] focus:bg-white focus:border-[#20252B] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-4 py-2 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Zapisz moj styl oferty</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[#20252B]/8 pt-3.5 space-y-2">
            <div className="text-xs font-extrabold text-[#20252B]">
              Twoje zapisane style ({savedStyles.length})
            </div>
            {savedStyles.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#D8D1C6] bg-[#FAF8F4] p-4 text-center text-xs text-[#5A626C]">
                Nie masz jeszcze zapisanych stylow. Ustaw pieczatke, znak wodny lub kolory w
                zakladkach obok i kliknij &quot;Zapisz moj styl oferty&quot;.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {savedStyles.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.style.accentColor }}
                        />
                        <span className="truncate text-xs font-extrabold text-[#20252B]">
                          {preset.name}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-bold text-[#5A626C]">
                        {preset.style.logoDataUrl && (
                          <span className="rounded-full bg-white px-2 py-0.5 border border-[#D8D1C6]">
                            Logo
                          </span>
                        )}
                        {preset.style.showStamp && (
                          <span className="rounded-full bg-white px-2 py-0.5 border border-[#D8D1C6]">
                            Pieczatka
                          </span>
                        )}
                        {preset.style.signatureDataUrl && (
                          <span className="rounded-full bg-white px-2 py-0.5 border border-[#D8D1C6]">
                            Podpis
                          </span>
                        )}
                        {preset.style.showWatermark && (
                          <span className="rounded-full bg-white px-2 py-0.5 border border-[#D8D1C6]">
                            Znak wodny
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadPreset(preset)}
                        className="rounded-lg bg-[#20252B] px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#313840] cursor-pointer"
                      >
                        Wczytaj
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePreset(preset.id)}
                        aria-label={`Usun styl ${preset.name}`}
                        className="rounded-lg p-1.5 text-[#7A838E] hover:bg-[#FBEAE8] hover:text-[#9A2C22] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COLORS & LOGO */}
      {activeTab === "colors" && (
        <div className="space-y-4 rounded-2xl border border-[#20252B]/10 bg-white p-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              Paleta kolorow oferty A4
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STYLE_PALETTES.map((pal) => {
                const selected = style.paletteId === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() =>
                      patchStyle({
                        paletteId: pal.id,
                        accentColor: pal.accentColor,
                        accentDark: pal.accentDark,
                        badgeBg: pal.badgeBg,
                        badgeText: pal.badgeText,
                      })
                    }
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer ${
                      selected
                        ? "border-[#E98636] bg-[#FDF3E8] text-[#20252B] shadow-2xs"
                        : "border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866] hover:border-[#20252B]/40"
                    }`}
                  >
                    <span className="flex shrink-0 -space-x-1">
                      <span
                        className="h-4 w-4 rounded-full border border-white"
                        style={{ backgroundColor: pal.badgeBg }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-white"
                        style={{ backgroundColor: pal.accentColor }}
                      />
                    </span>
                    <span className="truncate">{pal.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B]">
                <span>Wlasny kolor akcentu</span>
                <input
                  type="color"
                  value={style.accentColor}
                  onChange={(e) =>
                    patchStyle({
                      paletteId: "custom",
                      accentColor: e.target.value,
                      accentDark: e.target.value,
                    })
                  }
                  className="h-7 w-11 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B]">
                <span>Kolor naglowka tabeli / odznaki</span>
                <input
                  type="color"
                  value={style.badgeBg}
                  onChange={(e) =>
                    patchStyle({
                      paletteId: "custom",
                      badgeBg: e.target.value,
                    })
                  }
                  className="h-7 w-11 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
            </div>
          </div>

          <div className="border-t border-[#20252B]/8 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#20252B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.showLogo}
                  onChange={(e) => patchStyle({ showLogo: e.target.checked })}
                  className="h-4 w-4 accent-[#E98636]"
                />
                <span>Pokaz logo w naglowku oferty A4</span>
              </label>

              <div className="flex items-center gap-2">
                <label className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-1 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-[#A94D0E]" />
                  <span>Wgraj logo (PNG/JPG)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleImageUpload(e, "logo")}
                    className="hidden"
                  />
                </label>
                {style.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => patchStyle({ logoDataUrl: null })}
                    className="rounded-full border border-[#9A2C22]/25 bg-[#FBEAE8] px-3 py-1 text-xs font-bold text-[#9A2C22] cursor-pointer"
                  >
                    Usun
                  </button>
                )}
              </div>
            </div>

            {style.logoDataUrl && (
              <div className="flex items-center gap-3 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={style.logoDataUrl}
                  alt="Podglad logo"
                  className="h-12 w-24 rounded-lg border border-[#D8D1C6] bg-white object-contain p-1"
                />
                <span className="text-xs text-[#5A626C]">
                  Logo aktywne na kartce A4 (automatycznie zoptymalizowane do druku PDF).
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: STAMP & HANDWRITTEN SIGNATURE */}
      {activeTab === "stamp" && (
        <div className="space-y-4 rounded-2xl border border-[#20252B]/10 bg-white p-4">
          {/* Stamp Section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#20252B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.showStamp}
                  onChange={(e) =>
                    patchStyle({
                      showStamp: e.target.checked,
                      showSignatures: e.target.checked ? true : style.showSignatures,
                    })
                  }
                  className="h-4 w-4 accent-[#E98636]"
                />
                <span>Pokaz pieczatke firmowa / doradcy na ofercie</span>
              </label>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStampModalOpen(true)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#20252B] px-3.5 py-1 text-xs font-extrabold text-white hover:bg-[#313840] cursor-pointer"
                >
                  <Stamp className="h-3.5 w-3.5 text-[#E98636]" />
                  <span>Kreator pieczatki (PNG)</span>
                </button>
                <label className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-[#A94D0E]" />
                  <span>Wgraj skan PNG</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleImageUpload(e, "stamp")}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {style.showStamp && (
              <div className="space-y-3 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
                {style.stampImageDataUrl ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={style.stampImageDataUrl}
                        alt="Podglad pieczatki"
                        className="h-14 max-w-[180px] rounded-lg border border-[#D8D1C6] bg-white object-contain p-1.5"
                      />
                      <div className="text-xs text-[#4E5866]">
                        <div className="font-extrabold text-[#20252B]">
                          Aktywna pieczatka graficzna PNG
                        </div>
                        <div>Usun ja, jesli wolisz pieczatke tekstowa (4 linie).</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => patchStyle({ stampImageDataUrl: null })}
                      className="rounded-full border border-[#9A2C22]/25 bg-[#FBEAE8] px-3 py-1 text-xs font-bold text-[#9A2C22] cursor-pointer"
                    >
                      Usun skan PNG
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {(["company", "advisor"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => patchStyle({ stampMode: m })}
                            className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                              (style.stampMode || "company") === m
                                ? "bg-[#20252B] text-white"
                                : "border border-[#D8D1C6] bg-white text-[#4E5866]"
                            }`}
                          >
                            {m === "company" ? "Pieczatka firmowa" : "Imienna doradcy"}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {(["classic", "modern", "minimal"] as const).map((sh) => (
                          <button
                            key={sh}
                            type="button"
                            onClick={() => patchStyle({ stampShape: sh })}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                              (style.stampShape || "classic") === sh
                                ? "bg-[#E98636] text-[#20252B]"
                                : "border border-[#D8D1C6] bg-white text-[#4E5866]"
                            }`}
                          >
                            {sh === "classic"
                              ? "Klasyczna"
                              : sh === "modern"
                                ? "Zaokraglona"
                                : "Minimal"}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {STAMP_COLOR_SWATCHES.map((sw) => (
                          <button
                            key={sw.id}
                            type="button"
                            title={sw.label}
                            aria-label={`Kolor pieczatki: ${sw.label}`}
                            onClick={() => patchStyle({ stampColor: sw.hex })}
                            className={`h-6 w-6 rounded-full border cursor-pointer ${
                              (style.stampColor || "#1E3A8A") === sw.hex
                                ? "ring-2 ring-[#E98636] scale-110 border-[#20252B]"
                                : "border-[#D8D1C6]"
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-[11px] font-bold text-[#4E5866]">
                          Linia 1 (Nazwa firmy lub Imie i nazwisko)
                        </span>
                        <input
                          type="text"
                          value={style.stampLine1 ?? ""}
                          onChange={(e) => patchStyle({ stampLine1: e.target.value })}
                          placeholder={previewData.companyName}
                          className={PANEL_INPUT_CLS}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-bold text-[#4E5866]">
                          Linia 2 (Adres lub Stanowisko)
                        </span>
                        <input
                          type="text"
                          value={style.stampLine2 ?? ""}
                          onChange={(e) => patchStyle({ stampLine2: e.target.value })}
                          placeholder={previewData.contactAddress || "Doradca Handlowy"}
                          className={PANEL_INPUT_CLS}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-bold text-[#4E5866]">
                          Linia 3 (NIP / REGON)
                        </span>
                        <input
                          type="text"
                          value={style.stampLine3 ?? ""}
                          onChange={(e) => patchStyle({ stampLine3: e.target.value })}
                          placeholder={
                            previewData.companyNip
                              ? `NIP: ${previewData.companyNip}`
                              : "NIP: 123-456-78-90"
                          }
                          className={PANEL_INPUT_CLS}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-bold text-[#4E5866]">
                          Linia 4 (Telefon / E-mail)
                        </span>
                        <input
                          type="text"
                          value={style.stampLine4 ?? ""}
                          onChange={(e) => patchStyle({ stampLine4: e.target.value })}
                          placeholder={previewData.contactPhone || "Tel.: +48 500 000 000"}
                          className={PANEL_INPUT_CLS}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Signature Section */}
          <div className="border-t border-[#20252B]/8 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#20252B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.showSignatures}
                  onChange={(e) => patchStyle({ showSignatures: e.target.checked })}
                  className="h-4 w-4 accent-[#E98636]"
                />
                <PenTool className="h-3.5 w-3.5 text-[#A94D0E]" />
                <span>Pokaz sekcje podpisow na dole oferty A4</span>
              </label>

              <label className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-[#A94D0E]" />
                <span>Wgraj skan podpisu</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageUpload(e, "signature")}
                  className="hidden"
                />
              </label>
            </div>

            {style.showSignatures && (
              <SignaturePad
                value={style.signatureDataUrl}
                onChange={(sig) => patchStyle({ signatureDataUrl: sig })}
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 4: WATERMARK (TEXT OR IMAGE + INTERACTIVE A4 CONSTRUCTOR) */}
      {activeTab === "watermark" && (
        <div className="space-y-4 rounded-2xl border border-[#20252B]/10 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#20252B] cursor-pointer">
              <input
                type="checkbox"
                checked={style.showWatermark}
                onChange={(e) => patchStyle({ showWatermark: e.target.checked })}
                className="h-4 w-4 accent-[#E98636]"
              />
              <span>Pokaz znak wodny na kartce A4</span>
            </label>

            <button
              type="button"
              onClick={() => {
                if (!style.showWatermark) patchStyle({ showWatermark: true });
                setWatermarkModalOpen(true);
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#E98636] px-3.5 py-1 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer"
            >
              <Move className="h-3.5 w-3.5" />
              <span>Konstruktor na A4 (przeciagnij myszka)</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => patchStyle({ watermarkMode: "text", showWatermark: true })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                style.watermarkMode === "text"
                  ? "bg-[#20252B] text-white"
                  : "border border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866]"
              }`}
            >
              Znak wodny: Tekst
            </button>
            <button
              type="button"
              onClick={() => patchStyle({ watermarkMode: "image", showWatermark: true })}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                style.watermarkMode === "image"
                  ? "bg-[#20252B] text-white"
                  : "border border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866]"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Znak wodny: Obrazek / Logo</span>
            </button>
          </div>

          {style.watermarkMode === "text" ? (
            <label className="block">
              <span className="text-[11px] font-bold text-[#4E5866]">
                Tekst znaku wodnego (np. OFERTA, POUFNE, NORVIL, WYCENA)
              </span>
              <input
                type="text"
                value={style.watermarkText}
                onChange={(e) =>
                  patchStyle({ watermarkText: e.target.value, showWatermark: true })
                }
                placeholder="np. OFERTA HANDLOWA"
                className={PANEL_INPUT_CLS}
              />
            </label>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#D8D1C6] bg-[#FAF8F4] p-3">
              <div className="flex items-center gap-2.5">
                {style.watermarkImageDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={style.watermarkImageDataUrl}
                    alt="Znak wodny"
                    className="h-10 w-16 rounded border border-[#D8D1C6] bg-white object-contain p-1"
                  />
                ) : (
                  <ImageIcon className="h-5 w-5 text-[#7A838E]" />
                )}
                <span className="text-xs font-bold text-[#20252B]">
                  {style.watermarkImageDataUrl
                    ? "Zaladowany obrazek znaku wodnego"
                    : "Wgraj logo lub znak graficzny PNG/JPG"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {style.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      patchStyle({
                        watermarkImageDataUrl: style.logoDataUrl,
                        watermarkMode: "image",
                        showWatermark: true,
                      })
                    }
                    className="rounded-full border border-[#1F4E4A]/30 bg-[#EDF4F2] px-3 py-1 text-[11px] font-bold text-[#1F4E4A] cursor-pointer"
                  >
                    Uzyj mojego logo
                  </button>
                )}
                <label className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-3 py-1 text-[11px] font-extrabold text-white cursor-pointer">
                  <Upload className="h-3 w-3 text-[#E98636]" />
                  <span>Wgraj obraz</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleImageUpload(e, "watermark")}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Quick position & sliders */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                { id: "right", label: "Prawy bok" },
                { id: "left", label: "Lewy bok" },
                { id: "center", label: "Na srodku" },
                { id: "bottom-right", label: "Prawy dol" },
              ] as const
            ).map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() =>
                  patchStyle({ showWatermark: true, watermarkPosition: pos.id })
                }
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  style.watermarkPosition === pos.id
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866]"
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <div className="flex justify-between text-[11px] font-bold text-[#4E5866]">
                <span>Widocznosc</span>
                <span className="tabular-nums text-[#20252B]">
                  {Math.round(style.watermarkOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.04}
                max={0.35}
                step={0.01}
                value={style.watermarkOpacity}
                onChange={(e) =>
                  patchStyle({
                    showWatermark: true,
                    watermarkOpacity: parseFloat(e.target.value),
                  })
                }
                className="mt-1 w-full accent-[#E98636]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] font-bold text-[#4E5866]">
                <span>Rozmiar</span>
                <span className="tabular-nums text-[#20252B]">
                  {Math.round((style.watermarkScale || 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={4}
                step={0.1}
                value={Math.min(4, style.watermarkScale || 1)}
                onChange={(e) =>
                  patchStyle({
                    showWatermark: true,
                    watermarkScale: parseFloat(e.target.value),
                  })
                }
                className="mt-1 w-full accent-[#E98636]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] font-bold text-[#4E5866]">
                <span>Kat obrotu</span>
                <span className="tabular-nums text-[#20252B]">
                  {style.watermarkRotate ?? 0}°
                </span>
              </div>
              <input
                type="range"
                min={-90}
                max={90}
                step={3}
                value={style.watermarkRotate ?? 0}
                onChange={(e) =>
                  patchStyle({
                    showWatermark: true,
                    watermarkPosition: "custom",
                    watermarkX: style.watermarkX ?? 50,
                    watermarkY: style.watermarkY ?? 50,
                    watermarkRotate: parseInt(e.target.value, 10),
                  })
                }
                className="mt-1 w-full accent-[#E98636]"
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 5: OFFER DATA OVERRIDES & SECTION VISIBILITY */}
      {activeTab === "sections" && (
        <div className="space-y-4 rounded-2xl border border-[#20252B]/10 bg-white p-4">
          <div className="rounded-2xl border border-[#E98636]/35 bg-[#FDF3E8]/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
                  Podzial dokumentu na strony A4
                </div>
                <p className="mt-0.5 text-[11px] text-[#4E5866]">
                  Gdy oferta przekracza 1 kartke A4, automatycznie dzieli sie na 2, 3, 4... czytelne strony z numeracja.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => patchStyle({ pageBreakMode: "auto" })}
                  className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                    (style.pageBreakMode ?? "auto") === "auto"
                      ? "bg-[#20252B] text-white"
                      : "border border-[#D8D1C6] bg-white text-[#20252B] hover:border-[#E98636]"
                  }`}
                >
                  Auto-podzial A4 (2, 3, 4...)
                </button>
                <button
                  type="button"
                  onClick={() => patchStyle({ pageBreakMode: "single" })}
                  className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    style.pageBreakMode === "single"
                      ? "bg-[#20252B] text-white"
                      : "border border-[#D8D1C6] bg-white text-[#20252B] hover:border-[#E98636]"
                  }`}
                >
                  1 ciagla strona
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              Widoczne sekcje na dokumencie A4
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  { key: "showCompanySubtitle", label: "Slogan / podtytul firmy" },
                  { key: "showGuaranteeLine", label: "Zielona linia gwarancji" },
                  { key: "showContactBar", label: "Pasek kontaktu (NIP/adres/tel)" },
                  { key: "showClientCard", label: "Karta danych klienta" },
                  { key: "showParamsCard", label: "Karta parametrow wyceny" },
                  { key: "showTableTitle", label: "Naglowek nad tabela" },
                  { key: "showNotes", label: "Ramka uwag i warunkow" },
                  { key: "showFooter", label: "Stopka na dole A4" },
                  { key: "showFooterPhone", label: "Telefon w stopce" },
                  { key: "showFooterEmail", label: "E-mail w stopce" },
                  { key: "showPoweredBy", label: "Dopisek CalcuPDF.com" },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(style[item.key])}
                    onChange={(e) => patchStyle({ [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-[#E98636]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-[#20252B]/8 pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
                Dostosuj teksty i dane naglowka swojej oferty
              </div>
              <span className="text-[10.5px] font-bold text-[#5A626C]">
                (opcjonalne - puste pole zachowuje wartosc firmowa)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">
                  Odznaka dokumentu (prawy gorny rog)
                </span>
                <input
                  type="text"
                  value={overrides.docBadge ?? ""}
                  onChange={(e) => patchOverrides({ docBadge: e.target.value })}
                  placeholder={previewData.docBadge}
                  className={PANEL_INPUT_CLS}
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">
                  Nazwa firmy / oddzialu na ofercie
                </span>
                <input
                  type="text"
                  value={overrides.companyName ?? ""}
                  onChange={(e) => patchOverrides({ companyName: e.target.value })}
                  placeholder={previewData.companyName}
                  className={PANEL_INPUT_CLS}
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">NIP firmy</span>
                <input
                  type="text"
                  value={overrides.companyNip ?? ""}
                  onChange={(e) => patchOverrides({ companyNip: e.target.value })}
                  placeholder={previewData.companyNip || "np. 123-456-78-90"}
                  className={PANEL_INPUT_CLS}
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">Telefon kontaktowy</span>
                <input
                  type="text"
                  value={overrides.contactPhone ?? ""}
                  onChange={(e) => patchOverrides({ contactPhone: e.target.value })}
                  placeholder={previewData.contactPhone}
                  className={PANEL_INPUT_CLS}
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">E-mail kontaktowy</span>
                <input
                  type="text"
                  value={overrides.contactEmail ?? ""}
                  onChange={(e) => patchOverrides({ contactEmail: e.target.value })}
                  placeholder={previewData.contactEmail}
                  className={PANEL_INPUT_CLS}
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">Adres na ofercie</span>
                <input
                  type="text"
                  value={overrides.contactAddress ?? ""}
                  onChange={(e) => patchOverrides({ contactAddress: e.target.value })}
                  placeholder={previewData.contactAddress}
                  className={PANEL_INPUT_CLS}
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">Podpis wystawcy (etykieta)</span>
                <input
                  type="text"
                  value={overrides.issuerSignatureLabel ?? ""}
                  onChange={(e) => patchOverrides({ issuerSignatureLabel: e.target.value })}
                  placeholder={previewData.issuerSignatureLabel}
                  className={PANEL_INPUT_CLS}
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-[#4E5866]">Tytul tabeli wyceny</span>
                <input
                  type="text"
                  value={overrides.tableTitle ?? ""}
                  onChange={(e) => patchOverrides({ tableTitle: e.target.value })}
                  placeholder={previewData.tableTitle}
                  className={PANEL_INPUT_CLS}
                />
              </label>
            </div>

            <label className="block">
              <span className="text-[11px] font-bold text-[#4E5866]">
                Dodatkowe warunki / numer konta / uwagi wlasne na ofercie
              </span>
              <textarea
                rows={2}
                value={overrides.extraNotes ?? ""}
                onChange={(e) => patchOverrides({ extraNotes: e.target.value })}
                placeholder="np. Konto do zaliczki, termin realizacji, indywidualne ustalenia..."
                className={PANEL_INPUT_CLS}
              />
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
              <input
                type="checkbox"
                checked={overrides.nonBindingEstimate ?? previewData.nonBindingEstimate ?? true}
                onChange={(e) => patchOverrides({ nonBindingEstimate: e.target.checked })}
                className="h-4 w-4 accent-[#E98636]"
              />
              <span>
                Klauzula informacyjna (art. 71 KC - dokument nie stanowi oferty wg art. 66 par. 1 KC)
              </span>
            </label>
          </div>
        </div>
      )}

      {/* CANONICAL INTERACTIVE WATERMARK CONSTRUCTOR MODAL */}
      <WatermarkConstructorModal
        open={watermarkModalOpen}
        style={style}
        sheet={<OfferPreviewA4 data={previewData} style={style} />}
        onChange={onChangeStyle}
        onClose={() => setWatermarkModalOpen(false)}
      />

      {/* CANONICAL PNG COMPANY STAMP CREATOR MODAL */}
      <StampCreatorModal
        open={stampModalOpen}
        onClose={() => setStampModalOpen(false)}
        initialCompany={previewData.companyName}
        initialNip={previewData.companyNip || ""}
        initialAddress={previewData.contactAddress || ""}
        initialContact={[previewData.contactPhone, previewData.contactEmail].filter(Boolean).join(" · ")}
        onApply={(pngDataUrl) => {
          patchStyle({
            stampImageDataUrl: pngDataUrl,
            showStamp: true,
            showSignatures: true,
          });
          notify("Wstawiono wygenerowana pieczatke PNG na oferte A4.");
        }}
      />
    </div>
  );
}
