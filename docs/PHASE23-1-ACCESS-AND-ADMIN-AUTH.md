# CALCUPDF STUDIO - PHASE 23.1
# ACCESS CONTROL & ADMIN AUTH RECOVERY REPORT

Data: 2026-12-24
Status koncowy: **CONDITIONAL GO - CODE FIXED, EXTERNAL CONFIGURATION REMAINS**

## A. Podsumowanie wykonawcze

W ramach PHASE 23.1 zdiagnozowano przyczyne komunikatu **"Brak uprawnien administratora po stronie serwera"** oraz wdrożono jednolity, egzekwowany po stronie serwera model uprawnien (5 rol, zaproszenia e-mail, wiazanie z Firebase UID po `email_verified === true`, audyt bez wycieku sekretow i jawna diagnostyka 401/403/503).

Wszystkie 366 testow automatycznych (`npm test`), walidacja TypeScript (`tsc --noEmit`), ESLint (`npm run lint`) oraz build produkcyjny (`compile_applet`) zakończyły sie wynikiem PASS (0 bledow, 0 ostrzezen). Reguly `firestore.rules`, plik `wrangler.jsonc`, DNS i sekrety Cloudflare nie zostaly zmodyfikowane ani opublikowane.

## B. Dokladna diagnoza przyczyny bledu (ETAP ZERO)

Problem powstal na styku czterech warstw:

1. **Rozjazd miedzy klientem/Firestore a serwerem:** `src/lib/adminConfig.ts` oraz `firestore.rules` uzywaja jednego statycznego adresu e-mail (utrzymanego historycznie), podczas gdy `src/lib/adminAuth.ts` (`parseAdminAllowlist`) wymaga zmiennych srodowiskowych serwera (`FIREBASE_PROJECT_ID` lub `NEXT_PUBLIC_FIREBASE_PROJECT_ID` oraz niepuste `ADMIN_EMAILS` lub `ADMIN_UIDS`).
2. **Brak zmiennych srodowiskowych po stronie Cloudflare Worker / lokalnego serwera:** `wrangler.jsonc` deklaruje wylacznie `NEXT_PUBLIC_SITE_URL` w sekcji `vars`, a `.env.example` wczesniej nie istnial. Gdy zmienne serwerowe sa puste, kazde wywolanie `/api/admin/*` konczy sie fail-closed kodem **HTTP 503 `ADMIN_CONFIG_MISSING`** (`"Brak konfiguracji uprawnien administratora po stronie serwera."`). Potwierdzono to zywo na `http://localhost:3000/api/admin/access/me` (`authDiag: { projectConfigured: false, allowlistConfigured: false, hasOwnerEnv: false }`).
3. **Brak serwerowej bramy w `AdminDashboardClient.tsx`:** Panel `/admin` polegal wczesniej na lokalnym sprawdzeniu `isAdminEmail(user?.email)` zamiast odpytania kanonicznego endpointu serwerowego z odswiezeniem tokenu (`getIdToken(true)` przy `401`). W efekcie uzytkownik wchodzil do panelu, po czym funkcje serwerowe zwracaly 503 lub 403.
4. **Brak jednolitego modelu rol i cyklu zycia zaproszen:** Nie istniala wspolna normalizacja e-mail, kontrola ostatniego `OWNER_ADMIN`, blokada eskalacji wlasnej roli ani delegowanie ograniczonych rol (`AI_MANAGER`, `ASSISTANT_USER`).

Uwaga: w raporcie i nowych plikach PHASE 23.1 nie umieszczono zadnych prywatnych adresow e-mail wlasciciela ani sekretow.

## C. Mapa wszystkich punktow sprawdzania uprawnien

