import test from "node:test";
import assert from "node:assert/strict";
import { buildCompanyStampSvg, stampSvgToDataUrl } from "./stampGenerator";

test("buildCompanyStampSvg generates escaped rectangular and round SVG stamps", () => {
  const rectSvg = buildCompanyStampSvg({
    companyName: "ACME & Co. Sp. z o.o.",
    nip: "526-025-09-95",
    address: "ul. Złota 44, Warszawa",
    contact: "biuro@acme.pl",
    shape: "rect",
    ink: "navy",
  });
  assert.ok(rectSvg.includes("<rect"));
  assert.ok(rectSvg.includes("ACME &amp; Co."));
  assert.ok(rectSvg.includes("NIP: 526-025-09-95"));
  assert.ok(stampSvgToDataUrl(rectSvg).startsWith("data:image/svg+xml;charset=utf-8,"));

  const roundSvg = buildCompanyStampSvg({
    companyName: "TRANS-EXPERT",
    nip: "NIP 1234567890",
    address: "Poznań",
    contact: "",
    shape: "round",
    ink: "crimson",
  });
  assert.ok(roundSvg.includes("<circle"));
  assert.ok(roundSvg.includes("#B91C1C"));
  assert.ok(!roundSvg.includes("NIP: NIP"));
});
