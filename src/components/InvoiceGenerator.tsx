"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  FilePlus2,
  History,
  Image as ImageIcon,
  Info,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  Upload,
  AlertTriangle,
  X,
} from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import {
  CURRENCIES,
  DEFAULT_OFFER_STYLE,
  OfferStyle,
  SavedStylePreset,
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
  STYLE_PALETTES,
} from "@/types/offer";
import {
  DEFAULT_INVOICE_TOGGLES,
  INVOICE_SUBTYPE_META,
  InvoiceData,
  InvoiceItem,
  InvoiceStyleToggles,
  InvoiceSubtypeId,
  MARGIN_SCHEME_LABELS,
  MarginSchemeType,
  PAYMENT_METHODS,
  PaymentStatus,
  SavedInvoiceEntry,
  STORAGE_KEY_INVOICE_DRAFT,
  STORAGE_KEY_INVOICE_HISTORY,
  VAT_EXEMPT_PRESETS,
  VatRateOption,
} from "@/types/invoice";
import {
  addDaysIso,
  cloneInvoiceItems,
  computeInvoiceSummary,
  formatInvoiceMoney,
  getInvoiceComplianceIssues,
  incrementInvoiceDocNumber,
  parseEuVatId,
  validateNip,
  validatePolishIban,
} from "@/lib/invoiceMath";
import { identifyPolishBank } from "@/lib/polishBanks";
import { buildKsefFa3Xml, getKsefReadinessIssues } from "@/lib/ksefXml";
import {
  TRANSFER_INVOICE_FROM_OFFER_KEY,
  TransferOfferToInvoicePayload,
} from "@/lib/calcStorage";
import {
  filterContractors,
  loadContractors,
  saveContractors,
  SavedContractor,
  upsertContractor,
} from "@/lib/contractors";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { hydrateFromIdbIfMissing, saveMirroredJson } from "@/lib/idbMirror";
import { upsertSavedEntry } from "@/lib/localStorageHealth";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import dynamic from "next/dynamic";
import { InvoicePreviewA4 } from "./InvoicePreviewA4";
import { DefaultStyleBar } from "./DefaultStyleBar";
import {
  CompanyEmployee,
  loadActiveEmployeeId,
  loadCompanyEmployees,
  saveActiveEmployeeId,
} from "@/lib/companyTeam";
import { SaveToast } from "./SaveToast";
import { ScaledA4Preview } from "./ScaledA4Preview";
import { WatermarkConstructorModal } from "./WatermarkConstructorModal";

import {
  BookOpen,
  Building2,
  Loader2,
  Mail,
  Redo2,
  RefreshCw,
  Search,
  ShieldCheck,
  Stamp,
  Undo2,
} from "lucide-react";
import { validateKsefFa3Xml } from "@/lib/ksefValidator";
import {
  CatalogItem,
  loadCatalogItems,
  loadSellerProfiles,
  saveSellerProfiles,
  SellerProfile,
  upsertSellerProfile,
} from "@/lib/catalog";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";
import { useUndoRedo } from "@/lib/useUndoRedo";
import { MobileGeneratorBar } from "./MobileGeneratorBar";
import { formatCurrency } from "@/lib/formatters";
import {
  computeInvoiceStepStates,
  DocumentSaveStatus,
  getInvoiceLineReadouts,
} from "@/lib/documentStudio";
import { OfferStepHeader } from "./documents/OfferStepHeader";
import { SaveStatusIndicator } from "./documents/SaveStatusIndicator";
import { DocumentPreviewPanel } from "./documents/DocumentPreviewPanel";
import { DocumentActionBar } from "./documents/DocumentActionBar";
import {
  DemoExportGuardModal,
  DemoModeBar,
  DemoPreviewRibbon,
} from "./documents/DemoModeBar";
import { DocumentAiReplyAssistant } from "./DocumentAiReplyAssistant";
import {
  buildDemoInvoiceData,
  buildEmptyInvoiceData,
  detectDemoDataMarkers,
  evaluateGeneratorValidation,
  focusValidationField,
} from "@/lib/demoMode";

