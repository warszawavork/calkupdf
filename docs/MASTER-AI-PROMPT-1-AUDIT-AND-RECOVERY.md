# CALCUPDF AI ECOSYSTEM - MASTER PROMPT 1/3
# COMPLETE MASTER AUDIT, OWNER ACCESS RECOVERY & FOUNDATION REBUILD

Data audytu: 2026-12-24
Werdykt: **CONDITIONAL GO - FOUNDATIONS HARDENED & RECOVERED IN CODE, EXTERNAL ENV & RULES DEPLOYMENT REQUIRED**

Uwaga o prywatnosci i zakresie: w tym raporcie nie umieszczono zadnych prywatnych adresow e-mail wlasciciela, kluczy API, tokenow ani sekretow. Nie wykonano wdrozen (`wrangler deploy`, `firebase deploy`), nie edytowano `firestore.rules` ani `wrangler.jsonc`, nie zmieniano DNS/WAF i nie wykonano zadnych platnych wywolan AI.

---

## 1. Executive Summary

Przeprowadzono pelny audyt ekosystemu AI CalcuPDF, odzyskano spojnosc autoryzacji wlasciciela po stronie serwera oraz usunieto realne rozjazdy diagnostyczne i uczciwosci statusow:

- **Glowna przyczyna komunikatu "Brak uprawnien administratora po stronie serwera":** brak zmiennych srodowiskowych po stronie serwera (`FIREBASE_PROJECT_ID` i allowlisty), brak obslugi pojedynczej zmiennej `OWNER_ADMIN_EMAIL` (system czytal wylacznie `OWNER_ADMIN_EMAILS`), uogolnione kody bledow w `requireAdminAuth()` / `assistantAuth.ts` oraz historyczne sprawdzenie `isAdminEmail()` po stronie klienta w `AdminDashboardClient.tsx`.
- **Zastosowane poprawki (lokalne, odwracalne, fail-closed):** dodano obsluge `OWNER_ADMIN_EMAIL`, rozrozniono `TOKEN_EXPIRED` vs `INVALID_TOKEN` oraz `PROJECT_ID_MISSING` vs `ALLOWLIST_MISSING`, ulepszono obsluge bledow logowania Google (`signInWithPopup` / `getRedirectResult`) i auto-retry z `getIdToken(true)` na `/admin` i `/asystenci-ai`, usunieto zaleznosc `/admin` od statycznej listy `isAdminEmail()`, oraz poprawiono uczciwosc etykiety `Connected` w `AdminAiProviderManager.tsx`.
- **Stan weryfikacji:** `npx tsc --noEmit` PASS, `compile_applet` (`next build`) PASS, `lint_applet` (`eslint`) PASS (0 bledow, 0 ostrzezen), `npm test` **383 / 384 PASS** (jedyna porazka to `phase16SecuritySeo.test.ts` wykrywajacy tymczasowy katalog zalacznikow `public/assets/aistudio/`).

---

## 2. Module Inventory (Pelna inwentaryzacja)

Statusy: `COMPLETE` / `PARTIAL` / `UI ONLY` / `MOCK` / `BROKEN` / `MISSING` / `BLOCKED`.

