# CALCUPDF STUDIO - PHASE 20: ASSISTANT STUDIO

**Data raportu:** 2026-12-24  
**Zakres:** Personal AI Assistant Creator, User Access Management (UID-based), One Free Assistant Per Account, Atomic Persistence & Phase 19 Provider Catalog Compatibility  
**Status wydania:** **CONDITIONAL GO** (kod, testy jednostkowe/bezpieczenstwa, lint, build produkcyjny i QA wielorozdzielczosciowe PASS; publikacja i testy emulatora Firestore Rules wymagaja recznego uruchomienia w srodowisku z Java 21+)  
**Deploy produkcyjny / zmiana `firestore.rules` / zmiana DNS lub sekretow:** **NIE WYKONANO**

---

## A. Podsumowanie wykonawcze (Executive Summary)

W ramach PHASE 20 wdrozone zostalo kompletne **Assistant Studio** dla CalcuPDF Studio:
1. **Zarzadzanie dostepem po Firebase UID** - administrator przyznaje, zawiesza, przywraca i cofa dostep do `/asystenci-ai` w zintegrowanej zakladce `Asystenci AI - Dostep` w `/admin`, bez masowego listowania kont Firebase Auth i z pelnym Audit Logiem.
2. **Regula 1 darmowy asystent na konto (UID)** - atomowy zapis na kluczu dokumentu `assistant_profiles/{uid}` (z warunkiem `currentDocument.exists=false` po stronie Firestore REST oraz blokada w `assistant_access/{uid}`), odporny na rownolegle wyscigi (`Promise.all`), z nieograniczona edycja zapisanego profilu, archiwizacja bez odzyskiwania slotu oraz audytowanym resetem dostepnym wylacznie dla administratora.
3. **5-etapowy kreator Assistant Studio + Podsumowanie + Podglad wygladu** - przyjazny interfejs Warm Editorial bez prompt engineeringu, ze strukturalnym edytorem FAQ (limit 20 pozycji), komunikatami prywatnosci, potwierdzeniem wykorzystania jedynego darmowego miejsca oraz jawnym statycznym podgladem wygladu (zero udawanego czatu AI i zero wywolan Gemini/Groq).
4. **Kompatybilnosc z PHASE 19 (AI Provider Manager)** - opcjonalny wybor publicznego ID modelu walidowany wylacznie przeciwko `AI_MODEL_CATALOG`; zero kluczy API, zero `secretReference`, zero niestandardowych endpointow w profilu uzytkownika.

---

## B. Checkpoint PHASE 19 i audyt startowy (Stage 0)

- **Checkpoint PHASE 19 utworzony poza `public/`:** `.checkpoints/phase19-checkpoint-2026-12-24/` (25 MB).
- **Weryfikacja braku sekretow w checkpoincie:** 0 plikow `.env*`, `.key`, `.pem`.
- **Sprzatanie `public/assets/aistudio/`:** zalacznik promptu przeniesiony do `.checkpoints/phase20-prompt-attachment.txt`; `public/` zawiera wylacznie dopuszczone zasoby produkcyjne (0 plikow AI Studio).
- **Srodowisko Java / Emulator:** `java: not found` - brak JRE w kontenerze, dlatego uruchomienie Firestore Emulatora jest rzetelnie oznaczone jako **BLOCKED** (przygotowano kompletny 18-scenariuszowy skrypt `scripts/test-firestore-assistant-studio-rules.mjs`).
- **Kontrakty PHASE 19 zweryfikowane:** `AI_PROVIDER_REGISTRY`, `AI_MODEL_CATALOG`, `ALLOWLISTED_SECRET_BINDINGS`, `AdminAiProviderManager`, `/api/admin/ai-providers/*` pozostaly nienaruszone i w pelni kompatybilne.

---

## C. Nawigacja, trasy i polityka indeksowania (SEO / Privacy)

