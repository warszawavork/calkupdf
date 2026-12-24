/**
 * Client-side authenticated backup encryption using Web Crypto API (P0-04).
 *
 * Security design:
 * - Current output format: v2 (`calcupdf-encrypted-backup`, `version: 2`).
 * - Cipher: AES-256-GCM with 128-bit authentication tag and unique random 96-bit (12 B) IV.
 * - KDF: PBKDF2-HMAC-SHA256 with unique random 128-bit (16 B) salt and 600,000 iterations
 *   (OWASP Password Storage Cheat Sheet recommendation; benchmarked at ~125 ms avg in Node).
 * - Additional Authenticated Data (AAD) in v2 cryptographically binds format, version,
 *   schemaId, algorithm, kdf, iterations, saltB64, ivB64, createdAt, and appVersion to
 *   the ciphertext - preventing silent algorithm/metadata tampering or downgrade attacks.
 * - Strictly preserves read-only decryption for legacy v1 envelopes (without AAD,
 *   100,000-600,000 iterations) so users never lose older encrypted backups.
 * - Rejects malformed Base64, wrong salt/IV lengths, invalid UTF-8, oversized files,
 *   and excessive PBKDF2 iteration counts BEFORE calling Web Crypto PBKDF2.
 * - Never stores passwords in localStorage, IndexedDB, files, or logs.
 */

export const ENCRYPTED_BACKUP_FORMAT = "calcupdf-encrypted-backup";
export const ENCRYPTED_BACKUP_CURRENT_VERSION = 2;
export const ENCRYPTED_BACKUP_LEGACY_VERSION = 1;
export const ENCRYPTED_BACKUP_SCHEMA_ID = "calcupdf-backup-v3";
export const ENCRYPTED_BACKUP_APP_VERSION = "0.1.0";

export const PBKDF2_ITERATIONS_V2 = 600_000;
export const PBKDF2_MIN_ITERATIONS_V1_LEGACY = 100_000;
export const PBKDF2_MIN_ITERATIONS_V2 = 600_000;
export const PBKDF2_MAX_ITERATIONS = 600_000;

export const AES_GCM_KEY_BITS = 256;
export const AES_GCM_TAG_BITS = 128;
export const AES_GCM_IV_BYTES = 12; // 96-bit standard NIST/MDN IV
export const PBKDF2_SALT_BYTES = 16; // 128-bit random salt

// Encrypted base64 overhead over a 5 MB plaintext payload
export const MAX_ENCRYPTED_ENVELOPE_BYTES = 8 * 1024 * 1024; // 8 MB hard cap
export const MIN_BACKUP_PASSWORD_LENGTH = 8;
export const MAX_BACKUP_PASSWORD_LENGTH = 512;

export interface EncryptedCalcuPdfEnvelopeV1 {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  version: 1;
  algorithm: "AES-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  createdAt: string;
}

export interface EncryptedCalcuPdfEnvelopeV2 {
  format: typeof ENCRYPTED_BACKUP_FORMAT;
  version: 2;
  schemaId: typeof ENCRYPTED_BACKUP_SCHEMA_ID;
  appVersion: string;
  backupType: "encrypted-workspace";
  algorithm: "AES-GCM";
  keyLengthBits: 256;
  tagLengthBits: 128;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  createdAt: string;
}

export type EncryptedCalcuPdfEnvelope =
  | EncryptedCalcuPdfEnvelopeV1
  | EncryptedCalcuPdfEnvelopeV2;

const STRICT_BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function strictBase64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof b64 !== "string" || b64.length === 0 || b64.length % 4 !== 0) {
    throw new Error("INVALID_BASE64");
  }
  if (!STRICT_BASE64_RE.test(b64)) {
    throw new Error("INVALID_BASE64");
  }
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(b64, "base64");
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  let binary: string;
  try {
    binary = atob(b64);
  } catch {
    throw new Error("INVALID_BASE64");
  }
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function getSubtleCrypto(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error("Web Crypto API is not available in this browser context.");
  }
  return c.subtle;
}

function buildCanonicalV2AadBytes(header: {
  format: string;
  version: number;
  schemaId: string;
  appVersion: string;
  backupType: string;
  algorithm: string;
  keyLengthBits: number;
  tagLengthBits: number;
  kdf: string;
  iterations: number;
  saltB64: string;
  ivB64: string;
  createdAt: string;
}): Uint8Array<ArrayBuffer> {
  const canonical = JSON.stringify([
    header.format,
    header.version,
    header.schemaId,
    header.appVersion,
    header.backupType,
    header.algorithm,
    header.keyLengthBits,
    header.tagLengthBits,
    header.kdf,
    header.iterations,
    header.saltB64,
    header.ivB64,
    header.createdAt,
  ]);
  const encoded = new TextEncoder().encode(canonical);
  const out = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  out.set(encoded);
  return out;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: AES_GCM_KEY_BITS },
    false,
    ["encrypt", "decrypt"]
  );
}

