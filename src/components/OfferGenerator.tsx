"use client";

import React, { useDeferredValue, useEffect, useRef, useState } from "react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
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
  Palette,
  Sliders,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  History,
  Copy,
  ArrowUp,
  ArrowDown,
  FilePlus2,
  Printer,
  FileJson,
  Receipt,
  ClipboardCheck,
  Calculator,
  X,
  Undo2,
  Redo2,
  Mail,
  Stamp,
  Loader2,
  SearchCheck,
  ChevronDown,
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
import {
  cloneOfferItems,
  computeOfferSummary,
  incrementOfferDocNumber,
} from "@/lib/offerMath";
import {
  stageInvoiceDraftFromOffer,
  TRANSFER_OFFER_3D_ATTACH_KEY,
  TRANSFER_OFFER_ITEMS_KEY,
} from "@/lib/calcStorage";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { hydrateFromIdbIfMissing, saveMirroredJson } from "@/lib/idbMirror";
import { upsertSavedEntry } from "@/lib/localStorageHealth";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { SaveToast } from "./SaveToast";
import { OfferPreviewA4 } from "./OfferPreviewA4";
import { ScaledA4Preview } from "./ScaledA4Preview";
import { AdSlot } from "./AdSlot";
import { BookOpen } from "lucide-react";
import { CatalogItem, loadCatalogItems } from "@/lib/catalog";
import {
  CompanyEmployee,
  loadActiveEmployeeId,
  loadCompanyEmployees,
  saveActiveEmployeeId,
} from "@/lib/companyTeam";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";
import { useUndoRedo } from "@/lib/useUndoRedo";
import { MobileGeneratorBar } from "./MobileGeneratorBar";
import { DefaultStyleBar } from "./DefaultStyleBar";

const SignaturePad = dynamic(
  () => import("./SignaturePad").then((m) => m.SignaturePad),
  { ssr: false }
);
const WatermarkConstructorModal = dynamic(
  () => import("./WatermarkConstructorModal").then((m) => m.WatermarkConstructorModal),
  { ssr: false }
);
const CatalogPickerModal = dynamic(
  () => import("./CatalogPickerModal").then((m) => m.CatalogPickerModal),
  { ssr: false }
);
const EmailCopyModal = dynamic(
  () => import("./EmailCopyModal").then((m) => m.EmailCopyModal),
  { ssr: false }
);
const StampCreatorModal = dynamic(
  () => import("./StampCreatorModal").then((m) => m.StampCreatorModal),
  { ssr: false }
);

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
  showCompanySubtitle: true,
  showGuaranteeLine: false,
  showContactBar: true,
  showClientCard: true,
  showParamsCard: false,
  showNotes: true,
  showSignatures: true,
  showPoweredBy: true,
  showWatermark: false,
};

const INPUT_CLS =
  "w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3.5 py-2.5 text-[15px] font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20";
const INPUT_SM_CLS =
  "w-full rounded-lg border border-slate-300/90 bg-slate-50/75 px-2.5 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20";
const LABEL_CLS = "mb-1.5 block text-[12.5px] font-bold tracking-tight text-slate-700";
const CARD_CLS =
  "rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#10141B] p-5 shadow-xs card-3d";
const SIDE_CARD_CLS =
  "rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#10141B] p-4 shadow-xs card-3d";
const SECTION_HEADING_CLS =
  "flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900 dark:text-[#F6F5F2]";

function OfferNumberInput({
  value,
  min = 0,
  max,
  step = "any",
  fallback = 0,
  list,
  placeholder,
  className,
  ariaLabel,
  onCommit,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: string;
  fallback?: number;
  list?: string;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  const clampNum = (num: number) => {
    let clamped = Math.max(min, num);
    if (typeof max === "number") clamped = Math.min(max, clamped);
    return clamped;
  };

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      list={list}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={draft !== null ? draft : String(value)}
      onFocus={() => setDraft(String(value))}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const normalized = raw.replace(",", ".").trim();
        if (normalized !== "") {
          const parsed = Number(normalized);
          if (Number.isFinite(parsed)) {
            onCommit(clampNum(parsed));
          }
        }
      }}
      onBlur={() => {
        if (draft !== null) {
          const normalized = draft.replace(",", ".").trim();
          const parsed = Number(normalized);
          if (normalized === "" || !Number.isFinite(parsed)) {
            onCommit(clampNum(fallback));
          } else {
            onCommit(clampNum(parsed));
          }
        }
        setDraft(null);
      }}
      className={className}
    />
  );
}

