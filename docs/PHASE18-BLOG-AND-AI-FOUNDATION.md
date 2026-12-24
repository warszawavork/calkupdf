# CALCUPDF STUDIO - PHASE 18 REPORT
# PREMIUM BLOG EXPERIENCE + AI ASSISTANTS PRODUCT FOUNDATION

Data raportu: 2026-12-24
Status etapu: **PHASE 18 COMPLETE (LOCAL FOUNDATION VERIFIED, NO PRODUCTION DEPLOY)**
Poprzedni punkt odniesienia: PHASE 17 / 17.1 Release Candidate (`CONDITIONAL GO`, zabezpieczony w `.checkpoints/phase17-rc-2026-12-24/`)

---

## A. Executive Summary & Phase 18 Scope

PHASE 18 zrealizowala trzy rownolegle strumienie prac w CalcuPDF Studio bez naruszania zadnej z istniejacych funkcji produkcyjnych (generatory faktur, ofert, CMR, protokolow, kalkulatory, konfiguratory, backup Local-First, Firebase Auth, `adminAuth`) i bez wykonywania wdrozenia produkcyjnego:

1. **Strumien A - Premium Blog Experience**:
   - wygenerowano 6 nowych, oryginalnych fotografii redakcyjnych oraz zoptymalizowano wszystkie 12 okladek (6 nowych + 6 istniejacych) do lekkiego formatu WebP 1280x720 (`public/assets/blog/*.webp`, redukcja rozmiaru o ok. 88% dla wczesniejszych JPG);
   - wzbogacono merytorycznie wszystkie **24/24** artykuly blogowe o konkretny przyklad liczbowy/scenariusz, najczestsze bledy, praktyczna liste kontrolna, rekomendacje doboru narzedzia CalcuPDF, dedykowane FAQ oraz indywidualny opis `alt` i `caption`;
   - przebudowano `/blog`, strony artykulow `/blog/[slug]` (dodano strukturalny JSON-LD `FAQPage` obok `Article` i `BreadcrumbList`) oraz sekcje podgladu bloga na stronie glownej (`HomeBlogPreviewSection`).
2. **Strumien B - Fundament Produktu Asystenci AI**:
   - dodano element nawigacji `Asystenci AI` z dyskretna ikona klodki (`Lock`) bezposrednio obok `Konfiguratory` w obu paskach nawigacji (`SiteNavbar` i `Navbar`, desktop oraz mobile);
   - utworzono strone `/asystenci-ai` oznaczona `noindex, nofollow` (zarowno w metadanych HTML, jak i naglowku HTTP `X-Robots-Tag`), wykluczona z `sitemap.xml`;
   - wdrozeno serwerowa bramke autoryzacji `GET /api/ai-assistants/access` oparta wylacznie o `requireAdminAuth` (RS256 Firebase ID Token + `ADMIN_UIDS`/`ADMIN_EMAILS`, zero zahardkodowanego prywatnego maila wlasciciela, scisle fail-closed `401`/`403`/`503`);
   - zbudowano premium widok zablokowany dla nieautoryzowanych odwiedzajacych oraz wyraznie oznaczony **PREVIEW** (5-etapowy kreator Asystenta AI + widok operacyjny Admin AI Ops z uczciwym zerowym stanem analityki i realnym wykrywaniem zmiennych srodowiskowych po stronie serwera) dostepny wylacznie po weryfikacji HTTP `200`.
3. **Strumien C - Kontrakty Platformy AI i Architektura**:
   - opracowano czyste kontrakty TypeScript i helpery w `src/lib/aiAssistantsContracts.ts`;
   - przygotowano pelna architekture wielodostawcowa, model limitow, bezpieczenstwo kluczy oraz propozycje regul Firestore deny-by-default i atomowego limitu 1 darmowego asystenta na UID w `docs/AI-ASSISTANTS-ARCHITECTURE.md` (bez modyfikowania i bez publikowania produkcyjnego `firestore.rules`).

---

## B. Checkpoint & Phase 17 RC Protection Verification

Przed rozpoczeciem jakichkolwiek modyfikacji w kodzie utworzono lokalna kopie bezpieczenstwa zamrozonego Release Candidate z PHASE 17 poza katalogiem `public/` oraz poza katalogami publikowanymi w bundle:

- Lokalizacja checkpointu: `.checkpoints/phase17-rc-2026-12-24/`
- Rozmiar na dysku: `22 MB`
- Izolacja Git: wpis `.checkpoints/` dodany do `.gitignore`
- Audyt higieny sekretow w checkpoincie: **0** plikow `.env*`, `.key`, `.pem` w calym drzewie checkpointu
- Brak ekspozycji przez HTTP: katalog `.checkpoints/` nie znajduje sie w `public/` ani w trasach Next.js

---

## C. Blog Audit (Before vs After)

