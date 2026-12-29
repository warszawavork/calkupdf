"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flame,
  Globe,
  Image as ImageIcon,
  Info,
  Layers,
  Plus,
  Save,
  Stamp,
  Trash2,
  X,
} from "lucide-react";
import { SaveToast } from "@/components/SaveToast";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { StampCreatorModal } from "@/components/StampCreatorModal";
import { MobileGeneratorBar } from "@/components/MobileGeneratorBar";
import { OfferStepHeader } from "@/components/documents/OfferStepHeader";
import {
  DocumentActionBar,
  DocumentActionMenuItem,
} from "@/components/documents/DocumentActionBar";
import { DocumentPreviewPanel } from "@/components/documents/DocumentPreviewPanel";
import { SaveStatusIndicator } from "@/components/documents/SaveStatusIndicator";
import {
  DemoExportGuardModal,
  DemoModeBar,
} from "@/components/documents/DemoModeBar";
import { DocumentAiReplyAssistant } from "@/components/DocumentAiReplyAssistant";
import {
  buildDemoCmrPayload,
  buildEmptyCmrPayload,
  detectDemoDataMarkers,
  evaluateGeneratorValidation,
  focusValidationField,
} from "@/lib/demoMode";
import { computeCmrLoadMetrics, getCmrComplianceIssues } from "@/lib/cmrMath";
import {
  DocumentSaveStatus,
  DocumentStepState,
  getAdjacentStepKey,
} from "@/lib/documentStudio";
import { computeCmrStepStates } from "@/lib/phase10Studio";
import {
  exportElementToJpg,
  exportElementToPdf,
  exportElementsToMultiPagePdf,
} from "@/lib/exportDocument";
import { isQuotaExceededError } from "@/lib/localStorageHealth";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";

interface CmrGeneratorProps {
  onBack: () => void;
}

interface CmrCargoRow {
  id: string;
  marks: string;
  packages: string;
  packing: string;
  nature: string;
  statNumber: string;
  weightKg: number;
  volumeM3: number;
}

type CmrCopyType = "red" | "blue" | "green" | "black";
type CmrLangMode = "eu" | "pl-en" | "pl" | "en";

const CMR_COPY_STYLES: Record<
  CmrCopyType,
  {
    label: string;
    shortLabel: string;
    copyNum: string;
    copyTitlePl: string;
    copyTitleEn: string;
    copyTitleDe: string;
    color: string;
    bgTint: string;
  }
> = {
  red: {
    label: "1. Czerwony (Nadawca)",
    shortLabel: "1. Czerwony",
    copyNum: "1",
    copyTitlePl: "EGZEMPLARZ DLA NADAWCY",
    copyTitleEn: "COPY FOR SENDER",
    copyTitleDe: "EXEMPLAR FÜR DEN ABSENDER",
    color: "#DC2626",
    bgTint: "#FEF2F2",
  },
  blue: {
    label: "2. Niebieski (Odbiorca)",
    shortLabel: "2. Niebieski",
    copyNum: "2",
    copyTitlePl: "EGZEMPLARZ DLA ODBIORCY",
    copyTitleEn: "COPY FOR CONSIGNEE",
    copyTitleDe: "EXEMPLAR FÜR DEN EMPFÄNGER",
    color: "#1D4ED8",
    bgTint: "#EFF6FF",
  },
  green: {
    label: "3. Zielony (Przewoźnik)",
    shortLabel: "3. Zielony",
    copyNum: "3",
    copyTitlePl: "EGZEMPLARZ DLA PRZEWOŹNIKA",
    copyTitleEn: "COPY FOR CARRIER",
    copyTitleDe: "EXEMPLAR FÜR DEN FRACHTFÜHRER",
    color: "#15803D",
    bgTint: "#F0FDF4",
  },
  black: {
    label: "4. Czarny (Archiwum)",
    shortLabel: "4. Czarny",
    copyNum: "4",
    copyTitlePl: "EGZEMPLARZ DODATKOWY",
    copyTitleEn: "ADDITIONAL COPY",
    copyTitleDe: "ZUSÄTZLICHES EXEMPLAR",
    color: "#0F172A",
    bgTint: "#F8FAFC",
  },
};

const CMR_PROFILE_KEY = "calcupdf_cmr_profile_v1";
const CMR_ROUTES_KEY = "calcupdf_cmr_routes_v1";

interface SavedCmrRoute {
  id: string;
  label: string;
  dest: string;
  consignee: string;
}

const DEFAULT_OPEN_SECTIONS: Record<DocumentStepState["key"], boolean> = {
  s1: true,
  s2: true,
  s3: true,
  s4: true,
  s5: false,
};

const STUDIO_INPUT_CLS =
  "w-full min-w-0 rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-sm text-[#20252B] placeholder:text-[#626C7A]/75 transition-colors focus:border-[#E98636] focus:outline-none focus:ring-2 focus:ring-[#E98636]/20";

const STUDIO_COMPACT_INPUT_CLS =
  "w-full min-w-0 rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1.5 text-xs text-[#20252B] placeholder:text-[#626C7A]/75 transition-colors focus:border-[#E98636] focus:outline-none focus:ring-2 focus:ring-[#E98636]/20";

