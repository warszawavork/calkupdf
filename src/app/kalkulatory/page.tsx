import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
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
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto max-w-[1440px] flex-1 px-4 py-10 sm:px-8 space-y-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-2.5 text-xs font-semibold text-amber-800 tabular-nums">
            9 kalkulatorów · Eksport A4 PDF i JPG
          </div>
          <h1 className="text-balance text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] text-slate-950">
            Wszystkie Kalkulatory{" "}
            <span className="text-gradient-2k27">
              → PDF i JPG
            </span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            Wybierz kategorię i policz materiały, budżet budowy, marżę lub
            spalanie auta — gotowy raport A4 w minutę.
          </p>
        </div>

        {CATEGORIES.map((cat, idx) => {
          const accents = [
            {
              card: "border-l-amber-500 bg-gradient-to-br from-white to-amber-50/40 hover:border-amber-400",
              icon: "border-amber-200/90 bg-amber-50 text-amber-700 group-hover:border-amber-500 group-hover:bg-amber-500 group-hover:text-white",
              tag: "text-amber-700",
              title: "group-hover:text-amber-900",
            },
            {
              card: "border-l-indigo-600 bg-gradient-to-br from-white to-indigo-50/40 hover:border-indigo-400",
              icon: "border-indigo-200/90 bg-indigo-50 text-indigo-700 group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white",
              tag: "text-indigo-700",
              title: "group-hover:text-indigo-900",
            },
            {
              card: "border-l-sky-600 bg-gradient-to-br from-white to-sky-50/40 hover:border-sky-400",
              icon: "border-sky-200/90 bg-sky-50 text-sky-700 group-hover:border-sky-600 group-hover:bg-sky-600 group-hover:text-white",
              tag: "text-sky-700",
              title: "group-hover:text-sky-900",
            },
          ];
          const acc = accents[idx % accents.length];
          return (
          <section key={cat.name} className="space-y-4">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-slate-200/80 pb-3">
              <span className={`text-xs font-bold tabular-nums ${acc.tag}`}>
                0{idx + 1}.
              </span>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-950">
                {cat.name}
              </h2>
              <span className="text-xs font-medium text-slate-500">
                · {cat.badge}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {cat.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group rounded-2xl border border-slate-200/90 border-l-4 p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between ${acc.card}`}
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${acc.icon}`}>
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <span className={`text-xs font-semibold ${acc.tag}`}>
                          {item.tag}
                        </span>
                      </div>
                      <h3 className={`text-sm sm:text-[15px] font-bold text-slate-950 transition-colors ${acc.title}`}>
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className={`mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-slate-900 ${acc.title}`}>
                      <span>Otwórz kalkulator</span>
                      <ArrowRight className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-1 ${acc.tag}`} />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
          );
        })}

        <AdSlot variant="leaderboard" slotId="calculators-hub-leaderboard" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