| Obszar | Stan przed PHASE 18 | Stan po PHASE 18 |
|---|---|---|
| Okladki i grafiki | 6 ciezkich JPG (~620-797 KB kazdy, lacznie ~4,3 MB) powielanych na 24 artykulach | 12 lekkich WebP 1280x720 (`44-179 KB`, lacznie ~960 KB za wszystkie 12) + zachowane 6 JPG dla kompatybilnosci OG; odporny komponent `BlogCoverImage` z fallbackiem |
| Hero i układ `/blog` | Prosta lista kart bez dedykowanego hero redakcyjnego i bez hierarchii polecanych poradnikow | Redakcyjny hero z dedykowana fotografia studyjna, wyszukiwarka live, szybkie skoki do narzedzi, wyrozniony poradnik, sekcja "Najczesciej uzywane", filtry kategorii z licznikami i czytelna siatka kart |
| Glebia merytoryczna (24 artykuly) | Ogolne sekcje wprowadzajace, krotsze zestawienia bez ujednoliconych przykladow liczbowych i checklist | Wszystkie 24 artykuly wzbogacone o: Przyklad praktyczny (konkretne liczby/scenariusz), Najczestsze bledy, Checkliste krok po kroku, Wskazowke wyboru narzedzia, 3 dopasowane pytania FAQ i date aktualizacji `2026-12-24` |
| Strona artykulu `/blog/[slug]` | Podstawowy widok artykulu bez rozwijanych FAQ i bez dedykowanych blokow redakcyjnych | Zdjecie okladki z indywidualnym podpisem (`figcaption`), sticky spis tresci, interaktywne bloki przykladu/bledow/checklisty, akordeon FAQ (`<details>`), powiazane narzedzia i rekomendowane kolejne poradniki |
| Dane strukturalne SEO | `Article` + `BreadcrumbList` | `Article` + `BreadcrumbList` + `FAQPage` (zweryfikowane dla 24/24 tras) |
| Typografia i łączniki | Zgodne z PHASE 16, wymagalo utrzymania przy nowych tresciach | 0 wystapien `U+2013` / `U+2014` w calym wyrenderowanym HTML (24/24 artykulow + `/blog` + `/` + `/asystenci-ai`) |

---

## D. Premium Blog Redesign (`/blog`, Article Pages & Homepage Preview)

1. **`src/components/BlogCoverImage.tsx`**:
   - jednolity, odporny komponent renderowania okladek WebP z wsparciem `priority` dla hero / glownego zdjecia artykulu (`loading="eager"` + `fetchPriority="high"`) oraz `loading="lazy"` dla kart ponizej linii zgiecia;
   - bezpieczny fallback architektoniczny na wypadek bledu ladowania (`onError`), bez wyswietlania ikon uszkodzonych obrazow;
   - zachowane proporcje `aspect-[16/9]` i zero przesuniec ukladu (CLS = 0).
2. **`src/components/BlogIndexView.tsx` & `src/app/blog/page.tsx`**:
   - ciemny panel redakcyjny hero ze zintegrowana wyszukiwarka poradnikow (`role="search"`) i szybkimi linkami do kluczowych narzedzi CalcuPDF;
   - dedykowana fotografia redakcyjna `blog-hero-studio.webp` (58 KB) po prawej stronie hero;
   - pasek zakladek kategorii (`role="tablist"`) z dynamicznymi licznikami i natychmiastowym filtrowaniem;
   - wyrozniony poradnik redakcji z zapowiedzia konkretnego przykladu w srodku (`W srodku: ...`), sekcja najchetniej wybieranych poradnikow oraz siatka 24 kart z metadata kategorii, czasem czytania i data aktualizacji.
3. **`src/components/BlogArticleClient.tsx` & `src/components/BlogArticleEnhancements.tsx` & `src/app/blog/[slug]/page.tsx`**:
   - przejrzysty naglowek redakcyjny z okruszkami (`Start / Blog / Kategoria`), data publikacji (`publishedAt` zachowane) oraz data aktualizacji (`24 grudnia 2026`), przyciskiem udostepniania i bezposrednimi CTA do powiazanych generatorow/kalkulatorow;
   - dedykowane sekcje wzbogacajace: karta przykladu liczbowego/scenariusza, lista najczestszych bledow, checklista przed wysylka/zakupem, podpowiedz wyboru narzedzia oraz sekcja FAQ z interaktywnym `<details>` (pierwsze pytanie otwarte domyslnie dla szybkiego skanowania);
   - automatyczna generacja JSON-LD `FAQPage` polaczona z `Article` i `BreadcrumbList`.
4. **`src/components/HomeBlogPreviewSection.tsx`**:
   - zaktualizowana sekcja na stronie glownej korzystajaca z `BlogCoverImage` (WebP) oraz przejrzystych kart redakcyjnych z bezposrednim przejsciem do pelnego huba `/blog`.

---

## E. Complete Image Asset Inventory & Prompts for Remaining 12 Individual Article Photos

### 1. Inwentarz plikow w `public/assets/blog/` (zweryfikowane na dysku i przez HTTP `200`)

#### Nowe, oryginalne fotografie redakcyjne (6 plikow WebP 1280x720, wygenerowane w PHASE 18)

