# CALCUPDF STUDIO - PHASE 23.2
# UNIFIED AI CONTROL CENTER REPORT

Data: 2026-12-24
Werdykt: **CONDITIONAL GO - CENTRAL PANEL READY, EXTERNAL CONFIGURATION REMAINS**

## A. Stan projektu przed PHASE 23.2

Przed rozpoczeciem PHASE 23.2 istnialy niezalezne moduly z faz 18-23.1:
- `src/lib/aiProviderRegistry.ts`, `aiProviderManagerTypes.ts`, `aiProviderLimits.ts`, `aiProviderRouting.ts`, `aiProviderSecrets.ts`, `aiProviderAdminHandler.ts` (PHASE 19),
- `AdminAssistantAccessTab.tsx` (PHASE 20),
- `AdminAiRuntimeTab.tsx`, `aiRuntimeFlags.ts`, `aiRuntimeQuotas.ts`, `aiRuntimeRouter.ts` (PHASE 21),
- `knowledgeApiHandlers.ts`, `knowledgeVectors.ts` (PHASE 22),
- `AdminAgentOperationsPanel.tsx`, `agentApiHandlers.ts` (PHASE 23),
- `accessControl.ts`, `accessApiHandlers.ts`, `AdminAccessManagerTab.tsx`, `/api/admin/access/me` i `/invites` (PHASE 23.1),
- oddzielna trasa Liska AI `src/app/api/ai/route.ts` z twardo wpisanymi limitami i promptem oraz `AdminAiKeysTab.tsx`.

Wszystkie 8 raportow historycznych w `docs/` zostalo zweryfikowanych jako istniejace i aktualne: `PHASE19-AI-PROVIDER-MANAGER.md`, `PHASE20-ASSISTANT-STUDIO.md`, `PHASE21-AI-RUNTIME-AND-CUSTOMER-CHAT.md`, `PHASE22-KNOWLEDGE-BASE-RAG.md`, `PHASE23-AGENT-CAPABILITIES-AND-HANDOFF.md`, `PHASE23-1-ACCESS-AND-ADMIN-AUTH.md`, `AI-ASSISTANTS-ARCHITECTURE.md`, `RELEASE-CANDIDATE-PHASE17.md`.

## B. Weryfikacja PHASE 23.1

Zweryfikowano model uprawnien z PHASE 23.1:
- `AdminDashboardClient.tsx` sprawdza rzeczywista role po stronie serwera przez `GET /api/admin/access/me` (z 1 auto-retry po `getIdToken(true)` przy `401`).
- `ADMIN_UIDS`, `ADMIN_EMAILS`, `OWNER_ADMIN_UIDS` i `OWNER_ADMIN_EMAILS` sa obslugiwane spojnie z wymogiem `email_verified === true`.
- Rola `AI_MANAGER` zostala podlaczona do `/api/admin/ai-providers/*` oraz nowych endpointow `/api/admin/ai-control-center/*` przez `requireRoleAuth(["provider_manager"])` (z zachowaniem blokady `403` dla `USER`, `ASSISTANT_USER`, niezweryfikowanych, zawieszonych i cofnietych kont).
- Zaproszenia e-mail i `LAST_OWNER_PROTECTED` dzialaja w `AccessControlStore` (w pamieci w srodowisku lokalnym; trwalosc w Firestore wymaga publikacji regul przez wlasciciela).
- W tym kontenerze zmienne `FIREBASE_PROJECT_ID` i `NEXT_PUBLIC_FIREBASE_*` nie sa ustawione, wiec live test logowania Google w przegladarce pozostaje **BLOCKED** do czasu konfiguracji zmiennych po stronie wlasciciela.

## C. Diagnoza istniejacych ustawien AI

Wykryto 4 glowne obszary rozproszenia:
1. Panel `/admin` wyswietlal 4 osobne, plaskie zakladki AI (`Asystenci AI - Dostep`, `AI Provider Manager`, `AI Runtime & Chat`, `Klucze AI (Lisek)`) bez wspolnej sekcji `Ustawienia systemowe -> Sztuczna inteligencja`.
2. `src/app/api/ai/route.ts` (Lisek AI) mial zahardcodowane limity (`DAILY_PER_IP = 20`, `BURST_PER_IP_PER_MIN = 10`), prompt `SITE_GUIDE`, temperature (`0.4`), timeout (`12000 ms`) i brak podpiecia do globalnego kill switcha ani rejestru uzycia.
3. `src/lib/aiProviderAdminHandler.ts` uzywal `requireAdminAuth`, blokujac delegowana role `AI_MANAGER` mimo jej widocznosci w UI.
4. `AdminDashboardClient.tsx` importowal wszystkie ciezkie zakladki synchronicznie (eager imports), powiekszajac poczatkowe chunki `/admin`.

