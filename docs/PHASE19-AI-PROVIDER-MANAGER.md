# CALCUPDF STUDIO - PHASE 19: AI PROVIDER MANAGER

Data audytu i wdrozenia lokalnego: 2026-12-24
Status wydania: **LOCAL VERIFIED / OWNER INFRASTRUCTURE SETUP REQUIRED** (bez deployu produkcyjnego, bez publikacji Firestore Rules, bez zmian DNS/Cloudflare)

---

## A. Executive Summary

W PHASE 19 zaprojektowano i zaimplementowano kompletny, produkcyjnej jakosci **AI Provider Manager** zintegrowany bezposrednio z istniejacym panelem administracyjnym `/admin` w CalcuPDF Studio. System wprowadza wielodostawcowe zarzadzanie kluczami API i bindingami dla:

- **Google Gemini API** (`gemini`) - integracja przez klucz API (Worker Secret lub Cloudflare Secrets Store), limity na poziomie projektu Google Cloud (`quotaScope: "project"`).
- **Groq API** (`groq`) - integracja przez klucz API (Worker Secret lub Cloudflare Secrets Store), limity na poziomie organizacji Groq (`quotaScope: "organization"`).
- **Cloudflare Workers AI** (`cloudflare_workers_ai`) - natywny binding `env.AI` (nie klucz API), dzienna pula 10 000 darmowych Neuronow wspoldzielona na poziomie konta Cloudflare (`quotaScope: "account"`).
- **OpenRouter** (`openrouter`) - integracja przez klucz API (Worker Secret lub Cloudflare Secrets Store), rozliczenia kredytowe konta z opcjonalnym budzetem per klucz oraz beztokenowym sprawdzeniem salda `GET /api/v1/key`.

Kluczowe osiagniecia bezpieczenstwa i architektury:
1. **Zero surowych kluczy API** w Firestore, `localStorage`, odpowiedziach HTTP, logach serwera i bundlu klienta (brak nawet czesciowego maskowania typu `AIza...1234`).
2. **Scisla allowlista bindingow** (`ALLOWLISTED_SECRET_BINDINGS`) obslugujaca zarowno asynchroniczny **Cloudflare Secrets Store** (`await env.<BINDING>.get()`), jak i klasyczne **Worker Secrets** oraz natywny binding **`env.AI`** - bez dynamicznego `env[userInput]`.
3. **Multi-key + Quota Groups** - nieograniczona liczba profili kluczy z wlasnymi nazwami logicznymi, atomowe przelaczanie klucza glownego per `(provider, environment)` oraz bezpieczny silnik routingu i fallbacku, ktory nie przeskakuje miedzy kluczami z tej samej grupy limitow (`quotaGroupId`) po bledzie `429` i nigdy nie ponawia bledow `401/403/invalid_key/policy_violation`.
4. **Pelna izolacja istniejacego Liska AI (`/api/ai`)** - trasa `/api/ai`, sekrety `GEMINI_API_KEY`/`GROQ_API_KEY` oraz zakladka `Klucze AI (Lisek)` pozostaly nietkniete.
5. **Uczciwy Usage Ledger i Limits Manager** - zero falszywych wykresow, zero sztucznych statystyk, jawne rozroznienie `Actual` / `Estimated` / `No data` oraz `Configured for future runtime`.

---

## B. Checkpoint przed zmianami

Przed rozpoczeciem prac nad PHASE 19 wykonano pelny, czysty checkpoint projektu ze stanu po PHASE 18:

- Sciezka checkpointu: `/.checkpoints/phase18-checkpoint-2026-12-24/` (poza katalogiem `public/`).
- Rozmiar archiwum roboczego: ok. 25 MB (z pominieciem `node_modules`, `.next`, `.open-next`, `.git`, `.checkpoints`).
- Weryfikacja sekretow w checkpoincie: **0** plikow `.env*`, `.key`, `.pem`.
- Dodatkowo przeniesiono tymczasowy zalacznik AI Studio z `public/assets/aistudio/` do `/.checkpoints/phase19-prompt-attachment.txt` i usunieto pusty katalog `public/assets/aistudio/`, dzieki czemu katalog `public/` pozostal w 100% zgodny z allowlista PHASE 16.

---

## C. Audyt stanu istniejacego

Podczas audytu bazowego zweryfikowano wszystkie kluczowe punkty styku aplikacji:

1. **Autoryzacja administratora (`src/lib/adminAuth.ts`)**: serwerowa weryfikacja JWT Firebase RS256 z JWKS (`securetoken.google.com`) + `ADMIN_UIDS` / `ADMIN_EMAILS`, fail-closed (`401` / `403` / `503`).
2. **Panel `/admin` (`src/app/admin/page.tsx`, `src/components/AdminDashboardClient.tsx`)**: posiada juz `robots: { index: false, follow: false }` oraz `X-Robots-Tag: noindex, nofollow`, a takze zakladki `Przeglad`, `Konfiguratory`, `Zgloszenia`, `Firmy w chmurze`, `Pamiec w chmurze`, `Klucze AI`, `System i Reguly`.
3. **Istniejacy Lisek AI (`src/app/api/ai/route.ts`, `src/components/AdminAiKeysTab.tsx`)**: uzywa `GEMINI_API_KEY` (`gemini-flash-lite-latest`) oraz `GROQ_API_KEY` (`openai/gpt-oss-20b`), a `AdminAiKeysTab` obsluguje diagnostyke Liska i Telegrama.
4. **Cloudflare / OpenNext (`wrangler.jsonc`, `custom-worker.ts`, `open-next.config.ts`)**: wdrozenie na Cloudflare Workers przez `@opennextjs/cloudflare` (brak lokalnego uruchomienia `workerd` w kontenerze przez `SIGILL`).
5. **Firestore Rules (`firestore.rules`)**: domyslna regula `allow read, write: if false;` na koncu pliku - nowe kolekcje `ai_provider_*` nie sa jeszcze opublikowane i wymagaja recznej publikacji przez wlasciciela.