| Plik | Wymiary | Rozmiar WebP | Przeznaczenie redakcyjne |
|---|---|---|---|
| `/assets/blog/blog-hero-studio.webp` | 1280x720 | `58 KB` | Glowny hero `/blog` - studio dokumentow i planowania |
| `/assets/blog/blog-tiles-interior.webp` | 1280x720 | `91 KB` | Poradniki plytkarskie, panele, wykonczenie wnetrz |
| `/assets/blog/blog-home-blueprint.webp` | 1280x720 | `128 KB` | Budowa domu, kosztorysowanie, odbiory techniczne |
| `/assets/blog/blog-fleet-fuel.webp` | 1280x720 | `179 KB` | Transport, spalanie, wycena frachtu i kosztow trasy |
| `/assets/blog/blog-b2b-finance.webp` | 1280x720 | `64 KB` | Stawka godzinowa B2B, marza, narzut, kalkulacja cen |
| `/assets/blog/blog-contracts-legal.webp` | 1280x720 | `74 KB` | Umowy cywilnoprawne, pelnomocnictwa, najem i wezwania |

#### Zoptymalizowane wczesniejsze okladki (6 konwersji JPG -> WebP 1280x720, oryginaly `.jpg` zachowane dla OG)

| Plik WebP | Rozmiar WebP | Oryginal JPG (zachowany) | Redukcja rozmiaru |
|---|---|---|---|
| `/assets/blog/budowa-remont.webp` | `97 KB` | `budowa-remont.jpg` (`797 KB`) | `-87.8%` |
| `/assets/blog/cmr-transport.webp` | `88 KB` | `cmr-transport.jpg` (`761 KB`) | `-88.4%` |
| `/assets/blog/finanse-zus.webp` | `57 KB` | `finanse-zus.jpg` (`725 KB`) | `-92.1%` |
| `/assets/blog/ksef-faktury.webp` | `44 KB` | `ksef-faktury.jpg` (`620 KB`) | `-92.9%` |
| `/assets/blog/nieruchomosci-prawo.webp` | `58 KB` | `nieruchomosci-prawo.jpg` (`697 KB`) | `-91.7%` |
| `/assets/blog/umowa-samochod.webp` | `57 KB` | `umowa-samochod.jpg` (`694 KB`) | `-91.8%` |

- Laczny rozmiar wszystkich 12 aktywnych okladek WebP: **~975 KB** (vs **4,29 MB** za wczesniejsze 6 plikow JPG).
- Katalog tymczasowy `src/assets/images/` zostal usuniety po konwersji - brak zduplikowanych plikow zrodlowych w repozytorium.

### 2. Gotowe prompty redakcyjne dla pozostalych 12 indywidualnych zdjec (kolejna tura produkcyjna)

Ze wzgledu na limit generacji 6 obrazow w pojedynczej sesji platformy, pozostale 12 artykulow korzysta obecnie z dopasowanych tematycznie okladek z 12-elementowej biblioteki WebP (z unikalnym `alt` i `caption` per artykul). Ponizej gotowe prompty w spojnym stylu fotografii redakcyjnej CalcuPDF (cieple swiatlo dzienne, naturalny drewniany blat/wnetrze, paleta kamien/grafit/miedz, zero tekstu i znakow wodnych, proporcja 16:9):

1. `faktura-zaliczkowa-i-koncowa-krok-po-kroku`:
   `Editorial architectural still life photograph on a warm oak desk in soft morning sunlight, two neatly stacked linen-textured paper folders, brass fountain pen, ceramic espresso cup, minimalist calculator, warm cream and charcoal palette, shallow depth of field, 35mm film photography, no text, no watermarks, 16:9.`
2. `split-payment-mpp-kiedy-obowiazkowy-limit-15000`:
   `Minimalist editorial overhead photograph of a sleek brushed aluminum laptop partially open beside a dark graphite notebook, brass ruler, and warm terracotta notebook on travertine stone desk, diffused studio daylight, clean composition, no readable text, 16:9.`
3. `faktura-walutowa-kurs-nbp-przeliczenie-vat`:
   `Editorial photography of a clean modern European accounting workspace, warm walnut desk, matte black pen resting on blank cream ledger paper, subtle brass desk lamp casting warm glow, minimalist architectural window shadows, no text or numbers, 16:9.`
4. `najem-okazjonalny-akt-notarialny-oswiadczenie-checklist`:
   `Warm architectural interior photograph of a sunlit modern apartment entryway, brass apartment keys with leather fob resting on a pale oak console table beside a neat cream linen folder, soft morning shadows on limewash wall, editorial magazine style, no text, 16:9.`
5. `protokol-zdawczo-odbiorczy-mieszkania-liczniki-kaucja`:
   `Editorial interior still life photograph of a clean modern kitchen counter with stainless steel water utility meter detail, clipboard with blank architectural paper, brass pen, apartment key set, soft natural window light, calm neutral tones, no text, 16:9.`
6. `pcc-3-po-zakupie-samochodu-termin-14-dni-jak-obliczyc`:
   `Editorial lifestyle still life on a walnut table near a sunlit window, sleek modern car key fob, leather document wallet, matte black pen and folded blank cream sheet, warm architectural shadows, crisp 50mm lens, no logos, no text, 16:9.`
7. `wezwanie-do-zaplaty-kiedy-wyslac-odsetki-i-terminy`:
   `Minimalist editorial photograph of an authoritative legal desk setup, heavy cream envelope with wax-free minimal fold, dark slate leather desk mat, brass letter opener, warm side window lighting, refined Scandinavian office aesthetic, no text, 16:9.`