| Modul / Funkcja | Kluczowe pliki | Status | Uwagi |
| --- | --- | --- | --- |
| Firebase Auth Client | `src/lib/firebase.ts` | `COMPLETE` (live `BLOCKED` bez env) | Dodano `formatFirebaseAuthError`, przechwytywanie bledow `getRedirectResult`, `getCurrentFirebaseIdTokenResult`. |
| Server Auth Core (RS256 JWKS) | `src/lib/adminAuth.ts`, `src/lib/assistantAuth.ts` | `COMPLETE` | Web Crypto RS256, `email_verified === true`, obsluga `OWNER_ADMIN_EMAIL`, `OWNER_ADMIN_EMAILS`, `OWNER_ADMIN_UIDS`, `ADMIN_EMAILS`, `ADMIN_UIDS`, rozroznienie `TOKEN_EXPIRED` i `PROJECT_ID_MISSING`/`ALLOWLIST_MISSING`. |
| Role & Email Invite Manager | `src/lib/accessControl.ts`, `src/lib/accessApiHandlers.ts`, `src/components/AdminAccessManagerTab.tsx` | `PARTIAL` | Pelny model 5 rol (`OWNER_ADMIN`, `ADMIN`, `AI_MANAGER`, `ASSISTANT_USER`, `USER`), wiazanie UID po weryfikacji e-maila, audyt z maskowaniem. Przechowywanie w pamieci serwera w dev; wieloinstancyjny zapis Firestore wymaga publikacji regul. |
| Panel `/admin` | `src/app/admin/page.tsx`, `src/components/AdminDashboardClient.tsx` | `COMPLETE` (live `BLOCKED` bez env) | Autoryzacja przez `GET /api/admin/access/me` z retry `getIdToken(true)`, jawny `code` HTTP 401/403/503, usuniete `isAdminEmail()` z lookupu. |
| Legacy `adminConfig.ts` | `src/lib/adminConfig.ts`, `HeaderAccountMenu.tsx`, `KonfiguratoryHubView.tsx` | `PARTIAL` | Nadal zawiera historyczna stala `ADMIN_EMAILS` po stronie klienta dla starych konfiguratorow (zero wplywu na autoryzacje API serwera). Wymaga migracji po aktualizacji `firestore.rules`. |
| Unified AI Control Center | `src/lib/aiControlCenter.ts`, `src/lib/aiControlCenterHandlers.ts`, `src/components/AdminAiControlCenter.tsx` | `PARTIAL` | 10 podsekcji w `Ustawienia systemowe -> Sztuczna inteligencja`, globalny kill switch, uczciwe `No data`, izolacja profili funkcji. Przechowywanie konfiguracji/statystyk w pamieci serwera w dev. |
| Provider Registry & Multi-Key | `src/lib/aiProviderRegistry.ts`, `aiProviderRouting.ts`, `aiProviderSecrets.ts`, `aiProviderAdminHandler.ts`, `AdminAiProviderManager.tsx` | `COMPLETE` | Gemini, Groq, Cloudflare Workers AI, OpenRouter; `quotaGroupId`, zero sekretow w API/UI; poprawiono badge `Connected` (wymaga realnego testu). |
| Model Registry | `src/lib/aiProviderRegistry.ts`, `src/lib/aiControlCenter.ts` | `COMPLETE` | Katalog z flagami `supportsChat`, `supportsVision`, `supportsEmbeddings`, `supportsToolCalling`, `supportsReasoning`, `supportsTemperature`, `supportsStreaming`. |
| AI Runtime & Router | `src/lib/aiRuntimeRouter.ts`, `aiRuntimeAdapters.ts`, `aiRuntimeQuotas.ts`, `aiRuntimeApiHandlers.ts` | `COMPLETE` (live `NOT RUN`) | `redirect: "error"`, ograniczenie rozmiaru JSON odpowiedzi, atomowa rezerwacja quota, `isCentralControlBlocked()`. Legacy `/api/admin/ai-runtime/*` nadal uzywa `requireAdminAuth()`. |
| Assistant Studio | `src/lib/assistantStudioTypes.ts`, `assistantPromptBuilder.ts`, `AiAssistantsPageClient.tsx`, `AssistantStudioWizard.tsx` | `PARTIAL` | Pelne mapowanie pol (rola, zadania, odbiorcy, styl, jezyk, wiedza, FAQ, `preferredModelId`, eskalacja, ograniczenia) w `buildAssistantSystemPrompt` i `resolveModelAndProviderForProfile`. Zapis w Firestore wymaga publikacji regul. |
| Knowledge Base / RAG | `src/lib/knowledgeApiHandlers.ts`, `knowledgeVectors.ts`, `AssistantKnowledgeBasePanel.tsx` | `PARTIAL` | Ochrona `redirect: "error"`, timeout 15 s, limit 512 KB, blokada kill switcha. Embeddingi live `NOT RUN`, indeks Firestore wymaga wdrozenia regul. |
| Customer Public Chat & Publishing | `src/lib/aiRuntimePublishing.ts`, `src/app/a/[publicId]/page.tsx`, `PublicAssistantChatClient.tsx` | `COMPLETE` (flagi domyslnie `false`) | Ochrona przed nadpisaniem cudzej konwersacji (`isConversationOwnedByOtherSession`), respektowanie globalnego kill switcha. |
| Agent Capabilities & Handoff | `src/lib/agentApiHandlers.ts`, `AdminAgentOperationsPanel.tsx`, `src/app/asystenci-ai/sprawy/page.tsx` | `PARTIAL` (flagi domyslnie `false`) | Kontrola kill switcha na narzedziach i potwierdzeniach; zewnetrzne kanaly (Telegram/CRM/mail) pozostaja poza zakresem. |
| Lisek AI | `src/app/api/ai/route.ts`, `AdminAiKeysTab.tsx` | `COMPLETE` (live `NOT RUN`) | Zachowuje wsteczna kompatybilnosc (`GEMINI_API_KEY`, `GROQ_API_KEY`, `gemini-flash-lite-latest`, `openai/gpt-oss-20b`), respektuje kill switch, jezyk, kolejnosc Groq/Gemini i zapisuje realne zdarzenia uzycia. |
| Dokumentacja Faz | `docs/PHASE17..23-2*.md` | `COMPLETE` | Wszystkie 13 raportow istnieje; brak `PHASE23-3-...` oraz `PHASE23-4-...` (nie zostaly utworzone wczesniej). |
| Brama przedprodukcyjna (Assets) | `public/assets/aistudio/` | `BLOCKED` | Tymczasowe zalaczniki promptu powoduja porazke `phase16SecuritySeo.test.ts` (wymagane usuniecie przed deployem). |

