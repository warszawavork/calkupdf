# CalcuPDF.com - Blog Image & License Audit (`docs/BLOG-IMAGE-LICENSES.md`)

Data aktualizacji: 2026-12-25
Status licencyjny fotografii autorskich/stockowych: **BLOCKED (brak dostepu do zewnetrznego banku licencjonowanych fotografii w srodowisku budowania)**

---

## 1. Zasada uczciwosci wizualnej

Wszystkie 12 aktywnych plikow okladkowych `.webp` w katalogu `public/assets/blog/` to lokalne grafiki redakcyjne / wygenerowane wizualizacje studyjne, **NIE** potwierdzone licencjonowane fotografie reporterskie/stockowe z zewnętrznych banków zdjęć (np. Unsplash/Pexels/Getty z zapisanym dowodem licencji).

- **Co naprawiono w fazie Mega Rebuild (2026-12-25):**
  - Usunieto 6 nieuzywanych duplikatow `.jpg` (`budowa-remont.jpg`, `cmr-transport.jpg`, `finanse-zus.jpg`, `ksef-faktury.jpg`, `nieruchomosci-prawo.jpg`, `umowa-samochod.jpg`), ktore zasmiecaly `public/assets/blog/` i nie byly nigdzie referencjonowane.
  - Zaktualizowano allowliste w `src/lib/phase16SecuritySeo.test.ts`.
  - Zachowano 12 lokalnych plikow `.webp` (0 zewnetrznych hotlinkow, 0 broken images `naturalWidth === 0`).
  - Nie wygenerowano nowych obrazow AI udajacych prawdziwe fotografie i nie podpisano grafik redakcyjnych jako zdjecia reporterskie.
- **Co pozostaje BLOCKED (akcja wlasciciela):**
  - Dostarczenie 24 unikalnych, tematycznie dopasowanych, licencjonowanych fotografii (lub zdjec wlasnych) w formacie `.webp` (16:9, np. 1600x900) oraz uzupelnienie kolumn `Autor`, `Licencja`, `Zrodlo URL` w ponizszej tabeli.

---

## 2. Rejestr wszystkich 24 artykulow bloga

