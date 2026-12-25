# CalcuPDF.com - Engineering Portfolio Case Study (`docs/PORTFOLIO-CASE-STUDY.md`)

**Projekt:** CalcuPDF Studio (`calcupdf.com`) - Local-First Document & Calculation Studio + Multi-Provider AI Assistants Platform  
**Status wersji:** Local-First Core Tools (zweryfikowane lokalnie) + Hardened AI Assistants Platform (gotowa do konfiguracji beta; produkcja zablokowana do zamkniecia zewnetrznych bramek)  
**Data aktualizacji:** 2026-12-25  
**Zasada wiarygodnosci:** Dokument nie zawiera wymyslonych metryk ruchu, liczby uzytkownikow, przychodow, benchmarkow ani nieistniejacych integracji. Kazdy obszar rozroznia wyraznie status: `zaimplementowane`, `lokalnie przetestowane`, `gotowe do konfiguracji`, `zablokowane (BLOCKED)` lub `planowane`.

---

## 1. Cel biznesowy i architektura produktowa

Mikrofirmy, wykonawcy budowlani, przewoznicy TSL oraz jednoosobowe dzialalnosci B2B potrzebuja szybkich, prywatnych narzedzi do tworzenia dokumentow A4 (ofert handlowych, faktur VAT/KSeF, listow CMR, protokolow odbioru, umow) oraz prostego sposobu na wdrozenie firmowego asystenta AI opartego o wlasna baze wiedzy.

**CalcuPDF.com** laczy dwa wyraznie rozdzielone filary:
1. **Local-First Document & Calculation Studio** (`zaimplementowane`, `lokalnie przetestowane`): generatory A4 PDF/JPG/XML oraz kalkulatory budowlane, finansowe i TSL dzialajace lokalnie w przegladarce (`localStorage` + IndexedDB mirror + szyfrowana kopia zapasowa `.calcupdf` AES-256-GCM) bez obowiazkowego konta.
2. **Multi-Provider AI Assistants Platform** (`zaimplementowane`, `lokalnie przetestowane` z mockami, `gotowe do konfiguracji` dla beta): platforma AI z rygorystyczna weryfikacja Firebase ID Token (RS256), 5-poziomowym RBAC, centralnym Provider Managerem, 8-etapowym Assistant Studio, baza wiedzy RAG, dwupanelowym workspace, wewnetrznym panelem leadow oraz publicznym czatem `/a/[publicId]`.

---

## 2. Diagram architektury systemu

```text
+------------------------------------------------------------------------------+
|  KLIENT / PRZEGLADARKA (Next.js App Router, React 19, TypeScript, Tailwind)  |
|  - Local-First Generators: Oferty, Faktury/KSeF, CMR, Protokoly, Umowy A4   |
|  - Calculators: Plytki 3D (Three.js), Farba, Panele, Marza/VAT, B2B, TSL    |
|  - Editorial Portal (/blog - 24 poradniki + mini-widgety kalkulacyjne)      |
|  - Lisek AI (FoxHelperWidget + foxContextGuide -> POST /api/ai SSE)          |
|  - Assistant Studio & Two-Panel Workspace (/asystenci-ai, noindex)          |
|  - Public Customer Chat (/a/[publicId], SHA-256 token lookup, safe Markdown)|
|  - Admin Control Center (/admin - RBAC, Invites, Provider Manager, Audit)   |
+--------------------------------------+---------------------------------------+
                                       | HTTPS + Bearer Firebase ID Token (RS256)
                                       v
+------------------------------------------------------------------------------+
|  WARSTWA SERWEROWA (Next.js API Routes / Cloudflare Workers OpenNext)        |
|  1. Auth & RBAC (adminAuth.ts, assistantAuth.ts, accessControl.ts)           |
|     - Web Crypto RS256 JWKS verification + email_verified === true           |
|     - Role: OWNER_ADMIN > ADMIN > AI_MANAGER > ASSISTANT_USER > USER         |
|  2. Unified Provider Manager & Router (aiProviderRegistry/Secrets/Routing)   |
|     - Allowlisted bindings ONLY (Cloudflare Worker Secrets / Secrets Store)  |
|     - Providers: Gemini, Groq, Cloudflare Workers AI, OpenRouter             |
|     - Pre-first-chunk SSE fallback + quotaGroupId circuit breaker            |
|  3. Prompt Builder v2 (assistantPromptBuilder.ts)                            |
|     - 7-level anti-injection hierarchy + 12 style params + 7 presets         |
|  4. Knowledge Base & RAG (knowledgeIngestion.ts, knowledgeFileSecurity.ts)   |
|     - Pure-TS extractors: TXT, MD, CSV (formula guard), DOCX (XXE), PDF/OCR  |
|  5. Persistence & Security (assistantFirestoreRest.ts, aiDurablePersistence) |
|     - Caller-token Firestore REST API + Least-Privilege firestore.rules      |
+------------------------------------------------------------------------------+
```

