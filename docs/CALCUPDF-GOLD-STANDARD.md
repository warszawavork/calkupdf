# CalcuPDF.com - Zloty Standard Projektowy i Techniczny (`docs/CALCUPDF-GOLD-STANDARD.md`)

Data ustanowienia: 2026-12-25  
Zastosowanie: Obowiazujacy standard dla wszystkich przyszlych zmian w CalcuPDF.com (bez wymuszania masowego przepisywania dzialajacych modulow).

---

## 1. Design System

### 1.1. Oficjalna paleta kolorow
Nie wprowadzac przypadkowych kolorow ani jaskrawych gradientow poza oficjalnymi tokenami:

| Token | Hex | Przeznaczenie |
|---|---|---|
| Warm Canvas | `#F6F3EE` | Glowne tlo aplikacji i powierzchni roboczych |
| Graphite | `#20252B` | Glowny tekst, naglowki, przyciski primary, ramki o niskim alfa (`#20252B/10`, `#20252B/14`) |
| Fox Amber | `#E98636` | Akcent marki (Lisek, ikony aktywne, stany focus/hover) |
| Amber Ink | `#A94D0E` | Tekst akcentowy o wysokim kontrascie na jasnym tle |
| Soft Sage | `#DCE8E6` | Tlo pozytywnych statusow, metryk wyroznionych i bezpiecznych podsumowan |
| Sage Ink | `#1F4E4A` | Tekst statusow pozytywnych i etykiet zgodnosci |

### 1.2. Typografia i odstępy
- Font glowny UI: `Plus Jakarta Sans` (`--font-geist-sans`), liczby tabelaryczne zawsze z `tabular-nums`.
- Font techniczny/numery dokumentow/kody: `JetBrains Mono` (`--font-geist-mono`).
- Hierarchia: jeden wyrazny `h1` na strone, naglowki sekcji `h2` czytelne bez ucinania, minimalna wysokosc elementow klikalnych `>= 36-44 px`.
- Skala odstepow oparta na siatce `4 px` (`gap-2`, `gap-3`, `p-3.5`, `p-4`, `p-6`, `rounded-xl` / `rounded-2xl` / `rounded-3xl`).

### 1.3. Powierzchnie, stany i animacje
- Karty i panele: biala powierzchnia (`bg-white`) lub cieply odcien (`#FAF8F4`, `#ECE7DF` dla maty A4) z subtelnym obramowaniem `border-[#20252B]/10` i lekkim cieniem; bez nadmiernego glassmorphismu.
- Stany interfejsu: kazdy formularz i panel musi obslugiwac `hover`, `focus-visible`, `loading`, `empty` oraz `error`.
- Animacje: wylacznie subtelne przejscia (`150-250 ms`), zero ciezkich petli w tle, pelne respektowanie `prefers-reduced-motion` i zero layout shift (CLS).
- Regula znakow typograficznych: we wszystkich widocznych tekstach UI i dokumentacji uzywac krotkiego lacznika ASCII `-` zamiast dlugich kresek `U+2013` i `U+2014` (bez naruszania operatorow matematycznych, skladni kodu i oficjalnych cytatow prawnych).

---

## 2. Standard UX

1. **Czytelny cel kazdego ekranu i jednoznaczne CTA**: uzytkownik w 3 sekundy rozumie, co moze zrobic i gdzie jest glowna akcja (np. `Pobierz PDF A4`, `Zapisz`, `Nowa rozmowa`).
2. **Prawy panel zawsze pokazuje rzeczywisty tytul aktywnej pracy**:
   - Oferta: nazwa wlasna / nazwa klienta / numer oferty (`OfferGenerator.tsx`).
   - Faktura: numer dokumentu + nabywca (`InvoiceGenerator.tsx`).
   - Dokument z biblioteki: rzeczywisty `builtDoc.docTitle` i `builtDoc.docNumber` (`PolishDocumentGenerator.tsx`).
   - List CMR: aktywny `cmrNumber` (`CmrGenerator.tsx`).
   - Protokol: aktywny `protocolNo` i klient (`ProtocolGenerator.tsx`).
   - Umowa sprzedazy pojazdu: aktywna marka/model lub numer rejestracyjny (`CarSaleContractGenerator.tsx` w `DocumentPreviewPanel` z 3 metrykami tabelarycznymi: `Cena pojazdu`, `PCC-3 (2%)`, `Dokument / Jezyk`).
   - Rozmowa AI: tytul aktywnego watku lub nazwa asystenta (`AssistantWorkspaceView.tsx`).
   - Nigdy nie zastepowac rzeczywistego tytulu statycznym napisem `"Podglad A4"` jako glownym naglowkiem.
