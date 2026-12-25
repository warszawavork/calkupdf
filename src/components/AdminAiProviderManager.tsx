"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  CheckCircle2,
  Cloud,
  Cpu,
  Edit3,
  Eye,
  Gauge,
  History,
  KeyRound,
  Layers,
  Loader2,
  Play,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { getCurrentFirebaseIdToken } from "@/lib/firebase";
import {
  AI_MODEL_CATALOG,
  AI_PROVIDER_LIST,
  AI_PROVIDER_REGISTRY,
  type AiModelCatalogEntry,
  type AiProviderDefinition,
  type ManagedAiProviderId,
} from "@/lib/aiProviderRegistry";
import {
  applyAtomicPrimaryKey,
  buildKeyProfileId,
  buildQuotaGroupSummaries,
  deriveEffectiveKeyStatus,
  transitionProviderKeyState,
  upsertProviderKeyRecord,
  type AiProviderAuditEntry,
  type BindingRuntimeInfo,
  type ConnectionTestResultPayload,
  type ProviderKeyInput,
  type ProviderKeyRecord,
  type ProviderKeyStatus,
  type UsageLedgerEntry,
} from "@/lib/aiProviderManagerTypes";
import {
  aggregateUsageLedger,
  DEFAULT_AI_SYSTEM_LIMITS,
  LIMIT_FIELD_DESCRIPTORS,
  type AiSystemLimitsConfig,
  type UsageWindow,
} from "@/lib/aiProviderLimits";
import {
  appendAiProviderAuditEntry,
  loadAiProviderManagerData,
  saveAiLimitsToFirestore,
  saveProviderKeyAtomic,
} from "@/lib/aiProviderFirestore";
import {
  AdminAiArchiveConfirmModal,
  AdminAiKeyFormDrawer,
} from "./AdminAiKeyFormDrawer";

type ManagerSubTab =
  | "overview"
  | "providers"
  | "keys"
  | "models"
  | "usage"
  | "limits"
  | "health"
  | "audit";

type KeySortField = "priority" | "displayName" | "provider" | "updatedAt";

interface ServerRuntimePayload {
  providers: AiProviderDefinition[];
  models: AiModelCatalogEntry[];
  bindings: BindingRuntimeInfo[];
  runtimeInfo: {
    secretsStoreSupportedByCode: boolean;
    cloudflareContextDetected: boolean;
    pricingVersion: string;
    checkedAt: string;
  };
}

const STATUS_META: Record<
  ProviderKeyStatus,
  { label: string; cls: string }
> = {
  active: {
    label: "Active",
    cls: "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]",
  },
  configured: {
    label: "Configured",
    cls: "border-sky-300 bg-sky-50 text-sky-900",
  },
  pending_configuration: {
    label: "Pending configuration",
    cls: "border-[#20252B]/15 bg-[#F6F3EE] text-[#20252B]/80",
  },
  missing_secret: {
    label: "Missing secret",
    cls: "border-[#E98636]/45 bg-[#E98636]/15 text-[#A94D0E]",
  },
  disabled: {
    label: "Disabled",
    cls: "border-[#20252B]/15 bg-slate-100 text-slate-600",
  },
  connection_failed: {
    label: "Connection failed",
    cls: "border-rose-300 bg-rose-50 text-rose-800",
  },
  authentication_failed: {
    label: "Authentication failed",
    cls: "border-rose-400 bg-rose-100 text-rose-900",
  },
  rate_limited: {
    label: "Rate limited",
    cls: "border-amber-400 bg-amber-100 text-amber-950",
  },
  archived: {
    label: "Archived",
    cls: "border-[#20252B]/15 bg-[#F6F3EE] text-[#20252B]/50",
  },
};

const ROLE_LABELS: Record<string, string> = {
  primary: "Glowny",
  backup: "Zapasowy",
  project: "Projektowy",
  testing: "Testowy",
};

