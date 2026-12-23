"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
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
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { AdSlot } from "@/components/AdSlot";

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
      "Interaktywna wizualizacja 3D ścian 1–6 i podłogi, odpad %, paczki, klej i fuga.",
    descEn:
      "Interactive 3D preview for 1–6 walls and floor, waste %, boxes, adhesive, and grout.",
    metaPl: "Wizualizacja 3D",
    metaEn: "3D Preview",
  },
  {
    href: "/kalkulator-budowy-domu",
    category: "construction",
    icon: HomeIcon,
    titlePl: "Kalkulator Budowy Domu 2026",
    titleEn: "2026 House Build Cost Estimator",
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
    titlePl: "Kalkulator Wynagrodzeń 2026 (Brutto → Netto)",
    titleEn: "Poland 2026 Salary Calculator (Gross → Net)",
    descPl:
      "UoP, Zlecenie, Dzieło i porównanie B2B: ZUS 2026, zdrowotna 9%, PIT-2, ulga do 26 lat i PPK.",
    descEn:
      "UoP, Mandate, Task & B2B comparison: 2026 ZUS, 9% health, PIT-2, under-26 relief, and PPK.",
    metaPl: "Stawki 2026",
    metaEn: "2026 Rates",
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
      "Minimalna stawka netto/brutto i dniówka z uwzględnieniem ZUS 2026, podatków i urlopu.",
    descEn:
      "Minimum net/gross hourly & daily rate factoring in 2026 ZUS, income tax, and paid leave.",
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
      "Benzyna, Diesel i Elektryk (EV kWh/100 km) + miesięczny raport A4 w PDF i JPG.",
    descEn:
      "Petrol, Diesel, and Electric (EV kWh/100 km) + monthly A4 report in PDF and JPG.",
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
  accentText: string;
  iconStyle: string;
}[] = [
  {
    id: "construction",
    num: "01.",
    labelPl: "Budowa i Remont",
    labelEn: "Construction & Renovation",
    accentText: "text-amber-700 dark:text-[#E4AB52]",
    iconStyle:
      "border-amber-200/90 dark:border-[#DFA44C]/30 bg-amber-50/80 dark:bg-[#DFA44C]/10 text-amber-700 dark:text-[#E4AB52] group-hover:border-amber-500 group-hover:bg-amber-500 group-hover:text-white",
  },
  {
    id: "finance",
    num: "02.",
    labelPl: "Biznes i Finanse B2B",
    labelEn: "Business & B2B Finance",
    accentText: "text-emerald-700 dark:text-emerald-400",
    iconStyle:
      "border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 group-hover:border-emerald-600 group-hover:bg-emerald-600 group-hover:text-white",
  },
  {
    id: "transport",
    num: "03.",
    labelPl: "Auto i Transport TSL",
    labelEn: "Automotive & TSL Transport",
    accentText: "text-sky-700 dark:text-sky-400",
    iconStyle:
      "border-sky-200/90 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-500/10 text-sky-700 dark:text-sky-400 group-hover:border-sky-600 group-hover:bg-sky-600 group-hover:text-white",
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
    <main className="mx-auto max-w-[1440px] flex-1 px-4 py-10 sm:px-8 space-y-10">
      {/* Header */}
      <div className="mx-auto max-w-3xl text-center">
        <div className="mb-2.5 text-xs font-semibold text-amber-800 dark:text-[#E4AB52] tabular-nums">
          {pl
            ? "9 kalkulatorów · Stawki 2026 · Eksport A4 PDF i JPG"
            : "9 Calculators · 2026 Rates · A4 PDF & JPG Export"}
        </div>
        <h1 className="text-balance text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] text-slate-950 dark:text-[#F6F5F2]">
          {pl ? "Wszystkie Kalkulatory " : "All Calculators "}
          <span className="text-gradient-2k27">→ PDF &amp; JPG</span>
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
          {pl
            ? "Wybierz kategorię i policz materiały, budżet budowy, wynagrodzenie 2026, marżę lub spalanie — gotowy raport A4 w minutę."
            : "Pick a category to calculate materials, house construction budget, 2026 Polish payroll, margins, or freight — ready as an A4 report in seconds."}
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-4 sm:flex-row sm:items-center sm:justify-between">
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
            className={`min-h-[36px] whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeCategory === "all"
                ? "border-slate-950 bg-slate-950 text-white dark:border-[#E4AB52] dark:bg-[#E4AB52] dark:text-slate-950"
                : "border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CCD8] hover:border-slate-400"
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
                className={`min-h-[36px] whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-slate-950 bg-slate-950 text-white dark:border-[#E4AB52] dark:bg-[#E4AB52] dark:text-slate-950"
                    : "border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] text-slate-700 dark:text-[#C5CCD8] hover:border-slate-400"
                }`}
              >
                {pl ? cat.labelPl : cat.labelEn} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              pl ? "Szukaj kalkulatora…" : "Search calculators…"
            }
            aria-label={pl ? "Szukaj kalkulatora" : "Search calculators"}
            className="min-h-[38px] w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] pl-9 pr-8 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 focus:border-amber-400 focus:bg-white dark:focus:bg-[#181E2A]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={pl ? "Wyczyść wyszukiwanie" : "Clear search"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Grids — clean 1px cards */}
      {visibleCategories.length > 0 ? (
        visibleCategories.map((cat) => {
          const items = filtered.filter((item) => item.category === cat.id);
          return (
            <section key={cat.id} className="space-y-4">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-slate-200/80 dark:border-white/[0.08] pb-3">
                <span className={`text-xs font-bold tabular-nums ${cat.accentText}`}>
                  {cat.num}
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                  {pl ? cat.labelPl : cat.labelEn}
                </h2>
                <span className="text-xs font-medium text-slate-500 dark:text-[#9CA6B8] tabular-nums">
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 dark:hover:border-[#DFA44C]/55 hover:shadow-md"
                    >
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${cat.iconStyle}`}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </div>
                          <span className={`text-xs font-semibold ${cat.accentText}`}>
                            {pl ? item.metaPl : item.metaEn}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-[15px] font-bold text-slate-950 dark:text-[#F4F5F7] transition-colors group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                          {pl ? item.titlePl : item.titleEn}
                        </h3>
                        <p className="mt-1.5 text-[13px] text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                          {pl ? item.descPl : item.descEn}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-900 dark:text-[#E8ECF2] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                        <span>{pl ? "Otwórz kalkulator" : "Open calculator"}</span>
                        <ArrowRight
                          className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-1 ${cat.accentText}`}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })
      ) : (
        <div className="rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-10 text-center">
          <p className="text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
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
            className="mt-4 inline-flex min-h-[38px] items-center rounded-xl bg-slate-950 dark:bg-[#E4AB52] px-4 py-2 text-xs font-bold text-white dark:text-slate-950 cursor-pointer"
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