## D. Mapa konfiguracji (Przed -> Po)

| Ustawienie | Obecna lokalizacja | Nowe zrodlo prawdy | Migracja |
| --- | --- | --- | --- |
| Rejestr providerow | `src/lib/aiProviderRegistry.ts` | Bez zmian (reuzyty) | Brak migracji |
| Profile wielu kluczy i quota groups | `AdminAiProviderManager.tsx`, `aiProviderManagerTypes.ts` | Sekcja `Dostawcy AI` w `AdminAiControlCenter` | Kompatybilne |
| Legacy Lisek env (`GEMINI_API_KEY`, `GROQ_API_KEY`) | `src/app/api/ai/route.ts`, `AdminAiKeysTab.tsx` | Zachowane jako adapter legacy w profilu `lisek` | Bez zmian w env |
| Lisek prompt, model, limity, fallback, timeout | Hardcoded w `src/app/api/ai/route.ts` | Profil `lisek` + `LisekAiBehaviorSettings` w `aiControlCenter.ts` | Domyslne = 1:1 legacy |
| Profile funkcji AI (`lisek`, `customer_assistants`, `knowledge_embeddings`, `agent_tools`, `admin_testing`) | Rozproszone | `AiControlCenterStore` (`src/lib/aiControlCenter.ts`) | Domyslnie fail-closed |
| Globalny AI kill switch | Tylko `aiRuntimeFlags` / `agentPolicy` | `AiControlCenterStore.globalKillSwitch` (egzekwowany tez w `/api/ai`) | Domyslnie `false` |
| Zgodnosc modeli (`embeddings`/`vision`/`temperature`) | Brak strazy | `validateModelCompatibility()` | Aktywne przy PATCH |
| Nawigacja `/admin` | 11 plaskich zakladek | Operacje + `Ustawienia systemowe` (`Uzytkownicy i uprawnienia`, `Sztuczna inteligencja`, `Ogolne, Bezpieczenstwo i Reguly`) | Skonsolidowano 4 zakladki AI |

## E. Nowa struktura Ustawien systemowych

W istniejacym panelu `/admin` dodano wizualnie wydzielona grupe **Ustawienia systemowe**:
1. **Uzytkownicy i uprawnienia** (`AdminAccessManagerTab.tsx`, lazy-loaded).
2. **Sztuczna inteligencja** (`AdminAiControlCenter.tsx`, lazy-loaded) z 10 spojnymi podsekcjami:
   - Overview;
   - Dostawcy AI (reuzywa `AdminAiProviderManager`);
   - Klucze API (reuzywa `AdminAiKeysTab` + przejscie do Multi-Key Manager);
   - Lisek AI (model, fallback, limity, zachowanie, prompt, `Test Liska`);
   - Modele AI (katalog z mozliwosciami `Chat`/`Vision`/`Embeddings`/`Tools`/`Reasoning`/`Temperature`/`Streaming`);
   - Limity (profile funkcji + globalny kill switch);
   - Wykorzystanie (uczciwe `No data` przy braku rekordow, bez falszywych wykresow);
   - Asystenci AI (reuzywa `AdminAssistantAccessTab` + `AdminAiRuntimeTab`, widoczne dla `assistant_access`);
   - Narzedzia agentow (reuzywa `AdminAgentOperationsPanel`);
   - Stan systemu (allowlista bindingow boolowskich + dziennik audytu Centrum AI).
3. **Ogolne, Bezpieczenstwo i Reguly** (dotychczasowa zakladka `system`).

Estetyka `AdminAiControlCenter.tsx` stosuje palete Warm Canvas (`#F6F3EE`), Graphite (`#20252B`), Fox Amber (`#E98636`), Amber Ink (`#A94D0E`), Soft Sage (`#DCE8E6`) i Sage Ink (`#1F4E4A`).

## F. Provider Registry

Reuzyto istniejacy rejestr `AI_PROVIDER_REGISTRY` z PHASE 19 (`gemini`, `groq`, `cloudflare_workers_ai`, `openrouter`) bez tworzenia drugiego rejestru. Statusy providerow sa wyliczane wylacznie przez `resolveHonestStatus()` na podstawie realnej dostepnosci bindingow, wyniku realnego testu i realnych zdarzen uzycia (`active`, `connected`, `configured`, `not_tested`, `degraded`, `rate_limited`, `missing_secret`, `missing_binding`, `disabled`).

