"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  FileText,
  Upload,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Copy,
  Check,
  Sparkles,
  RotateCcw,
  Edit3,
  ListChecks,
  Layers,
  AlertTriangle,
  Plus,
  BookmarkPlus,
  Trash2,
  Building2,
  Info,
  SlidersHorizontal,
  SearchCheck,
  Image as ImageIcon,
  FolderOpen,
  X,
  Clock,
  ChevronDown,
  Eye,
  Stamp,
  Mail,
  MessageCircle,
  Printer,
  PenTool,
} from "lucide-react";

const SignaturePad = dynamic(
  () => import("@/components/SignaturePad").then((m) => m.SignaturePad),
  { ssr: false }
);
import {
  autoDetectContractFields,
  deleteCustomContractTemplate,
  extractConditionalClauses,
  extractContractFields,
  loadDeskContractById,
  loadSavedContractTemplates,
  reflowUploadedContractText,
  renderFilledContract,
  resolveConditionalClauses,
  saveCustomContractTemplate,
  saveDeskContract,
  STARTER_CONTRACT_TEMPLATES,
  type ContractField,
  type ContractToken,
  type SavedCustomContractTemplate,
} from "@/lib/smartContractFiller";
import {
  A4_CONTRACT_CONT_BODY_PX,
  A4_CONTRACT_HEIGHT_PX,
  A4_CONTRACT_MARGIN_X_PX,
  A4_CONTRACT_PAGE1_BODY_PX,
  A4_CONTRACT_SIGNATURE_HEIGHT_PX,
  A4_CONTRACT_TEXT_WIDTH_PX,
  A4_CONTRACT_WIDTH_PX,
  buildContractLayoutBlocks,
  paginateContractSheets,
  polishContractTypography,
  type ContractLayoutBlock,
} from "@/lib/contractLayoutEngine";
import { readFullBookFileInBrowser } from "@/lib/clientDocumentReader";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import {
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_STYLE,
  type OfferStyle,
} from "@/types/offer";
import {
  loadActiveEmployeeId,
  loadCompanyEmployees,
} from "@/lib/companyTeam";

interface LoadedCompanyBranding {
  companyName: string;
  companyNip: string;
  contactAddress: string;
  contactPhone: string;
  contactEmail: string;
  accentColor: string;
  logoDataUrl: string | null;
  stampImageDataUrl: string | null;
  signatureDataUrl: string | null;
  employeeName: string;
}

function readLocalCompanyBranding(): LoadedCompanyBranding | null {
  if (typeof window === "undefined") return null;
  try {
    const rawCompany = localStorage.getItem(STORAGE_KEY_COMPANY);
    const rawStyle = localStorage.getItem(STORAGE_KEY_STYLE);
    const company = rawCompany ? (JSON.parse(rawCompany) as Record<string, string>) : {};
    const style = rawStyle ? (JSON.parse(rawStyle) as Partial<OfferStyle>) : {};
    const employees = loadCompanyEmployees();
    const activeEmpId = loadActiveEmployeeId();
    const activeEmp =
      employees.find((e) => e.id === activeEmpId) ?? employees[0] ?? null;

    const companyName = String(company.companyName ?? "").trim();
    const companyNip = String(company.companyNip ?? "").trim();
    const contactAddress = String(company.contactAddress ?? "").trim();
    const contactPhone = String(company.contactPhone ?? "").trim();
    const contactEmail = String(company.contactEmail ?? "").trim();
    const logoDataUrl =
      typeof style.logoDataUrl === "string" && style.logoDataUrl ? style.logoDataUrl : null;
    const stampImageDataUrl =
      typeof style.stampImageDataUrl === "string" && style.stampImageDataUrl
        ? style.stampImageDataUrl
        : null;
    const signatureDataUrl =
      activeEmp?.signatureDataUrl ||
      (typeof style.signatureDataUrl === "string" && style.signatureDataUrl
        ? style.signatureDataUrl
        : null);

    if (
      !companyName &&
      !companyNip &&
      !contactAddress &&
      !logoDataUrl &&
      !stampImageDataUrl &&
      !signatureDataUrl
    ) {
      return null;
    }

    return {
      companyName,
      companyNip,
      contactAddress,
      contactPhone,
      contactEmail,
      accentColor:
        typeof style.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(style.accentColor)
          ? style.accentColor
          : "#E98636",
      logoDataUrl,
      stampImageDataUrl,
      signatureDataUrl,
      employeeName: activeEmp?.fullName || "",
    };
  } catch {
    return null;
  }
}

