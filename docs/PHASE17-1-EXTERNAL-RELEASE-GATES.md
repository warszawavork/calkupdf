# CALCUPDF STUDIO - PHASE 17.1 EXTERNAL RELEASE GATES REPORT

**Data raportu:** `2026-12-24`  
**Status Release Candidate:** zamrożony (Release Freeze zachowany - zero zmian w kodzie produkcyjnym aplikacji)  
**Wdrożenie produkcyjne:** **NIE WYKONANO** (brak `wrangler deploy`, `firebase deploy`, publikacji `firestore.rules`, zmian DNS, zmian sekretów ani aktywacji reguł Cloudflare WAF)  
**Werdykt końcowy:** **`CONDITIONAL GO - OWNER ACTIONS REMAIN`**

---

## A. Summary

PHASE 17.1 zweryfikowała wszystkie 12 zewnętrznych bramek wydania (Firebase/Tally, Firestore Emulator, Cloudflare Workers, Secrets, WAF, Redirect `www`, Workerd/Durable Objects, Playwright E2E, WebGL/Firebase Auth, Legal, Dependency/Terser oraz Google Search Console) bez naruszania Release Freeze.

Najważniejsze rzeczywiste ustalenia z PHASE 17.1:
1. **Zamknięto bramkę `PLAYWRIGHT-01` -> `PASS`:** uruchomiono realną, deterministyczną sesję Chromium (`playwright-cli 0.1.22` + headless Chromium) przeciwko produkcyjnemu serwerowi `next start -p 3001`. Zaliczono **50/50** kontroli viewport × trasa (10 tras × 5 viewportów, 0 overflow, 0 page errors, 0 błędów aplikacji w konsoli) oraz pełen zestaw testów interaktywnych (baner RODO, modale GlobalSearch i Cookies z Escape i przywracaniem fokusu, nawigacja `/` -> `/blog`, formularze i kalkulatory na danych syntetycznych, bramka Auth na `/konfiguratory`).
2. **Wykryto rzeczywistą niezgodność na żywo w `CLOUDFLARE-04` -> `FAIL`:** bezpieczne zapytania HTTP `HEAD`/`GET` do `https://www.calcupdf.com/` oraz `https://www.calcupdf.com/kalkulator-plytek?test=1` zwróciły **`HTTP/2 200`** zamiast stałego przekierowania **`301`** na `https://calcupdf.com/*` (mimo że tag `<link rel="canonical">` wskazuje już poprawnie na domenę apex). Wymaga to dodania reguły Cloudflare Redirect Rule przez właściciela.
3. **Potwierdzono uczciwe statusy pozostałych bramek zewnętrznych:** `FIREBASE-02` (`BLOCKED` - brak Java 21+), `WORKERD-01` (`BLOCKED` - `SIGILL` w `workerd` na CPU kontenera), `CLOUDFLARE-02` (`BLOCKED` - brak autoryzacji `wrangler whoami`), `WEBGL-01` (`NOT RUN` - brak testowej sesji Firebase Auth), `FIREBASE-01`, `CLOUDFLARE-01`, `CLOUDFLARE-03`, `DEPENDENCY-01`, `GSC-01` (`OWNER ACTION`) oraz `LEGAL-01` (`LEGAL REVIEW`).
4. **Drobna korekta dokumentacji zgodna z §1:** zaktualizowano starszy plik `docs/SECURITY-PRODUCTION-CHECKLIST.md`, poprawiając wymaganie `Java 17+` na faktycznie wymagane `Java 21+` oraz doprecyzowując zależność akcji `Log` w WAF Rate Limiting od planu Cloudflare Enterprise.

---

## B. Stan środowiska

Zweryfikowany stan kontenera `/app/applet` w dniu `2026-12-24`:

| Element | Rzeczywisty wynik weryfikacji |
| --- | --- |
| Repozytorium Git | **Brak katalogu `.git`** (`NO_GIT`) - odnotowano zgodnie z §2 |
| Zgodność ze stanem PHASE 17 | Tak - `firestore.rules`, `wrangler.jsonc`, `custom-worker.ts`, `open-next.config.ts`, `cloudflare-email-worker/email-to-telegram.js`, `scripts/test-firestore-rules.mjs`, `scripts/test-telegram-do-miniflare.mjs` niezmienione |
| Node.js / Bun / npm | `v22.24.0` / `1.4.5` / `10.9.9` |
| Firebase CLI | Zainstalowane: `15.39.0` (`/usr/local/bin/firebase`) |
| Pliki Firebase w repozytorium | Obecny: `firestore.rules`; brak: `firebase.rules`, `firebase.json` |
| Java 21+ | **Brak (`JAVA_NOT_FOUND`)** -> Firestore Emulator `BLOCKED` |
| CPU (kontener) | `model name: unknown`, flagi: `fma sse4_2 avx bmi1 avx2 bmi2` |
| Miniflare / Workerd | `miniflare 5.20261217.1` / `workerd 1.20261217.1` -> `SIGILL` przy starcie `workerd` |
| Wrangler / Cloudflare Auth | `wrangler 4.177.0`; `wrangler whoami` -> **niezalogowany** (`You are not authenticated`) |
| Playwright / Przeglądarka | `playwright-cli 0.1.22` + `/ms-playwright/chrome-headless-shell-linux64` (**sprawne** przeciwko `next start`) |
| Zależności / Lockfile | Nie reinstalowano; `bun.lock` i `node_modules` bez zmian |

---

## C. Firebase / Tally (`GATE FIREBASE-01`)

### Statyczna weryfikacja kodu i reguł
- **Pliki reguł:** istnieje wyłącznie `firestore.rules` (plik `firebase.rules` nie istnieje w repozytorium).
- **Placeholder `REPLACE_WITH_TALLY_WEBHOOK_UID`:** nadal obecny w `firestore.rules` (linie 14 i 19), `src/lib/tallyFirebaseAuth.ts` (linia 16), `src/lib/adminTestTallyHandler.ts` (linia 26) oraz `scripts/test-firestore-rules.mjs` (linie 80, 182, 195). Nie podstawiono fikcyjnej wartości ani UID administratora.
- **Mechanizm fail-closed w `firestore.rules`:**
  - `isTallyWebhook()` wymaga `tallyWebhookUid() != "REPLACE_WITH_TALLY_WEBHOOK_UID" && request.auth.uid == tallyWebhookUid()`. Dopóki placeholder nie zostanie podmieniony przez właściciela, każdy `create` na `tally_submissions` jest odrzucany (`403`).
  - `tally_submissions/{subId}`: `allow create` wyłącznie dla `isTallyWebhook() && isValidTallySubmission(subId)` (dokładnie 13 wymaganych i jedynych dozwolonych pól, `id == subId`, `status == "new"`, `source == "calcupdf-tally-webhook"`, `answers.size() <= 60`).
  - `allow read, update, delete` w `tally_submissions/{subId}`: wyłącznie `isAdmin()`.
  - **Izolacja między kolekcjami:** konto techniczne Tally jest jawnie wykluczone (`!isTallyWebhook()`) z `companies/{userId}` (nawet pod własnym UID), `private_configurators/{cfgId}`, `app_settings/{docId}` oraz `admin_audit_log/{logId}`. Domyślna reguła `/{document=**}` blokuje wszystko (`false`).
