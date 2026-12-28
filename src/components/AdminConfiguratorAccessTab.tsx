"use client";

import React, { useMemo, useState } from "react";
import {
  Copy,
  Lock,
  LockOpen,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  CloudCompanySummary,
  NORVIL_CONFIGURATOR_DOC_ID,
  PrivateConfiguratorRule,
  savePrivateConfigurator,
  updateConfiguratorAllowedEmails,
} from "@/lib/adminConfig";

export interface KnownAccountSummary {
  email: string;
  label?: string;
  source: "company" | "invite" | "configurator";
}

interface AdminConfiguratorAccessTabProps {
  configs: PrivateConfiguratorRule[];
  companies?: CloudCompanySummary[];
  knownAccounts?: KnownAccountSummary[];
  lockedGlobally: boolean;
  initialSelectedConfigId?: string | null;
  onToggleGlobalLock: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function AdminConfiguratorAccessTab({
  configs,
  companies = [],
  knownAccounts = [],
  lockedGlobally,
  initialSelectedConfigId,
  onToggleGlobalLock,
  onRefresh,
  onToast,
}: AdminConfiguratorAccessTabProps) {
  // Always ensure NORVIL appears as an assignable target even before its first Firestore save
  const effectiveConfigs = useMemo(() => {
    const hasNorvil = configs.some(
      (c) => c.id === NORVIL_CONFIGURATOR_DOC_ID || c.engine === "norvil"
    );
    if (hasNorvil) return configs;
    const virtualNorvil: PrivateConfiguratorRule = {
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
      notes: "Zamkniety konfigurator NORVIL (edycja cennika wylacznie dla Admina).",
      createdAt: "",
      updatedAt: "",
    };
    return [virtualNorvil, ...configs];
  }, [configs]);

  const [selectedCfgId, setSelectedCfgId] = useState<string>(
    initialSelectedConfigId || effectiveConfigs[0]?.id || NORVIL_CONFIGURATOR_DOC_ID
  );
  const [bulkEmailsInput, setBulkEmailsInput] = useState("");
  const [searchEmail, setSearchEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedCfg =
    effectiveConfigs.find((c) => c.id === selectedCfgId) || effectiveConfigs[0] || null;

  // Unified directory of ALL known accounts in the system (configurators + cloud companies + invites)
  const allSystemAccounts = useMemo(() => {
    const map = new Map<string, { email: string; label: string; assigned: PrivateConfiguratorRule[] }>();
    const ensure = (rawEmail: string, label?: string) => {
      const email = rawEmail.trim().toLowerCase();
      if (!email || !email.includes("@")) return null;
      const existing = map.get(email);
      if (existing) {
        if (!existing.label && label) existing.label = label;
        return existing;
      }
      const created = { email, label: label || "", assigned: [] as PrivateConfiguratorRule[] };
      map.set(email, created);
      return created;
    };

    for (const cfg of effectiveConfigs) {
      for (const rawEmail of cfg.allowedEmails) {
        const entry = ensure(rawEmail);
        if (entry && !entry.assigned.some((a) => a.id === cfg.id)) {
          entry.assigned.push(cfg);
        }
      }
    }
    for (const comp of companies) {
      if (comp.contactEmail) {
        ensure(comp.contactEmail, comp.companyName);
      }
    }
    for (const acc of knownAccounts) {
      ensure(acc.email, acc.label);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.assigned.length !== a.assigned.length) return b.assigned.length - a.assigned.length;
      return a.email.localeCompare(b.email);
    });
  }, [effectiveConfigs, companies, knownAccounts]);

  const advisorMatrix = useMemo(() => {
    const query = searchEmail.trim().toLowerCase();
    return allSystemAccounts.filter((acc) =>
      !query
        ? true
        : acc.email.includes(query) || acc.label.toLowerCase().includes(query)
    );
  }, [allSystemAccounts, searchEmail]);

  const quickConnectAccounts = useMemo(() => {
    if (!selectedCfg) return [];
    const assignedSet = new Set(selectedCfg.allowedEmails.map((e) => e.trim().toLowerCase()));
    return allSystemAccounts.filter((acc) => !assignedSet.has(acc.email));
  }, [allSystemAccounts, selectedCfg]);

  const persistEmailsForConfig = async (cfg: PrivateConfiguratorRule, nextEmails: string[]) => {
    setBusy(true);
    try {
      const existsInDb = configs.some((c) => c.id === cfg.id);
      if (!existsInDb && cfg.id === NORVIL_CONFIGURATOR_DOC_ID) {
        await savePrivateConfigurator({
          id: NORVIL_CONFIGURATOR_DOC_ID,
          slug: NORVIL_CONFIGURATOR_DOC_ID,
          title: "NORVIL Domy Modulowe",
          clientCompany: "NORVIL DOMY MODULOWE",
          engine: "norvil",
          category: "domy",
          moduleScope: "all",
          allowedEmails: nextEmails,
          active: true,
          notes: "Zamkniety konfigurator NORVIL. Edycja cennika wylacznie dla Administratora.",
        });
      } else {
        await updateConfiguratorAllowedEmails(cfg.id, nextEmails);
      }
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Nie udalo sie zapisac uprawnien.");
    } finally {
      setBusy(false);
    }
  };

