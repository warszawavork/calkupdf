"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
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

type AiProvider = "gemini" | "groq" | "openai" | "openrouter" | "anthropic" | "custom";

interface AiKeySlot {
  id: string;
  department: "lisek" | "extra";
  label: string;
  provider: AiProvider;
  envVarName: string;
  model: string;
  baseUrl?: string;
  localTestKey: string;
  builtIn?: boolean;
}

interface TestResult {
  ok: boolean;
  latencyMs?: number;
  reply?: string;
  error?: string;
  source?: "env" | "custom";
  checkedAt: string;
}

interface EnvStatusMap {
  gemini: boolean;
  groq: boolean;
  openai: boolean;
  openrouter: boolean;
  anthropic: boolean;
  telegram: boolean;
  resend: boolean;
}

const STORAGE_KEY = "calcupdf_admin_ai_slots_v1";

const DEFAULT_SLOTS: AiKeySlot[] = [
  {
    id: "lisek-gemini",
    department: "lisek",
    label: "Bot Lisek AI — Główny (Google Gemini)",
    provider: "gemini",
    envVarName: "GEMINI_API_KEY",
    model: "gemini-flash-lite-latest",
    localTestKey: "",
    builtIn: true,
  },
  {
    id: "lisek-groq",
    department: "lisek",
    label: "Bot Lisek AI — Zapasowy (Groq)",
    provider: "groq",
    envVarName: "GROQ_API_KEY",
    model: "openai/gpt-oss-20b",
    localTestKey: "",
    builtIn: true,
  },
];

const PROVIDER_LABELS: Record<AiProvider, string> = {
  gemini: "Google Gemini",
  groq: "Groq",
  openai: "OpenAI",
  openrouter: "OpenRouter",
  anthropic: "Anthropic Claude",
  custom: "Własny (OpenAI-compatible)",
};

const PROVIDER_DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: "gemini-flash-lite-latest",
  groq: "openai/gpt-oss-20b",
  openai: "gpt-4o-mini",
  openrouter: "google/gemini-2.0-flash-001",
  anthropic: "claude-3-5-haiku-latest",
  custom: "gpt-4o-mini",
};

const PROVIDER_ENV_NAMES: Record<AiProvider, string> = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  openai: "OPENAI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  custom: "CUSTOM_AI_API_KEY",
};