8. `pelnomocnictwo-ogolne-rodzajowe-szczegolne-wzory`:
   `Editorial still life of a serene notary-style modern workspace, linen-bound archival portfolio, brushed brass pen on crisp uncoated ivory paper, travertine tray, soft natural daylight through sheer linen curtains, no text, 16:9.`
9. `protokol-odbioru-prac-budowlanych-usterki-gwarancja`:
   `Architectural editorial photograph of a freshly plastered modern interior room, laser spirit level and metal measuring tape resting on an oak workbench beside rolled blank floor plans, natural window daylight, clean minimalist mood, no text, 16:9.`
10. `jak-wycenic-transport-i-fracht-stawka-za-km`:
    `Editorial photography of a modern logistics planning desk, matte grey route compass, metallic calipers, clean kraft folder, miniature architectural scale model of a shipping container on warm oak desk, morning sunbeams, no text, 16:9.`
11. `uop-b2b-zlecenie-porownanie-wynagrodzen-2026`:
    `Minimalist editorial photograph of a clean contemporary workspace desk with two contrasting leather notebooks in charcoal and cognac, brass mechanical pencil, ceramic mug on limestone coaster, soft diffused daylight, calm high-trust atmosphere, no text, 16:9.`
12. `koszty-wykonczenia-lazienki-i-podlog-jak-policzyc-budzet`:
    `Architectural flat-lay editorial photograph on light microcement surface, curated samples of warm travertine ceramic tile, engineered white oak flooring plank, brushed brass faucet handle, and natural linen swatch, soft directional daylight, no text, 16:9.`

---

## F. Content Enrichment Summary Across All 24 Articles

Wszystkie 24 slagi w `src/data/blogArticles.ts` zostaly powiazane z dedykowanym modulen `src/data/blogEnrichments.ts` (`getBlogArticleEnrichment(slug)`), gwarantujacym spojny, wysokiej jakosci standard redakcyjny bez "lania wody":

- **Zakres pokrycia**: `24 / 24` artykulow (zweryfikowane testem jednostkowym w `src/lib/phase18BlogAndAiFoundation.test.ts`).
- **Struktura wzbogacenia per artykul**:
  - `example`: konkretny scenariusz / przyklad liczbowy z realnymi polskimi stawkami, limitami i wynikami krok po kroku (`title`, `scenario`, `steps`, `takeaway`);
  - `commonMistakes`: 3-4 najczestsze bledy popelniane w praktyce;
  - `checklist`: praktyczna lista kontrolna do odhaczenia przed podpisaniem dokumentu lub zamowieniem materialow;
  - `toolGuidance`: konkretna wskazowka, ktore narzedzie CalcuPDF wybrac w danej sytuacji i dlaczego;
  - `faq`: 3 indywidualne pytania i odpowiedzi per artykul (renderowane na stronie oraz w JSON-LD `FAQPage`);
  - `coverAlt` i `coverCaption`: unikalny opis zdjecia dostosowany do tematu konkretnego poradnika;
  - `updatedAt`: ustawione na `"2026-12-24"` przy zachowaniu oryginalnych dat `publishedAt`.

---

## G. Navigation & Locked `Asystenci AI` Integration (`SiteNavbar` + `Navbar`)

- Dodano pozycje **`Asystenci AI`** z dyskretna ikona **`Lock`** (`lucide-react`) bezposrednio po **`Konfiguratory`** w:
  - `src/components/Navbar.tsx` (strona glowna `/` oraz widok roboczy - zarowno desktop, jak i pasek mobilny `AI` z ikona klodki);
  - `src/components/SiteNavbar.tsx` (wszystkie podstrony: `/blog`, `/blog/[slug]`, `/kalkulatory`, `/dokumenty`, `/asystenci-ai`, itp. - desktop i mobile);
  - `src/lib/i18n.ts` (`navAiAssistants`: `"Asystenci AI"` dla PL / `"AI Assistants"` dla EN).
- Przesunieto breakpoint pelnego paska nawigacji desktop z `md` (768px) na `lg` (1024px) w obu komponentach, dzieki czemu na tablecie w pionie (`768x1024`) 7 elementow menu nigdy sie nie sciska ani nie zawija w dwie linie.
- Zweryfikowano w Playwright na desktopie (`1440x900`, `1024x768`), ze kolejnosc nawigacji ma `Asystenci AI` dokladnie pod indeksem `Konfiguratory + 1` na wszystkich przetestowanych trasach (`desktopNavOrderFailCount: 0`).

---

## H. Server-Side Access Protection (`/api/ai-assistants/access` & `/asystenci-ai`)

- **Endpoint**: `GET /api/ai-assistants/access` (`src/app/api/ai-assistants/access/route.ts` + czysta, testowalna logika w `src/lib/aiAssistantsAccessHandler.ts`).
- **Mechanizm autoryzacji**: wylacznie istniejacy, serwerowy `requireAdminAuth` z `src/lib/adminAuth.ts`:
  - kryptograficzna weryfikacja podpisu RS256 tokenu Firebase ID Token przeciwko kluczom publicznym Google JWKS (`iss`, `aud`, `exp`, `sub`);
  - porownanie `uid` z `ADMIN_UIDS` oraz zweryfikowanego `email` (`email_verified === true`) z `ADMIN_EMAILS`;
  - **zero** zahardkodowanego prywatnego adresu e-mail wlasciciela w kodzie nowego modulu;
  - brak jakiejkolwiek mozliwosci obejscia po stronie klienta (UI odblokowuje widok preview wylacznie po otrzymaniu HTTP `200` z `access: "granted"` z serwera).