3. **Wspolny standard hubow i mikro-onboardingu (Gold Design System 2.0)**:
   - Huby katalogowe (`DocumentsHubClient.tsx`, `CalculatorsHubClient.tsx`) stosuja wyrownany do lewej naglowek redakcyjny z `border-b border-[#20252B]/10` i szybkim skrotem do zapisanej pracy.
   - Zamykalny pasek 3 krokow (`WorkspaceQuickGuide.tsx`) zapisuje stan w `localStorage` pod kluczem `calcupdf_quick_guide_dismissed_v1_<guideId>` z asynchronicznym odczytem po montowaniu (`setTimeout(..., 0)` zgodnym z `react-hooks/set-state-in-effect`).
   - Naglowki kalkulatorow (`CalculatorHeader.tsx`) wspieraja nieinwazyjny prop `lang?: "pl" | "en"` (domyslnie `"pl"`) oraz `aria-hidden="true"` na ikonach dekoracyjnych.
4. **Nawigacja, wyszukiwarka globalna i dostepnosc (A11y)**:
   - Globalna wyszukiwarka (`GlobalSearchModal.tsx`) indeksuje glowne moduly (w tym `/asystenci-ai`, `/ustawienia-firmy`, `/dokumenty`, `/kalkulatory`), ogranicza indeks aktywnego elementu (`safeActiveIdx`), przewija aktywny wynik (`scrollIntoView({ block: "nearest" })`) i oferuje klikalne podpowiedzi przy pustym stanie.
   - Mobilne paski nawigacji uzywaja semantycznego `<nav aria-label=...>` i `aria-current`.
   - Przyciski ikonowe akcji (np. watki w `AssistantWorkspaceView.tsx`) maja rozmiar min. `h-8 w-8` (`32 px`), unikalne `aria-label` i obsluge `Escape` dla drawerow.
   - Kontenery czatu (`FoxHelperWidget.tsx`) stosuja `role="log" aria-live="polite" aria-relevant="additions text"`.
5. **Kontekstowy przewodnik Liska (`src/lib/foxContextGuide.ts`)**:
   - Deterministyczny modul PL/EN mapujacy sciezke (`pathname`) na `sectionLabel`, `greeting`, 2 `quickPrompts` i 2 szybkie linki (`links`). Zero nieprzewidywalnych halucynacji i zero ukrytych zapytan przy otwarciu okna.
6. **Puste stany i bledy**: czytelny komunikat po polsku/angielsku z podpowiedzia kolejnego kroku, bez surowych stack trace'ow.
7. **Local-First i ochrona przed utrata danych**: zachowanie lokalnego zapisu szkicow, kopii zapasowych `.calcupdf` i ostrzezen przed opuszczeniem niezapisanej pracy.
8. **Responsywnosc**: zero poziomego overflow (`scrollWidth <= innerWidth`) na szerokosciach `1440`, `1024`, `768`, `390` i `360` px; Lisek (`FoxHelperWidget`) nie zaslania naglowkow, pol wpisywania ani glownych przyciskow akcji i ustepuje modalom o wyzszym `z-index` (np. RODO `z-[75]`).

---

## 3. Standard AI i Bezpieczenstwa Runtime

