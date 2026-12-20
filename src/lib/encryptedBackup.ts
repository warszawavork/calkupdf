export interface EncryptedCalcuPdfEnvelope {
  format: "calcupdf-encrypted-backup";
  version: 1;
  algorithm: "AES-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  createdAt: string;
}

const PBKDF2_ITERATIONS = 120_000;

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

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(b64, "base64");
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  const binary = atob(b64);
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
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export function isEncryptedBackupEnvelope(raw: unknown): raw is EncryptedCalcuPdfEnvelope {
  if (!raw || typeof raw !== "object") return false;
  const o = raw as Record<string, unknown>;
  return (
    o.format === "calcupdf-encrypted-backup" &&
    o.version === 1 &&
    o.algorithm === "AES-GCM" &&
    typeof o.saltB64 === "string" &&
    typeof o.ivB64 === "string" &&
    typeof o.ciphertextB64 === "string"
  );
}

export async function encryptBackupPayload(
  plaintextJson: string,
  password: string
): Promise<string> {
  const trimmed = password.trim();
  if (trimmed.length < 4) {
    throw new Error("PASSWORD_TOO_SHORT");
  }
  const subtle = getSubtleCrypto();
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const key = await deriveAesKey(trimmed, salt, PBKDF2_ITERATIONS);
  const encoded = new TextEncoder().encode(plaintextJson);
  const cipherBuffer = await subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);

  const envelope: EncryptedCalcuPdfEnvelope = {
    format: "calcupdf-encrypted-backup",
    version: 1,
    algorithm: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    createdAt: new Date().toISOString(),
  };

  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackupPayload(
  rawEnvelopeJson: string,
  password: string
): Promise<string> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawEnvelopeJson);
  } catch {
    throw new Error("INVALID_FILE");
  }
  if (!isEncryptedBackupEnvelope(parsed)) {
    throw new Error("INVALID_ENVELOPE");
  }
  const trimmed = password.trim();
  if (!trimmed) {
    throw new Error("PASSWORD_REQUIRED");
  }

  const subtle = getSubtleCrypto();
  const salt = base64ToBytes(parsed.saltB64);
  const iv = base64ToBytes(parsed.ivB64);
  const ciphertext = base64ToBytes(parsed.ciphertextB64);
  const iterations =
    Number.isFinite(parsed.iterations) && parsed.iterations >= 10_000
      ? Math.min(parsed.iterations, 600_000)
      : PBKDF2_ITERATIONS;

  const key = await deriveAesKey(trimmed, salt, iterations);
  try {
    const plainBuffer = await subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error("WRONG_PASSWORD_OR_CORRUPTED");
  }
}
