import test from "node:test";
import assert from "node:assert/strict";
import {
  detectConflictingKnowledgeFacts,
  rankHybridKnowledgeCandidates,
  validateAndCleanRagReply,
  type HybridKnowledgeCandidate,
} from "./ragQualityGuard";

const SAMPLE_CORPUS: HybridKnowledgeCandidate[] = [
  {
    id: "c1",
    documentId: "doc_dostawa",
    documentTitle: "Dostawa i transport 2026",
    sourcePage: 1,
    sectionTitle: "Stawki za kilometr",
    text: "Koszt dostawy za km wynosi 15 zł netto na dzień 25 grudnia 2026. Darmowa dostawa powyżej 5000 zł netto.",
    validAsOf: "2026-12-25",
  },
  {
    id: "c2",
    documentId: "doc_biuro",
    documentTitle: "Biuro i kontakt",
    sourcePage: 1,
    sectionTitle: "Godziny otwarcia",
    text: "Biuro obsługi klienta czynne od poniedziałku do piątku 8:00-17:00. Telefon: +48 22 000 00 00.",
    validAsOf: "2026-12-20",
  },
  {
    id: "c3",
    documentId: "doc_produkcja",
    documentTitle: "Produkcja i terminy",
    sourcePage: 2,
    sectionTitle: "Czas realizacji",
    text: "Standardowy czas produkcji wynosi 7-10 dni roboczych od akceptacji projektu i wpłaty 30% zaliczki.",
    validAsOf: "2026-12-22",
  },
  {
    id: "c4",
    documentId: "doc_zwroty",
    documentTitle: "Zasady zwrotów i reklamacji",
    sourcePage: 3,
    sectionTitle: "Odstąpienie od umowy",
    text: "Klient indywidualny ma 14 dni na zwrot standardowego towaru. Produkty na wymiar nie podlegają zwrotowi.",
    validAsOf: "2026-12-15",
  },
  {
    id: "c5",
    documentId: "doc_cennik",
    documentTitle: "Cennik usług 2026",
    sourcePage: 1,
    sectionTitle: "Montaż i serwis",
    text: "Montaż podstawowy kosztuje 250 zł netto za godzinę. Dojazd serwisowy w Warszawie kosztuje 150 zł netto.",
    validAsOf: "2026-12-24",
  },
  {
    id: "c6",
    documentId: "doc_ksef",
    documentTitle: "Fakturowanie i KSeF",
    sourcePage: 1,
    sectionTitle: "Termin płatności",
    text: "Wystawiamy faktury VAT z terminem płatności 14 dni dla stałych klientów B2B oraz obsługujemy KSeF FA(3).",
    validAsOf: "2026-12-25",
  },
];

test("RAG 20-question benchmark: hybrid retrieval surfaces the exact right source for all 20 business queries", () => {
  const cases: Array<{ q: string; expectedDocId: string }> = [
    { q: "Ile wynosi koszt dostawy za km?", expectedDocId: "doc_dostawa" },
    { q: "Od jakiej kwoty dostawa jest darmowa?", expectedDocId: "doc_dostawa" },
    { q: "Czy stawka 15 zł za km obowiązuje 25 grudnia 2026?", expectedDocId: "doc_dostawa" },
    { q: "W jakich godzinach czynne jest biuro?", expectedDocId: "doc_biuro" },
    { q: "Jaki jest telefon do biura obsługi klienta?", expectedDocId: "doc_biuro" },
    { q: "Czy biuro działa w poniedziałki od 8:00?", expectedDocId: "doc_biuro" },
    { q: "Ile dni roboczych trwa produkcja?", expectedDocId: "doc_produkcja" },
    { q: "Jaka jest wymagana zaliczka na start produkcji?", expectedDocId: "doc_produkcja" },
    { q: "Czy produkcja trwa 7-10 dni roboczych?", expectedDocId: "doc_produkcja" },
    { q: "Ile dni mam na zwrot towaru?", expectedDocId: "doc_zwroty" },
    { q: "Czy produkty na wymiar podlegają zwrotowi?", expectedDocId: "doc_zwroty" },
    { q: "Jakie są zasady reklamacji i odstąpienia?", expectedDocId: "doc_zwroty" },
    { q: "Ile kosztuje montaż podstawowy za godzinę?", expectedDocId: "doc_cennik" },
    { q: "Jaki jest koszt dojazdu serwisowego w Warszawie?", expectedDocId: "doc_cennik" },
    { q: "Czy stawka 250 zł netto dotyczy montażu?", expectedDocId: "doc_cennik" },
    { q: "Jaki jest termin płatności faktury dla stałych klientów B2B?", expectedDocId: "doc_ksef" },
    { q: "Czy obsługujecie faktury KSeF FA(3)?", expectedDocId: "doc_ksef" },
    { q: "Ile dni na zapłatę faktury VAT?", expectedDocId: "doc_ksef" },
    { q: "Czy powyżej 5000 zł transport jest bezpłatny?", expectedDocId: "doc_dostawa" },
    { q: "Kiedy wpłaca się 30% zaliczki przed produkcją?", expectedDocId: "doc_produkcja" },
  ];

  assert.equal(cases.length, 20);
  for (const tc of cases) {
    const ranked = rankHybridKnowledgeCandidates(tc.q, SAMPLE_CORPUS, 3);
    assert.ok(ranked.length > 0, `Expected match for query: ${tc.q}`);
    assert.equal(
      ranked[0].documentId,
      tc.expectedDocId,
      `Query "${tc.q}" ranked ${ranked[0].documentId} instead of ${tc.expectedDocId}`
    );
  }
});

test("RAG quality guard eliminates citation-only replies like '[1]' and strips hallucinated citations", () => {
  const onlyOne = validateAndCleanRagReply("[1]", 2);
  assert.equal(onlyOne.wasCitationOnly, true);
  assert.match(onlyOne.cleanedReply, /Nie mam wystarczających informacji/);

  const onlyTwo = validateAndCleanRagReply("[1] [2].", 2);
  assert.equal(onlyTwo.wasCitationOnly, true);

  const hallucinated = validateAndCleanRagReply(
    "Koszt dostawy to 15 zł/km [1] oraz promocja [5].",
    2
  );
  assert.equal(hallucinated.wasCitationOnly, false);
  assert.deepEqual(hallucinated.strippedInvalidCitations, [5]);
  assert.deepEqual(hallucinated.validCitationIndices, [1]);
  assert.equal(hallucinated.cleanedReply.includes("[5]"), false);
  assert.equal(hallucinated.cleanedReply.includes("[1]"), false);
});

test("RAG contradiction detector flags conflicting delivery rates across sources", () => {
  const conflicts = detectConflictingKnowledgeFacts([
    { documentTitle: "Stary cennik 2025", text: "Transport kosztuje 10 zł/km." },
    { documentTitle: "Dostawa 2026", text: "Koszt dostawy za km wynosi 15 zł/km." },
  ]);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].valueA, "10 zł/km");
  assert.equal(conflicts[0].valueB, "15 zł/km");
});
