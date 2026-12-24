"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  History,
  MailPlus,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import {
  ROLE_LABELS_PL,
  type AccessAuditRecord,
  type AccessInviteRecord,
  type AppRole,
  type InviteStatus,
  type UserRoleRecord,
} from "@/lib/accessControl";

export interface AccessAuthDiag {
  projectConfigured: boolean;
  allowlistConfigured: boolean;
  hasOwnerEnv: boolean;
}

interface AdminAccessManagerTabProps {
  user: User;
  actorRole?: AppRole;
  authDiag?: AccessAuthDiag | null;
  onNotice: (msg: string) => void;
  onRefreshPrincipal?: () => Promise<void>;
}

interface InvitesResponsePayload {
  ok: boolean;
  code?: string;
  error?: string;
  message?: string;
  actorRole?: AppRole;
  invites?: AccessInviteRecord[];
  roles?: UserRoleRecord[];
  audit?: AccessAuditRecord[];
}

const INVITE_STATUS_LABELS: Readonly<Record<InviteStatus, { label: string; cls: string }>> = {
  pending: {
    label: "Oczekuje",
    cls: "border-amber-300 bg-amber-50 text-amber-800",
  },
  awaiting_email_verification: {
    label: "Czeka na weryfikacje e-mail",
    cls: "border-sky-300 bg-sky-50 text-sky-800",
  },
  ready_to_activate: {
    label: "Gotowe do aktywacji",
    cls: "border-indigo-300 bg-indigo-50 text-indigo-800",
  },
  active: {
    label: "Aktywne",
    cls: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  suspended: {
    label: "Zawieszone",
    cls: "border-orange-300 bg-orange-50 text-orange-800",
  },
  revoked: {
    label: "Cofniete",
    cls: "border-rose-300 bg-rose-50 text-rose-800",
  },
  expired: {
    label: "Wygasle",
    cls: "border-slate-300 bg-slate-100 text-slate-600",
  },
};

const AUDIT_ACTION_LABELS: Readonly<Record<AccessAuditRecord["action"], string>> = {
  invite_created: "Utworzono zaproszenie",
  invite_activated: "Aktywowano zaproszenie (UID)",
  invite_awaiting_verification: "Oczekuje na weryfikacje e-mail",
  invite_expired: "Zaproszenie wygaslo",
  role_changed: "Zmieniono role",
  access_suspended: "Zawieszono dostep",
  access_restored: "Przywrocono dostep",
  access_revoked: "Cofnieto dostep",
  owner_action_blocked: "Zablokowano niedozwolona akcje",
};

const INPUT_CLS =
  "w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20";

function formatTs(iso: string | null | undefined): string {
  if (!iso) return "-";
  return iso.slice(0, 16).replace("T", " ");
}

async function fetchWithTokenRetry(
  user: User,
  url: string,
  init?: RequestInit
): Promise<Response> {
  const token = await user.getIdToken();
  const buildHeaders = (t: string): HeadersInit => ({
    ...(init?.headers || {}),
    Authorization: `Bearer ${t}`,
  });
  let res = await fetch(url, { ...init, cache: "no-store", headers: buildHeaders(token) });
  if (res.status === 401) {
    const freshToken = await user.getIdToken(true);
    res = await fetch(url, { ...init, cache: "no-store", headers: buildHeaders(freshToken) });
  }
  return res;
}

export function AdminAccessManagerTab({
  user,
  actorRole,
  authDiag,
  onNotice,
  onRefreshPrincipal,
}: AdminAccessManagerTabProps) {
  const [invites, setInvites] = useState<AccessInviteRecord[]>([]);
  const [roles, setRoles] = useState<UserRoleRecord[]>([]);
  const [audit, setAudit] = useState<AccessAuditRecord[]>([]);
  const [serverActorRole, setServerActorRole] = useState<AppRole | null>(actorRole ?? null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sessionBanner, setSessionBanner] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<InviteStatus | "all">("all");

  // Invite form state (default least-privilege ASSISTANT_USER)
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<AppRole>("ASSISTANT_USER");
  const [inviteDisplayName, setInviteDisplayName] = useState("");
  const [inviteReason, setInviteReason] = useState("");
  const [inviteExpiresAt, setInviteExpiresAt] = useState("");

  // Role mutation state
  const [actionReason, setActionReason] = useState("");
  const [pendingRoleByUid, setPendingRoleByUid] = useState<Record<string, AppRole>>({});

  const effectiveActorRole = serverActorRole ?? actorRole ?? "USER";

  const assignableRoles = useMemo<AppRole[]>(() => {
    if (effectiveActorRole === "OWNER_ADMIN") {
      return ["ASSISTANT_USER", "AI_MANAGER", "ADMIN", "OWNER_ADMIN"];
    }
    if (effectiveActorRole === "ADMIN") {
      return ["ASSISTANT_USER", "AI_MANAGER"];
    }
    return [];
  }, [effectiveActorRole]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchWithTokenRetry(user, "/api/admin/access/invites");
      const data = (await res.json()) as InvitesResponsePayload;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || `Blad odczytu listy dostepow (HTTP ${res.status}).`);
        return;
      }
      setInvites(data.invites ?? []);
      setRoles(data.roles ?? []);
      setAudit(data.audit ?? []);
      if (data.actorRole) setServerActorRole(data.actorRole);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Nie udalo sie polaczyc z serwerem uprawnien."
      );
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

  const filteredInvites = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invites.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      if (q) {
        const hay = `${inv.emailNormalized} ${inv.displayName} ${inv.role} ${inv.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invites, search, statusFilter]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSessionBanner(null);

    const trimmedEmail = inviteEmail.trim();
    const trimmedReason = inviteReason.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMsg("Podaj poprawny adres e-mail.");
      return;
    }
    if (trimmedReason.length < 3) {
      setErrorMsg("Podaj powod przyznania dostepu (min. 3 znaki).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetchWithTokenRetry(user, "/api/admin/access/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          role: inviteRole,
          displayName: inviteDisplayName.trim(),
          reason: trimmedReason,
          expiresAt: inviteExpiresAt ? new Date(inviteExpiresAt).toISOString() : undefined,
        }),
      });
      const data = (await res.json()) as InvitesResponsePayload;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || `Blad zapisu zaproszenia (HTTP ${res.status}).`);
        return;
      }
      setInviteEmail("");
      setInviteRole("ASSISTANT_USER");
      setInviteDisplayName("");
      setInviteReason("");
      setInviteExpiresAt("");
      onNotice(
        data.message || "Zaproszenie zapisane. Dostep aktywuje sie po weryfikacji e-maila."
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Blad zapisu zaproszenia.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeInvite = async (invite: AccessInviteRecord) => {
    setErrorMsg(null);
    const reason =
      actionReason.trim().length >= 3
        ? actionReason.trim()
        : "Cofniecie zaproszenia w panelu administratora.";
    setSubmitting(true);
    try {
      const qs = new URLSearchParams({ inviteId: invite.inviteId, reason });
      const res = await fetchWithTokenRetry(user, `/api/admin/access/invites?${qs.toString()}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as InvitesResponsePayload;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || `Nie udalo sie cofnac zaproszenia (HTTP ${res.status}).`);
        return;
      }
      setSessionBanner(
        "Uprawnienia zostały zaktualizowane. Odświeżono sesję lub wymagane jest ponowne zalogowanie."
      );
      onNotice("Zaproszenie zostalo cofniete.");
      await loadData();
      if (onRefreshPrincipal) await onRefreshPrincipal();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Blad cofania zaproszenia.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleUpdate = async (
    record: UserRoleRecord,
    patch: { nextRole?: AppRole; nextStatus?: "active" | "suspended" | "revoked" }
  ) => {
    setErrorMsg(null);
    const reason =
      actionReason.trim().length >= 3
        ? actionReason.trim()
        : "Aktualizacja uprawnien w panelu administratora.";
    setSubmitting(true);
    try {
      const res = await fetchWithTokenRetry(user, "/api/admin/access/invites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUid: record.uid,
          nextRole: patch.nextRole,
          nextStatus: patch.nextStatus,
          reason,
        }),
      });
      const data = (await res.json()) as InvitesResponsePayload;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || `Nie udalo sie zaktualizowac uprawnien (HTTP ${res.status}).`);
        return;
      }
      setSessionBanner(
        "Uprawnienia zostały zaktualizowane. Odświeżono sesję lub wymagane jest ponowne zalogowanie."
      );
      onNotice(data.message || "Uprawnienia zostaly zaktualizowane.");
      await loadData();
      if (onRefreshPrincipal) await onRefreshPrincipal();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Blad aktualizacji uprawnien.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* SERVER AUTH DIAGNOSTIC CARD (BOOLEANS ONLY - ZERO SECRETS) */}
      <section className="rounded-2xl border border-slate-200 border-l-4 border-l-slate-900 bg-white p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
              <ShieldCheck className="h-5 w-5 text-amber-600" />
              Dostep i uprawnienia (Autoryzacja serwerowa)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Zarzadzanie zaproszeniami e-mail, rolami UID oraz podglad stanu konfiguracji bez ujawniania sekretow.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Odswiez liste
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-slate-500">Aktywna rola (serwer)</div>
            <div className="mt-0.5 text-xs font-extrabold text-slate-900">
              {ROLE_LABELS_PL[effectiveActorRole] ?? effectiveActorRole}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-slate-500">FIREBASE_PROJECT_ID</div>
            <div
              className={`mt-0.5 text-xs font-extrabold ${
                authDiag?.projectConfigured ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {authDiag ? (authDiag.projectConfigured ? "Skonfigurowano" : "Brak zmiennej") : "-"}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-slate-500">Allowlista serwerowa</div>
            <div
              className={`mt-0.5 text-xs font-extrabold ${
                authDiag?.allowlistConfigured ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {authDiag ? (authDiag.allowlistConfigured ? "Skonfigurowano" : "Nie skonfigurowano") : "-"}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-slate-500">Jawne OWNER_ADMIN_*</div>
            <div
              className={`mt-0.5 text-xs font-extrabold ${
                authDiag?.hasOwnerEnv ? "text-emerald-700" : "text-slate-700"
              }`}
            >
              {authDiag ? (authDiag.hasOwnerEnv ? "Tak" : "Tryb pojedynczego wlasciciela") : "-"}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          W srodowisku lokalnym zaproszenia dzialaja w pamieci serwera. W produkcji wieloinstancyjnej (Cloudflare Workers) docelowy zapis wymaga zatwierdzenia zmian Firestore Rules przez wlasciciela.
        </p>
      </section>

      {sessionBanner && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{sessionBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* INVITATION FORM */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <MailPlus className="h-5 w-5 text-amber-600" />
          <h3 className="text-sm font-extrabold text-slate-950">Dodaj zaproszenie e-mail</h3>
        </div>
        <form onSubmit={(e) => void handleCreateInvite(e)} className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="access-invite-email" className="mb-1 block text-xs font-bold text-slate-700">
              Adres e-mail *
            </label>
            <input
              id="access-invite-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="uzytkownik@firma.pl"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label htmlFor="access-invite-role" className="mb-1 block text-xs font-bold text-slate-700">
              Rola (domyslnie ASSISTANT_USER)
            </label>
            <select
              id="access-invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as AppRole)}
              className={INPUT_CLS}
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS_PL[r]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="access-invite-name" className="mb-1 block text-xs font-bold text-slate-700">
              Nazwa wyswietlana (opcjonalnie)
            </label>
            <input
              id="access-invite-name"
              type="text"
              maxLength={80}
              value={inviteDisplayName}
              onChange={(e) => setInviteDisplayName(e.target.value)}
              placeholder="Jan Kowalski"
              className={INPUT_CLS}
            />
          </div>
          <div className="md:col-span-2 lg:col-span-2">
            <label htmlFor="access-invite-reason" className="mb-1 block text-xs font-bold text-slate-700">
              Powod przyznania dostepu (min. 3 znaki) *
            </label>
            <input
              id="access-invite-reason"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={inviteReason}
              onChange={(e) => setInviteReason(e.target.value)}
              placeholder="np. Operator AI dla zespolu wsparcia"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label htmlFor="access-invite-exp" className="mb-1 block text-xs font-bold text-slate-700">
              Wygasa (opcjonalnie)
            </label>
            <input
              id="access-invite-exp"
              type="date"
              value={inviteExpiresAt}
              onChange={(e) => setInviteExpiresAt(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div className="md:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-slate-500">
              Uprawnienia zostana powiazane z Firebase UID dopiero po zalogowaniu na konto ze zweryfikowanym e-mailem (email_verified === true).
            </p>
            <button
              type="submit"
              disabled={submitting || assignableRoles.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <MailPlus className="h-4 w-4 text-amber-400" />
              Dodaj zaproszenie
            </button>
          </div>
        </form>
      </section>

      {/* SHARED REASON INPUT FOR ROLE/STATUS ACTIONS */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
            <Users className="h-4 w-4 text-sky-600" />
            Zaproszenia e-mail ({filteredInvites.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Szukaj e-mail lub roli..."
                className="rounded-xl border border-slate-300 bg-slate-50 pl-8 pr-3 py-1.5 text-xs font-medium text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as InviteStatus | "all")}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 focus:bg-white focus:border-slate-900 focus:outline-none"
            >
              <option value="all">Wszystkie statusy</option>
              <option value="pending">Oczekujace</option>
              <option value="awaiting_email_verification">Czekaja na weryfikacje</option>
              <option value="ready_to_activate">Gotowe do aktywacji</option>
              <option value="active">Aktywne</option>
              <option value="suspended">Zawieszone</option>
              <option value="revoked">Cofniete</option>
              <option value="expired">Wygasle</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <label htmlFor="access-action-reason" className="text-[11px] font-bold text-slate-700 whitespace-nowrap">
            Powod operacji (dla zmian/cofniec):
          </label>
          <input
            id="access-action-reason"
            type="text"
            maxLength={200}
            value={actionReason}
            onChange={(e) => setActionReason(e.target.value)}
            placeholder="Opcjonalna notatka do audytu..."
            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs font-semibold text-slate-500">
            Ladowanie listy zaproszen...
          </div>
        ) : filteredInvites.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-xs text-slate-500">
            Brak zaproszen spelniajacych kryteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-3">E-mail / Nazwa</th>
                  <th className="py-2 pr-3">Rola</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Powiazany UID</th>
                  <th className="py-2 pr-3">Wygasa</th>
                  <th className="py-2 text-right">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvites.map((inv) => {
                  const badge = INVITE_STATUS_LABELS[inv.status];
                  const canRevoke =
                    inv.status !== "revoked" &&
                    (effectiveActorRole === "OWNER_ADMIN" ||
                      (inv.role !== "OWNER_ADMIN" && inv.role !== "ADMIN"));
                  return (
                    <tr key={inv.inviteId} className="align-top">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{inv.emailNormalized}</div>
                        {inv.displayName && (
                          <div className="text-[11px] text-slate-500">{inv.displayName}</div>
                        )}
                        <div className="text-[11px] text-slate-400">{inv.reason}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800">
                        {ROLE_LABELS_PL[inv.role]}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block rounded-lg border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600">
                        {inv.boundUid ? `${inv.boundUid.slice(0, 12)}...` : "-"}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{formatTs(inv.expiresAt)}</td>
                      <td className="py-2.5 text-right">
                        {canRevoke ? (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleRevokeInvite(inv)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Ban className="h-3 w-3" />
                            Cofnij
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ACTIVE UID-BOUND ROLES */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
          <UserCheck className="h-4 w-4 text-emerald-600" />
          Aktywne role powiazane z UID ({roles.length})
        </h3>
        {roles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-6 text-center text-xs text-slate-500">
            Brak aktywowanych wpisow UID w biezacej sesji serwera.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-3">UID / Konto</th>
                  <th className="py-2 pr-3">Aktualna rola</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Zrodlo</th>
                  <th className="py-2 text-right">Zmiana roli / statusu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roles.map((r) => {
                  const selectedRole = pendingRoleByUid[r.uid] ?? r.role;
                  const canEdit =
                    effectiveActorRole === "OWNER_ADMIN" ||
                    (r.role !== "OWNER_ADMIN" && r.role !== "ADMIN");
                  const isSelf = r.uid === user.uid;
                  return (
                    <tr key={r.uid} className="align-top">
                      <td className="py-2.5 pr-3">
                        <div className="font-mono text-[11px] font-bold text-slate-900">
                          {r.uid}
                          {isSelf ? " (Ty)" : ""}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.emailNormalized ?? "-"}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800">
                        {ROLE_LABELS_PL[r.role]}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                            r.status === "active"
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : r.status === "suspended"
                              ? "border-orange-300 bg-orange-50 text-orange-800"
                              : "border-rose-300 bg-rose-50 text-rose-800"
                          }`}
                        >
                          {r.status === "active"
                            ? "Aktywny"
                            : r.status === "suspended"
                            ? "Zawieszony"
                            : "Cofniety"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-[11px] text-slate-600">{r.source}</td>
                      <td className="py-2.5 text-right">
                        {canEdit ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <select
                              value={selectedRole}
                              onChange={(e) =>
                                setPendingRoleByUid((prev) => ({
                                  ...prev,
                                  [r.uid]: e.target.value as AppRole,
                                }))
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800"
                            >
                              {assignableRoles.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                              {!assignableRoles.includes(r.role) && (
                                <option value={r.role}>{r.role}</option>
                              )}
                            </select>
                            <button
                              type="button"
                              disabled={submitting || selectedRole === r.role}
                              onClick={() => void handleRoleUpdate(r, { nextRole: selectedRole })}
                              className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-600 disabled:opacity-40 cursor-pointer"
                            >
                              Zapisz role
                            </button>
                            {r.status === "active" ? (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleRoleUpdate(r, { nextStatus: "suspended" })}
                                className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-800 hover:bg-orange-100 disabled:opacity-40 cursor-pointer"
                              >
                                <PauseCircle className="h-3 w-3" />
                                Zawies
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleRoleUpdate(r, { nextStatus: "active" })}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                              >
                                <PlayCircle className="h-3 w-3" />
                                Przywroc
                              </button>
                            )}
                            {r.status !== "revoked" && (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleRoleUpdate(r, { nextStatus: "revoked" })}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
                              >
                                <Ban className="h-3 w-3" />
                                Cofnij
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <AlertTriangle className="h-3 w-3" />
                            Wymaga OWNER_ADMIN
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MINIMAL-PII AUDIT LOG */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
          <History className="h-4 w-4 text-slate-700" />
          Dziennik audytu dostepu ({audit.length})
        </h3>
        {audit.length === 0 ? (
          <p className="text-xs text-slate-500">Brak zarejestrowanych zdarzen audytowych.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
            {audit.map((entry) => (
              <div key={entry.auditId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">
                    {AUDIT_ACTION_LABELS[entry.action] ?? entry.action}
                    {entry.targetEmailMasked ? ` - ${entry.targetEmailMasked}` : ""}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Aktor: <span className="font-mono">{entry.actorUid.slice(0, 12)}</span>
                    {entry.nextRole ? ` - Rola: ${entry.nextRole}` : ""} - {entry.reason}
                  </div>
                </div>
                <div className="font-mono text-[11px] text-slate-400">{formatTs(entry.timestamp)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
