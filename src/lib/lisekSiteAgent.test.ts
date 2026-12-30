import test from "node:test";
import assert from "node:assert/strict";
import { parseLisekSiteCommand } from "./lisekSiteAgent";

test("parseLisekSiteCommand navigates to calculators, generators, and BLN FLOW", () => {
  const tiles = parseLisekSiteCommand("Policz płytki 3D");
  assert.equal(tiles?.type, "navigate");
  if (tiles?.type === "navigate") assert.equal(tiles.href, "/kalkulator-plytek");

  const invoice = parseLisekSiteCommand("Otwórz generator faktur VAT");
  assert.equal(invoice?.type, "navigate");
  if (invoice?.type === "navigate") assert.equal(invoice.href, "/generator-faktur");

  const bln = parseLisekSiteCommand("Otwórz BLN FLOW");
  assert.equal(bln?.type, "navigate");
  if (bln?.type === "navigate") assert.equal(bln.href, "/asystenci-ai");
});

test("parseLisekSiteCommand stages priced items straight into Offer Generator", () => {
  const cmd = parseLisekSiteCommand("Stwórz ofertę na montaż 2000 zł i dostawę 500 zł");
  assert.equal(cmd?.type, "stage_offer_and_navigate");
  if (cmd?.type === "stage_offer_and_navigate") {
    assert.equal(cmd.href, "/generator-ofert");
    assert.equal(cmd.items.length, 2);
    assert.equal(cmd.items[0].netPrice, 2000);
    assert.equal(cmd.items[1].netPrice, 500);
  }
});

test("parseLisekSiteCommand handles search, language switch, and ignores normal questions", () => {
  const search = parseLisekSiteCommand("Otwórz wyszukiwarkę");
  assert.equal(search?.type, "open_search");

  const lang = parseLisekSiteCommand("Zmień język na angielski");
  assert.equal(lang?.type, "switch_lang");
  if (lang?.type === "switch_lang") assert.equal(lang.targetLang, "en");

  const question = parseLisekSiteCommand("Jak obliczyć marżę handlową od ceny netto?");
  assert.equal(question, null);
});

test("parseLisekSiteCommand triggers DEMO mode and PDF export on current tool", () => {
  const demo = parseLisekSiteCommand("Włącz tryb DEMO");
  assert.equal(demo?.type, "trigger_demo");

  const demoEn = parseLisekSiteCommand("Load demo");
  assert.equal(demoEn?.type, "trigger_demo");

  const pdf = parseLisekSiteCommand("Pobierz PDF");
  assert.equal(pdf?.type, "trigger_pdf");

  const pdfEn = parseLisekSiteCommand("Export PDF");
  assert.equal(pdfEn?.type, "trigger_pdf");
});
