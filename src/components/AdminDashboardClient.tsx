"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  Lock,
  LogIn,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
} from "lucide-react";
import { signInWithGoogle, subscribeAuthState } from "@/lib/firebase";
import {
  CloudCompanySummary,
  deletePrivateConfigurator,
  isAdminEmail,
  listCloudCompaniesForAdmin,
  listPrivateConfigurators,
  PrivateConfiguratorRule,
  savePrivateConfigurator,
} from "@/lib/adminConfig";

const INPUT_CLS =
  "w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20";
const LABEL_CLS = "mb-1.5 block text-xs font-bold tracking-tight text-slate-700";

const FIRESTORE_ADMIN_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null && request.auth.token.email == "warszawa.vork@gmail.com";
    }
    match /companies/{userId} {
      allow read, write: if isAdmin() || (request.auth != null && request.auth.uid == userId);
    }
    match /private_configurators/{cfgId} {
      allow read: if isAdmin() || (request.auth != null && request.auth.token.email in resource.data.allowedEmails);
      allow write: if isAdmin();
    }
  }
}`;

export function AdminDashboardClient() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rulesCopied, setRulesCopied] = useState(false);

  const [configs, setConfigs] = useState<PrivateConfiguratorRule[]>([]);
  const [companies, setCompanies] = useState<CloudCompanySummary[]>([]);

  // New private configurator form
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [emailsInput, setEmailsInput] = useState("");
  const [notes, setNotes] = useState("");

  const isAdmin = isAdminEmail(user?.email);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (!active) return;
      setUser(u);
      setAuthReady(true);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  const loadAll = async () => {
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const [cfgs, comps] = await Promise.all([
        listPrivateConfigurators(),
        listCloudCompaniesForAdmin(),
      ]);
      setConfigs(cfgs);
      setCompanies(comps);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} — upewnij się, że wkleiłeś poniższe Reguły Admina w Firebase Firestore → Rules.`
          : "Brak uprawnień Firestore — zaktualizuj reguły w Firebase Console."
      );
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadAll();
    }
  }, [isAdmin]);

  const handleCreateConfigurator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) return;
    setErrorMsg(null);
    try {
      const allowedEmails = emailsInput
        .split(/[\s,;]+/)
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean);
      await savePrivateConfigurator({
        id: slug.trim().toLowerCase(),
        slug: slug.trim().toLowerCase(),
        title: title.trim(),
        clientCompany: clientCompany.trim(),
        allowedEmails,
        active: true,
        notes: notes.trim(),
        updatedAt: new Date().toISOString(),
      });
      setSlug("");
      setTitle("");
      setClientCompany("");
      setEmailsInput("");
      setNotes("");
      setNotice("Zapisano zamknięty konfigurator w chmurze!");
      window.setTimeout(() => setNotice(null), 2600);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd zapisu konfiguratora.");
    }
  };

  const handleToggleActive = async (cfg: PrivateConfiguratorRule) => {
    try {
      await savePrivateConfigurator({ ...cfg, active: !cfg.active });
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd zmiany statusu.");
    }
  };

  const handleDeleteCfg = async (id: string) => {
    if (!window.confirm("Usunąć ten zamknięty konfigurator?")) return;
    try {
      await deletePrivateConfigurator(id);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd usuwania.");
    }
  };

  if (!authReady) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center text-sm font-semibold text-slate-500">
        Sprawdzam uprawnienia administratora...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-950 text-amber-400">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-950">
            Panel Administratora CalcuPDF
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {user
              ? `Zalogowano jako ${user.email}, ale to konto nie ma uprawnień administratora.`
              : "Ta strefa jest dostępna wyłącznie po zalogowaniu na główne konto Google Administratora."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-600 transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4 text-amber-400" />
              Zaloguj się jako Administrator (Google)
            </button>
            <Link
              href="/"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Wróć na Start
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 p-5 text-white shadow-md">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-400" />
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Panel Administratora CalcuPDF
              </h1>
            </div>
            <p className="text-xs text-slate-300">
              Zalogowany Admin: <strong className="text-amber-300">{user.email}</strong> · Zarządzanie zamkniętymi konfiguratorami i firmami w chmurze
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loadingData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
          Odśwież bazę
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <Check className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* SECTION 1: PRIVATE CONFIGURATORS ACCESS MANAGER */}
      <section className="rounded-2xl border border-slate-200/90 border-l-4 border-l-indigo-600 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-950 flex items-center gap-2">
              <Sliders className="h-5 w-5 text-indigo-600" />
              Zamknięte Konfiguratory dla Firm ({configs.length})
            </h2>
            <p className="text-xs text-slate-500">
              Przypisz dostęp do prywatnego konfiguratora wyłącznie wybranym kontom Google klientów.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateConfigurator} className="rounded-xl border border-indigo-200/70 bg-indigo-50/35 p-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-950">
            + Dodaj nowy zamknięty konfigurator
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>Nazwa konfiguratora</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="np. Konfigurator Domów Norvil"
                className={INPUT_CLS}
                required
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Unikalny identyfikator (slug)</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="np. norvil-domy"
                className={`${INPUT_CLS} font-mono`}
                required
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Nazwa firmy klienta</label>
              <input
                type="text"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="np. Norvil Polska"
                className={INPUT_CLS}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <label className={LABEL_CLS}>Uprawnione e-maile Google (po przecinku)</label>
              <input
                type="text"
                value={emailsInput}
                onChange={(e) => setEmailsInput(e.target.value)}
                placeholder="np. norvil.ndm.pl@gmail.com, handlowiec@firma.pl"
                className={INPUT_CLS}
                required
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Notatka / link / opis</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="np. Abonament miesięczny, cennik 2026"
                className={INPUT_CLS}
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-[42px] items-center gap-1.5 rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Dodaj dostęp
            </button>
          </div>
        </form>

        {configs.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {configs.map((cfg) => (
              <div
                key={cfg.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-slate-950">{cfg.title}</div>
                    <div className="text-xs font-semibold text-indigo-700">
                      {cfg.clientCompany || "Klient B2B"} · <code className="font-mono">/konfiguratory?private={cfg.slug}</code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCfg(cfg.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {cfg.allowedEmails.map((em) => (
                    <span
                      key={em}
                      className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                    >
                      {em}
                    </span>
                  ))}
                </div>
                {cfg.notes && <p className="text-xs text-slate-500">{cfg.notes}</p>}
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(cfg)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      cfg.active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {cfg.active ? "● Aktywny" : "○ Zablokowany"}
                  </button>
                  <span className="text-[10.5px] text-slate-400 tabular-nums">
                    {cfg.updatedAt ? cfg.updatedAt.slice(0, 10) : ""}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 2: REGISTERED COMPANIES IN CLOUD */}
      <section className="rounded-2xl border border-slate-200/90 border-l-4 border-l-emerald-600 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-950 flex items-center gap-2">
          <Building2 className="h-5 w-5 text-emerald-600" />
          Firmy zsynchronizowane w chmurze ({companies.length})
        </h2>
        {companies.length === 0 ? (
          <p className="text-xs text-slate-500">
            Brak zsynchronizowanych firm lub wymagana aktualizacja reguł Firestore (poniżej).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2 pr-3">Firma</th>
                  <th className="py-2 pr-3">NIP</th>
                  <th className="py-2 pr-3">Pracownicy</th>
                  <th className="py-2 pr-3">Katalog</th>
                  <th className="py-2 pr-3">Rozmiar</th>
                  <th className="py-2">Ostatni zapis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map((c) => (
                  <tr key={c.uid}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{c.companyName}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600">{c.companyNip}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{c.employeesCount}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{c.catalogCount} poz.</td>
                    <td className="py-2.5 pr-3 tabular-nums">
                      {Math.max(1, Math.round(c.approxBytes / 1024))} KB
                    </td>
                    <td className="py-2.5 text-slate-500 tabular-nums">
                      {c.updatedAt ? c.updatedAt.slice(0, 16).replace("T", " ") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* SECTION 3: FIRESTORE ADMIN RULES HELPER */}
      <section className="rounded-2xl border border-amber-200/90 border-l-4 border-l-amber-500 bg-amber-50/35 p-5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-950">
            Reguły bezpieczeństwa Firebase Firestore dla Administratora
          </h3>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(FIRESTORE_ADMIN_RULES);
              setRulesCopied(true);
              window.setTimeout(() => setRulesCopied(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 cursor-pointer"
          >
            {rulesCopied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {rulesCopied ? "Skopiowano!" : "Kopiuj reguły Firestore"}
          </button>
        </div>
        <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3.5 text-[11px] text-amber-200">
          <code>{FIRESTORE_ADMIN_RULES}</code>
        </pre>
      </section>
    </div>
  );
}
