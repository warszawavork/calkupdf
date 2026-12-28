import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  classifyTileCategory,
  detectDateFromText,
  extractKnowledgeTilesDeterministically,
  extractKnowledgeTilesWithAi,
  handleExtractKnowledgeTilesPost,
  isLikelyGarbledPdfText,
  splitWholeDocumentIntoKnowledgeTiles,
} from "./knowledgeTileExtractor";

test("detectDateFromText parses ISO, dotted Polish, and written Polish dates accurately", () => {
  assert.equal(detectDateFromText("Aktualne od 2026-12-26", "2026-01-01"), "2026-12-26");
  assert.equal(detectDateFromText("Cennik od 25.12.2026 r.", "2026-01-01"), "2026-12-25");
  assert.equal(
    detectDateFromText("Koszt dostawy za km: 15 zł na 25 grudnia 2026 roku.", "2026-01-01"),
    "2026-12-25"
  );
  assert.equal(detectDateFromText("Brak daty w tekscie", "2026-12-26"), "2026-12-26");
});

test("classifyTileCategory maps Polish business topics to accurate categories", () => {
  assert.equal(classifyTileCategory("Koszt dostawy za km 15 zł transport HDS"), "dostawa");
  assert.equal(classifyTileCategory("Cennik usług 250 zł netto za godzinę"), "cennik");
  assert.equal(classifyTileCategory("Czas produkcji 7-10 dni roboczych"), "produkcja");
  assert.equal(classifyTileCategory("Biuro czynne pn-pt 8:00-17:00 adres"), "biuro");
  assert.equal(classifyTileCategory("Promocja zimowa pakiet rabat 10%"), "oferty");
  assert.equal(classifyTileCategory("Zasady zwrotów reklamacji i gwarancja 14 dni"), "zasady");
});

test("extractKnowledgeTilesDeterministically splits multi-section Polish business text cleanly and strips secrets", () => {
  const sample = [
    "Dostawa i transport",
    "Koszt dostawy za km wynosi 15 zł netto na 25 grudnia 2026 roku. Darmowa dostawa powyżej 5000 zł.",
    "",
    "Biuro i kontakt",
    "Biuro czynne pon-pt 8:00-17:00. Telefon: +48 22 000 00 00.",
    "",
    "Sekretny wpis",
    "Nie wolno przepuszczac klucza AIzaSyD1234567890ABCDEFGHIJKLMNOPQRSTUV do kafelkow.",
  ].join("\n");

  const tiles = extractKnowledgeTilesDeterministically(sample, { todayIso: "2026-12-26" });
  assert.equal(tiles.length, 2);
  assert.equal(tiles[0].category, "dostawa");
  assert.equal(tiles[0].validAsOf, "2026-12-25");
  assert.match(tiles[0].content, /15 zł/);
  assert.equal(tiles[1].category, "biuro");
  assert.equal(tiles.some((t) => t.content.includes("AIzaSy")), false);
});

test("extractKnowledgeTilesWithAi parses mocked Gemini JSON output cleanly", async () => {
  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    tiles: [
                      {
                        category: "dostawa",
                        title: "Dostawa - stawka za km",
                        content: "Koszt dostawy za km: 15 zł netto (darmowa powyżej 5000 zł).",
                        validAsOf: "2026-12-26",
                      },
                      {
                        category: "produkcja",
                        title: "Czas produkcji",
                        content: "Realizacja zamówienia w 7-10 dni roboczych od wpłaty zaliczki 30%.",
                        validAsOf: "2026-12-26",
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )) as unknown as typeof fetch;

  const res = await extractKnowledgeTilesWithAi({
    rawText: "Koszt dostawy 15 zł/km, darmowa od 5000 zł. Produkcja 7-10 dni roboczych, zaliczka 30%.",
    todayIso: "2026-12-26",
    envSources: {
      processEnv: { GEMINI_API_KEY: "AIzaSy-MOCK-EXTRACT-KEY-1234567890" },
      cfEnv: null,
    },
    fetchImpl: mockFetch,
  });

  assert.equal(res.source, "ai");
  assert.equal(res.tiles.length, 2);
  assert.equal(res.tiles[0].category, "dostawa");
  assert.equal(res.tiles[1].category, "produkcja");
});

test("handleExtractKnowledgeTilesPost fails closed with 401 when unauthenticated", async () => {
  const req = new Request("https://calcupdf.com/api/ai-assistants/knowledge/extract-tiles", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://calcupdf.com",
    },
    body: JSON.stringify({ text: "Cennik usług 250 zł netto za godzinę." }),
  });
  const res = await handleExtractKnowledgeTilesPost(req);
  assert.equal(res.status, 401);
});

test("isLikelyGarbledPdfText distinguishes readable Polish text from CIDFont binary garbage", () => {
  assert.equal(isLikelyGarbledPdfText("Cennik domow modulowych 2026: dom 55 m2 kosztuje 250 000 zl netto."), false);
  assert.equal(isLikelyGarbledPdfText("x1 !@# $%^ &*() []{} 01 02 03"), true);
  assert.equal(isLikelyGarbledPdfText("short"), true);
});

test("splitWholeDocumentIntoKnowledgeTiles preserves entire long document across ordered parts", () => {
  const para = "Pozycja cennika domu modulowego: 55 m2 pod klucz, izolacja WT2021, cena 4900 zl/m2 netto. ";
  const longText = [para.repeat(26), para.repeat(26)].join("\n\n");
  const tiles = splitWholeDocumentIntoKnowledgeTiles(longText, {
    sourceName: "Cennik_NORVIL_2026.pdf",
    todayIso: "2026-12-28",
  });
  assert.ok(tiles.length >= 2);
  assert.match(tiles[0].title, /^Dokument: Cennik_NORVIL_2026 \(cz\. 1\//);
  assert.equal(tiles[0].category, "cennik");
  assert.ok(tiles.every((t) => t.content.length <= 2000));
});

test("knowledgeTileExtractor source files contain zero U+2013/U+2014 dashes", () => {
  for (const rel of [
    "src/lib/knowledgeTileExtractor.ts",
    "src/app/api/ai-assistants/knowledge/extract-tiles/route.ts",
  ]) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.equal(src.includes("\u2014"), false, `Em-dash found in ${rel}`);
    assert.equal(src.includes("\u2013"), false, `En-dash found in ${rel}`);
  }
});
