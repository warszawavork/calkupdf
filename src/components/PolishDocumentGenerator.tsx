"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Download,
  FileCheck2,
  Image as ImageIcon,
  Layers,
  PenLine,
  RotateCcw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { MobileA4PreviewSheet } from "@/components/MobileA4PreviewSheet";
import { SaveToast } from "@/components/SaveToast";
import {
  buildPolishDocument,
  BuiltPolishDocument,
  getDefaultFieldValues,
  getPolishDocTemplate,
  PolishDocField,
  PolishDocSlug,
} from "@/data/polishDocuments";
import {
  exportElementToJpg,
  exportElementToPdf,
  exportElementsToMultiPagePdf,
} from "@/lib/exportDocument";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";
import { PL_DOC_DRAFTS_STORAGE_KEY } from "@/lib/workspaceShortcuts";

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

function writeSavedDraft(draft: SavedPolishDocDraft): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(PL_DOC_DRAFTS_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SavedPolishDocDraft>) : {};
    map[draft.slug] = draft;
    localStorage.setItem(PL_DOC_DRAFTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* ignore storage quota errors */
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
  signatureDataUrl,
}: {
  doc: BuiltPolishDocument;
  signatureDataUrl?: string | null;
}) {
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
            Miejscowość: <strong style={{ color: "#0F172A" }}>{doc.city}</strong>
          </span>
          <span style={{ fontWeight: 700, color: "#B45309", letterSpacing: "0.04em" }}>
            {doc.docNumber.toUpperCase()}
          </span>
          <span>
            Data: <strong style={{ color: "#0F172A" }}>{doc.date}</strong>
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
                  alt="Podpis odręczny"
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
                  alt="Podpis odręczny"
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
  );
}

