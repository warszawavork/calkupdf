"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { getCurrentFirebaseIdToken } from "@/lib/firebase";
import { consumeLegacyScrubNotice, runLegacySecretScrubMigration } from "@/lib/backupSecurity";

type AllowedUiAiProvider = "gemini" | "groq" | "openai" | "openrouter" | "anthropic";

interface AiKeySlot {
  id: string;
  department: "lisek" | "extra";
  label: string;
  provider: AllowedUiAiProvider;
  envVarName: string;
  model: string;
  builtIn?: boolean;
}

interface TestResult {
  ok: boolean;
  latencyMs?: number;
  message?: string;
  error?: string;
  source?: "env" | "custom";
  checkedAt: string;
}

interface ConfiguredStatusMap {
  gemini: boolean;
  groq: boolean;
  openai: boolean;
  openrouter: boolean;
  anthropic: boolean;
  telegram: boolean;
  telegramWebhookSecret?: boolean;
  resend: boolean;
}

const STORAGE_KEY = "calcupdf_admin_ai_slots_v1";

const ALLOWED_UI_PROVIDERS = new Set<AllowedUiAiProvider>([
  "gemini",
  "groq",
  "openai",
  "openrouter",
  "anthropic",
]);

const DEFAULT_SLOTS: AiKeySlot[] = [
  {
    id: "lisek-gemini",
    department: "lisek",
    label: "Bot Lisek AI - Główny (Google Gemini)",
    provider: "gemini",
    envVarName: "GEMINI_API_KEY",
    model: "gemini-flash-lite-latest",
    builtIn: true,
  },
  {
    id: "lisek-groq",
    department: "lisek",
    label: "Bot Lisek AI - Zapasowy (Groq)",
    provider: "groq",
    envVarName: "GROQ_API_KEY",
    model: "openai/gpt-oss-20b",
    builtIn: true,
  },
];

const PROVIDER_LABELS: Record<AllowedUiAiProvider, string> = {
  gemini: "Google Gemini",
  groq: "Groq",
  openai: "OpenAI",
  openrouter: "OpenRouter",
  anthropic: "Anthropic Claude",
};

const PROVIDER_DEFAULT_MODELS: Record<AllowedUiAiProvider, string> = {
  gemini: "gemini-flash-lite-latest",
  groq: "openai/gpt-oss-20b",
  openai: "gpt-4o-mini",
  openrouter: "google/gemini-2.0-flash-001",
  anthropic: "claude-3-5-haiku-latest",
};

const PROVIDER_ENV_NAMES: Record<AllowedUiAiProvider, string> = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  openai: "OPENAI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
};

function sanitizeSlotForStorage(raw: AiKeySlot): AiKeySlot {
  return {
    id: raw.id,
    department: raw.department === "lisek" ? "lisek" : "extra",
    label: raw.label,
    provider: raw.provider,
    envVarName: PROVIDER_ENV_NAMES[raw.provider],
    model: raw.model,
    builtIn: Boolean(raw.builtIn),
  };
}

async function fetchWithAdminBearer(
  url: string,
  init?: RequestInit
): Promise<Response> {
  const token = await getCurrentFirebaseIdToken(false);
  if (!token) {
    throw new Error("Brak aktywnej sesji Firebase. Zaloguj się ponownie jako administrator.");
  }

  const buildHeaders = (bearer: string): Headers => {
    const h = new Headers(init?.headers);
    h.set("Authorization", `Bearer ${bearer}`);
    return h;
  };

  let res = await fetch(url, { ...init, headers: buildHeaders(token) });
  if (res.status === 401) {
    const refreshed = await getCurrentFirebaseIdToken(true);
    if (refreshed && refreshed !== token) {
      res = await fetch(url, { ...init, headers: buildHeaders(refreshed) });
    }
  }
  return res;
}

