# Propozycja aktualizacji Polityki Prywatnosci - Modul Asystenci AI (PHASE 21)

> **Status dokumentu:** PROPOZYCJA DO RECJNEJ WERYFIKACJI PRAWNEJ WLASCICIELA.
> Oficjalna strona `/polityka-prywatnosci` NIE zostala zmodyfikowana automatycznie w PHASE 21.

---

## 1. Zakres przetwarzanych danych w module Asystenci AI (`/asystenci-ai`, `/a/[publicId]`)

1. **Wlasciciel asystenta (zalogowany przez Google / Firebase Auth):**
   - identyfikator konta Firebase `uid`, status dostepu oraz konfiguracja profilu asystenta (nazwa, rola, zakres, ton, FAQ, ograniczenia);
   - dane publikacji: skrot kryptograficzny SHA-256 linku publicznego (pelny token nie jest przechowywany w bazie), wybrany tryb retencji rozmow oraz znacznik czasu akceptacji regulaminu AI.
2. **Klient koncowy odwiedzajacy publiczny link `/a/[publicId]`:**
   - tresc pytan wpisywanych w oknie czatu oraz wygenerowane odpowiedzi modelu AI;
   - losowy, niepowiazany z tozsamoscia identyfikator sesji przechowywany w ciasteczku `HttpOnly; SameSite=Lax; Secure` (`calcupdf_ai_sess`) w celu ochrony przed naduzyciami i zachowania ciaglosci rozmowy;
   - brak browser fingerprintingu oraz brak zapisywania surowego adresu IP w rejestrze zuzycia.

## 2. Przekazywanie tresci do zewnetrznych dostawcow AI (podprocesorzy)

Aby wygenerowac odpowiedz asystenta, wiadomosci oraz instrukcja systemowa skonfigurowana przez wlasciciela moga byc przekazywane po stronie serwera (HTTPS) do wybranego i aktywnego dostawcy AI skonfigurowanego przez administratora platformy:
- Google LLC (Gemini API),
- Groq Inc. (Groq API),
- Cloudflare Inc. (Workers AI),
- OpenRouter Inc. (OpenRouter API).

**Zalecenie dla uzytkownikow:** nie nalezy wpisywac w czacie AI hasel, numerow kart platniczych, dokumentow tozsamosci ani innych danych szczegolnej kategorii (Art. 9 RODO).

## 3. Minimalizacja i okres przechowywania (retencja)

Wlasciciel asystenta wybiera jeden z trzech trybow retencji rozmow:
- `none` - tresc rozmowy nie jest zapisywana po stronie serwera;
- `ephemeral` (domyslny) - tymczasowe przechowywanie do 2 godzin;
- `limited_24h` - krotkie przechowywanie maksymalnie do 24 godzin.

Metadane techniczne i kosztowe (`requestId`, `provider`, `model`, liczba tokenow lub estymacja, czas odpowiedzi, status bledu) sa zapisywane w rejestrze zuzycia bez surowej tresci rozmow i bez pelnego adresu IP.

## 4. Transparentnosc i charakter odpowiedzi AI

Kazdy widok publicznego asystenta wyswietla staly komunikat:
> "Rozmawiasz z asystentem AI. Odpowiedzi sa generowane automatycznie i moga wymagac weryfikacji."

Odpowiedzi asystenta AI nie stanowia porady prawnej, podatkowej, ksiegowej ani wiazacej oferty handlowej.

## 5. Checklist dla wlasciciela przed zatwierdzeniem publikacji publicznej

- [ ] Uzupelnic pelne dane administratora danych (Administrator) i kanał kontaktu RODO.
- [ ] Potwierdzic aktywnych podprocesorow AI (tylko faktycznie wlaczeni w produkcji) oraz mechanizm transferu poza EOG (SCC / DPF).
- [ ] Zweryfikowac retencje kopii zapasowych oraz logow Cloudflare Workers.
- [ ] Zatwierdzic tresc ostrzezenia AI oraz postanowienia regulaminu dotyczace zakazu tresci nielegalnych.
- [ ] Dopiero po zatwierdzeniu oznaczyc bramke `privacyDisclosureApproved = true` przed wlaczeniem `AI_PUBLIC_CHAT_ENABLED`.
