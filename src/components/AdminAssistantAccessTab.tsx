"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  Ban,
  Bot,
  Check,
  CheckCircle2,
  Eye,
  History,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { AssistantProfileView } from "@/components/AssistantProfileView";
import type {
  AssistantAccessStatus,
  AssistantAdminAuditAction,
  AssistantAdminAuditEntry,
  AssistantProfileRecord,
  AssistantProfileStatus,
} from "@/lib/assistantStudioTypes";

interface AdminAccessUserRow {
  uid: string;
  email: string | null;
  status: AssistantAccessStatus;
  entitlementSlots: number;
  entitlementConsumed: boolean;
  entitlementGeneration: number;
  grantedAt: string | null;
  grantedBy: string | null;
  updatedAt: string;
  reason: string | null;
  entitlementResetAt: string | null;
  hasAssistant: boolean;
  assistantId: string | null;
  assistantName: string | null;
  assistantStatus: AssistantProfileStatus | null;
  assistantUpdatedAt: string | null;
}

interface AdminAccessApiResponse {
  ok: boolean;
  code?: string;
  error?: string;
  users?: AdminAccessUserRow[];
  audit?: AssistantAdminAuditEntry[];
  summary?: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    revokedUsers: number;
    totalProfiles: number;
  };
}

interface AdminProfileApiResponse {
  ok: boolean;
  code?: string;
  error?: string;
  profile?: AssistantProfileRecord;
}

type MutationAction = Exclude<AssistantAdminAuditAction, "view_profile">;

function formatTs(iso: string | null | undefined): string {
  if (!iso) return "-";
  return iso.slice(0, 16).replace("T", " ");
}

function accessStatusBadge(status: AssistantAccessStatus): { label: string; cls: string } {
  switch (status) {
    case "active":
      return {
        label: "Aktywny",
        cls: "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]",
      };
    case "suspended":
      return {
        label: "Zawieszony",
        cls: "border-[#A94D0E]/30 bg-[#FDF5EC] text-[#A94D0E]",
      };
    case "revoked":
      return {
        label: "Cofniety",
        cls: "border-[#9A2C22]/30 bg-[#FBEAE8] text-[#9A2C22]",
      };
    default:
      return {
        label: "Brak dostepu",
        cls: "border-[#20252B]/15 bg-[#F6F3EE] text-[#4E5866]",
      };
  }
}

function assistantStatusLabel(status: AssistantProfileStatus | null): string {
  if (status === "active") return "Utworzony";
  if (status === "draft") return "Szkic";
  if (status === "archived") return "Zarchiwizowany";
  return "-";
}

function actionLabel(action: AssistantAdminAuditAction): string {
  switch (action) {
    case "grant_access":
      return "Przyznanie dostepu";
    case "suspend_access":
      return "Zawieszenie dostepu";
    case "restore_access":
      return "Przywrocenie dostepu";
    case "revoke_access":
      return "Cofniecie dostepu";
    case "reset_entitlement":
      return "Reset limitu asystenta";
    case "view_profile":
      return "Podglad profilu";
  }
}

export interface AdminAssistantAccessTabProps {
  user: User;
  onNotice?: (msg: string) => void;
}

