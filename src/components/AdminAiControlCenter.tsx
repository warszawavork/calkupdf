"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { User } from "firebase/auth";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  Cpu,
  Gauge,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Play,
  Power,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { AppPermission, AppRole } from "@/lib/accessControl";
import type {
  AiControlAuditEntry,
  AiFeatureProfileConfig,
  AiFeatureProfileId,
  DiagnosticAreaStatus,
  LisekAiBehaviorSettings,
  ModelCapabilityProfile,
  SystemDiagnosticsReport,
  UnifiedAiStatus,
  UnifiedUsageAggregate,
  UsageRangeKey,
} from "@/lib/aiControlCenter";
import type { ManagedAiProviderId } from "@/lib/aiProviderRegistry";

const TabFallback = () => (
  <div className="flex items-center justify-center rounded-2xl border border-[#20252B]/10 bg-white py-12 text-xs font-semibold text-[#20252B]/60">
    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E98636]" />
    Ladowanie modulu...
  </div>
);

// Lazy-load heavy reused modules so /admin initial JS payload stays light
const AdminAiProviderManager = dynamic(
  () => import("./AdminAiProviderManager").then((m) => m.AdminAiProviderManager),
  { ssr: false, loading: TabFallback }
);
const AdminAiKeysTab = dynamic(
  () => import("./AdminAiKeysTab").then((m) => m.AdminAiKeysTab),
  { ssr: false, loading: TabFallback }
);
const AdminAiRuntimeTab = dynamic(
  () => import("./AdminAiRuntimeTab").then((m) => m.AdminAiRuntimeTab),
  { ssr: false, loading: TabFallback }
);
const AdminAssistantAccessTab = dynamic(
  () => import("./AdminAssistantAccessTab").then((m) => m.AdminAssistantAccessTab),
  { ssr: false, loading: TabFallback }
);
const AdminAgentOperationsPanel = dynamic(
  () => import("./AdminAgentOperationsPanel").then((m) => m.AdminAgentOperationsPanel),
  { ssr: false, loading: TabFallback }
);

type ControlSubTab =
  | "overview"
  | "providers"
  | "keys"
  | "lisek"
  | "models"
  | "limits"
  | "usage"
  | "assistants"
  | "agents"
  | "health";

interface ProviderOverviewItem {
  id: ManagedAiProviderId;
  displayName: string;
  shortName: string;
  integrationType: "api_key" | "cloudflare_binding";
  defaultQuotaScope: string;
  availableBindingsCount: number;
  totalAllowlistedBindings: number;
  status: UnifiedAiStatus;
  pricingVersion: string;
}

interface BindingStatusItem {
  bindingName: string;
  provider: ManagedAiProviderId;
  mechanism: string;
  available: boolean;
  runtimeSource: string;
  legacyLisekManaged: boolean;
}

interface LastLisekTest {
  checkedAt: string;
  status: "connected" | "degraded" | "missing_secret" | "rate_limited" | "disabled";
  provider: ManagedAiProviderId | null;
  modelId: string | null;
  keyDisplayName: string | null;
  latencyMs: number | null;
  message: string;
}

interface ControlCenterPayload {
  ok: boolean;
  code?: string;
  error?: string;
  actorRole: AppRole;
  globalKillSwitch: boolean;
  runtimeFlags: Record<string, boolean>;
  providers: ProviderOverviewItem[];
  bindings: BindingStatusItem[];
  profiles: AiFeatureProfileConfig[];
  lisekSettings: LisekAiBehaviorSettings;
  lastLisekTest: LastLisekTest | null;
  models: ModelCapabilityProfile[];
  usage: UnifiedUsageAggregate;
  usageAllRanges: Record<UsageRangeKey, UnifiedUsageAggregate>;
  audit: AiControlAuditEntry[];
  diagnostics?: SystemDiagnosticsReport;
  summary: {
    activeProviders: number;
    availableBindings: number;
    missingBindings: number;
    enabledProfiles: number;
    totalProfiles: number;
    catalogModels: number;
  };
}

interface AdminAiControlCenterProps {
  user: User;
  permissions: readonly AppPermission[];
  onNotice: (msg: string) => void;
}