| # | Slug artykulu | Aktualny zasob w `public/assets/blog/` | Typ zasobu | Wspoldzielony? | Status fotografii licencjonowanej |
|---|---|---|---|---|---|
| 1 | `ksef-fa3-faktura-vat-obowiazkowe-pola-2026` | `/assets/blog/ksef-faktury.webp` | Grafika redakcyjna (local WebP) | Tak (3 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 2 | `list-przewozowy-cmr-pola-1-24-konwencja-genewska` | `/assets/blog/cmr-transport.webp` | Grafika redakcyjna (local WebP) | Nie (1 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 3 | `marza-narzut-i-vat-wzory-roznice-przyklady` | `/assets/blog/finanse-zus.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 4 | `ile-plytek-farby-i-paneli-kupic-zapas-na-docinki` | `/assets/blog/blog-tiles-interior.webp` | Grafika redakcyjna (local WebP) | Nie (1 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 5 | `umowa-kupna-sprzedazy-samochodu-pcc3-rejestracja-2026` | `/assets/blog/umowa-samochod.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 6 | `wynagrodzenie-uop-zlecenie-dzielo-b2b-jak-liczyc-2026` | `/assets/blog/blog-b2b-finance.webp` | Grafika redakcyjna (local WebP) | Tak (3 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 7 | `oferta-handlowa-bez-vat-zwolnienie-2026` | `/assets/blog/blog-hero-studio.webp` | Grafika redakcyjna (local WebP) | Tak (Hero + 2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 8 | `protokol-odbioru-prac-budowlanych-remontu-wzor-2026` | `/assets/blog/budowa-remont.webp` | Grafika redakcyjna (local WebP) | Nie (1 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 9 | `ile-kosztuje-budowa-domu-2026-etapy-kosztorys` | `/assets/blog/blog-home-blueprint.webp` | Grafika redakcyjna (local WebP) | Nie (1 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 10 | `umowa-najmu-mieszkania-2026-kaucja-wypowiedzenie-wzor` | `/assets/blog/nieruchomosci-prawo.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 11 | `faktura-proforma-a-faktura-vat-kiedy-wystawic-2026` | `/assets/blog/blog-hero-studio.webp` | Grafika redakcyjna (local WebP) | Tak (Hero + 2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 12 | `wezwanie-do-zaplaty-wzor-pdf-odsetki-termin-2026` | `/assets/blog/blog-b2b-finance.webp` | Grafika redakcyjna (local WebP) | Tak (3 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 13 | `spalanie-auta-i-kilometrowka-2026-jak-liczyc-koszt-trasy` | `/assets/blog/blog-fleet-fuel.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 14 | `leasing-czy-kredyt-na-firme-2026-koszty-vat-pit` | `/assets/blog/blog-fleet-fuel.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 15 | `wypowiedzenie-umowy-o-prace-2026-okresy-wzor-pdf` | `/assets/blog/blog-contracts-legal.webp` | Grafika redakcyjna (local WebP) | Tak (4 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 16 | `umowa-zlecenie-a-umowa-o-dzielo-2026-zus-podatki-wzor` | `/assets/blog/blog-contracts-legal.webp` | Grafika redakcyjna (local WebP) | Tak (4 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 17 | `najem-okazjonalny-2026-jak-zrobic-koszt-notariusza-pakiet` | `/assets/blog/blog-contracts-legal.webp` | Grafika redakcyjna (local WebP) | Tak (4 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 18 | `jak-napisac-reklamacje-towaru-rekojmia-2026-wzor-pdf` | `/assets/blog/blog-contracts-legal.webp` | Grafika redakcyjna (local WebP) | Tak (4 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 19 | `faktura-korygujaca-2026-kiedy-wystawic-ksef-wzor` | `/assets/blog/ksef-faktury.webp` | Grafika redakcyjna (local WebP) | Tak (3 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 20 | `faktura-zaliczkowa-i-koncowa-2026-rozliczenie-vat` | `/assets/blog/ksef-faktury.webp` | Grafika redakcyjna (local WebP) | Tak (3 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 21 | `zadatek-a-zaliczka-2026-roznice-pokwitowanie-kw` | `/assets/blog/finanse-zus.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 22 | `pelnomocnictwo-wydzial-komunikacji-poczta-2026-oplata-17-zl` | `/assets/blog/umowa-samochod.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 23 | `protokol-zdawczo-odbiorczy-mieszkania-2026-liczniki-kaucja` | `/assets/blog/nieruchomosci-prawo.webp` | Grafika redakcyjna (local WebP) | Tak (2 art.) | **BLOCKED** - brak licencjonowanej fotografii |
| 24 | `stawka-godzinowa-b2b-2026-jak-wyliczyc-zus-urlop` | `/assets/blog/blog-b2b-finance.webp` | Grafika redakcyjna (local WebP) | Tak (3 art.) | **BLOCKED** - brak licencjonowanej fotografii |

---

## 3. Instrukcja podmiany na prawdziwe fotografie (dla wlasciciela)

1. Pobierz licencjonowane fotografie (np. z prawem do uzytku komercyjnego bez hotlinkowania) i przekonwertuj je do `.webp` w proporcji `16:9` (zalecane `1600x900`, waga `< 180 KB`).
2. Zapisz je lokalnie w `public/assets/blog/<slug>.webp`.
3. Dopisz nowe sciezki do `BLOG_COVER_LIBRARY` i `SLUG_COVER_KEY` w `src/data/blogArticles.ts` oraz do `allowedPublicFiles` w `src/lib/phase16SecuritySeo.test.ts`.
4. Zapisz autora, typ licencji i link zrodlowy w niniejszym pliku i zmien status z `BLOCKED` na `PASS`.