---

## D. Weryfikacja oficjalnej dokumentacji dostawcow i Cloudflare

Zweryfikowano aktualna dokumentacje dostawcow i Cloudflare (stan na grudzien 2026):

| Dostawca / Usluga | Model integracji | Zakres limitow (Quota Scope) | Beztokenowy test polaczenia | Kluczowe ograniczenia oficjalne |
|---|---|---|---|---|
| **Cloudflare Secrets Store** | Binding `secrets_store_secrets` w `wrangler.jsonc`, odczyt `await env.<BINDING>.get()` | Konto Cloudflare (1 store / konto) | Wykrycie obiektu z metoda `.get()` po stronie Workera | Open Beta, do 100 sekretow produkcyjnych/konto (max 64 KiB), write-only; dodanie nowego bindingu wymaga redeployu Workera |
| **Google Gemini API** | Klucz API (naglowek `x-goog-api-key`) | **Projekt Google Cloud** (`project`) - klucze w tym samym projekcie dziela RPM/TPM/RPD | `GET https://generativelanguage.googleapis.com/v1beta/models?pageSize=1` | Zweryfikowane modele: `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.5-flash-lite`; klucz zawsze w naglowku, nigdy w URL |
| **Groq API** | Klucz API (`Authorization: Bearer`) | **Organizacja Groq** (`organization`) | `GET https://api.groq.com/openai/v1/models` | Zweryfikowane modele: `llama-3.3-70b-versatile` (131k ctx / 32k out), `openai/gpt-oss-20b` (131k ctx / 65k out), `llama-3.1-8b-instant` |
| **Cloudflare Workers AI** | Natywny binding `env.AI.run(model, input)` (NIE klucz API) | **Konto Cloudflare** (`account`) | Sprawdzenie obecnosci `env.AI.run` (0 Neuronow) | 10 000 darmowych Neuronow/dzien wspoldzielonych miedzy modelami (reset 00:00 UTC); Workers Paid overage $0.011 / 1 000 Neuronow |
| **OpenRouter** | Klucz API (`Authorization: Bearer`) | **Konto OpenRouter + opcjonalny budzet per klucz** (`account` / `key`) | `GET https://openrouter.ai/api/v1/key` (zwraca `usage`, `limit`, `limit_remaining`, `is_free_tier`) | Warianty `:free` maja limity dzienne 50 RPD (<$10 kredytow) lub 1 000 RPD (>=$10 kredytow) oraz 20 RPM |

---

## E. Architektura AI Provider Manager

System zostal zaprojektowany warstwowo z pelnym rozdzieleniem czystej logiki domenowej, serwera i warstwy prezentacji:

1. **Warstwa rejestru (`src/lib/aiProviderRegistry.ts`)**: definicje 4 dostawcow, katalog zweryfikowanych modeli (`AI_MODEL_CATALOG`), wersjonowane metadane cenowe (`AI_PROVIDER_PRICING_VERSION = "2026-12-v1"`) i scisla allowlista bindingow (`ALLOWLISTED_SECRET_BINDINGS`).
2. **Warstwa domenowa kluczy (`src/lib/aiProviderManagerTypes.ts`)**: typy `ProviderKeyRecord`, `UsageLedgerEntry`, `AiProviderAuditEntry`, guardy anty-sekretowe (`assertNoSecretFields`, `containsRawSecretPattern`), walidator formularza (`validateProviderKeyInput`), atomowe przelaczanie primary (`applyAtomicPrimaryKey`, `upsertProviderKeyRecord`), uczciwe wyliczanie statusu (`deriveEffectiveKeyStatus`) i podsumowania grup limitow (`buildQuotaGroupSummaries`).
3. **Silnik routingu i fallbacku (`src/lib/aiProviderRouting.ts`)**: czysta funkcja wyboru trasy (`selectProviderKeyRoute`) i decyzyjnik fallbacku (`evaluateFallbackTransition`).
4. **Limity i Usage Ledger (`src/lib/aiProviderLimits.ts`)**: walidator limitow (`validateAiSystemLimits`), bezpieczna ocena snapshotu (`evaluateQuotaSnapshot`) i agregator zuzycia (`aggregateUsageLedger`).
5. **Warstwa sekretow serwerowych (`src/lib/aiProviderSecrets.ts`)**: wylacznie serwerowy resolver bindingow Cloudflare Secrets Store (`async .get()`), Worker Secrets i `env.AI` bez eksponowania wartosci.
6. **Warstwa API admina (`src/lib/aiProviderAdminHandler.ts` + 3 trasy `/api/admin/ai-providers/*`)**: serwerowa brama RS256, CSRF/Origin, rate limiting, test polaczenia 0-token i walidacja mutacji.
7. **Warstwa persystencji (`src/lib/aiProviderFirestore.ts`)**: odczyt/zapis metadanych do Firestore (`ai_provider_keys`, `ai_provider_limits`, `ai_provider_usage`, `ai_provider_audit_log`) z atomowa transakcja `runTransaction` dla klucza glownego i uczciwym komunikatem `firestore_rules_pending` dopoki wlasciciel nie opublikuje regul.
8. **Warstwa UI (`src/components/AdminAiProviderManager.tsx`, `src/components/AdminAiKeyFormDrawer.tsx`, integracja w `src/components/AdminDashboardClient.tsx`)**: 8 podsekcji w estetyce CalcuPDF Warm Editorial.

