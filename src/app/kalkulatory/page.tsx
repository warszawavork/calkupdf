import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import {
  Grid2x2,
  PaintBucket,
  Layers,
  Home as HomeIcon,
  Percent,
  Clock,
  Wallet,
  Fuel,
  Truck,
  ArrowRight,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Darmowe Kalkulatory Budowlane, Biznesowe i Motoryzacyjne PDF — CalcuPDF",
  description:
    "Wszystkie darmowe kalkulatory online z eksportem do PDF i JPG: płytki 3D, budowa domu, farba, panele, marża i VAT, stawka godzinowa B2B, spalanie EV oraz koszt transportu TSL.",
  alternates: { canonical: "/kalkulatory" },
};

const CATEGORIES = [
  {
    name: "Budowa i Remont",
    badge: "4 kalkulatory",
    items: [
      {
        href: "/kalkulator-plytek",
        icon: Grid2x2,
        title: "Kalkulator Płytek 3D → PDF",
        desc: "Interaktywna wizualizacja 3D ścian 1–6 i podłogi, odpad %, paczki, klej i fuga.",
        tag: "HIT 3D",
      },
      {
        href: "/kalkulator-budowy-domu",
        icon: HomeIcon,
        title: "Kalkulator Budowy Domu 2026",
        desc: "Kompletny kosztorys 6 etapów: działka, media, fundament, stan surowy, wykończenie i płot.",
        tag: "6 etapów",
      },
      {
        href: "/kalkulator-farby",
        icon: PaintBucket,
        title: "Kalkulator Farby i Malowania",
        desc: "Powierzchnia ścian i sufitów, liczba warstw, wydajność, wiadra i grunt.",
        tag: "PDF / JPG",
      },
      {
        href: "/kalkulator-paneli",
        icon: Layers,
        title: "Kalkulator Paneli i Podłóg",
        desc: "Metraż pokoju, zapas na docinki, liczba paczek, podkład i listwy przypodłogowe.",
        tag: "PDF / JPG",
      },
    ],
  },
  {
    name: "Biznes i Finanse B2B",
    badge: "3 kalkulatory",
    items: [
      {
        href: "/kalkulator-wynagrodzen",
        icon: Wallet,
        title: "Kalkulator Wynagrodzeń 2026 (Brutto → Netto)",
        desc: "UoP, Zlecenie, Dzieło: ZUS, zdrowotna 9%, PIT-2, ulga do 26 lat, PPK i koszt pracodawcy.",
        tag: "HIT PL",
      },
      {
        href: "/kalkulator-marzy-vat",
        icon: Percent,
        title: "Kalkulator Marży, Narzutu i VAT",
        desc: "Wizualny pasek struktury ceny, progi marży 1 kliknięciem i prognoza zysku miesięcznego.",
        tag: "Wizualny",
      },
      {
        href: "/kalkulator-stawki-godzinowej",
        icon: Clock,
        title: "Kalkulator Stawki Godzinowej B2B",
        desc: "Minimalna stawka netto/brutto i dniówka z uwzględnieniem ZUS, podatków i urlopu.",
        tag: "B2B",
      },
    ],
  },
  {
    name: "Auto i Transport TSL",
    badge: "2 kalkulatory",
    items: [
      {
        href: "/kalkulator-spalania",
        icon: Fuel,
        title: "Kalkulator Spalania i Dziennik Tankowań",
        desc: "Benzyna, Diesel i Elektryk (EV kWh/100 km) + miesięczny raport PDF z przeglądarki.",
        tag: "Dziennik",
      },
      {
        href: "/kalkulator-transportu",
        icon: Truck,
        title: "Kalkulator Kosztu Transportu i Frachtu",
        desc: "Paliwo, opłaty drogowe, stawka za km i sugerowany fracht netto dla firm TSL.",
        tag: "TSL",
      },
    ],
  },
];

export default function KalkulatoryHubPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 group">
            <FoxLogo className="h-11 w-11 shadow-sm transition-transform group-hover:scale-105" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calcu<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Centrum Kalkulatorów PDF
              </span>
            </div>
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Strona główna
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] flex-1 px-4 py-10 sm:px-8 space-y-10">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Wszystkie Kalkulatory{" "}
            <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
              → PDF i JPG
            </span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-500">
            Wybierz kategorię i policz materiały, budżet budowy, marżę lub
            spalanie auta — 100% za darmo w przeglądarce.
          </p>
        </div>

        {CATEGORIES.map((cat) => (
          <section key={cat.name} className="space-y-4">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-extrabold text-slate-900">
                {cat.name}
              </h2>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                {cat.badge}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {cat.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group card-3d rounded-2xl border border-white/80 bg-white/90 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/60 flex flex-col justify-between"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white transition-transform group-hover:scale-105">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          {item.tag}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-slate-900 group-hover:text-amber-600">
                      Otwórz kalkulator
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        <AdSlot variant="leaderboard" slotId="calculators-hub-leaderboard" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
