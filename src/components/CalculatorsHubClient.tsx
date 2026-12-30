"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FolderOpen,
  Fuel,
  Grid2x2,
  Home as HomeIcon,
  Layers,
  PaintBucket,
  Percent,
  Search,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { useSiteLang } from "@/lib/useSiteLang";
import { getDocumentHubGridClass } from "@/lib/phase10Studio";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { AdSlot } from "@/components/AdSlot";
import { WorkspaceQuickGuide } from "@/components/ui/WorkspaceQuickGuide";
import { FoxSceneCard } from "@/components/FoxSceneCard";

type CalcCategoryId = "all" | "construction" | "finance" | "transport";

interface CalcEntry {
  href: string;
  category: Exclude<CalcCategoryId, "all">;
  icon: React.ComponentType<{ className?: string }>;
  titlePl: string;
  titleEn: string;
  descPl: string;
  descEn: string;
  metaPl: string;
  metaEn: string;
}

const CALC_ITEMS: CalcEntry[] = [
  {
    href: "/kalkulator-plytek",
    category: "construction",
    icon: Grid2x2,
    titlePl: "Kalkulator Płytek 3D → PDF",
    titleEn: "3D Tile Calculator → PDF",
    descPl:
      "Interaktywna wizualizacja 3D ścian 1-6 i podłogi, odpad %, paczki, klej i fuga.",
    descEn:
      "Interactive 3D preview for 1-6 walls and floor, waste %, boxes, adhesive, and grout.",
    metaPl: "Wizualizacja 3D",
    metaEn: "3D Preview",
  },
  {
    href: "/kalkulator-budowy-domu",
    category: "construction",
    icon: HomeIcon,
    titlePl: "Kalkulator Budowy Domu",
    titleEn: "House Build Cost Estimator",
    descPl:
      "Kompletny kosztorys 6 etapów: działka, media, fundament, stan surowy, wykończenie i płot.",
    descEn:
      "Complete 6-stage budget: plot, utilities, foundation, shell, interior finishing, and fence.",
    metaPl: "6 etapów",
    metaEn: "6 Stages",
  },
  {
    href: "/kalkulator-farby",
    category: "construction",
    icon: PaintBucket,
    titlePl: "Kalkulator Farby i Malowania",
    titleEn: "Paint & Coverage Calculator",
    descPl:
      "Powierzchnia ścian i sufitów, liczba warstw, wydajność, wiadra i grunt.",
    descEn:
      "Wall & ceiling area, number of coats, coverage yield, paint buckets, and primer.",
    metaPl: "PDF / JPG",
    metaEn: "PDF / JPG",
  },
  {
    href: "/kalkulator-paneli",
    category: "construction",
    icon: Layers,
    titlePl: "Kalkulator Paneli i Podłóg",
    titleEn: "Flooring & Laminate Calculator",
    descPl:
      "Metraż pokoju, zapas na docinki, liczba paczek, podkład i listwy przypodłogowe.",
    descEn:
      "Room area, cutting waste reserve, box count, underlayment, and skirting boards.",
    metaPl: "PDF / JPG",
    metaEn: "PDF / JPG",
  },
  {
    href: "/kalkulator-wynagrodzen",
    category: "finance",
    icon: Wallet,
    titlePl: "Kalkulator Wynagrodzeń (Brutto → Netto)",
    titleEn: "Poland Salary Calculator (Gross → Net)",
    descPl:
      "UoP, Zlecenie, Dzieło i porównanie B2B: wskaźniki 2026/2027, ZUS, zdrowotna 9%, PIT-2, ulga do 26 lat i PPK.",
    descEn:
      "UoP, Mandate, Task & B2B comparison: 2026/2027 rates, ZUS, 9% health, PIT-2, under-26 relief, and PPK.",
    metaPl: "2026 / 2027",
    metaEn: "2026 / 2027",
  },
  {
    href: "/kalkulator-marzy-vat",
    category: "finance",
    icon: Percent,
    titlePl: "Kalkulator Marży, Narzutu i VAT",
    titleEn: "Margin, Markup & VAT Calculator",
    descPl:
      "Wizualny pasek struktury ceny, progi marży 1 kliknięciem i prognoza zysku miesięcznego.",
    descEn:
      "Visual price breakdown bar, 1-click margin presets, and monthly profit projection.",
    metaPl: "Netto ↔ Brutto",
    metaEn: "Net ↔ Gross",
  },
  {
    href: "/kalkulator-stawki-godzinowej",
    category: "finance",
    icon: Clock,
    titlePl: "Kalkulator Stawki Godzinowej B2B",
    titleEn: "B2B Freelance Hourly Rate Calculator",
    descPl:
      "Minimalna stawka netto/brutto i dniówka z uwzględnieniem kosztów JDG, podatków i urlopu.",
    descEn:
      "Minimum net/gross hourly & daily rate factoring in B2B costs, income tax, and paid leave.",
    metaPl: "B2B / JDG",
    metaEn: "B2B / Sole Prop",
  },
  {
    href: "/kalkulator-spalania",
    category: "transport",
    icon: Fuel,
    titlePl: "Kalkulator Spalania i Dziennik Tankowań",
    titleEn: "Fuel & EV Consumption Logbook",
    descPl:
      "Benzyna, Diesel i Elektryk (EV kWh/100 km) + miesięczny raport A4 w PDF, JPG i CSV.",
    descEn:
      "Petrol, Diesel, and Electric (EV kWh/100 km) + monthly A4 report in PDF, JPG, and CSV.",
    metaPl: "Benzyna / EV",
    metaEn: "ICE / EV",
  },
  {
    href: "/kalkulator-transportu",
    category: "transport",
    icon: Truck,
    titlePl: "Kalkulator Kosztu Transportu i Frachtu",
    titleEn: "Freight & Transport Cost Calculator",
    descPl:
      "Paliwo, opłaty drogowe, stawka za km i sugerowany fracht netto dla firm TSL.",
    descEn:
      "Fuel, road tolls, per-km rate, and target net freight price for TSL carriers.",
    metaPl: "TSL / Fracht",
    metaEn: "TSL / Freight",
  },
];