| Trasa / Endpoint | Typ | Indeksowanie / Naglowki | Stan |
| :--- | :--- | :--- | :--- |
| `/asystenci-ai` | Strona chroniona | `<meta name="robots" content="noindex, nofollow">`, brak w `/sitemap.xml`, zero danych prywatnych w SSR | PASS |
| `/admin` | Panel administratora | `noindex, nofollow`, brak w `/sitemap.xml`, dodana zakladka `Asystenci AI - Dostep` | PASS |
| `/api/ai-assistants/access` | GET (Firebase Bearer) | `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, private, max-age=0` | PASS |
| `/api/ai-assistants/profile` | GET / POST / PATCH | `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, private, max-age=0` | PASS |
| `/api/admin/assistants/access` | GET / POST (Admin RS256) | `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, private, max-age=0` | PASS |
| `/api/admin/assistants/profile` | GET `?uid=` (Admin RS256) | `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, private, max-age=0` | PASS |

- **Pozycja w nawigacji (`SiteNavbar.tsx` i `Navbar.tsx`):** `Asystenci AI` znajduje sie bezposrednio za `Konfiguratory`.
- **Stan wizualny w nawigacji:** dla gosci i kont bez dostepu widoczna jest ikona klodki (`Lock`) + subtelna etykieta `BETA` (na `xl+`); dla zalogowanych uzytkownikow po weryfikacji serwerowej `/api/ai-assistants/access` ikona zmienia sie na odblokowana (`Sparkles`). Nigdy nie wykorzystuje `localStorage` jako zrodla uprawnien.

---

## D. Model uwierzytelniania i 6 stanow dostepu

Identyfikatorem podstawowym jest **Firebase UID** z kryptograficznie zweryfikowanego tokena JWT RS256 (`requireSignedInFirebaseUser` oparty o `adminAuth.ts` + Google JWKS). E-mail sluzy wylacznie informacyjnie i wymaga `email_verified === true`.

| Stan | Odpowiedz serwera | Widok na `/asystenci-ai` |
| :--- | :--- | :--- |
| 1. `guest` (niezalogowany) | `401` | Ekran zamkniety + przycisk logowania Google |
| 2. `not_granted` | `403`, `accessStatus: "not_granted"` | Informacja o braku dostepu + kopiowalny identyfikator **Firebase UID** do przekazania administratorowi |
| 3. `suspended` | `403`, `accessStatus: "suspended"` | Komunikat o czasowym zawieszeniu z potwierdzeniem zachowania zapisanego profilu |
| 4. `revoked` | `403`, `accessStatus: "revoked"` | Komunikat o cofnieciu dostepu z informacja, ze profil nie zostal utracony |
| 5. `user_active` | `200`, `access: "user_active"` | Pelny dostep do Assistant Studio (kreator 5-etapowy / podglad / edycja / archiwizacja) |
| 6. `admin_preview` | `200`, `access: "admin_preview"`, `isAdmin: true` | Pelny dostep do Assistant Studio + skrot do `/admin` + przelacznik podgladu architektury PHASE 18 |

---

## E. Model danych i wersjonowanie schematu (`schemaVersion = 1`)

Zdefiniowano w `src/lib/assistantStudioTypes.ts`:
1. **`assistant_access/{uid}`** (`AssistantAccessRecord`): `uid`, `email`, `status` (`not_granted | active | suspended | revoked`), `entitlementSlots` (`1`), `entitlementConsumed` (`boolean`), `entitlementGeneration` (`number`), `grantedAt`, `grantedBy`, `updatedAt`, `updatedBy`, `reason`, `entitlementResetAt`, `entitlementResetBy`, `entitlementResetReason`.
2. **`assistant_profiles/{uid}`** (`AssistantProfileRecord`): `ownerUid` (zawsze z JWT `sub`), `assistantId` (`asst_<uidPrefix>_g<gen>`), `schemaVersion: 1`, `entitlementGeneration`, `status` (`draft | active | archived`), `runtimeStatus: "profile_saved_runtime_pending"`, `profile` (`AssistantProfileConfig`), `createdAt`, `updatedAt`, `archivedAt`.
3. **`assistant_admin_audit/{operationId}`** (`AssistantAdminAuditEntry`): `operationId`, `actorUid`, `targetUid`, `action`, `oldStatus`, `newStatus`, `reason`, `timestamp`.

