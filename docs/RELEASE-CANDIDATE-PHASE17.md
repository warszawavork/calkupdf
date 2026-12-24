# CALCUPDF STUDIO - RELEASE CANDIDATE REPORT (PHASE 17)

**Data raportu:** `2026-12-24`  
**Status Release Candidate:** **CONDITIONAL GO** (kod zamrożony i gotowy; wymagane ręczne kroki zewnętrzne właściciela przed publikacją produkcyjną)  
**Wdrożenie produkcyjne:** **NIE WYKONANO** (brak `wrangler deploy`, `firebase deploy`, publikacji `firestore.rules`, zmian DNS ani modyfikacji sekretów).

---

## A. Executive Summary

CalcuPDF Studio przeszedł niezależny końcowy audyt Release Candidate (PHASE 17) w trybie Release Freeze (bez przebudowy logiki biznesowej, bez zmian schematów danych i bez masowych aktualizacji zależności).  
Wszystkie lokalnie uruchamialne bramki jakości zakończyły się wynikiem **PASS**:
- TypeScript (`tsc --noEmit`): **PASS** (0 błędów)
- Testy jednostkowe i regresyjne (`npm test`): **304/304 PASS** (33 suity)
- ESLint (`eslint src` + `lint_applet`): **PASS** (0 błędów, 0 ostrzeżeń)
- Produkcyjny build (`next build` + `compile_applet`): **PASS** (84/84 stron)
- Live HTTP / SEO / Security audit (`next start -p 3001`): **61/61 tras PASS**, **19/19 kontroli API PASS**, **18/18 zasobów `public/` PASS**, **6/6 dawnych ścieżek `/assets/aistudio/*` -> `HTTP 404`**
- Skan sekretów i sourcemap artefaktu `.next/`: **0 prawdziwych sekretów**, **0 map źródłowych klienta** (`.next/static/*.map = 0`), **0 długich kresek (`U+2014`/`U+2013`)** w kodzie produkcyjnym, HTML i RSS.

Przyznano status **CONDITIONAL GO** (zgodnie z §20 definicji gotowości), ponieważ kod aplikacji nie zawiera otwartych błędów P0 ani krytycznych luk, jednak przed pierwszą publikacją produkcyjną pozostają kontrolowane działania zewnętrzne wymagające dostępu właściciela (m.in. podmiana `REPLACE_WITH_TALLY_WEBHOOK_UID` i test/deploy `firestore.rules` na maszynie z Java 21+, test `workerd`/Miniflare, konfiguracja 5 reguł Cloudflare WAF, weryfikacja sekretów Cloudflare, eksport Google Search Console oraz formalna decyzja prawna w sprawie §1 Polityki Prywatności i Regulaminu).

---

## B. Dokładny stan projektu i środowiska

| Parametr | Zweryfikowana wartość rzeczywista |
| --- | --- |
| Katalog roboczy | `/app/applet` (filesystem sprawny, brak katalogu `.git`, brak plików `.env*`) |
| Lockfile / zależności | `bun.lock` + `node_modules` obecne (bez reinstalacji) |
| Node.js | `v22.24.0` |
| Bun | `1.4.5` |
| npm | `10.9.9` |
| Next.js | `16.5.3` (Turbopack) |
| React / React DOM | `19.3.1` |
| TypeScript | `5.9.3` |
| ESLint | `10.17.0` |
| `@opennextjs/cloudflare` | `1.21.2` |
| `wrangler` | `4.177.0` |
| `firebase` | `13.5.1` |
| `three` / `jspdf` | `0.187.0` / `4.2.1` |
| `terser` (build-time, transitive) | `5.46.0` |
| Java 21+ | Brak (`NOT_FOUND` -> Firestore Emulator `BLOCKED`) |
| Workerd / Miniflare | `ERR_RUNTIME_FAILURE` / `SIGILL` na CPU kontenera (`BLOCKED`) |
| Katalogi artefaktów | `public/` (18 plików), `.next/` (2076 plików), `.open-next/` (brak), `.wrangler/` (0 plików), `.quarantine/` (6 plików, ignorowany w `.gitignore`), `.playwright-cli/` (68 plików, ignorowany w `.gitignore`) |

---

## C. Inventory tras (61 stron) i endpointów (14 Route Handlers)

### Strony aplikacji (61 tras - wszystkie zweryfikowane HTTP 200 na `next start -p 3001`)
- **Strona główna (2):** `/`, `/en`
- **Generatory i dokumenty główne (7):** `/generator-ofert`, `/generator-faktur`, `/generator-cmr`, `/protokol-odbioru`, `/umowa-kupna-sprzedazy-samochodu`, `/dokumenty`, `/kalkulatory`
- **Wzory dokumentów (9):** `/dokumenty/umowa-najmu-mieszkania`, `/dokumenty/najem-okazjonalny-pakiet`, `/dokumenty/protokol-zdawczo-odbiorczy-mieszkania`, `/dokumenty/wypowiedzenie-umowy`, `/dokumenty/umowa-zlecenie-dzielo`, `/dokumenty/pelnomocnictwo-upowaznienie`, `/dokumenty/wezwanie-do-zaplaty`, `/dokumenty/pokwitowanie-zadatku-zaliczki`, `/dokumenty/reklamacja-towaru`
- **Kalkulatory (9):** `/kalkulator-plytek`, `/kalkulator-farby`, `/kalkulator-paneli`, `/kalkulator-marzy-vat`, `/kalkulator-transportu`, `/kalkulator-spalania`, `/kalkulator-budowy-domu`, `/kalkulator-stawki-godzinowej`, `/kalkulator-wynagrodzen`
- **Blog (25):** `/blog` oraz 24 statycznie wygenerowane artykuły `/blog/[slug]`
- **Strony informacyjne i prawne PL/EN (6):** `/polityka-prywatnosci`, `/en/privacy`, `/regulamin`, `/en/terms`, `/kontakt`, `/en/contact`
- **Trasy prywatne / nieindeksowane (3):** `/admin`, `/konfiguratory`, `/ustawienia-firmy` (wszystkie `noindex, nofollow` + `X-Robots-Tag: noindex, nofollow`, poza `sitemap.xml`)
- **Zasoby techniczne:** `/robots.txt` (200), `/sitemap.xml` (200, 58 URL-i), `/rss.xml` (200), `/manifest.webmanifest` (200), `not-found` (404, `noindex`, brak `canonical`).