export function AdminAssistantAccessTab({ user, onNotice }: AdminAssistantAccessTabProps) {
  const [users, setUsers] = useState<AdminAccessUserRow[]>([]);
  const [audit, setAudit] = useState<AssistantAdminAuditEntry[]>([]);
  const [summary, setSummary] = useState({
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    revokedUsers: 0,
    totalProfiles: 0,
  });

  const [loading, setLoading] = useState(false);
  const [rulesPending, setRulesPending] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  // Filters
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AssistantAccessStatus>("all");

  // Grant access form
  const [grantUid, setGrantUid] = useState("");
  const [grantEmail, setGrantEmail] = useState("");
  const [grantReason, setGrantReason] = useState("");
  const [grantBusy, setGrantBusy] = useState(false);

  // Confirmation modal for suspend / restore / revoke / reset_entitlement
  const [pendingAction, setPendingAction] = useState<{
    row: AdminAccessUserRow;
    action: MutationAction;
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
  } | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  // Read-only assistant profile modal
  const [inspectUid, setInspectUid] = useState<string | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectProfile, setInspectProfile] = useState<AssistantProfileRecord | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const emitNotice = useCallback(
    (msg: string) => {
      setLocalNotice(msg);
      if (onNotice) onNotice(msg);
      window.setTimeout(() => {
        setLocalNotice((prev) => (prev === msg ? null : prev));
      }, 4500);
    },
    [onNotice]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setRulesPending(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/admin/assistants/access", {
        method: "GET",
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      const data = (await res.json()) as AdminAccessApiResponse;
      if (!res.ok || !data.ok) {
        if (data.code === "FIRESTORE_RULES_PENDING") {
          setRulesPending(
            data.error ||
              "Reguly Firestore dla kolekcji assistant_access / assistant_profiles nie sa jeszcze opublikowane."
          );
          setUsers([]);
          setAudit([]);
          return;
        }
        setErrorMsg(data.error || "Nie udalo sie pobrac listy uprawnien Asystentow AI.");
        return;
      }
      setUsers(data.users ?? []);
      setAudit(data.audit ?? []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setErrorMsg("Blad polaczenia z endpointem /api/admin/assistants/access.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    if (!pendingAction && !inspectUid) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!actionBusy) setPendingAction(null);
        setInspectUid(null);
        setInspectProfile(null);
        setInspectError(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingAction, inspectUid, actionBusy]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.uid.toLowerCase().includes(q) ||
        (row.email || "").toLowerCase().includes(q) ||
        (row.assistantName || "").toLowerCase().includes(q) ||
        (row.reason || "").toLowerCase().includes(q)
      );
    });
  }, [users, query, statusFilter]);

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = grantUid.trim();
    const cleanReason = grantReason.trim();
    if (cleanUid.length < 6) {
      setErrorMsg("Podaj prawidlowy identyfikator Firebase UID (min. 6 znakow).");
      return;
    }
    if (cleanReason.length < 3) {
      setErrorMsg("Podaj powod przyznania dostepu (min. 3 znaki).");
      return;
    }
    setGrantBusy(true);
    setErrorMsg(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/admin/assistants/access", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "grant_access",
          targetUid: cleanUid,
          targetEmail: grantEmail.trim() || null,
          reason: cleanReason,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; code?: string; error?: string };
      if (!res.ok || !data.ok) {
        if (data.code === "FIRESTORE_RULES_PENDING") {
          setRulesPending(data.error || "Reguly Firestore oczekuja na publikacje.");
        }
        setErrorMsg(data.error || "Nie udalo sie przyznac dostepu.");
        return;
      }
      setGrantUid("");
      setGrantEmail("");
      setGrantReason("");
      emitNotice(`Przyznano dostep do Assistant Studio dla UID: ${cleanUid}.`);
      await loadData();
    } catch {
      setErrorMsg("Blad sieci podczas zapisywania uprawnien.");
    } finally {
      setGrantBusy(false);
    }
  };

  const openActionModal = (row: AdminAccessUserRow, action: MutationAction) => {
    setActionReason("");
    setErrorMsg(null);
    if (action === "suspend_access") {
      setPendingAction({
        row,
        action,
        title: "Zawies dostep uzytkownika",
        description:
          "Uzytkownik nie bedzie mogl otwierac ani edytowac Assistant Studio do czasu przywrocenia dostepu. Zapisany profil asystenta pozostanie zachowany.",
        confirmLabel: "Zawies dostep",
      });
    } else if (action === "restore_access") {
      setPendingAction({
        row,
        action,
        title: "Przywroc dostep uzytkownika",
        description:
          "Konto odzyska status aktywny w Assistant Studio. Limit 1 darmowego asystenta oraz zapisany profil pozostaja bez zmian.",
        confirmLabel: "Przywroc dostep",
      });
    } else if (action === "revoke_access") {
      setPendingAction({
        row,
        action,
        title: "Cofnij dostep do Asystentow AI",
        description:
          "Dostep zostanie cofniety. Zapisany profil asystenta NIE zostanie usuniety (zostaje zachowany w bazie do czasu ewentualnego przywrocenia).",
        confirmLabel: "Cofnij dostep",
        danger: true,
      });
    } else if (action === "reset_entitlement") {
      setPendingAction({
        row,
        action,
        title: "Reset limitu 1 darmowego asystenta",
        description:
          "Zresetuje wykorzystane miejsce darmowego asystenta i usunie poprzedni profil (jesli istnial), umozliwiajac utworzenie nowego asystenta. Operacja wymaga podania powodu i trafia do Audit Logu.",
        confirmLabel: "Zresetuj limit",
        danger: true,
      });
    }
  };

  const confirmMutation = async () => {
    if (!pendingAction) return;
    const cleanReason = actionReason.trim();
    if (cleanReason.length < 3) {
      setErrorMsg("Podaj powod operacji (min. 3 znaki).");
      return;
    }
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/admin/assistants/access", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: pendingAction.action,
          targetUid: pendingAction.row.uid,
          targetEmail: pendingAction.row.email,
          reason: cleanReason,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Operacja administracyjna nie powiodla sie.");
        return;
      }
      const label = actionLabel(pendingAction.action);
      const uidShort = pendingAction.row.uid.slice(0, 12);
      setPendingAction(null);
      setActionReason("");
      emitNotice(`${label} wykonano dla UID ${uidShort}.`);
      await loadData();
    } catch {
      setErrorMsg("Blad sieci podczas wykonywania operacji.");
    } finally {
      setActionBusy(false);
    }
  };

  const openInspectProfile = async (uid: string) => {
    setInspectUid(uid);
    setInspectProfile(null);
    setInspectError(null);
    setInspectLoading(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`/api/admin/assistants/profile?uid=${encodeURIComponent(uid)}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      const data = (await res.json()) as AdminProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        setInspectError(data.error || "Nie udalo sie pobrac profilu tego uzytkownika.");
        return;
      }
      setInspectProfile(data.profile);
    } catch {
      setInspectError("Blad sieci podczas pobierania podgladu profilu.");
    } finally {
      setInspectLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header card */}
      <section className="rounded-2xl border border-[#20252B]/14 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#20252B]">
                  Asystenci AI - Zarzadzanie dostepem i limitami
                </h2>
                <span className="rounded-lg border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                  UID-BASED ACCESS
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] max-w-2xl">
                Przyznawaj, zawieszaj i cofaj dostep do Assistant Studio na podstawie identyfikatora
                Firebase UID. Kazde uprawnione konto obejmuje 1 darmowego asystenta AI; reset limitu
                wymaga potwierdzenia i jest zapisywany w Audit Logu.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-xs font-extrabold text-[#20252B] hover:border-[#A94D0E] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Odswiez dane</span>
          </button>
        </div>

        {/* KPI strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#20252B]/10 border-l-4 border-l-[#1F4E4A] bg-[#FAF8F4] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4E5866]">
              <span>Aktywni</span>
              <Users className="h-4 w-4 text-[#1F4E4A]" aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
              {summary.activeUsers}
            </div>
          </div>
          <div className="rounded-xl border border-[#20252B]/10 border-l-4 border-l-[#A94D0E] bg-[#FAF8F4] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4E5866]">
              <span>Zawieszeni</span>
              <PauseCircle className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
              {summary.suspendedUsers}
            </div>
          </div>
          <div className="rounded-xl border border-[#20252B]/10 border-l-4 border-l-[#9A2C22] bg-[#FAF8F4] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4E5866]">
              <span>Cofnieci</span>
              <Ban className="h-4 w-4 text-[#9A2C22]" aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
              {summary.revokedUsers}
            </div>
          </div>
          <div className="rounded-xl border border-[#20252B]/10 border-l-4 border-l-[#20252B] bg-[#FAF8F4] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[#4E5866]">
              <span>Profile AI</span>
              <Bot className="h-4 w-4 text-[#20252B]" aria-hidden="true" />
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#20252B] tabular-nums">
              {summary.totalProfiles}
            </div>
          </div>
        </div>
      </section>

      {/* Banners */}
      {localNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-4 py-3 text-xs font-bold text-[#1F4E4A]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{localNotice}</span>
        </div>
      )}

      {rulesPending && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#A94D0E]/35 bg-[#FDF5EC] p-4 text-xs leading-relaxed text-[#7F3609]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-extrabold">Oczekiwanie na publikacje regul Firestore (PHASE 20)</p>
            <p>{rulesPending}</p>
            <p>
              Proponowany fragment regul dla kolekcji <code className="font-mono">assistant_access</code>,{" "}
              <code className="font-mono">assistant_profiles</code> i{" "}
              <code className="font-mono">assistant_admin_audit</code> znajduje sie w dokumentacji{" "}
              <code className="font-mono">docs/PHASE20-ASSISTANT-STUDIO.md</code>.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-xl border border-[#9A2C22]/30 bg-[#FBEAE8] px-4 py-3 text-xs font-semibold text-[#9A2C22]"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Zamknij komunikat"
            className="cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Grant Access Form */}
      <section className="rounded-2xl border border-[#20252B]/14 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
          <h3 className="text-sm font-extrabold text-[#20252B]">
            Przyznaj dostep uzytkownikowi (po Firebase UID)
          </h3>
        </div>
        <p className="text-xs text-[#4E5866]">
          Zalogowany uzytkownik widzi swoj identyfikator UID na stronie <code className="font-mono">/asystenci-ai</code>.
          Panel nie wykonuje masowego odpytywania kont Firebase Auth.
        </p>

        <form onSubmit={(e) => void handleGrantSubmit(e)} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="grant-uid" className="mb-1 block text-xs font-bold text-[#20252B]">
              Firebase UID *
            </label>
            <input
              id="grant-uid"
              type="text"
              value={grantUid}
              onChange={(e) => setGrantUid(e.target.value)}
              placeholder="np. aBcDeFgHiJkLmNoPqRsTuVwXyZ12"
              required
              minLength={6}
              maxLength={128}
              className="w-full rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3 py-2 font-mono text-xs text-[#20252B] focus:border-[#20252B] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="grant-email" className="mb-1 block text-xs font-bold text-[#20252B]">
              E-mail informacyjny (opcjonalnie)
            </label>
            <input
              id="grant-email"
              type="email"
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="klient@firma.pl"
              maxLength={160}
              className="w-full rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#20252B] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="grant-reason" className="mb-1 block text-xs font-bold text-[#20252B]">
              Powod (Audit Log) *
            </label>
            <input
              id="grant-reason"
              type="text"
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
              placeholder="np. Dostep beta dla klienta B2B"
              required
              minLength={3}
              maxLength={240}
              className="w-full rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#20252B] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={grantBusy || Boolean(rulesPending)}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
            >
              {grantBusy ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              )}
              <span>Przyznaj</span>
            </button>
          </div>
        </form>
      </section>

      {/* Users Access Table */}
      <section className="rounded-2xl border border-[#20252B]/14 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-[#20252B]">
            Lista uprawnionych kont ({filteredUsers.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4E5866]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Szukaj UID, e-mail, nazwa..."
                className="rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] py-1.5 pl-8 pr-3 text-xs text-[#20252B] focus:border-[#20252B] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              aria-label="Filtruj wedlug statusu dostepu"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | AssistantAccessStatus)}
              className="rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#20252B] focus:border-[#20252B] focus:bg-white focus:outline-none"
            >
              <option value="all">Wszystkie statusy</option>
              <option value="active">Aktywne</option>
              <option value="suspended">Zawieszone</option>
              <option value="revoked">Cofniete</option>
            </select>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#20252B]/18 bg-[#FAF8F4] p-6 text-center text-xs text-[#4E5866]">
            {loading
              ? "Ladowanie listy uprawnien..."
              : "Brak kont spelniajacych kryteria. Dodaj pierwszego uzytkownika powyzej po Firebase UID."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#20252B]/12 text-[11px] font-extrabold uppercase tracking-wider text-[#4E5866]">
                  <th className="py-2.5 pr-3">Firebase UID</th>
                  <th className="py-2.5 pr-3">E-mail</th>
                  <th className="py-2.5 pr-3">Status dostepu</th>
                  <th className="py-2.5 pr-3">Asystent utworzony</th>
                  <th className="py-2.5 pr-3">Status asystenta</th>
                  <th className="py-2.5 pr-3">Data przyznania</th>
                  <th className="py-2.5 pr-3">Ostatnia aktualizacja</th>
                  <th className="py-2.5 text-right">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#20252B]/8">
                {filteredUsers.map((row) => {
                  const badge = accessStatusBadge(row.status);
                  return (
                    <tr key={row.uid} className="hover:bg-[#FAF8F4]/70">
                      <td className="py-3 pr-3 font-mono text-[11px] font-semibold text-[#20252B]">
                        <span title={row.uid}>{row.uid}</span>
                      </td>
                      <td className="py-3 pr-3 text-[#20252B]">{row.email || "-"}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 pr-3 font-bold text-[#20252B]">
                        {row.hasAssistant ? (
                          <span className="text-[#1F4E4A]">
                            Tak{row.assistantName ? ` (${row.assistantName})` : ""}
                          </span>
                        ) : row.entitlementConsumed ? (
                          <span className="text-[#A94D0E]">Nie (slot zuzyty)</span>
                        ) : (
                          <span className="text-[#4E5866]">Nie</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-[#4E5866]">
                        {assistantStatusLabel(row.assistantStatus)}
                      </td>
                      <td className="py-3 pr-3 tabular-nums text-[#4E5866]">
                        {formatTs(row.grantedAt)}
                      </td>
                      <td className="py-3 pr-3 tabular-nums text-[#4E5866]">
                        {formatTs(row.updatedAt)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {row.hasAssistant && (
                            <button
                              type="button"
                              onClick={() => void openInspectProfile(row.uid)}
                              title="Podglad profilu asystenta (tylko odczyt)"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/16 bg-white px-2 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                            >
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              <span>Podglad</span>
                            </button>
                          )}

                          {row.status === "active" ? (
                            <button
                              type="button"
                              onClick={() => openActionModal(row, "suspend_access")}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#A94D0E]/30 bg-[#FDF5EC] px-2 py-1 text-[11px] font-bold text-[#A94D0E] hover:bg-[#F9E8D2] cursor-pointer"
                            >
                              <PauseCircle className="h-3 w-3" aria-hidden="true" />
                              <span>Zawies</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openActionModal(row, "restore_access")}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2 py-1 text-[11px] font-bold text-[#1F4E4A] hover:bg-[#CDE0DD] cursor-pointer"
                            >
                              <PlayCircle className="h-3 w-3" aria-hidden="true" />
                              <span>Przywroc</span>
                            </button>
                          )}

                          {row.status !== "revoked" && (
                            <button
                              type="button"
                              onClick={() => openActionModal(row, "revoke_access")}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#9A2C22]/25 bg-[#FBEAE8] px-2 py-1 text-[11px] font-bold text-[#9A2C22] hover:bg-[#F6D7D3] cursor-pointer"
                            >
                              <Ban className="h-3 w-3" aria-hidden="true" />
                              <span>Cofnij</span>
                            </button>
                          )}

                          {(row.entitlementConsumed || row.hasAssistant) && (
                            <button
                              type="button"
                              onClick={() => openActionModal(row, "reset_entitlement")}
                              title="Resetuj limit 1 darmowego asystenta"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/20 bg-[#FAF8F4] px-2 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#9A2C22] hover:text-[#9A2C22] cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>Reset slotu</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Audit Log */}
      <section className="rounded-2xl border border-[#20252B]/14 bg-white p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
            <History className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
            <span>Audit Log uprawnien Asystentow AI ({audit.length})</span>
          </h3>
          <span className="text-[11px] text-[#4E5866]">Ostatnie 80 operacji</span>
        </div>

        {audit.length === 0 ? (
          <p className="rounded-xl bg-[#FAF8F4] p-4 text-xs text-[#4E5866]">
            Brak zapisanych zdarzen audytowych. Kazda zmiana dostepu, podglad lub reset limitu
            zostanie zapisana automatycznie.
          </p>
        ) : (
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#20252B]/10 text-[10.5px] font-extrabold uppercase tracking-wider text-[#4E5866]">
                  <th className="py-2 pr-3">Czas</th>
                  <th className="py-2 pr-3">Akcja</th>
                  <th className="py-2 pr-3">Target UID</th>
                  <th className="py-2 pr-3">Zmiana statusu</th>
                  <th className="py-2 pr-3">Powod</th>
                  <th className="py-2">Operation ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#20252B]/8">
                {audit.map((entry) => (
                  <tr key={entry.operationId}>
                    <td className="py-2 pr-3 tabular-nums text-[#4E5866]">
                      {formatTs(entry.timestamp)}
                    </td>
                    <td className="py-2 pr-3 font-bold text-[#20252B]">
                      {actionLabel(entry.action)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#20252B]">
                      {entry.targetUid}
                    </td>
                    <td className="py-2 pr-3 text-[#4E5866]">
                      {entry.oldStatus || "-"} -&gt; {entry.newStatus || "-"}
                    </td>
                    <td className="py-2 pr-3 text-[#20252B]">{entry.reason}</td>
                    <td className="py-2 font-mono text-[10.5px] text-[#4E5866]">
                      {entry.operationId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Action Confirmation Modal */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={pendingAction.title}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#20252B]/15 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    pendingAction.danger
                      ? "bg-[#FBEAE8] text-[#9A2C22]"
                      : "bg-[#FDF5EC] text-[#A94D0E]"
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-[#20252B]">
                    {pendingAction.title}
                  </h3>
                  <p className="font-mono text-[11px] text-[#4E5866]">
                    UID: {pendingAction.row.uid}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setPendingAction(null)}
                aria-label="Zamknij okno"
                className="rounded-lg p-1 text-[#4E5866] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[#4E5866]">{pendingAction.description}</p>

            <div>
              <label
                htmlFor="admin-action-reason"
                className="mb-1 block text-xs font-bold text-[#20252B]"
              >
                Powod operacji (wymagany do Audit Logu) *
              </label>
              <input
                id="admin-action-reason"
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Opisz powod zmiany uprawnien..."
                maxLength={240}
                className="w-full rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#20252B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#20252B]/10 pt-3">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setPendingAction(null)}
                className="rounded-xl border border-[#20252B]/16 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="button"
                disabled={actionBusy || actionReason.trim().length < 3}
                onClick={() => void confirmMutation()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer ${
                  pendingAction.danger
                    ? "bg-[#9A2C22] hover:bg-[#7D221A]"
                    : "bg-[#20252B] hover:bg-[#313840]"
                }`}
              >
                {actionBusy ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{pendingAction.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Read-only Inspect Profile Modal */}
      {inspectUid && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Podglad profilu asystenta uzytkownika"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#20252B]/15 bg-[#F6F3EE] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#20252B]/12 bg-[#20252B] px-5 py-3.5 text-white">
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#F5D6B8]">
                  PODGLAD ADMINISTRATORA (TYLKO ODCZYT)
                </div>
                <div className="truncate font-mono text-xs text-white">UID: {inspectUid}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectUid(null);
                  setInspectProfile(null);
                  setInspectError(null);
                }}
                aria-label="Zamknij podglad"
                className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {inspectLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs font-bold text-[#4E5866]">
                  <RefreshCw className="h-4 w-4 animate-spin text-[#A94D0E]" aria-hidden="true" />
                  <span>Pobieranie profilu asystenta...</span>
                </div>
              ) : inspectError ? (
                <div className="rounded-xl border border-[#9A2C22]/30 bg-[#FBEAE8] p-4 text-xs font-semibold text-[#9A2C22]">
                  {inspectError}
                </div>
              ) : inspectProfile ? (
                <AssistantProfileView record={inspectProfile} readOnly />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
