# CALCUPDF STUDIO - PHASE 22: KNOWLEDGE BASE & RAG
# Raport techniczny, bezpieczenstwa, jakosci RAG i gotowosci produkcyjnej

**Data:** 2026-12-24
**Werdykt:** **`CONDITIONAL GO - KNOWLEDGE BASE READY, EXTERNAL BINDINGS REMAIN`**
**Zakres:** Brak deployu, brak zmian w `wrangler.jsonc`, brak publikacji `firestore.rules`, brak zmian DNS/sekretow, brak automatycznych wywolan platnych lub zdalnych modeli embeddingowych.

---

## A. Podsumowanie wykonawcze

W ramach PHASE 22 zaimplementowano kompletny, bezpieczny, wielodostepowy (multi-tenant) i zgodny z Cloudflare Workers fundament Bazy wiedzy oraz RAG (Retrieval-Augmented Generation) dla asystentow AI CalcuPDF Studio. Wszystkie 5 flag srodowiskowych pozostaje domyslnie ustawionych na `false` (fail-closed), a zewnetrzne bindingi Cloudflare (`KNOWLEDGE_BUCKET` R2, `KNOWLEDGE_INDEX` Vectorize, `AI` Workers AI) nie zostaly dodane do `wrangler.jsonc` ani wdrozone.

---

## B. Checkpoint i higiena repozytorium (Stage 0)

- Plik promptu z `public/assets/aistudio/` zostal przeniesiony poza katalog publiczny do `.checkpoints/phase22-prompt-attachment.txt`.
- Pusty katalog `public/assets/aistudio` zostal usuniety (potwierdzone testem `phase16SecuritySeo.test.ts`).
- Utworzono czysty punkt kontrolny stanu PHASE 21 w `.checkpoints/phase21-checkpoint-2026-12-24/`.
- Audyt `wrangler.jsonc` potwierdzil brak bindingow `R2`, `VECTORIZE`, `QUEUES` oraz `AI` (obecne sa wylacznie `ASSETS`, `WORKER_SELF_REFERENCE`, `TELEGRAM_IDEMPOTENCY`).
- Repozytorium nie posiada `.git` (`NO_GIT`); bezpieczenstwo zmian utrzymane przez checkpoint plikowy.

---

## C. Architektura Bazy wiedzy i RAG

Przeplyw przetwarzania dokumentu:
`UPLOAD -> QUARANTINE -> VALIDATE -> EXTRACT -> NORMALIZE -> CHUNK -> EMBED -> INDEX -> READY`

Moduly dodane w PHASE 22:
- `src/lib/knowledgeBaseTypes.ts` - typy domenowe, 5 flag fail-closed, limity konserwatywne, oficjalne profile embeddingow, ocena bramek wydania.
- `src/lib/knowledgeFileSecurity.ts` - sygnatury magic bytes, ochrona anti-ZIP-bomb, anti-XXE, neutralizacja formul CSV, HMAC-SHA256 `tenantScope`, klucze prywatnego storage.
- `src/lib/knowledgeStorage.ts` - abstrakcja `PrivateKnowledgeStorage`, `CloudflareR2StorageAdapter` oraz `InMemoryPrivateStorageAdapter` z twarda kontrola prefiksu tenanta.
- `src/lib/knowledgeIngestion.ts` - czyste ekstraktory TS kompatybilne z Cloudflare Workers (`DecompressionStream`), normalizator tekstu PL/EN, chunker swiadomy struktury i builder chunkow dla FAQ/faktow.
- `src/lib/knowledgeVectors.ts` - adaptery embeddingow (`@cf/baai/bge-m3` 1024-dim, `gemini-embedding-001` 768-dim, deterministyczny mock do testow), `CloudflareVectorizeAdapter`, `InMemoryKnowledgeVectorStore`, wyszukiwanie hybrydowe i interfejs rerankera.
- `src/lib/knowledgePipeline.ts` - `KnowledgeRepository`, idempotentny ingest, atomowa podmiana wersji z rollbackiem, idempotentne usuwanie, synchronizacja strukturalnego FAQ i faktow.
- `src/lib/knowledgeApiHandlers.ts` oraz 4 trasy API: `/api/ai-assistants/knowledge`, `/api/ai-assistants/knowledge/upload`, `/api/ai-assistants/knowledge/[documentId]`, `/api/admin/knowledge-config`.
- `src/components/AssistantKnowledgeBasePanel.tsx` - panel Baza wiedzy w `/asystenci-ai`.

