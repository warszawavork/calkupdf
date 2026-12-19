"use client";

import React, { useEffect, useRef, useState } from "react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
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
  History,
  Copy,
  ArrowUp,
  ArrowDown,
  FilePlus2,
  Printer,
  FileJson,
} from "lucide-react";
import {
  CURRENCIES,
  DEFAULT_OFFER_DATA,
  DEFAULT_OFFER_STYLE,
  OfferData,
  OfferItem,
  OfferStyle,
  SavedOfferEntry,
  SavedStylePreset,
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
  STYLE_PALETTES,
} from "@/types/offer";
import { OfferPreviewA4 } from "./OfferPreviewA4";
import { ScaledA4Preview } from "./ScaledA4Preview";
import { SignaturePad } from "./SignaturePad";
import { WatermarkConstructorModal } from "./WatermarkConstructorModal";
import { AdSlot } from "./AdSlot";

const INDUSTRY_TEMPLATES: { label: string; items: OfferItem[] }[] = [
  {
    label: "Budowlanka / Remont",
    items: [
      { id: "t1", title: "Przygotowanie podłoża i gruntowanie", description: "Wyrównanie i grunt głęboko penetrujący", quantity: 1, unit: "kpl.", netPrice: 1800, vatRate: 23 },
      { id: "t2", title: "Układanie płytek gresowych 60×60", description: "Montaż na klej elastyczny C2TE S1 + fugowanie", quantity: 35, unit: "m²", netPrice: 165, vatRate: 23 },
      { id: "t3", title: "Malowanie ścian i sufitów (2 warstwy)", description: "Farba lateksowa zmywalna + zabezpieczenie folią", quantity: 80, unit: "m²", netPrice: 38, vatRate: 23 },
    ],
  },
  {
    label: "IT / Strona WWW",
    items: [
      { id: "t4", title: "Projekt UX/UI strony firmowej (RWD)", description: "Makieta desktop + mobile w nowoczesnym stylu", quantity: 1, unit: "kpl.", netPrice: 2200, vatRate: 23 },
      { id: "t5", title: "Wdrożenie Next.js / CMS + SEO", description: "Szybki kod, formularz kontaktowy, optymalizacja Google", quantity: 1, unit: "kpl.", netPrice: 4500, vatRate: 23 },
      { id: "t6", title: "Konfiguracja domeny, SSL i hostingu", description: "Podpięcie DNS, poczty i Google Search Console", quantity: 1, unit: "szt.", netPrice: 600, vatRate: 23 },
    ],
  },
  {
    label: "Fotografia / Wideo",
    items: [
      { id: "t7", title: "Sesja zdjęciowa biznesowa / produktowa", description: "Do 4 godzin zdjęć na miejscu u klienta", quantity: 1, unit: "dzień", netPrice: 1900, vatRate: 23 },
      { id: "t8", title: "Postprodukcja i retusz (40 zdjęć)", description: "Kolor korekcja, przygotowanie pod WWW i druk", quantity: 40, unit: "szt.", netPrice: 25, vatRate: 23 },
    ],
  },
  {
    label: "Usługi / Sprzątanie",
    items: [
      { id: "t9", title: "Sprzątanie poremontowe kompleksowe", description: "Mycie okien, podłóg, armatury i usuwanie pyłu", quantity: 1, unit: "usł.", netPrice: 1200, vatRate: 23 },
      { id: "t10", title: "Pranie tapicerki i wykładzin", description: "Ekstrakcyjne czyszczenie profesjonalną chemią", quantity: 25, unit: "m²", netPrice: 22, vatRate: 23 },
    ],
  },
];

export type OfferMode = "quick" | "custom";

interface OfferGeneratorProps {
  initialMode: OfferMode;
  initialItems?: OfferItem[] | null;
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
  showNotes: false,
  showSignatures: true,
  showPoweredBy: true,
  showWatermark: false,
};