| Warstwa | Plik / Sciezka | Mechanizm weryfikacji | Kody bledow | Uwagi bezpieczenstwa |
| --- | --- | --- | --- | --- |
| Klient (UI) | `src/components/AdminDashboardClient.tsx` | `GET /api/admin/access/me` z `Bearer <idToken>` + 1 auto-retry z `getIdToken(true)` | 401/403/503 | Gate zakladek wg `permissions` z serwera |
| Klient (UI) | `src/components/AdminAccessManagerTab.tsx` | Wywolania `/api/admin/access/invites` (GET/POST/PATCH/DELETE) | 400/401/403/409/415/503 | Pokazuje tylko flagi boolowskie diag, zero sekretow |
| API | `GET /api/admin/access/me` | `resolveServerPrincipal` (RS256 JWKS + `email_verified === true`) | 401/403/405/503 | `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store` |
| API | `GET/POST/PATCH/DELETE /api/admin/access/invites` | `requireRoleAuth(["manage_invites"])` + CSRF `Origin` + `Content-Type` | 400/401/403/404/405/409/415/503 | Ignoruje `isAdmin`/`uid`/`role` z body |
| Auth Core | `src/lib/adminAuth.ts` | `verifyFirebaseIdToken`, `parseAdminAllowlist`, `requireAdminAuth`, `resolveServerPrincipal`, `requireRoleAuth` | 401/403/503 | Wstecznie kompatybilne z `requireAdminAuth` |
| Role / Invites | `src/lib/accessControl.ts` | `AccessControlStore`, `normalizeEmailAddress`, `maskEmailForAudit` | 400/403/404/409 | Pamiec serwera w dev; docelowo Firestore w produkcji |
| Firestore Rules | `firestore.rules` | NIE zmodyfikowano i NIE opublikowano | - | Propozycja minimalnego diffu w sekcji L |
| Worker | `custom-worker.ts`, `wrangler.jsonc` | NIE zmodyfikowano | - | Przekazuje `env` do OpenNext |

## D. Jednolity model rol (5 rol)

1. **`OWNER_ADMIN`** (ranga 4): pelny dostep do panelu, zarzadzania wlascicielami (`manage_owners`), administratorami (`manage_admins`), zaproszeniami, dostawcami AI, kluczami, ustawieniami systemu i audytem. Chroniony przed usunieciem lub degradacja ostatniego aktywnego konta (`LAST_OWNER_PROTECTED`).
2. **`ADMIN`** (ranga 3): dostep do panelu, zarzadzania zaproszeniami i rolami nizszymi (`AI_MANAGER`, `ASSISTANT_USER`, `USER`), Provider Manager, AI Runtime i audytu. Nie moze nadawac ani modyfikowac `OWNER_ADMIN` i `ADMIN`.
3. **`AI_MANAGER`** (ranga 2): ograniczony dostep do panelu (tylko `overview`, `ai_providers`, `ai_runtime`, `ai_keys`), Assistant Studio i bazy wiedzy. Brak dostepu do `manage_invites` oraz danych firm/konfiguratorow.
4. **`ASSISTANT_USER`** (ranga 1, domyslna rola nowych zaproszen): dostep do Assistant Studio i bazy wiedzy. Brak dostepu do `/admin`.
5. **`USER`** (ranga 0): standardowy uzytkownik bez uprawnien administracyjnych ani asystenckich.

Kompatybilnosc pojedynczego wlasciciela: jezeli nie ustawiono jawnych zmiennych `OWNER_ADMIN_UIDS` / `OWNER_ADMIN_EMAILS`, wpisy z `ADMIN_UIDS` / `ADMIN_EMAILS` otrzymuja role `OWNER_ADMIN`, aby wlasciciel nie utracil mozliwosci zarzadzania.

## E. Normalizacja e-mail i ochrona przed kolizjami

- Jedyna kanoniczna funkcja: `normalizeEmailAddress()` w `src/lib/accessControl.ts`.
- Wykonuje wylacznie `trim().toLowerCase()` oraz walidacje formatu (`isValidEmail`).
- **Nie usuwa kropek** (`alice.smith@...` != `alicesmith@...`).
- **Nie usuwa aliasow `+tag`** (`alice@...` != `alice+admin@...`).
- Dopasowanie do zaproszenia i allowlisty wymaga wczesniej kryptograficznej weryfikacji tokenu RS256 oraz `email_verified === true`.
- Po aktywacji zaproszenia glownym identyfikatorem staje sie niezmienny **Firebase UID** (`boundUid`).

## F. Cykl zycia zaproszen e-mail

Statusy (`InviteStatus`):
`pending` -> `awaiting_email_verification` (gdy logowanie bez zweryfikowanego e-maila) -> `ready_to_activate` -> `active` (powiazane z UID) / `suspended` / `revoked` / `expired`.

