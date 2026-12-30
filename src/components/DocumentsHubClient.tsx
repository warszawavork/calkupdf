"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Briefcase,
  Car,
  ClipboardCheck,
  FileCheck2,
  FileSignature,
  FileText,
  FolderOpen,
  Home,
  KeyRound,
  Receipt,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { POLISH_DOC_TEMPLATES } from "@/data/polishDocuments";
import { POLISH_DOC_EN } from "@/data/polishDocumentsEn";
import { AdSlot } from "@/components/AdSlot";
import { useSiteLang } from "@/lib/useSiteLang";
import { getLegalDisclaimer } from "@/lib/legalDisclaimers";
import {
  type DocumentHubSortMode,
  getDocumentHubGridClass,
  sortDocumentHubItems,
} from "@/lib/phase10Studio";
import { WorkspaceQuickGuide } from "@/components/ui/WorkspaceQuickGuide";
import { FoxSceneCard } from "@/components/FoxSceneCard";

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

type CategoryFilter = "all" | "finanse" | "nieruchomosci" | "praca" | "urzedy";

export function DocumentsHubClient() {
  const lang = useSiteLang();
  const pl = lang === "pl";
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<DocumentHubSortMode>("default");
  const legal = getLegalDisclaimer("documents", lang);

  const categories = useMemo(() => {
    const plByCat = {
      finanseB2B: POLISH_DOC_TEMPLATES.filter((d) => d.category === "finanse-b2b"),
      pracaKadry: POLISH_DOC_TEMPLATES.filter((d) => d.category === "praca-kadry"),
      nieruchomosci: POLISH_DOC_TEMPLATES.filter((d) => d.category === "nieruchomosci"),
      urzedyPrawo: POLISH_DOC_TEMPLATES.filter((d) => d.category === "urzedy-prawo"),
    };

    const mapTemplate = (d: (typeof POLISH_DOC_TEMPLATES)[number]) => {
      const en = POLISH_DOC_EN[d.slug];
      return {
        href: `/dokumenty/${d.slug}`,
        icon: SLUG_ICON_MAP[d.slug] ?? FileText,
        title: pl ? d.title : en.title,
        desc: pl ? d.hubDesc : en.hubDesc,
        tag: pl ? d.hubTag : en.hubTag,
        legalRef: pl ? d.legalBasis : en.legalBasis,
      };
    };

    return [
      {
        id: "finanse" as const,
        name: pl ? "Sprzedaż, Oferty i Finanse B2B" : "Sales, Quotes & B2B Finance",
        badge: pl ? "Dla firm, JDG i rozliczeń gotówkowych" : "For businesses, freelancers & cash receipts",
        items: [
          {
            href: "/generator-ofert",
            icon: FileText,
            title: pl ? "Generator Ofert i Kosztorysów A4" : "A4 Quote & Estimate Generator",
            desc: pl
              ? "Szybka biała kartka lub własny design z logo, znakiem wodnym, podpisem i katalogiem pozycji."
              : "Clean white A4 sheet or custom branded layout with company logo, watermark, signature, and item catalog.",
            tag: pl ? "Oferty A4" : "A4 Quotes",
            legalRef: pl ? "Art. 66 KC · Oferta handlowa" : "Commercial Proposal · Polish Civil Code Art. 66",
          },
          {
            href: "/wypelniacz-umow",
            icon: ClipboardCheck,
            title: pl ? "Inteligentny Wypełniacz Umów (Ankieta -> PDF)" : "Smart Contract Filler (Q&A -> PDF)",
            desc: pl
              ? "Wgraj własną umowę PDF/TXT lub wybierz szablon. System sam wykryje luki do wypełnienia i zamieni je w prostą ankietę pytań krok po kroku."
              : "Upload your own PDF/TXT contract or pick a starter template. Blanks become a guided Q&A survey that fills the live A4 PDF.",
            tag: pl ? "NOWOŚĆ · Ankieta -> PDF" : "NEW · Q&A -> PDF",
            legalRef: pl ? "100% lokalnie w przeglądarce · PDF / TXT" : "100% local in browser · PDF / TXT",
          },
          {
            href: "/generator-faktur",
            icon: Receipt,
            title: pl ? "Generator Faktur i Dokumentów (9 typów + KSeF)" : "Invoice & Sales Document Hub (9 types + KSeF)",
            desc: pl
              ? "Faktura VAT (art. 106e), Korygująca (106j), Zaliczkowa (106f), VAT Marża (119/120), Proforma, Rachunek, PO, WZ i szkic XML FA(3)."
              : "VAT Invoice, Correction, Advance, Margin Scheme, Proforma, Receipt, PO, WZ delivery note, and draft KSeF FA(3) XML.",
            tag: pl ? "9 typów + KSeF" : "9 types + XML",
            legalRef: pl ? "Art. 106e-106j ustawy o VAT · FA(3)" : "Polish VAT Act Art. 106e-106j · FA(3)",
          },
          ...plByCat.finanseB2B.map(mapTemplate),
        ],
      },
      {
        id: "nieruchomosci" as const,
        name: pl ? "Nieruchomości i Wynajem Mieszkań" : "Real Estate & Residential Leases",
        badge: pl ? "Najem, protokoły i odbiory prac" : "Leases, handover protocols & site acceptance",
        items: [
          ...plByCat.nieruchomosci.map(mapTemplate),
          {
            href: "/protokol-odbioru",
            icon: ClipboardCheck,
            title: pl ? "Protokół Odbioru Prac i Remontu" : "Work & Renovation Acceptance Protocol",
            desc: pl
              ? "Odbiór końcowy, częściowy lub pogwarancyjny z checklistą usterek, siatką 4 zdjęć A4 i podstawą prawną KC."
              : "Final, partial, or post-warranty acceptance certificate with snag checklist, 4-photo A4 grid, and Civil Code basis.",
            tag: pl ? "Remonty / B2B" : "Construction",
            legalRef: pl ? "Art. 643 / 647 KC · Odbiór robót" : "Civil Code Art. 643 / 647 · Handover",
          },
        ],
      },
      {
        id: "praca" as const,
        name: pl ? "Praca, Zlecenia i Kadry" : "Employment, Contracts & HR",
        badge: pl ? "Kodeks Pracy i Kodeks Cywilny 2026" : "Polish Labor Code & Civil Code 2026",
        items: plByCat.pracaKadry.map(mapTemplate),
      },
      {
        id: "urzedy" as const,
        name: pl ? "Motoryzacja, Transport i Sprawy Urzędowe" : "Automotive, Logistics & Official Letters",
        badge: pl ? "WK, TSL, CMR, Reklamacje" : "Vehicle Sale, CMR TSL, Consumer Rights",
        items: [
          {
            href: "/umowa-kupna-sprzedazy-samochodu",
            icon: Car,
            title: pl ? "Umowa Kupna-Sprzedaży Samochodu" : "Vehicle Sale & Purchase Contract",
            desc: pl
              ? "Zgodna z KC i PoRD 2026: godzina wydania auta, PCC-3 2%, tryb PL / PL-DE / PL-EN, wykropkowane pola i zawiadomienie o zbyciu."
              : "Compliant with Polish Civil Code & Road Law 2026: exact handover hour, PCC-3 note, PL / PL-DE / PL-EN modes, and sale notice.",
            tag: pl ? "Motoryzacja" : "Automotive",
            legalRef: pl ? "Art. 535 KC · PoRD art. 78 · PCC-3" : "Civil Code Art. 535 · PL/DE/EN",
          },
          ...plByCat.urzedyPrawo.map(mapTemplate),
          {
            href: "/generator-cmr",
            icon: Truck,
            title: pl ? "Generator CMR (List Przewozowy)" : "CMR International Consignment Note",
            desc: pl
              ? "Międzynarodowy list przewozowy TSL (pola 1-24), 1-klik przełącznik języka PL/EN/DE/FR, 4 oficjalne kolory kopii i kalkulator LDM."
              : "International road transport CMR (boxes 1-24), 1-click language switch (PL/EN/DE/FR), 4 official copy colors, and LDM calculator.",
            tag: pl ? "TSL · Konwencja CMR" : "TSL · CMR",
            legalRef: pl ? "Konwencja CMR · Art. 23(3) SDR" : "CMR Convention · Art. 23(3) SDR",
          },
        ],
      },
    ];
  }, [pl]);

  const totalCount = categories.reduce((sum, c) => sum + c.items.length, 0);

  const visibleCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .filter((c) => activeCategory === "all" || c.id === activeCategory)
      .map((c) => {
        const filtered = q
          ? c.items.filter(
              (item) =>
                item.title.toLowerCase().includes(q) ||
                item.desc.toLowerCase().includes(q) ||
                item.tag.toLowerCase().includes(q) ||
                item.legalRef.toLowerCase().includes(q)
            )
          : c.items;
        return {
          ...c,
          items: sortDocumentHubItems(filtered, sortMode, lang),
        };
      })
      .filter((c) => c.items.length > 0);
  }, [activeCategory, categories, lang, query, sortMode]);

  const visibleCount = visibleCategories.reduce((sum, c) => sum + c.items.length, 0);

  const filterTabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: "all", label: pl ? `Wszystkie (${totalCount})` : `All (${totalCount})` },
    { id: "finanse", label: pl ? "Sprzedaż i B2B" : "Sales & B2B" },
    { id: "nieruchomosci", label: pl ? "Nieruchomości" : "Real Estate" },
    { id: "praca", label: pl ? "Praca i Kadry" : "Work & HR" },
    { id: "urzedy", label: pl ? "Motoryzacja i Urzędy" : "Auto & Official" },
  ];

  return (
    <main className="mx-auto max-w-[1440px] w-full flex-1 bg-[#F6F3EE] px-4 py-8 sm:px-6 lg:px-8 space-y-7">
      {/* Studio Header */}
      <header className="flex flex-col gap-4 border-b border-[#20252B]/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#626C7A] tabular-nums">
            <span className="font-semibold text-[#A94D0E]">
              {pl ? "Biblioteka dokumentów" : "Document Library"}
            </span>
            <span aria-hidden="true">·</span>
            <span>{pl ? `${totalCount} wzorów A4` : `${totalCount} A4 templates`}</span>
            <span aria-hidden="true">·</span>
            <span>{pl ? "PDF, JPG i druk" : "PDF, JPG & print"}</span>
          </div>
          <h1 className="mt-1.5 text-balance text-2xl sm:text-4xl font-extrabold tracking-tight text-[#20252B]">
            {pl ? "Centrum dokumentów A4" : "A4 Document Center"}
          </h1>
          <p className="mt-2 text-sm text-[#4E5866] leading-relaxed max-w-2xl">
            {pl
              ? "Wzory umów, protokołów, ofert i listów przewozowych. Dane wypełniasz bezpośrednio w przeglądarce - szkice przechowywane są lokalnie na Twoim urządzeniu."
              : "Templates for contracts, handover protocols, quotes, and CMR consignment notes. Fill in your browser - drafts stay stored locally on your device."}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end xl:flex-row xl:items-center shrink-0">
          <FoxSceneCard
            variant="documents"
            lang={lang}
            size="sm"
            eyebrow={pl ? "Lisek Dokumentów A4" : "A4 Documents Fox"}
            caption={
              pl
                ? "Każdy generator ma teraz tryb DEMO i walidację pól przed pobraniem PDF."
                : "Every generator now includes DEMO preview and field validation before PDF export."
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
        guideId="documents-hub"
        title={pl ? "Szybki start: dokumenty Local-First" : "Quick start: Local-First documents"}
        dismissLabel={pl ? "Ukryj wskazówkę" : "Hide guide"}
        restoreLabel={pl ? "Jak zacząć?" : "How to start?"}
        steps={
          pl
            ? [
                {
                  label: "Wybierz wzór A4",
                  detail: "Skorzystaj z filtrów kategorii lub wpisz frazę (np. najem, CMR, faktura).",
                },
                {
                  label: "Wypełnij formularz",
                  detail: "Podgląd arkusza A4 aktualizuje się na żywo podczas pisania.",
                },
                {
                  label: "Zapisz i pobierz PDF",
                  detail: "Szkic trafia do Mojego Biurka na urządzeniu, a gotowy plik do PDF / JPG.",
                },
              ]
            : [
                {
                  label: "Pick an A4 template",
                  detail: "Filter by category or search by keyword (e.g. lease, CMR, invoice).",
                },
                {
                  label: "Fill the form",
                  detail: "The A4 sheet preview updates live as you type in your browser.",
                },
                {
                  label: "Save & download PDF",
                  detail: "Drafts stay local in My Desk and export cleanly to PDF or JPG.",
                },
              ]
        }
      />

      {/* Filter Tabs, Search & Sort Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#20252B]/10 bg-white p-3 sm:px-4 shadow-[0_1px_2px_rgba(32,37,43,0.03)] xl:flex-row xl:items-center xl:justify-between">
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible"
          role="tablist"
          aria-label={pl ? "Kategorie dokumentów" : "Document categories"}
        >
          {filterTabs.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(tab.id)}
                className={`min-h-[38px] shrink-0 rounded-full border px-4 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "border-[#E98636]/55 bg-[#FDF3E8] text-[#9A4B11] shadow-2xs"
                    : "border-[#20252B]/10 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636]/60 hover:bg-white hover:text-[#20252B]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center shrink-0">
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#626C7A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={pl ? "Szukaj wzoru (np. CMR, najem)..." : "Filter templates (e.g. CMR, lease)..."}
              aria-label={pl ? "Szukaj wzoru dokumentu" : "Filter document templates"}
              className="min-h-[40px] w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-8.5 pr-8 text-xs font-medium text-[#20252B] placeholder:text-[#7B8491] focus:border-[#E98636] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E98636]/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={pl ? "Wyczyść wyszukiwanie" : "Clear search"}
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[#626C7A] hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as DocumentHubSortMode)}
            aria-label={pl ? "Sortowanie wzorów" : "Sort templates"}
            className="h-10 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] py-0 pl-3 pr-9 text-xs leading-normal font-semibold text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="default">{pl ? "Kolejność domyślna" : "Default order"}</option>
            <option value="az">{pl ? "Alfabetycznie A-Z" : "Alphabetical A-Z"}</option>
            <option value="za">{pl ? "Alfabetycznie Z-A" : "Alphabetical Z-A"}</option>
          </select>
        </div>
      </div>

      {/* Results count */}
      {(query.trim() || activeCategory !== "all") && visibleCategories.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#626C7A] tabular-nums">
          <span>
            {pl
              ? `Pokazano ${visibleCount} z ${totalCount} wzorów`
              : `Showing ${visibleCount} of ${totalCount} templates`}
          </span>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveCategory("all");
              setSortMode("default");
            }}
            className="font-bold text-[#A94D0E] hover:underline cursor-pointer"
          >
            {pl ? "Wyczyść filtry" : "Clear filters"}
          </button>
        </div>
      )}

      {/* Filtered Document Sections */}
      {visibleCategories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#20252B]/20 bg-white p-10 text-center">
          <p className="text-base font-extrabold text-[#20252B]">
            {pl ? "Nie znaleziono pasującego dokumentu." : "No matching document template found."}
          </p>
          <p className="mt-1.5 text-xs text-[#626C7A]">
            {pl
              ? "Spróbuj wpisać krótszą frazę (np. „najem”, „CMR”, „protokół”) albo wyczyść filtry."
              : "Try a shorter phrase (e.g. “lease”, “CMR”, “protocol”) or clear active filters."}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveCategory("all");
            }}
            className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#20252B] px-5 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
          >
            {pl ? "Pokaż wszystkie wzory" : "Show all templates"}
          </button>
        </div>
      ) : (
        visibleCategories.map((cat, idx) => (
          <section key={cat.id} className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#20252B]/10 pb-2.5">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="text-xs font-bold tabular-nums text-[#A94D0E]">
                  0{idx + 1}.
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#20252B]">
                  {cat.name}
                </h2>
                <span className="text-xs font-medium text-[#626C7A]">
                  · {cat.badge}
                </span>
              </div>
              <span className="text-xs font-semibold text-[#626C7A] tabular-nums">
                {cat.items.length}{" "}
                {pl
                  ? cat.items.length === 1
                    ? "wzór"
                    : cat.items.length < 5
                      ? "wzory"
                      : "wzorów"
                  : cat.items.length === 1
                    ? "template"
                    : "templates"}
              </span>
            </div>

            <div className={getDocumentHubGridClass(cat.items.length)}>
              {cat.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="studio-item-enter group flex flex-col justify-between rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-[0_2px_10px_-6px_rgba(32,37,43,0.08)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:shadow-[0_18px_32px_-20px_rgba(32,37,43,0.18)]"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] text-[#20252B] transition-colors group-hover:border-[#E98636]/60 group-hover:bg-[#FDF1E5] group-hover:text-[#A94D0E]">
                          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                        </div>
                        <span className="text-[11px] font-semibold text-[#A94D0E]">
                          {item.tag}
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold tracking-tight text-[#20252B] transition-colors group-hover:text-[#A94D0E]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-[13px] text-[#4E5866] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="mt-4 space-y-2 border-t border-[#20252B]/8 pt-3">
                      <p className="truncate text-[11px] text-[#626C7A]">
                        {item.legalRef}
                      </p>
                      <div className="flex items-center justify-between text-xs font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                        <span>{pl ? "Otwórz generator" : "Open generator"}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 text-[#E98636] transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))
      )}

      {/* CalcuPDF Protective Legal Disclaimer Box */}
      <section className="rounded-2xl border border-[#DCE8E6] bg-[#DCE8E6]/40 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1F4E4A] text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1 text-xs leading-relaxed text-[#1F4E4A]">
            <h2 className="text-xs font-extrabold uppercase tracking-wider">
              {legal.title}
            </h2>
            <p className="opacity-90">{legal.body}</p>
          </div>
        </div>
      </section>

      <AdSlot variant="leaderboard" slotId="documents-hub-leaderboard" />
    </main>
  );
}
