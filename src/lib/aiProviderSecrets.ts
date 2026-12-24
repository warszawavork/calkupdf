/**
 * Server-only strict allowlisted binding & secret resolver for AI Provider Manager.
 *
 * Security invariants:
 * - Only bindings listed in `ALLOWLISTED_SECRET_BINDINGS` can ever be inspected or resolved.
 * - NEVER performs dynamic `env[arbitraryUserInput]` lookups.
 * - NEVER returns raw secret values or partial masked strings to callers/UI.
 * - Supports:
 *   1. Cloudflare Secrets Store bindings (`{ get(): Promise<string> }`) via `getCloudflareContext({ async: true })`
 *   2. Classic Cloudflare Worker Secrets / `.dev.vars` (`process.env` or Worker `env` string)
 *   3. Native Cloudflare Workers AI bindings (`{ run(model, input): Promise<unknown> }`)
 */

import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  ALLOWLISTED_BINDINGS_BY_NAME,
  ALLOWLISTED_SECRET_BINDINGS,
  type ManagedAiProviderId,
} from "./aiProviderRegistry";
import type { BindingRuntimeInfo } from "./aiProviderManagerTypes";

export interface SecretsStoreBindingLike {
  get: () => Promise<string | null | undefined>;
}

export interface CloudflareAiBindingLike {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
}

export interface RuntimeEnvSources {
  processEnv?: Record<string, string | undefined>;
  cfEnv?: Record<string, unknown> | null;
}

function isSecretsStoreBinding(val: unknown): val is SecretsStoreBindingLike {
  return (
    Boolean(val) &&
    typeof val === "object" &&
    typeof (val as SecretsStoreBindingLike).get === "function"
  );
}

function isCloudflareAiBinding(val: unknown): val is CloudflareAiBindingLike {
  return (
    Boolean(val) &&
    typeof val === "object" &&
    typeof (val as CloudflareAiBindingLike).run === "function"
  );
}