export function CmrGenerator({ onBack }: CmrGeneratorProps) {
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [demoGuardAction, setDemoGuardAction] = useState<null | "pdf" | "jpg" | "bundle">(null);
  const [copyType, setCopyType] = useState<CmrCopyType>("red");
  const [cmrLang, setCmrLang] = useState<CmrLangMode>("eu");
  const [cmrNumber, setCmrNumber] = useState(() => {
    const now = new Date();
    return `CMR/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/001`;
  });
  const [sender, setSender] = useState("");
  const [consignee, setConsignee] = useState("");
  const [deliveryPlace, setDeliveryPlace] = useState("");
  const [loadingPlaceDate, setLoadingPlaceDate] = useState("");
  const [loadingTime, setLoadingTime] = useState("");
  const [attachedDocs, setAttachedDocs] = useState("");
  const [carrier, setCarrier] = useState("");
  const [successiveCarriers, setSuccessiveCarriers] = useState("");
  const [tractorPlate, setTractorPlate] = useState("");
  const [trailerPlate, setTrailerPlate] = useState("");
  const [reservations, setReservations] = useState("");
  const [specialAgreements, setSpecialAgreements] = useState("");
  const [toBePaidBySender, setToBePaidBySender] = useState("");
  const [toBePaidByConsignee, setToBePaidByConsignee] = useState("");
  const [instructions, setInstructions] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("Przewoźne opłacone (Franco)");
  const [cashOnDelivery, setCashOnDelivery] = useState("");
  const [establishedIn, setEstablishedIn] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [departureTime, setDepartureTime] = useState("");

  // ADR Dangerous Goods (Art. 6(1)(f) CMR & ADR 5.4.1)
  const [adrEnabled, setAdrEnabled] = useState(false);
  const [adrUnNumber, setAdrUnNumber] = useState("");
  const [adrClass, setAdrClass] = useState("");
  const [adrPackingGroup, setAdrPackingGroup] = useState("");
  const [adrTunnelCode, setAdrTunnelCode] = useState("");

  const [cargoRows, setCargoRows] = useState<CmrCargoRow[]>([
    {
      id: "c1",
      marks: "",
      packages: "",
      packing: "",
      nature: "",
      statNumber: "",
      weightKg: 0,
      volumeM3: 0,
    },
  ]);

  const router = useRouter();
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [openSections, setOpenSections] = useState<Record<DocumentStepState["key"], boolean>>(
    DEFAULT_OPEN_SECTIONS
  );
  const [activeStepKey, setActiveStepKey] = useState<DocumentStepState["key"]>("s1");
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | "bundle" | null>(null);
  const [savedProfile, setSavedProfile] = useState(false);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [savedRoutes, setSavedRoutes] = useState<SavedCmrRoute[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [stampDataUrl, setStampDataUrl] = useState<string | null>(null);
  const [stampBox, setStampBox] = useState<"sender" | "carrier">("sender");
  const [stampModalOpen, setStampModalOpen] = useState(false);
  const [lastSavedSig, setLastSavedSig] = useState<string | null>(null);

  const exportRef = useRef<HTMLDivElement>(null);
  const redRef = useRef<HTMLDivElement>(null);
  const blueRef = useRef<HTMLDivElement>(null);
  const greenRef = useRef<HTMLDivElement>(null);
  const blackRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Partial<Record<DocumentStepState["key"], HTMLElement | null>>>({});

  const currentSig = JSON.stringify({
    sender,
    carrier,
    tractorPlate,
    trailerPlate,
    cmrNumber,
    consignee,
    deliveryPlace,
    cargoRows,
  });
  const isDirty = lastSavedSig !== null && currentSig !== lastSavedSig;
  useUnsavedGuard(isDirty);

  const saveStatus: DocumentSaveStatus = saveError
    ? "error"
    : isDirty
      ? "dirty"
      : savedProfile || hasSavedProfile
        ? "saved"
        : "idle";

  useEffect(() => {
    const hydrateFromStorage = (updateDates: boolean) => {
      const today = new Date().toISOString().slice(0, 10);
      if (updateDates) {
        setLoadingPlaceDate(`Warszawa, POLSKA · ${today}`);
        setEstablishedIn(`Warszawa, ${today}`);
      }
      let s = sender;
      let c = carrier;
      let tp = tractorPlate;
      let trp = trailerPlate;
      let loadedProfile = false;
      try {
        const saved = localStorage.getItem(CMR_PROFILE_KEY);
        if (saved) {
          loadedProfile = true;
          const p = JSON.parse(saved);
          if (p.sender) {
            s = p.sender;
            setSender(p.sender);
          }
          if (p.carrier) {
            c = p.carrier;
            setCarrier(p.carrier);
          }
          if (p.tractorPlate) {
            tp = p.tractorPlate;
            setTractorPlate(p.tractorPlate);
          }
          if (p.trailerPlate) {
            trp = p.trailerPlate;
            setTrailerPlate(p.trailerPlate);
          }
          if (
            p.cmrLang === "eu" ||
            p.cmrLang === "pl-en" ||
            p.cmrLang === "pl" ||
            p.cmrLang === "en"
          ) {
            setCmrLang(p.cmrLang);
          }
        }
        const rawRoutes = localStorage.getItem(CMR_ROUTES_KEY);
        if (rawRoutes) {
          const parsedRoutes = JSON.parse(rawRoutes);
          if (Array.isArray(parsedRoutes)) setSavedRoutes(parsedRoutes.slice(0, 8));
        }
      } catch {
        /* ignore */
      }
      if (loadedProfile) {
        setHasSavedProfile(true);
      }
      if (updateDates) {
        setLastSavedSig(
          JSON.stringify({
            sender: s,
            carrier: c,
            tractorPlate: tp,
            trailerPlate: trp,
            cmrNumber,
            consignee,
            deliveryPlace,
            cargoRows,
          })
        );
      }
    };

    const timer = window.setTimeout(() => hydrateFromStorage(true), 0);
    const onCloudSync = () => hydrateFromStorage(false);
    window.addEventListener("calcupdf-workspace-sync", onCloudSync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-workspace-sync", onCloudSync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreenOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreenOpen]);

  const saveProfile = () => {
    try {
      localStorage.setItem(
        CMR_PROFILE_KEY,
        JSON.stringify({ sender, carrier, tractorPlate, trailerPlate, cmrLang })
      );
      setSaveError(null);
      setHasSavedProfile(true);
      setLastSavedSig(currentSig);
      setSavedProfile(true);
      window.setTimeout(() => setSavedProfile(false), 3800);
    } catch (err) {
      setSaveError(
        isQuotaExceededError(err)
          ? "Brak miejsca w przeglądarce - wyczyść stare szkice w Moim Biurku → Dostosuj."
          : "Nie udało się zapisać profilu CMR w przeglądarce."
      );
    }
  };

  const addCargoRow = () => {
    setCargoRows((prev) => [
      ...prev,
      {
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        marks: "",
        packages: "1 szt.",
        packing: "Paleta",
        nature: "",
        statNumber: "",
        weightKg: 0,
        volumeM3: 0,
      },
    ]);
  };

  const duplicateCargoRow = (id: string) => {
    setCargoRows((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      if (idx === -1) return prev;
      const copy: CmrCargoRow = {
        ...prev[idx],
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const moveCargoRow = (id: string, dir: -1 | 1) => {
    setCargoRows((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      const target = idx + dir;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const updateCargo = (id: string, patch: Partial<CmrCargoRow>) => {
    setCargoRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeCargo = (id: string) => {
    setCargoRows((prev) => prev.filter((r) => r.id !== id));
  };

  const totalWeight = cargoRows.reduce((s, r) => s + (Number(r.weightKg) || 0), 0);
  const totalVolume = cargoRows.reduce((s, r) => s + (Number(r.volumeM3) || 0), 0);
  const loadMetrics = computeCmrLoadMetrics(
    cargoRows.map((r) => ({
      quantity: r.packages,
      packaging: r.packing,
      weightKg: Number(r.weightKg) || 0,
      volumeM3: Number(r.volumeM3) || 0,
    }))
  );
  const cmrIssues = getCmrComplianceIssues({
    cmrNumber,
    sender,
    consignee,
    deliveryPlace,
    loadingPlace: loadingPlaceDate,
    loadingDate: loadingPlaceDate,
    carrier,
    vehiclePlates: `${tractorPlate} ${trailerPlate}`.trim(),
    issuePlace: establishedIn,
    issueDate: establishedIn,
    adrEnabled,
    adrClass,
    adrUnNumber,
    cargoRows,
  });
  const warningCount = cmrIssues.filter((i) => i.level === "warning").length;
  const cmrSteps = computeCmrStepStates({
    cmrNumber,
    sender,
    consignee,
    deliveryPlace,
    loadingPlaceDate,
    carrier,
    tractorPlate,
    establishedIn,
    adrEnabled,
    adrUnNumber,
    adrClass,
    cargoRows: cargoRows.map((r) => ({ nature: r.nature, weightKg: r.weightKg })),
    instructions,
    paymentTerms,
    reservations,
    warningCount,
  });
  const isFranco =
    paymentTerms.toLowerCase().includes("franco") &&
    !paymentTerms.toLowerCase().includes("nieopłac");

  const handleSelectStep = (key: DocumentStepState["key"]) => {
    setActiveStepKey(key);
    setOpenSections((prev) => ({ ...prev, [key]: true }));
    if (mobileView === "preview") setMobileView("edit");
    window.setTimeout(() => {
      sectionRefs.current[key]?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  };

  const toggleSection = (key: DocumentStepState["key"]) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
    setActiveStepKey(key);
  };

  const expandAll = () => {
    setOpenSections({ s1: true, s2: true, s3: true, s4: true, s5: false });
  };

  const collapseAll = () => {
    setOpenSections({ s1: false, s2: false, s3: false, s4: false, s5: false });
  };

  const cmrValidation = evaluateGeneratorValidation([
    {
      fieldId: "cmr-number",
      stepKey: "s1",
      label: "Numer CMR",
      valid: cmrNumber.trim().length > 0,
      message: "Podaj numer listu przewozowego CMR.",
    },
    {
      fieldId: "cmr-number",
      stepKey: "s1",
      label: "Nadawca (pole 1)",
      valid: sender.trim().length > 0,
      message: "Wpisz dane nadawcy przesyłki.",
    },
    {
      fieldId: "cmr-number",
      stepKey: "s1",
      label: "Odbiorca (pole 2)",
      valid: consignee.trim().length > 0,
      message: "Wpisz dane odbiorcy przesyłki.",
    },
    {
      fieldId: "cmr-established",
      stepKey: "s2",
      label: "Miejsce dostawy i przewoźnik",
      valid: Boolean(deliveryPlace.trim() && carrier.trim()),
      message: "Uzupełnij miejsce dostawy oraz dane przewoźnika.",
    },
    {
      fieldId: "cmr-number",
      stepKey: "s3",
      label: "Opis towaru",
      valid: cargoRows.some((r) => r.nature.trim().length > 0),
      message: "Dodaj nazwę/opis towaru w tabeli ładunku.",
    },
  ]);

  const hasDemoContent =
    isDemoMode ||
    detectDemoDataMarkers([sender, consignee, carrier, cmrNumber, cargoRows[0]?.nature]).length > 0;

  const applyCmrPayload = (payload: ReturnType<typeof buildDemoCmrPayload>, demo: boolean) => {
    setCmrNumber(payload.cmrNumber);
    setSender(payload.sender);
    setConsignee(payload.consignee);
    setDeliveryPlace(payload.deliveryPlace);
    setLoadingPlaceDate(payload.loadingPlaceDate);
    setAttachedDocs(payload.attachedDocs);
    setCarrier(payload.carrier);
    setTractorPlate(payload.tractorPlate);
    setTrailerPlate(payload.trailerPlate);
    setToBePaidBySender(payload.toBePaidBySender);
    setToBePaidByConsignee(payload.toBePaidByConsignee);
    setInstructions(payload.instructions);
    setPaymentTerms(payload.paymentTerms);
    setCashOnDelivery(payload.cashOnDelivery);
    setEstablishedIn(payload.establishedIn);
    setCargoRows(payload.cargoRows);
    setIsDemoMode(demo);
    setShowValidationErrors(false);
  };

  const handleLoadCmrDemo = () => {
    applyCmrPayload(buildDemoCmrPayload(new Date().toISOString().slice(0, 10)), true);
  };

  const handleClearCmrForm = (restoreSaved: boolean) => {
    const empty = buildEmptyCmrPayload(new Date().toISOString().slice(0, 10));
    if (restoreSaved) {
      try {
        const raw = localStorage.getItem(CMR_PROFILE_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (p.sender) empty.sender = p.sender;
          if (p.carrier) empty.carrier = p.carrier;
          if (p.tractorPlate) empty.tractorPlate = p.tractorPlate;
          if (p.trailerPlate) empty.trailerPlate = p.trailerPlate;
        }
      } catch {
        /* ignore */
      }
    }
    applyCmrPayload(empty, false);
  };

  const executeExportPDF = async () => {
    if (!exportRef.current) return;
    if (!isDemoMode) saveProfile();
    setExporting("pdf");
    try {
      await exportElementToPdf(
        exportRef.current,
        `${isDemoMode ? "DEMO_" : ""}${cmrNumber || "cmr"}`
      );
    } finally {
      setExporting(null);
    }
  };

  const executeExportJPG = async () => {
    if (!exportRef.current) return;
    if (!isDemoMode) saveProfile();
    setExporting("jpg");
    try {
      await exportElementToJpg(
        exportRef.current,
        `${isDemoMode ? "DEMO_" : ""}${cmrNumber || "cmr"}`
      );
    } finally {
      setExporting(null);
    }
  };

  const executeExportBundlePDF = async () => {
    const nodes = [redRef.current, blueRef.current, greenRef.current, blackRef.current].filter(
      (el): el is HTMLDivElement => el !== null
    );
    if (nodes.length === 0) return;
    if (!isDemoMode) saveProfile();
    setExporting("bundle");
    try {
      await exportElementsToMultiPagePdf(
        nodes,
        `${isDemoMode ? "DEMO_" : ""}${cmrNumber || "cmr"}_komplet_4_kopie`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportPDF = async () => {
    if (hasDemoContent) {
      setDemoGuardAction("pdf");
      return;
    }
    if (!cmrValidation.isValid) {
      setShowValidationErrors(true);
      const first = cmrValidation.issues[0];
      if (first?.stepKey) handleSelectStep(first.stepKey);
      if (first?.fieldId) focusValidationField(first.fieldId);
      setSaveError(`Uzupełnij wymagane pole: ${first?.label ?? "dane CMR"}.`);
      return;
    }
    await executeExportPDF();
  };

  const handleExportJPG = async () => {
    if (hasDemoContent) {
      setDemoGuardAction("jpg");
      return;
    }
    if (!cmrValidation.isValid) {
      setShowValidationErrors(true);
      const first = cmrValidation.issues[0];
      if (first?.stepKey) handleSelectStep(first.stepKey);
      if (first?.fieldId) focusValidationField(first.fieldId);
      setSaveError(`Uzupełnij wymagane pole: ${first?.label ?? "dane CMR"}.`);
      return;
    }
    await executeExportJPG();
  };

  const handleExportBundlePDF = async () => {
    if (hasDemoContent) {
      setDemoGuardAction("bundle");
      return;
    }
    if (!cmrValidation.isValid) {
      setShowValidationErrors(true);
      const first = cmrValidation.issues[0];
      if (first?.stepKey) handleSelectStep(first.stepKey);
      if (first?.fieldId) focusValidationField(first.fieldId);
      setSaveError(`Uzupełnij wymagane pole: ${first?.label ?? "dane CMR"}.`);
      return;
    }
    await executeExportBundlePDF();
  };

  const handleSaveCurrentRoute = () => {
    const label = deliveryPlace.trim().slice(0, 18) || "Trasa";
    const entry: SavedCmrRoute = {
      id: `rt_${Date.now()}`,
      label,
      dest: deliveryPlace,
      consignee,
    };
    const next = [
      entry,
      ...savedRoutes.filter((r) => r.label.toLowerCase() !== label.toLowerCase()),
    ].slice(0, 6);
    setSavedRoutes(next);
    try {
      localStorage.setItem(CMR_ROUTES_KEY, JSON.stringify(next));
      setSaveError(null);
    } catch (err) {
      setSaveError(
        isQuotaExceededError(err)
          ? "Brak miejsca w przeglądarce - nie udało się zapisać trasy."
          : "Nie udało się zapisać trasy w przeglądarce."
      );
    }
  };

  useGeneratorShortcuts({
    onSave: saveProfile,
    onPrint: () => void handleExportPDF(),
  });

  const tCmr = (pl: string, en: string, de?: string) => {
    if (cmrLang === "pl") return pl;
    if (cmrLang === "en") return en;
    if (cmrLang === "pl-en") return `${pl} · ${en}`;
    return de ? `${pl} · ${en} · ${de}` : `${pl} · ${en}`;
  };

  const moreActionItems: DocumentActionMenuItem[] = [
    {
      id: "bundle",
      label: exporting === "bundle" ? "Składam 4 kopie..." : "Komplet 4 kopii PDF",
      description: "Czerwony, niebieski, zielony i czarny",
      icon: <Layers className="h-4 w-4" aria-hidden="true" />,
      onClick: () => void handleExportBundlePDF(),
      disabled: exporting !== null,
    },
    {
      id: "jpg",
      label: exporting === "jpg" ? "Eksport JPG..." : "Pobierz jako JPG",
      description: "Bieżący kolor egzemplarza A4",
      icon: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
      onClick: () => void handleExportJPG(),
      disabled: exporting !== null,
    },
    {
      id: "stamp",
      label: stampDataUrl ? "Zmień pieczątkę PNG" : "Dodaj pieczątkę PNG",
      description: "Pole 22 (nadawca) lub 23 (przewoźnik)",
      icon: <Stamp className="h-4 w-4" aria-hidden="true" />,
      onClick: () => setStampModalOpen(true),
    },
    {
      id: "route",
      label: "Zapisz bieżącą trasę",
      description: "Zachowaj odbiorcę i miejsce dostawy",
      icon: <Save className="h-4 w-4" aria-hidden="true" />,
      onClick: handleSaveCurrentRoute,
    },
  ];

  const renderSectionCard = (
    step: DocumentStepState,
    subtitle: string,
    children: React.ReactNode
  ) => {
    const isOpen = openSections[step.key];
    const prevKey = getAdjacentStepKey(cmrSteps, step.key, -1);
    const nextKey = getAdjacentStepKey(cmrSteps, step.key, 1);
    const panelId = `cmr-section-panel-${step.key}`;

    return (
      <section
        key={step.key}
        ref={(el) => {
          sectionRefs.current[step.key] = el;
        }}
        className="scroll-mt-24 rounded-2xl border border-[#20252B]/10 bg-white shadow-[0_1px_2px_rgba(32,37,43,0.03)]"
      >
        <button
          type="button"
          onClick={() => toggleSection(step.key)}
          aria-expanded={isOpen}
          aria-controls={panelId}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F4] rounded-t-2xl cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                step.complete
                  ? "bg-[#DCE8E6] text-[#1F4E4A]"
                  : activeStepKey === step.key
                    ? "bg-[#20252B] text-white"
                    : "bg-[#EFEBE3] text-[#4E5866]"
              }`}
            >
              {step.number}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2 className="text-sm font-extrabold tracking-tight text-[#20252B]">
                  {step.label.replace(/^\d+\.\s*/, "")}
                </h2>
                <span className="text-[11px] font-medium text-[#626C7A] truncate">
                  {step.summary}
                </span>
              </div>
              <p className="text-[11px] text-[#626C7A] truncate">{subtitle}</p>
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#626C7A] transition-transform duration-150 ${
              isOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        {isOpen && (
          <div id={panelId} className="border-t border-[#20252B]/8 px-4 pb-4 pt-4 space-y-4">
            {children}

            <div className="flex items-center justify-between gap-2 border-t border-[#20252B]/8 pt-3">
              {prevKey ? (
                <button
                  type="button"
                  onClick={() => handleSelectStep(prevKey)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#20252B]/12 bg-[#FAF8F4] px-3 text-xs font-semibold text-[#20252B] hover:bg-[#EFEBE3] cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Wstecz</span>
                </button>
              ) : (
                <span />
              )}
              {nextKey ? (
                <button
                  type="button"
                  onClick={() => handleSelectStep(nextKey)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#20252B] px-3.5 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
                >
                  <span>Dalej</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#DCE8E6] px-3.5 text-xs font-bold text-[#1F4E4A] hover:bg-[#cfe0dd] cursor-pointer"
                >
                  <span>Sprawdź podgląd A4</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    );
  };

  const renderCmrSheet = (
    copyKey: CmrCopyType = copyType,
    refProp?: React.Ref<HTMLDivElement>
  ) => {
    const theme = CMR_COPY_STYLES[copyKey];
    const copyTitleText = tCmr(theme.copyTitlePl, theme.copyTitleEn, theme.copyTitleDe);
    const mainTitle =
      cmrLang === "en"
        ? "INTERNATIONAL CONSIGNMENT NOTE CMR"
        : "MIĘDZYNARODOWY LIST PRZEWOZOWY CMR";
    const subTitle =
      cmrLang === "pl"
        ? "Konwencja o umowie międzynarodowego przewozu drogowego towarów (CMR)"
        : cmrLang === "en"
          ? "Convention on the Contract for the International Carriage of Goods by Road"
          : cmrLang === "pl-en"
            ? "INTERNATIONAL CONSIGNMENT NOTE (GENEVA 1956 · IRU 2007)"
            : "INTERNATIONAL CONSIGNMENT NOTE · INTERNATIONALER FRACHTBRIEF";
    const paramountClause =
      cmrLang === "pl"
        ? "Przewóz podlega, bez względu na jakąkolwiek przeciwną klauzulę, przepisom Konwencji o umowie międzynarodowego przewozu drogowego towarów (CMR, Genewa 1956)."
        : cmrLang === "en"
          ? "This carriage is subject, notwithstanding any clause to the contrary, to the Convention on the Contract for the International Carriage of Goods by Road (CMR, Geneva 1956)."
          : cmrLang === "pl-en"
            ? "Przewóz podlega, bez względu na jakąkolwiek przeciwną klauzulę, Konwencji CMR (Genewa 1956) / This carriage is subject, notwithstanding any clause to the contrary, to the CMR Convention."
            : "Przewóz podlega, bez względu na jakąkolwiek przeciwną klauzulę, Konwencji CMR (Genewa 1956) / This carriage is subject, notwithstanding any clause to the contrary, to the CMR Convention / Diese Beförderung unterliegt trotz einer gegenteiligen Abmachung den Bestimmungen des CMR.";

    return (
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
          boxSizing: "border-box",
        }}
      >
        <div style={{ height: "6px", backgroundColor: theme.color }} />
        <div style={{ padding: "20px 32px 16px 32px", flex: 1 }}>
          {/* Official IRU 2007 Top Header with Copy Number, CMR Title & Art. 6(1)(k) Paramount Clause */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.15fr 1fr",
              gap: "12px",
              borderBottom: `2px solid ${theme.color}`,
              paddingBottom: "10px",
              marginBottom: "10px",
              alignItems: "stretch",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "4px",
                  backgroundColor: theme.color,
                  color: "#FFFFFF",
                  fontSize: "20px",
                  fontWeight: 900,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {theme.copyNum}
              </div>
              <div>
                <div
                  style={{
                    fontSize: "14px",
                    fontWeight: 900,
                    color: theme.color,
                    letterSpacing: "-0.01em",
                    lineHeight: 1.15,
                  }}
                >
                  {mainTitle}
                </div>
                <div
                  style={{ fontSize: "8.5px", fontWeight: 700, color: "#334155", marginTop: "2px" }}
                >
                  {subTitle}
                </div>
                <div
                  style={{ fontSize: "7.5px", fontWeight: 700, color: theme.color, marginTop: "3px" }}
                >
                  {copyTitleText}
                </div>
              </div>
            </div>

            <div
              style={{
                border: `1px solid ${theme.color}`,
                backgroundColor: theme.bgTint,
                borderRadius: "4px",
                padding: "6px 8px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "4px",
                }}
              >
                <span
                  style={{ fontSize: "8px", fontWeight: 800, color: theme.color, letterSpacing: "0.04em" }}
                >
                  CMR · IRU 2007 (ART. 6(1)(k))
                </span>
                <span
                  style={{
                    backgroundColor: theme.color,
                    color: "#FFFFFF",
                    fontWeight: 800,
                    fontSize: "10.5px",
                    padding: "2px 8px",
                    borderRadius: "3px",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {cmrNumber}
                </span>
              </div>
              <div style={{ fontSize: "7.3px", color: "#334155", lineHeight: 1.3 }}>
                {paramountClause}
              </div>
            </div>
          </div>

          {/* CMR Boxes 1-5 & 14-18 */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              border: `1.5px solid ${theme.color}`,
              fontSize: "10px",
            }}
          >
            <div
              style={{
                padding: "8px 10px",
                borderRight: `1px solid ${theme.color}`,
                borderBottom: `1px solid ${theme.color}`,
              }}
            >
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                1. {tCmr("Nadawca (nazwa, adres, kraj)", "Sender (name, address, country)", "Absender")}
              </div>
              <div style={{ marginTop: "3px", whiteSpace: "pre-line", fontWeight: 600, lineHeight: 1.35 }}>
                {sender || "-"}
              </div>
            </div>

            <div style={{ padding: "8px 10px", borderBottom: `1px solid ${theme.color}` }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                16. {tCmr("Przewoźnik (nazwa, adres, kraj)", "Carrier (name, address, country)", "Frachtführer")}
              </div>
              <div style={{ marginTop: "3px", whiteSpace: "pre-line", fontWeight: 600, lineHeight: 1.35 }}>
                {carrier || "-"}
              </div>
              <div
                style={{
                  marginTop: "5px",
                  fontSize: "9.5px",
                  color: "#334155",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {tCmr("Ciągnik", "Truck", "Zugmaschine")}: <strong>{tractorPlate || "-"}</strong> ·{" "}
                {tCmr("Naczepa", "Trailer", "Auflieger")}: <strong>{trailerPlate || "-"}</strong>
              </div>
            </div>

            <div
              style={{
                padding: "8px 10px",
                borderRight: `1px solid ${theme.color}`,
                borderBottom: `1px solid ${theme.color}`,
              }}
            >
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                2. {tCmr("Odbiorca (nazwa, adres, kraj)", "Consignee (name, address, country)", "Empfänger")}
              </div>
              <div style={{ marginTop: "3px", whiteSpace: "pre-line", fontWeight: 600, lineHeight: 1.35 }}>
                {consignee || "-"}
              </div>
            </div>

            <div style={{ padding: "8px 10px", borderBottom: `1px solid ${theme.color}` }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                17. {tCmr("Kolejni przewoźnicy", "Successive carriers", "Nachfolgende Frachtführer")}
              </div>
              <div style={{ marginTop: "2px", fontSize: "9px", whiteSpace: "pre-line", color: "#334155" }}>
                {successiveCarriers.trim() || "-"}
              </div>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color, marginTop: "6px" }}>
                18.{" "}
                {tCmr(
                  "Zastrzeżenia i uwagi przewoźnika (Art. 8)",
                  "Carrier's reservations & observations (Art. 8)",
                  "Vorbehalte"
                )}
              </div>
              {reservations.trim() ? (
                <div style={{ marginTop: "2px", fontWeight: 500, minHeight: "14px", color: "#0F172A" }}>
                  {reservations.trim()}
                </div>
              ) : (
                <div style={{ marginTop: "12px", borderBottom: "1px dotted #94A3B8", width: "100%" }} />
              )}
            </div>

            <div style={{ padding: "8px 10px", borderRight: `1px solid ${theme.color}` }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                3. {tCmr("Miejsce przeznaczenia", "Place of delivery", "Auslieferungsort")}
              </div>
              <div style={{ marginTop: "2px", fontWeight: 600 }}>{deliveryPlace || "-"}</div>
              <div
                style={{
                  fontSize: "8px",
                  fontWeight: 700,
                  color: theme.color,
                  marginTop: "7px",
                }}
              >
                4. {tCmr("Miejsce i data załadowania", "Place & date of taking over", "Ort u. Tag der Übernahme")}
              </div>
              <div style={{ marginTop: "2px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                {loadingPlaceDate || "-"}
                {loadingTime.trim()
                  ? ` · ${cmrLang === "en" ? "time" : "godz."} ${loadingTime.trim()}`
                  : ""}
              </div>
            </div>

            <div style={{ padding: "8px 10px" }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                5. {tCmr("Załączone dokumenty", "Documents attached", "Beigefügte Dokumente")}
              </div>
              <div style={{ marginTop: "2px", fontWeight: 600 }}>{attachedDocs || "-"}</div>
              <div
                style={{
                  fontSize: "8px",
                  fontWeight: 700,
                  color: theme.color,
                  marginTop: "7px",
                }}
              >
                14.{" "}
                {tCmr(
                  "Postanowienia odnośnie przewoźnego",
                  "Payment instructions",
                  "Frachtzahlungsanweisungen"
                )}
              </div>
              <div
                style={{
                  marginTop: "3px",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  fontSize: "9px",
                  fontWeight: 600,
                }}
              >
                <span>
                  {isFranco ? "☑" : "☐"} {tCmr("Franco (opłacone)", "Carriage paid (Franco)", "Frei")}
                </span>
                <span>
                  {!isFranco ? "☑" : "☐"} {tCmr("Non-franco (nieopłacone)", "Carriage forward", "Unfrei")}
                </span>
              </div>
            </div>
          </div>

          {/* Cargo Table (Boxes 6-12 + Optional ADR Dangerous Goods Strip) */}
          <table
            style={{
              width: "100%",
              marginTop: "10px",
              borderCollapse: "collapse",
              border: `1.5px solid ${theme.color}`,
              fontSize: "9.5px",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: theme.bgTint,
                  borderBottom: `1px solid ${theme.color}`,
                  fontSize: "8.2px",
                }}
              >
                <th
                  style={{
                    padding: "5px 6px",
                    textAlign: "left",
                    borderRight: `1px solid ${theme.color}`,
                    width: "76px",
                  }}
                >
                  6. {tCmr("Cechy", "Marks", "Kennz.")}
                </th>
                <th
                  style={{
                    padding: "5px 6px",
                    textAlign: "left",
                    borderRight: `1px solid ${theme.color}`,
                    width: "66px",
                  }}
                >
                  7. {tCmr("Ilość", "Qty", "Anzahl")}
                </th>
                <th
                  style={{
                    padding: "5px 6px",
                    textAlign: "left",
                    borderRight: `1px solid ${theme.color}`,
                    width: "92px",
                  }}
                >
                  8. {tCmr("Opakow.", "Packing", "Art")}
                </th>
                <th
                  style={{
                    padding: "5px 6px",
                    textAlign: "left",
                    borderRight: `1px solid ${theme.color}`,
                  }}
                >
                  9. {tCmr("Rodzaj towaru", "Nature of goods", "Bezeichnung des Gutes")}
                </th>
                <th
                  style={{
                    padding: "5px 6px",
                    textAlign: "left",
                    borderRight: `1px solid ${theme.color}`,
                    width: "64px",
                  }}
                >
                  10. {tCmr("Nr stat.", "Stat. No", "HS")}
                </th>
                <th
                  style={{
                    padding: "5px 6px",
                    textAlign: "right",
                    borderRight: `1px solid ${theme.color}`,
                    width: "74px",
                  }}
                >
                  11. {tCmr("Brutto kg", "Gross kg")}
                </th>
                <th style={{ padding: "5px 6px", textAlign: "right", width: "62px" }}>
                  12. {tCmr("Obj. m³", "Vol. m³")}
                </th>
              </tr>
            </thead>
            <tbody>
              {cargoRows.map((row) => (
                <tr key={row.id} style={{ borderBottom: "1px solid #CBD5E1" }}>
                  <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}` }}>
                    {row.marks || "-"}
                  </td>
                  <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}`, fontWeight: 600 }}>
                    {row.packages}
                  </td>
                  <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}` }}>
                    {row.packing}
                  </td>
                  <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}` }}>
                    {row.nature}
                  </td>
                  <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}`, color: "#475569" }}>
                    {row.statNumber || "-"}
                  </td>
                  <td
                    style={{
                      padding: "6px",
                      textAlign: "right",
                      borderRight: `1px solid ${theme.color}`,
                      fontWeight: 700,
                    }}
                  >
                    {row.weightKg} kg
                  </td>
                  <td style={{ padding: "6px", textAlign: "right" }}>{row.volumeM3} m³</td>
                </tr>
              ))}
              {adrEnabled && (
                <tr style={{ backgroundColor: "#FFF7ED", borderBottom: `1px solid ${theme.color}` }}>
                  <td colSpan={7} style={{ padding: "5px 8px", fontSize: "9px", color: "#9A3412" }}>
                    <strong>
                      ADR ({tCmr("Towary niebezpieczne", "Dangerous goods", "Gefahrgut")} · Art. 6(1)(f)
                      CMR):
                    </strong>{" "}
                    UN: <strong>{adrUnNumber || "-"}</strong> · {tCmr("Klasa", "Class")}:{" "}
                    <strong>{adrClass || "-"}</strong>
                    {adrPackingGroup ? (
                      <>
                        {" · "}
                        {tCmr("Grupa pak.", "PG")}: <strong>{adrPackingGroup}</strong>
                      </>
                    ) : null}
                    {adrTunnelCode ? (
                      <>
                        {" · "}
                        {tCmr("Kod tunelu", "Tunnel")}: <strong>{adrTunnelCode}</strong>
                      </>
                    ) : null}
                  </td>
                </tr>
              )}
              <tr style={{ backgroundColor: theme.bgTint, fontWeight: 800 }}>
                <td
                  colSpan={5}
                  style={{
                    padding: "6px",
                    textAlign: "right",
                    borderRight: `1px solid ${theme.color}`,
                  }}
                >
                  {tCmr("RAZEM", "TOTAL", "GESAMT")}:
                </td>
                <td
                  style={{
                    padding: "6px",
                    textAlign: "right",
                    borderRight: `1px solid ${theme.color}`,
                    color: theme.color,
                  }}
                >
                  {totalWeight.toLocaleString(cmrLang === "en" ? "en-GB" : "pl-PL")} kg
                </td>
                <td style={{ padding: "6px", textAlign: "right", color: theme.color }}>
                  {totalVolume.toFixed(1)} m³
                </td>
              </tr>
            </tbody>
          </table>

          {/* Boxes 19 & 20 */}
          <div
            style={{
              marginTop: "9px",
              display: "grid",
              gridTemplateColumns: "1.2fr 1fr",
              border: `1px solid ${theme.color}`,
              fontSize: "9.5px",
            }}
          >
            <div style={{ padding: "7px 10px", borderRight: `1px solid ${theme.color}` }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                19. {tCmr("Postanowienia specjalne", "Special agreements", "Besondere Vereinbarungen")}
              </div>
              <div style={{ marginTop: "3px", whiteSpace: "pre-line", color: "#334155" }}>
                {specialAgreements.trim() || "-"}
              </div>
            </div>
            <div style={{ padding: "7px 10px" }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                20. {tCmr("Do zapłacenia przez", "To be paid by", "Zu zahlen vom")}
              </div>
              <div
                style={{
                  marginTop: "3px",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "8px",
                  fontSize: "9px",
                }}
              >
                <div>
                  <span style={{ color: "#64748B" }}>{tCmr("Nadawca", "Sender")}: </span>
                  <strong>{toBePaidBySender.trim() || "-"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748B" }}>{tCmr("Odbiorca", "Consignee")}: </span>
                  <strong>{toBePaidByConsignee.trim() || "-"}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Box 13, 15 & Box 21 */}
          <div
            style={{
              marginTop: "9px",
              display: "grid",
              gridTemplateColumns: "1.4fr 1fr 1fr",
              border: `1px solid ${theme.color}`,
              fontSize: "9.5px",
            }}
          >
            <div style={{ padding: "8px 10px", borderRight: `1px solid ${theme.color}` }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                13. {tCmr("Instrukcje nadawcy", "Sender's instructions", "Anweisungen des Absenders")}
              </div>
              <div style={{ marginTop: "3px" }}>{instructions || "-"}</div>
            </div>
            <div style={{ padding: "8px 10px", borderRight: `1px solid ${theme.color}` }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                15. {tCmr("Zapłata / Pobranie (COD)", "Cash on delivery", "Rückerstattung")}
              </div>
              <div style={{ marginTop: "3px", fontWeight: 600 }}>{cashOnDelivery || "-"}</div>
            </div>
            <div style={{ padding: "8px 10px" }}>
              <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
                21. {tCmr("Wystawiono w", "Established in", "Ausgefertigt in")}
              </div>
              <div style={{ marginTop: "3px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                {establishedIn || "-"}
              </div>
            </div>
          </div>

          {/* Signatures (Boxes 22, 23, 24 with EU Arrival / Departure timestamps) */}
          <div
            style={{
              marginTop: "14px",
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: "12px",
              fontSize: "9px",
            }}
          >
            <div
              style={{
                border: `1px solid ${theme.color}`,
                padding: "8px 10px",
                minHeight: "100px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <span style={{ fontWeight: 700, color: theme.color, fontSize: "8.2px" }}>
                22. {tCmr("Podpis i pieczęć nadawcy", "Signature & stamp of sender", "Absender")}
              </span>
              {stampDataUrl && stampBox === "sender" && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={stampDataUrl}
                  alt="Pieczątka nadawcy"
                  style={{ maxHeight: "48px", maxWidth: "170px", objectFit: "contain", margin: "4px auto" }}
                />
              )}
              <span style={{ color: "#94A3B8", fontSize: "8px" }}>
                {tCmr("Data / Podpis i pieczęć", "Date / Signature & stamp")}
              </span>
            </div>
            <div
              style={{
                border: `1px solid ${theme.color}`,
                padding: "8px 10px",
                minHeight: "100px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <span style={{ fontWeight: 700, color: theme.color, fontSize: "8.2px" }}>
                23. {tCmr("Podpis i pieczęć przewoźnika", "Signature & stamp of carrier", "Frachtführer")}
              </span>
              {stampDataUrl && stampBox === "carrier" && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={stampDataUrl}
                  alt="Pieczątka przewoźnika"
                  style={{ maxHeight: "48px", maxWidth: "170px", objectFit: "contain", margin: "4px auto" }}
                />
              )}
              <span style={{ color: "#94A3B8", fontSize: "8px" }}>
                {tCmr("Data / Podpis i pieczęć", "Date / Signature & stamp")}
              </span>
            </div>
            <div
              style={{
                border: `1px solid ${theme.color}`,
                padding: "8px 10px",
                minHeight: "100px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <span style={{ fontWeight: 700, color: theme.color, fontSize: "8.2px" }}>
                24. {tCmr("Potwierdzenie odbioru", "Goods received", "Gut empfangen")}
              </span>
              <div
                style={{
                  fontSize: "8px",
                  color: "#475569",
                  lineHeight: 1.45,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <div>
                  {tCmr("Przyjazd", "Arrival")}: <strong>{arrivalTime.trim() || "____ : ____"}</strong>
                </div>
                <div>
                  {tCmr("Odjazd", "Departure")}:{" "}
                  <strong>{departureTime.trim() || "____ : ____"}</strong>
                </div>
              </div>
              <span style={{ color: "#94A3B8", fontSize: "8px" }}>
                {tCmr("Miejscowość / Data / Podpis i pieczęć", "Place / Date / Signature & stamp")}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            padding: "8px 32px",
            borderTop: "1px solid #E2E8F0",
            fontSize: "7.8px",
            color: "#64748B",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ maxWidth: "86%", lineHeight: 1.3 }}>
            {cmrLang === "en"
              ? "CMR Consignment Note compliant with Geneva Convention (19.05.1956) & IRU 2007 (Boxes 1-24). Carrier liability limited to 8.33 SDR/kg gross weight (Art. 23(3) CMR). Print 4 copies for international haulage."
              : "Wzór zgodny z Konwencją CMR (Genewa, 19.05.1956) oraz układem IRU 2007 (pola 1-24). Odpowiedzialność przewoźnika: maks. 8,33 SDR/kg wagi brutto (art. 23 ust. 3 CMR). W transporcie międzynarodowym zalecamy komplet 4 egzemplarzy."}
          </span>
          <span style={{ flexShrink: 0, fontWeight: 600 }}>
            {cmrLang === "en" ? "Page 1 of 1" : "Strona 1 z 1"}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 pt-4 pb-28 sm:px-6 lg:px-8 lg:pb-12">
      {/* Studio Header */}
      <header className="no-print mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Wróć"
            className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/14 bg-white text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A94D0E]">
              Transport międzynarodowy TSL · Pola 1-24
            </div>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              Generator CMR - List Przewozowy
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#626C7A]">
              <span className="font-semibold text-[#20252B] tabular-nums">{cmrNumber}</span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <SaveStatusIndicator status={saveStatus} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setStampModalOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/14 bg-white px-3 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] cursor-pointer"
          >
            <Stamp className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
            <span>{stampDataUrl ? "Zmień pieczątkę" : "Pieczątka PNG"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportBundlePDF}
            disabled={exporting !== null}
            className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B] transition-colors hover:border-[#20252B]/35 hover:bg-[#EFEBE3] disabled:opacity-55 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
            <span>{exporting === "bundle" ? "Składam 4 kopie..." : "Komplet 4 kopii"}</span>
          </button>
        </div>
      </header>

      {/* Compact Control Bar: Print Language, Copy Colors & Saved Routes */}
      <div className="no-print mb-5 space-y-3 rounded-2xl border border-[#20252B]/10 bg-white p-3.5 sm:px-4 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#20252B]/8 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#626C7A]">
              <Globe className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              Język druku:
            </span>
            {(
              [
                { id: "eu", label: "UE (PL / EN / DE)" },
                { id: "pl-en", label: "PL + EN" },
                { id: "pl", label: "Polski (PL)" },
                { id: "en", label: "English (EN)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={cmrLang === opt.id}
                onClick={() => setCmrLang(opt.id)}
                className={`inline-flex min-h-[36px] items-center rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  cmrLang === opt.id
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B] hover:border-[#E98636]/70 hover:bg-[#FDF1E5]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#626C7A]">
            Konwencja CMR Genewa 1956 · IRU 2007 · Limit 8,33 SDR/kg
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#626C7A]">
              Egzemplarz:
            </span>
            {(Object.keys(CMR_COPY_STYLES) as CmrCopyType[]).map((key) => {
              const item = CMR_COPY_STYLES[key];
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={copyType === key}
                  onClick={() => setCopyType(key)}
                  className={`inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    copyType === key
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B] hover:border-[#20252B]/30"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/40"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#626C7A]">Trasa:</span>
            {savedRoutes.map((rt) => (
              <button
                key={rt.id}
                type="button"
                onClick={() => {
                  setDeliveryPlace(rt.dest);
                  setConsignee(rt.consignee);
                }}
                title="Wczytaj zapisaną trasę"
                className="inline-flex min-h-[32px] items-center rounded-lg border border-[#E98636]/45 bg-[#FDF1E5] px-2.5 text-[11px] font-semibold text-[#A94D0E] hover:bg-[#fae4cd] cursor-pointer"
              >
                {rt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleSaveCurrentRoute}
              title="Zapisz bieżącego odbiorcę i miejsce dostawy jako szablon trasy"
              className="inline-flex min-h-[32px] items-center rounded-lg border border-dashed border-[#20252B]/25 px-2.5 text-[11px] font-semibold text-[#4E5866] hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer"
            >
              + Zapisz trasę
            </button>
            {[
              {
                label: "PL → DE",
                dest: "10115 Berlin, NIEMCY",
                consignee: "EURO LOGISTICS GMBH\nIndustriestrasse 44, 10115 Berlin, NIEMCY",
              },
              {
                label: "PL → NL",
                dest: "3011 Rotterdam, HOLANDIA",
                consignee: "DUTCH PORT CARGO B.V.\nMaasvlakte 12, 3011 Rotterdam, HOLANDIA",
              },
              {
                label: "PL → PL",
                dest: "50-001 Wrocław, POLSKA",
                consignee: "CENTRUM DYSTRYBUCJI SP. Z O.O.\nul. Magazynowa 5, 50-001 Wrocław, POLSKA",
              },
            ].map((route) => (
              <button
                key={route.label}
                type="button"
                onClick={() => {
                  setDeliveryPlace(route.dest);
                  setConsignee(route.consignee);
                }}
                className="inline-flex min-h-[32px] items-center rounded-lg border border-[#20252B]/12 bg-[#F6F3EE] px-2.5 text-[11px] font-semibold text-[#20252B] hover:border-[#E98636] hover:bg-[#FDF1E5] cursor-pointer"
              >
                {route.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Editor + Sticky Drafting-Board Preview */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Form Column */}
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobileView === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          <DemoModeBar
            isDemoMode={isDemoMode}
            onLoadDemo={handleLoadCmrDemo}
            onStartOwnDocument={() => handleClearCmrForm(true)}
            onClearExample={() => handleClearCmrForm(false)}
            validation={cmrValidation}
            showValidationErrors={showValidationErrors}
            onJumpToIssue={(issue) => {
              if (issue.stepKey) handleSelectStep(issue.stepKey);
            }}
            documentLabel="listu przewozowego CMR"
          />

          <OfferStepHeader
            steps={cmrSteps}
            openSections={openSections}
            activeKey={activeStepKey}
            onSelectStep={handleSelectStep}
            overrideProgressPercent={
              isDemoMode ? 0 : cmrValidation.progressPercent
            }
            missingSummary={
              isDemoMode
                ? "Tryb DEMO - kliknij Rozpocznij własny dokument"
                : !cmrValidation.isValid
                  ? `Brakuje: ${cmrValidation.issues.map((i) => i.label).join(", ")}`
                  : "Wszystkie wymagane pola uzupełnione"
            }
            onExpandAll={expandAll}
            onCollapseAll={collapseAll}
            ariaLabel="Etapy przygotowania listu CMR"
          />

          {/* Step 1: Parties & Document */}
          {renderSectionCard(
            cmrSteps[0],
            "Numer listu, miejsce wystawienia, nadawca (pole 1) oraz odbiorca (pole 2)",
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="cmr-number" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  Numer CMR
                </label>
                <input
                  id="cmr-number"
                  type="text"
                  value={cmrNumber}
                  onChange={(e) => setCmrNumber(e.target.value)}
                  className={`${STUDIO_INPUT_CLS} font-semibold tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="cmr-established" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  21. Wystawiono w (miejsce i data)
                </label>
                <input
                  id="cmr-established"
                  type="text"
                  value={establishedIn}
                  onChange={(e) => setEstablishedIn(e.target.value)}
                  className={STUDIO_INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="cmr-sender" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  1. Nadawca (Sender)
                </label>
                <textarea
                  id="cmr-sender"
                  rows={4}
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                />
              </div>
              <div>
                <label htmlFor="cmr-consignee" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  2. Odbiorca (Consignee)
                </label>
                <textarea
                  id="cmr-consignee"
                  rows={4}
                  value={consignee}
                  onChange={(e) => setConsignee(e.target.value)}
                  className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                />
              </div>
            </div>
          )}

          {/* Step 2: Route & Carrier */}
          {renderSectionCard(
            cmrSteps[1],
            "Miejsce przeznaczenia, załadunek, przewoźnik (pole 16), numery rejestracyjne i dokumenty",
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="cmr-delivery" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  3. Miejsce przeznaczenia
                </label>
                <input
                  id="cmr-delivery"
                  type="text"
                  value={deliveryPlace}
                  onChange={(e) => setDeliveryPlace(e.target.value)}
                  className={STUDIO_INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="cmr-loading" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  4. Miejsce i data załadowania
                </label>
                <div className="flex gap-2">
                  <input
                    id="cmr-loading"
                    type="text"
                    value={loadingPlaceDate}
                    onChange={(e) => setLoadingPlaceDate(e.target.value)}
                    className={STUDIO_INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={loadingTime}
                    onChange={(e) => setLoadingTime(e.target.value)}
                    placeholder="Godz."
                    aria-label="Godzina załadunku (opcjonalnie)"
                    title="Godzina załadunku (opcjonalnie)"
                    className={`${STUDIO_INPUT_CLS} w-24 shrink-0 tabular-nums`}
                  />
                </div>
              </div>
              <div className="sm:col-span-2 grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label htmlFor="cmr-carrier" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    16. Przewoźnik (Carrier)
                  </label>
                  <textarea
                    id="cmr-carrier"
                    rows={3}
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                  />
                </div>
                <div className="sm:col-span-5 grid grid-cols-2 sm:grid-cols-1 gap-2.5">
                  <div>
                    <label htmlFor="cmr-tractor" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                      Nr rej. ciągnika
                    </label>
                    <input
                      id="cmr-tractor"
                      type="text"
                      value={tractorPlate}
                      onChange={(e) => setTractorPlate(e.target.value)}
                      className={`${STUDIO_INPUT_CLS} font-mono`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cmr-trailer" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                      Nr rej. naczepy
                    </label>
                    <input
                      id="cmr-trailer"
                      type="text"
                      value={trailerPlate}
                      onChange={(e) => setTrailerPlate(e.target.value)}
                      className={`${STUDIO_INPUT_CLS} font-mono`}
                    />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="cmr-docs" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  5. Załączone dokumenty
                </label>
                <input
                  id="cmr-docs"
                  type="text"
                  value={attachedDocs}
                  onChange={(e) => setAttachedDocs(e.target.value)}
                  className={STUDIO_INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="cmr-payment" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  14. Postanowienia odnośnie przewoźnego
                </label>
                <select
                  id="cmr-payment"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className={STUDIO_INPUT_CLS}
                >
                  <option value="Przewoźne opłacone (Franco)">Przewoźne opłacone (Franco)</option>
                  <option value="Przewoźne nieopłacone (Do zapłaty przy odbiorze)">
                    Przewoźne nieopłacone (Non-franco / Do zapłaty)
                  </option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="cmr-successive" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  17. Kolejni przewoźnicy (opcjonalnie)
                </label>
                <input
                  id="cmr-successive"
                  type="text"
                  value={successiveCarriers}
                  onChange={(e) => setSuccessiveCarriers(e.target.value)}
                  placeholder="Nazwa i adres kolejnego przewoźnika..."
                  className={STUDIO_INPUT_CLS}
                />
              </div>
            </div>
          )}

          {/* Step 3: Cargo Rows, LDM Calculator & ADR */}
          {renderSectionCard(
            cmrSteps[2],
            "Pozycje ładunku (pola 6-12), kalkulator palet EUR / LDM oraz towary niebezpieczne ADR",
            <div className="space-y-3.5">
              {/* Live EUR-pallet & LDM calculator strip */}
              <div
                data-testid="cmr-ldm-strip"
                className={`rounded-xl border p-3 text-xs ${
                  loadMetrics.palletOverload || loadMetrics.weightOverload
                    ? "border-[#9A2C22]/35 bg-[#FDF1F0]"
                    : "border-[#20252B]/10 bg-[#FAF8F4]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold text-[#4E5866] tabular-nums">
                    <span>
                      Palety EUR: <strong className="text-[#20252B]">{loadMetrics.eurPallets}</strong> / 33
                    </span>
                    <span>
                      LDM: <strong className="text-[#A94D0E]">{loadMetrics.ldm.toFixed(1)}</strong> /{" "}
                      {loadMetrics.maxLdm} m
                    </span>
                    <span>
                      Masa:{" "}
                      <strong className="text-[#20252B]">
                        {loadMetrics.totalWeightKg.toLocaleString("pl-PL")}
                      </strong>{" "}
                      / 24 000 kg
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#626C7A] tabular-nums">
                    Zapełnienie: {Math.min(100, loadMetrics.ldmFillPercent)}%
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEBE3]"
                >
                  <div
                    className={`h-full w-full origin-left transition-transform duration-300 ease-out ${
                      loadMetrics.palletOverload || loadMetrics.weightOverload
                        ? "bg-[#9A2C22]"
                        : loadMetrics.ldmFillPercent >= 85
                          ? "bg-[#E98636]"
                          : "bg-[#1F4E4A]"
                    }`}
                    style={{
                      transform: `scaleX(${Math.min(1, Math.max(0.02, loadMetrics.ldmFillPercent / 100))})`,
                    }}
                  />
                </div>
                {(loadMetrics.palletOverload || loadMetrics.weightOverload) && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#9A2C22]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {loadMetrics.palletOverload && (
                      <span>Przekroczono 33 palety EUR / 13.6 LDM dla standardowej naczepy!</span>
                    )}
                    {loadMetrics.weightOverload && (
                      <span>Przekroczono 24 000 kg DMC ładunku!</span>
                    )}
                  </div>
                )}

                {stampDataUrl && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/10 pt-2 text-[11px]">
                    <span className="font-semibold text-[#4E5866]">Pieczątka PNG w polu:</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStampBox("sender")}
                        className={`rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                          stampBox === "sender"
                            ? "bg-[#20252B] text-white"
                            : "border border-[#20252B]/14 bg-white text-[#4E5866]"
                        }`}
                      >
                        22. Nadawca
                      </button>
                      <button
                        type="button"
                        onClick={() => setStampBox("carrier")}
                        className={`rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                          stampBox === "carrier"
                            ? "bg-[#20252B] text-white"
                            : "border border-[#20252B]/14 bg-white text-[#4E5866]"
                        }`}
                      >
                        23. Przewoźnik
                      </button>
                      <button
                        type="button"
                        onClick={() => setStampDataUrl(null)}
                        className="ml-1 font-semibold text-[#9A2C22] hover:underline cursor-pointer"
                      >
                        Usuń
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#4E5866] tabular-nums">
                  Łącznie: <strong className="text-[#20252B]">{cargoRows.length} poz.</strong> ·{" "}
                  <strong className="text-[#20252B]">{totalWeight.toLocaleString("pl-PL")} kg</strong> ·{" "}
                  <strong className="text-[#20252B]">{totalVolume.toFixed(1)} m³</strong>
                </p>
                <button
                  type="button"
                  onClick={addCargoRow}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                  <span>Dodaj pozycję</span>
                </button>
              </div>

              {cargoRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#20252B]/20 bg-[#FAF8F4] px-4 py-6 text-center">
                  <p className="text-xs font-semibold text-[#20252B]">
                    Brak pozycji ładunku w liście CMR
                  </p>
                  <p className="mt-1 text-[11px] text-[#626C7A]">
                    Dodaj co najmniej jedną pozycję, aby uzupełnić pola 6-12 i obliczyć LDM.
                  </p>
                  <button
                    type="button"
                    onClick={addCargoRow}
                    className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                    <span>Dodaj pierwszą pozycję</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {cargoRows.map((row, idx) => (
                    <div
                      key={row.id}
                      className="rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#4E5866] tabular-nums">
                          Pozycja {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveCargoRow(row.id, -1)}
                            disabled={idx === 0}
                            aria-label={`Przesuń pozycję ${idx + 1} w górę`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveCargoRow(row.id, 1)}
                            disabled={idx === cargoRows.length - 1}
                            aria-label={`Przesuń pozycję ${idx + 1} w dół`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateCargoRow(row.id)}
                            aria-label={`Duplikuj pozycję ${idx + 1}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#A94D0E] cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCargo(row.id)}
                            aria-label={`Usuń pozycję ładunku ${idx + 1}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#626C7A] hover:border-[#9A2C22]/40 hover:text-[#9A2C22] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
                        <div className="col-span-1 sm:col-span-3">
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                            6. Cechy i numery
                          </label>
                          <input
                            type="text"
                            value={row.marks}
                            onChange={(e) => updateCargo(row.id, { marks: e.target.value })}
                            placeholder="PAL-01..12"
                            className={STUDIO_COMPACT_INPUT_CLS}
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                            7. Ilość
                          </label>
                          <input
                            type="text"
                            value={row.packages}
                            onChange={(e) => updateCargo(row.id, { packages: e.target.value })}
                            placeholder="12 szt."
                            className={STUDIO_COMPACT_INPUT_CLS}
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-4">
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                            8. Sposób opakowania
                          </label>
                          <input
                            type="text"
                            value={row.packing}
                            onChange={(e) => updateCargo(row.id, { packing: e.target.value })}
                            placeholder="Europalety EPAL"
                            className={STUDIO_COMPACT_INPUT_CLS}
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-3">
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                            10. Nr stat. / HS
                          </label>
                          <input
                            type="text"
                            value={row.statNumber}
                            onChange={(e) => updateCargo(row.id, { statNumber: e.target.value })}
                            placeholder="8479.89"
                            className={`${STUDIO_COMPACT_INPUT_CLS} font-mono`}
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-7">
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                            9. Rodzaj towaru
                          </label>
                          <input
                            type="text"
                            value={row.nature}
                            onChange={(e) => updateCargo(row.id, { nature: e.target.value })}
                            placeholder="Opis towaru..."
                            className={STUDIO_COMPACT_INPUT_CLS}
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-3">
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                            11. Waga brutto (kg)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={row.weightKg}
                            onChange={(e) =>
                              updateCargo(row.id, { weightKg: parseFloat(e.target.value) || 0 })
                            }
                            className={`${STUDIO_COMPACT_INPUT_CLS} font-bold tabular-nums`}
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                          <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                            12. Obj. (m³)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.1"
                            value={row.volumeM3}
                            onChange={(e) =>
                              updateCargo(row.id, { volumeM3: parseFloat(e.target.value) || 0 })
                            }
                            className={`${STUDIO_COMPACT_INPUT_CLS} tabular-nums`}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* ADR Dangerous Goods Toggle (Art. 6(1)(f) CMR & EU ADR 5.4.1) */}
              <div className="rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] p-3">
                <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
                  <span className="inline-flex items-center gap-1.5">
                    <Flame
                      className={`h-3.5 w-3.5 ${adrEnabled ? "text-[#A94D0E]" : "text-[#626C7A]"}`}
                      aria-hidden="true"
                    />
                    Ładunek niebezpieczny ADR (Art. 6(1)(f) CMR · ADR 5.4.1)
                  </span>
                  <input
                    type="checkbox"
                    checked={adrEnabled}
                    onChange={(e) => setAdrEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#E98636] rounded"
                  />
                </label>
                {adrEnabled && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div>
                      <label className="mb-0.5 block text-[10px] font-semibold text-[#A94D0E]">
                        Nr UN
                      </label>
                      <input
                        type="text"
                        value={adrUnNumber}
                        onChange={(e) => setAdrUnNumber(e.target.value)}
                        placeholder="UN 1203"
                        className={`${STUDIO_COMPACT_INPUT_CLS} border-[#E98636]/55 font-mono`}
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-semibold text-[#A94D0E]">
                        Klasa ADR
                      </label>
                      <input
                        type="text"
                        value={adrClass}
                        onChange={(e) => setAdrClass(e.target.value)}
                        placeholder="np. 3"
                        className={`${STUDIO_COMPACT_INPUT_CLS} border-[#E98636]/55`}
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                        Grupa pak.
                      </label>
                      <input
                        type="text"
                        value={adrPackingGroup}
                        onChange={(e) => setAdrPackingGroup(e.target.value)}
                        placeholder="I / II / III"
                        className={STUDIO_COMPACT_INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-semibold text-[#626C7A]">
                        Kod tunelu
                      </label>
                      <input
                        type="text"
                        value={adrTunnelCode}
                        onChange={(e) => setAdrTunnelCode(e.target.value)}
                        placeholder="(D/E)"
                        className={`${STUDIO_COMPACT_INPUT_CLS} font-mono`}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 4: Terms, Compliance & Signatures */}
          {renderSectionCard(
            cmrSteps[3],
            "Instrukcje (pole 13), pobranie (15), zastrzeżenia (18), postanowienia (19-20), czasy (24) i kontrola zgodności",
            <div className="space-y-4">
              {/* Compact Compliance Card */}
              <div
                className={`rounded-xl border p-3.5 text-xs ${
                  warningCount === 0
                    ? "border-[#1F4E4A]/18 bg-[#DCE8E6]/45 text-[#1F4E4A]"
                    : "border-[#E98636]/45 bg-[#FDF1E5] text-[#A94D0E]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#20252B]">
                    Kontrola zgodności CMR (Genewa 1956 · IRU 2007)
                  </span>
                  {warningCount === 0 ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#1F4E4A]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Kompletny (art. 6)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-[#A94D0E]">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {warningCount} do uzupełnienia
                    </span>
                  )}
                </div>
                {cmrIssues.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[11px] text-[#4E5866]">
                    {cmrIssues.map((iss, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        {iss.level === "warning" ? (
                          <AlertTriangle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A94D0E]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Info
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#626C7A]"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          <strong className="text-[#20252B]">{iss.box}:</strong> {iss.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="cmr-instructions" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    13. Instrukcje nadawcy
                  </label>
                  <input
                    id="cmr-instructions"
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="cmr-cod" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    15. Zapłata / Pobranie (COD)
                  </label>
                  <input
                    id="cmr-cod"
                    type="text"
                    value={cashOnDelivery}
                    onChange={(e) => setCashOnDelivery(e.target.value)}
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="cmr-reservations" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    18. Zastrzeżenia przewoźnika (Art. 8)
                  </label>
                  <input
                    id="cmr-reservations"
                    type="text"
                    value={reservations}
                    onChange={(e) => setReservations(e.target.value)}
                    placeholder="Puste = linia do ręcznego wpisu..."
                    className={STUDIO_INPUT_CLS}
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[
                      {
                        label: "Nieobecny przy załadunku",
                        text: "Kierowca nieobecny przy załadunku - brak możliwości sprawdzenia ilości (Art. 8 CMR)",
                      },
                      { label: "Brak zastrzeżeń", text: "Brak zastrzeżeń / No reservations" },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setReservations(p.text)}
                        className="rounded-lg border border-[#20252B]/12 bg-[#FAF8F4] px-2 py-1 text-[10.5px] font-semibold text-[#4E5866] hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="cmr-special" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    19. Postanowienia specjalne
                  </label>
                  <input
                    id="cmr-special"
                    type="text"
                    value={specialAgreements}
                    onChange={(e) => setSpecialAgreements(e.target.value)}
                    placeholder="np. Temperatura +2°C..+6°C, plomba celna nr..."
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="cmr-pay-sender" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    20. Do zapłacenia przez - Nadawca
                  </label>
                  <input
                    id="cmr-pay-sender"
                    type="text"
                    value={toBePaidBySender}
                    onChange={(e) => setToBePaidBySender(e.target.value)}
                    placeholder="np. Przewoźne, opłaty celne"
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="cmr-pay-consignee" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    20. Do zapłacenia przez - Odbiorca
                  </label>
                  <input
                    id="cmr-pay-consignee"
                    type="text"
                    value={toBePaidByConsignee}
                    onChange={(e) => setToBePaidByConsignee(e.target.value)}
                    placeholder="np. Brak / dopłata postoju"
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="cmr-arrival" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    24. Godzina przyjazdu (opcjonalnie)
                  </label>
                  <input
                    id="cmr-arrival"
                    type="text"
                    value={arrivalTime}
                    onChange={(e) => setArrivalTime(e.target.value)}
                    placeholder="np. 08:30 (puste = linia do wpisu)"
                    className={`${STUDIO_INPUT_CLS} tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="cmr-departure" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    24. Godzina odjazdu (opcjonalnie)
                  </label>
                  <input
                    id="cmr-departure"
                    type="text"
                    value={departureTime}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    placeholder="np. 10:15 (puste = linia do wpisu)"
                    className={`${STUDIO_INPUT_CLS} tabular-nums`}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Live Drafting-Board Preview */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar lg:pr-1.5 ${
            mobileView === "edit" ? "hidden lg:block" : "block"
          }`}
        >
          <DocumentPreviewPanel
            title={cmrNumber.trim() ? `List CMR ${cmrNumber.trim()}` : "List przewozowy CMR"}
            subtitle={`${CMR_COPY_STYLES[copyType].label} - Podgląd A4 (210 × 297 mm)`}
            metrics={[
              {
                label: "Palety EUR",
                value: `${loadMetrics.eurPallets} / 33`,
              },
              {
                label: "LDM",
                value: `${loadMetrics.ldm.toFixed(1)} / ${loadMetrics.maxLdm} m`,
              },
              {
                label: "Masa brutto",
                value: `${totalWeight.toLocaleString("pl-PL")} kg`,
                highlight: !loadMetrics.palletOverload && !loadMetrics.weightOverload,
              },
            ]}
            onExpand={() => setFullscreenOpen(true)}
            expandLabel="Powiększ A4"
          >
            <ScaledA4Preview>{renderCmrSheet(copyType)}</ScaledA4Preview>
          </DocumentPreviewPanel>
        </div>
      </div>

      {/* Prominent Mini AI Reply Assistant (sees live CMR details) */}
      <DocumentAiReplyAssistant
        docType="cmr"
        documentContext={{
          docTitle: `List przewozowy CMR (${CMR_COPY_STYLES[copyType].shortLabel})`,
          docNumber: cmrNumber || "-",
          sellerName: sender.split("\n")[0]?.trim() || "",
          buyerName: consignee.split("\n")[0]?.trim() || "",
          issueDate: establishedIn || "",
          dueDateOrValidity: `${loadingPlaceDate}${deliveryPlace ? ` -> ${deliveryPlace}` : ""}`,
          currency: "PLN",
          totalNetLabel: `${loadMetrics.eurPallets} palet EUR · ${loadMetrics.ldm.toFixed(1).replace(".", ",")} LDM`,
          totalVatLabel: "",
          totalGrossLabel: `${totalWeight.toLocaleString("pl-PL")} kg brutto`,
          vatExempt: false,
          paymentMethod: paymentTerms || "",
          items: cargoRows.slice(0, 6).map((row) => ({
            name: `${row.nature || "Ładunek"}${row.packing ? ` (${row.packing})` : ""}`,
            qty: row.packages || "-",
            totalLabel: `${row.weightKg.toLocaleString("pl-PL")} kg`,
          })),
          notes: [
            carrier ? `Przewoźnik: ${carrier.split("\n")[0]}` : "",
            tractorPlate ? `Pojazd: ${tractorPlate}${trailerPlate ? ` / ${trailerPlate}` : ""}` : "",
            instructions || "",
          ]
            .filter(Boolean)
            .join(" | "),
        }}
      />

      {/* Desktop Sticky Action Bar */}
      <DocumentActionBar
        totalLabel="Masa brutto"
        totalValue={`${totalWeight.toLocaleString("pl-PL")} kg`}
        saveStatus={saveStatus}
        savedJustNow={savedProfile}
        onSave={saveProfile}
        onPreview={() => setFullscreenOpen(true)}
        onPrint={() => window.print()}
        onDownloadPdf={handleExportPDF}
        exporting={exporting === "bundle" ? "pdf" : exporting}
        moreItems={moreActionItems}
        primaryLabel="Pobierz PDF A4"
      />

      {/* Mobile Thumb-Zone Bottom Bar */}
      <MobileGeneratorBar
        activeMode={mobileView === "edit" ? "form" : "preview"}
        onSelectForm={() => setMobileView("edit")}
        onSelectPreview={() => setMobileView("preview")}
        onDownloadPdf={handleExportPDF}
        downloading={exporting !== null}
        totalLabel={`${totalWeight.toLocaleString("pl-PL")} kg`}
      />

      {/* Fullscreen A4 Preview Modal */}
      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pełny podgląd listu CMR ${cmrNumber}`}
          className="no-print fixed inset-0 z-50 flex flex-col bg-[#20252B]/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullscreenOpen(false);
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#20252B] px-4 py-3 text-white">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <span className="truncate text-sm font-bold">CMR {cmrNumber}</span>
              <div className="flex flex-wrap items-center gap-1">
                {(Object.keys(CMR_COPY_STYLES) as CmrCopyType[]).map((key) => {
                  const item = CMR_COPY_STYLES[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCopyType(key)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        copyType === key
                          ? "bg-white text-[#20252B]"
                          : "bg-white/10 text-white/85 hover:bg-white/20"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportPDF}
                disabled={exporting !== null}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#E98636] px-3 text-xs font-bold text-[#20252B] hover:bg-[#f0954b] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pobierz PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="Zamknij podgląd A4"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 overflow-auto p-4 sm:p-8"
            onClick={(e) => {
              if (e.target === e.currentTarget) setFullscreenOpen(false);
            }}
          >
            <div className="mx-auto max-w-[820px] rounded-xl bg-[#ECE7DF] p-3 sm:p-5 shadow-2xl">
              <ScaledA4Preview>{renderCmrSheet(copyType)}</ScaledA4Preview>
            </div>
          </div>
        </div>
      )}

      {/* Hidden 1:1 Sheets for Single & 4-Copy Bundle Export */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        {renderCmrSheet(copyType, exportRef)}
        {renderCmrSheet("red", redRef)}
        {renderCmrSheet("blue", blueRef)}
        {renderCmrSheet("green", greenRef)}
        {renderCmrSheet("black", blackRef)}
      </div>

      <StampCreatorModal
        open={stampModalOpen}
        onClose={() => setStampModalOpen(false)}
        onApply={(pngDataUrl) => setStampDataUrl(pngDataUrl)}
        initialCompany={sender.split("\n")[0] || ""}
        initialAddress={sender.split("\n")[1] || ""}
        initialNip={sender.split("\n")[2] || ""}
      />

      <DemoExportGuardModal
        open={demoGuardAction !== null}
        actionLabel={
          demoGuardAction === "bundle"
            ? "4 kopie CMR PDF"
            : demoGuardAction === "jpg"
              ? "JPG A4"
              : "PDF A4"
        }
        onClose={() => setDemoGuardAction(null)}
        onStartOwnDocument={() => handleClearCmrForm(true)}
        onConfirmDemoExport={() => {
          if (demoGuardAction === "bundle") void executeExportBundlePDF();
          else if (demoGuardAction === "jpg") void executeExportJPG();
          else void executeExportPDF();
        }}
      />

      <SaveToast
        message={saveError || (savedProfile ? "Profil CMR zapisany lokalnie w Moim Biurku" : null)}
        variant={saveError ? "error" : "success"}
        actionLabel={saveError ? undefined : "Otwórz Biurko"}
        onAction={saveError ? undefined : () => router.push("/#moje-biurko")}
        onDismiss={() => {
          setSavedProfile(false);
          setSaveError(null);
        }}
      />
    </div>
  );
}
