import test from "node:test";
import assert from "node:assert/strict";
import { cleanNipForMf, cleanNrbForMf, sanitizeMfWhiteListResponse } from "./vatCheck";

test("cleanNipForMf validates checksums strictly", () => {
  // Valid Polish test NIP: 526-025-09-95 (Ministry of Finance NIP)
  assert.equal(cleanNipForMf("PL 526-025-09-95"), "5260250995");
  assert.equal(cleanNipForMf("5260250994"), null);
  assert.equal(cleanNipForMf("DE123456789"), null);
});

test("cleanNrbForMf rejects placeholders and malformed accounts", () => {
  assert.equal(cleanNrbForMf("12345"), null);
  assert.equal(cleanNrbForMf("00 0000 0000 0000 0000 0000 0000"), null);
});

test("sanitizeMfWhiteListResponse matches accounts cleanly", () => {
  const sample = {
    result: {
      requestId: "abc-123",
      subject: {
        name: "TEST SP. Z O.O.",
        nip: "5260250995",
        statusVat: "Czynny",
        workingAddress: "ul. Świętokrzyska 12, Warszawa",
        accountNumbers: ["11112222333344445555666677"],
      },
    },
  };
  const out = sanitizeMfWhiteListResponse(
    sample,
    "2026-12-20",
    "11112222333344445555666677"
  );
  assert.ok(out);
  assert.equal(out.statusVat, "Czynny");
  assert.equal(out.accountMatched, true);
  assert.equal(out.requestIdMf, "abc-123");
});