---

## 3. Architecture Map (Aktualny przeplyw)

```text
Google Sign-In (Firebase Auth Client: src/lib/firebase.ts)
       |
       | Authorization: Bearer <Firebase ID Token RS256>
       v
Server Auth Layer (src/lib/adminAuth.ts & assistantAuth.ts)
       |---> RS256 JWKS verification + email_verified === true
       |---> parseAdminAllowlist() [OWNER_ADMIN_EMAIL / OWNER_ADMIN_EMAILS / OWNER_ADMIN_UIDS / ADMIN_EMAILS / ADMIN_UIDS]
       |---> resolveServerPrincipal() + AccessControlStore (5 roles, invites, revoke, audit)
       |
       +---> /api/admin/access/*           (requireRoleAuth)
       +---> /api/admin/ai-control-center/* (requireRoleAuth: provider_manager)
       +---> /api/admin/ai-providers/*     (requireRoleAuth: provider_manager)
       +---> /api/admin/ai-runtime/*       (requireAdminAuth - legacy guard)
       +---> /api/admin/knowledge-config   (requireAdminAuth - legacy guard)
       +---> /api/admin/agent-operations   (requireAdminAuth - legacy guard)
       +---> /api/admin/assistants/*       (requireAdminAuth - legacy guard)
       +---> /api/ai-assistants/*          (requireSignedInFirebaseUser / requireAdminAuth)
       +---> /api/ai                       (public Lisek AI -> AiControlCenterStore)

AI Request Path:
Assistant Profile -> Prompt Builder (12/13 sections) -> AI Runtime Router -> Multi-Key Routing (quotaGroupId) -> Provider Adapter -> Gemini / Groq / Cloudflare AI / OpenRouter
```

---

## 4. Auth Flow (End-to-End)

1. Uzytkownik loguje sie przez Google (`signInWithGoogle()` -> popup z fallbackiem do redirect na przegladarkach mobilnych). Bledy popupu i redirectu sa teraz przechwytywane i mapowane przez `formatFirebaseAuthError()`.
2. Klient pobiera token Firebase (`getIdToken()`) i wysyla go w naglowku `Authorization: Bearer <token>` do `GET /api/admin/access/me` (dla `/admin`) lub `GET /api/ai-assistants/access` (dla `/asystenci-ai`).
3. Przy odpowiedzi `HTTP 401` klient automatycznie wykonuje 1 ponowienie z `getIdToken(true)`.
4. Serwer weryfikuje podpis RS256 przeciwko Google JWKS, `iss`, `aud`, `exp`, `iat`, `sub` oraz `email_verified === true`.
5. Po weryfikacji serwer sprawdza env allowliste oraz `AccessControlStore` (zaproszenia e-mail wiaza sie trwale z `Firebase UID` dopiero po `email_verified === true`).

---

## 5. Admin Error Root Cause Analysis

