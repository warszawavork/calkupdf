import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPolishDocument,
  POLISH_DOC_TEMPLATES,
} from "../data/polishDocuments";
import {
  buildEnglishDocument,
  POLISH_DOC_EN,
} from "../data/polishDocumentsEn";
import { getLegalDisclaimer } from "./legalDisclaimers";

test("Every Polish document template has complete English metadata and compiles clean A4 output", () => {
  assert.equal(POLISH_DOC_TEMPLATES.length, 9);

  for (const tpl of POLISH_DOC_TEMPLATES) {
    const enMeta = POLISH_DOC_EN[tpl.slug];
    assert.ok(enMeta, `Missing English metadata for ${tpl.slug}`);
    assert.ok(enMeta.title.length > 5, `Empty EN title for ${tpl.slug}`);
    assert.ok(enMeta.hubDesc.length > 10, `Empty EN hubDesc for ${tpl.slug}`);
    assert.ok(enMeta.legalTip.length > 10, `Empty EN legalTip for ${tpl.slug}`);

    const defaults: Record<string, string> = {};
    for (const f of tpl.fields) {
      defaults[f.key] = f.defaultValue;
    }

    const compiledEn = buildEnglishDocument(tpl, defaults, false);
    assert.ok(compiledEn.docTitle.length > 3, `Empty compiled EN docTitle for ${tpl.slug}`);
    assert.ok(compiledEn.sections.length >= 1, `No EN sections for ${tpl.slug}`);
    const enParas = compiledEn.sections.reduce((acc, s) => acc + s.paragraphs.length, 0);
    assert.ok(enParas >= 2, `Too few EN paragraphs for ${tpl.slug}`);
    assert.ok(compiledEn.signatureALabel.length > 2, `Empty EN signatureALabel for ${tpl.slug}`);

    const compiledPl = buildPolishDocument(tpl, defaults, false);
    assert.ok(compiledPl.docTitle.length > 3, `Empty compiled PL docTitle for ${tpl.slug}`);
    assert.ok(compiledPl.sections.length >= 1, `No PL sections for ${tpl.slug}`);

    // Blank party B dotted-line mode must also compile cleanly
    const compiledBlank = buildEnglishDocument(tpl, defaults, true);
    assert.ok(compiledBlank.sections.length >= 1, `Blank mode failed for ${tpl.slug}`);
  }
});

test("Protective legal disclaimers exist in PL and EN for all categories", () => {
  const kinds = ["documents", "invoices", "calculators"] as const;
  for (const kind of kinds) {
    const pl = getLegalDisclaimer(kind, "pl");
    const en = getLegalDisclaimer(kind, "en");
    assert.ok(pl.title.length > 5 && pl.body.length > 40);
    assert.ok(en.title.length > 5 && en.body.length > 40);
    assert.notEqual(pl.title, en.title);
  }
});
