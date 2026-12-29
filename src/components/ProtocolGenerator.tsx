"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Info,
  Plus,
  ShieldCheck,
  Stamp,
  Trash2,
  X,
} from "lucide-react";
import { SaveToast } from "@/components/SaveToast";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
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
  buildDemoProtocolPayload,
  buildEmptyProtocolPayload,
  detectDemoDataMarkers,
  evaluateGeneratorValidation,
  focusValidationField,
} from "@/lib/demoMode";
import {
  DocumentSaveStatus,
  DocumentStepState,
  getAdjacentStepKey,
} from "@/lib/documentStudio";
import { computeProtocolStepStates } from "@/lib/phase10Studio";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { safeSetLocalStorageItem } from "@/lib/localStorageHealth";
import { useDebouncedSave } from "@/lib/useDebouncedSave";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";

const StampCreatorModal = dynamic(
  () => import("@/components/StampCreatorModal").then((m) => m.StampCreatorModal),
  { ssr: false }
);

interface ProtocolPhoto {
  id: string;
  dataUrl: string;
  caption: string;
}

interface ProtocolCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

const DEFAULT_PROTOCOL_CHECKLIST: ProtocolCheckItem[] = [
  { id: "chk_1", label: "Zgodność wymiarów i materiałów z umową / projektem", checked: true },
  { id: "chk_2", label: "Powierzchnie oczyszczone, bez uszkodzeń i zarysowań", checked: true },
  { id: "chk_3", label: "Próba szczelności / uruchomienie instalacji pod obciążeniem", checked: true },
  { id: "chk_4", label: "Uprzątnięcie terenu robót i wywóz odpadów", checked: true },
];

interface ProtocolGeneratorProps {
  onBack: () => void;
}

const PROTOCOL_DRAFT_KEY = "calcupdf_protocol_draft_v1";

type ProtocolType = "koncowy" | "czesciowy" | "pogwarancyjny";

const PROTOCOL_TYPE_META: Record<
  ProtocolType,
  { label: string; docTitle: string; kicker: string; legalBasis: string }
> = {
  koncowy: {
    label: "Odbiór końcowy (art. 647 KC)",
    docTitle: "PROTOKÓŁ ODBIORU KOŃCOWEGO PRAC",
    kicker: "ODBIÓR KOŃCOWY ROBÓT I USŁUG · ART. 647 KC",
    legalBasis: "podstawę do wystawienia faktury końcowej i końcowego rozliczenia umowy",
  },
  czesciowy: {
    label: "Odbiór częściowy / etapowy (art. 654 KC)",
    docTitle: "PROTOKÓŁ ODBIORU CZĘŚCIOWEGO PRAC",
    kicker: "ODBIÓR ETAPOWY ROBÓT · ART. 654 KC",
    legalBasis: "podstawę do rozliczenia odebranego etapu prac (faktura częściowa)",
  },
  pogwarancyjny: {
    label: "Odbiór po usunięciu usterek / pogwarancyjny",
    docTitle: "PROTOKÓŁ ODBIORU POGWARANCYJNEGO",
    kicker: "POTWIERDZENIE USUNIĘCIA USTEREK · RĘKOJMIA / GWARANCJA",
    legalBasis: "potwierdzenie należytego usunięcia zgłoszonych usterek",
  },
};

const DEFAULT_OPEN_SECTIONS: Record<DocumentStepState["key"], boolean> = {
  s1: true,
  s2: true,
  s3: true,
  s4: false,
  s5: false,
};

const STUDIO_INPUT_CLS =
  "w-full min-w-0 rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-sm text-[#20252B] placeholder:text-[#626C7A]/75 transition-colors focus:border-[#E98636] focus:outline-none focus:ring-2 focus:ring-[#E98636]/20";

