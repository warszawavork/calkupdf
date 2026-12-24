"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  KeyRound,
  Layers,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import {
  AI_PROVIDER_LIST,
  AI_PROVIDER_REGISTRY,
  getAllowlistedBindingsForProvider,
  getModelsForProvider,
  type ManagedAiProviderId,
  type ProviderQuotaScope,
} from "@/lib/aiProviderRegistry";
import {
  slugifyQuotaGroupId,
  type BindingRuntimeInfo,
  type KeyEnvironment,
  type KeyUsageRole,
  type ProviderKeyInput,
  type ProviderKeyRecord,
} from "@/lib/aiProviderManagerTypes";

interface KeyFormDrawerProps {
  initialRecord: ProviderKeyRecord | null;
  bindings: readonly BindingRuntimeInfo[];
  saving: boolean;
  errorMsg: string | null;
  onCancel: () => void;
  onSubmit: (input: ProviderKeyInput) => Promise<void>;
}

const INPUT_CLS =
  "w-full rounded-xl border border-[#20252B]/15 bg-[#F6F3EE]/60 px-3.5 py-2.5 text-sm font-medium text-[#20252B] placeholder:text-[#20252B]/40 focus:border-[#A94D0E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E98636]/20";
const LABEL_CLS = "mb-1.5 block text-xs font-bold text-[#20252B]/80";

