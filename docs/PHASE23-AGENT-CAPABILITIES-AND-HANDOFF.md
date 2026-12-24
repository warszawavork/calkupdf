# CALCUPDF STUDIO - PHASE 23: AI AGENT CAPABILITIES & HUMAN HANDOFF

**Status koncowy:** `CONDITIONAL GO - INTERNAL AGENT TOOLS READY, EXTERNAL INTEGRATIONS REMAIN`
**Data raportu:** 2026-12-24
**Zakres:** Zatwierdzone narzedzia agenta AI, przechwytywanie leadow za jawna zgoda, kolejka przekazania sprawy czlowiekowi (`waiting_for_human`), Centrum spraw wlasciciela (`/asystenci-ai/sprawy`), panel operacyjny admina oraz opcjonalne powiadomienia Resend/Telegram (domyslnie wylaczone).

---

## A. Podsumowanie wykonawcze
W ramach PHASE 23 zbudowano bezpieczny, domyslnie zamkniety (fail-closed) fundament mozliwosci agentowych dla modulu Asystenci AI w CalcuPDF Studio. System udostepnia wylacznie 7 jawnie zatwierdzonych narzedzi po stronie serwera, wymusza jednorazowe kryptograficzne tokeny potwierdzenia dla operacji zapisujacych oraz oddziela zweryfikowane testy lokalne/mockowe od integracji zewnetrznych, ktore pozostaja niewlaczone i wymagaja konfiguracji wlasciciela.

## B. Cel i granice zakresu
- Brak produkcyjnego wdrozenia (`wrangler deploy`, `firebase deploy` nie byly wykonywane).
- Brak zmian w `firestore.rules`, `wrangler.jsonc`, DNS, sekretach ani `CONTACT_FROM_EMAIL`.
- Brak zmian w Lisek AI (`/api/ai`), generatorach dokumentow (faktury, oferty, CMR, protokoly), kalkulatorach i formacie backupu.
- Brak wysylki prawdziwych e-maili lub wiadomosci Telegram podczas testow.

## C. Stan wyjsciowy i checkpoint
- Utworzono checkpoint po PHASE 22 w `.checkpoints/phase22-checkpoint-2026-12-24/`.
- Katalog `public/` pozostaje czysty (przeniesiono tymczasowy zalacznik promptu poza `public/`).
- Zweryfikowano istniejace integracje Resend i Telegram w `src/app/api/contact/route.ts` oraz walidatory w `src/lib/aiProviderGuard.ts`.

## D. Przyczyna problemu z uruchomieniem dev servera i naprawa
- Po restarcie kontenera katalog `node_modules` nie byl zainstalowany (`./node_modules/.bin/tsc: not found`), co uniemozliwialo start `next dev`.
- Wywolano instalacje zaleznosci (`install_applet_dependencies`).
- Dodatkowo usunieto 3 ostrzezenia/bledy reguly ESLint `react-hooks/set-state-in-effect` w `src/components/AdminAgentOperationsPanel.tsx` i `src/components/OwnerCasesInboxClient.tsx`.
- Zrestartowano serwer deweloperski na porcie 3000 po pomyslnym buildzie i lincie.

## E. Flagi srodowiskowe (fail-closed)
Wszystkie 5 flag w `src/lib/agentTypes.ts` przyjmuje domyslnie wartosc `false` i jest odczytywane wylacznie ze zmiennych srodowiskowych serwera (bez mozliwosci nadpisania przez `localStorage`, query string ani naglowki klienta):
- `AI_AGENT_TOOLS_ENABLED=false`
- `AI_LEAD_CAPTURE_ENABLED=false`
- `AI_HUMAN_HANDOFF_ENABLED=false`
- `AI_NOTIFICATIONS_ENABLED=false`
- `AI_AUTOMATIONS_ENABLED=false`

## F. Centralny rejestr narzedzi (`src/lib/agentToolRegistry.ts`)
Zarejestrowano dokladnie 7 zatwierdzonych narzedzi (brak `eval`, `new Function`, dowolnych URL-i i narzedzi zewnetrznych):
1. `search_knowledge_base` (`READ_ONLY`, brak potwierdzenia)
2. `get_business_information` (`READ_ONLY`, brak potwierdzenia)
3. `search_products_and_services` (`READ_ONLY`, brak potwierdzenia)
4. `get_faq_answer` (`READ_ONLY`, brak potwierdzenia)
5. `create_customer_lead` (`INTERNAL_WRITE`, wymaga jawnej zgody + tokenu potwierdzenia)
6. `request_human_handoff` (`INTERNAL_WRITE`, wymaga jawnej zgody + tokenu potwierdzenia)
7. `get_handoff_status` (`READ_ONLY`, scisla izolacja wzgledem `sessionHash`)