export function SmartContractFillerClient() {
  const [activeTemplateId, setActiveTemplateId] = useState<string>(
    STARTER_CONTRACT_TEMPLATES[0].id
  );
  const [rawTemplate, setRawTemplate] = useState<string>(
    STARTER_CONTRACT_TEMPLATES[0].text
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [surveyMode, setSurveyMode] = useState<"step" | "all">("step");
  const [mobilePane, setMobilePane] = useState<"survey" | "preview">("survey");
  const [stepIndex, setStepIndex] = useState(0);

  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [clausesExpanded, setClausesExpanded] = useState(false);

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [copied, setCopied] = useState(false);
  const [demoExportNotice, setDemoExportNotice] = useState(false);

  const [enabledClauses, setEnabledClauses] = useState<Record<string, boolean>>({});
  const [savedTemplates, setSavedTemplates] = useState<SavedCustomContractTemplate[]>([]);
  const [savingTitle, setSavingTitle] = useState("");
  const [showSaveBar, setShowSaveBar] = useState(false);

  const [companyBranding, setCompanyBranding] = useState<LoadedCompanyBranding | null>(null);
  const [applyBrandingToA4, setApplyBrandingToA4] = useState(true);
  const [companyPrefillNotice, setCompanyPrefillNotice] = useState<{
    text: string;
    emptyProfile?: boolean;
  } | null>(null);

  const [nipLookupLoadingKey, setNipLookupLoadingKey] = useState<string | null>(null);
  const [nipLookupStatus, setNipLookupStatus] = useState<string | null>(null);
  const [selectedSnippet, setSelectedSnippet] = useState<{
    start: number;
    end: number;
    text: string;
  } | null>(null);
  const [customFieldName, setCustomFieldName] = useState("");
  const [autoDetectNotice, setAutoDetectNotice] = useState<string | null>(null);
  const [deskDocId, setDeskDocId] = useState<string | null>(null);
  const [deskSavedNotice, setDeskSavedNotice] = useState<string | null>(null);
  const [customSignatureUrl, setCustomSignatureUrl] = useState<string | null>(null);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [aiPolishing, setAiPolishing] = useState(false);
  const [aiPolishNotice, setAiPolishNotice] = useState<string | null>(null);
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [docAccentColor, setDocAccentColor] = useState<string>("#E98636");
  const [customWatermarkEnabled, setCustomWatermarkEnabled] = useState(false);
  const [customWatermarkText, setCustomWatermarkText] = useState("POUFNE");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const a4SheetRef = useRef<HTMLDivElement | null>(null);
  const measureContainerRef = useRef<HTMLDivElement | null>(null);
  const templateTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeTokenRef = useRef<HTMLElement | null>(null);
  const userNavigatedStepRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSavedTemplates(loadSavedContractTemplates());
      setCompanyBranding(readLocalCompanyBranding());
      try {
        const params = new URLSearchParams(window.location.search);
        const docId = params.get("id");
        if (docId) {
          const found = loadDeskContractById(docId);
          if (found) {
            setDeskDocId(found.id);
            setActiveTemplateId(found.templateId || "custom");
            setRawTemplate(found.rawTemplate);
            setValues(found.values || {});
            setEnabledClauses(found.enabledClauses || {});
            if (found.accentColor) setDocAccentColor(found.accentColor);
            if (typeof found.watermarkEnabled === "boolean") {
              setCustomWatermarkEnabled(found.watermarkEnabled);
            }
            if (typeof found.watermarkText === "string") {
              setCustomWatermarkText(found.watermarkText);
            }
            setIsDemoMode(false);
          }
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const conditionalClauses = useMemo(
    () => extractConditionalClauses(rawTemplate),
    [rawTemplate]
  );
  const resolvedTemplate = useMemo(
    () => resolveConditionalClauses(rawTemplate, enabledClauses),
    [rawTemplate, enabledClauses]
  );
  const parsed = useMemo(
    () => extractContractFields(resolvedTemplate),
    [resolvedTemplate]
  );
  const layoutBlocks = useMemo(
    () => buildContractLayoutBlocks(parsed),
    [parsed]
  );
  const sheets = useMemo(
    () =>
      paginateContractSheets(layoutBlocks, measuredHeights, {
        page1BodyPx: A4_CONTRACT_PAGE1_BODY_PX,
        contBodyPx: A4_CONTRACT_CONT_BODY_PX,
        signatureHeightPx: A4_CONTRACT_SIGNATURE_HEIGHT_PX,
      }),
    [layoutBlocks, measuredHeights]
  );
  const outlineEntries = useMemo(() => {
    const entries: Array<{ id: string; label: string; pageNumber: number }> = [];
    for (const sheet of sheets) {
      for (const b of sheet.blocks) {
        if (b.kind === "heading" && b.outlineLabel) {
          entries.push({
            id: b.id,
            label: b.outlineLabel,
            pageNumber: sheet.pageNumber,
          });
        }
      }
    }
    return entries;
  }, [sheets]);

  // Measure real rendered DOM heights of every layout block offscreen at exact A4 text width (658px)
  useEffect(() => {
    const container = measureContainerRef.current;
    if (!container) return;
    const raf = window.requestAnimationFrame(() => {
      const nodes = container.querySelectorAll<HTMLElement>("[data-measure-id]");
      if (nodes.length === 0) return;
      const next: Record<string, number> = {};
      nodes.forEach((el) => {
        const id = el.getAttribute("data-measure-id");
        if (!id) return;
        const rectH = el.getBoundingClientRect().height;
        if (rectH <= 0) return; // never cache hidden/zero DOM readings
        const style = window.getComputedStyle(el);
        const mt = parseFloat(style.marginTop || "0") || 0;
        const mb = parseFloat(style.marginBottom || "0") || 0;
        next[id] = Math.ceil(rectH + mt + mb);
      });
      if (Object.keys(next).length === 0) return;
      setMeasuredHeights((prev) => {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(next);
        let changed = prevKeys.length !== nextKeys.length;
        if (!changed) {
          for (const k of nextKeys) {
            if (Math.abs((prev[k] ?? 0) - next[k]) > 2) {
              changed = true;
              break;
            }
          }
        }
        return changed ? next : prev;
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [layoutBlocks, values, mobilePane]);

  const totalFields = parsed.fields.length;
  const filledCount = useMemo(
    () =>
      parsed.fields.filter((f) => Boolean((values[f.key] ?? "").trim())).length,
    [parsed.fields, values]
  );
  const firstMissingIndex = useMemo(
    () => parsed.fields.findIndex((f) => !(values[f.key] ?? "").trim()),
    [parsed.fields, values]
  );
  const progressPct =
    totalFields > 0 ? Math.round((filledCount / totalFields) * 100) : 0;

  const safeStepIndex = Math.min(
    Math.max(0, stepIndex),
    Math.max(0, totalFields - 1)
  );
  const currentField: ContractField | null = parsed.fields[safeStepIndex] ?? null;
  const currentFieldKey = currentField?.key ?? "";

  useEffect(() => {
    if (!currentFieldKey || !userNavigatedStepRef.current) return;
    userNavigatedStepRef.current = false;
    const node = activeTokenRef.current;
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [currentFieldKey, surveyMode, mobilePane]);

  const activeTemplateTitle = useMemo(() => {
    const starter = STARTER_CONTRACT_TEMPLATES.find((t) => t.id === activeTemplateId);
    if (starter) return starter.title;
    const saved = savedTemplates.find((s) => s.id === activeTemplateId);
    if (saved) return saved.title;
    return "Własny dokument";
  }, [activeTemplateId, savedTemplates]);

  const handleSelectStarter = (id: string) => {
    const found = STARTER_CONTRACT_TEMPLATES.find((t) => t.id === id);
    if (!found) return;
    setActiveTemplateId(found.id);
    setRawTemplate(found.text);
    setValues({});
    setIsDemoMode(false);
    setDemoExportNotice(false);
    setStepIndex(0);
    setTemplateDrawerOpen(false);
    setUploadError(null);
    setNipLookupStatus(null);
  };

  const handleLoadDemo = () => {
    const found = STARTER_CONTRACT_TEMPLATES.find((t) => t.id === activeTemplateId);
    if (found) {
      setValues({ ...found.demoValues });
    } else {
      const generated: Record<string, string> = {};
      parsed.fields.forEach((f, idx) => {
        generated[f.key] =
          f.inputType === "date" ? "2026-12-30" : `Przykładowa wartość #${idx + 1}`;
      });
      setValues(generated);
    }
    setIsDemoMode(true);
    setDemoExportNotice(false);
  };

  const handleClearValues = () => {
    setValues({});
    setIsDemoMode(false);
    setDemoExportNotice(false);
    setNipLookupStatus(null);
    setStepIndex(0);
  };

  const handleFieldChange = (key: string, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (isDemoMode) setIsDemoMode(false);
  };

  const handlePrefillMyCompany = () => {
    setCompanyPrefillNotice(null);
    const fresh = readLocalCompanyBranding();
    setCompanyBranding(fresh);
    if (!fresh || (!fresh.companyName && !fresh.companyNip && !fresh.contactAddress)) {
      setCompanyPrefillNotice({
        text: "Nie masz jeszcze zapisanych danych firmy w tym urządzeniu.",
        emptyProfile: true,
      });
      return;
    }

    const updates: Record<string, string> = {};
    for (const f of parsed.fields) {
      const k = f.key;
      if (
        fresh.companyName &&
        (f.partyRole === "party1" || /(nazwa_firmy)/.test(k)) &&
        !/(adres|nip|pesel|konto)/.test(k)
      ) {
        updates[k] = fresh.companyName;
      } else if (fresh.contactAddress && f.partyRole === "party1" && /adres/.test(k)) {
        updates[k] = fresh.contactAddress;
      } else if (fresh.companyNip && (f.partyRole === "party1" || k === "nip") && f.isNipField) {
        updates[k] = fresh.companyNip;
      }
    }

    const count = Object.keys(updates).length;
    setApplyBrandingToA4(true);
    if (count === 0) {
      setCompanyPrefillNotice({
        text: "Zastosowano logo i dane firmowe na nagłówku A4 (pola tekstowe tego wzoru nie wymagają NIP/nazwy Strony 1).",
      });
    } else {
      setValues((prev) => ({ ...prev, ...updates }));
      setIsDemoMode(false);
      setCompanyPrefillNotice({
        text: `Wstawiono ${count} pól z Ustawień Firmy + branding na kartkę A4.`,
      });
    }
  };

  const handleNipLookup = async (field: ContractField) => {
    const rawNip = (values[field.key] ?? "").trim();
    if (!rawNip) {
      setNipLookupStatus("Wpisz najpierw 10-cyfrowy numer NIP.");
      return;
    }
    setNipLookupLoadingKey(field.key);
    setNipLookupStatus(null);
    try {
      const res = await fetch(
        `/api/vat-check?nip=${encodeURIComponent(rawNip)}`,
        { method: "GET" }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        nip?: string;
        name?: string;
        workingAddress?: string;
        statusVat?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setNipLookupStatus(
          data.error || "Nie znaleziono firmy o tym numerze NIP na Białej Liście MF."
        );
        return;
      }

      const updates: Record<string, string> = {};
      if (data.nip) updates[field.key] = data.nip;

      const targetRole = field.partyRole;
      for (const candidate of parsed.fields) {
        if (candidate.key === field.key) continue;
        if (targetRole && candidate.partyRole !== targetRole) continue;
        if (
          data.name &&
          /(nazwa|imie|firma)/.test(candidate.key) &&
          !/(adres|nip|pesel)/.test(candidate.key)
        ) {
          updates[candidate.key] = data.name;
        } else if (data.workingAddress && /adres/.test(candidate.key)) {
          updates[candidate.key] = data.workingAddress;
        }
      }

      setValues((prev) => ({ ...prev, ...updates }));
      setIsDemoMode(false);
      const filledExtra = Object.keys(updates).length;
      setNipLookupStatus(
        `Pobrano z MF (${data.statusVat || "Podatnik"}): ${data.name}. Uzupełniono ${filledExtra} pola.`
      );
    } catch {
      setNipLookupStatus("Chwilowy problem z połączeniem z Białą Listą VAT MF.");
    } finally {
      setNipLookupLoadingKey(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const result = await readFullBookFileInBrowser(file);
      if (!result.ok) {
        setUploadError(result.error);
        return;
      }
      if (result.isLikelyScannedPdf) {
        setUploadError(
          "Ten plik PDF wygląda na skan (brak warstwy tekstowej). Wgraj DOCX, TXT lub wklej tekst w edytorze."
        );
        return;
      }
      const joined = polishContractTypography(
        reflowUploadedContractText(result.pages.map((p) => p.text).join("\n\n"))
      );
      setMeasuredHeights({});
      const initialFields = extractContractFields(joined).fields.length;
      if (initialFields === 0) {
        const auto = autoDetectContractFields(joined);
        setActiveTemplateId("custom");
        setRawTemplate(auto.templatedText);
        setValues({});
        setIsDemoMode(false);
        setStepIndex(0);
        setTemplateDrawerOpen(false);
        setAutoDetectNotice(
          auto.detectedCount > 0
            ? `Wykryłem automatycznie ${auto.detectedCount} miejsc do wypełnienia (daty, NIP, kwoty itp.). Możesz też zaznaczyć myszką inne fragmenty poniżej.`
            : "Wgrałem dokument. Zaznacz myszką dowolne słowo poniżej i zamień je w kafelek do wypełnienia."
        );
        setEditorModalOpen(true);
      } else {
        setActiveTemplateId("custom");
        setRawTemplate(joined);
        setValues({});
        setIsDemoMode(false);
        setStepIndex(0);
        setTemplateDrawerOpen(false);
        setAutoDetectNotice(null);
      }
    } catch {
      setUploadError(
        "Nie udało się odczytać tego pliku. Obsługiwane formaty: PDF, DOCX, TXT i MD."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleInsertPlaceholder = () => {
    const ta = templateTextareaRef.current;
    const snippet = "{{Nowe pole}}";
    if (!ta) {
      setRawTemplate((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = ta.selectionStart ?? rawTemplate.length;
    const end = ta.selectionEnd ?? rawTemplate.length;
    const next = rawTemplate.slice(0, start) + snippet + rawTemplate.slice(end);
    setRawTemplate(next);
    window.setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + 2, start + snippet.length - 2);
    }, 0);
  };

  const handleAutoDetectInEditor = () => {
    const auto = autoDetectContractFields(rawTemplate);
    if (auto.detectedCount === 0) {
      setAutoDetectNotice(
        "Nie znaleziono dodatkowych dat, NIP-ów ani kwot. Zaznacz myszką dowolny fragment tekstu, aby zamienić go w kafelek."
      );
      return;
    }
    setActiveTemplateId("custom");
    setRawTemplate(auto.templatedText);
    setAutoDetectNotice(
      `Automatycznie zamieniono ${auto.detectedCount} miejsc na kafelki do wypełnienia!`
    );
  };

  const handleConvertSelectionToField = () => {
    if (!selectedSnippet) return;
    const label = customFieldName.trim() || selectedSnippet.text.slice(0, 32);
    const replacement = `{{${label}}}`;
    const exactPhrase = selectedSnippet.text;
    // Automatically replace ALL identical occurrences across the document so user never types the same value twice
    const escaped = exactPhrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const globalRx = new RegExp(escaped, "g");
    const matches = rawTemplate.match(globalRx)?.length ?? 1;
    const next =
      matches > 1
        ? rawTemplate.replace(globalRx, replacement)
        : rawTemplate.slice(0, selectedSnippet.start) +
          replacement +
          rawTemplate.slice(selectedSnippet.end);
    setActiveTemplateId("custom");
    setRawTemplate(next);
    setSelectedSnippet(null);
    setCustomFieldName("");
    setAutoDetectNotice(
      matches > 1
        ? `Dodano kafelek {{${label}}} - automatycznie połączono ${matches} identyczne wystąpienia (wpisujesz raz!).`
        : `Dodano nowy kafelek: {{${label}}}`
    );
  };

  const handleSaveCustomTemplate = () => {
    if (!rawTemplate.trim()) return;
    const updated = saveCustomContractTemplate(
      savingTitle || activeTemplateTitle,
      rawTemplate
    );
    setSavedTemplates(updated);
    setSavingTitle("");
    setShowSaveBar(false);
  };

  const handleSaveToDesk = () => {
    const id = deskDocId || `sc_${Date.now().toString(36)}`;
    const firstParty =
      Object.entries(values).find(
        ([k, v]) => v.trim() && /(nazwa|imie)/.test(k)
      )?.[1]?.trim() || "";
    const title = firstParty
      ? `${activeTemplateTitle} - ${firstParty.slice(0, 32)}`
      : activeTemplateTitle;
    saveDeskContract({
      id,
      title,
      templateId: activeTemplateId,
      rawTemplate,
      values,
      enabledClauses,
      accentColor: docAccentColor,
      watermarkEnabled: customWatermarkEnabled,
      watermarkText: customWatermarkText,
      filledCount,
      totalFields,
    });
    setDeskDocId(id);
    setDeskSavedNotice(`Zapisano "${title}" w Moim Biurku!`);
  };

  const handleAiPolishAndDetect = () => {
    if (aiPolishing || !rawTemplate.trim()) return;
    setAiPolishing(true);
    setAiPolishNotice(null);
    try {
      // Pure deterministic local formatting & field detection on 100% of the document
      // (zero Lisek chat persona, zero truncation on 20+ page contracts, 0 AI quota cost)
      const reflowed = polishContractTypography(reflowUploadedContractText(rawTemplate));
      const existingFields = extractContractFields(reflowed).fields.length;
      const auto =
        existingFields === 0
          ? autoDetectContractFields(reflowed)
          : { templatedText: reflowed, detectedCount: 0, deduplicatedCount: 0 };

      setActiveTemplateId("custom");
      setRawTemplate(auto.templatedText);
      setMeasuredHeights({});
      setAiPolishNotice(
        auto.detectedCount > 0
          ? `Wyrównano układ A4, punktację i wykryto ${auto.detectedCount} unikalnych pól (100% lokalnie, bez zmian w treści prawnej).`
          : "Wyrównano cały dokument pod A4 (akapity, punktacja § / 1. / a) / • i interpunkcja) bez ingerencji w treść prawną."
      );
    } finally {
      setAiPolishing(false);
    }
  };

  const handleCopyFilled = async () => {
    const text = renderFilledContract(parsed, values);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const buildShareSummary = () => {
    const partyName =
      Object.entries(values).find(
        ([k, v]) => v.trim() && /(nazwa|imie)/.test(k)
      )?.[1]?.trim() || "";
    const recipientEmail =
      Object.entries(values).find(
        ([k, v]) => v.trim() && /email|e_mail/.test(k)
      )?.[1]?.trim() || "";
    const recipientPhone =
      Object.entries(values).find(
        ([k, v]) => v.trim() && /tel/.test(k)
      )?.[1]?.replace(/[^\d+]/g, "") || "";
    const subject = partyName
      ? `${activeTemplateTitle} - ${partyName}`
      : activeTemplateTitle;
    const body = [
      "Dzień dobry,",
      "",
      `Przesyłam przygotowany dokument: ${subject}.`,
      "Proszę o zapoznanie się z treścią (plik PDF w załączniku) i odesłanie podpisanego egzemplarza.",
      "",
      "Pozdrawiam",
    ].join("\n");
    return { subject, body, recipientEmail, recipientPhone };
  };

  const handleShareEmail = () => {
    const { subject, body, recipientEmail } = buildShareSummary();
    const url = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, "_self");
  };

  const handleShareWhatsApp = () => {
    const { body, recipientPhone } = buildShareSummary();
    const phoneDigits = recipientPhone.replace(/^\+/, "");
    const url = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(body)}`
      : `https://wa.me/?text=${encodeURIComponent(body)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleExportPdf = async () => {
    if (isDemoMode && !demoExportNotice) {
      setDemoExportNotice(true);
      return;
    }
    const sheet = a4SheetRef.current;
    if (!sheet || exporting) return;
    setExporting("pdf");
    try {
      const fileSlug =
        activeTemplateId === "custom" ? "wypelniona_umowa" : activeTemplateId;
      await exportElementToPdf(sheet, fileSlug);
    } catch {
      window.print();
    } finally {
      setExporting(null);
    }
  };

  const handleExportJpg = async () => {
    if (isDemoMode && !demoExportNotice) {
      setDemoExportNotice(true);
      return;
    }
    const root = a4SheetRef.current;
    if (!root || exporting) return;
    const firstSheet =
      root.querySelector<HTMLElement>('[data-a4-page="true"]') ?? root;
    setExporting("jpg");
    try {
      const fileSlug =
        activeTemplateId === "custom" ? "wypelniona_umowa" : activeTemplateId;
      await exportElementToJpg(firstSheet, fileSlug);
    } finally {
      setExporting(null);
    }
  };

  const scrollToSheetPage = (pageNumber: number) => {
    const root = a4SheetRef.current;
    if (!root) return;
    const sheetEl = root.querySelector<HTMLElement>(
      `[data-a4-page="true"][data-page-number="${pageNumber}"]`
    );
    if (sheetEl) {
      sheetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const renderBlockTokens = (
    tokens: ContractToken[],
    interactive: boolean
  ) =>
    tokens.map((tok, tIdx) => {
      if (tok.type === "text") {
        return <React.Fragment key={tIdx}>{tok.value}</React.Fragment>;
      }
      const key = tok.fieldKey || "";
      const val = (values[key] ?? "").trim();
      const fieldIdx = parsed.fields.findIndex((f) => f.key === key);
      const fieldObj = fieldIdx >= 0 ? parsed.fields[fieldIdx] : null;
      const isActive =
        interactive && surveyMode === "step" && currentField?.key === key;

      if (val) {
        const keepNoWrap = val.length <= 24;
        return (
          <span
            key={tIdx}
            ref={isActive ? activeTokenRef : undefined}
            onClick={
              interactive ? () => fieldIdx >= 0 && jumpToField(fieldIdx) : undefined
            }
            className={`${interactive ? "cursor-pointer" : ""} rounded px-1 py-0.5 font-sans font-bold transition-all ${
              keepNoWrap ? "whitespace-nowrap" : ""
            } ${
              isActive
                ? "bg-[#FEF3C7] text-[#92400E] ring-2 ring-[#E98636]"
                : "bg-[#ECFDF5] text-[#14532D] underline decoration-[#2D7A74]/35 underline-offset-2 hover:bg-[#D1FAE5]"
            }`}
            title={fieldObj?.label}
          >
            {val}
          </span>
        );
      }
      return (
        <button
          key={tIdx}
          ref={
            isActive
              ? (activeTokenRef as React.Ref<HTMLButtonElement>)
              : undefined
          }
          type="button"
          onClick={
            interactive ? () => fieldIdx >= 0 && jumpToField(fieldIdx) : undefined
          }
          className={`mx-0.5 inline-block rounded px-1.5 py-0.5 font-sans text-[10.5px] font-bold transition-all ${
            interactive ? "cursor-pointer" : ""
          } ${
            isActive
              ? "border border-[#E98636] bg-[#FFF0DB] text-[#92400E] ring-2 ring-[#E98636] shadow-xs"
              : "border border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:bg-[#FFF7EE] hover:text-[#A94D0E]"
          }`}
        >
          {fieldObj?.label || tok.value}
        </button>
      );
    });

  const renderContractBlock = (
    block: ContractLayoutBlock,
    interactive: boolean
  ) => {
    const content = renderBlockTokens(block.tokens, interactive);
    const measureProps = interactive ? {} : { "data-measure-id": block.id };

    if (block.kind === "title") {
      return (
        <div
          key={block.id}
          {...measureProps}
          className="mb-4 border-b border-[#E5E0D8] pb-3 text-center font-serif text-[19px] font-bold uppercase tracking-wide text-[#111827]"
        >
          {content}
        </div>
      );
    }

    if (block.kind === "heading") {
      return (
        <h3
          key={block.id}
          {...measureProps}
          className="mt-4 mb-1.5 font-sans text-[12.5px] font-extrabold tracking-tight text-[#111827]"
        >
          {content}
        </h3>
      );
    }

    if (block.kind === "numbered") {
      return (
        <div
          key={block.id}
          {...measureProps}
          className="mb-1.5 grid grid-cols-[26px_1fr] gap-x-2 text-justify font-serif text-[12.5px] leading-[1.52] text-[#1E242B]"
        >
          <span className="font-sans text-[12px] font-bold tabular-nums text-[#20252B]">
            {block.marker}
          </span>
          <div>{content}</div>
        </div>
      );
    }

    if (block.kind === "sub_numbered") {
      return (
        <div
          key={block.id}
          {...measureProps}
          className="mb-1.5 grid grid-cols-[36px_1fr] gap-x-1.5 pl-[26px] text-justify font-serif text-[12.5px] leading-[1.52] text-[#1E242B]"
        >
          <span className="font-sans text-[11.5px] font-semibold tabular-nums text-[#4E5866]">
            {block.marker}
          </span>
          <div>{content}</div>
        </div>
      );
    }

    if (block.kind === "lettered") {
      return (
        <div
          key={block.id}
          {...measureProps}
          className="mb-1 grid grid-cols-[22px_1fr] gap-x-1.5 pl-[34px] text-justify font-serif text-[12.5px] leading-[1.5] text-[#1E242B]"
        >
          <span className="font-sans text-[12px] font-semibold text-[#4E5866]">
            {block.marker}
          </span>
          <div>{content}</div>
        </div>
      );
    }

    if (block.kind === "bullet") {
      return (
        <div
          key={block.id}
          {...measureProps}
          className="mb-1 grid grid-cols-[14px_1fr] gap-x-1.5 pl-[20px] text-justify font-serif text-[12.5px] leading-[1.5] text-[#1E242B]"
        >
          <span aria-hidden="true" className="font-sans text-[13px] font-bold leading-[1.35] text-[#A94D0E]">
            {block.marker || "\u2022"}
          </span>
          <div>{content}</div>
        </div>
      );
    }

    return (
      <p
        key={block.id}
        {...measureProps}
        className="mb-2 text-justify font-serif text-[12.5px] leading-[1.52] text-[#1E242B]"
      >
        {content}
      </p>
    );
  };

  const jumpToField = (idx: number) => {
    userNavigatedStepRef.current = true;
    setSurveyMode("step");
    setStepIndex(idx);
    setMobilePane("survey");
  };

  const activeSectionId = currentField?.sectionId ?? parsed.sections[0]?.id;

  return (
    <div className="mx-auto max-w-[1400px] px-3 pt-3 pb-24 sm:px-6 sm:pt-5 lg:pb-6">
      {/* Slim Executive Workspace Toolbar (Juro / PandaDoc style - compact above-the-fold) */}
      <div className="mb-3 rounded-2xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 shadow-xs print:hidden sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF7EE] text-[#A94D0E] ring-1 ring-[#E98636]/30">
              <FileText className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-black text-[#20252B] sm:text-base">
                  Wypełniacz Umów: {activeTemplateTitle}
                </h1>
                <span className="hidden rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-extrabold text-[#14532D] sm:inline-block">
                  100% lokalnie
                </span>
              </div>
              <p className="truncate text-[11px] text-[#5A626C]">
                Ankieta krok po kroku · Wykryto {totalFields} pól · Eksport PDF / JPG A4
              </p>
            </div>
          </div>

          {/* Compact Action Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setTemplateDrawerOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                templateDrawerOpen
                  ? "border-[#20252B] bg-[#20252B] text-white"
                  : "border-[#D8D1C6] bg-[#FAF8F4] text-[#20252B] hover:border-[#E98636]"
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>Szablony ({STARTER_CONTRACT_TEMPLATES.length + savedTemplates.length})</span>
              <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs font-extrabold text-[#20252B] hover:border-[#E98636] hover:bg-[#FFF7EE] cursor-pointer disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{uploading ? "Wczytuję..." : "Wgraj PDF / DOCX"}</span>
            </button>

            <button
              type="button"
              onClick={() => setEditorModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs font-extrabold text-[#20252B] hover:border-[#E98636] hover:bg-[#FFF7EE] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>Zaznacz pola / Edytuj</span>
            </button>

            <button
              type="button"
              onClick={handlePrefillMyCompany}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D7A74]/35 bg-[#ECFDF5] px-3 py-1.5 text-xs font-extrabold text-[#14532D] hover:bg-[#D1FAE5] cursor-pointer"
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dane firmy</span>
            </button>

            <button
              type="button"
              onClick={() => setSignatureModalOpen(true)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                customSignatureUrl
                  ? "border-[#2D7A74]/40 bg-[#ECFDF5] text-[#14532D]"
                  : "border-[#D8D1C6] bg-white text-[#20252B] hover:border-[#E98636] hover:bg-[#FFF7EE]"
              }`}
              title="Narysuj podpis odręczny myszką lub palcem na umowie A4"
            >
              <PenTool className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{customSignatureUrl ? "Podpisano" : "Podpisz odręcznie"}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveToDesk}
              className="inline-flex items-center gap-1 rounded-xl border border-[#20252B]/15 bg-[#20252B] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
              title="Zapisz wypełnioną umowę jako ikonkę w Moim Biurku"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>Zapisz w Biurku</span>
            </button>

            <button
              type="button"
              onClick={handleAiPolishAndDetect}
              disabled={aiPolishing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E98636]/45 bg-[#FFF7EE] px-3 py-1.5 text-xs font-extrabold text-[#A94D0E] hover:bg-[#FDEBD6] disabled:opacity-50 cursor-pointer"
              title="AI wyrówna tekst pod A4 i nazwie wykropkowane pola"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{aiPolishing ? "AI porządkuje..." : "AI: Wyrównaj A4 i pola"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSaveBar((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#20252B] hover:border-[#E98636] hover:bg-[#FAF8F4] cursor-pointer"
              title="Zapisz ten dokument jako własny szablon do wielokrotnego użycia"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>Stwórz szablon</span>
            </button>

            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E98636]/45 bg-[#FFF7EE] px-3 py-1.5 text-xs font-extrabold text-[#A94D0E] hover:bg-[#FDEBD6] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zobacz przykład DEMO</span>
            </button>

            {filledCount > 0 && (
              <button
                type="button"
                onClick={handleClearValues}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-xs font-bold text-[#5A626C] hover:bg-[#F6F3EE] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Wyczyść</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Visual Template Gallery Drawer (PandaDoc style) */}
        {templateDrawerOpen && (
          <div className="mt-3 border-t border-[#EFEAE2] pt-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {STARTER_CONTRACT_TEMPLATES.map((tpl) => {
                const active = activeTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectStarter(tpl.id)}
                    className={`group flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#20252B] bg-[#20252B] text-white shadow-sm"
                        : "border-[#E5E0D8] bg-[#FAF8F4] text-[#20252B] hover:border-[#E98636] hover:bg-white"
                    }`}
                  >
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            active
                              ? "bg-[#E98636] text-[#20252B]"
                              : "bg-white text-[#A94D0E] ring-1 ring-[#E98636]/25"
                          }`}
                        >
                          {tpl.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                            active ? "text-[#D2D6DC]" : "text-[#5A626C]"
                          }`}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          ~{tpl.estimatedMinutes} min
                        </span>
                      </div>
                      <div className="text-sm font-black">{tpl.title}</div>
                      <p
                        className={`mt-1 text-[11px] leading-snug ${
                          active ? "text-[#D2D6DC]" : "text-[#5A626C]"
                        }`}
                      >
                        {tpl.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {savedTemplates.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EFEAE2] pt-2.5">
                <span className="text-[11px] font-extrabold text-[#2D7A74]">
                  Moje zapisane szablony:
                </span>
                {savedTemplates.map((st) => (
                  <div
                    key={st.id}
                    className="inline-flex items-center overflow-hidden rounded-xl border border-[#2D7A74]/30 bg-white text-xs font-bold text-[#20252B]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTemplateId(st.id);
                        setRawTemplate(st.text);
                        setValues({});
                        setIsDemoMode(false);
                        setStepIndex(0);
                        setTemplateDrawerOpen(false);
                      }}
                      className="px-3 py-1.5 hover:bg-[#ECFDF5] cursor-pointer"
                    >
                      {st.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedTemplates(deleteCustomContractTemplate(st.id))}
                      className="border-l border-[#E5E0D8] px-2 py-1.5 text-[#9BA3AE] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label={`Usuń szablon ${st.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Contextual Banners */}
      {uploadError && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-rose-700 hover:text-rose-950 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {companyPrefillNotice && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#2D7A74]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#14532D]">
          <div className="flex flex-wrap items-center gap-2">
            <span>{companyPrefillNotice.text}</span>
            {companyPrefillNotice.emptyProfile && (
              <Link
                href="/ustawienia-firmy"
                className="rounded-lg bg-[#20252B] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#A94D0E]"
              >
                Uzupełnij w Ustawieniach Firmy -&gt;
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCompanyPrefillNotice(null)}
            className="text-[11px] font-extrabold underline cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {deskSavedNotice && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#2D7A74]/35 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#14532D]">
          <div className="flex flex-wrap items-center gap-2">
            <span>{deskSavedNotice}</span>
            <Link
              href="/#moje-biurko"
              className="rounded-lg bg-[#20252B] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#A94D0E]"
            >
              Otwórz Moje Biurko -&gt;
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setDeskSavedNotice(null)}
            className="text-[11px] font-extrabold underline cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {showSaveBar && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#E98636]/40 bg-[#FFF7EE] p-3">
          <input
            type="text"
            value={savingTitle}
            onChange={(e) => setSavingTitle(e.target.value)}
            placeholder="Nazwa Twojego szablonu (np. Umowa na montaż drzwi)..."
            className="min-w-[200px] flex-1 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveCustomTemplate}
            className="rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#323942] cursor-pointer"
          >
            Zapisz lokalnie
          </button>
        </div>
      )}

      {/* Mobile Sticky View Switcher (< lg screens) */}
      <div className="sticky top-[68px] z-20 mb-3 flex items-center gap-1.5 rounded-2xl border border-[#E5E0D8] bg-white/95 p-1.5 shadow-sm backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("survey")}
          className={`flex-1 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
            mobilePane === "survey"
              ? "bg-[#20252B] text-white"
              : "text-[#4E5866] hover:bg-[#FAF8F4]"
          }`}
        >
          Ankieta ({filledCount}/{totalFields})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("preview")}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
            mobilePane === "preview"
              ? "bg-[#20252B] text-white"
              : "text-[#4E5866] hover:bg-[#FAF8F4]"
          }`}
        >
          <Eye className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
          <span>Podgląd A4</span>
        </button>
        <button
          type="button"
          onClick={handleExportPdf}
          disabled={exporting !== null}
          className="inline-flex items-center gap-1 rounded-xl bg-[#E98636] px-3 py-2 text-xs font-extrabold text-[#20252B] cursor-pointer disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>PDF</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Sectioned Q&A Wizard */}
        <div
          className={`space-y-4 print:hidden lg:col-span-5 ${
            mobilePane === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          {/* Section Stepper + Real Progress Card (LawDepot style) */}
          <div className="rounded-3xl border border-[#E5E0D8] bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-[#20252B]">
              <span>
                Postęp ankiety: {filledCount} z {totalFields} pól
              </span>
              <span className="text-[#A94D0E]">{progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1ECE4]">
              <div
                className="h-full rounded-full bg-[#E98636] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {parsed.sections.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {parsed.sections.map((sec) => {
                  const secFilled = sec.fieldIndices.filter((i) =>
                    Boolean((values[parsed.fields[i]?.key ?? ""] ?? "").trim())
                  ).length;
                  const secTotal = sec.fieldIndices.length;
                  const isCurrentSec = activeSectionId === sec.id && surveyMode === "step";
                  const secDone = secFilled === secTotal;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => jumpToField(sec.firstFieldIndex)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                        isCurrentSec
                          ? "border-[#20252B] bg-[#20252B] text-white"
                          : secDone
                            ? "border-[#2D7A74]/35 bg-[#ECFDF5] text-[#14532D]"
                            : "border-[#E5E0D8] bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636]"
                      }`}
                    >
                      <span>{sec.shortLabel}</span>
                      <span className="opacity-75">
                        ({secFilled}/{secTotal})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Mode Switcher */}
            <div className="mt-3 flex items-center gap-1.5 rounded-2xl bg-[#FAF8F4] p-1">
              <button
                type="button"
                onClick={() => setSurveyMode("step")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  surveyMode === "step"
                    ? "bg-white text-[#20252B] shadow-xs"
                    : "text-[#525B67] hover:text-[#20252B]"
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                <span>Krok po kroku</span>
              </button>
              <button
                type="button"
                onClick={() => setSurveyMode("all")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  surveyMode === "all"
                    ? "bg-white text-[#20252B] shadow-xs"
                    : "text-[#525B67] hover:text-[#20252B]"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                <span>Wszystkie pola ({totalFields})</span>
              </button>
            </div>
          </div>

          {/* Active Question Card OR Full List */}
          {totalFields === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D8D1C6] bg-white p-6 text-center">
              <FileText className="mx-auto mb-2 h-8 w-8 text-[#9BA3AE]" />
              <p className="text-sm font-bold text-[#20252B]">
                Brak wykrytych luk do wypełnienia
              </p>
              <p className="mt-1 text-xs text-[#5A626C]">
                Kliknij <strong>Edytuj treść</strong> u góry i oznacz zmienne miejsca jako{" "}
                <strong>{"{{Nazwa pola}}"}</strong> albo wykropkowaniem <strong>......</strong>.
              </p>
            </div>
          ) : surveyMode === "step" && currentField ? (
            <div className="rounded-3xl border border-[#E5E0D8] bg-white p-5 shadow-xs sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#FFF7EE] px-3 py-1 text-[11px] font-extrabold text-[#A94D0E]">
                  {currentField.sectionLabel} · Pytanie {safeStepIndex + 1} z {totalFields}
                </span>
                {currentField.occurrences > 1 && (
                  <span className="text-[11px] font-semibold text-[#1F4E4A]">
                    Wypełnia {currentField.occurrences}{" "}
                    {currentField.occurrences % 10 >= 2 &&
                    currentField.occurrences % 10 <= 4 &&
                    (currentField.occurrences % 100 < 12 ||
                      currentField.occurrences % 100 > 14)
                      ? "miejsca"
                      : "miejsc"}{" "}
                    naraz
                  </span>
                )}
              </div>

              <label
                htmlFor={currentField.id}
                className="block text-base font-black text-[#20252B]"
              >
                {currentField.question}
              </label>

              <p className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-[#FAF8F4] px-3 py-2 text-[11.5px] leading-relaxed text-[#525B67]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E98636]" aria-hidden="true" />
                <span>{currentField.helpTip}</span>
              </p>

              <div className="mt-3.5 space-y-2.5">
                {currentField.inputType === "textarea" ? (
                  <textarea
                    id={currentField.id}
                    rows={4}
                    value={values[currentField.key] ?? ""}
                    onChange={(e) =>
                      handleFieldChange(currentField.key, e.target.value)
                    }
                    placeholder={currentField.placeholder}
                    className="w-full rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] px-4 py-3 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                ) : (
                  <input
                    id={currentField.id}
                    type={currentField.inputType}
                    value={values[currentField.key] ?? ""}
                    onChange={(e) =>
                      handleFieldChange(currentField.key, e.target.value)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && safeStepIndex < totalFields - 1) {
                        e.preventDefault();
                        setStepIndex((i) => Math.min(totalFields - 1, i + 1));
                      }
                    }}
                    placeholder={currentField.placeholder}
                    className="w-full rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] px-4 py-3 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                )}

                {currentField.isNipField && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => handleNipLookup(currentField)}
                      disabled={nipLookupLoadingKey === currentField.key}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D7A74]/35 bg-[#ECFDF5] px-3 py-2 text-xs font-extrabold text-[#14532D] hover:bg-[#D1FAE5] disabled:opacity-50 cursor-pointer"
                    >
                      <SearchCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {nipLookupLoadingKey === currentField.key
                          ? "Pobieram z Białej Listy MF..."
                          : "Pobierz nazwę i adres firmy z GUS / MF (NIP)"}
                      </span>
                    </button>
                    {nipLookupStatus && (
                      <p className="text-[11px] font-semibold text-[#14532D]">
                        {nipLookupStatus}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  disabled={safeStepIndex === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-white px-4 py-2.5 text-xs font-extrabold text-[#20252B] hover:bg-[#FAF8F4] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Poprzednie</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStepIndex((i) => Math.min(totalFields - 1, i + 1))
                  }
                  disabled={safeStepIndex >= totalFields - 1}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E98636] px-5 py-2.5 text-xs font-extrabold text-[#20252B] shadow-xs hover:bg-[#DC7524] disabled:opacity-40 cursor-pointer"
                >
                  <span>Następne pytanie</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="max-h-[540px] space-y-3 overflow-y-auto rounded-3xl border border-[#E5E0D8] bg-white p-5 shadow-xs">
              {parsed.fields.map((field, idx) => {
                const filled = Boolean((values[field.key] ?? "").trim());
                return (
                  <div key={field.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={field.id}
                        className="text-xs font-extrabold text-[#20252B]"
                      >
                        {idx + 1}. {field.label}
                      </label>
                      {filled && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#2D7A74]" />
                      )}
                    </div>
                    {field.inputType === "textarea" ? (
                      <textarea
                        id={field.id}
                        rows={2}
                        value={values[field.key] ?? ""}
                        onChange={(e) =>
                          handleFieldChange(field.key, e.target.value)
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                      />
                    ) : (
                      <div className="flex gap-1.5">
                        <input
                          id={field.id}
                          type={field.inputType}
                          value={values[field.key] ?? ""}
                          onChange={(e) =>
                            handleFieldChange(field.key, e.target.value)
                          }
                          placeholder={field.placeholder}
                          className="min-w-0 flex-1 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                        />
                        {field.isNipField && (
                          <button
                            type="button"
                            onClick={() => handleNipLookup(field)}
                            disabled={nipLookupLoadingKey === field.key}
                            className="shrink-0 rounded-xl border border-[#2D7A74]/35 bg-[#ECFDF5] px-2.5 py-2 text-[11px] font-extrabold text-[#14532D] hover:bg-[#D1FAE5] cursor-pointer"
                            title="Pobierz dane firmy po NIP z MF"
                          >
                            {nipLookupLoadingKey === field.key ? "..." : "GUS/NIP"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Collapsible Conditional Clauses, Style & A4 Watermark Accordion */}
          <div className="rounded-3xl border border-[#E5E0D8] bg-white p-4 shadow-xs">
              <button
                type="button"
                onClick={() => setClausesExpanded((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left text-xs font-black text-[#20252B] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                  <span>
                    Klauzule warunkowe ({conditionalClauses.length}), styl i znak wodny A4
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#5A626C] transition-transform ${
                    clausesExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>

              {clausesExpanded && (
                <div className="mt-3 space-y-2 border-t border-[#EFEAE2] pt-3">
                  {conditionalClauses.map((clause) => {
                    const enabled =
                      enabledClauses[clause.key] ?? clause.defaultEnabled;
                    return (
                      <button
                        key={clause.key}
                        type="button"
                        onClick={() =>
                          setEnabledClauses((prev) => ({
                            ...prev,
                            [clause.key]: !enabled,
                          }))
                        }
                        className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                          enabled
                            ? "border-[#2D7A74]/40 bg-[#ECFDF5] text-[#14532D]"
                            : "border-[#E5E0D8] bg-[#FAF8F4] text-[#5A626C]"
                        }`}
                      >
                        <span>{clause.label}</span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-black uppercase ${
                            enabled
                              ? "bg-[#2D7A74] text-white"
                              : "bg-[#E5E0D8] text-[#5A626C]"
                          }`}
                        >
                          {enabled ? "TAK" : "NIE"}
                        </span>
                      </button>
                    );
                  })}

                  {companyBranding && (
                    <button
                      type="button"
                      onClick={() => setApplyBrandingToA4((v) => !v)}
                      className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                        applyBrandingToA4
                          ? "border-[#E98636]/45 bg-[#FFF7EE] text-[#7C3409]"
                          : "border-[#E5E0D8] bg-[#FAF8F4] text-[#5A626C]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Stamp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Logo, pieczątka i podpis firmy na umowie A4</span>
                      </span>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-black uppercase ${
                          applyBrandingToA4
                            ? "bg-[#E98636] text-[#20252B]"
                            : "bg-[#E5E0D8] text-[#5A626C]"
                        }`}
                      >
                        {applyBrandingToA4 ? "TAK" : "NIE"}
                      </span>
                    </button>
                  )}
                  {/* Custom Document Style & Watermark Controls */}
                  <div className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F4] p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[#20252B]">
                        Kolor akcentu A4:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {[
                          { hex: "#E98636", label: "Bursztyn" },
                          { hex: "#1E3A8A", label: "Granat" },
                          { hex: "#1F4E4A", label: "Szmaragd" },
                          { hex: "#20252B", label: "Grafit" },
                        ].map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() => setDocAccentColor(c.hex)}
                            title={c.label}
                            className={`h-6 w-6 rounded-full border-2 transition-transform cursor-pointer ${
                              docAccentColor === c.hex
                                ? "scale-110 border-[#20252B] ring-2 ring-[#E98636]/40"
                                : "border-white shadow-xs"
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] pt-2">
                      <label className="inline-flex items-center gap-2 text-[11px] font-extrabold text-[#20252B] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customWatermarkEnabled}
                          onChange={(e) => setCustomWatermarkEnabled(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#E98636]"
                        />
                        <span>Własny znak wodny na A4</span>
                      </label>
                      {customWatermarkEnabled && (
                        <input
                          type="text"
                          value={customWatermarkText}
                          onChange={(e) => setCustomWatermarkText(e.target.value)}
                          maxLength={28}
                          placeholder="Np. POUFNE / KOPIA / NAZWA FIRMY"
                          className="w-44 rounded-lg border border-[#D8D1C6] bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] focus:border-[#E98636] focus:outline-none"
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
        </div>

        {/* RIGHT COLUMN: Multi-Page ScaledA4Preview + Legal Sheet */}
        <div
          className={`lg:sticky lg:top-20 lg:col-span-7 ${
            mobilePane === "survey" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="rounded-3xl border border-[#20252B]/10 bg-white p-4 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.14)] sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5 print:hidden">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                    Podgląd dokumentu PDF A4
                  </p>
                </div>
                <p className="mt-0.5 text-xs font-semibold text-[#20252B]">
                  Kliknij dowolne pole na kartce, aby od razu do niego przejść
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyFilled}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-1 text-[11px] font-bold text-[#20252B] transition hover:border-[#E98636] hover:bg-white cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-[#2D7A74]" />
                  ) : (
                    <Copy className="h-3 w-3 text-[#4E5866]" />
                  )}
                  <span>{copied ? "Skopiowano" : "Kopiuj"}</span>
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleExportPdf}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#20252B] px-3.5 py-1 text-[11px] font-extrabold text-white transition hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
                  <span>
                    {exporting === "pdf"
                      ? "..."
                      : sheets.length > 1
                        ? `Pobierz PDF (${sheets.length} str.)`
                        : "Pobierz PDF"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleExportJpg}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] transition hover:border-[#E98636] hover:bg-white disabled:opacity-50 cursor-pointer"
                >
                  <ImageIcon className="h-3 w-3 text-[#4E5866]" aria-hidden="true" />
                  <span>{exporting === "jpg" ? "..." : "JPG"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] transition hover:border-[#E98636] hover:bg-white cursor-pointer"
                  title="Wydrukuj gotową umowę A4"
                >
                  <Printer className="h-3 w-3 text-[#4E5866]" aria-hidden="true" />
                  <span>Drukuj</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareEmail}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#20252B]/14 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] transition hover:border-[#E98636] hover:bg-[#FFF7EE] cursor-pointer"
                  title="Otwórz gotowego e-maila do klienta"
                >
                  <Mail className="h-3 w-3 text-[#A94D0E]" aria-hidden="true" />
                  <span>E-mail</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#2D7A74]/30 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#14532D] transition hover:bg-[#D1FAE5] cursor-pointer"
                  title="Wyślij wiadomość przez WhatsApp"
                >
                  <MessageCircle className="h-3 w-3" aria-hidden="true" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>

            {isDemoMode && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                <span className="font-bold">
                  Tryb DEMONSTRACYJNY - dokument zawiera przykładowe dane.
                </span>
                <button
                  type="button"
                  onClick={handleClearValues}
                  className="rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-extrabold text-white cursor-pointer"
                >
                  Rozpocznij własny dokument
                </button>
              </div>
            )}

            {demoExportNotice && isDemoMode && (
              <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
                Uwaga: pobierasz dokument z danymi DEMO. Kliknij przycisk eksportu ponownie, aby potwierdzić, lub wybierz &quot;Rozpocznij własny dokument&quot;.
              </div>
            )}

            {firstMissingIndex >= 0 && filledCount > 0 && !isDemoMode && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E98636]/35 bg-[#FFF7EE] px-3.5 py-2 text-xs text-[#7C3409]">
                <span className="font-semibold">
                  Safety Check: pozostało {totalFields - filledCount} pustych pól przed podpisem.
                </span>
                <button
                  type="button"
                  onClick={() => jumpToField(firstMissingIndex)}
                  className="rounded-lg bg-[#E98636] px-2.5 py-1 text-[11px] font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer"
                >
                  Przejdź do brakującego pola
                </button>
              </div>
            )}

            {aiPolishNotice && (
              <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#2D7A74]/35 bg-[#ECFDF5] px-3.5 py-2 text-xs font-semibold text-[#14532D] print:hidden">
                <span>{aiPolishNotice}</span>
                <button
                  type="button"
                  onClick={() => setAiPolishNotice(null)}
                  className="text-[11px] font-extrabold underline cursor-pointer"
                >
                  OK
                </button>
              </div>
            )}

            {outlineEntries.length > 0 && (
              <div className="mb-3 print:hidden">
                <button
                  type="button"
                  onClick={() => setOutlineOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-1 text-[11px] font-extrabold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                >
                  <ListChecks className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                  <span>Spis paragrafów ({outlineEntries.length})</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${outlineOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {outlineOpen && (
                  <div className="mt-2 grid max-h-48 grid-cols-1 gap-1 overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-[#FAF8F4] p-2 sm:grid-cols-2">
                    {outlineEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          scrollToSheetPage(entry.pageNumber);
                          setOutlineOpen(false);
                        }}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 text-left text-[11px] font-bold text-[#20252B] hover:bg-[#FFF7EE] cursor-pointer"
                      >
                        <span className="truncate">{entry.label}</span>
                        <span className="shrink-0 rounded bg-[#FAF8F4] px-1.5 py-0.5 text-[10px] font-extrabold text-[#A94D0E]">
                          str. {entry.pageNumber}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Shared ScaledA4Preview wrapper with TRUE discrete 794x1123 stacked A4 sheets */}
            <ScaledA4Preview>
              <div
                ref={a4SheetRef}
                className="flex flex-col gap-6 bg-transparent"
                style={{ width: `${A4_CONTRACT_WIDTH_PX}px` }}
              >
                {sheets.map((sheet) => {
                  const isFirst = sheet.pageNumber === 1;
                  return (
                    <div
                      key={sheet.pageNumber}
                      data-a4-page="true"
                      data-page-number={sheet.pageNumber}
                      data-a4-native-footer="true"
                      className="relative flex flex-col justify-between overflow-hidden bg-white text-[#1E242B] ring-1 ring-[#20252B]/10 shadow-[0_2px_8px_rgba(15,23,42,0.06),0_12px_28px_-14px_rgba(15,23,42,0.18)] print:break-after-page print:shadow-none print:ring-0"
                      style={{
                        width: `${A4_CONTRACT_WIDTH_PX}px`,
                        height: `${A4_CONTRACT_HEIGHT_PX}px`,
                        paddingLeft: `${A4_CONTRACT_MARGIN_X_PX}px`,
                        paddingRight: `${A4_CONTRACT_MARGIN_X_PX}px`,
                        paddingTop: isFirst ? "42px" : "36px",
                        paddingBottom: "32px",
                      }}
                    >
                      <div>
                        {/* Page 1: Full Branding/Document Header; Page 2+: Subtle Running Header */}
                        {isFirst ? (
                          <div
                            className="mb-5 flex items-center justify-between border-b-2 pb-3"
                            style={{
                              borderColor:
                                docAccentColor !== "#E98636"
                                  ? docAccentColor
                                  : applyBrandingToA4 && companyBranding?.accentColor
                                    ? companyBranding.accentColor
                                    : "#E98636",
                            }}
                          >
                            <div className="flex items-center gap-3">
                              {applyBrandingToA4 && companyBranding?.logoDataUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={companyBranding.logoDataUrl}
                                  alt="Logo firmy"
                                  className="h-10 max-w-[140px] object-contain"
                                />
                              ) : (
                                <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#5A626C]">
                                  Dokument Prawny A4
                                </div>
                              )}
                              {applyBrandingToA4 && companyBranding?.companyName && (
                                <div className="text-[11px] leading-snug text-[#4E5866]">
                                  <div className="font-bold text-[#20252B]">
                                    {companyBranding.companyName}
                                  </div>
                                  {companyBranding.companyNip && (
                                    <div>NIP: {companyBranding.companyNip}</div>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="text-right text-[10px] text-[#646C76]">
                              <div>Ukończenie pól: {progressPct}%</div>
                              {isDemoMode && (
                                <span className="mt-0.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 font-extrabold text-amber-800">
                                  WZÓR DEMO
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="mb-4 flex items-center justify-between border-b border-[#E5E0D8] pb-2 font-sans text-[10px] font-semibold text-[#646C76]">
                            <span className="truncate max-w-[420px]">{activeTemplateTitle}</span>
                            <span>
                              {applyBrandingToA4 && companyBranding?.companyName
                                ? companyBranding.companyName
                                : "Dokument A4"}
                            </span>
                          </div>
                        )}

                        {/* Watermark in DEMO mode or Custom Watermark */}
                        {(isDemoMode || (customWatermarkEnabled && customWatermarkText.trim())) && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
                          >
                            <span className="-rotate-45 select-none text-[72px] font-black tracking-widest text-[#20252B]/[0.07]">
                              {isDemoMode ? "WZÓR DEMO" : customWatermarkText.trim().toUpperCase()}
                            </span>
                          </div>
                        )}

                        {/* Real Paginated Legal Typography Body */}
                        <div className="relative z-10">
                          {sheet.blocks.map((block) => renderContractBlock(block, true))}
                        </div>
                      </div>

                      <div>
                        {/* Atomic 2-Column Legal Signature + Optional Stamp Block (final page only) */}
                        {sheet.showSignatures && (
                          <div
                            data-pdf-block
                            className="mb-5 grid grid-cols-2 gap-12 border-t border-dashed border-[#D8D1C6] pt-6 font-sans text-[11px] text-[#5A626C]"
                          >
                            <div className="flex flex-col items-center">
                              <div className="flex h-16 w-full items-center justify-center gap-3">
                                {applyBrandingToA4 && companyBranding?.stampImageDataUrl && (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={companyBranding.stampImageDataUrl}
                                    alt="Pieczątka firmowa"
                                    className="max-h-14 max-w-[120px] object-contain opacity-90"
                                  />
                                )}
                                {(customSignatureUrl ||
                                  (applyBrandingToA4 && companyBranding?.signatureDataUrl)) && (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={
                                      customSignatureUrl ||
                                      companyBranding?.signatureDataUrl ||
                                      ""
                                    }
                                    alt="Podpis reprezentanta"
                                    className="max-h-14 max-w-[140px] object-contain"
                                  />
                                )}
                              </div>
                              <div className="mt-1 w-full border-t border-[#9BA3AE] pt-1.5 text-center font-semibold text-[#20252B]">
                                Podpis i pieczęć Strony 1
                              </div>
                              <div className="mt-0.5 text-[10px] text-[#646C76]">
                                Data: ........................ r.
                              </div>
                            </div>

                            <div className="flex flex-col items-center">
                              <div className="h-16 w-full" />
                              <div className="mt-1 w-full border-t border-[#9BA3AE] pt-1.5 text-center font-semibold text-[#20252B]">
                                Czytelny podpis Strony 2
                              </div>
                              <div className="mt-0.5 text-[10px] text-[#646C76]">
                                Data: ........................ r.
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Subtle Running A4 Footer */}
                        <div className="flex items-center justify-between border-t border-[#E5E0D8] pt-2 font-sans text-[10px] text-[#646C76]">
                          <span className="truncate max-w-[420px]">{activeTemplateTitle}</span>
                          <span className="font-semibold tabular-nums">
                            Strona {sheet.pageNumber} z {sheets.length}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScaledA4Preview>
          </div>
        </div>
      </div>

      {/* Offscreen exact-width DOM measurer (always mounted outside hidden mobile panes) */}
      <div
        ref={measureContainerRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[99999px] top-0 -z-10 flex flex-col bg-white"
        style={{ width: `${A4_CONTRACT_TEXT_WIDTH_PX}px` }}
      >
        {layoutBlocks.map((block) => renderContractBlock(block, false))}
      </div>

      {/* Template Source Editor Modal (Clean Dialog instead of pushing workspace down) */}
      {editorModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edytor treści szablonu umowy"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/60 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#D8D1C6] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFEAE2] px-5 py-4">
              <div>
                <h2 className="text-base font-black text-[#20252B]">
                  Edytor treści szablonu umowy
                </h2>
                <p className="text-xs text-[#5A626C]">
                  Wklej umowę. Zmienne oznacz jako{" "}
                  <code className="rounded bg-[#FAF8F4] px-1 font-bold">{"{{Nazwa pola}}"}</code>
                  , a opcjonalne paragrafy jako{" "}
                  <code className="rounded bg-[#FAF8F4] px-1 font-bold">
                    {"{{#if Nazwa}}...{{/if}}"}
                  </code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E0D8] text-[#4E5866] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {autoDetectNotice && (
                <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#2D7A74]/30 bg-[#ECFDF5] px-3.5 py-2 text-xs font-semibold text-[#14532D]">
                  <span>{autoDetectNotice}</span>
                  <button
                    type="button"
                    onClick={() => setAutoDetectNotice(null)}
                    className="text-[11px] font-extrabold underline cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoDetectInEditor}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#20252B] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                    <span>Auto-wykryj pola (daty, NIP, kwoty)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cleaned = polishContractTypography(
                        reflowUploadedContractText(rawTemplate)
                      );
                      setActiveTemplateId("custom");
                      setRawTemplate(cleaned);
                      setMeasuredHeights({});
                      setAutoDetectNotice(
                        "Uporządkowano interpunkcję, punktację (§, 1., a), -) i odstępy pod A4!"
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D7A74]/40 bg-[#ECFDF5] px-3 py-1.5 text-xs font-extrabold text-[#14532D] hover:bg-[#D1FAE5] cursor-pointer"
                  >
                    <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Porządkuj tekst i punktację (0 AI)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleInsertPlaceholder}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#FFF7EE] px-3 py-1.5 text-xs font-extrabold text-[#A94D0E] hover:bg-[#FDEBD6] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Wstaw {"{{Nowe pole}}"}</span>
                  </button>
                </div>
                <span className="text-xs font-bold text-[#2D7A74]">
                  Wykryte kafelki: {totalFields}
                </span>
              </div>

              {selectedSnippet && (
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#E98636]/50 bg-[#FFF7EE] p-3">
                  <span className="text-xs font-bold text-[#7C3409]">
                    Zaznaczono: &quot;{selectedSnippet.text.slice(0, 36)}
                    {selectedSnippet.text.length > 36 ? "..." : ""}&quot;
                  </span>
                  <input
                    type="text"
                    value={customFieldName}
                    onChange={(e) => setCustomFieldName(e.target.value)}
                    placeholder="Nazwa kafelka (np. Nazwa klienta)..."
                    className="min-w-[180px] flex-1 rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleConvertSelectionToField}
                    className="rounded-xl bg-[#E98636] px-3.5 py-1.5 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer"
                  >
                    Zamień na kafelek {"{{...}}"}
                  </button>
                </div>
              )}

              <textarea
                ref={templateTextareaRef}
                value={rawTemplate}
                onChange={(e) => {
                  setActiveTemplateId("custom");
                  setRawTemplate(e.target.value);
                  setSelectedSnippet(null);
                }}
                onSelect={(e) => {
                  const ta = e.currentTarget;
                  const start = ta.selectionStart ?? 0;
                  const end = ta.selectionEnd ?? 0;
                  const text = rawTemplate.slice(start, end).trim();
                  if (end > start && text.length >= 2 && text.length <= 120) {
                    setSelectedSnippet({ start, end, text });
                    if (!customFieldName) {
                      setCustomFieldName(text.slice(0, 28));
                    }
                  } else {
                    setSelectedSnippet(null);
                  }
                }}
                rows={14}
                className="w-full rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] p-4 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#EFEAE2] bg-[#FAF8F4] px-5 py-3.5">
              <button
                type="button"
                onClick={() => {
                  userNavigatedStepRef.current = false;
                  setEditorModalOpen(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="rounded-xl bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
              >
                Gotowe - wróć do ankiety
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Handwritten Signature Modal (SignaturePad) */}
      {signatureModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Podpis odręczny na umowie"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/60 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#D8D1C6] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFEAE2] px-5 py-4">
              <div>
                <h2 className="text-base font-black text-[#20252B]">
                  Podpis odręczny na umowie A4
                </h2>
                <p className="text-xs text-[#5A626C]">
                  Narysuj podpis myszką lub palcem - pojawi się od razu w stopce dokumentu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSignatureModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E0D8] text-[#4E5866] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5">
              <SignaturePad
                value={customSignatureUrl}
                onChange={setCustomSignatureUrl}
              />
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#EFEAE2] bg-[#FAF8F4] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setSignatureModalOpen(false)}
                className="rounded-xl bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
              >
                Zastosuj podpis na A4
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
