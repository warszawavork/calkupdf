import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { POLISH_DOC_TEMPLATES } from "@/data/polishDocuments";
import {
  FileText,
  Receipt,
  Truck,
  ClipboardCheck,
  Car,
  ArrowRight,
  Home,
  FileSignature,
  Scale,
  Briefcase,
  Banknote,
  ShieldAlert,
  FileCheck2,
  KeyRound,
} from "lucide-react";

export const metadata: Metadata = {
  title:
    "Centrum Dokumentów PDF i JPG (14 Wzorów PL) — Oferty, Faktury, Najem, Wypowiedzenia — CalcuPDF",
  description:
    "Najpopularniejsze polskie dokumenty A4 PDF i JPG w jednym miejscu: Umowa najmu mieszkania, Najem okazjonalny (art. 19a), Protokół zdawczo-odbiorczy, Wypowiedzenie umowy, Umowa zlecenie i o dzieło, Pełnomocnictwo, Wezwanie do zapłaty, Pokwitowanie zadatku, Oferty, Faktury VAT (9 typów + KSeF XML), CMR oraz Umowa auta.",
  alternates: { canonical: "/dokumenty" },
};

const SLUG_ICON_MAP = {
  "umowa-najmu-mieszkania": KeyRound,
  "najem-okazjonalny-pakiet": FileSignature,
  "protokol-zdawczo-odbiorczy-mieszkania": Home,
  "wypowiedzenie-umowy": FileCheck2,
  "umowa-zlecenie-dzielo": Briefcase,
  "pelnomocnictwo-upowaznienie": Scale,
  "wezwanie-do-zaplaty": ShieldAlert,
  "pokwitowanie-zadatku-zaliczki": Banknote,
  "reklamacja-towaru": FileSignature,
} as const;