  const handleGrantBulkAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCfg) return;
    const parsed = bulkEmailsInput
      .split(/[\n,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes("@") && s.includes("."));
    if (parsed.length === 0) {
      onToast("Wpisz co najmniej jeden poprawny adres e-mail Google.");
      return;
    }
    const merged = Array.from(new Set([...selectedCfg.allowedEmails, ...parsed]));
    await persistEmailsForConfig(selectedCfg, merged);
    setBulkEmailsInput("");
    onToast(
      `Nadano dostep (${parsed.length} kont) do "${selectedCfg.title}". Doradcy nie moga zmieniac cen.`
    );
  };

  const handleRevokeEmail = async (cfg: PrivateConfiguratorRule, emailToRemove: string) => {
    const next = cfg.allowedEmails.filter(
      (e) => e.trim().toLowerCase() !== emailToRemove.trim().toLowerCase()
    );
    await persistEmailsForConfig(cfg, next);
    onToast(`Odebrano dostep dla ${emailToRemove} w "${cfg.title}".`);
  };

  const handleGrantSingleToConfig = async (email: string, targetCfgId: string) => {
    const targetCfg = effectiveConfigs.find((c) => c.id === targetCfgId);
    if (!targetCfg) return;
    const merged = Array.from(
      new Set([...targetCfg.allowedEmails, email.trim().toLowerCase()])
    );
    await persistEmailsForConfig(targetCfg, merged);
    onToast(`Przypisano ${email} do "${targetCfg.title}" (Multidostep).`);
  };

  return (
    <div className="space-y-6">
      {/* SECURITY & GLOBAL PADLOCK HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#20252B]/12 bg-white p-5 shadow-xs">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Przypisany dostep i Multidostep B2B</span>
          </div>
          <h2 className="text-lg font-extrabold text-[#20252B]">
            Zarzadzanie dostepem doradcow (Google / Gmail)
          </h2>
          <p className="text-xs text-[#4E5866]">
            Jeden adres Gmail moze miec dostep do jednego lub wielu konfiguratorow naraz. Doradcy
            moga tylko klikac odpowiedzi i generowac PDF - bez prawa zmiany cennika.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleGlobalLock}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
            lockedGlobally
              ? "bg-[#20252B] text-white hover:bg-[#313840]"
              : "border border-[#9A2C22]/30 bg-[#FBEAE8] text-[#9A2C22]"
          }`}
        >
          {lockedGlobally ? (
            <>
              <Lock className="h-3.5 w-3.5 text-[#E98636]" />
              <span>Zamek /konfiguratory: ZAMKNIETY</span>
            </>
          ) : (
            <>
              <LockOpen className="h-3.5 w-3.5" />
              <span>Zamek /konfiguratory: OTWARTY</span>
            </>
          )}
        </button>
      </div>

      {/* SECTION 1: GRANT MULTI-ACCESS PER CONFIGURATOR */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-xs space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
            1. Wybierz konfigurator ({effectiveConfigs.length})
          </div>
          <div className="space-y-2">
            {effectiveConfigs.map((cfg) => {
              const active = selectedCfg?.id === cfg.id;
              return (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => setSelectedCfgId(cfg.id)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? "border-[#E98636] bg-[#FDF3E8]"
                      : "border-[#20252B]/10 bg-[#FAF8F4] hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#20252B]">{cfg.title}</span>
                    <span className="rounded-full bg-white border border-[#20252B]/10 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#1F4E4A] tabular-nums">
                      {cfg.allowedEmails.length} kont
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#5A626C]">
                    {cfg.clientCompany || "B2B"} · /konfiguratory?private={cfg.slug}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Configurator Multi-Access Editor */}
        {selectedCfg && (
          <div className="lg:col-span-7 rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                  2. Przypisane konta Google dla:
                </div>
                <h3 className="text-base font-extrabold text-[#20252B]">{selectedCfg.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/konfiguratory?private=${
                    selectedCfg.id === NORVIL_CONFIGURATOR_DOC_ID ? "norvil" : selectedCfg.slug
                  }`;
                  void navigator.clipboard?.writeText(url);
                  onToast(`Skopiowano link dostepu: ${url}`);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-[#A94D0E]" />
                <span>Kopiuj link dla doradcow</span>
              </button>
            </div>

            {/* 1-CLICK PICKER OF KNOWN ACCOUNTS IN THE SYSTEM */}
            {quickConnectAccounts.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-[#1F4E4A]/20 bg-[#EDF4F2]/70 p-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                  Znane konta w systemie - kliknij, aby od razu podlaczyc ({quickConnectAccounts.length}):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickConnectAccounts.slice(0, 18).map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleGrantSingleToConfig(acc.email, selectedCfg.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#1F4E4A]/25 bg-white px-3 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] hover:bg-[#FDF3E8] disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="h-3 w-3 text-[#A94D0E]" />
                      <span>{acc.email}</span>
                      {acc.label && (
                        <span className="text-[10px] font-semibold text-[#5A626C]">
                          ({acc.label.slice(0, 20)})
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleGrantBulkAccess(e)} className="space-y-2.5">
              <label className="block">
                <span className="text-xs font-bold text-[#20252B]">
                  Dodaj jeden lub wiele adresow Gmail naraz (oddzielone przecinkiem lub nowa linia):
                </span>
                <textarea
                  rows={3}
                  value={bulkEmailsInput}
                  onChange={(e) => setBulkEmailsInput(e.target.value)}
                  placeholder={"norvil.ndm.pl@gmail.com\ndoradca1@gmail.com, handlowiec2@gmail.com"}
                  className="mt-1.5 w-full rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] p-3 text-xs font-medium text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#20252B] px-5 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#E98636]" />
                <span>{busy ? "Zapisywanie..." : "Nadaj multidostep"}</span>
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-[#20252B]/8">
              <div className="text-xs font-extrabold text-[#5A626C]">
                Aktywne konta z dostepem ({selectedCfg.allowedEmails.length}):
              </div>
              {selectedCfg.allowedEmails.length === 0 ? (
                <p className="text-xs text-[#5A626C]">
                  Brak przypisanych adresow e-mail - tylko Administrator ma podglad.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedCfg.allowedEmails.map((email) => (
                    <div
                      key={email}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3.5 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" />
                        <span className="truncate font-bold text-[#20252B]">{email}</span>
                        <span className="hidden sm:inline rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-semibold text-[#5A626C]">
                          Doradca (tylko wyceny / PDF)
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRevokeEmail(selectedCfg, email)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#9A2C22]/25 bg-[#FBEAE8] px-2.5 py-1 text-[11px] font-bold text-[#9A2C22] hover:bg-[#F5D6D2] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Odbierz</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: ADVISOR MULTI-ACCESS MATRIX (WHO HAS ACCESS TO WHAT) */}
      <div className="rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              <Users className="h-3.5 w-3.5" />
              <span>Macierz Multidostepu ({advisorMatrix.length} kont)</span>
            </div>
            <h3 className="text-base font-extrabold text-[#20252B]">
              Przeglad kont Google i przypisanych konfiguratorow
            </h3>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A838E]" />
            <input
              type="text"
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              placeholder="Szukaj / sprawdz adres Gmail..."
              className="w-full rounded-full border border-[#D8D1C6] bg-[#FAF8F4] pl-8 pr-3 py-1.5 text-xs focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {advisorMatrix.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#D8D1C6] bg-[#FAF8F4] p-5 text-center text-xs text-[#5A626C]">
            Brak pasujacych adresow e-mail.
          </p>
        ) : (
          <div className="divide-y divide-[#ECE7DF] rounded-2xl border border-[#20252B]/10 overflow-hidden">
            {advisorMatrix.map((acc) => {
              const unassigned = effectiveConfigs.filter(
                (c) => !acc.assigned.some((a) => a.id === c.id)
              );
              return (
                <div
                  key={acc.email}
                  className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#20252B]">{acc.email}</span>
                      {acc.label && (
                        <span className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-semibold text-[#5A626C]">
                          {acc.label}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {acc.assigned.length === 0 ? (
                        <span className="text-[11px] text-[#7A838E]">
                          Brak podlaczonych konfiguratorow - wybierz po prawej, aby podlaczyc.
                        </span>
                      ) : (
                        acc.assigned.map((cfg) => (
                          <span
                            key={cfg.id}
                            className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/25 bg-[#EDF4F2] pl-2.5 pr-1.5 py-0.5 text-[11px] font-bold text-[#1F4E4A]"
                          >
                            <span>{cfg.title}</span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRevokeEmail(cfg, acc.email)}
                              title={`Odbierz dostep do ${cfg.title}`}
                              className="rounded-full p-0.5 hover:bg-[#FBEAE8] hover:text-[#9A2C22] cursor-pointer"
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {unassigned.length > 0 && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const targetId = e.target.value;
                          if (!targetId) return;
                          void handleGrantSingleToConfig(acc.email, targetId);
                          e.target.value = "";
                        }}
                        className="rounded-full border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-1 text-[11px] font-bold text-[#20252B]"
                      >
                        <option value="">+ Podlacz konfigurator...</option>
                        {unassigned.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.title}
                          </option>
                        ))}
                      </select>
                      <Plus className="h-3.5 w-3.5 text-[#A94D0E]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
