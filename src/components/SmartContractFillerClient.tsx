"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
} from "lucide-react";
import {
  deleteCustomContractTemplate,
  extractConditionalClauses,
  extractContractFields,
  loadSavedContractTemplates,
  renderFilledContract,
  resolveConditionalClauses,
  saveCustomContractTemplate,
  STARTER_CONTRACT_TEMPLATES,
  type SavedCustomContractTemplate,
} from "@/lib/smartContractFiller";

async function extractTextFromPdfFile(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }
  const arrayBuffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item) => ("str" in item ? String(item.str) : ""))
      .join(" ")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (lines) pages.push(lines);
  }
  return pages.join("\n\n");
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
  const [stepIndex, setStepIndex] = useState(0);
  const [showTemplateEditor, setShowTemplateEditor] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [copied, setCopied] = useState(false);
  const [demoExportNotice, setDemoExportNotice] = useState(false);
  const [enabledClauses, setEnabledClauses] = useState<Record<string, boolean>>({});
  const [savedTemplates, setSavedTemplates] = useState<SavedCustomContractTemplate[]>([]);
  const [savingTitle, setSavingTitle] = useState("");
  const [showSaveBar, setShowSaveBar] = useState(false);
  const [companyPrefillNotice, setCompanyPrefillNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewSheetRef = useRef<HTMLDivElement | null>(null);
  const templateTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setSavedTemplates(loadSavedContractTemplates());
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

  const handlePrefillMyCompany = () => {
    setCompanyPrefillNotice(null);
    try {
      const raw =
        localStorage.getItem("calcupdf_company_profile_v1") ||
        localStorage.getItem("calcupdf_company_settings") ||
        "";
      if (!raw) {
        setCompanyPrefillNotice(
          "Nie znaleziono zapisanych danych firmy. Uzupełnij je najpierw w Ustawieniach Firmy."
        );
        return;
      }
      const data = JSON.parse(raw) as Record<string, string>;
      const name = data.name || data.companyName || "";
      const address = [data.address, data.postalCode, data.city]
        .filter(Boolean)
        .join(", ");
      const nip = data.nip || data.taxId || "";
      const bank = data.bankAccount || data.iban || "";

      const updates: Record<string, string> = {};
      for (const f of parsed.fields) {
        const k = f.key;
        if (name && /(zleceniodawc|ujawniaj|sprzedaj|wynajmuj|nazwa_firmy)/.test(k) && !/(adres|nip)/.test(k)) {
          updates[k] = name;
        } else if (address && /(adres_zleceniodawc|adres_strony_ujawniaj|adres_firmy)/.test(k)) {
          updates[k] = address;
        } else if (nip && /(nip_zleceniodawc|nip_strony_ujawniaj|^nip)/.test(k)) {
          updates[k] = nip;
        } else if (bank && /(konto|rachunk|iban)/.test(k)) {
          updates[k] = bank;
        }
      }
      const count = Object.keys(updates).length;
      if (count === 0) {
        setCompanyPrefillNotice(
          "Zapisane dane firmy nie pasowały automatycznie do nazw pól w tym szablonie."
        );
      } else {
        setValues((prev) => ({ ...prev, ...updates }));
        setIsDemoMode(false);
        setCompanyPrefillNotice(`Wstawiono automatycznie ${count} pól z Ustawień Firmy.`);
      }
    } catch {
      setCompanyPrefillNotice("Nie udało się odczytać danych z Ustawień Firmy.");
    }
  };

  const handleSaveCustomTemplate = () => {
    if (!rawTemplate.trim()) return;
    const updated = saveCustomContractTemplate(
      savingTitle || "Mój szablon umowy",
      rawTemplate
    );
    setSavedTemplates(updated);
    setSavingTitle("");
    setShowSaveBar(false);
  };

  const safeStepIndex = Math.min(
    Math.max(0, stepIndex),
    Math.max(0, totalFields - 1)
  );
  const currentField = parsed.fields[safeStepIndex] ?? null;

  const handleSelectStarter = (id: string) => {
    const found = STARTER_CONTRACT_TEMPLATES.find((t) => t.id === id);
    if (!found) return;
    setActiveTemplateId(found.id);
    setRawTemplate(found.text);
    setValues({});
    setIsDemoMode(false);
    setDemoExportNotice(false);
    setStepIndex(0);
    setShowTemplateEditor(false);
    setUploadError(null);
  };

  const handleLoadDemo = () => {
    const found = STARTER_CONTRACT_TEMPLATES.find(
      (t) => t.id === activeTemplateId
    );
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
    setStepIndex(0);
  };

  const handleFieldChange = (key: string, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (isDemoMode) setIsDemoMode(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      let text = "";
      if (
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf")
      ) {
        text = await extractTextFromPdfFile(file);
      } else {
        text = await file.text();
      }
      if (!text.trim()) {
        setUploadError(
          "Plik nie zawiera czytelnego tekstu (np. skan obrazkowy). Wklej treść umowy w edytorze szablonu."
        );
      } else {
        setActiveTemplateId("custom");
        setRawTemplate(text);
        setValues({});
        setIsDemoMode(false);
        setStepIndex(0);
        setShowTemplateEditor(false);
      }
    } catch {
      setUploadError(
        "Nie udało się odczytać tego pliku. Obsługujemy pliki PDF z warstwą tekstową oraz TXT / MD."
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
    const next =
      rawTemplate.slice(0, start) + snippet + rawTemplate.slice(end);
    setRawTemplate(next);
    window.setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + 2, start + snippet.length - 2);
    }, 0);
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

  const handleExportPdf = async () => {
    if (isDemoMode && !demoExportNotice) {
      setDemoExportNotice(true);
      return;
    }
    const sheet = previewSheetRef.current;
    if (!sheet || exportingPdf) return;
    setExportingPdf(true);
    try {
      const { toPng } = await import("html-to-image");
      const { jsPDF } = await import("jspdf");
      const dataUrl = await toPng(sheet, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgProps = pdf.getImageProperties(dataUrl);
      const imgH = (imgProps.height * pageW) / imgProps.width;

      let heightLeft = imgH;
      let position = 0;
      pdf.addImage(dataUrl, "PNG", 0, position, pageW, imgH);
      heightLeft -= pageH;

      while (heightLeft > 2) {
        position = heightLeft - imgH;
        pdf.addPage();
        pdf.addImage(dataUrl, "PNG", 0, position, pageW, imgH);
        heightLeft -= pageH;
      }

      const fileSlug = activeTemplateId === "custom" ? "wypelniony-dokument" : activeTemplateId;
      pdf.save(`${fileSlug}-calcupdf.pdf`);
    } catch {
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6 lg:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-[#E5E0D8] bg-white p-5 shadow-xs sm:p-6">
        <div className="max-w-2xl">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#E98636]/30 bg-[#FFF7EE] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ankieta -&gt; Gotowa Umowa A4 (100% lokalnie)</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-[#20252B] sm:text-3xl">
            Inteligentny Wypełniacz Umów i Dokumentów
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#525B67]">
            Wgraj własną umowę (PDF / TXT) albo wybierz gotowy szablon. System sam wykryje luki{" "}
            <code className="rounded bg-[#F6F3EE] px-1.5 py-0.5 text-xs font-bold text-[#20252B]">
              {"{{pole}}"}
            </code>
            ,{" "}
            <code className="rounded bg-[#F6F3EE] px-1.5 py-0.5 text-xs font-bold text-[#20252B]">
              [pole]
            </code>{" "}
            lub wykropkowania{" "}
            <code className="rounded bg-[#F6F3EE] px-1.5 py-0.5 text-xs font-bold text-[#20252B]">
              ......
            </code>{" "}
            i zamieni je w prostą ankietę pytań. Odpowiedzi wpadają od razu do dokumentu A4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,text/plain,application/pdf"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-extrabold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FFF7EE] cursor-pointer disabled:opacity-50"
          >
            <Upload className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
            <span>{uploading ? "Wczytuję plik..." : "Wgraj PDF / TXT"}</span>
          </button>
          <button
            type="button"
            onClick={handlePrefillMyCompany}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D7A74]/35 bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-extrabold text-[#14532D] transition-colors hover:bg-[#D1FAE5] cursor-pointer"
          >
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Wstaw dane firmy</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSaveBar((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-white px-3.5 py-2.5 text-xs font-extrabold text-[#20252B] transition-colors hover:bg-[#FAF8F4] cursor-pointer"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
            <span>Zapisz szablon</span>
          </button>
          <button
            type="button"
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E98636]/40 bg-[#FFF7EE] px-3.5 py-2.5 text-xs font-extrabold text-[#A94D0E] transition-colors hover:bg-[#FDEBD6] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zobacz przykład DEMO</span>
          </button>
          {filledCount > 0 && (
            <button
              type="button"
              onClick={handleClearValues}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2.5 text-xs font-bold text-[#525B67] transition-colors hover:bg-[#F6F3EE] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Wyczyść</span>
            </button>
          )}
        </div>
      </div>

      {uploadError && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}

      {companyPrefillNotice && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-[#2D7A74]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#14532D]">
          <span>{companyPrefillNotice}</span>
          <button
            type="button"
            onClick={() => setCompanyPrefillNotice(null)}
            className="text-[11px] font-extrabold underline cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {showSaveBar && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-[#E98636]/40 bg-[#FFF7EE] p-3.5">
          <input
            type="text"
            value={savingTitle}
            onChange={(e) => setSavingTitle(e.target.value)}
            placeholder="Nazwa Twojego szablonu (np. Umowa na montaż drzwi)..."
            className="min-w-[220px] flex-1 rounded-xl border border-[#D8D1C6] bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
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

      {savedTemplates.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#2D7A74]">Moje zapisane szablony:</span>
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

      {/* Starter template selector */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-[#5A626C]">Gotowe szablony:</span>
        {STARTER_CONTRACT_TEMPLATES.map((tpl) => {
          const active = activeTemplateId === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleSelectStarter(tpl.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                active
                  ? "bg-[#20252B] text-white shadow-xs"
                  : "border border-[#E5E0D8] bg-white text-[#20252B] hover:border-[#E98636]/60 hover:bg-[#FAF8F4]"
              }`}
            >
              {tpl.title}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setShowTemplateEditor((v) => !v)}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
            showTemplateEditor
              ? "border-[#E98636] bg-[#FFF7EE] text-[#A94D0E]"
              : "border-[#E5E0D8] bg-white text-[#525B67] hover:text-[#20252B]"
          }`}
        >
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {showTemplateEditor ? "Ukryj edytor tekstu umowy" : "Wklej / edytuj tekst umowy"}
          </span>
        </button>
      </div>

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Survey / Template Editor */}
        <div className="space-y-5 lg:col-span-5">
          {showTemplateEditor && (
            <div className="rounded-3xl border border-[#E5E0D8] bg-white p-5 shadow-xs">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#20252B]">
                  Treść szablonu umowy
                </h2>
                <button
                  type="button"
                  onClick={handleInsertPlaceholder}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFF7EE] px-2.5 py-1 text-[11px] font-extrabold text-[#A94D0E] hover:bg-[#FDEBD6] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Wstaw {"{{Pole}}"}</span>
                </button>
              </div>
              <textarea
                ref={templateTextareaRef}
                value={rawTemplate}
                onChange={(e) => {
                  setActiveTemplateId("custom");
                  setRawTemplate(e.target.value);
                }}
                rows={10}
                placeholder="Wklej tutaj treść swojej umowy. Miejsca do wypełnienia oznacz jako {{Nazwa pola}}, [Nazwa pola] lub wykropkowaniem ......."
                className="w-full rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] p-3 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
          )}

          {/* Progress card */}
          <div className="rounded-3xl border border-[#E5E0D8] bg-white p-5 shadow-xs">
            <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-[#20252B]">
              <span>
                Postęp ankiety: {filledCount} z {totalFields} pól
              </span>
              <span className="text-[#A94D0E]">{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1ECE4]">
              <div
                className="h-full rounded-full bg-[#E98636] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Survey Mode Toggle */}
            <div className="mt-4 flex items-center gap-1.5 rounded-2xl bg-[#FAF8F4] p-1">
              <button
                type="button"
                onClick={() => setSurveyMode("step")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                  surveyMode === "step"
                    ? "bg-[#20252B] text-white shadow-xs"
                    : "text-[#525B67] hover:text-[#20252B]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ankieta krok po kroku</span>
              </button>
              <button
                type="button"
                onClick={() => setSurveyMode("all")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                  surveyMode === "all"
                    ? "bg-[#20252B] text-white shadow-xs"
                    : "text-[#525B67] hover:text-[#20252B]"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Wszystkie pytania ({totalFields})</span>
              </button>
            </div>
          </div>

          {/* Conditional Clauses (PandaDoc / DocAssemble style) */}
          {conditionalClauses.length > 0 && (
            <div className="rounded-3xl border border-[#E5E0D8] bg-white p-5 shadow-xs">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-black text-[#20252B]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                <span>Klauzule warunkowe (włącz / wyłącz w umowie)</span>
              </div>
              <div className="space-y-2">
                {conditionalClauses.map((clause) => {
                  const enabled = enabledClauses[clause.key] ?? clause.defaultEnabled;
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
                      className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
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
              </div>
            </div>
          )}

          {/* Survey Questions Area */}
          {totalFields === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D8D1C6] bg-white p-6 text-center">
              <FileText className="mx-auto mb-2 h-8 w-8 text-[#9BA3AE]" />
              <p className="text-sm font-bold text-[#20252B]">
                Nie wykryto pól do wypełnienia w tym tekście
              </p>
              <p className="mt-1 text-xs text-[#5A626C]">
                Kliknij &quot;Wklej / edytuj tekst umowy&quot; i oznacz zmienne miejsca jako{" "}
                <strong>{"{{Imię i nazwisko}}"}</strong> lub wykropkowanie <strong>......</strong>.
              </p>
            </div>
          ) : surveyMode === "step" && currentField ? (
            <div className="rounded-3xl border border-[#E5E0D8] bg-white p-6 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full bg-[#FFF7EE] px-3 py-1 text-[11px] font-extrabold text-[#A94D0E]">
                  Pytanie {safeStepIndex + 1} z {totalFields}
                </span>
                {currentField.occurrences > 1 && (
                  <span className="text-[11px] font-semibold text-[#2D7A74]">
                    Wstawi się w {currentField.occurrences} miejscach naraz
                  </span>
                )}
              </div>

              <label
                htmlFor={currentField.id}
                className="block text-base font-black text-[#20252B]"
              >
                {currentField.question}
              </label>
              <p className="mt-1 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[#5A626C]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E98636]" aria-hidden="true" />
                <span>{currentField.helpTip}</span>
              </p>

              <div className="mt-3">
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
            <div className="max-h-[580px] space-y-3 overflow-y-auto rounded-3xl border border-[#E5E0D8] bg-white p-5 shadow-xs">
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
                      <input
                        id={field.id}
                        type={field.inputType}
                        value={values[field.key] ?? ""}
                        onChange={(e) =>
                          handleFieldChange(field.key, e.target.value)
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Live A4 Preview */}
        <div className="lg:sticky lg:top-24 lg:col-span-7">
          <div className="rounded-3xl border border-[#E5E0D8] bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE2] pb-3">
              <div>
                <h2 className="text-sm font-black text-[#20252B]">
                  Podgląd dokumentu A4 na żywo
                </h2>
                <p className="text-[11px] text-[#5A626C]">
                  Kliknij dowolne pomarańczowe pole na kartce, aby od razu do niego przejść
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyFilled}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-extrabold text-[#20252B] hover:bg-[#EFEAE2] cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#2D7A74]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? "Skopiowano" : "Kopiuj tekst"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#323942] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#E98636]" />
                  <span>{exportingPdf ? "Generuję PDF..." : "Pobierz PDF"}</span>
                </button>
              </div>
            </div>

            {isDemoMode && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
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
              <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                Uwaga: pobierasz dokument z danymi DEMO. Kliknij &quot;Pobierz PDF&quot; jeszcze raz, aby potwierdzić, lub kliknij &quot;Rozpocznij własny dokument&quot;.
              </div>
            )}

            {firstMissingIndex >= 0 && filledCount > 0 && !isDemoMode && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E98636]/35 bg-[#FFF7EE] px-3.5 py-2 text-xs text-[#7C3409]">
                <span className="font-semibold">
                  Safety Check: pozostało jeszcze {totalFields - filledCount} pustych pól przed podpisem.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSurveyMode("step");
                    setStepIndex(firstMissingIndex);
                  }}
                  className="rounded-lg bg-[#E98636] px-2.5 py-1 text-[11px] font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer"
                >
                  Przejdź do brakującego pola
                </button>
              </div>
            )}

            {/* A4 Sheet */}
            <div className="max-h-[680px] overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-[#F6F3EE] p-3 sm:p-5">
              <div
                ref={previewSheetRef}
                className="mx-auto min-h-[760px] w-full max-w-[740px] rounded-xl bg-white p-8 text-[13px] leading-[1.7] text-[#1E242B] shadow-md sm:p-12"
              >
                <div className="whitespace-pre-wrap font-serif">
                  {parsed.tokens.map((tok, idx) => {
                    if (tok.type === "text") {
                      return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
                    }
                    const key = tok.fieldKey || "";
                    const val = (values[key] ?? "").trim();
                    const fieldIdx = parsed.fields.findIndex((f) => f.key === key);
                    const fieldObj = fieldIdx >= 0 ? parsed.fields[fieldIdx] : null;
                    if (val) {
                      return (
                        <span
                          key={idx}
                          onClick={() => {
                            if (fieldIdx >= 0) {
                              setSurveyMode("step");
                              setStepIndex(fieldIdx);
                            }
                          }}
                          className="cursor-pointer rounded bg-[#ECFDF5] px-1 font-sans font-bold text-[#14532D] underline decoration-[#2D7A74]/40 underline-offset-2"
                          title={fieldObj?.label}
                        >
                          {val}
                        </span>
                      );
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (fieldIdx >= 0) {
                            setSurveyMode("step");
                            setStepIndex(fieldIdx);
                          }
                        }}
                        className="mx-0.5 inline-block rounded-md border border-[#E98636]/45 bg-[#FFF7EE] px-1.5 py-0.5 font-sans text-[11px] font-extrabold text-[#A94D0E] transition-colors hover:bg-[#FDEBD6] cursor-pointer"
                      >
                        {fieldObj?.label || tok.value}
                      </button>
                    );
                  })}
                </div>

                {/* Standard signature footer */}
                <div className="mt-14 grid grid-cols-2 gap-10 border-t border-dashed border-[#D8D1C6] pt-8 text-center font-sans text-[11px] text-[#5A626C]">
                  <div>
                    <div className="mb-8 border-b border-[#9BA3AE]" />
                    <span>Podpis Strony 1</span>
                  </div>
                  <div>
                    <div className="mb-8 border-b border-[#9BA3AE]" />
                    <span>Podpis Strony 2</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