---

## F. Regula "1 darmowy asystent na konto" i atomowosc (Anti-Race-Condition)

- **Klucz deterministyczny:** kazde konto ma dokladnie jeden dokument profilu `assistant_profiles/{uid}`.
- **Warunek atomowy DB:** adapter `FirestoreRestAssistantStore.createProfileAtomic` wysyla zapis z parametrem `currentDocument.exists=false` (w pamieci `InMemoryAssistantStore` realizuje identyczny atomowy lock synchroniczny).
- **Weryfikacja rownoleglosci (`Promise.all`):** dwa jednoczesne zadania `POST /api/ai-assistants/profile` dla tego samego UID zawsze daja wynik `[201, 409]` i dokladnie 1 dokument w bazie.
- **Edycja bez zuzycia slotu:** `PATCH /api/ai-assistants/profile` aktualizuje istniejacy profil wielokrotnie bez zmiany `ownerUid` ani `entitlementGeneration`.
- **Archiwizacja bez zwrotu slotu:** `PATCH { action: "archive" }` ustawia `status: "archived"`, a `entitlementConsumed` pozostaje `true`; kolejna proba `POST` zwraca `409 ENTITLEMENT_ALREADY_CONSUMED`.
- **Audytowany reset przez administratora:** wylacznie `POST /api/admin/assistants/access { action: "reset_entitlement", reason: "..." }` usuwa poprzedni dokument profilu, ustawia `entitlementConsumed = false`, zwieksza `entitlementGeneration + 1` i zapisuje wpis w `assistant_admin_audit`.

---

## G. Architektura 5-etapowego kreatora Assistant Studio

Komponent `src/components/AssistantStudioWizard.tsx` prowadzi uzytkownika przez 5 krokow + podsumowanie:
1. **Krok 1 - Tozsamosc:** nazwa asystenta, kategoria roli (7 gotowych + wlasna), opis roli, wariant kolorystyczny awatara.
2. **Krok 2 - Zakres pomocy:** presety zadan (`tasks`), dodatkowe zadania, szczegolowy opis obowiazkow.
3. **Krok 3 - Klient i styl:** odbiorcy docelowi, cechy stylu komunikacji, poziom formalnosci (`formal | neutral | casual`), jezyk odpowiedzi (`pl | en | pl_en | other_future`).
4. **Krok 4 - Wiedza i firma:** opis firmy, oferta, produkty/uslugi, kluczowe informacje, cennik orientacyjny, kontakt, obszar dzialania, **dynamiczny edytor FAQ** (dodawanie, edycja, zmiana kolejnosci gora/dol, usuwanie, twardy limit 20 wpisow) oraz jawne ostrzezenie prywatnosci (nie wpisywac hasel, PESEL, numerow kart ani kluczy API).
5. **Krok 5 - Zasady i powitanie:** wiadomosc powitalna, presety zasad bezpieczenstwa (guardrails), wlasne ograniczenia, zachowanie poza zakresem, tematy do eskalacji do czlowieka oraz opcjonalny wybor publicznego modelu z katalogu PHASE 19 (`APPROVED_PUBLIC_MODELS`).
6. **Krok 6 - Podsumowanie i modal potwierdzenia:** przeglad wszystkich sekcji + obowiazkowy modal potwierdzajacy wykorzystanie jedynego darmowego miejsca przed finalnym zapisem (`POST`) lub zapis szkicu (`draft`).

---

## H. Podglad zapisanego profilu i uczciwy komunikat Runtime (Zero Fake AI)

Komponent `src/components/AssistantProfileView.tsx`:
- Wyswietla status profilu (`Profil utworzony` / `Szkic` / `Zarchiwizowany`), metadane dat i wszystkie zapisane sekcje.
- Pokazuje wyrazny, uczciwy baner: **`Profil utworzony - silnik rozmow zostanie aktywowany w kolejnym etapie.`**
- Udostepnia modal **`Podglad wygladu asystenta`** (statyczna wizualizacja karty powitalnej, przykladowych pytan z FAQ i zablokowanego pola wpisywania z komunikatem o braku aktywnego czatu).
- **Zero wywolan Gemini/Groq**, zero udawanych odpowiedzi AI, zero sztucznych statystyk tokenow lub uptime.