const SignaturePad = dynamic(
  () => import("./SignaturePad").then((m) => m.SignaturePad),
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

export type { InvoiceSubtypeId };

interface InvoiceGeneratorProps {
  subtype: InvoiceSubtypeId;
  onBack: () => void;
  initialSeedData?: InvoiceData | null;
  onClearSeedData?: () => void;
  onConvertToSubtype?: (nextSubtype: InvoiceSubtypeId, seededData: InvoiceData) => void;
}

const INPUT_CLS =
  "w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3.5 py-2.5 text-[15px] font-medium text-[#20252B] placeholder:text-[#626C7A]/70 transition-colors duration-150 focus:bg-white focus:border-[#20252B] focus:outline-none focus:ring-2 focus:ring-[#E98636]/25";
const INPUT_SM_CLS =
  "w-full rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-2 text-sm font-medium text-[#20252B] placeholder:text-[#626C7A]/70 transition-colors duration-150 focus:bg-white focus:border-[#20252B] focus:outline-none focus:ring-2 focus:ring-[#E98636]/25";
const LABEL_CLS = "mb-1.5 block text-[12px] font-semibold tracking-tight text-[#4E5866]";
const CARD_CLS =
  "rounded-2xl border border-[#20252B]/10 bg-white p-3.5 sm:p-5 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_12px_28px_-24px_rgba(32,37,43,0.14)]";
const SIDE_CARD_CLS =
  "rounded-2xl border border-[#20252B]/10 bg-white p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(32,37,43,0.03)]";
const SECTION_HEADING_CLS =
  "flex items-center gap-2.5 text-base font-extrabold tracking-tight text-[#20252B]";

function buildInitialInvoiceData(
  subtype: InvoiceSubtypeId,
  baseDate = "2026-12-20"
): InvoiceData {
  return buildEmptyInvoiceData(subtype, baseDate);
}

function InvoiceNumberInput({
  value,
  min = 0,
  max,
  step = "any",
  fallback = 0,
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

export function InvoiceGenerator({
  subtype,
  onBack,
  initialSeedData,
  onClearSeedData,
  onConvertToSubtype,
}: InvoiceGeneratorProps) {
  const router = useRouter();
  const meta = INVOICE_SUBTYPE_META[subtype];

  const [data, setData] = useState<InvoiceData>(() => buildInitialInvoiceData(subtype));
  const [style, setStyle] = useState<OfferStyle>(() => ({
    ...DEFAULT_OFFER_STYLE,
    watermarkText: meta.defaultWatermark,
  }));
  const [toggles, setToggles] = useState<InvoiceStyleToggles>(DEFAULT_INVOICE_TOGGLES);
  const deferredData = useDeferredValue(data);
  const deferredStyle = useDeferredValue(style);
  const deferredToggles = useDeferredValue(toggles);

  const [activeView, setActiveView] = useState<"edit" | "preview">("edit");
  const [rightTab, setRightTab] = useState<"preview" | "ksef">("preview");
  const [openSections, setOpenSections] = useState({
    s1: true,
    s2: true,
    s3: true,
    s4: false,
    s5: false,
  });
  const toggleSection = (key: keyof typeof openSections) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const [ksefCopied, setKsefCopied] = useState(false);
  const [history, setHistory] = useState<SavedInvoiceEntry[]>([]);
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null);
  const [savedStyles, setSavedStyles] = useState<SavedStylePreset[]>([]);
  const [contractors, setContractors] = useState<SavedContractor[]>([]);
  const [showContractors, setShowContractors] = useState(false);
  const [contractorQuery, setContractorQuery] = useState("");
  const [contractorSavedNotice, setContractorSavedNotice] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showWatermarkConstructor, setShowWatermarkConstructor] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [lastExported, setLastExported] = useState<"pdf" | "jpg" | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [demoGuardAction, setDemoGuardAction] = useState<null | "pdf" | "jpg">(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [invoiceSavedNotice, setInvoiceSavedNotice] = useState(false);
  const [saveStatus, setSaveStatus] = useState<DocumentSaveStatus>("idle");
  const [activeStepKey, setActiveStepKey] = useState<keyof typeof openSections>("s1");
  const sectionRefs = useRef<Partial<Record<keyof typeof openSections, HTMLElement | null>>>({});
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [savePrompt, setSavePrompt] = useState<{
    kind: "invoice" | "style";
    name: string;
    mode: "overwrite" | "copy";
  } | null>(null);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [sellerProfiles, setSellerProfiles] = useState<SellerProfile[]>([]);
  const [sellerSavedNotice, setSellerSavedNotice] = useState(false);
  const [mfLoading, setMfLoading] = useState(false);
  const [mfResult, setMfResult] = useState<{
    statusVat: string;
    nip: string;
    accountNumbers: string[];
    checkedDate: string;
  } | null>(null);
  const [nbpLoading, setNbpLoading] = useState(false);
  const [nbpNotice, setNbpNotice] = useState<string | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showStampModal, setShowStampModal] = useState(false);
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string>("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setEmployees(loadCompanyEmployees());
      setActiveEmployeeId(loadActiveEmployeeId() ?? "");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSwitchInvoiceEmployee = (empId: string) => {
    setActiveEmployeeId(empId);
    saveActiveEmployeeId(empId || null);
    const emp = employees.find((e) => e.id === empId);
    if (!emp) return;
    setData((prev) => ({
      ...prev,
      issuerName: emp.fullName,
    }));
    setStyle((prev) => ({
      ...prev,
      signatureDataUrl: emp.signatureDataUrl || prev.signatureDataUrl,
      showSignatures: true,
      showStamp: true,
      stampMode: "advisor",
      stampLine1: emp.role.toUpperCase() || "DORADCA KLIENTA",
      stampLine2: emp.fullName,
      stampLine3: emp.phone ? `Tel.: ${emp.phone}` : data.sellerPhone,
      stampLine4: emp.email || data.sellerEmail,
    }));
  };

  const { canUndo, canRedo, undo, redo } = useUndoRedo({
    value: data,
    onChange: setData,
  });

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
  const initialDefaultRef = useRef<InvoiceData>(data);
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string | null>(null);

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        data,
        accent: style.accentColor,
        palette: style.paletteId,
        logo: style.logoDataUrl ? style.logoDataUrl.length : 0,
        watermark: style.watermarkText,
        toggles,
      }),
    [data, style.accentColor, style.paletteId, style.logoDataUrl, style.watermarkText, toggles]
  );

  const isDirty =
    lastSavedSnapshot !== null &&
    currentSnapshot !== lastSavedSnapshot;

  useUnsavedGuard(isDirty);

  const showUiError = (msg: string) => {
    setUiError(msg);
    window.setTimeout(() => {
      setUiError((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  // Load saved branding style, company profile, history (with IndexedDB fallback), current dates, and optional URL draft/entry on mount
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const today = new Date().toISOString().slice(0, 10);
          const defaultDue = addDaysIso(today, meta.defaultDueDays);
          const defaultDocNum = `${meta.prefix}/${today.slice(0, 4)}/${today.slice(5, 7)}/001`;
          initialDefaultRef.current = {
            ...initialDefaultRef.current,
            docNumber: defaultDocNum,
            issueDate: today,
            saleDate: today,
            dueDate: defaultDue,
          };
          let baselineData: InvoiceData = {
            ...initialDefaultRef.current,
          };
          let baselineStyle: OfferStyle = {
            ...DEFAULT_OFFER_STYLE,
            watermarkText: meta.defaultWatermark,
          };
          let baselineToggles: InvoiceStyleToggles = DEFAULT_INVOICE_TOGGLES;

          setData((prev) => ({
            ...prev,
            docNumber: defaultDocNum,
            issueDate: today,
            saleDate: today,
            dueDate: defaultDue,
          }));

          const [savedStyle, savedCompany, rawStylesList, rawHistory] = await Promise.all([
            hydrateFromIdbIfMissing(STORAGE_KEY_STYLE),
            hydrateFromIdbIfMissing(STORAGE_KEY_COMPANY),
            hydrateFromIdbIfMissing(STORAGE_KEY_STYLES_LIST),
            hydrateFromIdbIfMissing(STORAGE_KEY_INVOICE_HISTORY),
          ]);
          if (cancelled) return;

          if (savedStyle) {
            const parsedStyle = JSON.parse(savedStyle) as Partial<OfferStyle>;
            baselineStyle = {
              ...baselineStyle,
              ...parsedStyle,
              watermarkText: parsedStyle.watermarkText || meta.defaultWatermark,
            };
            setStyle(baselineStyle);
          }

          if (savedCompany) {
            const parsedCompany = JSON.parse(savedCompany);
            baselineData = {
              ...baselineData,
              sellerName: parsedCompany.companyName ?? baselineData.sellerName,
              sellerAddress: parsedCompany.contactAddress ?? baselineData.sellerAddress,
              sellerPhone: parsedCompany.contactPhone ?? baselineData.sellerPhone,
              sellerEmail: parsedCompany.contactEmail ?? baselineData.sellerEmail,
            };
            setData((prev) => ({
              ...prev,
              sellerName: parsedCompany.companyName ?? prev.sellerName,
              sellerAddress: parsedCompany.contactAddress ?? prev.sellerAddress,
              sellerPhone: parsedCompany.contactPhone ?? prev.sellerPhone,
              sellerEmail: parsedCompany.contactEmail ?? prev.sellerEmail,
            }));
          }

          let parsedStyles: SavedStylePreset[] = [];
          if (rawStylesList) {
            parsedStyles = JSON.parse(rawStylesList);
            setSavedStyles(parsedStyles);
          }

          let parsedHistory: SavedInvoiceEntry[] = [];
          if (rawHistory) {
            parsedHistory = JSON.parse(rawHistory);
            setHistory(parsedHistory);
          }

          setContractors(loadContractors());
          setCatalogItems(loadCatalogItems());
          setSellerProfiles(loadSellerProfiles());

          if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const invoiceId = params.get("invoiceId");
            const styleId = params.get("styleId");
            if (invoiceId) {
              const found = parsedHistory.find((entry) => entry.id === invoiceId);
              if (found) {
                baselineData = found.data;
                baselineStyle = found.style;
                if (found.toggles) baselineToggles = found.toggles;
                setActiveInvoiceId(found.id);
                setData(found.data);
                setStyle(found.style);
                if (found.toggles) setToggles(found.toggles);
              }
            } else if (styleId) {
            const foundStyle = parsedStyles.find((s) => s.id === styleId);
            if (foundStyle) {
              setStyle(foundStyle.style);
              setData((prev) => ({
                ...prev,
                sellerName: foundStyle.company.companyName || prev.sellerName,
                sellerAddress: foundStyle.company.contactAddress || prev.sellerAddress,
                sellerPhone: foundStyle.company.contactPhone || prev.sellerPhone,
                sellerEmail: foundStyle.company.contactEmail || prev.sellerEmail,
              }));
            }
          } else if (params.get("fromOffer") === "1") {
            const rawTransfer = localStorage.getItem(TRANSFER_INVOICE_FROM_OFFER_KEY);
            if (rawTransfer) {
              const payload = JSON.parse(rawTransfer) as TransferOfferToInvoicePayload;
              if (payload?.data) {
                const od = payload.data;
                const mappedItems: InvoiceItem[] =
                  Array.isArray(od.items) && od.items.length > 0
                    ? od.items.map((item, idx) => ({
                        id: `${Date.now()}_of_${idx}`,
                        name: item.title || "Pozycja z oferty",
                        description: item.description || "",
                        qty: item.quantity || 1,
                        unit: item.unit || "szt.",
                        netPrice: item.netPrice || 0,
                        vatRate: od.vatExempt
                          ? ("zw" as VatRateOption)
                          : item.vatRate === 23 ||
                              item.vatRate === 8 ||
                              item.vatRate === 5 ||
                              item.vatRate === 0
                            ? (item.vatRate as VatRateOption)
                            : 23,
                      }))
                    : [];
                setData((prev) => ({
                  ...prev,
                  sellerName: od.companyName || prev.sellerName,
                  sellerNip: od.companyNip || prev.sellerNip,
                  sellerAddress: od.contactAddress || prev.sellerAddress,
                  sellerPhone: od.contactPhone || prev.sellerPhone,
                  sellerEmail: od.contactEmail || prev.sellerEmail,
                  buyerName: od.clientName || prev.buyerName,
                  buyerNip: od.clientNip || prev.buyerNip,
                  buyerAddress: od.clientLocation || prev.buyerAddress,
                  currency: od.currency || prev.currency,
                  discountPercent:
                    typeof od.discountPercent === "number" ? od.discountPercent : prev.discountPercent,
                  notes: od.notesText ? od.notesText : prev.notes,
                  items: mappedItems.length > 0 ? mappedItems : prev.items,
                }));
                if (payload.style) {
                  setStyle((prev) => ({
                    ...prev,
                    ...payload.style,
                    watermarkText: prev.watermarkText,
                  }));
                }
              }
              localStorage.removeItem(TRANSFER_INVOICE_FROM_OFFER_KEY);
            }
          } else if (params.get("draft") === "1") {
            const rawDraft = localStorage.getItem(STORAGE_KEY_INVOICE_DRAFT);
            if (rawDraft) {
              const d = JSON.parse(rawDraft);
              if (d?.data && (!d.subtype || d.subtype === subtype)) {
                setData((prev) => ({ ...prev, ...d.data, subtype }));
                if (d.style) setStyle((prev) => ({ ...prev, ...d.style }));
                if (d.toggles) setToggles((prev) => ({ ...prev, ...d.toggles }));
              } else if (!d?.subtype || d.subtype === subtype) {
                // Backward compatibility with legacy draft shape
                setData((prev) => ({
                  ...prev,
                  docNumber: d.docNumber ?? prev.docNumber,
                  customBadge: d.customBadge ?? prev.customBadge,
                  issuePlace: d.issuePlace ?? prev.issuePlace,
                  issueDate: d.issueDate ?? prev.issueDate,
                  saleDate: d.saleDate ?? prev.saleDate,
                  dueDate: d.dueDate ?? prev.dueDate,
                  paymentMethod: d.paymentMethod ?? prev.paymentMethod,
                  paymentStatus: d.paymentStatus ?? prev.paymentStatus,
                  bankAccount: d.bankAccount ?? prev.bankAccount,
                  notes: d.notes ?? prev.notes,
                  currency: d.currency ?? prev.currency,
                  sellerName: d.sellerName ?? prev.sellerName,
                  sellerNip: d.sellerNip ?? prev.sellerNip,
                  sellerAddress: d.sellerAddress ?? prev.sellerAddress,
                  buyerName: d.buyerName ?? prev.buyerName,
                  buyerNip: d.buyerNip ?? prev.buyerNip,
                  buyerAddress: d.buyerAddress ?? prev.buyerAddress,
                  items: Array.isArray(d.items) && d.items.length > 0 ? d.items : prev.items,
                }));
              }
            }
          }
          }
          if (initialSeedData && initialSeedData.subtype === subtype) {
            baselineData = { ...initialSeedData };
            setData(baselineData);
            onClearSeedData?.();
          }
          setLastSavedSnapshot(
            JSON.stringify({
              data: baselineData,
              accent: baselineStyle.accentColor,
              palette: baselineStyle.paletteId,
              logo: baselineStyle.logoDataUrl ? baselineStyle.logoDataUrl.length : 0,
              watermark: baselineStyle.watermarkText,
              toggles: baselineToggles,
            })
          );
        } catch (err) {
          console.error("Failed to restore saved invoice state:", err);
        }
      })();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [initialSeedData, meta.defaultDueDays, meta.defaultWatermark, meta.prefix, onClearSeedData, subtype]);

  // Live-refresh saved invoices, styles, contractors, catalog & seller profiles on cloud sync
  useEffect(() => {
    const onCloudSync = () => {
      try {
        const rawHistory = localStorage.getItem(STORAGE_KEY_INVOICE_HISTORY);
        setHistory(rawHistory ? (JSON.parse(rawHistory) as SavedInvoiceEntry[]) : []);
        const rawStyles = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
        setSavedStyles(rawStyles ? (JSON.parse(rawStyles) as SavedStylePreset[]) : []);
        setContractors(loadContractors());
        setCatalogItems(loadCatalogItems());
        setSellerProfiles(loadSellerProfiles());
      } catch {
        /* ignore malformed storage */
      }
    };
    window.addEventListener("calcupdf-workspace-sync", onCloudSync);
    return () => window.removeEventListener("calcupdf-workspace-sync", onCloudSync);
  }, []);

  const summary = computeInvoiceSummary(data);

  const PROFORMA_DISCLAIMER =
    "Dokument nie jest fakturą VAT w rozumieniu ustawy o VAT i nie stanowi podstawy do odliczenia podatku naliczonego.";

  const handleConvertDocument = (
    targetSubtype: "correction-invoice" | "proforma" | "vat-invoice"
  ) => {
    if (!onConvertToSubtype) return;
    const today = new Date().toISOString().slice(0, 10);
    const targetMeta = INVOICE_SUBTYPE_META[targetSubtype];
    const nextDocNumber = `${targetMeta.prefix}/${today.slice(0, 4)}/${today.slice(5, 7)}/001`;
    const baseCloned: InvoiceData = {
      ...data,
      subtype: targetSubtype,
      docNumber: nextDocNumber,
      issueDate: today,
      dueDate: addDaysIso(today, targetMeta.defaultDueDays),
      items: cloneInvoiceItems(data.items),
    };

    if (targetSubtype === "correction-invoice") {
      onConvertToSubtype("correction-invoice", {
        ...baseCloned,
        correctionRefNumber: data.docNumber,
        correctionRefDate: data.issueDate,
        correctionReason:
          data.correctionReason?.trim() ||
          "Zmiana ceny / ilości po uzgodnieniu stron (art. 106j ustawy o VAT)",
        advanceBeforeGross: Math.round(summary.totalGross * 100) / 100,
      });
      return;
    }

    if (targetSubtype === "proforma") {
      const nextNotes = data.notes?.includes("nie jest fakturą VAT")
        ? data.notes
        : [PROFORMA_DISCLAIMER, data.notes?.trim()].filter(Boolean).join("\n");
      onConvertToSubtype("proforma", {
        ...baseCloned,
        notes: nextNotes,
      });
      return;
    }

    // Converting Pro Forma -> VAT Invoice
    const cleanedNotes = (data.notes || "")
      .replace(PROFORMA_DISCLAIMER, "")
      .trim();
    const refNote = data.docNumber ? `Wystawiono na podstawie Pro Formy nr ${data.docNumber}.` : "";
    onConvertToSubtype("vat-invoice", {
      ...baseCloned,
      saleDate: today,
      notes: [refNote, cleanedNotes].filter(Boolean).join("\n"),
    });
  };
  const complianceIssues = getInvoiceComplianceIssues(data, summary);
  const invoiceLineReadouts = getInvoiceLineReadouts(data);
  const invoiceSteps = computeInvoiceStepStates(data, style, subtype);
  const formattedLiveTotal = formatCurrency(data.currency, summary.totalGross);

  const saveDraftNow = (grossValue: number) => {
    setSaveStatus("saving");
    try {
      const raw = JSON.stringify({
        subtype,
        docNumber: data.docNumber,
        buyerName: data.buyerName,
        currency: data.currency,
        totalGross: Math.round(grossValue * 100) / 100,
        updatedAt: new Date().toISOString(),
        data,
        style,
        toggles,
      });
      const res = saveMirroredJson(STORAGE_KEY_INVOICE_DRAFT, raw);
      if (!res.localOk && res.quotaExceeded) {
        setSaveStatus("error");
        showUiError("Mało miejsca w pamięci przeglądarki - szkic zachowany w IndexedDB. Wyczyść stare szkice w Moim Biurku → Dostosuj.");
      } else if (res.localOk) {
        setSaveStatus("saved");
      } else {
        setSaveStatus("error");
      }
    } catch {
      setSaveStatus("error");
    }
  };

  // Auto-save active invoice draft whenever any field changes away from initial state
  useEffect(() => {
    const dirty =
      JSON.stringify(data) !== JSON.stringify(initialDefaultRef.current) ||
      Boolean(style.logoDataUrl) ||
      Boolean(style.signatureDataUrl);
    if (!dirty) return;
    setSaveStatus("dirty");
    const timer = window.setTimeout(() => saveDraftNow(summary.totalGross), 800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, style, toggles, summary.totalGross]);

  useEffect(() => {
    if (!showPdfPreviewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowPdfPreviewModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showPdfPreviewModal]);

  const handleSaveInvoiceToHistory = () => {
    const existing = activeInvoiceId
      ? history.find((h) => h.id === activeInvoiceId)
      : null;
    const defaultLabel =
      existing?.customName ||
      data.buyerName.trim() ||
      data.docNumber.trim() ||
      meta.shortTitle;
    setSavePrompt({
      kind: "invoice",
      name: defaultLabel,
      mode: activeInvoiceId ? "overwrite" : "copy",
    });
  };

  const commitSaveInvoice = (
    rawName: string,
    modeChoice: "overwrite" | "copy" = "copy"
  ) => {
    const defaultLabel =
      data.buyerName.trim() || data.docNumber.trim() || meta.shortTitle;
    const customName = rawName.trim() || defaultLabel;
    const entryId =
      modeChoice === "overwrite" && activeInvoiceId
        ? activeInvoiceId
        : String(Date.now());

    const entry: SavedInvoiceEntry = {
      id: entryId,
      customName,
      savedAt: new Date().toLocaleString("pl-PL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      subtype,
      docNumber: data.docNumber || "Bez numeru",
      buyerName: data.buyerName || "Nabywca",
      currency: data.currency,
      totalGross: summary.totalGross,
      data,
      style,
      toggles,
    };

    const next = upsertSavedEntry(history, entry, modeChoice, activeInvoiceId, 50);
    setHistory(next);
    setActiveInvoiceId(entryId);
    setSavePrompt(null);
    setLastSavedSnapshot(currentSnapshot);
    const res = saveMirroredJson(STORAGE_KEY_INVOICE_HISTORY, JSON.stringify(next));
    if (res.localOk) {
      setSaveStatus("saved");
      setInvoiceSavedNotice(true);
      setTimeout(() => setInvoiceSavedNotice(false), 3800);
    } else {
      setSaveStatus("error");
    }
    if (!res.localOk && res.quotaExceeded) {
      setSaveStatus("error");
      showUiError(
        "Pamięć localStorage jest pełna - dokument bezpiecznie zapisany w IndexedDB. Wyczyść stare szkice w Moim Biurku → Dostosuj."
      );
    }
  };

  const handleLoadHistoryEntry = (entry: SavedInvoiceEntry, asCopy = false) => {
    const nextData = {
      ...entry.data,
      docNumber: asCopy ? `${entry.data.docNumber}-KOPIA` : entry.data.docNumber,
      issueDate: asCopy ? new Date().toISOString().slice(0, 10) : entry.data.issueDate,
    };
    const nextToggles = entry.toggles ?? toggles;
    setData(nextData);
    setStyle(entry.style);
    if (entry.toggles) setToggles(entry.toggles);
    setActiveInvoiceId(asCopy ? null : entry.id);
    setLastSavedSnapshot(
      JSON.stringify({
        data: nextData,
        accent: entry.style.accentColor,
        palette: entry.style.paletteId,
        logo: entry.style.logoDataUrl ? entry.style.logoDataUrl.length : 0,
        watermark: entry.style.watermarkText,
        toggles: nextToggles,
      })
    );
    setShowHistory(false);
  };

  const handleDeleteHistoryEntry = (id: string) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    if (activeInvoiceId === id) setActiveInvoiceId(null);
    saveMirroredJson(STORAGE_KEY_INVOICE_HISTORY, JSON.stringify(next));
  };

  const handleSaveToBrowser = () => {
    const defaultStyleName = data.sellerName.trim().slice(0, 28) || "Mój styl";
    setSavePrompt({ kind: "style", name: defaultStyleName, mode: "copy" });
  };

  const commitSaveStyle = (rawName: string) => {
    const defaultStyleName = data.sellerName.trim().slice(0, 28) || "Mój styl";
    const presetName = rawName.trim() || defaultStyleName;

    const existingCompanyRaw = (() => {
      try {
        const s = localStorage.getItem(STORAGE_KEY_COMPANY);
        return s ? JSON.parse(s) : {};
      } catch {
        return {};
      }
    })();

    const companyPayload = {
      companyName: data.sellerName,
      companySubtitle: existingCompanyRaw.companySubtitle ?? "Profesjonalne Usługi",
      guaranteeLine: existingCompanyRaw.guaranteeLine ?? "",
      contactAddress: data.sellerAddress,
      contactPhone: data.sellerPhone || "",
      contactEmail: data.sellerEmail || "",
      issuerSignatureLabel: data.issuerSignatureLabel,
    };

    setSavePrompt(null);
    const r1 = saveMirroredJson(STORAGE_KEY_STYLE, JSON.stringify(style));
    const r2 = saveMirroredJson(STORAGE_KEY_COMPANY, JSON.stringify(companyPayload));

    const preset: SavedStylePreset = {
      id: Date.now().toString(),
      name: presetName,
      style,
      company: companyPayload,
    };
    const nextStyles = [
      preset,
      ...savedStyles.filter((s) => s.name.toLowerCase() !== presetName.toLowerCase()),
    ].slice(0, 20);
    setSavedStyles(nextStyles);
    const r3 = saveMirroredJson(STORAGE_KEY_STYLES_LIST, JSON.stringify(nextStyles));

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3800);
    if ((!r1.localOk && r1.quotaExceeded) || (!r2.localOk && r2.quotaExceeded) || (!r3.localOk && r3.quotaExceeded)) {
      showUiError("Styl zapisany w IndexedDB (localStorage jest prawie pełne).");
    }
  };

  const handleLoadSavedStyle = (preset: SavedStylePreset) => {
    setStyle(preset.style);
    setData((prev) => ({
      ...prev,
      sellerName: preset.company.companyName || prev.sellerName,
      sellerAddress: preset.company.contactAddress || prev.sellerAddress,
      sellerPhone: preset.company.contactPhone || prev.sellerPhone,
      sellerEmail: preset.company.contactEmail || prev.sellerEmail,
    }));
  };

  const handleDeleteSavedStyle = (id: string) => {
    const next = savedStyles.filter((s) => s.id !== id);
    setSavedStyles(next);
    saveMirroredJson(STORAGE_KEY_STYLES_LIST, JSON.stringify(next));
  };

  const handleResetStyle = () => {
    setStyle({
      ...DEFAULT_OFFER_STYLE,
      watermarkText: meta.defaultWatermark,
    });
    setToggles(DEFAULT_INVOICE_TOGGLES);
    try {
      localStorage.removeItem(STORAGE_KEY_STYLE);
    } catch {
      /* ignore */
    }
  };

  const handleNewInvoice = () => {
    setActiveInvoiceId(null);
    const nextDocNumber = incrementInvoiceDocNumber(data.docNumber, subtype);
    const today = new Date().toISOString().slice(0, 10);
    const due = addDaysIso(today, meta.defaultDueDays);
    setData((prev) => ({
      ...prev,
      docNumber: nextDocNumber,
      issueDate: today,
      saleDate: today,
      dueDate: due,
      buyerName: "",
      buyerNip: "",
      buyerAddress: "",
      discountPercent: 0,
      paymentStatus: subtype === "receipt" ? "Zapłacono" : "Do zapłaty",
      paidAmount: 0,
      splitPayment: false,
      items: [
        {
          id: `${Date.now()}_0`,
          name: "",
          description: "",
          qty: 1,
          unit: "szt.",
          netPrice: 0,
          vatRate: prev.isVatExempt || subtype === "receipt" ? "zw" : 23,
        },
      ],
    }));
  };

  const handleExportBackupJson = () => {
    const payload = JSON.stringify({ data, style, toggles }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calcupdf_faktura_${(data.docNumber || subtype).replace(/[^a-zA-Z0-9-_]/g, "_")}.json`;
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
        if (parsed.toggles) setToggles((prev) => ({ ...prev, ...parsed.toggles }));
      } catch {
        showUiError("Nieprawidłowy plik kopii zapasowej JSON.");
      }
    };
    reader.readAsText(file);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showUiError("Plik logo jest za duży (maks. 5 MB).");
      return;
    }
    try {
      const optimized = await compressImageFileToDataUrl(file, {
        maxWidth: 640,
        maxHeight: 360,
        quality: 0.86,
      });
      setStyle((prev) => ({
        ...prev,
        logoDataUrl: optimized,
        showLogo: true,
      }));
    } catch {
      showUiError("Nie udało się przetworzyć pliku logo.");
    }
  };

  const handleWatermarkImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showUiError("Plik znaku wodnego jest za duży (maks. 5 MB).");
      return;
    }
    try {
      const optimized = await compressImageFileToDataUrl(file, {
        maxWidth: 960,
        maxHeight: 960,
        quality: 0.8,
      });
      setStyle((prev) => ({
        ...prev,
        watermarkImageDataUrl: optimized,
        watermarkMode: "image",
        showWatermark: true,
      }));
      setShowWatermarkConstructor(true);
    } catch {
      showUiError("Nie udało się przetworzyć pliku znaku wodnego.");
    }
  };

  const updateItem = (id: string, patch: Partial<InvoiceItem>) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    setData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: String(Date.now()),
          name: "",
          description: "",
          qty: 1,
          unit: "szt.",
          netPrice: 0,
          vatRate: prev.isVatExempt || subtype === "receipt" ? "zw" : 23,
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
      const next = cloneInvoiceItems(prev.items, Date.now());
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, items: next };
    });
  };

  const duplicateItem = (id: string) => {
    setData((prev) => {
      const idx = prev.items.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const source = prev.items[idx];
      const copy: InvoiceItem = {
        ...source,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...prev.items];
      next.splice(idx + 1, 0, copy);
      return { ...prev, items: next };
    });
  };

  const handleSelectStep = (key: keyof typeof openSections) => {
    setActiveStepKey(key);
    setOpenSections((prev) => ({ ...prev, [key]: true }));
    window.requestAnimationFrame(() => {
      sectionRefs.current[key]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const toggleVatExemptMode = (exempt: boolean) => {
    setData((prev) => ({
      ...prev,
      isVatExempt: exempt,
      vatExemptBasis: exempt
        ? prev.vatExemptBasis.trim() || VAT_EXEMPT_PRESETS[0].basis
        : prev.vatExemptBasis,
      splitPayment: exempt ? false : prev.splitPayment,
      items: prev.items.map((it) => ({
        ...it,
        vatRate: exempt ? "zw" : it.vatRate === "zw" ? 23 : it.vatRate,
      })),
    }));
  };

  const invoiceValidation = evaluateGeneratorValidation([
    {
      fieldId: "invoice-doc-section",
      stepKey: "s1",
      label: "Numer i daty dokumentu",
      valid: Boolean(data.docNumber.trim() && data.issueDate),
      message: "Podaj numer dokumentu i datę wystawienia.",
    },
    {
      fieldId: "invoice-parties-section",
      stepKey: "s2",
      label: "Sprzedawca",
      valid: data.sellerName.trim().length > 0,
      message: "Wpisz nazwę firmy sprzedawcy.",
    },
    ...(subtype === "packing-slip"
      ? []
      : [
          {
            fieldId: "invoice-parties-section",
            stepKey: "s2" as const,
            label: "Nabywca",
            valid: data.buyerName.trim().length > 0,
            message: "Wpisz dane nabywcy dokumentu.",
          },
        ]),
    {
      fieldId: "invoice-items-section",
      stepKey: "s3",
      label: "Pozycje dokumentu",
      valid:
        data.items.length > 0 &&
        data.items.some((it) => it.name.trim().length > 0 && Number(it.qty) > 0),
      message: "Dodaj co najmniej jedną pozycję z nazwą i ilością.",
    },
  ]);

  const hasDemoContent =
    isDemoMode ||
    detectDemoDataMarkers([
      data.customBadge,
      data.sellerName,
      data.sellerAddress,
      data.sellerEmail,
      data.buyerName,
      data.buyerNip,
      data.bankAccount,
      data.notes,
    ]).length > 0;

  const handleLoadInvoiceDemo = () => {
    const today = new Date().toISOString().slice(0, 10);
    setData(buildDemoInvoiceData(subtype, today));
    setIsDemoMode(true);
    setShowValidationErrors(false);
    setActiveInvoiceId(null);
  };

  const handleClearInvoiceForm = (restoreSavedCompany: boolean) => {
    const today = new Date().toISOString().slice(0, 10);
    let next = buildEmptyInvoiceData(subtype, today);
    if (restoreSavedCompany) {
      try {
        const savedRaw = localStorage.getItem(STORAGE_KEY_COMPANY);
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          next = {
            ...next,
            sellerName: parsed.companyName || "",
            sellerNip: parsed.companyNip || "",
            sellerAddress: parsed.contactAddress || "",
            sellerPhone: parsed.contactPhone || "",
            sellerEmail: parsed.contactEmail || "",
          };
        }
      } catch {
        /* ignore */
      }
    }
    setData(next);
    setIsDemoMode(false);
    setShowValidationErrors(false);
    setActiveInvoiceId(null);
  };

  const executeExportPDF = async () => {
    if (!exportRef.current) return;
    if (!isDemoMode) saveDraftNow(summary.totalGross);
    setExporting("pdf");
    try {
      const nameParts = [
        isDemoMode ? "DEMO" : null,
        data.docNumber || subtype,
        data.buyerName,
      ]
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

  const executeExportJPG = async () => {
    if (!exportRef.current) return;
    if (!isDemoMode) saveDraftNow(summary.totalGross);
    setExporting("jpg");
    try {
      const nameParts = [
        isDemoMode ? "DEMO" : null,
        data.docNumber || subtype,
        data.buyerName,
      ]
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

  const handleExportPDF = async () => {
    if (hasDemoContent) {
      setDemoGuardAction("pdf");
      return;
    }
    if (!invoiceValidation.isValid) {
      setShowValidationErrors(true);
      const first = invoiceValidation.issues[0];
      if (first?.stepKey) handleSelectStep(first.stepKey);
      if (first?.fieldId) focusValidationField(first.fieldId);
      showUiError(`Uzupełnij wymagane pole: ${first?.label ?? "dane formularza"}.`);
      return;
    }
    await executeExportPDF();
  };

  const handleExportJPG = async () => {
    if (hasDemoContent) {
      setDemoGuardAction("jpg");
      return;
    }
    if (!invoiceValidation.isValid) {
      setShowValidationErrors(true);
      const first = invoiceValidation.issues[0];
      if (first?.stepKey) handleSelectStep(first.stepKey);
      if (first?.fieldId) focusValidationField(first.fieldId);
      showUiError(`Uzupełnij wymagane pole: ${first?.label ?? "dane formularza"}.`);
      return;
    }
    await executeExportJPG();
  };

  const sellerNipStatus = data.sellerNip.trim() ? validateNip(data.sellerNip) : null;
  const buyerNipStatus = data.buyerNip.trim() ? validateNip(data.buyerNip) : null;
  const sellerEuVat = data.sellerNip.trim() ? parseEuVatId(data.sellerNip) : null;
  const buyerEuVat = data.buyerNip.trim() ? parseEuVatId(data.buyerNip) : null;
  const isEuTx = data.euMode === "wdt" || data.euMode === "eu-services";
  const ibanStatus = data.bankAccount.trim() ? validatePolishIban(data.bankAccount) : null;
  const filteredContractors = filterContractors(contractors, contractorQuery);

  const handleSaveContractor = () => {
    if (!data.buyerName.trim()) {
      showUiError("Wpisz nazwę nabywcy, aby zapisać go w książce kontrahentów.");
      return;
    }
    const next = upsertContractor(contractors, {
      name: data.buyerName,
      nip: data.buyerNip,
      address: data.buyerAddress,
    });
    setContractors(next);
    saveContractors(next);
    setContractorSavedNotice(true);
    window.setTimeout(() => setContractorSavedNotice(false), 2000);
  };

  const handlePickContractor = (entry: SavedContractor) => {
    setData((prev) => ({
      ...prev,
      buyerName: entry.name,
      buyerNip: entry.nip,
      buyerAddress: entry.address,
    }));
    setShowContractors(false);
    setContractorQuery("");
  };

  const handleDeleteContractor = (id: string) => {
    const next = contractors.filter((c) => c.id !== id);
    setContractors(next);
    saveContractors(next);
  };

  const handleSaveSellerProfile = () => {
    if (!data.sellerName.trim()) {
      showUiError("Wpisz nazwę sprzedawcy, aby zapisać profil firmy.");
      return;
    }
    const next = upsertSellerProfile(sellerProfiles, {
      label: data.sellerName.trim().slice(0, 32),
      name: data.sellerName,
      nip: data.sellerNip,
      address: data.sellerAddress,
      phone: data.sellerPhone ?? "",
      email: data.sellerEmail ?? "",
      bankAccount: data.bankAccount,
    });
    setSellerProfiles(next);
    saveSellerProfiles(next);
    setSellerSavedNotice(true);
    window.setTimeout(() => setSellerSavedNotice(false), 2000);
  };

  const handleApplySellerProfile = (profileId: string) => {
    const profile = sellerProfiles.find((p) => p.id === profileId);
    if (!profile) return;
    setData((prev) => ({
      ...prev,
      sellerName: profile.name,
      sellerNip: profile.nip,
      sellerAddress: profile.address,
      sellerPhone: profile.phone,
      sellerEmail: profile.email,
      bankAccount: profile.bankAccount || prev.bankAccount,
    }));
  };

  const handleLookupBuyerNip = async () => {
    const digits = data.buyerNip.replace(/[^0-9]/g, "");
    if (digits.length !== 10) {
      showUiError("Wpisz poprawny 10-cyfrowy polski NIP nabywcy, aby pobrać dane z MF.");
      return;
    }
    setMfLoading(true);
    setMfResult(null);
    try {
      const res = await fetch(`/api/vat-check?nip=${encodeURIComponent(digits)}`);
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        showUiError(json?.error || "Nie znaleziono firmy na Białej Liście VAT MF.");
        return;
      }
      setData((prev) => ({
        ...prev,
        buyerName: json.name || prev.buyerName,
        buyerNip: json.nip || digits,
        buyerAddress: json.workingAddress || prev.buyerAddress,
      }));
      setMfResult({
        statusVat: json.statusVat || "Nieznany",
        nip: json.nip || digits,
        accountNumbers: Array.isArray(json.accountNumbers) ? json.accountNumbers : [],
        checkedDate: json.checkedDate || "",
      });
    } catch {
      showUiError("Błąd połączenia z Białą Listą VAT MF.");
    } finally {
      setMfLoading(false);
    }
  };

  const handleFetchNbpRate = async () => {
    const cur = (data.currency || "").toUpperCase();
    if (!["EUR", "USD", "GBP", "CHF"].includes(cur)) {
      showUiError("Automatyczny kurs NBP obsługuje waluty EUR, USD, GBP i CHF.");
      return;
    }
    setNbpLoading(true);
    setNbpNotice(null);
    try {
      const res = await fetch(`/api/nbp?currency=${encodeURIComponent(cur)}`);
      const json = await res.json();
      if (!res.ok || typeof json?.rate !== "number") {
        showUiError(json?.error || "Nie udało się pobrać kursu NBP.");
        return;
      }
      setData((prev) => ({
        ...prev,
        nbpExchangeRate: json.rate,
        nbpTableInfo: `Tabela ${json.tableNumber} z dnia ${json.effectiveDate}`,
      }));
      setNbpNotice(`Pobrano: 1 ${cur} = ${json.rate.toFixed(4)} zł (${json.effectiveDate})`);
    } catch {
      showUiError("Błąd połączenia z API NBP.");
    } finally {
      setNbpLoading(false);
    }
  };

  const handleInsertCatalogItem = (item: CatalogItem) => {
    setData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `cat_${Date.now()}_${prev.items.length}`,
          name: item.name,
          description: item.description,
          qty: 1,
          unit: item.unit,
          netPrice: item.netPrice,
          vatRate:
            prev.isVatExempt || subtype === "receipt"
              ? "zw"
              : item.vatRate === "zw"
                ? "zw"
                : item.vatRate === 8 || item.vatRate === 5 || item.vatRate === 0
                  ? item.vatRate
                  : 23,
        },
      ],
    }));
  };

  useGeneratorShortcuts({
    onSave: handleSaveInvoiceToHistory,
    onPrint: () => void handleExportPDF(),
  });

  const ksefIssues = getKsefReadinessIssues(data, summary);
  const ksefXml = buildKsefFa3Xml(data, summary);
  const ksefValidation = useMemo(() => validateKsefFa3Xml(ksefXml), [ksefXml]);

  const handleCopyKsefXml = async () => {
    try {
      await navigator.clipboard.writeText(ksefXml);
      setKsefCopied(true);
      window.setTimeout(() => setKsefCopied(false), 2000);
    } catch {
      showUiError("Nie udało się skopiować XML do schowka.");
    }
  };

  const handleDownloadKsefXml = () => {
    const safeName = (data.docNumber || subtype)
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const blob = new Blob([ksefXml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calcupdf_ksef_fa3_${safeName || "faktura"}.xml`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full">
      <div className="relative">
        <div className="mx-auto max-w-[1440px] px-3 pt-3 pb-28 sm:px-6 lg:pb-10">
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

          {/* Centered Save Naming Dialog (no window.prompt) */}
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
                  savePrompt.kind === "invoice"
                    ? "Zapisz dokument w przeglądarce"
                    : "Zapisz styl w przeglądarce"
                }
                className="w-full max-w-lg rounded-2xl border border-amber-200 dark:border-[#E4AB52]/30 bg-white dark:bg-[#141923] p-5 shadow-2xl"
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (savePrompt.kind === "invoice") {
                      commitSaveInvoice(savePrompt.name, savePrompt.mode);
                    } else {
                      commitSaveStyle(savePrompt.name);
                    }
                  }}
                  className="space-y-4"
                >
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
                      {savePrompt.kind === "invoice"
                        ? "Zapisz dokument w Moim Biurku"
                        : "Zapisz swój styl dokumentów"}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#9CA6B8]">
                      {savePrompt.kind === "invoice"
                        ? "Podaj nazwę roboczą dokumentu (np. Klient Kowalski FV 12/2026) - pojawi się jako skrót w Moim Biurku."
                        : "Podaj nazwę stylu - zapisze logo, paletę, znak wodny, pieczątkę, podpis i dane sprzedawcy."}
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
                    {savePrompt.kind === "invoice" && activeInvoiceId && (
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
                              : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-100"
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
                              : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-100"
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
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Anuluj
                    </button>
                    <button
                      type="submit"
                      data-testid="invoice-save-dialog-submit"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {savePrompt.kind === "invoice"
                        ? "Zapisz do Biurka"
                        : "Zapisz styl"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* CalcuPDF Studio Clean Invoice Header */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#20252B]/10 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onBack}
                aria-label="Wróć"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B] transition-colors duration-150 hover:border-[#E98636] hover:bg-[#FDF1E5] cursor-pointer"
                title="Wróć"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base sm:text-lg font-extrabold tracking-tight text-[#20252B]">
                  {meta.title}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#626C7A]">
                  <span className="truncate tabular-nums">{data.docNumber || "Nowy dokument"}</span>
                  <span aria-hidden="true">·</span>
                  <SaveStatusIndicator status={saveStatus} />
                </div>
              </div>
            </div>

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
                  className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-md text-slate-600 dark:text-[#C5CDD9] hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35 touch-manipulation cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={!canRedo}
                  title="Ponów (Ctrl+Y)"
                  aria-label="Ponów"
                  className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-md text-slate-600 dark:text-[#C5CDD9] hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35 touch-manipulation cursor-pointer"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {onConvertToSubtype &&
                (subtype === "vat-invoice" ||
                  subtype === "advance-invoice" ||
                  subtype === "margin-invoice") && (
                  <button
                    type="button"
                    onClick={() => handleConvertDocument("correction-invoice")}
                    title="Wystaw Fakturę Korygującą (art. 106j) na podstawie bieżącej faktury"
                    className="inline-flex min-h-[38px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 transition-colors touch-manipulation cursor-pointer"
                  >
                    Wystaw korektę VAT
                  </button>
                )}

              {onConvertToSubtype && subtype === "vat-invoice" && (
                <button
                  type="button"
                  onClick={() => handleConvertDocument("proforma")}
                  title="Utwórz Fakturę Proforma na podstawie bieżących pozycji"
                  className="inline-flex min-h-[38px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100 transition-colors touch-manipulation cursor-pointer"
                >
                  Utwórz Proformę
                </button>
              )}

              {onConvertToSubtype && subtype === "proforma" && (
                <button
                  type="button"
                  onClick={() => handleConvertDocument("vat-invoice")}
                  title="Zamień tę Proformę na pełną Fakturę VAT (1 klik)"
                  className="inline-flex min-h-[38px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 transition-colors touch-manipulation cursor-pointer"
                >
                  Zamień na Fakturę VAT
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowEmailModal(true)}
                title="Wygeneruj gotową wiadomość e-mail z tą fakturą"
                className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] hover:border-amber-300 dark:hover:border-[#DFA44C]/50 hover:text-slate-900 dark:hover:text-[#F5DCAB] cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
                <span className="hidden sm:inline">E-mail</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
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
                  aria-label="Aktywny doradca / wystawca"
                  value={activeEmployeeId}
                  onChange={(e) => handleSwitchInvoiceEmployee(e.target.value)}
                  title="Przełącz osobę wystawiającą, podpis i pieczątkę"
                  className="h-[34px] rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 text-xs font-bold text-sky-950 focus:border-sky-500 focus:outline-none cursor-pointer"
                >
                  <option value="">Wystawca: Domyślny</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      Wystawca: {emp.fullName}
                    </option>
                  ))}
                </select>
              )}

            </div>
          </div>

          {/* Collapsible History Drawer */}
          {showHistory && (
            <div className="mb-5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
                  Zapisane faktury i dokumenty (w Twojej przeglądarce)
                </h2>
                <span className="text-xs text-slate-400">Maks. 50 dokumentów · IndexedDB</span>
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#9CA6B8]">
                  Brak zapisanych dokumentów. Kliknij „Zapisz do Biurka”, aby łatwo do niego wrócić lub go zduplikować.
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
                          {entry.customName || `${entry.docNumber} · ${entry.buyerName}`}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                          {entry.docNumber} · {formatInvoiceMoney(entry.totalGross, entry.currency)} · {entry.savedAt}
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
                          aria-label={`Duplikuj dokument ${entry.customName || entry.docNumber}`}
                          className="rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-1 text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-100"
                          title="Duplikuj jako nowy dokument"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistoryEntry(entry.id)}
                          aria-label={`Usuń dokument ${entry.customName || entry.docNumber}`}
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

          {/* Main 2-Column Split Workspace */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_460px] xl:grid-cols-[1fr_540px]">
            {/* LEFT COLUMN: FORM OR MOBILE PREVIEW */}
            <div className="min-w-0">
              {activeView === "edit" ? (
                <div className="space-y-4">
                  {/* System DEMO & Real Field Validation Bar */}
                  <DemoModeBar
                    isDemoMode={isDemoMode}
                    onLoadDemo={handleLoadInvoiceDemo}
                    onStartOwnDocument={() => handleClearInvoiceForm(true)}
                    onClearExample={() => handleClearInvoiceForm(false)}
                    validation={invoiceValidation}
                    showValidationErrors={showValidationErrors}
                    onJumpToIssue={(issue) => {
                      if (issue.stepKey) handleSelectStep(issue.stepKey);
                    }}
                    documentLabel="faktury"
                  />

                  {/* CalcuPDF Studio Workflow Stepper */}
                  <OfferStepHeader
                    steps={invoiceSteps}
                    openSections={openSections}
                    activeKey={activeStepKey}
                    onSelectStep={handleSelectStep}
                    overrideProgressPercent={
                      isDemoMode ? 0 : invoiceValidation.progressPercent
                    }
                    missingSummary={
                      isDemoMode
                        ? "Tryb DEMO - kliknij Rozpocznij własny dokument"
                        : !invoiceValidation.isValid
                          ? `Brakuje: ${invoiceValidation.issues.map((i) => i.label).join(", ")}`
                          : "Wszystkie wymagane pola uzupełnione"
                    }
                    onExpandAll={() => setOpenSections({ s1: true, s2: true, s3: true, s4: true, s5: true })}
                    onCollapseAll={() => setOpenSections({ s1: false, s2: false, s3: false, s4: false, s5: false })}
                    ariaLabel="Etapy tworzenia faktury"
                  />

                  {/* SECTION 1: DOCUMENT HEADER & DATES */}
                  <section
                    id="invoice-doc-section"
                    ref={(el) => { sectionRefs.current.s1 = el; }}
                    className={CARD_CLS}
                  >
                    <div className={`flex flex-wrap items-center justify-between gap-2 ${openSections.s1 ? "mb-4" : ""}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveStepKey("s1");
                          toggleSection("s1");
                        }}
                        aria-expanded={openSections.s1}
                        className="flex items-center gap-2 text-left cursor-pointer group"
                      >
                        <h2 className={SECTION_HEADING_CLS}>
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#20252B] text-xs font-bold text-[#E98636] tabular-nums">1</span>
                          Dane dokumentu i daty (art. 106e)
                        </h2>
                        <ChevronDown className={`h-4 w-4 text-[#626C7A] transition-transform duration-200 ${openSections.s1 ? "rotate-180 text-[#A94D0E]" : ""}`} />
                      </button>

                      {subtype === "vat-invoice" && (
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] hover:bg-amber-50/60">
                          <input
                            type="checkbox"
                            checked={data.isVatExempt}
                            onChange={(e) => toggleVatExemptMode(e.target.checked)}
                            className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                          />
                          Bez VAT (zwolniony podmiotowo / przedmiotowo)
                        </label>
                      )}
                    </div>

                    {openSections.s1 && (
                      <>
                    {subtype === "correction-invoice" && (
                      <div className="mb-4 rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/70 dark:bg-[#DFB36B]/12 p-3.5 space-y-3">
                        <div className="text-xs font-bold text-amber-950 dark:text-[#F5DCAB]">
                          Dane faktury korygowanej (art. 106j ustawy o VAT)
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label className={LABEL_CLS}>Nr faktury pierwotnej</label>
                            <input
                              type="text"
                              value={data.correctionRefNumber ?? ""}
                              onChange={(e) =>
                                setData({ ...data, correctionRefNumber: e.target.value })
                              }
                              placeholder="np. FV/2026/12/001"
                              className={`${INPUT_SM_CLS} tabular-nums font-semibold`}
                            />
                          </div>
                          <div>
                            <label className={LABEL_CLS}>Data faktury pierwotnej</label>
                            <input
                              type="date"
                              value={data.correctionRefDate ?? ""}
                              onChange={(e) =>
                                setData({ ...data, correctionRefDate: e.target.value })
                              }
                              className={`${INPUT_SM_CLS} tabular-nums`}
                            />
                          </div>
                          <div>
                            <label className={LABEL_CLS}>Kwota brutto przed korektą</label>
                            <InvoiceNumberInput
                              min={0}
                              step="0.01"
                              fallback={0}
                              ariaLabel="Kwota brutto przed korektą"
                              value={data.advanceBeforeGross ?? 0}
                              onCommit={(val) =>
                                setData((prev) => ({ ...prev, advanceBeforeGross: val }))
                              }
                              className={`${INPUT_SM_CLS} tabular-nums`}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={LABEL_CLS}>Przyczyna korekty</label>
                          <input
                            type="text"
                            value={data.correctionReason ?? ""}
                            onChange={(e) =>
                              setData({ ...data, correctionReason: e.target.value })
                            }
                            placeholder="np. Rabat posprzedażowy, pomyłka w cenie lub ilości, zwrot towaru"
                            className={INPUT_SM_CLS}
                          />
                        </div>
                      </div>
                    )}

                    {subtype === "advance-invoice" && (
                      <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
                        <div className="mb-2 text-xs font-bold text-sky-950">
                          Dane zamówienia / umowy (art. 106f ustawy o VAT)
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className={LABEL_CLS}>Nr zamówienia lub umowy</label>
                            <input
                              type="text"
                              value={data.advanceOrderRef ?? ""}
                              onChange={(e) =>
                                setData({ ...data, advanceOrderRef: e.target.value })
                              }
                              placeholder="np. Umowa nr U/2026/12/04"
                              className={INPUT_SM_CLS}
                            />
                          </div>
                          <div>
                            <label className={LABEL_CLS}>
                              Wcześniejsze zaliczki brutto ({data.currency})
                            </label>
                            <InvoiceNumberInput
                              min={0}
                              step="0.01"
                              fallback={0}
                              ariaLabel="Wcześniejsze zaliczki brutto"
                              value={data.advanceBeforeGross ?? 0}
                              onCommit={(val) =>
                                setData((prev) => ({ ...prev, advanceBeforeGross: val }))
                              }
                              className={`${INPUT_SM_CLS} tabular-nums`}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {subtype === "margin-invoice" && (
                      <div className="mb-4 rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/70 dark:bg-[#DFB36B]/12 p-3.5">
                        <label className={LABEL_CLS}>
                          Rodzaj procedury marży (obowiązkowa adnotacja art. 119 / 120 VAT)
                        </label>
                        <select
                          aria-label="Rodzaj procedury marży"
                          value={data.marginScheme || "used-goods"}
                          onChange={(e) =>
                            setData({
                              ...data,
                              marginScheme: e.target.value as MarginSchemeType,
                            })
                          }
                          className={INPUT_SM_CLS}
                        >
                          {Object.entries(MARGIN_SCHEME_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {subtype === "custom-doc" && (
                      <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/60 dark:bg-[#DFB36B]/12 p-3.5 sm:grid-cols-[1fr_auto]">
                        <div>
                          <label className={LABEL_CLS}>
                            Własny tytuł dokumentu (etykieta na A4)
                          </label>
                          <input
                            type="text"
                            value={data.customBadge}
                            onChange={(e) =>
                              setData({ ...data, customBadge: e.target.value })
                            }
                            placeholder="np. INVOICE, RACHUNEK, NOTA KSIĘGOWA"
                            className={INPUT_CLS}
                          />
                        </div>
                        <label className="inline-flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-semibold text-slate-800 dark:text-[#E6E9EF]">
                          <input
                            type="checkbox"
                            checked={data.showPrices}
                            onChange={(e) =>
                              setData({ ...data, showPrices: e.target.checked })
                            }
                            className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                          />
                          Pokaż kwoty i VAT
                        </label>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className={LABEL_CLS}>Numer dokumentu (wymagany)</label>
                        <input
                          type="text"
                          value={data.docNumber}
                          onChange={(e) =>
                            setData({ ...data, docNumber: e.target.value })
                          }
                          className={`${INPUT_CLS} tabular-nums font-semibold`}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>Miejsce wystawienia</label>
                        <input
                          type="text"
                          value={data.issuePlace}
                          onChange={(e) =>
                            setData({ ...data, issuePlace: e.target.value })
                          }
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className={LABEL_CLS}>Data wystawienia</label>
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
                          Data dostawy / usługi
                        </label>
                        <input
                          type="date"
                          value={data.saleDate}
                          onChange={(e) =>
                            setData({ ...data, saleDate: e.target.value })
                          }
                          className={`${INPUT_CLS} tabular-nums`}
                        />
                      </div>
                      {data.showPrices && (
                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label className="text-xs font-medium text-slate-700 dark:text-[#C5CDD9]">
                              Termin płatności
                            </label>
                            <div className="flex items-center gap-1">
                              {[7, 14, 30].map((days) => (
                                <button
                                  key={days}
                                  type="button"
                                  onClick={() =>
                                    setData((prev) => ({
                                      ...prev,
                                      dueDate: addDaysIso(prev.issueDate, days),
                                    }))
                                  }
                                  className="rounded border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-[#A7B1C2] hover:border-amber-300 hover:bg-amber-50"
                                >
                                  +{days}d
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="date"
                            value={data.dueDate}
                            onChange={(e) =>
                              setData({ ...data, dueDate: e.target.value })
                            }
                            className={`${INPUT_CLS} tabular-nums`}
                          />
                        </div>
                      )}
                    </div>
                      </>
                    )}
                  </section>

                  {/* SECTION 2: SELLER & BUYER */}
                  <section
                    ref={(el) => { sectionRefs.current.s2 = el; }}
                    className={CARD_CLS}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStepKey("s2");
                        toggleSection("s2");
                      }}
                      aria-expanded={openSections.s2}
                      className={`flex w-full items-center justify-between gap-2 text-left cursor-pointer ${openSections.s2 ? "mb-4" : ""}`}
                    >
                      <h2 className={SECTION_HEADING_CLS}>
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#20252B] text-xs font-bold text-[#E98636] tabular-nums">2</span>
                        Sprzedawca i Nabywca
                      </h2>
                      <ChevronDown className={`h-4 w-4 text-[#626C7A] transition-transform duration-200 ${openSections.s2 ? "rotate-180 text-[#A94D0E]" : ""}`} />
                    </button>
                    {openSections.s2 && (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                      {/* Seller */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-[#DFB36B]">
                            {meta.sellerLabel}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {sellerProfiles.length > 0 && (
                              <select
                                aria-label="Wybierz zapisany profil sprzedawcy"
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleApplySellerProfile(e.target.value);
                                    e.target.value = "";
                                  }
                                }}
                                className="max-w-[140px] rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-[#D5DCE6]"
                              >
                                <option value="">Profil firmy…</option>
                                {sellerProfiles.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.label}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={handleSaveSellerProfile}
                              title="Zapisz dane sprzedawcy jako profil firmy"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-[#D5DCE6] hover:border-amber-300 dark:hover:border-[#E4AB52]/50 hover:bg-amber-50 dark:hover:bg-[#E4AB52]/10 hover:text-amber-900 dark:hover:text-[#F5DCAB] cursor-pointer"
                            >
                              {sellerSavedNotice ? (
                                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Building2 className="h-3 w-3" />
                              )}
                              {sellerSavedNotice ? "Zapisano" : "Zapisz profil"}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label className={LABEL_CLS}>Nazwa firmy / Imię i nazwisko</label>
                          <input
                            type="text"
                            value={data.sellerName}
                            onChange={(e) =>
                              setData({ ...data, sellerName: e.target.value })
                            }
                            placeholder="Nazwa sprzedawcy"
                            className={INPUT_CLS}
                          />
                        </div>
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label className="text-xs font-medium text-slate-700">
                              NIP Sprzedawcy {isEuTx ? "(VAT-UE: prefiks PL)" : ""}
                            </label>
                            <div className="flex items-center gap-1.5">
                              {isEuTx && sellerEuVat && !sellerEuVat.hasPrefix && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setData({
                                      ...data,
                                      sellerNip: `PL${data.sellerNip.trim().replace(/^PL/i, "")}`,
                                    })
                                  }
                                  className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800 hover:bg-indigo-200 cursor-pointer"
                                >
                                  + Dodaj PL
                                </button>
                              )}
                              {sellerNipStatus && !sellerNipStatus.valid && (
                                <span className="text-[10px] font-semibold text-amber-700">
                                  Sprawdź cyfry NIP
                                </span>
                              )}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={data.sellerNip}
                            onChange={(e) =>
                              setData({ ...data, sellerNip: e.target.value })
                            }
                            placeholder={isEuTx ? "np. PL1234563218" : "np. 123-456-32-18"}
                            className={`${INPUT_CLS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>Adres siedziby / zamieszkania</label>
                          <input
                            type="text"
                            value={data.sellerAddress}
                            onChange={(e) =>
                              setData({ ...data, sellerAddress: e.target.value })
                            }
                            placeholder="ul. Przykładowa 12, 00-001 Warszawa"
                            className={INPUT_CLS}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={data.sellerPhone ?? ""}
                            onChange={(e) =>
                              setData({ ...data, sellerPhone: e.target.value })
                            }
                            placeholder="Telefon (opcj.)"
                            className={`${INPUT_SM_CLS} tabular-nums`}
                          />
                          <input
                            type="text"
                            value={data.sellerEmail ?? ""}
                            onChange={(e) =>
                              setData({ ...data, sellerEmail: e.target.value })
                            }
                            placeholder="E-mail (opcj.)"
                            className={INPUT_SM_CLS}
                          />
                        </div>
                      </div>

                      {/* Buyer */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                            {meta.buyerLabel}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleSaveContractor}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-[#C5CDD9] hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
                              title="Zapisz bieżącego klienta lokalnie w przeglądarce"
                            >
                              {contractorSavedNotice ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Save className="h-3 w-3" />
                              )}
                              {contractorSavedNotice ? "Zapisano" : "Zapisz klienta"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowContractors((v) => !v)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${
                                showContractors
                                  ? "border-amber-400 bg-amber-50 dark:bg-[#DFB36B]/15 text-amber-900 dark:text-[#F2D59B]"
                                  : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] hover:border-slate-300 hover:text-slate-900"
                              }`}
                            >
                              Kontrahenci ({contractors.length})
                            </button>
                          </div>
                        </div>
                        {showContractors && (
                          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 dark:bg-[#DFB36B]/12 p-2.5 space-y-2">
                            <input
                              type="search"
                              value={contractorQuery}
                              onChange={(e) => setContractorQuery(e.target.value)}
                              placeholder="Szukaj po nazwie, NIP lub adresie..."
                              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs text-slate-800 dark:text-[#E6E9EF] placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                            />
                            {filteredContractors.length === 0 ? (
                              <p className="px-1 py-1 text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                                {contractors.length === 0
                                  ? "Brak zapisanych klientów. Kliknij „Zapisz klienta”, aby dodać pierwszego."
                                  : "Brak pasujących kontrahentów."}
                              </p>
                            ) : (
                              <div className="max-h-40 overflow-y-auto space-y-1">
                                {filteredContractors.map((c) => (
                                  <div
                                    key={c.id}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141923] px-2.5 py-1.5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handlePickContractor(c)}
                                      className="min-w-0 flex-1 text-left"
                                    >
                                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-[#F4F5F7]">
                                        {c.name}
                                      </div>
                                      <div className="truncate text-[10px] text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                                        {[c.nip, c.address].filter(Boolean).join(" · ") || "-"}
                                      </div>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteContractor(c.id)}
                                      aria-label={`Usuń kontrahenta ${c.name}`}
                                      className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        <div>
                          <label className={LABEL_CLS}>Nazwa firmy / Imię i nazwisko</label>
                          <input
                            type="text"
                            value={data.buyerName}
                            onChange={(e) =>
                              setData({ ...data, buyerName: e.target.value })
                            }
                            placeholder="Nazwa nabywcy"
                            className={INPUT_CLS}
                          />
                        </div>
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label className="text-xs font-medium text-slate-700">
                              {isEuTx ? "VAT-UE Nabywcy (np. DE..., FR..., NL...)" : "NIP Nabywcy (opcj. dla osoby pryw.)"}
                            </label>
                            {buyerNipStatus && !buyerNipStatus.valid ? (
                              <span className="text-[10px] font-semibold text-amber-700">
                                {buyerNipStatus.reason || "Sprawdź numer NIP / VAT-UE"}
                              </span>
                            ) : buyerEuVat && buyerEuVat.isValidEuPrefix && buyerEuVat.countryCode !== "PL" ? (
                              <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                                VAT-UE: {buyerEuVat.countryCode}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={data.buyerNip}
                              onChange={(e) =>
                                setData({ ...data, buyerNip: e.target.value })
                              }
                              placeholder={isEuTx ? "np. DE123456789 lub FR12345678901" : "np. 526-025-09-95 lub pusty"}
                              className={`${INPUT_CLS} tabular-nums`}
                            />
                            <button
                              type="button"
                              data-testid="invoice-nip-autofill"
                              onClick={() => void handleLookupBuyerNip()}
                              disabled={mfLoading}
                              title="Pobierz nazwę, adres i status VAT z Białej Listy MF (PL)"
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
                            >
                              {mfLoading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Search className="h-3.5 w-3.5" />
                              )}
                              <span className="hidden sm:inline">Pobierz MF</span>
                            </button>
                          </div>
                          {mfResult && (
                            <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900">
                              <div className="flex flex-wrap items-center justify-between gap-1 font-bold">
                                <span className="inline-flex items-center gap-1">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Status VAT: {mfResult.statusVat}
                                </span>
                                <span className="text-[10px] font-normal opacity-80">
                                  {mfResult.checkedDate}
                                </span>
                              </div>
                              {mfResult.accountNumbers.length > 0 && (
                                <div className="mt-1 text-[10px] opacity-90">
                                  Konta na Białej Liście: {mfResult.accountNumbers.length} (zweryfikowane)
                                </div>
                              )}
                            </div>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                            <a
                              href="https://www.podatki.gov.pl/wykaz-podatnikow-vat-wyszukiwarka"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-amber-700 hover:text-amber-800 hover:underline"
                            >
                              Biała Lista MF <ExternalLink className="h-3 w-3" />
                            </a>
                            <a
                              href="https://ec.europa.eu/taxation_customs/vies/#/vat-validation"
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 font-bold hover:underline ${
                                isEuTx || (buyerEuVat?.isValidEuPrefix && buyerEuVat.countryCode !== "PL")
                                  ? "text-indigo-700"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Sprawdź VAT-UE w VIES (UE) <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                        <div>
                          <label className={LABEL_CLS}>Adres nabywcy</label>
                          <input
                            type="text"
                            value={data.buyerAddress}
                            onChange={(e) =>
                              setData({ ...data, buyerAddress: e.target.value })
                            }
                            placeholder="ul. Odbiorcza 5, 30-001 Kraków"
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                    </div>
                    )}
                  </section>

                  {/* SECTION 3: LINE ITEMS & VAT */}
                  <section
                    ref={(el) => { sectionRefs.current.s3 = el; }}
                    className={CARD_CLS}
                  >
                    <div className={`flex flex-wrap items-center justify-between gap-3 ${openSections.s3 ? "mb-4" : ""}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveStepKey("s3");
                          toggleSection("s3");
                        }}
                        aria-expanded={openSections.s3}
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        <h2 className={SECTION_HEADING_CLS}>
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#20252B] text-xs font-bold text-[#E98636] tabular-nums">3</span>
                          Pozycje dokumentu
                          <span className="text-xs font-semibold text-[#626C7A] tabular-nums">
                            · {data.items.length} poz.
                          </span>
                        </h2>
                        <ChevronDown className={`h-4 w-4 text-[#626C7A] transition-transform duration-200 ${openSections.s3 ? "rotate-180 text-[#A94D0E]" : ""}`} />
                      </button>
                      <div className="flex flex-wrap items-center gap-2">
                        {data.showPrices && (
                          <>
                            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] px-2.5 py-1.5 text-xs">
                              <span className="font-medium text-slate-600 dark:text-[#A7B1C2]">Rabat %</span>
                              <InvoiceNumberInput
                                min={0}
                                max={100}
                                step="1"
                                fallback={0}
                                ariaLabel="Rabat procentowy"
                                value={data.discountPercent}
                                onCommit={(val) =>
                                  setData((prev) => ({ ...prev, discountPercent: val }))
                                }
                                className="w-12 rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-1.5 py-0.5 text-right font-semibold tabular-nums text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                              />
                            </div>
                            <select
                              aria-label="Waluta dokumentu"
                              value={data.currency}
                              onChange={(e) =>
                                setData({ ...data, currency: e.target.value })
                              }
                              className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9]"
                            >
                              {CURRENCIES.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowCatalogModal(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#D5DCE6] hover:border-amber-300 dark:hover:border-[#E4AB52]/50 hover:text-slate-900 dark:hover:text-[#F5DCAB] cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
                          Katalog ({catalogItems.length})
                        </button>
                        <button
                          type="button"
                          onClick={addItem}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-[#DFA44C] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#0B0D11] shadow-xs transition-colors hover:bg-amber-600 dark:hover:bg-[#EBB661] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Dodaj pozycję
                        </button>
                      </div>
                    </div>

                    {openSections.s3 && (
                      <>
                    {/* Art. 106e ust. 11 Foreign Currency PLN VAT Exchange Rate */}
                    {data.showPrices && summary.isForeignCurrencyVat && (
                      <div className="mb-4 rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/70 dark:bg-[#DFB36B]/10 p-3.5">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold text-amber-950 dark:text-[#F5DCAB]">
                            Przeliczenie VAT na PLN (wymagane wg art. 106e ust. 11 przy walucie {data.currency})
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleFetchNbpRate()}
                            disabled={nbpLoading}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-[#DFA44C] px-2.5 py-1 text-[11px] font-bold text-white dark:text-[#0B0D11] hover:bg-amber-600 dark:hover:bg-[#EBB661] disabled:opacity-60 cursor-pointer"
                          >
                            {nbpLoading ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3 w-3" />
                            )}
                            Pobierz kurs NBP
                          </button>
                        </div>
                        {nbpNotice && (
                          <p className="mb-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {nbpNotice}
                          </p>
                        )}
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-amber-900 dark:text-[#E7D8B9]">
                              Kurs średni NBP (1 {data.currency} = … zł)
                            </label>
                            <InvoiceNumberInput
                              min={0.01}
                              step="0.0001"
                              fallback={4.3}
                              ariaLabel="Kurs NBP w PLN"
                              value={data.nbpExchangeRate}
                              onCommit={(val) =>
                                setData((prev) => ({ ...prev, nbpExchangeRate: val }))
                              }
                              className={`${INPUT_SM_CLS} tabular-nums`}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-amber-900 dark:text-[#E7D8B9]">
                              Nr tabeli i dzień NBP (opcjonalnie)
                            </label>
                            <input
                              type="text"
                              value={data.nbpTableInfo}
                              onChange={(e) =>
                                setData({ ...data, nbpTableInfo: e.target.value })
                              }
                              placeholder="np. Tabela nr 245/A/NBP/2026"
                              className={INPUT_SM_CLS}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Line Item Cards */}
                    <div className="space-y-3">
                      {data.items.map((item, idx) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#141923]/90 p-3.5 transition-colors hover:border-amber-300/70"
                        >
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                            <div className="sm:col-span-5">
                              <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                                Pozycja #{idx + 1} - Nazwa towaru lub usługi
                              </label>
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) =>
                                  updateItem(item.id, { name: e.target.value })
                                }
                                placeholder="Nazwa towaru lub usługi"
                                className={INPUT_SM_CLS}
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:col-span-3">
                              <div>
                                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                                  Ilość
                                </label>
                                <InvoiceNumberInput
                                  min={0}
                                  step="any"
                                  fallback={1}
                                  ariaLabel={`Ilość dla pozycji ${idx + 1}`}
                                  value={item.qty}
                                  onCommit={(val) => updateItem(item.id, { qty: val })}
                                  className={`${INPUT_SM_CLS} tabular-nums`}
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                                  Jedn.
                                </label>
                                <input
                                  type="text"
                                  value={item.unit}
                                  aria-label={`Jednostka dla pozycji ${idx + 1}`}
                                  onChange={(e) =>
                                    updateItem(item.id, { unit: e.target.value })
                                  }
                                  placeholder="szt."
                                  className={INPUT_SM_CLS}
                                />
                              </div>
                            </div>

                            {data.showPrices ? (
                              <div className="grid grid-cols-12 gap-2 sm:col-span-4">
                                <div className="col-span-6">
                                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                                    Cena netto ({data.currency})
                                  </label>
                                  <InvoiceNumberInput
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
                                <div className="col-span-4">
                                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                                    VAT
                                  </label>
                                  <select
                                    aria-label={`Stawka VAT dla pozycji ${idx + 1}`}
                                    disabled={
                                      data.isVatExempt ||
                                      subtype === "receipt" ||
                                      subtype === "margin-invoice"
                                    }
                                    value={
                                      subtype === "margin-invoice"
                                        ? "np"
                                        : data.isVatExempt || subtype === "receipt"
                                          ? "zw"
                                          : String(item.vatRate)
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const nextRate: VatRateOption =
                                        val === "zw" || val === "np"
                                          ? val
                                          : Number(val);
                                      updateItem(item.id, { vatRate: nextRate });
                                    }}
                                    className={`${INPUT_SM_CLS} disabled:bg-slate-100 disabled:text-slate-500`}
                                  >
                                    {subtype === "margin-invoice" ? (
                                      <option value="np">marża</option>
                                    ) : (
                                      <>
                                        <option value="23">23%</option>
                                        <option value="8">8%</option>
                                        <option value="5">5%</option>
                                        <option value="0">0%</option>
                                        <option value="zw">zw.</option>
                                        <option value="np">np.</option>
                                      </>
                                    )}
                                  </select>
                                </div>
                                <div className="col-span-2 flex items-end justify-end">
                                  <button
                                    type="button"
                                    onClick={() => removeItem(item.id)}
                                    disabled={data.items.length <= 1}
                                    aria-label={`Usuń pozycję ${idx + 1}`}
                                    title="Usuń pozycję"
                                    className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-end justify-end sm:col-span-4">
                                <button
                                  type="button"
                                  onClick={() => removeItem(item.id)}
                                  disabled={data.items.length <= 1}
                                  aria-label={`Usuń pozycję ${idx + 1}`}
                                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Optional Description + Per-Item Discount + Reorder */}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={item.description ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, { description: e.target.value })
                              }
                              placeholder="Opcjonalny opis / kod PKWiU lub uwagi do pozycji..."
                              className="min-w-[180px] flex-1 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141923] px-2.5 py-1 text-xs text-slate-600 dark:text-[#A7B1C2] placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
                            />
                            {data.showPrices && (
                              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#10141B] px-2 py-0.5 text-[11px]">
                                <span className="font-medium text-slate-500 dark:text-[#9CA6B8]">Rabat %</span>
                                <InvoiceNumberInput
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
                            )}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => duplicateItem(item.id)}
                                aria-label={`Duplikuj pozycję ${idx + 1}`}
                                title="Duplikuj pozycję"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] transition-colors hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveItem(idx, -1)}
                                disabled={idx === 0}
                                aria-label={`Przesuń pozycję ${idx + 1} wyżej`}
                                title="Przesuń wyżej"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] transition-colors hover:border-[#E98636] hover:text-[#A94D0E] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveItem(idx, 1)}
                                disabled={idx === data.items.length - 1}
                                aria-label={`Przesuń pozycję ${idx + 1} niżej`}
                                title="Przesuń niżej"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] transition-colors hover:border-[#E98636] hover:text-[#A94D0E] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          {data.showPrices && invoiceLineReadouts.get(item.id) && (
                            <div className="mt-2.5 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 border-t border-[#20252B]/6 pt-2 text-[11.5px] tabular-nums">
                              <span className="text-[#626C7A]">
                                Netto:{" "}
                                <strong className="text-[#20252B]">
                                  {invoiceLineReadouts.get(item.id)!.formattedNet}
                                </strong>
                              </span>
                              {!data.isVatExempt && subtype !== "receipt" && (
                                <>
                                  <span aria-hidden="true" className="text-[#626C7A]/50">·</span>
                                  <span className="text-[#1F4E4A]">
                                    Brutto:{" "}
                                    <strong>
                                      {invoiceLineReadouts.get(item.id)!.formattedGross}
                                    </strong>
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Inline Financial Summary Strip */}
                    {data.showPrices && (
                      <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-[#20252B]/8 bg-[#FAF8F4] p-3.5 sm:grid-cols-4">
                        <div>
                          <div className="text-[11px] font-semibold text-[#626C7A]">Suma netto</div>
                          <div className="mt-0.5 text-sm font-extrabold text-[#20252B] tabular-nums">
                            {formatCurrency(data.currency, summary.totalNet)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-semibold text-[#626C7A]">
                            {summary.discountPct > 0 ? `Rabat (${summary.discountPct}%)` : "Rabat"}
                          </div>
                          <div className="mt-0.5 text-sm font-extrabold text-[#A94D0E] tabular-nums">
                            {summary.discountNetAmount > 0
                              ? `−${formatCurrency(data.currency, summary.discountNetAmount)}`
                              : formatCurrency(data.currency, 0)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-semibold text-[#626C7A]">
                            {data.isVatExempt || subtype === "receipt" ? "VAT" : "Suma VAT"}
                          </div>
                          <div className="mt-0.5 text-sm font-extrabold text-[#20252B] tabular-nums">
                            {data.isVatExempt || subtype === "receipt"
                              ? "zw."
                              : formatCurrency(data.currency, summary.totalVat)}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#DCE8E6] px-3 py-1.5 text-[#1F4E4A]">
                          <div className="text-[11px] font-semibold opacity-80">
                            {summary.remainingToPay > 0 && summary.paidAmount > 0
                              ? "Do zapłaty"
                              : "Razem brutto"}
                          </div>
                          <div className="mt-0.5 text-sm font-extrabold tabular-nums">
                            {summary.remainingToPay > 0 && summary.paidAmount > 0
                              ? formatCurrency(data.currency, summary.remainingToPay)
                              : formattedLiveTotal}
                          </div>
                        </div>
                      </div>
                    )}
                      </>
                    )}
                  </section>

                  {/* SECTION 4: PAYMENT, POLISH LEGAL ANNOTATIONS & NOTES */}
                  <section
                    ref={(el) => { sectionRefs.current.s4 = el; }}
                    className={CARD_CLS}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStepKey("s4");
                        toggleSection("s4");
                      }}
                      aria-expanded={openSections.s4}
                      className={`flex w-full items-center justify-between gap-2 text-left cursor-pointer ${openSections.s4 ? "mb-4" : ""}`}
                    >
                      <h2 className={SECTION_HEADING_CLS}>
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#20252B] text-xs font-bold text-[#E98636] tabular-nums">4</span>
                        Płatność, adnotacje prawne i uwagi
                      </h2>
                      <ChevronDown className={`h-4 w-4 text-[#626C7A] transition-transform duration-200 ${openSections.s4 ? "rotate-180 text-[#A94D0E]" : ""}`} />
                    </button>
                    {openSections.s4 && (
                      <>

                    {data.showPrices && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className={LABEL_CLS}>Forma płatności</label>
                          <select
                            aria-label="Forma płatności"
                            value={data.paymentMethod}
                            onChange={(e) =>
                              setData({ ...data, paymentMethod: e.target.value })
                            }
                            className={INPUT_CLS}
                          >
                            {PAYMENT_METHODS.map((pm) => (
                              <option key={pm} value={pm}>
                                {pm}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className={LABEL_CLS}>Status płatności</label>
                          <select
                            aria-label="Status płatności"
                            value={data.paymentStatus}
                            onChange={(e) =>
                              setData({
                                ...data,
                                paymentStatus: e.target.value as PaymentStatus,
                              })
                            }
                            className={INPUT_CLS}
                          >
                            <option value="Do zapłaty">Do zapłaty</option>
                            <option value="Częściowo opłacono">Częściowo opłacono</option>
                            <option value="Zapłacono">Zapłacono w całości</option>
                          </select>
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label className="truncate text-xs font-medium text-slate-700 dark:text-[#C5CDD9]">
                              Numer rachunku
                            </label>
                            {ibanStatus && (
                              <span
                                className={`shrink-0 whitespace-nowrap text-[10px] font-semibold ${
                                  ibanStatus.valid
                                    ? "text-emerald-700 dark:text-emerald-400"
                                    : ibanStatus.isPlaceholder
                                      ? "text-slate-500 dark:text-[#9CA6B8]"
                                      : "text-red-600 dark:text-rose-400"
                                }`}
                              >
                                {ibanStatus.valid
                                  ? (() => {
                                      const bank = identifyPolishBank(data.bankAccount);
                                      return bank
                                        ? `OK · ${bank.shortName}`
                                        : "OK (mod-97)";
                                    })()
                                  : ibanStatus.isPlaceholder
                                    ? "Szablon"
                                    : "Błędny NRB"}
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            value={data.bankAccount}
                            onChange={(e) =>
                              setData({ ...data, bankAccount: e.target.value })
                            }
                            placeholder="PL 00 0000 0000..."
                            className={`${INPUT_CLS} tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>SWIFT / BIC (przelewy UE / SEPA)</label>
                          <input
                            type="text"
                            value={data.swiftBic || ""}
                            onChange={(e) =>
                              setData({ ...data, swiftBic: e.target.value.toUpperCase() })
                            }
                            placeholder="np. BPKOPLPW"
                            className={`${INPUT_CLS} font-mono uppercase`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLS}>Numer KSeF (opcjonalnie · 2026)</label>
                          <input
                            type="text"
                            value={data.ksefNumber || ""}
                            onChange={(e) =>
                              setData({ ...data, ksefNumber: e.target.value })
                            }
                            placeholder="np. 1234567890-20261222-..."
                            className={`${INPUT_CLS} font-mono`}
                          />
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={Boolean(data.showKsefQr || data.ksefNumber?.trim())}
                                onChange={(e) =>
                                  setData({ ...data, showKsefQr: e.target.checked })
                                }
                                className="rounded border-slate-300 accent-amber-600"
                              />
                              Pokaż kod QR KSeF (Kod I · ISO 18004)
                            </label>
                            {(data.showKsefQr || data.ksefNumber?.trim()) && (
                              <select
                                aria-label="Środowisko QR KSeF"
                                value={data.ksefQrEnv || "prod"}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    ksefQrEnv: e.target.value as "prod" | "demo" | "test",
                                  })
                                }
                                className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-800"
                              >
                                <option value="prod">PROD (qr.ksef.mf.gov.pl)</option>
                                <option value="demo">DEMO</option>
                                <option value="test">TEST</option>
                              </select>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {data.showPrices && data.paymentStatus === "Częściowo opłacono" && (
                      <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 sm:grid-cols-2">
                        <div>
                          <label className={LABEL_CLS}>
                            Wpłacono dotychczas ({data.currency})
                          </label>
                          <InvoiceNumberInput
                            min={0}
                            max={summary.totalGross}
                            step="0.01"
                            fallback={0}
                            ariaLabel="Kwota zapłacona dotychczas"
                            value={data.paidAmount}
                            onCommit={(val) =>
                              setData((prev) => ({ ...prev, paidAmount: val }))
                            }
                            className={`${INPUT_CLS} tabular-nums`}
                          />
                        </div>
                        <div className="flex flex-col justify-end pb-1.5 text-xs text-slate-600 dark:text-[#A7B1C2]">
                          <span>Pozostało do zapłaty:</span>
                          <strong className="text-sm text-emerald-800 tabular-nums">
                            {formatInvoiceMoney(summary.remainingToPay, data.currency)}
                          </strong>
                        </div>
                      </div>
                    )}

                    {/* VAT Law Checkboxes (Art. 106e + EU Directive 2006/112/EC) */}
                    {subtype === "vat-invoice" && (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Adnotacje ustawowe (art. 106e PL + Dyrektywa UE 2006/112/WE)
                        </div>

                        {/* Automatic MPP > 15 000 PLN warning */}
                        {(data.currency === "zł" || data.currency === "PLN") &&
                          summary.totalGross > 15000 &&
                          !data.splitPayment &&
                          !data.isVatExempt &&
                          (!data.euMode || data.euMode === "none") && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                              <span className="font-semibold">
                                Kwota brutto przekracza <strong>15 000 zł</strong> - jeśli pozycje
                                należą do załącznika nr 15 ustawy o VAT, wymagana jest adnotacja{" "}
                                <strong>MPP</strong>.
                              </span>
                              <button
                                type="button"
                                onClick={() => setData({ ...data, splitPayment: true })}
                                className="shrink-0 rounded-lg bg-slate-950 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-600 cursor-pointer"
                              >
                                Włącz MPP
                              </button>
                            </div>
                          )}

                        {/* EU Cross-Border 1-Click Mode */}
                        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-900">
                              Tryb transakcji (Polska / Unia Europejska)
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-indigo-900">
                              <input
                                type="checkbox"
                                checked={Boolean(data.bilingualPlEn)}
                                onChange={(e) =>
                                  setData({ ...data, bilingualPlEn: e.target.checked })
                                }
                                className="rounded accent-indigo-600"
                              />
                              Wydruk dwujęzyczny PL / EN
                            </label>
                          </div>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                            {(
                              [
                                { id: "none", label: "Krajowa (PL)" },
                                { id: "wdt", label: "WDT · Towary UE (0% · Art. 138)" },
                                { id: "eu-services", label: "Usługi B2B UE (Reverse charge · Art. 196)" },
                              ] as const
                            ).map((mode) => {
                              const active = (data.euMode || "none") === mode.id;
                              return (
                                <button
                                  key={mode.id}
                                  type="button"
                                  onClick={() => {
                                    if (mode.id === "wdt") {
                                      setData((prev) => ({
                                        ...prev,
                                        euMode: "wdt",
                                        bilingualPlEn: true,
                                        reverseCharge: false,
                                        items: prev.items.map((it) => ({ ...it, vatRate: 0 })),
                                      }));
                                    } else if (mode.id === "eu-services") {
                                      setData((prev) => ({
                                        ...prev,
                                        euMode: "eu-services",
                                        bilingualPlEn: true,
                                        reverseCharge: true,
                                        items: prev.items.map((it) => ({ ...it, vatRate: "np" })),
                                      }));
                                    } else {
                                      setData((prev) => ({
                                        ...prev,
                                        euMode: "none",
                                        reverseCharge: false,
                                      }));
                                    }
                                  }}
                                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                                    active
                                      ? "border-indigo-700 bg-indigo-700 text-white"
                                      : "border-slate-200 bg-white text-slate-700 hover:bg-indigo-50"
                                  }`}
                                >
                                  {mode.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3">
                          {!data.isVatExempt && (
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] hover:bg-amber-50/50">
                              <input
                                type="checkbox"
                                checked={data.splitPayment}
                                onChange={(e) =>
                                  setData({ ...data, splitPayment: e.target.checked })
                                }
                                className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                              />
                              Mechanizm podzielonej płatności (MPP)
                            </label>
                          )}

                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] hover:bg-amber-50/50">
                            <input
                              type="checkbox"
                              checked={data.cashAccounting}
                              onChange={(e) =>
                                setData({ ...data, cashAccounting: e.target.checked })
                              }
                              className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                            />
                            Metoda kasowa
                          </label>

                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] hover:bg-amber-50/50">
                            <input
                              type="checkbox"
                              checked={data.reverseCharge}
                              onChange={(e) =>
                                setData({ ...data, reverseCharge: e.target.checked })
                              }
                              className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                            />
                            Odwrotne obciążenie
                          </label>
                        </div>

                        {(data.isVatExempt ||
                          summary.rows.some((r) => r.effectiveVatRate === "zw")) && (
                          <div className="rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/60 dark:bg-[#DFB36B]/12 p-3.5 space-y-2">
                            <label className={LABEL_CLS}>
                              Podstawa prawna zwolnienia z VAT (obowiązkowa przy stawce zw.)
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {VAT_EXEMPT_PRESETS.map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() =>
                                    setData({ ...data, vatExemptBasis: preset.basis })
                                  }
                                  className="rounded-lg border border-amber-200 dark:border-[#E4AB52]/30 bg-white dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:text-[#F2D59B] hover:bg-amber-100"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              value={data.vatExemptBasis}
                              onChange={(e) =>
                                setData({ ...data, vatExemptBasis: e.target.value })
                              }
                              placeholder="Wpisz podstawę prawną zwolnienia z VAT..."
                              className={INPUT_SM_CLS}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Notes */}
                    <div className="mt-4">
                      <label className={LABEL_CLS}>Uwagi na dokumencie (opcjonalnie)</label>
                      <textarea
                        rows={2}
                        value={data.notes}
                        onChange={(e) => setData({ ...data, notes: e.target.value })}
                        placeholder="Dodatkowe informacje dla klienta, nr umowy, szczegóły wysyłki..."
                        className={INPUT_CLS}
                      />
                    </div>

                    {/* Legal Compliance Readiness Status */}
                    <div className="mt-4 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#141923] p-3.5">
                      {complianceIssues.length === 0 ? (
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          Dokument zawiera wszystkie kluczowe elementy zgodne z polskim prawem (art. 106e VAT).
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="text-xs font-bold text-slate-800 dark:text-[#E6E9EF]">
                            Podpowiedzi formalne (polskie prawo podatkowe):
                          </div>
                          {complianceIssues.map((issue, idx) => (
                            <div
                              key={idx}
                              className={`flex items-start gap-2 text-xs ${
                                issue.level === "warning"
                                  ? "text-amber-800 dark:text-[#F2D59B]"
                                  : "text-slate-600 dark:text-[#A7B1C2]"
                              }`}
                            >
                              {issue.level === "warning" ? (
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                              ) : (
                                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-[#9CA6B8]" />
                              )}
                              <span>{issue.message}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                      </>
                    )}
                  </section>

                  {/* SECTION 5: STYL FAKTURY */}
                  <section
                    ref={(el) => { sectionRefs.current.s5 = el; }}
                    className={CARD_CLS}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStepKey("s5");
                        toggleSection("s5");
                      }}
                      aria-expanded={openSections.s5}
                      className={`flex w-full items-center justify-between gap-2 text-left cursor-pointer ${openSections.s5 ? "mb-4" : ""}`}
                    >
                      <h2 className={SECTION_HEADING_CLS}>
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#20252B] text-xs font-bold text-[#E98636] tabular-nums">5</span>
                        Twój styl faktury (kolory, logo, pieczątka, znak wodny)
                      </h2>
                      <ChevronDown className={`h-4 w-4 text-[#626C7A] transition-transform duration-200 ${openSections.s5 ? "rotate-180 text-[#A94D0E]" : ""}`} />
                    </button>
                    {openSections.s5 && (
                      <div className="space-y-4">
                        <DefaultStyleBar
                          savedStyles={savedStyles}
                          currentStyle={style}
                          onApplyPreset={(preset) => setStyle(preset.style)}
                          onSaveCurrentStyle={handleSaveToBrowser}
                        />

                  {/* Palette Picker */}
                  <div className={SIDE_CARD_CLS}>
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
                      <Palette className="h-4 w-4 text-amber-600" />
                      Paleta kolorystyczna dokumentu
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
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
                            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                              active
                                ? "border-amber-500 bg-amber-50/70 dark:bg-[#DFB36B]/12 text-slate-900 dark:text-[#F4F5F7] ring-1 ring-amber-500/40"
                                : "border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#C5CDD9] hover:border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/10"
                              style={{ backgroundColor: p.accentColor }}
                            />
                            <span className="truncate">{p.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Logo & Watermark */}
                  <div className={`${SIDE_CARD_CLS} space-y-4`}>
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
                          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-300 bg-white p-1 shadow-xs">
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
                              placeholder="np. ORYGINAŁ / KOPIA / OPŁACONO"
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

                          <button
                            type="button"
                            onClick={() => setShowWatermarkConstructor(true)}
                            className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-amber-300 shadow-xs transition-colors hover:bg-slate-800"
                          >
                            Otwórz konstruktor na dokumencie A4 →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* A4 Elements Visibility Toggles */}
                  <div className={SIDE_CARD_CLS}>
                    <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-[#E6E9EF]">
                      <Sliders className="h-3.5 w-3.5 text-amber-600" />
                      Elementy na stronie A4
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-700 dark:text-[#C5CDD9]">
                      {[
                        { key: "showIssuePlace", label: "Miejsce wystawienia" },
                        { key: "showSaleDate", label: "Data dostawy / usługi" },
                        { key: "showNip", label: "Numery NIP" },
                        { key: "showContactDetails", label: "Telefon i e-mail sprzedawcy" },
                        { key: "showVatTable", label: "Tabela rozbicia stawek VAT" },
                        { key: "showAmountInWords", label: "Kwota do zapłaty słownie" },
                        { key: "showBankAccount", label: "Numer rachunku bankowego" },
                        { key: "showNotes", label: "Sekcja uwag na dokumencie" },
                        { key: "showSignatures", label: "Miejsca na podpisy na dole" },
                        { key: "showFooter", label: "Stopka na dole strony" },
                        { key: "showPoweredBy", label: "Podpis CalcuPDF.com w stopce" },
                      ].map((opt) => (
                        <label
                          key={opt.key}
                          className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 transition-colors hover:bg-amber-50/50"
                        >
                          <span>{opt.label}</span>
                          <input
                            type="checkbox"
                            checked={toggles[opt.key as keyof InvoiceStyleToggles]}
                            onChange={(e) =>
                              setToggles({ ...toggles, [opt.key]: e.target.checked })
                            }
                            className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Company Rubber Stamp */}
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
                            const checked = e.target.checked;
                            setStyle({ ...style, showStamp: checked });
                            if (checked) setToggles((t) => ({ ...t, showSignatures: true }));
                          }}
                          className="rounded border-slate-300 dark:border-white/15 accent-amber-600"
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
                    {style.showStamp && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setStyle({
                                ...style,
                                stampMode: "company",
                                stampLine1: data.sellerName,
                                stampLine2: data.sellerAddress,
                                stampLine3: data.sellerNip ? `NIP: ${data.sellerNip}` : "",
                                stampLine4: data.sellerPhone ? `Tel.: ${data.sellerPhone}` : "",
                              })
                            }
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold ${
                              (style.stampMode || "company") === "company"
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2]"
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
                                stampLine1: "WYSTAWCA DOKUMENTU",
                                stampLine2: "Dział Rozliczeń",
                                stampLine3: data.sellerPhone ? `Tel.: ${data.sellerPhone}` : "",
                                stampLine4: data.sellerEmail || "",
                              })
                            }
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold ${
                              style.stampMode === "advisor"
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2]"
                            }`}
                          >
                            Imienna
                          </button>
                        </div>
                        <input
                          type="text"
                          value={style.stampLine1 ?? ""}
                          onChange={(e) =>
                            setStyle({ ...style, stampLine1: e.target.value })
                          }
                          placeholder={data.sellerName || "Linia 1 (Nazwa firmy)"}
                          className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-[#F4F5F7]"
                        />
                        <input
                          type="text"
                          value={style.stampLine2 ?? ""}
                          onChange={(e) =>
                            setStyle({ ...style, stampLine2: e.target.value })
                          }
                          placeholder={data.sellerAddress || "Linia 2 (Adres)"}
                          className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7]"
                        />
                        <input
                          type="text"
                          value={style.stampLine3 ?? ""}
                          onChange={(e) =>
                            setStyle({ ...style, stampLine3: e.target.value })
                          }
                          placeholder={
                            data.sellerNip ? `NIP: ${data.sellerNip}` : "Linia 3 (NIP)"
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Signature Pad */}
                  <div className={SIDE_CARD_CLS}>
                    <SignaturePad
                      value={style.signatureDataUrl}
                      onChange={(url) => {
                        setStyle((prev) => ({ ...prev, signatureDataUrl: url }));
                        if (url) setToggles((t) => ({ ...t, showSignatures: true }));
                      }}
                    />
                  </div>

                  {/* Save Style Preset & JSON Backup */}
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

                      </div>
                    )}
                  </section>

                  {/* Post-Export Contextual Next Step */}
                  {lastExported && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-50/90 to-white px-4 py-3.5 shadow-xs">
                      <div className="flex items-center gap-2.5 text-xs text-slate-800 dark:text-[#E6E9EF]">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>
                          Gotowe! Pobrano dokument <strong>{lastExported.toUpperCase()}</strong>. Co dalej?
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveInvoiceToHistory}
                          className="rounded-xl border border-amber-300 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-[#F2D59B] hover:bg-amber-50"
                        >
                          Zapisz w historii
                        </button>
                        <Link
                          href="/generator-ofert"
                          className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          Wystaw Ofertę PDF →
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* MOBILE FULL A4 PREVIEW */
                <div className="rounded-2xl border border-[#20252B]/10 bg-[#ECE7DF] p-3 sm:p-5">
                  <ScaledA4Preview
  pageBreakMode={style.pageBreakMode ?? "single"}
  onPageBreakModeChange={(mode) => setStyle((prev) => ({ ...prev, pageBreakMode: mode }))}
>
                    <InvoicePreviewA4
                      data={deferredData}
                      style={deferredStyle}
                      toggles={deferredToggles}
                    />
                  </ScaledA4Preview>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: CALCUPDF STUDIO STICKY LIVE A4 PREVIEW / KSeF DRAFT */}
            <aside className="lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar lg:pr-1.5 pb-4 space-y-4">
              <div className={rightTab === "ksef" ? "space-y-3" : ""}>
                {rightTab === "preview" ? (
                  <DocumentPreviewPanel
                    title={
                      data.buyerName.trim()
                        ? `${data.docNumber || meta.shortTitle} - ${data.buyerName.trim()}`
                        : data.docNumber || meta.title
                    }
                    subtitle={`Podgląd A4 - ${meta.title}`}
                    onExpand={() => setShowPdfPreviewModal(true)}
                    expandLabel="Powiększ A4"
                    headerControls={
                      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F6F3EE] p-1">
                        <button
                          type="button"
                          onClick={() => setRightTab("preview")}
                          className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-[#20252B] text-[11px] font-bold text-white cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#E98636] shrink-0" aria-hidden="true" />
                          <span className="truncate">Podgląd A4</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRightTab("ksef")}
                          className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-[11px] font-semibold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
                        >
                          <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">Szkic KSeF XML</span>
                        </button>
                      </div>
                    }
                    metrics={
                      data.showPrices
                        ? [
                            {
                              label: "Netto",
                              value: formatCurrency(data.currency, summary.totalNet),
                            },
                            {
                              label: data.isVatExempt || subtype === "receipt" ? "VAT" : "Podatek VAT",
                              value:
                                data.isVatExempt || subtype === "receipt"
                                  ? "zw."
                                  : formatCurrency(data.currency, summary.totalVat),
                            },
                            {
                              label: "Brutto",
                              value: formattedLiveTotal,
                              highlight: true,
                            },
                          ]
                        : undefined
                    }
                  >
                    <div className="hidden lg:block">
                      {isDemoMode && <DemoPreviewRibbon />}
                      <ScaledA4Preview
  pageBreakMode={style.pageBreakMode ?? "single"}
  onPageBreakModeChange={(mode) => setStyle((prev) => ({ ...prev, pageBreakMode: mode }))}
>
                        <InvoicePreviewA4
                          data={deferredData}
                          style={deferredStyle}
                          toggles={deferredToggles}
                        />
                      </ScaledA4Preview>
                    </div>
                  </DocumentPreviewPanel>
                ) : (
                  <div className="rounded-2xl border border-[#20252B]/10 bg-white p-3.5 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F6F3EE] p-1">
                      <button
                        type="button"
                        onClick={() => setRightTab("preview")}
                        className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-[11px] font-semibold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Podgląd A4</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRightTab("ksef")}
                        className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-[#20252B] text-[11px] font-bold text-white cursor-pointer"
                      >
                        <Code2 className="h-3.5 w-3.5 text-[#E98636] shrink-0" aria-hidden="true" />
                        <span className="truncate">Szkic KSeF XML</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* KSeF FA(3) XML LOCAL DRAFT & VALIDATION TAB */}
              {rightTab === "ksef" && (
                <div className="space-y-3">
                  <div className={SIDE_CARD_CLS}>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div>
                        <h3 className="text-sm font-extrabold text-[#20252B]">
                          Lokalny szkic XML FA(3) (niewysłany do KSeF)
                        </h3>
                        <p className="text-[11px] text-[#626C7A] mt-0.5">
                          Wygenerowano wyłącznie w przeglądarce - dokument nie został przesłany ani przyjęty przez KSeF
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-[10.5px] font-bold ${
                          ksefValidation.valid && !ksefIssues.some((i) => i.level === "error")
                            ? "text-[#1F4E4A]"
                            : "text-[#A94D0E]"
                        }`}
                      >
                        {ksefValidation.valid && !ksefIssues.some((i) => i.level === "error")
                          ? "Struktura OK"
                          : `${ksefIssues.filter((i) => i.level === "error").length + ksefValidation.errors.length} uwag`}
                      </span>
                    </div>

                    <div className="mb-3 rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/75 dark:bg-[#DFB36B]/10 px-3 py-2.5 text-[10.5px] leading-relaxed text-amber-950 dark:text-[#F5DCAB] space-y-1">
                      <p>
                        <strong>Status prawny (2026/2027):</strong> Faktura PDF z CalcuPDF spełnia wszystkie wymogi art. 106e ustawy o VAT i Dyrektywy UE 2006/112/WE - jest pełnoprawnym dokumentem dla <strong>B2C, proform, rachunków, WZ</strong> oraz firm w okresie przejściowym KSeF (limit 10 000 zł/mies. do końca 2026 r.).
                      </p>
                      <p>
                        <strong>Dla krajowych faktur B2B w KSeF 2.0:</strong> pobierz poniższy plik <strong>XML FA(3)</strong>, wyślij go w oficjalnej Aplikacji Podatnika MF, a nadany numer KSeF wklej w formularzu - PDF wygeneruje się z oficjalnym <strong>kodem QR (Kod I)</strong>.
                      </p>
                    </div>

                    <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] p-2.5 text-center text-[10px]">
                      <div>
                        <div className="text-slate-400 dark:text-[#8E99AD]">Pozycje</div>
                        <div className="font-bold text-slate-900 dark:text-[#F4F5F7] tabular-nums">
                          {ksefValidation.summary.lineCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400 dark:text-[#8E99AD]">Waluta</div>
                        <div className="font-bold text-slate-900 dark:text-[#F4F5F7]">
                          {ksefValidation.summary.currency}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400 dark:text-[#8E99AD]">Namespace</div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          {ksefValidation.summary.hasFaNamespace ? "FA(3) OK" : "Brak"}
                        </div>
                      </div>
                    </div>

                    {(ksefIssues.length > 0 || ksefValidation.errors.length > 0 || ksefValidation.warnings.length > 0) && (
                      <ul className="mb-3 space-y-1.5 rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/70 dark:bg-[#DFB36B]/10 p-3 text-[11px]">
                        {ksefIssues.map((iss, idx) => (
                          <li
                            key={`iss-${idx}`}
                            className={`flex items-start gap-1.5 ${
                              iss.level === "error"
                                ? "text-amber-900 dark:text-[#F5DCAB] font-semibold"
                                : "text-slate-700 dark:text-[#D5DCE6]"
                            }`}
                          >
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-[#E4AB52]" />
                            <span>{iss.message}</span>
                          </li>
                        ))}
                        {ksefValidation.errors.map((err, idx) => (
                          <li key={`verr-${idx}`} className="flex items-start gap-1.5 text-red-700 dark:text-red-300 font-semibold">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{err.messagePl} - {err.tipPl}</span>
                          </li>
                        ))}
                        {ksefValidation.warnings.map((w, idx) => (
                          <li key={`vwarn-${idx}`} className="flex items-start gap-1.5 text-slate-700 dark:text-[#C5CDD9]">
                            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-500" />
                            <span>{w.messagePl}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-wrap gap-2 mb-3">
                      <button
                        type="button"
                        onClick={handleCopyKsefXml}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-800 dark:text-[#E6E9EF] hover:bg-slate-50"
                      >
                        {ksefCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Skopiowano XML
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Kopiuj XML
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadKsefXml}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Pobierz .xml
                      </button>
                    </div>

                    <pre className="max-h-[430px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-[10.5px] leading-relaxed text-amber-200 font-mono">
                      <code>{ksefXml}</code>
                    </pre>
                  </div>
                </div>
              )}

            </aside>
          </div>
        </div>

        {/* CalcuPDF Studio Single-Row Desktop Action Bar */}
        <DocumentActionBar
          totalLabel={data.showPrices ? "Razem brutto" : undefined}
          totalValue={data.showPrices ? formattedLiveTotal : undefined}
          saveStatus={saveStatus}
          savedJustNow={invoiceSavedNotice}
          onSave={handleSaveInvoiceToHistory}
          onPreview={() => setShowPdfPreviewModal(true)}
          onPrint={() => window.print()}
          onDownloadPdf={() => void handleExportPDF()}
          exporting={exporting}
          primaryLabel="Pobierz PDF"
          saveButtonTestId="invoice-save-desk-dock"
          previewButtonTestId="invoice-preview-pdf-dock"
          moreItems={[
            {
              id: "jpg",
              label: exporting === "jpg" ? "Generuję JPG..." : "Pobierz JPG",
              description: "Obraz wysokiej rozdzielczości",
              icon: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
              onClick: () => void handleExportJPG(),
              disabled: exporting !== null,
            },
            {
              id: "ksef-xml",
              label: "Szkic KSeF XML FA(3)",
              description: "Podgląd i pobranie lokalnego pliku XML",
              icon: <Code2 className="h-4 w-4" aria-hidden="true" />,
              onClick: () => setRightTab("ksef"),
            },
            {
              id: "save-style",
              label: savedNotice ? "Styl zapisany" : "Zapisz styl",
              description: "Zapamiętaj logo, kolory i pieczątkę",
              icon: <Save className="h-4 w-4" aria-hidden="true" />,
              onClick: handleSaveToBrowser,
            },
            {
              id: "new-invoice",
              label: "Nowy dokument",
              description: "Kolejny numer w bieżącej serii",
              icon: <FilePlus2 className="h-4 w-4" aria-hidden="true" />,
              onClick: handleNewInvoice,
            },
          ]}
        />
      </div>

      {/* Prominent AI Reply Assistant below Invoice Generator (sees live invoice data) */}
      <div className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-6 lg:pb-10">
        <DocumentAiReplyAssistant
          docType="invoice"
          documentContext={{
            docTitle: meta.title,
            docNumber: data.docNumber,
            sellerName: data.sellerName,
            buyerName: data.buyerName,
            issueDate: data.issueDate,
            dueDateOrValidity: data.dueDate,
            currency: data.currency,
            totalNetLabel: data.showPrices ? formatCurrency(data.currency, summary.totalNet) : "-",
            totalVatLabel: data.showPrices ? formatCurrency(data.currency, summary.totalVat) : "-",
            totalGrossLabel: data.showPrices ? formattedLiveTotal : "-",
            vatExempt: data.isVatExempt,
            paymentMethod: data.paymentMethod,
            items: data.items.slice(0, 10).map((it) => ({
              name: it.name,
              qty: `${it.qty} ${it.unit}`.trim(),
              totalLabel: data.showPrices
                ? formatCurrency(
                    data.currency,
                    it.qty * it.netPrice * (1 - (it.itemDiscountPercent || 0) / 100)
                  )
                : "",
            })),
            notes: data.notes,
          }}
        />
      </div>

      {/* Full-Screen A4 Preview Modal */}
      {showPdfPreviewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pełny podgląd dokumentu A4"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/70 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setShowPdfPreviewModal(false)}
        >
          <div
            className="studio-panel-reveal relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#20252B]/15 bg-[#ECE7DF] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#20252B]/10 bg-white px-4 py-3">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-extrabold text-[#20252B]">
                  {meta.title} · {data.docNumber}
                </h2>
                <p className="text-[11px] text-[#626C7A]">
                  Podgląd rzeczywistego arkusza A4 przed eksportem PDF
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleExportPDF()}
                  disabled={exporting !== null}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 text-xs font-bold text-white hover:bg-[#2E353E] disabled:opacity-55 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                  <span>{exporting === "pdf" ? "Generuję..." : "Pobierz PDF"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPdfPreviewModal(false)}
                  aria-label="Zamknij podgląd A4"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B] hover:bg-[#EFEBE3] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-4 sm:p-6">
              <ScaledA4Preview
  pageBreakMode={style.pageBreakMode ?? "single"}
  onPageBreakModeChange={(mode) => setStyle((prev) => ({ ...prev, pageBreakMode: mode }))}
>
                <InvoicePreviewA4
                  data={deferredData}
                  style={deferredStyle}
                  toggles={deferredToggles}
                />
              </ScaledA4Preview>
            </div>
          </div>
        </div>
      )}

      {/* Off-screen export node */}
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
        <InvoicePreviewA4
          ref={exportRef}
          data={data}
          style={style}
          toggles={toggles}
        />
      </div>

      {/* Shared Interactive A4 Watermark Constructor */}
      <WatermarkConstructorModal
        open={showWatermarkConstructor}
        style={style}
        sheet={<InvoicePreviewA4 data={data} style={style} toggles={toggles} />}
        onChange={(next) => setStyle(next)}
        onClose={() => setShowWatermarkConstructor(false)}
      />

      {/* Compact Mobile Thumb-Zone Generator Bar */}
      <MobileGeneratorBar
        activeMode={activeView === "preview" ? "preview" : "form"}
        onSelectForm={() => setActiveView("edit")}
        onSelectPreview={() => setActiveView("preview")}
        onDownloadPdf={() => void handleExportPDF()}
        downloading={exporting === "pdf"}
        totalLabel={data.showPrices ? formattedLiveTotal : undefined}
      />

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
          params={{
            kind: "invoice",
            docNumber: data.docNumber,
            senderName: data.sellerName,
            recipientName: data.buyerName,
            totalGrossLabel: formattedLiveTotal,
            dueDateOrValidity: data.dueDate,
            bankAccount: data.bankAccount,
          }}
        />
      )}

      {showStampModal && (
        <StampCreatorModal
          open={showStampModal}
          onClose={() => setShowStampModal(false)}
          initialCompany={data.sellerName}
          initialNip={data.sellerNip}
          initialAddress={data.sellerAddress}
          initialContact={data.sellerPhone || data.sellerEmail || ""}
          onApply={(pngDataUrl) => {
            setStyle((prev) => ({
              ...prev,
              stampImageDataUrl: pngDataUrl,
              showStamp: true,
            }));
            setToggles((t) => ({ ...t, showSignatures: true }));
          }}
        />
      )}

      <DemoExportGuardModal
        open={demoGuardAction !== null}
        actionLabel={demoGuardAction === "jpg" ? "JPG A4" : "PDF A4"}
        onClose={() => setDemoGuardAction(null)}
        onStartOwnDocument={() => handleClearInvoiceForm(true)}
        onConfirmDemoExport={() => {
          if (demoGuardAction === "jpg") {
            void executeExportJPG();
          } else {
            void executeExportPDF();
          }
        }}
      />

      <SaveToast
        message={
          savedNotice
            ? "Styl zapisany w Moim Biurku"
            : invoiceSavedNotice
              ? "Dokument zapisany w Moim Biurku"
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
          setInvoiceSavedNotice(false);
        }}
      />
    </div>
  );
}