---

## 3. Diagram przeplywu wiadomosci i autoryzacji

### 3.1. Przeplyw wiadomosci AI (Lisek / Workspace / Public Chat)

```text
User Input (UI)
  -> Input bounds & Content-Type guard (apiSecurity.ts, stream-bounded JSON)
  -> Rate Limit (trusted cf-connecting-ip / daily + burst caps)
  -> Global Kill Switch & Release Gates (AI_RUNTIME_ENABLED / AI_RELEASE_*)
  -> Optional RAG Retrieval (strictly scoped by ownerUid + assistantId)
  -> Prompt Builder v2 (7-level hierarchy + <business_data> + <knowledge_base>)
  -> Provider Router (selectProviderKeyRoute + quotaGroupId health check)
       |-- Attempt 1 (primary key/provider) -> SSE stream delta -> Client
       |-- Failure BEFORE first chunk (429/5xx/timeout) -> independent quotaGroupId fallback
       |-- Failure AFTER first chunk -> clean close (never stitches two models)
       '-- All providers unavailable -> honest non-locking static guide fallback (Lisek)
                                        or neutral error state (Assistants)
  -> Pure-React Safe Markdown Render (AssistantMarkdownMessage.tsx, zero raw HTML)
```

### 3.2. Przeplyw autoryzacji i RBAC

```text
Google Sign-In (Firebase Auth)
  -> Client acquires Firebase ID Token (JWT RS256)
  -> Server extracts Authorization: Bearer <token>
  -> Web Crypto API verifies RS256 signature against Google JWKS (cached + key rotation)
  -> Verifies iss, aud === FIREBASE_PROJECT_ID, exp, iat, auth_time, sub, email_verified === true
  -> Server resolves ServerPrincipal:
       1. Env owner/admin allowlist (OWNER_ADMIN_UIDS/EMAILS, ADMIN_UIDS/EMAILS)
       2. Cold-start hydration from Firestore (`user_roles/{uid}`, `access_invites`)
          -> safe merge preserving newer timestamps & never overwriting env_bootstrap
       3. UID-bound role record (`user_roles/{uid}`) & status check (active/suspended/revoked)
       4. Pending verified invite (`access_invites`) -> one-time binding to Firebase UID
          -> best-effort write-through persistence (`durableSync` metadata returned by admin API)
  -> Fail-closed HTTP 401/403/503 if token invalid, config missing, or account suspended/revoked
```

---

## 4. Model danych i schemat RAG