const CATEGORY_META: {
  id: Exclude<CalcCategoryId, "all">;
  num: string;
  labelPl: string;
  labelEn: string;
  iconStyle: string;
  metaText: string;
}[] = [
  {
    id: "construction",
    num: "01.",
    labelPl: "Budowa i Remont",
    labelEn: "Construction & Renovation",
    metaText: "text-[#A94D0E]",
    iconStyle:
      "bg-[#FDF1E5] text-[#A94D0E] border-[#F1C9A3] group-hover:bg-[#E98636] group-hover:text-[#20252B] group-hover:border-[#E98636]",
  },
  {
    id: "finance",
    num: "02.",
    labelPl: "Biznes i Finanse B2B",
    labelEn: "Business & B2B Finance",
    metaText: "text-[#1F4E4A]",
    iconStyle:
      "bg-[#DCE8E6] text-[#1F4E4A] border-[#C1D6D3] group-hover:bg-[#1F4E4A] group-hover:text-white group-hover:border-[#1F4E4A]",
  },
  {
    id: "transport",
    num: "03.",
    labelPl: "Auto i Transport TSL",
    labelEn: "Automotive & TSL Transport",
    metaText: "text-[#4E5866]",
    iconStyle:
      "bg-[#EFEBE3] text-[#20252B] border-[#20252B]/12 group-hover:bg-[#20252B] group-hover:text-white group-hover:border-[#20252B]",
  },
];

