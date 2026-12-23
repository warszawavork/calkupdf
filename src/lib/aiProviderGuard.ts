/**
 * Strict allowlist and SSRF protection utilities for server-side AI / notification provider tests.
 *
 * Security invariants:
 * - Only fixed, trusted HTTPS upstream API endpoints are allowed.
 * - Arbitrary user-supplied URLs (`baseUrl`, `url`, `endpoint`, etc.) and `custom` provider are forbidden.
 * - Private, loopback, link-local, metadata, and internal hostnames/IPs are explicitly blocked.
 * - Upstream errors are mapped to safe generic messages so secrets or raw upstream payloads never leak.
 */

export const ALLOWED_ADMIN_TEST_PROVIDERS = [
  "gemini",
  "groq",
  "openai",
  "openrouter",
  "anthropic",
  "telegram",
  "telegram_webhook",
] as const;

export type AllowedAdminTestProvider = (typeof ALLOWED_ADMIN_TEST_PROVIDERS)[number];

export type AllowedAiProvider = Exclude<
  AllowedAdminTestProvider,
  "telegram" | "telegram_webhook"
>;

export const TRUSTED_PROVIDER_HOSTS: Readonly<Record<AllowedAdminTestProvider, string>> = {
  gemini: "generativelanguage.googleapis.com",
  groq: "api.groq.com",
  openai: "api.openai.com",
  openrouter: "openrouter.ai",
  anthropic: "api.anthropic.com",
  telegram: "api.telegram.org",
  telegram_webhook: "api.telegram.org",
};

export const TRUSTED_OPENAI_COMPAT_ENDPOINTS: Readonly<
  Record<"groq" | "openai" | "openrouter", string>
> = {
  groq: "https://api.groq.com/openai/v1/chat/completions",
  openai: "https://api.openai.com/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
};

export const DEFAULT_PROVIDER_MODELS: Readonly<Record<AllowedAiProvider, string>> = {
  gemini: "gemini-flash-lite-latest",
  groq: "openai/gpt-oss-20b",
  openai: "gpt-4o-mini",
  openrouter: "google/gemini-2.0-flash-001",
  anthropic: "claude-3-5-haiku-latest",
};

const ALLOWED_PROVIDER_SET: ReadonlySet<string> = new Set(ALLOWED_ADMIN_TEST_PROVIDERS);

const FORBIDDEN_URL_BODY_FIELDS = [
  "baseUrl",
  "baseurl",
  "base_url",
  "url",
  "endpoint",
  "targetUrl",
  "target_url",
  "host",
  "hostname",
] as const;

export function parseAllowedProvider(raw: unknown): AllowedAdminTestProvider | null {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  if (!ALLOWED_PROVIDER_SET.has(normalized)) return null;
  return normalized as AllowedAdminTestProvider;
}

/**
 * Returns true if the request body attempts to specify any custom URL/host override.
 */
export function hasForbiddenUrlOverride(body: Record<string, unknown>): boolean {
  for (const field of FORBIDDEN_URL_BODY_FIELDS) {
    const val = body[field];
    if (val !== undefined && val !== null && String(val).trim().length > 0) {
      return true;
    }
  }
  return false;
}

function parseIpv4Octets(host: string): [number, number, number, number] | null {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return null;
  const nums = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
  ] as [number, number, number, number];
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}

function isPrivateOrSpecialIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8 ("this network")
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 192 && b === 0) return true; // 192.0.0.0/16 (IETF / TEST-NET-1)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a >= 224) return true; // multicast & reserved
  return false;
}

/**
 * Checks whether a hostname or IP literal points to localhost, private networks,
 * link-local / cloud metadata endpoints, or internal/non-FQDN targets.
 */
