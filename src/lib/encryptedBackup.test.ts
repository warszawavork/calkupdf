import test from "node:test";
import assert from "node:assert/strict";
import {
  AES_GCM_IV_BYTES,
  decryptBackupPayload,
  ENCRYPTED_BACKUP_FORMAT,
  encryptBackupPayload,
  getEncryptedEnvelopeVersion,
  isEncryptedBackupEnvelope,
  PBKDF2_ITERATIONS_V2,
} from "./encryptedBackup";

async function makeLegacyV1Envelope(plaintext: string, password: string, iterations = 120_000) {
  const enc = new TextEncoder();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const keyMat = await globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  const key = await globalThis.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    keyMat,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );
  const ct = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(plaintext)
  );
  return JSON.stringify({
    format: ENCRYPTED_BACKUP_FORMAT,
    version: 1,
    algorithm: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iterations,
    saltB64: Buffer.from(salt).toString("base64"),
    ivB64: Buffer.from(iv).toString("base64"),
    ciphertextB64: Buffer.from(new Uint8Array(ct)).toString("base64"),
    createdAt: "2026-06-01T10:00:00.000Z",
  });
}

test("v2 AES-256-GCM + AAD + OWASP 600k PBKDF2 round-trip with Unicode password", async () => {
  const sample = JSON.stringify({ hello: "CalcuPDF", count: 42, items: ["FV/2026/01"] });
  const password = "TajneHasłoŻółć!2026";
  const encrypted = await encryptBackupPayload(sample, password);

  const parsed = JSON.parse(encrypted);
  assert.equal(isEncryptedBackupEnvelope(parsed), true);
  assert.equal(parsed.version, 2);
  assert.equal(parsed.iterations, PBKDF2_ITERATIONS_V2);
  assert.equal(parsed.keyLengthBits, 256);
  assert.equal(parsed.tagLengthBits, 128);
  assert.equal(Buffer.from(parsed.ivB64, "base64").byteLength, AES_GCM_IV_BYTES);
  assert.equal(Buffer.from(parsed.saltB64, "base64").byteLength, 16);
  assert.ok(!encrypted.includes("FV/2026/01"));
  assert.ok(!encrypted.includes(password));
  assert.equal(getEncryptedEnvelopeVersion(encrypted), 2);

  // Decrypt with identical Unicode password (also test decomposed NFD form!)
  const decrypted = await decryptBackupPayload(encrypted, password.normalize("NFD"));
  assert.equal(decrypted, sample);
});

test("Each encryption generates a unique random salt and unique 96-bit IV", async () => {
  const e1 = JSON.parse(await encryptBackupPayload('{"a":1}', "StrongPass#2026"));
  const e2 = JSON.parse(await encryptBackupPayload('{"a":1}', "StrongPass#2026"));
  assert.notEqual(e1.saltB64, e2.saltB64);
  assert.notEqual(e1.ivB64, e2.ivB64);
  assert.notEqual(e1.ciphertextB64, e2.ciphertextB64);
});

test("Rejects wrong password, short password, tampered ciphertext, and tampered AAD metadata", async () => {
  const encrypted = await encryptBackupPayload('{"secret":true}', "goodPass99!");
  await assert.rejects(
    () => decryptBackupPayload(encrypted, "wrongPass99!"),
    /WRONG_PASSWORD_OR_CORRUPTED/
  );
  await assert.rejects(
    () => encryptBackupPayload('{"a":1}', "1234567"),
    /PASSWORD_TOO_SHORT/
  );

  // Tamper ciphertext byte
  const parsed = JSON.parse(encrypted);
  const ctBytes = Buffer.from(parsed.ciphertextB64, "base64");
  ctBytes[0] ^= 0xff;
  await assert.rejects(
    () =>
      decryptBackupPayload(
        JSON.stringify({ ...parsed, ciphertextB64: ctBytes.toString("base64") }),
        "goodPass99!"
      ),
    /WRONG_PASSWORD_OR_CORRUPTED/
  );

  // Tamper AAD-authenticated metadata field (createdAt) -> GCM authentication tag rejects it!
  await assert.rejects(
    () =>
      decryptBackupPayload(
        JSON.stringify({ ...parsed, createdAt: "2020-01-01T00:00:00.000Z" }),
        "goodPass99!"
      ),
    /WRONG_PASSWORD_OR_CORRUPTED/
  );
});

test("Blocks excessive PBKDF2 iterations, downgrade attacks, unsupported versions, and invalid Base64 BEFORE KDF", async () => {
  const encrypted = JSON.parse(await encryptBackupPayload('{"ok":true}', "StrongPass#2026"));

  // Excessive iterations (DoS guard) -> rejected immediately before PBKDF2
  const t0 = performance.now();
  await assert.rejects(
    () =>
      decryptBackupPayload(
        JSON.stringify({ ...encrypted, iterations: 100_000_000 }),
        "StrongPass#2026"
      ),
    /INVALID_KDF_PARAMS/
  );
  assert.ok(performance.now() - t0 < 50);

  // Downgrade v2 iteration count below 600,000
  await assert.rejects(
    () =>
      decryptBackupPayload(
        JSON.stringify({ ...encrypted, iterations: 100_000 }),
        "StrongPass#2026"
      ),
    /INVALID_KDF_PARAMS/
  );

  // Unsupported version
  await assert.rejects(
    () => decryptBackupPayload(JSON.stringify({ ...encrypted, version: 9 }), "StrongPass#2026"),
    /UNSUPPORTED_VERSION/
  );

  // Malformed Base64
  await assert.rejects(
    () =>
      decryptBackupPayload(
        JSON.stringify({ ...encrypted, saltB64: "!!!not-base64!!!" }),
        "StrongPass#2026"
      ),
    /WRONG_PASSWORD_OR_CORRUPTED/
  );

  // Wrong IV length
  await assert.rejects(
    () =>
      decryptBackupPayload(
        JSON.stringify({ ...encrypted, ivB64: Buffer.alloc(16, 1).toString("base64") }),
        "StrongPass#2026"
      ),
    /WRONG_PASSWORD_OR_CORRUPTED/
  );

  // Prototype pollution key in envelope
  await assert.rejects(
    () =>
      decryptBackupPayload(
        '{"__proto__":{"polluted":true},"format":"calcupdf-encrypted-backup","version":2}',
        "StrongPass#2026"
      ),
    /INVALID_ENVELOPE/
  );
});

test("Maintains read-only backward compatibility for legacy v1 encrypted backups (120k PBKDF2)", async () => {
  const sample = JSON.stringify({ format: "calcupdf-full-backup", version: 2, entries: { calcupdf_lang_v1: "pl" } });
  const legacyV1 = await makeLegacyV1Envelope(sample, "LegacyPass2025", 120_000);
  assert.equal(getEncryptedEnvelopeVersion(legacyV1), 1);
  const decrypted = await decryptBackupPayload(legacyV1, "LegacyPass2025");
  assert.equal(decrypted, sample);
});