export function isEncryptedBackupEnvelope(
  raw: unknown
): raw is EncryptedCalcuPdfEnvelope {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const o = raw as Record<string, unknown>;
  if (o.format !== ENCRYPTED_BACKUP_FORMAT) return false;
  if (o.algorithm !== "AES-GCM") return false;
  if (o.kdf !== "PBKDF2-SHA256") return false;
  if (
    typeof o.saltB64 !== "string" ||
    typeof o.ivB64 !== "string" ||
    typeof o.ciphertextB64 !== "string" ||
    typeof o.iterations !== "number" ||
    !Number.isInteger(o.iterations)
  ) {
    return false;
  }

  if (o.version === 1) {
    return (
      o.iterations >= PBKDF2_MIN_ITERATIONS_V1_LEGACY &&
      o.iterations <= PBKDF2_MAX_ITERATIONS
    );
  }

  if (o.version === 2) {
    return (
      o.schemaId === ENCRYPTED_BACKUP_SCHEMA_ID &&
      typeof o.appVersion === "string" &&
      o.appVersion.length > 0 &&
      o.appVersion.length <= 32 &&
      o.backupType === "encrypted-workspace" &&
      o.keyLengthBits === AES_GCM_KEY_BITS &&
      o.tagLengthBits === AES_GCM_TAG_BITS &&
      o.iterations >= PBKDF2_MIN_ITERATIONS_V2 &&
      o.iterations <= PBKDF2_MAX_ITERATIONS &&
      typeof o.createdAt === "string" &&
      ISO_DATE_RE.test(o.createdAt)
    );
  }

  return false;
}

/**
 * Encrypts serialized backup JSON strictly inside the browser using AES-256-GCM (v2 + AAD)
 * and PBKDF2-HMAC-SHA256 (600,000 iterations).
 */
export async function encryptBackupPayload(
  plaintextJson: string,
  password: string,
  options?: { nowIso?: string; appVersion?: string }
): Promise<string> {
  if (typeof password !== "string") {
    throw new Error("PASSWORD_TOO_SHORT");
  }
  const normalizedPassword = password.normalize("NFC");
  if (normalizedPassword.trim().length < MIN_BACKUP_PASSWORD_LENGTH) {
    throw new Error("PASSWORD_TOO_SHORT");
  }
  if (normalizedPassword.length > MAX_BACKUP_PASSWORD_LENGTH) {
    throw new Error("PASSWORD_TOO_LONG");
  }

  const subtle = getSubtleCrypto();
  const salt = new Uint8Array(new ArrayBuffer(PBKDF2_SALT_BYTES));
  const iv = new Uint8Array(new ArrayBuffer(AES_GCM_IV_BYTES));
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const saltB64 = bytesToBase64(salt);
  const ivB64 = bytesToBase64(iv);
  const createdAt = options?.nowIso ?? new Date().toISOString();
  const appVersion = options?.appVersion ?? ENCRYPTED_BACKUP_APP_VERSION;

  const additionalData = buildCanonicalV2AadBytes({
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_CURRENT_VERSION,
    schemaId: ENCRYPTED_BACKUP_SCHEMA_ID,
    appVersion,
    backupType: "encrypted-workspace",
    algorithm: "AES-GCM",
    keyLengthBits: AES_GCM_KEY_BITS,
    tagLengthBits: AES_GCM_TAG_BITS,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS_V2,
    saltB64,
    ivB64,
    createdAt,
  });

  const key = await deriveAesKey(normalizedPassword, salt, PBKDF2_ITERATIONS_V2);
  const encoded = new TextEncoder().encode(plaintextJson);
  const cipherBuffer = await subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      tagLength: AES_GCM_TAG_BITS,
      additionalData,
    },
    key,
    encoded
  );

  const envelope: EncryptedCalcuPdfEnvelopeV2 = {
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_CURRENT_VERSION,
    schemaId: ENCRYPTED_BACKUP_SCHEMA_ID,
    appVersion,
    backupType: "encrypted-workspace",
    algorithm: "AES-GCM",
    keyLengthBits: AES_GCM_KEY_BITS,
    tagLengthBits: AES_GCM_TAG_BITS,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS_V2,
    saltB64,
    ivB64,
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    createdAt,
  };

  return JSON.stringify(envelope, null, 2);
}

/**
 * Decrypts a v2 (AAD-authenticated, 600k iterations) or legacy v1 encrypted backup envelope.
 * Rejects tampered metadata, oversized envelopes, bad salt/IV lengths, invalid Base64,
 * excessive KDF iterations, and invalid UTF-8 plaintext before returning.
 */