| Kolekcja / Zasob | Klucz / Zakres | Izolacja danych (Firestore Rules + API) | Status |
|---|---|---|---|
| `companies/{userId}` | UID wlasciciela | Wlasciciel + Admin (z blokada konta technicznego Tally) | Zaimplementowane |
| `access_invites/{inviteId}` | ID zaproszenia | Wylacznie `isAdmin()` (zero publicznego wycieku e-maili) | Zaimplementowane |
| `user_roles/{uid}` | UID uzytkownika | Odczyt: wlasciciel lub Admin; zapis: wylacznie Admin | Zaimplementowane |
| `assistant_access/{uid}` | UID uzytkownika | Odczyt: wlasciciel lub Admin; zapis: wylacznie Admin | Zaimplementowane |
| `assistant_profiles/{ownerUid}` | UID wlasciciela | Wlasciciel z `hasActiveAssistantAccess()` + niezmienne `ownerUid` | Zaimplementowane |
| `assistant_business_profiles/{ownerUid}` | UID wlasciciela | Wlasciciel + Admin + `hasNoSecretFields()` | Zaimplementowane |
| `ai_provider_keys` / `ai_provider_limits` / `ai_provider_usage` | Metadane / nazwy bindingow | `isAiManager()` + `hasNoSecretFields()` (zero surowych kluczy) | Zaimplementowane |
| `ai_provider_audit` / `ai_provider_audit_log` / `access_audit_log` | Append-only audit | `allow update, delete: if false;` | Zaimplementowane |
| `ai_runtime_publications` / `ai_runtime_conversations` / `ai_runtime_messages` | `ownerUid` | Rozdzielone `create`/`update` z blokada przejecia `ownerUid` | Zaimplementowane |
| `ai_knowledge_docs` / `ai_knowledge_chunks` | `ownerUid` + `assistantId` | Izolacja per wlasciciel i asystent; chunking z SHA-256 i wersja | Zaimplementowane |
| `ai_agent_cases/{caseId}` | `ownerUid` | Wewnetrzny rejestr leadow / handoff; izolowany per wlasciciel | Zaimplementowane |
| `/{document=**}` | Catch-all | `allow read, write: if false;` (domyslnie wszystko zablokowane) | Zaimplementowane |

### Schemat potoku RAG (`src/lib/knowledgeIngestion.ts`, `knowledgeFileSecurity.ts`, `knowledgeVectors.ts`)
1. **Walidacja bezpieczenstwa pliku**: magic bytes, limity rozmiaru, inspekcja ZIP central directory (ochrona przed ZIP bomb), blokada encji XML/XXE, neutralizacja formul CSV (`=`, `+`, `-`, `@`).
2. **Ekstrakcja czystym TypeScriptem (Worker-safe)**: TXT, Markdown, CSV (RFC 4180), DOCX (`DecompressionStream("deflate-raw")`), PDF (`FlateDecode` + detekcja `/Encrypt` oraz uczciwa flaga `PDF_REQUIRES_OCR` dla skanow bez warstwy tekstowej).
3. **Chunking swiadomy struktury**: podzial po naglowkach/akapitach (1200-1800 znakow z nakladka 160 znakow), osobne precyzyjne chunki dla FAQ i faktow firmowych, identyfikatory z hashem SHA-256.
4. **Indeksowanie i wyszukiwanie**: wektoryzacja (`GEMINI_API_KEY` / Cloudflare Vectorize - `gotowe do konfiguracji`), filtracja po `tenantScope` i `assistantId`, cytowanie zrodel `[1]`, `[2]` w bezpiecznym bloku `<knowledge_base>`.

---

## 5. Najwazniejsze decyzje techniczne (do obrony na rozmowie rekrutacyjnej)

