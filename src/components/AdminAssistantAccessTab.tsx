"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  CheckCircle2,
  Loader2,
  MailPlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  ArrowRightLeft,
} from "lucide-react";
import { getLegacyAssistantAllowedEmailsForMigration } from "@/lib/adminConfig";

export interface AdminAssistantAccessTabProps {
  user: User;
  onNotice?: (text: string) => void;
}

interface ServerInviteRow {
  inviteId: string;
  email: string;
  role: string;
  status: string;
  boundUid: string | null;
  createdAt: string;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Oczekuje na logowanie Google",
  awaiting_email_verification: "Wymaga weryfikacji e-mail",
  ready_to_activate: "Gotowe do aktywacji",
  active: "Aktywne (powiazane z UID)",
  suspended: "Zawieszone",
  revoked: "Cofniete",
  expired: "Wygasle",
};

/**
 * Unified server-backed Assistant Access panel (delegates 100% to `/api/admin/access/invites`).
 * Eliminates the legacy public `app_settings/assistant_access` PII leak and binds
 * every invited email to Firebase UID only after verified Google sign-in.
 */
export function AdminAssistantAccessTab({ user, onNotice }: AdminAssistantAccessTabProps) {
  const [invites, setInvites] = useState<ServerInviteRow[]>([]);
  const [legacyEmails, setLegacyEmails] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/access/invites?status=all", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        invites?: ServerInviteRow[];
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Brak uprawnien administratora po stronie serwera.");
        setInvites([]);
      } else {
        setInvites(Array.isArray(json.invites) ? json.invites : []);
      }

      const legacy = await getLegacyAssistantAllowedEmailsForMigration();
      setLegacyEmails(legacy);
    } catch {
      setError("Nie udalo sie pobrac listy zaproszen z serwera.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadInvites();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadInvites]);

  const handleAddInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError("Podaj poprawny adres e-mail konta Google.");
      return;
    }

    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/access/invites", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleaned,
          role: "ASSISTANT_USER",
          reason: "Zaproszenie do modulu Asystenci AI z panelu administratora.",
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Nie udalo sie zapisac zaproszenia.");
        return;
      }
      setNewEmail("");
      const msg = `Dodano zaproszenie RBAC dla ${cleaned} (rola: ASSISTANT_USER).`;
      setStatusMsg(msg);
      onNotice?.(msg);
      await loadInvites();
    } catch {
      setError("Blad sieci podczas zapisywania zaproszenia.");
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (invite: ServerInviteRow) => {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(
        `/api/admin/access/invites?inviteId=${encodeURIComponent(
          invite.inviteId
        )}&reason=${encodeURIComponent("Cofniecie dostepu do Asystentow AI w panelu admina.")}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Nie udalo sie cofnac zaproszenia.");
        return;
      }
      const msg = `Cofnieto dostep dla ${invite.email}.`;
      setStatusMsg(msg);
      onNotice?.(msg);
      await loadInvites();
    } catch {
      setError("Blad sieci podczas cofania dostepu.");
    } finally {
      setSaving(false);
    }
  };

  const handleMigrateLegacy = async () => {
    if (legacyEmails.length === 0) return;
    setMigrating(true);
    setError(null);
    setStatusMsg(null);
    try {
      const token = await user.getIdToken();
      let migrated = 0;
      for (const email of legacyEmails) {
        const res = await fetch("/api/admin/access/invites", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            role: "ASSISTANT_USER",
            reason: "Jednorazowa migracja z wycofanego dokumentu app_settings/assistant_access.",
          }),
        });
        if (res.ok) migrated++;
      }
      const msg = `Zmigrowano ${migrated} z ${legacyEmails.length} adresow do centralnego systemu RBAC.`;
      setStatusMsg(msg);
      onNotice?.(msg);
      await loadInvites();
    } catch {
      setError("Nie udalo sie zakonczyc migracji adresow.");
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#20252B]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Centralny RBAC - Dostep do /asystenci-ai</span>
            </div>
            <h3 className="text-lg font-extrabold text-[#20252B]">
              Zaproszenia e-mail powiazane z kontem Google (UID)
            </h3>
            <p className="max-w-2xl text-xs leading-relaxed text-[#4E5866]">
              Wszystkie zaproszenia sa weryfikowane wylacznie po stronie serwera. Po pierwszym
              logowaniu Google ze zweryfikowanym adresem e-mail system automatycznie wiaze
              uprawnienie z identyfikatorem Firebase UID. Publiczny dokument{" "}
              <code className="font-mono text-[#20252B]">app_settings/assistant_access</code>{" "}
              zostal wycofany ze wzgledow bezpieczenstwa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadInvites()}
            disabled={loading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Odswiez</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleAddInvite(e)} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="uzytkownik@firma.pl"
            aria-label="Adres e-mail nowego uzytkownika Asystentow AI"
            className="min-h-[42px] flex-1 rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] placeholder:text-[#6B7482] focus:border-[#A94D0E] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#A94D0E] cursor-pointer disabled:opacity-55 whitespace-nowrap"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <MailPlus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Zapros do /asystenci-ai</span>
          </button>
        </form>

        {legacyEmails.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A94D0E]/30 bg-[#FDF5EC] px-4 py-3 text-xs text-[#7F3609]">
            <span>
              Wykryto <strong>{legacyEmails.length}</strong> adres(y) w wycofanym dokumencie{" "}
              <code className="font-mono">app_settings/assistant_access</code>. Mozesz przeniesc je
              jednym kliknieciem do centralnego RBAC.
            </span>
            <button
              type="button"
              onClick={() => void handleMigrateLegacy()}
              disabled={migrating}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#20252B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#A94D0E] cursor-pointer disabled:opacity-50"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{migrating ? "Migrowanie..." : "Zmigruj do RBAC"}</span>
            </button>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] px-3.5 py-2.5 text-xs font-semibold text-[#9A2C22]"
          >
            {error}
          </p>
        )}
        {statusMsg && (
          <p
            role="status"
            className="mt-3 flex items-center gap-2 rounded-xl border border-[#1F4E4A]/25 bg-[#DCE8E6] px-3.5 py-2.5 text-xs font-semibold text-[#1F4E4A]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMsg}</span>
          </p>
        )}

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
              Zaproszenia serwerowe ({invites.length})
            </span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-6 text-xs text-[#4E5866]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Wczytywanie zaproszen RBAC...</span>
            </div>
          ) : invites.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#20252B]/18 bg-[#FAF8F4] px-4 py-6 text-center text-xs text-[#4E5866]">
              Brak zaproszen e-mail. Administratorzy z uprawnieniami serwerowymi maja dostep
              automatycznie.
            </div>
          ) : (
            <ul className="divide-y divide-[#20252B]/10 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4]">
              {invites.map((inv) => (
                <li
                  key={inv.inviteId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-bold text-[#20252B]">
                      {inv.email}
                    </p>
                    <p className="text-[11px] text-[#4E5866]">
                      Rola: <strong>{inv.role}</strong> · Status:{" "}
                      <strong>{STATUS_LABELS[inv.status] ?? inv.status}</strong>
                    </p>
                  </div>
                  {inv.status !== "revoked" && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRevoke(inv)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#9A2C22]/25 bg-white px-2.5 py-1 text-[11px] font-bold text-[#9A2C22] hover:bg-[#FBEAE8] cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cofnij dostep</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