export async function decryptBackupPayload(
  rawEnvelopeJson: string,
  password: string
): Promise<string> {
  if (
    typeof rawEnvelopeJson !== "string" ||
    rawEnvelopeJson.length === 0 ||
    rawEnvelopeJson.length > MAX_ENCRYPTED_ENVELOPE_BYTES
  ) {
    throw new Error("INVALID_FILE");
  }

  let hasProtoKey = false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawEnvelopeJson, (k, v) => {
      if (k === "__proto__" || k === "constructor" || k === "prototype") {
        hasProtoKey = true;
        return undefined;
      }
      return v;
    });
  } catch {
    throw new Error("INVALID_FILE");
  }
  if (hasProtoKey || !parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("INVALID_ENVELOPE");
  }

  const rawObj = parsed as Record<string, unknown>;
  if (rawObj.format !== ENCRYPTED_BACKUP_FORMAT) {
    throw new Error("INVALID_ENVELOPE");
  }
  if (rawObj.version !== 1 && rawObj.version !== 2) {
    throw new Error("UNSUPPORTED_VERSION");
  }
  if (
    typeof rawObj.iterations !== "number" ||
    !Number.isInteger(rawObj.iterations) ||
    rawObj.iterations > PBKDF2_MAX_ITERATIONS ||
    rawObj.iterations <
      (rawObj.version === 2
        ? PBKDF2_MIN_ITERATIONS_V2
        : PBKDF2_MIN_ITERATIONS_V1_LEGACY)
  ) {
    throw new Error("INVALID_KDF_PARAMS");
  }
  if (!isEncryptedBackupEnvelope(parsed)) {
    throw new Error("INVALID_ENVELOPE");
  }

  if (typeof password !== "string" || !password.trim()) {
    throw new Error("PASSWORD_REQUIRED");
  }
  if (password.length > MAX_BACKUP_PASSWORD_LENGTH) {
    throw new Error("WRONG_PASSWORD_OR_CORRUPTED");
  }

  // Strictly validate Base64 and cryptographic parameter lengths BEFORE PBKDF2
  let salt: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  let ciphertext: Uint8Array<ArrayBuffer>;
  try {
    salt = strictBase64ToBytes(parsed.saltB64);
    iv = strictBase64ToBytes(parsed.ivB64);
    ciphertext = strictBase64ToBytes(parsed.ciphertextB64);
  } catch {
    throw new Error("WRONG_PASSWORD_OR_CORRUPTED");
  }

  if (
    salt.byteLength !== PBKDF2_SALT_BYTES ||
    iv.byteLength !== AES_GCM_IV_BYTES ||
    ciphertext.byteLength < AES_GCM_TAG_BITS / 8
  ) {
    throw new Error("WRONG_PASSWORD_OR_CORRUPTED");
  }

  const normalizedPassword = password.normalize("NFC");
  const subtle = getSubtleCrypto();
  const key = await deriveAesKey(normalizedPassword, salt, parsed.iterations);

  const decryptParams: AesGcmParams =
    parsed.version === 2
      ? {
          name: "AES-GCM",
          iv,
          tagLength: AES_GCM_TAG_BITS,
          additionalData: buildCanonicalV2AadBytes(parsed),
        }
      : {
          name: "AES-GCM",
          iv,
          tagLength: AES_GCM_TAG_BITS,
        };

  try {
    const plainBuffer = await subtle.decrypt(decryptParams, key, ciphertext);
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(plainBuffer);
    return decoded;
  } catch {
    // Legacy v1 backups created before NFC normalization might have used raw unnormalized password
    if (parsed.version === 1 && password !== normalizedPassword) {
      try {
        const legacyKey = await deriveAesKey(password, salt, parsed.iterations);
        const plainBuffer = await subtle.decrypt(
          { name: "AES-GCM", iv, tagLength: AES_GCM_TAG_BITS },
          legacyKey,
          ciphertext
        );
        return new TextDecoder("utf-8", { fatal: true }).decode(plainBuffer);
      } catch {
        throw new Error("WRONG_PASSWORD_OR_CORRUPTED");
      }
    }
    throw new Error("WRONG_PASSWORD_OR_CORRUPTED");
  }
}

export function getEncryptedEnvelopeVersion(rawEnvelopeJson: string): number | null {
  try {
    const obj = JSON.parse(rawEnvelopeJson) as Record<string, unknown>;
    if (obj && obj.format === ENCRYPTED_BACKUP_FORMAT && typeof obj.version === "number") {
      return obj.version;
    }
  } catch {
    /* ignore */
  }
  return null;
}
