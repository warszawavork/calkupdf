"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Copy,
  CopyPlus,
  ExternalLink,
  Home,
  Lock,
  Palette,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  CONFIGURATOR_CATEGORY_LABELS,
  ConfiguratorCategory,
  ConfiguratorEngine,
  NORVIL_CONFIGURATOR_DOC_ID,
  PrivateConfiguratorRule,
  savePrivateConfigurator,
  slugifyConfiguratorId,
} from "@/lib/adminConfig";
import {
  calculatePipelineEstimate,
  createInitialPipelineAnswers,
  createPipelineTemplate,
  sanitizePipelineSchema,
  type PipelineConditionOperator,
  type PipelineConfiguratorSchema,
  type PipelineField,
  type PipelineFieldType,
  type PipelinePdfBinding,
  type PipelinePricingMode,
  type PipelineTemplateId,
} from "@/lib/pipelineConfigurator";
import {
  calculateNorvilCost,
  createInitialNorvilConfig,
} from "@/lib/norvil/norvilEngine";
import {
  getFirebaseAuth,
} from "@/lib/firebase";
import type { NorvilBootstrapPayload, NorvilPricingRates } from "@/lib/norvil/norvilTypes";
import { NorvilPricingModal } from "@/components/norvil/NorvilPricingModal";
import { PipelineConfiguratorRuntime } from "@/components/pipeline/PipelineConfiguratorRuntime";
import { ScaledA4Canvas } from "@/components/documents/ScaledA4Canvas";
import { OfferPreviewA4 } from "@/components/OfferPreviewA4";
import { UnifiedOfferStylePanel } from "@/components/UnifiedOfferStylePanel";
import {
  mergeConfiguratorOfferStyle,
  norvilToOfferData,
  pipelineToOfferData,
  sanitizeOfferOverrides,
  sanitizeOfferStyleForStorage,
  type ConfiguratorOfferOverrides,
} from "@/lib/configuratorOfferAdapter";
import { DEFAULT_OFFER_STYLE, type OfferStyle } from "@/types/offer";

interface AdminConfiguratorBuilderTabProps {
  configs: PrivateConfiguratorRule[];
  createTrigger?: number;
  onRefresh: () => Promise<void>;
  onDeleteConfig: (cfg: PrivateConfiguratorRule) => void;
  onJumpToAccessTab: (cfgId?: string) => void;
  onToast: (msg: string) => void;
}

const FIELD_TYPE_LABELS: Record<PipelineFieldType, string> = {
  single_choice: "Karty wyboru (1 z N)",
  multi_choice: "Wielokrotny wybor (checkboxy)",
  number_slider: "Liczba / Suwak (m2, km, szt.)",
  yes_no: "Przelacznik Tak / Nie",
  text: "Pole tekstowe (np. Klient)",
  textarea: "Dlugi opis / Notatki",
};

const PRICING_MODE_LABELS: Record<PipelinePricingMode, string> = {
  none: "Bez wplywu na cene (parametr / dane)",
  fixed: "Cena ryczaltowa netto (zl)",
  per_unit: "Liczba x cena jednostkowa (zl)",
  per_ref_field: "Cena opcji x pole liczbowe (np. m2)",
  per_sum_fields: "Cena opcji x suma pol (np. dom+taras)",
  multiplier_on_base: "Mnoznik na pozycje bazowa (np. x1.5)",
};

const makeBuilderId = (prefix: string, suffix = "") =>
  `${prefix}_${Date.now().toString(36)}${suffix}`;