- **Zachowanie Fail-Closed (zweryfikowane zarowno testami jednostkowymi, jak i rzeczywistymi zadaniami HTTP przeciwko `next start`)**:
  - brak naglowka `Authorization`: HTTP `401`, `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store, private, max-age=0`, `{"ok":false,"access":"locked",...}`;
  - falszywy token bez konfiguracji `ADMIN_UIDS`/`ADMIN_EMAILS`: HTTP `503`, `X-Robots-Tag: noindex, nofollow`, `{"ok":false,"access":"unconfigured",...}`;
  - poprawny token uzytkownika niebedacego adminem (test jednostkowy): HTTP `403`, `{"ok":false,"access":"forbidden",...}`;
  - poprawny token admina (test jednostkowy): HTTP `200`, `{"ok":true,"access":"granted","mode":"preview",...}` wraz z wylacznie boolowskim statusem konfiguracji kluczy dostawcow (`configured: true/false`, bez ujawniania zadnej wartosci sekretu).

---

## I. 5-Step AI Assistant Creator Preview & Admin AI Operations Architecture

Po serwerowym odblokowaniu (wylacznie dla zweryfikowanego administratora) komponent `src/components/AiAssistantWizardPreview.tsx` prezentuje dwa czytelnie oznaczone tryby **PREVIEW (bez wywolan live AI i bez falszywego zapisu)**:

1. **5-etapowy kreator Asystenta AI (bez wymagania prompt engineeringu)**:
   - Krok 1: Tozsamosc i cel biznesowy (nazwa, branza, krotki opis roli);
   - Krok 2: Zakres zadan i granice odpowiedzi (co asystent ma robic, a czego odmawiac);
   - Krok 3: Styl komunikacji i ton (formalny / rzeczowy / doradczy, dlugosc, jezyk PL/EN);
   - Krok 4: Zrodla wiedzy firmy (krotkie wytyczne, FAQ, procedury - z jasnym ostrzezeniem o niepodawaniu danych wrazliwych/haseł);
   - Krok 5: Polityka bezpieczenstwa, limitow i podglad skompilowanego kontraktu (`AiAssistantDraftConfig`).
   - Zawiera 2 realistyczne presety startowe (Asystent Ofert i Dokumentow B2B oraz Asystent Kosztorysow Remontowych) oraz deterministyczna walidacje pol.
2. **Widok Admin AI Operations (specyfikacja i stan rzeczywisty)**:
   - prezentuje rzeczywisty, boolowski stan zmiennych srodowiskowych po stronie serwera (Google Gemini, OpenAI, Anthropic, Mistral - czy dany klucz jest skonfigurowany w `process.env`);
   - prezentuje **uczciwy, zerowy stan analityki i logow** (`0` wywolan, brak sztucznych wykresow i brak zmyslonych liczb) do czasu podpiecia produkcyjnego Firestore i warstwy wykonawczej w kolejnej fazie.

---

## J. Multi-Provider AI Abstraction & TypeScript Contracts

W `src/lib/aiAssistantsContracts.ts` zdefiniowano kompletne, silnie typowane kontrakty i czyste funkcje domenowe gotowe pod nastepna faze wdrozenia:

- Typy dostawcow i modeli: `AiProviderId` (`"gemini" | "openai" | "anthropic" | "mistral"`), `AiProviderCatalogEntry`, `AiProviderEnvStatus`;
- Kontrakty kreatora i asystenta: `AiAssistantTone`, `AiAssistantResponseLength`, `AiAssistantDraftConfig`, `AiAssistantPreset`, `AiAssistantRecord`;
- Kontrakty limitow i uprawnien: `AiPlanTier` (`"free" | "pro" | "admin"`), `AiQuotaPolicy`, `AiAccessStatusResponse`;
- Deterministyczne funkcje pomocnicze: `createEmptyAssistantDraft`, `validateAssistantDraft`, `buildSystemPromptPreview`, `getDefaultQuotaForTier`, `detectServerProviderEnvStatus`.

Wszystkie funkcje sa wolne od skutkow ubocznych i przetestowane w `src/lib/phase18BlogAndAiFoundation.test.ts`.

---

## K. Firestore Data Model, Deny-by-Default Rules Proposal & Atomic Single-Free-Assistant-per-UID Rule

Pelna specyfikacja techniczna znajduje sie w **`docs/AI-ASSISTANTS-ARCHITECTURE.md`** i obejmuje:

- porownanie dostawcow AI (Google Gemini, OpenAI, Anthropic, Mistral) pod katem kosztu, latencji, streamingu i obslugi jezyka polskiego;
- wzorzec warstwy wykonawczej: streaming SSE, timeouty per zapytanie, retry z exponential backoff wylacznie dla bledow przejsciowych (`429`/`503`), kontrolowany fallback miedzy dostawcami oraz twardy limit `maxOutputTokens`;
- 4-warstwowy model ochrony przed naduzyciami i kosztami (Cloudflare WAF -> serwerowy limit UID/IP -> atomowy licznik dzienny/miesieczny -> limit tokenow wejscia/wyjscia);
- projekt kolekcji Firestore (`ai_assistants`, `ai_assistant_threads`, `ai_usage_daily`, `ai_admin_audit_logs`);
- **propozycje regul `firestore.rules` w modelu deny-by-default** oraz wzorzec atomowego wymuszenia limitu **1 darmowego asystenta na UID** przy uzyciu deterministycznego ID dokumentu `free_${request.auth.uid}` (eliminujacego wyscigi rownoleglych zapisow bez koniecznosci uzycia niemozliwych w regulach zliczen kolekcji);
- plan testow w Firebase Firestore Emulator po uruchomieniu srodowiska z Java.

**Wazne**: Plik produkcyjny `firestore.rules` nie zostal zmodyfikowany ani opublikowany w PHASE 18.

---

## L. SEO, Indexing & Typography Audit

Zweryfikowano automatycznie (testy + curl przeciwko `next start`):

- `/sitemap.xml`: dokladnie **58** publicznych URL-i (w tym `/blog` i **24/24** artykuly blogowe); `/asystenci-ai` **nie wystepuje** w sitemapie;
- `/asystenci-ai`:
  - `<meta name="robots" content="noindex, nofollow">` obecne w HTML;
  - naglowek HTTP `X-Robots-Tag: noindex, nofollow` z `next.config.ts`;
  - status HTTP `200` (strona zamknieta, bez ujawniania danych wewnetrznych);
- `/api/ai-assistants/access`:
  - `X-Robots-Tag: noindex, nofollow`;
  - `Cache-Control: no-store, private, max-age=0`;
- `/blog` i wszystkie `24/24` `/blog/[slug]`:
  - HTTP `200`;
  - poprawne `Article` + `BreadcrumbList` + `FAQPage` JSON-LD na wszystkich 24 stronach artykulow;
- Zasada typograficzna PHASE 16 (zero `U+2013` / `U+2014`):
  - **0** wystapien dlugich kresek w wyrenderowanym HTML wszystkich przetestowanych tras (`/` + `/blog` + `24/24` artykulow + `/asystenci-ai` + trasy regresyjne).

---

## M. Automated Verification Matrix

| Bramka / Test | Polecenie / Zakres | Wynik | Szczegoly |
|---|---|---|---|
| TypeScript | `./node_modules/.bin/tsc --noEmit` | **PASS** | 0 bledow typow |
| Testy jednostkowe i regresyjne | `npm test` (`node --test`) | **PASS** | **310 / 310 PASS**, 34 zestawy, 0 fail (w tym nowe testy PHASE 18 i zaktualizowane testy PHASE 16) |
| ESLint | `./node_modules/.bin/eslint src` | **PASS** | 0 bledow, 0 ostrzezen |
| Produkcyjny build Next.js | `NODE_ENV=production ./node_modules/.bin/next build` | **PASS** | **86 / 86** tras zbudowanych czysto (Turbopack, 13.4s) |
| HTTP & SEO audit (`next start`) | `/`, `/blog`, `24/24` artykulow, `/asystenci-ai`, trasy regresyjne | **PASS** | 100% HTTP 200, 24/24 `Article`+`FAQPage` JSON-LD, 0 dlugich kresek |
| API Fail-Closed audit (`next start`) | `GET /api/ai-assistants/access` (bez auth + falszywy token) | **PASS** | `401 locked` bez naglowka, `503 unconfigured` przy braku env admina, `noindex` + `no-store` |
| WebP Assets audit (`next start`) | 12/12 `/assets/blog/*.webp` | **PASS** | 12/12 HTTP 200, `Content-Type: image/webp`, >5 KB kazdy |
| Sitemap audit (`next start`) | `/sitemap.xml` | **PASS** | 58 URL-i, 24 artykuly blogowe, brak `/asystenci-ai` |

---

## N. Multi-Viewport Responsive & Accessibility Verification

Przeprowadzono sekwencyjny audyt w prawdziwej przegladarce Chromium (`playwright-cli`) przeciwko produkcyjnemu serwerowi `next start` w pojedynczej sesji na macierzy **5 rozdzielczosci x 5 tras = 25 punktow kontrolnych**:

- Rozdzielczosci: `1440x900` (desktop), `1024x768` (laptop), `768x1024` (tablet), `390x844` (mobile), `360x740` (small mobile)
- Trasy: `/`, `/blog`, `/blog/ksef-fa3-faktura-vat-obowiazkowe-pola-2026`, `/blog/ile-plytek-farby-i-paneli-kupic-zapas-na-docinki`, `/asystenci-ai`

### Wyniki macierzy (25/25 PASS)

