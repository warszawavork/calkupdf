import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calculator, FileText } from "lucide-react";

export type SeoClusterId = "business" | "construction" | "auto" | "finance";

interface ClusterLink {
  href: string;
  label: string;
  desc: string;
  kind: "doc" | "calc" | "blog";
}

const CLUSTERS: Record<SeoClusterId, { title: string; links: ClusterLink[] }> = {
  business: {
    title: "Powiązane narzędzia i poradniki dla firm",
    links: [
      {
        href: "/generator-ofert",
        label: "Generator Ofert Handlowych PDF",
        desc: "Szybka oferta (także bez VAT) lub własne logo, pieczątka i podpis.",
        kind: "doc",
      },
      {
        href: "/generator-faktur",
        label: "Generator Faktur VAT i KSeF FA(3)",
        desc: "Faktura VAT, korygująca, proforma, rachunek, WZ i szkic XML.",
        kind: "doc",
      },
      {
        href: "/kalkulator-marzy-vat",
        label: "Kalkulator Marży, Narzutu i VAT",
        desc: "Policz bezpieczną cenę netto/brutto zanim wyślesz ofertę klientowi.",
        kind: "calc",
      },
      {
        href: "/blog/oferta-handlowa-bez-vat-zwolnienie-2026",
        label: "Poradnik: Oferta handlowa bez VAT (2026)",
        desc: "Podstawa prawna zwolnienia z VAT (art. 113) i wzór poprawnej adnotacji.",
        kind: "blog",
      },
      {
        href: "/blog/ksef-fa3-faktura-vat-obowiazkowe-pola-2026",
        label: "Poradnik: Faktura VAT i KSeF FA(3) 2026",
        desc: "Obowiązkowe pola z art. 106e ustawy o VAT i checklista przed wysyłką.",
        kind: "blog",
      },
      {
        href: "/ustawienia-firmy",
        label: "Ustawienia Firmy i Katalog Usług",
        desc: "Zapisz logo, profile doradców i stały cennik do wszystkich dokumentów.",
        kind: "doc",
      },
    ],
  },
  construction: {
    title: "Powiązane kalkulatory i dokumenty budowlane",
    links: [
      {
        href: "/kalkulator-budowy-domu",
        label: "Kalkulator Budowy Domu 2026",
        desc: "6 etapów budowy: działka, przyłącza, stan surowy, płot i koszt za m².",
        kind: "calc",
      },
      {
        href: "/kalkulator-plytek",
        label: "Kalkulator Płytek 3D → PDF",
        desc: "Wizualizacja pomieszczenia, zapas %, paczki, klej i przeniesienie do oferty.",
        kind: "calc",
      },
      {
        href: "/protokol-odbioru",
        label: "Protokół Odbioru Prac i Remontu",
        desc: "Druk A4 ze zdjęciami, listą usterek, gwarancją i pieczątką.",
        kind: "doc",
      },
      {
        href: "/kalkulator-farby",
        label: "Kalkulator Farby (Ściany i Sufity)",
        desc: "Policz litry i wiadra z odliczeniem okien oraz drzwi.",
        kind: "calc",
      },
      {
        href: "/blog/ile-kosztuje-budowa-domu-2026-etapy-kosztorys",
        label: "Poradnik: Ile kosztuje budowa domu 100 m² w 2026?",
        desc: "Realny udział 6 etapów w budżecie oraz ukryte koszty mediów.",
        kind: "blog",
      },
      {
        href: "/blog/protokol-odbioru-prac-budowlanych-remontu-wzor-2026",
        label: "Poradnik: Protokół odbioru prac i usterki",
        desc: "Jak zabezpieczyć odbiór bezusterkowy i termin poprawek.",
        kind: "blog",
      },
    ],
  },
  auto: {
    title: "Powiązane narzędzia motoryzacyjne i TSL",
    links: [
      {
        href: "/umowa-kupna-sprzedazy-samochodu",
        label: "Umowa Kupna-Sprzedaży Samochodu A4",
        desc: "2 egzemplarze z walidacją VIN, przebiegiem i kwotą słownie.",
        kind: "doc",
      },
      {
        href: "/kalkulator-spalania",
        label: "Spalanie i Dziennik Tankowań (EV / Diesel)",
        desc: "Zapisuj tankowania i pobierz miesięczny raport kosztów PDF.",
        kind: "calc",
      },
      {
        href: "/generator-cmr",
        label: "Generator Listu Przewozowego CMR",
        desc: "Pola 1–24 Konwencji Genewskiej i 4 kolory kopii A4.",
        kind: "doc",
      },
      {
        href: "/kalkulator-transportu",
        label: "Kalkulator Kosztów Transportu i Frachtu",
        desc: "Paliwo, myto, stawka za km i zysk na trasie dla TSL.",
        kind: "calc",
      },
      {
        href: "/blog/umowa-kupna-sprzedazy-samochodu-pcc3-rejestracja-2026",
        label: "Poradnik: Umowa auta, PCC-3 i rejestracja 2026",
        desc: "Terminy 14 i 30 dni w Wydziale Komunikacji oraz podatek 2%.",
        kind: "blog",
      },
      {
        href: "/blog/list-przewozowy-cmr-pola-1-24-konwencja-genewska",
        label: "Poradnik: Jak wypełnić list CMR (pola 1–24)",
        desc: "Najczęstsze błędy kierowców i spedytorów w transporcie międzynarodowym.",
        kind: "blog",
      },
    ],
  },
  finance: {
    title: "Powiązane kalkulatory finansowe i B2B",
    links: [
      {
        href: "/kalkulator-wynagrodzen",
        label: "Kalkulator Wynagrodzeń 2026 (Brutto → Netto)",
        desc: "UoP, Zlecenie, Dzieło — ZUS, zdrowotna 9%, PIT-2, ulga do 26 lat.",
        kind: "calc",
      },
      {
        href: "/kalkulator-stawki-godzinowej",
        label: "Kalkulator Stawki Godzinowej B2B / Freelance",
        desc: "Wyznacz bezpieczną stawkę netto/h z urlopem, ZUS i kosztami stałymi.",
        kind: "calc",
      },
      {
        href: "/kalkulator-marzy-vat",
        label: "Kalkulator Marży, Narzutu i VAT",
        desc: "Przelicz cenę zakupu na zysk netto i stawkę VAT bez pomyłki.",
        kind: "calc",
      },
      {
        href: "/generator-faktur",
        label: "Generator Faktur VAT i Rachunków",
        desc: "Wystaw czystą fakturę A4 PDF/JPG lub szkic XML KSeF FA(3).",
        kind: "doc",
      },
      {
        href: "/blog/wynagrodzenie-uop-zlecenie-dzielo-b2b-jak-liczyc-2026",
        label: "Poradnik: UoP vs B2B i realna stawka godzinowa",
        desc: "Dlaczego nie wolno dzielić pensji przez 168 godzin.",
        kind: "blog",
      },
      {
        href: "/blog/marza-narzut-i-vat-wzory-roznice-przyklady",
        label: "Poradnik: Marża, narzut i VAT — wzory i przykłady",
        desc: "Jak nie oddać całego zysku przy udzielaniu rabatów klientom.",
        kind: "blog",
      },
    ],
  },
};