---

## I. Panel Administratora - Asystenci AI - Dostep (`/admin`)

Komponent `src/components/AdminAssistantAccessTab.tsx` osadzony w `AdminDashboardClient.tsx` bezposrednio obok `AI Provider Manager`:
- **Karty KPI:** Aktywni, Zawieszeni, Cofnieci, Profile AI.
- **Formularz przyznawania dostepu po Firebase UID:** `targetUid` (walidowany 6-128 znakow), opcjonalny `targetEmail`, obowiazkowy `reason` do Audit Logu.
- **Tabela 8 kolumn:** `Firebase UID`, `E-mail`, `Status dostepu`, `Asystent utworzony`, `Status asystenta`, `Data przyznania`, `Ostatnia aktualizacja`, `Akcje`.
- **Akcje i modale potwierdzenia:** `Zawies`, `Przywroc`, `Cofnij` (z potwierdzeniem zachowania danych profilu), `Podglad` (modal tylko do odczytu z `<AssistantProfileView readOnly />` + wpis audytowy `view_profile`) oraz `Reset slotu` (modal z ostrzezeniem i wymaganym powodem).
- **Tabela Audit Logu:** ostatnie 80 operacji (`Czas`, `Akcja`, `Target UID`, `Zmiana statusu`, `Powod`, `Operation ID`).
- **Uczciwa obsluga nieopublikowanych regul:** w razie `403` z Firestore REST (`FIRESTORE_RULES_PENDING`) panel wyswietla czytelny komunikat bez oszukiwania lokalnym stanem.

---

## J. Zabezpieczenia API i ochrona przed naduzyciami

Zaimplementowane w `src/lib/assistantApiHandlers.ts`:
1. **Kryptograficzna weryfikacja JWT RS256** (Google JWKS, `iss`, `aud`, `exp`, `iat`, `sub`, `email_verified`) na kazdym zadaniu.
2. **Pochodzenie UID:** `callerUid` pochodzi wylacznie z tokena JWT `sub`; jakiekolwiek pole `ownerUid`, `isAdmin`, `hasAssistantAccess`, `accessGranted`, `entitlement`, `entitlementSlots`, `role`, `plan`, `secretReference`, `baseUrl` w ciele zadania konczy sie natychmiastowym `400`.
3. **Izolacja miedzy kontami:** parametr `?uid=` rozny od UID wywolujacego na `/api/ai-assistants/profile` jest odrzucany kodem `403 CROSS_TENANT_FORBIDDEN`.
4. **Ochrona przed sekretami w polach tekstowych:** wszystkie pola konfiguracji (w tym FAQ i notatki firmowe) przechodza przez `assertNoForbiddenClientFields` + `containsRawSecretPattern` (blokuje wzorce `AIzaSy...`, `gsk_...`, `sk-...`, `xai-...`).
5. **CSRF / Origin check:** wszystkie zadania `POST` i `PATCH` wymagaja zaufanego naglowka `Origin` (`isTrustedAdminOrigin`).
6. **Limity i rozmiar payloadu:** `Content-Type: application/json` (`415`), strumieniowo ograniczony odczyt JSON do 36 KB (`MAX_ASSISTANT_PAYLOAD_BYTES = 32 KB` dla konfiguracji) oraz rate limiting per IP i per UID.
7. **Bezpieczne logi:** zero tresci profili firmowych/FAQ i zero sekretow w logach; UID skracany do prefiksu 8 znakow w `logApiEvent`.

---

## K. Propozycja minimalnych regul Firestore (NIE WDRAZANO DO `firestore.rules`)

Zgodnie z zasada zamrozenia produkcji plik `firestore.rules` w repozytorium **nie zostal zmodyfikowany ani opublikowany**. Ponizej znajduje sie minimalny, bezpieczny blok do recznego dodania i przetestowania przez wlasciciela w emulatorze przed publikacja w Firebase Console:

```firestore
// PHASE 20 PROPOSAL - ADD INSIDE match /databases/{database}/documents { ... }
// BEFORE THE FINAL catch-all `match /{document=**} { allow read, write: if false; }`

function isVerifiedUser() {
  return request.auth != null
    && request.auth.uid != null
    && request.auth.token.email_verified == true;
}

function isAssistantAdmin() {
  return isVerifiedUser() && (
    request.auth.token.admin == true
    || isAdmin()
  );
}

// 1. Access & entitlement control (only admin writes; user reads only own doc)
match /assistant_access/{uid} {
  allow get: if isAssistantAdmin() || (isVerifiedUser() && request.auth.uid == uid);
  allow list: if isAssistantAdmin();
  allow create, update, delete: if isAssistantAdmin();
}

// 2. Single free assistant profile per Firebase UID (strict tenant isolation)
match /assistant_profiles/{uid} {
  allow get: if isAssistantAdmin() || (isVerifiedUser() && request.auth.uid == uid);
  allow list: if isAssistantAdmin();

  allow create: if isAssistantAdmin() || (
    isVerifiedUser()
    && request.auth.uid == uid
    && request.resource.data.ownerUid == request.auth.uid
    && exists(/databases/$(database)/documents/assistant_access/$(request.auth.uid))
    && get(/databases/$(database)/documents/assistant_access/$(request.auth.uid)).data.status == "active"
    && get(/databases/$(database)/documents/assistant_access/$(request.auth.uid)).data.entitlementConsumed == false
  );

  allow update: if isAssistantAdmin() || (
    isVerifiedUser()
    && request.auth.uid == uid
    && resource.data.ownerUid == request.auth.uid
    && request.resource.data.ownerUid == resource.data.ownerUid
    && request.resource.data.entitlementGeneration == resource.data.entitlementGeneration
    && exists(/databases/$(database)/documents/assistant_access/$(request.auth.uid))
    && get(/databases/$(database)/documents/assistant_access/$(request.auth.uid)).data.status == "active"
  );

  // User cannot hard-delete own profile to bypass the 1-free-assistant limit
  allow delete: if isAssistantAdmin();
}

// 3. Admin audit trail (admin only, append-oriented)
match /assistant_admin_audit/{operationId} {
  allow read, create: if isAssistantAdmin();
  allow update, delete: if false;
}
```

---

## L. Testy Firestore Emulatora (18 scenariuszy - status BLOCKED lokalnie)

- **Plik testowy:** `scripts/test-firestore-assistant-studio-rules.mjs` (18 scenariuszy odpowiadajacych wymaganiom sekcji 7.4: brak autoryzacji, brak samo-nadania dostepu, izolacja miedzy UID A i B, blokada drugiego profilu, blokada zmiany `ownerUid`, blokada hard-delete przez uzytkownika, blokada dla `suspended` i `revoked`, ochrona `assistant_admin_audit`, reset przez admina).
- **Status lokalny w kontenerze:** **BLOCKED** (brak `java` 21+ w kontenerze). Uruchomienie skryptu bez `FIRESTORE_EMULATOR_HOST` zwraca czysty komunikat `SKIP`.
- **Komenda CI / lokalna u wlasciciela (z Java 21+ i `firebase-tools`):**
  ```bash
  firebase emulators:exec --only firestore "node scripts/test-firestore-assistant-studio-rules.mjs --strict"
  ```

---

## M. Wyniki testow jednostkowych, bezpieczenstwa i regresji

- **TypeScript (`./node_modules/.bin/tsc --noEmit`):** **PASS** (0 bledow).
- **Testy jednostkowe i bezpieczenstwa (`npm test`):** **327 / 327 PASS** (0 bledow, 34 zestawy, w tym nowy zestaw `src/lib/phase20AssistantStudio.test.ts`).
- **ESLint (`./node_modules/.bin/eslint src`):** **PASS** (0 bledow, 0 ostrzezen).
- **Next.js Production Build (`NODE_ENV=production ./node_modules/.bin/next build`):** **PASS** (92 / 92 tras zbudowanych poprawnie).

