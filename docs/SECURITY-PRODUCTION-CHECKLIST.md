# CalcuPDF.com — Checklista Bezpieczeństwa Produkcyjnego (Phase 08)

Ten dokument jest listą wdrożeniową dla właściciela projektu (NIE był uruchamiany na produkcji).

## 1. Cloudflare WAF Rate Limiting (warstwa brzegowa)

> **Ważna uwaga techniczna (fetch JSON):** NIE stosuj reguły `Managed Challenge` na endpointach JSON wywoływanych przez `fetch()` (np. `/api/contact`, `/api/ai`, `/api/vat-check`, `/api/iban-check`, `/api/ksef/validate`, `/api/nbp`). Przeglądarkowe wyzwanie Cloudflare HTML łamie parsowanie odpowiedzi JSON i powoduje błędy UX.
>
> Zamiast `Managed Challenge` na API stosuj:
> - **Akcja `Block` (HTTP 429)** z hojnymi progami pod wspólne adresy IP NAT/LTE;
> - oraz ewentualnie **Cloudflare Turnstile** w warstwie UI (dla formularza `/kontakt`), jeśli pojawi się spam.

| Endpoint | Metoda | Proponowany limit (per IP) | Akcja | Wyjątek / Uwaga |
| --- | --- | --- | --- | --- |
| `/api/ai` | POST | 20 req / 1 min (lub 60 / 10 min) | Block (429) | Uwzględnia biura na wspólnym NAT/LTE |
| `/api/contact` | POST | 10 req / 10 min | Block (429) | Brak `Managed Challenge` (nie psuje `fetch()` JSON) |
| `/api/vat-check` | GET | 30 req / 1 min | Block (429) | Ochrona przed masowym skanowaniem NIP |
| `/api/iban-check` | GET | 30 req / 1 min | Block (429) | Publiczna walidacja IBAN |
| `/api/nbp` | GET | 60 req / 1 min | Block (429) | Wykorzystuje też cache edge |
| `/api/ksef/validate` | POST | 20 req / 1 min | Block (429) | Guard XML max depth/nodes w kodzie |
| `/api/backup/validate` | POST | 15 req / 1 min | Block (429) | Walidacja kopii lokalnych |
| `/api/admin/*` | GET/POST | 20 req / 5 min | Block (429) | Dodatkowo wymaga Firebase RS256 ID Token |
| `/api/telegram-webhook` | POST | **Wyłączone ogólne wyzwanie JS**; 120 req / 1 min | Block (429) tylko przy zalaniu | **Wyjątek od bot-challenge** — Telegram wymaga HTTP 200/401/503 |
| `/api/tally-webhook` | POST | **Wyłączone ogólne wyzwanie JS**; 60 req / 1 min | Block (429) tylko przy zalaniu | **Wyjątek od bot-challenge** — Tally nie rozwiązuje CAPTCHA |
| `/api/pdf` | POST | Wycofany (`410 Gone`) | — | PDF generowany 100% lokalnie w przeglądarce |

### Kolejność wdrażania reguł WAF
1. Na planie **Enterprise** utwórz reguły w trybie **Log / Simulate** na 48-72 godziny; na planach **Free / Pro / Business** (gdzie akcja `Log` w Rate Limiting nie jest dostępna) zacznij od akcji `Block` z konserwatywnym progiem początkowym i monitoruj **Security Events** przez 48-72 godziny.
2. Sprawdź w Cloudflare Security Events, czy ruch NAT/LTE oraz webhooki Telegram/Tally nie generują false-positive.
3. Po weryfikacji dostosuj docelowe progi dla akcji `Block` (HTTP 429).

---

## 2. Limity wydatków (Hard Spending Caps) i alerty

| Dostawca | Działanie wymagane w panelu dostawcy | Zalecany próg |
| --- | --- | --- |
| **Google Gemini API** | Ustaw budget alert + quota cap (RPM/TPM/RPD) w Google Cloud Billing | Alert 50% / 80% / 100% + twardy limit dzienny |
| **Groq** | Ustaw monthly spend limit + rate limit w konsoli Groq | Twardy limit miesięczny (np. 10–20 USD) |
| **Resend** | Włącz limit wysyłek miesięcznych + zweryfikuj domenę SPF/DKIM/DMARC | Ustaw `CONTACT_FROM_EMAIL` (brak fallbacku `onboarding@resend.dev` na produkcji!) |
| **Cloudflare Workers** | Ustaw usage notification dla Workers Requests & Durable Objects | Monitoruj `/api/telegram-webhook` |

---

## 3. Sekrety i konfiguracje wymagane przed produkcją

- [ ] `TELEGRAM_WEBHOOK_SECRET` — 1–256 znaków `[A-Za-z0-9_-]`, ustawiony w Workerze i przez `setWebhook`.
- [ ] `CONTACT_FROM_EMAIL` — zweryfikowany adres w domenie `calcupdf.com` (np. `powiadomienia@calcupdf.com`). Na produkcji brak tej zmiennej celowo blokuje wysyłkę Resend (fail-closed).
- [ ] `TALLY_WEBHOOK_SECRET` — sekret podpisu HMAC-SHA256 z Tally.so.
- [ ] `TALLY_WEBHOOK_EMAIL`, `TALLY_WEBHOOK_PASSWORD`, `TALLY_WEBHOOK_UID` — dedykowane nie-administracyjne konto Firebase Auth.
- [ ] Zamienić `REPLACE_WITH_TALLY_WEBHOOK_UID` w `firestore.rules` na rzeczywisty UID z Firebase Console (przed publikacją reguł).
- [ ] `ADMIN_UIDS` / `ADMIN_EMAILS` — serwerowa lista administratorów (bez prefiksu `NEXT_PUBLIC_`).

---

## 4. Testy wymagające środowisk niedostępnych w tym kontenerze

W bieżącym kontenerze:
- **Java** nie jest zainstalowana → Firestore Emulator nie uruchomił się.
- **`workerd-linux-64`** (Miniflare) zatrzymuje się błędem CPU `signal #4: Illegal instruction`.

Uruchom te dwa zestawy w CI (GitHub Actions ubuntu-latest z Java 21+) lub lokalnie przed produkcyjnym deployem:

```bash
# P0-03 - Firestore Security Rules (wymaga Java 21+ oraz firebase-tools)
npx firebase emulators:exec --only firestore --project calcupdf-rules-test "node scripts/test-firestore-rules.mjs"

# P0-05 — Durable Object Idempotency (wymaga kompatybilnego CPU dla workerd)
node scripts/test-telegram-do-miniflare.mjs
```

---

## 5. Architektura monitorowania stawek prawnych (propozycja — NIE włączona automatycznie)

Dla stawek podatkowych i płacy minimalnej (np. **Dz.U. 2026 poz. 1213** na rok 2027) zaleca się model **Human-in-the-Loop**:
1. Tygodniowy Cloudflare Cron sprawdza wybrane oficjalne strony `dziennikustaw.gov.pl` / `zus.pl` / `gov.pl` i porównuje hash/datę publikacji.
2. W przypadku wykrycia zmiany wysyła **wyłącznie powiadomienie** na Telegram Admin (bez automatycznej zmiany stawek w kalkulatorach!).
3. Po weryfikacji przez właściciela dodawany jest nowy wersjonowany profil w `src/lib/payrollParams.ts` wraz z testem jednostkowym.
