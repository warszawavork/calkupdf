"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCheck2,
  Image as ImageIcon,
  Layers,
  PenLine,
  RotateCcw,
  Scale,
  ShieldCheck,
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
import { DocumentAiReplyAssistant } from "@/components/DocumentAiReplyAssistant";
import {
  buildPolishDocument,
  BuiltPolishDocument,
  getDefaultFieldValues,
  getPolishDocTemplate,
  PolishDocField,
  PolishDocSlug,
} from "@/data/polishDocuments";
import { buildEnglishDocument, POLISH_DOC_EN } from "@/data/polishDocumentsEn";
import {
  exportElementToJpg,
  exportElementToPdf,
  exportElementsToMultiPagePdf,
} from "@/lib/exportDocument";
import {
  DocumentSaveStatus,
  DocumentStepState,
  getAdjacentStepKey,
} from "@/lib/documentStudio";
import { computePolishDocStepStates } from "@/lib/phase10Studio";
import { isQuotaExceededError } from "@/lib/localStorageHealth";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";
import { PL_DOC_DRAFTS_STORAGE_KEY } from "@/lib/workspaceShortcuts";
import { useSiteLang } from "@/lib/useSiteLang";
import { getLegalDisclaimer } from "@/lib/legalDisclaimers";
import type { Lang } from "@/lib/i18n";

const SignaturePad = dynamic(
  () => import("@/components/SignaturePad").then((m) => m.SignaturePad),
  { ssr: false }
);

export interface SavedPolishDocDraft {
  slug: PolishDocSlug;
  title: string;
  partyLabel: string;
  updatedAt: string;
  blankPartyB: boolean;
  values: Record<string, string>;
}

interface PolishDocumentGeneratorProps {
  slug: PolishDocSlug;
}

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

const DEFAULT_OPEN_SECTIONS: Record<DocumentStepState["key"], boolean> = {
  s1: true,
  s2: true,
  s3: true,
  s4: true,
  s5: true,
};

const STUDIO_INPUT_CLS =
  "w-full min-w-0 rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-sm text-[#20252B] placeholder:text-[#626C7A]/75 transition-colors focus:border-[#E98636] focus:outline-none focus:ring-2 focus:ring-[#E98636]/20";

function readSavedDraft(slug: PolishDocSlug): SavedPolishDocDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PL_DOC_DRAFTS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SavedPolishDocDraft | undefined>;
    return map[slug] ?? null;
  } catch {
    return null;
  }
}

function writeSavedDraft(
  draft: SavedPolishDocDraft
): { ok: boolean; quotaExceeded?: boolean } {
  if (typeof window === "undefined") return { ok: false };
  try {
    const raw = localStorage.getItem(PL_DOC_DRAFTS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SavedPolishDocDraft>) : {};
    map[draft.slug] = draft;
    localStorage.setItem(PL_DOC_DRAFTS_STORAGE_KEY, JSON.stringify(map));
    return { ok: true };
  } catch (err) {
    return { ok: false, quotaExceeded: isQuotaExceededError(err) };
  }
}

function derivePartySummary(
  templateFields: PolishDocField[],
  values: Record<string, string>,
  fallback: string
): string {
  const partyBFirst = templateFields.find((f) => f.group === "partyB");
  const partyAFirst = templateFields.find((f) => f.group === "partyA");
  const candidateB = partyBFirst ? (values[partyBFirst.key] ?? "").trim() : "";
  const candidateA = partyAFirst ? (values[partyAFirst.key] ?? "").trim() : "";
  return candidateB || candidateA || fallback;
}