export function PolishDocumentGenerator({ slug }: PolishDocumentGeneratorProps) {
  const router = useRouter();
  const matchedTemplate = getPolishDocTemplate(slug);
  const template = matchedTemplate ?? getPolishDocTemplate("umowa-najmu-mieszkania")!;

  const [values, setValues] = useState<Record<string, string>>(() =>
    getDefaultFieldValues(template)
  );
  const [blankPartyB, setBlankPartyB] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | "bundle" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [previewScale, setPreviewScale] = useState(0.55);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [showSignaturePad, setShowSignaturePad] = useState(false);

  const previewWrapperRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const protocolBundleRef = useRef<HTMLDivElement>(null);
  const canBundleWithProtocol =
    template.slug === "umowa-najmu-mieszkania" ||
    template.slug === "najem-okazjonalny-pakiet";

  const supportsBlankPartyB = useMemo(
    () => template.fields.some((f) => f.blankablePartyB),
    [template.fields]
  );

  useEffect(() => {
    if (!matchedTemplate) return;
    const timer = window.setTimeout(() => {
      const saved = readSavedDraft(matchedTemplate.slug);
      if (saved && saved.values) {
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
    const el = previewWrapperRef.current;
    if (!el) return;
    const updateScale = () => {
      if (el.clientWidth > 0) {
        setPreviewScale(Math.min(1, el.clientWidth / A4_WIDTH));
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!dirty || !matchedTemplate) return;
    const timer = window.setTimeout(() => {
      writeSavedDraft({
        slug: matchedTemplate.slug,
        title: matchedTemplate.shortTitle,
        partyLabel: derivePartySummary(
          matchedTemplate.fields,
          values,
          matchedTemplate.shortTitle
        ),
        updatedAt: new Date().toISOString(),
        blankPartyB,
        values,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [blankPartyB, dirty, matchedTemplate, values]);

  const builtDoc = useMemo(
    () => buildPolishDocument(template, values, blankPartyB),
    [blankPartyB, template, values]
  );

  const companionProtocolDoc = useMemo(() => {
    if (!canBundleWithProtocol) return null;
    const protoTemplate = getPolishDocTemplate("protokol-zdawczo-odbiorczy-mieszkania");
    if (!protoTemplate) return null;
    return buildPolishDocument(
      protoTemplate,
      {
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
        keysList: "...... szt. kluczy do drzwi, ...... pestek/kart, ...... pilotów",
        equipmentNotes: "Stan lokalu, wyposażenie i uwagi do wypełnienia przy przekazaniu kluczy.",
      },
      blankPartyB
    );
  }, [blankPartyB, canBundleWithProtocol, values]);

  const handleSaveToDeskQuick = () => {
    writeSavedDraft({
      slug: template.slug,
      title: template.shortTitle,
      partyLabel: derivePartySummary(template.fields, values, template.shortTitle),
      updatedAt: new Date().toISOString(),
      blankPartyB,
      values,
    });
    setDirty(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3800);
  };

  useGeneratorShortcuts({
    onSave: handleSaveToDeskQuick,
    onPrint: () => {
      if (!exportRef.current) return;
      handleSaveToDeskQuick();
      setExporting("pdf");
      void exportElementToPdf(exportRef.current, template.slug).finally(() => setExporting(null));
    },
  });

  if (!matchedTemplate) {
    return null;
  }

  const updateField = (key: string, nextVal: string) => {
    setDirty(true);
    setValues((prev) => ({ ...prev, [key]: nextVal }));
  };

  const applyPreset = (presetValues: Record<string, string>) => {
    setDirty(true);
    setValues((prev) => ({ ...prev, ...presetValues }));
  };

  const handleSaveToDesk = () => {
    writeSavedDraft({
      slug: template.slug,
      title: template.shortTitle,
      partyLabel: derivePartySummary(template.fields, values, template.shortTitle),
      updatedAt: new Date().toISOString(),
      blankPartyB,
      values,
    });
    setDirty(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3800);
  };

  const handleResetDefaults = () => {
    const today = new Date().toISOString().slice(0, 10);
    setValues({ ...getDefaultFieldValues(template), date: today });
    setBlankPartyB(false);
    setDirty(true);
  };

  const handleExportPdf = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, template.slug);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJpg = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, template.slug);
    } finally {
      setExporting(null);
    }
  };

  const handleExportBundlePdf = async () => {
    if (!exportRef.current || !protocolBundleRef.current) return;
    handleSaveToDesk();
    setExporting("bundle");
    try {
      await exportElementsToMultiPagePdf(
        [exportRef.current, protocolBundleRef.current],
        `${template.slug}_z_protokolem`
      );
    } finally {
      setExporting(null);
    }
  };

  const groupLabels: Array<{ id: PolishDocField["group"]; title: string }> = [
    { id: "meta", title: "Nagłówek i data dokumentu" },
    { id: "partyA", title: template.partyATitle },
    { id: "partyB", title: template.partyBTitle },
    { id: "amounts", title: "Kwoty, stawki i rozliczenia" },
    { id: "details", title: "Treść i szczegóły" },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      {/* Top Action Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            href="/dokumenty"
            aria-label="Wróć do Centrum Dokumentów"
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] shadow-xs hover:bg-slate-50 dark:hover:bg-white/[0.06] hover:text-slate-950 dark:hover:text-[#F6F5F2]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
              {template.hubTag} · A4 PDF i JPG
            </div>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              {template.title}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#9CA6B8] max-w-2xl">
              {template.legalBasis}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveToDesk}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50 dark:bg-[#DFB36B]/15 px-3.5 py-2 text-xs font-bold text-amber-950 dark:text-[#F5DCAB] hover:border-amber-400 hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            {savedNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Zapisano!</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
                <span>{dirty ? "Zapisz do Biurka •" : "Zapisz do Biurka"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportJpg}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ImageIcon className="h-4 w-4" />
            <span>{exporting === "jpg" ? "Eksport..." : "Pobierz JPG"}</span>
          </button>

          {canBundleWithProtocol && (
            <button
              type="button"
              onClick={handleExportBundlePdf}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900 dark:border-[#E4AB52]/40 bg-slate-900 dark:bg-[#141923] px-3.5 py-2 text-xs font-bold text-amber-300 dark:text-[#F5DCAB] hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Layers className="h-4 w-4" />
              <span>
                {exporting === "bundle" ? "Składam pakiet..." : "Umowa + Protokół PDF"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-amber-700 hover:to-orange-600 transition-all disabled:opacity-60 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>{exporting === "pdf" ? "Generuję PDF..." : "Pobierz PDF A4"}</span>
          </button>
        </div>
      </div>

      {/* Presets & Blank Party Mode Row */}
      {(template.presets?.length || supportsBlankPartyB) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-3.5 sm:px-5">
          {template.presets && template.presets.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#8E98AA] mr-1">
                Wariant:
              </span>
              {template.presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.values)}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-[#DFB36B]/12 hover:text-slate-950 dark:hover:text-[#F6F5F2] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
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
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                blankPartyB
                  ? "border-amber-500 bg-amber-50 dark:bg-[#DFB36B]/15 text-amber-950 dark:text-[#F5DCAB]"
                  : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:border-slate-300"
              }`}
            >
              {blankPartyB ? (
                <PenLine className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
              ) : (
                <FileCheck2 className="h-3.5 w-3.5 text-slate-500 dark:text-[#9CA6B8]" />
              )}
              <span>
                {blankPartyB
                  ? "Tryb: puste wykropkowane linie na 2. stronę"
                  : "Wykropkuj 2. stronę (do wpisania długopisem)"}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Main Split Editor + Live A4 Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Form Column */}
        <div className="lg:col-span-6 space-y-4">
          {groupLabels.map((grp) => {
            const fields = template.fields.filter((f) => f.group === grp.id);
            if (fields.length === 0) return null;
            const isPartyBDisabled = grp.id === "partyB" && blankPartyB;

            return (
              <section
                key={grp.id}
                className="card-3d rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-5"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                    {grp.title}
                  </h2>
                  {isPartyBDisabled && (
                    <span className="text-[11px] font-semibold text-amber-700 dark:text-[#E4AB52]">
                      Wykropkowane na wydruku
                    </span>
                  )}
                </div>

                {isPartyBDisabled ? (
                  <p className="rounded-xl border border-dashed border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50/40 dark:bg-[#DFB36B]/10 p-3.5 text-xs text-slate-600 dark:text-[#A7B1C2]">
                    Pola tej strony zostają wydrukowane jako czyste wykropkowane linie do
                    wypełnienia ręcznie podczas spotkania.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {fields.map((field) => {
                      const val = values[field.key] ?? "";
                      const spanClass = field.halfWidth ? "sm:col-span-1" : "sm:col-span-2";
                      const inputId = `field-${template.slug}-${field.key}`;

                      return (
                        <div key={field.key} className={spanClass}>
                          <label
                            htmlFor={inputId}
                            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]"
                          >
                            {field.label}
                          </label>
                          {field.type === "textarea" ? (
                            <textarea
                              id={inputId}
                              rows={3}
                              value={val}
                              onChange={(e) => updateField(field.key, e.target.value)}
                              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                            />
                          ) : field.type === "select" ? (
                            <select
                              id={inputId}
                              value={val}
                              onChange={(e) => updateField(field.key, e.target.value)}
                              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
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
                              className={`w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none ${
                                field.type === "number" ? "font-bold tabular-nums" : ""
                              }`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {/* Collapsible Handwritten SignaturePad */}
          <section className="card-3d rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PenLine className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-[#F6F5F2]">
                  Podpis odręczny na dokumencie (opcjonalnie)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSignaturePad((v) => !v)}
                className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-[#C5CDD9] hover:border-amber-400 cursor-pointer"
              >
                {showSignaturePad
                  ? "Ukryj panel"
                  : signatureDataUrl
                    ? "Edytuj podpis"
                    : "Dodaj podpis"}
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

          {/* Legal Tip & Reset */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 text-xs text-slate-700 dark:text-[#C5CDD9]">
            <div className="flex items-start gap-2.5 flex-1 min-w-[220px]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="leading-relaxed">{template.legalTip}</p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2] hover:text-slate-950 dark:hover:text-[#F6F5F2] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Przywróć wzór
            </button>
          </div>
        </div>

        {/* Live Scaled A4 Preview Column */}
        <div className="lg:col-span-6 lg:sticky lg:top-24">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA6B8]">
            <span className="font-bold text-slate-700 dark:text-[#C5CDD9]">Podgląd dokumentu A4 na żywo</span>
            <span className="tabular-nums">Format 210 × 297 mm</span>
          </div>
          <div
            ref={previewWrapperRef}
            data-testid="polish-doc-a4-preview"
            className="w-full overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-100/70 dark:bg-[#141923] p-2 sm:p-3"
          >
            <div
              className="mx-auto bg-white shadow-lg ring-1 ring-slate-900/10"
              style={{
                width: `${Math.round(A4_WIDTH * previewScale)}px`,
                height: `${Math.round(A4_HEIGHT * previewScale)}px`,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${A4_WIDTH}px`,
                  height: `${A4_HEIGHT}px`,
                  transform: `scale(${previewScale})`,
                  transformOrigin: "top left",
                }}
              >
                <A4DocumentSheet doc={builtDoc} signatureDataUrl={signatureDataUrl} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden 1:1 Off-screen A4 Sheet for crisp 2x PNG->PDF / JPG export */}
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
        <div ref={exportRef}>
          <A4DocumentSheet doc={builtDoc} signatureDataUrl={signatureDataUrl} />
        </div>
        {companionProtocolDoc && (
          <div ref={protocolBundleRef}>
            <A4DocumentSheet doc={companionProtocolDoc} signatureDataUrl={signatureDataUrl} />
          </div>
        )}
      </div>

      <MobileA4PreviewSheet
        triggerLabel="Podgląd A4"
        title={template.shortTitle}
        onDownloadPdf={handleExportPdf}
        onDownloadJpg={handleExportJpg}
        busy={exporting === "bundle" ? "pdf" : exporting}
      >
        <A4DocumentSheet doc={builtDoc} signatureDataUrl={signatureDataUrl} />
      </MobileA4PreviewSheet>

      <SaveToast
        message={savedNotice ? "Dokument zapisany w Moim Biurku" : null}
        actionLabel="Otwórz Biurko"
        onAction={() => router.push("/#moje-biurko")}
        onDismiss={() => setSavedNotice(false)}
      />
    </div>
  );
}
