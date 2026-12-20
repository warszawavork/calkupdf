import test from "node:test";
import assert from "node:assert/strict";
import {
  filterCatalogItems,
  upsertCatalogItem,
  upsertSellerProfile,
} from "./catalog";

test("upsertCatalogItem deduplicates by name and preserves most recent price", () => {
  const first = upsertCatalogItem([], {
    name: "Montaż bramy",
    unit: "kpl.",
    netPrice: 1200,
    vatRate: 23,
  });
  assert.equal(first.length, 1);

  const second = upsertCatalogItem(first, {
    name: "montaż bramy",
    unit: "kpl.",
    netPrice: 1450,
    vatRate: 8,
  });
  assert.equal(second.length, 1);
  assert.equal(second[0].netPrice, 1450);
  assert.equal(second[0].vatRate, 8);
});

test("filterCatalogItems searches name, description and unit", () => {
  const items = upsertCatalogItem(
    upsertCatalogItem([], {
      name: "Usługa programistyczna",
      description: "React / Next.js",
      unit: "godz.",
      netPrice: 250,
      vatRate: 23,
    }),
    {
      name: "Malowanie ścian",
      description: "Farba lateksowa",
      unit: "m²",
      netPrice: 40,
      vatRate: 8,
    }
  );
  assert.equal(filterCatalogItems(items, "next").length, 1);
  assert.equal(filterCatalogItems(items, "m²").length, 1);
  assert.equal(filterCatalogItems(items, "").length, 2);
});

test("upsertSellerProfile deduplicates by NIP ignoring dashes", () => {
  const list1 = upsertSellerProfile([], {
    label: "Główna firma",
    name: "Acme Sp. z o.o.",
    nip: "526-025-09-95",
    address: "ul. Testowa 1",
    phone: "500100200",
    email: "a@acme.pl",
    bankAccount: "PL 00",
  });
  const list2 = upsertSellerProfile(list1, {
    label: "Acme PL",
    name: "Acme Polska Sp. z o.o.",
    nip: "5260250995",
    address: "ul. Testowa 2",
    phone: "500100201",
    email: "b@acme.pl",
    bankAccount: "PL 01",
  });
  assert.equal(list2.length, 1);
  assert.equal(list2[0].name, "Acme Polska Sp. z o.o.");
});