## G. Multi-Key Manager

Zarzadzanie wieloma nazwanymi kluczami (`displayName`, `accountLabel`, `projectLabel`, `environment`, `secretReference`, `secretBindingName`, `isPrimary`, `priority`, `allowedModels`, `quotaScope`, `quotaGroupId`, archiwizacja i reaktywacja) pozostalo w jednym miejscu - reuzywanym `AdminAiProviderManager.tsx` (dostepnym pod `Ustawienia systemowe -> Sztuczna inteligencja -> Dostawcy AI`).

## H. Secret references

Zadna wartosc klucza API, token ani fragment maski nie jest przechowywany w Firestore, `localStorage`, API ani UI. Podczas testow PHASE 23.2 wykryto i naprawiono istotny blad: `assertNoSecretFields()` zwraca `{ ok: boolean }` zamiast rzucac wyjatek - zaktualizowano wszystkie 3 wywolania (`aiControlCenter.ts` x2 i `aiControlCenterHandlers.ts` x1) do jawnego `if (!secCheck.ok)`.

## I. Quota Groups

Zasady `quotaGroupId` z PHASE 19 pozostaja nienaruszone: klucze jednego projektu Google Cloud, organizacji Groq lub konta Cloudflare wspoldziela pule limitow, a silnik routingu nie przeskakuje miedzy kluczami tej samej grupy po `429`.

## J. Lisek AI integration

`src/app/api/ai/route.ts` zostal podlaczony do `getSharedAiControlCenterStore()` przy zachowaniu 100% wstecznej kompatybilnosci (`GEMINI_API_KEY`, `GROQ_API_KEY`, `gemini-flash-lite-latest`, `openai/gpt-oss-20b`, oryginalny `SITE_GUIDE`, `DAILY_PER_IP = 20`, `BURST_PER_IP_PER_MIN = 10`, `temperature: 0.4`, `maxOutputTokens: 400`, `timeoutMs: 12000`).
Dodatkowo Lisek:
- respektuje globalny kill switch oraz przelacznik `lisek.enabled` i `mode === "maintenance"`,
- zapisuje wylacznie realne metadane uzycia (`provider_actual` gdy dostawca zwroci `usageMetadata`/`usage`, w przeciwnym razie `local_usage`) bez zapisywania tresci rozmowy,
- udostepnia test polaczenia `POST /api/admin/ai-control-center/test-lisek` bez ujawniania sekretow.

## K. Model Management

`getUnifiedModelCatalog()` rozszerza `AI_MODEL_CATALOG` o jawne flagi `supportsChat`, `supportsTemperature`, `supportsStreaming`, `supportsVision`, `supportsEmbeddings`, `supportsReasoning`, `supportsToolCalling` oraz dedykowane modele embeddingowe (`text-embedding-004`, `@cf/baai/bge-base-en-v1.5`).
Funkcja `validateModelCompatibility()` blokuje m.in.:
- przypisanie modelu embeddingowego do czatu (`EMBEDDING_MODEL_FOR_CHAT`),
- przypisanie modelu czatu do embeddingow (`MODEL_NOT_EMBEDDING`),
- przypisanie modelu bez vision do zadan vision (`MODEL_NO_VISION`),
- temperature poza zakresem 0-2 (`INVALID_TEMPERATURE`) lub dla modeli nieobslugujacych temperatury (`TEMPERATURE_UNSUPPORTED`).

## L. AI profiles

Utworzono 5 odizolowanych profili funkcji:
- `lisek` (domyslnie `enabled: true`, kompatybilny 1:1 z legacy),
- `customer_assistants` (`enabled: false`),
- `knowledge_embeddings` (`enabled: false`),
- `agent_tools` (`enabled: false`),
- `admin_testing` (`enabled: true`).

Wylaczenie jednego profilu nie wylacza pozostalych.

## M. Limity

Kazdy profil posiada: `requestsPerMinute`, `dailyLimit`, `monthlyLimit`, `maxMessageChars`, `maxOutputTokens`, `maxHistoryMessages`, `timeoutMs`, `maxAttempts`. Walidacja serwerowa odrzuca `monthlyLimit < dailyLimit` (`INVALID_LIMIT_RANGE`) oraz ujemne/zbyt wysokie wartosci. Globalny kill switch blokuje wszystkie operacje AI niezaleznie od stanu pojedynczych profili.

## N. Usage Analytics

