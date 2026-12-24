"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  Activity,
  AlertTriangle,
  Check,
  History,
  Lock,
  Play,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import {
  AI_MODEL_CATALOG,
  AI_PROVIDER_LIST,
  type ManagedAiProviderId,
} from "@/lib/aiProviderRegistry";
import type {
  AiRuntimeFeatureFlags,
  PublicReleaseGateResult,
} from "@/lib/aiRuntimeFlags";
import type {
  RuntimeQuotaPolicy,
  RuntimeUsageLedgerEvent,
} from "@/lib/aiRuntimeQuotas";
import type { RuntimeAdminAuditEvent } from "@/lib/aiRuntimePublishing";
import { AdminAgentOperationsPanel } from "@/components/AdminAgentOperationsPanel";

interface AdminRuntimeGetResponse {
  ok: boolean;
  error?: string;
  flags: AiRuntimeFeatureFlags;
  policy: RuntimeQuotaPolicy;
  configuredProviders: Array<{
    provider: ManagedAiProviderId;
    bindingName: string;
    quotaGroupId: string;
  }>;
  releaseGate: PublicReleaseGateResult;
  stats: {
    publishedAssistants: number;
    totalPublications: number;
    ledgerEventsCount: number;
    activeReservations: number;
  };
  ledger: RuntimeUsageLedgerEvent[];
  audit: RuntimeAdminAuditEvent[];
}

interface AdminTestResult {
  ok: boolean;
  status?: string;
  error?: string;
  text?: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  usedFallback?: boolean;
  estimatedCostUsd?: number | null;
  usage?: {
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
    usageSource: string;
  };
}