export function isBlockedHostnameOrIp(rawHostname: string): boolean {
  const host = rawHostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;

  // Strip IPv6 brackets if present
  const unwrapped = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;

  if (
    unwrapped === "localhost" ||
    unwrapped.endsWith(".localhost") ||
    unwrapped.endsWith(".local") ||
    unwrapped.endsWith(".internal") ||
    unwrapped.endsWith(".localdomain") ||
    unwrapped.endsWith(".home.arpa") ||
    unwrapped === "metadata.google.internal" ||
    unwrapped === "metadata" ||
    unwrapped === "instance-data"
  ) {
    return true;
  }

  // Block raw IPv6 addresses (loopback ::1, ULA fc00::/7, link-local fe80::/10, IPv4-mapped ::ffff:...)
  if (unwrapped.includes(":")) {
    return true;
  }

  // Block pure decimal / hex / octal IP representations (e.g. 2130706433, 0x7f000001, 0177.0.0.1)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(unwrapped)) {
    return true;
  }
  if (/^[0-9a-fx.]+$/i.test(unwrapped) && unwrapped.includes(".")) {
    const octets = parseIpv4Octets(unwrapped);
    if (!octets) return true; // malformed or hex/octal IP notation
    return isPrivateOrSpecialIpv4(octets);
  }

  // Block single-label hostnames (no dot)
  if (!unwrapped.includes(".")) {
    return true;
  }

  return false;
}

/**
 * Validates that an outbound URL is strictly HTTPS, has no embedded credentials,
 * uses default port 443, is not a blocked internal/private address, and matches
 * the exact allowlisted hostname.
 */
export function validateTrustedHttpsUrl(
  rawUrl: string,
  expectedHostname: string
): { ok: true; url: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "INVALID_URL" };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "NON_HTTPS" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "CREDENTIALS_IN_URL" };
  }
  if (parsed.port && parsed.port !== "443") {
    return { ok: false, reason: "NON_STANDARD_PORT" };
  }

  const host = parsed.hostname.toLowerCase();
  if (isBlockedHostnameOrIp(host)) {
    return { ok: false, reason: "BLOCKED_HOST" };
  }

  if (host !== expectedHostname.toLowerCase()) {
    return { ok: false, reason: "UNTRUSTED_HOST" };
  }

  return { ok: true, url: parsed };
}

/**
 * Strict validation for AI model identifiers (prevents path traversal or URL injection in Gemini URL).
 */
export function validateModelName(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === "") return "";
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length > 80) return null;
  if (trimmed.includes("..") || /[?#\s@\\]/.test(trimmed)) return null;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,79}$/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Strict validation for Telegram Bot Token (`<digits>:<secret>`), preventing path/URL injection.
 */
export function isValidTelegramBotToken(token: string): boolean {
  return /^\d{5,15}:[A-Za-z0-9_-]{20,80}$/.test(token);
}

/**
 * Strict validation for Telegram Chat ID (numeric user/group/channel ID).
 */
export function isValidTelegramChatId(chatId: string): boolean {
  return /^-?\d{1,20}$/.test(chatId);
}

/**
 * Builds the validated public webhook URL for Telegram `setWebhook`.
 * Ensures the webhook URL is always HTTPS on a public non-blocked domain.
 */
export function resolveSafeTelegramWebhookUrl(siteUrlRaw?: string): string | null {
  const candidate = (siteUrlRaw || "https://calcupdf.com").trim().replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(`${candidate}/api/telegram-webhook`);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== "443") return null;
  if (isBlockedHostnameOrIp(parsed.hostname)) return null;
  return parsed.toString();
}

/**
 * Maps upstream HTTP error status codes to safe generic Polish messages without
 * reflecting raw upstream response bodies (which may echo keys or internal details).
 */
export function mapProviderHttpError(provider: AllowedAdminTestProvider, status: number): string {
  if (status === 401 || status === 403) {
    return `Dostawca (${provider}) odrzucił klucz lub uprawnienia (HTTP ${status}).`;
  }
  if (status === 404) {
    return `Nie znaleziono wskazanego modelu lub zasobu u dostawcy (${provider}, HTTP 404).`;
  }
  if (status === 429) {
    return `Przekroczono limit zapytań u dostawcy (${provider}, HTTP 429).`;
  }
  if (status >= 500) {
    return `Usługa dostawcy (${provider}) jest chwilowo niedostępna (HTTP ${status}).`;
  }
  return `Test dostawcy (${provider}) zakończył się błędem (HTTP ${status}).`;
}