async function resolveCloudflareEnv(
  override?: Record<string, unknown> | null
): Promise<Record<string, unknown> | null> {
  if (override !== undefined) return override;
  try {
    const ctx = await getCloudflareContext({ async: true });
    if (ctx?.env && typeof ctx.env === "object") {
      return ctx.env as unknown as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Inspects a single allowlisted binding name and returns ONLY metadata / boolean presence.
 * Never reads or leaks secret values when merely inspecting availability unless verifying
 * non-empty secret value inside Secrets Store (and never returns the value).
 */
export async function inspectAllowlistedBinding(
  bindingName: string,
  sources?: RuntimeEnvSources
): Promise<BindingRuntimeInfo | null> {
  const spec = ALLOWLISTED_BINDINGS_BY_NAME.get(bindingName);
  if (!spec) return null;

  const procEnv = sources?.processEnv ?? process.env;
  const cfEnv = await resolveCloudflareEnv(sources?.cfEnv);
  const cfVal = cfEnv ? cfEnv[spec.bindingName] : undefined;

  if (spec.mechanism === "cloudflare_ai_binding") {
    const present = isCloudflareAiBinding(cfVal);
    return {
      bindingName: spec.bindingName,
      provider: spec.provider,
      mechanism: spec.mechanism,
      available: present,
      runtimeSource: present ? "cloudflare_ai_binding" : "missing",
      environmentHint: spec.environmentHint,
      description: spec.description,
      legacyLisekManaged: spec.legacyLisekManaged,
    };
  }

  if (spec.mechanism === "cloudflare_secrets_store") {
    if (isSecretsStoreBinding(cfVal)) {
      return {
        bindingName: spec.bindingName,
        provider: spec.provider,
        mechanism: spec.mechanism,
        available: true,
        runtimeSource: "cloudflare_secrets_store",
        environmentHint: spec.environmentHint,
        description: spec.description,
        legacyLisekManaged: spec.legacyLisekManaged,
      };
    }
    // Local development fallback via .dev.vars / process.env for the exact allowlisted binding name
    const localStr = typeof procEnv[spec.bindingName] === "string" ? procEnv[spec.bindingName]?.trim() : "";
    if (localStr) {
      return {
        bindingName: spec.bindingName,
        provider: spec.provider,
        mechanism: spec.mechanism,
        available: true,
        runtimeSource: "worker_env",
        environmentHint: spec.environmentHint,
        description: spec.description,
        legacyLisekManaged: spec.legacyLisekManaged,
      };
    }
    return {
      bindingName: spec.bindingName,
      provider: spec.provider,
      mechanism: spec.mechanism,
      available: false,
      runtimeSource: "missing",
      environmentHint: spec.environmentHint,
      description: spec.description,
      legacyLisekManaged: spec.legacyLisekManaged,
    };
  }

  // Classic Worker Secret (string on cfEnv or process.env)
  const cfStr = typeof cfVal === "string" ? cfVal.trim() : "";
  const envStr = typeof procEnv[spec.bindingName] === "string" ? procEnv[spec.bindingName]?.trim() : "";
  const available = Boolean(cfStr || envStr);

  return {
    bindingName: spec.bindingName,
    provider: spec.provider,
    mechanism: spec.mechanism,
    available,
    runtimeSource: available ? "worker_env" : "missing",
    environmentHint: spec.environmentHint,
    description: spec.description,
    legacyLisekManaged: spec.legacyLisekManaged,
  };
}

/**
 * Inspects every allowlisted binding for the Admin Provider Manager dashboard.
 * Returns metadata + boolean availability ONLY. Zero secret values.
 */
export async function inspectAllAllowlistedBindings(
  sources?: RuntimeEnvSources
): Promise<BindingRuntimeInfo[]> {
  const cfEnv = await resolveCloudflareEnv(sources?.cfEnv);
  const resolvedSources: RuntimeEnvSources = {
    processEnv: sources?.processEnv ?? process.env,
    cfEnv,
  };

  const results: BindingRuntimeInfo[] = [];
  for (const spec of ALLOWLISTED_SECRET_BINDINGS) {
    const info = await inspectAllowlistedBinding(spec.bindingName, resolvedSources);
    if (info) results.push(info);
  }
  return results;
}

export type ResolvedSecretHandle =
  | {
      ok: true;
      kind: "api_key";
      secretValue: string;
      runtimeSource: "cloudflare_secrets_store" | "worker_env";
    }
  | {
      ok: true;
      kind: "cloudflare_ai_binding";
      aiBinding: CloudflareAiBindingLike;
      runtimeSource: "cloudflare_ai_binding";
    }
  | {
      ok: false;
      reason: "NOT_ALLOWLISTED" | "PROVIDER_MISMATCH" | "MISSING_BINDING" | "MISSING_SECRET";
    };

/**
 * Resolves a secret or AI binding ONLY on the server for allowlisted provider operations.
 * Callers MUST NEVER return, log, or serialize `secretValue`.
 */
export async function resolveAllowlistedSecretHandle(
  provider: ManagedAiProviderId,
  bindingName: string,
  sources?: RuntimeEnvSources
): Promise<ResolvedSecretHandle> {
  const spec = ALLOWLISTED_BINDINGS_BY_NAME.get(bindingName);
  if (!spec) {
    return { ok: false, reason: "NOT_ALLOWLISTED" };
  }
  if (spec.provider !== provider) {
    return { ok: false, reason: "PROVIDER_MISMATCH" };
  }

  const procEnv = sources?.processEnv ?? process.env;
  const cfEnv = await resolveCloudflareEnv(sources?.cfEnv);
  const cfVal = cfEnv ? cfEnv[spec.bindingName] : undefined;

  if (spec.mechanism === "cloudflare_ai_binding") {
    if (isCloudflareAiBinding(cfVal)) {
      return {
        ok: true,
        kind: "cloudflare_ai_binding",
        aiBinding: cfVal,
        runtimeSource: "cloudflare_ai_binding",
      };
    }
    return { ok: false, reason: "MISSING_BINDING" };
  }

  if (spec.mechanism === "cloudflare_secrets_store") {
    if (isSecretsStoreBinding(cfVal)) {
      try {
        const fetched = await cfVal.get();
        const trimmed = typeof fetched === "string" ? fetched.trim() : "";
        if (!trimmed) {
          return { ok: false, reason: "MISSING_SECRET" };
        }
        return {
          ok: true,
          kind: "api_key",
          secretValue: trimmed,
          runtimeSource: "cloudflare_secrets_store",
        };
      } catch {
        return { ok: false, reason: "MISSING_SECRET" };
      }
    }
    // Local dev fallback via .dev.vars / process.env when running outside Cloudflare Workers
    const localStr = typeof procEnv[spec.bindingName] === "string" ? procEnv[spec.bindingName]?.trim() : "";
    if (localStr) {
      return {
        ok: true,
        kind: "api_key",
        secretValue: localStr,
        runtimeSource: "worker_env",
      };
    }
    return { ok: false, reason: "MISSING_BINDING" };
  }

  // Classic Worker Secret
  const cfStr = typeof cfVal === "string" ? cfVal.trim() : "";
  const envStr = typeof procEnv[spec.bindingName] === "string" ? procEnv[spec.bindingName]?.trim() : "";
  const finalSecret = cfStr || envStr;
  if (!finalSecret) {
    return { ok: false, reason: "MISSING_SECRET" };
  }
  return {
    ok: true,
    kind: "api_key",
    secretValue: finalSecret,
    runtimeSource: "worker_env",
  };
}