async function fetchAdminJson(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const token = await getCurrentFirebaseIdToken(false);
  if (!token) {
    throw new Error("Brak aktywnej sesji Firebase Admin. Zaloguj sie ponownie.");
  }

  const buildHeaders = (bearer: string): Headers => {
    const h = new Headers(init?.headers);
    h.set("Authorization", `Bearer ${bearer}`);
    return h;
  };

  let res = await fetch(url, { ...init, headers: buildHeaders(token) });
  if (res.status === 401) {
    const refreshed = await getCurrentFirebaseIdToken(true);
    if (refreshed && refreshed !== token) {
      res = await fetch(url, { ...init, headers: buildHeaders(refreshed) });
    }
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}

function formatShortTs(iso: string | null | undefined): string {
  if (!iso) return "-";
  return iso.slice(0, 16).replace("T", " ");
}

function providerIcon(id: ManagedAiProviderId) {
  if (id === "gemini") return <Sparkles className="h-4.5 w-4.5" />;
  if (id === "groq") return <Cpu className="h-4.5 w-4.5" />;
  if (id === "cloudflare_workers_ai") return <Cloud className="h-4.5 w-4.5" />;
  return <Layers className="h-4.5 w-4.5" />;
}

export function AdminAiProviderManager({
  adminUid,
  adminEmail,
}: {
  adminUid: string;
  adminEmail: string | null;
}) {
  const [subTab, setSubTab] = useState<ManagerSubTab>("overview");
  const [loading, setLoading] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [storageBanner, setStorageBanner] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [runtime, setRuntime] = useState<ServerRuntimePayload | null>(null);
  const [keys, setKeys] = useState<ProviderKeyRecord[]>([]);
  const [limits, setLimits] = useState<AiSystemLimitsConfig>(DEFAULT_AI_SYSTEM_LIMITS);
  const [limitsDraft, setLimitsDraft] = useState<AiSystemLimitsConfig>(DEFAULT_AI_SYSTEM_LIMITS);
  const [usageEntries, setUsageEntries] = useState<UsageLedgerEntry[]>([]);
  const [auditEntries, setAuditEntries] = useState<AiProviderAuditEntry[]>([]);
  const [usageWindow, setUsageWindow] = useState<UsageWindow>("today");
  const [sessionTestCount, setSessionTestCount] = useState(0);

  // Filters & sorting for API Keys view
  const [keyQuery, setKeyQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState<"all" | ManagedAiProviderId>("all");
  const [statusFilter, setStatusFilter] = useState<"active_only" | "all" | "archived">("active_only");
  const [sortBy, setSortBy] = useState<KeySortField>("priority");
  const [modelProviderFilter, setModelProviderFilter] = useState<"all" | ManagedAiProviderId>("all");

  // Forms, detail panel & modals
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [editingKey, setEditingKey] = useState<ProviderKeyRecord | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [inspectKey, setInspectKey] = useState<ProviderKeyRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProviderKeyRecord | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  // Connection tests & limits saving
  const [testingId, setTestingId] = useState<string | null>(null);
  const [lastTestsByBinding, setLastTestsByBinding] = useState<
    Record<string, ConnectionTestResultPayload>
  >({});
  const [savingLimits, setSavingLimits] = useState(false);
  const [limitsError, setLimitsError] = useState<string | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const loadDashboardState = useCallback(async () => {
    const [serverRes, fsSnap] = await Promise.all([
      fetchAdminJson("/api/admin/ai-providers", { method: "GET", cache: "no-store" }),
      loadAiProviderManagerData(),
    ]);
    return { serverRes, fsSnap };
  }, []);

  const applyDashboardState = useCallback(
    ({
      serverRes,
      fsSnap,
    }: {
      serverRes: { ok: boolean; status: number; data: Record<string, unknown> };
      fsSnap: Awaited<ReturnType<typeof loadAiProviderManagerData>>;
    }) => {
      if (serverRes.ok && serverRes.data.ok) {
        setRuntime({
          providers: (serverRes.data.providers as AiProviderDefinition[]) ?? [...AI_PROVIDER_LIST],
          models: (serverRes.data.models as AiModelCatalogEntry[]) ?? [...AI_MODEL_CATALOG],
          bindings: (serverRes.data.bindings as BindingRuntimeInfo[]) ?? [],
          runtimeInfo: serverRes.data.runtimeInfo as ServerRuntimePayload["runtimeInfo"],
        });
        setServerError(null);
      } else {
        setServerError(
          String(
            serverRes.data.error ||
              `Brak autoryzacji serwerowej /api/admin/ai-providers (HTTP ${serverRes.status}).`
          )
        );
      }

      setKeys(fsSnap.keys);
      setLimits(fsSnap.limits);
      setLimitsDraft(fsSnap.limits);
      setUsageEntries(fsSnap.usage);
      setAuditEntries(fsSnap.audit);
      setStorageBanner(fsSnap.storageMessage);
    },
    []
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setServerError(null);
    try {
      const payload = await loadDashboardState();
      applyDashboardState(payload);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Nie udalo sie zaladowac stanu AI Provider Manager."
      );
    } finally {
      setLoading(false);
    }
  }, [applyDashboardState, loadDashboardState]);

  useEffect(() => {
    let active = true;
    loadDashboardState()
      .then((payload) => {
        if (!active) return;
        applyDashboardState(payload);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setServerError(
          err instanceof Error ? err.message : "Nie udalo sie zaladowac stanu AI Provider Manager."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyDashboardState, loadDashboardState]);

  const bindingMap = useMemo(() => {
    const m = new Map<string, BindingRuntimeInfo>();
    for (const b of runtime?.bindings ?? []) {
      m.set(b.bindingName, b);
    }
    return m;
  }, [runtime]);

  // Enrich every key profile with real-time server binding status (NEVER faking Active)
  const effectiveKeys = useMemo(() => {
    return keys.map((rec) => {
      const b = bindingMap.get(rec.secretBindingName);
      const effectiveStatus = deriveEffectiveKeyStatus(rec, b ? b.available : null);
      return { ...rec, status: effectiveStatus };
    });
  }, [keys, bindingMap]);

  const recordAudit = useCallback(
    async (
      action: AiProviderAuditEntry["action"],
      targetType: AiProviderAuditEntry["targetType"],
      targetId: string,
      targetLabel: string,
      outcome: AiProviderAuditEntry["outcome"],
      detail: string
    ) => {
      const entry: AiProviderAuditEntry = {
        id: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        actorUid: adminUid.slice(0, 12),
        actorEmail: adminEmail,
        action,
        targetType,
        targetId,
        targetLabel,
        outcome,
        detail,
        createdAt: new Date().toISOString(),
      };
      setAuditEntries((prev) => [entry, ...prev].slice(0, 80));
      await appendAiProviderAuditEntry(entry);
    },
    [adminUid, adminEmail]
  );

  // Create or update key metadata profile via server validation + atomic Firestore write
  const handleSaveKeyProfile = async (input: ProviderKeyInput) => {
    setFormSaving(true);
    setFormError(null);
    try {
      const valRes = await fetchAdminJson("/api/admin/ai-providers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "validate_key", payload: input }),
      });

      if (!valRes.ok || !valRes.data.ok) {
        setFormError(String(valRes.data.error || "Walidacja serwerowa odrzucila profil."));
        return;
      }

      const validated = valRes.data.validated as ProviderKeyInput;
      const bindingAvailable = Boolean(valRes.data.bindingAvailable);
      const nowIso = new Date().toISOString();

      const existingRecord = editingKey;
      const recordId =
        existingRecord?.id ?? buildKeyProfileId(validated.provider, validated.displayName);

      const baseRecord: ProviderKeyRecord = {
        id: recordId,
        displayName: validated.displayName,
        provider: validated.provider,
        accountLabel: validated.accountLabel,
        projectLabel: validated.projectLabel,
        environment: validated.environment,
        usageRole: validated.usageRole,
        secretReference: validated.secretReference,
        secretBindingName: validated.secretBindingName,
        status: "pending_configuration",
        enabled: validated.enabled,
        isPrimary: validated.isPrimary && validated.enabled,
        priority: validated.priority,
        allowedModels: validated.allowedModels,
        quotaScope: validated.quotaScope,
        quotaGroupId: validated.quotaGroupId,
        quotaGroupLabel: validated.quotaGroupLabel,
        ...(validated.notes ? { notes: validated.notes } : {}),
        createdAt: existingRecord?.createdAt ?? nowIso,
        updatedAt: nowIso,
        lastConnectionTestAt: existingRecord?.lastConnectionTestAt ?? null,
        lastConnectionTestStatus:
          existingRecord && existingRecord.secretBindingName === validated.secretBindingName
            ? existingRecord.lastConnectionTestStatus
            : "not_tested",
        lastConnectionLatencyMs: existingRecord?.lastConnectionLatencyMs ?? null,
        lastUsedAt: existingRecord?.lastUsedAt ?? null,
        lastErrorCode: existingRecord?.lastErrorCode ?? null,
      };
      baseRecord.status = deriveEffectiveKeyStatus(baseRecord, bindingAvailable);

      const nextList = upsertProviderKeyRecord(keys, baseRecord);
      const demotedPeers = nextList.filter(
        (r) =>
          r.id !== baseRecord.id &&
          keys.some((old) => old.id === r.id && old.isPrimary && !r.isPrimary)
      );

      const saved = await saveProviderKeyAtomic(baseRecord, demotedPeers);
      setKeys(nextList);

      await recordAudit(
        existingRecord ? "key_updated" : "key_created",
        "provider_key",
        baseRecord.id,
        baseRecord.displayName,
        saved.ok ? "success" : "failed",
        saved.ok
          ? `Zapisano metadane klucza (${baseRecord.provider}, binding ${baseRecord.secretBindingName}).`
          : saved.error
      );

      if (!saved.ok) {
        setStorageBanner(saved.error);
        flashNotice("Profil zwalidowany w sesji (trwaly zapis w Firestore czeka na reguly).");
      } else {
        flashNotice(
          existingRecord
            ? `Zaktualizowano profil "${baseRecord.displayName}".`
            : `Zarejestrowano profil "${baseRecord.displayName}".`
        );
      }

      setShowKeyForm(false);
      setEditingKey(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Blad komunikacji z serwerem.");
    } finally {
      setFormSaving(false);
    }
  };

  // Atomic Set Primary action
  const handleSetPrimary = async (record: ProviderKeyRecord) => {
    const res = applyAtomicPrimaryKey(keys, record.id);
    if (!res.ok) {
      flashNotice(res.error);
      return;
    }
    const updatedTarget = res.next.find((r) => r.id === record.id)!;
    const demotedPeers = res.next.filter((r) => res.demotedIds.includes(r.id));
    setKeys(res.next);

    const saved = await saveProviderKeyAtomic(updatedTarget, demotedPeers);
    await recordAudit(
      "key_primary_changed",
      "provider_key",
      record.id,
      record.displayName,
      saved.ok ? "success" : "failed",
      `Ustawiono jako glowny dla ${record.provider}/${record.environment}${res.demotedIds.length > 0 ? ` (zdegradowano: ${res.demotedIds.length})` : ""}.`
    );

    if (!saved.ok) setStorageBanner(saved.error);
    flashNotice(`"${record.displayName}" jest teraz kluczem glownym (${record.provider}/${record.environment}).`);
  };

  // Toggle enable/disable or reactivate
  const handleStateTransition = async (
    record: ProviderKeyRecord,
    action: "enable" | "disable" | "archive" | "reactivate"
  ) => {
    const b = bindingMap.get(record.secretBindingName);
    const updated = transitionProviderKeyState(record, action, b ? b.available : null);
    const nextList = upsertProviderKeyRecord(keys, updated);
    setKeys(nextList);

    const saved = await saveProviderKeyAtomic(updated, []);
    const auditActionMap: Record<typeof action, AiProviderAuditEntry["action"]> = {
      enable: "key_enabled",
      disable: "key_disabled",
      archive: "key_archived",
      reactivate: "key_reactivated",
    };

    await recordAudit(
      auditActionMap[action],
      "provider_key",
      record.id,
      record.displayName,
      saved.ok ? "success" : "failed",
      `Zmiana stanu profilu: ${action}.`
    );

    if (!saved.ok) setStorageBanner(saved.error);
    flashNotice(`Zaktualizowano stan profilu "${record.displayName}".`);
  };

  // Explicit admin connection test (zero-token endpoints)
  const handleTestConnection = async (params: {
    provider: ManagedAiProviderId;
    bindingName: string;
    keyId: string | null;
    label: string;
  }) => {
    const testKey = params.keyId ?? params.bindingName;
    setTestingId(testKey);
    try {
      const res = await fetchAdminJson("/api/admin/ai-providers/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: params.provider,
          bindingName: params.bindingName,
          keyId: params.keyId,
        }),
      });

      if (!res.ok || !res.data.ok) {
        const errMsg = String(res.data.error || `Blad testu (HTTP ${res.status})`);
        flashNotice(errMsg);
        return;
      }

      const result = res.data.result as ConnectionTestResultPayload;
      setSessionTestCount((c) => c + 1);
      setLastTestsByBinding((prev) => ({
        ...prev,
        [params.bindingName]: result,
      }));

      // If linked to a registered key profile, update its test status metadata
      if (params.keyId) {
        const target = keys.find((k) => k.id === params.keyId);
        if (target) {
          const b = bindingMap.get(target.secretBindingName);
          const updated: ProviderKeyRecord = {
            ...target,
            lastConnectionTestAt: result.checkedAt,
            lastConnectionTestStatus: result.status,
            lastConnectionLatencyMs: result.latencyMs,
            lastErrorCode: result.errorCode,
            updatedAt: result.checkedAt,
          };
          updated.status = deriveEffectiveKeyStatus(updated, b ? b.available : null);
          setKeys((prev) => upsertProviderKeyRecord(prev, updated));
          await saveProviderKeyAtomic(updated, []);
        }
      }

      await recordAudit(
        "connection_tested",
        params.keyId ? "provider_key" : "provider",
        params.keyId ?? params.bindingName,
        params.label,
        result.ok ? "success" : "failed",
        `${result.status} (${result.latencyMs} ms, strategia: ${result.strategy})`
      );

      flashNotice(result.message);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : "Blad sieci podczas testu polaczenia.");
    } finally {
      setTestingId(null);
    }
  };

  // Save system limits via server validation + Firestore
  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLimits(true);
    setLimitsError(null);
    try {
      const valRes = await fetchAdminJson("/api/admin/ai-providers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "validate_limits", payload: limitsDraft }),
      });

      if (!valRes.ok || !valRes.data.ok) {
        setLimitsError(String(valRes.data.error || "Nieprawidlowa konfiguracja limitow."));
        return;
      }

      const validated = valRes.data.validated as AiSystemLimitsConfig;
      const saved = await saveAiLimitsToFirestore(validated);
      setLimits(validated);
      setLimitsDraft(validated);

      await recordAudit(
        "limits_updated",
        "limits",
        "global",
        "Globalne limity AI",
        saved.ok ? "success" : "failed",
        `Dzienny: ${validated.globalDailyRequests}, Miesieczny: ${validated.globalMonthlyRequests}, RPM: ${validated.requestsPerMinute}`
      );

      if (!saved.ok) {
        setStorageBanner(saved.error);
        flashNotice("Limity zwalidowane (zapis w Firestore czeka na publikacje regul).");
      } else {
        flashNotice("Zapisano konfiguracje limitow AI.");
      }
    } catch (err) {
      setLimitsError(err instanceof Error ? err.message : "Blad walidacji limitow.");
    } finally {
      setSavingLimits(false);
    }
  };

  // Computed executive KPIs
  const kpis = useMemo(() => {
    const nonArchived = effectiveKeys.filter((k) => k.status !== "archived");
    const configuredKeys = nonArchived.filter(
      (k) => k.status === "configured" || k.status === "active"
    ).length;
    const activeKeys = nonArchived.filter((k) => k.status === "active").length;
    const missingBindings = (runtime?.bindings ?? []).filter((b) => !b.available).length;
    const availableBindings = (runtime?.bindings ?? []).filter((b) => b.available).length;
    const testedKeysCount =
      nonArchived.filter((k) => k.lastConnectionTestAt !== null).length + sessionTestCount;
    return {
      providersCount: AI_PROVIDER_LIST.length,
      registeredKeysCount: nonArchived.length,
      configuredKeys,
      activeKeys,
      missingBindings,
      availableBindings,
      testedKeysCount,
    };
  }, [effectiveKeys, runtime, sessionTestCount]);

  const quotaGroups = useMemo(() => buildQuotaGroupSummaries(effectiveKeys), [effectiveKeys]);

  const filteredKeys = useMemo(() => {
    const q = keyQuery.trim().toLowerCase();
    const list = effectiveKeys.filter((k) => {
      if (statusFilter === "active_only" && k.status === "archived") return false;
      if (statusFilter === "archived" && k.status !== "archived") return false;
      if (providerFilter !== "all" && k.provider !== providerFilter) return false;
      if (!q) return true;
      return (
        k.displayName.toLowerCase().includes(q) ||
        k.accountLabel.toLowerCase().includes(q) ||
        k.projectLabel.toLowerCase().includes(q) ||
        k.secretBindingName.toLowerCase().includes(q) ||
        k.quotaGroupLabel.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === "priority") {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.priority - b.priority;
      }
      if (sortBy === "displayName") return a.displayName.localeCompare(b.displayName);
      if (sortBy === "provider") return a.provider.localeCompare(b.provider);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [effectiveKeys, keyQuery, providerFilter, statusFilter, sortBy]);

  const usageSummary = useMemo(
    () => aggregateUsageLedger(usageEntries, usageWindow),
    [usageEntries, usageWindow]
  );

  const subTabs: { id: ManagerSubTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: <Gauge className="h-3.5 w-3.5" /> },
    { id: "providers", label: "Providers", icon: <Server className="h-3.5 w-3.5" />, badge: AI_PROVIDER_LIST.length },
    { id: "keys", label: "API Keys", icon: <KeyRound className="h-3.5 w-3.5" />, badge: kpis.registeredKeysCount },
    { id: "models", label: "Models", icon: <Cpu className="h-3.5 w-3.5" />, badge: AI_MODEL_CATALOG.length },
    { id: "usage", label: "Usage", icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: "limits", label: "Limits", icon: <ShieldCheck className="h-3.5 w-3.5" /> },
    { id: "health", label: "Health", icon: <Activity className="h-3.5 w-3.5" /> },
    { id: "audit", label: "Audit Log", icon: <History className="h-3.5 w-3.5" />, badge: auditEntries.length },
  ];

  return (
    <div className="space-y-5">
      {/* Executive Header (Warm Canvas + Graphite + Fox Amber) */}
      <div className="rounded-2xl border border-[#20252B]/12 bg-[#20252B] p-5 sm:p-6 text-[#F6F3EE] shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#E98636]">
              <Server className="h-3.5 w-3.5" />
              <span>AI Infrastructure Control Center - PHASE 19</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              AI Provider Manager
            </h2>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-[#F6F3EE]/75">
              Centralny rejestr wielokluczowy dla Google Gemini, Groq, Cloudflare Workers AI i OpenRouter. Zapisuje wylacznie metadane, priorytety, grupy limitow i aliasy bindingow Cloudflare - nigdy surowych kluczy API.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Odswiez stan serwera
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingKey(null);
                setFormError(null);
                setShowKeyForm(true);
                setSubTab("keys");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E98636] px-4 py-2 text-xs font-extrabold text-[#20252B] hover:bg-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Dodaj profil klucza
            </button>
          </div>
        </div>
      </div>

      {/* Notices & Honest Warnings */}
      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-4 py-2.5 text-xs font-bold text-[#1F4E4A]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {serverError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">{serverError}</p>
            <p className="mt-1 text-rose-800/80">
              Endpointy <code className="font-mono">/api/admin/ai-providers/*</code> dzialaja w trybie fail-closed i wymagaja serwerowych zmiennych <code className="font-mono">ADMIN_UIDS</code> lub <code className="font-mono">ADMIN_EMAILS</code>.
            </p>
          </div>
        </div>
      )}

      {storageBanner && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E98636]/40 bg-[#F6F3EE] p-3.5 text-xs text-[#20252B]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" />
          <p className="leading-relaxed">{storageBanner}</p>
        </div>
      )}

      {/* Sub-navigation (8 Sections) */}
      <nav
        aria-label="Sekcje AI Provider Manager"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-[#20252B]/10 bg-[#F6F3EE] p-1.5"
      >
        {subTabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-[#20252B] text-white shadow-xs"
                  : "text-[#20252B]/70 hover:bg-white hover:text-[#20252B]"
              }`}
            >
              <span className={active ? "text-[#E98636]" : "text-[#20252B]/45"}>{t.icon}</span>
              <span>{t.label}</span>
              {typeof t.badge === "number" && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                    active ? "bg-white/15 text-[#E98636]" : "bg-[#20252B]/8 text-[#20252B]/70"
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ==================== 1. OVERVIEW ==================== */}
      {subTab === "overview" && (
        <div className="space-y-5">
          {/* Top KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#20252B]/55">
                Dostawcy
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {kpis.providersCount}
              </div>
              <div className="text-[11px] text-[#20252B]/55">W rejestrze AI</div>
            </div>

            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#20252B]/55">
                Profile kluczy
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {kpis.registeredKeysCount}
              </div>
              <div className="text-[11px] text-[#20252B]/55">Skonfigurowane: {kpis.configuredKeys}</div>
            </div>

            <div className="rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/35 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#1F4E4A]">
                Aktywne klucze
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-[#1F4E4A] tabular-nums">
                {kpis.activeKeys}
              </div>
              <div className="text-[11px] text-[#1F4E4A]/80">Zweryfikowane testem</div>
            </div>

            <div className="rounded-2xl border border-[#A94D0E]/20 bg-[#F6F3EE] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#A94D0E]">
                Brakujace bindingi
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-[#A94D0E] tabular-nums">
                {kpis.missingBindings}
              </div>
              <div className="text-[11px] text-[#20252B]/60">Dostepne: {kpis.availableBindings}</div>
            </div>

            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#20252B]/55">
                Quota Groups
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {quotaGroups.length}
              </div>
              <div className="text-[11px] text-[#20252B]/55">Wspolne pule limitow</div>
            </div>

            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#20252B]/55">
                Testy polaczen
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {kpis.testedKeysCount}
              </div>
              <div className="text-[11px] text-[#20252B]/55">Reczne weryfikacje</div>
            </div>
          </div>

          {/* Honest architecture isolation notice */}
          <div className="rounded-2xl border border-[#20252B]/12 bg-[#F6F3EE] p-4 text-xs text-[#20252B] space-y-1">
            <div className="font-extrabold text-[#20252B]">
              Status operacyjny: warstwa zarzadzania gotowa, publiczny runtime Asystentow AI jeszcze nieaktywny
            </div>
            <p className="leading-relaxed text-[#20252B]/75">
              Samo dodanie profilu metadanych w AI Provider Manager nie uruchamia publicznego czatu ani nie zmienia istniejacego Liska AI (ktory nadal dziala niezaleznie przez <code className="font-mono">/api/ai</code> i obecne sekrety <code className="font-mono">GEMINI_API_KEY</code> / <code className="font-mono">GROQ_API_KEY</code>).
            </p>
          </div>

          {/* Primary & Backup Summary + Recent Events */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#20252B]">
                  Klucze glowne i zapasowe
                </h3>
                <button
                  type="button"
                  onClick={() => setSubTab("keys")}
                  className="text-xs font-bold text-[#A94D0E] hover:underline cursor-pointer"
                >
                  Zarzadzaj kluczami
                </button>
              </div>
              {effectiveKeys.filter((k) => k.status !== "archived").length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#20252B]/15 bg-[#F6F3EE]/50 p-5 text-center text-xs text-[#20252B]/65">
                  Brak zarejestrowanych profili kluczy. Kliknij <strong>Dodaj profil klucza</strong>, aby utworzyc wpisy np. <em>Gemini - Konto glowne</em> lub <em>Groq - Konto zapasowe</em>.
                </div>
              ) : (
                <div className="space-y-2">
                  {effectiveKeys
                    .filter((k) => k.status !== "archived")
                    .slice(0, 6)
                    .map((k) => (
                      <div
                        key={k.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/40 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-extrabold text-[#20252B]">
                            {k.isPrimary && <Star className="h-3.5 w-3.5 fill-[#E98636] text-[#A94D0E]" />}
                            <span className="truncate">{k.displayName}</span>
                          </div>
                          <div className="text-[11px] text-[#20252B]/60">
                            {AI_PROVIDER_REGISTRY[k.provider].shortName} - {k.accountLabel} - P{k.priority}
                          </div>
                        </div>
                        <span
                          className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${STATUS_META[k.status].cls}`}
                        >
                          {STATUS_META[k.status].label}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#20252B]">
                  Ostatnie zdarzenia i alerty
                </h3>
                <button
                  type="button"
                  onClick={() => setSubTab("audit")}
                  className="text-xs font-bold text-[#A94D0E] hover:underline cursor-pointer"
                >
                  Pelny Audit Log
                </button>
              </div>
              {auditEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#20252B]/15 bg-[#F6F3EE]/50 p-5 text-center text-xs text-[#20252B]/65">
                  Brak zapisanych zdarzen administracyjnych. Kazda zmiana konfiguracji lub reczny test polaczenia zostanie tutaj odnotowany bez wartosci sekretow.
                </div>
              ) : (
                <div className="space-y-2">
                  {auditEntries.slice(0, 5).map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/40 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#20252B]">{a.targetLabel}</div>
                        <div className="text-[11px] text-[#20252B]/65">{a.detail}</div>
                      </div>
                      <span className="shrink-0 font-mono text-[10.5px] text-[#20252B]/50">
                        {formatShortTs(a.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ==================== 2. PROVIDERS ==================== */}
      {subTab === "providers" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {AI_PROVIDER_LIST.map((prov) => {
            const provKeys = effectiveKeys.filter(
              (k) => k.provider === prov.id && k.status !== "archived"
            );
            const provBindings = (runtime?.bindings ?? []).filter((b) => b.provider === prov.id);
            const availableBindings = provBindings.filter((b) => b.available);
            const activeCount = provKeys.filter((k) => k.status === "active").length;
            const configuredCount = provKeys.filter(
              (k) => k.status === "configured" || k.status === "active"
            ).length;
            const modelsCount = AI_MODEL_CATALOG.filter((m) => m.provider === prov.id).length;

            // Find most recent test for this provider
            const latestKeyTest = provKeys
              .filter((k) => k.lastConnectionTestAt)
              .sort((a, b) => (b.lastConnectionTestAt ?? "").localeCompare(a.lastConnectionTestAt ?? ""))[0];

            const latestBindingTest = provBindings
              .map((b) => lastTestsByBinding[b.bindingName])
              .filter(Boolean)
              .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))[0];

            const hasVerifiedConnection =
              Boolean(latestBindingTest?.ok) ||
              latestKeyTest?.lastConnectionTestStatus === "connected";
            const hasAnyBinding = availableBindings.length > 0;
            const providerStateBadge = hasVerifiedConnection
              ? { label: "Connected", cls: "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]" }
              : activeCount > 0 || configuredCount > 0
                ? { label: "Configured - Not tested", cls: "border-sky-300 bg-sky-50 text-sky-900" }
                : hasAnyBinding
                  ? { label: "Binding detected - Not tested", cls: "border-sky-300 bg-sky-50 text-sky-900" }
                  : { label: "Not configured", cls: "border-[#20252B]/15 bg-[#F6F3EE] text-[#20252B]/70" };

            return (
              <div
                key={prov.id}
                className="rounded-2xl border border-[#20252B]/12 bg-white p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
                        {providerIcon(prov.id)}
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-[#20252B]">
                          {prov.displayName}
                        </h3>
                        <div className="text-[11px] font-semibold text-[#20252B]/60">
                          {prov.integrationType === "cloudflare_binding"
                            ? "Cloudflare Worker Binding (env.AI)"
                            : "API Key (Secrets Store / Worker Secret)"}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold ${providerStateBadge.cls}`}
                    >
                      {providerStateBadge.label}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#20252B]/75">{prov.description}</p>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F6F3EE]/70 p-3 text-center">
                    <div>
                      <div className="text-base font-extrabold text-[#20252B] tabular-nums">
                        {provKeys.length}
                      </div>
                      <div className="text-[10.5px] font-semibold text-[#20252B]/60">
                        Profile ({configuredCount} sk.)
                      </div>
                    </div>
                    <div>
                      <div className="text-base font-extrabold text-[#1F4E4A] tabular-nums">
                        {activeCount}
                      </div>
                      <div className="text-[10.5px] font-semibold text-[#20252B]/60">Aktywne</div>
                    </div>
                    <div>
                      <div className="text-base font-extrabold text-[#20252B] tabular-nums">
                        {modelsCount}
                      </div>
                      <div className="text-[10.5px] font-semibold text-[#20252B]/60">Modele kat.</div>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11.5px] text-[#20252B]/70">
                    <div>
                      <strong className="text-[#20252B]">Zakres limitow:</strong>{" "}
                      <span className="font-mono">{prov.defaultQuotaScope}</span> - {prov.quotaGovernanceNote}
                    </div>
                    <div>
                      <strong className="text-[#20252B]">Ostatni test:</strong>{" "}
                      {latestBindingTest
                        ? `${latestBindingTest.status} (${formatShortTs(latestBindingTest.checkedAt)}, ${latestBindingTest.latencyMs} ms)`
                        : latestKeyTest?.lastConnectionTestAt
                          ? `${latestKeyTest.lastConnectionTestStatus} (${formatShortTs(latestKeyTest.lastConnectionTestAt)})`
                          : "Not tested"}
                    </div>
                    {(latestBindingTest?.errorCode || latestKeyTest?.lastErrorCode) && (
                      <div className="text-rose-700 font-semibold">
                        Ostatni kod bledu: {latestBindingTest?.errorCode || latestKeyTest?.lastErrorCode}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/10 pt-3">
                  <span className="text-[11px] font-semibold text-[#20252B]/55">
                    Dostepne bindingi serwera: {availableBindings.length}/{provBindings.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setProviderFilter(prov.id);
                      setSubTab("keys");
                    }}
                    className="rounded-xl border border-[#20252B]/15 bg-[#F6F3EE] px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                  >
                    Pokaz klucze ({provKeys.length})
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== 3. API KEYS (MULTI-KEY MANAGEMENT) ==================== */}
      {subTab === "keys" && (
        <div className="space-y-4">
          {showKeyForm && (
            <AdminAiKeyFormDrawer
              initialRecord={editingKey}
              bindings={runtime?.bindings ?? []}
              saving={formSaving}
              errorMsg={formError}
              onCancel={() => {
                setShowKeyForm(false);
                setEditingKey(null);
                setFormError(null);
              }}
              onSubmit={handleSaveKeyProfile}
            />
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-white p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#20252B]/40" />
              <input
                type="search"
                value={keyQuery}
                onChange={(e) => setKeyQuery(e.target.value)}
                placeholder="Szukaj po nazwie klucza, koncie, projekcie, bindingu lub grupie limitow..."
                className="w-full rounded-xl border border-[#20252B]/15 bg-[#F6F3EE]/60 py-2 pl-9 pr-3 text-xs font-medium text-[#20252B] focus:border-[#A94D0E] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtruj wedlug dostawcy"
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value as "all" | ManagedAiProviderId)}
                className="rounded-xl border border-[#20252B]/15 bg-[#F6F3EE]/60 px-3 py-2 text-xs font-bold text-[#20252B]"
              >
                <option value="all">Wszyscy dostawcy</option>
                {AI_PROVIDER_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shortName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtruj wedlug statusu"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "active_only" | "all" | "archived")
                }
                className="rounded-xl border border-[#20252B]/15 bg-[#F6F3EE]/60 px-3 py-2 text-xs font-bold text-[#20252B]"
              >
                <option value="active_only">Biezace (bez archiwum)</option>
                <option value="all">Wszystkie</option>
                <option value="archived">Tylko archiwum</option>
              </select>

              <select
                aria-label="Sortowanie kluczy"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as KeySortField)}
                className="rounded-xl border border-[#20252B]/15 bg-[#F6F3EE]/60 px-3 py-2 text-xs font-bold text-[#20252B]"
              >
                <option value="priority">Sortuj: Priorytet</option>
                <option value="displayName">Sortuj: Nazwa</option>
                <option value="provider">Sortuj: Dostawca</option>
                <option value="updatedAt">Sortuj: Ostatnia edycja</option>
              </select>
            </div>
          </div>

          {/* Keys Table / Responsive List */}
          {filteredKeys.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#20252B]/20 bg-white p-8 text-center space-y-3">
              <KeyRound className="mx-auto h-8 w-8 text-[#20252B]/30" />
              <div className="text-sm font-extrabold text-[#20252B]">
                Brak wpisow kluczy dla wybranych filtrow
              </div>
              <p className="mx-auto max-w-md text-xs text-[#20252B]/65">
                Mozesz dodac wiele niezaleznych wpisow tego samego dostawcy (np. &quot;Gemini - Glowne konto CalcuPDF&quot;, &quot;Gemini - Konto zapasowe&quot;, &quot;Groq - Konto testowe&quot;) powiazanych z bezpiecznymi bindingami Cloudflare.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingKey(null);
                  setShowKeyForm(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Dodaj pierwszy profil klucza
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#20252B]/12 bg-white shadow-xs">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#20252B]/10 bg-[#F6F3EE]/80 text-[11px] font-bold uppercase tracking-wide text-[#20252B]/65">
                    <th className="px-4 py-3">Nazwa klucza / Rola</th>
                    <th className="px-3 py-3">Dostawca</th>
                    <th className="px-3 py-3">Konto / Projekt</th>
                    <th className="px-3 py-3">Srodowisko</th>
                    <th className="px-3 py-3">Binding / Alias</th>
                    <th className="px-3 py-3">Priorytet</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Ostatni test</th>
                    <th className="px-4 py-3 text-right">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#20252B]/8">
                  {filteredKeys.map((rec) => {
                    const isTesting = testingId === rec.id;
                    const rtBinding = bindingMap.get(rec.secretBindingName);
                    const keyUsageCount = usageEntries.filter(
                      (u) => u.providerKeyId === rec.id
                    ).length;

                    return (
                      <tr key={rec.id} className="hover:bg-[#F6F3EE]/40 transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 font-extrabold text-[#20252B]">
                            {rec.isPrimary && (
                              <span
                                title="Klucz glowny dla tego dostawcy i srodowiska"
                                className="inline-flex items-center gap-0.5 rounded-md bg-[#E98636]/20 px-1.5 py-0.5 text-[10px] font-extrabold text-[#A94D0E]"
                              >
                                <Star className="h-3 w-3 fill-[#E98636]" />
                                PRIMARY
                              </span>
                            )}
                            <span>{rec.displayName}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#20252B]/55">
                            {ROLE_LABELS[rec.usageRole] || rec.usageRole} - Quota: {rec.quotaGroupLabel} ({rec.quotaScope})
                          </div>
                        </td>

                        <td className="px-3 py-3.5 font-bold text-[#20252B]">
                          {AI_PROVIDER_REGISTRY[rec.provider].shortName}
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="font-semibold text-[#20252B]">{rec.accountLabel}</div>
                          <div className="text-[11px] text-[#20252B]/55">{rec.projectLabel}</div>
                        </td>

                        <td className="px-3 py-3.5">
                          <span className="rounded-md border border-[#20252B]/12 bg-[#F6F3EE] px-2 py-0.5 font-mono text-[11px] font-bold text-[#20252B]">
                            {rec.environment}
                          </span>
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="font-mono text-[11px] font-bold text-[#20252B]">
                            {rec.secretBindingName}
                          </div>
                          <div
                            className={`text-[10.5px] font-semibold ${
                              rtBinding?.available ? "text-[#1F4E4A]" : "text-[#A94D0E]"
                            }`}
                          >
                            {rtBinding?.available
                              ? `Wykryto (${rtBinding.runtimeSource})`
                              : "Brak na serwerze"}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 font-mono font-extrabold text-[#20252B] tabular-nums">
                          P{rec.priority}
                          <div className="font-sans text-[10.5px] font-normal text-[#20252B]/55">
                            Uzycia: {keyUsageCount}
                          </div>
                        </td>

                        <td className="px-3 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold ${STATUS_META[rec.status].cls}`}
                          >
                            {STATUS_META[rec.status].label}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 text-[11px] text-[#20252B]/70 tabular-nums">
                          <div>{rec.lastConnectionTestStatus}</div>
                          <div className="text-[10.5px] text-[#20252B]/50">
                            {rec.lastConnectionTestAt
                              ? `${formatShortTs(rec.lastConnectionTestAt)}${rec.lastConnectionLatencyMs ? ` (${rec.lastConnectionLatencyMs} ms)` : ""}`
                              : "Nie testowano"}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            {rec.status !== "archived" && (
                              <>
                                <button
                                  type="button"
                                  disabled={isTesting}
                                  onClick={() =>
                                    void handleTestConnection({
                                      provider: rec.provider,
                                      bindingName: rec.secretBindingName,
                                      keyId: rec.id,
                                      label: rec.displayName,
                                    })
                                  }
                                  title="Test polaczenia (0 tokenow generacji)"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#20252B] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                                >
                                  {isTesting ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Play className="h-3 w-3 text-[#E98636]" />
                                  )}
                                  Test
                                </button>

                                {!rec.isPrimary && rec.enabled && (
                                  <button
                                    type="button"
                                    onClick={() => void handleSetPrimary(rec)}
                                    title="Ustaw jako glowny (atomowa zmiana)"
                                    className="rounded-lg border border-[#20252B]/15 bg-white p-1.5 text-[#20252B]/70 hover:border-[#A94D0E] hover:text-[#A94D0E] cursor-pointer"
                                  >
                                    <Star className="h-3.5 w-3.5" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleStateTransition(
                                      rec,
                                      rec.enabled ? "disable" : "enable"
                                    )
                                  }
                                  title={rec.enabled ? "Wylacz profil" : "Wlacz profil"}
                                  className="rounded-lg border border-[#20252B]/15 bg-white p-1.5 text-[#20252B]/70 hover:border-[#20252B] cursor-pointer"
                                >
                                  <Power className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingKey(rec);
                                    setFormError(null);
                                    setShowKeyForm(true);
                                  }}
                                  title="Edytuj metadane"
                                  className="rounded-lg border border-[#20252B]/15 bg-white p-1.5 text-[#20252B]/70 hover:border-[#20252B] cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setArchiveTarget(rec)}
                                  title="Archiwizuj profil"
                                  className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                                >
                                  <Archive className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}

                            {rec.status === "archived" && (
                              <button
                                type="button"
                                onClick={() => void handleStateTransition(rec, "reactivate")}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2.5 py-1.5 text-[11px] font-bold text-[#1F4E4A] hover:bg-[#1F4E4A] hover:text-white cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Przywroc
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setInspectKey(rec)}
                              title="Szczegoly wpisu"
                              className="rounded-lg border border-[#20252B]/15 bg-[#F6F3EE] p-1.5 text-[#20252B] hover:bg-[#20252B] hover:text-white cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Quota Groups Panel */}
          {quotaGroups.length > 0 && (
            <section className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#1F4E4A]" />
                <h3 className="text-sm font-extrabold text-[#20252B]">
                  Wykryte Quota Groups ({quotaGroups.length})
                </h3>
              </div>
              <p className="text-xs text-[#20252B]/65">
                Klucze z tym samym <code className="font-mono">quotaGroupId</code> wspoldziela jeden licznik limitow. W przypadku bledu HTTP 429 routing nigdy nie przeskakuje miedzy kluczami z tej samej grupy.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {quotaGroups.map((qg) => (
                  <div
                    key={`${qg.provider}:${qg.quotaGroupId}`}
                    className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/60 p-3.5 text-xs space-y-1"
                  >
                    <div className="font-extrabold text-[#20252B]">{qg.quotaGroupLabel}</div>
                    <div className="font-mono text-[11px] text-[#20252B]/60">
                      {AI_PROVIDER_REGISTRY[qg.provider].shortName} / scope: {qg.quotaScope} / id: {qg.quotaGroupId}
                    </div>
                    <div className="text-[11px] font-bold text-[#1F4E4A]">
                      Przypisane klucze: {qg.keyIds.length} (gotowe: {qg.activeKeyCount})
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== 4. MODELS ==================== */}
      {subTab === "models" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-white p-4">
            <div className="text-xs text-[#20252B]/75">
              <strong>Dostepnosc katalogowa vs dostepnosc na koncie:</strong> ponizsza lista pochodzi ze zweryfikowanej dokumentacji dostawcow. Dostepnosc na konkretnym koncie jest potwierdzana dopiero po aktywacji sekretu i tescie polaczenia.
            </div>
            <select
              value={modelProviderFilter}
              onChange={(e) =>
                setModelProviderFilter(e.target.value as "all" | ManagedAiProviderId)
              }
              className="rounded-xl border border-[#20252B]/15 bg-[#F6F3EE] px-3 py-2 text-xs font-bold text-[#20252B]"
            >
              <option value="all">Wszyscy dostawcy ({AI_MODEL_CATALOG.length})</option>
              {AI_PROVIDER_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {AI_MODEL_CATALOG.filter(
              (m) => modelProviderFilter === "all" || m.provider === modelProviderFilter
            ).map((m) => {
              const accountVerified = effectiveKeys.some(
                (k) =>
                  k.provider === m.provider &&
                  k.status === "active" &&
                  (k.allowedModels.length === 0 || k.allowedModels.includes(m.modelId))
              );
              return (
                <div
                  key={`${m.provider}:${m.modelId}`}
                  className="rounded-2xl border border-[#20252B]/12 bg-white p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-extrabold text-[#20252B]">{m.displayName}</h4>
                      <div className="font-mono text-[11px] text-[#20252B]/60">
                        {AI_PROVIDER_REGISTRY[m.provider].shortName} - {m.modelId}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-md border border-[#20252B]/12 bg-[#F6F3EE] px-2 py-0.5 text-[10.5px] font-bold text-[#20252B]">
                        Katalog: {m.status}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${
                          accountVerified
                            ? "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]"
                            : "border-[#E98636]/35 bg-[#F6F3EE] text-[#A94D0E]"
                        }`}
                      >
                        {accountVerified ? "Konto: aktywny klucz" : "Konto: niepotwierdzone"}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[#20252B]/70">{m.notes}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#20252B]/65 tabular-nums">
                    <span>
                      Kontekst: <strong>{m.contextWindow ? m.contextWindow.toLocaleString("pl-PL") : "brak danych"}</strong>
                    </span>
                    <span>
                      Max output: <strong>{m.maxOutputTokens ? m.maxOutputTokens.toLocaleString("pl-PL") : "brak danych"}</strong>
                    </span>
                    <span>Wejscie: {m.supportedInput.join(", ")}</span>
                    <span>Weryfikacja katalogu: {m.lastVerifiedAt}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 5. USAGE LEDGER ==================== */}
      {subTab === "usage" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-white p-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4.5 w-4.5 text-[#A94D0E]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#20252B]">Usage Ledger</h3>
                <p className="text-[11px] text-[#20252B]/60">
                  Zrodlo danych:{" "}
                  <strong className="text-[#20252B]">{usageSummary.dataSourceLabel}</strong> - zero syntetycznych wykresow i zero zmyslonych tokenow.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-[#F6F3EE] p-1">
              {(
                [
                  ["today", "Dzisiaj"],
                  ["7d", "7 dni"],
                  ["30d", "30 dni"],
                ] as const
              ).map(([w, label]) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setUsageWindow(w)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    usageWindow === w
                      ? "bg-[#20252B] text-white"
                      : "text-[#20252B]/70 hover:text-[#20252B]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-[#20252B]/55">Zapytania</div>
              <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {usageSummary.totalRequests}
              </div>
              <div className="text-[10.5px] text-[#20252B]/55">{usageSummary.dataSourceLabel}</div>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-[#20252B]/55">Input tokens</div>
              <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {usageSummary.inputTokens !== null ? usageSummary.inputTokens.toLocaleString("pl-PL") : "-"}
              </div>
              <div className="text-[10.5px] text-[#20252B]/55">
                {usageSummary.inputTokens !== null ? usageSummary.dataSourceLabel : "No data"}
              </div>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-[#20252B]/55">Output tokens</div>
              <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {usageSummary.outputTokens !== null ? usageSummary.outputTokens.toLocaleString("pl-PL") : "-"}
              </div>
              <div className="text-[10.5px] text-[#20252B]/55">
                {usageSummary.outputTokens !== null ? usageSummary.dataSourceLabel : "No data"}
              </div>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-[#20252B]/55">Bledy</div>
              <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {usageSummary.errorCount}
              </div>
              <div className="text-[10.5px] text-[#20252B]/55">{usageSummary.dataSourceLabel}</div>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-[#20252B]/55">Srednia latencja</div>
              <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {usageSummary.avgLatencyMs !== null ? `${usageSummary.avgLatencyMs} ms` : "-"}
              </div>
              <div className="text-[10.5px] text-[#20252B]/55">
                {usageSummary.avgLatencyMs !== null ? "Actual" : "No data"}
              </div>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-[#20252B]/55">Szacowany koszt</div>
              <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
                {usageSummary.estimatedCostUsd !== null ? `$${usageSummary.estimatedCostUsd.toFixed(4)}` : "-"}
              </div>
              <div className="text-[10.5px] text-[#20252B]/55">
                {usageSummary.estimatedCostUsd !== null ? "Estimated" : "No data"}
              </div>
            </div>
          </div>

          {!usageSummary.hasData ? (
            <div className="rounded-2xl border border-dashed border-[#20252B]/20 bg-white p-8 text-center space-y-2">
              <BarChart3 className="mx-auto h-8 w-8 text-[#20252B]/30" />
              <div className="text-sm font-extrabold text-[#20252B]">
                Brak zarejestrowanego ruchu AI w wybranym oknie ({usageWindow})
              </div>
              <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#20252B]/65">
                W PHASE 19 nie uruchomiono jeszcze publicznego silnika rozmow Asystentow AI. Tabela podzialu wedlug dostawcy, klucza i grupy limitow wypelni sie rzeczywistymi metadanymi po uruchomieniu runtime w PHASE 20. Zadne prompty ani klucze API nie sa zapisywane w Usage Ledger.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {[
                { title: "Wedlug dostawcy", rows: usageSummary.byProvider },
                { title: "Wedlug klucza", rows: usageSummary.byKey },
                { title: "Wedlug Quota Group", rows: usageSummary.byQuotaGroup },
              ].map((block) => (
                <div
                  key={block.title}
                  className="rounded-2xl border border-[#20252B]/10 bg-white p-4 space-y-2.5"
                >
                  <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#20252B]/70">
                    {block.title}
                  </h4>
                  <div className="space-y-2">
                    {block.rows.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl bg-[#F6F3EE]/60 px-3 py-2 text-xs"
                      >
                        <span className="truncate font-bold text-[#20252B]">{r.id}</span>
                        <span className="shrink-0 font-mono text-[11px] text-[#20252B]/75">
                          {r.requests} req ({r.errors} err)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== 6. LIMITS MANAGER ==================== */}
      {subTab === "limits" && (
        <form onSubmit={(e) => void handleSaveLimits(e)} className="space-y-4">
          <div className="rounded-2xl border border-[#20252B]/12 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#20252B]">
                  Limits Manager i zasady bezpiecznego routingu
                </h3>
                <p className="mt-0.5 text-xs text-[#20252B]/65">
                  Walidacja serwerowa blokuje wartosci ujemne, NaN, Infinity oraz niespojne progi (dzienny &gt; miesieczny). Limity oznaczone jako <strong>Configured for future runtime</strong> wejda w zycie wraz z silnikiem Asystentow AI w PHASE 20.
                </p>
              </div>
              <span className="rounded-lg border border-[#E98636]/40 bg-[#F6F3EE] px-2.5 py-1 text-[11px] font-bold text-[#A94D0E]">
                Configured for future runtime
              </span>
            </div>

            {limitsError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-900">
                {limitsError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {LIMIT_FIELD_DESCRIPTORS.map((desc) => {
                const fieldKey = desc.field as keyof AiSystemLimitsConfig;
                const val = Number(limitsDraft[fieldKey] ?? 0);
                return (
                  <div
                    key={desc.field}
                    className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/50 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-[#20252B]">{desc.label}</label>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#A94D0E]">
                        Future runtime
                      </span>
                    </div>
                    <input
                      type="number"
                      min={desc.min}
                      max={desc.max}
                      step={1}
                      value={val}
                      onChange={(e) =>
                        setLimitsDraft((prev) => ({
                          ...prev,
                          [fieldKey]: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-lg border border-[#20252B]/15 bg-white px-3 py-2 font-mono text-xs font-bold text-[#20252B] tabular-nums"
                    />
                    <p className="text-[11px] text-[#20252B]/60">{desc.note}</p>
                  </div>
                );
              })}
            </div>

            {/* Per-provider daily caps */}
            <div className="space-y-2 border-t border-[#20252B]/10 pt-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#20252B]/70">
                Dzienne limity zapytan per dostawca (Configured for future runtime)
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {AI_PROVIDER_LIST.map((p) => (
                  <div key={p.id} className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/50 p-3">
                    <label className="mb-1 block text-xs font-bold text-[#20252B]">
                      {p.shortName} (req/dzien)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      step={1}
                      value={limitsDraft.providerDailyLimits[p.id]}
                      onChange={(e) =>
                        setLimitsDraft((prev) => ({
                          ...prev,
                          providerDailyLimits: {
                            ...prev.providerDailyLimits,
                            [p.id]: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-[#20252B]/15 bg-white px-3 py-2 font-mono text-xs font-bold text-[#20252B]"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Fallback governance switches */}
            <div className="flex flex-wrap items-center gap-6 border-t border-[#20252B]/10 pt-4">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={limitsDraft.allowSameProviderFallback}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      allowSameProviderFallback: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#A94D0E]"
                />
                Zezwol na fallback do zapasowego klucza z niezalezna Quota Group
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={limitsDraft.allowCrossProviderFallback}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      allowCrossProviderFallback: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#A94D0E]"
                />
                Zezwol na fallback do innego dostawcy (swiadoma zgoda na zmiane cennika)
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/10 pt-4">
              <span className="text-[11px] text-[#20252B]/55">
                Ostatnia aktualizacja: {formatShortTs(limits.updatedAt)}
              </span>
              <button
                type="submit"
                disabled={savingLimits}
                className="rounded-xl bg-[#20252B] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-60 cursor-pointer"
              >
                {savingLimits ? "Waliduje i zapisuje..." : "Zapisz konfiguracje limitow"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================== 7. HEALTH & ALLOWLISTED BINDINGS ==================== */}
      {subTab === "health" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#20252B]/12 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-[#20252B]">
                  Diagnostyka allowlistowanych bindingow Cloudflare i sekretow
                </h3>
                <p className="text-xs text-[#20252B]/65">
                  Panel sprawdza wylacznie zdefiniowana allowliste nazw bindingow. Wartosci sekretow nigdy nie opuszczaja serwera ani nie sa maskowane w UI.
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#20252B]/55">
                Sprawdzono: {formatShortTs(runtime?.runtimeInfo?.checkedAt)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#20252B]/10 bg-[#F6F3EE]/80 text-[11px] font-bold uppercase text-[#20252B]/65">
                    <th className="px-3 py-2.5">Binding</th>
                    <th className="px-3 py-2.5">Dostawca</th>
                    <th className="px-3 py-2.5">Mechanizm</th>
                    <th className="px-3 py-2.5">Stan na serwerze</th>
                    <th className="px-3 py-2.5">Ostatni test</th>
                    <th className="px-3 py-2.5 text-right">Reczny test</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#20252B]/8">
                  {(runtime?.bindings ?? []).map((b) => {
                    const lastTest = lastTestsByBinding[b.bindingName];
                    const busy = testingId === b.bindingName;
                    return (
                      <tr key={b.bindingName} className="hover:bg-[#F6F3EE]/35">
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-bold text-[#20252B]">{b.bindingName}</div>
                          <div className="text-[10.5px] text-[#20252B]/55">{b.description}</div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#20252B]">
                          {AI_PROVIDER_REGISTRY[b.provider].shortName}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-[#20252B]/70">
                          {b.mechanism}
                        </td>
                        <td className="px-3 py-2.5">
                          {b.available ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2 py-0.5 text-[11px] font-bold text-[#1F4E4A]">
                              <CheckCircle2 className="h-3 w-3" />
                              {b.runtimeSource}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/15 bg-[#F6F3EE] px-2 py-0.5 text-[11px] font-bold text-[#20252B]/65">
                              Missing
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[11px]">
                          {lastTest ? (
                            <span className={lastTest.ok ? "font-bold text-[#1F4E4A]" : "font-bold text-rose-700"}>
                              {lastTest.status} ({lastTest.latencyMs} ms)
                            </span>
                          ) : (
                            <span className="text-[#20252B]/45">Not tested</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleTestConnection({
                                provider: b.provider,
                                bindingName: b.bindingName,
                                keyId: null,
                                label: b.bindingName,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#20252B] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                          >
                            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3 text-[#E98636]" />}
                            Test
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 8. AUDIT LOG ==================== */}
      {subTab === "audit" && (
        <div className="rounded-2xl border border-[#20252B]/12 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[#20252B]">
              Audit Log operacji AI Provider Manager
            </h3>
            <span className="text-[11px] font-semibold text-[#20252B]/55">
              Zero sekretow i zero surowych odpowiedzi dostawcow
            </span>
          </div>

          {auditEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#20252B]/15 bg-[#F6F3EE]/50 p-6 text-center text-xs text-[#20252B]/65">
              Brak wpisow audytu.
            </div>
          ) : (
            <div className="space-y-2">
              {auditEntries.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/45 px-4 py-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#20252B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#E98636]">
                        {a.action}
                      </span>
                      <span className="font-extrabold text-[#20252B]">{a.targetLabel}</span>
                      {a.outcome === "success" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F4E4A]" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-600" />
                      )}
                    </div>
                    <div className="text-[11px] text-[#20252B]/70">{a.detail}</div>
                  </div>
                  <div className="text-right font-mono text-[10.5px] text-[#20252B]/55">
                    <div>{formatShortTs(a.createdAt)}</div>
                    <div>actor: {a.actorUid}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Key Detail Modal */}
      {inspectKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Szczegoly profilu ${inspectKey.displayName}`}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#20252B]/15 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-[#20252B]">
                  {inspectKey.displayName}
                </h3>
                <p className="text-xs text-[#20252B]/60">
                  {AI_PROVIDER_REGISTRY[inspectKey.provider].displayName} - {inspectKey.environment}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectKey(null)}
                className="rounded-lg p-1 text-[#20252B]/50 hover:bg-[#F6F3EE] cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#F6F3EE]/70 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-[#20252B]/55">Konto</dt>
                <dd className="mt-0.5 font-bold text-[#20252B]">{inspectKey.accountLabel}</dd>
              </div>
              <div className="rounded-xl bg-[#F6F3EE]/70 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-[#20252B]/55">Projekt</dt>
                <dd className="mt-0.5 font-bold text-[#20252B]">{inspectKey.projectLabel}</dd>
              </div>
              <div className="rounded-xl bg-[#F6F3EE]/70 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-[#20252B]/55">Binding</dt>
                <dd className="mt-0.5 font-mono font-bold text-[#20252B]">{inspectKey.secretBindingName}</dd>
              </div>
              <div className="rounded-xl bg-[#F6F3EE]/70 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-[#20252B]/55">Referencja</dt>
                <dd className="mt-0.5 truncate font-mono text-[#20252B]">{inspectKey.secretReference}</dd>
              </div>
              <div className="rounded-xl bg-[#F6F3EE]/70 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-[#20252B]/55">Quota Group</dt>
                <dd className="mt-0.5 font-bold text-[#20252B]">
                  {inspectKey.quotaGroupLabel} ({inspectKey.quotaScope})
                </dd>
              </div>
              <div className="rounded-xl bg-[#F6F3EE]/70 p-3">
                <dt className="text-[10.5px] font-bold uppercase text-[#20252B]/55">Priorytet / Rola</dt>
                <dd className="mt-0.5 font-bold text-[#20252B]">
                  P{inspectKey.priority} ({inspectKey.isPrimary ? "Primary" : inspectKey.usageRole})
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/40 p-3 text-[11px] font-semibold text-[#1F4E4A]">
              Wartosc sekretu API nigdy nie jest przechowywana w bazie ani wyswietlana w panelu (brak nawet czesciowego maskowania).
            </div>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {archiveTarget && (
        <AdminAiArchiveConfirmModal
          record={archiveTarget}
          busy={archiveBusy}
          onCancel={() => setArchiveTarget(null)}
          onConfirm={async () => {
            setArchiveBusy(true);
            try {
              await handleStateTransition(archiveTarget, "archive");
              setArchiveTarget(null);
            } finally {
              setArchiveBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}
