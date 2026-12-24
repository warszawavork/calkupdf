# PHASE 23.4 - ADMIN ACCESS RECOVERY & GMAIL ACCOUNT AUTHENTICATION REBUILD

Data raportu: 2026-12-24

## 1. Dokladna przyczyna pierwotnego problemu logowania

Komunikat `Brak uprawnien administratora po stronie serwera` (`503 ADMIN_CONFIG_MISSING` / `403 FORBIDDEN`) wyniknal z dwoch konkretnych czynnikow po wdrozeniu zmian z faz 23.1-23.3:

1. **Brak zmiennej srodowiskowej z adresem wlasciciela w Cloudflare Workers (`calkupdf`):**
   Funkcja `parseAdminAllowlist()` w `src/lib/adminAuth.ts` dziala w trybie fail-closed i wymaga co najmniej jednej zmiennej serwerowej z adresem e-mail lub UID administratora. Na produkcji w Cloudflare Workers nie byla ustawiona zadna z tych zmiennych (`OWNER_ADMIN_EMAIL`, `OWNER_ADMIN_EMAILS`, `ADMIN_EMAILS`, `ADMIN_UIDS`), przez co kazde wywolanie `/api/admin/*` zwracalo `503 ADMIN_CONFIG_MISSING`.
2. **Brak obslugi pojedynczej zmiennej `OWNER_ADMIN_EMAIL`:**
   Dotychczasowy kod w `src/lib/adminAuth.ts` odczytywal wylacznie liczbe mnoga `OWNER_ADMIN_EMAILS` oraz `OWNER_ADMIN_UIDS`. Zostalo to rozszerzone o obsluge `OWNER_ADMIN_EMAIL` oraz `OWNER_ADMIN_UID` przy zachowaniu pelnej zgodnosci wstecznej i trybu fail-closed.

## 2. Zmodyfikowane pliki

- `src/lib/adminAuth.ts` - dodana obsluga pojedynczej zmiennej `OWNER_ADMIN_EMAIL` i `OWNER_ADMIN_UID` obok `OWNER_ADMIN_EMAILS` / `OWNER_ADMIN_UIDS` w `parseAdminAllowlist()`, bez oslabiania zabezpieczen fail-closed.
- `src/lib/phase23_4AdminRecovery.test.ts` - nowy zestaw testow regresyjnych dla logowania wlasciciela przez `OWNER_ADMIN_EMAIL`, trybu fail-closed, niezweryfikowanych kont, automatycznego wiazania UID z zaproszeniem Gmail oraz zasady krotkiego lacznika ASCII `-`.
- `docs/PHASE23-4-ADMIN-ACCESS-RECOVERY.md` - niniejszy raport koncowy.

## 3. Naprawiony mechanizm logowania Google

- Uzytkownik loguje sie jednym kliknieciem `Zaloguj sie przez Google` (Firebase Authentication Google Provider).
- Frontend pobiera aktualny Firebase ID Token i przesyla go w naglowku `Authorization: Bearer <token>`.
- Serwer (`src/lib/adminAuth.ts`) kryptograficznie weryfikuje podpis RS256 wobec oficjalnych kluczy Google JWKS, sprawdza `iss`, `aud`, `exp`, `iat`, `sub` oraz `email_verified === true`.
- Frontend nie moze samodzielnie nadac ani zmienic roli uzytkownika.

## 4. Mechanizm rozpoznawania wlasciciela (OWNER_ADMIN)

- Wlasciciel jest identyfikowany wylacznie po stronie serwera na podstawie zmiennej srodowiskowej `OWNER_ADMIN_EMAIL` (lub `OWNER_ADMIN_EMAILS`) i zweryfikowanego tokenu Firebase (`email_verified === true`).
- Rola `OWNER_ADMIN` daje pelne uprawnienia (`admin_panel`, `manage_owners`, `manage_admins`, `manage_ai_managers`, `manage_invites`, `provider_manager`, `ai_runtime`, `assistant_access`, `ai_keys`, `system_settings`, `audit_log`, `assistant_studio`, `knowledge_base`).
- Brak zmiennej `OWNER_ADMIN_EMAIL` (i `ADMIN_EMAILS`/`ADMIN_UIDS`) powoduje bezpieczny `fail-closed` (`503 ADMIN_CONFIG_MISSING`).

## 5. Mechanizm zapraszania uzytkownikow przez Gmail

- Administrator wpisuje w panelu `/admin` adres Gmail uzytkownika i wybiera role (domyslnie `ASSISTANT_USER`, bez mozliwosci przypadkowego nadania `OWNER_ADMIN`).
- Zaproszenie otrzymuje status `pending` bez koniecznosci recznego wpisywania Firebase UID.

## 6. Automatyczne przypisywanie Firebase UID

- Po pierwszym poprawnym logowaniu uzytkownika kontem Google serwer odczytuje zweryfikowany adres e-mail z tokenu Firebase, znajduje oczekujace zaproszenie w `AccessControlStore`, trwale wiaze je z `claims.uid` i aktywuje role `ASSISTANT_USER`.
- Kolejne logowania nie tworza duplikatow, a cofniecie zaproszenia przez administratora natychmiast blokuje dostep.

## 7. Zmiany w autoryzacji serwerowej

- Jedno zrodlo prawdy w `src/lib/adminAuth.ts` (`parseAdminAllowlist`, `requireAdminAuth`, `resolveServerPrincipal`) obsluguje teraz zarowno `OWNER_ADMIN_EMAIL`, jak i `OWNER_ADMIN_EMAILS` oraz `ADMIN_EMAILS` / `ADMIN_UIDS`.
- Wszystkie trasy `/api/admin/*` pozostaja w pelni chronione po stronie serwera.

## 8. Wyniki testow

- `src/lib/adminAuth.test.ts` - PASS
- `src/lib/phase23_1AccessControl.test.ts` - PASS
- `src/lib/phase23_4AdminRecovery.test.ts` - PASS (weryfikacja `OWNER_ADMIN_EMAIL`, fail-closed, `email_verified`, auto-binding UID, cofniecie zaproszenia, regresja ASCII `-`)

## 9. Ograniczenia srodowiska

- Testy automatyczne korzystaja z syntetycznych kluczy RSA i mockow tokenow Firebase (zgodnie z wymaganiem bezpieczenstwa).
- Rzeczywiste logowanie produkcyjne w przegladarce wymaga dodania przez wlasciciela jednej zmiennej `OWNER_ADMIN_EMAIL` w Cloudflare Workers (`calkupdf`).

## 10. Czynnosci wymagane od wlasciciela

1. W Cloudflare Dashboard wejdz w **Workers & Pages -> `calkupdf` -> Settings -> Variables and Secrets -> Add**.
2. Dodaj zmienna:
   - **Key:** `OWNER_ADMIN_EMAIL`
   - **Value:** Twoj zweryfikowany adres Gmail wlasciciela
   - Typ: `Variable` (lub `Secret`) -> kliknij **Save and deploy**.
3. Upewnij sie w Firebase Console (**Authentication -> Sign-in method**), ze dostawca **Google** jest wlaczony, a w **Authorized domains** znajduja sie `calcupdf.com` oraz `www.calcupdf.com`.

## 11. Status rzeczywistego testu logowania administratora na produkcji

- **BLOCKED (oczekuje na dodanie `OWNER_ADMIN_EMAIL` w Cloudflare Workers przez wlasciciela)** - kod serwerowy i testy jednostkowe maja status **PASS**, natomiast produkcyjna zmienna `OWNER_ADMIN_EMAIL` nie zostala zmieniona bez zgody wlasciciela.