- **Walidacja po stronie serwera (`tallyWebhookHandler.ts`, `tallyFirebaseAuth.ts`, `adminTestTallyHandler.ts`):**
  - `TALLY_WEBHOOK_SECRET`: fail-closed `503` przy braku; wymagany nagłówek `tally-signature` (`401`); weryfikacja HMAC-SHA256 w czasie stałym na surowych bajtach ze strumienia (limit 256 KB, `413`).
  - `tallyFirebaseAuth.ts`: logowanie przez Firebase Auth REST (`accounts:signInWithPassword`) na dedykowanym koncie `TALLY_WEBHOOK_EMAIL`/`TALLY_WEBHOOK_PASSWORD` (bez Service Account omijającego reguły!), obowiązkowa weryfikacja `data.localId === TALLY_WEBHOOK_UID` przy logowaniu i odświeżaniu tokenu (`503 AUTH_UID_MISMATCH`), odrzucenie placeholdera `REPLACE_WITH_TALLY_WEBHOOK_UID`.
  - Brak dostępu konta technicznego do roli admina (`isAdmin()` wymaga `!isTallyWebhook()` oraz konkretnego zweryfikowanego e-maila administratora; serwerowe `/api/admin/*` sprawdza oddzielne `ADMIN_UIDS`/`ADMIN_EMAILS`).

### Instrukcja dla właściciela (zamknięcie `FIREBASE-01`)
1. W **Firebase Console -> Authentication -> Users** utwórz dedykowane konto techniczne (np. e-mail/hasło przeznaczone wyłącznie dla webhooka Tally, z silnym losowym hasłem min. 24 znaków).
2. Skopiuj wygenerowany **User UID** tego konta z Firebase Console.
3. W lokalnym pliku `firestore.rules` (linia 14) zastąp `"REPLACE_WITH_TALLY_WEBHOOK_UID"` rzeczywistym UID konta technicznego (NIE zmieniaj warunku zabezpieczającego w linii 19).
4. W konfiguracji Cloudflare Worker `calkupdf` ustaw spójne sekrety: `TALLY_WEBHOOK_EMAIL`, `TALLY_WEBHOOK_PASSWORD`, `TALLY_WEBHOOK_UID` (identyczny UID jak w `firestore.rules`).
5. W panelu Tally.so i w Cloudflare Workerze ustaw ten sam silny sekret `TALLY_WEBHOOK_SECRET` (min. 32 losowe znaki).
6. Potwierdź, że UID oraz adres e-mail konta technicznego **NIE** występują w `ADMIN_UIDS`, `ADMIN_EMAILS`, `firestore.rules` (`isAdmin()`) ani na listach `allowedEmails` w `private_configurators`.
7. Na maszynie z Java 21+ uruchom testy Emulatora (`GATE FIREBASE-02`) przed jakimkolwiek ręcznym `firebase deploy --only firestore:rules`.

---

## D. Firestore Emulator (`GATE FIREBASE-02`)

- **Dostępność środowiska:** Firebase CLI `15.39.0` dostępne, skrypt `scripts/test-firestore-rules.mjs` obecny (18 scenariuszy: `0` do `17`), **brak Java 21+ (`JAVA_NOT_FOUND`)**.
- **Status bramki:** **`BLOCKED`** (nie uruchomiono emulatora runtime).
- **Komenda uruchomienia w CI (GitHub Actions `ubuntu-latest` z `actions/setup-java@v4`, `java-version: '21'`) lub lokalnie:**
  ```bash
  npx firebase emulators:exec --only firestore --project calcupdf-rules-test "node scripts/test-firestore-rules.mjs"
  ```
  *(Uwaga: przy ręcznym `firebase deploy --only firestore:rules` wymagany jest także lokalny plik `firebase.json` wskazujący `"firestore": { "rules": "firestore.rules" }` oraz aktywny projekt `firebase use <PROJECT_ID>`.)*

### Rejestr wszystkich 18 scenariuszy w `scripts/test-firestore-rules.mjs`

