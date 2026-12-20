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
          <div className="mb-2.5 text-xs font-semibold text-amber-800 dark:text-[#DFB36B] tabular-nums">
            9 darmowych kalkulatorów · Eksport A4 PDF i JPG
          </div>
          <h1 className="text-balance text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] text-slate-950 dark:text-[#F6F5F2]">
            Wszystkie Kalkulatory{" "}
            <span className="text-gradient-2k27">
              → PDF i JPG
            </span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
            Wybierz kategorię i policz materiały, budżet budowy, marżę lub
            spalanie auta — 100% za darmo w przeglądarce.
          </p>
        </div>

        {CATEGORIES.map((cat, idx) => (
          <section key={cat.name} className="space-y-4">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-slate-200/80 dark:border-white/[0.08] pb-3">
              <span className="text-xs font-bold text-amber-700 dark:text-[#E4AB52] tabular-nums">
                0{idx + 1}.
              </span>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                {cat.name}
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-[#8E98A8]">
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
                    className="group card-3d rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/60 dark:hover:border-[#DFA44C]/55 dark:hover:bg-[#151B26] flex flex-col justify-between"
                  >
                    <div>
                      <div className="mb-3.5 flex items-center justify-between">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/14 dark:ring-1 dark:ring-[#DFA44C]/30 text-amber-400 dark:text-[#E4AB52] transition-transform duration-200 group-hover:scale-105">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="text-xs font-semibold text-amber-800 dark:text-[#DFB36B]">
                          {item.tag}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-[15px] font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-amber-700 dark:group-hover:text-[#F5DCAB] transition-colors">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-900 dark:text-[#E8ECF2] group-hover:text-amber-700 dark:group-hover:text-[#F5DCAB]">
                      <span>Otwórz kalkulator</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#7E899B] transition-transform group-hover:translate-x-1 group-hover:text-amber-700 dark:group-hover:text-[#E4AB52]" />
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