function A4DocumentSheet({
  doc,
  docLang,
  signatureDataUrl,
}: {
  doc: BuiltPolishDocument;
  docLang: Lang;
  signatureDataUrl?: string | null;
}) {
  const isPl = docLang === "pl";
  return (
    <div
      style={{
        width: `${A4_WIDTH}px`,
        minHeight: `${A4_HEIGHT}px`,
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        padding: "46px 54px",
        fontFamily: "var(--font-geist-sans), system-ui, -apple-system, sans-serif",
        fontSize: "11.5px",
        lineHeight: 1.55,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
      }}
    >
      <div>
        {/* Top Meta Bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1.5px solid #0F172A",
            paddingBottom: "10px",
            marginBottom: "22px",
            fontSize: "10.5px",
            color: "#334155",
          }}
        >
          <span>
            {isPl ? "Miejscowość:" : "City:"}{" "}
            <strong style={{ color: "#0F172A" }}>{doc.city}</strong>
          </span>
          <span style={{ fontWeight: 700, color: "#B45309", letterSpacing: "0.04em" }}>
            {doc.docNumber.toUpperCase()}
          </span>
          <span>
            {isPl ? "Data:" : "Date:"}{" "}
            <strong style={{ color: "#0F172A" }}>{doc.date}</strong>
          </span>
        </div>

        {/* Title */}
        <div style={{ textAlign: "center", marginBottom: "22px" }}>
          <h2
            style={{
              fontSize: "18px",
              fontWeight: 800,
              letterSpacing: "0.03em",
              color: "#0F172A",
              margin: 0,
            }}
          >
            {doc.docTitle}
          </h2>
          {doc.docSubtitle && (
            <p
              style={{
                marginTop: "6px",
                marginBottom: 0,
                fontSize: "10.5px",
                color: "#475569",
              }}
            >
              {doc.docSubtitle}
            </p>
          )}
        </div>

        {/* Parties Two-Column Box */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "16px",
            marginBottom: "22px",
          }}
        >
          <div
            style={{
              border: "1px solid #CBD5E1",
              borderRadius: "6px",
              padding: "12px 14px",
              backgroundColor: "#FAF9F7",
            }}
          >
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 800,
                color: "#B45309",
                letterSpacing: "0.05em",
                marginBottom: "6px",
              }}
            >
              {doc.partyATitle}
            </div>
            {doc.partyALines.map((line, i) => (
              <div key={i} style={{ marginBottom: "3px", fontSize: "11px", color: "#0F172A" }}>
                {line}
              </div>
            ))}
          </div>

          <div
            style={{
              border: "1px solid #CBD5E1",
              borderRadius: "6px",
              padding: "12px 14px",
              backgroundColor: "#FFFFFF",
            }}
          >
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 800,
                color: "#334155",
                letterSpacing: "0.05em",
                marginBottom: "6px",
              }}
            >
              {doc.partyBTitle}
            </div>
            {doc.partyBLines.map((line, i) => (
              <div key={i} style={{ marginBottom: "3px", fontSize: "11px", color: "#0F172A" }}>
                {line}
              </div>
            ))}
          </div>
        </div>

        {/* Legal Sections */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {doc.sections.map((section, idx) => (
            <div key={idx}>
              {section.heading && (
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    color: "#0F172A",
                    marginBottom: "4px",
                  }}
                >
                  {section.heading}
                </div>
              )}

              {section.keyValues && section.keyValues.length > 0 && (
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    marginTop: "4px",
                    marginBottom: "6px",
                    fontSize: "11px",
                  }}
                >
                  <tbody>
                    {section.keyValues.map((row, rIdx) => (
                      <tr key={rIdx} style={{ borderBottom: "1px solid #E2E8F0" }}>
                        <td
                          style={{
                            padding: "6px 8px",
                            color: "#475569",
                            width: "42%",
                            backgroundColor: "#F8FAFC",
                            fontWeight: 600,
                          }}
                        >
                          {row.label}
                        </td>
                        <td
                          style={{
                            padding: "6px 10px",
                            color: "#0F172A",
                            fontWeight: 700,
                          }}
                        >
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {section.paragraphs.map((p, pIdx) => (
                <p
                  key={pIdx}
                  style={{
                    marginTop: 0,
                    marginBottom: pIdx < section.paragraphs.length - 1 ? "6px" : 0,
                    textAlign: "justify",
                    color: "#1E293B",
                  }}
                >
                  {p}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Signatures */}
      <div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "72px",
            paddingTop: signatureDataUrl ? "24px" : "56px",
            textAlign: "center",
            fontSize: "10.5px",
            color: "#475569",
            alignItems: "end",
          }}
        >
          {doc.hideSignatureB ? (
            <>
              <div />
              <div>
                {signatureDataUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={signatureDataUrl}
                    alt={isPl ? "Podpis odręczny" : "Handwritten signature"}
                    style={{ maxHeight: "54px", maxWidth: "200px", objectFit: "contain", margin: "0 auto 4px" }}
                  />
                )}
                <div style={{ borderTop: "1px solid #64748B", paddingTop: "8px" }}>
                  {doc.signatureALabel}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                {signatureDataUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={signatureDataUrl}
                    alt={isPl ? "Podpis odręczny" : "Handwritten signature"}
                    style={{ maxHeight: "54px", maxWidth: "200px", objectFit: "contain", margin: "0 auto 4px" }}
                  />
                )}
                <div style={{ borderTop: "1px solid #64748B", paddingTop: "8px" }}>
                  {doc.signatureALabel}
                </div>
              </div>
              <div style={{ borderTop: "1px solid #64748B", paddingTop: "8px" }}>
                {doc.signatureBLabel}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function PolishDocumentGenerator({ slug }: PolishDocumentGeneratorProps) {
  const router = useRouter();
  const siteLang = useSiteLang();
  const pl = siteLang === "pl";
  const matchedTemplate = getPolishDocTemplate(slug);
  const template = matchedTemplate ?? getPolishDocTemplate("umowa-najmu-mieszkania")!;
  const enMeta = POLISH_DOC_EN[template.slug];
  const legal = getLegalDisclaimer("documents", siteLang);

  const [docLangOverride, setDocLangOverride] = useState<Lang | null>(null);
  const docLang: Lang = docLangOverride ?? siteLang;

  const [values, setValues] = useState<Record<string, string>>(() =>
    getDefaultFieldValues(template)
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [blankPartyB, setBlankPartyB] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty);

  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [openSections, setOpenSections] = useState<Record<DocumentStepState["key"], boolean>>(
    DEFAULT_OPEN_SECTIONS
  );
  const [activeStepKey, setActiveStepKey] = useState<DocumentStepState["key"]>("s1");
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | "bundle" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [showSignaturePad, setShowSignaturePad] = useState(false);

  const exportRef = useRef<HTMLDivElement>(null);
  const protocolBundleRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Partial<Record<DocumentStepState["key"], HTMLElement | null>>>({});

  const canBundleWithProtocol =
    template.slug === "umowa-najmu-mieszkania" || template.slug === "najem-okazjonalny-pakiet";

  const supportsBlankPartyB = useMemo(
    () => template.fields.some((f) => f.blankablePartyB),
    [template.fields]
  );

  const saveStatus: DocumentSaveStatus = saveError
    ? "error"
    : dirty
      ? "dirty"
      : savedNotice || hasSavedDraft
        ? "saved"
        : "idle";

  useEffect(() => {
    if (!matchedTemplate) return;
    const timer = window.setTimeout(() => {
      const saved = readSavedDraft(matchedTemplate.slug);
      if (saved && saved.values) {
        setHasSavedDraft(true);
        setValues({ ...getDefaultFieldValues(matchedTemplate), ...saved.values });
        setBlankPartyB(Boolean(saved.blankPartyB));
      } else {
        const today = new Date().toISOString().slice(0, 10);
        setValues((prev) => ({
          ...prev,
          date: today,
        }));
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [matchedTemplate]);

  useEffect(() => {
    if (!dirty || !matchedTemplate) return;
    const timer = window.setTimeout(() => {
      const res = writeSavedDraft({
        slug: matchedTemplate.slug,
        title: pl ? matchedTemplate.shortTitle : POLISH_DOC_EN[matchedTemplate.slug].shortTitle,
        partyLabel: derivePartySummary(
          matchedTemplate.fields,
          values,
          pl ? matchedTemplate.shortTitle : POLISH_DOC_EN[matchedTemplate.slug].shortTitle
        ),
        updatedAt: new Date().toISOString(),
        blankPartyB,
        values,
      });
      if (res.ok) {
        setSaveError(null);
        setHasSavedDraft(true);
        setDirty(false);
      } else {
        setSaveError(
          res.quotaExceeded
            ? pl
              ? "Brak miejsca w przeglądarce - wyczyść stare szkice w Moim Biurku."
              : "Browser storage is full - clear old drafts in My Desk."
            : pl
              ? "Nie udało się zapisać dokumentu w przeglądarce."
              : "Failed to save document locally."
        );
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [blankPartyB, dirty, matchedTemplate, pl, values]);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreenOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreenOpen]);

  const builtDoc = useMemo(
    () =>
      docLang === "en"
        ? buildEnglishDocument(template, values, blankPartyB)
        : buildPolishDocument(template, values, blankPartyB),
    [blankPartyB, docLang, template, values]
  );

  const companionProtocolDoc = useMemo(() => {
    if (!canBundleWithProtocol) return null;
    const protoTemplate = getPolishDocTemplate("protokol-zdawczo-odbiorczy-mieszkania");
    if (!protoTemplate) return null;
    const bundleValues = {
      ...getDefaultFieldValues(protoTemplate),
      city: values.city ?? "Warszawa",
      date: values.date ?? "",
      propertyAddress: values.propertyAddress ?? "",
      partyAName: values.landlordName ?? "",
      partyAContact: values.landlordId ?? "",
      partyBName: values.tenantName ?? "",
      partyBContact: values.tenantId ?? "",
      meterPower: "",
      meterColdWater: "",
      meterHotWater: "",
      meterGasHeat: "",
      keysList:
        docLang === "en"
          ? "...... sets of door keys, ...... access fobs/cards, ...... remotes"
          : "...... szt. kluczy do drzwi, ...... pestek/kart, ...... pilotów",
      equipmentNotes:
        docLang === "en"
          ? "Premises condition, appliances, and remarks to be completed upon key handover."
          : "Stan lokalu, wyposażenie i uwagi do wypełnienia przy przekazaniu kluczy.",
    };
    return docLang === "en"
      ? buildEnglishDocument(protoTemplate, bundleValues, blankPartyB)
      : buildPolishDocument(protoTemplate, bundleValues, blankPartyB);
  }, [blankPartyB, canBundleWithProtocol, docLang, values]);

  const handleSaveToDeskQuick = () => {
    const res = writeSavedDraft({
      slug: template.slug,
      title: pl ? template.shortTitle : enMeta.shortTitle,
      partyLabel: derivePartySummary(
        template.fields,
        values,
        pl ? template.shortTitle : enMeta.shortTitle
      ),
      updatedAt: new Date().toISOString(),
      blankPartyB,
      values,
    });
    if (res.ok) {
      setSaveError(null);
      setHasSavedDraft(true);
      setDirty(false);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3800);
    } else {
      setSaveError(
        res.quotaExceeded
          ? pl
            ? "Brak miejsca w przeglądarce - wyczyść stare szkice w Moim Biurku."
            : "Browser storage is full - clear old drafts in My Desk."
          : pl
            ? "Nie udało się zapisać dokumentu w przeglądarce."
            : "Failed to save document locally."
      );
    }
  };

  useGeneratorShortcuts({
    onSave: handleSaveToDeskQuick,
    onPrint: () => {
      handleSaveToDeskQuick();
      window.print();
    },
  });

  if (!matchedTemplate) {
    return null;
  }

  const updateField = (key: string, nextVal: string) => {
    setDirty(true);
    setValues((prev) => ({ ...prev, [key]: nextVal }));
  };

  const applyPreset = (presetId: string, presetValues: Record<string, string>) => {
    setDirty(true);
    setActivePresetId(presetId);
    setValues((prev) => ({ ...prev, ...presetValues }));
  };

  const handleResetDefaults = () => {
    const today = new Date().toISOString().slice(0, 10);
    setValues({ ...getDefaultFieldValues(template), date: today });
    setActivePresetId(null);
    setBlankPartyB(false);
    setDirty(true);
  };

  const handleBrowserPrint = () => {
    handleSaveToDeskQuick();
    window.print();
  };

  const handleExportPdf = async () => {
    if (!exportRef.current) return;
    handleSaveToDeskQuick();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `${template.slug}_${docLang}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJpg = async () => {
    if (!exportRef.current) return;
    handleSaveToDeskQuick();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `${template.slug}_${docLang}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportBundlePdf = async () => {
    if (!exportRef.current || !protocolBundleRef.current) return;
    handleSaveToDeskQuick();
    setExporting("bundle");
    try {
      await exportElementsToMultiPagePdf(
        [exportRef.current, protocolBundleRef.current],
        `${template.slug}_${docLang}_bundle`
      );
    } finally {
      setExporting(null);
    }
  };

  const groupLabels: Array<{ id: PolishDocField["group"]; title: string }> = [
    { id: "meta", title: pl ? "Nagłówek i data dokumentu" : "Document Header & Date" },
    { id: "partyA", title: pl ? template.partyATitle : enMeta.partyATitle },
    { id: "partyB", title: pl ? template.partyBTitle : enMeta.partyBTitle },
    {
      id: "amounts",
      title:
        (pl ? template.groupLabels?.amounts : enMeta.groupLabels?.amounts) ??
        (pl ? "Kwoty, stawki i rozliczenia" : "Amounts, Rates & Payment"),
    },
    { id: "details", title: pl ? "Treść i szczegóły" : "Terms & Details" },
  ];

  const customGroupLabels = Object.fromEntries(groupLabels.map((g) => [g.id, g.title])) as Partial<
    Record<PolishDocField["group"], string>
  >;

  const steps = computePolishDocStepStates(
    template.fields,
    values,
    blankPartyB,
    pl ? "pl" : "en",
    customGroupLabels,
    pl ? template.groupShortLabels : enMeta.groupShortLabels
  );

  const presentGroups = groupLabels.filter((g) =>
    template.fields.some((f) => f.group === g.id)
  );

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

  const expandAll = () =>
    setOpenSections({ s1: true, s2: true, s3: true, s4: true, s5: true });
  const collapseAll = () =>
    setOpenSections({ s1: false, s2: false, s3: false, s4: false, s5: false });

  const moreActionItems: DocumentActionMenuItem[] = [
    ...(canBundleWithProtocol
      ? [
          {
            id: "bundle",
            label:
              exporting === "bundle"
                ? pl
                  ? "Składam pakiet..."
                  : "Building bundle..."
                : pl
                  ? "Umowa + Protokół PDF"
                  : "Lease + Protocol PDF",
            description: pl ? "2 dokumenty w jednym pliku PDF" : "2 documents in one PDF",
            icon: <Layers className="h-4 w-4" aria-hidden="true" />,
            onClick: () => void handleExportBundlePdf(),
            disabled: exporting !== null,
          },
        ]
      : []),
    {
      id: "jpg",
      label:
        exporting === "jpg"
          ? pl
            ? "Eksport JPG..."
            : "Exporting JPG..."
          : pl
            ? "Pobierz jako JPG"
            : "Download JPG",
      description: pl ? "Podgląd dokumentu A4 jako obraz" : "A4 document as image",
      icon: <ImageIcon className="h-4 w-4" aria-hidden="true" />,
      onClick: () => void handleExportJpg(),
      disabled: exporting !== null,
    },
    {
      id: "reset",
      label: pl ? "Przywróć wzór" : "Reset template",
      description: pl ? "Cofnij pola do wartości domyślnych" : "Restore default fields",
      icon: <RotateCcw className="h-4 w-4" aria-hidden="true" />,
      onClick: handleResetDefaults,
    },
  ];

  const completedSteps = steps.filter((s) => s.complete).length;

  return (
    <div className="mx-auto max-w-[1440px] px-3 pt-4 pb-28 sm:px-6 lg:px-8 lg:pb-12">
      {/* Studio Top Header */}
      <header className="no-print mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <Link
            href="/dokumenty"
            aria-label={pl ? "Wróć do Centrum Dokumentów" : "Back to Document Center"}
            className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/14 bg-white text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A94D0E]">
              {pl ? template.hubTag : enMeta.hubTag} · A4 PDF / JPG / {pl ? "Druk" : "Print"}
            </div>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              {pl ? template.title : enMeta.title}
            </h1>
            <p className="mt-1 max-w-2xl text-xs sm:text-sm text-[#626C7A] leading-snug">
              {pl ? template.legalBasis : enMeta.legalBasis}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-[#626C7A]">
              <SaveStatusIndicator status={saveStatus} lang={pl ? "pl" : "en"} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Document Output Language Switcher (A4 print language, independent of UI language) */}
          <div
            role="group"
            aria-label={pl ? "Język wydruku dokumentu A4" : "A4 document output language"}
            className="inline-flex items-center gap-1 rounded-xl border border-[#20252B]/14 bg-white p-0.5 pl-2.5"
            title={pl ? "Język wydruku dokumentu A4 (niezależny od języka strony)" : "A4 PDF print language (independent from site UI)"}
          >
            <span className="text-[11px] font-bold text-[#626C7A] whitespace-nowrap">
              {pl ? "Język PDF:" : "PDF:"}
            </span>
            <button
              type="button"
              aria-pressed={docLang === "pl"}
              onClick={() => setDocLangOverride("pl")}
              className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                docLang === "pl"
                  ? "bg-[#20252B] text-white"
                  : "text-[#4E5866] hover:text-[#20252B]"
              }`}
            >
              PL
            </button>
            <button
              type="button"
              aria-pressed={docLang === "en"}
              onClick={() => setDocLangOverride("en")}
              className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer ${
                docLang === "en"
                  ? "bg-[#20252B] text-white"
                  : "text-[#4E5866] hover:text-[#20252B]"
              }`}
            >
              EN
            </button>
          </div>

          {canBundleWithProtocol && (
            <button
              type="button"
              onClick={handleExportBundlePdf}
              disabled={exporting !== null}
              className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B] transition-colors hover:border-[#20252B]/35 hover:bg-[#EFEBE3] disabled:opacity-55 cursor-pointer whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              <span>
                {exporting === "bundle"
                  ? pl
                    ? "Składam pakiet..."
                    : "Building..."
                  : pl
                    ? "Umowa + Protokół"
                    : "Lease + Protocol"}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Presets & Blank Party Mode Row */}
      {(template.presets?.length || supportsBlankPartyB) && (
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-white p-3.5 sm:px-4 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
          {template.presets && template.presets.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#626C7A]">
                {pl ? "Wariant:" : "Preset:"}
              </span>
              {template.presets.map((preset) => {
                const isSelected = activePresetId === preset.id;
                const label = pl ? preset.label : (enMeta.presets?.[preset.id] ?? preset.label);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applyPreset(preset.id, preset.values)}
                    className={`inline-flex min-h-[36px] items-center rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#20252B] bg-[#20252B] text-white"
                        : "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B] hover:border-[#E98636]/70 hover:bg-[#FDF1E5]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div />
          )}

          {supportsBlankPartyB && (
            <button
              type="button"
              onClick={() => {
                setDirty(true);
                setBlankPartyB((v) => !v);
              }}
              aria-pressed={blankPartyB}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer ${
                blankPartyB
                  ? "border-[#E98636] bg-[#FDF1E5] text-[#A94D0E]"
                  : "border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#20252B]/30 hover:bg-[#FAF8F4]"
              }`}
            >
              {blankPartyB ? (
                <PenLine className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              ) : (
                <FileCheck2 className="h-3.5 w-3.5 text-[#626C7A]" aria-hidden="true" />
              )}
              <span>
                {blankPartyB
                  ? pl
                    ? "Tryb: wykropkowane linie na 2. stronę"
                    : "Mode: blank dotted lines for 2nd party"
                  : pl
                    ? "Wykropkuj 2. stronę (do wpisania długopisem)"
                    : "Leave 2nd party blank (handwrite by pen)"}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Main Split Editor + Live Sticky Drafting-Board A4 Preview */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Form Column */}
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobileView === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          {steps.length > 0 && (
            <OfferStepHeader
              steps={steps}
              openSections={openSections}
              activeKey={activeStepKey}
              onSelectStep={handleSelectStep}
              onExpandAll={expandAll}
              onCollapseAll={collapseAll}
              ariaLabel={pl ? "Sekcje dokumentu" : "Document sections"}
            />
          )}

          {presentGroups.map((grp, idx) => {
            const fields = template.fields.filter((f) => f.group === grp.id);
            if (fields.length === 0) return null;
            const step = steps[idx];
            const stepKey = step?.key ?? ("s1" as DocumentStepState["key"]);
            const isOpen = openSections[stepKey];
            const isPartyBDisabled = grp.id === "partyB" && blankPartyB;
            const prevKey = step ? getAdjacentStepKey(steps, step.key, -1) : null;
            const nextKey = step ? getAdjacentStepKey(steps, step.key, 1) : null;
            const panelId = `pldoc-section-panel-${grp.id}`;

            return (
              <section
                key={grp.id}
                ref={(el) => {
                  sectionRefs.current[stepKey] = el;
                }}
                className="scroll-mt-24 rounded-2xl border border-[#20252B]/10 bg-white shadow-[0_1px_2px_rgba(32,37,43,0.03)]"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(stepKey)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF8F4] rounded-t-2xl cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums ${
                        step?.complete
                          ? "bg-[#DCE8E6] text-[#1F4E4A]"
                          : activeStepKey === stepKey
                            ? "bg-[#20252B] text-white"
                            : "bg-[#EFEBE3] text-[#4E5866]"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h2 className="text-sm font-extrabold tracking-tight text-[#20252B]">
                          {grp.title}
                        </h2>
                        {isPartyBDisabled ? (
                          <span className="text-[11px] font-semibold text-[#A94D0E]">
                            {pl ? "Wykropkowane na wydruku" : "Dotted lines on printout"}
                          </span>
                        ) : (
                          step && (
                            <span className="text-[11px] font-medium text-[#626C7A] tabular-nums">
                              {step.summary}
                            </span>
                          )
                        )}
                      </div>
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
                    {isPartyBDisabled ? (
                      <p className="rounded-xl border border-dashed border-[#E98636]/55 bg-[#FDF1E5]/60 p-3.5 text-xs leading-relaxed text-[#4E5866]">
                        {pl
                          ? "Pola tej strony zostają wydrukowane jako czyste wykropkowane linie do wypełnienia ręcznie podczas spotkania."
                          : "This party's details will print as clean dotted lines to be filled in by hand at signing."}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {fields.map((field) => {
                          const val = values[field.key] ?? "";
                          const spanClass = field.halfWidth ? "sm:col-span-1" : "sm:col-span-2";
                          const inputId = `field-${template.slug}-${field.key}`;
                          const fieldLabel = pl
                            ? field.label
                            : (enMeta.fields[field.key] ?? field.label);

                          return (
                            <div key={field.key} className={spanClass}>
                              <label
                                htmlFor={inputId}
                                className="mb-1 block text-xs font-semibold text-[#4E5866]"
                              >
                                {fieldLabel}
                              </label>
                              {field.type === "textarea" ? (
                                <textarea
                                  id={inputId}
                                  rows={3}
                                  value={val}
                                  onChange={(e) => updateField(field.key, e.target.value)}
                                  className={`${STUDIO_INPUT_CLS} leading-relaxed`}
                                />
                              ) : field.type === "select" ? (
                                <select
                                  id={inputId}
                                  value={val}
                                  onChange={(e) => updateField(field.key, e.target.value)}
                                  className={STUDIO_INPUT_CLS}
                                >
                                  {(field.options ?? []).map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  id={inputId}
                                  type={field.type}
                                  value={val}
                                  step={field.type === "number" ? "any" : undefined}
                                  onChange={(e) => updateField(field.key, e.target.value)}
                                  className={`${STUDIO_INPUT_CLS} ${
                                    field.type === "number" ? "font-bold tabular-nums" : ""
                                  }`}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 border-t border-[#20252B]/8 pt-3">
                      {prevKey ? (
                        <button
                          type="button"
                          onClick={() => handleSelectStep(prevKey)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#20252B]/12 bg-[#FAF8F4] px-3 text-xs font-semibold text-[#20252B] hover:bg-[#EFEBE3] cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{pl ? "Wstecz" : "Back"}</span>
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
                          <span>{pl ? "Dalej" : "Next"}</span>
                          <ChevronRight className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setFullscreenOpen(true)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#DCE8E6] px-3.5 text-xs font-bold text-[#1F4E4A] hover:bg-[#cfe0dd] cursor-pointer"
                        >
                          <span>{pl ? "Sprawdź podgląd A4" : "Check A4 preview"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })}

          {/* Collapsible Handwritten SignaturePad */}
          <section className="rounded-2xl border border-[#20252B]/10 bg-white p-4 sm:px-5 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PenLine className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <span className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#20252B]">
                  {pl
                    ? "Podpis odręczny na dokumencie (opcjonalnie)"
                    : "Handwritten Signature on Document (optional)"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSignaturePad((v) => !v)}
                className="min-h-[34px] rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] hover:bg-[#FDF1E5] cursor-pointer whitespace-nowrap"
              >
                {showSignaturePad
                  ? pl
                    ? "Ukryj panel"
                    : "Hide pad"
                  : signatureDataUrl
                    ? pl
                      ? "Edytuj podpis"
                      : "Edit signature"
                    : pl
                      ? "Dodaj podpis"
                      : "Add signature"}
              </button>
            </div>
            {showSignaturePad && (
              <div className="mt-3">
                <SignaturePad
                  value={signatureDataUrl}
                  onChange={(url) => setSignatureDataUrl(url ?? null)}
                />
              </div>
            )}
          </section>

          {/* Soft Sage Legal Tip & Reset */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#1F4E4A]/18 bg-[#DCE8E6]/45 p-4 text-xs text-[#1F4E4A]">
            <div className="flex items-start gap-2.5 flex-1 min-w-[220px]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
              <p className="leading-relaxed">{pl ? template.legalTip : enMeta.legalTip}</p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/20 bg-white px-3 text-[11px] font-semibold text-[#20252B] hover:border-[#20252B]/40 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>{pl ? "Przywróć wzór" : "Reset template"}</span>
            </button>
          </div>

          {/* CalcuPDF Protective Legal Disclaimer */}
          <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 text-xs text-[#4E5866]">
            <div className="flex items-start gap-2.5">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-bold text-[#20252B]">{legal.title}</div>
                <p className="leading-relaxed">{legal.body}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Scaled A4 Preview Column */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar lg:pr-1.5 ${
            mobileView === "edit" ? "hidden lg:block" : "block"
          }`}
        >
          <DocumentPreviewPanel
            title={
              builtDoc.docTitle ||
              (pl ? "Dokument A4" : "A4 Document")
            }
            subtitle={
              builtDoc.docNumber
                ? `${builtDoc.docNumber} - ${pl ? `Podgląd A4 (${docLang.toUpperCase()})` : `Live A4 Preview (${docLang.toUpperCase()})`}`
                : pl
                  ? `Podgląd A4 (${docLang.toUpperCase()}) - Format 210 × 297 mm`
                  : `Live A4 Preview (${docLang.toUpperCase()}) - 210 × 297 mm`
            }
            metrics={[
              {
                label: pl ? "Postęp" : "Progress",
                value: `${completedSteps}/${steps.length}`,
                highlight: steps.length > 0 && completedSteps === steps.length,
              },
              {
                label: pl ? "Język" : "Language",
                value: docLang.toUpperCase(),
              },
              {
                label: pl ? "2. strona" : "2nd party",
                value: blankPartyB ? (pl ? "Wykropk." : "Blank") : pl ? "Wypełn." : "Filled",
              },
            ]}
            onExpand={() => setFullscreenOpen(true)}
            expandLabel={pl ? "Powiększ A4" : "Expand A4"}
          >
            <div data-testid="polish-doc-a4-preview">
              <ScaledA4Preview>
                <A4DocumentSheet
                  doc={builtDoc}
                  docLang={docLang}
                  signatureDataUrl={signatureDataUrl}
                />
              </ScaledA4Preview>
            </div>
          </DocumentPreviewPanel>
          <p className="mt-2 text-center text-[11px] text-[#626C7A]">{legal.compact}</p>
        </div>
      </div>

      {/* Prominent Mini AI Reply Assistant (sees non-sensitive document summary - never PESEL/ID/IBAN) */}
      <DocumentAiReplyAssistant
        docType="legal_doc"
        lang={pl ? "pl" : "en"}
        documentContext={{
          docTitle: pl ? template.title : enMeta.title,
          docNumber: builtDoc.docNumber || "-",
          sellerName: builtDoc.partyALines[0]?.replace(/^[^:]+:\s*/, "") || "",
          buyerName: blankPartyB
            ? ""
            : builtDoc.partyBLines[0]?.replace(/^[^:]+:\s*/, "") || "",
          issueDate: builtDoc.date || "",
          dueDateOrValidity: "",
          currency: "PLN",
          totalNetLabel: "",
          totalVatLabel: "",
          totalGrossLabel: "",
          vatExempt: false,
          paymentMethod: "",
          items: template.fields
            .filter(
              (f) =>
                (f.group === "amounts" || f.group === "details") &&
                !/pesel|dow[oó]d|iban|konto|nr\s*rachunku|bank/i.test(`${f.key} ${f.label}`)
            )
            .slice(0, 6)
            .map((f) => ({
              name: pl ? f.label : enMeta.fields[f.key] ?? f.label,
              qty: "",
              totalLabel: (values[f.key] || "").trim().slice(0, 60),
            }))
            .filter((item) => item.totalLabel.length > 0),
          notes: [builtDoc.city, builtDoc.docSubtitle].filter(Boolean).join(" - "),
        }}
      />

      {/* Desktop Sticky Action Bar */}
      <DocumentActionBar
        lang={pl ? "pl" : "en"}
        totalLabel={pl ? "Postęp" : "Progress"}
        totalValue={`${completedSteps}/${steps.length}`}
        saveStatus={saveStatus}
        savedJustNow={savedNotice}
        onSave={handleSaveToDeskQuick}
        onPreview={() => setFullscreenOpen(true)}
        onPrint={handleBrowserPrint}
        onDownloadPdf={handleExportPdf}
        exporting={exporting === "bundle" ? "pdf" : exporting}
        moreItems={moreActionItems}
        primaryLabel={pl ? "Pobierz PDF A4" : "Download A4 PDF"}
      />

      {/* Mobile Thumb-Zone Bottom Bar */}
      <MobileGeneratorBar
        activeMode={mobileView === "edit" ? "form" : "preview"}
        onSelectForm={() => setMobileView("edit")}
        onSelectPreview={() => setMobileView("preview")}
        onDownloadPdf={handleExportPdf}
        downloading={exporting !== null}
        totalLabel={`${completedSteps}/${steps.length}`}
        lang={pl ? "pl" : "en"}
      />

      {/* Fullscreen A4 Preview Modal */}
      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pl ? `Pełny podgląd: ${template.shortTitle}` : `Full preview: ${enMeta.shortTitle}`}
          className="no-print fixed inset-0 z-50 flex flex-col bg-[#20252B]/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullscreenOpen(false);
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#20252B] px-4 py-3 text-white">
            <span className="truncate text-sm font-bold">
              {pl ? template.shortTitle : enMeta.shortTitle} ({docLang.toUpperCase()})
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exporting !== null}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#E98636] px-3 text-xs font-bold text-[#20252B] hover:bg-[#f0954b] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? "Pobierz PDF" : "Download PDF"}</span>
              </button>
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label={pl ? "Zamknij podgląd A4" : "Close A4 preview"}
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
              <ScaledA4Preview>
                <A4DocumentSheet
                  doc={builtDoc}
                  docLang={docLang}
                  signatureDataUrl={signatureDataUrl}
                />
              </ScaledA4Preview>
            </div>
          </div>
        </div>
      )}

      {/* Off-screen 1:1 A4 Sheet for crisp 2x PDF/JPG export AND clean browser window.print() output */}
      <div className="print-a4-only">
        <div ref={exportRef}>
          <A4DocumentSheet
            doc={builtDoc}
            docLang={docLang}
            signatureDataUrl={signatureDataUrl}
          />
        </div>
        {companionProtocolDoc && (
          <div ref={protocolBundleRef} className="no-print">
            <A4DocumentSheet
              doc={companionProtocolDoc}
              docLang={docLang}
              signatureDataUrl={signatureDataUrl}
            />
          </div>
        )}
      </div>

      <SaveToast
        message={
          saveError ||
          (savedNotice
            ? pl
              ? "Dokument zapisany lokalnie w Moim Biurku"
              : "Document saved locally to My Desk"
            : null)
        }
        variant={saveError ? "error" : "success"}
        actionLabel={saveError ? undefined : pl ? "Otwórz Biurko" : "Open Desk"}
        onAction={saveError ? undefined : () => router.push("/#moje-biurko")}
        onDismiss={() => {
          setSavedNotice(false);
          setSaveError(null);
        }}
      />
    </div>
  );
}