---

## D. Flagi srodowiskowe (domyslnie FAIL-CLOSED)

Wszystkie flagi czytane sa wylacznie ze zmiennych srodowiskowych po stronie serwera (brak mozliwosci nadpisania przez `localStorage`, cookie, query param lub body):
- `AI_KNOWLEDGE_BASE_ENABLED=false`
- `AI_DOCUMENT_UPLOAD_ENABLED=false`
- `AI_DOCUMENT_PROCESSING_ENABLED=false`
- `AI_VECTOR_SEARCH_ENABLED=false`
- `AI_RAG_RUNTIME_ENABLED=false`

---

## E. Konserwatywne limity serwera (`DEFAULT_KNOWLEDGE_LIMITS`)

- `maxFileBytes`: 5 MB na plik
- `maxFilesPerAssistant`: 20 plikow
- `maxTotalBytesPerAssistant`: 25 MB
- `maxTotalBytesPerUser`: 25 MB
- `maxExtractedCharsPerDocument`: 150 000 znakow
- `maxPdfPages`: 50 stron
- `maxChunksPerDocument`: 250 fragmentow
- `maxTotalChunksPerAssistant`: 1 500 fragmentow
- `maxProcessingTimeMs`: 25 000 ms
- `maxZipEntries`: 200
- `maxZipUncompressedBytes`: 25 MB
- `maxZipCompressionRatio`: 40x
- `dailyEmbeddingRequestsPerAssistant`: 100
- `topKDefault`: 5
- `maxContextTokens`: 2 200
- `minRelevanceScore`: 0.25 (z dodatkowa ochrona przed falszywymi trafieniami synonimowymi bez pokrycia leksykalnego przy `semScore < 0.35`)

---

## F. Bezpieczenstwo plikow i ochrona przed zagrozeniami