### Endpointy serwerowe (14 Route Handlers)
1. `/api/admin/test-ai-key` (GET, POST)
2. `/api/admin/test-tally` (POST)
3. `/api/tally-webhook` (POST)
4. `/api/telegram-webhook` (POST)
5. `/api/contact` (POST)
6. `/api/ai` (POST)
7. `/api/nbp` (GET)
8. `/api/vat-check` (GET)
9. `/api/iban-check` (GET)
10. `/api/ksef/validate` (POST)
11. `/api/backup/validate` (POST)
12. `/api/pdf` (POST -> `410 Gone`, inne -> `405`)
13. `/api/health` (GET)
14. `/rss.xml` (GET)

---

## D. Security Audit (Route Handlers i nagłówki)

- **Autoryzacja i fail-closed:**
  - `/api/admin/test-ai-key` i `/api/admin/test-tally`: kryptograficzna weryfikacja Firebase ID Token (RS256/JWKS) + serwerowa allowlista `ADMIN_UIDS`/`ADMIN_EMAILS`. Brak tokena -> `401`, brak konfiguracji -> `503`, brak uprawnień -> `403`.
  - `/api/tally-webhook`: podpis HMAC-SHA256 (`tally-signature`) + `TALLY_WEBHOOK_SECRET`, fail-closed `503`.
  - `/api/telegram-webhook`: nagłówek `x-telegram-bot-api-secret-token` (constant-time) + `TELEGRAM_CHAT_ID` + `TELEGRAM_ALLOWED_USER_IDS`, fail-closed `503`, Durable Object idempotency.
  - `/api/contact`: honeypot, walidacja `Content-Type: application/json` (`415`), walidacja pól (`400`), fail-closed `503` bez skonfigurowanego kanału wysyłki oraz fail-closed Resend bez poprawnego `CONTACT_FROM_EMAIL` w produkcji.
- **Limity i ochrona przed nadużyciami:**
  - Stream-bounded JSON parsing we wszystkich POST-ach (w tym `adminTestAiKeyHandler.ts` naprawiony w Phase 16, 4 KB cap).
  - Brak SSRF: ścisła allowlista hostów HTTPS, blokada `baseUrl`, `redirect: "error"`, timeouty `AbortSignal.timeout`.
  - Ochrona przed prototype pollution na `/api/backup/validate` (`{"__proto__":...}` -> `400`).
  - `/api/pdf` wycofany (`410 Gone`), `GET` -> `405`.
  - Wszystkie 19 kontroli live na `next start -p 3001` zwróciły oczekiwany status HTTP, `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow` i **zero** stack trace ani wycieków sekretów.
- **Nagłówki HTTP (`next.config.ts`):** `poweredByHeader: false`, `HSTS` (2 lata + preload), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `CSP` (`object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`).
- **Ograniczenie:** Rate limiting w `src/lib/apiSecurity.ts` działa w pamięci lokalnej izolatu (`Map`, max 4000 bucketów) i **nie zastępuje** globalnych reguł Cloudflare WAF Rate Limiting (sekcja G).

---

## E. Firestore Audit

- **Statyczny przegląd `firestore.rules` (nie zastępuje testu emulatora):**
  - Domyślna reguła `match /{document=**} { allow read, write: if false; }` (deny-by-default).
  - `tally_submissions/{subId}`: `allow create` wyłącznie dla `isTallyWebhook()` ze ścisłym schematem 13 pól (`status == "new"`, `source == "calcupdf-tally-webhook"`, `answers.size() <= 60`), `read/update/delete` wyłącznie `isAdmin()`.
  - Placeholder `REPLACE_WITH_TALLY_WEBHOOK_UID` (linie 14 i 19) pozostaje celowo **fail-closed** (`tallyWebhookUid() != "REPLACE_WITH_TALLY_WEBHOOK_UID"`). Nie podstawiono fikcyjnego ani adminowego UID.
  - `companies/{userId}`: izolacja po `request.auth.uid == userId && !isTallyWebhook()` + limity pól (<= 20) i rozmiaru (`approxBytes <= 950000`).
  - `private_configurators/{cfgId}`: odczyt wyłącznie `isAdmin()` lub zweryfikowany e-mail z `allowedEmails`, zapis wyłącznie `isAdmin()`.
  - `app_settings/{docId}`: odczyt dla `!isTallyWebhook()`, zapis wyłącznie `isAdmin()`.
  - `admin_audit_log/{logId}`: pełna izolacja wyłącznie `isAdmin()`.
- **Spójność dokumentacji:** Nazwy zmiennych w `docs/SECURITY-PRODUCTION-CHECKLIST.md` (`TALLY_WEBHOOK_EMAIL`, `TALLY_WEBHOOK_PASSWORD`, `TALLY_WEBHOOK_UID`, `TALLY_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_SECRET`, `CONTACT_FROM_EMAIL`, `ADMIN_UIDS`, `ADMIN_EMAILS`) są zgodne z kodem; uwaga porządkowa: starszy plik checklisty z Phase 08 podaje „Java 17+”, podczas gdy skrypt `scripts/test-firestore-rules.mjs` wymaga **Java 21+**.
- **Firestore Emulator (`scripts/test-firestore-rules.mjs`, 18 scenariuszy 0-17):** **BLOCKED** (brak Java 21+ w kontenerze).