Przyczyna komunikatu **"Brak uprawnien administratora po stronie serwera"** wynikala z 4 nakladajacych sie czynnikow:
1. Brak zmiennych `FIREBASE_PROJECT_ID` i allowlisty na serwerze uruchamial fail-closed HTTP `503 ADMIN_CONFIG_MISSING`.
2. `parseAdminAllowlist()` nie czytal pojedynczej zmiennej `OWNER_ADMIN_EMAIL` (obslugiwal tylko liczbe mnoga `OWNER_ADMIN_EMAILS`).
3. `requireAdminAuth()` oraz `assistantAuth.ts` zlewaly `EXPIRED` i inne bledy tokenu do ogolnego `INVALID_TOKEN`, a `503` nie rozroznial braku `FIREBASE_PROJECT_ID` od braku allowlisty.
4. `AdminDashboardClient.tsx` mial fallbackowy komunikat `"Brak uprawnien administratora po stronie serwera."` oraz wywolywal `isAdminEmail()` w wyszukiwarce konfiguratorow.

---

## 6. Applied Fixes (Zmodyfikowane i dodane pliki)

1. `src/lib/adminAuth.ts` - dodano obsluge `OWNER_ADMIN_EMAIL`, `TOKEN_EXPIRED` oraz `detailCode` (`PROJECT_ID_MISSING`, `ALLOWLIST_MISSING`, `EXPIRED`, `WRONG_ISSUER`, `WRONG_AUDIENCE`, `INVALID_SIGNATURE`, `MALFORMED`).
2. `src/lib/assistantAuth.ts` - rozrozniono `TOKEN_EXPIRED` vs `INVALID_TOKEN` oraz doprecyzowano komunikat dla braku `FIREBASE_PROJECT_ID`.
3. `.env.example` - udokumentowano `OWNER_ADMIN_EMAIL=` (pusta wartosc, zero sekretow).
4. `src/lib/firebase.ts` - dodano `getLastRedirectAuthError`, `clearLastRedirectAuthError`, `formatFirebaseAuthError`, `getCurrentFirebaseIdTokenResult` oraz opcjonalny callback `onRedirectError` w `subscribeAuthState`.
5. `src/components/AdminDashboardClient.tsx` - usunieto `isAdminEmail`, dodano obsluge bledow logowania/redirectu, wyswietlanie statusu `emailVerified`, `hasOwnerEnv`, `TOKEN_EXPIRED` oraz `OWNER_ADMIN_EMAIL` / `OWNER_ADMIN_EMAILS` w instrukcji diagnostycznej.
6. `src/components/AiAssistantsPageClient.tsx` - dodano retry `getIdToken(true)` przy HTTP 401, `formatFirebaseAuthError`, `langRef` (0 ostrzezen ESLint) i doprecyzowano opis zaproszen e-mail + UID.
7. `src/components/AdminAiProviderManager.tsx` - poprawiono uczciwosc badge'a `Connected` (pokazywany wylacznie po rzeczywistym udanym tescie polaczenia; w przeciwnym razie `Configured - Not tested` lub `Binding detected - Not tested`).
8. `src/components/AdminAiKeysTab.tsx` - uzupelniono wskazowke o `OWNER_ADMIN_EMAIL` i `OWNER_ADMIN_EMAILS`.
9. `src/lib/masterPrompt1Recovery.test.ts` - nowy zestaw 6 testow jednostkowych weryfikujacych wszystkie powyzsze poprawki.

---

## 7. Google Auth Status
- Kod klienta i obsluga bledow: `PASS` (testy jednostkowe `formatFirebaseAuthError`, brak bledow kompilacji/ESLint).
- Logowanie Google w przegladarce na zywo: `NOT RUN` (brak zmiennych `NEXT_PUBLIC_FIREBASE_*` w kontenerze).

## 8. Firebase Authorization Status
- Kryptograficzna weryfikacja RS256 + `email_verified === true` + `OWNER_ADMIN_EMAIL`: `PASS`.
- Firestore Emulator (`firestore.rules`): `BLOCKED` (`NO_JAVA` w kontenerze).
- Wdrozenie regul na produkcji: `NOT RUN` (poza zakresem, brak zgody/deployu).