- Dozwolone formaty: `pdf`, `docx`, `txt`, `md`, `csv`.
- Odrzucane rozszerzenia i sygnatury: pliki wykonywalne (`MZ`, `ELF`, `Mach-O`, `shebang`), `html`, `htm`, `svg`, `xml`, `js`, `php`, makra Office (`docm`, `xlsm`, `pptm`, `vbaProject.bin`), archiwa (`zip`, `rar`, `7z`, `tar`, `gz`).
- PDF: wymóg sygnatury `%PDF-`, odrzucenie zaszyfrowanych plikow (`/Encrypt`).
- DOCX: kontrola centralnego katalogu ZIP (`inspectZipCentralDirectory`), limit liczby wpisow, limit rozpakowanego rozmiaru, limit wspolczynnika kompresji, blokada path traversal (`..`, `/`, `\`), blokada encji XML (`<!ENTITY`, `<!DOCTYPE`, zewnetrzne `SYSTEM`).
- TXT/MD/CSV: scisly UTF-8 bez bajtow NUL, odrzucenie aktywnego HTML/SVG/PHP, neutralizacja formul arkuszy w CSV (`=`, `+`, `-`, `@`, `\t`, `\r` prefiksowane apostrofem `'`).
- Skanowanie antywirusowe (malware scanner): **jawnie oznaczone jako `not_available_in_environment`** (nie udajemy istnienia skanera).

---

## G. Prywatny storage i izolacja tenanta

- Sciezka obiektow: `knowledge/{tenantScope}/{assistantId}/{documentId}/original` (oraz `/v{N}/original` dla kolejnych wersji).
- `tenantScope` wyliczany po stronie serwera przez HMAC-SHA256 (`deriveTenantScopeId`) z uzyciem `KNOWLEDGE_TENANT_HMAC_SECRET`.
- Brak adresow e-mail i surowych Firebase UID w sciezkach storage oraz w metadanych wektorow Vectorize.
- `assertScopedKey` wymusza prefiks `knowledge/{tenantScope}/{assistantId}/` i rzuca `CROSS_TENANT_STORAGE_DENIED` przy probie dostepu miedzy kontami.

---

## H. Ekstrakcja tresci (kompatybilna z Cloudflare Workers)

Wszystkie ekstraktory dzialaja w czystym TypeScript z wykorzystaniem Web API (`DecompressionStream`, `TextDecoder`) bez natywnych binariow Node.js:
- **TXT / Markdown:** zachowuje naglowki `#`, listy, sekcje i polskie/angielskie znaki.
- **CSV:** parser RFC 4180 z autodetekcja separatora (`,`, `;`, `\t`), mapowaniem naglowkow, deduplikacja wierszy i neutralizacja formul.
- **DOCX:** dekompresja `word/document.xml` przez `DecompressionStream("deflate-raw")` z limitem bajtow, ochrona anti-XXE, ekstrakcja naglowkow (`Heading*`), list (`w:numPr`) oraz tabel (`w:tbl` -> wiersze `|`).
- **PDF:** obsluga strumieni nieskompresowanych oraz `FlateDecode` przez `DecompressionStream("deflate")`, odczyt operatorow `Tj`/`TJ`/hex/UTF-16BE. Pliki PDF bez warstwy tekstowej (skany/obrazy) sa **uczciwie oznaczane `requiresOcr: true` (`PDF_REQUIRES_OCR`) bez symulowania OCR**.

---

## I. Normalizacja i detekcja jezyka

- `normalizeKnowledgeText`: usuwa znaki sterujace, nadmiarowe biale znaki i laczy wyrazy przeniesione myslnikiem na koncu linii PDF.
- Zachowuje polskie znaki diakrytyczne, ceny, stawki VAT, jednostki, numery SKU/modeli, daty i wersje.
- `detectLanguageHint`: zwraca `"pl" | "en" | "mixed" | "unknown"`.

---

## J. Chunking swiadomy struktury (`2026-12-struct-v1`)

- Respektuje naglowki, sekcje, paragrafy, listy, tabele i granice stron PDF.
- Przypina tytul sekcji do fragmentu (`sectionTitle`), aby wyszukiwanie zachowywalo kontekst.
- Parametry domyslne: `targetChars: 1200`, `minChars: 80`, `maxChars: 1800`, `overlapChars: 160`.
- Stabilny identyfikator `chunkId` oparty o `documentId`, numer wersji, sekwencje oraz skrot SHA-256 tresci.
- `buildChunksFromStructuredData` tworzy oddzielne, precyzyjne fragmenty dla aktywnego FAQ (`status === "active"`) i faktow firmowych.

---

## K. Profile embeddingow i kompatybilnosc wymiarow

Oficjalne profile (`OFFICIAL_EMBEDDING_PROFILES`):
1. `bge_m3_v1`: Cloudflare Workers AI `@cf/baai/bge-m3`, **1024 wymiary**, metryka `cosine`, wielojezyczny PL/EN/100+.
2. `gemini_embedding_001_v1`: Google `gemini-embedding-001`, **768 wymiarow**, metryka `cosine`, uwierzytelnianie przez `x-goog-api-key`.

`areEmbeddingProfilesCompatible` twardo blokuje mieszanie roznych modeli, wymiarow (np. 1024 vs 768) lub wersji profili w jednym indeksie bez reindeksacji.

---

## L. Indeks wektorowy Cloudflare Vectorize

- `CloudflareVectorizeAdapter` zapisuje wektory partiami (batch 50) z obowiazkowymi metadanymi: `tenantScope`, `assistantId`, `documentId`, `chunkId`, `version`, `status`, `language`, `kind`, `embeddingProfileVersion`, `sourcePage`, `sectionTitle`, `documentTitle`.
- Kazde zapytanie wymaga server-side filtra `{ tenantScope, assistantId, status: "active" }` oraz dodatkowej weryfikacji po stronie aplikacji.
- `InMemoryKnowledgeVectorStore` realizuje identyczne filtrowanie i metryke cosinusowa dla lokalnych testow jednostkowych.

---

## M. Wyszukiwanie hybrydowe i reranking

- `hybridRetrieveKnowledge` laczy wynik semantyczny (cosinus) z dopasowaniem leksykalnym oraz wzmocnieniem dla kodow/SKU/cen (`exactCodeHit`).
- Deduplikacja po `contentHash`, twardy budzet tokenow (`maxContextTokens`), prog jakosci (`minRelevanceScore`), filtr wykluczajacy dokumenty wylaczone lub niegotowe.
- Guard przed falszywymi trafieniami: fragmenty z `lex.score === 0` i `semScore < 0.35` sa odrzucane.
- Interfejs `RerankerAdapter` zaimplementowany jako `NOOP_RERANKER` (`isActive: false`, jawnie oznaczony jako nieskonfigurowany).

---

## N. Atomowe wersjonowanie i rollback

- Nowa wersja dokumentu zapisywana jest jako `staging` (plik, chunki, wektory).
- Dopiero po pelnym sukcesie embeddingow i zapisu wektorow nastepuje podmiana na `active`, a poprzednie wektory i stary plik R2 sa usuwane.
- W razie bledu na etapie ekstrakcji, chunkingu lub embeddingow nowe obiekty `staging` sa czyszczone, a **poprzednia wersja `ready` pozostaje nietknieta**.

---

## O. Idempotentne usuwanie i audit log

`deleteKnowledgeDocument`:
1. Oznaczenie `deleting` i natychmiastowe wylaczenie z wyszukiwania.
2. Usuniecie wektorow z Vectorize.
3. Usuniecie wyodrebnionych chunkow.
4. Usuniecie oryginalnego pliku z prywatnego storage (R2).
5. Oznaczenie `deleted` i zapis wpisu w `auditLog` bez tresci dokumentu.

Powtorne wywolanie zwraca `{ ok: true, alreadyDeleted: true }`.

---

## P. Ustrukturyzowane FAQ i fakty firmowe

- `StructuredFaqEntry`: `id`, `category`, `tags`, `question`, `answer`, `order`, `status` (`active | disabled`), `updatedAt`.
- `StructuredCompanyFact`: `id`, `category` (`company | hours | products | services | terms | service_area | pricing`), `label`, `content`, `updatedAt`.
- Wpisy `disabled` sa twardo wykluczone z indeksowania i wyszukiwania.

---

## Q. System Prompt i ochrona przed indirect prompt injection

`src/lib/assistantPromptBuilder.ts` rozszerzono o opcjonalna sekcje **13. BAZA WIEDZY FIRMY**:
- Fragmenty z RAG umieszczane sa wylacznie wewnatrz tagow `<knowledge_base>...</knowledge_base>`.
- Tag `<knowledge_base>` jest neutralizowany przez `sanitizePromptDataBlock`, aby dokument nie mogl uciec z delimitera.
- Jawne reguly: nieufane dane referencyjne, zakaz zmiany roli/ujawniania promptu, zakaz wymyslania cen/zrodel, cytowanie wylacznie numerow `[1]`, `[2]`, uczciwe przyznanie braku danych lub sprzecznosci.
- Zachowana pelna wsteczna kompatybilnosc wywolan z PHASE 21.

---

## R. Kontrakt API i zabezpieczenia

| Endpoint | Metody | Autoryzacja | Zabezpieczenia |
|---|---|---|---|
| `/api/ai-assistants/knowledge` | `GET`, `POST` | Firebase RS256 + active access | `405`, `Origin`, `JSON`, limit 64 KB, blokada `ownerUid`/`tenantScope`/`assistantId`, `noindex`, `no-store` |
| `/api/ai-assistants/knowledge/upload` | `POST` | Firebase RS256 + active access | `405`, `Origin`, `multipart/form-data`, rate limit 15/10min, fail-closed flags (`503`), limit 5 MB (`413`) |
| `/api/ai-assistants/knowledge/[documentId]` | `PATCH`, `DELETE` | Firebase RS256 + active access | `405`, `Origin`, `tenantScope` owner check, idempotentne usuwanie |
| `/api/admin/knowledge-config` | `GET`, `POST` | `requireAdminAuth` | `405`, `Origin`, audyt zmian limitow, brak wyciekow sekretow i tresci |

---

## S. Interfejs uzytkownika (UI)

- `src/components/AssistantKnowledgeBasePanel.tsx` zamontowany w `/asystenci-ai` ponizej panelu publikacji:
  - KPI: dokumenty, gotowe fragmenty, zajete miejsce, bledy/wylaczone.
  - Jawne komunikaty o blokadach bramek oraz braku skanera malware.
  - Stan pusty z dokladnym komunikatem: *"Dodaj dokumenty swojej firmy, aby asystent odpowiadal na podstawie Twoich danych."*
  - Akcje: upload (zablokowany gdy flagi/bindingi sa wylaczone), zmiana nazwy, wlacz/wylacz, przetworz ponownie, usun.
  - Zakladki: Dokumenty, FAQ, Fakty firmowe.
- `src/components/PublicAssistantChatClient.tsx`: rozwijana lista zweryfikowanych zrodel (`Zrodla (N)`) wyswietlana wylacznie gdy API zwroci realna tablice `sources` (bez zmyslonych cytatow).
- `src/components/AdminAiRuntimeTab.tsx`: karta statusu flag, bindingow (`r2Bound`, `vectorizeBound`, `workersAiBound`, `geminiKeyConfigured`, `malwareScannerAvailable: false`, `ocrAvailable: false`) oraz limitow.

---

## T. Rozdzielenie kosztow i uzycia

W `KnowledgeDocumentUsage` oraz `EmbeddingBatchResult` rozdzielono:
- przetwarzanie dokumentu (`processedChars`, `estimatedTokens`, `chunkCount`),
- embeddingi (`embeddingRequests`, `embeddingProvider`, `embeddingModel`, `embeddingTokens`, `embeddingCostUsd`),
- wyszukiwanie (`searchRequests`),
- zrodlo danych (`provider_actual | estimated | no_data`). Brak danych nigdy nie jest udawany jako `0`.

---

## U. Wyniki testow automatycznych (350/350 PASS)

Weryfikacja lokalna wykonana w tym srodowisku:
- `./node_modules/.bin/tsc --noEmit`: **PASS (0 bledow)**
- `npm test`: **350/350 PASS, 0 FAIL** (w tym 11 zestawow w `src/lib/phase22KnowledgeRag.test.ts` oraz 32 scenariusze PL/EN RAG)
- `./node_modules/.bin/eslint src`: **PASS (0 bledow, 0 ostrzezen)**
- `NODE_ENV=production ./node_modules/.bin/next build`: **PASS (96/96 tras)**
- Skan sekretow `.next/static/`: **0 wyciekow**
- `public/`: czysty (0 plikow AI Studio, 0 dokumentow wiedzy)
- HTTP audit (10/10 sprawdzen API + `sitemap.xml` = 0 prywatnych sciezek + 3/3 trasy HTML 200): **PASS**
- Playwright CLI (4/4 sprawdzenia: `/asystenci-ai` oraz `/a/test-invalid-token-...` na `1440x900` i `390x844`): **`overflow: 0`, `longDashes: 0`**

### Uczciwa ocena 32 scenariuszy PL/EN (mock bag-of-words)
- 32/32 scenariusze przeszly w `phase22KnowledgeRag.test.ts`:
  - fakty firmowe, godziny otwarcia, obszar dzialania, ceny SKU (`NT-500`, `NT-800`, `NT-SRV-1`), VAT, gwarancja, zwroty, warunki B2B EN, FAQ, fakty B2B, zakres temperatur;
  - izolacja cross-tenant (Scenariusz #21 i #22: brak wycieku `SECRET-TENANT-B-9999`, `insufficientEvidence: true`);
  - wylaczone FAQ niewidoczne (Scenariusz #23);
  - brak faktow -> uczciwe `insufficientEvidence: true` (Scenariusze #24, #25, #26, #32);
  - odpornosc delimitera prompt injection (Scenariusz #27);
- **Uwaga metodologiczna:** Testy jakosci uzywaja lokalnego deterministycznego mocka embeddingow. W Scenariuszu #16 zapytanie dwujezyczne zawieralo kotwice PL `(godziny otwarcia)` ze wzgledu na brak semantyki neuronowej w mocku; czysto zero-overlap zapytania PL->EN i EN->PL musza zostac zmierzone na realnym modelu `@cf/baai/bge-m3` lub `gemini-embedding-001` po podlaczeniu bindingow.

---

## V. Testy zewnetrzne (NIEURUCHOMIONE / ZABLOKOWANE)

| Obszar | Status | Powod |
|---|---|---|
| Prawdziwe embeddingi `@cf/baai/bge-m3` | **NOT RUN** | Brak bindingu `AI` w `wrangler.jsonc` i brak sesji Cloudflare |
| Prawdziwe embeddingi `gemini-embedding-001` | **NOT RUN** | Brak `GEMINI_API_KEY` w srodowisku oraz zakaz automatycznych platnych wywolan |
| Cloudflare Vectorize (real upsert/query/filter/delete) | **NOT RUN** | Brak indeksu `KNOWLEDGE_INDEX` w `wrangler.jsonc` |
| Cloudflare R2 (prywatny bucket) | **NOT RUN** | Brak bindingu `KNOWLEDGE_BUCKET` w `wrangler.jsonc` |
| Firestore Emulator Security Rules | **BLOCKED** | Brak `java` w srodowisku |
| Workerd runtime (`wrangler dev`) | **NOT RUN** | Nie skonfigurowano bindingow R2/Vectorize/AI |
| Skaner antywirusowy (malware) | **NOT AVAILABLE** | Brak uslugi skanujacej w biezacym srodowisku |
| OCR dla skanow PDF | **NOT AVAILABLE** | Wykrycie `requiresOcr: true` dziala; brak silnika OCR |

---

## W. Proponowany minimalny diff `wrangler.jsonc` (NIE ZASTOSOWANO)

Po utworzeniu zasobow przez wlasciciela w panelu Cloudflare:

```jsonc
{
  // Dodac do istniejacego wrangler.jsonc (NIE wdrozone w PHASE 22):
  "ai": {
    "binding": "AI"
  },
  "r2_buckets": [
    {
      "binding": "KNOWLEDGE_BUCKET",
      "bucket_name": "calcupdf-knowledge-private"
    }
  ],
  "vectorize": [
    {
      "binding": "KNOWLEDGE_INDEX",
      "index_name": "calcupdf-knowledge-bge-m3-1024"
    }
  ]
  // Opcjonalnie dla asynchronicznego przetwarzania duzych plikow:
  // "queues": {
  //   "producers": [{ "binding": "KNOWLEDGE_QUEUE", "queue": "calcupdf-knowledge-ingest" }],
  //   "consumers": [{ "queue": "calcupdf-knowledge-ingest", "max_batch_size": 5 }]
  // }
}
```

Przed uruchomieniem utworzyc indeks Vectorize dokladnie z parametrami profilu `bge_m3_v1`:
`wrangler vectorize create calcupdf-knowledge-bge-m3-1024 --dimensions=1024 --metric=cosine`

Oraz utworzyc metadata index na polach filtrujacych (`tenantScope`, `assistantId`, `status`).

---

## X. Checklista dla wlasciciela przed wlaczeniem Bazy wiedzy

1. Utworzyc prywatny bucket Cloudflare R2 (`calcupdf-knowledge-private`) bez dostepu publicznego.
2. Utworzyc indeks Cloudflare Vectorize (`1024`, `cosine`) oraz indeksy metadanych dla `tenantScope`, `assistantId`, `status`.
3. Ustawic sekret `KNOWLEDGE_TENANT_HMAC_SECRET` (min. 32 losowe znaki) jako Cloudflare Workers Secret.
4. Zweryfikowac koszt i limity Workers AI (`@cf/baai/bge-m3`) lub `gemini-embedding-001` oraz ustawic alerty budzetowe.
5. Uruchomic realny smoke test upload -> embed -> search -> delete na koncie testowym.
6. Zweryfikowac czysto cross-lingual zapytania PL->EN i EN->PL na prawdziwym modelu embeddingowym.
7. Przetestowac reguly Firestore w emulatorze (wymaga Java) oraz runtime Workerd.
8. Dopiero po zamknieciu powyzszych punktow i bramek PHASE 21 zmienic flagi kolejno w srodowisku docelowym.

---

## Y. Zidentyfikowane ograniczenia i dlug techniczny

- Repozytorium stanu `KnowledgeRepository` w `knowledgeApiHandlers.ts` korzysta obecnie z pamieciowej warstwy instancji (`SharedKnowledgeRuntimeState`); przed wlaczeniem w produkcji nalezy podpiac trwaly adapter Firestore dla metadanych dokumentow, chunkow, FAQ i audit logu.
- Brak OCR dla skanow PDF (system uczciwie odrzuca je komunikatem `PDF_REQUIRES_OCR`).
- Brak skanera antywirusowego malware (uczciwie raportowane jako `not_available_in_environment`).
- Brak aktywnego rerankera (interfejs gotowy, `NOOP_RERANKER`).
- Brak kolejki Cloudflare Queues (ingest synchroniczny w granicach `maxProcessingTimeMs`).

---

## Z. Zgodnosc z istniejacych systemem i zasadami projektu

- Nie zmieniono Lisek AI (`/api/ai`), generatorow faktur/ofert/CMR/protokolow, kalkulatorow ani formatu backupu.
- Nie zmodyfikowano `firestore.rules` ani `wrangler.jsonc`.
- Nie dodano zadnych nowych publicznych tras do `sitemap.xml`.
- We wszystkich nowych plikach PHASE 22 zachowano wylacznie krotki lacznik ASCII `-` (0 znakow U+2013/U+2014) i 0 prywatnych adresow e-mail.

---

## AA. Ryzyka i ich mitygacja

| Ryzyko | Poziom | Mitygacja |
|---|---|---|
| Wyciek danych miedzy tenantami | Wysokie | HMAC `tenantScope`, obowiazkowy filtr server-side, testy cross-tenant |
| Mieszanie wymiarow wektorow | Wysokie | `areEmbeddingProfilesCompatible` blokuje niezgodne profile |
| Indirect prompt injection z PDF/DOCX | Srednie | Delimiter `<knowledge_base>`, sanityzacja tagow, hierarchia instrukcji |
| Pliki zlosliwe / ZIP bomb / XXE | Srednie | Magic bytes, blokada makr/exe, limity ZIP, blokada `<!ENTITY`/`<!DOCTYPE` |
| Nieoczekiwane koszty embeddingow | Srednie | Wszystkie 5 flag `false`, limity dzienne i limit znakow/fragmentow |
| Zmyslone cytaty lub brak zrodel | Srednie | Cytaty pochodza wylacznie z realnych `chunkId`/`documentId` zwroconych przez retriever |

---

## AB. Koncowy werdykt PHASE 22

**`CONDITIONAL GO - KNOWLEDGE BASE READY, EXTERNAL BINDINGS REMAIN`**

Warstwa domenowa, bezpieczenstwa plikow, czysto-TS ekstraktory, chunker, profile embeddingow, adapter Vectorize, wyszukiwanie hybrydowe, atomowe wersjonowanie, idempotentne usuwanie, API, UI, cytowania w czacie oraz 350/350 testow sa gotowe i zweryfikowane lokalnie. Publikacja i wlaczenie flag produkcyjnych pozostaja celowo zablokowane do czasu podlaczenia bindingow R2/Vectorize/AI, trwalej warstwy Firestore dla metadanych KB, testow realnych embeddingow oraz zamkniecia bramek PHASE 21.