---

## F. Cloudflare Worker i OpenNext Audit

- **`wrangler.jsonc`:**
  - `name: "calkupdf"`, `main: "custom-worker.ts"`, `compatibility_date: "2026-04-01"`, `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`.
  - `assets: { directory: ".open-next/assets", binding: "ASSETS" }`.
  - `services: [{ binding: "WORKER_SELF_REFERENCE", service: "calkupdf" }]`.
  - `durable_objects`: `TELEGRAM_IDEMPOTENCY` -> `TelegramIdempotencyDO`.
  - `migrations`: tag `v1-telegram-idempotency-sqlite`, `new_sqlite_classes: ["TelegramIdempotencyDO"]`.
  - `routes`: `calcupdf.com` (`custom_domain: true`) oraz `www.calcupdf.com` (`custom_domain: true`). **Zalecenie przed produkcją:** upewnić się, że w Cloudflare Redirect Rules działa stałe przekierowanie `301` `https://www.calcupdf.com/* -> https://calcupdf.com/$1`, aby uniknąć duplikacji `www`/apex.
  - `vars`: `NEXT_PUBLIC_SITE_URL: "https://calcupdf.com"`.
- **`custom-worker.ts`:** poprawnie deleguje `fetch` do `./.open-next/worker.js` oraz re-eksportuje `DOQueueHandler`, `DOShardedTagCache`, `BucketCachePurge` i `TelegramIdempotencyDO`.
- **`open-next.config.ts`:** minimalna poprawna konfiguracja `defineCloudflareConfig()`.
- **`cloudflare-email-worker/email-to-telegram.js`:** oddzielny Worker do Email Routing (brak osobnego `wrangler.toml` w katalogu - wymaga ręcznego wdrożenia/powiązania w panelu Cloudflare Email Workers z bindingami `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, opcjonalnie `CONTACT_TO_EMAIL`). Posiada stream-bounded limit 256 KB, allowlistę odbiorcy, parser MIME bez załączników binarnych, brak `parse_mode` i `redirect: "error"`.
- **Workerd / Miniflare (`scripts/test-telegram-do-miniflare.mjs`):** **BLOCKED** (`ERR_RUNTIME_FAILURE` / `SIGILL` w `workerd` na CPU kontenera; uruchomiono 1 raz, bez restartów).

---

## G. Cloudflare WAF Rate Limiting Readiness (5 reguł - propozycje do konfiguracji ręcznej)

*Uwaga dot. planu Cloudflare:* Akcja `Log` w WAF Rate Limiting wymaga planu **Enterprise** (na planach Free/Pro/Business dostępne są m.in. `Block`, a testowanie przed zaostrzeniem wykonuje się wyższym progiem lub obserwacją Security Events). Dla tras JSON **nigdy nie stosuj** `Managed Challenge` ani `JS Challenge` (psują `fetch()` JSON i webhooki).

| Endpoint | Expression | Metody | Identyfikacja | Proponowany próg / Okres | Czas blokady | Ryzyko NAT / Webhook retries | Plan testowania |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/api/ai` | `(http.request.uri.path eq "/api/ai" and http.request.method eq "POST")` | POST | IP (`cf.connecting_ip`) | 20 req / 1 min (propozycja) | 60 s (`Block` 429) | Biura na wspólnym NAT/LTE: w razie false-positive podnieść do 30 req/min | Na Enterprise: `Log` 48-72h; na Free/Pro/Business: start od progu 2x przez 48h + przegląd Security Events |
| `/api/contact` | `(http.request.uri.path eq "/api/contact" and http.request.method eq "POST")` | POST | IP (`cf.connecting_ip`) | 10 req / 10 min (propozycja) | 600 s (`Block` 429) | Minimalne ryzyko dla użytkowników; przy spamie rozważyć Turnstile w UI | Zweryfikować wysłanie 1 testowego formularza + przekroczenie progu z testowego IP |
| `/api/admin/*` | `(starts_with(http.request.uri.path, "/api/admin/"))` | GET, POST | IP (`cf.connecting_ip`) | 20 req / 5 min (propozycja) | 300 s (`Block` 429) | Znikome ryzyko (ruch administratora); dodatkowo chronione Firebase JWT | Sprawdzić ręcznie odświeżenie statusu i test 1 klucza w `/admin` |
| `/api/tally-webhook` | `(http.request.uri.path eq "/api/tally-webhook" and http.request.method eq "POST")` | POST | IP (`cf.connecting_ip`) | 60 req / 1 min (propozycja) | 60 s (`Block` 429) | Wyłączyć Bot Fight / JS Challenge; Tally ponawia przy 5xx/429, więc próg musi tolerować bursty | Testowy submit formularza Tally + sprawdzenie braku blokady w Security Events |
| `/api/telegram-webhook` | `(http.request.uri.path eq "/api/telegram-webhook" and http.request.method eq "POST")` | POST | IP (`cf.connecting_ip`) | 120 req / 1 min (propozycja) | 60 s (`Block` 429) | Wyłączyć Bot Fight / JS Challenge; Telegram retry burst przy opóźnieniach; DO chroni przed duplikatami | Test komendy `/status` na bocie + sprawdzenie HTTP 200 i logów WAF |

---

## H. Secrets & Environment Variables Inventory (bez żadnych wartości)

| Zmienna | Kategoria | Miejsce użycia | Wymagana na prod | Zachowanie przy braku | Publiczna / Sekret |
| --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Publiczna (`wrangler.jsonc` vars) | `siteConfig.ts`, `adminTestAiKeyHandler.ts` | Zalecana | Fallback `https://calcupdf.com` | Publiczna |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Publiczna | `src/app/layout.tsx` | Opcjonalna | Domyślny ID wydawcy w kodzie | Publiczna |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | Publiczne (klient) | `src/lib/firebase.ts`, `adminAuth.ts`, `adminTestTallyHandler.ts`, `tallyFirebaseAuth.ts` | Tak (dla kont Google, admina i konfiguratorów) | Tryb wyłącznie Local-First, `/admin` blokuje dostęp | Publiczne (chronione przez Auth + `firestore.rules`) |
| `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID` | Runtime Worker (opcjonalny override) | `adminAuth.ts`, `tallyFirebaseAuth.ts` | Opcjonalne | Fallback do `NEXT_PUBLIC_FIREBASE_*` | Runtime / preferowane server-side |
| `ADMIN_UIDS`, `ADMIN_EMAILS` | Sekret serwerowy | `src/lib/adminAuth.ts` | **Tak** (min. jedna) | Fail-closed `503` na `/api/admin/*` | **Sekret** |
| `TALLY_WEBHOOK_SECRET` | Sekret serwerowy | `tallyWebhookHandler.ts`, `adminTestTallyHandler.ts` | **Tak** (dla Tally) | Fail-closed `503` na `/api/tally-webhook` | **Sekret** |
| `TALLY_WEBHOOK_EMAIL`, `TALLY_WEBHOOK_PASSWORD`, `TALLY_WEBHOOK_UID` | Sekrety serwerowe | `tallyFirebaseAuth.ts`, `adminTestTallyHandler.ts` | **Tak** (dla zapisu Tally -> Firestore) | Fail-closed `503`, brak zapisu | **Sekrety** |
| `TELEGRAM_WEBHOOK_SECRET` | Sekret serwerowy | `telegramWebhookHandler.ts`, `adminTestAiKeyHandler.ts` | **Tak** (dla Telegram webhook) | Fail-closed `503` (wymaga 1-256 znaków `[A-Za-z0-9_-]`) | **Sekret** |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Sekrety serwerowe | `api/contact`, `telegramWebhookHandler.ts`, `adminTestAiKeyHandler.ts`, `email-to-telegram.js` | Tak (jeśli aktywny kanał Telegram) | Kanał Telegram wyłączony / `503` w webhooku | **Sekrety** |
| `TELEGRAM_ALLOWED_USER_IDS` | Sekret / konfiguracja | `telegramWebhookHandler.ts` | Zalecana (obowiązkowa w grupie) | W czacie prywatnym wymaga `senderId === TELEGRAM_CHAT_ID` | **Sekret / konfiguracja** |
| `RESEND_API_KEY` | Sekret serwerowy | `api/contact`, `telegramWebhookHandler.ts`, `adminTestAiKeyHandler.ts` | **Tak** (dla wysyłki e-mail) | Wysyłka e-mail zablokowana (`503` gdy brak Telegrama) | **Sekret** |
| `CONTACT_TO_EMAIL` | Konfiguracja Worker | `api/contact`, `email-to-telegram.js` | Zalecana | Fallback `kontakt@calcupdf.com` | Konfiguracja |
| `CONTACT_FROM_EMAIL` | Konfiguracja Worker | `api/contact`, `telegramWebhookHandler.ts` | **Tak** (czysty adres e-mail, np. `kontakt@calcupdf.com`) | W produkcji `/api/contact` blokuje Resend (fail-closed) | Konfiguracja |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Sekrety serwerowe | `api/ai`, `adminTestAiKeyHandler.ts`, `telegramWebhookHandler.ts` | **Tak** (min. jedna dla Liska AI) | `/api/ai` zwraca błąd konfiguracji | **Sekrety** |
| `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY` | Sekrety opcjonalne | `adminTestAiKeyHandler.ts` | Opcjonalne (panel testowy admina) | Status `configured: false` | **Sekrety** |
| `NODE_ENV` | Runtime | `api/contact` | Automatyczna (`production`) | W dev pozwala na `onboarding@resend.dev` | Runtime |

---

## I. Public Assets, Artefakt Produkcyjny, Skan Sekretów i Sourcemaps

- **`public/` allowlist:** dokładnie **18** dozwolonych plików webowych (`ads.txt`, favikony/PWA, `sw.js`, 4 grafiki Liska, 6 okładek bloga). Katalog `public/assets/aistudio/` **nie istnieje**; wszystkie 6 dawnych adresów zwraca **`HTTP 404`**.
- **Izolacja artefaktu `.next/`:** `0` plików z `.quarantine/`, `.playwright-cli/`, `.env*` ani `aistudio`.
- **Sourcemaps klienta:** `.next/static/*.map = 0` (brak publicznych sourcemapów klienta ani wycieku `sourcesContent`).
- **Skan sekretów (127 plików: `.next/static`, `public`, `cloudflare-email-worker`):**
  - Prawdziwe klucze API / tokeny / klucze prywatne PEM: **`0` trafień**.
  - Podejrzane nazwy zmiennych wykryte w 2 chunkach JS klienta (`.next/static/chunks/01ttummedkzfl.js`, `.next/static/chunks/3ujp0lcc7wi1-.js`): **False Positive** - są to wyłącznie etykiety UI w komponencie panelu admina (`envVarName: "GEMINI_API_KEY"`, `<code>ADMIN_UIDS</code>`), **nie wartości sekretów**. Brak wymaganej zmiany.

---

## J. Local-First i Backup

- **Local-First:** `localStorage` + mirror `IndexedDB` (`idbMirror.ts`) + opcjonalny opt-in Google Cloud Firestore `eur3` (`cloudSync.ts`, `cloudSyncLogic.ts`) z obsługą limitów pamięci i statusów synchronizacji. Testy regresyjne `localStorageHealth.test.ts`, `cloudSyncLogic.test.ts`, `workspaceConfig.test.ts`, `workspaceDesk.test.ts`, `workspaceShortcuts.test.ts` -> **PASS**.
- **Backup (`workspaceBackup.ts`, `backupSecurity.ts`, `encryptedBackup.ts`, `/api/backup/validate`):**
  - Allowlista kluczy roboczych (wykluczenie sekretów i tokenów Auth), obsługa v1/v2/v3, usuwanie legacy pól wrażliwych, blokada prototype pollution, szyfrowanie `AES-256-GCM` + `PBKDF2-SHA256` z AAD, walidacja sumy kontrolnej i atomowy rollback przy `QuotaExceededError`. Wszystkie testy backupu -> **PASS**.
- **Znane ograniczenie protokołu (`ProtocolGenerator.tsx:1296-1298`):** wyraźna informacja dla użytkownika nadal obecna w UI (*„Checklista, zdjęcia oraz pieczątka PNG dotyczą bieżącej sesji i trafiają do pobieranego pliku PDF/JPG.”*). Schemat danych nie został zmieniony.

---

## K. Generatory dokumentów, kalkulatory i matematyka finansowa

- Przeprowadzono regresję wszystkich modułów obliczeniowych i dokumentowych w ramach `npm test` (304/304 **PASS**), obejmującą: `invoiceMath.test.ts`, `offerMath.test.ts`, `calcMath.test.ts`, `cmrMath.test.ts`, `constructionMath.test.ts`, `configuratorMath.test.ts`, `roomVisualizerMath.test.ts`, `ksefXml.test.ts`, `ksefValidator.test.ts`, `ksefQr.test.ts`, `nbp.test.ts`, `vatCheck.test.ts`, `vehicleValidators.test.ts`, `numberToPolishWords.test.ts`, `documentStudio.test.ts`, `polishDocumentsEn.test.ts`, `exportDocumentHelpers.test.ts`.
- Parametry ZUS / zdrowotne 2027 w `src/lib/payrollParams.ts` zachowują flagę `provisionalCarriedFrom2026: true` (nie oznaczono ich jako ostatecznie opublikowanych prawnie).

---

## L. Responsive i Accessibility

- W PHASE 17 uruchomienie pełnej wielo-viewportowej sesji Playwright (1440×900, 1024×768, 768×1024, 390×844, 360×740) pozostaje **BLOCKED** z powodu niestabilności demona `playwright-cli` w tym kontenerze (wcześniejszy timeout `exit 124` w PHASE 16.1; zgodnie z §11 nie uruchamiano ponownych ciężkich sesji).
- Testy statyczne/regresyjne dostępności i przywracania fokusu (`phase14ProductPolish.test.ts`, `phase15Regression.test.ts`: `GlobalSearchModal` focus restoration, Escape, 9 podtypów faktur) oraz weryfikacja H1 na 60/60 trasach z H1 przeszły **PASS**.
- **Polecenie do uruchomienia na stabilnej maszynie lokalnej / CI (po `npm run build`):**
  ```bash
  npx next start -p 3001 -H 127.0.0.1 &
  # Uruchom kontrolę Playwright dla: /, /generator-faktur, /generator-ofert, /generator-cmr,
  # /protokol-odbioru, /kalkulator-wynagrodzen, /kalkulator-plytek, /ustawienia-firmy, /blog, /kontakt
  # przy viewportach: 1440x900, 1024x768, 768x1024, 390x844, 360x740.
  ```
- Nie deklaruje się pełnej certyfikacji WCAG bez zewnętrznego audytu z czytnikami ekranu.

---

## M. SEO, Sitemap, `robots.txt` i Google Indexing

- **Zweryfikowano live na `next start -p 3001`:**
  - `/sitemap.xml`: **58** unikalnych, publicznych URL-i (wszystkie `HTTP 200`, `index, follow`, poprawny self-canonical), **8** wpisów `hreflang="x-default"` (wszystkie 4 pary PL/EN), `0` prywatnych paneli.
  - `/robots.txt`: wyłącznie `Disallow: /api/`, `Allow: /`, `Sitemap: https://calcupdf.com/sitemap.xml` (Googlebot może pobrać `/admin`, `/konfiguratory`, `/ustawienia-firmy` i odczytać `noindex, nofollow`).
  - `/admin`, `/konfiguratory`, `/ustawienia-firmy`: `<meta name="robots" content="noindex, nofollow">` + `X-Robots-Tag: noindex, nofollow`, brak `canonical` i `hreflang`, brak w sitemap.
  - Strona 404: `HTTP 404`, `noindex`, brak `canonical`.
- **Końcowa instrukcja właściciela dla GSC (po deployu):** ponownie przesłać `https://calcupdf.com/sitemap.xml`, wyeksportować z GSC dokładne adresy raportów `noindex`, `404` (1 URL) oraz `Crawled - currently not indexed`, potwierdzić czy `noindex` dotyczy wyłącznie `/admin`, `/konfiguratory`, `/ustawienia-firmy`, i dla 1 adresu 404 dodać `301` wyłącznie jeśli istnieje realny historyczny odpowiednik.

---

## N. Legal & Privacy

- Zweryfikowano spójność dokumentów `/polityka-prywatnosci`, `/en/privacy`, `/regulamin`, `/en/terms`, `/kontakt`, `/en/contact` z kodem (Local-First, Google Consent Mode v2 + GPC, Firebase `eur3`, Resend, opcjonalny Telegram, Tally BV, Lisek AI / EU AI Act art. 50).
- **Kwestie wymagające formalnej decyzji właściciela / prawnika (NIE rozstrzygano automatycznie):**
  1. Identyfikacja administratora danych w §1 Polityki Prywatności i Regulaminu (obecnie „osoba prywatna”).
  2. Zgodność statusu prawnego i podatkowego z rzeczywistością przy włączonej monetyzacji Google AdSense.
  3. Zakres danych kontaktowych i adresu do doręczeń (RODO art. 13 ust. 1 lit. a, UŚUDE art. 5).
  4. Gotowość wzoru umowy powierzenia DPA (art. 28 RODO) dla firm korzystających z konfiguratorów B2B.
  5. Ocena podstawy transferu poza EOG w opcjonalnym kanale Telegram dla formularza `/kontakt`.

---

## O. Dependency Audit (`terser` i `bun audit`)

- Świeży wynik `bun audit` w PHASE 17: **1 podatność `moderate`**, `0` critical, `0` high, `0` low.
  - `terser@5.46.0` (`@opennextjs/cloudflare@^1.21.2 -> @opennextjs/aws -> @node-minify/terser -> terser`), `GHSA-6jpm-p5cq-9q44` (`>=5.0.0 <5.51.3`, wyciek `sourcesContent` w sourcemapach wejściowych).
- Ryzyko: wyłącznie build-time (`devDependencies`); w `.next/static/` potwierdzono **`0` plików `.map`**.
- Nie wykonano `bun audit fix` ani zmian wersji Next.js/OpenNext (Release Freeze). Monitorować wydanie poprawki w `@opennextjs/cloudflare` lub przetestować `overrides` na maszynie z działającym `workerd`.

---

## P. Długie kreski (`U+2014` / `U+2013`) - regresja

- Skan produkcyjnego kodu (`src/` + `cloudflare-email-worker/` via `phase16SecuritySeo.test.ts`): **`0` wykrytych długich kresek**.
- Skan wyrenderowanego HTML wszystkich 61 tras na `next start -p 3001`: **`0` wykrytych długich kresek**.
- Skan `/rss.xml`: **`0` wykrytych długich kresek**.
- Niniejszy dokument `docs/RELEASE-CANDIDATE-PHASE17.md`: **`0` długich kresek**.

---

## Q. Test Matrix (PHASE 17 - uczciwe statusy)

| # | Kontrola | Typ | Status | Szczegóły |
| --- | --- | --- | --- | --- |
| 1 | `tsc --noEmit` | Statyczna / typy | **PASS** | 0 błędów |
| 2 | `npm test` | Jednostkowe + regresyjne | **PASS** | **304/304** testów, 33 suity |
| 3 | `./node_modules/.bin/eslint src` | Statyczna / lint | **PASS** | 0 błędów, 0 ostrzeżeń |
| 4 | `compile_applet` | Build platformy | **PASS** | Kompilacja zakończona sukcesem |
| 5 | `lint_applet` | Lint platformy | **PASS** | Linting zakończony sukcesem |
| 6 | `NODE_ENV=production next build` | Produkcyjny build | **PASS** | 84/84 stron (2.6s) |
| 7 | `next start -p 3001` | Runtime smoke | **PASS** | Serwer uruchomiony i zatrzymany czysto |
| 8 | HTTP audit wszystkich 61 tras | Integracyjny HTTP | **PASS** | 61/61 OK, 0 pustych, 0 błędnych canonicali |
| 9 | `robots.txt` + `sitemap.xml` + `rss.xml` | Integracyjny SEO | **PASS** | Sitemap=58, `x-default`=8, `robots` tylko `Disallow: /api/` |
| 10 | Public allowlist + 6 dawnych `/assets/aistudio/*` | Integracyjny HTTP + FS | **PASS** | 18/18 public OK, 6/6 dawnych ścieżek -> `HTTP 404` |
| 11 | Secret & sourcemap scan artefaktu `.next/` | Bezpieczeństwo artefaktu | **PASS** | 0 sekretów (2 false-positive etykiet UI), 0 client `.map` |
| 12 | Matrix 13 endpointów `/api/*` (19 zapytań) | Integracyjny API | **PASS** | 19/19 zgodnych statusów + `no-store` + `X-Robots-Tag` |
| 13 | Regresja Local-First, backup, matematyka | Jednostkowe | **PASS** | Zawarte w 304/304 PASS |
| 14 | Playwright wielo-viewportowy E2E (10 tras × 5 viewportów) | UI E2E | **BLOCKED** | Niestabilny demon `playwright-cli` w kontenerze (wcześniejszy timeout) |
| 15 | Firestore Emulator (`scripts/test-firestore-rules.mjs`) | Integracyjny Firebase | **BLOCKED** | Brak Java 21+ w kontenerze |
| 16 | Workerd / Miniflare (`scripts/test-telegram-do-miniflare.mjs`) | Integracyjny Cloudflare DO | **BLOCKED** | `ERR_RUNTIME_FAILURE` (`SIGILL` w `workerd` na CPU kontenera) |
| 17 | `bun audit` | Bezpieczeństwo zależności | **PASS (z ostrzeżeniem)** | 1 moderate build-time (`terser@5.46.0`), 0 critical/high |
| 18 | Interaktywna scena WebGL za Firebase Auth | E2E z sesją | **NOT RUN** | Brak uprawnionej sesji testowej Firebase |

---

## R. Znalezione defekty w PHASE 17

- **Defekty P0 / P1 w kodzie:** **`0` nowych defektów**.
- **Obserwacje konfiguracyjno-operacyjne wykryte w PHASE 17:**
  1. `wrangler.jsonc` definiuje zarówno `calcupdf.com`, jak i `www.calcupdf.com` jako `custom_domain: true` -> należy potwierdzić w Cloudflare Redirect Rules przekierowanie `301` z `www.calcupdf.com` na `calcupdf.com` (uniknięcie duplikacji SEO).
  2. `cloudflare-email-worker/email-to-telegram.js` nie posiada własnego `wrangler.toml` w katalogu -> wymaga ręcznej weryfikacji wdrożenia i bindingów w panelu Cloudflare Email Workers.
  3. Starszy dokument `docs/SECURITY-PRODUCTION-CHECKLIST.md` podaje „Java 17+”, podczas gdy `scripts/test-firestore-rules.mjs` wymaga **Java 21+**.

---

## S. Wprowadzone poprawki w PHASE 17

Zgodnie z zasadą Release Candidate Freeze (§18) nie modyfikowano żadnego pliku produkcyjnego kodu aplikacji (brak wykrytych defektów kodu). Utworzono wymagany dokument końcowy:
- `docs/RELEASE-CANDIDATE-PHASE17.md` (niniejszy raport Release Candidate + procedury wdrożenia i rollbacku).

---

## T. Otwarta lista działań właściciela przed publikacją

1. **Firestore Rules + Tally UID (P1):** utworzyć dedykowane konto techniczne Firebase Auth, podmienić `REPLACE_WITH_TALLY_WEBHOOK_UID` w `firestore.rules`, uruchomić `scripts/test-firestore-rules.mjs` na maszynie z Java 21+ i ręcznie wykonać `firebase deploy --only firestore:rules`.
2. **Test Durable Object w Workerd:** uruchomić `node scripts/test-telegram-do-miniflare.mjs` na maszynie x86_64 (AVX2) lub Apple Silicon.
3. **Sekrety Cloudflare:** zweryfikować wszystkie sekrety z sekcji H przez `wrangler secret list` (szczególnie `CONTACT_FROM_EMAIL` jako czysty adres e-mail, `ADMIN_UIDS`/`ADMIN_EMAILS`, `TALLY_WEBHOOK_*`, `TELEGRAM_*`, `RESEND_API_KEY`, `GEMINI_API_KEY`/`GROQ_API_KEY`) oraz limity wydatków u dostawców AI.
4. **Cloudflare WAF i Redirect `www`:** skonfigurować 5 reguł Rate Limiting (sekcja G) oraz zweryfikować `301` z `www.calcupdf.com` na `calcupdf.com`.
5. **Email Worker:** zweryfikować bindingi `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `CONTACT_TO_EMAIL` dla `cloudflare-email-worker/email-to-telegram.js`.
6. **Playwright E2E + WebGL:** uruchomić pełny zestaw E2E (5 viewportów + sesja Firebase Auth dla sceny WebGL) na stabilnej maszynie lokalnej lub CI.
7. **Google Search Console (po deployu):** ponownie przesłać `sitemap.xml`, wyeksportować dokładne listy `noindex`, `404` (1 URL) i `Crawled - currently not indexed`.
8. **Decyzja prawna:** potwierdzić §1 Polityki Prywatności i Regulaminu (identyfikacja administratora przy AdSense), wzór DPA dla B2B oraz podstawę transferu dla opcjonalnego kanału Telegram.

---

## U. Procedura wdrożenia do Cloudflare (TYLKO PRZYGOTOWANIE - NIE WYKONANO)

### Checklista przed deployem
- [ ] Maszyna z Node `v22.x`, Bun `1.4.x`, Java `21+`, CPU kompatybilnym z `workerd`.
- [ ] Katalog `public/` zawiera wyłącznie 18 dozwolonych plików (brak `public/assets/aistudio/`).
- [ ] `firestore.rules` ma podmieniony `REPLACE_WITH_TALLY_WEBHOOK_UID` na prawdziwy UID konta technicznego Tally.
- [ ] Zaliczone oba zablokowane lokalnie testy (Firestore Emulator 18/18 + Miniflare DO).
- [ ] Zweryfikowane sekrety Workerów (`wrangler secret list`) oraz `CONTACT_FROM_EMAIL` w czystym formacie.

### Sekwencja komend wdrożeniowych

| Krok | Komenda | Cel | Zmienia produkcję? | Wymagane uprawnienia | Warunek wykonania |
| --- | --- | --- | --- | --- | --- |
| 1 | `bun install --frozen-lockfile` | Spójna instalacja zależności z `bun.lock` | Nie | Lokalne | Zawsze w czystym CI |
| 2 | `./node_modules/.bin/tsc --noEmit && npm test && ./node_modules/.bin/eslint src` | Bramka typów, 304 testów i lintu | Nie | Lokalne | Musi przejść 100% PASS |
| 3 | `npx firebase emulators:exec --only firestore --project calcupdf-rules-test "node scripts/test-firestore-rules.mjs"` | Weryfikacja 18 scenariuszy `firestore.rules` | Nie | Lokalne (Java 21+) | Musi przejść 18/18 PASS |
| 4 | `node scripts/test-telegram-do-miniflare.mjs` | Weryfikacja SQLite Durable Object w `workerd` | Nie | Lokalne (CPU z AVX2 / ARM64) | Musi przejść 100% PASS |
| 5 | `npx wrangler secret list --name calkupdf` | Kontrola obecności sekretów (bez wartości) | Nie | Cloudflare Workers Read | Potwierdzić listę z sekcji H |
| 6 | `npx firebase deploy --only firestore:rules` | Publikacja reguł Firestore | **TAK (Firebase Prod)** | Firebase Rules Admin | Dopiero po kroku 3 PASS i podmianie UID |
| 7 | `npm run build:cf` (`opennextjs-cloudflare build`) | Budowa paczki `.open-next/` (Worker + assets) | Nie | Lokalne | Zweryfikować brak plików roboczych w `.open-next/assets` |
| 8 | `npx opennextjs-cloudflare deploy` | Publikacja Workera `calkupdf`, assets i migracji DO `v1-telegram-idempotency-sqlite` | **TAK (Cloudflare Prod)** | Cloudflare Workers & DO Admin | Dopiero po krokach 1-7 PASS |
| 9 | (Opcjonalnie) Wdrożenie `cloudflare-email-worker/email-to-telegram.js` | Aktualizacja Email Worker dla `kontakt@calcupdf.com` | **TAK (Cloudflare Email)** | Cloudflare Email Routing Admin | Jeśli zaktualizowano skrypt Email Worker |
| 10 | Konfiguracja 5 reguł WAF w Cloudflare Dashboard | Globalny edge rate limiting | **TAK (Cloudflare WAF)** | Cloudflare WAF Admin | Zgodnie z sekcją G |

### Checklista po deployu (Smoke Tests)
- [ ] `curl -I https://calcupdf.com/` -> `200`, HSTS, CSP, `X-Frame-Options`, `X-Content-Type-Options`.
- [ ] `curl -I https://www.calcupdf.com/` -> `301` -> `https://calcupdf.com/`.
- [ ] `curl -s https://calcupdf.com/api/health` -> `200`, `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`.
- [ ] `curl -I https://calcupdf.com/ustawienia-firmy`, `/admin`, `/konfiguratory` -> `200` + `X-Robots-Tag: noindex, nofollow`.
- [ ] `curl -s https://calcupdf.com/robots.txt` -> wyłącznie `Disallow: /api/`, `Sitemap: https://calcupdf.com/sitemap.xml`.
- [ ] `curl -s https://calcupdf.com/sitemap.xml` -> 58 URL-i, brak `/admin`, `/konfiguratory`, `/ustawienia-firmy`.
- [ ] `curl -I https://calcupdf.com/assets/aistudio/Paste_December_24__2026_-_11_43AM_7df2b259` -> `404`.
- [ ] Test logowania Google w `/ustawienia-firmy` i `/admin`, test komendy `/status` na Telegramie, test 1 formularza `/kontakt` i test 1 zgłoszenia Tally.

---

## V. Procedura Rollback (TYLKO PRZYGOTOWANIE - NIE WYKONANO)

> **Krytyczna uwaga:** Rollback wersji Cloudflare Workera (`wrangler rollback`) **NIE cofa automatycznie** migracji Durable Objects (`v1-telegram-idempotency-sqlite`), **NIE cofa** wdrożonych `firestore.rules` ani zmian w regułach Cloudflare WAF. Każdy z tych komponentów wymaga osobnej weryfikacji.

1. **Sprawdzenie historii wdrożeń Workera:**
   ```bash
   npx wrangler deployments list --name calkupdf
   ```
2. **Natychmiastowy rollback Workera do poprzedniej stabilnej wersji:**
   ```bash
   npx wrangler rollback <DEPLOYMENT_VERSION_ID> --name calkupdf
   ```
   *(Zmienia produkcję; przywraca poprzedni kod Workera oraz powiązany zestaw statycznych zasobów.)*
3. **Kompatybilność Durable Objects przy rollbacku:**
   - Jeśli poprzednia wersja Workera nie eksportowała jeszcze klasy `TelegramIdempotencyDO`, rollback może zostać odrzucony przez Cloudflare z powodu aktywnego bindingu/migracji SQLite DO. W takim przypadku zamiast cofać migrację (czego NIE wolno robić destrukcyjnie przez `deleted_classes`), należy wdrożyć poprzedni commit aplikacji z zachowanym eksportem klasy `TelegramIdempotencyDO` w `custom-worker.ts`.
4. **Rollback `firestore.rules` (jeśli problem dotyczy reguł bazy):**
   - W Firebase Console -> **Firestore Database -> Rules -> History** wybierz poprzednią działającą rewizję i kliknij **Restore** (albo wdróż poprzednią wersję pliku `firestore.rules` przez `npx firebase deploy --only firestore:rules`).
5. **Rollback Cloudflare WAF (jeśli reguła blokuje prawidłowy ruch):**
   - W Cloudflare Dashboard -> **Security -> WAF -> Rate limiting rules** natychmiast wyłącz (toggle OFF) konkretną regułę powodującą false-positive bez wyłączania pozostałych zabezpieczeń.
6. **Weryfikacja po rollbacku:**
   - Sprawdź `https://calcupdf.com/api/health` (`200`), stronę główną (`200`), `/generator-faktur`, `/generator-ofert`, logowanie `/admin` oraz brak skoku błędów 5xx w Cloudflare Workers Observability.

---

## W. Ostateczny status GO / NO-GO

**VERDICT: `CONDITIONAL GO` (RELEASE CANDIDATE FROZEN)**

- **Brak błędów P0 i P1 w kodzie aplikacji.**
- **Wszystkie lokalne bramki jakości przeszły 100% PASS** (`tsc`, `304/304` testów, `eslint`, `next build` 84/84, `compile_applet`, `lint_applet`, 61/61 tras HTTP, 19/19 kontroli API, 18/18 public assets, 6/6 dawnych `/assets/aistudio/*` -> `404`, 0 długich kresek, 0 wycieków sekretów).
- **Warunki przejścia do bezwarunkowego `GO` przed kliknięciem deploy:** wykonanie przez właściciela punktów 1-5 oraz 8 z sekcji T (podmiana `REPLACE_WITH_TALLY_WEBHOOK_UID` + Firestore Emulator + deploy reguł, test `workerd`/Miniflare, weryfikacja sekretów i `CONTACT_FROM_EMAIL`, konfiguracja WAF + redirect `www`, formalna decyzja dot. §1 dokumentów prawnych).