Zabezpieczenia:
- Domyslna rola zaproszenia: `ASSISTANT_USER` (najmniejsze uprawnienia).
- Wymagany powod (min. 3 znaki) oraz opcjonalna data wygasniecia w przyszlosci.
- Duplikaty aktywnych/oczekujacych zaproszen sa odrzucane (HTTP 409).
- Samodzielna eskalacja roli jest blokowana (`SELF_ESCALATION_FORBIDDEN`, HTTP 403).
- Ostatni aktywny `OWNER_ADMIN` nie moze zostac zawieszony, cofniety ani zdegradowany (`LAST_OWNER_PROTECTED`, HTTP 409).
- Zawieszenie lub cofniecie roli dziala natychmiast dla wciaz waznych tokenow (sprawdzenie stanu w `AccessControlStore` przy kazdym zadaniu).

## G. Rozroznienie kodow HTTP 401 / 403 / 503

| HTTP | Kod | Znaczenie |
| --- | --- | --- |
| 401 | `MISSING_TOKEN` | Brak naglowka `Authorization: Bearer <token>` |
| 401 | `INVALID_TOKEN` | Zly podpis, zly projekt (`aud`/`iss`) lub uszkodzony JWT |
| 401 | `TOKEN_EXPIRED` | Token wygasl poza tolerancja 60 s clock skew (`tokenState: "expired"`) |
| 403 | `EMAIL_NOT_VERIFIED` | Token wazny, ale `email_verified !== true` |
| 403 | `ACCOUNT_SUSPENDED` | Konto zostalo zawieszone przez administratora |
| 403 | `INVITE_REVOKED` | Zaproszenie lub rola zostaly cofniete |
| 403 | `INVITE_EXPIRED` | Zaproszenie przekroczylo date `expiresAt` |
| 403 | `INSUFFICIENT_ROLE` | Rola nie posiada wymaganego uprawnienia |
| 403 | `UNTRUSTED_ORIGIN` | Zly naglowek `Origin` (ochrona CSRF) |
| 405 | - | Nieobslugiwana metoda HTTP (z naglowkiem `Allow`) |
| 409 | `INVITE_DUPLICATE` / `LAST_OWNER_PROTECTED` | Duplikat zaproszenia lub proba usuniecia ostatniego wlasciciela |
| 415 | `INVALID_CONTENT_TYPE` | Wymagany `Content-Type: application/json` |
| 503 | `ADMIN_CONFIG_MISSING` | Brak `FIREBASE_PROJECT_ID` lub pustej allowlisty na serwerze |
| 503 | `AUTH_SERVICE_UNAVAILABLE` | Chwilowa niedostepnosc Google JWKS |

## H. Nowe i zmodyfikowane pliki

- **Nowe:**
  - `.env.example` (udokumentowane zmienne i 15 flag fail-closed, bez sekretow)
  - `src/lib/accessControl.ts`
  - `src/lib/accessApiHandlers.ts`
  - `src/app/api/admin/access/me/route.ts`
  - `src/app/api/admin/access/invites/route.ts`
  - `src/components/AdminAccessManagerTab.tsx`
  - `src/lib/phase23_1AccessControl.test.ts`
  - `docs/PHASE23-1-ACCESS-AND-ADMIN-AUTH.md`
- **Zmodyfikowane:**
  - `src/lib/adminAuth.ts` (wstecznie kompatybilne rozszerzenie `parseAdminAllowlist`, `verifyFirebaseIdToken`, dodane `resolveServerPrincipal`, `requireRoleAuth`)
  - `src/components/AdminDashboardClient.tsx` (handshake z `/api/admin/access/me`, auto-retry z `getIdToken(true)`, karta diagnostyczna bledow, filtrowanie zakladek po uprawnieniach, nowa zakladka **"Dostep i uprawnienia"**)

## I. Panel administratora - nowa zakladka "Dostep i uprawnienia"

Zakladka `AdminAccessManagerTab.tsx` udostepnia:
- karte diagnostyczna serwera (tylko flagi boolowskie: `FIREBASE_PROJECT_ID`, `allowlistConfigured`, `hasOwnerEnv`, aktywna rola - zero sekretow),
- formularz zaproszen e-mail (rola domyslna `ASSISTANT_USER`, `OWNER_ADMIN` widoczne wylacznie dla `OWNER_ADMIN`),
- wyszukiwarke i filtr statusow zaproszen oraz cofanie zaproszen,
- tabele aktywnych rol powiazanych z UID (zmiana roli, zawieszenie, przywrocenie, cofniecie),
- komunikat o odswiezeniu sesji (`"Uprawnienia zostaly zaktualizowane. Odswiezono sesje lub wymagane jest ponowne zalogowanie."`),
- minimal-PII dziennik audytu (`access_audit_log` z maskowanymi adresami e-mail `ab***@domena`).