Domyslne ustawienia wlasciciela utrzymuja narzedzia zapisujace (`create_customer_lead`, `request_human_handoff`, `get_handoff_status`) wylaczone do momentu swiadomego wlaczenia.

## G. Kryptograficzny przeplyw potwierdzen (`src/lib/agentConfirmation.ts`)
Token potwierdzenia jest jednorazowy i kryptograficznie zwiazany z:
`sessionHash + assistantId + actionId + canonical payloadHash + expiresAt + nonce`.
System blokuje:
- brak tokenu (`CONFIRMATION_MISSING`),
- ponowne uzycie / replay (`CONFIRMATION_REPLAYED`),
- modyfikacje danych po zatwierdzeniu (`PAYLOAD_HASH_MISMATCH`),
- uzycie miedzy sesjami (`CONFIRMATION_CROSS_SESSION`),
- wygasniecie TTL (`CONFIRMATION_EXPIRED`).

## H. Server-side Tool Executor (`src/lib/agentToolExecutor.ts`)
Wykonuje sztywny potok:
1. Walidacja nazwy narzedzia (allowlista).
2. Walidacja schematu, limitu bajtow oraz blokada kluczy `__proto__`, `constructor`, `prototype`, `ownerUid`, `tenantId`, `tenantScope`, `assistantId`, `apiKey`, `baseUrl`, `secretReference`, `permissionScope`.
3. Walidacja kontekstu sesji i `tenantScope`.
4. Przeciecie uprawnien: flaga env & brak kill switcha admina & zgoda wlasciciela & aktywny asystent & dozwolony dostawca AI.
5. Walidacja zgody i danych kontaktowych dla operacji `INTERNAL_WRITE` (przed zuzyciem slotu rate limit).
6. Kontrola limitow per-konwersacja, dziennych i na minute.
7. Weryfikacja jednorazowego tokenu potwierdzenia (lub zwrot wyzwania `confirmation_required`).
8. Wykonanie z twardym timeoutem (`Promise.race`).
9. Walidacja formatu wyniku.
10. Bezpieczny audyt metadanych (zero promptow, zero surowych kontaktow, zero sekretow).

## I. Model danych leadow i handoff (`src/lib/agentCaseStore.ts`)
- `CustomerLeadRecord`: 8 statusow (`new`, `reviewed`, `assigned`, `contacted`, `pending`, `resolved`, `rejected`, `spam`), zgoda `consentGranted: true`, wersja tekstu zgody `2026-12-lead-v1`, `marketingConsent: false`, notatki, historia statusow, soft-delete czyszczacy dane kontaktowe (PII).
- `HumanHandoffRecord`: 6 statusow (startowy `waiting_for_human`), flaga `aiSummaryVerified: false` (wymuszajaca oznaczenie podsumowania AI jako niezweryfikowanego), przypisanie, notatki, historia zmian, soft-delete czyszczacy PII.
- Idempotencja zapisow po `tenantScope::assistantId::idempotencyKey`.
- Uwaga o trwalosci: biezacy adapter `AgentCaseStore` dziala w pamieci serwera (gotowy do podpiecia pod kolekcje Firestore po publikacji regul).

## J. Opcjonalne powiadomienia (`src/lib/agentNotifications.ts`)
- Ponownie wykorzystuje istniejace integracje Resend (`RESEND_API_KEY`, `CONTACT_FROM_EMAIL`) i Telegram (`TELEGRAM_BOT_TOKEN`, `isValidTelegramBotToken`, `isValidTelegramChatId`).
- Domyslnie wylaczone (`AI_NOTIFICATIONS_ENABLED=false`, `emailEnabled=false`, `telegramEnabled=false`).
- Brak wymyslonego adresu odbiorcy; brak wysylki pelnej tresci rozmowy (tylko krotkie podsumowanie + link do `/asystenci-ai/sprawy`).
- Obsluga bramki recznego zatwierdzania (`pending_approval`), idempotencji po kluczu oraz ograniczonych ponowien (`maxAttempts: 3`) ze statusem `dead_letter`.