1. **Zero SDK wymagajacego Node crypto w warstwie Auth**: weryfikacja Firebase ID Token (RS256 JWKS) napisana na standardowym **Web Crypto API**, dzieki czemu ten sam kod dziala w Node.js i w Cloudflare Workers.
2. **Defense-in-Depth w zapisie do Firestore**: adapter `FirestoreRestAssistantStore` przekazuje zweryfikowany ID Token wywolujacego uzytkownika zamiast omijac reguly kluczem serwisowym; w fazie 3 dodatkowo zamknieto podatnosc przejecia `ownerUid` na operacji `update` w 5 kolekcjach AI oraz wymuszono `hasActiveAssistantAccess()` na `assistant_profiles`.
3. **Pre-first-chunk SSE Fallback + Circuit Breaker**: streaming odpowiedzi nigdy nie skleja tekstu z dwoch modeli po wyemitowaniu pierwszego fragmentu, a bledy `429`/`5xx` przechodza na niezalezna `quotaGroupId` z cooldownem.
4. **Zero wycieku dostawcow AI w warstwie publicznej**: zarowno SSE, jak i JSON `/api/ai` nie zwracaja nazw `gemini`/`groq`/`openrouter` do przegladarki, a przejsciowy fallback zwraca `tired: false`, aby nie blokowac widgetu Liska na stale.
5. **Spojne naglowki prawych paneli roboczych (Gold Design System 2.0)**: wszystkie 6 glownych generatorow A4 (`OfferGenerator`, `InvoiceGenerator`, `PolishDocumentGenerator`, `CmrGenerator`, `ProtocolGenerator`, `CarSaleContractGenerator`) wyswietla rzeczywisty tytul/numer aktywnego dokumentu w `DocumentPreviewPanel` (w tym live wyliczenie PCC-3 2% dla umowy sprzedazy pojazdu) oraz wspolny zamykalny pasek 3 krokow `WorkspaceQuickGuide`.
6. **Hydracja RBAC przy zimnym starcie izolatu (P0-6 zamkniete w kodzie)**: `resolveServerPrincipal` w `adminAuth.ts` domyslnie uruchamia bezpieczna hydracje `user_roles/{uid}` z Firestore przy cache miss oraz zapisuje zwiazane zaproszenia i role write-through; `accessApiHandlers.ts` zwraca uczciwe metadane `durableSync` (`persisted`/`hydrated` + `reason`) bez ukrywania bledow `firestore_rules_pending`.
7. **Kontekstowy przewodnik Liska (`src/lib/foxContextGuide.ts`)**: deterministyczny, dwujezyczny (PL/EN) modul mapujacy aktualna trase na sekcje, powitanie, 2 szybkie pytania oraz 2 linki robocze bez zbednych wywolan API.
8. **Pure-React Markdown bez `dangerouslySetInnerHTML`**: odpowiedzi AI sa parsowane do bezpiecznego drzewa komponentow React z walidacja protokolow URL (`http:`, `https:`, `mailto:`; blokada `javascript:`).

---

## 6. Rzeczywiste zweryfikowane wyniki testow (2026-12-25, Phase 4)

- **Zaleznosci (`bun install`)**: `PASS` (`EXIT_CODE=0`, `Checked 753 installs across 877 packages`).
- **TypeScript (`tsc --noEmit`)**: `PASS` (`EXIT_CODE=0`, `0` bledow).
- **ESLint (`npm run lint`)**: `PASS` (`EXIT_CODE=0`, `0` bledow, `0` ostrzezen).
- **Testy automatyczne (`npm test`)**: `PASS` (`423/423 PASS`, `39 suites`, `0 fail`, `0 skipped`, w tym `phase3GoldStandard.test.ts`, `phase4ProductExcellence.test.ts` i `foxIdentityPreservation.test.ts`).
- **Production build (`NODE_ENV=production next build`)**: `PASS` (`EXIT_CODE=0`).
- **HTTP smoke (`localhost:3000`)**: `PASS` (`18/18` tras `200`, w tym `/blog/ksef-fa3-faktura-vat-obowiazkowe-pola-2026`, `/umowa-kupna-sprzedazy-samochodu`, `/dokumenty`, `/kalkulatory`; `/api/admin/access/me` i `/api/admin/access/invites` -> `401`; `/api/public-assistants/invalid-probe-token-0001` -> `404`; `POST /api/ai` -> `200` bezpieczny fallback bez pola `provider`).
- **Playwright (lekka weryfikacja przegladarkowa Phase 4 + Phase 5)**: `PASS` (`/` na `1440/1024/768/390/360` px; `/umowa-kupna-sprzedazy-samochodu`, `/kalkulatory`, `/dokumenty` na `1440/360` px; `/generator-faktur` na `1440` px + kontekstowy przewodnik Liska `Generator Faktur + KSeF` + Global Search `Asystenci AI`; animacje i niezmienione obrazy Liska `filter: none`; `0 px` overflow, `0` zepsutych obrazkow, `0` dlugich kresek, `0` bledow i `0` ostrzezen konsoli - usuniete `data-nscript` AdSense; czesc zalogowana wymaga konta Google).

---

## 7. Uczciwe znane ograniczenia (`BLOCKED` / `NOT RUN`)