---

## F. Provider Registry i katalog modeli

Zaimplementowano w `src/lib/aiProviderRegistry.ts`:

- **4 dostawcow**: `gemini`, `groq`, `cloudflare_workers_ai`, `openrouter`.
- **Zweryfikowany katalog modeli (`AI_MODEL_CATALOG`)**:
  - Gemini: `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.5-flash-lite`
  - Groq: `llama-3.3-70b-versatile`, `openai/gpt-oss-20b`, `llama-3.1-8b-instant`
  - Cloudflare Workers AI: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`, `@cf/meta/llama-3.1-8b-instruct-fast`, `@cf/ibm-granite/granite-4.0-h-micro`
  - OpenRouter: `google/gemini-2.5-flash`, `openai/gpt-4o-mini`, `anthropic/claude-3.5-haiku`, `meta-llama/llama-3.3-70b-instruct`
- Kazdy model ma jawne `capabilities`, `supportedInput`, `supportedOutput`, `contextWindow`, `maxOutputTokens`, `status`, `source`, `lastVerifiedAt` oraz `pricingVersion`.
- Architektura jest otwarta na przyszlych dostawcow (np. Anthropic, OpenAI, Mistral) poprzez dopisanie wpisu do rejestru, katalogu modeli i allowlisty bindingow bez przebudowy UI.

---

## G. Multi-Key Management i Quota Groups

Zaimplementowano pelne zarzadzanie wieloma kluczami per dostawca:

- Dowolna liczba profili kluczy dla tego samego dostawcy z wlasnymi nazwami logicznymi (np. `Gemini Free - Konto A`, `Gemini Paid - Produkcja`, `Groq - Org Glowna`, `OpenRouter - Zapasowy Budzet`).
- Pola kazdego profilu: `displayName`, `provider`, `accountLabel`, `projectLabel`, `environment` (`production`/`staging`/`development`), `usageRole` (`primary`/`backup`/`project`/`testing`), `secretBindingName` (wybierany wylacznie z allowlisty), `secretReference`, `quotaScope`, `quotaGroupId`, `quotaGroupLabel`, `enabled`, `isPrimary`, `priority` (1-999), `allowedModels`, `notes`.
- **Atomowy wybor klucza glownego**: `applyAtomicPrimaryKey` i `saveProviderKeyAtomic` (transakcja Firestore `runTransaction`) gwarantuja, ze w obrebie jednej pary `(provider, environment)` istnieje maksymalnie jeden klucz z `isPrimary: true`. Klucz wylaczony lub zarchiwizowany nie moze zostac promowany na `primary`.
- **Quota Groups**: klucze wspoldzielace projekt Google Cloud, organizacje Groq lub konto Cloudflare sa grupowane po `quotaGroupId` i wyraznie oznaczane w panelu, aby administrator nie zakladal mylnie, ze dwa klucze z tego samego projektu podwajaja darmowy limit.
- **Pelny cykl zycia**: dodawanie, edycja, zmiana nazwy, wlaczanie/wylaczanie, ustawianie jako glowny, archiwizacja (bez utraty historii i audit logu) oraz przywracanie.

---

## H. Architektura sekretow (Cloudflare Secrets Store / Worker Secrets / Native Bindings)

Zaimplementowano scisla polityke **Zero Raw Secrets**:

- Wartosci sekretow **nigdy** nie przechodza przez formularz UI, API JSON, Firestore ani `localStorage`.
- W `src/lib/aiProviderManagerTypes.ts` funkcje `assertNoSecretFields` i `containsRawSecretPattern` blokuja zarowno nazwy pol (`apiKey`, `secretValue`, `rawCredential`, `authorizationHeader` itd., takze zagniezdzone), jak i wzorce surowych kluczy (`AIzaSy...`, `gsk_...`, `sk-or-v1-...`) w polach opisowych (`notes`, `displayName`, `accountLabel`).
- W `src/lib/aiProviderSecrets.ts` resolver `resolveAllowlistedSecretHandle` obsluguje wylacznie nazwy z `ALLOWLISTED_SECRET_BINDINGS`:
  - **Cloudflare Secrets Store**: `SS_GEMINI_PRIMARY`, `SS_GEMINI_BACKUP`, `SS_GEMINI_TEST`, `SS_GROQ_PRIMARY`, `SS_GROQ_BACKUP`, `SS_GROQ_TEST`, `SS_OPENROUTER_PRIMARY`, `SS_OPENROUTER_BACKUP` (odczyt `await binding.get()`).
  - **Worker Secrets**: `GEMINI_API_KEY_PRIMARY`, `GEMINI_API_KEY_BACKUP`, `GEMINI_API_KEY_PROJECT_2`, `GEMINI_API_KEY_TEST`, `GROQ_API_KEY_PRIMARY`, `GROQ_API_KEY_BACKUP`, `GROQ_API_KEY_TEST`, `OPENROUTER_API_KEY`, `OPENROUTER_API_KEY_BACKUP`, `OPENROUTER_API_KEY_TEST` (plus tylko do odczytu obecnosci istniejace `GEMINI_API_KEY` i `GROQ_API_KEY` oznaczone jako `legacyLisekManaged: true`).
  - **Cloudflare Workers AI Native Binding**: `AI`, `AI_STAGING` (sprawdzenie `typeof binding.run === "function"`).
- `inspectAllAllowlistedBindings` zwraca do panelu wylacznie boolean `available` i zrodlo (`cloudflare_secrets_store` / `worker_env` / `cloudflare_ai_binding` / `missing`).
- Brak uprzywilejowanych tokenow Cloudflare API w aplikacji - operacje dodawania wartosci sekretow i redeployu Workera pozostaja po stronie wlasciciela w Cloudflare Dashboard / Wrangler CLI.

---

## I. Routing i bezpieczny fallback

Zaimplementowano w `src/lib/aiProviderRouting.ts`:

- `selectProviderKeyRoute`: filtruje klucze po `provider`, `environment`, statusie (`archived`/`disabled`/`authentication_failed` odrzucane), dostepnosci bindingu, `allowedModels` oraz biezacym stanie `quotaGroupId` (`exhausted` lub `rateLimitedUntilMs`), po czym sortuje kandydatow: `isPrimary` -> rosnacy `priority` -> nazwa.
- `evaluateFallbackTransition`:
  - **Bledy krytyczne (`http_401`, `http_403`, `invalid_key`, `policy_violation`)**: natychmiastowy STOP (`shouldRetrySameKey: false`, `shouldFallbackToNextKey: false`) - zero petli ponawiania.
  - **Blad `http_429` (rate limit)**: calkowita blokada przeskakiwania na inny klucz o tym samym `(provider, quotaGroupId)`. Przelaczenie dozwolone wylacznie na klucz z niezaleznym `quotaGroupId` lub (jesli administrator jawnie wlaczyl `allowCrossProviderFallback`) na dostawce zapasowego.
  - **Bledy przejsciowe (`http_5xx`, `timeout`, `network`)**: ograniczony exponential backoff (`min(4000 ms, 400 * 2^attempt)`) w ramach `maxAttempts` (1-4).

---

## J. Mechanizm Test Connection (0-token, Admin-Only)

Zaimplementowano w `POST /api/admin/ai-providers/test` (`src/lib/aiProviderAdminHandler.ts`):

- Wykonywany wylacznie po recznym kliknieciu administratora (zero testow w tle przy ladowaniu strony).
- Chroniony przez `requireAdminAuth` (RS256 JWT + `ADMIN_UIDS`/`ADMIN_EMAILS`), weryfikacje `Origin`, rate limiting IP + admin UID (12 testow / 10 min), limit payloadu 16 KB, blokade `baseUrl`/SSRF i blokade surowych kluczy w body.
- Beztokenowe endpointy z twardej allowlisty HTTPS:
  - **Gemini**: `GET https://generativelanguage.googleapis.com/v1beta/models?pageSize=1` z naglowkiem `x-goog-api-key` (nigdy w query string URL!).
  - **Groq**: `GET https://api.groq.com/openai/v1/models` z `Authorization: Bearer`.
  - **OpenRouter**: `GET https://openrouter.ai/api/v1/key` z `Authorization: Bearer` (parsuje wylacznie bezpieczne pola `usage`, `limit`, `limit_remaining`, `is_free_tier`).
  - **Cloudflare Workers AI**: lokalne sprawdzenie obecnosci bindingu `env.AI.run` (0 Neuronow).