`buildUnifiedUsageSnapshot()` agreguje dane dla `today`, `7d`, `30d` i `month` z jawnym oznaczeniem `dataSource` (`provider_actual` / `local_usage` / `estimated` / `unavailable`). Gdy brak rekordow, zwraca `hasData: false`, `null` dla tokenow/latencji/kosztu i etykiete `No data` - zero fikcyjnych wykresow, procentow ani sumowania roznych walut.

## O. Optymalizacja kosztow

- Rozdzielenie profili pozwala przydzielic tansze/szybsze modele do prostych zadan i embeddingi do dedykowanych modeli.
- `maxHistoryMessages`, `maxMessageChars` i `maxOutputTokens` ograniczaja zbedne zuzycie tokenow po stronie serwera.
- Globalny kill switch oraz per-feature limits chronia przed niekontrolowanym ruchem.
- Brak cache'owania prywatnych promptow lub odpowiedzi miedzy uzytkownikami.

## P. Performance Optimization (Rzeczywiste pomiary przed / po)

Zastosowano minimalna, bezpieczna optymalizacje: zastapienie synchronicznych importow ciezkich zakladek panelu admina (`AdminAccessManagerTab`, `AdminAiControlCenter`, `AdminCloudStorageTab`, `AdminTallySubmissionsTab` oraz wewnetrznych podzakladek `AdminAiProviderManager`, `AdminAiKeysTab`, `AdminAiRuntimeTab`, `AdminAssistantAccessTab`, `AdminAgentOperationsPanel`) przez `next/dynamic` (`ssr: false`).

Pomiar katalogu `.next/static/chunks/` (`compile_applet` build produkcyjny):
- **Przed:** najwieksze chunki trasowe po vendorach: `277K` oraz `244K`.
- **Po:** najwiekszy chunk trasowy po vendorach spadl do `229K` (`-48 KB` / `-17.3%` na glownym chunku trasowym; ciezkie zakladki AI i pamieci chmurowej laduja sie dopiero po otwarciu).
- Chunki vendorowe pozostaly niezmienione (`559K`, `462K`, `410K`).

## Q. Authorization

- Nowe trasy `/api/admin/ai-control-center` i `/api/admin/ai-control-center/test-lisek` oraz istniejace `/api/admin/ai-providers/*` egzekwuja `requireRoleAuth(["provider_manager"])` z PHASE 23.1.
- `OWNER_ADMIN`, `ADMIN` i `AI_MANAGER` maja dostep do Centrum AI.
- `ASSISTANT_USER` i `USER` otrzymuja HTTP `403 INSUFFICIENT_ROLE`.
- `AI_MANAGER` nadal nie ma dostepu do `manage_invites`, `manage_admins`, `manage_owners`, `system_settings` ani odczytu wartosci sekretow.
- Mutacje (`PATCH`/`POST`) egzekwuja sprawdzenie `Origin` (CSRF `403`), `Content-Type: application/json` (`415`), limit rozmiaru body oraz audyt z wymaganym powodem (`min. 3 znaki`).

## R. Firestore

Nie zmodyfikowano ani nie opublikowano `firestore.rules`. `AiControlCenterStore` dziala w pamieci serwera (dev/test). Pelna trwalosc konfiguracji profili i usage ledger w wieloinstancyjnej produkcji Cloudflare Workers wymaga podpiecia dedykowanych kolekcji Firestore po zatwierdzeniu regul przez wlasciciela.

## S. Test Matrix

| Test / Kontrola | Status | Szczegoly |
| --- | --- | --- |
| TypeScript (`tsc --noEmit`) | **PASS** | 0 bledow |
| ESLint (`eslint src` + `lint_applet`) | **PASS** | 0 bledow, 0 ostrzezen |
| `npm test` (caly pakiet 18-23.2) | **PASS** | **372/372 PASS, 0 FAIL** (35 suite) |
| `compile_applet` (build produkcyjny) | **PASS** | Build zakonczony sukcesem |
| PHASE 23.2 testy jednostkowe i API (`phase23_2AiControlCenter.test.ts`) | **PASS** | Statusy, compatibility, Lisek defaults, usage `No data`, RBAC, CSRF, 405, secret block, mock test Liska, higiena |
| Live HTTP probe (`localhost:3000`) | **PASS** | `/api/admin/ai-control-center`: `401` (GET), `405` (PUT); `/test-lisek`: `415` (POST bez JSON), `405` (GET); `/admin`, `/asystenci-ai`, `/blog`, `/generator-faktur`, `/kalkulator-plytek`: `200` |
| Playwright 5 viewportow (`360`, `390`, `768`, `1024`, `1440`) | **PASS** | `overflow: false` na wszystkich 5 szerokosciach |
| Firestore Emulator | **BLOCKED** | Brak Java 21+ w kontenerze |
| Prawdziwe wywolania Google Gemini / Groq / OpenRouter / Workers AI | **NOT RUN** | Brak produkcyjnych sekretow API w kontenerze |
| Live logowanie Google w `/admin` | **BLOCKED** | Brak `NEXT_PUBLIC_FIREBASE_*` i `FIREBASE_PROJECT_ID` w kontenerze |
| Deploy produkcyjny / zmiany DNS / Cloudflare / publikacja regul | **NOT RUN** | Wylaczone z zakresu PHASE 23.2 |