### Pokrycie macierzy testowej `phase20AssistantStudio.test.ts`:
1. Auth: guest `401`, unverified email `403`, `not_granted` `403`, `active` `200`, `admin_preview` `200` - **PASS**.
2. Entitlement & Concurrency: 1. utworzenie `201`, 2. utworzenie `409`, rownolegly wyscig `Promise.all` -> `[201, 409]` (1 profil w bazie), edycja bez zuzycia slotu `200`, archiwizacja utrzymuje slot zuzyty (`409` przy ponownym `POST`), reset bez powodu `400`, reset z powodem + Audit Log `200` + utworzenie generacji 2 `201` - **PASS**.
3. Isolation & Revocation: cross-tenant `?uid=userB` `403`, spoofing `ownerUid` / `isAdmin` `400`, zwykle konto na `/api/admin/assistants/*` `403`, `suspended` i `revoked` blokuja odczyt/edycje przy zachowaniu profilu dla podgladu admina i przywrocenia - **PASS**.
4. Validation & Security: FAQ > 20 odrzucone, klucz API w tresci odrzucony, niezatwierdzony model odrzucony, obcy `Origin` `403`, nie-JSON `415` - **PASS**.
5. Regression: zero znakow `U+2013`/`U+2014` i zero zahardkodowanych adresow `@gmail.com` w plikach PHASE 20 - **PASS**.

---

## N. Audyt HTTP, naglowkow i skan artefaktow produkcyjnych

Uruchomiono serwer produkcyjny `next start -p 3002`:
- Trasy publiczne (`/`, `/asystenci-ai`, `/admin`, `/generator-faktur`, `/generator-cmr`, `/kalkulator-plytek`, `/blog`, `/sitemap.xml`, `/robots.txt`): wszystkie **HTTP 200**.
- Endpointy chronione bez tokena / z obcym Origin / niedozwolona metoda:
  - `GET /api/ai-assistants/access` -> `401` + `X-Robots-Tag: noindex, nofollow`
  - `GET /api/ai-assistants/profile` -> `401` + `X-Robots-Tag: noindex, nofollow`
  - `POST /api/ai-assistants/profile` -> `403` + `X-Robots-Tag: noindex, nofollow`
  - `PATCH /api/ai-assistants/profile` -> `403` + `X-Robots-Tag: noindex, nofollow`
  - `DELETE /api/ai-assistants/profile` -> `405` + `X-Robots-Tag: noindex, nofollow`
  - `GET /api/admin/assistants/access` -> `401` + `X-Robots-Tag: noindex, nofollow`
  - `POST /api/admin/assistants/access` -> `403` + `X-Robots-Tag: noindex, nofollow`
  - `GET /api/admin/assistants/profile?uid=...` -> `401` + `X-Robots-Tag: noindex, nofollow`
- `/sitemap.xml` wyklucza `/asystenci-ai` i `/admin`: **PASS**.
- Skan `.next/static` na wzorce kluczy API (`AIzaSy`, `gsk_`, `sk-`, `xai-`): **0 trafien (PASS)**.
- `public/` allowlist: **0 plikow AI Studio / tymczasowych (PASS)**.

---

## O. Weryfikacja wielorozdzielczosciowa w przegladarce (Playwright QA)

Przetestowano 3 trasy (`/asystenci-ai`, `/admin`, `/`) na 5 rozdzielczosciach (`1440x900`, `1024x768`, `768x1024`, `390x844`, `360x740`) w pojedynczej sesji Chromium przeciwko buildowi produkcyjnemu `next start`:
- **Horizontal overflow (`scrollWidth - innerWidth`):** `0 px` we wszystkich 15 przypadkach (15/15 PASS).
- **Bledy konsoli i wyjatki strony (`consoleErrors`, `pageErrors`):** `0` we wszystkich 15 przypadkach (15/15 PASS).
- **Dlugie myslniki (`U+2013` / `U+2014`) w wyrenderowanym tekscie:** `0` we wszystkich 15 przypadkach (15/15 PASS).
- **Ikona klodki w nawigacji dla goscia na `/asystenci-ai`:** obecna na wszystkich rozdzielczosciach (15/15 PASS).

