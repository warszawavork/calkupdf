import test from "node:test";
import assert from "node:assert/strict";
import {
  encryptBackupPayload,
  decryptBackupPayload,
  isEncryptedBackupEnvelope,
} from "./encryptedBackup";

test("encryptBackupPayload and decryptBackupPayload round-trip cleanly", async () => {
  const sample = JSON.stringify({ hello: "CalcuPDF", count: 42, items: ["FV/2026/01"] });
  const encrypted = await encryptBackupPayload(sample, "tajneHaslo2026");

  const parsed = JSON.parse(encrypted);
  assert.equal(isEncryptedBackupEnvelope(parsed), true);
  assert.ok(!encrypted.includes("FV/2026/01"));

  const decrypted = await decryptBackupPayload(encrypted, "tajneHaslo2026");
  assert.equal(decrypted, sample);
});

test("decryptBackupPayload rejects wrong password and tampered payload", async () => {
  const encrypted = await encryptBackupPayload('{"secret":true}', "goodPass99");
  await assert.rejects(
    () => decryptBackupPayload(encrypted, "wrongPass99"),
    /WRONG_PASSWORD_OR_CORRUPTED/
  );
  await assert.rejects(
    () => encryptBackupPayload('{"a":1}', "123"),
    /PASSWORD_TOO_SHORT/
  );
});
