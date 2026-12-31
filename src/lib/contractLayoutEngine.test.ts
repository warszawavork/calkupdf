import test from "node:test";
import assert from "node:assert/strict";
import {
  buildContractLayoutBlocks,
  buildFormattedContractSheets,
  paginateContractSheets,
  polishContractTypography,
  splitTextIntoSentences,
} from "./contractLayoutEngine";
import { extractContractFields } from "./smartContractFiller";

test("polishContractTypography repairs broken PDF words, punctuation spacing, Polish NBSP orphans, and bullets", () => {
  const messy =
    "§1.Przedmiot umowy\nWykonawca wykona reali-\nzację prac w  terminie , zgodnie z umową. 1.1. Szczegółowa reali- zacja.\n• Zakres prac określony w {{Załącznik}}.\n* Termin:7 dni od podpisania.";
  const clean = polishContractTypography(messy);

  assert.equal(clean.includes("realizację"), true);
  assert.equal(clean.includes("realizacja"), true);
  assert.equal(clean.includes("\n1.1."), true);
  assert.equal(clean.includes("terminie,"), true);
  assert.equal(clean.includes("w\u00a0terminie"), true);
  assert.equal(clean.includes("z\u00a0umową"), true);
  assert.equal(clean.includes("{{Załącznik}}"), true);
  assert.equal(clean.includes("- Zakres prac"), true);
  assert.equal(clean.includes("- Termin: 7 dni"), true);
});

test("splitTextIntoSentences does not break on Polish legal abbreviations", () => {
  const legal =
    "Zgodnie z art. 647 ust. 1 oraz pkt. 3 umowy nr. 12/2026 z dnia 10.05.2026 r. Strony ustalają odbiór prac. Drugie zdanie umowy.";
  const sentences = splitTextIntoSentences(legal);
  assert.equal(sentences.length, 2);
  assert.equal(sentences[1], "Drugie zdanie umowy.");
});

test("buildContractLayoutBlocks parses structured legal hierarchy (title, heading, 1., 1.1., a), bullet)", () => {
  const text = `UMOWA BUDOWLANA

§ 1. Przedmiot umowy
1. Główny punkt umowy.
1.1. Podpunkt szczegółowy.
a) Podpunkt literowy.
- Element listy punktowanej.
- Drugi element listy.`;

  const parsed = extractContractFields(text);
  const blocks = buildContractLayoutBlocks(parsed);

  assert.equal(blocks[0].kind, "title");
  assert.equal(blocks[1].kind, "heading");
  assert.equal(blocks[1].keepWithNext, true);
  assert.equal(blocks[2].kind, "numbered");
  assert.equal(blocks[2].marker, "1.");
  assert.equal(blocks[3].kind, "sub_numbered");
  assert.equal(blocks[3].marker, "1.1.");
  assert.equal(blocks[4].kind, "lettered");
  assert.equal(blocks[4].marker, "a)");
  assert.equal(blocks[5].kind, "bullet");
  assert.equal(blocks[6].kind, "bullet");
});

test("paginateContractSheets prevents orphan headings and attaches atomic signature block at the end", () => {
  const blocks = buildFormattedContractSheets(
    Array.from(
      { length: 24 },
      (_, i) =>
        `§ ${i + 1}. Paragraf testowy\n1. Punkt pierwszy paragrafu ${i + 1} zawierający opis obowiązków stron umowy.\n- Szczegółowy zakres prac nr ${i + 1}.\n- Termin realizacji zgodnie z harmonogramem.`
    ).join("\n\n")
  ).blocks;

  // Simulate tight DOM heights
  const heights: Record<string, number> = {};
  blocks.forEach((b) => {
    heights[b.id] = b.kind === "heading" ? 42 : 76;
  });

  const sheets = paginateContractSheets(blocks, heights, {
    page1BodyPx: 420,
    contBodyPx: 460,
    signatureHeightPx: 150,
  });

  assert.ok(sheets.length >= 3, "Should paginate cleanly across multiple discrete A4 sheets");
  for (let i = 0; i < sheets.length - 1; i += 1) {
    const pageBlocks = sheets[i].blocks;
    if (pageBlocks.length > 0) {
      assert.notEqual(
        pageBlocks[pageBlocks.length - 1].kind,
        "heading",
        `Page ${i + 1} must never end with an orphaned § heading`
      );
    }
    assert.equal(sheets[i].showSignatures, false);
  }
  assert.equal(sheets[sheets.length - 1].showSignatures, true);

  const totalRendered = sheets.reduce((sum, s) => sum + s.blocks.length, 0);
  assert.equal(totalRendered, blocks.length, "Zero blocks may be dropped during pagination");
});

test("buildContractLayoutBlocks keeps leading § 1. as heading (not centered title)", () => {
  const parsed = extractContractFields("§ 1. Postanowienia ogólne\n1. Treść umowy.");
  const blocks = buildContractLayoutBlocks(parsed);
  assert.equal(blocks[0].kind, "heading");
  assert.equal(blocks[0].outlineLabel, "§ 1. Postanowienia ogólne");
});