| Kryterium | Wynik |
|---|---|
| Przepelnienie poziome (`scrollWidth > innerWidth + 1`) | **0 / 25** (PASS) |
| Uszkodzone obrazy w widoku (`!complete \|\| naturalWidth === 0`) | **0 / 25** (PASS) |
| Dlugie kreski `U+2013` / `U+2014` w `document.body.innerText` | **0 / 25** (PASS) |
| Kolejnosc `Asystenci AI` bezposrednio po `Konfiguratory` (desktop `1440` i `1024`) | **10 / 10** (PASS) |
| Interaktywne filtrowanie kategorii i wyszukiwanie na `/blog` | **PASS** (28 kart poczatkowych -> 4 po kliknieciu `Budowa i Wyceny` -> 3 po wpisaniu `KSeF`) |
| Strona artykulu (przyklad, bledy, checklista, 3 FAQ `<details>` z klikalnym toggle) | **PASS** |
| `/asystenci-ai` (stan zablokowany, brak ekspozycji kreatora, brak falszywych statystyk, fokus klawiatury `Tab`) | **PASS** |
| Bledy runtime JS (`pageerror` / bledy aplikacji w konsoli) | **0** (PASS) |
| Inspekcja wizualna zrzutow ekranu (`home-1440`, `blog-1440`, `article-1440`, `ai-locked-1440`, `blog-390`) | **PASS** (spojna typografia, brak nakladania elementow, czytelna hierarchia, zrzuty tymczasowe usuniete po audycie) |

---

## O. Regression Verification

Potwierdzono brak regresji w istniejacych modulach CalcuPDF Studio:

- `304` dotychczasowe testy jednostkowe i regresyjne (KSeF FA(3), VAT/marza, CMR, kalkulatory budowy/plytek/farby/paneli/spalania/wynagrodzen/stawki godzinowej/transportu, backup v3/v2/v1, Moje Biurko, walidatory NIP/PESEL/VIN/IBAN, webhooki Tally/Telegram, `adminAuth`, testy bezpieczenstwa PHASE 16) przeszly w 100% bez modyfikacji logiki biznesowej;
- losowe trasy produkcyjne (`/generator-faktur`, `/generator-cmr`, `/kalkulator-plytek`, `/konfiguratory`, `/admin`) zwrocily HTTP `200` z poprawnym `X-Robots-Tag` tam gdzie wymagane (`/konfiguratory`, `/admin`);
- format backupu Local-First, wzory kalkulatorow i mechanizmy generowania PDF pozostaly calkowicie nienaruszone.

---

## P. Blocked / Not Run External Gates (Honest Status)

Zgodnie z zasada pelnej transparentnosci ponizsze bramki zewnetrzne **NIE** zostaly uruchomione w kontenerze lokalnym i wymagaja weryfikacji w srodowisku docelowym / u wlasciciela:

| Bramka | Status | Powod |
|---|---|---|
| Firebase Firestore Emulator Tests (reguly propozycji AI + dotychczasowe reguly) | **BLOCKED / NOT RUN** | Brak srodowiska Java Runtime (`java`) w kontenerze AI Studio |
| Cloudflare Workers `workerd` runtime preview | **BLOCKED / NOT RUN** | Binaria `workerd` przerywaja dzialanie z `SIGILL` na CPU tego kontenera |
| Live wywolania zewnetrznych API AI (Gemini / OpenAI / Anthropic / Mistral) | **NOT RUN (INTENTIONAL)** | PHASE 18 to faza fundamentu, architektury i zamknietego preview - brak kluczy API w srodowisku i celowo brak wywolan live |
| Autoryzowane odblokowanie `/asystenci-ai` realnym tokenem Google Firebase Admina | **NOT RUN (EXTERNAL AUTH)** | Brak skonfigurowanych `NEXT_PUBLIC_FIREBASE_*` i `ADMIN_UIDS`/`ADMIN_EMAILS` w kontenerze lokalnym (sciezka HTTP `200` oraz sciezki `401`/`403`/`503` zweryfikowane testami jednostkowymi handlera) |
| Produkcyjny deploy / publikacja `firestore.rules` / zmiany DNS / Cloudflare | **NOT EXECUTED (STRICTLY OUT OF SCOPE)** | Zakazane zakresem PHASE 18 |

---

## Q. Files Created & Modified Inventory

### Nowe pliki
- `public/assets/blog/blog-hero-studio.webp`
- `public/assets/blog/blog-tiles-interior.webp`
- `public/assets/blog/blog-home-blueprint.webp`
- `public/assets/blog/blog-fleet-fuel.webp`
- `public/assets/blog/blog-b2b-finance.webp`
- `public/assets/blog/blog-contracts-legal.webp`
- `public/assets/blog/budowa-remont.webp`
- `public/assets/blog/cmr-transport.webp`
- `public/assets/blog/finanse-zus.webp`
- `public/assets/blog/ksef-faktury.webp`
- `public/assets/blog/nieruchomosci-prawo.webp`
- `public/assets/blog/umowa-samochod.webp`
- `src/data/blogEnrichments.ts`
- `src/components/BlogCoverImage.tsx`
- `src/components/BlogArticleEnhancements.tsx`
- `src/lib/aiAssistantsContracts.ts`
- `src/lib/aiAssistantsAccessHandler.ts`
- `src/app/api/ai-assistants/access/route.ts`
- `src/app/asystenci-ai/page.tsx`
- `src/components/AiAssistantsPageClient.tsx`
- `src/components/AiAssistantWizardPreview.tsx`
- `src/lib/phase18BlogAndAiFoundation.test.ts`
- `docs/AI-ASSISTANTS-ARCHITECTURE.md`
- `docs/PHASE18-BLOG-AND-AI-FOUNDATION.md`