export default function DokumentyHubPage() {
  const plByCat = {
    finanseB2B: POLISH_DOC_TEMPLATES.filter((d) => d.category === "finanse-b2b"),
    pracaKadry: POLISH_DOC_TEMPLATES.filter((d) => d.category === "praca-kadry"),
    nieruchomosci: POLISH_DOC_TEMPLATES.filter((d) => d.category === "nieruchomosci"),
    urzedyPrawo: POLISH_DOC_TEMPLATES.filter((d) => d.category === "urzedy-prawo"),
  };

  const DOC_CATEGORIES = [
    {
      name: "Sprzedaż, Oferty i Finanse B2B",
      badge: "Dla firm, JDG i rozliczeń gotówkowych",
      items: [
        {
          href: "/generator-ofert",
          icon: FileText,
          title: "Generator Ofert i Kosztorysów A4",
          desc: "Szybka biała kartka lub własny design z logo, konstruktorem znaku wodnego, podpisem piórem i 10 paletami.",
          tag: "HIT",
        },
        {
          href: "/generator-faktur",
          icon: Receipt,
          title: "Generator Faktur i Dokumentów (9 typów + KSeF)",
          desc: "Faktura VAT (art. 106e), Korygująca (106j), Zaliczkowa (106f), VAT Marża (119/120), Proforma, Rachunek, PO, WZ i szkic XML FA(3).",
          tag: "9 typów",
        },
        ...plByCat.finanseB2B.map((d) => ({
          href: `/dokumenty/${d.slug}`,
          icon: SLUG_ICON_MAP[d.slug] ?? FileText,
          title: d.title,
          desc: d.hubDesc,
          tag: d.hubTag,
        })),
      ],
    },
    {
      name: "Nieruchomości i Wynajem Mieszkań",
      badge: "Najczęstsze druki na polskim rynku",
      items: [
        ...plByCat.nieruchomosci.map((d) => ({
          href: `/dokumenty/${d.slug}`,
          icon: SLUG_ICON_MAP[d.slug] ?? Home,
          title: d.title,
          desc: d.hubDesc,
          tag: d.hubTag,
        })),
        {
          href: "/protokol-odbioru",
          icon: ClipboardCheck,
          title: "Protokół Odbioru Prac i Remontu",
          desc: "Czytelny druk potwierdzający bezusterkowe wykonanie prac budowlanych, remontowych i zleceń usługowych.",
          tag: "Remonty",
        },
      ],
    },
    {
      name: "Praca, Zlecenia i Kadry",
      badge: "Kodeks Pracy i Kodeks Cywilny",
      items: plByCat.pracaKadry.map((d) => ({
        href: `/dokumenty/${d.slug}`,
        icon: SLUG_ICON_MAP[d.slug] ?? Briefcase,
        title: d.title,
        desc: d.hubDesc,
        tag: d.hubTag,
      })),
    },
    {
      name: "Motoryzacja, Transport i Sprawy Urzędowe",
      badge: "WK, TSL, US, Reklamacje",
      items: [
        {
          href: "/umowa-kupna-sprzedazy-samochodu",
          icon: Car,
          title: "Umowa Kupna-Sprzedaży Samochodu",
          desc: "Zgodna z KC i Wydziałem Komunikacji: godzina wydania auta, tryb „Kupujący wpisze się ręcznie” i cena słownie.",
          tag: "Motoryzacja",
        },
        ...plByCat.urzedyPrawo.map((d) => ({
          href: `/dokumenty/${d.slug}`,
          icon: SLUG_ICON_MAP[d.slug] ?? Scale,
          title: d.title,
          desc: d.hubDesc,
          tag: d.hubTag,
        })),
        {
          href: "/generator-cmr",
          icon: Truck,
          title: "Generator CMR (List Przewozowy)",
          desc: "Międzynarodowy list przewozowy TSL (pola 1–24), 4 oficjalne kolory kopii i szybkie presety tras.",
          tag: "TSL",
        },
      ],
    },
  ];

  const totalCount = DOC_CATEGORIES.reduce((sum, c) => sum + c.items.length, 0);

  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto max-w-[1440px] flex-1 px-4 py-10 sm:px-8 space-y-10">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-2.5 text-xs font-semibold text-amber-800 dark:text-[#DFB36B] tabular-nums">
            {totalCount} gotowych generatorów dla Polski · A4 PDF i JPG
          </div>
          <h1 className="text-balance text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] text-slate-950 dark:text-[#F6F5F2]">
            Centrum Dokumentów{" "}
            <span className="text-gradient-2k27">
              A4 PDF i JPG
            </span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
            Najczęściej poszukiwane polskie dokumenty do pracy, najmu, firmy i spraw
            prywatnych — wypełniasz dane, kwoty przeliczają się słownie, a kopia
            zapisuje się w Twoim Moim Biurku.
          </p>
        </div>

        {DOC_CATEGORIES.map((cat, idx) => {
          const accents = [
            {
              card: "border-l-amber-500 bg-gradient-to-br from-white to-amber-50/40 hover:border-amber-400",
              icon: "border-amber-200/90 bg-amber-50 text-amber-700 group-hover:border-amber-500 group-hover:bg-amber-500 group-hover:text-white",
              tag: "text-amber-700",
              title: "group-hover:text-amber-900",
            },
            {
              card: "border-l-emerald-600 bg-gradient-to-br from-white to-emerald-50/40 hover:border-emerald-400",
              icon: "border-emerald-200/90 bg-emerald-50 text-emerald-700 group-hover:border-emerald-600 group-hover:bg-emerald-600 group-hover:text-white",
              tag: "text-emerald-700",
              title: "group-hover:text-emerald-900",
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
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/80 pb-3">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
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
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {cat.items.length}{" "}
                {cat.items.length === 1
                  ? "wzór"
                  : cat.items.length < 5
                    ? "wzory"
                    : "wzorów"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                      <h3 className={`text-base font-bold text-slate-950 transition-colors ${acc.title}`}>
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className={`mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-slate-900 ${acc.title}`}>
                      <span>Otwórz generator</span>
                      <ArrowRight className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-1 ${acc.tag}`} />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
          );
        })}

        <AdSlot variant="leaderboard" slotId="documents-hub-leaderboard" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
