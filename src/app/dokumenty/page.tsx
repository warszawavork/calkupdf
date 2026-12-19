import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import {
  FileText,
  Receipt,
  Truck,
  ClipboardCheck,
  Car,
  ArrowRight,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Centrum Dokumentów PDF i JPG — Oferty, Faktury VAT, CMR, Umowy — CalcuPDF",
  description:
    "Wszystkie darmowe generatory dokumentów A4 PDF i JPG w jednym miejscu: Oferty handlowe, Faktury VAT, Proforma, Rachunek, CMR, Protokół odbioru oraz Umowa kupna-sprzedaży samochodu.",
  alternates: { canonical: "/dokumenty" },
};

const DOC_CATEGORIES = [
  {
    name: "Oferty i Faktury",
    badge: "Sprzedaż B2B / B2C",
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
        title: "Generator Faktur i Dokumentów (6 typów)",
        desc: "Faktura VAT (art. 106e), Proforma, Rachunek (Receipt), Zamówienie PO, Specyfikacja WZ i Uniwersalny PDF.",
        tag: "6 typów",
      },
    ],
  },
  {
    name: "Transport, Budowa i Umowy",
    badge: "Gotowe druki A4",
    items: [
      {
        href: "/umowa-kupna-sprzedazy-samochodu",
        icon: Car,
        title: "Umowa Kupna-Sprzedaży Samochodu",
        desc: "Zgodna z KC i Wydziałem Komunikacji: godzina wydania auta, tryb „Kupujący wpisze się ręcznie” i cena słownie.",
        tag: "Nowość",
      },
      {
        href: "/generator-cmr",
        icon: Truck,
        title: "Generator CMR (List Przewozowy)",
        desc: "Międzynarodowy list przewozowy TSL (pola 1–24), 4 oficjalne kolory kopii i szybkie presety tras.",
        tag: "TSL",
      },
      {
        href: "/protokol-odbioru",
        icon: ClipboardCheck,
        title: "Protokół Odbioru Prac",
        desc: "Czytelny druk potwierdzający wykonanie prac budowlanych, remontowych i zleceń usługowych.",
        tag: "A4 PDF",
      },
    ],
  },
];

export default function DokumentyHubPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 group">
            <FoxLogo className="h-12 w-12" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calcu<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Centrum Dokumentów PDF
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/kalkulatory"
              className="hidden sm:inline-flex rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Kalkulatory →
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ← Strona główna
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] flex-1 px-4 py-10 sm:px-8 space-y-10">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Centrum Dokumentów{" "}
            <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
              A4 PDF i JPG
            </span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-500">
            Wybierz gotowy generator — wypełnij dane i pobierz czysty dokument A4
            w 60 sekund, 100% za darmo i lokalnie w przeglądarce.
          </p>
        </div>

        {DOC_CATEGORIES.map((cat) => (
          <section key={cat.name} className="space-y-4">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-extrabold text-slate-900">
                {cat.name}
              </h2>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                {cat.badge}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          {item.tag}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-amber-700">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-slate-900 group-hover:text-amber-600">
                      Otwórz generator
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        <AdSlot variant="leaderboard" slotId="documents-hub-leaderboard" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