export function AdminAiKeysTab() {
  const [slots, setSlots] = useState<AiKeySlot[]>(DEFAULT_SLOTS);
  const [envStatus, setEnvStatus] = useState<EnvStatusMap | null>(null);
  const [loadingEnv, setLoadingEnv] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add new optional key form
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newProvider, setNewProvider] = useState<AiProvider>("openrouter");
  const [newModel, setNewModel] = useState(PROVIDER_DEFAULT_MODELS.openrouter);
  const [newBaseUrl, setNewBaseUrl] = useState("");
  const [newKey, setNewKey] = useState("");

  // Oddział 3: Telegram test state
  const [tgToken, setTgToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [testingTg, setTestingTg] = useState(false);
  const [bindingWebhook, setBindingWebhook] = useState(false);
  const [tgResult, setTgResult] = useState<TestResult | null>(null);

  const handleBindTelegramWebhook = async () => {
    setBindingWebhook(true);
    try {
      const res = await fetch("/api/admin/test-ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "telegram_webhook",
          apiKey: tgToken.trim() || undefined,
          useServerEnv: !tgToken.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number;
        reply?: string;
        error?: string;
      };
      setTgResult({
        ok: Boolean(data.ok),
        latencyMs: data.latencyMs,
        reply: data.reply,
        error: data.error,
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
      const hasCustom = tgToken.trim().length > 0 && tgChatId.trim().length > 0;
      const res = await fetch("/api/admin/test-ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "telegram",
          apiKey: hasCustom ? tgToken.trim() : undefined,
          chatId: hasCustom ? tgChatId.trim() : undefined,
          useServerEnv: !hasCustom,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number;
        reply?: string;
        error?: string;
        source?: "env" | "custom";
      };
      setTgResult({
        ok: Boolean(data.ok),
        latencyMs: data.latencyMs,
        reply: data.reply,
        error: data.error,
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

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AiKeySlot[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const builtInIds = new Set(DEFAULT_SLOTS.map((s) => s.id));
          const mergedBuiltIns = DEFAULT_SLOTS.map((def) => {
            const saved = parsed.find((p) => p.id === def.id);
            return saved ? { ...def, model: saved.model || def.model, localTestKey: saved.localTestKey || "" } : def;
          });
          const extras = parsed.filter((p) => !builtInIds.has(p.id));
          setSlots([...mergedBuiltIns, ...extras]);
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  const persistSlots = useCallback((next: AiKeySlot[]) => {
    setSlots(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const refreshEnvStatus = useCallback(async () => {
    setLoadingEnv(true);
    try {
      const res = await fetch("/api/admin/test-ai-key", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { envStatus?: EnvStatusMap };
        if (data.envStatus) setEnvStatus(data.envStatus);
      }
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
      const hasLocalKey = slot.localTestKey.trim().length > 0;
      const res = await fetch("/api/admin/test-ai-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: slot.provider,
          apiKey: hasLocalKey ? slot.localTestKey.trim() : undefined,
          model: slot.model.trim() || undefined,
          baseUrl: slot.baseUrl?.trim() || undefined,
          useServerEnv: !hasLocalKey,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number;
        reply?: string;
        error?: string;
        source?: "env" | "custom";
      };
      setResults((prev) => ({
        ...prev,
        [slot.id]: {
          ok: Boolean(data.ok),
          latencyMs: data.latencyMs,
          reply: data.reply,
          error: data.error,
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
      baseUrl: newProvider === "custom" ? newBaseUrl.trim() : undefined,
      localTestKey: newKey.trim(),
      builtIn: false,
    };
    persistSlots([...slots, slot]);
    setNewLabel("");
    setNewKey("");
    setNewBaseUrl("");
    setAdding(false);
  };

  const handleUpdateKey = (id: string, value: string) => {
    persistSlots(slots.map((s) => (s.id === id ? { ...s, localTestKey: value } : s)));
  };

  const handleUpdateModel = (id: string, value: string) => {
    persistSlots(slots.map((s) => (s.id === id ? { ...s, model: value } : s)));
  };

  const handleDeleteSlot = (id: string) => {
    persistSlots(slots.filter((s) => s.id !== id));
  };

  const copyEnvName = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const lisekSlots = slots.filter((s) => s.department === "lisek");
  const extraSlots = slots.filter((s) => s.department === "extra");

  const renderSlotCard = (slot: AiKeySlot) => {
    const envActive =
      slot.provider !== "custom" && envStatus
        ? Boolean(envStatus[slot.provider as keyof EnvStatusMap])
        : false;
    const result = results[slot.id];
    const isTesting = testingId === slot.id;
    const showKey = Boolean(visibleKeys[slot.id]);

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
                title="Usuń klucz"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Klucz API do testu (opcjonalnie — zostaw puste, aby przetestować klucz z Cloudflare)
            </label>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={slot.localTestKey}
                onChange={(e) => handleUpdateKey(slot.id, e.target.value)}
                placeholder={envActive ? "Używa klucza z Cloudflare Env..." : "Wklej klucz API (np. AIza... / gsk_...)"}
                className="w-full rounded-xl border border-slate-300/90 bg-slate-50/75 py-2 pl-3 pr-9 text-xs font-mono text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setVisibleKeys((prev) => ({ ...prev, [slot.id]: !prev[slot.id] }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                title={showKey ? "Ukryj klucz" : "Pokaż klucz"}
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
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
                  ? `Działa poprawnie (${result.source === "env" ? "Cloudflare Env" : "wklejony klucz"}) · odpowiedź: „${result.reply}”`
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
              Sprawdzaj działanie kluczy 1 kliknięciem i zarządzaj oddziałami (Bot Lisek AI oraz dodatkowe agenty).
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
            Dodaj klucz / agenta
          </button>
        </div>
      </div>

      {/* Add new optional key drawer */}
      {adding && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-5">
          <h3 className="text-sm font-extrabold text-slate-950">Nowy klucz API / Agent AI</h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nazwa oddziału / agenta</label>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="np. Bot Lisek — OpenRouter zapasowy"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Dostawca AI</label>
              <select
                value={newProvider}
                onChange={(e) => {
                  const p = e.target.value as AiProvider;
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
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Klucz API</label>
              <input
                type="password"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="Wklej klucz API do testowania..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
            {newProvider === "custom" && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Adres endpointu (OpenAI-compatible)
                </label>
                <input
                  type="url"
                  value={newBaseUrl}
                  onChange={(e) => setNewBaseUrl(e.target.value)}
                  placeholder="https://api.example.com/v1/chat/completions"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
                />
              </div>
            )}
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
            Brak dodatkowych kluczy. Kliknij <strong>„Dodaj klucz / agenta”</strong> powyżej, aby dodać i przetestować np. OpenRouter, OpenAI lub Claude.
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
                {envStatus?.telegram ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    Aktywny w Cloudflare Env
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Brak w Cloudflare Env
                  </span>
                )}
                {envStatus?.resend && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                    Resend: Aktywny
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Zmienne: <code className="font-mono font-bold text-slate-700">TELEGRAM_BOT_TOKEN</code> +{" "}
                <code className="font-mono font-bold text-slate-700">TELEGRAM_CHAT_ID</code>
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
                Bot Token do testu (opcjonalnie — puste = używa Cloudflare Env)
              </label>
              <input
                type="password"
                value={tgToken}
                onChange={(e) => setTgToken(e.target.value)}
                placeholder="123456789:ABCdef..."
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
                <span>{tgResult.ok ? tgResult.reply : tgResult.error}</span>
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
          <strong>Bezpieczeństwo:</strong> Wklejone tutaj klucze testowe zapisują się wyłącznie lokalnie w Twojej przeglądarce administratora. Aby produkcyjny Bot Lisek AI używał nowego klucza dla wszystkich gości, dodaj go w <strong>Cloudflare Workers → calkupdf → Settings → Variables and Secrets</strong> pod wskazaną nazwą zmiennej (np. <code>GEMINI_API_KEY</code>, <code>GROQ_API_KEY</code>).
        </p>
      </div>
    </div>
  );
}