export function ProtocolGenerator({ onBack }: ProtocolGeneratorProps) {
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [demoGuardAction, setDemoGuardAction] = useState<null | "pdf" | "jpg">(null);
  const [protocolType, setProtocolType] = useState<ProtocolType>("koncowy");
  const [protocolNo, setProtocolNo] = useState(() => {
    const now = new Date();
    return `PO/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/001`;
  });
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [contractRef, setContractRef] = useState("");
  const [contractor, setContractor] = useState("");
  const [client, setClient] = useState("");
  const [scope, setScope] = useState("");
  const [status, setStatus] = useState("Bez zastrzeżeń i usterek");
  const [defectDeadline, setDefectDeadline] = useState("");
  const [remarks, setRemarks] = useState("");
  const [warrantyMonths, setWarrantyMonths] = useState("24 miesiące");
  const [settlementAmount, setSettlementAmount] = useState("");
  const [handoverKeys, setHandoverKeys] = useState(false);
  const [handoverDocs, setHandoverDocs] = useState(true);
  const [handoverWarrantyCard, setHandoverWarrantyCard] = useState(true);

  const router = useRouter();
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [openSections, setOpenSections] = useState<Record<DocumentStepState["key"], boolean>>(
    DEFAULT_OPEN_SECTIONS
  );
  const [activeStepKey, setActiveStepKey] = useState<DocumentStepState["key"]>("s1");
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [lastSavedSig, setLastSavedSig] = useState<string | null>(null);
  const [photos, setPhotos] = useState<ProtocolPhoto[]>([]);
  const [checklist, setChecklist] = useState<ProtocolCheckItem[]>(DEFAULT_PROTOCOL_CHECKLIST);
  const [newCheckLabel, setNewCheckLabel] = useState("");
  const [stampDataUrl, setStampDataUrl] = useState<string | null>(null);
  const [stampModalOpen, setStampModalOpen] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Partial<Record<DocumentStepState["key"], HTMLElement | null>>>({});

  const currentSig = JSON.stringify({
    protocolType,
    protocolNo,
    date,
    location,
    contractRef,
    contractor,
    client,
    scope,
    status,
    defectDeadline,
    remarks,
    warrantyMonths,
    settlementAmount,
    handoverKeys,
    handoverDocs,
    handoverWarrantyCard,
  });
  const isDirty = lastSavedSig !== null && currentSig !== lastSavedSig;
  useUnsavedGuard(isDirty);

  const saveStatus: DocumentSaveStatus = saveError
    ? "error"
    : isDirty
      ? "dirty"
      : savedNotice || hasSavedDraft
        ? "saved"
        : "idle";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = new Date().toISOString().slice(0, 10);
      setDate(today);
      let loadedSig = JSON.stringify({
        protocolType,
        protocolNo,
        date: today,
        location,
        contractRef,
        contractor,
        client,
        scope,
        status,
        defectDeadline,
        remarks,
        warrantyMonths,
        settlementAmount,
        handoverKeys,
        handoverDocs,
        handoverWarrantyCard,
      });
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("draft") === "1") {
          const raw = localStorage.getItem(PROTOCOL_DRAFT_KEY);
          if (raw) {
            setHasSavedDraft(true);
            const p = JSON.parse(raw);
            if (
              p.protocolType === "koncowy" ||
              p.protocolType === "czesciowy" ||
              p.protocolType === "pogwarancyjny"
            ) {
              setProtocolType(p.protocolType);
            }
            if (p.protocolNo) setProtocolNo(p.protocolNo);
            if (p.date) setDate(p.date);
            if (p.location) setLocation(p.location);
            if (p.contractRef) setContractRef(p.contractRef);
            if (p.contractor) setContractor(p.contractor);
            if (p.client) setClient(p.client);
            if (p.scope) setScope(p.scope);
            if (p.status) setStatus(p.status);
            if (typeof p.defectDeadline === "string") setDefectDeadline(p.defectDeadline);
            if (p.remarks) setRemarks(p.remarks);
            if (p.warrantyMonths) setWarrantyMonths(p.warrantyMonths);
            if (typeof p.settlementAmount === "string") setSettlementAmount(p.settlementAmount);
            if (typeof p.handoverKeys === "boolean") setHandoverKeys(p.handoverKeys);
            if (typeof p.handoverDocs === "boolean") setHandoverDocs(p.handoverDocs);
            if (typeof p.handoverWarrantyCard === "boolean") {
              setHandoverWarrantyCard(p.handoverWarrantyCard);
            }
            loadedSig = JSON.stringify({
              protocolType: p.protocolType ?? protocolType,
              protocolNo: p.protocolNo ?? protocolNo,
              date: p.date ?? today,
              location: p.location ?? location,
              contractRef: p.contractRef ?? contractRef,
              contractor: p.contractor ?? contractor,
              client: p.client ?? client,
              scope: p.scope ?? scope,
              status: p.status ?? status,
              defectDeadline:
                typeof p.defectDeadline === "string" ? p.defectDeadline : defectDeadline,
              remarks: p.remarks ?? remarks,
              warrantyMonths: p.warrantyMonths ?? warrantyMonths,
              settlementAmount:
                typeof p.settlementAmount === "string" ? p.settlementAmount : settlementAmount,
              handoverKeys: typeof p.handoverKeys === "boolean" ? p.handoverKeys : handoverKeys,
              handoverDocs: typeof p.handoverDocs === "boolean" ? p.handoverDocs : handoverDocs,
              handoverWarrantyCard:
                typeof p.handoverWarrantyCard === "boolean"
                  ? p.handoverWarrantyCard
                  : handoverWarrantyCard,
            });
          }
        }
      } catch {
        /* ignore */
      }
      setLastSavedSig(loadedSig);
    }, 0);
    return () => window.clearTimeout(timer);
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

  const persistDraft = (): boolean => {
    const res = safeSetLocalStorageItem(PROTOCOL_DRAFT_KEY, currentSig);
    if (res.ok) {
      setSaveError(null);
      setHasSavedDraft(true);
      setLastSavedSig(currentSig);
      return true;
    }
    setSaveError(
      res.quotaExceeded
        ? "Brak miejsca w przeglądarce - wyczyść stare szkice w Moim Biurku → Dostosuj."
        : "Nie udało się zapisać protokołu w przeglądarce."
    );
    return false;
  };

  useDebouncedSave(isDirty, currentSig, persistDraft, 550);

  const handleSaveToDesk = () => {
    if (persistDraft()) {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3800);
    }
  };

  const protocolValidation = evaluateGeneratorValidation([
    {
      fieldId: "proto-no",
      stepKey: "s1",
      label: "Numer protokołu",
      valid: protocolNo.trim().length > 0,
      message: "Podaj numer protokołu odbioru.",
    },
    {
      fieldId: "proto-location",
      stepKey: "s1",
      label: "Miejsce realizacji",
      valid: location.trim().length > 0,
      message: "Wpisz adres lub miejsce wykonania prac.",
    },
    {
      fieldId: "proto-no",
      stepKey: "s1",
      label: "Wykonawca i Zamawiający",
      valid: Boolean(contractor.trim() && client.trim()),
      message: "Podaj dane Wykonawcy oraz Zamawiającego.",
    },
    {
      fieldId: "proto-no",
      stepKey: "s2",
      label: "Zakres wykonanych prac",
      valid: scope.trim().length > 0,
      message: "Opisz odbierany zakres robót.",
    },
  ]);

  const hasDemoContent =
    isDemoMode ||
    detectDemoDataMarkers([protocolNo, location, contractor, client, remarks]).length > 0;

  const applyProtocolPayload = (
    payload: ReturnType<typeof buildDemoProtocolPayload>,
    demo: boolean
  ) => {
    setProtocolNo(payload.protocolNo);
    setDate(payload.date);
    setLocation(payload.location);
    setContractRef(payload.contractRef);
    setContractor(payload.contractor);
    setClient(payload.client);
    setScope(payload.scope);
    setStatus(payload.status);
    setRemarks(payload.remarks);
    setWarrantyMonths(payload.warrantyMonths);
    setSettlementAmount(payload.settlementAmount);
    setIsDemoMode(demo);
    setShowValidationErrors(false);
  };

  const handleLoadProtocolDemo = () => {
    applyProtocolPayload(
      buildDemoProtocolPayload(new Date().toISOString().slice(0, 10)),
      true
    );
  };

  const handleClearProtocolForm = () => {
    applyProtocolPayload(
      buildEmptyProtocolPayload(new Date().toISOString().slice(0, 10)),
      false
    );
  };

  const executeExportPDF = async () => {
    if (!exportRef.current) return;
    if (!isDemoMode) persistDraft();
    setExporting("pdf");
    try {
      await exportElementToPdf(
        exportRef.current,
        `${isDemoMode ? "DEMO_" : ""}protokol_${protocolNo}`
      );
    } finally {
      setExporting(null);
    }
  };

  const executeExportJPG = async () => {
    if (!exportRef.current) return;
    if (!isDemoMode) persistDraft();
    setExporting("jpg");
    try {
      await exportElementToJpg(
        exportRef.current,
        `${isDemoMode ? "DEMO_" : ""}protokol_${protocolNo}`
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
    if (!protocolValidation.isValid) {
      setShowValidationErrors(true);
      const first = protocolValidation.issues[0];
      if (first?.stepKey) handleSelectStep(first.stepKey);
      if (first?.fieldId) focusValidationField(first.fieldId);
      setSaveError(`Uzupełnij wymagane pole: ${first?.label ?? "dane protokołu"}.`);
      return;
    }
    await executeExportPDF();
  };

  const handleExportJPG = async () => {
    if (hasDemoContent) {
      setDemoGuardAction("jpg");
      return;
    }
    if (!protocolValidation.isValid) {
      setShowValidationErrors(true);
      const first = protocolValidation.issues[0];
      if (first?.stepKey) handleSelectStep(first.stepKey);
      if (first?.fieldId) focusValidationField(first.fieldId);
      setSaveError(`Uzupełnij wymagane pole: ${first?.label ?? "dane protokołu"}.`);
      return;
    }
    await executeExportJPG();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const slotsLeft = Math.max(0, 4 - photos.length);
    if (slotsLeft === 0) {
      setSaveError("Możesz dodać maksymalnie 4 zdjęcia do jednego protokołu A4.");
      return;
    }
    const batch = files.slice(0, slotsLeft);
    for (const file of batch) {
      if (file.size > 6 * 1024 * 1024) {
        setSaveError("Zdjęcie jest za duże (maks. 6 MB).");
        continue;
      }
      try {
        const compressed = await compressImageFileToDataUrl(file, {
          maxWidth: 720,
          maxHeight: 540,
          quality: 0.74,
        });
        setPhotos((prev) => [
          ...prev,
          {
            id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            dataUrl: compressed,
            caption: `Zdjęcie ${prev.length + 1} - stan po wykonaniu prac`,
          },
        ]);
        setSaveError(null);
      } catch {
        setSaveError("Nie udało się przetworzyć zdjęcia.");
      }
    }
  };

  const addChecklistItem = () => {
    const trimmed = newCheckLabel.trim();
    if (!trimmed) return;
    setChecklist((prev) => [...prev, { id: `chk_${Date.now()}`, label: trimmed, checked: true }]);
    setNewCheckLabel("");
  };

  useGeneratorShortcuts({
    onSave: handleSaveToDesk,
    onPrint: () => void handleExportPDF(),
  });

  const handedItems: string[] = [];
  if (handoverDocs) handedItems.push("dokumentacja powykonawcza / instrukcje");
  if (handoverWarrantyCard) handedItems.push("karta gwarancyjna / atesty");
  if (handoverKeys) handedItems.push("komplet kluczy / pilotów");

  const isCleanAcceptance = status === "Bez zastrzeżeń i usterek";
  const typeMeta = PROTOCOL_TYPE_META[protocolType];
  const checkedCount = checklist.filter((c) => c.checked).length;

  const protocolSteps = computeProtocolStepStates({
    protocolNo,
    date,
    location,
    contractor,
    client,
    scope,
    status,
    defectDeadline,
    warrantyMonths,
    checklistCount: checklist.length,
    checklistCheckedCount: checkedCount,
    photosCount: photos.length,
    remarks,
  });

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

  const expandAll = () => setOpenSections({ s1: true, s2: true, s3: true, s4: false, s5: false });
  const collapseAll = () =>
    setOpenSections({ s1: false, s2: false, s3: false, s4: false, s5: false });

  const moreActionItems: DocumentActionMenuItem[] = [
    {
      id: "jpg",
      label: exporting === "jpg" ? "Eksport JPG..." : "Pobierz jako JPG",
      description: "Gotowy arkusz A4 w wysokiej jakości",
      icon: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
      onClick: () => void handleExportJPG(),
      disabled: exporting !== null,
    },
    {
      id: "stamp",
      label: stampDataUrl ? "Zmień pieczątkę PNG" : "Dodaj pieczątkę PNG",
      description: "Umieść przy podpisie wykonawcy",
      icon: <Stamp className="h-4 w-4" aria-hidden="true" />,
      onClick: () => setStampModalOpen(true),
    },
  ];

  const renderSectionCard = (
    step: DocumentStepState,
    subtitle: string,
    children: React.ReactNode
  ) => {
    const isOpen = openSections[step.key];
    const prevKey = getAdjacentStepKey(protocolSteps, step.key, -1);
    const nextKey = getAdjacentStepKey(protocolSteps, step.key, 1);
    const panelId = `protocol-section-panel-${step.key}`;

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

  const renderProtocolSheet = (refProp?: React.Ref<HTMLDivElement>) => (
    <div
      ref={refProp}
      style={{
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        fontFamily:
          'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: "11px",
        lineHeight: 1.5,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
      }}
    >
      {/* Top Executive Accent Strip */}
      <div style={{ display: "flex", height: "6px", width: "100%" }}>
        <div style={{ flex: 3, backgroundColor: "#0F172A" }} />
        <div style={{ flex: 1, backgroundColor: "#D97706" }} />
      </div>

      <div style={{ padding: "36px 48px 20px 48px", flex: 1 }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            borderBottom: "2px solid #0F172A",
            paddingBottom: "14px",
            marginBottom: "16px",
            gap: "16px",
          }}
        >
          <div>
            <div style={{ fontSize: "9px", fontWeight: 800, color: "#B45309", letterSpacing: "0.08em" }}>
              {typeMeta.kicker}
            </div>
            <div
              style={{
                fontSize: "19px",
                fontWeight: 900,
                color: "#0F172A",
                marginTop: "3px",
                letterSpacing: "-0.02em",
              }}
            >
              {typeMeta.docTitle}
            </div>
            <div style={{ marginTop: "4px", fontSize: "10px", color: "#475569" }}>
              Podstawa: <strong style={{ color: "#0F172A" }}>{contractRef || "Zlecenie / umowa"}</strong> ·
              Miejsce: <strong style={{ color: "#0F172A" }}>{location}</strong>
            </div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div
              style={{
                backgroundColor: "#0F172A",
                color: "#FFFFFF",
                fontWeight: 800,
                fontSize: "11.5px",
                padding: "5px 12px",
                borderRadius: "4px",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {protocolNo}
            </div>
            <div style={{ marginTop: "5px", fontSize: "10px", color: "#475569", fontVariantNumeric: "tabular-nums" }}>
              Data odbioru: <strong style={{ color: "#0F172A" }}>{date}</strong>
            </div>
            <div
              style={{
                marginTop: "4px",
                display: "inline-block",
                padding: "2px 8px",
                borderRadius: "3px",
                fontSize: "8.5px",
                fontWeight: 800,
                letterSpacing: "0.04em",
                backgroundColor: isCleanAcceptance ? "#DCFCE7" : "#FEF3C7",
                color: isCleanAcceptance ? "#166534" : "#92400E",
                border: `1px solid ${isCleanAcceptance ? "#86EFAC" : "#FCD34D"}`,
              }}
            >
              {isCleanAcceptance ? "ODBIÓR BEZUSTERKOWY" : "ODBIÓR Z UWAGAMI / WARUNKOWY"}
            </div>
          </div>
        </div>

        {/* Parties */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "14px",
            marginBottom: "18px",
          }}
        >
          <div
            style={{
              border: "1px solid #E2E8F0",
              borderLeft: "3.5px solid #D97706",
              borderRadius: "5px",
              padding: "10px 13px",
              backgroundColor: "#FFFDF9",
            }}
          >
            <div style={{ fontSize: "8.5px", fontWeight: 800, color: "#B45309", letterSpacing: "0.06em" }}>
              WYKONAWCA (PRZEKAZUJĄCY PRACE)
            </div>
            <div
              style={{
                marginTop: "4px",
                fontWeight: 700,
                fontSize: "11px",
                whiteSpace: "pre-line",
                color: "#0F172A",
              }}
            >
              {contractor}
            </div>
          </div>
          <div
            style={{
              border: "1px solid #E2E8F0",
              borderLeft: "3.5px solid #0F172A",
              borderRadius: "5px",
              padding: "10px 13px",
              backgroundColor: "#F8FAFC",
            }}
          >
            <div style={{ fontSize: "8.5px", fontWeight: 800, color: "#334155", letterSpacing: "0.06em" }}>
              ZAMAWIAJĄCY / INWESTOR (ODBIERAJĄCY)
            </div>
            <div
              style={{
                marginTop: "4px",
                fontWeight: 700,
                fontSize: "11px",
                whiteSpace: "pre-line",
                color: "#0F172A",
              }}
            >
              {client}
            </div>
          </div>
        </div>

        {/* § 1 Scope */}
        <div style={{ marginBottom: "16px" }}>
          <div
            style={{
              fontSize: "11.5px",
              fontWeight: 800,
              color: "#0F172A",
              marginBottom: "5px",
              borderBottom: "1px solid #E2E8F0",
              paddingBottom: "3px",
            }}
          >
            § 1. Przedmiot i zakres odebranych prac
          </div>
          <div
            style={{
              whiteSpace: "pre-line",
              border: "1px solid #E2E8F0",
              borderRadius: "5px",
              padding: "10px 13px",
              backgroundColor: "#FFFFFF",
              lineHeight: 1.55,
            }}
          >
            {scope}
          </div>
        </div>

        {/* § 2 Acceptance & Legal Warranty Table */}
        <div style={{ marginBottom: "16px" }}>
          <div
            style={{
              fontSize: "11.5px",
              fontWeight: 800,
              color: "#0F172A",
              marginBottom: "5px",
              borderBottom: "1px solid #E2E8F0",
              paddingBottom: "3px",
            }}
          >
            § 2. Ustalenia odbiorowe, gwarancja umowna i rękojmia ustawowa
          </div>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "10.5px",
              border: "1px solid #E2E8F0",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <tbody>
              <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td
                  style={{
                    padding: "7px 10px",
                    width: "34%",
                    backgroundColor: "#F8FAFC",
                    fontWeight: 700,
                    color: "#475569",
                  }}
                >
                  Wynik odbioru:
                </td>
                <td
                  style={{
                    padding: "7px 10px",
                    fontWeight: 800,
                    color: isCleanAcceptance ? "#15803D" : "#B45309",
                  }}
                >
                  {status}
                </td>
              </tr>
              {!isCleanAcceptance && defectDeadline.trim() && (
                <tr style={{ borderBottom: "1px solid #E2E8F0", backgroundColor: "#FFFBEB" }}>
                  <td style={{ padding: "7px 10px", fontWeight: 700, color: "#92400E" }}>
                    Termin usunięcia usterek:
                  </td>
                  <td style={{ padding: "7px 10px", fontWeight: 800, color: "#92400E" }}>
                    do dnia {defectDeadline} (art. 636 / 647 KC)
                  </td>
                </tr>
              )}
              <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 700, color: "#475569" }}>
                  Gwarancja Wykonawcy (art. 577 KC):
                </td>
                <td style={{ padding: "7px 10px", fontWeight: 700, color: "#0F172A" }}>
                  {warrantyMonths} od daty podpisania protokołu{" "}
                  <span style={{ fontWeight: 500, color: "#475569" }}>
                    (niezależnie od ustawowej rękojmi - art. 556 / 568 § 1 KC)
                  </span>
                </td>
              </tr>
              {settlementAmount.trim() !== "" && (
                <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                  <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 700, color: "#475569" }}>
                    Wartość odebranych prac:
                  </td>
                  <td style={{ padding: "7px 10px", fontWeight: 800, color: "#0F172A" }}>
                    {settlementAmount}
                  </td>
                </tr>
              )}
              <tr>
                <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 700, color: "#475569" }}>
                  Przekazane dokumenty / rzeczy:
                </td>
                <td style={{ padding: "7px 10px", color: "#0F172A" }}>
                  {handedItems.length > 0 ? handedItems.join(", ") : "Brak dodatkowych załączników"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* § 3 Remarks, Checklist & Photos */}
        <div>
          <div
            style={{
              fontSize: "11.5px",
              fontWeight: 800,
              color: "#0F172A",
              marginBottom: "5px",
              borderBottom: "1px solid #E2E8F0",
              paddingBottom: "3px",
            }}
          >
            § 3. Uwagi komisji, lista usterek i kontrola techniczna
          </div>
          <div
            style={{
              border: "1px solid #E2E8F0",
              borderRadius: "5px",
              padding: "9px 13px",
              backgroundColor: isCleanAcceptance ? "#FAF9F7" : "#FFFBEB",
              color: "#1E293B",
            }}
          >
            {remarks}
          </div>

          {checklist.length > 0 && (
            <div style={{ marginTop: "10px", breakInside: "avoid" }}>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 800,
                  color: "#334155",
                  marginBottom: "4px",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                }}
              >
                Checklista odbioru technicznego ({checkedCount}/{checklist.length})
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "4px 12px",
                  border: "1px solid #E2E8F0",
                  borderRadius: "5px",
                  padding: "8px 11px",
                  backgroundColor: "#FFFFFF",
                  fontSize: "9.8px",
                }}
              >
                {checklist.map((item) => (
                  <div key={item.id} style={{ display: "flex", alignItems: "flex-start", gap: "6px" }}>
                    <span
                      style={{
                        fontWeight: 800,
                        color: item.checked ? "#15803D" : "#94A3B8",
                        fontSize: "10.5px",
                        lineHeight: 1.2,
                      }}
                    >
                      {item.checked ? "☑" : "☐"}
                    </span>
                    <span style={{ color: item.checked ? "#0F172A" : "#64748B" }}>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {photos.length > 0 && (
            <div style={{ marginTop: "10px", breakInside: "avoid" }}>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 800,
                  color: "#334155",
                  marginBottom: "5px",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                }}
              >
                Dokumentacja fotograficzna ({photos.length}{" "}
                {photos.length === 1 ? "zdjęcie" : "zdjęcia"})
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: photos.length === 1 ? "1fr" : "1fr 1fr",
                  gap: "8px",
                }}
              >
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    style={{
                      border: "1px solid #CBD5E1",
                      borderRadius: "5px",
                      padding: "4px",
                      backgroundColor: "#FFFFFF",
                      textAlign: "center",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.dataUrl}
                      alt={photo.caption}
                      style={{
                        maxHeight: photos.length === 1 ? "165px" : "112px",
                        width: "100%",
                        objectFit: "cover",
                        margin: "0 auto",
                        display: "block",
                        borderRadius: "3px",
                      }}
                    />
                    {photo.caption.trim() && (
                      <div style={{ marginTop: "3px", fontSize: "8.8px", color: "#475569" }}>
                        {photo.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* § 4 Legal Closing Clause */}
          <div style={{ marginTop: "12px", fontSize: "9.5px", color: "#475569", lineHeight: 1.45 }}>
            <strong>§ 4. Postanowienia końcowe:</strong> Protokół sporządzono w dwóch
            jednobrzmiących egzemplarzach, po jednym dla każdej ze stron. Podpisany protokół stanowi{" "}
            {typeMeta.legalBasis}. W sprawach nieuregulowanych zastosowanie mają przepisy Kodeksu
            cywilnego (art. 627-658 oraz art. 556-581 KC).
          </div>
        </div>
      </div>

      {/* Signatures + Bottom Footer */}
      <div style={{ padding: "0 48px 26px 48px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "56px",
            paddingTop: stampDataUrl ? "16px" : "36px",
            fontSize: "10px",
            textAlign: "center",
            color: "#475569",
            alignItems: "end",
          }}
        >
          <div>
            {stampDataUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={stampDataUrl}
                alt="Pieczątka wykonawcy"
                style={{ maxHeight: "54px", maxWidth: "180px", objectFit: "contain", margin: "0 auto 6px" }}
              />
            )}
            <div style={{ borderTop: "1px solid #64748B", paddingTop: "7px", fontWeight: 700, color: "#0F172A" }}>
              Czytelny podpis i pieczęć Wykonawcy
            </div>
            <div style={{ fontSize: "8.5px", color: "#64748B", marginTop: "2px" }}>
              (osoba przekazująca prace)
            </div>
          </div>
          <div>
            <div style={{ borderTop: "1px solid #64748B", paddingTop: "7px", fontWeight: 700, color: "#0F172A" }}>
              Czytelny podpis Zamawiającego / Inwestora
            </div>
            <div style={{ fontSize: "8.5px", color: "#64748B", marginTop: "2px" }}>
              (osoba odbierająca prace)
            </div>
          </div>
        </div>
        <div
          style={{
            marginTop: "16px",
            paddingTop: "8px",
            borderTop: "1px solid #E2E8F0",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "8px",
            color: "#94A3B8",
          }}
        >
          <span>
            Protokół nr {protocolNo} · Data odbioru: {date}
          </span>
          <span>Strona 1 z 1</span>
        </div>
      </div>
    </div>
  );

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
              Budowa · Remont · Usługi B2B
            </div>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              Protokół Odbioru Prac
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#626C7A]">
              <span className="font-semibold text-[#20252B] tabular-nums">{protocolNo}</span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <SaveStatusIndicator status={saveStatus} />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setStampModalOpen(true)}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/14 bg-white px-3 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] cursor-pointer"
        >
          <Stamp className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
          <span>{stampDataUrl ? "Zmień pieczątkę" : "Pieczątka PNG"}</span>
        </button>
      </header>

      {/* Protocol Type Switcher (Art. 647 / Art. 654 KC) */}
      <div className="no-print mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-[#20252B]/10 bg-white p-3 sm:px-4 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
        <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#626C7A]">
          Rodzaj odbioru:
        </span>
        {(Object.keys(PROTOCOL_TYPE_META) as ProtocolType[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={protocolType === key}
            onClick={() => setProtocolType(key)}
            className={`inline-flex min-h-[40px] items-center rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
              protocolType === key
                ? "border-[#20252B] bg-[#20252B] text-white"
                : "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B] hover:border-[#E98636]/70 hover:bg-[#FDF1E5]"
            }`}
          >
            {PROTOCOL_TYPE_META[key].label}
          </button>
        ))}
      </div>

      {/* Main Split Editor + Sticky Live Drafting-Board Preview */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobileView === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          <DemoModeBar
            isDemoMode={isDemoMode}
            onLoadDemo={handleLoadProtocolDemo}
            onStartOwnDocument={handleClearProtocolForm}
            onClearExample={handleClearProtocolForm}
            validation={protocolValidation}
            showValidationErrors={showValidationErrors}
            onJumpToIssue={(issue) => {
              if (issue.stepKey) handleSelectStep(issue.stepKey);
            }}
            documentLabel="protokołu odbioru prac"
          />

          <OfferStepHeader
            steps={protocolSteps}
            openSections={openSections}
            activeKey={activeStepKey}
            onSelectStep={handleSelectStep}
            overrideProgressPercent={
              isDemoMode ? 0 : protocolValidation.progressPercent
            }
            missingSummary={
              isDemoMode
                ? "Tryb DEMO - kliknij Rozpocznij własny dokument"
                : !protocolValidation.isValid
                  ? `Brakuje: ${protocolValidation.issues.map((i) => i.label).join(", ")}`
                  : "Wszystkie wymagane pola uzupełnione"
            }
            onExpandAll={expandAll}
            onCollapseAll={collapseAll}
            ariaLabel="Etapy przygotowania protokołu odbioru"
          />

          {/* Step 1: Parties & Header */}
          {renderSectionCard(
            protocolSteps[0],
            "Numer protokołu, data, miejsce realizacji, wykonawca oraz zamawiający",
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="proto-no" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Numer protokołu
                  </label>
                  <input
                    id="proto-no"
                    type="text"
                    value={protocolNo}
                    onChange={(e) => setProtocolNo(e.target.value)}
                    className={`${STUDIO_INPUT_CLS} font-semibold tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="proto-date" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Data odbioru
                  </label>
                  <input
                    id="proto-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`${STUDIO_INPUT_CLS} tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="proto-location" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Miejsce realizacji
                  </label>
                  <input
                    id="proto-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="proto-contract" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Podstawa wykonania (nr umowy / zlecenia)
                  </label>
                  <input
                    id="proto-contract"
                    type="text"
                    value={contractRef}
                    onChange={(e) => setContractRef(e.target.value)}
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="proto-contractor" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Wykonawca (firma / NIP)
                  </label>
                  <textarea
                    id="proto-contractor"
                    rows={3}
                    value={contractor}
                    onChange={(e) => setContractor(e.target.value)}
                    className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                  />
                </div>
                <div>
                  <label htmlFor="proto-client" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Zamawiający / Inwestor
                  </label>
                  <textarea
                    id="proto-client"
                    rows={3}
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Scope, Outcome & Warranty */}
          {renderSectionCard(
            protocolSteps[1],
            "Zakres prac, wynik odbioru, termin poprawek, gwarancja i przekazane dokumenty",
            <div className="space-y-4">
              <div>
                <label htmlFor="proto-scope" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  Zakres odebranych robót / usług
                </label>
                <textarea
                  id="proto-scope"
                  rows={4}
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label htmlFor="proto-status" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Wynik odbioru
                  </label>
                  <select
                    id="proto-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className={STUDIO_INPUT_CLS}
                  >
                    <option value="Bez zastrzeżeń i usterek">Bez zastrzeżeń i usterek</option>
                    <option value="Z drobnymi uwagami do poprawy">Z drobnymi uwagami do poprawy</option>
                    <option value="Odbiór warunkowy (termin poprawek)">Odbiór warunkowy</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="proto-warranty" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Gwarancja / rękojmia
                  </label>
                  <select
                    id="proto-warranty"
                    value={warrantyMonths}
                    onChange={(e) => setWarrantyMonths(e.target.value)}
                    className={STUDIO_INPUT_CLS}
                  >
                    <option value="12 miesięcy">12 miesięcy</option>
                    <option value="24 miesiące">24 miesiące (standard)</option>
                    <option value="36 miesięcy">36 miesięcy</option>
                    <option value="60 miesięcy">60 miesięcy</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="proto-amount" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                    Wartość prac (opcjonalnie)
                  </label>
                  <input
                    id="proto-amount"
                    type="text"
                    value={settlementAmount}
                    onChange={(e) => setSettlementAmount(e.target.value)}
                    placeholder="np. 14 500,00 zł netto"
                    className={STUDIO_INPUT_CLS}
                  />
                </div>
              </div>

              {!isCleanAcceptance && (
                <div className="rounded-xl border border-[#E98636]/45 bg-[#FDF1E5] p-3">
                  <label
                    htmlFor="proto-deadline"
                    className="mb-1 block text-xs font-bold text-[#A94D0E]"
                  >
                    Termin usunięcia usterek (art. 636 / 647 KC)
                  </label>
                  <input
                    id="proto-deadline"
                    type="date"
                    value={defectDeadline}
                    onChange={(e) => setDefectDeadline(e.target.value)}
                    className={`${STUDIO_INPUT_CLS} sm:w-64 border-[#E98636]/55 tabular-nums`}
                  />
                </div>
              )}

              <div>
                <div className="mb-1.5 text-xs font-semibold text-[#4E5866]">
                  Przekazane wraz z pracami:
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#20252B]">
                  <label className="inline-flex min-h-[32px] items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={handoverDocs}
                      onChange={(e) => setHandoverDocs(e.target.checked)}
                      className="h-4 w-4 accent-[#E98636]"
                    />
                    Dokumentacja / instrukcje
                  </label>
                  <label className="inline-flex min-h-[32px] items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={handoverWarrantyCard}
                      onChange={(e) => setHandoverWarrantyCard(e.target.checked)}
                      className="h-4 w-4 accent-[#E98636]"
                    />
                    Karta gwarancyjna / atesty
                  </label>
                  <label className="inline-flex min-h-[32px] items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={handoverKeys}
                      onChange={(e) => setHandoverKeys(e.target.checked)}
                      className="h-4 w-4 accent-[#E98636]"
                    />
                    Komplet kluczy / pilotów
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Checklist, Photos & Remarks */}
          {renderSectionCard(
            protocolSteps[2],
            "Checklista techniczna, dokumentacja zdjęciowa (siatka 2×2) i uwagi końcowe",
            <div className="space-y-4">
              {/* Honest session-only persistence notice */}
              <div className="flex items-start gap-2 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2.5 text-[11px] leading-relaxed text-[#4E5866]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <p>
                  Szkic lokalny zapisuje pola tekstowe i ustawienia protokołu.{" "}
                  <strong className="text-[#20252B]">
                    Checklista, zdjęcia oraz pieczątka PNG
                  </strong>{" "}
                  dotyczą bieżącej sesji i trafiają do pobieranego pliku PDF/JPG.
                </p>
              </div>

              {/* Interactive Handover Checklist */}
              <div className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#20252B] tabular-nums">
                    <CheckSquare className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                    Checklista odbioru technicznego ({checkedCount}/{checklist.length})
                  </span>
                </div>

                {checklist.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#20252B]/16 bg-white px-3 py-3 text-center text-[11px] text-[#626C7A]">
                    Lista jest pusta - dodaj poniżej własne punkty kontroli technicznej.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {checklist.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                        <label className="inline-flex min-h-[30px] flex-1 items-center gap-2 text-[#20252B] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) =>
                              setChecklist((prev) =>
                                prev.map((c) =>
                                  c.id === item.id ? { ...c, checked: e.target.checked } : c
                                )
                              )
                            }
                            className="h-4 w-4 shrink-0 accent-[#E98636]"
                          />
                          <span className={item.checked ? "" : "line-through opacity-55"}>
                            {item.label}
                          </span>
                        </label>
                        <button
                          type="button"
                          aria-label={`Usuń punkt checklisty: ${item.label}`}
                          onClick={() =>
                            setChecklist((prev) => prev.filter((c) => c.id !== item.id))
                          }
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#626C7A] hover:bg-white hover:text-[#9A2C22] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newCheckLabel}
                    onChange={(e) => setNewCheckLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addChecklistItem();
                      }
                    }}
                    placeholder="Dodaj własny punkt kontroli…"
                    aria-label="Nowy punkt checklisty"
                    className="flex-1 min-w-0 rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-2 text-xs text-[#20252B] placeholder:text-[#626C7A]/75 focus:border-[#E98636] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addChecklistItem}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#20252B] px-3 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                    <span>Dodaj</span>
                  </button>
                </div>
              </div>

              {/* Multi-photo documentation (up to 4 in 2x2 A4 grid) */}
              <div className="rounded-xl border border-dashed border-[#20252B]/22 bg-[#FAF8F4] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#20252B] tabular-nums">
                    Dokumentacja zdjęciowa na A4 ({photos.length}/4 · siatka 2×2)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void handlePhotoUpload(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={photos.length >= 4}
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#20252B] px-3 text-[11px] font-bold text-white hover:bg-[#2E353E] disabled:opacity-40 cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                      <span>Dodaj zdjęcie ({photos.length}/4)</span>
                    </button>
                    {stampDataUrl && (
                      <button
                        type="button"
                        onClick={() => setStampDataUrl(null)}
                        className="text-[11px] font-semibold text-[#9A2C22] hover:underline cursor-pointer"
                      >
                        Usuń pieczątkę
                      </button>
                    )}
                  </div>
                </div>
                {photos.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {photos.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className="flex items-center gap-2 rounded-lg border border-[#20252B]/12 bg-white p-1.5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.dataUrl}
                          alt={photo.caption}
                          className="h-10 w-12 shrink-0 rounded object-cover"
                        />
                        <input
                          type="text"
                          value={photo.caption}
                          onChange={(e) =>
                            setPhotos((prev) =>
                              prev.map((p) =>
                                p.id === photo.id ? { ...p, caption: e.target.value } : p
                              )
                            )
                          }
                          placeholder={`Podpis zdjęcia ${idx + 1}…`}
                          className="min-w-0 flex-1 rounded border border-[#20252B]/12 bg-transparent px-2 py-1 text-[11px] text-[#20252B]"
                        />
                        <button
                          type="button"
                          aria-label={`Usuń zdjęcie ${idx + 1}`}
                          onClick={() =>
                            setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                          }
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#626C7A] hover:text-[#9A2C22] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="proto-remarks" className="mb-1 block text-xs font-semibold text-[#4E5866]">
                  Uwagi / Lista usterek i termin usunięcia
                </label>
                <textarea
                  id="proto-remarks"
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                />
              </div>
            </div>
          )}

          {/* Soft Sage Legal Note */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#1F4E4A]/18 bg-[#DCE8E6]/45 p-4 text-xs text-[#1F4E4A]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
            <p className="leading-relaxed">
              Podpisany protokół odbioru końcowego (art. 647 KC) stanowi podstawę do wystawienia
              faktury końcowej i wyznacza początek biegu dobrowolnej gwarancji wykonawcy
              (niezależnej od ustawowej rękojmi - art. 556 / 568 § 1 / 638 KC: 2 lata dla
              dzieła/usługi, 5 lat dla wad nieruchomości).
            </p>
          </div>
        </div>

        {/* Sticky Live Drafting-Board Preview */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar lg:pr-1.5 ${
            mobileView === "edit" ? "hidden lg:block" : "block"
          }`}
        >
          <DocumentPreviewPanel
            title={
              protocolNo.trim()
                ? `Protokół ${protocolNo.trim()}${client.trim() ? ` - ${client.trim()}` : ""}`
                : "Protokół odbioru"
            }
            subtitle="Podgląd A4 - Format 210 × 297 mm"
            metrics={[
              {
                label: "Checklista",
                value: `${checkedCount}/${checklist.length}`,
                highlight: checklist.length > 0 && checkedCount === checklist.length,
              },
              {
                label: "Zdjęcia",
                value: `${photos.length}/4`,
              },
              {
                label: "Gwarancja",
                value: warrantyMonths,
              },
            ]}
            onExpand={() => setFullscreenOpen(true)}
            expandLabel="Powiększ A4"
          >
            <ScaledA4Preview>{renderProtocolSheet()}</ScaledA4Preview>
          </DocumentPreviewPanel>
        </div>
      </div>

      {/* Prominent Mini AI Reply Assistant (sees live Protocol details) */}
      <DocumentAiReplyAssistant
        docType="protocol"
        documentContext={{
          docTitle: PROTOCOL_TYPE_META[protocolType].docTitle,
          docNumber: protocolNo || "-",
          sellerName: contractor.split(",")[0]?.trim() || contractor,
          buyerName: client.trim(),
          issueDate: date || "",
          dueDateOrValidity: warrantyMonths ? `Gwarancja: ${warrantyMonths}` : "",
          currency: "PLN",
          totalNetLabel: "",
          totalVatLabel: "",
          totalGrossLabel: settlementAmount.trim() || `${checkedCount}/${checklist.length} pkt odbioru`,
          vatExempt: false,
          paymentMethod: status || "",
          items: scope
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 6)
            .map((line) => ({
              name: line.replace(/^\d+\.\s*/, ""),
              qty: "",
              totalLabel: "",
            })),
          notes: [
            location ? `Miejsce: ${location}` : "",
            contractRef ? `Podstawa: ${contractRef}` : "",
            remarks || "",
          ]
            .filter(Boolean)
            .join(" | "),
        }}
      />

      {/* Desktop Sticky Action Bar */}
      <DocumentActionBar
        totalLabel="Checklista"
        totalValue={`${checkedCount}/${checklist.length}`}
        saveStatus={saveStatus}
        savedJustNow={savedNotice}
        onSave={handleSaveToDesk}
        onPreview={() => setFullscreenOpen(true)}
        onPrint={() => window.print()}
        onDownloadPdf={handleExportPDF}
        exporting={exporting}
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
        totalLabel={`${checkedCount}/${checklist.length} pkt`}
      />

      {/* Fullscreen A4 Preview Modal */}
      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pełny podgląd protokołu ${protocolNo}`}
          className="no-print fixed inset-0 z-50 flex flex-col bg-[#20252B]/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullscreenOpen(false);
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#20252B] px-4 py-3 text-white">
            <span className="truncate text-sm font-bold">Protokół {protocolNo}</span>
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
              <ScaledA4Preview>{renderProtocolSheet()}</ScaledA4Preview>
            </div>
          </div>
        </div>
      )}

      {/* Off-screen 1:1 A4 export */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        {renderProtocolSheet(exportRef)}
      </div>

      {stampModalOpen && (
        <StampCreatorModal
          open={stampModalOpen}
          onClose={() => setStampModalOpen(false)}
          onApply={(pngDataUrl) => setStampDataUrl(pngDataUrl)}
          initialCompany={contractor.split(",")[0] || ""}
        />
      )}

      <DemoExportGuardModal
        open={demoGuardAction !== null}
        actionLabel={demoGuardAction === "jpg" ? "JPG A4" : "PDF A4"}
        onClose={() => setDemoGuardAction(null)}
        onStartOwnDocument={handleClearProtocolForm}
        onConfirmDemoExport={() => {
          if (demoGuardAction === "jpg") void executeExportJPG();
          else void executeExportPDF();
        }}
      />

      <SaveToast
        message={saveError || (savedNotice ? "Protokół zapisany lokalnie w Moim Biurku" : null)}
        variant={saveError ? "error" : "success"}
        actionLabel={saveError ? undefined : "Otwórz Biurko"}
        onAction={saveError ? undefined : () => router.push("/#moje-biurko")}
        onDismiss={() => {
          setSavedNotice(false);
          setSaveError(null);
        }}
      />
    </div>
  );
}
