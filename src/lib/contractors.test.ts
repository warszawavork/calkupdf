import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  exportContractorsCsv,
  filterContractors,
  importContractorsCsv,
  MAX_CONTRACTORS,
  upsertContractor,
} from "./contractors";

describe("contractors", () => {
  it("deduplicates by NIP ignoring hyphens and prepends newest entry", () => {
    const list1 = upsertContractor(
      [],
      { name: "Alpha Sp. z o.o.", nip: "123-456-32-18", address: "Warszawa" },
      "2026-12-01T10:00:00Z"
    );
    const list2 = upsertContractor(
      list1,
      { name: "Beta", nip: "525-000-10-09", address: "Kraków" },
      "2026-12-02T10:00:00Z"
    );
    const list3 = upsertContractor(
      list2,
      { name: "Alpha New Name", nip: "1234563218", address: "Gdańsk" },
      "2026-12-03T10:00:00Z"
    );

    assert.equal(list3.length, 2);
    assert.equal(list3[0].name, "Alpha New Name");
    assert.equal(list3[0].address, "Gdańsk");
  });

  it("filters by name, address, or stripped NIP and respects MAX_CONTRACTORS cap", () => {
    let list = upsertContractor([], {
      name: "Budmax",
      nip: "123-456-32-18",
      address: "ul. Polna 1, Poznań",
    });
    assert.equal(filterContractors(list, "1234563218").length, 1);
    assert.equal(filterContractors(list, "poznań").length, 1);
    assert.equal(filterContractors(list, "brak").length, 0);

    for (let i = 0; i < MAX_CONTRACTORS + 5; i++) {
      list = upsertContractor(list, { name: `Firma ${i}`, nip: "" });
    }
    assert.equal(list.length, MAX_CONTRACTORS);
  });

  it("exports and imports contractors CSV safely", () => {
    const initial = upsertContractor([], {
      name: "=DangerousName",
      nip: "5260250995",
      address: "ul. Testowa 1, Warszawa",
    });
    const csv = exportContractorsCsv(initial);
    assert.ok(csv.includes("'=DangerousName"));
    const restored = importContractorsCsv([], csv);
    assert.equal(restored.imported, 1);
    assert.equal(restored.list[0].nip, "5260250995");
  });
});