### Zmodyfikowane pliki
- `.gitignore` (dodano `.checkpoints/`)
- `next.config.ts` (naglowek `X-Robots-Tag: noindex, nofollow` dla `/asystenci-ai` i `/asystenci-ai/(.*)`)
- `src/lib/i18n.ts` (`navAiAssistants` PL/EN)
- `src/data/blogArticles.ts` (integracja 12 okladek WebP, `BLOG_HERO_COVER`, `updatedAt: "2026-12-24"`, scalenie wzbogacen dla 24 artykulow)
- `src/components/Navbar.tsx` (pozycja `Asystenci AI` z ikona klodki obok `Konfiguratory`, desktop breakpoint `lg`)
- `src/components/SiteNavbar.tsx` (pozycja `Asystenci AI` z ikona klodki obok `Konfiguratory`, desktop breakpoint `lg`)
- `src/components/BlogIndexView.tsx` (nowy redakcyjny uklad `/blog`)
- `src/components/BlogArticleClient.tsx` (ulepszony widok artykulu i integracja `BlogCoverImage` + `BlogArticleEnhancements`)
- `src/components/HomeBlogPreviewSection.tsx` (migracja na WebP `BlogCoverImage` i spojny styl redakcyjny)
- `src/app/blog/page.tsx` (integracja z nowym widokiem huba)
- `src/app/blog/[slug]/page.tsx` (dodanie JSON-LD `FAQPage` i powiazanie z wzbogaceniami)
- `src/lib/phase16SecuritySeo.test.ts` (dodanie 12 nowych `.webp` do allowlisty zasobow publicznych oraz asercje `noindex`/sitemap dla `/asystenci-ai`)

---

## R. Owner Action Checklist Before Next Phase / Production Rollout

1. **Przeglad wizualny i merytoryczny**:
   - zweryfikowac lokalnie `/blog`, wybrane artykuly `/blog/[slug]` oraz zamkniety widok `/asystenci-ai`;
   - zdecydowac, czy w kolejnej sesji wygenerowac pozostale 12 indywidualnych zdjec (gotowe prompty w sekcji E).
2. **Konfiguracja uprawnien administratora (srodowisko staging/prod)**:
   - upewnic sie, ze `ADMIN_UIDS` (i opcjonalnie `ADMIN_EMAILS`) sa ustawione jako sekrety serwerowe w Cloudflare Workers / srodowisku hostujacym;
   - przetestowac logowanie kontem administratora na `/asystenci-ai` w srodowisku ze skonfigurowanym Firebase Auth i potwierdzic status HTTP `200` z `/api/ai-assistants/access` oraz odblokowanie widoku PREVIEW.
3. **Decyzje przed PHASE 19 (wdrozenie warstwy wykonawczej Asystentow AI)**:
   - wybrac glownego i zapasowego dostawce AI (rekomendacja z `docs/AI-ASSISTANTS-ARCHITECTURE.md`: Google Gemini jako primary + OpenAI/Anthropic jako fallback);
   - zatwierdzic docelowe limity dzienne/miesieczne dla planu Free (1 asystent na UID) oraz Pro;
   - po zatwierdzeniu architektury z `docs/AI-ASSISTANTS-ARCHITECTURE.md` uruchomic testy nowych regul Firestore w lokalnym Firebase Emulator (z zainstalowana Java) przed jakakolwiek publikacja `firestore.rules`.
4. **Zachowanie bramek z PHASE 17 / 17.1**:
   - utrzymac w mocy niezmienione bramki wydania przed publikacja produkcyjna (Tally Webhook UID, Cloudflare WAF Rate Limiting, weryfikacja `workerd`).

---

## S. Final Phase 18 Verdict & Next Phase Roadmap

- **Werdykt PHASE 18**: **PASS (FOUNDATION COMPLETE, READY FOR OWNER REVIEW)**.
- Wszystkie lokalne cele PHASE 18 zostaly zrealizowane i zweryfikowane: 0 bledow TS, 0 bledow ESLint, **310/310** testow PASS, **86/86** stron w produkcyjnym buildzie Next.js, **24/24** artykulow wzbogaconych z `FAQPage` JSON-LD i lekkimi okladkami WebP, **25/25** testow wielorozdzielczosciowych Playwright PASS bez bledow i bez dlugich kresek, oraz scisle zabezpieczony serwerowo fundament `/asystenci-ai`.
- **Proponowany zakres PHASE 19 (po decyzji wlasciciela)**:
  1. Warstwa serwerowego proxy AI z obsługa streamingu SSE, timeoutow, retry i twardych limitow tokenow/kwot.
  2. Zapis konfiguracji asystentow w Firestore z atomowym egzekwowaniem `free_${uid}` oraz testami w Firestore Emulator.
  3. Opcjonalne dogenerowanie pozostalych 12 indywidualnych zdjec redakcyjnych dla 100% unikalnosci wizualnej kazdego z 24 artykulow.