- Twardy timeout `8 s`, limit odpowiedzi upstream `128 KB`, zero surowego body bledu dostawcy i zero naglowkow autoryzacji w logach lub odpowiedzi.

---

## K. Usage Ledger i analityka zuzycia

Zaimplementowano w `src/lib/aiProviderLimits.ts` i zakladce `Usage` w `AdminAiProviderManager.tsx`:

- Okna czasowe: `Dzisiaj` (`today`), `7 dni` (`7d`), `30 dni` (`30d`).
- Podzial metryk: per dostawca (`byProvider`), per klucz (`byKey`), per grupa limitow (`byQuotaGroup`).
- Pelna uczciwosc danych:
  - Gdy kolekcja `ai_provider_usage` jest pusta, UI wyswietla jawny stan `No data` i zerowe liczniki - brak falszywych wykresow i zmyslonych tokenow.
  - Kazdy rekord niesie `dataSource` (`provider_actual` / `calcupdf_local_counter` / `estimated` / `no_data`) oraz `pricingVersion` (`2026-12-v1`).
  - Osobno zliczane sa wywolania diagnostyczne (`testRequests`) i przyszly ruch produkcyjny (`runtimeRequests`).

---

## L. Limits Manager

Zaimplementowano w `src/lib/aiProviderLimits.ts`, `POST /api/admin/ai-providers/validate` (`operation: "validate_limits"`) oraz zakladce `Limits`:

- Konfigurowalne limity: globalny dzienny i miesieczny limit zapytan, limit RPM, maksymalna dlugosc wiadomosci, maksymalna liczba tokenow odpowiedzi, limity dzienne per dostawca, limity per grupa limitow, limity per klucz, przyszle limity per uzytkownik i per asystent oraz polityka fallbacku (`allowSameProviderFallback`, `allowCrossProviderFallback`, `maxRoutingAttempts`).
- Walidacja graniczna odrzuca `NaN`, `Infinity`, wartosci ujemne, liczby zmiennoprzecinkowe oraz konfiguracje `globalDailyRequests > globalMonthlyRequests`.
- Wartosc `0` jest obslugiwana bezpiecznie jako blokada ruchu (`LIMIT_SET_TO_ZERO`) bez dzielenia przez zero.
- Wszystkie limity przeznaczone dla przyszlego silnika rozmow (PHASE 20) sa jawnie oznaczone jako **`Configured for future runtime`** - brak falszywego komunikatu o aktywnym ograniczaniu nieistniejacego jeszcze ruchu czatowego.