export function AdminConfiguratorBuilderTab({
  configs,
  createTrigger = 0,
  onRefresh,
  onDeleteConfig,
  onJumpToAccessTab,
  onToast,
}: AdminConfiguratorBuilderTabProps) {
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [creatingMode, setCreatingMode] = useState(false);
  const creatorFormRef = useRef<HTMLDivElement | null>(null);
  const lastCreateTriggerRef = useRef(0);

  // Rule metadata state
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [engine, setEngine] = useState<ConfiguratorEngine>("pipeline");
  const [category, setCategory] = useState<ConfiguratorCategory>("wyceny");
  const [tallyUrl, setTallyUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [active, setActive] = useState(true);
  const [allowedEmails, setAllowedEmails] = useState<string[]>([]);
  const [allowedEmailsDraft, setAllowedEmailsDraft] = useState("");
  const [createdAt, setCreatedAt] = useState<string | undefined>(undefined);

  // Pipeline builder state
  const [schema, setSchema] = useState<PipelineConfiguratorSchema>(() =>
    createPipelineTemplate("domy_modulowe")
  );
  const [builderSubTab, setBuilderSubTab] = useState<"steps" | "pricing" | "branding" | "preview">(
    "steps"
  );
  const [selectedStepId, setSelectedStepId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  // Built-in NORVIL official pricing + permanent OfferStyle modals (Admin-only)
  const [norvilModalOpen, setNorvilModalOpen] = useState(false);
  const [norvilDesignModalOpen, setNorvilDesignModalOpen] = useState(false);
  const [norvilOfferStyleDraft, setNorvilOfferStyleDraft] = useState<OfferStyle>(
    DEFAULT_OFFER_STYLE
  );
  const [norvilOfferOverridesDraft, setNorvilOfferOverridesDraft] =
    useState<ConfiguratorOfferOverrides>({});
  const [norvilBootstrap, setNorvilBootstrap] = useState<NorvilBootstrapPayload | null>(null);
  const [loadingNorvil, setLoadingNorvil] = useState(false);

  const norvilRule = useMemo(
    () => configs.find((c) => c.id === NORVIL_CONFIGURATOR_DOC_ID || c.engine === "norvil") || null,
    [configs]
  );

  // Unified list of ALL configurators (always includes built-in NORVIL even before its first Firestore save)
  const allConfigurators = useMemo<PrivateConfiguratorRule[]>(() => {
    if (norvilRule) return configs;
    const builtInNorvil: PrivateConfiguratorRule = {
      id: NORVIL_CONFIGURATOR_DOC_ID,
      slug: NORVIL_CONFIGURATOR_DOC_ID,
      title: "NORVIL Domy Modulowe",
      clientCompany: "NORVIL DOMY MODULOWE",
      engine: "norvil",
      category: "domy",
      tallyUrl: "",
      tallyFormId: "",
      moduleScope: "all",
      allowedEmails: ["norvil.ndm.pl@gmail.com"],
      active: true,
      notes: "Zamkniety 10-krokowy konfigurator domow modulowych NORVIL. Cennik edytuje wylacznie Administrator.",
      createdAt: "",
      updatedAt: "",
    };
    return [builtInNorvil, ...configs];
  }, [configs, norvilRule]);

  // Group all configurators by company so Admin can manage & add multiple configurators per company effortlessly
  const configuratorsByCompany = useMemo(() => {
    const groups = new Map<
      string,
      {
        companyName: string;
        items: PrivateConfiguratorRule[];
        emails: string[];
      }
    >();
    for (const cfg of allConfigurators) {
      const name = (cfg.clientCompany || cfg.title || "Konfiguratory B2B").trim();
      const key = name.toLowerCase();
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(cfg);
        for (const em of cfg.allowedEmails) {
          const norm = em.trim().toLowerCase();
          if (norm && !existing.emails.includes(norm)) existing.emails.push(norm);
        }
      } else {
        groups.set(key, {
          companyName: name,
          items: [cfg],
          emails: Array.from(
            new Set(cfg.allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
          ),
        });
      }
    }
    return Array.from(groups.values());
  }, [allConfigurators]);

  const allFieldsFlat = useMemo(() => {
    const out: Array<{ stepId: string; stepTitle: string; field: PipelineField }> = [];
    for (const st of schema.steps) {
      for (const f of st.fields) {
        out.push({ stepId: st.id, stepTitle: st.title, field: f });
      }
    }
    return out;
  }, [schema]);

  const numericFields = useMemo(
    () => allFieldsFlat.filter((x) => x.field.type === "number_slider"),
    [allFieldsFlat]
  );

  const pricedFields = useMemo(
    () => allFieldsFlat.filter((x) => x.field.pricingMode !== "none"),
    [allFieldsFlat]
  );

  const activeStep = useMemo(() => {
    return schema.steps.find((s) => s.id === selectedStepId) || schema.steps[0] || null;
  }, [schema.steps, selectedStepId]);

  const openNewFromTemplate = (
    tplId: PipelineTemplateId,
    label: string,
    prefill?: {
      clientCompany?: string;
      allowedEmails?: string[];
      offerStyle?: OfferStyle;
      branding?: Partial<PipelineConfiguratorSchema["branding"]>;
    }
  ) => {
    const tpl = createPipelineTemplate(tplId);
    const companyName = prefill?.clientCompany?.trim() || tpl.branding.brandName;
    const prefillEmails = prefill?.allowedEmails || [];
    const nextSchema: PipelineConfiguratorSchema = {
      ...tpl,
      branding: {
        ...tpl.branding,
        brandName: companyName,
        ...(prefill?.branding || {}),
      },
      ...(prefill?.offerStyle ? { offerStyle: structuredClone(prefill.offerStyle) } : {}),
    };
    const baseSlug = slugifyConfiguratorId(label) || `cfg-${Date.now()}`;
    const slugTaken = allConfigurators.some((c) => c.slug === baseSlug || c.id === baseSlug);
    const uniqueSlug = slugTaken ? `${baseSlug}-${allConfigurators.length + 1}` : baseSlug;

    setEditingRuleId(null);
    setCreatingMode(true);
    setEngine("pipeline");
    setCategory(tplId === "domy_modulowe" ? "domy" : "wyceny");
    setTitle(label);
    setSlug(uniqueSlug);
    setClientCompany(companyName);
    setTallyUrl("");
    setNotes("Wlasny silnik CalcuPDF Pipeline -> Oferta A4 PDF. Ceny edytuje wylacznie Administrator.");
    setActive(true);
    setAllowedEmails(prefillEmails);
    setAllowedEmailsDraft(prefillEmails.join(", "));
    setCreatedAt(undefined);
    setSchema(nextSchema);
    setSelectedStepId(nextSchema.steps[0]?.id || "");
    setBuilderSubTab("steps");
    window.setTimeout(() => {
      creatorFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const openDuplicateRule = (source: PrivateConfiguratorRule) => {
    const baseSchema = source.pipelineSchema
      ? sanitizePipelineSchema(structuredClone(source.pipelineSchema))
      : createPipelineTemplate("domy_modulowe");
    const copyTitle = `${source.title} (Wariant ${allConfigurators.length + 1})`;
    const copySlug = slugifyConfiguratorId(`${source.slug}-${allConfigurators.length + 1}`);
    setEditingRuleId(null);
    setCreatingMode(true);
    setEngine("pipeline");
    setCategory(source.category);
    setTitle(copyTitle);
    setSlug(copySlug);
    setClientCompany(source.clientCompany || baseSchema.branding.brandName);
    setTallyUrl("");
    setNotes(source.notes || "Zduplikowany konfigurator firmowy CalcuPDF Pipeline.");
    setActive(true);
    setAllowedEmails([...source.allowedEmails]);
    setAllowedEmailsDraft(source.allowedEmails.join(", "));
    setCreatedAt(undefined);
    setSchema(baseSchema);
    setSelectedStepId(baseSchema.steps[0]?.id || "");
    setBuilderSubTab("steps");
    window.setTimeout(() => {
      creatorFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    onToast(`Skopiowano ustawienia z "${source.title}" - nadaj nazwe i kliknij Zapisz.`);
  };

  useEffect(() => {
    if (createTrigger > 0 && createTrigger !== lastCreateTriggerRef.current) {
      lastCreateTriggerRef.current = createTrigger;
      openNewFromTemplate("domy_modulowe", "Nowy Konfigurator Firmowy");
    }
  }, [createTrigger]);

  const openEditRule = (rule: PrivateConfiguratorRule) => {
    setEditingRuleId(rule.id);
    setCreatingMode(true);
    setEngine(rule.engine);
    setCategory(rule.category);
    setTitle(rule.title);
    setSlug(rule.slug);
    setClientCompany(rule.clientCompany);
    setTallyUrl(rule.tallyUrl);
    setNotes(rule.notes);
    setActive(rule.active);
    setAllowedEmails(rule.allowedEmails);
    setAllowedEmailsDraft(rule.allowedEmails.join(", "));
    setCreatedAt(rule.createdAt);
    if (rule.engine === "pipeline") {
      const nextSchema = rule.pipelineSchema
        ? sanitizePipelineSchema(rule.pipelineSchema)
        : createPipelineTemplate("pusty");
      setSchema(nextSchema);
      setSelectedStepId(nextSchema.steps[0]?.id || "");
    }
    setBuilderSubTab("steps");
    window.setTimeout(() => {
      creatorFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const fetchNorvilBootstrap = async (): Promise<NorvilBootstrapPayload | null> => {
    setLoadingNorvil(true);
    try {
      const auth = await getFirebaseAuth();
      const idToken = await auth?.currentUser?.getIdToken();
      if (!idToken) {
        onToast("Zaloguj sie ponownie jako Administrator.");
        return null;
      }
      const res = await fetch("/api/norvil-configurator/bootstrap", {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      if (!res.ok) {
        onToast("Nie udalo sie pobrac danych NORVIL z serwera.");
        return null;
      }
      const data = (await res.json()) as NorvilBootstrapPayload;
      setNorvilBootstrap(data);
      return data;
    } catch {
      onToast("Blad polaczenia z serwerem NORVIL.");
      return null;
    } finally {
      setLoadingNorvil(false);
    }
  };

  const handleOpenNorvilPricingEditor = async () => {
    const data = await fetchNorvilBootstrap();
    if (data) setNorvilModalOpen(true);
  };

  const handleOpenNorvilDesignEditor = async () => {
    const data = await fetchNorvilBootstrap();
    if (data) {
      setNorvilOfferStyleDraft(
        mergeConfiguratorOfferStyle({
          companyStyle: norvilRule?.norvilOfferStyle || data.offerStyle,
          legacyDesign: norvilRule?.norvilDesignOverride || data.offerDesign,
          fallbackLogoUrl: data.logoDataUrl,
          defaultWatermarkText: "NORVIL",
        })
      );
      setNorvilOfferOverridesDraft(
        sanitizeOfferOverrides(norvilRule?.norvilOfferOverrides || data.offerOverrides)
      );
      setNorvilDesignModalOpen(true);
    }
  };

  const handleSaveNorvilOfficialRates = async (nextRates: NorvilPricingRates) => {
    try {
      await savePrivateConfigurator({
        id: NORVIL_CONFIGURATOR_DOC_ID,
        slug: NORVIL_CONFIGURATOR_DOC_ID,
        title: norvilRule?.title || "NORVIL Domy Modulowe",
        clientCompany: norvilRule?.clientCompany || "NORVIL DOMY MODULOWE",
        engine: "norvil",
        category: "domy",
        moduleScope: "all",
        allowedEmails:
          norvilRule && norvilRule.allowedEmails.length > 0
            ? norvilRule.allowedEmails
            : ["norvil.ndm.pl@gmail.com"],
        active: norvilRule ? norvilRule.active : true,
        notes:
          norvilRule?.notes ||
          "Zamkniety konfigurator domow modulowych NORVIL. Cennik edytuje wylacznie Administrator.",
        norvilRatesOverride: nextRates,
        norvilDesignOverride: norvilRule?.norvilDesignOverride,
        norvilOfferStyle: norvilRule?.norvilOfferStyle,
        norvilOfferOverrides: norvilRule?.norvilOfferOverrides,
        createdAt: norvilRule?.createdAt,
      });
      await onRefresh();
      onToast("Zapisano oficjalny cennik NORVIL w Firestore dla wszystkich przypisanych doradcow.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Nie udalo sie zapisac cennika NORVIL.");
    }
  };

  const handleSaveNorvilPermanentDesign = async () => {
    try {
      await savePrivateConfigurator({
        id: NORVIL_CONFIGURATOR_DOC_ID,
        slug: NORVIL_CONFIGURATOR_DOC_ID,
        title: norvilRule?.title || "NORVIL Domy Modulowe",
        clientCompany: norvilRule?.clientCompany || "NORVIL DOMY MODULOWE",
        engine: "norvil",
        category: "domy",
        moduleScope: "all",
        allowedEmails:
          norvilRule && norvilRule.allowedEmails.length > 0
            ? norvilRule.allowedEmails
            : ["norvil.ndm.pl@gmail.com"],
        active: norvilRule ? norvilRule.active : true,
        notes:
          norvilRule?.notes ||
          "Zamkniety konfigurator domow modulowych NORVIL. Cennik edytuje wylacznie Administrator.",
        norvilRatesOverride: norvilRule?.norvilRatesOverride,
        norvilDesignOverride: norvilRule?.norvilDesignOverride,
        norvilOfferStyle: sanitizeOfferStyleForStorage(norvilOfferStyleDraft),
        norvilOfferOverrides: sanitizeOfferOverrides(norvilOfferOverridesDraft),
        createdAt: norvilRule?.createdAt,
      });
      await onRefresh();
      setNorvilDesignModalOpen(false);
      onToast("Zapisano pelny styl oferty NORVIL (pieczatka, znak wodny, kolory) na stale w chmurze.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Nie udalo sie zapisac stylu NORVIL.");
    }
  };

  const handleSaveRule = async () => {
    if (!title.trim()) {
      onToast("Podaj nazwe konfiguratora.");
      return;
    }
    setSaving(true);
    try {
      const cleanSlug = slugifyConfiguratorId(slug || title) || `cfg-${Date.now()}`;
      const parsedEmails = Array.from(
        new Set(
          allowedEmailsDraft
            .split(/[\n,;]+/)
            .map((e) => e.trim().toLowerCase())
            .filter((e) => e.includes("@") && e.includes("."))
        )
      );
      const effectiveEngine: ConfiguratorEngine =
        engine === "tally" || engine === "builtin" ? "pipeline" : engine;
      await savePrivateConfigurator({
        id: editingRuleId || cleanSlug,
        slug: editingRuleId || cleanSlug,
        title: title.trim(),
        clientCompany: clientCompany.trim() || schema.branding.brandName,
        engine: effectiveEngine,
        category,
        tallyUrl: "",
        moduleScope: "all",
        allowedEmails: parsedEmails,
        active,
        notes: notes.trim(),
        pipelineSchema: effectiveEngine === "pipeline" ? sanitizePipelineSchema(schema) : undefined,
        createdAt,
      });
      await onRefresh();
      setCreatingMode(false);
      setEditingRuleId(null);
      onToast(`Zapisano konfigurator "${title.trim()}" w chmurze.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Nie udalo sie zapisac konfiguratora.");
    } finally {
      setSaving(false);
    }
  };

  // --- STEP & FIELD MUTATION HELPERS ---
  const addStep = () => {
    const id = `step_${Date.now()}`;
    const nextStep = {
      id,
      title: `${schema.steps.length + 1}. Nowy etap`,
      subtitle: "",
      showIf: null,
      fields: [],
    };
    setSchema((prev) => ({ ...prev, steps: [...prev.steps, nextStep] }));
    setSelectedStepId(id);
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= schema.steps.length) return;
    setSchema((prev) => {
      const next = [...prev.steps];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, steps: next };
    });
  };

  const removeStep = (stepId: string) => {
    if (schema.steps.length <= 1) {
      onToast("Konfigurator musi miec co najmniej 1 etap.");
      return;
    }
    setSchema((prev) => ({
      ...prev,
      steps: prev.steps.filter((s) => s.id !== stepId),
    }));
  };

  const updateStepMeta = (stepId: string, patch: Partial<PipelineConfiguratorSchema["steps"][number]>) => {
    setSchema((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
    }));
  };

  const addField = (stepId: string, type: PipelineFieldType) => {
    const id = makeBuilderId("q");
    const newField: PipelineField = {
      id,
      type,
      label:
        type === "single_choice"
          ? "Wybierz wariant"
          : type === "multi_choice"
            ? "Wybierz dodatki"
            : type === "number_slider"
              ? "Podaj ilosc / metraz"
              : type === "yes_no"
                ? "Czy doliczyc opcje?"
                : "Informacja od klienta",
      description: "",
      unit: type === "number_slider" ? "m2" : "",
      min: 0,
      max: 200,
      step: 1,
      defaultValue:
        type === "single_choice"
          ? "opcja_1"
          : type === "multi_choice"
            ? []
            : type === "number_slider"
              ? 10
              : type === "yes_no"
                ? false
                : "",
      options:
        type === "single_choice" || type === "multi_choice"
          ? [
              { id: makeBuilderId("o", "_1"), value: "opcja_1", label: "Wariant Podstawowy", price: 1000 },
              { id: makeBuilderId("o", "_2"), value: "opcja_2", label: "Wariant Premium", price: 2500 },
            ]
          : [],
      pricingMode:
        type === "text" || type === "textarea"
          ? "none"
          : type === "number_slider"
            ? "per_unit"
            : "fixed",
      unitPrice: type === "number_slider" ? 100 : type === "yes_no" ? 1500 : 0,
      vatRate: 0.23,
      showIf: null,
      pdfBinding: "none",
    };
    setSchema((prev) => ({
      ...prev,
      steps: prev.steps.map((s) =>
        s.id === stepId ? { ...s, fields: [...s.fields, newField] } : s
      ),
    }));
  };

  const updateField = (stepId: string, fieldId: string, patch: Partial<PipelineField>) => {
    setSchema((prev) => ({
      ...prev,
      steps: prev.steps.map((s) =>
        s.id !== stepId
          ? s
          : {
              ...s,
              fields: s.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
            }
      ),
    }));
  };

  const removeField = (stepId: string, fieldId: string) => {
    setSchema((prev) => ({
      ...prev,
      steps: prev.steps.map((s) =>
        s.id !== stepId ? s : { ...s, fields: s.fields.filter((f) => f.id !== fieldId) }
      ),
    }));
  };

  const moveField = (stepId: string, fieldIndex: number, delta: -1 | 1) => {
    setSchema((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => {
        if (s.id !== stepId) return s;
        const target = fieldIndex + delta;
        if (target < 0 || target >= s.fields.length) return s;
        const next = [...s.fields];
        const [moved] = next.splice(fieldIndex, 1);
        next.splice(target, 0, moved);
        return { ...s, fields: next };
      }),
    }));
  };

  const handleBrandingLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 180 * 1024) {
      onToast("Logo jest za duze (maks. 180 KB dla szybkiego zapisu Firestore).");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const nextLogo = String(reader.result || "");
      setSchema((prev) => ({
        ...prev,
        branding: { ...prev.branding, logoDataUrl: nextLogo },
        offerStyle: prev.offerStyle
          ? { ...prev.offerStyle, logoDataUrl: nextLogo, showLogo: true }
          : prev.offerStyle,
      }));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      {/* TOP ACTION BAR: 1-CLICK CREATE NEW CONFIGURATOR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E98636]/40 bg-white p-4 sm:p-5 shadow-xs">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
            Wlasny Silnik Konfiguratorow CalcuPDF (100% nasza infrastruktura)
          </div>
          <h2 className="mt-0.5 text-base font-extrabold text-[#20252B] sm:text-lg">
            Konfiguratory firmowe ({allConfigurators.length}) - Pipeline PDF i NORVIL
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewFromTemplate("domy_modulowe", "Nowy Konfigurator Firmowy")}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#E98636] px-5 py-2 text-xs font-extrabold text-[#20252B] shadow-xs hover:bg-[#DC7524] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Stworz nowy konfigurator</span>
          </button>
          <button
            type="button"
            onClick={() => openNewFromTemplate("pusty", "Nowy Konfigurator (od zera)")}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-4 py-2 text-xs font-bold text-[#20252B] hover:border-[#20252B] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#A94D0E]" />
            <span>Pusty od zera</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpToAccessTab()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#1F4E4A]/30 bg-[#EDF4F2] px-4 py-2 text-xs font-bold text-[#1F4E4A] hover:bg-[#DCE8E6] cursor-pointer"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Podlacz konta ({Array.from(new Set(allConfigurators.flatMap((c) => c.allowedEmails))).length})</span>
          </button>
        </div>
      </div>

      {/* COMPANY-GROUPED DIRECTORY OF ALL CONFIGURATORS (EASY MULTI-CONFIGURATOR PER COMPANY!) */}
      <div className="space-y-4">
        {configuratorsByCompany.map((group) => {
          const sampleBranding = group.items.find((i) => i.pipelineSchema)?.pipelineSchema?.branding;
          const sampleOfferStyle =
            group.items.find((i) => i.norvilOfferStyle)?.norvilOfferStyle ||
            group.items.find((i) => i.pipelineSchema?.offerStyle)?.pipelineSchema?.offerStyle;
          return (
            <div
              key={group.companyName}
              className="rounded-3xl border border-[#20252B]/12 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/8 pb-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-extrabold text-[#20252B]">
                        {group.companyName}
                      </h3>
                      <span className="rounded-full bg-[#FDF3E8] border border-[#E98636]/35 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#A94D0E]">
                        {group.items.length}{" "}
                        {group.items.length === 1
                          ? "konfigurator"
                          : group.items.length < 5
                            ? "konfiguratory"
                            : "konfiguratorow"}
                      </span>
                      <span className="rounded-full bg-[#EDF4F2] border border-[#1F4E4A]/20 px-2.5 py-0.5 text-[10.5px] font-bold text-[#1F4E4A]">
                        {group.emails.length} podlaczonych kont
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5A626C]">
                      Firma automatycznie widzi przelacznik miedzy wszystkimi swoimi konfiguratorami na{" "}
                      <code className="text-[#A94D0E]">/konfiguratory</code>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openNewFromTemplate(
                      "domy_modulowe",
                      `${group.companyName} - Konfigurator ${group.items.length + 1}`,
                      {
                        clientCompany: group.companyName,
                        allowedEmails: group.emails,
                        offerStyle: sampleOfferStyle,
                        branding: sampleBranding,
                      }
                    )
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#20252B] px-4 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#E98636]" />
                  <span>Kolejny konfigurator dla tej firmy</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {group.items.map((cfg) => {
                  const isNorvil = cfg.engine === "norvil" || cfg.id === NORVIL_CONFIGURATOR_DOC_ID;
                  const isLegacy = cfg.engine === "tally" || cfg.engine === "builtin";
                  return (
                    <div
                      key={cfg.id}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${
                        isNorvil
                          ? "border-[#1F4E4A]/30 bg-gradient-to-br from-[#EDF4F2]/80 via-white to-[#FDF3E8]/60"
                          : "border-[#20252B]/12 bg-[#FAF8F4]"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#F5D6B8]">
                            {isNorvil && <Home className="h-3 w-3 text-[#E98636]" />}
                            <span>
                              {cfg.engine === "pipeline"
                                ? "CalcuPDF Pipeline"
                                : isNorvil
                                  ? "NORVIL · 10 krokow"
                                  : "Wymaga migracji -> Pipeline"}
                            </span>
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              cfg.active
                                ? "bg-[#DCE8E6] text-[#1F4E4A]"
                                : "bg-[#FBEAE8] text-[#9A2C22]"
                            }`}
                          >
                            {cfg.active ? "Aktywny" : "Wstrzymany"}
                          </span>
                        </div>

                        <div>
                          <div className="text-sm font-extrabold text-[#20252B]">{cfg.title}</div>
                          <div className="text-xs text-[#5A626C]">
                            <code className="text-[11px] text-[#A94D0E]">
                              /konfiguratory?private={isNorvil ? "norvil" : cfg.slug}
                            </code>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {cfg.allowedEmails.length === 0 ? (
                            <span className="text-[11px] font-semibold text-[#7A838E]">
                              Brak podlaczonych kont (tylko Admin)
                            </span>
                          ) : (
                            <>
                              {cfg.allowedEmails.slice(0, 3).map((em) => (
                                <span
                                  key={em}
                                  className="rounded-full border border-[#1F4E4A]/20 bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#1F4E4A]"
                                >
                                  {em}
                                </span>
                              ))}
                              {cfg.allowedEmails.length > 3 && (
                                <span className="rounded-full bg-[#20252B]/8 px-2 py-0.5 text-[10.5px] font-bold text-[#20252B]">
                                  +{cfg.allowedEmails.length - 3} wiecej
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 border-t border-[#20252B]/8 pt-2.5">
                        {isNorvil ? (
                          <>
                            <button
                              type="button"
                              disabled={loadingNorvil}
                              onClick={() => void handleOpenNorvilPricingEditor()}
                              className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#313840] cursor-pointer"
                            >
                              <SlidersHorizontal className="h-3 w-3 text-[#E98636]" />
                              <span>{loadingNorvil ? "..." : "Cennik (Admin)"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={loadingNorvil}
                              onClick={() => void handleOpenNorvilDesignEditor()}
                              className="inline-flex items-center gap-1 rounded-full border border-[#E98636]/50 bg-[#FDF3E8] px-3 py-1.5 text-[11px] font-bold text-[#A94D0E] hover:bg-[#F9E3CA] cursor-pointer"
                            >
                              <Palette className="h-3 w-3" />
                              <span>Styl i Pieczatka</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                openEditRule(cfg);
                                if (isLegacy) {
                                  setEngine("pipeline");
                                  const tpl = createPipelineTemplate("domy_modulowe");
                                  setSchema({
                                    ...tpl,
                                    branding: {
                                      ...tpl.branding,
                                      brandName:
                                        cfg.clientCompany || cfg.title || tpl.branding.brandName,
                                    },
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#313840] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3 text-[#E98636]" />
                              <span>
                                {isLegacy ? "Przenies na Pipeline" : "Edytuj pytania, ceny i styl"}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openDuplicateRule(cfg)}
                              title="Utworz kopie jako kolejny konfigurator tej firmy"
                              className="inline-flex items-center gap-1 rounded-full border border-[#E98636]/45 bg-[#FDF3E8] px-2.5 py-1.5 text-[11px] font-bold text-[#A94D0E] hover:bg-[#F9E3CA] cursor-pointer"
                            >
                              <CopyPlus className="h-3 w-3" />
                              <span>Duplikuj</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onJumpToAccessTab(cfg.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/30 bg-white px-3 py-1.5 text-[11px] font-bold text-[#1F4E4A] hover:bg-[#EDF4F2] cursor-pointer"
                        >
                          <Users className="h-3 w-3" />
                          <span>Konta ({cfg.allowedEmails.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const slugPart = isNorvil ? "norvil" : cfg.slug;
                            const url = `${window.location.origin}/konfiguratory?private=${slugPart}`;
                            void navigator.clipboard?.writeText(url);
                            onToast(`Skopiowano link: ${url}`);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#4E5866] cursor-pointer"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Link</span>
                        </button>
                        <Link
                          href={`/konfiguratory?private=${isNorvil ? "norvil" : cfg.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-full border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#4E5866]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Podglad</span>
                        </Link>
                        {!isNorvil && (
                          <button
                            type="button"
                            onClick={() => onDeleteConfig(cfg)}
                            className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#9A2C22]/25 bg-[#FBEAE8] px-2.5 py-1.5 text-[11px] font-bold text-[#9A2C22] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Usun</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* CREATE NEW PIPELINE CONFIGURATOR BAR */}
      {!creatingMode && (
        <div className="rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                Silnik Konfiguratorow CalcuPDF (Logika Tally -&gt; Oferta PDFMaker)
              </div>
              <h3 className="mt-0.5 text-base font-extrabold text-[#20252B]">
                Utworz nowy konfigurator Pipeline dla firmy
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/20 bg-[#EDF4F2] px-3 py-1 text-[11px] font-bold text-[#1F4E4A]">
              <Lock className="h-3 w-3" />
              <span>Ceny edytuje tylko Admin</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                {
                  tpl: "domy_modulowe" as const,
                  title: "Domy Modulowe (wz. NORVIL)",
                  sub: "Metraz, standard, fundament dom+taras, transport warunkowy",
                },
                {
                  tpl: "fotowoltaika" as const,
                  title: "Fotowoltaika + Magazyn",
                  sub: "Moc kWp, warunek magazynu energii, VAT 8%",
                },
                {
                  tpl: "wykonczenie" as const,
                  title: "Wykonczenie Pod Klucz",
                  sub: "Metraz lokalu, 3 pakiety za m2, prace dodatkowe",
                },
                {
                  tpl: "pusty" as const,
                  title: "Pusty Pipeline (od zera)",
                  sub: "Zbuduj wlasne etapy, pytania, logike i cennik",
                },
              ] as const
            ).map((item) => (
              <button
                key={item.tpl}
                type="button"
                onClick={() => openNewFromTemplate(item.tpl, item.title)}
                className="group rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 text-left transition-all hover:border-[#E98636] hover:bg-white cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <Sparkles className="h-4 w-4 text-[#A94D0E]" />
                  <Plus className="h-4 w-4 text-[#5A626C] group-hover:text-[#A94D0E]" />
                </div>
                <div className="mt-2 text-sm font-extrabold text-[#20252B]">{item.title}</div>
                <p className="mt-1 text-[11.5px] text-[#5A626C] leading-snug">{item.sub}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* FULL VISUAL PIPELINE BUILDER & ADMIN PRICE EDITOR */}
      {creatingMode && (
        <div
          ref={creatorFormRef}
          className="rounded-3xl border border-[#20252B]/15 bg-white p-5 sm:p-6 shadow-md space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/10 pb-4">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                {editingRuleId ? `Edycja konfiguratora: ${editingRuleId}` : "Kreator nowego konfiguratora"}
              </div>
              <h3 className="text-lg font-extrabold text-[#20252B]">
                {title || "Nowy Konfigurator Pipeline"}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCreatingMode(false);
                  setEditingRuleId(null);
                }}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#D8D1C6] bg-white px-4 py-1.5 text-xs font-bold text-[#4E5866] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Anuluj</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveRule()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#20252B] px-5 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5 text-[#E98636]" />
                <span>{saving ? "Zapisywanie..." : "Zapisz konfigurator w chmurze"}</span>
              </button>
            </div>
          </div>

          {/* Basic Configurator Metadata */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="text-xs font-bold text-[#20252B]">Nazwa konfiguratora</span>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!editingRuleId) setSlug(slugifyConfiguratorId(e.target.value));
                }}
                className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#20252B]">Firma / Klient B2B</span>
              <input
                type="text"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#20252B]">Silnik konfiguratora</span>
              <div className="mt-1 flex h-[34px] items-center rounded-xl border border-[#1F4E4A]/25 bg-[#EDF4F2] px-3 text-xs font-extrabold text-[#1F4E4A]">
                CalcuPDF Pipeline (Wlasny silnik -&gt; Oferta A4)
              </div>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#20252B]">Kategoria</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ConfiguratorCategory)}
                className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold"
              >
                {Object.entries(CONFIGURATOR_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.pl}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-[#20252B]">
              Przypisane konta Google tej firmy (oddzielone przecinkiem - od razu dostana dostep na /konfiguratory)
            </span>
            <input
              type="text"
              value={allowedEmailsDraft}
              onChange={(e) => setAllowedEmailsDraft(e.target.value)}
              placeholder="np. firma@gmail.com, doradca@gmail.com"
              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </label>

          {/* PIPELINE SUB-TABS */}
          {engine === "pipeline" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5 border-b border-[#20252B]/10 pb-3">
                {(
                  [
                    { id: "steps", label: "1. Etapy, Pytania i Logika (Tally)" },
                    { id: "pricing", label: `2. Szybki Cennik Admina (${pricedFields.length})` },
                    { id: "branding", label: "3. Styl, Pieczatka, Znak Wodny i Branding" },
                    { id: "preview", label: "4. Podglad na zywo (oczami doradcy)" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBuilderSubTab(t.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                      builderSubTab === t.id
                        ? "bg-[#20252B] text-white"
                        : "border border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* SUBTAB 1: STEPS & QUESTIONS BUILDER */}
              {builderSubTab === "steps" && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Steps Sidebar */}
                  <div className="lg:col-span-4 space-y-2 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
                        Etapy Pipeline ({schema.steps.length})
                      </span>
                      <button
                        type="button"
                        onClick={addStep}
                        className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        <Plus className="h-3 w-3 text-[#E98636]" />
                        <span>Etap</span>
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {schema.steps.map((st, idx) => {
                        const selected = activeStep?.id === st.id;
                        return (
                          <div
                            key={st.id}
                            className={`flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2 text-xs ${
                              selected
                                ? "border-[#E98636] bg-white shadow-2xs"
                                : "border-[#20252B]/8 bg-white/60"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedStepId(st.id)}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="truncate font-extrabold text-[#20252B]">{st.title}</div>
                              <div className="text-[10.5px] text-[#5A626C]">
                                {st.fields.length} pytan
                                {st.showIf?.fieldId ? " · Warunkowy" : ""}
                              </div>
                            </button>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => moveStep(idx, -1)}
                                className="p-1 text-[#5A626C] hover:text-[#20252B] cursor-pointer"
                                title="Wyzej"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveStep(idx, 1)}
                                className="p-1 text-[#5A626C] hover:text-[#20252B] cursor-pointer"
                                title="Nizej"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeStep(st.id)}
                                className="p-1 text-[#9A2C22] cursor-pointer"
                                title="Usun etap"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Step Fields Editor */}
                  {activeStep && (
                    <div className="lg:col-span-8 space-y-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                        <label className="block">
                          <span className="text-[11px] font-bold text-[#4E5866]">Tytul etapu</span>
                          <input
                            type="text"
                            value={activeStep.title}
                            onChange={(e) => updateStepMeta(activeStep.id, { title: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs font-extrabold"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-bold text-[#4E5866]">Podtytul / wskazowka</span>
                          <input
                            type="text"
                            value={activeStep.subtitle || ""}
                            onChange={(e) =>
                              updateStepMeta(activeStep.id, { subtitle: e.target.value })
                            }
                            className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs"
                          />
                        </label>
                      </div>

                      {/* Add Question Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5A626C] mr-1">
                          + Dodaj pytanie:
                        </span>
                        {(Object.keys(FIELD_TYPE_LABELS) as PipelineFieldType[]).map((ft) => (
                          <button
                            key={ft}
                            type="button"
                            onClick={() => addField(activeStep.id, ft)}
                            className="rounded-full border border-[#D8D1C6] bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer"
                          >
                            + {FIELD_TYPE_LABELS[ft].split(" ")[0]}
                          </button>
                        ))}
                      </div>

                      {/* Field Cards */}
                      <div className="space-y-3">
                        {activeStep.fields.map((field, fIdx) => (
                          <div
                            key={field.id}
                            className="rounded-2xl border border-[#20252B]/12 bg-white p-4 space-y-3 shadow-2xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5">
                              <span className="rounded-full bg-[#FAF8F4] border border-[#D8D1C6] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#A94D0E]">
                                {FIELD_TYPE_LABELS[field.type]} · ID: {field.id}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => moveField(activeStep.id, fIdx, -1)}
                                  className="p-1 text-[#5A626C] hover:text-[#20252B] cursor-pointer"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveField(activeStep.id, fIdx, 1)}
                                  className="p-1 text-[#5A626C] hover:text-[#20252B] cursor-pointer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeField(activeStep.id, field.id)}
                                  className="p-1 text-[#9A2C22] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <label className="block">
                                <span className="text-[11px] font-bold text-[#4E5866]">Tresc pytania</span>
                                <input
                                  type="text"
                                  value={field.label}
                                  onChange={(e) =>
                                    updateField(activeStep.id, field.id, { label: e.target.value })
                                  }
                                  className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold"
                                />
                              </label>
                              <label className="block">
                                <span className="text-[11px] font-bold text-[#4E5866]">
                                  Sposob wyceny (tylko Admin)
                                </span>
                                <select
                                  value={field.pricingMode}
                                  onChange={(e) =>
                                    updateField(activeStep.id, field.id, {
                                      pricingMode: e.target.value as PipelinePricingMode,
                                    })
                                  }
                                  className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-bold"
                                >
                                  {(Object.keys(PRICING_MODE_LABELS) as PipelinePricingMode[]).map(
                                    (pm) => (
                                      <option key={pm} value={pm}>
                                        {PRICING_MODE_LABELS[pm]}
                                      </option>
                                    )
                                  )}
                                </select>
                              </label>
                            </div>

                            {/* Pricing Reference / Slider / VAT row */}
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                              {(field.type === "number_slider" || field.type === "yes_no") && (
                                <label className="block">
                                  <span className="text-[11px] font-bold text-[#4E5866]">
                                    Stawka netto (zl)
                                  </span>
                                  <input
                                    type="number"
                                    value={field.unitPrice ?? 0}
                                    onChange={(e) =>
                                      updateField(activeStep.id, field.id, {
                                        unitPrice: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-xs font-extrabold tabular-nums"
                                  />
                                </label>
                              )}

                              {field.type === "number_slider" && (
                                <>
                                  <label className="block">
                                    <span className="text-[11px] font-bold text-[#4E5866]">Jednostka (np. m2, km)</span>
                                    <input
                                      type="text"
                                      value={field.unit || ""}
                                      onChange={(e) =>
                                        updateField(activeStep.id, field.id, { unit: e.target.value })
                                      }
                                      className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-xs"
                                    />
                                  </label>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <label className="block">
                                      <span className="text-[11px] font-bold text-[#4E5866]">Min</span>
                                      <input
                                        type="number"
                                        value={field.min ?? 0}
                                        onChange={(e) =>
                                          updateField(activeStep.id, field.id, {
                                            min: Number(e.target.value) || 0,
                                          })
                                        }
                                        className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-2 py-1.5 text-xs tabular-nums"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-[11px] font-bold text-[#4E5866]">Max</span>
                                      <input
                                        type="number"
                                        value={field.max ?? 250}
                                        onChange={(e) =>
                                          updateField(activeStep.id, field.id, {
                                            max: Number(e.target.value) || 250,
                                          })
                                        }
                                        className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-2 py-1.5 text-xs tabular-nums"
                                      />
                                    </label>
                                  </div>
                                </>
                              )}

                              {(field.pricingMode === "per_ref_field" ||
                                field.pricingMode === "multiplier_on_base") && (
                                <label className="block">
                                  <span className="text-[11px] font-bold text-[#4E5866]">
                                    Pole odniesienia
                                  </span>
                                  <select
                                    value={field.refFieldId || ""}
                                    onChange={(e) =>
                                      updateField(activeStep.id, field.id, {
                                        refFieldId: e.target.value,
                                      })
                                    }
                                    className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-xs"
                                  >
                                    <option value="">-- Wybierz pole --</option>
                                    {(field.pricingMode === "multiplier_on_base"
                                      ? allFieldsFlat
                                      : numericFields
                                    )
                                      .filter((x) => x.field.id !== field.id)
                                      .map((x) => (
                                        <option key={x.field.id} value={x.field.id}>
                                          {x.field.label} ({x.field.id})
                                        </option>
                                      ))}
                                  </select>
                                </label>
                              )}

                              {field.pricingMode !== "none" && (
                                <label className="block">
                                  <span className="text-[11px] font-bold text-[#4E5866]">Stawka VAT</span>
                                  <select
                                    value={field.vatRate}
                                    onChange={(e) =>
                                      updateField(activeStep.id, field.id, {
                                        vatRate: Number(e.target.value) === 0.08 ? 0.08 : 0.23,
                                      })
                                    }
                                    className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-xs font-bold"
                                  >
                                    <option value={0.23}>VAT 23%</option>
                                    <option value={0.08}>VAT 8%</option>
                                  </select>
                                </label>
                              )}

                              {(field.type === "text" || field.type === "textarea") && (
                                <label className="block">
                                  <span className="text-[11px] font-bold text-[#4E5866]">
                                    Powiazanie na ofercie PDF
                                  </span>
                                  <select
                                    value={field.pdfBinding || "none"}
                                    onChange={(e) =>
                                      updateField(activeStep.id, field.id, {
                                        pdfBinding: e.target.value as PipelinePdfBinding,
                                      })
                                    }
                                    className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-xs"
                                  >
                                    <option value="none">Brak</option>
                                    <option value="clientName">Nazwa klienta</option>
                                    <option value="clientPhone">Telefon klienta</option>
                                    <option value="clientEmail">E-mail klienta</option>
                                    <option value="clientLocation">Lokalizacja inwestycji</option>
                                    <option value="notes">Uwagi / Notatki na PDF</option>
                                  </select>
                                </label>
                              )}
                            </div>

                            {/* Options list for single_choice / multi_choice */}
                            {(field.type === "single_choice" || field.type === "multi_choice") && (
                              <div className="space-y-2 rounded-xl border border-[#20252B]/8 bg-[#FAF8F4] p-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-extrabold text-[#20252B]">
                                    Opcje wyboru i ich ceny netto (tylko Admin)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextOpt = {
                                        id: `opt_${Date.now()}`,
                                        value: `val_${(field.options?.length || 0) + 1}`,
                                        label: `Opcja ${(field.options?.length || 0) + 1}`,
                                        price: 0,
                                      };
                                      updateField(activeStep.id, field.id, {
                                        options: [...(field.options || []), nextOpt],
                                      });
                                    }}
                                    className="text-[11px] font-extrabold text-[#A94D0E] hover:underline cursor-pointer"
                                  >
                                    + Dodaj opcje
                                  </button>
                                </div>
                                {(field.options || []).map((opt, oIdx) => (
                                  <div
                                    key={opt.id}
                                    className="grid grid-cols-1 gap-1.5 sm:grid-cols-12 items-center"
                                  >
                                    <input
                                      type="text"
                                      value={opt.label}
                                      onChange={(e) => {
                                        const next = [...(field.options || [])];
                                        next[oIdx] = { ...opt, label: e.target.value };
                                        updateField(activeStep.id, field.id, { options: next });
                                      }}
                                      placeholder="Nazwa opcji"
                                      className="sm:col-span-5 rounded-lg border border-[#D8D1C6] bg-white px-2.5 py-1 text-xs font-bold"
                                    />
                                    <input
                                      type="text"
                                      value={opt.description || ""}
                                      onChange={(e) => {
                                        const next = [...(field.options || [])];
                                        next[oIdx] = { ...opt, description: e.target.value };
                                        updateField(activeStep.id, field.id, { options: next });
                                      }}
                                      placeholder="Krotki opis"
                                      className="sm:col-span-4 rounded-lg border border-[#D8D1C6] bg-white px-2.5 py-1 text-xs"
                                    />
                                    <input
                                      type="number"
                                      step={field.pricingMode === "multiplier_on_base" ? 0.05 : 1}
                                      value={opt.price}
                                      onChange={(e) => {
                                        const next = [...(field.options || [])];
                                        next[oIdx] = { ...opt, price: Number(e.target.value) || 0 };
                                        updateField(activeStep.id, field.id, { options: next });
                                      }}
                                      placeholder="Cena netto"
                                      className="sm:col-span-2 rounded-lg border border-[#D8D1C6] bg-white px-2 py-1 text-right text-xs font-extrabold text-[#A94D0E] tabular-nums"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = (field.options || []).filter((_, i) => i !== oIdx);
                                        updateField(activeStep.id, field.id, { options: next });
                                      }}
                                      className="sm:col-span-1 text-[#9A2C22] flex justify-center cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Conditional Logic (Tally-style showIf) */}
                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[#D8D1C6] bg-[#FAF8F4]/70 px-3 py-2 text-[11px]">
                              <span className="font-extrabold text-[#1F4E4A]">
                                Logika warunkowa (Tally):
                              </span>
                              <select
                                value={field.showIf?.fieldId || ""}
                                onChange={(e) => {
                                  const fid = e.target.value;
                                  updateField(activeStep.id, field.id, {
                                    showIf: fid
                                      ? {
                                          fieldId: fid,
                                          operator: field.showIf?.operator || "eq",
                                          value: field.showIf?.value ?? "",
                                        }
                                      : null,
                                  });
                                }}
                                className="rounded-lg border border-[#D8D1C6] bg-white px-2 py-1 text-[11px]"
                              >
                                <option value="">Zawsze widoczne</option>
                                {allFieldsFlat
                                  .filter((x) => x.field.id !== field.id)
                                  .map((x) => (
                                    <option key={x.field.id} value={x.field.id}>
                                      Pokaz gdy: {x.field.label}
                                    </option>
                                  ))}
                              </select>
                              {field.showIf?.fieldId && (
                                <>
                                  <select
                                    value={field.showIf.operator}
                                    onChange={(e) =>
                                      updateField(activeStep.id, field.id, {
                                        showIf: {
                                          ...field.showIf!,
                                          operator: e.target.value as PipelineConditionOperator,
                                        },
                                      })
                                    }
                                    className="rounded-lg border border-[#D8D1C6] bg-white px-2 py-1 text-[11px]"
                                  >
                                    <option value="eq">rowne (=)</option>
                                    <option value="neq">rozne od (!=)</option>
                                    <option value="gt">wieksze niz (&gt;)</option>
                                    <option value="gte">wieksze/rowne (&gt;=)</option>
                                    <option value="lt">mniejsze niz (&lt;)</option>
                                    <option value="includes">zawiera</option>
                                  </select>
                                  <input
                                    type="text"
                                    value={String(field.showIf.value ?? "")}
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      const parsed =
                                        raw === "true"
                                          ? true
                                          : raw === "false"
                                            ? false
                                            : raw;
                                      updateField(activeStep.id, field.id, {
                                        showIf: { ...field.showIf!, value: parsed },
                                      });
                                    }}
                                    placeholder="wartosc (np. fabryczny lub true)"
                                    className="w-40 rounded-lg border border-[#D8D1C6] bg-white px-2 py-1 text-[11px]"
                                  />
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SUBTAB 2: ADMIN-ONLY QUICK PRICE TABLE */}
              {builderSubTab === "pricing" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1F4E4A]/20 bg-[#EDF4F2] px-4 py-3 text-xs text-[#1F4E4A]">
                    <div className="flex items-center gap-2 font-bold">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span>
                        Wszystkie ceny ponizej sa zablokowane do edycji dla doradcow - korekty wnosi
                        wylacznie Administrator.
                      </span>
                    </div>
                    <label className="flex items-center gap-2 font-bold">
                      <span>Maks. rabat doradcy (%):</span>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={schema.maxAdvisorDiscountPercent}
                        onChange={(e) =>
                          setSchema((prev) => ({
                            ...prev,
                            maxAdvisorDiscountPercent: Math.max(
                              0,
                              Math.min(50, Number(e.target.value) || 0)
                            ),
                          }))
                        }
                        className="w-16 rounded-lg border border-[#1F4E4A]/30 bg-white px-2 py-1 text-right font-extrabold text-[#20252B] tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-[#20252B]/10">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#20252B] text-white">
                        <tr>
                          <th className="px-3.5 py-2.5">Etap / Punkt cennika</th>
                          <th className="px-3.5 py-2.5">Tryb wyceny</th>
                          <th className="px-3.5 py-2.5 text-right">Stawka netto / mnoznik</th>
                          <th className="px-3.5 py-2.5 text-center">VAT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECE7DF] bg-white">
                        {pricedFields.map(({ stepId, stepTitle, field }) => {
                          if (field.type === "single_choice" || field.type === "multi_choice") {
                            return (field.options || []).map((opt, oIdx) => (
                              <tr key={`${field.id}_${opt.id}`} className="hover:bg-[#FAF8F4]">
                                <td className="px-3.5 py-2">
                                  <div className="font-extrabold text-[#20252B]">
                                    {field.label} - {opt.label}
                                  </div>
                                  <div className="text-[10.5px] text-[#5A626C]">{stepTitle}</div>
                                </td>
                                <td className="px-3.5 py-2 text-[#4E5866]">
                                  {PRICING_MODE_LABELS[field.pricingMode]}
                                </td>
                                <td className="px-3.5 py-2 text-right">
                                  <input
                                    type="number"
                                    step={field.pricingMode === "multiplier_on_base" ? 0.05 : 1}
                                    value={opt.price}
                                    onChange={(e) => {
                                      const next = [...(field.options || [])];
                                      next[oIdx] = { ...opt, price: Number(e.target.value) || 0 };
                                      updateField(stepId, field.id, { options: next });
                                    }}
                                    className="w-28 rounded-lg border border-[#D8D1C6] bg-[#FAF8F4] px-2.5 py-1 text-right font-extrabold text-[#A94D0E] tabular-nums focus:bg-white"
                                  />
                                </td>
                                <td className="px-3.5 py-2 text-center">
                                  <select
                                    value={field.vatRate}
                                    onChange={(e) =>
                                      updateField(stepId, field.id, {
                                        vatRate: Number(e.target.value) === 0.08 ? 0.08 : 0.23,
                                      })
                                    }
                                    className="rounded-lg border border-[#D8D1C6] bg-white px-2 py-1 text-[11px] font-bold"
                                  >
                                    <option value={0.23}>23%</option>
                                    <option value={0.08}>8%</option>
                                  </select>
                                </td>
                              </tr>
                            ));
                          }

                          return (
                            <tr key={field.id} className="hover:bg-[#FAF8F4]">
                              <td className="px-3.5 py-2">
                                <div className="font-extrabold text-[#20252B]">{field.label}</div>
                                <div className="text-[10.5px] text-[#5A626C]">{stepTitle}</div>
                              </td>
                              <td className="px-3.5 py-2 text-[#4E5866]">
                                {PRICING_MODE_LABELS[field.pricingMode]}
                              </td>
                              <td className="px-3.5 py-2 text-right">
                                <input
                                  type="number"
                                  value={field.unitPrice ?? 0}
                                  onChange={(e) =>
                                    updateField(stepId, field.id, {
                                      unitPrice: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-28 rounded-lg border border-[#D8D1C6] bg-[#FAF8F4] px-2.5 py-1 text-right font-extrabold text-[#A94D0E] tabular-nums focus:bg-white"
                                />
                              </td>
                              <td className="px-3.5 py-2 text-center">
                                <select
                                  value={field.vatRate}
                                  onChange={(e) =>
                                    updateField(stepId, field.id, {
                                      vatRate: Number(e.target.value) === 0.08 ? 0.08 : 0.23,
                                    })
                                  }
                                  className="rounded-lg border border-[#D8D1C6] bg-white px-2 py-1 text-[11px] font-bold"
                                >
                                  <option value={0.23}>23%</option>
                                  <option value={0.08}>8%</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUBTAB 3: PERMANENT CANONICAL OFFER STYLE (STAMP, WATERMARK, SIGNATURE, COLORS) & BRANDING */}
              {builderSubTab === "branding" && (() => {
                const todayIso = new Date().toISOString().slice(0, 10);
                const resolvedPipelineStyle = mergeConfiguratorOfferStyle({
                  companyStyle: schema.offerStyle,
                  legacyDesign: schema.design,
                  fallbackLogoUrl: schema.branding.logoDataUrl || null,
                  defaultWatermarkText:
                    schema.branding.brandName.slice(0, 24).toUpperCase() || "OFERTA",
                });
                const previewEstimate = calculatePipelineEstimate(
                  schema,
                  createInitialPipelineAnswers(schema),
                  { quoteDate: todayIso }
                );
                const previewOfferData = pipelineToOfferData({
                  schema,
                  estimate: previewEstimate,
                  quoteNumber: `${schema.branding.quotePrefix || "OF"}-2026-001`,
                  quoteDate: todayIso,
                  pricingView: schema.defaultPricingView,
                  overrides: schema.offerOverrides,
                });
                return (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px] items-start">
                    <div className="space-y-6">
                      <UnifiedOfferStylePanel
                        style={resolvedPipelineStyle}
                        onChangeStyle={(nextStyle) =>
                          setSchema((p) => ({
                            ...p,
                            offerStyle: nextStyle,
                            branding: {
                              ...p.branding,
                              accentColor: nextStyle.accentColor,
                              logoDataUrl: nextStyle.logoDataUrl || p.branding.logoDataUrl,
                            },
                          }))
                        }
                        overrides={schema.offerOverrides || {}}
                        onChangeOverrides={(nextOverrides) =>
                          setSchema((p) => ({ ...p, offerOverrides: nextOverrides }))
                        }
                        previewData={previewOfferData}
                        onNotify={onToast}
                        initialTab="colors"
                      />

                      <div className="space-y-3 rounded-2xl border border-[#20252B]/10 bg-white p-4">
                        <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
                          Domyslne dane firmy i numeracja dla tego konfiguratora
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="block">
                            <span className="text-xs font-bold text-[#20252B]">Nazwa firmy na PDF</span>
                            <input
                              type="text"
                              value={schema.branding.brandName}
                              onChange={(e) =>
                                setSchema((p) => ({
                                  ...p,
                                  branding: { ...p.branding, brandName: e.target.value },
                                }))
                              }
                              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-bold text-[#20252B]">Slogan pod nazwa</span>
                            <input
                              type="text"
                              value={schema.branding.tagline}
                              onChange={(e) =>
                                setSchema((p) => ({
                                  ...p,
                                  branding: { ...p.branding, tagline: e.target.value },
                                }))
                              }
                              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-bold text-[#20252B]">Adres firmy</span>
                            <input
                              type="text"
                              value={schema.branding.address}
                              onChange={(e) =>
                                setSchema((p) => ({
                                  ...p,
                                  branding: { ...p.branding, address: e.target.value },
                                }))
                              }
                              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-bold text-[#20252B]">Telefon kontaktowy</span>
                            <input
                              type="text"
                              value={schema.branding.phone}
                              onChange={(e) =>
                                setSchema((p) => ({
                                  ...p,
                                  branding: { ...p.branding, phone: e.target.value },
                                }))
                              }
                              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-bold text-[#20252B]">E-mail firmy</span>
                            <input
                              type="text"
                              value={schema.branding.email}
                              onChange={(e) =>
                                setSchema((p) => ({
                                  ...p,
                                  branding: { ...p.branding, email: e.target.value },
                                }))
                              }
                              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-bold text-[#20252B]">Tekst gwarancji</span>
                            <input
                              type="text"
                              value={schema.branding.warrantyText}
                              onChange={(e) =>
                                setSchema((p) => ({
                                  ...p,
                                  branding: { ...p.branding, warrantyText: e.target.value },
                                }))
                              }
                              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs"
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block">
                              <span className="text-xs font-bold text-[#20252B]">Prefiks nr</span>
                              <input
                                type="text"
                                value={schema.branding.quotePrefix}
                                onChange={(e) =>
                                  setSchema((p) => ({
                                    ...p,
                                    branding: { ...p.branding, quotePrefix: e.target.value },
                                  }))
                                }
                                className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-2.5 py-2 text-xs font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="text-xs font-bold text-[#20252B]">Waznosc (dni)</span>
                              <input
                                type="number"
                                value={schema.branding.validityDays}
                                onChange={(e) =>
                                  setSchema((p) => ({
                                    ...p,
                                    branding: {
                                      ...p.branding,
                                      validityDays: Math.max(1, Number(e.target.value) || 30),
                                    },
                                  }))
                                }
                                className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-2.5 py-2 text-xs font-bold tabular-nums"
                              />
                            </label>
                          </div>
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2">
                            <div className="text-xs">
                              <div className="font-bold text-[#20252B]">Logo (PNG/JPG)</div>
                              <div className="text-[10.5px] text-[#5A626C]">
                                {schema.branding.logoDataUrl ? "Zaladowane" : "Maks. 180 KB"}
                              </div>
                            </div>
                            <label className="inline-flex items-center gap-1 rounded-full border border-[#20252B]/15 bg-white px-3 py-1.5 text-xs font-bold cursor-pointer">
                              <Upload className="h-3.5 w-3.5 text-[#A94D0E]" />
                              <span>Wgraj</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleBrandingLogoUpload}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* LIVE SCALED A4 PREVIEW (CANONICAL OfferPreviewA4) */}
                    <div className="lg:sticky lg:top-20 space-y-2">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                        Podglad A4 (identyczny z Generatorem Ofert)
                      </div>
                      <div className="rounded-2xl border border-[#20252B]/10 bg-[#ECE7DF] p-3 shadow-inner">
                        <ScaledA4Canvas>
                          <OfferPreviewA4
                            data={previewOfferData}
                            style={resolvedPipelineStyle}
                          />
                        </ScaledA4Canvas>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* SUBTAB 4: LIVE INTERACTIVE PREVIEW */}
              {builderSubTab === "preview" && (
                <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                  <PipelineConfiguratorRuntime
                    configuratorId={editingRuleId || "preview"}
                    title={title || schema.branding.brandName}
                    schema={schema}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ADMIN-ONLY NORVIL OFFICIAL PRICING MODAL */}
      {norvilBootstrap && (
        <NorvilPricingModal
          open={norvilModalOpen}
          rates={norvilRule?.norvilRatesOverride || norvilBootstrap.defaultPricingRates}
          defaultRates={norvilBootstrap.defaultPricingRates}
          onSave={(next) => void handleSaveNorvilOfficialRates(next)}
          onReset={() => void handleSaveNorvilOfficialRates(norvilBootstrap.defaultPricingRates)}
          onClose={() => setNorvilModalOpen(false)}
        />
      )}

      {/* ADMIN-ONLY NORVIL PERMANENT OFFER STYLE MODAL (CANONICAL ENGINE) */}
      {norvilBootstrap && norvilDesignModalOpen && (() => {
        const demoCfg = createInitialNorvilConfig(norvilBootstrap.defaultItemVatRates);
        demoCfg.clientName = "Jan Kowalski (Podglad)";
        demoCfg.clientLocation = "Warszawa / Piaseczno";
        const demoRates =
          norvilRule?.norvilRatesOverride || norvilBootstrap.defaultPricingRates;
        const demoRes = calculateNorvilCost(
          demoCfg,
          demoRates,
          norvilBootstrap.defaultItemVatRates
        );
        const demoOfferData = norvilToOfferData({
          config: demoCfg,
          result: demoRes,
          companyData: norvilBootstrap.companyData,
          legacyDesign: norvilRule?.norvilDesignOverride || norvilBootstrap.offerDesign,
          overrides: norvilOfferOverridesDraft,
        });
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Styl oferty NORVIL (pieczatka, znak wodny, kolory)"
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#20252B]/65 p-3 sm:p-6 backdrop-blur-xs"
            onClick={() => setNorvilDesignModalOpen(false)}
          >
            <div
              className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-[#20252B]/15 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/10 bg-[#FAF8F4] px-5 py-4">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                    Styl oferty NORVIL - wspolny silnik CalcuPDF (zapisywany na stale w chmurze)
                  </div>
                  <h3 className="text-base font-extrabold text-[#20252B]">
                    Pieczatka, Znak Wodny, Podpis, Logo i Kolory dla doradcow NORVIL
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNorvilDesignModalOpen(false)}
                    className="rounded-full border border-[#D8D1C6] bg-white px-4 py-1.5 text-xs font-bold text-[#4E5866] cursor-pointer"
                  >
                    Anuluj
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveNorvilPermanentDesign()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#20252B] px-5 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5 text-[#E98636]" />
                    <span>Zapisz styl na stale</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_440px] items-start">
                <UnifiedOfferStylePanel
                  style={norvilOfferStyleDraft}
                  onChangeStyle={setNorvilOfferStyleDraft}
                  overrides={norvilOfferOverridesDraft}
                  onChangeOverrides={setNorvilOfferOverridesDraft}
                  previewData={demoOfferData}
                  onNotify={onToast}
                  initialTab="stamp"
                />
                <div className="lg:sticky lg:top-0 space-y-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                    Podglad A4 NORVIL na zywo (OfferPreviewA4)
                  </div>
                  <div className="rounded-2xl border border-[#20252B]/10 bg-[#ECE7DF] p-3 shadow-inner">
                    <ScaledA4Canvas>
                      <OfferPreviewA4
                        data={demoOfferData}
                        style={norvilOfferStyleDraft}
                      />
                    </ScaledA4Canvas>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