- **P0-7 `app_settings/access` i deploy regul Firestore**: `BLOCKED` (wlasciciel musi przeniesc `adminEmails` poza publicznie czytelny dokument i wdrozyc `firestore.rules` po tescie w emulatorze).
- **Firebase Firestore Rules Emulator**: `BLOCKED` w kontenerze budowania (brak Java 21+); gotowe skrypty w `scripts/test-firestore-*.mjs` do uruchomienia na hoscie z Java 21+.
- **Cloudflare Workers (`workerd`) & WAF Rate Limiting**: `BLOCKED` w kontenerze (`SIGILL` CPU na `workerd`); wymaga weryfikacji na zgodnym CI/stagingu Cloudflare przed wlaczeniem `AI_RELEASE_WORKERD_VERIFIED` i `AI_RELEASE_WAF_CONFIGURED`.
- **Zalogowany Two-Panel Workspace (`/asystenci-ai`), zywa hydracja Firestore i aktywny publiczny czat (`/a/[valid-token]`)**: `BLOCKED` w kontenerze bez logowania Google i skonfigurowanego projektu Firestore + klucza AI.
- **Platne wywolania zywych modeli AI**: `NOT RUN` (celowo wstrzymane zgodnie z zasada zero-paid-calls).
- **Licencjonowane fotografie na bloga**: `BLOCKED` (12 lokalnych grafik `.webp` udokumentowanych w `docs/BLOG-IMAGE-LICENSES.md` jako wymagajace podmiany na licencjonowane fotografie).
- **Przeglad prawny Polityki Prywatnosci**: `BLOCKED` (`LEGAL REVIEW REQUIRED` na `/polityka-prywatnosci` i `/en/privacy`).

---

## 8. Powtarzalny scenariusz demonstracyjny (19 krokow) + DANE PRZYKLADOWE

### Bezpieczne DANE PRZYKLADOWE (wylacznie do demonstracji - NIE do realnych walidatorow)
- **Oznaczenie:** `DANE PRZYKLADOWE`
- **Nazwa firmy:** `DANE PRZYKLADOWE - Pracownia Wnetrz Polnoc Sp. z o.o.`
- **Osoba kontaktowa:** `Anna Przykladowa`
- **E-mail testowy:** `biuro@demo-pracownia.invalid` (domena RFC 2606 `.invalid` - nigdy nie wysyla poczty)
- **Asystent testowy:** `Doradca Remontowy (DANE PRZYKLADOWE)`
- **Dokument testowy:** plik `.md` / `.txt` wlasnego autorstwa z przykladowym cennikiem `DANE PRZYKLADOWE` (np. `Konsultacja wstepna: 250 zl netto, czas realizacji: 14 dni roboczych`).