export function AdminAiRuntimeTab({
  user,
  onNotice,
}: {
  user: User;
  onNotice: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<AdminRuntimeGetResponse | null>(null);

  // Admin control inputs
  const [reason, setReason] = useState("");
  const [suspendId, setSuspendId] = useState("");
  const [globalDaily, setGlobalDaily] = useState(500);
  const [assistantDaily, setAssistantDaily] = useState(100);
  const [visitorDaily, setVisitorDaily] = useState(20);
  const [rpm, setRpm] = useState(12);

  // Manual-click-only test mode
  const [testModel, setTestModel] = useState("gemini-2.5-flash");
  const [testMessage, setTestMessage] = useState(
    "Odpowiedz jednym zdaniem: czy polaczenie dziala poprawnie?"
  );
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState<AdminTestResult | null>(null);

  // Knowledge Base & RAG admin readout (read-only flags + binding status)
  const [kbConfig, setKbConfig] = useState<{
    flags: Record<string, boolean>;
    bindings: Record<string, boolean>;
    limits: {
      maxFileBytes: number;
      maxFilesPerAssistant: number;
      maxTotalBytesPerAssistant: number;
      topKDefault: number;
    };
  } | null>(null);

  const loadRuntime = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/ai-runtime", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = (await res.json()) as AdminRuntimeGetResponse;
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie pobrac stanu AI Runtime.");
        return;
      }
      setData(json);
      setGlobalDaily(json.policy.globalDailyMessages);
      setAssistantDaily(json.policy.assistantDailyMessages);
      setVisitorDaily(json.policy.visitorDailyMessages);
      setRpm(json.policy.requestsPerMinute);

      try {
        const kbRes = await fetch("/api/admin/knowledge-config", {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (kbRes.ok) {
          const kbJson = (await kbRes.json()) as {
            ok?: boolean;
            flags?: Record<string, boolean>;
            bindings?: Record<string, boolean>;
            limits?: {
              maxFileBytes: number;
              maxFilesPerAssistant: number;
              maxTotalBytesPerAssistant: number;
              topKDefault: number;
            };
          };
          if (kbJson.ok && kbJson.flags && kbJson.bindings && kbJson.limits) {
            setKbConfig({
              flags: kbJson.flags,
              bindings: kbJson.bindings,
              limits: kbJson.limits,
            });
          }
        }
      } catch {
        /* ignore non-fatal KB readout failure */
      }
    } catch {
      setErrorMsg("Blad sieci podczas pobierania stanu AI Runtime.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRuntime();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadRuntime]);

  const sendAdminAction = async (
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    const cleanReason = reason.trim();
    if (cleanReason.length < 3) {
      setErrorMsg("Podaj krotki powod zmiany administracyjnej (min. 3 znaki).");
      return;
    }
    setBusy(String(payload.action));
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/ai-runtime", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...payload, reason: cleanReason }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Zmiana administracyjna nie powiodla sie.");
        return;
      }
      setReason("");
      onNotice(successMsg);
      await loadRuntime();
    } catch {
      setErrorMsg("Blad sieci podczas zapisu ustawien runtime.");
    } finally {
      setBusy(null);
    }
  };

  const runManualTest = async () => {
    setTestBusy(true);
    setTestResult(null);
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/ai-runtime/test", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          preferredModelId: testModel,
          message: testMessage,
        }),
      });
      const json = (await res.json()) as AdminTestResult;
      setTestResult(json);
      await loadRuntime();
    } catch {
      setTestResult({
        ok: false,
        status: "NETWORK_ERROR",
        error: "Blad sieci podczas recznego testu API.",
      });
    } finally {
      setTestBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-xs font-semibold text-slate-600">
        <RefreshCw className="h-4 w-4 animate-spin text-amber-600" aria-hidden="true" />
        <span>Wczytywanie panelu AI Runtime i bramek wydania...</span>
      </div>
    );
  }

  const policy = data?.policy;
  const flags = data?.flags;
  const gate = data?.releaseGate;

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Release Gate & Flags */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
              <Lock className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>Bramki publikacji publicznej (/a/[publicId])</span>
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                gate?.allowed
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {gate?.allowed ? "OTWARTE" : "ZABLOKOWANE"}
            </span>
          </div>

          {gate && gate.blockers.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
              {gate.blockers.map((b) => (
                <li key={b.code}>{b.label}</li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Wszystkie bramki wydania sa spelnione.</span>
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
              <Sliders className="h-4 w-4 text-sky-600" aria-hidden="true" />
              <span>Flagi srodowiska serwera (tylko odczyt)</span>
            </h2>
            <button
              type="button"
              onClick={() => void loadRuntime()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Odswiez</span>
            </button>
          </div>
          {flags && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {Object.entries(flags).map(([key, value]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]"
                >
                  <code className="truncate pr-2 font-mono font-semibold text-slate-700">
                    {key}
                  </code>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-extrabold ${
                      value ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {value ? "ON" : "OFF"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Kill Switches & Quota Controls */}
      {policy && (
        <section className="rounded-2xl border border-slate-200 border-l-4 border-l-rose-600 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
                <Power className="h-4 w-4 text-rose-600" aria-hidden="true" />
                <span>Kill Switches i limity budzetowe</span>
              </h2>
              <p className="text-xs text-slate-500">
                Kazda zmiana wymaga podania powodu i zapisuje wpis w dzienniku audytu.
              </p>
            </div>
            <div className="text-[11px] font-semibold text-slate-600 tabular-nums">
              Opublikowane: {data?.stats.publishedAssistants ?? 0} | Aktywne rezerwacje:{" "}
              {data?.stats.activeReservations ?? 0}
            </div>
          </div>

          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Powod zmiany administracyjnej (wymagany przed kliknieciem akcji, min. 3 znaki)..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          />

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                void sendAdminAction(
                  {
                    action: "set_global_kill_switch",
                    enabled: !policy.globalKillSwitch,
                  },
                  !policy.globalKillSwitch
                    ? "Wlaczono globalny kill switch AI."
                    : "Wylaczono globalny kill switch AI."
                )
              }
              className={`flex flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                policy.globalKillSwitch
                  ? "border-rose-400 bg-rose-50 text-rose-900"
                  : "border-emerald-300 bg-emerald-50/70 text-emerald-900"
              }`}
            >
              <span className="text-[11px] font-extrabold uppercase">Global Kill Switch</span>
              <span className="mt-1 text-xs font-extrabold">
                {policy.globalKillSwitch ? "ZATRZYMANE (ON)" : "DOZWOLONE (OFF)"}
              </span>
            </button>

            {AI_PROVIDER_LIST.map((prov) => {
              const killed = Boolean(policy.providerKillSwitches[prov.id]);
              return (
                <button
                  key={prov.id}
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    void sendAdminAction(
                      {
                        action: "set_provider_kill_switch",
                        provider: prov.id,
                        enabled: !killed,
                      },
                      `Zaktualizowano status dostawcy ${prov.shortName}.`
                    )
                  }
                  className={`flex flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    killed
                      ? "border-rose-300 bg-rose-50 text-rose-900"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400"
                  }`}
                >
                  <span className="text-[11px] font-extrabold">{prov.shortName}</span>
                  <span className="mt-1 text-[11px] font-bold">
                    {killed ? "Wylaczony (KILL)" : "Aktywny"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1 text-[11px] font-bold text-slate-600">
              <span>Global / dzien</span>
              <input
                type="number"
                min={0}
                value={globalDaily}
                onChange={(e) => setGlobalDaily(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600">
              <span>Asystent / dzien</span>
              <input
                type="number"
                min={0}
                value={assistantDaily}
                onChange={(e) => setAssistantDaily(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600">
              <span>Odwiedzajacy / dzien</span>
              <input
                type="number"
                min={0}
                value={visitorDaily}
                onChange={(e) => setVisitorDaily(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-slate-600">
              <span>RPM (req / min)</span>
              <input
                type="number"
                min={0}
                value={rpm}
                onChange={(e) => setRpm(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  void sendAdminAction(
                    {
                      action: "update_limits",
                      globalDailyMessages: globalDaily,
                      assistantDailyMessages: assistantDaily,
                      visitorDailyMessages: visitorDaily,
                      requestsPerMinute: rpm,
                    },
                    "Zapisano nowe limity budzetowe AI Runtime."
                  )
                }
                className="min-h-[34px] w-full rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-amber-600 disabled:opacity-50 cursor-pointer"
              >
                Zapisz limity
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <input
              type="text"
              value={suspendId}
              onChange={(e) => setSuspendId(e.target.value)}
              placeholder="Identyfikator asystenta (assistantId) do zawieszenia lub przywrocenia..."
              className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900"
            />
            <button
              type="button"
              disabled={busy !== null || !suspendId.trim()}
              onClick={() =>
                void sendAdminAction(
                  { action: "suspend_assistant", assistantId: suspendId.trim() },
                  "Zawieszono wybranego asystenta."
                )
              }
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-45 cursor-pointer"
            >
              Zawies
            </button>
            <button
              type="button"
              disabled={busy !== null || !suspendId.trim()}
              onClick={() =>
                void sendAdminAction(
                  { action: "restore_assistant", assistantId: suspendId.trim() },
                  "Przywrocono wybranego asystenta."
                )
              }
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-45 cursor-pointer"
            >
              Przywroc
            </button>
          </div>
          {policy.suspendedAssistantIds.length > 0 && (
            <p className="text-[11px] text-rose-700 font-semibold">
              Zawieszone ID: {policy.suspendedAssistantIds.join(", ")}
            </p>
          )}
        </section>
      )}

      {/* Manual-Click-Only Admin Test Mode */}
      <section className="rounded-2xl border border-slate-200 border-l-4 border-l-indigo-600 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
              <ShieldCheck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <span>Reczny test API (tylko po kliknieciu)</span>
            </h2>
            <p className="text-xs text-slate-500">
              Nie uruchamia sie automatycznie przy ladowaniu strony. Gdy brak sekretu w
              srodowisku serwera, zwroci uczciwy status NOT CONFIGURED bez zuzycia tokenow.
            </p>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-900">
            Uwaga: realny test moze zuzyc tokeny
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="space-y-1 text-[11px] font-bold text-slate-600">
            <span>Model z katalogu</span>
            <select
              value={testModel}
              onChange={(e) => setTestModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              {AI_MODEL_CATALOG.map((m) => (
                <option key={`${m.provider}:${m.modelId}`} value={m.modelId}>
                  {m.displayName} ({m.provider})
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-[11px] font-bold text-slate-600 md:col-span-2">
            <span>Pytanie testowe</span>
            <input
              type="text"
              maxLength={800}
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={testBusy || !testMessage.trim()}
          onClick={() => void runManualTest()}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          {testBusy ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Uruchom test API</span>
        </button>

        {testResult && (
          <div
            className={`rounded-xl border p-4 text-xs space-y-1.5 ${
              testResult.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-amber-300 bg-amber-50 text-amber-950"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 font-extrabold">
              {testResult.ok ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              )}
              <span>
                {testResult.ok
                  ? `PASS: ${testResult.provider} / ${testResult.model} (${testResult.latencyMs} ms)`
                  : testResult.status || "ERROR"}
              </span>
            </div>
            <p className="whitespace-pre-wrap break-words leading-relaxed">
              {testResult.ok ? testResult.text : testResult.error}
            </p>
            {testResult.usage && (
              <p className="font-mono text-[11px] text-slate-700">
                in={testResult.usage.inputTokens ?? "-"} out={testResult.usage.outputTokens ?? "-"}{" "}
                source={testResult.usage.usageSource} fallback={testResult.usedFallback ? "yes" : "no"}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Usage Ledger & Admin Runtime Audit */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
            <Activity className="h-4 w-4 text-sky-600" aria-hidden="true" />
            <span>Rejestr zuzycia AI (Ledger · {data?.ledger.length ?? 0})</span>
          </h2>
          {!data?.ledger.length ? (
            <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
              Brak zarejestrowanych zapytan runtime w tej instancji.
            </p>
          ) : (
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-1.5 pr-2">Model</th>
                    <th className="py-1.5 pr-2">Status</th>
                    <th className="py-1.5 pr-2">Tokeny</th>
                    <th className="py-1.5">Zrodlo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.ledger.map((ev) => (
                    <tr key={ev.requestId}>
                      <td className="py-1.5 pr-2 font-mono text-slate-800">{ev.model}</td>
                      <td className="py-1.5 pr-2 font-bold">{ev.status}</td>
                      <td className="py-1.5 pr-2 tabular-nums">{ev.totalTokens ?? "-"}</td>
                      <td className="py-1.5 text-slate-600">{ev.usageSource}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
            <History className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>Audit Log AI Runtime ({data?.audit.length ?? 0})</span>
          </h2>
          {!data?.audit.length ? (
            <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
              Brak wpisow audytu runtime.
            </p>
          ) : (
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs">
              {data.audit.map((entry) => (
                <div key={entry.id} className="py-2 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {entry.action} ({entry.target})
                    </span>
                    <span className="text-[10.5px] text-slate-400 tabular-nums">
                      {entry.createdAt.slice(0, 19).replace("T", " ")}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">{entry.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Phase 22 Knowledge Base & RAG Bindings / Flags Readout */}
      {kbConfig && (
        <section className="rounded-2xl border border-slate-200 border-l-4 border-l-teal-600 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-950">
              Baza wiedzy i RAG - status flag i bindingow (tylko odczyt)
            </h2>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              Limit pliku: {Math.round(kbConfig.limits.maxFileBytes / (1024 * 1024))} MB | Max plikow:{" "}
              {kbConfig.limits.maxFilesPerAssistant} | Top-K: {kbConfig.limits.topKDefault}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {Object.entries(kbConfig.flags).map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[10.5px]"
              >
                <code className="truncate pr-2 font-mono text-slate-700">{k.replace("AI_", "")}</code>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-extrabold ${
                    v ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {v ? "ON" : "OFF"}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
            {Object.entries(kbConfig.bindings).map(([k, v]) => (
              <span
                key={k}
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  v
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {k}: {v ? "READY" : "NOT BOUND"}
              </span>
            ))}
          </div>
        </section>
      )}

      <AdminAgentOperationsPanel user={user} onNotice={onNotice} />
    </div>
  );
}