export function CalculatorsHubClient() {
  const lang = useSiteLang();
  const pl = lang === "pl";
  const [activeCategory, setActiveCategory] = useState<CalcCategoryId>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CALC_ITEMS.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return `${item.titlePl} ${item.titleEn} ${item.descPl} ${item.descEn}`
        .toLowerCase()
        .includes(q);
    });
  }, [activeCategory, query]);

  const visibleCategories = CATEGORY_META.filter((cat) =>
    filtered.some((item) => item.category === cat.id)
  );

  return (
    <main className="mx-auto max-w-[1440px] w-full flex-1 bg-[#F6F3EE] px-4 py-8 sm:px-6 lg:px-8 space-y-7">
      {/* Studio Header aligned with DocumentsHubClient */}
      <header className="flex flex-col gap-4 border-b border-[#20252B]/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#626C7A] tabular-nums">
            <span className="font-semibold text-[#A94D0E]">
              {pl ? "Centrum kalkulatorów" : "Calculator Suite"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{pl ? "9 kalkulatorów" : "9 calculators"}</span>
            <span aria-hidden="true">·</span>
            <span>{pl ? "Stawki 2026 / 2027 · A4 PDF i JPG" : "2026 / 2027 Rates · A4 PDF & JPG"}</span>
          </div>
          <h1 className="mt-1.5 text-balance text-2xl sm:text-4xl font-extrabold tracking-tight text-[#20252B]">
            {pl ? "Wszystkie kalkulatory A4" : "All A4 Calculators"}
          </h1>
          <p className="mt-2 text-sm text-[#4E5866] leading-relaxed max-w-2xl">
            {pl
              ? "Policz materiały budowlane, budżet domu, wynagrodzenie, marżę B2B lub fracht TSL - z natychmiastowym eksportem do czystego raportu A4 PDF i JPG."
              : "Calculate construction materials, house budgets, Polish payroll, B2B margins, or freight - ready as a clean A4 PDF and JPG report."}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end xl:flex-row xl:items-center shrink-0">
          <FoxSceneCard
            variant="calculators"
            lang={lang}
            size="sm"
            eyebrow={pl ? "Lisek Kalkulatorów 3D" : "3D Calculators Fox"}
            caption={
              pl
                ? "Zapisuj warianty w historii Local-First i porównuj po 2 wyniki obok siebie."
                : "Save runs in Local-First history and compare any 2 results side-by-side."
            }
          />
          <Link
            href={pl ? "/#moje-biurko" : "/en#moje-biurko"}
            className="inline-flex min-h-[42px] w-fit shrink-0 items-center gap-2 rounded-xl border border-[#20252B]/14 bg-white px-4 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF1E5] whitespace-nowrap"
          >
            <FolderOpen className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
            <span>{pl ? "Zapisane w Moim Biurku" : "Saved in My Desk"}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#626C7A]" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <WorkspaceQuickGuide
        guideId="calculators-hub"
        title={pl ? "Szybki start: jak pracować z kalkulatorami" : "Quick start: working with calculators"}
        dismissLabel={pl ? "Ukryj wskazówkę" : "Hide guide"}
        restoreLabel={pl ? "Jak zacząć?" : "How to start?"}
        steps={
          pl
            ? [
                {
                  label: "Wybierz kategorię",
                  detail: "Zawęź listę do budowy, finansów B2B lub transportu TSL.",
                },
                {
                  label: "Wpisz własne stawki",
                  detail: "Wyniki przeliczają się na żywo w przeglądarce bez logowania.",
                },
                {
                  label: "Pobierz raport A4",
                  detail: "Zapisz kalkulację w Moim Biurku albo wyeksportuj PDF / JPG.",
                },
              ]
            : [
                {
                  label: "Pick a category",
                  detail: "Filter by construction, B2B finance, or TSL transport.",
                },
                {
                  label: "Enter your numbers",
                  detail: "All totals recalculate live in your browser with no sign-up.",
                },
                {
                  label: "Export clean A4",
                  detail: "Save to My Desk locally or download a crisp A4 PDF / JPG.",
                },
              ]
        }
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-3xl border border-[#20252B]/10 bg-white p-4 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label={pl ? "Kategorie kalkulatorów" : "Calculator categories"}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === "all"}
            onClick={() => setActiveCategory("all")}
            className={`min-h-[40px] whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              activeCategory === "all"
                ? "border-[#20252B] bg-[#20252B] text-white"
                : "border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
            }`}
          >
            {pl ? `Wszystkie (${CALC_ITEMS.length})` : `All (${CALC_ITEMS.length})`}
          </button>
          {CATEGORY_META.map((cat) => {
            const count = CALC_ITEMS.filter((i) => i.category === cat.id).length;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-[38px] whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                  active
                    ? "border-[#E98636]/55 bg-[#FDF3E8] text-[#9A4B11] shadow-2xs"
                    : "border-[#20252B]/10 bg-white text-[#4E5866] hover:border-[#E98636]/60 hover:text-[#20252B]"
                }`}
              >
                {pl ? cat.labelPl : cat.labelEn} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7480]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pl ? "Szukaj kalkulatora…" : "Search calculators…"}
            aria-label={pl ? "Szukaj kalkulatora" : "Search calculators"}
            className="min-h-[42px] w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-9 text-xs text-[#20252B] placeholder:text-[#6B7480] focus:border-[#E98636] focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={pl ? "Wyczyść wyszukiwanie" : "Clear search"}
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Grids - balanced count-aware columns with zero orphan slots */}
      {visibleCategories.length > 0 ? (
        visibleCategories.map((cat) => {
          const items = filtered.filter((item) => item.category === cat.id);
          return (
            <section key={cat.id} className="space-y-4">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-[#20252B]/10 pb-3">
                <span className="text-xs font-bold tabular-nums text-[#A94D0E]">
                  {cat.num}
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-[#20252B]">
                  {pl ? cat.labelPl : cat.labelEn}
                </h2>
                <span className="text-xs font-medium text-[#4E5866] tabular-nums">
                  · {items.length}{" "}
                  {pl
                    ? items.length === 1
                      ? "kalkulator"
                      : items.length < 5
                      ? "kalkulatory"
                      : "kalkulatorów"
                    : items.length === 1
                    ? "calculator"
                    : "calculators"}
                </span>
              </div>

              <div className={getDocumentHubGridClass(items.length)}>
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex flex-col justify-between rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-[0_2px_10px_-6px_rgba(32,37,43,0.08)] transition-all duration-150 ease-out hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:shadow-[0_18px_32px_-20px_rgba(32,37,43,0.18)]"
                    >
                      <div>
                        <div className="mb-3.5 flex items-center justify-between gap-2">
                          <div
                            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${cat.iconStyle}`}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </div>
                          <span className={`text-xs font-bold tabular-nums ${cat.metaText}`}>
                            {pl ? item.metaPl : item.metaEn}
                          </span>
                        </div>
                        <h3 className="text-[15px] font-extrabold tracking-tight text-[#20252B] transition-colors group-hover:text-[#A94D0E]">
                          {pl ? item.titlePl : item.titleEn}
                        </h3>
                        <p className="mt-1.5 text-[13px] text-[#4E5866] leading-relaxed">
                          {pl ? item.descPl : item.descEn}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[#20252B]/8 pt-3 text-xs font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                        <span>{pl ? "Otwórz kalkulator" : "Open calculator"}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#A94D0E] transition-transform duration-150 group-hover:translate-x-1" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })
      ) : (
        <div className="rounded-3xl border border-dashed border-[#20252B]/18 bg-[#FAF8F4] p-10 text-center">
          <p className="text-sm font-extrabold text-[#20252B]">
            {pl
              ? "Nie znaleziono kalkulatorów dla tego wyszukiwania."
              : "No calculators matched your filter."}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory("all");
              setQuery("");
            }}
            className="mt-4 inline-flex min-h-[42px] items-center rounded-xl bg-[#20252B] px-5 py-2 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
          >
            {pl ? "Pokaż wszystkie kalkulatory" : "Show all calculators"}
          </button>
        </div>
      )}

      {/* Legal Notice for Calculators */}
      <LegalDisclaimerBanner kind="calculators" className="!px-0 !pb-0" />

      <AdSlot variant="leaderboard" slotId="calculators-hub-leaderboard" />
    </main>
  );
}
