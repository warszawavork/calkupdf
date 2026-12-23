import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeCmrStepStates,
  computePolishDocStepStates,
  computeProtocolStepStates,
  getDocumentHubGridClass,
  routeHasBottomGeneratorBar,
  sortDocumentHubItems,
} from "./phase10Studio";
import { computeStepProgressPercent } from "./documentStudio";
import { computeCmrLoadMetrics, getCmrComplianceIssues } from "./cmrMath";
import { getPolishDocTemplate } from "../data/polishDocuments";
import { POLISH_DOC_EN } from "../data/polishDocumentsEn";

describe("phase10Studio helpers", () => {
  it("computes 4 CMR steps accurately for complete and incomplete ADR states", () => {
    const complete = computeCmrStepStates({
      cmrNumber: "CMR/2026/12/001",
      sender: "ABC Sp. z o.o.",
      consignee: "XYZ GmbH",
      deliveryPlace: "Berlin",
      loadingPlaceDate: "Warszawa · 2026-12-23",
      carrier: "Trans Sp. z o.o.",
      tractorPlate: "WX 12345",
      establishedIn: "Warszawa",
      adrEnabled: false,
      adrUnNumber: "",
      adrClass: "",
      cargoRows: [{ nature: "Towar", weightKg: 4800 }],
      instructions: "Awizacja 2h",
      paymentTerms: "Franco",
      reservations: "",
      warningCount: 0,
    });

    assert.equal(complete.length, 4);
    assert.equal(computeStepProgressPercent(complete), 100);

    const missingAdr = computeCmrStepStates({
      cmrNumber: "CMR/2026/12/001",
      sender: "ABC Sp. z o.o.",
      consignee: "XYZ GmbH",
      deliveryPlace: "Berlin",
      loadingPlaceDate: "Warszawa · 2026-12-23",
      carrier: "Trans Sp. z o.o.",
      tractorPlate: "WX 12345",
      establishedIn: "Warszawa",
      adrEnabled: true,
      adrUnNumber: "",
      adrClass: "",
      cargoRows: [{ nature: "Towar", weightKg: 4800 }],
      instructions: "Awizacja 2h",
      paymentTerms: "Franco",
      reservations: "",
      warningCount: 2,
    });

    assert.equal(missingAdr[2].complete, false);
    assert.match(missingAdr[2].summary, /ADR/);
    assert.equal(missingAdr[3].complete, false);
    assert.equal(computeStepProgressPercent(missingAdr), 50);
  });

  it("computes 3 Protocol steps and requires defect deadline on conditional acceptance", () => {
    const clean = computeProtocolStepStates({
      protocolNo: "PO/2026/12/001",
      date: "2026-12-23",
      location: "Warszawa",
      contractor: "Wykonawca",
      client: "Inwestor",
      scope: "Układanie płytek",
      status: "Bez zastrzeżeń i usterek",
      defectDeadline: "",
      warrantyMonths: "24 miesiące",
      checklistCount: 4,
      checklistCheckedCount: 4,
      photosCount: 1,
      remarks: "Brak uwag.",
    });

    assert.equal(clean.length, 3);
    assert.equal(computeStepProgressPercent(clean), 100);

    const conditionalMissingDate = computeProtocolStepStates({
      protocolNo: "PO/2026/12/001",
      date: "2026-12-23",
      location: "Warszawa",
      contractor: "Wykonawca",
      client: "Inwestor",
      scope: "Układanie płytek",
      status: "Odbiór warunkowy (termin poprawek)",
      defectDeadline: "",
      warrantyMonths: "24 miesiące",
      checklistCount: 4,
      checklistCheckedCount: 3,
      photosCount: 0,
      remarks: "Poprawki fug.",
    });

    assert.equal(conditionalMissingDate[1].complete, false);
    assert.equal(conditionalMissingDate[1].summary, "Podaj termin poprawek");
  });

  it("marks partyB complete when blank dotted-line mode is active", () => {
    const steps = computePolishDocStepStates(
      [
        { key: "city", label: "Miasto", group: "meta", type: "text", defaultValue: "" },
        { key: "partyA", label: "Wynajmujący", group: "partyA", type: "text", defaultValue: "" },
        { key: "partyB", label: "Najemca", group: "partyB", type: "text", defaultValue: "", blankablePartyB: true },
      ],
      { city: "Warszawa", partyA: "Jan Nowak", partyB: "" },
      true,
      "pl",
      {}
    );

    assert.equal(steps.length, 3);
    assert.equal(steps[2].complete, true);
    assert.equal(steps[2].summary, "Wykropkowane");
  });

  it("sorts Document Hub items without mutating source array", () => {
    const source = [
      { title: "Wezwanie do zapłaty" },
      { title: "Generator CMR" },
      { title: "Protokół odbioru" },
    ];
    const asc = sortDocumentHubItems(source, "az", "pl");
    const desc = sortDocumentHubItems(source, "za", "pl");

    assert.deepEqual(
      source.map((x) => x.title),
      ["Wezwanie do zapłaty", "Generator CMR", "Protokół odbioru"]
    );
    assert.deepEqual(
      asc.map((x) => x.title),
      ["Generator CMR", "Protokół odbioru", "Wezwanie do zapłaty"]
    );
    assert.deepEqual(
      desc.map((x) => x.title),
      ["Wezwanie do zapłaty", "Protokół odbioru", "Generator CMR"]
    );
  });

  it("preserves cmrMath load and compliance calculations", () => {
    const load = computeCmrLoadMetrics([
      { quantity: "12 szt.", packaging: "Europalety EPAL", weightKg: 4800, volumeM3: 18.5 },
    ]);
    assert.equal(load.eurPallets, 12);
    assert.equal(load.totalWeightKg, 4800);
    assert.equal(load.palletOverload, false);
    assert.equal(load.weightOverload, false);

    const issues = getCmrComplianceIssues({
      cmrNumber: "CMR/1",
      sender: "A",
      consignee: "B",
      deliveryPlace: "Berlin",
      loadingPlace: "Warszawa",
      loadingDate: "2026-12-23",
      carrier: "C",
      vehiclePlates: "WX 123",
      issuePlace: "Warszawa",
      issueDate: "2026-12-23",
      adrEnabled: true,
      adrClass: "",
      adrUnNumber: "",
      cargoRows: [{ nature: "Farba", packages: "10", packing: "Palety", weightKg: 500, volumeM3: 1.2 }],
    });
    assert.ok(issues.some((i) => i.level === "warning"));
  });

  it("identifies all generator routes with bottom action bars without affecting hub index", () => {
    assert.equal(routeHasBottomGeneratorBar("/generator-ofert"), true);
    assert.equal(routeHasBottomGeneratorBar("/generator-faktur"), true);
    assert.equal(routeHasBottomGeneratorBar("/generator-cmr"), true);
    assert.equal(routeHasBottomGeneratorBar("/generator-cmr/"), true);
    assert.equal(routeHasBottomGeneratorBar("/protokol-odbioru"), true);
    assert.equal(
      routeHasBottomGeneratorBar("/dokumenty/protokol-zdawczo-odbiorczy-mieszkania"),
      true
    );
    assert.equal(routeHasBottomGeneratorBar("/dokumenty"), false);
    assert.equal(routeHasBottomGeneratorBar("/dokumenty/"), false);
    assert.equal(routeHasBottomGeneratorBar("/"), false);
    assert.equal(routeHasBottomGeneratorBar(null), false);
  });

  it("selects balanced grid classes for 1, 2, 3, and 4 document hub cards", () => {
    assert.equal(getDocumentHubGridClass(1), "grid grid-cols-1 gap-4");
    assert.equal(getDocumentHubGridClass(2), "grid grid-cols-1 gap-4 sm:grid-cols-2");
    assert.equal(
      getDocumentHubGridClass(4),
      "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    );
    assert.equal(
      getDocumentHubGridClass(3),
      "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    );
    assert.equal(
      getDocumentHubGridClass(6),
      "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    );
  });

  it("uses template-driven PL/EN section labels for apartment protocol and defaults for lease", () => {
    const proto = getPolishDocTemplate("protokol-zdawczo-odbiorczy-mieszkania");
    assert.ok(proto);
    const protoEn = POLISH_DOC_EN["protokol-zdawczo-odbiorczy-mieszkania"];

    const plSteps = computePolishDocStepStates(
      proto.fields,
      {},
      false,
      "pl",
      proto.groupLabels,
      proto.groupShortLabels
    );
    const plAmounts = plSteps.find((s) => s.label === "Stany liczników");
    assert.ok(plAmounts);
    assert.equal(plAmounts.shortLabel, "Liczniki");

    const enSteps = computePolishDocStepStates(
      proto.fields,
      {},
      false,
      "en",
      protoEn.groupLabels,
      protoEn.groupShortLabels
    );
    const enAmounts = enSteps.find((s) => s.label === "Meter Readings");
    assert.ok(enAmounts);
    assert.equal(enAmounts.shortLabel, "Meters");

    const lease = getPolishDocTemplate("umowa-najmu-mieszkania");
    assert.ok(lease);
    const leaseSteps = computePolishDocStepStates(
      lease.fields,
      {},
      false,
      "pl",
      lease.groupLabels,
      lease.groupShortLabels
    );
    assert.ok(leaseSteps.some((s) => s.shortLabel === "Kwoty"));
  });
});