## 9. Provider Registry Status
- Pojedynczy kanoniczny rejestr `AI_PROVIDER_REGISTRY` (Gemini, Groq, Cloudflare Workers AI, OpenRouter) + uczciwe statusy: `PASS`.
- Wywolania live API dostawcow: `NOT RUN` (brak kluczy w kontenerze, zero platnych wywolan).

## 10. Model Registry Status
- Katalog z jawnymi flagami mozliwosci i walidacja kompatybilnosci (`validateModelCompatibility`): `PASS`.

## 11. AI Runtime Status
- Adaptery, limity, ochrona `redirect: "error"`, limity rozmiaru JSON i kill switch: `PASS`.
- Wywolania live modeli oraz srodowisko Cloudflare Workerd: `NOT RUN`.

## 12. Assistant Studio Status
- Wszystkie kluczowe pola profilu (`name`, `roleCategory`, `customRoleTitle`, `roleDescription`, `tasks`, `targetAudiences`, `personalityTraits`, `formality`, `language`, `companyDescription`, `offerSummary`, `productsAndServices`, `keyInformation`, `pricingInfo`, `contactInfo`, `serviceArea`, `faq`, `greeting`, `guardrails`, `customRestrictions`, `fallbackBehavior`, `escalationTopics`, `preferredModelId`) sa faktycznie konsumowane przez `assistantPromptBuilder.ts` oraz `aiRuntimeRouter.ts`. Status: `PASS` (trwalosc Firestore wymaga publikacji regul).

## 13. Knowledge Base Status
- Przetwarzanie, cytowanie `<knowledge_base>`, limity pobierania i blokada kill switcha: `PASS` w testach jednostkowych. Live embeddingi: `NOT RUN`.

## 14. RAG Status
- Oddzielenie instrukcji od nieufnych danych referencyjnych w sekcji 13 promptu: `PASS`. Produkcja wieloinstancyjna: `BLOCKED` (wymaga regul/indeksow Firestore).

## 15. Customer Chat Status
- Publiczny czat, ochrona przed przejeciem cudzej konwersacji (`isConversationOwnedByOtherSession`), respektowanie flag (domyslnie `false`): `PASS`.

## 16. Lisek AI Status
- Izolacja profilu `lisek`, zachowanie kontraktow `GEMINI_API_KEY` / `GROQ_API_KEY` / `gemini-flash-lite-latest` / `openai/gpt-oss-20b`, globalny kill switch, jezyk, kolejnosc Groq/Gemini, uczciwy licznik zdarzen: `PASS`.

## 17. Admin Panel Status
- `/admin` renderuje sie poprawnie (`HTTP 200`, `X-Robots-Tag: noindex, nofollow`, 0 bledow konsoli, brak poziomego scrolla na `1440x900` i `360x800`) i bezpiecznie zamyka dostep bez konfiguracji Firebase: `PASS`.
- Uwaga integracyjna: role `ADMIN`/`AI_MANAGER` utworzone wylacznie z zaproszenia e-mail dzialaja w `/api/admin/access/*`, `/api/admin/ai-control-center/*` i `/api/admin/ai-providers/*`, ale starsze endpointy (`/api/admin/ai-runtime/*`, `/api/admin/knowledge-config`, `/api/admin/agent-operations`, `/api/admin/assistants/*`) nadal sprawdzaja `requireAdminAuth()`. To temat do ujednolicenia w Prompt 2.

## 18. Security Status
- Brak sekretow w frontendzie, `localStorage`, `.env.example`, odpowiedziach API i logach: `PASS`.
- Naglowki `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, CSRF `Origin`, `Content-Type` (`415`), `Allow` (`405`), `401` bez tokenu: `PASS` (zweryfikowane na `http://localhost:3000`).
- Zero dlugich pauz (`U+2013` / `U+2014`) w kodzie produkcyjnym i raporcie: `PASS`.

---

## 19. Test Results