## J. Audyt bezpieczenstwa i minimalizacja PII

- W logu audytu adresy sa maskowane przez `maskEmailForAudit()`.
- Zadna odpowiedz API nie zwraca wartosci `ADMIN_EMAILS`, `ADMIN_UIDS`, `OWNER_ADMIN_UIDS`, tokenow ani kluczy API.
- Wszystkie endpointy `/api/admin/access/*` ustawiaja `X-Robots-Tag: noindex, nofollow` i `Cache-Control: no-store, private, max-age=0`.
- Proba podszycia sie pod administratora polami `isAdmin: true`, `uid` lub `role` w body jest ignorowana.
- Zweryfikowano testem automatycznym brak znakow `U+2013`/`U+2014` oraz brak prywatnych adresow e-mail wlasciciela w nowych plikach PHASE 23.1.

## K. Ograniczenie trwalosci (Storage note)

`AccessControlStore` dziala aktualnie w pamieci serwera (odpowiednie dla dev i testow). W wieloinstancyjnym srodowisku Cloudflare Workers pelna trwalosc miedzy izolatami wymaga podpiecia kolekcji Firestore (`access_invites`, `user_roles`, `access_audit_log`) po zatwierdzeniu i publikacji zmian `firestore.rules` przez wlasciciela.

## L. Proponowany diff `firestore.rules` (NIE ZASTOSOWANO, NIE OPUBLIKOWANO)

```diff
+    // Phase 23.1 access control collections (server/owner managed only)
+    match /access_invites/{inviteId} {
+      allow read, write: if isAdmin();
+    }
+    match /user_roles/{uid} {
+      allow read: if isSignedIn() && (request.auth.uid == uid || isAdmin());
+      allow write: if isAdmin();
+    }
+    match /access_audit_log/{auditId} {
+      allow read: if isAdmin();
+      allow create: if isAdmin();
+      allow update, delete: if false;
+    }
```

## M. Wyniki testow automatycznych

Polecenie: `npm test` (w tym nowa suita `src/lib/phase23_1AccessControl.test.ts`).
Zakres: 35+ scenariuszy obejmujacych tozsamosc [1-8], role [9-16], zaproszenia [17-25], endpointy i macierz autoryzacji [26-35] oraz higiene kodu.

Wynik:
- **tests: 366**
- **suites: 35**
- **pass: 366**
- **fail: 0**

## N. Wyniki kontroli statycznych i buildu

| Kontrola | Status | Wynik |
| --- | --- | --- |
| `./node_modules/.bin/tsc --noEmit` | **PASS** | 0 bledow |
| `./node_modules/.bin/eslint src` | **PASS** | 0 bledow, 0 ostrzezen |
| `lint_applet` (`eslint`) | **PASS** | 0 bledow, 0 ostrzezen |
| `compile_applet` | **PASS** | Build zakonczony sukcesem |

## O. Testy HTTP na zywo (`http://localhost:3000`)

| Zadanie | Status HTTP | Naglowki bezpieczenstwa | Uwagi |
| --- | --- | --- | --- |
| `GET /api/admin/access/me` (bez tokenu) | **401** | `X-Robots-Tag: noindex, nofollow`, `no-store` | `MISSING_TOKEN`, `authDiag` same bool |
| `GET /api/admin/access/invites` (bez tokenu) | **401** | `X-Robots-Tag: noindex, nofollow`, `no-store` | `MISSING_TOKEN` |
| `PUT /api/admin/access/me` | **405** | `Allow: GET`, `noindex`, `no-store` | Poprawne odrzucenie metody |
| `PUT /api/admin/access/invites` | **405** | `Allow: GET, POST, PATCH, DELETE`, `noindex`, `no-store` | Poprawne odrzucenie metody |
| `GET /admin` | **200** | `X-Robots-Tag: noindex, nofollow`, `no-store` | Czysty render bramki auth |

## P. Weryfikacja przegladarkowa (Playwright)