const STATUS_BADGE: Record<UnifiedAiStatus, { label: string; cls: string }> = {
  active: { label: "Active", cls: "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]" },
  connected: { label: "Connected", cls: "border-[#1F4E4A]/25 bg-[#DCE8E6]/75 text-[#1F4E4A]" },
  configured: { label: "Configured", cls: "border-sky-300 bg-sky-50 text-sky-900" },
  not_tested: { label: "Not tested", cls: "border-[#20252B]/20 bg-[#F6F3EE] text-[#20252B]/75" },
  degraded: { label: "Degraded", cls: "border-rose-300 bg-rose-50 text-rose-800" },
  rate_limited: { label: "Rate limited", cls: "border-[#E98636]/50 bg-[#E98636]/15 text-[#A94D0E]" },
  missing_secret: { label: "Missing secret", cls: "border-[#E98636]/45 bg-[#FDF5EC] text-[#A94D0E]" },
  missing_binding: { label: "Missing binding", cls: "border-[#E98636]/45 bg-[#FDF5EC] text-[#A94D0E]" },
  disabled: { label: "Disabled", cls: "border-[#20252B]/15 bg-slate-100 text-slate-600" },
};

const DIAG_STATUS_BADGE: Record<DiagnosticAreaStatus, { label: string; cls: string }> = {
  active: { label: "Aktywny", cls: "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]" },
  configured: { label: "Skonfigurowany", cls: "border-sky-300 bg-sky-50 text-sky-900" },
  in_memory_only: { label: "Tylko pamiec (fallback)", cls: "border-[#E98636]/45 bg-[#FDF5EC] text-[#A94D0E]" },
  not_tested: { label: "Nie przetestowano", cls: "border-[#20252B]/20 bg-[#F6F3EE] text-[#20252B]/75" },
  degraded: { label: "Ostrzezenie", cls: "border-rose-300 bg-rose-50 text-rose-800" },
  missing_config: { label: "Brak konfiguracji", cls: "border-[#E98636]/55 bg-[#FDF5EC] text-[#A94D0E]" },
  disabled: { label: "Wylaczony", cls: "border-[#20252B]/15 bg-slate-100 text-slate-600" },
};

const INPUT_CLS =
  "w-full rounded-xl border border-[#20252B]/20 bg-[#F6F3EE]/70 px-3 py-2 text-xs font-medium text-[#20252B] focus:bg-white focus:border-[#20252B] focus:outline-none focus:ring-2 focus:ring-[#E98636]/25";

function fmtNullable(v: number | null | undefined): string {
  return typeof v === "number" ? v.toLocaleString("pl-PL") : "No data";
}

function fmtTs(iso: string | null | undefined): string {
  if (!iso) return "-";
  return iso.slice(0, 16).replace("T", " ");
}

async function fetchWithRetry(user: User, url: string, init?: RequestInit): Promise<Response> {
  const token = await user.getIdToken();
  const build = (t: string): HeadersInit => ({
    ...(init?.headers || {}),
    Authorization: `Bearer ${t}`,
  });
  let res = await fetch(url, { ...init, cache: "no-store", headers: build(token) });
  if (res.status === 401) {
    const fresh = await user.getIdToken(true);
    res = await fetch(url, { ...init, cache: "no-store", headers: build(fresh) });
  }
  return res;
}

