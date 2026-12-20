import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildPolishDocument,
  getDefaultFieldValues,
  getPolishDocTemplate,
  POLISH_DOC_TEMPLATES,
} from "./polishDocuments";

describe("polishDocuments templates & builder", () => {
  it("exposes all 9 popular Polish-market templates with unique slugs", () => {
    assert.equal(POLISH_DOC_TEMPLATES.length, 9);
    const slugs = new Set(POLISH_DOC_TEMPLATES.map((t) => t.slug));
    assert.equal(slugs.size, 9);
    assert.ok(getPolishDocTemplate("umowa-najmu-mieszkania"));
    assert.ok(getPolishDocTemplate("najem-okazjonalny-pakiet"));
    assert.ok(getPolishDocTemplate("wezwanie-do-zaplaty"));
    assert.equal(getPolishDocTemplate("nieistniejacy-slug"), null);
  });

  it("formats rent and deposit in Polish words in umowa najmu", () => {
    const tpl = getPolishDocTemplate("umowa-najmu-mieszkania");
    assert.ok(tpl);
    const defaults = getDefaultFieldValues(tpl);
    const doc = buildPolishDocument(tpl, { ...defaults, rentPln: "3200", depositPln: "4000" }, false);

    assert.equal(doc.docTitle, "UMOWA NAJMU LOKALU MIESZKALNEGO");
    const joined = doc.sections.flatMap((s) => s.paragraphs).join(" ");
    assert.match(joined, /trzy tysiące dwieście zł 00\/100/);
    assert.match(joined, /cztery tysiące zł 00\/100/);
  });

  it("replaces party B details with dotted lines when blankPartyB is enabled", () => {
    const tpl = getPolishDocTemplate("protokol-zdawczo-odbiorczy-mieszkania");
    assert.ok(tpl);
    const defaults = getDefaultFieldValues(tpl);
    const doc = buildPolishDocument(tpl, defaults, true);

    assert.ok(doc.partyBLines[0].includes("...."));
    assert.ok(!doc.partyBLines[0].includes("Anna Kowalczyk"));
  });

  it("computes remaining cash balance accurately in pokwitowanie KW", () => {
    const tpl = getPolishDocTemplate("pokwitowanie-zadatku-zaliczki");
    assert.ok(tpl);
    const defaults = getDefaultFieldValues(tpl);
    const doc = buildPolishDocument(
      tpl,
      { ...defaults, amountPln: "2500", totalPricePln: "40000" },
      false
    );

    const kvs = doc.sections[0]?.keyValues ?? [];
    const remaining = kvs.find((k) => k.label.includes("Pozostało"));
    assert.ok(remaining);
    assert.match(remaining.value, /37\s?500,00 zł/);
    assert.match(remaining.value, /trzydzieści siedem tysięcy pięćset zł 00\/100/);
  });

  it("builds najem okazjonalny with art. 19a clauses and fallback apartment", () => {
    const tpl = getPolishDocTemplate("najem-okazjonalny-pakiet");
    assert.ok(tpl);
    const defaults = getDefaultFieldValues(tpl);
    const doc = buildPolishDocument(tpl, defaults, false);
    assert.equal(doc.docTitle, "UMOWA NAJMU OKAZJONALNEGO LOKALU MIESZKALNEGO");
    const joined = doc.sections.flatMap((s) => s.paragraphs).join(" ");
    assert.match(joined, /art\. 19a/);
    assert.match(joined, /lokalu zastępczego/);
    assert.match(joined, /14 dni/);
  });
});