export function RelatedSeoCluster({
  cluster,
  currentHref,
}: {
  cluster: SeoClusterId;
  currentHref?: string;
}) {
  const data = CLUSTERS[cluster];
  const items = data.links.filter((l) => l.href !== currentHref).slice(0, 4);

  return (
    <section className="no-print mx-auto max-w-[1440px] px-4 py-8 sm:px-8">
      <div className="rounded-3xl border border-slate-200/90 bg-white/95 p-5 sm:p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950">
            {data.title}
          </h2>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900"
          >
            <span>Wszystkie poradniki</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const borderCls =
              item.kind === "doc"
                ? "border-l-amber-500 hover:border-amber-400 bg-gradient-to-br from-white to-amber-50/35"
                : item.kind === "calc"
                  ? "border-l-emerald-600 hover:border-emerald-400 bg-gradient-to-br from-white to-emerald-50/35"
                  : "border-l-indigo-600 hover:border-indigo-400 bg-gradient-to-br from-white to-indigo-50/35";
            const badgeCls =
              item.kind === "doc"
                ? "text-amber-700"
                : item.kind === "calc"
                  ? "text-emerald-700"
                  : "text-indigo-700";
            const Icon =
              item.kind === "doc"
                ? FileText
                : item.kind === "calc"
                  ? Calculator
                  : BookOpen;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex flex-col justify-between rounded-2xl border border-slate-200/90 border-l-4 p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${borderCls}`}
              >
                <div>
                  <div className={`mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold ${badgeCls}`}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {item.kind === "doc"
                        ? "Generator PDF"
                        : item.kind === "calc"
                          ? "Kalkulator"
                          : "Poradnik SEO"}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-950 group-hover:text-slate-800 leading-snug">
                    {item.label}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {item.desc}
                  </p>
                </div>
                <div className={`mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-bold ${badgeCls}`}>
                  <span>Otwórz</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
