import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildKsefQrUrl,
  computeSha256Base64Url,
  formatKsefQrDate,
  generateKsefQrDataUrl,
  normalizeKsefQrNip,
  toBase64Url,
} from "./ksefQr";

describe("ksefQr KSeF 2.0 Kod I generator", () => {
  it("formats ISO dates to DD-MM-YYYY and normalizes Polish NIP", () => {
    assert.equal(formatKsefQrDate("2026-12-22"), "22-12-2026");
    assert.equal(formatKsefQrDate("invalid"), null);
    assert.equal(normalizeKsefQrNip("PL 123-456-32-18"), "1234563218");
    assert.equal(normalizeKsefQrNip("DE123456789"), null);
  });

  it("encodes Base64URL without +, /, or = padding", () => {
    const sample = new Uint8Array([0xfb, 0xff, 0xfe]);
    const encoded = toBase64Url(sample);
    assert.equal(encoded, "-__-");
    assert.ok(!encoded.includes("+"));
    assert.ok(!encoded.includes("/"));
    assert.ok(!encoded.includes("="));
  });

  it("computes SHA-256 Base64URL hash and builds PROD/TEST KSeF QR URLs", async () => {
    const hash = await computeSha256Base64Url("<Faktura></Faktura>");
    assert.equal(hash.length, 43); // 32 bytes SHA-256 -> 43 Base64URL chars unpadded

    const prodUrl = buildKsefQrUrl({
      sellerNip: "PL123-456-32-18",
      issueDate: "2026-12-22",
      xmlHashBase64Url: hash,
      env: "prod",
    });
    assert.equal(
      prodUrl,
      `https://qr.ksef.mf.gov.pl/invoice/1234563218/22-12-2026/${hash}`
    );

    const testUrl = buildKsefQrUrl({
      sellerNip: "1234563218",
      issueDate: "2026-02-01",
      xmlHashBase64Url: hash,
      env: "test",
    });
    assert.ok(testUrl?.startsWith("https://qr-test.ksef.mf.gov.pl/invoice/"));

    const dataUrl = await generateKsefQrDataUrl(prodUrl!);
    assert.ok(dataUrl.startsWith("data:image/png;base64,"));
  });
});