---

## P. Dostepnosc (Accessibility) i stylistyka Warm Editorial

- Zachowano palete Warm Editorial (`#F6F3EE`, `#20252B`, `#E98636`, `#A94D0E`, `#DCE8E6`, `#1F4E4A`).
- Wszystkie modale (potwierdzenie zapisu 1 darmowego asystenta, archiwizacja, podglad wygladu, akcje administratora, podglad profilu admina) posiadaja `role="dialog"`, `aria-modal="true"`, etykiety `aria-label` oraz zamykanie klawiszem `Escape`.
- Przyciski i kontrolki zachowuja minimalne cele dotykowe, czytelny kontrast, widoczne stany `focus-visible` oraz wsparcie `motion-reduce`.
- Caly kod UI i dokumentacji PHASE 20 uzywa wylacznie ASCII `-`.

---

## Q. Kompatybilnosc z PHASE 19 (AI Provider Manager) i gotowosc pod PHASE 21

- `AssistantProfileConfig.preferredModelId` dopuszcza wylacznie `null` albo publiczne `modelId` z `AI_MODEL_CATALOG` (`src/lib/aiProviderRegistry.ts`).
- Zaden sekret ani nazwa bindingu sekretu (`GEMINI_API_KEY`, `GROQ_API_KEY`, `secretReference`) nie trafia do dokumentu profilu uzytkownika ani do przegladarki.
- W PHASE 21 silnik czatu bedzie mogl bezposrednio odczytac `assistant_profiles/{uid}` (`schemaVersion: 1`), polaczyc preferowany publiczny model z konfiguracja providera z PHASE 19 i uruchomic rozmowy bez migracji schematu.

---

## R. Zgodnosc z istniejacymi funkcjami CalcuPDF (Regresja)

- **Lisek AI (`/api/ai`):** niezmieniony, dziala niezaleznie.
- **Generatory faktur, ofert, CMR, protokolow, umow i kalkulatory:** nietkniete, wszystkie 304+ testy regresyjne z faz 08-19 przechodza bez zmian.
- **Format backupu (`workspaceBackup`):** nietkniety (5/5 testow PASS).
- **Blog i EN:** nietkniete.

---

## S. Lista utworzonych i zmodyfikowanych plikow

### Nowe pliki:
- `src/lib/assistantStudioTypes.ts`
- `src/lib/assistantAuth.ts`
- `src/lib/assistantEntitlement.ts`
- `src/lib/assistantFirestoreRest.ts`
- `src/lib/assistantApiHandlers.ts`
- `src/app/api/ai-assistants/profile/route.ts`
- `src/app/api/admin/assistants/access/route.ts`
- `src/app/api/admin/assistants/profile/route.ts`
- `src/components/AssistantStudioWizard.tsx`
- `src/components/AssistantProfileView.tsx`
- `src/components/AdminAssistantAccessTab.tsx`
- `src/lib/phase20AssistantStudio.test.ts`
- `scripts/test-firestore-assistant-studio-rules.mjs`
- `docs/PHASE20-ASSISTANT-STUDIO.md`

### Zaktualizowane pliki:
- `src/lib/aiAssistantsContracts.ts`
- `src/lib/aiAssistantsAccessHandler.ts`
- `src/components/AiAssistantsPageClient.tsx`
- `src/components/SiteNavbar.tsx`
- `src/components/Navbar.tsx`
- `src/components/AdminDashboardClient.tsx`
- `docs/AI-ASSISTANTS-ARCHITECTURE.md`

---

## T. Jawne ryzyka, ograniczenia i elementy BLOCKED