---

## M. Architektura UI w istniejacej strefie `/admin`

Zintegrowano `AdminAiProviderManager` jako dedykowana zakladke **`AI Provider Manager`** w istniejacym `src/components/AdminDashboardClient.tsx` (obok zachowanej zakladki **`Klucze AI (Lisek)`**):

- Paleta zgodna z CalcuPDF Warm Editorial: Warm Canvas `#F6F3EE`, Graphite `#20252B`, Fox Amber `#E98636`, Amber Ink `#A94D0E`, Soft Sage `#DCE8E6`, Sage Ink `#1F4E4A`.
- 8 pelnych podsekcji w jednej spojnej konsoli:
  1. `Overview` - karty KPI, status bindingow, ostrzezenia o brakach i uczciwy stan gotowosci.
  2. `Providers` - karty wszystkich 4 dostawcow z modelem rozliczen, zakresem limitow i szybkim testem.
  3. `API Keys` - tabela multi-key z filtrowaniem (dostawca, aktywne/wszystkie/archiwum), wyszukiwaniem, sortowaniem, drawerem dodawania/edycji (`AdminAiKeyFormDrawer`), panelem szczegolow, atomowym przelaczaniem `Primary`, testem polaczenia i potwierdzeniem archiwizacji.
  4. `Models` - katalog zweryfikowanych modeli z filtrem po dostawcy, oknem kontekstu i parametrami.
  5. `Usage` - uczciwy Usage Ledger (`today` / `7d` / `30d`) z rozbiciem po dostawcy, kluczu i grupie limitow.
  6. `Limits` - edytor limitow z walidacja serwerowa i jawnymi etykietami `Configured for future runtime`.
  7. `Health` - podglad wszystkich allowlistowanych bindingow (`Secrets Store` / `Worker Env` / `Workers AI` / `Missing`) oraz test diagnostyczny.
  8. `Audit Log` - rejestr zmian konfiguracji kluczy, limitow i testow polaczenia bez wartosci sekretow.

---

## N. Bezpieczenstwo i prywatnosc (Admin Auth, CSRF, SSRF, Rate Limit, Headers)

Zweryfikowano wszystkie zabezpieczenia serwerowe i klientowe:

1. **Fail-closed Admin Auth**: wszystkie 3 trasy `/api/admin/ai-providers`, `/api/admin/ai-providers/test`, `/api/admin/ai-providers/validate` weryfikuja podpisany Firebase ID Token (RS256 + JWKS) i porownuja `uid`/`email` z serwerowymi zmiennymi `ADMIN_UIDS` / `ADMIN_EMAILS`.
2. **Ochrona CSRF (`Origin`)**: zadania mutujace (`POST`) z niezaufanym naglowkiem `Origin` sa odrzucane z HTTP `403`.
3. **Ochrona przed SSRF**: kazde pole typu `baseUrl`, `endpoint`, `url`, `host` w body jest jawnie blokowane (`400`); zapytania wychodzace uzywaja wylacznie zahardkodowanych URL-i HTTPS z allowlisty dostawcow.
4. **Ograniczenia ilosciowe i rozmiaru**: limit body JSON `16 KB`, limit odpowiedzi upstream `128 KB`, wymagany `Content-Type: application/json`, rate limiting IP + admin UID.
5. **Naglowki bezpieczenstwa i brak indeksowania**: kazda odpowiedz API zwraca `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, private, max-age=0` oraz `X-Content-Type-Options: nosniff`; trasa `/admin` nie wystepuje w `/sitemap.xml`.
6. **Brak wycieku sekretow w bundlu**: skan `.next/static` potwierdzil **0** wartosci kluczy (`AIzaSy*`, `gsk_*`, `sk-or-v1-*`).

---

## O. Propozycja minimalnych regul Firestore i plan testow emulatora

**Wazne:** Plik produkcyjny `firestore.rules` NIE zostal zmodyfikowany ani opublikowany w PHASE 19. Ponizej przedstawiono minimalna, bezpieczna propozycje regul do recznej recenzji i wdrozenia przez wlasciciela po testach w emulatorze:

```firestore
    // =========================================================================
    // PHASE 19: AI PROVIDER MANAGER (ADMIN-ONLY METADATA - ZERO RAW SECRETS)
    // =========================================================================
    function hasNoForbiddenSecretFields(data) {
      return !data.keys().hasAny([
        'apiKey',
        'api_key',
        'secret',
        'secretValue',
        'secret_value',
        'rawKey',
        'rawCredential',
        'token',
        'accessToken',
        'authorization',
        'authorizationHeader',
        'privateKey'
      ]);
    }

    match /ai_provider_keys/{keyId} {
      allow read: if isAdmin();
      allow create, update: if isAdmin()
        && hasNoForbiddenSecretFields(request.resource.data)
        && request.resource.data.provider in ['gemini', 'groq', 'cloudflare_workers_ai', 'openrouter']
        && request.resource.data.displayName is string
        && request.resource.data.displayName.size() >= 3
        && request.resource.data.displayName.size() <= 90
        && request.resource.data.secretBindingName is string
        && request.resource.data.secretBindingName.size() >= 2
        && request.resource.data.secretBindingName.size() <= 64;
      allow delete: if false; // Archiwizacja zamiast twardego usuwania
    }

    match /ai_provider_limits/{docId} {
      allow read: if isAdmin();
      allow create, update: if isAdmin()
        && docId == 'global'
        && hasNoForbiddenSecretFields(request.resource.data);
      allow delete: if false;
    }

    match /ai_provider_usage/{entryId} {
      allow read: if isAdmin();
      allow create: if isAdmin() && hasNoForbiddenSecretFields(request.resource.data);
      allow update, delete: if false; // Rejestr tylko do dopisywania
    }

    match /ai_provider_audit_log/{auditId} {
      allow read: if isAdmin();
      allow create: if isAdmin() && hasNoForbiddenSecretFields(request.resource.data);
      allow update, delete: if false; // Audit log jest niemodyfikowalny (append-only)
    }
```