1. **Jedno zrodlo konfiguracji**: wszystkie funkcje AI (Lisek, Assistant Studio, Workspace, Public Chat, RAG) korzystaja z centralnego Provider Managera i allowlistowanych bindingow (`ALLOWLISTED_SECRET_BINDINGS`).
2. **Prawdziwy status runtime (zero fikcyjnych stanow)**:
   - Nigdy nie oznaczac dokumentu jako `"Gotowy"`, jesli ekstrakcja/indeksowanie nie zaszlo (np. skan PDF bez warstwy tekstowej musi zwrocic `PDF_REQUIRES_OCR`).
   - Nigdy nie omijac bramek `READY` / `BLOCKED` / `DISABLED` / `ERROR` ani flag `AI_RELEASE_*`.
3. **Neutralnosc publicznego UI vs transparentnosc prawna**:
   - Publiczny czat i odpowiedzi JSON/SSE nie ujawniaja nazw technicznych dostawcow (`gemini`, `groq`, `openrouter`) ani identyfikatorow modeli.
   - Polityka Prywatnosci jawnie i rzetelnie opisuje przetwarzanie AI i podmioty przetwarzajace (z oznaczeniem `LEGAL REVIEW REQUIRED` do czasu akceptacji prawnej).
4. **Bezpieczenstwo, RBAC i trwala synchronizacja**:
   - Kazdy chroniony endpoint weryfikuje RS256 Firebase ID Token + `email_verified === true` po stronie serwera (nigdy po stronie klienta).
   - Magazyn uprawnien (`AccessControlStore` w `accessControl.ts`) wspiera bezpieczna hydracje z Firestore przy zimnym starcie (`hydrateUserRole`, `hydrateInvite`, `hydrateFromFirestore` - zachowuje nowsze znaczniki czasu i nigdy nie nadpisuje wpisow `env_bootstrap`) oraz zapis write-through z jawnymi metadanymi `durableSync` (`{ persisted, reason }` / `{ hydrated, reason }`) w odpowiedziach API administracyjnego (`accessApiHandlers.ts`).
   - Reguly `firestore.rules` musza rozdzielac `create` i `update`, sprawdzac `resource.data.ownerUid == request.auth.uid && request.resource.data.ownerUid == request.auth.uid`, blokowac pola sekretne (`hasNoSecretFields`) i konczyc sie domyslnym `allow read, write: if false;`.
   - Kontrolowany fallback: pre-first-chunk fallback bez duplikacji tresci i bez niekontrolowanej kaskady platnych zapytan.
   - Baza wiedzy (RAG): strict tenant + assistant scoping, delimitowane bloki `<business_data>` i `<knowledge_base>`, ochrona przed XXE/ZIP bomb/CSV injection oraz renderowanie odpowiedzi wylacznie przez bezpieczny pure-React Markdown.
5. **Integracja zewnetrznych skryptow w `<head>`**: skrypty reklamowe AdSense ladowane standardowym tagiem `<script async crossOrigin="anonymous" />` wewnatrz `<head>` (bez ostrzezenia `data-nscript` w konsoli).

---

## 4. Standard Jakosci Kodu i Wydawania

1. **TypeScript**: scisle typowanie, `tsc --noEmit` musi przejsc z `0` bledow.
2. **ESLint**: `npm run lint` musi przejsc z `0` bledow i `0` ostrzezen.
3. **Testy i regresja**: kazda istotna zmiana w logice, bezpieczenstwie lub UI musi posiadac deterministyczny test regresji (`node:test` uruchamiany przez `npm test`); testy nie wykonuja platnych zapytan AI.
4. **Granice modulow**: logika domenowa, bezpieczenstwo, walidacja i adaptery przechowywane w `src/lib/*`, komponenty renderujace w `src/components/*`, cienkie trasy API w `src/app/api/*`.
5. **Sekrety i konfiguracja**: brak surowych kluczy w kodzie, bazie, `localStorage`, logach i raportach; wszystkie wymagane zmienne serwerowe zadeklarowane bez wartosci w `.env.example`.
6. **Zasada uczciwego raportowania**: kazdy brak weryfikacji srodowiskowej (np. brak Java dla emulatora Firestore, brak `workerd`, brak logowania Google w kontenerze) musi byc jawnie oznaczony jako `BLOCKED` lub `NOT RUN` zamiast byc ukrywany za zielonym buildem.