## T. Defekty wykryte w trakcie prac

1. `assertNoSecretFields()` zwraca `{ ok: boolean }` zamiast rzucac wyjatek - pierwotny `try/catch` w `aiControlCenter.ts` i `aiControlCenterHandlers.ts` nie blokowal pol sekretow.
2. `inspectAllAllowlistedBindings()` jest funkcja asynchroniczna (`Promise`), a `resolveAllowlistedSecretHandle()` wymaga zawezenia `handle.kind === "api_key"`.
3. Dwa nieuzywane importy ikon (`KeyRound`, `Server`) w `AdminDashboardClient.tsx`.

## U. Wykonane poprawki

- Zamieniono wszystkie 3 wywolania `assertNoSecretFields()` na jawna kontrole `if (!secCheck.ok)`.
- Dodano `await` dla `inspectAllAllowlistedBindings()` oraz zawezenie `handle.kind === "api_key"` w `aiControlCenterHandlers.ts`.
- Usunieto nieuzywane importy `KeyRound` i `Server` w `AdminDashboardClient.tsx`.

## V. Ograniczenia zewnetrzne

- Brak prawdziwych kluczy `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` oraz bindingu `AI` w kontenerze lokalnym.
- Brak JRE/Java 21+ uniemozliwia uruchomienie emulatora Firestore.
- Brak zmiennych `FIREBASE_PROJECT_ID` / `OWNER_ADMIN_UIDS` w Cloudflare Workers blokuje dostep serwerowy do `/admin` na produkcji do czasu ich ustawienia przez wlasciciela.

## W. Migracja legacy settings

Nie usunieto zadnych istniejacych zmiennych ENV ani sekretow (`GEMINI_API_KEY`, `GROQ_API_KEY`). Profil `lisek` domyslnie odwzorowuje oryginalne zachowanie `/api/ai/route.ts` 1:1. Przejscie na dedykowane sekrety (`GEMINI_API_KEY_PRIMARY`, `SS_GEMINI_PRIMARY` itp.) odbywa sie wylacznie na jawna decyzje wlasciciela po konfiguracji w Cloudflare Workers.

## X. Owner Actions

1. W Cloudflare Workers ustaw `FIREBASE_PROJECT_ID` i `OWNER_ADMIN_UIDS` (wg raportu PHASE 23.1 sekcja R).
2. Zweryfikuj i (jesli chcesz) skonfiguruj sekrety AI (`GEMINI_API_KEY`, `GROQ_API_KEY`, opcjonalnie `SS_*` oraz binding `AI`).
3. Po zalogowaniu do `/admin -> Ustawienia systemowe -> Sztuczna inteligencja -> Lisek AI` kliknij **Test Liska**, aby uzyskac rzeczywisty status `Connected`.
4. Zdecyduj o zatwierdzeniu i recznej publikacji diffu `firestore.rules` (dla trwalego zapisu konfiguracji i rol miedzy izolatami Workerow).

## Y. Ostateczny status

**CONDITIONAL GO - CENTRAL PANEL READY, EXTERNAL CONFIGURATION REMAINS**

Jedno centralne miejsce zarzadzania AI (`Ustawienia systemowe -> Sztuczna inteligencja`), integracja Liska AI, walidacja zgodnosci modeli, uczciwa analityka (`No data` bez falszywych danych), RBAC `AI_MANAGER`, naprawa walidacji anty-sekretowej oraz zmierzona optymalizacja chunkow `/admin` (`-48 KB` / `-17.3%`) sa gotowe i zweryfikowane lokalnie (**372/372 testow PASS**). Do pelnej aktywacji produkcyjnej wymagana jest wylacznie zewnetrzna konfiguracja Firebase i sekretow AI po stronie wlasciciela.