Przygotowano lokalny skrypt testowy `scripts/test-firestore-ai-provider-rules.mjs`. Uruchomienie na maszynie wlasciciela (z zainstalowana Java JDK i Firebase CLI):

```bash
npx firebase emulators:exec --only firestore "node scripts/test-firestore-ai-provider-rules.mjs"
```

Status lokalny emulatora w kontenerze: **BLOCKED (brak Java JDK w kontenerze budujacym)** - wymaga uruchomienia po stronie wlasciciela przed `firebase deploy --only firestore:rules`.

---

## P. Zachowanie istniejacego Liska AI (Zero Regression)

Potwierdzono automatycznymi testami jednostkowymi i smoke testem HTTP:

- `src/app/api/ai/route.ts` pozostal w 100% nietkniety (nadal korzysta z `GEMINI_API_KEY` / `gemini-flash-lite-latest` i `GROQ_API_KEY` / `openai/gpt-oss-20b`).
- `src/app/api/admin/test-ai-key/route.ts` oraz `src/components/AdminAiKeysTab.tsx` pozostaly w pelni funkcjonalne jako osobna zakladka **`Klucze AI (Lisek)`** w `/admin`.
- Wszystkie trasy generatorow, kalkulatorow, bloga i `/asystenci-ai` pozostaja nienaruszone.

---

## Q. Wyniki testow automatycznych, builda i QA w przegladarce

Wszystkie lokalne bramki jakosci zakonczyly sie wynikiem **PASS**:

| Bramka weryfikacji | Wynik | Szczegoly |
|---|---|---|
| TypeScript (`tsc --noEmit`) | **PASS** | 0 bledow kompilacji |
| Unit & Regression Tests (`npm test`) | **PASS** | **318 / 318 PASS** (w tym 8 rozbudowanych testow PHASE 19 w `src/lib/phase19AiProviderManager.test.ts`) |
| ESLint (`eslint src`) | **PASS** | 0 bledow, 0 ostrzezen |
| Production Build (`next build`) | **PASS** | 89/89 stron statycznych + 3 nowe dynamiczne endpointy `/api/admin/ai-providers*` |
| HTTP Security & Regression Matrix (`next start`) | **PASS** | `/admin` 200 + `noindex, nofollow`, `/api/admin/ai-providers*` 401 bez tokenu, 405 zla metoda, 403 zly `Origin`, `no-store`, `/sitemap.xml` nie zawiera `/admin`, trasy generatorow i bloga 200 |
| Playwright Multi-Viewport QA (`1440`, `1024`, `768`, `390`, `360`) | **PASS** | `/admin` i `/asystenci-ai`: `overflow = 0` na wszystkich 10 pomiarach, `longDashes = 0`, `pageerror = 0` |
| Skan sekretow w `.next/static` | **PASS** | 0 surowych kluczy API (`AIzaSy*`, `gsk_*`, `sk-or-v1-*`); jedyne wystapienie ciagu `TELEGRAM_BOT_TOKEN` to etykieta instrukcji UI w `AdminAiKeysTab.tsx` |
| Kontrola dlugich kresek (`U+2013` / `U+2014`) | **PASS** | 0 wystapien we wszystkich plikach PHASE 19 i wyrenderowanym HTML |

---

## R. Bramki zewnetrzne i statusy BLOCKED / OWNER ACTION

Zgodnie z zasada pelnej uczciwosci raportowania, ponizsze elementy pozostaja poza zasiegiem lokalnego kontenera i wymagaja akcji wlasciciela:

| ID | Bramka | Status | Przyczyna / wymagana akcja |
|---|---|---|---|
| EXT-19-01 | Firestore Emulator Rules Test | **BLOCKED (lokalnie)** | Brak Java JDK w kontenerze. Uruchomic `npx firebase emulators:exec --only firestore "node scripts/test-firestore-ai-provider-rules.mjs"` lokalnie. |
| EXT-19-02 | Publikacja regul Firestore `ai_provider_*` | **OWNER ACTION** | Wlasciciel dodaje zatwierdzone reguly z sekcji O do `firestore.rules` i publikuje recznie (`firebase deploy --only firestore:rules`). |
| EXT-19-03 | Konfiguracja Cloudflare Secrets Store / Worker Secrets / `env.AI` | **OWNER ACTION** | Wlasciciel dodaje wartosci sekretow i bindingi w Cloudflare Dashboard / `wrangler.jsonc` i wykonuje wlasny deploy. |
| EXT-19-04 | Zalogowany test interaktywny UI `/admin` + zywe testy kluczy | **OWNER ACTION** | Wymaga aktywnej sesji Google Admin (`NEXT_PUBLIC_FIREBASE_*` + `ADMIN_UIDS`/`ADMIN_EMAILS`) i prawdziwych sekretow dostawcow. |
| EXT-19-05 | Lokalny runtime `workerd` (Cloudflare Workers) | **BLOCKED (lokalnie)** | Ograniczenie CPU kontenera (`SIGILL`), potwierdzone juz w PHASE 17.1. |