| Sprawdzenie | Status | Szczegoly |
| --- | --- | --- |
| `npx tsc --noEmit` | `PASS` | 0 bledow TypeScript |
| `compile_applet` (`next build`) | `PASS` | Build produkcyjny poprawny |
| `lint_applet` (`eslint`) | `PASS` | 0 bledow, 0 ostrzezen |
| `npm test` (caly pakiet) | `FAIL` (1 srodowiskowy) | **383 / 384 PASS**; jedyny blad: `phase16SecuritySeo.test.ts` (istnieje `public/assets/aistudio/`) |
| `tsx --test src/lib/masterPrompt1Recovery.test.ts` | `PASS` | **6 / 6 PASS** |
| Sondy HTTP `localhost:3000` | `PASS` | `/`, `/en`, `/admin`, `/asystenci-ai`, `/asystenci-ai/sprawy`, `/konfiguratory` -> 200; prywatne trasy z `X-Robots-Tag: noindex, nofollow`; API -> 401/405/415 |
| Playwright headless (`/`, `/admin`, `/asystenci-ai`) | `PASS` | `1440x900`, `390x844`, `360x800`: 0 bledow konsoli, `overflow: false` na kazdym widoku (zrzuty ekranu `screenshot` przekroczyly timeout CPU w kontenerze) |
| Firestore Emulator | `BLOCKED` | Brak Javy (`NO_JAVA`) w kontenerze |
| Cloudflare Workerd runtime | `NOT RUN` | Niedostepne w kontenerze |
| Live Google Login & AI Providers | `NOT RUN` | Brak zmiennych/kluczy w kontenerze |

---

## 20. Known Limitations & Unresolved Issues

1. `public/assets/aistudio/` pozostaje w repozytorium jako artefakt zalacznika promptu (powoduje blad `phase16SecuritySeo.test.ts`).
2. `AccessControlStore` i `AiControlCenterStore` dzialaja w pamieci serwera w trybie lokalnym/dev (brak trwalej synchronizacji miedzy instancjami Cloudflare Workers bez zatwierdzonych kolekcji Firestore).
3. Starsze endpointy admina (`aiRuntimeApiHandlers.ts`, `knowledgeApiHandlers.ts`, `agentApiHandlers.ts`, `assistantApiHandlers.ts`, `adminTestAiKeyHandler.ts`, `adminTestTallyHandler.ts`, `aiAssistantsAccessHandler.ts`) nadal uzywaja `requireAdminAuth()` zamiast `requireRoleAuth()`.
4. `src/lib/adminConfig.ts` zachowuje historyczna stala `ADMIN_EMAILS` wylacznie dla kompatybilnosci starych komponentow klienckich (`HeaderAccountMenu.tsx`, `KonfiguratoryHubView.tsx`).
5. Raporty `docs/PHASE23-3-...` oraz `docs/PHASE23-4-...` nie istnieja.

---

## 21. Manual Owner Actions (Wymagane przed pelnym uruchomieniem)