1. **Firestore Rules (BLOCKED do dzialania wlasciciela):** kolekcje `assistant_access`, `assistant_profiles` i `assistant_admin_audit` wymagaja dodania proponowanych regul w Firebase Console po ich przetestowaniu w emulatorze (obecny catch-all `allow read, write: if false;` zwraca bezpieczne `FIRESTORE_RULES_PENDING`).
2. **Testy Firestore Emulatora (BLOCKED w tym kontenerze):** brak Java 21+ w kontenerze AI Studio - do uruchomienia lokalnie lub w CI przez `scripts/test-firestore-assistant-studio-rules.mjs --strict`.
3. **Silnik rozmow AI (poza zakresem PHASE 20):** celowo odroczony do PHASE 21; UI informuje o tym uzytkownika wprost.
4. **Rate limiting w pamieci instancji:** dziala per instancja Worker/Node; przed szerokim otwarciem bety zalecana jest regulacja Cloudflare WAF Rate Limiting dla `/api/ai-assistants/*` i `/api/admin/assistants/*`.

---

## U. Dzialania wymagane po stronie wlasciciela przed uruchomieniem produkcyjnym

1. Zainstalowac/uruchomic Java 21+ + `firebase-tools` lokalnie lub w CI i wykonac:
   `firebase emulators:exec --only firestore "node scripts/test-firestore-assistant-studio-rules.mjs --strict"` (po tymczasowym dodaniu bloku z sekcji K do testowej kopii regul).
2. Po uzyskaniu `18/18 PASS` opublikowac zaktualizowane reguly w Firebase Console -> Firestore -> Rules.
3. Upewnic sie, ze w Cloudflare Workers ustawiono `FIREBASE_PROJECT_ID` oraz `ADMIN_UIDS` / `ADMIN_EMAILS`.
4. Po deployu zweryfikowac na zywo: zalogowanie testowym kontem Google -> skopiowanie UID z `/asystenci-ai` -> przyznanie dostepu w `/admin` -> utworzenie i edycja 1 darmowego asystenta -> weryfikacja blokady drugiego asystenta -> test zawieszenia/przywrocenia/resetu slotu.

---

## V. Plan przejscia do PHASE 21 (Live Chat Runtime & Quotas)

1. Implementacja endpointu rozmow `/api/ai-assistants/chat` korzystajacego z zapisanego `assistant_profiles/{uid}` oraz wybranych dostawcow/kluczy z PHASE 19 (`AI Provider Manager`).
2. Kompilacja bezpiecznego system promptu po stronie serwera z rozdzieleniem instrukcji systemowych od danych FAQ uzytkownika.
3. Dzienny i miesieczny licznik zuzycia (`ai_usage_ledger`) z twardymi limitami tokenow i kosztow per konto.

---

## W. Koncowy werdykt wydania (Release Gate Verdict)

- **Kod aplikacji, bezpieczenstwo API, atomowosc limitu 1 asystenta, UI, testy jednostkowe (327/327), TypeScript, ESLint, Next.js Build (92/92) i Playwright QA (15/15):** **PASS**
- **Firestore Rules Emulator & publikacja regul w Firebase Console:** **BLOCKED (wymaga Java 21+ i recznej akcji wlasciciela)**
- **Werdykt koncowy PHASE 20:** **CONDITIONAL GO**

---

## Aktualizacja Mega Rebuild Phase 2 (2026-12-25)

- **8-krokowy Assistant Studio Wizard (`src/components/AssistantStudioWizard.tsx`):** rozszerzono kreator o 7 szybkich presetow branzowych (`src/lib/assistantRolePresets.ts`), 12 nietechnicznych parametrow stylu odpowiedzi (`AssistantStyleSettings`), synchronizacje profilu firmy (`save_business_profile` z realna persystencja Firestore REST), wbudowany panel bazy wiedzy RAG oraz krok podgladu promptu i testu piaskownicy.
- **Two-Panel AI Workspace (`src/components/AssistantWorkspaceView.tsx`):** po utworzeniu asystenta `/asystenci-ai` otwiera nowoczesny dwupanelowy workspace (historia rozmow z wyszukiwaniem, zmiana nazwy, archiwizacja i usuwaniem po lewej; czat testowy z bezpiecznym Markdownem i cytatami RAG po prawej; szuflada mobilna ponizej `lg`).
- **Usuniecie klientowego bypassu dostepu:** `AiAssistantsPageClient.tsx` nie korzysta juz z `hasAssistantEmailAccess`; jedynym zrodlem prawdy jest serwerowe `/api/ai-assistants/access`.