---

## S. Instrukcja operacyjna: jak dodac nowy klucz API (7 krokow)

Ponizsza procedura pozwala bezpiecznie dodac kolejny klucz (np. drugie konto Google Cloud Gemini lub klucz zapasowy OpenRouter) bez wklejania sekretow do aplikacji:

1. **Utworz klucz u dostawcy** (Google AI Studio / GCP, Groq Console lub OpenRouter Keys) i zanotuj nazwe konta/projektu oraz zakres limitow.
2. **Wybierz wolny binding z allowlisty** (np. `SS_GEMINI_BACKUP` w Cloudflare Secrets Store albo `GEMINI_API_KEY_BACKUP` w Worker Secrets).
3. **Zapisz wartosc sekretu w Cloudflare** (Cloudflare Dashboard -> Secrets Store lub Workers & Pages -> Settings -> Variables and Secrets, albo `npx wrangler secret put GEMINI_API_KEY_BACKUP`).
4. **Jesli uzywasz nowego bindingu Secrets Store lub `env.AI`**, dodaj jego deklaracje w `wrangler.jsonc` (`secrets_store_secrets` lub `"ai": { "binding": "AI" }`) i wykonaj deploy Workera.
5. **Otworz `/admin` -> `AI Provider Manager` -> `API Keys` -> `Dodaj profil klucza`**.
6. **Wypelnij metadane profilu**: nadaj wlasna nazwe logiczna (np. `Gemini Free - Projekt B`), wybierz dostawce, srodowisko, binding z listy, podaj odrebny `quotaGroupId` (jesli to osobny projekt/organizacja), wybierz dozwolone modele i zapisz.
7. **Kliknij `Test polaczenia`** na karcie profilu: beztokenowe sprawdzenie zweryfikuje poprawnosc sekretu po stronie serwera i zmieni status profilu na `Active`. Jesli chcesz, mozesz teraz jednym kliknieciem ustawic klucz jako `Primary`.

---

## T. Przykladowa konfiguracja `wrangler.jsonc` (do recznego uzycia przez wlasciciela)

W PHASE 19 plik `wrangler.jsonc` NIE zostal zmodyfikowany, aby zachowac release freeze wdrozenia. Gdy wlasciciel bedzie gotowy na Cloudflare Secrets Store i Workers AI, moze dodac ponizsze sekcje:

```jsonc
{
  // Natywny binding Cloudflare Workers AI (0 kluczy API, 10 000 darmowych Neuronow/dzien)
  "ai": {
    "binding": "AI"
  },

  // Opcjonalnie: Cloudflare Secrets Store (wymaga podania wlasnego store_id z konta Cloudflare)
  "secrets_store_secrets": [
    {
      "binding": "SS_GEMINI_PRIMARY",
      "store_id": "<TWOJ_CLOUDFLARE_SECRETS_STORE_ID>",
      "secret_name": "calcupdf_gemini_primary"
    },
    {
      "binding": "SS_GROQ_PRIMARY",
      "store_id": "<TWOJ_CLOUDFLARE_SECRETS_STORE_ID>",
      "secret_name": "calcupdf_groq_primary"
    },
    {
      "binding": "SS_OPENROUTER_PRIMARY",
      "store_id": "<TWOJ_CLOUDFLARE_SECRETS_STORE_ID>",
      "secret_name": "calcupdf_openrouter_primary"
    }
  ]
}
```

Alternatywnie dla klasycznych Worker Secrets wystarcza `wrangler secret put GEMINI_API_KEY_PRIMARY`, `GROQ_API_KEY_PRIMARY` lub `OPENROUTER_API_KEY` bez zmiany `wrangler.jsonc`.

---

## U. Lista dodanych i zmodyfikowanych plikow

### Nowe pliki
- `src/lib/aiProviderRegistry.ts` - rejestr 4 dostawcow, katalog zweryfikowanych modeli, wersjonowane ceny i scisla allowlista bindingow.
- `src/lib/aiProviderManagerTypes.ts` - typy domenowe, blokada sekretow, walidacja profili, atomowy wybor `Primary`, statusy i grupy limitow.
- `src/lib/aiProviderRouting.ts` - silnik wyboru klucza i bezpieczny fallback z ochrona `quotaGroupId`.
- `src/lib/aiProviderLimits.ts` - walidator limitow, snapshot guard oraz agregator Usage Ledger.
- `src/lib/aiProviderSecrets.ts` - serwerowy resolver Cloudflare Secrets Store (`async .get()`), Worker Secrets i `env.AI`.
- `src/lib/aiProviderAdminHandler.ts` - serwerowe handlery API z RS256 auth, CSRF, rate limitem, ochrona SSRF i 0-token testami.
- `src/lib/aiProviderFirestore.ts` - warstwa persystencji Firestore z atomowa transakcja i jawnym komunikatem `firestore_rules_pending`.
- `src/app/api/admin/ai-providers/route.ts` - endpoint `GET /api/admin/ai-providers`.
- `src/app/api/admin/ai-providers/test/route.ts` - endpoint `POST /api/admin/ai-providers/test`.
- `src/app/api/admin/ai-providers/validate/route.ts` - endpoint `POST /api/admin/ai-providers/validate`.
- `src/components/AdminAiKeyFormDrawer.tsx` - drawer tworzenia/edycji profilu klucza i modal potwierdzenia archiwizacji.
- `src/components/AdminAiProviderManager.tsx` - pelne 8-zakladkowe centrum zarzadzania dostawcami AI w estetyce CalcuPDF Warm Editorial.
- `src/lib/phase19AiProviderManager.test.ts` - pakiet testow jednostkowych i bezpieczenstwa PHASE 19.
- `scripts/test-firestore-ai-provider-rules.mjs` - skrypt weryfikacji regul Firestore dla emulatora.
- `docs/PHASE19-AI-PROVIDER-MANAGER.md` - niniejszy raport koncowy.

