"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  CheckCircle2,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import {
  getAssistantAllowedEmails,
  saveAssistantAllowedEmails,
} from "@/lib/adminConfig";

export interface AdminAssistantAccessTabProps {
  user: User;
  onNotice?: (msg: string) => void;
}

export function AdminAssistantAccessTab({ user, onNotice }: AdminAssistantAccessTabProps) {
  const [emails, setEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  const notify = useCallback(
    (msg: string) => {
      setLocalNotice(msg);
      onNotice?.(msg);
      window.setTimeout(() => {
        setLocalNotice((curr) => (curr === msg ? null : curr));
      }, 4000);
    },
    [onNotice]
  );

  const loadEmails = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await getAssistantAllowedEmails();
      setEmails(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Nie udalo sie pobrac listy uprawnionych adresow e-mail."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmails();
  }, [loadEmails]);

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg("Podaj poprawny adres e-mail Google (np. uzytkownik@gmail.com).");
      return;
    }
    if (emails.includes(cleaned)) {
      setErrorMsg("Ten adres e-mail ma juz przyznany dostep.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const next = await saveAssistantAllowedEmails(
        [...emails, cleaned],
        user.email || user.uid
      );
      setEmails(next);
      setNewEmail("");
      notify(`Przyznano dostep do Asystentow AI dla: ${cleaned}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Nie udalo sie zapisac dostepu w Firestore."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEmail = async (target: string) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const next = await saveAssistantAllowedEmails(
        emails.filter((item) => item !== target),
        user.email || user.uid
      );
      setEmails(next);
      notify(`Odebrano dostep dla: ${target}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Nie udalo sie usunac adresu z listy."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-950">
              Asystenci AI - Dostep uzytkownikow (po adresie Gmail)
            </h2>
            <p className="text-xs text-slate-600">
              Wpisz adres Gmail uzytkownika. Po zalogowaniu przez Google na /asystenci-ai dostep aktywuje sie automatycznie (bez UID).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadEmails()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Odswiez
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {localNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{localNotice}</span>
        </div>
      )}

      {/* Simple 1-field Gmail form */}
      <form
        onSubmit={handleAddEmail}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <label className="mb-2 block text-xs font-bold text-slate-700">
          Przyznaj dostep (adres e-mail Google / Gmail)
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="np. uzytkownik@gmail.com"
              required
              className="w-full rounded-xl border border-slate-300 bg-slate-50/75 py-2.5 pl-9 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-amber-600 disabled:opacity-60"
          >
            <Plus className="h-4 w-4 text-amber-400" />
            <span>{saving ? "Zapisuje..." : "Przyznaj dostep"}</span>
          </button>
        </div>
      </form>

      {/* Granted emails list */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-950">
            Uprawnione konta Google ({emails.length})
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            <ShieldCheck className="h-3 w-3" />
            Wlasciciel ma dostep automatycznie
          </span>
        </div>

        {loading ? (
          <p className="py-6 text-center text-xs text-slate-500">Ladowanie listy...</p>
        ) : emails.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            Brak dodanych uzytkownikow. Wpisz adres Gmail powyzej, aby przyznac dostep do Asystentow AI.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {emails.map((email) => (
              <div
                key={email}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-900">{email}</div>
                    <div className="text-[11px] font-semibold text-emerald-700">
                      Dostep aktywny - Asystenci AI
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleRemoveEmail(email)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Odbierz dostep
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