| Rozdzielczosc | `scrollWidth / innerWidth` | Bledy konsoli | Stan UI |
| --- | --- | --- | --- |
| Desktop `1440x900` | `1440 / 1440` (**PASS**) | 0 bledow | Czysta karta `"Brak konfiguracji Firebase"` (brak `NEXT_PUBLIC_FIREBASE_*` w kontenerze) |
| Mobile `390x844` | `390 / 390` (**PASS**) | 0 bledow | Zero poziomego przepełnienia |

## Q. Macierz PASS / FAIL / BLOCKED / NOT RUN

| Obszar | Status | Szczegoly |
| --- | --- | --- |
| Diagnoza bledu `adminAuth` | **PASS** | Pelna diagnoza 4 warstw i zywe potwierdzenie 503/401 |
| Model rol, normalizacja e-mail, ochrona `OWNER_ADMIN` | **PASS** | Zweryfikowane testami `phase23_1AccessControl.test.ts` |
| Nowe endpointy `/api/admin/access/me` i `/invites` | **PASS** | 401/403/405/409/415/503/200/201 potwierdzone |
| UI `/admin` + zakladka `"Dostep i uprawnienia"` | **PASS** | Kompilacja, ESLint i brak przepełnienia 1440/390 |
| Kompatybilnosc wsteczna (`adminAuth.test.ts` i fazy 18-23) | **PASS** | 366/366 testow zielonych |
| Testy z realnym Firestore Emulator | **BLOCKED** | Brak Java 21+ w kontenerze (`NO_JAVA`) |
| Testy na prawdziwym koncie Google/Firebase w produkcji | **NOT RUN** | Wymaga konfiguracji zmiennych w Cloudflare Workers |
| Trwalosc zaproszen w Firestore (multi-isolate) | **NOT RUN** | Wymaga zatwierdzenia i publikacji diffu `firestore.rules` |
| Deploy produkcyjny / zmiany DNS / Cloudflare | **NOT RUN** | Wylaczone z zakresu PHASE 23.1 |

## R. Wymagane dzialania wlasciciela (Cloudflare Workers i Firebase)

Aby usunac blad **"Brak konfiguracji uprawnien administratora po stronie serwera"** na produkcji (`calcupdf.com`):

1. W **Cloudflare Workers -> Settings -> Variables and Secrets** skonfiguruj:
   - `FIREBASE_PROJECT_ID` (ID projektu Firebase, zgodne z `NEXT_PUBLIC_FIREBASE_PROJECT_ID`),
   - `OWNER_ADMIN_UIDS` (Twoj niezmienny Firebase UID z Firebase Auth -> Users),
   - opcjonalnie `OWNER_ADMIN_EMAILS` / `ADMIN_UIDS` / `ADMIN_EMAILS`.
2. Dla srodowiska lokalnego skopiuj `.env.example` do `.env.local` i uzupelnij powyzsze wartosci (bez commitowania `.env.local`).
3. Po sprawdzeniu na panelu `/admin` kliknij **"Sprawdz ponownie"** (wymusza swiezy token `getIdToken(true)`).
4. Zdecyduj, czy zatwierdzasz i publikujesz proponowany diff `firestore.rules` z sekcji L (dla trwalego zapisu zaproszen miedzy izolatami Workerow).

## S. Ochrona zakresu i zakazy

- NIE wykonano `wrangler deploy` ani `firebase deploy`.
- NIE zmodyfikowano ani nie opublikowano `firestore.rules`.
- NIE zmodyfikowano `wrangler.jsonc`, DNS ani sekretow.
- NIE oslabiono `adminAuth` ani weryfikacji `email_verified`.
- NIE usunieto zadnej istniejacej zakladki panelu `/admin`.
- Zachowano zasade krotkiego lacznika ASCII `-` w nowych plikach PHASE 23.1.

## T. Koncowy werdykt

**CONDITIONAL GO - CODE FIXED, EXTERNAL CONFIGURATION REMAINS**

Kod serwerowy i UI naprawy autoryzacji oraz zarzadzania zaproszeniami sa kompletne, przetestowane (366/366 PASS) i bezpieczne (fail-closed). Odblokowanie uprawnien administratora na produkcji wymaga wylacznie ustawienia zmiennych srodowiskowych Firebase w Cloudflare Workers (sekcja R), a nastepnie decyzji wlasciciela o wdrozeniu trwalego zapisu zaproszen w Firestore.