1. Ustaw w Cloudflare Workers Secrets/Vars (lub `.env.local` lokalnie): `FIREBASE_PROJECT_ID`, wszystkie `NEXT_PUBLIC_FIREBASE_*` oraz `OWNER_ADMIN_EMAIL` (lub `OWNER_ADMIN_EMAILS` / `OWNER_ADMIN_UIDS`).
2. Zweryfikuj w Firebase Console -> Authentication -> Settings -> Authorized domains, ze domena `calcupdf.com` (i ewentualny adres dev) znajduje sie na liscie.
3. Upewnij sie, ze konto Google wlasciciela ma `email_verified = true` i po pierwszym logowaniu otworz `/admin`, aby potwierdzic status `OWNER_ADMIN`.
4. Przed wdrozeniem produkcyjnym usun katalog `public/assets/aistudio/` i uruchom `npm test`.
5. Po przegladzie i zatwierdzeniu opublikuj zmiany w `firestore.rules` (poza zakresem tego promptu).
6. Dodaj klucze providerow AI (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`) wylacznie jako sekrety serwerowe Cloudflare Workers.

---

## 22. Plan for PROMPT 2

1. Ujednolicic wszystkie pozostale handler'y `/api/admin/*` do `requireRoleAuth(...)` (zeby `AI_MANAGER` i zaproszony `ADMIN` mieli spojny dostep).
2. Podpiac trwala warstwe Firestore dla `AccessControlStore` i `AiControlCenterStore` (po akceptacji regul przez wlasciciela).
3. Zmigrowac ostatnie klienckie odwolania `isAdminEmail()` w `HeaderAccountMenu.tsx` i `KonfiguratoryHubView.tsx` na role z serwera.
4. Rozbudowac Assistant Studio (szablony branzowe, podglad na zywo, eksport/import bez sekretow).

---

## 23. Odpowiedzi na 15 pytan koncowych (Section XXI)

1. **Czy przyczyna bledu "Brak uprawnien administratora po stronie serwera" zostala jednoznacznie ustalona?** Tak: brak zmiennych `FIREBASE_PROJECT_ID` / allowlisty na serwerze, brak obslugi `OWNER_ADMIN_EMAIL` (l. poj.), uogolnione kody w `requireAdminAuth()` oraz rozjazd z klienckim `isAdminEmail()`.
2. **Czy wlasciciel moze teraz zalogowac sie przy uzyciu `OWNER_ADMIN_EMAIL`?** Tak w kodzie serwera (po ustawieniu `FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_*` i `OWNER_ADMIN_EMAIL` w srodowisku).
3. **Czy system wymaga `email_verified === true` przed przyznaniem uprawnien e-mailowych?** Tak, bezwzglednie w `requireAdminAuth`, `resolveServerPrincipal`, `assistantAuth` i `AccessControlStore`.
4. **Czy pozostaly jakiekolwiek zahardcodowane sekrety lub obejscia autoryzacji?** Nie. Historyczna stala w `adminConfig.ts` sluzy wylacznie starym widokom klienta i nie daje uprawnien do API serwera.
5. **Czy panel `/admin` pokazuje teraz prawdziwa przyczyne bledu zamiast ogolnego komunikatu?** Tak: wyswietla `code`, status HTTP, stan `FIREBASE_PROJECT_ID`, allowlisty, `emailVerified` oraz `hasOwnerEnv` z podpowiedzia naprawcza.
6. **Czy wygasly token jest odrozniany od blednego tokenu i automatycznie odswiezany?** Tak (`TOKEN_EXPIRED` vs `INVALID_TOKEN` oraz 1 auto-retry z `getIdToken(true)` na `/admin` i `/asystenci-ai`).
7. **Czy system zaproszen e-mail dziala bez wpuszczania niezweryfikowanych kont?** Tak: do czasu `email_verified === true` zaproszenie ma status `awaiting_email_verification` i role `USER`.
8. **Czy wszystkie 5 rol jest obslugiwanych i chronionych przed eskalacja?** Tak (`OWNER_ADMIN`, `ADMIN`, `AI_MANAGER`, `ASSISTANT_USER`, `USER`), wraz z ochrona ostatniego `OWNER_ADMIN`.
9. **Czy ktorys z providerow AI moze falszywie pokazywac `Connected` bez testu?** Nie. Naprawiono warunek w `AdminAiProviderManager.tsx` (pokazuje `Configured - Not tested` dopoki realny test nie zakonczy sie sukcesem).
10. **Czy pola z Assistant Studio sa faktycznie uzywane przez runtime?** Tak, wszystkie glowne pola profilu trafiaja do `buildAssistantSystemPrompt()` i `resolveModelAndProviderForProfile()`.
11. **Czy Lisek AI wspoldzieli kontrole bez lamania wczesniejszych kontraktow?** Tak: respektuje kill switch, jezyk i kolejnosc providerow, zachowujac stare nazwy bindingow i modeli domyslnych.
12. **Czy wykonane zostaly jakiekolwiek platne wywolania AI lub wdrozenia?** Nie. Zero wywolan live, zero zmian `firestore.rules` i `wrangler.jsonc`, zero deployu.
13. **Czy jakies testy automatyczne nie przeszly?** Tylko 1 z 384 (`phase16SecuritySeo.test.ts` przez istniejacy katalog `public/assets/aistudio/`). Wszystkie pozostale 383 testy (w tym 6/6 nowych testow recovery) przeszly.
14. **Co pozostaje `BLOCKED` lub `NOT RUN`?** Firestore Emulator (`NO_JAVA`), Workerd runtime, live logowanie Google oraz live wywolania providerow AI (brak kluczy/zmiennych w kontenerze).
15. **Jaki jest nastepny krok dla wlasciciela?** Ustawic zmienne Firebase i `OWNER_ADMIN_EMAIL` po stronie serwera, zweryfikowac domene w Firebase Console, usunac `public/assets/aistudio/` przed deployem i przejsc do Prompt 2.
