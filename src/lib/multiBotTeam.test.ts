import test from "node:test";
import assert from "node:assert/strict";
import {
  createDefaultAssistantProfileConfig,
  isKnowledgeItemVisibleForBot,
  MAX_TEAM_BOTS,
  resolveEffectiveTeamBots,
  validateAssistantProfileConfig,
} from "./assistantStudioTypes";
import { buildAssistantSystemPrompt } from "./assistantPromptBuilder";

test("Multi-Bot Team enforces max 3 bots, voice perspective, and shared vs per-bot knowledge isolation", () => {
  const base = createDefaultAssistantProfileConfig();
  base.name = "Glowny Bot";
  base.greeting = "Dzien dobry! W czym mozemy pomoc?";
  base.fallbackBehavior = "Jesli nie znam odpowiedzi, proponuje kontakt z doradca.";

  // 1. Rejects 4 bots (hard cap = MAX_TEAM_BOTS = 3)
  const tooMany = validateAssistantProfileConfig(
    {
      ...base,
      teamBots: Array.from({ length: MAX_TEAM_BOTS + 1 }, (_, idx) => ({
        id: `bot_${idx + 1}`,
        name: `Bot ${idx + 1}`,
        rolePreset: "custom",
        voicePerspective: "company",
      })),
    },
    { allowDraftPartial: true }
  );
  assert.equal(tooMany.ok, false);

  // 2. Accepts 3 specialized bots + shared and per-bot knowledge tiles
  const valid = validateAssistantProfileConfig(
    {
      ...base,
      teamBots: [
        {
          id: "bot_contact",
          name: "Recepcja 1. Kontakt",
          rolePreset: "first_contact",
          voicePerspective: "company",
          roleSubtitle: "Szybki pierwszy kontakt",
          instructions: "Zbieraj podstawowe dane kontaktowe.",
          greeting: "Dzien dobry! W czym mozemy pomoc?",
          avatarTone: "amber",
          active: true,
        },
        {
          id: "bot_rules",
          name: "Specjalista Zasad",
          rolePreset: "rules_specialist",
          voicePerspective: "advisor",
          roleSubtitle: "Cennik i gwarancje",
          instructions: "Podawaj dokladne stawki i zasady gwarancji.",
          greeting: "Dzien dobry, chetnie wyjasnie cennik i zasady.",
          avatarTone: "slate",
          active: true,
        },
        {
          id: "bot_expert",
          name: "Ekspert Ogolny",
          rolePreset: "full_expert",
          voicePerspective: "advisor",
          roleSubtitle: "Pelna wiedza firmy",
          instructions: "Kompleksowe doradztwo.",
          greeting: "Dzien dobry, pomoge w kazdej sprawie.",
          avatarTone: "graphite",
          active: true,
        },
      ],
      knowledgeTiles: [
        {
          id: "tile_shared",
          title: "Godziny pracy firmy",
          category: "biuro",
          content: "Biuro otwarte od poniedzialku do piatku 8:00-17:00.",
          validAsOf: "2026-12-29",
          active: true,
          scope: "all",
        },
        {
          id: "tile_rules_only",
          title: "Poufny cennik hurtowy B2B",
          category: "cennik",
          content: "Rabat hurtowy wynosi 18 procent dla zamowien powyzej 50 000 zl.",
          validAsOf: "2026-12-29",
          active: true,
          scope: "specific",
          assignedBotIds: ["bot_rules"],
        },
      ],
    },
    { allowDraftPartial: true }
  );

  assert.equal(valid.ok, true);
  if (!valid.ok) return;

  assert.equal(resolveEffectiveTeamBots(valid.data).length, 3);
  assert.equal(isKnowledgeItemVisibleForBot(valid.data.knowledgeTiles![0], "bot_contact"), true);
  assert.equal(isKnowledgeItemVisibleForBot(valid.data.knowledgeTiles![1], "bot_contact"), false);
  assert.equal(isKnowledgeItemVisibleForBot(valid.data.knowledgeTiles![1], "bot_rules"), true);

  // 3. System prompt for bot_contact: Company voice, punctuation standard, shared tile YES, rules-only tile NO
  const contactPrompt = buildAssistantSystemPrompt(valid.data, { activeBotId: "bot_contact" });
  assert.match(contactPrompt.systemInstruction, /GLOS FIRMY/);
  assert.match(contactPrompt.systemInstruction, /STANDARD INTERPUNKCJI/);
  assert.match(contactPrompt.systemInstruction, /Godziny pracy firmy/);
  assert.doesNotMatch(contactPrompt.systemInstruction, /Poufny cennik hurtowy B2B/);

  // 4. System prompt for bot_rules: Advisor voice, shared tile YES, rules-only tile YES
  const rulesPrompt = buildAssistantSystemPrompt(valid.data, { activeBotId: "bot_rules" });
  assert.match(rulesPrompt.systemInstruction, /GLOS DORADCY/);
  assert.match(rulesPrompt.systemInstruction, /Godziny pracy firmy/);
  assert.match(rulesPrompt.systemInstruction, /Poufny cennik hurtowy B2B/);

  // 5. First-reply script injects step-by-step greeting, missing-info questions, offer CTA, and signature
  const scripted = validateAssistantProfileConfig(
    {
      ...valid.data,
      teamBots: [
        {
          ...valid.data.teamBots![0],
          replyScript: {
            enabled: true,
            greetingTemplate: "Dzien dobry Panie/Pani {imie},",
            valuePitchHint: "Dopasuj dom modulowy 35m2 lub 70m2.",
            qualifyingQuestions: ["Jaki metraz Pana/Pania interesuje?", "Jaka miejscowosc?"],
            offerCtaText: "Aby przygotowac indywidualna oferte, prosze o podanie powyzszych szczegolow.",
            signature: "Pozdrawiamy,\nZespol Norvil",
          },
        },
      ],
    },
    { allowDraftPartial: true }
  );
  assert.equal(scripted.ok, true);
  if (!scripted.ok) return;
  const scriptedPrompt = buildAssistantSystemPrompt(scripted.data, { activeBotId: "bot_contact" });
  assert.match(scriptedPrompt.systemInstruction, /OBOWIAZKOWY SKRYPT 1\. ODPOWIEDZI KLIENTOWI/);
  assert.match(scriptedPrompt.systemInstruction, /KROK 1 - POWITANIE PO IMIENIU/);
  assert.match(scriptedPrompt.systemInstruction, /Jaki metraz Pana\/Pania interesuje\?/);
  assert.match(scriptedPrompt.systemInstruction, /Zespol Norvil/);

  // 6. Priority P1-P3 scoring & IF -> THEN Logic Rules with deterministic keyword match
  const withLogic = validateAssistantProfileConfig(
    {
      ...valid.data,
      knowledgeTiles: [
        {
          id: "t_low",
          title: "Informacja dodatkowa",
          category: "inne",
          content: "Parking dla klientow przed biurem.",
          validAsOf: "2026-12-29",
          active: true,
          scope: "all",
          priority: 1,
        },
        {
          id: "t_crit",
          title: "Cennik glowny 2026",
          category: "cennik",
          content: "Dom 70m2 stan pod klucz kosztuje 3150 zl netto za m2.",
          validAsOf: "2026-12-29",
          active: true,
          scope: "all",
          priority: 3,
        },
      ],
      logicRules: [
        {
          id: "rule_price",
          name: "Wycena i cena",
          triggerKeywords: "cena, wycena, koszt, ile kosztuje",
          actionType: "ask_missing_details",
          actionValue: "Dopytaj o miejscowosc i standard wykonania.",
          scope: "all",
          active: true,
        },
      ],
    },
    { allowDraftPartial: true }
  );
  assert.equal(withLogic.ok, true);
  if (!withLogic.ok) return;

  const logicPrompt = buildAssistantSystemPrompt(withLogic.data, {
    activeBotId: "bot_contact",
    userQuery: "Ile kosztuje dom 70m2?",
  });
  assert.match(logicPrompt.systemInstruction, /PRIORYTET P1 \(KRYTYCZNY\)/);
  assert.ok(
    logicPrompt.systemInstruction.indexOf("Cennik glowny 2026") <
      logicPrompt.systemInstruction.indexOf("Informacja dodatkowa"),
    "P1 critical tile must rank before P3 supporting tile"
  );
  assert.match(logicPrompt.systemInstruction, /2C\. LOGIKA DECYZYJNA I PRIORYTETY/);
  assert.match(logicPrompt.systemInstruction, /AKTYWNA TERAZ - ZASTOSUJ OBOWIAZKOWO/);
});