### Zmodyfikowane pliki
- `src/components/AdminDashboardClient.tsx` - dodano zakladke `AI Provider Manager` obok zachowanej zakladki `Klucze AI (Lisek)`.

### Pliki celowo nietkniete
- `src/app/api/ai/route.ts` (Lisek AI)
- `src/components/AdminAiKeysTab.tsx` (Lisek AI + Telegram)
- `firestore.rules` (brak modyfikacji i brak publikacji)
- `wrangler.jsonc` (brak zmian produkcyjnej konfiguracji)

---

## V. Rekomendacje na PHASE 20 (Runtime Asystentow AI)

1. Podpiecie silnika czatowego Asystentow AI bezposrednio pod `selectProviderKeyRoute`, `evaluateFallbackTransition` i `resolveAllowlistedSecretHandle`.
2. Aktywacja serwerowych licznikow dziennych/miesiecznych w oparciu o `AiSystemLimitsConfig` (zmiana statusu limitow z `Configured for future runtime` na `Active guard`).
3. Zapisywanie rzeczywistych zdarzen zuzycia (`UsageLedgerEntry`) z `dataSource: "provider_actual"` po kazdym wywolaniu modelu oraz obsluga odpowiedzi OpenRouter/Gemini/Groq `usage`.
4. Uruchomienie testow integracyjnych przeciwko lokalnemu emulatorowi Firestore oraz srodowisku staging Cloudflare Workers.

---

## W. Checklista wdrozeniowa dla wlasciciela (przed aktywacja na produkcji)

- [ ] Przejrzec i przetestowac propozycje regul z sekcji O w lokalnym emulatorze Firestore (`node scripts/test-firestore-ai-provider-rules.mjs`).
- [ ] Recznie dodac zatwierdzone reguly `ai_provider_*` do `firestore.rules` i wykonac `firebase deploy --only firestore:rules`.
- [ ] Upewnic sie, ze w Cloudflare Workers ustawiono `ADMIN_UIDS` i/lub `ADMIN_EMAILS`.
- [ ] Dodac wybrane sekrety dostawcow (Cloudflare Secrets Store lub `wrangler secret put`) i/lub binding `"ai": { "binding": "AI" }` w `wrangler.jsonc`.
- [ ] Wykonac kontrolowany deploy aplikacji na Cloudflare Workers.
- [ ] Zalogowac sie do `/admin` -> `AI Provider Manager`, dodac pierwszy profil klucza i uruchomic reczny `Test polaczenia`.

---

## X. Podsumowanie koncowe i werdykt

**PHASE 19: AI PROVIDER MANAGER zostala w pelni zaimplementowana i zweryfikowana lokalnie.**

- TypeScript: **PASS (0 bledow)**
- Testy jednostkowe i regresyjne: **318 / 318 PASS**
- ESLint: **PASS (0 bledow, 0 ostrzezen)**
- Next.js Production Build: **PASS (89/89 stron + 3 nowe trasy API admina)**
- Browser Multi-Viewport QA (`1440` / `1024` / `768` / `390` / `360`): **PASS (0 overflow, 0 bledow, 0 dlugich kresek)**
- Izolacja Liska AI oraz brak deployu / brak publikacji Firestore Rules: **ZACHOWANE W 100%**


---

## Aktualizacja PHASE 23.2 - Integracja w Unified AI Control Center

- Istniejacy `AdminAiProviderManager.tsx` zostal bez zmian zintegrowany i reuzyty (lazy-loaded via `next/dynamic`) w centralnej sekcji `/admin -> Ustawienia systemowe -> Sztuczna inteligencja -> Dostawcy AI`.
- Endpointy `/api/admin/ai-providers/*` obsluguja teraz role `AI_MANAGER` (PHASE 23.1 `requireRoleAuth(["provider_manager"])`) obok `ADMIN` i `OWNER_ADMIN`.
- Pelny raport: `docs/PHASE23-2-UNIFIED-AI-CONTROL-CENTER.md`.

---

## Aktualizacja Mega Rebuild Phase 2 (2026-12-25)

- **Unifikacja Liska AI:** `/api/ai/route.ts` zostal podpiety do centralnego Provider Managera i warstwy routingu wielokluczowego (`src/lib/aiProviderSecrets.ts` / `src/lib/aiRuntimeRouter.ts`) z neutralnym identyfikatorem zrodla po stronie publicznej (brak wycieku nazw dostawcow).
- **Pre-first-chunk Streaming Fallback + Circuit Breaker:** `streamAssistantTurn()` w `src/lib/aiRuntimeRouter.ts` przelacza sie na kolejny klucz z niezaleznej `quotaGroupId` lub kolejnego dostawce przy bledzie przed pierwszym wyemitowanym delta; po pierwszym delta nie dokonuje przelaczenia.
- **Reguly Firestore (`firestore.rules`):** dodano najmniej uprzywilejowane reguly dla `ai_provider_keys`, `ai_provider_limits`, `ai_provider_usage` i `ai_provider_audit_log` z blokada pol sekretnych (bez deployu produkcyjnego).