export function AdminAiKeyFormDrawer({
  initialRecord,
  bindings,
  saving,
  errorMsg,
  onCancel,
  onSubmit,
}: KeyFormDrawerProps) {
  const defaultProvider: ManagedAiProviderId = initialRecord?.provider ?? "gemini";
  const initialProviderBindings = getAllowlistedBindingsForProvider(defaultProvider);

  const [provider, setProvider] = useState<ManagedAiProviderId>(defaultProvider);
  const [displayName, setDisplayName] = useState(initialRecord?.displayName ?? "");
  const [accountLabel, setAccountLabel] = useState(initialRecord?.accountLabel ?? "");
  const [projectLabel, setProjectLabel] = useState(initialRecord?.projectLabel ?? "");
  const [environment, setEnvironment] = useState<KeyEnvironment>(
    initialRecord?.environment ?? "production"
  );
  const [usageRole, setUsageRole] = useState<KeyUsageRole>(
    initialRecord?.usageRole ?? "primary"
  );
  const [secretBindingName, setSecretBindingName] = useState(
    initialRecord?.secretBindingName ?? initialProviderBindings[0]?.bindingName ?? ""
  );
  const [secretReference, setSecretReference] = useState(
    initialRecord?.secretReference ??
      `cf-binding://${initialProviderBindings[0]?.bindingName ?? ""}`
  );
  const [priority, setPriority] = useState(initialRecord?.priority ?? 10);
  const [isPrimary, setIsPrimary] = useState(initialRecord?.isPrimary ?? false);
  const [enabled, setEnabled] = useState(initialRecord?.enabled ?? true);
  const [quotaScope, setQuotaScope] = useState<ProviderQuotaScope>(
    initialRecord?.quotaScope ?? AI_PROVIDER_REGISTRY[defaultProvider].defaultQuotaScope
  );
  const [quotaGroupLabel, setQuotaGroupLabel] = useState(
    initialRecord?.quotaGroupLabel ?? ""
  );
  const [quotaGroupId, setQuotaGroupId] = useState(initialRecord?.quotaGroupId ?? "");
  const [allowedModels, setAllowedModels] = useState<string[]>(
    initialRecord?.allowedModels ?? []
  );
  const [notes, setNotes] = useState(initialRecord?.notes ?? "");
  const [showCfGuide, setShowCfGuide] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const providerSpec = AI_PROVIDER_REGISTRY[provider];
  const providerBindings = useMemo(
    () => getAllowlistedBindingsForProvider(provider),
    [provider]
  );
  const providerModels = useMemo(() => getModelsForProvider(provider), [provider]);

  const selectedBindingRuntime = useMemo(
    () => bindings.find((b) => b.bindingName === secretBindingName) ?? null,
    [bindings, secretBindingName]
  );

  const handleProviderChange = (nextProvider: ManagedAiProviderId) => {
    setProvider(nextProvider);
    const nextBindings = getAllowlistedBindingsForProvider(nextProvider);
    const firstBinding = nextBindings[0]?.bindingName ?? "";
    setSecretBindingName(firstBinding);
    setSecretReference(firstBinding ? `cf-binding://${firstBinding}` : "");
    setQuotaScope(AI_PROVIDER_REGISTRY[nextProvider].defaultQuotaScope);
    setAllowedModels([]);
  };

  const toggleModel = (modelId: string) => {
    setAllowedModels((prev) =>
      prev.includes(modelId) ? prev.filter((m) => m !== modelId) : [...prev, modelId]
    );
  };

  const cfCliSnippet =
    provider === "cloudflare_workers_ai"
      ? `# wrangler.jsonc - dodaj natywny binding Workers AI:\n"ai": { "binding": "${secretBindingName || "AI"}" }`
      : `# 1. Utworz sekret w Cloudflare Secrets Store (wymaga uprawnien wlasciciela):\nnpx wrangler secrets-store secret create <STORE_ID> --name ${secretBindingName || "SS_GEMINI_PRIMARY"} --scopes workers --remote\n\n# 2. Dodaj binding w wrangler.jsonc (wymaga nowego wdrozenia Workera):\n"secrets_store_secrets": [\n  { "binding": "${secretBindingName || "SS_GEMINI_PRIMARY"}", "store_id": "<STORE_ID>", "secret_name": "${secretBindingName || "SS_GEMINI_PRIMARY"}" }\n]`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedGroupLabel =
      quotaGroupLabel.trim() || `${providerSpec.shortName} - ${projectLabel.trim() || "Glowny projekt"}`;
    const resolvedGroupId =
      quotaGroupId.trim() ||
      slugifyQuotaGroupId(`${provider}-${quotaScope}-${projectLabel.trim() || "default"}`);

    await onSubmit({
      ...(initialRecord ? { id: initialRecord.id } : {}),
      displayName: displayName.trim(),
      provider,
      accountLabel: accountLabel.trim(),
      projectLabel: projectLabel.trim() || "Domyslny projekt",
      environment,
      usageRole,
      secretReference: secretReference.trim() || `cf-binding://${secretBindingName}`,
      secretBindingName,
      enabled,
      isPrimary,
      priority: Number(priority),
      allowedModels,
      quotaScope,
      quotaGroupId: resolvedGroupId,
      quotaGroupLabel: resolvedGroupLabel,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="rounded-2xl border border-[#A94D0E]/30 bg-white p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#20252B]/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-[#20252B]">
              {initialRecord
                ? `Edycja profilu klucza: ${initialRecord.displayName}`
                : "Dodaj nowy profil klucza / bindingu AI (metadane)"}
            </h3>
            <p className="text-xs text-[#20252B]/65">
              Mozesz dodawac wiele niezaleznych profili dla tego samego dostawcy (konto glowne, zapasowe, projektowe, testowe).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1.5 text-[#20252B]/50 hover:bg-[#F6F3EE] hover:text-[#20252B] cursor-pointer"
          aria-label="Zamknij formularz"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Mandatory non-secret security notice */}
      <div className="flex items-start gap-3 rounded-xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/55 p-3.5 text-xs text-[#1F4E4A]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="leading-relaxed font-semibold">
          Wartość klucza API nie jest wprowadzana do tego formularza. Sekret należy utworzyć i powiązać z Workerem w kontrolowanym procesie Cloudflare.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs font-semibold text-rose-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        {/* Identity & Provider */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className={LABEL_CLS}>Wlasna nazwa klucza (Display name) *</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={90}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="np. Gemini - Glowne konto CalcuPDF"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Dostawca AI (Provider) *</label>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as ManagedAiProviderId)}
              className={INPUT_CLS}
            >
              {AI_PROVIDER_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName} ({p.integrationType === "cloudflare_binding" ? "Binding" : "API Key"})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={LABEL_CLS}>Srodowisko (Environment) *</label>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as KeyEnvironment)}
              className={INPUT_CLS}
            >
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLS}>Etykieta konta (Account label) *</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={accountLabel}
              onChange={(e) => setAccountLabel(e.target.value)}
              placeholder="np. CalcuPDF Prod Billing / Konto zapasowe"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Etykieta projektu (Project label)</label>
            <input
              type="text"
              maxLength={80}
              value={projectLabel}
              onChange={(e) => setProjectLabel(e.target.value)}
              placeholder="np. calcupdf-ai-prod-01"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Typ zastosowania (Role)</label>
            <select
              value={usageRole}
              onChange={(e) => setUsageRole(e.target.value as KeyUsageRole)}
              className={INPUT_CLS}
            >
              <option value="primary">Glowny (Primary)</option>
              <option value="backup">Zapasowy (Backup)</option>
              <option value="project">Projekt dodatkowy</option>
              <option value="testing">Testowy / Staging</option>
            </select>
          </div>
        </div>

        {/* Secret binding (strict allowlist only) */}
        <div className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/55 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#A94D0E]" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#20252B]">
                Powiazanie sekretu Cloudflare (strict allowlist)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCfGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#20252B]/15 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
            >
              <Terminal className="h-3.5 w-3.5 text-[#A94D0E]" />
              {showCfGuide ? "Ukryj instrukcje Cloudflare" : "Instrukcja Cloudflare Secrets Store"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLS}>Allowlistowany binding Workera *</label>
              <select
                value={secretBindingName}
                onChange={(e) => {
                  const next = e.target.value;
                  setSecretBindingName(next);
                  setSecretReference(`cf-binding://${next}`);
                }}
                className={`${INPUT_CLS} font-mono text-xs`}
              >
                {providerBindings.map((b) => {
                  const rt = bindings.find((x) => x.bindingName === b.bindingName);
                  const statusText = rt?.available ? "DOSTEPNY NA SERWERZE" : "BRAK BINDINGU";
                  return (
                    <option key={b.bindingName} value={b.bindingName}>
                      {b.bindingName} [{b.mechanism === "cloudflare_secrets_store" ? "Secrets Store" : b.mechanism === "cloudflare_ai_binding" ? "AI Binding" : "Worker Secret"} - {statusText}]
                    </option>
                  );
                })}
              </select>
              {selectedBindingRuntime && (
                <p className="mt-1.5 text-[11px] text-[#20252B]/70">
                  {selectedBindingRuntime.description}{" "}
                  <strong className={selectedBindingRuntime.available ? "text-[#1F4E4A]" : "text-[#A94D0E]"}>
                    {selectedBindingRuntime.available
                      ? `Wykryto (${selectedBindingRuntime.runtimeSource}).`
                      : "Obecnie brak w srodowisku serwera (status po zapisaniu: Missing secret)."}
                  </strong>
                </p>
              )}
            </div>

            <div>
              <label className={LABEL_CLS}>Alias referencji sekretu (Secret reference)</label>
              <input
                type="text"
                maxLength={96}
                value={secretReference}
                onChange={(e) => setSecretReference(e.target.value)}
                placeholder="np. cf-secrets-store://calcupdf/gemini-main"
                className={`${INPUT_CLS} font-mono text-xs`}
              />
              <p className="mt-1.5 text-[11px] text-[#20252B]/60">
                Wylacznie czytelny alias referencji. Wartosc sekretu nigdy nie opuszcza Cloudflare.
              </p>
            </div>
          </div>

          {showCfGuide && (
            <div className="rounded-xl border border-[#20252B]/15 bg-[#20252B] p-4 text-[#F6F3EE] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#E98636]">
                  Kontrolowany proces dodania sekretu (7 krokow)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(cfCliSnippet);
                    setCopiedCmd(true);
                    window.setTimeout(() => setCopiedCmd(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
                >
                  {copiedCmd ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedCmd ? "Skopiowano" : "Kopiuj szablon"}
                </button>
              </div>
              <ol className="list-decimal pl-4 text-[11.5px] leading-relaxed text-[#F6F3EE]/85 space-y-1">
                <li>Zarejestruj profil metadanych tutaj (nazwa, konto, projekt, allowlistowany binding).</li>
                <li>Utworz sekret recznie w Cloudflare Dashboard (Secrets Store / Worker Secrets) lub przez Wrangler CLI.</li>
                <li>Dodaj wpis bindingu do <code className="font-mono text-[#E98636]">wrangler.jsonc</code>.</li>
                <li>Nowy binding wymaga wdrozenia nowej wersji Workera (nie aktywuje sie wylacznie przez UI).</li>
                <li>Po wdrozeniu odswiez panel i uruchom reczny przycisk &quot;Test polaczenia&quot;.</li>
              </ol>
              <pre className="overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-[11px] text-emerald-300">
                {cfCliSnippet}
              </pre>
            </div>
          )}
        </div>

        {/* Quota Group & Priority */}
        <div className="rounded-xl border border-[#20252B]/10 bg-[#F6F3EE]/55 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#1F4E4A]" />
            <span className="text-xs font-extrabold uppercase tracking-wide text-[#20252B]">
              Quota Group (wspolne limity) i priorytet routingu
            </span>
          </div>
          <p className="text-[11.5px] leading-relaxed text-[#20252B]/70">
            <Info className="mr-1 inline h-3.5 w-3.5 text-[#1F4E4A]" />
            {providerSpec.quotaGovernanceNote}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={LABEL_CLS}>Zakres limitu (Quota scope)</label>
              <select
                value={quotaScope}
                onChange={(e) => setQuotaScope(e.target.value as ProviderQuotaScope)}
                className={INPUT_CLS}
              >
                <option value="project">Project (np. Google Cloud Project)</option>
                <option value="organization">Organization (np. Groq Org)</option>
                <option value="account">Account (np. Cloudflare / OpenRouter)</option>
                <option value="key">Key (limit per pojedynczy klucz)</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>Nazwa grupy limitow (Quota group label)</label>
              <input
                type="text"
                maxLength={90}
                value={quotaGroupLabel}
                onChange={(e) => setQuotaGroupLabel(e.target.value)}
                placeholder={`np. ${providerSpec.shortName} - Projekt Glowny`}
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>ID grupy limitow (Quota group ID)</label>
              <input
                type="text"
                maxLength={64}
                value={quotaGroupId}
                onChange={(e) => setQuotaGroupId(e.target.value)}
                placeholder="auto z dostawcy i projektu"
                className={`${INPUT_CLS} font-mono text-xs`}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Priorytet (1 = najwyzszy) *</label>
              <input
                type="number"
                required
                min={1}
                max={999}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className={`${INPUT_CLS} tabular-nums`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-[#20252B]/30 accent-[#A94D0E]"
              />
              Profil wlaczony (Enabled)
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => {
                  setIsPrimary(e.target.checked);
                  if (e.target.checked) setUsageRole("primary");
                }}
                className="h-4 w-4 rounded border-[#20252B]/30 accent-[#A94D0E]"
              />
              Ustaw jako klucz glowny dla {providerSpec.shortName} / {environment} (atomowa zmiana)
            </label>
          </div>
        </div>

        {/* Allowed models allowlist */}
        <div className="space-y-2">
          <label className={LABEL_CLS}>
            Dozwolone modele dla tego klucza (puste = wszystkie zatwierdzone modele katalogowe {providerSpec.shortName})
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {providerModels.map((m) => {
              const checked = allowedModels.includes(m.modelId);
              return (
                <button
                  key={m.modelId}
                  type="button"
                  onClick={() => toggleModel(m.modelId)}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    checked
                      ? "border-[#A94D0E] bg-[#A94D0E]/5"
                      : "border-[#20252B]/12 bg-white hover:border-[#20252B]/30"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#20252B]">{m.displayName}</div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-[#20252B]/60">
                      {m.modelId}
                    </div>
                  </div>
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      checked
                        ? "border-[#A94D0E] bg-[#A94D0E] text-white"
                        : "border-[#20252B]/20 bg-[#F6F3EE]"
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className={LABEL_CLS}>Notatka operacyjna (bez danych poufnych)</label>
          <input
            type="text"
            maxLength={240}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="np. Konto rozliczeniowe dla przyszlych Asystentow B2B"
            className={INPUT_CLS}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#20252B]/10 pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="rounded-xl border border-[#20252B]/15 bg-white px-4 py-2.5 text-xs font-bold text-[#20252B] hover:bg-[#F6F3EE] cursor-pointer"
          >
            Anuluj
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#20252B] px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#A94D0E] disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Waliduje i zapisuje..." : initialRecord ? "Zapisz zmiany profilu" : "Zarejestruj profil klucza"}
          </button>
        </div>
      </form>
    </div>
  );
}

interface ArchiveConfirmProps {
  record: ProviderKeyRecord;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function AdminAiArchiveConfirmModal({
  record,
  busy,
  onCancel,
  onConfirm,
}: ArchiveConfirmProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Potwierdzenie archiwizacji profilu klucza"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#20252B]/15 bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#A94D0E]">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-[#20252B]">
              Archiwizowac profil klucza?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#20252B]/70">
              Profil <strong className="text-[#20252B]">{record.displayName}</strong> ({record.secretBindingName}) zostanie wylaczony i przeniesiony do archiwum. Rzeczywisty sekret w Cloudflare NIE zostanie usuniety.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-[#20252B]/10 pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-xl border border-[#20252B]/15 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#F6F3EE] cursor-pointer"
          >
            Anuluj
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className="rounded-xl bg-[#A94D0E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#20252B] disabled:opacity-60 cursor-pointer"
          >
            {busy ? "Archiwizuje..." : "Tak, archiwizuj profil"}
          </button>
        </div>
      </div>
    </div>
  );
}