export function OfferGenerator({
  initialMode,
  initialItems,
  onBack,
}: OfferGeneratorProps) {
  const router = useRouter();
  const [mode, setMode] = useState<OfferMode>(initialMode);
  const [data, setData] = useState<OfferData>(() =>
    initialItems && initialItems.length > 0
      ? { ...DEFAULT_OFFER_DATA, items: initialItems }
      : DEFAULT_OFFER_DATA
  );
  const [style, setStyle] = useState<OfferStyle>(
    initialMode === "quick" ? QUICK_WHITE_STYLE : DEFAULT_OFFER_STYLE
  );
  const deferredData = useDeferredValue(data);
  const deferredStyle = useDeferredValue(style);
  const [activeView, setActiveView] = useState<"edit" | "preview">("edit");
  const [styleSubTab, setStyleSubTab] = useState<"brand" | "stamp" | "sections">("brand");
  const [openSections, setOpenSections] = useState({
    s1: true,
    s2: true,
    s3: true,
    s4: false,
    s5: initialMode === "custom",
  });
  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const [history, setHistory] = useState<SavedOfferEntry[]>([]);
  const [savedStyles, setSavedStyles] = useState<SavedStylePreset[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showWatermarkConstructor, setShowWatermarkConstructor] = useState(false);
  const [offerSavedNotice, setOfferSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [lastExported, setLastExported] = useState<"pdf" | "jpg" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [activeOfferId, setActiveOfferId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [savePrompt, setSavePrompt] = useState<{
    kind: "offer" | "style";
    name: string;
    mode: "overwrite" | "copy";
  } | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string>("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setEmployees(loadCompanyEmployees());
      setActiveEmployeeId(loadActiveEmployeeId() ?? "");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSwitchOfferEmployee = (empId: string) => {
    setActiveEmployeeId(empId);
    saveActiveEmployeeId(empId || null);
    const emp = employees.find((e) => e.id === empId);
    if (!emp) return;
    setStyle((prev) => ({
      ...prev,
      signatureDataUrl: emp.signatureDataUrl || prev.signatureDataUrl,
      showSignatures: true,
      showStamp: true,
      stampMode: "advisor",
      stampLine1: emp.role.toUpperCase() || "DORADCA KLIENTA",
      stampLine2: emp.fullName,
      stampLine3: emp.phone ? `Tel.: ${emp.phone}` : data.contactPhone,
      stampLine4: emp.email || data.contactEmail,
    }));
  };
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showStampModal, setShowStampModal] = useState(false);
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
  const [mfLoadingTarget, setMfLoadingTarget] = useState<"company" | "client" | null>(null);
  const [mfStatusNotice, setMfStatusNotice] = useState<{
    target: "company" | "client";
    statusVat: string;
    name: string;
  } | null>(null);

  const announceVisualChange = (_label: string) => {
    void _label;
    /* Mini preview removed per user request; live A4 tab updates immediately */
  };

  const handleLookupNipFromMf = async (target: "company" | "client") => {
    const rawNip = target === "company" ? data.companyNip ?? "" : data.clientNip ?? "";
    const digits = rawNip.replace(/[^0-9]/g, "");
    if (digits.length !== 10) {
      showUiError(
        target === "company"
          ? "Wpisz poprawny 10-cyfrowy polski NIP firmy, aby pobrać dane z MF."
          : "Wpisz poprawny 10-cyfrowy polski NIP klienta, aby pobrać dane z MF."
      );
      return;
    }

    setMfLoadingTarget(target);
    setMfStatusNotice(null);
    try {
      const res = await fetch(`/api/vat-check?nip=${encodeURIComponent(digits)}`);
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showUiError(json?.error || "Nie znaleziono firmy na Białej Liście VAT MF.");
        return;
      }

      const formattedNip: string = json.nip || digits;
      const fetchedName: string = json.name || "";
      const fetchedAddress: string = json.workingAddress || "";
      const statusVat: string = json.statusVat || "Zweryfikowano";

      if (target === "company") {
        setData((prev) => ({
          ...prev,
          companyName: fetchedName || prev.companyName,
          companyNip: formattedNip,
          contactAddress: fetchedAddress || prev.contactAddress,
          ...(statusVat.toLowerCase().includes("zwolniony") ? { vatExempt: true } : {}),
        }));
        setStyle((prev) => ({
          ...prev,
          stampNip: `NIP: ${formattedNip}`,
        }));
      } else {
        setData((prev) => ({
          ...prev,
          clientName: fetchedName || prev.clientName,
          clientNip: formattedNip,
          clientLocation: fetchedAddress || prev.clientLocation,
        }));
      }

      setMfStatusNotice({ target, statusVat, name: fetchedName });
    } catch {
      showUiError("Błąd połączenia z Białą Listą VAT Ministerstwa Finansów.");
    } finally {
      setMfLoadingTarget(null);
    }
  };

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.classList.add("has-editor-dock");
    return () => {
      document.body.classList.remove("has-editor-dock");
    };
  }, []);

  const exportRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const watermarkFileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const lastSavedSnapshotRef = useRef<string>("");

  const { canUndo, canRedo, undo, redo } = useUndoRedo({
    value: data,
    onChange: setData,
  });

  useEffect(() => {
    if (!showPdfPreviewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowPdfPreviewModal(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showPdfPreviewModal]);

  useUnsavedGuard(isDirty);

  const showUiError = (msg: string) => {
    setUiError(msg);
    window.setTimeout(() => {
      setUiError((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  // Load saved style & company profile from localStorage on mount (only apply saved style in custom mode)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (initialMode === "custom") {
          const savedStyle = localStorage.getItem(STORAGE_KEY_STYLE);
          if (savedStyle) {
            setStyle((prev) => ({ ...prev, ...JSON.parse(savedStyle) }));
          }
        }
        setCatalogItems(loadCatalogItems());
        const savedCompany = localStorage.getItem(STORAGE_KEY_COMPANY);
        if (savedCompany) {
          const parsed = JSON.parse(savedCompany);
          setData((prev) => ({
            ...prev,
            companyName: parsed.companyName ?? prev.companyName,
            companyNip: parsed.companyNip ?? prev.companyNip,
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
        } else {
          void hydrateFromIdbIfMissing(STORAGE_KEY_HISTORY).then((idbRaw) => {
            if (!idbRaw) return;
            try {
              const recovered = JSON.parse(idbRaw) as SavedOfferEntry[];
              if (Array.isArray(recovered)) setHistory(recovered);
            } catch {
              /* ignore malformed backup */
            }
          });
        }
        const savedStylesRaw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
        let parsedStyles: SavedStylePreset[] = [];
        if (savedStylesRaw) {
          parsedStyles = JSON.parse(savedStylesRaw);
          setSavedStyles(parsedStyles);
        } else {
          void hydrateFromIdbIfMissing(STORAGE_KEY_STYLES_LIST).then((idbRaw) => {
            if (!idbRaw) return;
            try {
              const recovered = JSON.parse(idbRaw) as SavedStylePreset[];
              if (Array.isArray(recovered)) setSavedStyles(recovered);
            } catch {
              /* ignore malformed backup */
            }
          });
        }

        // Auto-load specific offer, style, or transferred calculator/configurator items
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const offerId = params.get("offerId");
          const styleId = params.get("styleId");
          if (params.get("fromTransfer") === "1") {
            const rawTransfer = localStorage.getItem(TRANSFER_OFFER_ITEMS_KEY);
            const rawAttach = localStorage.getItem(TRANSFER_OFFER_3D_ATTACH_KEY);
            let parsedAttach: { dataUrl?: string; caption?: string } | null = null;
            if (rawAttach) {
              try {
                parsedAttach = JSON.parse(rawAttach);
                localStorage.removeItem(TRANSFER_OFFER_3D_ATTACH_KEY);
              } catch {
                parsedAttach = null;
              }
            }
            if (rawTransfer || parsedAttach?.dataUrl) {
              const items = rawTransfer ? (JSON.parse(rawTransfer) as OfferItem[]) : null;
              setData((prev) => ({
                ...prev,
                items: Array.isArray(items) && items.length > 0 ? items : prev.items,
                attachment3dDataUrl: parsedAttach?.dataUrl || prev.attachment3dDataUrl,
                attachment3dCaption: parsedAttach?.caption || prev.attachment3dCaption,
              }));
            }
          } else if (offerId) {
            const foundOffer = parsedHistory.find((o) => o.id === offerId);
            if (foundOffer) {
              setData(foundOffer.data);
              setStyle(foundOffer.style);
              setActiveOfferId(foundOffer.id);
              lastSavedSnapshotRef.current = JSON.stringify({
                data: foundOffer.data,
                style: foundOffer.style,
              });
              setIsDirty(false);
            }
          } else if (styleId) {
            const foundStyle = parsedStyles.find((s) => s.id === styleId);
            if (foundStyle) {
              setStyle(foundStyle.style);
              setData((prev) => ({ ...prev, ...foundStyle.company }));
            }
          } else if (params.get("offerDraft") === "1") {
            const rawDraft = localStorage.getItem("calcupdf_offer_draft_v1");
            if (rawDraft) {
              const parsedDraft = JSON.parse(rawDraft);
              if (parsedDraft?.data) setData(parsedDraft.data);
              if (parsedDraft?.style) setStyle(parsedDraft.style);
            }
          }
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialMode]);

  // Live-refresh saved offers, styles, and catalog when another device syncs via Google Cloud
  useEffect(() => {
    const onCloudSync = () => {
      try {
        const rawHistory = localStorage.getItem(STORAGE_KEY_HISTORY);
        setHistory(rawHistory ? (JSON.parse(rawHistory) as SavedOfferEntry[]) : []);
        const rawStyles = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
        setSavedStyles(rawStyles ? (JSON.parse(rawStyles) as SavedStylePreset[]) : []);
        setCatalogItems(loadCatalogItems());
      } catch {
        /* ignore malformed storage */
      }
    };
    window.addEventListener("calcupdf-workspace-sync", onCloudSync);
    return () => window.removeEventListener("calcupdf-workspace-sync", onCloudSync);
  }, []);

  // Auto-save active offer draft whenever user customizes fields away from defaults
  useEffect(() => {
    const isModified =
      data.clientName !== DEFAULT_OFFER_DATA.clientName ||
      data.companyName !== DEFAULT_OFFER_DATA.companyName ||
      data.docNumber !== DEFAULT_OFFER_DATA.docNumber ||
      data.notesText !== DEFAULT_OFFER_DATA.notesText ||
      JSON.stringify(data.items) !== JSON.stringify(DEFAULT_OFFER_DATA.items) ||
      Boolean(style.logoDataUrl) ||
      Boolean(style.signatureDataUrl);

    if (!isModified) return;
    const currentSnapshot = JSON.stringify({ data, style });
    if (lastSavedSnapshotRef.current && currentSnapshot !== lastSavedSnapshotRef.current) {
      setIsDirty(true);
    } else if (!lastSavedSnapshotRef.current) {
      setIsDirty(true);
    }
    const timer = window.setTimeout(() => {
      try {
        const { totalGross } = computeOfferSummary(data);
        const draftRes = saveMirroredJson(
          "calcupdf_offer_draft_v1",
          JSON.stringify({
            updatedAt: new Date().toISOString(),
            totalGross: Math.round(totalGross * 100) / 100,
            data,
            style,
          })
        );
        if (!draftRes.localOk && draftRes.quotaExceeded) {
          showUiError("Pamięć przeglądarki jest prawie pełna — zapisz ofertę lub pobierz kopię JSON w Moim Biurku.");
        }
      } catch {
        /* ignore serialization errors */
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [data, style]);

  const liveTotalGross = Math.round(computeOfferSummary(data).totalGross * 100) / 100;
  const formattedLiveTotal = liveTotalGross.toLocaleString("pl-PL", {
    minimumFractionDigits: Math.abs(liveTotalGross - Math.round(liveTotalGross)) < 0.001 ? 0 : 2,
    maximumFractionDigits: 2,
  });

  const handleSaveOfferToHistory = () => {
    const existing = activeOfferId ? history.find((h) => h.id === activeOfferId) : null;
    const defaultLabel =
      existing?.customName || data.clientName.trim() || data.docNumber.trim() || "Moja oferta";
    setSavePrompt({
      kind: "offer",
      name: defaultLabel,
      mode: existing ? "overwrite" : "copy",
    });
  };

  const commitSaveOffer = (rawName: string, modeChoice: "overwrite" | "copy" = "copy") => {
    const defaultLabel = data.clientName.trim() || data.docNumber.trim() || "Moja oferta";
    const customName = rawName.trim() || defaultLabel;
    const finalId =
      modeChoice === "overwrite" && activeOfferId ? activeOfferId : String(Date.now());

    const entry: SavedOfferEntry = {
      id: finalId,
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
      totalGross: liveTotalGross,
      data,
      style,
    };
    const next = upsertSavedEntry(history, entry, modeChoice, activeOfferId, 50);
    setHistory(next);
    setActiveOfferId(finalId);
    lastSavedSnapshotRef.current = JSON.stringify({ data, style });
    setIsDirty(false);
    setSavePrompt(null);

    const res = saveMirroredJson(STORAGE_KEY_HISTORY, JSON.stringify(next));
    setOfferSavedNotice(true);
    setTimeout(() => setOfferSavedNotice(false), 4500);
    if (!res.localOk && res.quotaExceeded) {
      showUiError(
        "Oferta zapisana w bezpiecznej pamięci przeglądarki (IndexedDB), bo pamięć podręczna jest pełna. Pobierz kopię JSON w Moim Biurku."
      );
    }
  };

  const handleLoadHistoryEntry = (entry: SavedOfferEntry, asCopy = false) => {
    const nextData = {
      ...entry.data,
      docNumber: asCopy ? `${entry.data.docNumber}-KOPIA` : entry.data.docNumber,
      issueDate: asCopy
        ? new Date().toISOString().slice(0, 10)
        : entry.data.issueDate,
    };
    setData(nextData);
    setStyle(entry.style);
    setActiveOfferId(asCopy ? null : entry.id);
    lastSavedSnapshotRef.current = JSON.stringify({ data: nextData, style: entry.style });
    setIsDirty(asCopy);
    setShowHistory(false);
  };

  const handleDeleteHistoryEntry = (id: string) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    if (activeOfferId === id) setActiveOfferId(null);
    saveMirroredJson(STORAGE_KEY_HISTORY, JSON.stringify(next));
  };

  const switchToCustomMode = () => {
    setMode("custom");
    setOpenSections((prev) => ({ ...prev, s5: true }));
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
    setSavePrompt({ kind: "style", name: defaultStyleName, mode: "copy" });
  };

  const commitSaveStyle = (rawName: string) => {
    const defaultStyleName =
      data.companyName.trim().slice(0, 28) || "Mój styl";
    const presetName = rawName.trim() || defaultStyleName;

    const companyPayload = {
      companyName: data.companyName,
      companyNip: data.companyNip || "",
      companySubtitle: data.companySubtitle,
      guaranteeLine: data.guaranteeLine,
      contactAddress: data.contactAddress,
      contactPhone: data.contactPhone,
      contactEmail: data.contactEmail,
      issuerSignatureLabel: data.issuerSignatureLabel,
    };

    setSavePrompt(null);
    const styleRes = saveMirroredJson(STORAGE_KEY_STYLE, JSON.stringify(style));
    saveMirroredJson(STORAGE_KEY_COMPANY, JSON.stringify(companyPayload));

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
    ].slice(0, 20);
    setSavedStyles(nextStyles);
    const listRes = saveMirroredJson(
      STORAGE_KEY_STYLES_LIST,
      JSON.stringify(nextStyles)
    );

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 4200);
    if ((!styleRes.localOk && styleRes.quotaExceeded) || (!listRes.localOk && listRes.quotaExceeded)) {
      showUiError("Styl zapisany w pamięci rozszerzonej (IndexedDB) — pamięć podręczna jest prawie pełna.");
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
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportBackupJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.data) setData((prev) => ({ ...prev, ...parsed.data }));
        if (parsed.style) setStyle((prev) => ({ ...prev, ...parsed.style }));
      } catch {
        showUiError("Nieprawidłowy plik kopii zapasowej JSON.");
      }
    };
    reader.readAsText(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showUiError("Plik logo jest za duży (maks. 5 MB).");
      return;
    }
    void compressImageFileToDataUrl(file, {
      maxWidth: 640,
      maxHeight: 360,
      quality: 0.86,
    })
      .then((dataUrl) => {
        setStyle((prev) => ({
          ...prev,
          logoDataUrl: dataUrl,
          showLogo: true,
        }));
        announceVisualChange("Logo firmy");
      })
      .catch(() => showUiError("Nie udało się wczytać pliku logo."));
  };

  const handleWatermarkImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showUiError("Plik znaku wodnego jest za duży (maks. 5 MB).");
      return;
    }
    void compressImageFileToDataUrl(file, {
      maxWidth: 960,
      maxHeight: 960,
      quality: 0.8,
    })
      .then((dataUrl) => {
        setStyle((prev) => ({
          ...prev,
          watermarkImageDataUrl: dataUrl,
          watermarkMode: "image",
          showWatermark: true,
        }));
        setShowWatermarkConstructor(true);
      })
      .catch(() => showUiError("Nie udało się wczytać znaku wodnego."));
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
    setData((prev) => {
      if (prev.items.length <= 1) return prev;
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      };
    });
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
    const nextDocNumber = incrementOfferDocNumber(data.docNumber);
    setActiveOfferId(null);
    lastSavedSnapshotRef.current = "";
    setIsDirty(false);
    setData((prev) => ({
      ...prev,
      docNumber: nextDocNumber,
      issueDate: new Date().toISOString().slice(0, 10),
      clientName: "",
      clientNip: "",
      clientPhone: "",
      clientEmail: "",
      clientLocation: "",
      discountPercent: 0,
      items: [
        {
          id: `${Date.now()}_0`,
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
      setLastExported("pdf");
    } catch (err) {
      console.error(err);
      showUiError("Wystąpił błąd podczas generowania PDF. Spróbuj ponownie.");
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
      setLastExported("jpg");
    } catch (err) {
      console.error(err);
      showUiError("Wystąpił błąd podczas generowania JPG. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  const handleInsertCatalogItem = (item: CatalogItem) => {
    setData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `cat_${Date.now()}_${prev.items.length}`,
          title: item.name,
          description: item.description,
          quantity: 1,
          unit: item.unit,
          netPrice: item.netPrice,
          vatRate: item.vatRate === "zw" ? 0 : item.vatRate,
        },
      ],
    }));
  };

  useGeneratorShortcuts({
    onSave: handleSaveOfferToHistory,
    onPrint: () => void handleExportPDF(),
  });

  const handleConvertToInvoice = () => {
    stageInvoiceDraftFromOffer(data, style);
    router.push("/generator-faktur?subtype=vat-invoice&fromOffer=1");
  };

  return (
    <div className="w-full">
      {/* Editor Workspace + Full-Width Sticky Bottom Action Dock */}
      <div className="relative">
      <div className="mx-auto max-w-[1440px] px-3 pt-3 pb-28 lg:pb-10 sm:px-6">
      {uiError && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700"
        >
          <span>{uiError}</span>
          <button
            type="button"
            onClick={() => setUiError(null)}
            className="shrink-0 underline hover:text-red-900"
          >
            Zamknij
          </button>
        </div>
      )}
      {/* Centered Save Naming Dialog (replaces browser window.prompt for iframes & UX) */}
      {savePrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSavePrompt(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
                aria-label={
                  savePrompt.kind === "offer"
                    ? "Zapisz ofertę do Mojego Biurka"
                    : "Zapisz styl w Moim Biurku"
                }
                className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-5 shadow-2xl"
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (savePrompt.kind === "offer") {
                      commitSaveOffer(savePrompt.name, savePrompt.mode);
                    } else {
                      commitSaveStyle(savePrompt.name);
                    }
                  }}
                  className="space-y-4"
                >
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {savePrompt.kind === "offer"
                        ? "Zapisz ofertę do Mojego Biurka"
                        : "Zapisz swój styl oferty"}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {savePrompt.kind === "offer"
                        ? "Podaj nazwę oferty (np. Brama 4m, Remont łazienki, Jan Kowalski). Zapisze wszystkie dane firmy, klienta, pozycje i styl — ikonka pojawi się od razu w Moim Biurku."
                        : "Podaj nazwę stylu — zapisze logo, paletę, znak wodny, pieczątkę, podpis i dane firmy w Moim Biurku."}
                    </p>
                    <input
                      type="text"
                      autoFocus
                      value={savePrompt.name}
                      onChange={(e) =>
                        setSavePrompt((curr) =>
                          curr ? { ...curr, name: e.target.value } : null
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setSavePrompt(null);
                      }}
                      placeholder="Wpisz własną nazwę…"
                      className={`${INPUT_CLS} mt-3`}
                    />
                    {savePrompt.kind === "offer" && activeOfferId && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSavePrompt((curr) =>
                              curr ? { ...curr, mode: "overwrite" } : null
                            )
                          }
                          className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            savePrompt.mode === "overwrite"
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          Zaktualizuj istniejącą
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSavePrompt((curr) =>
                              curr ? { ...curr, mode: "copy" } : null
                            )
                          }
                          className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            savePrompt.mode === "copy"
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          Zapisz jako kopię
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSavePrompt(null)}
                      aria-label="Anuluj zapis"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Anuluj
                    </button>
                    <button
                      type="submit"
                      data-testid="offer-save-dialog-submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {savePrompt.kind === "offer"
                        ? "Zapisz do Biurka"
                        : "Zapisz styl"}
                    </button>
                  </div>
                </form>
          </div>
        </div>
      )}

      {/* Ultra-Clean Single-Line Header Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#10141B]/95 px-3.5 py-2 shadow-2xs backdrop-blur">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Wróć"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#C5CDD9] hover:bg-slate-50 dark:hover:bg-[#1A2130] hover:text-slate-900 dark:hover:text-white"
            title="Wróć"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-[#F6F5F2]">
            {mode === "quick" ? "Szybka Oferta PDF" : "Generator Ofert"}
          </h1>
        </div>

        {/* Clean Quick Pills: Saved Styles + Saved Offers + New */}
        <div className="flex flex-wrap items-center gap-1.5">
          {savedStyles.map((preset) => (
            <span
              key={preset.id}
              className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-[11px] font-semibold text-slate-700 dark:text-[#C5CDD9]"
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
                aria-label={`Usuń styl ${preset.name}`}
                className="px-1.5 py-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                title="Usuń styl"
              >
                ×
              </button>
            </span>
          ))}

          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title="Cofnij (Ctrl+Z)"
              aria-label="Cofnij"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 dark:text-[#C5CDD9] hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title="Ponów (Ctrl+Y)"
              aria-label="Ponów"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 dark:text-[#C5CDD9] hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowEmailModal(true)}
            title="Wygeneruj gotową wiadomość e-mail z tą ofertą"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-amber-300 hover:text-slate-900 whitespace-nowrap cursor-pointer"
          >
            <Mail className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden sm:inline">E-mail</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              showHistory
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <History className="h-3.5 w-3.5 text-amber-500" />
            Zapisane ({history.length})
          </button>

          {employees.length > 0 && (
            <select
              aria-label="Aktywny doradca / pracownik"
              value={activeEmployeeId}
              onChange={(e) => handleSwitchOfferEmployee(e.target.value)}
              title="Przełącz podpis i pieczątkę aktywnego doradcy"
              className="h-[34px] rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 text-xs font-bold text-sky-950 focus:border-sky-500 focus:outline-none cursor-pointer"
            >
              <option value="">Doradca: Domyślny</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  Doradca: {emp.fullName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Collapsible History Drawer */}
      {showHistory && (
        <div className="mb-6 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
              Ostatnie zapisane oferty (w Twojej przeglądarce)
            </h2>
            <span className="text-xs text-slate-400">Maks. 50 ofert · IndexedDB</span>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#9CA6B8]">
              Brak zapisanych ofert. Kliknij „Zapisz do Biurka”, aby zapisać ofertę z danymi i móc do niej wrócić z Mojego Biurka lub ją zduplikować.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-[#F4F5F7]">
                      {entry.customName || `${entry.docNumber} · ${entry.clientName}`}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                      {entry.docNumber} · {entry.totalGross.toLocaleString("pl-PL")} {entry.currency} brutto · {entry.savedAt}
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
                      aria-label={`Duplikuj ofertę ${entry.customName || entry.docNumber}`}
                      className="rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-1 text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-100"
                      title="Duplikuj jako nową ofertę"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistoryEntry(entry.id)}
                      aria-label={`Usuń ofertę ${entry.customName || entry.docNumber}`}
                      className="rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-1 text-slate-400 hover:text-red-600"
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
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/50 px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-[#C5CDD9]">
            <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              Chcesz dodać <strong>logo firmy</strong>, wybrać <strong>paletę kolorów</strong>,{" "}
              <strong>znak wodny</strong> lub zapisać swój styl?
            </span>
          </div>
          <button
            type="button"
            onClick={switchToCustomMode}
            className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-600 whitespace-nowrap"
          >
            Indywidualny Design →
          </button>
        </div>
      )}

      {/* Main Layout: Desktop always 2-column (Editor left + Sticky Live A4 / Style right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_460px] xl:grid-cols-[1fr_540px]">
        {/* LEFT / MAIN AREA */}
        <div className="min-w-0">
          {activeView === "edit" ? (
            <div className="space-y-3.5">
              {/* Quick Section Accordion Controls — Color-Coded Form Standard */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/85 bg-white/95 px-2.5 py-2 shadow-2xs overflow-x-auto sm:flex-wrap">
                <div className="flex items-center gap-1 shrink-0 sm:flex-wrap">
                  {(
                    [
                      { key: "s1", label: "1. Firma", activeCls: "bg-slate-900 text-white", dotCls: "bg-slate-900" },
                      { key: "s2", label: "2. Klient", activeCls: "bg-sky-600 text-white", dotCls: "bg-sky-600" },
                      { key: "s3", label: "3. Pozycje", activeCls: "bg-emerald-600 text-white", dotCls: "bg-emerald-600" },
                      { key: "s4", label: "4. Uwagi", activeCls: "bg-amber-500 text-white", dotCls: "bg-amber-500" },
                      ...(mode === "custom"
                        ? [{ key: "s5" as const, label: "5. Twój styl", activeCls: "bg-indigo-600 text-white", dotCls: "bg-indigo-600" }]
                        : []),
                    ] as Array<{ key: keyof typeof openSections; label: string; activeCls: string; dotCls: string }>
                  ).map((sec) => {
                    const isOpen = openSections[sec.key];
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        onClick={() => toggleSection(sec.key)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          isOpen
                            ? `${sec.activeCls} shadow-2xs`
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                        }`}
                      >
                        {!isOpen && <span className={`h-1.5 w-1.5 rounded-full ${sec.dotCls}`} />}
                        {sec.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSections({
                        s1: false,
                        s2: false,
                        s3: false,
                        s4: false,
                        s5: mode === "custom",
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-600 hover:border-amber-300 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    Zwiń sekcje
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSections({
                        s1: true,
                        s2: true,
                        s3: true,
                        s4: true,
                        s5: mode === "custom",
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-600 hover:border-amber-300 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    Rozwiń
                  </button>
                </div>
              </div>

              {/* Section 1: Company & Document Meta — Slate/Obsidian Accent */}
              <section className={`${CARD_CLS} border-l-4 border-l-slate-900`}>
                <button
                  type="button"
                  onClick={() => toggleSection("s1")}
                  aria-expanded={openSections.s1}
                  className={`flex w-full items-center justify-between gap-3 text-left cursor-pointer ${
                    openSections.s1 ? "mb-4" : ""
                  }`}
                >
                  <h2 className={SECTION_HEADING_CLS}>
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-extrabold text-amber-400">
                      1
                    </span>
                    Nagłówek firmy i dokumentu
                  </h2>
                  <div className="flex items-center gap-2 min-w-0">
                    {!openSections.s1 && (
                      <span className="hidden sm:inline truncate max-w-[220px] text-xs font-medium text-slate-500">
                        {data.companyName || "Twoja firma"} · {data.docNumber}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        openSections.s1 ? "rotate-180 text-amber-600" : ""
                      }`}
                    />
                  </div>
                </button>
                {openSections.s1 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLS}>
                      Nazwa firmy
                    </label>
                    <input
                      type="text"
                      value={data.companyName}
                      onChange={(e) =>
                        setData({ ...data, companyName: e.target.value })
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>
                      Nazwa dokumentu (etykieta w rogu)
                    </label>
                    <input
                      type="text"
                      value={data.docBadge}
                      onChange={(e) =>
                        setData({ ...data, docBadge: e.target.value })
                      }
                      placeholder="np. OFERTA HANDLOWA / KOSZTORYS"
                      className={INPUT_CLS}
                    />
                  </div>

                  {style.showCompanySubtitle && (
                    <div>
                      <label className={LABEL_CLS}>
                        Podtytuł / branża firmy
                      </label>
                      <input
                        type="text"
                        value={data.companySubtitle}
                        onChange={(e) =>
                          setData({ ...data, companySubtitle: e.target.value })
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                  )}

                  {style.showGuaranteeLine && (
                    <div>
                      <label className={LABEL_CLS}>
                        Wyróżnik / gwarancja (pod nazwą)
                      </label>
                      <input
                        type="text"
                        value={data.guaranteeLine}
                        onChange={(e) =>
                          setData({ ...data, guaranteeLine: e.target.value })
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                  )}

                  <div className="sm:col-span-2 border-t border-slate-200/90 pt-4">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        Numeracja, terminy i wariant
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className={LABEL_CLS}>
                        Numer oferty
                      </label>
                      <input
                        type="text"
                        value={data.docNumber}
                        onChange={(e) =>
                          setData({ ...data, docNumber: e.target.value })
                        }
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>
                        Data wystawienia
                      </label>
                      <input
                        type="date"
                        value={data.issueDate}
                        onChange={(e) =>
                          setData({ ...data, issueDate: e.target.value })
                        }
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>
                        Ważność oferty
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={data.validityText}
                          onChange={(e) =>
                            setData({ ...data, validityText: e.target.value })
                          }
                          placeholder="np. 14 dni"
                          className={INPUT_CLS}
                        />
                        <div className="hidden sm:flex shrink-0 items-center gap-1">
                          {["7 dni", "14 dni", "30 dni"].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setData({ ...data, validityText: v })}
                              className={`rounded-lg border px-1.5 py-2 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                data.validityText === v
                                  ? "border-slate-900 bg-slate-900 text-white"
                                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-amber-400 hover:text-slate-950"
                              }`}
                            >
                              {v.replace(" dni", "d")}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#141923] px-3 py-2">
                    <span className="text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                      Wariant oferty (opcjonalnie):
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {["", "Wariant Standard", "Wariant Premium", "Wariant Eko"].map((variant) => (
                        <button
                          key={variant || "none"}
                          type="button"
                          onClick={() => setData({ ...data, variantLabel: variant })}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            (data.variantLabel || "") === variant
                              ? "border-slate-900 dark:border-[#DFA44C] bg-slate-900 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                              : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#10141B] text-slate-600 dark:text-[#A7B1C2] hover:border-amber-300"
                          }`}
                        >
                          {variant || "Brak"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {data.attachment3dDataUrl && (
                    <div className="sm:col-span-2 flex items-center justify-between gap-3 rounded-xl border border-amber-300/60 dark:border-[#DFA44C]/35 bg-amber-50/60 dark:bg-[#DFA44C]/10 px-3 py-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={data.attachment3dDataUrl}
                          alt="Załącznik 3D"
                          className="h-10 w-14 rounded-lg border border-slate-200 bg-white object-contain shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-[#F5DCAB] truncate">
                            {data.attachment3dCaption || "Załączona wizualizacja 3D"}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                            Widoczna na wydruku oferty PDF A4
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            attachment3dDataUrl: null,
                            attachment3dCaption: "",
                          }))
                        }
                        className="rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2] hover:text-red-600 cursor-pointer"
                      >
                        Usuń 3D
                      </button>
                    </div>
                  )}

                  {(style.showContactBar || mode === "quick") && (
                    <div className="sm:col-span-2 rounded-xl border border-sky-200/80 bg-sky-50/35 p-3.5">
                      <div className="mb-3 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-sky-600" />
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-900/80">
                          Dane firmy i kontakt (widoczne na ofercie)
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className={LABEL_CLS}>
                          NIP firmy (opcjonalnie)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={data.companyNip ?? ""}
                            onChange={(e) =>
                              setData({ ...data, companyNip: e.target.value })
                            }
                            placeholder="np. 123-456-78-90"
                            className={`${INPUT_CLS} font-mono tabular-nums`}
                          />
                          <button
                            type="button"
                            onClick={() => void handleLookupNipFromMf("company")}
                            disabled={mfLoadingTarget !== null}
                            title="Pobierz nazwę i adres firmy z Białej Listy VAT MF"
                            className="inline-flex h-[42px] shrink-0 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-950 transition-colors hover:border-amber-400 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            {mfLoadingTarget === "company" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
                            ) : (
                              <SearchCheck className="h-3.5 w-3.5 text-amber-700" />
                            )}
                            <span>Pobierz MF</span>
                          </button>
                        </div>
                        {mfStatusNotice?.target === "company" && (
                          <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                            ✓ Pobrano z MF · Status VAT: {mfStatusNotice.statusVat}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className={LABEL_CLS}>
                          Adres firmy
                        </label>
                        <input
                          type="text"
                          value={data.contactAddress}
                          onChange={(e) =>
                            setData({ ...data, contactAddress: e.target.value })
                          }
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>
                          Telefon
                        </label>
                        <input
                          type="text"
                          value={data.contactPhone}
                          onChange={(e) =>
                            setData({ ...data, contactPhone: e.target.value })
                          }
                          className={`${INPUT_CLS} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>
                          E-mail
                        </label>
                        <input
                          type="text"
                          value={data.contactEmail}
                          onChange={(e) =>
                            setData({ ...data, contactEmail: e.target.value })
                          }
                          className={INPUT_CLS}
                        />
                      </div>
                      </div>
                    </div>
                  )}
                </div>
                )}
              </section>

              {/* Section 2: Client & Optional Parameters — Sky Blue Accent */}
              {(style.showClientCard || style.showParamsCard) && (
                <section className={`${CARD_CLS} border-l-4 border-l-sky-600`}>
                  <button
                    type="button"
                    onClick={() => toggleSection("s2")}
                    aria-expanded={openSections.s2}
                    className={`flex w-full items-center justify-between gap-3 text-left cursor-pointer ${
                      openSections.s2 ? "mb-4" : ""
                    }`}
                  >
                    <h2 className={SECTION_HEADING_CLS}>
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-xs font-extrabold text-white">
                        2
                      </span>
                      Dane klienta i parametry
                    </h2>
                    <div className="flex items-center gap-2 min-w-0">
                      {!openSections.s2 && (
                        <span className="hidden sm:inline truncate max-w-[220px] text-xs font-medium text-slate-500">
                          {data.clientName || "Klient"}
                        </span>
                      )}
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          openSections.s2 ? "rotate-180 text-amber-600" : ""
                        }`}
                      />
                    </div>
                  </button>
                  {openSections.s2 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {style.showClientCard && (
                      <div className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/35 p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-sky-600" />
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-900/80">
                            Dane klienta (firma lub osoba prywatna)
                          </span>
                        </div>
                        <input
                          type="text"
                          value={data.clientName}
                          onChange={(e) =>
                            setData({ ...data, clientName: e.target.value })
                          }
                          placeholder="Imię i nazwisko lub Nazwa firmy klienta"
                          className={INPUT_CLS}
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={data.clientNip ?? ""}
                              onChange={(e) =>
                                setData({ ...data, clientNip: e.target.value })
                              }
                              placeholder="NIP klienta (pomiń dla osoby prywatnej)"
                              className={`${INPUT_CLS} font-mono tabular-nums`}
                            />
                            <button
                              type="button"
                              onClick={() => void handleLookupNipFromMf("client")}
                              disabled={mfLoadingTarget !== null}
                              title="Pobierz nazwę i adres klienta z Białej Listy VAT MF"
                              className="inline-flex h-[38px] shrink-0 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-950 transition-colors hover:border-amber-400 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                            >
                              {mfLoadingTarget === "client" ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" />
                              ) : (
                                <SearchCheck className="h-3.5 w-3.5 text-amber-700" />
                              )}
                              <span>Pobierz MF</span>
                            </button>
                          </div>
                          {mfStatusNotice?.target === "client" && (
                            <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                              ✓ Pobrano z MF · Status VAT: {mfStatusNotice.statusVat}
                            </p>
                          )}
                        </div>
                        <input
                          type="text"
                          value={data.clientPhone}
                          onChange={(e) =>
                            setData({ ...data, clientPhone: e.target.value })
                          }
                          placeholder="Telefon klienta"
                          className={`${INPUT_CLS} tabular-nums`}
                        />
                        <input
                          type="text"
                          value={data.clientEmail}
                          onChange={(e) =>
                            setData({ ...data, clientEmail: e.target.value })
                          }
                          placeholder="E-mail klienta"
                          className={INPUT_CLS}
                        />
                        <input
                          type="text"
                          value={data.clientLocation}
                          onChange={(e) =>
                            setData({ ...data, clientLocation: e.target.value })
                          }
                          placeholder="Adres / Lokalizacja inwestycji"
                          className={INPUT_CLS}
                        />
                      </div>
                    )}

                    {style.showParamsCard && (
                      <div className="space-y-3 rounded-xl border border-slate-200/90 bg-slate-50/55 p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-amber-500" />
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                            Parametry i szczegóły (opcjonalne)
                          </span>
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
                          className={INPUT_CLS}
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
                              className={INPUT_SM_CLS}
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
                              className={INPUT_SM_CLS}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  )}
                </section>
              )}

              {/* Section 3: Line Items — Emerald Green Finance Accent */}
              <section className={`${CARD_CLS} border-l-4 border-l-emerald-600`}>
                <div className={`flex flex-wrap items-center justify-between gap-3 ${openSections.s3 ? "mb-4" : ""}`}>
                  <button
                    type="button"
                    onClick={() => toggleSection("s3")}
                    aria-expanded={openSections.s3}
                    className="flex flex-1 items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <h2 className={SECTION_HEADING_CLS}>
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-xs font-extrabold text-white">
                        3
                      </span>
                      Pozycje oferty
                      <span className="text-xs font-semibold text-slate-400 tabular-nums">
                        ({data.items.length})
                      </span>
                    </h2>
                    <div className="flex items-center gap-2">
                      {!openSections.s3 && (
                        <span className="text-xs font-bold text-amber-700 tabular-nums">
                          {formattedLiveTotal} {data.currency}
                        </span>
                      )}
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          openSections.s3 ? "rotate-180 text-amber-600" : ""
                        }`}
                      />
                    </div>
                  </button>
                  {openSections.s3 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] px-2.5 py-1.5 text-xs">
                      <span className="font-medium text-slate-600 dark:text-[#A7B1C2]">Rabat %</span>
                      <OfferNumberInput
                        min={0}
                        max={100}
                        step="1"
                        fallback={0}
                        ariaLabel="Rabat procentowy"
                        value={data.discountPercent}
                        onCommit={(val) =>
                          setData((prev) => ({
                            ...prev,
                            discountPercent: val,
                          }))
                        }
                        className="w-11 bg-transparent text-right font-semibold text-slate-900 dark:text-[#F4F5F7] tabular-nums focus:outline-none"
                      />
                    </div>
                    <select
                      value={data.currency}
                      onChange={(e) =>
                        setData({ ...data, currency: e.target.value })
                      }
                      aria-label="Waluta"
                      className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#E6E9EF] focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/15"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowCatalogModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#D5DCE6] hover:border-amber-300 dark:hover:border-[#E4AB52]/50 hover:text-slate-900 dark:hover:text-[#F5DCAB] whitespace-nowrap cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
                      Katalog ({catalogItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={addItem}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-600 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Dodaj pozycję
                    </button>
                  </div>
                  )}
                </div>

                {openSections.s3 && (
                <>
                {/* VAT Exempt Toggle (Zwolniony z VAT — shows single price + legal basis on A4) */}
                <div className="mb-4 rounded-xl border border-slate-200/85 bg-slate-50/75 px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={Boolean(data.vatExempt)}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            vatExempt: e.target.checked,
                            vatExemptReason:
                              prev.vatExemptReason ||
                              "Sprzedawca zwolniony podmiotowo z podatku VAT (art. 113 ust. 1 i 9 ustawy o VAT).",
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-amber-600"
                      />
                      <span>Zwolniony z VAT (jedna cena bez kolumn VAT)</span>
                    </label>
                    <span className="text-[11px] font-medium text-slate-500">
                      {data.vatExempt
                        ? "Na A4 pojawi się 1 cena i adnotacja prawna"
                        : "Na A4 pokażemy Netto, VAT i Brutto"}
                    </span>
                  </div>
                  {data.vatExempt && (
                    <div className="mt-2.5">
                      <input
                        type="text"
                        value={data.vatExemptReason ?? ""}
                        onChange={(e) =>
                          setData({ ...data, vatExemptReason: e.target.value })
                        }
                        placeholder="Podstawa zwolnienia, np. art. 113 ust. 1 i 9 ustawy o VAT"
                        className={INPUT_SM_CLS}
                      />
                    </div>
                  )}
                </div>

                {/* Quick 1-click Industry Templates */}
                <div className="mb-4 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-slate-500 dark:text-[#9CA6B8]">
                    Szablon branżowy:
                  </span>
                  {INDUSTRY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          items: cloneOfferItems(tpl.items),
                        }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#141923] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#C5CDD9] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                {/* Editable & toggleable Table Heading */}
                <div className="mb-4 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#141923]/90 p-3.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-[#C5CDD9]">
                      Nagłówek nad tabelą pozycji
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                      <input
                        type="checkbox"
                        checked={style.showTableTitle}
                        onChange={(e) =>
                          setStyle({
                            ...style,
                            showTableTitle: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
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
                      className={INPUT_SM_CLS}
                    />
                  )}
                </div>

                <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141923]">
                  {data.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className={`p-3.5 sm:p-4 transition-colors hover:bg-emerald-50/40 ${
                        idx % 2 === 1 ? "bg-slate-50/60" : "bg-white"
                      }`}
                    >
                      <div
                        className={`grid grid-cols-2 gap-2.5 ${
                          data.vatExempt
                            ? "sm:grid-cols-[1fr_72px_72px_124px_36px]"
                            : "sm:grid-cols-[1fr_72px_72px_112px_76px_36px]"
                        }`}
                      >
                        <div className="col-span-2 sm:col-span-1">
                          <label className={LABEL_CLS}>
                            Pozycja #{idx + 1} — Nazwa
                          </label>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              updateItem(item.id, { title: e.target.value })
                            }
                            placeholder="Nazwa usługi lub produktu"
                            className={`${INPUT_SM_CLS} font-medium`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>
                            Ilość
                          </label>
                          <OfferNumberInput
                            min={0}
                            step="any"
                            fallback={1}
                            ariaLabel={`Ilość dla pozycji ${idx + 1}`}
                            value={item.quantity}
                            onCommit={(val) =>
                              updateItem(item.id, { quantity: val })
                            }
                            className={`${INPUT_SM_CLS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>
                            Jedn.
                          </label>
                          <input
                            type="text"
                            aria-label={`Jednostka dla pozycji ${idx + 1}`}
                            value={item.unit}
                            onChange={(e) =>
                              updateItem(item.id, { unit: e.target.value })
                            }
                            placeholder="szt."
                            className={INPUT_SM_CLS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>
                            {data.vatExempt
                              ? `Cena (${data.currency})`
                              : `Cena netto (${data.currency})`}
                          </label>
                          <OfferNumberInput
                            min={0}
                            step="0.01"
                            fallback={0}
                            ariaLabel={`Cena netto dla pozycji ${idx + 1}`}
                            value={item.netPrice}
                            onCommit={(val) =>
                              updateItem(item.id, { netPrice: val })
                            }
                            className={`${INPUT_SM_CLS} tabular-nums`}
                          />
                        </div>
                        {!data.vatExempt && (
                        <div>
                          <label className={LABEL_CLS}>
                            VAT (%)
                          </label>
                          <OfferNumberInput
                            min={0}
                            max={100}
                            step="0.5"
                            fallback={0}
                            list="calcupdf-offer-vat-presets"
                            placeholder="np. 23"
                            ariaLabel={`Stawka VAT dla pozycji ${idx + 1}`}
                            value={item.vatRate}
                            onCommit={(val) =>
                              updateItem(item.id, { vatRate: val })
                            }
                            className={`${INPUT_SM_CLS} tabular-nums`}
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
                        )}
                        <div className="col-span-2 flex items-end justify-end sm:col-span-1">
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            disabled={data.items.length <= 1}
                            aria-label={`Usuń pozycję ${idx + 1}`}
                            title={
                              data.items.length <= 1
                                ? "Oferta musi mieć co najmniej 1 pozycję"
                                : "Usuń pozycję"
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-500 dark:text-[#9CA6B8] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateItem(item.id, { description: e.target.value })
                          }
                          placeholder="Opcjonalny krótki opis szczegółowy pod nazwą pozycji..."
                          className="min-w-[180px] flex-1 rounded-lg border border-slate-200/90 dark:border-white/[0.08] bg-slate-50/50 dark:bg-[#10141B] px-3 py-1.5 text-xs text-slate-700 dark:text-[#C5CDD9] placeholder:text-slate-400 transition-colors focus:border-amber-500 focus:bg-white dark:focus:bg-[#141923] focus:outline-none focus:ring-2 focus:ring-amber-500/15"
                        />
                        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-[#10141B] px-2 py-1 text-[11px]">
                          <span className="font-medium text-slate-500 dark:text-[#9CA6B8]">Rabat %</span>
                          <OfferNumberInput
                            min={0}
                            max={100}
                            step="1"
                            fallback={0}
                            ariaLabel={`Rabat procentowy dla pozycji ${idx + 1}`}
                            value={item.itemDiscountPercent ?? 0}
                            onCommit={(val) =>
                              updateItem(item.id, { itemDiscountPercent: val })
                            }
                            className="w-9 bg-transparent text-right font-semibold text-slate-900 dark:text-[#F4F5F7] tabular-nums focus:outline-none"
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveItem(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Przesuń pozycję ${idx + 1} wyżej`}
                            title="Przesuń wyżej"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] transition-colors hover:border-amber-300 hover:text-amber-700 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(idx, 1)}
                            disabled={idx === data.items.length - 1}
                            aria-label={`Przesuń pozycję ${idx + 1} niżej`}
                            title="Przesuń niżej"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] transition-colors hover:border-amber-300 hover:text-amber-700 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                </>
                )}
              </section>

              {/* Section 4: Optional Notes / Payment Terms / Bank Account — Amber Accent */}
              <section className={`${CARD_CLS} border-l-4 border-l-amber-500`}>
                <div className={`flex items-center justify-between gap-2 ${openSections.s4 ? "mb-3" : ""}`}>
                  <button
                    type="button"
                    onClick={() => toggleSection("s4")}
                    aria-expanded={openSections.s4}
                    className="flex flex-1 items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <h2 className={SECTION_HEADING_CLS}>
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-xs font-extrabold text-white">
                        4
                      </span>
                      Uwagi i warunki płatności
                    </h2>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        openSections.s4 ? "rotate-180 text-amber-600" : ""
                      }`}
                    />
                  </button>
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 pl-2 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={style.showNotes}
                      onChange={(e) =>
                        setStyle({ ...style, showNotes: e.target.checked })
                      }
                      className="rounded border-slate-300 accent-amber-600"
                    />
                    Pokaż na A4
                  </label>
                </div>
                {openSections.s4 && style.showNotes && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={data.notesTitle}
                      onChange={(e) =>
                        setData({ ...data, notesTitle: e.target.value })
                      }
                      placeholder="Nagłówek sekcji (np. Uwagi i warunki płatności)"
                      className={`${INPUT_SM_CLS} font-medium`}
                    />
                    <textarea
                      rows={3}
                      value={data.notesText}
                      onChange={(e) =>
                        setData({ ...data, notesText: e.target.value })
                      }
                      placeholder="np. Zaliczka 30%, numer konta bankowego, termin realizacji..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 transition-colors focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/15"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/45 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-amber-50">
                      <input
                        type="checkbox"
                        checked={Boolean(data.nonBindingEstimate)}
                        onChange={(e) =>
                          setData({ ...data, nonBindingEstimate: e.target.checked })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 accent-amber-600"
                      />
                      <span>
                        Wycena wstępna (klauzula <strong>art. 66 § 1 KC</strong> — nie stanowi
                        wiążącej oferty handlowej)
                      </span>
                    </label>
                  </div>
                )}
              </section>

              {/* Section 5: Custom Design & Style — Indigo Design Accent */}
              {mode === "custom" && (
                <section className={`${CARD_CLS} border-l-4 border-l-indigo-600`}>
                  <button
                    type="button"
                    onClick={() => toggleSection("s5")}
                    aria-expanded={openSections.s5}
                    className={`flex w-full items-center justify-between gap-3 text-left cursor-pointer ${
                      openSections.s5 ? "mb-4" : ""
                    }`}
                  >
                    <h2 className={SECTION_HEADING_CLS}>
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-extrabold text-white">
                        5
                      </span>
                      Twój styl oferty (Kolory, Logo, Pieczątka, Podpis)
                    </h2>
                    <div className="flex items-center gap-2">
                      {!openSections.s5 && (
                        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: style.accentColor }}
                          />
                          {STYLE_PALETTES.find((p) => p.id === style.paletteId)?.name || "Własny styl"}
                        </span>
                      )}
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          openSections.s5 ? "rotate-180 text-amber-600" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {openSections.s5 && (
                    <div className="space-y-3">
                      <DefaultStyleBar
                        savedStyles={savedStyles}
                        currentStyle={style}
                        onApplyPreset={(preset) => setStyle(preset.style)}
                        onSaveCurrentStyle={handleSaveToBrowser}
                      />
              {/* Clean 3-Category Style Sub-Tabs — everything reachable in 1 click */}
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200/90 bg-slate-50/90 p-1">
                {(
                  [
                    { id: "brand", label: "Kolory i Logo" },
                    { id: "stamp", label: "Pieczątka / Podpis" },
                    { id: "sections", label: "Sekcje i Zapis" },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setStyleSubTab(sub.id)}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      styleSubTab === sub.id
                        ? "bg-white text-slate-950 shadow-xs ring-1 ring-slate-200/80"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

          {styleSubTab === "brand" && (
          <>
          {/* Compact 10-Palette Grid — all visible at once without scrolling */}
          <div className={SIDE_CARD_CLS}>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Palette className="h-3.5 w-3.5 text-amber-600" />
                Paleta kolorów oferty
              </div>
              <span className="text-[10.5px] font-semibold text-slate-400">5 stylów</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-1.5">
              {STYLE_PALETTES.map((p) => {
                const active = style.paletteId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setStyle((prev) => ({
                        ...prev,
                        paletteId: p.id,
                        accentColor: p.accentColor,
                        accentDark: p.accentDark,
                        badgeBg: p.badgeBg,
                        badgeText: p.badgeText,
                      }));
                      announceVisualChange(`Paleta ${p.name}`);
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "border-amber-500 bg-amber-50/80 text-slate-950 ring-1 ring-amber-500/40 shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex h-5 w-7 shrink-0 flex-col overflow-hidden rounded border border-slate-200 bg-white">
                      <span className="h-1.5 w-full" style={{ backgroundColor: p.accentColor }} />
                      <span className="flex flex-1 items-center justify-end pr-0.5">
                        <span className="h-1.5 w-3 rounded-[1px]" style={{ backgroundColor: p.badgeBg }} />
                      </span>
                    </span>
                    <span className="truncate text-[11px]">{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Logo & Watermark */}
          <div className={`${SIDE_CARD_CLS} space-y-4`}>
            {/* Logo */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-[#E6E9EF]">
                  Logo firmy
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  <input
                    type="checkbox"
                    checked={style.showLogo}
                    onChange={(e) =>
                      setStyle({ ...style, showLogo: e.target.checked })
                    }
                    className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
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
                    className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-300 bg-white p-1 shadow-xs"
                    title="Wgrane logo firmy"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={style.logoDataUrl}
                      alt="Podgląd logo"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141923] px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-100"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {style.logoDataUrl ? "Zmień logo" : "Wgraj logo (PNG/JPG)"}
                </button>
                {style.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setStyle({ ...style, logoDataUrl: null })}
                    className="rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-2 text-xs text-slate-500 dark:text-[#9CA6B8] hover:bg-red-50 hover:text-red-600"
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
                <span className="text-xs font-bold text-slate-800 dark:text-[#E6E9EF]">
                  Znak wodny
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  <input
                    type="checkbox"
                    checked={style.showWatermark}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setStyle({ ...style, showWatermark: checked });
                      if (checked) setShowWatermarkConstructor(true);
                    }}
                    className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                  />
                  Włącz
                </label>
              </div>
              {style.showWatermark && (
                <div className="space-y-3">
                  {/* Mode Switch: Text vs Image */}
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-[#1A2130] p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setStyle({ ...style, watermarkMode: "text" })
                      }
                      className={`rounded-md py-1 text-xs font-semibold transition-colors ${
                        style.watermarkMode === "text"
                          ? "bg-white dark:bg-[#141923] text-slate-900 dark:text-[#F4F5F7] shadow-xs"
                          : "text-slate-500 dark:text-[#9CA6B8] hover:text-slate-800"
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
                          ? "bg-white dark:bg-[#141923] text-slate-900 dark:text-[#F4F5F7] shadow-xs"
                          : "text-slate-500 dark:text-[#9CA6B8] hover:text-slate-800"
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
                      className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7]"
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
                            className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-300 bg-white p-1 shadow-xs"
                            title="Wgrany znak wodny"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={style.watermarkImageDataUrl}
                              alt="Podgląd znaku wodnego"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => watermarkFileInputRef.current?.click()}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#141923] px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-100"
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
                            className="rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-2 text-xs text-slate-500 dark:text-[#9CA6B8] hover:bg-red-50 hover:text-red-600"
                          >
                            Usuń
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#9CA6B8]">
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
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#9CA6B8]">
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
                    <div className="mb-1 text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                      Pozycja znaku na stronie A4
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-1.5">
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
                              : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-50"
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
          </>
          )}

          {/* Optional Sections Toggles + Save Style (Sub-tab: Sekcje i Zapis) */}
          {styleSubTab === "sections" && (
          <>
          <div className={SIDE_CARD_CLS}>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800">
              <Sliders className="h-3.5 w-3.5 text-amber-600" />
              Elementy na stronie A4
            </div>
            <div className="space-y-1.5 text-xs text-slate-700 dark:text-[#C5CDD9]">
              {[
                { key: "showCompanySubtitle", label: "Podtytuł / branża firmy" },
                { key: "showGuaranteeLine", label: "Wyróżnik / linia gwarancji" },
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
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 transition-colors hover:bg-amber-50/50"
                >
                  <span>{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={style[opt.key as keyof OfferStyle] as boolean}
                    onChange={(e) => {
                      setStyle({ ...style, [opt.key]: e.target.checked });
                      announceVisualChange(opt.label);
                    }}
                    className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                  />
                </label>
              ))}
            </div>
          </div>
          </>
          )}

          {/* Company Rubber Stamp & Signature Pad (Sub-tab: Pieczątka / Podpis) */}
          {styleSubTab === "stamp" && (
          <>
          <div className={`${SIDE_CARD_CLS} space-y-2.5`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-[#E6E9EF]">
                Pieczątka firmowa na PDF
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                <input
                  type="checkbox"
                  checked={style.showStamp}
                  onChange={(e) => {
                    setStyle({
                      ...style,
                      showStamp: e.target.checked,
                      showSignatures: e.target.checked ? true : style.showSignatures,
                    });
                    announceVisualChange(e.target.checked ? "Pieczątka włączona" : "Pieczątka ukryta");
                  }}
                  className="rounded border-slate-300 accent-amber-600"
                />
                Włącz
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowStampModal(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300/70 dark:border-[#DFA44C]/40 bg-amber-50/70 dark:bg-[#DFA44C]/12 px-2.5 py-1.5 text-[11px] font-bold text-amber-950 dark:text-[#F5DCAB] hover:bg-amber-100 dark:hover:bg-[#DFA44C]/20 cursor-pointer"
              >
                <Stamp className="h-3.5 w-3.5" />
                {style.stampImageDataUrl ? "Edytuj pieczątkę PNG" : "Kreator pieczątki PNG"}
              </button>
              {style.stampImageDataUrl && (
                <button
                  type="button"
                  onClick={() => setStyle((prev) => ({ ...prev, stampImageDataUrl: null }))}
                  className="rounded-lg border border-slate-200 dark:border-white/10 px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Usuń PNG
                </button>
              )}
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
                <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#141923] py-3.5 px-3">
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
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-1.5">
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
                        : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-50"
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
                        : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-50"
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
                        onClick={() => {
                          setStyle({ ...style, stampColor: c.hex });
                          announceVisualChange(`Tusz pieczątki: ${c.label}`);
                        }}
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
                        onClick={() => {
                          setStyle({ ...style, stampShape: sh.id });
                          announceVisualChange(`Styl pieczątki: ${sh.label}`);
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          sShape === sh.id
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2.5 w-3.5 ${
                            sh.id === "classic"
                              ? "border border-current"
                              : sh.id === "modern"
                                ? "rounded-[3px] border border-current"
                                : "border-y border-current"
                          }`}
                        />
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
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-[#F4F5F7]"
                  />
                  <input
                    type="text"
                    value={style.stampLine2 ?? ""}
                    onChange={(e) => setStyle({ ...style, stampLine2: e.target.value })}
                    placeholder={data.contactAddress || "Linia 2 (Adres / Imię i nazwisko)"}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7]"
                  />
                  <input
                    type="text"
                    value={style.stampLine3 ?? style.stampNip}
                    onChange={(e) => setStyle({ ...style, stampLine3: e.target.value, stampNip: e.target.value })}
                    placeholder="Linia 3 (NIP / REGON / Telefon)"
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7]"
                  />
                  <input
                    type="text"
                    value={style.stampLine4 ?? ""}
                    onChange={(e) => setStyle({ ...style, stampLine4: e.target.value })}
                    placeholder="Linia 4 (Tel. / E-mail / www)"
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7]"
                  />
                </div>
              </div>
              );
            })()}
          </div>

          {/* Handwritten Signature Pad */}
          <div className={SIDE_CARD_CLS}>
            <SignaturePad
              value={style.signatureDataUrl}
              onChange={(url) => {
                setStyle((prev) => ({
                  ...prev,
                  signatureDataUrl: url,
                  showSignatures: url ? true : prev.showSignatures,
                }));
                announceVisualChange(url ? "Podpis odręczny" : "Podpis usunięty");
              }}
            />
          </div>
          </>
          )}

          {/* Save Style to Browser & JSON Backup (shown in Sekcje i Zapis) */}
          {styleSubTab === "sections" && (
          <div className={`${SIDE_CARD_CLS} space-y-2`}>
            <button
              type="button"
              onClick={handleSaveToBrowser}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-amber-600"
            >
              {savedNotice ? (
                <>
                  <Check className="h-4 w-4 text-amber-300" />
                  Zapisano styl w przeglądarce
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 text-amber-400" />
                  Zapisz mój styl w przeglądarce
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetStyle}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-[#A7B1C2] transition-colors hover:bg-slate-50 hover:text-slate-900"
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
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#C5CDD9] transition-colors hover:border-amber-300 hover:bg-amber-50/50"
              >
                <FileJson className="h-3.5 w-3.5" />
                Kopia JSON
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#C5CDD9] transition-colors hover:border-amber-300 hover:bg-amber-50/50"
              >
                <Upload className="h-3.5 w-3.5" />
                Wczytaj JSON
              </button>
            </div>
          </div>
          )}
                    </div>
                  )}
                </section>
              )}

              {/* Helpful Post-Export Next Steps (AdSense-safe internal linking, no deceptive redirects) */}
              {lastExported && (
                <div className="rounded-2xl border border-amber-200 dark:border-[#E4AB52]/30 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60 p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
                      <Check className="h-4 w-4 text-amber-600" />
                      Plik {lastExported.toUpperCase()} został pobrany na Twoje urządzenie. Co dalej?
                    </div>
                    <button
                      type="button"
                      onClick={() => setLastExported(null)}
                      className="text-xs font-medium text-slate-500 dark:text-[#9CA6B8] hover:text-slate-800"
                    >
                      Zamknij
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <Link
                      href="/generator-faktur"
                      className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-[#E6E9EF] transition-colors hover:border-amber-400 dark:hover:border-[#E4AB52]/50 hover:bg-amber-50/50 dark:hover:bg-[#1A2130]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
                        Wystaw Fakturę VAT
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600 dark:group-hover:text-[#E4AB52]" />
                    </Link>
                    <Link
                      href="/protokol-odbioru"
                      className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-[#E6E9EF] transition-colors hover:border-amber-400 dark:hover:border-[#E4AB52]/50 hover:bg-amber-50/50 dark:hover:bg-[#1A2130]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ClipboardCheck className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
                        Protokół odbioru
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600 dark:group-hover:text-[#E4AB52]" />
                    </Link>
                    <Link
                      href="/kalkulator-marzy-vat"
                      className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-[#E6E9EF] transition-colors hover:border-amber-400 dark:hover:border-[#E4AB52]/50 hover:bg-amber-50/50 dark:hover:bg-[#1A2130]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Calculator className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
                        Sprawdź marżę i VAT
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600 dark:group-hover:text-[#E4AB52]" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Mobile / Tablet Auto-Scaled A4 Preview */
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-200/70 dark:bg-[#0D1017] p-3 sm:p-5">
              <ScaledA4Preview data={deferredData} style={deferredStyle} />
            </div>
          )}
        </div>

        {/* RIGHT STICKY PANEL — ALWAYS LIVE A4 PREVIEW */}
        <aside className="hidden lg:block lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-10.5rem)] lg:overflow-y-auto lg:pr-1 pb-6 space-y-2.5">
          <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 shadow-xs">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <Eye className="h-3.5 w-3.5 text-amber-600" />
              Podgląd A4 na żywo
            </span>
            <button
              type="button"
              onClick={() => setShowPdfPreviewModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1 text-[10.5px] font-bold text-amber-300 transition-colors hover:bg-slate-800 cursor-pointer"
            >
              Powiększ A4
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-slate-200/70 p-2.5 shadow-inner">
            <ScaledA4Preview data={deferredData} style={deferredStyle} />
          </div>
        </aside>
      </div>
      </div>

      {/* SLIM 2-ROW FLOATING OBSIDIAN ACTION DOCK — desktop (compact, zero crowding) */}
      <div className="hidden lg:block sticky bottom-2 z-30 px-4 xl:px-6 pointer-events-none print:hidden">
        <div className="pointer-events-auto relative mx-auto max-w-[1320px] overflow-hidden rounded-xl border border-white/15 obsidian-2k27 backdrop-blur-xl shadow-[0_14px_34px_-12px_rgba(2,6,23,0.62)]">
          <div
            aria-hidden="true"
            className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-amber-400/50 to-transparent"
          />

          {/* ROW 1: Slim Workspace, Style & Live Total */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 px-3 py-1.5 xl:px-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleNewOffer}
                title="Utwórz nową pustą ofertę"
                aria-label="Nowa oferta"
                className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/7 px-2 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap cursor-pointer"
              >
                <FilePlus2 className="h-3 w-3 shrink-0" />
                <span>Nowa oferta</span>
              </button>

              {mode === "custom" && (
                <>
                  <button
                    type="button"
                    onClick={handleSaveToBrowser}
                    title="Zapisz styl w przeglądarce"
                    aria-label="Zapisz styl"
                    className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 text-[11px] font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap cursor-pointer"
                  >
                    {savedNotice ? (
                      <Check className="h-3 w-3 text-amber-400 shrink-0" />
                    ) : (
                      <Save className="h-3 w-3 text-amber-400 shrink-0" />
                    )}
                    <span>{savedNotice ? "Styl zapisany" : "Zapisz styl"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetStyle}
                    title="Przywróć domyślny styl"
                    aria-label="Reset stylu"
                    className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 text-[11px] font-semibold text-slate-300 transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 shrink-0" />
                    <span>Reset stylu</span>
                  </button>
                </>
              )}

              <button
                type="button"
                data-testid="offer-save-desk-dock"
                onClick={handleSaveOfferToHistory}
                title="Zapisz pełną ofertę z danymi w Moim Biurku"
                aria-label="Zapisz ofertę do Mojego Biurka"
                className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/20 px-2.5 text-[11px] font-bold text-amber-100 transition-colors hover:bg-amber-500/30 whitespace-nowrap cursor-pointer"
              >
                {offerSavedNotice ? (
                  <Check className="h-3 w-3 text-amber-300 shrink-0" />
                ) : (
                  <Save className="h-3 w-3 text-amber-400 shrink-0" />
                )}
                <span>
                  {offerSavedNotice ? "Zapisano!" : isDirty ? "Zapisz do Biurka •" : "Zapisz do Biurka"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleConvertToInvoice}
                title="Przenieś dane klienta i pozycje do nowej Faktury VAT"
                aria-label="Wystaw fakturę VAT z tej oferty"
                className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 text-[11px] font-bold text-emerald-200 transition-colors hover:bg-emerald-500/25 whitespace-nowrap cursor-pointer"
              >
                <Receipt className="h-3 w-3 text-emerald-300 shrink-0" />
                <span>Wystaw fakturę</span>
              </button>
            </div>

            <div className="flex items-baseline gap-1.5 pl-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
                {data.vatExempt ? "Do zapłaty" : "Razem brutto"}
              </span>
              <span className="text-sm font-extrabold text-amber-300 tabular-nums whitespace-nowrap">
                {formattedLiveTotal} {data.currency}
              </span>
            </div>
          </div>

          {/* ROW 2: Slim Preview, Print & Export Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-1.5 xl:px-4">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="offer-preview-pdf-dock"
                onClick={() => setShowPdfPreviewModal(true)}
                title="Otwórz pełny podgląd PDF A4"
                aria-label="Podgląd PDF"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-100 transition-colors hover:bg-sky-500/25 hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                <span>Podgląd PDF A4</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                title="Drukuj ofertę"
                aria-label="Drukuj ofertę"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span>Drukuj</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportJPG}
                disabled={exporting !== null}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white px-3.5 text-xs font-bold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{exporting === "jpg" ? "JPG..." : "Pobierz JPG"}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPDF}
                disabled={exporting !== null}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-4 text-xs font-extrabold text-white shadow-[0_6px_16px_-5px_rgba(245,158,11,0.65)] transition-all hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{exporting === "pdf" ? "Generuję..." : "Pobierz PDF A4"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Content Below Workspace: AdSense slot cleanly separated from export controls */}
      <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-4 sm:px-6">
        {data.items.length > 10 && (
          <div className="mb-6 rounded-2xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50 dark:bg-[#DFB36B]/15 px-4 py-3 text-xs text-amber-900 dark:text-[#F2D59B]">
            Masz już <strong>{data.items.length} pozycji</strong> w ofercie —
            sprawdź na <strong>Podglądzie A4</strong>, czy całość mieści się
            wygodnie na jednej stronie (możesz skrócić opisy lub ukryć niepotrzebne
            sekcje w prawym panelu).
          </div>
        )}

        {/* AdSense-ready Horizontal Slot — generous spacing from interactive buttons per AdSense policy */}
        <div className="my-4">
          <AdSlot variant="leaderboard" slotId="offer-mid-leaderboard" />
        </div>

        {/* SEO & Practical Offer FAQ below Offer Generator */}
        <section className="mt-8 rounded-2xl border border-slate-200/90 bg-white/95 p-6 sm:p-8 shadow-xs">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 mb-4">
            Najczęstsze pytania o tworzenie ofert handlowych PDF (Poradnik i prawo)
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3 text-sm text-slate-600 leading-relaxed">
            <div>
              <h3 className="font-bold text-slate-900 mb-1">
                1. Czy oferta musi mieć NIP? (Firma vs klient prywatny)
              </h3>
              <p>
                Oferta nie musi mieć NIP, ale przy wycenie B2B warto podać NIP firmy i klienta —
                ułatwia późniejsze wystawienie faktury VAT jednym kliknięciem. Dla klienta
                prywatnego podaj imię, nazwisko, adres, wyraźną cenę brutto i zostaw pole NIP puste.
              </p>
            </div>
            <div>
              <h3 className="font-bold text-slate-900 mb-1">
                2. Netto czy brutto? A jeśli jestem zwolniony z VAT?
              </h3>
              <p>
                Najlepiej pokazać obie kwoty — generator wylicza Netto, VAT i Brutto automatycznie.
                Jeśli korzystasz ze zwolnienia z VAT, zaznacz opcję <strong>„Zwolniony z VAT”</strong>,
                a oferta wyświetli jedną cenę oraz gotową adnotację prawną (art. 113 ustawy o VAT).
              </p>
            </div>
            <div>
              <h3 className="font-bold text-slate-900 mb-1">
                3. Ważność oferty, logo i prywatność danych
              </h3>
              <p>
                Standardowa ważność oferty to 7–30 dni — chroni przed wzrostem cen materiałów.
                Możesz dodać logo (PNG, JPG, SVG), dopasować paletę kolorów, pieczątkę i podpis.
                W trybie gościa szkice zapisują się lokalnie w przeglądarce (bez rejestracji);
                generowanie wektorowego PDF używa opcjonalnie /api/pdf.
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-200/80 dark:border-white/[0.08] pt-5">
            <div className="mb-3 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9]">
              Powiązane narzędzia do następnego kroku:
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/generator-faktur"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
              >
                Generator Faktur VAT
              </Link>
              <Link
                href="/protokol-odbioru"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
              >
                Protokół Odbioru Prac
              </Link>
              <Link
                href="/kalkulator-marzy-vat"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
              >
                Kalkulator Marży i VAT
              </Link>
              <Link
                href="/dokumenty"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
              >
                Wszystkie dokumenty A4 →
              </Link>
            </div>
          </div>
        </section>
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

      {showWatermarkConstructor && (
        <WatermarkConstructorModal
          open={showWatermarkConstructor}
          data={data}
          style={style}
          onChange={(next) => setStyle(next)}
          onClose={() => setShowWatermarkConstructor(false)}
        />
      )}

      {showCatalogModal && (
        <CatalogPickerModal
          open={showCatalogModal}
          onClose={() => setShowCatalogModal(false)}
          items={catalogItems}
          onItemsChange={setCatalogItems}
          onInsert={handleInsertCatalogItem}
          currency={data.currency}
        />
      )}

      {showEmailModal && (
        <EmailCopyModal
          open={showEmailModal}
          onClose={() => setShowEmailModal(false)}
          defaultRecipientEmail={data.clientEmail}
          params={{
            kind: "offer",
            docNumber: data.docNumber,
            senderName: data.companyName,
            recipientName: data.clientName,
            totalGrossLabel: `${formattedLiveTotal} ${data.currency}`,
            dueDateOrValidity: data.validityText,
          }}
        />
      )}

      {showStampModal && (
        <StampCreatorModal
          open={showStampModal}
          onClose={() => setShowStampModal(false)}
          initialCompany={data.companyName}
          initialNip={style.stampNip}
          initialAddress={data.contactAddress}
          initialContact={data.contactPhone || data.contactEmail}
          onApply={(pngDataUrl) =>
            setStyle((prev) => ({
              ...prev,
              stampImageDataUrl: pngDataUrl,
              showStamp: true,
              showSignatures: true,
            }))
          }
        />
      )}

      {showPdfPreviewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Podgląd oferty PDF A4"
          data-testid="offer-pdf-preview-modal"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 sm:p-6 backdrop-blur-sm print:hidden"
          onClick={() => setShowPdfPreviewModal(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/12 bg-slate-100 dark:bg-[#0D1017] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950 px-4 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-sm font-extrabold truncate">
                  Podgląd PDF A4 · {data.docNumber || "Oferta"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Drukuj</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJPG}
                  disabled={exporting !== null}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{exporting === "jpg" ? "JPG..." : "Pobierz JPG"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPDF}
                  disabled={exporting !== null}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 text-xs font-extrabold text-white hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{exporting === "pdf" ? "Generuję..." : "Pobierz PDF A4"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPdfPreviewModal(false)}
                  aria-label="Zamknij podgląd PDF"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="mx-auto max-w-[794px]">
                <ScaledA4Preview data={data} style={style} />
              </div>
            </div>
          </div>
        </div>
      )}

      <MobileGeneratorBar
        activeMode={activeView === "preview" ? "preview" : "form"}
        onSelectForm={() => setActiveView("edit")}
        onSelectPreview={() => setActiveView("preview")}
        onDownloadPdf={() => void handleExportPDF()}
        downloading={exporting === "pdf"}
        totalLabel={`${formattedLiveTotal} ${data.currency}`}
      />

      <SaveToast
        message={
          savedNotice
            ? "Styl zapisany w Moim Biurku"
            : offerSavedNotice
              ? "Oferta zapisana w Moim Biurku"
              : null
        }
        actionLabel="Otwórz Biurko"
        onAction={() => {
          if (typeof window !== "undefined" && window.location.pathname === "/") {
            onBack();
            window.setTimeout(() => {
              document
                .getElementById("moje-biurko")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 120);
          } else {
            router.push("/#moje-biurko");
          }
        }}
        onDismiss={() => {
          setSavedNotice(false);
          setOfferSavedNotice(false);
        }}
      />
    </div>
  );
}