export function OfferGenerator({
  initialMode,
  initialItems,
  onBack,
}: OfferGeneratorProps) {
  const [mode, setMode] = useState<OfferMode>(initialMode);
  const [data, setData] = useState<OfferData>(() =>
    initialItems && initialItems.length > 0
      ? { ...DEFAULT_OFFER_DATA, items: initialItems }
      : DEFAULT_OFFER_DATA
  );
  const [style, setStyle] = useState<OfferStyle>(
    initialMode === "quick" ? QUICK_WHITE_STYLE : DEFAULT_OFFER_STYLE
  );
  const [activeView, setActiveView] = useState<"edit" | "preview">("edit");
  const [rightTab, setRightTab] = useState<"preview" | "style">(
    initialMode === "custom" ? "style" : "preview"
  );
  const [history, setHistory] = useState<SavedOfferEntry[]>([]);
  const [savedStyles, setSavedStyles] = useState<SavedStylePreset[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showWatermarkConstructor, setShowWatermarkConstructor] = useState(false);
  const [offerSavedNotice, setOfferSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const exportRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const watermarkFileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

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
      const savedHistory = localStorage.getItem(STORAGE_KEY_HISTORY);
      let parsedHistory: SavedOfferEntry[] = [];
      if (savedHistory) {
        parsedHistory = JSON.parse(savedHistory);
        setHistory(parsedHistory);
      }
      const savedStylesRaw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
      let parsedStyles: SavedStylePreset[] = [];
      if (savedStylesRaw) {
        parsedStyles = JSON.parse(savedStylesRaw);
        setSavedStyles(parsedStyles);
      }

      // Auto-load specific offer or style if opened via Start page shortcut (?offerId=... or ?styleId=...)
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const offerId = params.get("offerId");
        const styleId = params.get("styleId");
        if (offerId) {
          const foundOffer = parsedHistory.find((o) => o.id === offerId);
          if (foundOffer) {
            setData(foundOffer.data);
            setStyle(foundOffer.style);
          }
        } else if (styleId) {
          const foundStyle = parsedStyles.find((s) => s.id === styleId);
          if (foundStyle) {
            setStyle(foundStyle.style);
            setData((prev) => ({ ...prev, ...foundStyle.company }));
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [initialMode]);

  const computeTotalGross = (offerData: OfferData) =>
    offerData.items.reduce((sum, item) => {
      const qty = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
      const net = qty * (Number(item.netPrice) || 0);
      return sum + net * (1 + (Number(item.vatRate) || 0) / 100);
    }, 0);

  const handleSaveOfferToHistory = () => {
    const defaultLabel = data.clientName || data.docNumber || "Moja oferta";
    const nameInput =
      typeof window !== "undefined"
        ? window.prompt(
            "Podaj nazwę oferty / szablonu (np. Brama 4m, Remont łazienki, Jan Kowalski):",
            defaultLabel
          )
        : defaultLabel;
    if (nameInput === null) return;
    const customName = nameInput.trim() || defaultLabel;

    const entry: SavedOfferEntry = {
      id: String(Date.now()),
      customName,
      savedAt: new Date().toLocaleString("pl-PL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      docNumber: data.docNumber || "Bez numeru",
      clientName: data.clientName || "Klient",
      currency: data.currency,
      totalGross: Math.round(computeTotalGross(data) * 100) / 100,
      data,
      style,
    };
    const next = [entry, ...history].slice(0, 10);
    setHistory(next);
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
      setOfferSavedNotice(true);
      setTimeout(() => setOfferSavedNotice(false), 2200);
    } catch {
      alert("Brak miejsca w przeglądarce na zapis historii (spróbuj mniejsze logo).");
    }
  };

  const handleLoadHistoryEntry = (entry: SavedOfferEntry, asCopy = false) => {
    setData({
      ...entry.data,
      docNumber: asCopy ? `${entry.data.docNumber}-KOPIA` : entry.data.docNumber,
      issueDate: asCopy
        ? new Date().toISOString().slice(0, 10)
        : entry.data.issueDate,
    });
    setStyle(entry.style);
    setShowHistory(false);
  };

  const handleDeleteHistoryEntry = (id: string) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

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
    const defaultStyleName =
      data.companyName.trim().slice(0, 28) || "Mój styl";
    const styleNameInput =
      typeof window !== "undefined"
        ? window.prompt(
            "Podaj nazwę dla tego stylu (zapisze logo, kolory, znak wodny, podpis i dane firmy):",
            defaultStyleName
          )
        : defaultStyleName;
    if (styleNameInput === null) return;
    const presetName = styleNameInput.trim() || defaultStyleName;

    const companyPayload = {
      companyName: data.companyName,
      companySubtitle: data.companySubtitle,
      guaranteeLine: data.guaranteeLine,
      contactAddress: data.contactAddress,
      contactPhone: data.contactPhone,
      contactEmail: data.contactEmail,
      issuerSignatureLabel: data.issuerSignatureLabel,
    };

    try {
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(style));
      localStorage.setItem(STORAGE_KEY_COMPANY, JSON.stringify(companyPayload));

      const preset: SavedStylePreset = {
        id: Date.now().toString(),
        name: presetName,
        style,
        company: companyPayload,
      };
      const nextStyles = [
        preset,
        ...savedStyles.filter(
          (s) => s.name.toLowerCase() !== presetName.toLowerCase()
        ),
      ].slice(0, 8);
      setSavedStyles(nextStyles);
      localStorage.setItem(STORAGE_KEY_STYLES_LIST, JSON.stringify(nextStyles));

      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      alert("Nie udało się zapisać stylu (np. zbyt duży plik logo).");
    }
  };

  const handleLoadSavedStyle = (preset: SavedStylePreset) => {
    setStyle(preset.style);
    setData((prev) => ({
      ...prev,
      ...preset.company,
    }));
  };

  const handleDeleteSavedStyle = (id: string) => {
    const next = savedStyles.filter((s) => s.id !== id);
    setSavedStyles(next);
    try {
      localStorage.setItem(STORAGE_KEY_STYLES_LIST, JSON.stringify(next));
    } catch {
      /* ignore */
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

  const handleExportBackupJson = () => {
    const payload = JSON.stringify({ data, style }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calcupdf_backup_${(data.docNumber || "oferta").replace(/[^a-zA-Z0-9-_]/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackupJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.data) setData((prev) => ({ ...prev, ...parsed.data }));
        if (parsed.style) setStyle((prev) => ({ ...prev, ...parsed.style }));
      } catch {
        alert("Nieprawidłowy plik kopii zapasowej JSON.");
      }
    };
    reader.readAsText(file);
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
        setShowWatermarkConstructor(true);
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
          quantity: 1,
          unit: "szt.",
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

  const moveItem = (index: number, direction: -1 | 1) => {
    setData((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.items.length) return prev;
      const next = [...prev.items];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, items: next };
    });
  };

  const handleNewOffer = () => {
    // Auto-increment trailing number in docNumber if present
    const nextDocNumber = data.docNumber.replace(/(\d+)$/, (m) =>
      String(Number(m) + 1).padStart(m.length, "0")
    );
    setData((prev) => ({
      ...prev,
      docNumber:
        nextDocNumber !== prev.docNumber
          ? nextDocNumber
          : `OF/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, "0")}/002`,
      issueDate: new Date().toISOString().slice(0, 10),
      clientName: "",
      clientPhone: "",
      clientEmail: "",
      clientLocation: "",
      discountPercent: 0,
      items: [
        {
          id: String(Date.now()),
          title: "",
          description: "",
          quantity: 1,
          unit: "szt.",
          netPrice: 0,
          vatRate: 23,
        },
      ],
    }));
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      const nameParts = [data.docNumber || "oferta", data.clientName]
        .filter(Boolean)
        .join("_");
      await exportElementToPdf(exportRef.current, nameParts);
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
      const nameParts = [data.docNumber || "oferta", data.clientName]
        .filter(Boolean)
        .join("_");
      await exportElementToJpg(exportRef.current, nameParts);
    } catch (err) {
      console.error(err);
      alert("Wystąpił błąd podczas generowania JPG. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
      {/* Ultra-Clean Single-Line Header Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2 shadow-2xs backdrop-blur">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            title="Wróć"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
            {mode === "quick" ? "Szybka Oferta PDF" : "Generator Ofert"}
          </h1>
        </div>

        {/* Clean Quick Pills: Saved Styles + Saved Offers + New */}
        <div className="flex flex-wrap items-center gap-1.5">
          {savedStyles.map((preset) => (
            <span
              key={preset.id}
              className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700"
            >
              <button
                type="button"
                onClick={() => handleLoadSavedStyle(preset)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 hover:bg-amber-50 hover:text-amber-900"
                title={`Wczytaj styl: ${preset.name}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: preset.style.accentColor }}
                />
                {preset.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteSavedStyle(preset.id)}
                className="px-1.5 py-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                title="Usuń styl"
              >
                ×
              </button>
            </span>
          ))}

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
              showHistory
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <History className="h-3.5 w-3.5 text-amber-500" />
            Zapisane ({history.length})
          </button>

          <button
            type="button"
            onClick={handleNewOffer}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Nowa
          </button>

          {/* Mobile/Tablet View Switcher */}
          <div className="inline-flex lg:hidden rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveView("edit")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                activeView === "edit"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600"
              }`}
            >
              Edytuj
            </button>
            <button
              type="button"
              onClick={() => setActiveView("preview")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                activeView === "preview"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600"
              }`}
            >
              Podgląd A4
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible History Drawer */}
      {showHistory && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Ostatnie zapisane oferty (w Twojej przeglądarce)
            </h2>
            <span className="text-xs text-slate-400">Maks. 10 ostatnich</span>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500">
              Brak zapisanych ofert. Kliknij „Zapisz ofertę”, aby móc później do niej wrócić lub ją zduplikować.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900">
                      {entry.docNumber} · {entry.clientName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {entry.totalGross.toLocaleString("pl-PL")} {entry.currency} brutto · {entry.savedAt}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleLoadHistoryEntry(entry, false)}
                      className="rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                      title="Wczytaj do edycji"
                    >
                      Otwórz
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadHistoryEntry(entry, true)}
                      className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                      title="Duplikuj jako nową ofertę"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistoryEntry(entry.id)}
                      className="rounded border border-slate-200 bg-white p-1 text-slate-400 hover:text-red-600"
                      title="Usuń z historii"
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

      {/* Main Layout: Desktop always 2-column (Editor left + Sticky Live A4 / Style right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_460px] xl:grid-cols-[1fr_540px]">
        {/* LEFT / MAIN AREA — independent scroll when cursor is over left column */}
        <div className="min-w-0 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2">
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
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    3. Pozycje oferty (ręczne dodawanie)
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs">
                      <span className="font-medium text-slate-500">Rabat %</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="1"
                        value={data.discountPercent}
                        onChange={(e) =>
                          setData({
                            ...data,
                            discountPercent: Math.min(
                              100,
                              Math.max(0, parseFloat(e.target.value) || 0)
                            ),
                          })
                        }
                        className="w-11 text-right font-semibold text-slate-900 focus:outline-none"
                      />
                    </div>
                    <select
                      value={data.currency}
                      onChange={(e) =>
                        setData({ ...data, currency: e.target.value })
                      }
                      aria-label="Waluta"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:outline-none"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addItem}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Dodaj pozycję
                    </button>
                  </div>
                </div>

                {/* Quick 1-click Industry Templates */}
                <div className="mb-4 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-400 mr-1">
                    Szablon:
                  </span>
                  {INDUSTRY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() =>
                        setData((prev) => ({ ...prev, items: tpl.items }))
                      }
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-slate-900 hover:bg-white hover:text-slate-900 transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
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
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_72px_72px_108px_76px_36px]">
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
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            Ilość
                          </label>
                          <input
                            type="number"
                            min={0.01}
                            step="any"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(item.id, {
                                quantity: parseFloat(e.target.value) || 1,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            Jedn.
                          </label>
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) =>
                              updateItem(item.id, { unit: e.target.value })
                            }
                            placeholder="szt."
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            Cena netto ({data.currency})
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
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            VAT (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            list="calcupdf-offer-vat-presets"
                            value={item.vatRate}
                            onChange={(e) =>
                              updateItem(item.id, {
                                vatRate: Math.max(
                                  0,
                                  Math.min(100, parseFloat(e.target.value) || 0)
                                ),
                              })
                            }
                            placeholder="np. 23"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                          <datalist id="calcupdf-offer-vat-presets">
                            <option value="23">23% (PL)</option>
                            <option value="8">8% (PL)</option>
                            <option value="5">5% (PL / UK)</option>
                            <option value="0">0% (Export)</option>
                            <option value="21">21% (LT / CZ / NL / ES)</option>
                            <option value="20">20% (UK / FR / AT)</option>
                            <option value="19">19% (DE)</option>
                            <option value="9">9% (LT / NL)</option>
                            <option value="7">7% (DE)</option>
                          </datalist>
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
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateItem(item.id, { description: e.target.value })
                          }
                          placeholder="Opcjonalny krótki opis szczegółowy pod nazwą pozycji..."
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 focus:border-slate-900 focus:outline-none"
                        />
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveItem(idx, -1)}
                            disabled={idx === 0}
                            title="Przesuń wyżej"
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(idx, 1)}
                            disabled={idx === data.items.length - 1}
                            title="Przesuń niżej"
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Section 4: Optional Notes / Payment Terms / Bank Account */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    4. Uwagi / Numer konta / Warunki płatności
                  </h2>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={style.showNotes}
                      onChange={(e) =>
                        setStyle({ ...style, showNotes: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    Pokaż na A4
                  </label>
                </div>
                {style.showNotes && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={data.notesTitle}
                      onChange={(e) =>
                        setData({ ...data, notesTitle: e.target.value })
                      }
                      placeholder="Nagłówek sekcji (np. Uwagi i warunki płatności)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      value={data.notesText}
                      onChange={(e) =>
                        setData({ ...data, notesText: e.target.value })
                      }
                      placeholder="np. Zaliczka 30%, numer konta bankowego, termin realizacji..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                )}
              </section>

              {/* Bottom Action Dock: Symmetrical 2-row control bar */}
              <div className="obsidian-2k27 rounded-2xl p-4 sm:p-5 text-white space-y-3">
                {/* Row 1: Style & Offer Save — crisp 4-column symmetrical grid */}
                <div className="grid grid-cols-2 gap-2 border-b border-white/10 pb-3 sm:grid-cols-4">
                  {mode === "custom" && (
                    <>
                      <button
                        type="button"
                        onClick={handleSaveToBrowser}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20"
                      >
                        {savedNotice ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Zapisano!
                          </>
                        ) : (
                          <>
                            <Save className="h-3.5 w-3.5 text-amber-400" />
                            Zapisz styl
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleResetStyle}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset stylu
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleNewOffer}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Nowa oferta
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveOfferToHistory}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-2 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
                  >
                    {offerSavedNotice ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Zapisano!
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5 text-amber-400" />
                        Zapisz ofertę
                      </>
                    )}
                  </button>
                </div>

                {/* Row 2: Export & Print */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20"
                  >
                    <Printer className="h-4 w-4" />
                    Drukuj
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJPG}
                    disabled={exporting !== null}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white px-4 py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <ImageIcon className="h-4 w-4" />
                    {exporting === "jpg" ? "Generowanie..." : "Pobierz JPG"}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPDF}
                    disabled={exporting !== null}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md hover:from-amber-600 hover:to-orange-600 disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    {exporting === "pdf" ? "Generowanie..." : "Pobierz PDF A4"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Mobile / Tablet Auto-Scaled A4 Preview */
            <div className="rounded-xl border border-slate-200 bg-slate-200/70 p-3 sm:p-5">
              <ScaledA4Preview data={data} style={style} />
            </div>
          )}
        </div>

        {/* RIGHT STICKY PANEL: Independent scroll when cursor is over right column */}
        <aside className="lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 pb-24 space-y-4">
          {/* Tab bar on desktop when in Custom mode (in Quick mode, always show Live A4 Preview!) */}
          {mode === "custom" ? (
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setRightTab("preview")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  rightTab === "preview"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Podgląd A4 na żywo
              </button>
              <button
                type="button"
                onClick={() => setRightTab("style")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  rightTab === "style"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                Twój styl oferty
              </button>
            </div>
          ) : (
            <div className="hidden lg:flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Eye className="h-3.5 w-3.5 text-amber-600" />
                Podgląd A4 na żywo
              </span>
              <span className="text-[11px] text-slate-400">Aktualizuje się automatycznie</span>
            </div>
          )}

          {/* LIVE A4 PREVIEW (desktop side-by-side) */}
          {(mode === "quick" || rightTab === "preview") && (
            <div className="hidden lg:block rounded-xl border border-slate-200 bg-slate-200/70 p-3">
              <ScaledA4Preview data={data} style={style} />
            </div>
          )}

          {/* STYLE SIDEBAR (Custom mode, Style tab) */}
          {mode === "custom" && rightTab === "style" && (
            <div className="space-y-4">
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
              <div className="flex items-center gap-2">
                {style.logoDataUrl && (
                  <div
                    className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-emerald-300 bg-white p-1 shadow-xs"
                    title="Wgrane logo firmy"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={style.logoDataUrl}
                      alt="Podgląd logo"
                      className="max-h-full max-w-full object-contain"
                    />
                    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </div>
                )}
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
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-500 hover:bg-red-50 hover:text-red-600"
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
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setStyle({ ...style, showWatermark: checked });
                      if (checked) setShowWatermarkConstructor(true);
                    }}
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
                      <div className="flex items-center gap-2">
                        {style.watermarkImageDataUrl && (
                          <div
                            className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-emerald-300 bg-white p-1 shadow-xs"
                            title="Wgrany znak wodny"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={style.watermarkImageDataUrl}
                              alt="Podgląd znaku wodnego"
                              className="max-h-full max-w-full object-contain"
                            />
                            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                          </div>
                        )}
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
                            className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-500 hover:bg-red-50 hover:text-red-600"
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
                      min={0.4}
                      max={4}
                      step={0.1}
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

                  {/* Open Interactive A4 Watermark Constructor */}
                  <button
                    type="button"
                    onClick={() => setShowWatermarkConstructor(true)}
                    className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-amber-300 shadow-xs transition-colors hover:bg-slate-800"
                  >
                    Otwórz konstruktor na dokumencie A4 →
                  </button>

                  {/* Watermark Position Selector */}
                  <div>
                    <div className="mb-1 text-[11px] text-slate-500">
                      Pozycja znaku na stronie A4
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: "right", label: "Prawy bok" },
                          { id: "left", label: "Lewy bok" },
                          { id: "center", label: "Na środku" },
                          { id: "bottom-right", label: "Prawy dół" },
                        ] as const
                      ).map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() =>
                            setStyle({ ...style, watermarkPosition: pos.id })
                          }
                          className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                            (style.watermarkPosition || "right") === pos.id
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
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
                { key: "showNotes", label: "Uwagi / Konto / Warunki płatności" },
                { key: "showSignatures", label: "Miejsca na podpisy na dole" },
                { key: "showFooter", label: "Stopka na dole strony" },
                { key: "showFooterPhone", label: "Stopka: numer telefonu" },
                { key: "showFooterEmail", label: "Stopka: adres e-mail" },
                { key: "showPoweredBy", label: "Podpis CalcuPDF.com w stopce" },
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

          {/* Company Rubber Stamp Generator */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Pieczątka firmowa na PDF
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={style.showStamp}
                  onChange={(e) =>
                    setStyle({
                      ...style,
                      showStamp: e.target.checked,
                      showSignatures: e.target.checked ? true : style.showSignatures,
                    })
                  }
                  className="rounded border-slate-300"
                />
                Włącz
              </label>
            </div>
            {style.showStamp && (() => {
              const sColor = style.stampColor || "#1E3A8A";
              const sShape = style.stampShape || "classic";
              const l1 = style.stampLine1?.trim() || data.companyName;
              const l2 = style.stampLine2?.trim() || (style.stampMode === "advisor" ? "" : data.contactAddress);
              const l3 = style.stampLine3?.trim() || style.stampNip;
              const l4 = style.stampLine4?.trim() || (style.stampMode === "advisor" ? "" : (data.contactPhone ? `Tel.: ${data.contactPhone}` : ""));

              return (
              <div className="space-y-3 pt-1">
                {/* Live Stamp Preview Box */}
                <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/80 py-3.5 px-3">
                  <div
                    style={{
                      border: sShape === "minimal" ? "none" : `1.5px solid ${sColor}`,
                      borderTop: sShape === "minimal" ? `2px solid ${sColor}` : undefined,
                      borderBottom: sShape === "minimal" ? `2px solid ${sColor}` : undefined,
                      outline: sShape === "classic" ? `1px solid ${sColor}` : "none",
                      outlineOffset: sShape === "classic" ? "2px" : undefined,
                      borderRadius: sShape === "modern" ? "8px" : "0px",
                      padding: "6px 12px",
                      color: sColor,
                      fontSize: "9.5px",
                      lineHeight: 1.3,
                      textAlign: "center",
                      transform: "rotate(-2deg)",
                      opacity: 0.88,
                      maxWidth: "220px",
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: "10.5px" }}>{l1 || "NAZWA FIRMY / DORADCA"}</div>
                    {l2 && <div>{l2}</div>}
                    {l3 && <div style={{ fontWeight: 700 }}>{l3}</div>}
                    {l4 && <div>{l4}</div>}
                  </div>
                </div>

                {/* Preset Mode Switch: Firma vs Doradca */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setStyle({
                        ...style,
                        stampMode: "company",
                        stampLine1: data.companyName,
                        stampLine2: data.contactAddress,
                        stampLine3: style.stampNip || "NIP: 123-456-78-90",
                        stampLine4: data.contactPhone ? `Tel.: ${data.contactPhone}` : "",
                      })
                    }
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                      (style.stampMode || "company") === "company"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Pieczątka firmowa
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStyle({
                        ...style,
                        stampMode: "advisor",
                        stampLine1: "DORADCA KLIENTA",
                        stampLine2: "Jan Kowalski",
                        stampLine3: data.contactPhone ? `Tel.: ${data.contactPhone}` : "Tel.: +48 500 000 000",
                        stampLine4: data.contactEmail || "doradca@firma.pl",
                      })
                    }
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                      style.stampMode === "advisor"
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Imienna (Doradca)
                  </button>
                </div>

                {/* Ink Color & Shape */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {[
                      { hex: "#1E3A8A", label: "Granat" },
                      { hex: "#B91C1C", label: "Czerwień" },
                      { hex: "#065F46", label: "Zieleń" },
                      { hex: "#0F172A", label: "Czerń" },
                    ].map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        title={`Tusz: ${c.label}`}
                        onClick={() => setStyle({ ...style, stampColor: c.hex })}
                        className={`h-5 w-5 rounded-full transition-transform ${
                          sColor === c.hex ? "scale-110 ring-2 ring-amber-500 ring-offset-1" : "opacity-75 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: "classic", label: "Klasyk" },
                        { id: "modern", label: "Zaokr." },
                        { id: "minimal", label: "Linie" },
                      ] as const
                    ).map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => setStyle({ ...style, stampShape: sh.id })}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          sShape === sh.id
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {sh.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4 Live Editable Stamp Lines */}
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={style.stampLine1 ?? ""}
                    onChange={(e) => setStyle({ ...style, stampLine1: e.target.value })}
                    placeholder={data.companyName || "Linia 1 (Nazwa firmy / DORADCA)"}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                  />
                  <input
                    type="text"
                    value={style.stampLine2 ?? ""}
                    onChange={(e) => setStyle({ ...style, stampLine2: e.target.value })}
                    placeholder={data.contactAddress || "Linia 2 (Adres / Imię i nazwisko)"}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={style.stampLine3 ?? style.stampNip}
                    onChange={(e) => setStyle({ ...style, stampLine3: e.target.value, stampNip: e.target.value })}
                    placeholder="Linia 3 (NIP / REGON / Telefon)"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={style.stampLine4 ?? ""}
                    onChange={(e) => setStyle({ ...style, stampLine4: e.target.value })}
                    placeholder="Linia 4 (Tel. / E-mail / www)"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>
              );
            })()}
          </div>

          {/* Handwritten Signature Pad */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <SignaturePad
              value={style.signatureDataUrl}
              onChange={(url) =>
                setStyle((prev) => ({
                  ...prev,
                  signatureDataUrl: url,
                  showSignatures: url ? true : prev.showSignatures,
                }))
              }
            />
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

            <input
              ref={backupInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportBackupJson}
              className="hidden"
            />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleExportBackupJson}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
              >
                <FileJson className="h-3.5 w-3.5" />
                Kopia JSON
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5" />
                Wczytaj JSON
              </button>
            </div>
          </div>
            </div>
          )}
        </aside>
      </div>

      {/* A4 Overflow Hint when many items */}
      {data.items.length > 10 && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Masz już <strong>{data.items.length} pozycji</strong> w ofercie —
          sprawdź na <strong>Podglądzie A4</strong>, czy całość mieści się
          wygodnie na jednej stronie (możesz skrócić opisy lub ukryć niepotrzebne
          sekcje w prawym panelu).
        </div>
      )}

      {/* AdSense-ready Horizontal Slot between Generator & SEO Guide */}
      <div className="mt-8">
        <AdSlot variant="leaderboard" slotId="offer-mid-leaderboard" />
      </div>

      {/* SEO & AdSense Value Guide + FAQ below Offer Generator */}
      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          Jak stworzyć skuteczną ofertę handlową A4? (Poradnik i FAQ)
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 text-xs text-slate-600 leading-relaxed">
          <div>
            <h3 className="font-bold text-slate-900 mb-1.5">
              1. Co musi zawierać dobra oferta?
            </h3>
            <p>
              Czytelny numer oferty, datę wystawienia i termin ważności (np. 7
              lub 14 dni), dane kontaktowe wykonawcy, przejrzystą tabelę z
              rozbiciem na Netto, VAT i Brutto oraz warunki płatności lub
              zaliczki.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-slate-900 mb-1.5">
              2. Dlaczego warto dodać logo i własny styl?
            </h3>
            <p>
              Spójna kolorystyka, logo firmy i dyskretny znak wodny zwiększają
              wiarygodność wyceny w oczach klienta. W CalcuPDF zapisujesz swój
              styl raz w przeglądarce i korzystasz z niego przy każdej kolejnej
              ofercie.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-slate-900 mb-1.5">
              3. Prywatność 100% w przeglądarce
            </h3>
            <p>
              Wszystkie kwoty, dane klientów i wgrane pliki graficzne zostają
              wyłącznie na Twoim komputerze lub telefonie. Pliki PDF i JPG są
              generowane lokalnie bez wysyłania danych na zewnętrzne serwery.
            </p>
          </div>
        </div>
      </section>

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

      <WatermarkConstructorModal
        open={showWatermarkConstructor}
        data={data}
        style={style}
        onChange={(next) => setStyle(next)}
        onClose={() => setShowWatermarkConstructor(false)}
      />

      {(savedNotice || offerSavedNotice) && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 animate-fade-in rounded-full border border-emerald-400/40 bg-slate-950/95 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>
            {savedNotice
              ? "Styl zapisany! Skrót pojawił się na stronie Start ✓"
              : "Oferta zapisana! Skrót pojawił się na stronie Start ✓"}
          </span>
        </div>
      )}
    </div>
  );
}