export function AdminAiKeysTab() {
  const [slots, setSlots] = useState<AiKeySlot[]>(DEFAULT_SLOTS);
  const [configuredStatus, setConfiguredStatus] = useState<ConfiguredStatusMap | null>(null);
  const [authBannerError, setAuthBannerError] = useState<string | null>(null);
  const [legacyScrubNotice, setLegacyScrubNotice] = useState(false);
  const [loadingEnv, setLoadingEnv] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testingChain, setTestingChain] = useState(false);
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add new optional provider metadata form (no API secrets stored in React state or localStorage)
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newProvider, setNewProvider] = useState<AllowedUiAiProvider>("openrouter");
  const [newModel, setNewModel] = useState(PROVIDER_DEFAULT_MODELS.openrouter);

  // Uncontrolled ephemeral DOM refs for optional one-time test keys (never persisted, cleared after test)
  const slotKeyInputsRef = useRef<Record<string, HTMLInputElement | null>>({});
  const tgTokenInputRef = useRef<HTMLInputElement | null>(null);
  const [tgChatId, setTgChatId] = useState("");
  const [testingTg, setTestingTg] = useState(false);
  const [bindingWebhook, setBindingWebhook] = useState(false);
  const [tgResult, setTgResult] = useState<TestResult | null>(null);

  const handleBindTelegramWebhook = async () => {
    setBindingWebhook(true);
    try {
      const oneTimeToken = tgTokenInputRef.current?.value.trim() || "";
      const res = await fetchWithAdminBearer("/api/admin/test-ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "telegram_webhook",
          apiKey: oneTimeToken || undefined,
          useServerEnv: !oneTimeToken,
        }),
      });
      if (tgTokenInputRef.current) tgTokenInputRef.current.value = "";
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        latencyMs?: number;
        message?: string;
        error?: string;
      };
      setTgResult({
        ok: Boolean(res.ok && data.ok),
        latencyMs: data.latencyMs,
        message: data.message,
        error: data.error || (!res.ok ? `Błąd autoryzacji lub żądania (HTTP ${res.status})` : undefined),
        checkedAt: new Date().toLocaleTimeString("pl-PL"),
      });
    } catch (err) {
      setTgResult({
        ok: false,
        error: err instanceof Error ? err.message : "Błąd sieci",
        checkedAt: new Date().toLocaleTimeString("pl-PL"),
      });
    } finally {
      setBindingWebhook(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestingTg(true);
    try {
      const oneTimeToken = tgTokenInputRef.current?.value.trim() || "";
      const hasCustom = oneTimeToken.length > 0 && tgChatId.trim().length > 0;
      const res = await fetchWithAdminBearer("/api/admin/test-ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "telegram",
          apiKey: hasCustom ? oneTimeToken : undefined,
          chatId: hasCustom ? tgChatId.trim() : undefined,
          useServerEnv: !hasCustom,
        }),
      });
      if (tgTokenInputRef.current) tgTokenInputRef.current.value = "";
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        latencyMs?: number;
        message?: string;
        error?: string;
        source?: "env" | "custom";
      };
      setTgResult({
        ok: Boolean(res.ok && data.ok),
        latencyMs: data.latencyMs,
        message: data.message,
        error: data.error || (!res.ok ? `Błąd autoryzacji lub żądania (HTTP ${res.status})` : undefined),
        source: data.source,
        checkedAt: new Date().toLocaleTimeString("pl-PL"),
      });
    } catch (err) {
      setTgResult({
        ok: false,
        error: err instanceof Error ? err.message : "Błąd sieci",
        checkedAt: new Date().toLocaleTimeString("pl-PL"),
      });
    } finally {
      setTestingTg(false);
    }
  };

  // Load non-secret slot metadata from localStorage and scrub any legacy secret/custom fields
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Array<Partial<AiKeySlot> & Record<string, unknown>>;
        if (Array.isArray(parsed) && parsed.length > 0) {
          const builtInIds = new Set(DEFAULT_SLOTS.map((s) => s.id));
          const mergedBuiltIns = DEFAULT_SLOTS.map((def) => {
            const saved = parsed.find((p) => p.id === def.id);
            return saved && typeof saved.model === "string" && saved.model.trim()
              ? { ...def, model: saved.model.trim() }
              : def;
          });
          const extras: AiKeySlot[] = [];
          for (const item of parsed) {
            if (!item || typeof item.id !== "string" || builtInIds.has(item.id)) continue;
            const prov = String(item.provider || "") as AllowedUiAiProvider;
            if (!ALLOWED_UI_PROVIDERS.has(prov)) continue; // Drop legacy disallowed "custom" slots
            extras.push(
              sanitizeSlotForStorage({
                id: item.id,
                department: "extra",
                label:
                  typeof item.label === "string" && item.label.trim()
                    ? item.label.trim()
                    : `Agent AI (${PROVIDER_LABELS[prov]})`,
                provider: prov,
                envVarName: PROVIDER_ENV_NAMES[prov],
                model:
                  typeof item.model === "string" && item.model.trim()
                    ? item.model.trim()
                    : PROVIDER_DEFAULT_MODELS[prov],
                builtIn: false,
              })
            );
          }
          const sanitized = [...mergedBuiltIns, ...extras];
          setSlots(sanitized);
          // Scrub legacy localTestKey / baseUrl / custom provider from localStorage immediately
          localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized.map(sanitizeSlotForStorage)));
        }
      }
    } catch {
      /* ignore */
    }
    void runLegacySecretScrubMigration().then((res) => {
      if (res.migrated || consumeLegacyScrubNotice()) {
        setLegacyScrubNotice(true);
      }
    });
  }, []);

  const persistSlots = useCallback((next: AiKeySlot[]) => {
    const clean = next.map(sanitizeSlotForStorage);
    setSlots(clean);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      /* ignore */
    }
  }, []);

  const refreshEnvStatus = useCallback(async () => {
    setLoadingEnv(true);
    setAuthBannerError(null);
    try {
      const res = await fetchWithAdminBearer("/api/admin/test-ai-key", {
        method: "GET",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: ConfiguredStatusMap;
        error?: string;
      };
      if (res.ok && data.configured) {
        setConfiguredStatus(data.configured);
      } else {
        setConfiguredStatus(null);
        setAuthBannerError(
          data.error || `Brak dostępu do diagnostyki kluczy API (HTTP ${res.status}).`
        );
      }
    } catch (err) {
      setConfiguredStatus(null);
      setAuthBannerError(
        err instanceof Error ? err.message : "Nie udało się pobrać statusu konfiguracji."
      );
    } finally {
      setLoadingEnv(false);
    }
  }, []);

  useEffect(() => {
    void refreshEnvStatus();
  }, [refreshEnvStatus]);

  const handleTestSlot = async (slot: AiKeySlot) => {
    setTestingId(slot.id);
    try {
      const inputEl = slotKeyInputsRef.current[slot.id];
      const oneTimeKey = inputEl?.value.trim() || "";
      const hasOneTimeKey = oneTimeKey.length > 0;
      const res = await fetchWithAdminBearer("/api/admin/test-ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: slot.provider,
          apiKey: hasOneTimeKey ? oneTimeKey : undefined,
          model: slot.model.trim() || undefined,
          useServerEnv: !hasOneTimeKey,
        }),
      });
      // Immediately clear one-time key input after sending so secrets never linger in DOM
      if (inputEl) inputEl.value = "";
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        latencyMs?: number;
        message?: string;
        error?: string;
        source?: "env" | "custom";
      };
      setResults((prev) => ({
        ...prev,
        [slot.id]: {
          ok: Boolean(res.ok && data.ok),
          latencyMs: data.latencyMs,
          message: data.message,
          error: data.error || (!res.ok ? `Błąd autoryzacji lub żądania (HTTP ${res.status})` : undefined),
          source: data.source,
          checkedAt: new Date().toLocaleTimeString("pl-PL"),
        },
      }));
    } catch (err) {
      setResults((prev) => ({
        ...prev,
        [slot.id]: {
          ok: false,
          error: err instanceof Error ? err.message : "Błąd sieci",
          checkedAt: new Date().toLocaleTimeString("pl-PL"),
        },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleAddSlot = () => {
    const label = newLabel.trim() || `Agent AI (${PROVIDER_LABELS[newProvider]})`;
    const slot: AiKeySlot = {
      id: `extra-${Date.now()}`,
      department: "extra",
      label,
      provider: newProvider,
      envVarName: PROVIDER_ENV_NAMES[newProvider],
      model: newModel.trim() || PROVIDER_DEFAULT_MODELS[newProvider],
      builtIn: false,
    };
    persistSlots([...slots, slot]);
    setNewLabel("");
    setAdding(false);
  };

  const handleUpdateModel = (id: string, value: string) => {
    persistSlots(slots.map((s) => (s.id === id ? { ...s, model: value } : s)));
  };

  const handleDeleteSlot = (id: string) => {
    delete slotKeyInputsRef.current[id];
    persistSlots(slots.filter((s) => s.id !== id));
  };

  const handleMoveSlot = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slots.length) return;
    const next = [...slots];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    persistSlots(next);
  };

  const handleMakePrimary = (index: number) => {
    if (index <= 0 || index >= slots.length) return;
    const next = [...slots];
    const [moved] = next.splice(index, 1);
    next.unshift(moved);
    persistSlots(next);
  };

  const handleTestFailoverChain = async () => {
    setTestingChain(true);
    try {
      for (const slot of slots) {
        await handleTestSlot(slot);
      }
    } finally {
      setTestingChain(false);
    }
  };

  const copyEnvName = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const lisekSlots = slots.filter((s) => s.department === "lisek");
  const extraSlots = slots.filter((s) => s.department === "extra");

  const renderSlotCard = (slot: AiKeySlot) => {
    const envActive = configuredStatus ? Boolean(configuredStatus[slot.provider]) : false;
    const result = results[slot.id];
    const isTesting = testingId === slot.id;

    return (
      <div
        key={slot.id}
        className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-extrabold text-slate-950">{slot.label}</h4>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                {PROVIDER_LABELS[slot.provider]}
              </span>
              {envActive ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  Aktywny w Cloudflare Env
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  Brak w Cloudflare Env
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Zmienna serwerowa:</span>
              <button
                type="button"
                onClick={() => copyEnvName(slot.id, slot.envVarName)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800 hover:bg-slate-100"
                title="Kopiuj nazwę zmiennej"
              >
                {slot.envVarName}
                {copiedId === slot.id ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isTesting}
              onClick={() => void handleTestSlot(slot)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-600 disabled:opacity-60"
            >
              {isTesting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
              ) : (
                <Play className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span>{isTesting ? "Sprawdzam..." : "Sprawdź działanie"}</span>
            </button>
            {!slot.builtIn && (
              <button
                type="button"
                onClick={() => handleDeleteSlot(slot.id)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                title="Usuń slot"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Jednorazowy klucz do testu (opcjonalny - puste = test klucza z Cloudflare Env)
            </label>
            <input
              ref={(el) => {
                slotKeyInputsRef.current[slot.id] = el;
              }}
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={
                envActive
                  ? "Zostaw puste, aby przetestować klucz z Cloudflare Env..."
                  : "Wklej jednorazowy klucz (nie jest zapisywany)..."
              }
              className="w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3 py-2 text-xs font-mono text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">Model AI</label>
            <input
              type="text"
              value={slot.model}
              onChange={(e) => handleUpdateModel(slot.id, e.target.value)}
              className="w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3 py-2 text-xs font-mono text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {result && (
          <div
            className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
              result.ok
                ? "border-emerald-200 bg-emerald-50/80 text-emerald-900"
                : "border-rose-200 bg-rose-50/80 text-rose-900"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {result.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>
                {result.ok
                  ? `${result.message || "Działa poprawnie."} (${result.source === "env" ? "Cloudflare Env" : "jednorazowy klucz"})`
                  : result.error || "Błąd połączenia"}
              </span>
            </div>
            <span className="text-[11px] opacity-75 tabular-nums">
              {result.latencyMs ? `${result.latencyMs} ms · ` : ""}
              {result.checkedAt}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-950">
              Klucze API &amp; Oddziały Agentów AI
            </h2>
            <p className="text-xs text-slate-600">
              Sprawdzaj działanie kluczy 1 kliknięciem z autoryzacją Firebase ID Token (Bot Lisek AI oraz dodatkowe agenty).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshEnvStatus()}
            disabled={loadingEnv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingEnv ? "animate-spin" : ""}`} />
            Odśwież status Env
          </button>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Dodaj dostawcę / agenta
          </button>
        </div>
      </div>

      {/* Visual Failover Chain (Key #1 -> Key #2 -> Key #3) */}
      <section className="rounded-2xl border border-[#E98636]/35 bg-[#FAF8F4] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold text-[#20252B]">
                Kolejność kluczy API aplikacji (Automatyczny Failover #1 -&gt; #2 -&gt; #3)
              </h3>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                Automatyczne przełączanie przy błędzie / limicie
              </span>
            </div>
            <p className="mt-1 text-xs text-[#4E5866]">
              Jeśli Klucz #1 (np. Gemini) nie odpowie, przekroczy limit lub zwróci błąd 429/5xx, aplikacja automatycznie przechodzi do Klucza #2 i kolejnych.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
              <span className="text-[#5B6472]">Obsługiwane moduły:</span>
              <span className="rounded-full border border-[#20252B]/12 bg-white px-2 py-0.5 text-[#20252B]">Lisek AI</span>
              <span className="rounded-full border border-[#20252B]/12 bg-white px-2 py-0.5 text-[#20252B]">Asystenci AI (3 boty)</span>
              <span className="rounded-full border border-[#20252B]/12 bg-white px-2 py-0.5 text-[#20252B]">Asystent Odpowiedzi PDF</span>
              <span className="rounded-full border border-[#20252B]/12 bg-white px-2 py-0.5 text-[#20252B]">Ekstraktor wiedzy</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleTestFailoverChain()}
            disabled={testingChain || testingId !== null}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
          >
            {testingChain ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E98636]" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#E98636]" />
            )}
            <span>{testingChain ? "Testuję łańcuch..." : "Testuj cały łańcuch (1 -> 2 -> ...)"}</span>
          </button>
        </div>

        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-stretch">
          {slots.map((slot, idx) => {
            const envActive = configuredStatus ? Boolean(configuredStatus[slot.provider]) : false;
            const res = results[slot.id];
            const isPrimary = idx === 0;
            return (
              <React.Fragment key={`chain-${slot.id}`}>
                <div
                  className={`flex-1 rounded-2xl border p-3.5 transition ${
                    isPrimary
                      ? "border-[#20252B] bg-white shadow-xs ring-2 ring-[#E98636]/20"
                      : "border-[#20252B]/14 bg-white/90"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                        isPrimary
                          ? "bg-[#20252B] text-white"
                          : "bg-[#FDF3E8] text-[#9A4B11]"
                      }`}
                    >
                      {isPrimary ? "Klucz #1 (Główny)" : `Klucz #${idx + 1} (Zapasowy)`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        envActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${envActive ? "bg-emerald-500" : "bg-slate-400"}`} />
                      {envActive ? "Aktywny" : "Brak w Env"}
                    </span>
                  </div>

                  <div className="mt-2 text-xs font-extrabold text-[#20252B]">
                    {PROVIDER_LABELS[slot.provider]}
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-[#5B6472] truncate">
                    {slot.envVarName} · {slot.model}
                  </div>

                  {res && (
                    <div
                      className={`mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                        res.ok
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {res.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {res.ok
                          ? `OK (${res.latencyMs ?? 0} ms)`
                          : res.error || "Błąd - przejście dalej"}
                      </span>
                    </div>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-1 pt-2 border-t border-[#20252B]/8">
                    {!isPrimary && (
                      <button
                        type="button"
                        onClick={() => handleMakePrimary(idx)}
                        className="rounded-lg border border-[#E98636]/45 bg-[#FDF6EE] px-2 py-1 text-[10.5px] font-bold text-[#9A4B11] hover:bg-[#FCEAD6] cursor-pointer"
                      >
                        Ustaw jako #1
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSlot(idx, -1)}
                      title="Przesuń wyżej w kolejności"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/14 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slots.length - 1}
                      onClick={() => handleMoveSlot(idx, 1)}
                      title="Przesuń niżej w kolejności"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/14 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {idx < slots.length - 1 && (
                  <div className="flex items-center justify-center py-0.5 lg:px-1 text-[#A94D0E]">
                    <div className="flex flex-col items-center gap-0.5">
                      <ArrowRight className="hidden h-4 w-4 lg:block" />
                      <ArrowDown className="h-4 w-4 lg:hidden" />
                      <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#9A4B11]">
                        Failover
                      </span>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {authBannerError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p className="leading-relaxed font-medium">
            {authBannerError}{" "}
            Upewnij sie, ze w Cloudflare Workers ustawiono zmienna{" "}
            <code className="font-mono font-bold">OWNER_ADMIN_EMAIL</code>,{" "}
            <code className="font-mono font-bold">OWNER_ADMIN_EMAILS</code>,{" "}
            <code className="font-mono font-bold">ADMIN_EMAILS</code> lub{" "}
            <code className="font-mono font-bold">ADMIN_UIDS</code>.
          </p>
        </div>
      )}

      {legacyScrubNotice && (
        <div className="flex items-start justify-between gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <p className="leading-relaxed font-medium">
            Zapisane wcześniej w przeglądarce klucze testowe zostały automatycznie usunięte ze względów bezpieczeństwa. Niesekretne metadane slotów pozostały zachowane.
          </p>
          <button
            type="button"
            onClick={() => setLegacyScrubNotice(false)}
            className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
          >
            OK
          </button>
        </div>
      )}

      {/* Add new optional provider slot drawer */}
      {adding && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-5">
          <h3 className="text-sm font-extrabold text-slate-950">Nowy dostawca AI (lista zaufanych API)</h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nazwa oddziału / agenta</label>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="np. Bot Lisek - OpenRouter zapasowy"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Dostawca AI</label>
              <select
                value={newProvider}
                onChange={(e) => {
                  const p = e.target.value as AllowedUiAiProvider;
                  setNewProvider(p);
                  setNewModel(PROVIDER_DEFAULT_MODELS[p]);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              >
                {Object.entries(PROVIDER_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Model</label>
              <input
                type="text"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={handleAddSlot}
              className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600"
            >
              Dodaj do listy
            </button>
          </div>
        </div>
      )}

      {/* Oddział 1: Bot Lisek AI */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
            Oddział 1 · Bot Lisek AI (2 domyślne silniki)
          </h3>
        </div>
        <div className="space-y-3">{lisekSlots.map(renderSlotCard)}</div>
      </section>

      {/* Oddział 2: Dodatkowe klucze */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
              Oddział 2 · Dodatkowe klucze i agenci AI ({extraSlots.length})
            </h3>
          </div>
        </div>
        {extraSlots.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            Brak dodatkowych slotów. Kliknij <strong>„Dodaj dostawcę / agenta”</strong> powyżej, aby dodać i przetestować np. OpenRouter, OpenAI lub Claude.
          </div>
        ) : (
          <div className="space-y-3">{extraSlots.map(renderSlotCard)}</div>
        )}
      </section>

      {/* Oddział 3: Powiadomienia Telegram & Poczta */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Send className="h-4 w-4 text-sky-600" />
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
            Oddział 3 · Powiadomienia Telegram &amp; Poczta (/kontakt)
          </h3>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-extrabold text-slate-950">Bot Telegram (Powiadomienia z /kontakt)</h4>
                {configuredStatus?.telegram ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    Aktywny w Cloudflare Env
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Brak w Cloudflare Env
                  </span>
                )}
                {configuredStatus?.telegramWebhookSecret ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    Webhook Secret: Aktywny
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                    Brak TELEGRAM_WEBHOOK_SECRET
                  </span>
                )}
                {configuredStatus?.resend && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                    Resend: Aktywny
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Zmienne: <code className="font-mono font-bold text-slate-700">TELEGRAM_BOT_TOKEN</code> +{" "}
                <code className="font-mono font-bold text-slate-700">TELEGRAM_CHAT_ID</code> +{" "}
                <code className="font-mono font-bold text-slate-700">TELEGRAM_WEBHOOK_SECRET</code>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bindingWebhook}
                onClick={() => void handleBindTelegramWebhook()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-600 disabled:opacity-60"
              >
                {bindingWebhook ? <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" /> : <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />}
                <span>{bindingWebhook ? "Podpinam..." : "Podepnij Webhook (Reply)"}</span>
              </button>
              <button
                type="button"
                disabled={testingTg}
                onClick={() => void handleTestTelegram()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
              >
                {testingTg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>{testingTg ? "Wysyłam..." : "Wyślij test na Telegram"}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Jednorazowy Bot Token do testu (opcjonalnie - puste = Cloudflare Env)
              </label>
              <input
                ref={tgTokenInputRef}
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="Zostaw puste, aby użyć Cloudflare Env..."
                className="w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3 py-2 text-xs font-mono text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Chat ID do testu (z @userinfobot)
              </label>
              <input
                type="text"
                value={tgChatId}
                onChange={(e) => setTgChatId(e.target.value)}
                placeholder="np. 512345678"
                className="w-full rounded-xl border border-slate-300/90 bg-slate-50/75 px-3 py-2 text-xs font-mono text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {tgResult && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                tgResult.ok
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-900"
                  : "border-rose-200 bg-rose-50/80 text-rose-900"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {tgResult.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{tgResult.ok ? tgResult.message : tgResult.error}</span>
              </div>
              <span className="text-[11px] opacity-75 tabular-nums">
                {tgResult.latencyMs ? `${tgResult.latencyMs} ms · ` : ""}
                {tgResult.checkedAt}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Security note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p className="leading-relaxed">
          <strong>Bezpieczeństwo:</strong> Żadne klucze API ani tokeny nie są zapisywane w{" "}
          <code className="font-mono">localStorage</code> ani stanie aplikacji - pola testowe czyszczą się natychmiast po wysłaniu żądania. Dozwolone są wyłącznie zaufane adresy API (niemożliwe jest podawanie własnego <code className="font-mono">baseUrl</code>). Produkcyjne klucze konfiguruj w{" "}
          <strong>Cloudflare Workers → calkupdf → Settings → Variables and Secrets</strong>.
        </p>
      </div>
    </div>
  );
}
