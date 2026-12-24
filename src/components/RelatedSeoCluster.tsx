"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calculator, FileText } from "lucide-react";
import { useSiteLang } from "@/lib/useSiteLang";

export type SeoClusterId = "business" | "construction" | "auto" | "finance";

interface ClusterLink {
  href: string;
  label: string;
  labelEn: string;
  desc: string;
  descEn: string;
  kind: "doc" | "calc" | "blog";
}

const CLUSTERS: Record<
  SeoClusterId,
  { title: string; titleEn: string; links: ClusterLink[] }
> = {
  business: {
    title: "Powiązane narzędzia i poradniki dla firm",
    titleEn: "Related Business Tools & Guides",
    links: [
      {
        href: "/generator-ofert",
        label: "Generator Ofert Handlowych PDF",
        labelEn: "Commercial Quote Generator PDF",
        desc: "Szybka oferta (także bez VAT) lub własne logo, pieczątka i podpis.",
        descEn: "Quick offer (including VAT-exempt) or custom logo, stamp, and signature.",
        kind: "doc",
      },
      {
        href: "/generator-faktur",
        label: "Generator Faktur VAT i KSeF FA(3)",
        labelEn: "VAT Invoice & KSeF FA(3) Generator",
        desc: "Faktura VAT, korygująca, proforma, rachunek, WZ i szkic XML.",
        descEn: "VAT, credit note, proforma, receipt, dispatch note, and XML export.",
        kind: "doc",
      },
      {
        href: "/kalkulator-marzy-vat",
        label: "Kalkulator Marży, Narzutu i VAT",
        labelEn: "Margin, Markup & VAT Calculator",
        desc: "Policz bezpieczną cenę netto/brutto zanim wyślesz ofertę klientowi.",
        descEn: "Check net and gross profitability before sending your quote.",
        kind: "calc",
      },
      {
        href: "/blog/oferta-handlowa-bez-vat-zwolnienie-2026",
        label: "Poradnik: Oferta handlowa bez VAT (2026)",
        labelEn: "Guide: VAT-Exempt Commercial Quotes (2026)",
        desc: "Podstawa prawna zwolnienia z VAT (art. 113) i wzór poprawnej adnotacji.",
        descEn: "Legal basis for VAT exemption under Art. 113 and wording examples.",
        kind: "blog",
      },
      {
        href: "/blog/ksef-fa3-faktura-vat-obowiazkowe-pola-2026",
        label: "Poradnik: Faktura VAT i KSeF FA(3) 2026",
        labelEn: "Guide: Polish VAT Invoice & KSeF FA(3) 2026",
        desc: "Obowiązkowe pola z art. 106e ustawy o VAT i checklista przed wysyłką.",
        descEn: "Mandatory Art. 106e invoice fields and pre-dispatch checklist.",
        kind: "blog",
      },
      {
        href: "/ustawienia-firmy",
        label: "Ustawienia Firmy i Katalog Usług",
        labelEn: "Company Profile & Service Catalog",
        desc: "Zapisz logo, profile doradców i stały cennik do wszystkich dokumentów.",
        descEn: "Save your logo, advisor profiles, and price list across documents.",
        kind: "doc",
      },
    ],
  },
  construction: {
    title: "Powiązane kalkulatory i dokumenty budowlane",
    titleEn: "Related Construction Calculators & Documents",
    links: [
      {
        href: "/kalkulator-budowy-domu",
        label: "Kalkulator Budowy Domu 2026",
        labelEn: "2026 House Build Cost Estimator",
        desc: "6 etapów budowy: działka, przyłącza, stan surowy, płot i koszt za m².",
        descEn: "6 build stages: land, utilities, shell stage, finishes, and cost per m².",
        kind: "calc",
      },
      {
        href: "/kalkulator-plytek",
        label: "Kalkulator Płytek 3D → PDF",
        labelEn: "3D Tile & Grout Calculator → PDF",
        desc: "Wizualizacja pomieszczenia, zapas %, paczki, klej i przeniesienie do oferty.",
        descEn: "Room layout preview, waste %, boxes, adhesive, and 1-click quote export.",
        kind: "calc",
      },
      {
        href: "/protokol-odbioru",
        label: "Protokół Odbioru Prac i Remontu",
        labelEn: "Work & Renovation Handover Protocol",
        desc: "Druk A4 ze zdjęciami, listą usterek, gwarancją i pieczątką.",
        descEn: "A4 protocol with photo attachments, snag list, warranty, and stamp.",
        kind: "doc",
      },
      {
        href: "/kalkulator-farby",
        label: "Kalkulator Farby (Ściany i Sufity)",
        labelEn: "Wall & Ceiling Paint Calculator",
        desc: "Policz litry i wiadra z odliczeniem okien oraz drzwi.",
        descEn: "Estimate liters and buckets with door and window deductions.",
        kind: "calc",
      },
      {
        href: "/blog/ile-kosztuje-budowa-domu-2026-etapy-kosztorys",
        label: "Poradnik: Ile kosztuje budowa domu 100 m² w 2026?",
        labelEn: "Guide: 100 m² House Build Costs in 2026",
        desc: "Realny udział 6 etapów w budżecie oraz ukryte koszty mediów.",
        descEn: "Stage-by-stage budget split and overlooked utility connection costs.",
        kind: "blog",
      },
      {
        href: "/blog/protokol-odbioru-prac-budowlanych-remontu-wzor-2026",
        label: "Poradnik: Protokół odbioru prac i usterki",
        labelEn: "Guide: Renovation Handover Protocol & Snag List",
        desc: "Jak zabezpieczyć odbiór bezusterkowy i termin poprawek.",
        descEn: "How to document snag-free acceptance and repair deadlines.",
        kind: "blog",
      },
    ],
  },
  auto: {
    title: "Powiązane narzędzia motoryzacyjne i TSL",
    titleEn: "Related Automotive & TSL Freight Tools",
    links: [
      {
        href: "/umowa-kupna-sprzedazy-samochodu",
        label: "Umowa Kupna-Sprzedaży Samochodu A4",
        labelEn: "Vehicle Sale Agreement A4",
        desc: "2 egzemplarze z walidacją VIN, przebiegiem i kwotą słownie.",
        descEn: "2 printable copies with VIN check, mileage, and written-out price.",
        kind: "doc",
      },
      {
        href: "/kalkulator-spalania",
        label: "Spalanie i Dziennik Tankowań (EV / Diesel)",
        labelEn: "Fuel & EV Energy Logbook",
        desc: "Zapisuj tankowania i pobierz miesięczny raport kosztów PDF.",
        descEn: "Track fill-ups or charging sessions and export monthly PDF reports.",
        kind: "calc",
      },
      {
        href: "/generator-cmr",
        label: "Generator Listu Przewozowego CMR",
        labelEn: "CMR Consignment Note Generator",
        desc: "Pola 1-24 Konwencji Genewskiej i 4 kolory kopii A4.",
        descEn: "Geneva Convention boxes 1-24 with 4 color-coded A4 copies.",
        kind: "doc",
      },
      {
        href: "/kalkulator-transportu",
        label: "Kalkulator Kosztów Transportu i Frachtu",
        labelEn: "Transport & Freight Rate Calculator",
        desc: "Paliwo, myto, stawka za km i zysk na trasie dla TSL.",
        descEn: "Fuel, tolls, per-km cost, and net route margin for hauliers.",
        kind: "calc",
      },
      {
        href: "/blog/umowa-kupna-sprzedazy-samochodu-pcc3-rejestracja-2026",
        label: "Poradnik: Umowa auta, PCC-3 i rejestracja 2026",
        labelEn: "Guide: Car Sale Contract, PCC-3 Tax & Registration",
        desc: "Terminy 14 i 30 dni w Wydziale Komunikacji oraz podatek 2%.",
        descEn: "14-day tax and 30-day registration deadlines in Poland plus 2% duty.",
        kind: "blog",
      },
      {
        href: "/blog/list-przewozowy-cmr-pola-1-24-konwencja-genewska",
        label: "Poradnik: Jak wypełnić list CMR (pola 1-24)",
        labelEn: "Guide: Filling Out a CMR Waybill (Boxes 1-24)",
        desc: "Najczęstsze błędy kierowców i spedytorów w transporcie międzynarodowym.",
        descEn: "Common driver and dispatcher mistakes in international road freight.",
        kind: "blog",
      },
    ],
  },
  finance: {
    title: "Powiązane kalkulatory finansowe i B2B",
    titleEn: "Related Finance & B2B Calculators",
    links: [
      {
        href: "/kalkulator-wynagrodzen",
        label: "Kalkulator Wynagrodzeń 2026 (Brutto → Netto)",
        labelEn: "Poland 2026 Salary Calculator (Gross → Net)",
        desc: "UoP, Zlecenie, Dzieło - ZUS, zdrowotna 9%, PIT-2, ulga do 26 lat.",
        descEn: "Employment & civil contracts - ZUS, 9% health, PIT-2, and under-26 relief.",
        kind: "calc",
      },
      {
        href: "/kalkulator-stawki-godzinowej",
        label: "Kalkulator Stawki Godzinowej B2B / Freelance",
        labelEn: "B2B & Freelance Hourly Rate Calculator",
        desc: "Wyznacz bezpieczną stawkę netto/h z urlopem, ZUS i kosztami stałymi.",
        descEn: "Find your target net hourly rate including leave, ZUS, and overhead.",
        kind: "calc",
      },
      {
        href: "/kalkulator-marzy-vat",
        label: "Kalkulator Marży, Narzutu i VAT",
        labelEn: "Margin, Markup & VAT Calculator",
        desc: "Przelicz cenę zakupu na zysk netto i stawkę VAT bez pomyłki.",
        descEn: "Convert cost to margin, markup, and VAT accurately.",
        kind: "calc",
      },
      {
        href: "/generator-faktur",
        label: "Generator Faktur VAT i Rachunków",
        labelEn: "VAT Invoice & Receipt Generator",
        desc: "Wystaw czystą fakturę A4 PDF/JPG lub szkic XML KSeF FA(3).",
        descEn: "Issue A4 PDF/JPG invoices or KSeF FA(3) XML drafts.",
        kind: "doc",
      },
      {
        href: "/blog/wynagrodzenie-uop-zlecenie-dzielo-b2b-jak-liczyc-2026",
        label: "Poradnik: UoP vs B2B i realna stawka godzinowa",
        labelEn: "Guide: Employment vs B2B & True Hourly Rate",
        desc: "Dlaczego nie wolno dzielić pensji przez 168 godzin.",
        descEn: "Why dividing target monthly pay by 168 hours underprices B2B work.",
        kind: "blog",
      },
      {
        href: "/blog/marza-narzut-i-vat-wzory-roznice-przyklady",
        label: "Poradnik: Marża, narzut i VAT - wzory i przykłady",
        labelEn: "Guide: Margin vs Markup & VAT Formulas",
        desc: "Jak nie oddać całego zysku przy udzielaniu rabatów klientom.",
        descEn: "How to avoid wiping out profit when discounting client quotes.",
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
  const lang = useSiteLang();
  const pl = lang === "pl";
  const data = CLUSTERS[cluster];
  const items = data.links.filter((l) => l.href !== currentHref).slice(0, 4);

  return (
    <section className="no-print mx-auto max-w-[1440px] px-4 py-8 sm:px-8">
      <div className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#20252B]">
            {pl ? data.title : data.titleEn}
          </h2>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#A94D0E] hover:text-[#20252B] transition-colors"
          >
            <span>{pl ? "Wszystkie poradniki" : "All guides"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const iconBoxCls =
              item.kind === "doc"
                ? "bg-[#FDF1E5] text-[#A94D0E]"
                : item.kind === "calc"
                  ? "bg-[#DCE8E6] text-[#1F4E4A]"
                  : "bg-[#20252B] text-[#E98636]";
            const badgeCls =
              item.kind === "doc"
                ? "text-[#A94D0E]"
                : item.kind === "calc"
                  ? "text-[#1F4E4A]"
                  : "text-[#20252B]";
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
                className="group flex flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/70 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636] hover:bg-white hover:shadow-sm motion-reduce:hover:translate-y-0"
              >
                <div>
                  <div className={`mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold ${badgeCls}`}>
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-lg ${iconBoxCls}`}>
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                    </span>
                    <span>
                      {item.kind === "doc"
                        ? pl
                          ? "Generator PDF"
                          : "PDF Generator"
                        : item.kind === "calc"
                          ? pl
                            ? "Kalkulator"
                            : "Calculator"
                          : pl
                            ? "Poradnik"
                            : "Guide"}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#20252B] group-hover:text-[#A94D0E] transition-colors leading-snug">
                    {pl ? item.label : item.labelEn}
                  </h3>
                  <p className="mt-1 text-xs text-[#4E5866] leading-relaxed line-clamp-2">
                    {pl ? item.desc : item.descEn}
                  </p>
                </div>
                <div className={`mt-3 flex items-center justify-between border-t border-[#20252B]/8 pt-2.5 text-xs font-bold ${badgeCls}`}>
                  <span>{pl ? "Otwórz" : "Open"}</span>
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