### Scenariusz prezentacji krok po kroku
1. **Strona glowna `/`**: pokaz uklad CalcuPDF Studio, wejscie do generatorow A4, sekcje Asystentow AI i Liska. *(Dziala lokalnie bez zaleznosci)*.
2. **Lisek AI (`FoxHelperWidget`)**: zaakceptuj lub odrzuc opcjonalne cookies w modalu RODO, otworz Liska, wpisz `"Gdzie wystawie fakture VAT?"`, pokaz odpowiedz bez ujawniania dostawcy, zamknij i otworz ponownie, pokazujac zachowany kontekst rozmowy. *(Dziala lokalnie w trybie fallback; zywe AI wymaga klucza serwerowego)*.
3. **Generatory dokumentow (`/generator-faktur`, `/generator-ofert`, `/generator-cmr`, `/protokol-odbioru`)**: pokaz prawy panel podgladu A4 z zywym tytulem aktywnego dokumentu i lokalnym zapisem bez logowania. *(Dziala lokalnie)*.
4. **Blog `/blog` i artykul**: pokaz 24 artykuly bez duplikatow, filtrowanie kategorii, wyszukiwarke, sortowanie oraz wejscie w poradnik KSeF FA(3) ze spisem tresci. *(Dziala lokalnie)*.
5. **Logowanie administratora (`/admin`)** *(Wymaga: konto Google + `FIREBASE_PROJECT_ID` + `OWNER_ADMIN_EMAIL`/`ADMIN_UIDS`)*: zaloguj sie kontem Google i pokaz zweryfikowany status roli `OWNER_ADMIN`.
6. **Centrum AI & Provider Manager (`/admin`)** *(Wymaga: konfiguracja admina)*: pokaz status allowlistowanych bindingow i limity (bez wyswietlania zadnych wartosci sekretow).
7. **Assistant Studio (`/asystenci-ai`)** *(Wymaga: sesja Google + uprawnienie `ASSISTANT_USER`/`ADMIN` + opublikowane `firestore.rules`)*: otworz 8-etapowy kreator.
8. **Utworzenie asystenta testowego**: wybierz preset `Doradca firmy budowlanej`, wpisz `DANE PRZYKLADOWE`.
9. **Konfiguracja roli i 12 parametrow stylu**: dostosuj formalnosc, dlugosc odpowiedzi, styl sprzedazowy i ograniczenia (guardrails).
10. **Dodanie legalnego dokumentu testowego (`.md` / `.txt`)** *(Wymaga: wlaczone flagi `AI_KNOWLEDGE_BASE_ENABLED` i `AI_DOCUMENT_UPLOAD_ENABLED`)*: wgraj plik `DANE PRZYKLADOWE`.
11. **Weryfikacja indeksowania** *(Wymaga: `GEMINI_API_KEY` + Vectorize / storage)*: pokaz rzeczywisty status przetwarzania chunkow.
12. **Rozmowa testowa w Studio** *(Wymaga: `AI_RUNTIME_ENABLED=true` + aktywny klucz AI)*: przetestuj proste i zlozone pytanie oraz probe prompt injection.
13. **Dwupanelowy workspace (`/asystenci-ai`)**: pokaz lewy panel listy rozmow i prawy panel aktywnego watku.
14. **Przelaczanie i wyszukiwanie rozmow**: utworz nowa rozmowe, przelacz watek, pokaz zachowanie historii.
15. **Publiczny link asystenta (`/a/[publicId]`)** *(Wymaga: wszystkie bramki publikacji `READY`)*: otworz opublikowany link w oknie prywatnym; pokaz tez bezpieczny `404` dla nieprawidlowego tokena.
16. **Izolacja danych**: wykaz, ze inne konto nie ma dostepu do rozmow ani dokumentow tego asystenta.
17. **Wewnetrzny panel leadow / handoff**: pokaz zgloszenia zapisane w `ai_agent_cases` wylacznie dla wlasciciela.
18. **Spojnosc produktu (Lisek + Studio)**: podkresl wspolny design system i neutralna warstwe AI z transparentna Polityka Prywatnosci (`/polityka-prywatnosci`).
19. **Dokumentacja inzynierska**: pokaz `docs/PORTFOLIO-CASE-STUDY.md`, `docs/CALCUPDF-GOLD-STANDARD.md`, `docs/PHASE-3-FINAL-GOLD-STANDARD-AND-BETA-READINESS.md`, `docs/PHASE-4-PRODUCT-EXCELLENCE.md` oraz `docs/PHASE-5-FOX-IDENTITY-AND-MOTION.md`.

### Krotka checklista gotowosci rekrutacyjnej (CV / rozmowa techniczna)
- Pokazac dzialanie 6 generatorow A4 bez logowania (`Local-First` + `.calcupdf` AES-256-GCM) i podgladu live `DocumentPreviewPanel`.
- Omowic weryfikacje Firebase ID Token RS256 na **Web Crypto API** (Worker-safe) oraz hydracje + write-through `AccessControlStore` (P0-6).
- Omowic pre-first-chunk SSE fallback, neutralnosc dostawcow AI w warstwie publicznej oraz pure-React Markdown (zero XSS).
- Uczciwie wskazac elementy `BLOCKED` / `NOT RUN` wymagajace srodowiska wlasciciela (emulator Firestore, `workerd`, WAF, klucze AI, recenzja prawna, fotografie blogowe).
