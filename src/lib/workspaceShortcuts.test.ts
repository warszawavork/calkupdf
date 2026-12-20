import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CAR_PROFILE_STORAGE_KEY,
  CMR_PROFILE_STORAGE_KEY,
  collectWorkspaceShortcuts,
  FUEL_LOG_STORAGE_KEY,
  HOUSE_BUDGET_STORAGE_KEY,
  INVOICE_DRAFT_STORAGE_KEY,
  MY_CAR_STORAGE_KEY,
  OFFER_DRAFT_STORAGE_KEY,
  PROTOCOL_DRAFT_STORAGE_KEY,
} from "./workspaceShortcuts";
import {
  DEFAULT_OFFER_DATA,
  DEFAULT_OFFER_STYLE,
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";

describe("collectWorkspaceShortcuts", () => {
  it("returns empty list on empty or malformed JSON storage", () => {
    assert.deepEqual(collectWorkspaceShortcuts({}, "pl"), []);
    assert.deepEqual(
      collectWorkspaceShortcuts(
        {
          [STORAGE_KEY_STYLES_LIST]: "{broken",
          [STORAGE_KEY_HISTORY]: "nope",
          [CMR_PROFILE_STORAGE_KEY]: "null",
        },
        "pl"
      ),
      []
    );
  });

  it("ignores untouched default offer style and company values", () => {
    const items = collectWorkspaceShortcuts(
      {
        [STORAGE_KEY_STYLE]: JSON.stringify(DEFAULT_OFFER_STYLE),
        [STORAGE_KEY_COMPANY]: JSON.stringify({
          companyName: DEFAULT_OFFER_DATA.companyName,
          contactEmail: DEFAULT_OFFER_DATA.contactEmail,
        }),
      },
      "pl"
    );
    assert.equal(items.length, 0);
  });

  it("collects all saved work categories and auto-saved drafts cleanly", () => {
    const items = collectWorkspaceShortcuts(
      {
        [STORAGE_KEY_STYLES_LIST]: JSON.stringify([
          {
            id: "st-1",
            name: "Złoty Minimal",
            style: { accentColor: "#c2410c", logoDataUrl: "data:image/png;base64,abc", showWatermark: true },
            company: { companyName: "BudMax" },
          },
        ]),
        [STORAGE_KEY_STYLE]: JSON.stringify({
          ...DEFAULT_OFFER_STYLE,
          logoDataUrl: "data:image/png;base64,logo",
          signatureDataUrl: "data:image/png;base64,sig",
        }),
        [STORAGE_KEY_COMPANY]: JSON.stringify({
          companyName: "Studio Nowak",
        }),
        [STORAGE_KEY_HISTORY]: JSON.stringify([
          {
            id: "of-9",
            docNumber: "OF/2026/009",
            clientName: "Klinika Vita",
            totalGross: 12400,
            currency: "PLN",
            savedAt: "2026-12-19T10:00:00Z",
          },
        ]),
        [OFFER_DRAFT_STORAGE_KEY]: JSON.stringify({
          updatedAt: "2026-12-20T08:00:00Z",
          totalGross: 4200,
          data: { clientName: "Apartament Mokotów", currency: "zł" },
        }),
        [INVOICE_DRAFT_STORAGE_KEY]: JSON.stringify({
          subtype: "vat-invoice",
          docNumber: "FV/2026/12/088",
          buyerName: "Apex Sp. z o.o.",
          totalGross: 3690,
          currency: "zł",
          updatedAt: "2026-12-20T08:10:00Z",
        }),
        [PROTOCOL_DRAFT_STORAGE_KEY]: JSON.stringify({
          protocolNo: "PO/2026/12/012",
          client: "Tomasz Zieliński",
          date: "2026-12-20",
        }),
        [CMR_PROFILE_STORAGE_KEY]: JSON.stringify({
          carrier: "EuroTrans Sp. z o.o.\nul. Długa 1",
          tractorPlate: "WA 1020A",
          trailerPlate: "WA 8811B",
        }),
        [MY_CAR_STORAGE_KEY]: JSON.stringify({
          carBrandModel: "Volvo XC60",
          carPlate: "WA 77420",
          carYear: "2021",
        }),
        [FUEL_LOG_STORAGE_KEY]: JSON.stringify([{ liters: 45 }, { liters: 50 }]),
        [CAR_PROFILE_STORAGE_KEY]: JSON.stringify({ carBrandModel: "Skoda Octavia" }),
        [HOUSE_BUDGET_STORAGE_KEY]: JSON.stringify({
          projectName: "Dom w Jabłonnie",
          houseAreaM2: 140,
          items: [{ enabled: true }, { enabled: true }, { enabled: false }],
        }),
      },
      "pl"
    );

    assert.equal(items.length, 10);
    assert.equal(items[0].category, "template");
    assert.equal(items[0].href, "/generator-ofert?styleId=st-1");
    assert.equal(items[1].label, "Studio Nowak");
    assert.equal(items[2].href, "/generator-ofert?offerId=of-9");
    assert.equal(items[3].id, "doc-offer-draft");
    assert.equal(items[3].href, "/generator-ofert?offerDraft=1");
    assert.equal(items[4].id, "doc-invoice-draft");
    assert.equal(items[4].label, "Apex Sp. z o.o.");
    assert.equal(items[5].id, "doc-protocol-draft");
    assert.equal(items[5].label, "Tomasz Zieliński");
    assert.equal(items[6].label, "EuroTrans Sp. z o.o.");
    assert.equal(items[7].label, "Volvo XC60");
    assert.match(items[8].meta, /Skoda Octavia · 2 wpisy/);
    assert.match(items[9].meta, /140 m² · 2 pozycji/);
  });

  it("produces clean English labels and metadata when lang=en", () => {
    const items = collectWorkspaceShortcuts(
      {
        [FUEL_LOG_STORAGE_KEY]: JSON.stringify([{ liters: 40 }]),
      },
      "en"
    );
    assert.equal(items.length, 1);
    assert.equal(items[0].label, "Fuel & EV log");
    assert.equal(items[0].meta, "1 entries");
  });

  it("collects drafted Polish legal/business documents into Moje Biurko", () => {
    const items = collectWorkspaceShortcuts(
      {
        calcupdf_pl_doc_drafts_v1: JSON.stringify({
          "umowa-najmu-mieszkania": {
            slug: "umowa-najmu-mieszkania",
            title: "Umowa najmu",
            partyLabel: "Karolina Zielińska",
            updatedAt: "2026-12-20T10:00:00Z",
          },
        }),
        calcupdf_calc_saved_v1: JSON.stringify([
          {
            id: "calc-1",
            title: "Wynagrodzenie UoP 8500 zł",
            meta: "6 125 zł netto",
            href: "/kalkulator-wynagrodzen",
            updatedAt: "2026-12-20T10:05:00Z",
          },
        ]),
        calcupdf_configurator_saved_v1: JSON.stringify([
          {
            id: "cfg-1",
            title: "Kuchnia układ L",
            meta: "28 400 zł brutto",
            href: "/konfiguratory?tab=kitchen",
            updatedAt: "2026-12-20T10:06:00Z",
          },
        ]),
      },
      "pl"
    );
    assert.equal(items.length, 3);
    assert.equal(items[0].id, "pl-doc-umowa-najmu-mieszkania");
    assert.equal(items[0].sourceKind, "pl-doc");
    assert.equal(items[0].href, "/dokumenty/umowa-najmu-mieszkania");
    assert.match(items[0].meta, /Karolina Zielińska/);
    assert.equal(items[1].sourceKind, "calc-report");
    assert.equal(items[2].sourceKind, "configurator");
  });
});