export function AdminAiControlCenter({
  user,
  permissions,
  onNotice,
}: AdminAiControlCenterProps) {
  const [subTab, setSubTab] = useState<ControlSubTab>("overview");
  const [usageRange, setUsageRange] = useState<UsageRangeKey>("7d");
  const [data, setData] = useState<ControlCenterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  // Model catalog filters
  const [modelProviderFilter, setModelProviderFilter] = useState<"all" | ManagedAiProviderId>("all");
  const [modelCapFilter, setModelCapFilter] = useState<"all" | "chat" | "vision" | "embeddings" | "tools">("all");

  // Lisek editable state synced from server payload
  const [lisekDraft, setLisekDraft] = useState<AiFeatureProfileConfig | null>(null);
  const [lisekBehaviorDraft, setLisekBehaviorDraft] = useState<LisekAiBehaviorSettings | null>(null);
  const [lisekTestOutput, setLisekTestOutput] = useState<{
    ok: boolean;
    status: string;
    message: string;
    provider?: string | null;
    modelId?: string | null;
    keyDisplayName?: string | null;
    latencyMs?: number | null;
    replyPreview?: string | null;
    dataSource?: string;
    tokens?: { inputTokens: number | null; outputTokens: number | null; totalTokens: number | null };
  } | null>(null);

  const canAssistantAccess = permissions.includes("assistant_access");

  const load = useCallback(
    async (range: UsageRangeKey = usageRange) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchWithRetry(
          user,
          `/api/admin/ai-control-center?range=${encodeURIComponent(range)}`
        );
        const json = (await res.json()) as ControlCenterPayload;
        if (!res.ok || !json.ok) {
          setErrorMsg(json.error || `Blad odczytu centrum AI (HTTP ${res.status}).`);
          return;
        }
        setData(json);
        const lp = json.profiles.find((p) => p.id === "lisek") ?? null;
        if (lp) setLisekDraft(lp);
        setLisekBehaviorDraft(json.lisekSettings);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Blad polaczenia z serwerem.");
      } finally {
        setLoading(false);
      }
    },
    [user, usageRange]
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load(usageRange);
    }, 0);
    return () => window.clearTimeout(t);
  }, [load, usageRange]);

  const sendPatch = async (payload: Record<string, unknown>, okMessage: string) => {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setErrorMsg("Podaj powod zmiany w polu audytu (min. 3 znaki).");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetchWithRetry(user, "/api/admin/ai-control-center", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, reason: trimmed }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || `Operacja odrzucona (HTTP ${res.status}).`);
        return;
      }
      setReason("");
      onNotice(okMessage);
      await load(usageRange);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Blad zapisu konfiguracji.");
    } finally {
      setBusy(false);
    }
  };

  const handleTestLisek = async () => {
    setBusy(true);
    setErrorMsg(null);
    setLisekTestOutput(null);
    try {
      const res = await fetchWithRetry(user, "/api/admin/ai-control-center/test-lisek", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      setLisekTestOutput(json);
      await load(usageRange);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Blad testu Liska AI.");
    } finally {
      setBusy(false);
    }
  };

  const handleRunDiagnostics = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetchWithRetry(user, "/api/admin/ai-control-center", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "run_diagnostics",
          reason: reason.trim().length >= 3 ? reason.trim() : "Reczna diagnostyka 12 obszarow systemu",
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || `Blad diagnostyki (HTTP ${res.status}).`);
        return;
      }
      onNotice("Diagnostyka 12 obszarow wykonana (0 platnych wywolan AI).");
      await load(usageRange);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Blad podczas wykonywania diagnostyki.");
    } finally {
      setBusy(false);
    }
  };

  const filteredModels = useMemo(() => {
    if (!data) return [];
    return data.models.filter((m) => {
      if (modelProviderFilter !== "all" && m.provider !== modelProviderFilter) return false;
      if (modelCapFilter === "chat" && !m.supportsChat) return false;
      if (modelCapFilter === "vision" && !m.supportsVision) return false;
      if (modelCapFilter === "embeddings" && !m.supportsEmbeddings) return false;
      if (modelCapFilter === "tools" && !m.supportsToolCalling) return false;
      return true;
    });
  }, [data, modelProviderFilter, modelCapFilter]);

  const navItems: Array<{ id: ControlSubTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
    { id: "providers", label: "Dostawcy AI", icon: <Server className="h-3.5 w-3.5" /> },
    { id: "keys", label: "Klucze API", icon: <KeyRound className="h-3.5 w-3.5" /> },
    { id: "lisek", label: "Lisek AI", icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: "models", label: "Modele AI", icon: <Cpu className="h-3.5 w-3.5" /> },
    { id: "limits", label: "Limity", icon: <Gauge className="h-3.5 w-3.5" /> },
    { id: "usage", label: "Wykorzystanie", icon: <BarChart3 className="h-3.5 w-3.5" /> },
    ...(canAssistantAccess
      ? [{ id: "assistants" as const, label: "Asystenci AI", icon: <Bot className="h-3.5 w-3.5" /> }]
      : []),
    { id: "agents", label: "Narzedzia agentow", icon: <Wrench className="h-3.5 w-3.5" /> },
    { id: "health", label: "Stan systemu", icon: <Activity className="h-3.5 w-3.5" /> },
  ];

  const activeUsage = data?.usageAllRanges[usageRange] ?? null;

  return (
    <div className="space-y-4 rounded-3xl border border-[#20252B]/12 bg-[#F6F3EE] p-4 sm:p-5">
      {/* HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/12 bg-[#20252B] px-5 py-4 text-white">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E98636]">
            <ShieldCheck className="h-4 w-4" />
            Ustawienia systemowe - Sztuczna inteligencja
          </div>
          <h2 className="text-lg font-extrabold tracking-tight">
            Centralne Centrum Sterowania AI
          </h2>
          <p className="text-xs text-white/70">
            Jedno zrodlo prawdy dla providerow, kluczy, Liska AI, modeli, limitow i uczciwej analityki.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.globalKillSwitch && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-200">
              <AlertTriangle className="h-3.5 w-3.5" />
              KILL SWITCH AKTYWNY
            </span>
          )}
          <button
            type="button"
            onClick={() => void load(usageRange)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Odswiez
          </button>
        </div>
      </div>

      {/* CENTRAL SUB-NAVIGATION */}
      <nav
        aria-label="Sekcje Sztucznej Inteligencji"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-[#20252B]/10 bg-white p-2"
      >
        {navItems.map((item) => {
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-[#20252B] text-white"
                  : "text-[#20252B]/75 hover:bg-[#F6F3EE] hover:text-[#20252B]"
              }`}
            >
              <span className={active ? "text-[#E98636]" : "text-[#20252B]/50"}>{item.icon}</span>
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* SHARED AUDIT REASON INPUT FOR MUTATIONS */}
      {(subTab === "overview" || subTab === "lisek" || subTab === "limits") && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#20252B]/12 bg-white px-3.5 py-2.5">
          <label htmlFor="cc-audit-reason" className="text-[11px] font-bold text-[#20252B] whitespace-nowrap">
            Powod zmiany (audyt, min. 3 znaki):
          </label>
          <input
            id="cc-audit-reason"
            type="text"
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="np. Aktualizacja limitow Liska AI"
            className="min-w-[200px] flex-1 rounded-lg border border-[#20252B]/20 bg-[#F6F3EE]/60 px-2.5 py-1.5 text-xs text-[#20252B] focus:bg-white focus:border-[#20252B] focus:outline-none"
          />
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ==================== 1. OVERVIEW ==================== */}
      {subTab === "overview" && (
        <div className="space-y-4">
          {loading && !data ? (
            <TabFallback />
          ) : data ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
                  <div className="text-[11px] font-semibold text-[#20252B]/60">Providerzy Connected / Active</div>
                  <div className="mt-1 text-2xl font-extrabold text-[#20252B]">
                    {data.summary.activeProviders} / {data.providers.length}
                  </div>
                  <div className="mt-1 text-[11px] text-[#20252B]/55">Wylacznie po realnym tescie lub ruchu</div>
                </div>
                <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
                  <div className="text-[11px] font-semibold text-[#20252B]/60">Dostepne / brakujace bindingi</div>
                  <div className="mt-1 text-2xl font-extrabold text-[#20252B]">
                    {data.summary.availableBindings} / {data.summary.missingBindings}
                  </div>
                  <div className="mt-1 text-[11px] text-[#A94D0E]">Zero wartosci sekretow w API</div>
                </div>
                <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
                  <div className="text-[11px] font-semibold text-[#20252B]/60">Aktywne profile funkcji</div>
                  <div className="mt-1 text-2xl font-extrabold text-[#20252B]">
                    {data.summary.enabledProfiles} / {data.summary.totalProfiles}
                  </div>
                  <div className="mt-1 text-[11px] text-[#20252B]/55">W katalogu: {data.summary.catalogModels} modeli</div>
                </div>
                <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4">
                  <div className="text-[11px] font-semibold text-[#20252B]/60">Zapytania (dzis / 7d / 30d)</div>
                  <div className="mt-1 text-xl font-extrabold text-[#20252B]">
                    {data.usageAllRanges.today.hasData ? data.usageAllRanges.today.requests : "No data"}
                    {" / "}
                    {data.usageAllRanges["7d"].hasData ? data.usageAllRanges["7d"].requests : "No data"}
                    {" / "}
                    {data.usageAllRanges["30d"].hasData ? data.usageAllRanges["30d"].requests : "No data"}
                  </div>
                  <div className="mt-1 text-[11px] text-[#20252B]/55">Uczciwy licznik lokalny</div>
                </div>
              </div>

              {/* PROVIDER STATUS MATRIX */}
              <div className="rounded-2xl border border-[#20252B]/10 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#20252B]">Stan dostawcow AI (Centralny Rejestr)</h3>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void sendPatch(
                        { type: "kill_switch", active: !data.globalKillSwitch },
                        !data.globalKillSwitch
                          ? "Globalny kill switch AI zostal AKTYWOWANY."
                          : "Globalny kill switch AI zostal wylaczony."
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                      data.globalKillSwitch
                        ? "bg-[#1F4E4A] text-white hover:bg-[#1F4E4A]/90"
                        : "bg-rose-700 text-white hover:bg-rose-800"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {data.globalKillSwitch ? "Wylacz Global Kill Switch" : "Aktywuj Global Kill Switch"}
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {data.providers.map((p) => {
                    const b = STATUS_BADGE[p.status];
                    return (
                      <div key={p.id} className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/60 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#20252B]">{p.shortName}</span>
                          <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${b.cls}`}>
                            {b.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#20252B]/65">
                          Bindingi: {p.availableBindingsCount} / {p.totalAllowlistedBindings}
                        </div>
                        <div className="text-[11px] text-[#20252B]/55">
                          Scope: {p.defaultQuotaScope} - {p.integrationType === "cloudflare_binding" ? "Native Binding" : "API Key"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* ==================== 2. PROVIDERS (REUSED PHASE 19 MANAGER) ==================== */}
      {subTab === "providers" && (
        <AdminAiProviderManager adminUid={user.uid} adminEmail={user.email ?? null} />
      )}

      {/* ==================== 3. KEYS (REUSED LEGACY + MULTI-KEY POINTER) ==================== */}
      {subTab === "keys" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E98636]/35 bg-[#FDF5EC] px-4 py-3 text-xs text-[#A94D0E]">
            <span>
              Profile wielu kluczy (wlasne nazwy, konta, projekty i Quota Groups) zarzadzasz w sekcji{" "}
              <strong>Dostawcy AI</strong>. Ponizej znajduje sie diagnostyka istniejacych bindingow Liska AI i Telegrama.
            </span>
            <button
              type="button"
              onClick={() => setSubTab("providers")}
              className="rounded-lg bg-[#20252B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#A94D0E] cursor-pointer"
            >
              Otworz Multi-Key Manager
            </button>
          </div>
          <AdminAiKeysTab />
        </div>
      )}

      {/* ==================== 4. LISEK AI ==================== */}
      {subTab === "lisek" && lisekDraft && lisekBehaviorDraft && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* MODEL & LIMITS */}
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-[#20252B]">Lisek AI - Model, Fallback i Limity</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-center gap-2 text-xs font-bold text-[#20252B]">
                  <input
                    type="checkbox"
                    checked={lisekDraft.enabled}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, enabled: e.target.checked })}
                  />
                  Lisek AI wlaczony
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-[#20252B]">
                  <input
                    type="checkbox"
                    checked={lisekDraft.fallbackEnabled}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, fallbackEnabled: e.target.checked })}
                  />
                  Fallback wlaczony
                </label>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">Glowny provider</span>
                  <select
                    value={lisekDraft.provider}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, provider: e.target.value as ManagedAiProviderId })}
                    className={INPUT_CLS}
                  >
                    <option value="gemini">Google Gemini</option>
                    <option value="groq">Groq</option>
                    <option value="openrouter">OpenRouter</option>
                    <option value="cloudflare_workers_ai">Cloudflare Workers AI</option>
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">Glowny model</span>
                  <select
                    value={lisekDraft.modelId}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, modelId: e.target.value })}
                    className={INPUT_CLS}
                  >
                    {(data?.models ?? [])
                      .filter((m) => m.provider === lisekDraft.provider && m.supportsChat)
                      .map((m) => (
                        <option key={m.modelId} value={m.modelId}>
                          {m.displayName} ({m.modelId})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">Limit dzienny / IP</span>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={lisekDraft.dailyLimit}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, dailyLimit: Number(e.target.value) })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">RPM / IP</span>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={lisekDraft.requestsPerMinute}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, requestsPerMinute: Number(e.target.value) })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">Max output tokens</span>
                  <input
                    type="number"
                    min={64}
                    max={4096}
                    value={lisekDraft.maxOutputTokens}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, maxOutputTokens: Number(e.target.value) })}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">Temperatura (0 - 2)</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={2}
                    value={lisekDraft.temperature ?? 0.4}
                    onChange={(e) => setLisekDraft({ ...lisekDraft, temperature: Number(e.target.value) })}
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void sendPatch(
                    {
                      type: "profile",
                      profileId: "lisek",
                      patch: {
                        enabled: lisekDraft.enabled,
                        fallbackEnabled: lisekDraft.fallbackEnabled,
                        provider: lisekDraft.provider,
                        modelId: lisekDraft.modelId,
                        dailyLimit: lisekDraft.dailyLimit,
                        requestsPerMinute: lisekDraft.requestsPerMinute,
                        maxOutputTokens: lisekDraft.maxOutputTokens,
                        temperature: lisekDraft.temperature,
                      },
                    },
                    "Zapisano konfiguracje modelu i limitow Liska AI."
                  )
                }
                className="rounded-xl bg-[#20252B] px-4 py-2 text-xs font-bold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
              >
                Zapisz profil Liska
              </button>
            </div>

            {/* BEHAVIOR & LIVE TEST */}
            <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-[#20252B]">Lisek AI - Zachowanie i Test polaczenia</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">Tryb pracy</span>
                  <select
                    value={lisekBehaviorDraft.mode}
                    onChange={(e) =>
                      setLisekBehaviorDraft({
                        ...lisekBehaviorDraft,
                        mode: e.target.value as LisekAiBehaviorSettings["mode"],
                      })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="guide">Przewodnik (domyslny)</option>
                    <option value="support">Wsparcie</option>
                    <option value="maintenance">Przerwa techniczna</option>
                  </select>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">Jezyk</span>
                  <select
                    value={lisekBehaviorDraft.language}
                    onChange={(e) =>
                      setLisekBehaviorDraft({
                        ...lisekBehaviorDraft,
                        language: e.target.value as LisekAiBehaviorSettings["language"],
                      })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="auto">Auto (PL/EN)</option>
                    <option value="pl">Polski</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>
              <div>
                <span className="mb-1 block text-[11px] font-bold text-[#20252B]/70">
                  Nadpisanie system prompt (puste = domyslny oryginalny prompt Liska)
                </span>
                <textarea
                  rows={3}
                  value={lisekBehaviorDraft.systemPromptOverride ?? ""}
                  onChange={(e) =>
                    setLisekBehaviorDraft({
                      ...lisekBehaviorDraft,
                      systemPromptOverride: e.target.value || null,
                    })
                  }
                  placeholder="Pozostaw puste, aby zachowac oryginalna osobowosc Liska."
                  className={INPUT_CLS}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void sendPatch(
                      {
                        type: "lisek_settings",
                        patch: lisekBehaviorDraft,
                      },
                      "Zapisano ustawienia zachowania Liska AI."
                    )
                  }
                  className="rounded-xl bg-[#20252B] px-4 py-2 text-xs font-bold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                >
                  Zapisz zachowanie
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleTestLisek()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E98636] px-4 py-2 text-xs font-bold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Test Liska
                </button>
              </div>

              {(lisekTestOutput || data?.lastLisekTest) && (
                <div className="rounded-xl border border-[#20252B]/15 bg-[#F6F3EE] p-3 text-xs space-y-1">
                  {(() => {
                    const out = lisekTestOutput ?? data!.lastLisekTest!;
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2 font-extrabold text-[#20252B]">
                          <span>Wynik testu: {out.status}</span>
                          <span>{out.latencyMs !== null && out.latencyMs !== undefined ? `${out.latencyMs} ms` : "-"}</span>
                        </div>
                        <div className="text-[#20252B]/75">{out.message}</div>
                        <div className="text-[11px] text-[#20252B]/60">
                          Provider: {out.provider ?? "-"} - Model: {out.modelId ?? "-"} - Klucz: {out.keyDisplayName ?? "-"}
                        </div>
                        {lisekTestOutput?.tokens && (
                          <div className="text-[11px] text-[#20252B]/60">
                            Tokeny (zrodlo: {lisekTestOutput.dataSource}): in={fmtNullable(lisekTestOutput.tokens.inputTokens)} / out={fmtNullable(lisekTestOutput.tokens.outputTokens)}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. MODELS CATALOG ==================== */}
      {subTab === "models" && data && (
        <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#20252B]">
              Centralny katalog modeli ({filteredModels.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              <select
                value={modelProviderFilter}
                onChange={(e) => setModelProviderFilter(e.target.value as "all" | ManagedAiProviderId)}
                className="rounded-xl border border-[#20252B]/20 bg-[#F6F3EE] px-3 py-1.5 text-xs font-bold text-[#20252B]"
              >
                <option value="all">Wszyscy dostawcy</option>
                <option value="gemini">Gemini</option>
                <option value="groq">Groq</option>
                <option value="cloudflare_workers_ai">Cloudflare Workers AI</option>
                <option value="openrouter">OpenRouter</option>
              </select>
              <select
                value={modelCapFilter}
                onChange={(e) => setModelCapFilter(e.target.value as typeof modelCapFilter)}
                className="rounded-xl border border-[#20252B]/20 bg-[#F6F3EE] px-3 py-1.5 text-xs font-bold text-[#20252B]"
              >
                <option value="all">Wszystkie mozliwosci</option>
                <option value="chat">Chat</option>
                <option value="vision">Vision</option>
                <option value="embeddings">Embeddings</option>
                <option value="tools">Tool calling</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-[#20252B]/12 text-[11px] font-bold uppercase text-[#20252B]/55">
                <tr>
                  <th className="py-2 pr-3">Model</th>
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pr-3">Capabilities</th>
                  <th className="py-2 pr-3">Kontekst / Output</th>
                  <th className="py-2 pr-3">Temp / Stream</th>
                  <th className="py-2">Zweryfikowano</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#20252B]/8">
                {filteredModels.map((m) => (
                  <tr key={`${m.provider}:${m.modelId}`}>
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-[#20252B]">{m.displayName}</div>
                      <div className="font-mono text-[11px] text-[#20252B]/55">{m.modelId}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#20252B]/80">{m.provider}</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {m.supportsChat && <span className="rounded bg-[#DCE8E6] px-1.5 py-0.5 text-[10px] font-bold text-[#1F4E4A]">Chat</span>}
                        {m.supportsVision && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-900">Vision</span>}
                        {m.supportsEmbeddings && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">Embeddings</span>}
                        {m.supportsToolCalling && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">Tools</span>}
                        {m.supportsReasoning && <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-900">Reasoning</span>}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#20252B]/75">
                      {fmtNullable(m.contextWindow)} / {fmtNullable(m.maxOutputTokens)}
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-[#20252B]/75">
                      {m.supportsTemperature ? "Tak" : "Nie"} / {m.supportsStreaming ? "Tak" : "Nie"}
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-[#20252B]/60">{m.lastVerifiedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== 6. LIMITS & PROFILES ==================== */}
      {subTab === "limits" && data && (
        <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#20252B]">Profile funkcji i limity AI</h3>
              <p className="text-xs text-[#20252B]/60">
                Wylaczenie jednej funkcji nie wplywa na pozostale. Globalny kill switch blokuje caly ruch AI.
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {data.profiles.map((p: AiFeatureProfileConfig) => (
              <div key={p.id} className="rounded-xl border border-[#20252B]/12 bg-[#F6F3EE]/50 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-[#20252B]">{p.label}</div>
                    <div className="text-[11px] text-[#20252B]/60">
                      {p.provider} - <span className="font-mono">{p.modelId}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void sendPatch(
                        {
                          type: "profile",
                          profileId: p.id as AiFeatureProfileId,
                          patch: { enabled: !p.enabled },
                        },
                        `${p.label}: ${!p.enabled ? "wlaczono" : "wylaczono"}.`
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                      p.enabled
                        ? "bg-[#DCE8E6] text-[#1F4E4A] border border-[#1F4E4A]/30"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {p.enabled ? "Wlaczony" : "Wylaczony"}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] text-[#20252B]/75">
                  <span>RPM: <strong>{p.requestsPerMinute}</strong></span>
                  <span>Dzien: <strong>{p.dailyLimit}</strong></span>
                  <span>Miesiac: <strong>{p.monthlyLimit}</strong></span>
                  <span>Out tok: <strong>{p.maxOutputTokens}</strong></span>
                  <span>Max znak: <strong>{p.maxMessageChars}</strong></span>
                  <span>Timeout: <strong>{p.timeoutMs} ms</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== 7. USAGE ANALYTICS ==================== */}
      {subTab === "usage" && activeUsage && (
        <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#20252B]">Wykorzystanie AI (Uczciwy rejestr)</h3>
              <p className="text-xs text-[#20252B]/60">
                Brak fikcyjnych wykresow i szacunkow udajacych oficjalne dane dostawcow.
              </p>
            </div>
            <div className="flex gap-1">
              {(["today", "7d", "30d", "month"] as UsageRangeKey[]).map((rk) => (
                <button
                  key={rk}
                  type="button"
                  onClick={() => setUsageRange(rk)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    usageRange === rk
                      ? "bg-[#20252B] text-white"
                      : "bg-[#F6F3EE] text-[#20252B]/75 hover:bg-[#20252B]/10"
                  }`}
                >
                  {rk === "today" ? "Dzis" : rk === "month" ? "Miesiac" : rk}
                </button>
              ))}
            </div>
          </div>

          {!activeUsage.hasData ? (
            <div className="rounded-xl border border-dashed border-[#20252B]/25 bg-[#F6F3EE] py-10 text-center space-y-1">
              <div className="text-sm font-extrabold text-[#20252B]">No data</div>
              <p className="text-xs text-[#20252B]/60">
                Brak zarejestrowanych zapytan AI w wybranym okresie ({usageRange}).
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/60 p-3">
                <div className="text-[11px] text-[#20252B]/60">Zapytania / Bledy / 429</div>
                <div className="mt-1 text-lg font-extrabold text-[#20252B]">
                  {activeUsage.requests} / {activeUsage.errors} / {activeUsage.rateLimits}
                </div>
              </div>
              <div className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/60 p-3">
                <div className="text-[11px] text-[#20252B]/60">Tokeny (in / out / total)</div>
                <div className="mt-1 text-sm font-extrabold text-[#20252B]">
                  {fmtNullable(activeUsage.inputTokens)} / {fmtNullable(activeUsage.outputTokens)} / {fmtNullable(activeUsage.totalTokens)}
                </div>
              </div>
              <div className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/60 p-3">
                <div className="text-[11px] text-[#20252B]/60">Srednia latencja</div>
                <div className="mt-1 text-lg font-extrabold text-[#20252B]">
                  {activeUsage.avgLatencyMs !== null ? `${activeUsage.avgLatencyMs} ms` : "No data"}
                </div>
              </div>
              <div className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/60 p-3">
                <div className="text-[11px] text-[#20252B]/60">Zrodlo danych</div>
                <div className="mt-1 text-xs font-extrabold text-[#1F4E4A]">
                  {activeUsage.dataSources.join(", ")}
                </div>
              </div>
            </div>
          )}
          <div className="text-[11px] text-[#20252B]/60">{activeUsage.costNote}</div>
        </div>
      )}

      {/* ==================== 8. ASSISTANTS (REUSED PHASE 20/21) ==================== */}
      {subTab === "assistants" && canAssistantAccess && (
        <div className="space-y-4">
          <AdminAssistantAccessTab user={user} onNotice={onNotice} />
          <AdminAiRuntimeTab user={user} onNotice={onNotice} />
        </div>
      )}

      {/* ==================== 9. AGENT TOOLS (REUSED PHASE 23) ==================== */}
      {subTab === "agents" && (
        <AdminAgentOperationsPanel user={user} onNotice={onNotice} />
      )}

      {/* ==================== 10. HEALTH & 12-AREA DIAGNOSTICS ==================== */}
      {subTab === "health" && data && (
        <div className="space-y-4">
          {data.diagnostics && (
            <div className="rounded-2xl border border-[#20252B]/12 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[#20252B]">
                    Diagnostyka 12 obszarow ekosystemu AI
                  </h3>
                  <p className="mt-0.5 text-xs text-[#20252B]/65 tabular-nums">
                    Stan odczytany bezposrednio z serwera ({fmtTs(data.diagnostics.generatedAt)}). Zero automatycznych i platnych zapytan AI.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRunDiagnostics()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-bold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                >
                  <Activity className="h-3.5 w-3.5 text-[#E98636]" />
                  Uruchom diagnostyke (0 tokenow)
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.diagnostics.areas.map((area) => {
                  const badge = DIAG_STATUS_BADGE[area.status];
                  return (
                    <div
                      key={area.areaId}
                      className="rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#20252B]">{area.title}</span>
                        <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#20252B]/80">{area.summary}</p>
                      <p className="text-[11px] text-[#5B6470] tabular-nums">{area.details}</p>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-2">
                <h4 className="text-xs font-extrabold text-[#20252B]">
                  Ostatnie zanonimizowane bledy ({data.diagnostics.recentErrors.length})
                </h4>
                {data.diagnostics.recentErrors.length === 0 ? (
                  <p className="text-[11px] text-[#5B6470]">
                    Brak zarejestrowanych bledow AI lub odrzucen w biezacej sesji.
                  </p>
                ) : (
                  <div className="divide-y divide-[#20252B]/8 text-[11px]">
                    {data.diagnostics.recentErrors.map((err, idx) => (
                      <div key={`${err.code}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 py-1.5 tabular-nums">
                        <span>
                          <strong className="font-mono text-[#A94D0E]">{err.code}</strong> - {err.target} ({err.source})
                        </span>
                        <span className="font-mono text-[#5B6470]">{fmtTs(err.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#20252B]">
              Allowlista bindingow i sekretow (tylko status obecnosci - zero wartosci)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[#20252B]/12 text-[11px] font-bold uppercase text-[#20252B]/55">
                  <tr>
                    <th className="py-2 pr-3">Binding</th>
                    <th className="py-2 pr-3">Provider</th>
                    <th className="py-2 pr-3">Mechanizm</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Uwagi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#20252B]/8">
                  {data.bindings.map((b) => (
                    <tr key={b.bindingName}>
                      <td className="py-2 pr-3 font-mono font-bold text-[#20252B]">{b.bindingName}</td>
                      <td className="py-2 pr-3 text-[#20252B]/80">{b.provider}</td>
                      <td className="py-2 pr-3 text-[#20252B]/70">{b.mechanism}</td>
                      <td className="py-2 pr-3">
                        {b.available ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2 py-0.5 text-[10px] font-bold text-[#1F4E4A]">
                            <CheckCircle2 className="h-3 w-3" /> Dostepny
                          </span>
                        ) : (
                          <span className="rounded-md border border-[#E98636]/45 bg-[#FDF5EC] px-2 py-0.5 text-[10px] font-bold text-[#A94D0E]">
                            Brak
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-[11px] text-[#20252B]/60">
                        {b.legacyLisekManaged ? "Legacy Lisek env" : b.runtimeSource}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#20252B]">
              Dziennik audytu Centrum AI ({data.audit.length})
            </h3>
            {data.audit.length === 0 ? (
              <p className="text-xs text-[#20252B]/55">Brak zdarzen audytowych w biezacej sesji serwera.</p>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-[#20252B]/8 text-xs">
                {data.audit.map((a) => (
                  <div key={a.auditId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-bold text-[#20252B]">{a.action}</span> - {a.targetId} ({a.reason})
                    </div>
                    <span className="font-mono text-[11px] text-[#20252B]/50 tabular-nums">{fmtTs(a.timestamp)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
