"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { AlertTriangle, Power, RefreshCw, ShieldAlert } from "lucide-react";
import type {
  AgentAdminPolicy,
  AgentAuditEvent,
  AgentFeatureFlags,
  AgentToolId,
} from "@/lib/agentTypes";

interface AdminAgentOpsResponse {
  ok: boolean;
  error?: string;
  flags: AgentFeatureFlags;
  policy: AgentAdminPolicy;
  stats: {
    totalLeads: number;
    totalHandoffs: number;
    waitingHandoffs: number;
    totalToolCalls: number;
    rejectedToolCalls: number;
    timeoutOrErrorCalls: number;
    sentNotifications: number;
    deadLetterNotifications: number;
  };
  audit: AgentAuditEvent[];
  registrySummary: Array<{
    toolId: AgentToolId;
    displayName: string;
    sideEffectLevel: string;
    adminDisabled: boolean;
  }>;
}

export function AdminAgentOperationsPanel({
  user,
  onNotice,
}: {
  user: User;
  onNotice: (msg: string) => void;
}) {
  const [data, setData] = useState<AdminAgentOpsResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/agent-operations", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as AdminAgentOpsResponse;
      if (res.ok && json.ok) {
        setData(json);
        setErrorMsg(null);
      }
    } catch {
      /* fail closed silently on panel load */
    }
  }, [user]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  const updatePolicy = async (patch: Record<string, unknown>, label: string) => {
    if (reason.trim().length < 3) {
      setErrorMsg("Podaj powod zmiany (min. 3 znaki) przed uzyciem kill switcha.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/agent-operations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...patch, reason: reason.trim() }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie zapisac polityki.");
      } else {
        onNotice(`Zaktualizowano AI Agent Operations: ${label}.`);
        setReason("");
        await load();
      }
    } catch {
      setErrorMsg("Blad sieci podczas zapisu polityki.");
    } finally {
      setBusy(false);
    }
  };

  if (!data) return null;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            AI Agent Operations (Phase 23)
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Kill switche, limity i zagregowane statystyki narzedzi (bez podgladu tresci prywatnych leadow).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Odswiez
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Wywolania</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums">{data.stats.totalToolCalls}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Odrzucone</p>
          <p className="text-lg font-extrabold text-amber-700 tabular-nums">{data.stats.rejectedToolCalls}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Leady / Handoff</p>
          <p className="text-lg font-extrabold text-slate-900 tabular-nums">{data.stats.totalLeads} / {data.stats.totalHandoffs}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-500">Dead-letter</p>
          <p className="text-lg font-extrabold text-red-700 tabular-nums">{data.stats.deadLetterNotifications}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {Object.entries(data.flags).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[10.5px]">
            <code className="truncate pr-2 font-mono text-slate-700">{k.replace("AI_", "")}</code>
            <span className={`shrink-0 rounded-md px-2 py-0.5 font-extrabold ${v ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}>
              {v ? "ON" : "OFF"}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Powod zmiany polityki (wymagany)"
          className="flex-1 min-w-[220px] min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void updatePolicy(
              { globalToolKillSwitch: !data.policy.globalToolKillSwitch },
              "globalToolKillSwitch"
            )
          }
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer ${
            data.policy.globalToolKillSwitch ? "bg-red-700 text-white" : "bg-slate-900 text-white"
          }`}
        >
          <Power className="h-3.5 w-3.5" aria-hidden="true" />
          Tools kill: {data.policy.globalToolKillSwitch ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void updatePolicy(
              { globalSideEffectKillSwitch: !data.policy.globalSideEffectKillSwitch },
              "globalSideEffectKillSwitch"
            )
          }
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer ${
            data.policy.globalSideEffectKillSwitch ? "bg-red-700 text-white" : "bg-slate-800 text-white"
          }`}
        >
          Side-effects kill: {data.policy.globalSideEffectKillSwitch ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void updatePolicy(
              { leadCaptureKillSwitch: !data.policy.leadCaptureKillSwitch },
              "leadCaptureKillSwitch"
            )
          }
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer ${
            data.policy.leadCaptureKillSwitch ? "bg-red-700 text-white" : "bg-slate-700 text-white"
          }`}
        >
          Leads kill: {data.policy.leadCaptureKillSwitch ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void updatePolicy(
              { notificationsKillSwitch: !data.policy.notificationsKillSwitch },
              "notificationsKillSwitch"
            )
          }
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer ${
            data.policy.notificationsKillSwitch ? "bg-red-700 text-white" : "bg-slate-600 text-white"
          }`}
        >
          Notify kill: {data.policy.notificationsKillSwitch ? "ON" : "OFF"}
        </button>
      </div>
    </section>
  );
}
