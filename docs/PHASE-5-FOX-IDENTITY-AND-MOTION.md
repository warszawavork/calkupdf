# CalcuPDF.com - Phase 5: Zachowanie tozsamosci Liska i bezpieczne animacje (`docs/PHASE-5-FOX-IDENTITY-AND-MOTION.md`)

Data: 2026-12-25  
Priorytet: **Zachowanie dokladnego, oryginalnego wygladu Liska CalcuPDF bez zadnego przeprojektowania postaci.**

---

## 1. Zabezpieczone oryginalne pliki Liska (SHA-256)

Zaden plik graficzny Liska nie zostal zmodyfikowany, przerysowany, wygenerowany na nowo ani poddany filtrom zmieniajacym kolory lub styl.

| Plik | Rozmiar | SHA-256 (przed i po zmianach) | Status |
|---|---|---|---|
| `public/assets/fox-logo-clickable.webp` | 7.6 KB | `f441512e1894713d1e105ffae65325ba372f2a680aa7003b941c787e2ba6a3b8` | Identiczny (bit w bit) |
| `public/assets/fox-hero-exact.webp` | 37 KB | `b1f5237c2112cfed365f88327ba6e8831c5ac630bb8434abe1c59e584ed4b5b7` | Identiczny (bit w bit) |
| `public/assets/fox-logo-3d.jpg` | 27 KB | `42552cc1b8a6126e24c0bc93ee547f7737180c5c50fca59b738f5ff8d9220e87` | Identiczny (bit w bit) |
| `public/assets/fox-favicon.png` | 63 KB | `360a56fc066007d7723748104486d04c6cdb089819aa3fe981b8670a6baf9247` | Identiczny (bit w bit) |

---

## 2. Wszystkie miejsca uzycia Liska

Wszystkie komponenty UI uzywaja wylacznie dwoch kanonicznych assetow (zero duplikatow, zero nowych avatarow):
- `src/components/FoxLogo.tsx` (naglowek `SiteNavbar`, `Navbar`, stopka `SiteFooter`, `error.tsx`, `not-found.tsx`): `/assets/fox-logo-clickable.webp`
- `src/components/FoxMascot.tsx` (baner prezentacyjny na stronie glownej): `/assets/fox-logo-clickable.webp`
- `src/components/FoxHelperWidget.tsx` (plywajacy przycisk pomocnika i naglowek czatu): `/assets/fox-logo-clickable.webp`
- `src/components/LivingFoxStage.tsx` (duza scena Liska przy biurku na `/` i `/en`): `/assets/fox-hero-exact.webp`
- Metadane OpenGraph (`layout.tsx` i podstrony): `/assets/fox-logo-3d.jpg`

---

## 3. Wprowadzone bezpieczne animacje i interakcje (bez zmiany wygladu)

Poniewaz oryginalne assety sa statycznymi grafikami rastrowymi WebP (bez zewnetrznego rigu 3D GLB/FBX), zastosowano wylacznie bezpieczne transformacje calej istniejacej postaci na warstwie kompozytora GPU (bez rozcinania elementow, bez nakladania czesci twarzy i bez filtrow barwnych):

1. **`src/app/globals.css`**:
   - `.animate-fox-idle-sway`: delikatny oddech gora-dol i subtelne kolysanie calej sceny biurka (`translate3d` + `rotate`).
   - `.animate-fox-launcher-idle`: spokojne unoszenie i lekkie przechylenie przycisku plywajacego Liska, gdy czat jest zamkniety.
   - `.animate-fox-click-hop` / `.animate-fox-click-hop-alt`: krotki, sprezysty podskok i przechylenie calej postaci po kliknieciu.
   - `.animate-fox-chat-enter`: plynne wysuniecie okna czatu z naroznika przycisku (`transform-origin: bottom right`).
   - `.animate-fox-thinking-nod`: delikatne przechylanie avatara w naglowku czatu podczas generowania odpowiedzi (`loading === true`).
   - Wszystkie animacje (w tym `.animate-fox-float`) sa objate `@media (prefers-reduced-motion: reduce)`.
2. **`src/components/LivingFoxStage.tsx`**:
   - Interaktywne przechylenie 3D calego oryginalnego obrazka (`perspective(1100px) rotateX rotateY translate3d`) podazajace za kursorem na urzadzeniach z mysza, sterowane istniejacym silnikiem sprezynowym `stepSpringValue`.
   - Subtelne kolysanie w spoczynku (`animate-fox-idle-sway`) i sprezysty podskok po kliknieciu (`animate-fox-click-hop`).
   - Wykorzystanie istniejacej logiki `computeDocsProximity` i `getFoxBubblePayload` z `src/lib/foxHeroState.ts`: dymek pojawia sie czysto w gornym prawym rogu sceny, nie zaslaniajac pyska ani okularow Liska, oraz umozliwia szybkie przejscie do generatora ofert.
   - Poprawiony znak diakrytyczny w tekscie alternatywnym (`dokumentow` -> `dokumentów`).
3. **`src/components/FoxHelperWidget.tsx`**:
   - Ten sam oryginalny `/assets/fox-logo-clickable.webp` na przycisku i w naglowku czatu.
   - Unoszenie w spoczynku (gdy okno zamkniete), podskok przy otwarciu/zamknieciu, plynna animacja otwierania panelu czatu i spokojne kiwniecie w trakcie myslenia.
4. **`src/components/FoxMascot.tsx`** i **`src/components/FoxLogo.tsx`**:
   - Dodano sprezysty podskok po kliknieciu portretu (`FoxMascot`) oraz jawne klasy `motion-reduce:animate-none` i `motion-reduce:transition-none` w obu komponentach.

---

## 4. Testy ochrony tozsamosci i weryfikacja

- Dodano `src/lib/foxIdentityPreservation.test.ts`:
  - weryfikuje niezmienione sumy SHA-256 wszystkich 4 plikow graficznych Liska;
  - sprawdza, ze komponenty Liska korzystaja wylacznie z kanonicznych assetow i nie stosuja filtrow (`hue-rotate`, `saturate`, `sepia`, `invert`, `grayscale`, `brightness`, `contrast`);
  - sprawdza obecnosc zabezpieczen `prefers-reduced-motion` i brak dlugich kresek (`U+2013`/`U+2014`).
- TypeScript (`./node_modules/.bin/tsc --noEmit`): **`PASS`** (`0` bledow).
- ESLint (`npm run lint`): **`PASS`** (`0` bledow, `0` ostrzezen).
- Testy automatyczne (`npm test`): **`PASS`** (**`422/422 PASS`**, `39 suites`, `0 fail`, `0 skipped`, `20.0 s`, w tym `src/lib/foxIdentityPreservation.test.ts`).
- Production build (`compile_applet`): **`PASS`** (`Build succeeded - the applet is compiled`).
- Playwright (`http://localhost:3000/`): **`PASS`** (`1440` i `360` px -> `ov: 0`, `longDashes: 0`, `Errors: 0, Warnings: 0`; wszystkie obrazy Liska to kanoniczne `/assets/fox-logo-clickable.webp` `256x256` `filter: none` i `/assets/fox-hero-exact.webp` `934x754` z wylacznie oryginalnym `drop-shadow`; `hasIdleSway: true`, `hasLauncherIdle: true`, klik w hero -> `hasClickHop: true` + `hasBubble: true`, otwarcie czatu -> `hasChatEnter: true` + ten sam `chatAvatarSrc`).
