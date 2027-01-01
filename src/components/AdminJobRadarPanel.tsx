"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Briefcase,
  Check,
  Clock,
  ExternalLink,
  FileUp,
  Globe,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { readFullBookFileInBrowser } from "@/lib/clientDocumentReader";
import {
  DEFAULT_JOB_RADAR_PROFILE,
  extractProfileSignalsFromText,
  type JobCurrency,
  type JobDeliveryMode,
  type JobOfferStatus,
  type JobRadarOffer,
  type JobRadarProfile,
  type JobWorkMode,
} from "@/lib/jobRadarEngine";

const STORAGE_KEY_PROFILE = "calcupdf_admin_job_radar_profile_v1";
const STORAGE_KEY_OFFERS = "calcupdf_admin_job_radar_offers_v1";
const AUTO_SCAN_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

interface AdminJobRadarPanelProps {
  getAuthToken: () => Promise<string | null>;
}

function parseList(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function AdminJobRadarPanel({ getAuthToken }: AdminJobRadarPanelProps) {
  const [profile, setProfile] = useState<JobRadarProfile>(DEFAULT_JOB_RADAR_PROFILE);
  const [rolesInput, setRolesInput] = useState(DEFAULT_JOB_RADAR_PROFILE.targetRoles.join(", "));
  const [skillsInput, setSkillsInput] = useState(DEFAULT_JOB_RADAR_PROFILE.skills.join(", "));
  const [requiredInput, setRequiredInput] = useState("");
  const [excludedInput, setExcludedInput] = useState(
    DEFAULT_JOB_RADAR_PROFILE.excludedKeywords.join(", ")
  );
  const [offers, setOffers] = useState<JobRadarOffer[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | JobOfferStatus>("all");
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [lastScanAt, setLastScanAt] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate saved profile & offers locally
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const rawP = localStorage.getItem(STORAGE_KEY_PROFILE);
        if (rawP) {
          const parsed = JSON.parse(rawP) as Partial<JobRadarProfile>;
          const merged: JobRadarProfile = { ...DEFAULT_JOB_RADAR_PROFILE, ...parsed };
          setProfile(merged);
          setRolesInput(merged.targetRoles.join(", "));
          setSkillsInput(merged.skills.join(", "));
          setRequiredInput((merged.requiredKeywords ?? []).join(", "));
          setExcludedInput(merged.excludedKeywords.join(", "));
        }
        const rawO = localStorage.getItem(STORAGE_KEY_OFFERS);
        if (rawO) {
          const parsedO = JSON.parse(rawO) as JobRadarOffer[];
          if (Array.isArray(parsedO)) setOffers(parsedO);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const persistProfile = useCallback((next: JobRadarProfile) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setProfile(stamped);
    try {
      localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(stamped));
    } catch {
      /* ignore */
    }
    return stamped;
  }, []);

  const persistOffers = useCallback((next: JobRadarOffer[]) => {
    const trimmed = next.slice(0, 120);
    setOffers(trimmed);
    try {
      localStorage.setItem(STORAGE_KEY_OFFERS, JSON.stringify(trimmed));
    } catch {
      /* ignore */
    }
  }, []);

  const handleUploadCvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCv(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await readFullBookFileInBrowser(file);
      if (!res.ok) {
        setErrorMsg(res.error || "Nie udało się odczytać pliku CV / LinkedIn PDF.");
        return;
      }
      const text = res.pages.map((p) => p.text).join("\n").trim();
      if (!text) {
        setErrorMsg("Nie udało się odczytać tekstu z pliku CV / LinkedIn PDF.");
        return;
      }
      const { detectedSkills, suggestedRoles } = extractProfileSignalsFromText(text);
      const mergedSkills = Array.from(new Set([...parseList(skillsInput), ...detectedSkills]));
      const mergedRoles =
        suggestedRoles.length > 0
          ? Array.from(new Set([...suggestedRoles, ...parseList(rolesInput)])).slice(0, 8)
          : parseList(rolesInput);

      setSkillsInput(mergedSkills.join(", "));
      setRolesInput(mergedRoles.join(", "));
      persistProfile({
        ...profile,
        cvText: text.slice(0, 15000),
        skills: mergedSkills,
        targetRoles: mergedRoles,
      });
      setNotice(
        `Wczytano „${file.name}" (${text.length} znaków). Wykryto ${detectedSkills.length} umiejętności i ${suggestedRoles.length} ról.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd odczytu pliku.");
    } finally {
      setUploadingCv(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRunScan = useCallback(
    async (silent = false) => {
      if (scanning) return;
      setScanning(true);
      if (!silent) {
        setErrorMsg(null);
        setNotice(null);
      }

      const activeProfile = persistProfile({
        ...profile,
        targetRoles: parseList(rolesInput),
        skills: parseList(skillsInput),
        requiredKeywords: parseList(requiredInput),
        excludedKeywords: parseList(excludedInput),
      });

      try {
        const token = await getAuthToken();
        if (!token) {
          setErrorMsg("Brak aktywnej sesji administratora. Zaloguj się ponownie.");
          return;
        }
        const res = await fetch("/api/admin/job-radar/scan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            profile: activeProfile,
            seenIds: offers.map((o) => o.id),
            sendTelegram: activeProfile.telegramEnabled,
            maxResults: 15,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          scannedCount?: number;
          newOffers?: JobRadarOffer[];
          telegramSentCount?: number;
          telegramWarning?: string | null;
          scannedAt?: string;
        };
        if (!res.ok || !data.ok) {
          setErrorMsg(data.error || "Skanowanie ofert nie powiodło się.");
          return;
        }
        const incoming = Array.isArray(data.newOffers) ? data.newOffers : [];
        if (incoming.length > 0) {
          persistOffers([...incoming, ...offers]);
        }
        setLastScanAt(data.scannedAt || new Date().toISOString());
        const tgNote =
          (data.telegramSentCount ?? 0) > 0
            ? ` Wysłano ${data.telegramSentCount} nowych ofert na Telegram.`
            : data.telegramWarning
              ? ` (${data.telegramWarning})`
              : "";
        setNotice(
          `Przeskanowano ${data.scannedCount ?? 0} ofert (Remotive, Arbeitnow, RemoteOK). Nowe dopasowania: ${incoming.length}.${tgNote}`
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Błąd połączenia ze skanerem.");
      } finally {
        setScanning(false);
      }
    },
    [excludedInput, getAuthToken, offers, persistOffers, persistProfile, profile, rolesInput, scanning, skillsInput]
  );

  // Automatic 30-minute background scan while Admin Panel is open
  useEffect(() => {
    if (!profile.autoScanEnabled) return;
    const id = window.setInterval(() => {
      void handleRunScan(true);
    }, AUTO_SCAN_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [profile.autoScanEnabled, handleRunScan]);

  const handleSendDigestNow = async () => {
    if (sendingDigest) return;
    setSendingDigest(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setErrorMsg("Brak aktywnej sesji administratora.");
        return;
      }
      const res = await fetch("/api/admin/job-radar/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          profile,
          sendAsDigest: true,
          digestOffers: offers.filter((o) => o.status !== "dismissed").slice(0, 8),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        telegramSentCount?: number;
        telegramWarning?: string | null;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Nie udało się wysłać paczki na Telegram.");
        return;
      }
      if (data.telegramWarning) {
        setErrorMsg(data.telegramWarning);
      } else {
        setNotice(
          `Wysłano paczkę (${data.telegramSentCount ?? 0} ofert) na Twój Telegram!`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Błąd wysyłki paczki.");
    } finally {
      setSendingDigest(false);
    }
  };

  const updateOfferStatus = (id: string, status: JobOfferStatus) => {
    persistOffers(offers.map((o) => (o.id === id ? { ...o, status } : o)));
  };

  const filteredOffers = useMemo(() => {
    return offers.filter((o) => (statusFilter === "all" ? true : o.status === statusFilter));
  }, [offers, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Header + Action Bar */}
      <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-26px_rgba(32,37,43,0.14)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#20252B]/8 pb-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
              <Briefcase className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-[#20252B]">
                  AI Radar Pracy (Auto co 30 min -&gt; Telegram)
                </h2>
                <span className="rounded-full bg-[#E9F3F1] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#1F4E4A]">
                  Cron */30 min
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#5B6472]">
                Wgraj swoje CV lub PDF z LinkedIn, ustaw widełki i umiejętności - system skanuje publiczne tablice PL/EU/USA i wysyła każdą nową pasującą ofertę na Telegram.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={scanning}
            onClick={() => void handleRunScan(false)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#A94D0E] disabled:opacity-55 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#E98636] ${scanning ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{scanning ? "Skanuję oferty..." : "Skanuj teraz i wyślij na Telegram"}</span>
          </button>
        </div>

        {/* Profile Configuration Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
              <div>
                <p className="text-xs font-extrabold text-[#20252B]">
                  1. Wgraj CV lub PDF z LinkedIn
                </p>
                <p className="text-[11px] text-[#5B6472]">
                  {profile.cvText
                    ? `Zapisano tekst CV (${profile.cvText.length} znaków)`
                    : "PDF / DOCX / TXT - wykrywa umiejętności lokalnie (0 AI)"}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={(e) => void handleUploadCvFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingCv}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/15 bg-white px-3.5 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                <span>{uploadingCv ? "Czytam..." : "Wgraj CV / LinkedIn PDF"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Link LinkedIn
                </label>
                <input
                  type="url"
                  value={profile.linkedinUrl}
                  onChange={(e) => persistProfile({ ...profile, linkedinUrl: e.target.value })}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Link do Portfolio / WWW
                </label>
                <input
                  type="url"
                  value={profile.portfolioUrl}
                  onChange={(e) => persistProfile({ ...profile, portfolioUrl: e.target.value })}
                  placeholder="https://calcupdf.com"
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Szukane stanowiska (po przecinku)
              </label>
              <input
                type="text"
                value={rolesInput}
                onChange={(e) => setRolesInput(e.target.value)}
                onBlur={() => persistProfile({ ...profile, targetRoles: parseList(rolesInput) })}
                placeholder="Product Manager, Full-Stack Developer, AI Specialist"
                className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Słowa obowiązkowe 100% w ofercie (bez nich oferta jest odrzucana)
              </label>
              <input
                type="text"
                value={requiredInput}
                onChange={(e) => setRequiredInput(e.target.value)}
                onBlur={() =>
                  persistProfile({ ...profile, requiredKeywords: parseList(requiredInput) })
                }
                placeholder="Np. remote, typescript (puste = bez twardego wymogu)"
                className="w-full rounded-xl border border-[#D4AF37]/45 bg-[#FFFDF8] px-3 py-2 text-xs font-semibold text-[#20252B] focus:border-[#A94D0E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Twoje umiejętności / słowa kluczowe
              </label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                onBlur={() => persistProfile({ ...profile, skills: parseList(skillsInput) })}
                placeholder="TypeScript, Next.js, AI, SaaS, Automation, B2B"
                className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Min. kwota
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={profile.minSalary}
                  onChange={(e) =>
                    persistProfile({ ...profile, minSalary: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">Waluta</label>
                <select
                  value={profile.currency}
                  onChange={(e) =>
                    persistProfile({ ...profile, currency: e.target.value as JobCurrency })
                  }
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-bold text-[#20252B]"
                >
                  <option value="PLN">PLN</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">Tryb</label>
                <select
                  value={profile.workMode}
                  onChange={(e) =>
                    persistProfile({ ...profile, workMode: e.target.value as JobWorkMode })
                  }
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-bold text-[#20252B]"
                >
                  <option value="remote">Zdalnie</option>
                  <option value="any">Dowolny</option>
                  <option value="hybrid">Hybryda</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Wykluczone słowa (np. junior, staż)
                </label>
                <input
                  type="text"
                  value={excludedInput}
                  onChange={(e) => setExcludedInput(e.target.value)}
                  onBlur={() =>
                    persistProfile({ ...profile, excludedKeywords: parseList(excludedInput) })
                  }
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Próg dopasowania do Telegrama ({profile.minMatchScore}%)
                </label>
                <input
                  type="range"
                  min={30}
                  max={90}
                  step={5}
                  value={profile.minMatchScore}
                  onChange={(e) =>
                    persistProfile({ ...profile, minMatchScore: Number(e.target.value) })
                  }
                  className="w-full accent-[#A94D0E] mt-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  persistProfile({ ...profile, telegramEnabled: !profile.telegramEnabled })
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  profile.telegramEnabled
                    ? "bg-[#1F4E4A] text-white"
                    : "border border-[#20252B]/14 bg-white text-[#5B6472]"
                }`}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Telegram alerty: {profile.telegramEnabled ? "WŁ" : "WYŁ"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  persistProfile({ ...profile, autoScanEnabled: !profile.autoScanEnabled })
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  profile.autoScanEnabled
                    ? "bg-[#FDF1E5] border border-[#E98636]/40 text-[#A94D0E]"
                    : "border border-[#20252B]/14 bg-white text-[#5B6472]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Auto-skan co 30 min: {profile.autoScanEnabled ? "WŁ" : "WYŁ"}</span>
              </button>
            </div>
          </div>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#1F4E4A]/25 bg-[#E9F3F1] px-4 py-2.5 text-xs font-bold text-[#1F4E4A]">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Dedicated Settings Section: Separate Telegram Group + Daily 12:00 Digest + AI Mode */}
      <section className="rounded-3xl border border-[#D4AF37]/30 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-26px_rgba(32,37,43,0.14)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF6EE] text-[#A97C24] border border-[#D4AF37]/30">
              <Settings2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#20252B]">
                Ustawienia grupy Telegram, harmonogramu (12:00) i oceny AI
              </h3>
              <p className="text-[11px] text-[#5B6472]">
                Podepnij osobną grupę/kanał Telegram wyłącznie pod oferty pracy oraz ustaw codzienną paczkę o 12:00.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            className="rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-1 text-[11px] font-bold text-[#20252B] cursor-pointer"
          >
            {settingsOpen ? "Zwiń ustawienia" : "Rozwiń ustawienia"}
          </button>
        </div>

        {settingsOpen && (
          <div className="space-y-4 border-t border-[#20252B]/8 pt-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Tryb wysyłki na Telegram
                </label>
                <select
                  value={profile.deliveryMode || "daily_digest_12"}
                  onChange={(e) =>
                    persistProfile({ ...profile, deliveryMode: e.target.value as JobDeliveryMode })
                  }
                  className="w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B]"
                >
                  <option value="daily_digest_12">Codzienna paczka o 12:00 (skan co 30 min)</option>
                  <option value="instant_30m">Natychmiast co 30 min (każda nowa)</option>
                  <option value="both">Oba: pilne od razu + paczka o 12:00</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Godzina dziennej paczki
                </label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A97C24]" aria-hidden="true" />
                  <input
                    type="time"
                    value={profile.digestHour || "12:00"}
                    onChange={(e) => persistProfile({ ...profile, digestHour: e.target.value })}
                    className="w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-3 py-2 text-xs font-bold text-[#20252B]"
                  />
                </div>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    persistProfile({
                      ...profile,
                      useAiDeepScoring: !(profile.useAiDeepScoring ?? true),
                    })
                  }
                  className={`w-full rounded-xl px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                    profile.useAiDeepScoring !== false
                      ? "bg-[#20252B] text-[#F2D078]"
                      : "border border-[#20252B]/14 bg-white text-[#5B6472]"
                  }`}
                >
                  Głęboka analiza AI: {profile.useAiDeepScoring !== false ? "WŁĄCZONA" : "WYŁĄCZONA"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Chat ID osobnej grupy Telegram (opcjonalnie)
                </label>
                <input
                  type="text"
                  value={profile.customTelegramChatId || ""}
                  onChange={(e) =>
                    persistProfile({ ...profile, customTelegramChatId: e.target.value })
                  }
                  placeholder="Np. -1001234567890 (puste = domyślny Chat ID)"
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-mono text-[#20252B] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                  Token osobnego bota Telegram (opcjonalnie)
                </label>
                <input
                  type="password"
                  value={profile.customTelegramBotToken || ""}
                  onChange={(e) =>
                    persistProfile({ ...profile, customTelegramBotToken: e.target.value })
                  }
                  placeholder="Puste = używa głównego bota CalcuPDF"
                  className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-mono text-[#20252B] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-[#5B6472]">
                Wskazówka: Dodaj swojego bota do nowej grupy Telegram, wpisz jej Chat ID powyżej i kliknij test paczki.
              </p>
              <button
                type="button"
                disabled={sendingDigest}
                onClick={() => void handleSendDigestNow()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4E4A] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#20252B] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5 text-[#F2D078]" aria-hidden="true" />
                <span>
                  {sendingDigest
                    ? "Wysyłam paczkę..."
                    : `Wyślij paczkę (${profile.digestHour || "12:00"}) teraz na Telegram`}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Discovered Offers Board */}
      <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-26px_rgba(32,37,43,0.14)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-full bg-[#F4F1EC] p-1">
            {(
              [
                { id: "all", label: `Wszystkie (${offers.length})` },
                { id: "new", label: `Nowe (${offers.filter((o) => o.status === "new").length})` },
                { id: "saved", label: `Zapisane (${offers.filter((o) => o.status === "saved").length})` },
                { id: "applied", label: `Wysłano CV (${offers.filter((o) => o.status === "applied").length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-white text-[#20252B] shadow-2xs"
                    : "text-[#5B6472] hover:text-[#20252B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#6B7482]">
            {lastScanAt && (
              <span>Ostatni skan: {new Date(lastScanAt).toLocaleTimeString("pl-PL")}</span>
            )}
            {offers.length > 0 && (
              <button
                type="button"
                onClick={() => persistOffers([])}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-2.5 py-1 font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Wyczyść listę</span>
              </button>
            )}
          </div>
        </div>

        {filteredOffers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#20252B]/14 bg-[#FAF8F4]/70 px-5 py-8 text-center text-xs text-[#5B6472]">
            Brak ofert w tej zakładce. Kliknij <strong>Skanuj teraz i wyślij na Telegram</strong>, aby pobrać najnowsze dopasowania.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredOffers.map((offer) => (
              <div
                key={offer.id}
                className="flex flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FCFBF8] p-4 transition hover:border-[#E98636]/60 hover:bg-white"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[#20252B] leading-snug">
                        {offer.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-[#5B6472]">
                        {offer.company} · {offer.location}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#20252B] px-2.5 py-0.5 text-[11px] font-extrabold text-[#E98636] tabular-nums">
                      {offer.matchScore}%
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                    <span className="rounded-full bg-[#E9F3F1] px-2 py-0.5 text-[#1F4E4A]">
                      {offer.salaryText}
                    </span>
                    <span className="rounded-full border border-[#20252B]/10 bg-white px-2 py-0.5 text-[#5B6472]">
                      <Globe className="mr-1 inline h-3 w-3" aria-hidden="true" />
                      {offer.source}
                    </span>
                    {offer.notifiedTelegram && (
                      <span className="rounded-full bg-[#FDF1E5] px-2 py-0.5 text-[#A94D0E]">
                        Telegram ✓
                      </span>
                    )}
                  </div>

                  {offer.matchedSkills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {offer.matchedSkills.slice(0, 6).map((sk) => (
                        <span
                          key={`${offer.id}-${sk}`}
                          className="rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-semibold text-[#20252B]"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/8 pt-2.5">
                  <div className="flex items-center gap-1">
                    {(["saved", "applied", "dismissed"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateOfferStatus(offer.id, st)}
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold cursor-pointer ${
                          offer.status === st
                            ? "bg-[#20252B] text-white"
                            : "border border-[#20252B]/12 bg-white text-[#5B6472] hover:text-[#20252B]"
                        }`}
                      >
                        {st === "saved" ? "Zapisz" : st === "applied" ? "Wysłano CV" : "Ukryj"}
                      </button>
                    ))}
                  </div>
                  <a
                    href={offer.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#A94D0E] hover:underline"
                  >
                    <span>Aplikuj</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