## K. Utwardzone endpointy API (`src/lib/agentApiHandlers.ts`)
Dodano 4 trasy Next.js App Router (kazda z `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, scisla lista metod HTTP 405, walidacja `Origin` na mutacjach oraz limitem bajtow strumienia JSON):
- `GET / POST / PATCH /api/ai-assistants/agent/tools`
- `POST /api/ai-assistants/agent/confirm`
- `GET / PATCH / DELETE /api/ai-assistants/cases`
- `GET / POST /api/admin/agent-operations`

## L. Centrum spraw wlasciciela (`/asystenci-ai/sprawy`)
- Nowa strona oznaczona `noindex, nofollow` (dodana do allowlisty w `src/lib/phase16SecuritySeo.test.ts`; `sitemap.xml` nadal zawiera wylacznie 58 publicznych adresow).
- Komponent `src/components/OwnerCasesInboxClient.tsx`: zakladki `Przeglad`, `Leady`, `Przekazania`, `Powiadomienia`, `Narzedzia AI`.
- Wyszukiwanie, filtrowanie po statusie, zmiana statusu, przypisywanie, notatki wewnetrzne, usuwanie danych kontaktowych (PII), wyrazna etykieta `Podsumowanie wygenerowane przez AI (niezweryfikowane)`.
- Link `Centrum spraw i leadow` dodany w naglowku Studia (`src/components/AiAssistantsPageClient.tsx`).

## M. Swiadome potwierdzenie klienta w czacie (`src/components/AssistantLeadHandoffModal.tsx`)
- Dwa przyciski w stopce `PublicAssistantChatClient.tsx`: `Zostaw zapytanie` i `Kontakt z czlowiekiem`.
- Checkbox zgody jest **domyslnie niezaznaczony** (`PROPOSED_LEAD_CONSENT_COPY_PL`, bez zgody marketingowej).
- Dwuetapowy przeplyw: przygotowanie wyzwania -> podsumowanie (co, komu, w jakim celu, jakie dane) -> przycisk `Potwierdzam wyslanie zapytania`.

## N. Operacje administratora (`src/components/AdminAgentOperationsPanel.tsx`)
Zamontowano w `src/components/AdminAiRuntimeTab.tsx`:
- Kill switche: `globalToolKillSwitch`, `globalSideEffectKillSwitch`, `leadCaptureKillSwitch`, `notificationsKillSwitch` (wymagany powod zmiany min. 3 znaki).
- Podglad flag srodowiskowych, zagregowanych statystyk wywolan, odrzucen, leadow/handoff i `dead_letter`.
- Brak domyslnego dostepu administratora do tresci prywatnych leadow i wiadomosci klientow.

## O. Zabezpieczenia i izolacja
- Izolacja miedzy wlascicielami (`tenantScope` wyliczany po stronie serwera).
- Izolacja miedzy sesjami dla `get_handoff_status` oraz tokenow potwierdzenia.
- Ochrona przed CSRF (`isTrustedAdminOrigin`), prototype pollution, przekroczeniem rozmiaru JSON, replayem i modyfikacja payloadu.
- Brak logowania promptow, surowych adresow e-mail, numerow telefonow i kluczy API w audycie.

## P. Limity i ochrona przed naduzyciami
Domyslne konserwatywne limity w `DEFAULT_AGENT_LIMITS`:
- max 12 wywolan narzedzi na konwersacje,
- max 250 wywolan narzedzi dziennie na asystenta,
- max 50 leadow dziennie na asystenta,
- max 30 spraw handoff dziennie na asystenta,
- max 5 zgloszen na sesje,
- max 12 zadan na minute,
- max 8 KB na argumenty narzedzia,
- max 20 powiadomien na godzine,
- TTL tokenu potwierdzenia: 10 minut.

## Q. Audyt i obserwowalnosc
`AgentAuditEvent` przechowuje wylacznie metadane operacyjne (`eventId`, `toolId`, `operationId`, `assistantId`, `ownerUid`, `conversationId`, `sessionHash`, `executionStatus`, `approvalStatus`, `latencyMs`, `errorCode`, `timestamp`).

## R. Wyniki testow automatycznych (lokalne + mockowe)
- `tsc --noEmit`: **PASS (0 bledow)**
- `eslint src` oraz `lint_applet`: **PASS (0 bledow, 0 ostrzezen)**
- `compile_applet` (`next build`): **PASS**
- `npm test`: **361/361 PASS, 0 FAIL** (w tym `src/lib/phase23AgentHandoff.test.ts` pokrywajacy ponad 55 scenariuszy rejestru, walidacji, timeoutow, izolacji KB, leadow, handoff, potwierdzen, mockowanych powiadomien, kill switchy, limitow, API 401/403/405/503 oraz higieny znakow).

## S. Co bylo testowane na mockach (uczciwa klasyfikacja)
- **MOCK TEST:** Wysylka powiadomien Resend i Telegram (`fetchImpl` wstrzykiwany lokalnie, brak realnego ruchu sieciowego).
- **LOCAL IN-MEMORY:** `AgentCaseStore`, `ConfirmationTokenStore`, `KnowledgeRepository`, `InMemoryKnowledgeVectorStore` i deterministyczne embeddingi w testach jednostkowych.

## T. Testy zablokowane / niewykonane w tym srodowisku (`BLOCKED` / `NOT RUN`)
- **Firestore Emulator & trwala persystencja wielo-instancyjna:** `NOT RUN` (brak podpietego emulatora / brak zmian w `firestore.rules`).
- **Cloudflare Workerd / Queues / Workflows / R2 / Vectorize:** `BLOCKED` (brak lokalnego srodowiska Workerd i zewnetrznych bindingow).
- **Prawdziwa wysylka Resend / Telegram:** `NOT RUN` (wymaga jawnej konfiguracji wlasciciela i wlaczenia flagi `AI_NOTIFICATIONS_ENABLED`).
- **Pelna wizualna kontrola Playwright na wielu viewportach:** `NOT RUN` po odzyskaniu kontenera (moze byc wykonana po uruchomieniu dev servera).

## U. Higiena kodu i SEO
- Brak dlugich kresek `U+2013` / `U+2014` w nowych plikach PHASE 23 (zweryfikowane testem automatycznym).
- Brak prywatnych adresow e-mail w nowych plikach PHASE 23 (zweryfikowane testem automatycznym).
- `sitemap.xml` utrzymuje scisle 58 publicznych adresow URL bez `/asystenci-ai/sprawy`, `/api` i `/admin`.

## V. Brak zmian w istniejacych modulach produkcyjnych
Nie zmodyfikowano:
- `/api/ai` (Lisek AI),
- generatorow faktur, ofert, CMR, protokolow,
- wzorow kalkulatorow,
- formatu kopii zapasowych,
- `wrangler.jsonc`, `firestore.rules`, `CONTACT_FROM_EMAIL`.

## W. Znane ograniczenia
- `AgentCaseStore` jest obecnie warstwa w pamieci serwera (po restarcie lub miedzy wieloma izolowanymi Workerami dane nie beda wspoldzielone do momentu podpiecia Firestore).
- Brak automatycznych workflow w tle (Cloudflare Queues/Workflows) do ponowien asynchronicznych po stronie infrastruktury.

## X. Lista zadan wlasciciela przed wlaczeniem produkcyjnym
1. Zatwierdzic tresc zgody RODO (`PROPOSED_LEAD_CONSENT_COPY_PL`) i zaktualizowac polityke prywatnosci.
2. Podpiac trwale repozytorium Firestore dla leadow, handoff, uprawnien, polityki admina i audytu (oraz opublikowac odpowiednie reguly).
3. Skonfigurowac sekrety i adres odbiorcy dla Resend / Telegram, jesli powiadomienia zewnetrzne maja zostac uruchomione.
4. Przetestowac przeplyw na srodowisku stagingowym (Cloudflare Workerd + realne bindingi R2/Vectorize).
5. Dopiero po przejsciu powyzszych punktow wlaczyc wybrane flagi srodowiskowe po jednej.

## Y. Plan wycofania (rollback)
- Natychmiastowe wylaczenie: ustawienie `globalToolKillSwitch=true` lub `globalSideEffectKillSwitch=true` w `/admin` bez redeployu kodu.
- Wycofanie srodowiskowe: pozostawienie wszystkich 5 flag `AI_*` na `false`.
- Backup kodu sprzed PHASE 23 znajduje sie w `.checkpoints/phase22-checkpoint-2026-12-24/`.

## Z. Werdykt koncowy
**`CONDITIONAL GO - INTERNAL AGENT TOOLS READY, EXTERNAL INTEGRATIONS REMAIN`**
Logika narzedzi agenta, zabezpieczen, potwierdzen, obslugi leadow/handoff, panelu wlasciciela i admina jest zaimplementowana, domyslnie wylaczona (fail-closed) oraz zweryfikowana testami (`tsc`, `eslint`, `next build`, 361/361 testow PASS). Do uruchomienia produkcyjnego wymagane sa trwala baza Firestore, konfiguracja zewnetrznych kanalow powiadomien, decyzje prawne wlasciciela oraz testy stagingowe Workerd.
