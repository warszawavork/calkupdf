import test from "node:test";
import assert from "node:assert/strict";
import {
  appendBlnFlowHistory,
  BLN_FLOW_MAX_HISTORY,
  BLN_FLOW_PRESETS,
  BLN_FLOW_REFINE_ACTIONS,
  BLN_FLOW_TONE_OPTIONS,
  buildBlnFlowTrace,
  buildBlnFlowVariables,
  parseBlnFlowNaturalCommand,
  resolveBlnFlowRoute,
  sanitizeBlnFlowCustomTemplates,
  sanitizeBlnFlowHistory,
} from "./blnFlowEngine";

test("parseBlnFlowNaturalCommand detects calculation mode, Outlook 365, and PDF toggles with 0 AI cost", () => {
  const res = parseBlnFlowNaturalCommand(
    "Policz wycenę z cennika, włącz ofertę PDF i otwórz Outlook 365 bez WhatsApp",
    {
      preferCalcBot: false,
      includeOfferPdf: false,
      includeWhatsApp: true,
      requireHitlReview: true,
      mailClient: "gmail",
    }
  );
  assert.equal(res.next.preferCalcBot, true);
  assert.equal(res.next.includeOfferPdf, true);
  assert.equal(res.next.includeWhatsApp, false);
  assert.equal(res.next.mailClient, "outlook_office");
  assert.equal(res.matchedPresetId, "quote_pdf");
  assert.ok(res.summaryChanges.length >= 4);
});

test("parseBlnFlowNaturalCommand handles empty input gracefully", () => {
  const res = parseBlnFlowNaturalCommand("   ", {
    preferCalcBot: false,
    includeOfferPdf: true,
    includeWhatsApp: true,
    requireHitlReview: true,
    mailClient: "gmail",
  });
  assert.deepEqual(res.next, {});
  assert.equal(res.summaryChanges.length, 0);
  assert.equal(res.matchedPresetId, null);
});

test("BLN_FLOW_PRESETS provides 3 clean ready-to-run starter templates", () => {
  assert.equal(BLN_FLOW_PRESETS.length, 3);
  for (const preset of BLN_FLOW_PRESETS) {
    assert.ok(preset.name.length > 0);
    assert.ok(preset.sampleMessage.length > 20);
  }
});

test("buildBlnFlowVariables marks filled vs empty tokens cleanly", () => {
  const vars = buildBlnFlowVariables({
    name: "Marek",
    phone: "",
    email: "marek@firma.pl",
    subject: "Oferta domu 70m2",
    botName: "Doradca Norvil",
    mailClientLabel: "Gmail",
    knowledgeCountLabel: "12 reg.",
    includeOfferPdf: true,
    includeWhatsApp: true,
  });
  const byToken = new Map(vars.map((v) => [v.token, v]));
  assert.equal(byToken.get("{{imie}}")?.filled, true);
  assert.equal(byToken.get("{{telefon}}")?.filled, false);
  assert.equal(byToken.get("{{email}}")?.filled, true);
  assert.ok(byToken.get("{{kanaly}}")?.value.includes("Oferta PDF"));
});

test("buildBlnFlowTrace renders Human-in-the-Loop waiting state clearly", () => {
  const trace = buildBlnFlowTrace({
    stepStatuses: { 1: "done", 2: "done", 3: "done", 4: "done", 5: "waiting_review", 6: "idle" },
    detectedFieldsCount: 3,
    knowledgeSummary: "10 reguł · 2 PDF",
    botName: "Asystent Wycen",
    requireHitlReview: true,
    hitlApproved: false,
    generationMs: 1840,
    mailClientLabel: "Gmail",
    includeWhatsApp: true,
    includeOfferPdf: true,
  });
  assert.equal(trace.length, 6);
  assert.equal(trace[3].durationLabel, "1.8 s");
  assert.equal(trace[4].status, "waiting_review");
  assert.match(trace[4].detail, /Zatwierdziłeś|Zatwierdź/i);
});

test("appendBlnFlowHistory caps entries at BLN_FLOW_MAX_HISTORY and sanitizes corrupt records", () => {
  let list = sanitizeBlnFlowHistory([{ bad: true }, null, "oops"]);
  assert.equal(list.length, 0);
  for (let i = 0; i < BLN_FLOW_MAX_HISTORY + 4; i++) {
    list = appendBlnFlowHistory(list, {
      presetName: "Test",
      clientName: `Klient ${i}`,
      botName: "Bot",
      incomingText: "Hej",
      draftReply: `Odpowiedź ${i}`,
      phone: "",
      email: "",
      subject: "Temat",
      durationMs: 900,
    });
  }
  assert.equal(list.length, BLN_FLOW_MAX_HISTORY);
  assert.equal(list[0].clientName, `Klient ${BLN_FLOW_MAX_HISTORY + 3}`);
});

test("resolveBlnFlowRoute supports manual bypass, forced calculation, and conditional auto-branching", () => {
  const autoQuote = resolveBlnFlowRoute("Proszę o wycenę domu 70m2 netto", "auto_conditional");
  assert.equal(autoQuote.useCalculation, true);
  assert.ok(autoQuote.matchedTriggers.length >= 2);

  const autoSimple = resolveBlnFlowRoute("Czy macie wolny termin w piątek?", "auto_conditional");
  assert.equal(autoSimple.useCalculation, false);

  const forcedOff = resolveBlnFlowRoute("Proszę o wycenę 70m2", "without_calculation");
  assert.equal(forcedOff.useCalculation, false);

  const forcedOn = resolveBlnFlowRoute("Dzień dobry", "with_calculation");
  assert.equal(forcedOn.useCalculation, true);
});

test("sanitizeBlnFlowCustomTemplates validates and caps custom user templates", () => {
  const clean = sanitizeBlnFlowCustomTemplates([
    { bad: true },
    {
      id: "tpl_1",
      name: "Mój przepływ Norvil",
      branchMode: "with_calculation",
      includeOfferPdf: true,
      includeWhatsApp: true,
      requireHitlReview: true,
      mailClient: "outlook_office",
      subjectPrefix: "Oferta Norvil",
    },
  ]);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].branchMode, "with_calculation");
  assert.equal(clean[0].mailClient, "outlook_office");
});

test("BLN_FLOW_TONE_OPTIONS and BLN_FLOW_REFINE_ACTIONS expose 3 concise choices each", () => {
  assert.equal(BLN_FLOW_TONE_OPTIONS.length, 3);
  assert.equal(BLN_FLOW_REFINE_ACTIONS.length, 3);
});