| Nr | Co sprawdza scenariusz | Oczekiwany wynik | Rzeczywisty wynik | Status |
| --- | --- | --- | --- | --- |
| 0 | Niezmieniony placeholder `REPLACE_WITH_TALLY_WEBHOOK_UID` (spoof UID i konto Tally) | DENY (`403`) - fail-closed | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 1 | Anonimowy `create` w `tally_submissions` | DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 2 | Anonimowy `read` w `tally_submissions` | DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 3 | Anonimowy `update` i `delete` w `tally_submissions` | DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 4 | Zwykły zalogowany użytkownik `create` w `tally_submissions` | DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 5 | Zwykły zalogowany użytkownik `read`/`update`/`delete` w `tally_submissions` | DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 6 | Konto techniczne Tally `create` poprawnego dokumentu (13 pól, `status=new`, `source=calcupdf-tally-webhook`) | ALLOW (`2xx`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 7 | Konto techniczne Tally `create` nieprawidłowych dokumentów (dodatkowe pole, zły `status`, złe `source`, niezgodne `id != subId`, `>60` odpowiedzi `answers`) | DENY (`403`) dla wszystkich 5 przypadków | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 8 | Konto techniczne Tally `read`/`update`/`delete` w `tally_submissions` | DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 9 | Konto techniczne Tally dostęp do innych kolekcji (`companies/{user}`, `companies/{ownUid}`, `private_configurators`, `app_settings`, `admin_audit_log`) | DENY (`403`) dla wszystkich | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 10 | Administrator `read` w `tally_submissions` | ALLOW (`2xx`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 11 | Administrator `update` (`status`) w `tally_submissions` | ALLOW (`2xx`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 12 | Administrator `delete` w `tally_submissions` | ALLOW (`2xx`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 13 | Zwykły użytkownik `read`/`write` własnego `companies/{uid}` | ALLOW (`2xx`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 14 | Zwykły użytkownik `read`/`write` cudzego `companies/{otherUid}` | DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 15 | `private_configurators`: uprawniony e-mail `read` vs nieuprawniony e-mail | ALLOW (`2xx`) / DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 16 | `app_settings`: anonimowy i zwykły użytkownik `read`, zwykły użytkownik `write` | ALLOW (`2xx`) / DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |
| 17 | `admin_audit_log`: Admin `read`, zwykły użytkownik i anonimowy `read` | ALLOW (`2xx`) / DENY (`403`) | Nie uruchomiono (brak Java 21+) | **BLOCKED** |

---

## E. Cloudflare Workers (`GATE CLOUDFLARE-01`)

Przeprowadzono pełne porównanie plików konfiguracyjnych (`wrangler.jsonc`, `custom-worker.ts`, `open-next.config.ts`) z rzeczywistym kodem aplikacji (`src/` + `cloudflare-email-worker/email-to-telegram.js`).

### Kluczowe ustalenia konfiguracyjne
- **Główny Worker (`calkupdf`, `wrangler.jsonc`):**
  - `main: "custom-worker.ts"` (deleguje `fetch` do `./.open-next/worker.js` oraz re-eksportuje `DOQueueHandler`, `DOShardedTagCache`, `BucketCachePurge`, `TelegramIdempotencyDO`).
  - `compatibility_date: "2026-04-01"`, `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`.
  - `assets`: `{ directory: ".open-next/assets", binding: "ASSETS" }`.
  - `services`: `WORKER_SELF_REFERENCE -> calkupdf`.
  - `durable_objects`: `TELEGRAM_IDEMPOTENCY -> TelegramIdempotencyDO` z migracją SQLite `tag: "v1-telegram-idempotency-sqlite"`, `new_sqlite_classes: ["TelegramIdempotencyDO"]`.
  - `routes`: `calcupdf.com` (`custom_domain: true`) oraz `www.calcupdf.com` (`custom_domain: true`).
  - `vars`: `NEXT_PUBLIC_SITE_URL: "https://calcupdf.com"`.
  - `open-next.config.ts`: `defineCloudflareConfig()`.
- **Email Worker (`cloudflare-email-worker/email-to-telegram.js`):**
  - W katalogu `cloudflare-email-worker/` **nie ma pliku `wrangler.toml` / `wrangler.jsonc`** - Worker zarządzany jest ręcznie w Cloudflare Dashboard (Email Routing -> Email Workers).
  - Rzeczywisty kod (`processIncomingEmail`) używa: `env.TELEGRAM_BOT_TOKEN` (wymagany), `env.TELEGRAM_CHAT_ID` (wymagany), `env.CONTACT_TO_EMAIL` (opcjonalny, domyślnie `kontakt@calcupdf.com`). Przy braku lub złym formacie tokenu/chat ID bezpiecznie pomija wysyłkę (`telegram_not_configured`).

### Tabela weryfikacji Workerów (porównanie z rzeczywistym kodem)

| Worker | Binding / zmienna | Wymagana | Obecna konfiguracja | Status |
| --- | --- | --- | --- | --- |
| `calkupdf` | `ASSETS` (`.open-next/assets`) | Tak | Zdefiniowany w `wrangler.jsonc` | Statycznie OK |
| `calkupdf` | `WORKER_SELF_REFERENCE` (`calkupdf`) | Tak | Zdefiniowany w `wrangler.jsonc` | Statycznie OK |
| `calkupdf` | `TELEGRAM_IDEMPOTENCY` (`TelegramIdempotencyDO` + SQLite migration `v1-telegram-idempotency-sqlite`) | Tak (dla Telegram webhook) | Zdefiniowany w `wrangler.jsonc` i `custom-worker.ts` | Statycznie OK (runtime `WORKERD-01` BLOCKED) |
| `calkupdf` | `NEXT_PUBLIC_SITE_URL` | Zalecana | `wrangler.jsonc` `vars` (`https://calcupdf.com`) | Statycznie OK |
| `calkupdf` | Sekrety serwerowe (sekcja F: 15+ zmiennych) | Tak (wg modułów) | Brak w `wrangler.jsonc` (poprawnie - zarządzane jako Cloudflare Secrets); brak dostępu do `wrangler secret list` | **BLOCKED / OWNER ACTION** |
| `calkupdf` | `routes` (`calcupdf.com`, `www.calcupdf.com`) | Tak | Obie domeny jako `custom_domain: true`; brak aktywnego przekierowania `www -> apex` | **FAIL (`CLOUDFLARE-04`)** |
| `email-to-telegram` | `TELEGRAM_BOT_TOKEN` | Tak | Brak lokalnego `wrangler.toml`; wymaga weryfikacji w Cloudflare Email Workers Dashboard | **OWNER ACTION** |
| `email-to-telegram` | `TELEGRAM_CHAT_ID` | Tak | Brak lokalnego `wrangler.toml`; wymaga weryfikacji w Cloudflare Email Workers Dashboard | **OWNER ACTION** |
| `email-to-telegram` | `CONTACT_TO_EMAIL` | Opcjonalna (fallback `kontakt@calcupdf.com`) | Brak lokalnego `wrangler.toml`; wymaga weryfikacji w Cloudflare Email Workers Dashboard | **OWNER ACTION** |

---

## F. Secrets inventory bez wartości (`GATE CLOUDFLARE-02`)

- **Próba bezpiecznego odczytu konta Cloudflare:** `wrangler whoami` zwróciło `You are not authenticated. Please run wrangler login.` -> **brak uprawnień do odczytu listy sekretów na żywo -> status bramki: `BLOCKED`**.
- **Pełna lista 29 zmiennych i bindingów wykrytych bezpośrednio w rzeczywistym kodzie (`src/`, `cloudflare-email-worker/`, `custom-worker.ts`):**

| Nazwa zmiennej / bindingu | Worker | Rzeczywiste pliki w kodzie | Wymagany format / uwagi | Zachowanie przy braku | Status na koncie prod |
| --- | --- | --- | --- | --- | --- |
| `ADMIN_UIDS` | `calkupdf` | `src/lib/adminAuth.ts` | Lista UID po przecinku (bez `NEXT_PUBLIC_`) | Fail-closed `503` (jeśli brak też `ADMIN_EMAILS`) | **BLOCKED** |
| `ADMIN_EMAILS` | `calkupdf` | `src/lib/adminAuth.ts` | Lista e-maili po przecinku (bez `NEXT_PUBLIC_`) | Fail-closed `503` (jeśli brak też `ADMIN_UIDS`) | **BLOCKED** |
| `TALLY_WEBHOOK_SECRET` | `calkupdf` | `tallyWebhookHandler.ts`, `adminTestTallyHandler.ts` | Silny sekret HMAC (min. 16 znaków, zalecane 32+) | Fail-closed `503` na `/api/tally-webhook` | **BLOCKED** |
| `TALLY_WEBHOOK_UID` | `calkupdf` | `tallyFirebaseAuth.ts`, `adminTestTallyHandler.ts` | UID konta technicznego Firebase (nie placeholder, `^[A-Za-z0-9_-]{6,128}$`) | Fail-closed `503 AUTH_CONFIG_MISSING` | **BLOCKED** |
| `TALLY_WEBHOOK_EMAIL` | `calkupdf` | `tallyFirebaseAuth.ts`, `adminTestTallyHandler.ts` | Poprawny adres e-mail konta technicznego | Fail-closed `503 AUTH_CONFIG_MISSING` | **BLOCKED** |
| `TALLY_WEBHOOK_PASSWORD` | `calkupdf` | `tallyFirebaseAuth.ts`, `adminTestTallyHandler.ts` | Hasło min. 8 znaków (zalecane 24+) | Fail-closed `503 AUTH_CONFIG_MISSING` | **BLOCKED** |
| `TELEGRAM_WEBHOOK_SECRET` | `calkupdf` | `telegramWebhookHandler.ts`, `adminTestAiKeyHandler.ts` | 1-256 znaków `[A-Za-z0-9_-]` (zgodny z `setWebhook`) | Fail-closed `503` na `/api/telegram-webhook` | **BLOCKED** |
| `TELEGRAM_BOT_TOKEN` | `calkupdf` + `email-to-telegram` | `api/contact`, `telegramWebhookHandler.ts`, `adminTestAiKeyHandler.ts`, `email-to-telegram.js` | `^\d{6,16}:[A-Za-z0-9_-]{30,64}$` | Kanał Telegram nieaktywny / `503` w webhooku | **BLOCKED** |
| `TELEGRAM_CHAT_ID` | `calkupdf` + `email-to-telegram` | `api/contact`, `telegramWebhookHandler.ts`, `adminTestAiKeyHandler.ts`, `email-to-telegram.js` | `^-?\d{4,20}$` | Kanał Telegram nieaktywny / `503` w webhooku | **BLOCKED** |
| `TELEGRAM_ALLOWED_USER_IDS` | `calkupdf` | `telegramWebhookHandler.ts` | Lista numerycznych user ID po przecinku (obowiązkowa w grupie) | W czacie prywatnym wymaga `senderId === TELEGRAM_CHAT_ID` | **BLOCKED** |
| `RESEND_API_KEY` | `calkupdf` | `api/contact`, `telegramWebhookHandler.ts`, `adminTestAiKeyHandler.ts` | Klucz API Resend (`re_...`) | Wysyłka e-mail wyłączona (`503` w `/api/contact` bez Telegrama) | **BLOCKED** |
| `CONTACT_TO_EMAIL` | `calkupdf` + `email-to-telegram` | `api/contact`, `email-to-telegram.js` | Poprawny adres docelowy | Fallback `kontakt@calcupdf.com` | **BLOCKED** |
| `CONTACT_FROM_EMAIL` | `calkupdf` | `api/contact`, `telegramWebhookHandler.ts` | **Czysty, zweryfikowany adres e-mail** (np. `kontakt@calcupdf.com`, **bez nazwy wyświetlanej** `Nazwa <...>` - `isValidEmail()` odrzuca nawiasy kątowe!) | W `NODE_ENV=production` fail-closed: blokuje wysyłkę Resend | **BLOCKED** |
| `GEMINI_API_KEY` | `calkupdf` | `api/ai`, `adminTestAiKeyHandler.ts`, `telegramWebhookHandler.ts` | Klucz Google Gemini API | Fallback na Groq lub błąd konfiguracji `/api/ai` | **BLOCKED** |
| `GROQ_API_KEY` | `calkupdf` | `api/ai`, `adminTestAiKeyHandler.ts`, `telegramWebhookHandler.ts` | Klucz Groq API | Fallback na Gemini lub błąd konfiguracji `/api/ai` | **BLOCKED** |
| `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY` | `calkupdf` | `adminTestAiKeyHandler.ts` | Opcjonalne (panel diagnostyczny `/admin`) | Status `configured: false` | **BLOCKED** (opcjonalne) |
| `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID` | `calkupdf` | `adminAuth.ts`, `tallyFirebaseAuth.ts` | Opcjonalny override serwerowy | Fallback do `NEXT_PUBLIC_FIREBASE_*` | **BLOCKED** (opcjonalne) |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` | `calkupdf` (build/client) | `firebase.ts`, `adminAuth.ts`, `tallyFirebaseAuth.ts`, `adminTestTallyHandler.ts` | Publiczne parametry projektu Firebase | Brak kont Google / `/admin` i Tally nie zadziałają | **BLOCKED** |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ADSENSE_CLIENT`, `NODE_ENV` | `calkupdf` | `siteConfig.ts`, `layout.tsx`, `api/contact` | Publiczne / runtime | Fallback `https://calcupdf.com` / domyślny publisher ID / `production` | `NEXT_PUBLIC_SITE_URL` w `wrangler.jsonc` |
| `TELEGRAM_IDEMPOTENCY` | `calkupdf` | `telegramIdempotencyAdapter.ts` | Binding Durable Object (`TelegramIdempotencyDO`) | Fail-closed dla operacji wysyłki e-mail w webhooku Telegrama | Zdefiniowany w `wrangler.jsonc` |

**Komenda dla właściciela (bez ujawniania wartości):**
```bash
npx wrangler whoami
npx wrangler secret list --name calkupdf
```

---

## G. Cloudflare WAF (`GATE CLOUDFLARE-03`)

- **Dostęp do planu Cloudflare:** brak uwierzytelnienia w kontenerze -> określenie planu (Free / Pro / Business / Enterprise) i konfiguracja 5 reguł pozostają po stronie właściciela (**`OWNER ACTION`**). Reguł nie aktywowano ani nie zapisano.
- **Krytyczne ograniczenia planów Cloudflare:**
  - Akcja **`Log`** w WAF Rate Limiting jest dostępna **wyłącznie w planie Enterprise**.
  - Na planach **Free / Pro / Business** należy użyć akcji **`Block` (HTTP 429)** z wyższym (np. 2x) konserwatywnym progiem na pierwsze 48-72h i monitorować **Security -> Events**, zanim progi zostaną zawężone do docelowych.
  - **Bezwzględny zakaz `JS Challenge` i `Managed Challenge`** na wszystkich 5 trasach (zwracają HTML wyzwania zamiast JSON, co psuje `fetch()` w aplikacji oraz powoduje błędy/retry webhooków Tally i Telegram).
  - Na planie Free limit wynosi 1 regułę Rate Limiting - jeśli konto działa na planie Free, właściciel musi wybrać albo priorytetową regułę łączoną `(http.request.uri.path eq "/api/ai" or http.request.uri.path eq "/api/contact") and http.request.method eq "POST"`, albo plan Pro/Business z 5 osobnymi regułami.

| Endpoint | Expression (Cloudflare WAF) | Metoda | Charakter ruchu | Identyfikacja klienta | Proponowany próg | Okres | Czas blokady | Ryzyko NAT | Wpływ na webhook retries | Plan walidacji |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/api/ai` | `(http.request.uri.path eq "/api/ai" and http.request.method eq "POST")` | POST | Interaktywny czat JSON (Lisek AI) | IP (`cf.connecting_ip`) | 20 req (start 40 req na Free/Pro) | 60 s | 60 s (`Block` 429) | Średnie (wspólny NAT/LTE w biurze -> w razie FP podnieść do 30/min) | Brak webhooka | Enterprise: `Log` 48-72h; Free/Pro: próg 2x + przegląd Security Events + test `fetch` po 429 |
| `/api/contact` | `(http.request.uri.path eq "/api/contact" and http.request.method eq "POST")` | POST | Formularz kontaktowy JSON | IP (`cf.connecting_ip`) | 10 req | 600 s | 600 s (`Block` 429) | Niskie (rzadkie wysyłki); przy spamie rozważyć Turnstile w UI | Brak webhooka | 1 testowa wysyłka + sprawdzenie czy UI poprawnie obsługuje komunikat 429 |
| `/api/admin/*` | `(starts_with(http.request.uri.path, "/api/admin/"))` | GET, POST | Diagnostyka panelu admina (JWT RS256) | IP (`cf.connecting_ip`) | 20 req | 300 s | 300 s (`Block` 429) | Minimalne (ruch administratora) | Brak webhooka | Otwarcie `/admin`, sprawdzenie statusu i 1 test diagnostyczny bez trafienia w regułę |
| `/api/tally-webhook` | `(http.request.uri.path eq "/api/tally-webhook" and http.request.method eq "POST")` | POST | Serwer-serwer webhook z Tally BV | IP (`cf.connecting_ip`) | 60 req | 60 s | 60 s (`Block` 429) | Brak NAT użytkowników (IP Tally); **wyłączyć Bot Fight / JS Challenge** | Tally ponawia po 429/5xx; próg 60/min toleruje bursty; duplikaty obsługuje 409 | 1 syntetyczny submit Tally + weryfikacja HTTP 200 i braku blokad w Security Events |
| `/api/telegram-webhook` | `(http.request.uri.path eq "/api/telegram-webhook" and http.request.method eq "POST")` | POST | Serwer-serwer webhook Telegram Bot API | IP (`cf.connecting_ip`) | 120 req | 60 s | 60 s (`Block` 429) | Brak NAT użytkowników (IP Telegram); **wyłączyć Bot Fight / JS Challenge** | Telegram wysyła retry bursty przy opóźnieniach; próg 120/min + SQLite DO chroni przed duplikatami | Komenda `/status` w bocie Telegram + kontrola HTTP 200 i brak blokad WAF |

---

## H. Redirect `www` (`GATE CLOUDFLARE-04`)

Wykonano bezpieczne, wyłącznie odczytowe testy HTTP przeciwko publicznym domenom:

| Testowane URL | Rzeczywisty status HTTP | Nagłówek `Location` | Nagłówek `<link rel="canonical">` | Ocena |
| --- | --- | --- | --- | --- |
| `https://www.calcupdf.com/` | **`HTTP/2 200`** (`server: cloudflare`, `cf-ray: a6ef7147c8a537e5-CDG`) | Brak | n/d (`HEAD`) | **NIEZGODNE** (brak `301` na apex) |
| `https://www.calcupdf.com/kalkulator-plytek?test=1` | **`HTTP/2 200`** (`server: cloudflare`, `cf-ray: a6ef70c288da0498-CDG`) | Brak | `https://calcupdf.com/kalkulator-plytek` | **NIEZGODNE** (duplikacja `www`/apex bez `301`, brak pętli) |
| `https://calcupdf.com/` | **`HTTP/2 200`** (`server: cloudflare`) | Brak | `https://calcupdf.com` | OK |

- **Status bramki `CLOUDFLARE-04`:** **`FAIL`** (rzeczywisty brak stałego przekierowania `301` z `www.calcupdf.com` na `calcupdf.com`).
- **Wymagane działanie właściciela w Cloudflare Dashboard (Rules -> Redirect Rules -> Single Redirect):**
  - **When incoming requests match (Custom filter expression):** `(http.host eq "www.calcupdf.com")`
  - **Type:** Dynamic
  - **Expression:** `concat("https://calcupdf.com", http.request.uri.path)`
  - **Status code:** `301`
  - **Preserve query string:** **ON (zaznaczone)**
- **Weryfikacja po konfiguracji (oczekiwany pojedynczy skok `301`, bez pętli):**
  ```bash
  curl -sSI "https://www.calcupdf.com/kalkulator-plytek?test=1" | grep -iE '^(http/|location:)'
  # Oczekiwane:
  # HTTP/2 301
  # location: https://calcupdf.com/kalkulator-plytek?test=1
  ```

---

## I. Workerd / Durable Objects (`GATE WORKERD-01`)

- **Środowisko:** `workerd 1.20261217.1`, `miniflare 5.20261217.1`, CPU kontenera: `model name: unknown`, flagi `fma sse4_2 avx bmi1 avx2 bmi2`.
- **Statyczna weryfikacja `TelegramIdempotencyDO.ts` i `wrangler.jsonc`:**
  - Brak publicznego endpointu HTTP (`fetch()` zawsze zwraca `404`).
  - Transakcje SQLite (`ctx.storage.transactionSync`) bez zewnętrznych wywołań sieciowych w środku DO.
  - Migracja SQLite poprawnie zadeklarowana (`v1-telegram-idempotency-sqlite`, `new_sqlite_classes: ["TelegramIdempotencyDO"]`).
- **Jednorazowa próba uruchomienia testu runtime (`node scripts/test-telegram-do-miniflare.mjs`):**
  - Zakończona natychmiast błędem: `*** Received signal #4: Illegal instruction` -> `MiniflareCoreError [ERR_RUNTIME_FAILURE]: The Workers runtime failed to start` (exit code `1`).
  - Zgodnie z §9 próbę przerwano bez restartów, bez instalacji binarek i bez modyfikacji logiki DO.
- **Status bramki `WORKERD-01`:** **`BLOCKED`**.
- **Instrukcja uruchomienia w CI (GitHub Actions `ubuntu-latest` / macOS Apple Silicon / standardowy host x86_64):**
  ```bash
  bun install --frozen-lockfile
  node scripts/test-telegram-do-miniflare.mjs
  ```
  Oczekiwany wynik: wszystkie 8 etapów `PASS 1`..`PASS 8` oraz komunikat `ALL REAL CLOUDFLARE WORKERD SQLITE DURABLE OBJECT TESTS PASSED`.

---

## J. Playwright E2E (`GATE PLAYWRIGHT-01`)

- **Środowisko:** `playwright-cli 0.1.22` + preinstalowany `/ms-playwright/chrome-headless-shell-linux64` uruchomione przeciwko produkcyjnemu `NODE_ENV=production ./node_modules/.bin/next start -p 3001 -H 127.0.0.1` (bez instalacji dodatkowych przeglądarek, bez użycia `next dev`, ze ścisłym sprzątaniem sesji `trap cleanup EXIT`).
- **Status bramki `PLAYWRIGHT-01`:** **`PASS`** (rzeczywiście wykonane testy runtime E2E).

### 1. Macierz responsywności i stabilności (10 tras × 5 viewportów = 50 kontroli)
- **Trasy (10):** `/`, `/generator-faktur`, `/generator-ofert`, `/generator-cmr`, `/protokol-odbioru`, `/kalkulator-wynagrodzen`, `/kalkulator-plytek`, `/ustawienia-firmy`, `/blog`, `/kontakt`.
- **Viewporty (5):** `1440x900`, `1024x768`, `768x1024`, `390x844`, `360x740`.
- **Wynik rzeczywisty:** **`50/50 PASS`**, `loadFails: []`, `overflowFails: []` (`scrollWidth <= innerWidth + 1`), `pageErrors: []`, `consoleErrors: []` (po wykluczeniu celowo blokowanych zapytań zewnętrznych AdSense przez `route.abort()`).

### 2. Interaktywne scenariusze UX, nawigacja, modale i formularze syntetyczne
- **Pierwsza wizyta / RODO Consent Banner:** widoczny (`shown: true`), zamknięty czysto wyborem niezbędnych cookies (`dismissed: true`).
- **Modal wyszukiwarki (`GlobalSearchModal`):** otwarty (`opened: true`), zamknięty klawiszem `Escape` (`closedEsc: true`), **fokus przywrócony na przycisk `"Szukaj narzędzia"`**.
- **Modal ustawień cookies:** otwarty ze stopki (`opened: true`), zamknięty klawiszem `Escape` (`closedEsc: true`), **fokus przywrócony na przycisk `"Ustawienia Cookies"`**.
- **Nawigacja:** kliknięcie linku `Blog` na `/` poprawnie przeniosło na `/blog` (`ok: true`).
- **Dane syntetyczne w generatorach i kalkulatorach (zero realnych wysyłek, zero realnych kont):**
  - `/generator-faktur`: 16 widocznych pól tekstowych, wpisano `FV/SYNTH/2026/001`, aktywna ochrona niezapisanych zmian (`beforeunload`).
  - `/generator-ofert`: 32 widoczne pola tekstowe, wpisano `OF/SYNTH/2026/001`.
  - `/generator-cmr`: 28 widocznych pól formularza.
  - `/protokol-odbioru`: 17 widocznych pól formularza.
  - `/kalkulator-wynagrodzen`: zmiana wynagrodzenia brutto na `12000` zaktualizowała wyliczenia w DOM (`updated: true`).
  - `/kalkulator-plytek`: zmiana wymiaru na `8` zaktualizowała wyniki w DOM (`updated: true`).
  - `/kontakt`: widoczny formularz, wpisano syntetyczny adres `test.syntetyczny@example.com` (zablokowany `/api/contact`, brak wysyłki zewnętrznej).
  - `/ustawienia-firmy`: 56 widocznych kontrolek.
- **Błędy runtime:** `pageErrors: []`, `consoleErrors: []`.

---

## K. WebGL / Firebase Auth (`GATE WEBGL-01`)

- **Sprawdzenie bez obchodzenia zabezpieczeń:** otwarto `/konfiguratory` bez sesji Firebase Auth - potwierdzono egzekwowanie bramki dostępu (`canvas: 0`, obecny komunikat wymogu logowania Google / zamkniętego dostępu, `0` błędów runtime).
- **Brak zatwierdzonej testowej sesji Firebase Auth** -> zgodnie z §11 nie obchodzono autoryzacji ani nie tworzono konta.
- **Status bramki `WEBGL-01`:** **`NOT RUN`**.
- **Do weryfikacji przez właściciela po zalogowaniu na uprawnione konto testowe:** autoryzacja, ładowanie sceny 3D, ruch kamery (mysz + touch), `prefers-reduced-motion: reduce`, brak błędów WebGL/console.

---

## L. Dokumenty prawne (`GATE LEGAL-01`)

Dokumentów prawnych nie modyfikowano automatycznie. Zweryfikowano treść `/polityka-prywatnosci` i `/regulamin` względem aktywnego kodu aplikacji:

| # | Zagadnienie prawne | Stan obecny w dokumentach | Status oceny |
| --- | --- | --- | --- |
| 1 | Identyfikacja administratora danych (§1) | Wskazana „osoba prywatna (projekt niekomercyjny / niezarejestrowana działalność, brak NIP i wpisu do CEIDG/KRS)”, dane udostępniane na wniosek | **wymaga decyzji właściciela** oraz **wymaga opinii prawnej** |
| 2 | Status działalności i zgodność z AdSense | Serwis jednocześnie opisuje się jako „projekt niekomercyjny” i ma włączony tag Google AdSense (`NEXT_PUBLIC_ADSENSE_CLIENT`) | **wymaga opinii prawnej** (oraz podatkowej) |
| 3 | Dane kontaktowe i adres do doręczeń (RODO art. 13 ust. 1 lit. a, UŚUDE art. 5, DSA art. 11-12) | Podano adres e-mail `kontakt@calcupdf.com`, brak jawnego imienia/nazwiska lub nazwy firmy i adresu fizycznego | **wymaga decyzji właściciela** oraz **wymaga opinii prawnej** |
| 4 | Umowa powierzenia DPA (art. 28 RODO) dla klientów B2B | Polityka i Regulamin wymagają zawarcia DPA przez `kontakt@calcupdf.com` dla firm korzystających z konfiguratorów B2B/Tally | **wymaga decyzji właściciela** (przygotowanie wzoru DPA przed onboardingiem B2B) |
| 5 | Transfer danych poza EOG przez opcjonalny kanał Telegram | Telegram został dodany do tabeli podprocesorów (PL/EN) jako opcjonalny kanał powiadomień dla `/kontakt` z lokalizacją poza EOG | **wymaga opinii prawnej** (ocena podstawy z rozdziału V RODO lub wyłączenie przekazywania treści formularza na Telegram) |
| 6 | Zgodność faktycznie włączonych usług z opisem w Polityce Prywatności | Local-First, wycofany `/api/pdf` (`410`), MF/NBP, Firebase `eur3`, Tally BV, Google Gemini/Groq (EU AI Act art. 50), Google Consent Mode v2 + GPC, Resend, Telegram są spójnie opisane względem kodu | **potwierdzony** (technicznie spójny z kodem; wymaga weryfikacji po konfiguracji sekretów na produkcji) |

- **Status bramki `LEGAL-01`:** **`LEGAL REVIEW`**.

---

## M. Terser (`GATE DEPENDENCY-01`)

- **Świeży wynik `bun audit` (PHASE 17.1):** `1 vulnerability (1 moderate)`, `0` critical, `0` high, `0` low.
- **Szczegóły podatności:**
  - Pakiet: `terser@5.46.0`
  - Doradztwo: `GHSA-6jpm-p5cq-9q44` (`>=5.0.0 <5.51.3`) - wyciek `sourcesContent` w sourcemapach wejściowych.
  - Łańcuch zależności: `@opennextjs/cloudflare@^1.21.2 -> @opennextjs/aws -> @node-minify/terser -> terser@5.46.0`.
  - Dostępna poprawiona wersja na npm: **`terser@5.51.4`** (`>=5.51.3`).
- **Weryfikacja artefaktu produkcyjnego:** `find .next/static -name "*.map" | wc -l` = **`0`** (brak sourcemapów klienta w artefakcie).
- **Decyzja pod Release Freeze:** nie wykonano `bun audit fix` ani zmian wersji Next.js/OpenNext. W osobnej fazie zależności (po wdrożeniu lub w CI z działającym `workerd`) można zastosować minimalny override w `package.json`:
  ```json
  "overrides": {
    "terser": "^5.51.4"
  }
  ```
  i zweryfikować pełnym `npm run build:cf` + `node scripts/test-telegram-do-miniflare.mjs` + `npm test`.
- **Status bramki `DEPENDENCY-01`:** **`OWNER ACTION`** (ostrzeżenie `moderate` build-time udokumentowane, zerowy wpływ na bieżące `.next/static` bez sourcemapów).

---

## N. Google Search Console (`GATE GSC-01`)

- **Zgodność aktualnej polityki strony z raportem PHASE 17 (potwierdzona w kodzie i live buildzie):**
  - `/admin`, `/konfiguratory`, `/ustawienia-firmy`: `<meta name="robots" content="noindex, nofollow">` + `X-Robots-Tag: noindex, nofollow`, poza `sitemap.xml`.
  - `/api/*`: `X-Robots-Tag: noindex, nofollow`, `Disallow: /api/` w `/robots.txt`.
  - `/sitemap.xml`: dokładnie **58** publicznych URL-i (`HTTP 200`, `index, follow`, 8 wpisów `hreflang="x-default"`).
- **Brak dostępu do konta GSC:** zgodnie z §14 nie symulowano wyników Google.
- **Instrukcja eksportu i walidacji dla właściciela (po produkcyjnym wdrożeniu):**
  1. W **Google Search Console -> Sitemaps** prześlij ponownie `https://calcupdf.com/sitemap.xml`.
  2. W **Indexing -> Pages (Indeksowanie -> Strony)** otwórz i wyeksportuj CSV dla każdego z 3 raportów:
     - **Excluded by `noindex` tag** - potwierdź, że znajdują się tam wyłącznie `/admin`, `/konfiguratory`, `/ustawienia-firmy` (lub stare usunięte ścieżki).
     - **Not found (404)** - sprawdź dokładny 1 zgłoszony URL; dodaj regułę `301` tylko wtedy, gdy ma prawdziwy historyczny odpowiednik w serwisie.
     - **Crawled - currently not indexed** - zweryfikuj listę URL-i pod kątem linkowania wewnętrznego i duplikacji `www`/apex (po wdrożeniu `CLOUDFLARE-04` problem `www` zniknie).
  3. Dla potwierdzonych poprawek kliknij **Validate Fix** w GSC.
- **Status bramki `GSC-01`:** **`OWNER ACTION`**.

---

## O. Final gate matrix

### Centralny rejestr bramek wydania

| Gate ID | Obszar | Kryterium | Status | Dowód | Odpowiedzialność |
| --- | --- | --- | --- | --- | --- |
| `FIREBASE-01` | Tally Technical Identity | Dedykowane konto Firebase, podmiana `REPLACE_WITH_TALLY_WEBHOOK_UID`, izolacja od admina | **OWNER ACTION** | Statyczny audyt `firestore.rules`, `tallyWebhookHandler.ts`, `tallyFirebaseAuth.ts`: fail-closed działa, placeholder nadal aktywny (brak UID od właściciela) | Właściciel |
| `FIREBASE-02` | Firestore Emulator | 18/18 scenariuszy `scripts/test-firestore-rules.mjs` PASS w emulatorze | **BLOCKED** | `firebase-tools 15.39.0` obecny, ale `java` `NOT_FOUND` (wymagana Java 21+) | Właściciel / CI |
| `CLOUDFLARE-01` | Worker Configuration | Zgodność `wrangler.jsonc`, `custom-worker.ts`, `open-next.config.ts` i Email Workera z kodem | **OWNER ACTION** | Główny Worker spójny statycznie; `cloudflare-email-worker/` bez `wrangler.toml`, brak autoryzacji Cloudflare do odczytu bindingów na żywo | Właściciel |
| `CLOUDFLARE-02` | Secrets Audit | Obecność i poprawny format wszystkich 29 zmiennych (m.in. czysty `CONTACT_FROM_EMAIL`) | **BLOCKED** | `wrangler whoami` -> niezalogowany; pełny spis nazw wyciągnięty z kodu bez wartości | Właściciel |
| `CLOUDFLARE-03` | WAF Rate Limiting | 5 reguł (`/api/ai`, `/api/contact`, `/api/admin/*`, `/api/tally-webhook`, `/api/telegram-webhook`) zgodnych z planem | **OWNER ACTION** | 5 finalnych specyfikacji reguł gotowych; brak dostępu do planu i Cloudflare Dashboard; nie aktywowano | Właściciel |
| `CLOUDFLARE-04` | WWW -> Apex Redirect | `301` z `https://www.calcupdf.com/*` na `https://calcupdf.com/*` z zachowaniem ścieżki i query string | **FAIL** | Live `curl -sSI https://www.calcupdf.com/kalkulator-plytek?test=1` zwróciło `HTTP/2 200` (brak `Location` / brak `301`, mimo canonical apex) | Właściciel |
| `WORKERD-01` | Durable Objects (SQLite) | Przejście 8/8 testów `scripts/test-telegram-do-miniflare.mjs` w `workerd` | **BLOCKED** | Jednorazowe uruchomienie zakończone `signal #4: Illegal instruction` (`MiniflareCoreError [ERR_RUNTIME_FAILURE]`) w `workerd 1.20261217.1` | Właściciel / CI |
| `PLAYWRIGHT-01` | Stabilne E2E (10 tras × 5 viewportów) | 50/50 kontroli bez overflow/błędów + modale, Escape, focus restoration, nawigacja, formularze | **PASS** | Rzeczywiste uruchomienie `playwright-cli 0.1.22` przeciwko `next start -p 3001`: 50/50 PASS, focus restoration PASS, syntetyczne formularze PASS, 0 `pageerror` | Zweryfikowane (QA) |
| `WEBGL-01` | Protected 3D Configurator | Scena 3D, kamera, mysz/touch, reduced motion za Firebase Auth | **NOT RUN** | Brak zatwierdzonej testowej sesji Firebase Auth; zweryfikowano jedynie blokadę dostępu (`canvas: 0`) bez obchodzenia Auth | Właściciel / QA z sesją testową |
| `LEGAL-01` | Formalne decyzje prawne | Rozstrzygnięcie 6 kwestii (§1 administrator vs AdSense, adres, DPA, Telegram) | **LEGAL REVIEW** | Przegląd `/polityka-prywatnosci` i `/regulamin`: spójne z kodem, ale 5 punktów wymaga decyzji właściciela i prawnika | Właściciel + Prawnik |
| `DEPENDENCY-01` | Terser (`GHSA-6jpm-p5cq-9q44`) | Ocena `bun audit`, sourcemapów i planu aktualizacji (`5.51.4`) | **OWNER ACTION** | `bun audit`: 1 `moderate` build-time (`terser@5.46.0`); `.next/static/*.map = 0`; dostępna wersja `5.51.4` (odłożone po Release Freeze) | Właściciel (kolejna faza zależności) |
| `GSC-01` | Google Search Console | Gotowość `noindex`/`sitemap.xml` (58 URL-i) + procedura eksportu po deployu | **OWNER ACTION** | Polityka strony spójna lokalnie; eksport i ponowne przesłanie `sitemap.xml` wymagają konta GSC właściciela po deployu | Właściciel (po deployu) |

### Wyraźne rozdzielenie kategorii weryfikacji

1. **Rzeczywiście wykonane testy runtime:**
   - `PLAYWRIGHT-01` (**PASS** - 50/50 viewport × trasa + testy interaktywne i formularze syntetyczne na `next start -p 3001`).
   - `CLOUDFLARE-04` (**FAIL** - rzeczywiste zapytania HTTP `HEAD`/`GET` do `www.calcupdf.com` i `calcupdf.com`).
   - `DEPENDENCY-01` (świeży `bun audit` + `npm view terser version` + zliczenie `.next/static/*.map = 0`).
   - `WORKERD-01` (jednorazowa próba uruchomienia `node scripts/test-telegram-do-miniflare.mjs` -> przerwane przez `SIGILL`).
2. **Testy i przeglądy statyczne (NIE oznaczone jako PASS dla bramek wymagających runtime):**
   - `firestore.rules`, `tallyWebhookHandler.ts`, `tallyFirebaseAuth.ts`, `adminTestTallyHandler.ts`, `wrangler.jsonc`, `custom-worker.ts`, `open-next.config.ts`, `TelegramIdempotencyDO.ts`, `cloudflare-email-worker/email-to-telegram.js`, ekstrakcja 29 zmiennych środowiskowych z kodu, przegląd `/polityka-prywatnosci` i `/regulamin`.
3. **Testy `BLOCKED` / `NOT RUN`:**
   - `FIREBASE-02` (`BLOCKED` - brak Java 21+).
   - `WORKERD-01` (`BLOCKED` - `SIGILL` w `workerd`).
   - `CLOUDFLARE-02` (`BLOCKED` - brak zalogowanej sesji `wrangler`).
   - `WEBGL-01` (`NOT RUN` - brak zatwierdzonej testowej sesji Firebase Auth).
4. **Zadania oczekujące na właściciela (`OWNER ACTION` / `FAIL` zewnętrzny):**
   - `CLOUDFLARE-04` (dodanie reguły `301` `www -> apex` w Cloudflare).
   - `FIREBASE-01` (konto techniczne Tally + podmiana UID w `firestore.rules`).
   - `CLOUDFLARE-01` i `CLOUDFLARE-02` (weryfikacja sekretów `calkupdf`, formatu `CONTACT_FROM_EMAIL` oraz bindingów Email Workera).
   - `CLOUDFLARE-03` (konfiguracja 5 reguł WAF dopasowanych do planu Cloudflare).
   - `DEPENDENCY-01` (opcjonalny override `terser@^5.51.4` w kolejnej fazie).
   - `GSC-01` (ponowne przesłanie `sitemap.xml` i eksport raportów po deployu).
5. **Kwestie prawne (`LEGAL REVIEW`):**
   - `LEGAL-01` (§1 administrator vs AdSense, adres do doręczeń, wzór DPA B2B, podstawa transferu Telegram).

---

## P. Działania właściciela (kolejność przed produkcyjnym wdrożeniem)

1. **Naprawić `CLOUDFLARE-04` (`FAIL`):** dodać w Cloudflare Redirect Rules regułę `301` dla `(http.host eq "www.calcupdf.com")` -> `concat("https://calcupdf.com", http.request.uri.path)` z włączonym `Preserve query string`, a następnie zweryfikować `curl -sSI`.
2. **Zamknąć `FIREBASE-01` i `FIREBASE-02`:** utworzyć konto techniczne Tally w Firebase Auth, podmienić `REPLACE_WITH_TALLY_WEBHOOK_UID` w `firestore.rules`, uruchomić na maszynie z Java 21+ `npx firebase emulators:exec --only firestore --project calcupdf-rules-test "node scripts/test-firestore-rules.mjs"` (wymagane 18/18 PASS) i dopiero potem ręcznie wdrożyć `firestore.rules`.
3. **Zamknąć `WORKERD-01`:** uruchomić `node scripts/test-telegram-do-miniflare.mjs` na kompatybilnym hoście/CI (wymagane 8/8 PASS).
4. **Zamknąć `CLOUDFLARE-01` i `CLOUDFLARE-02`:** zalogować się (`wrangler login`), sprawdzić `npx wrangler secret list --name calkupdf` (w tym czysty format `CONTACT_FROM_EMAIL` oraz limity wydatków AI/Resend) i potwierdzić bindingi `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `CONTACT_TO_EMAIL` w Email Workerze `email-to-telegram`.
5. **Zamknąć `CLOUDFLARE-03`:** sprawdzić aktualny plan Cloudflare i wdrożyć 5 reguł WAF Rate Limiting bez `JS/Managed Challenge` na trasach API/webhook.
6. **Zamknąć `LEGAL-01`:** skonsultować z prawnikiem §1 Polityki Prywatności i Regulaminu w kontekście AdSense, danych administratora, wzoru DPA B2B oraz opcjonalnego kanału Telegram.
7. **Zamknąć `WEBGL-01`:** przetestować `/konfiguratory` z zatwierdzonym testowym kontem Firebase Auth (scena 3D, mysz, touch, reduced motion).
8. **Po wdrożeniu zamknąć `GSC-01` (i zaplanować `DEPENDENCY-01`):** przesłać `sitemap.xml`, wyeksportować raporty GSC, a w osobnej fazie po release rozważyć `overrides.terser = "^5.51.4"`.

---

## Q. Werdykt

**VERDICT: `CONDITIONAL GO - OWNER ACTIONS REMAIN`**

- Kod aplikacji CalcuPDF Studio pozostaje zamrożony (Release Freeze zachowany, brak nowych defektów kodu, bramka `PLAYWRIGHT-01` zamknięta wynikiem **PASS** 50/50 + interakcje).
- Automatyczna zgoda na produkcję **nie zostaje wydana** do czasu zamknięcia przez właściciela realnego `FAIL` w `CLOUDFLARE-04` (brak `301` dla `www.calcupdf.com`), bramek `BLOCKED` (`FIREBASE-02`, `WORKERD-01`, `CLOUDFLARE-02`), działań konfiguracyjnych (`FIREBASE-01`, `CLOUDFLARE-01`, `CLOUDFLARE-03`) oraz formalnej weryfikacji prawnej (`LEGAL-01`).

---

## PHASE 17.2 - CLOUDFLARE WWW REDIRECT VERIFICATION (`GATE CLOUDFLARE-04`)

**Data weryfikacji:** `2026-12-24` (rzeczywiste zapytania HTTP z sieci zewnętrznej do Cloudflare Edge, bez modyfikacji kodu, DNS, Cloudflare ani deployu)  
**Cel:** zamknięcie bramki `CLOUDFLARE-04` po skonfigurowaniu Single Redirect Rule w Cloudflare przez właściciela.  
**Werdykt `CLOUDFLARE-04`:** **`FAIL - OWNER ACTION REQUIRED`**

### 1. Wykonane testy HTTP na żywo

| Test | Żądane URL | Status HTTP (1. skok) | Nagłówek `Location` | Liczba przekierowań | Końcowe URL (`effective_url`) | Query string / Canonical | Wynik |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **A** | `https://www.calcupdf.com/` | **`HTTP/2 200`** (`cf-ray: a6ef91438b490272-CDG`) | *brak* | `0` | `https://www.calcupdf.com/` | Brak `301` na `https://calcupdf.com/` | **FAIL** |
| **B** | `https://www.calcupdf.com/kalkulator-plytek?test=1` | **`HTTP/2 200`** (`cf-ray: a6ef91483970e741-CDG`) | *brak* | `0` | `https://www.calcupdf.com/kalkulator-plytek?test=1` | Query string nie został przekierowany na apex (`301` nie wystąpiło) | **FAIL** |
| **C** | `http://www.calcupdf.com/` | **`HTTP/1.1 200 OK`** (`cf-ray: a6ef9151fa6ebb60-CDG`) | *brak* | `0` | `http://www.calcupdf.com/` | Brak przekierowania HTTP -> HTTPS i `www` -> apex; brak pętli | **FAIL** |
| **D** | `https://calcupdf.com/` | **`HTTP/2 200`** (`cf-ray: a6ef915d1c096f15-CDG`) | *brak* | `0` | `https://calcupdf.com/` | Prawidłowa odpowiedź strony głównej bez zbędnych przekierowań | **PASS** |
| **E** | `https://calcupdf.com/kalkulator-plytek` | **`HTTP/2 200`** (`cf-ray: a6ef915f7cf9d031-CDG`) | *brak* | `0` | `https://calcupdf.com/kalkulator-plytek` | `<link rel="canonical" href="https://calcupdf.com/kalkulator-plytek"/>`; brak pętli | **PASS** |
| **Dodatkowy 1** | `https://www.calcupdf.com/?p172=1` (cache-busting) | **`HTTP/2 200`** (`x-nextjs-cache: MISS`, `cf-ray: a6ef91b8bd0bf17c-CDG`) | *brak* | `0` | `https://www.calcupdf.com/?p172=1` | Wyklucza przestarzały cache - żądanie dotarło bezpośrednio do Workera | **FAIL** |
| **Dodatkowy 2** | `http://calcupdf.com/` | **`HTTP/1.1 200 OK`** (`cf-ray: a6ef91b7ba914aff-CDG`) | *brak* | `0` | `http://calcupdf.com/` | Potwierdza brak aktywnego przekierowania `HTTP -> HTTPS` na strefie | **FAIL** |

### 2. Wykryte błędy i prawdopodobne przyczyny

1. **Żadne przekierowanie `301` na `www.calcupdf.com` nie wykonuje się na krawędzi Cloudflare** (testy A, B i cache-busting `?p172=1` zwróciły `HTTP/2 200` z `x-nextjs-cache: MISS`, więc ruch nadal trafia bezpośrednio do Workera `calkupdf`).
2. **Dodatkowe znalezisko z testu C i dodatkowego testu `http://calcupdf.com/`:** obie domeny odpowiadają `HTTP/1.1 200 OK` po nieszyfrowanym `http://` zamiast wymuszać `HTTPS`.
3. **Najbardziej prawdopodobne przyczyny w panelu Cloudflare:**
   - **Reguła Single Redirect nie jest aktywna/wdrożona:** należy sprawdzić w **Cloudflare Dashboard -> strefa `calcupdf.com` -> Rules -> Redirect Rules**, czy reguła została zatwierdzona przyciskiem **Deploy** (a nie pozostała jako **Save as Draft**), czy jej przełącznik jest ustawiony na **Enabled**, oraz czy została dodana we właściwej strefie `calcupdf.com`.
   - **Konflikt z Worker Custom Domain dla `www.calcupdf.com`:** w `wrangler.jsonc` domena `www.calcupdf.com` jest obecnie podpięta jako Worker `Custom Domain` (`custom_domain: true`). Dla czystego przekierowania `www -> apex` w Cloudflare zaleca się odpięcie `www.calcupdf.com` jako Custom Domain z Workera (w **Workers & Pages -> calkupdf -> Settings -> Domains & Routes**) i pozostawienie w **DNS -> Records** standardowego proxied rekordu (pomarańczowa chmurka) dla `www` (np. `AAAA www -> 100::` Proxied lub `CNAME www -> calcupdf.com` Proxied), tak aby Cloudflare Edge obsługiwał `www` wyłącznie przez Single Redirect Rule. *(W kolejnej fazie po zdjęciu Release Freeze należy wtedy usunąć również wpis `www.calcupdf.com` z `wrangler.jsonc`, żeby przyszły deploy nie podpiął go z powrotem.)*
   - **Wyłączona opcja `Always Use HTTPS`:** w **Cloudflare Dashboard -> SSL/TLS -> Edge Certificates** należy sprawdzić i włączyć **Always Use HTTPS** (ON), aby `http://www.calcupdf.com/` i `http://calcupdf.com/` przekierowywały do `https://`.
   - **Ewentualny błąd w wyrażeniu lub kolejności reguł:** upewnić się, że w sekcji **When incoming requests match -> Custom filter expression** wpisano dokładnie `http.host eq "www.calcupdf.com"` (bez `https://` i bez ukośnika) oraz że brak nadrzędnych Page Rules / Bulk Redirects nadpisujących `www`.

### 3. Końcowy status `CLOUDFLARE-04` (PHASE 17.2)

- **Status:** **`FAIL - OWNER ACTION REQUIRED`**
- Pozostałe bramki PHASE 17.1 nie uległy zmianie. Release Freeze zachowany.

