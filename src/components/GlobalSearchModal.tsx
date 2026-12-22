"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Box,
  Building2,
  Calculator,
  FileText,
  FolderOpen,
  Keyboard,
  Moon,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { BLOG_ARTICLES } from "@/data/blogArticles";
import { POLISH_DOC_TEMPLATES } from "@/data/polishDocuments";
import { loadContractors } from "@/lib/contractors";
import { Lang } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import { readStoredTheme, setThemeMode } from "@/lib/theme";
import { loadWorkspaceShortcuts } from "@/lib/workspaceShortcuts";

interface SearchEntry {
  id: string;
  group:
    | "action"
    | "desk"
    | "contractor"
    | "generator"
    | "calculator"
    | "template"
    | "configurator"
    | "blog";
  titlePl: string;
  titleEn: string;
  subPl: string;
  subEn: string;
  href?: string;
  actionType?: "toggle-theme" | "open-shortcuts";
  keywords: string;
}

const QUICK_ACTIONS: SearchEntry[] = [
  {
    id: "act-new-invoice",
    group: "action",
    titlePl: "Nowa faktura VAT (szybki start)",
    titleEn: "New VAT Invoice (quick start)",
    subPl: "Akcja · Otwórz czysty formularz faktury VAT + KSeF",
    subEn: "Action · Open a fresh VAT Invoice + KSeF form",
    href: "/generator-faktur?subtype=vat-invoice",
    keywords: "nowa faktura vat szybka akcja wystaw ksef",
  },
  {
    id: "act-new-offer",
    group: "action",
    titlePl: "Nowa oferta handlowa PDF A4",
    titleEn: "New A4 Business Quote PDF",
    subPl: "Akcja · Przejdź od razu do generatora wycen",
    subEn: "Action · Jump straight to the A4 quote editor",
    href: "/generator-ofert",
    keywords: "nowa oferta wycena kosztorys szybka akcja",
  },
  {
    id: "act-toggle-theme",
    group: "action",
    titlePl: "Przełącz tryb ciemny / jasny",
    titleEn: "Toggle Dark / Light Mode",
    subPl: "Akcja · Natychmiast zmień motyw wizualny CalcuPDF",
    subEn: "Action · Instantly switch the CalcuPDF color theme",
    actionType: "toggle-theme",
    keywords: "tryb ciemny jasny dark mode light motyw wyglad",
  },
  {
    id: "act-vat-whitelist",
    group: "action",
    titlePl: "Sprawdź NIP w Białej Liście VAT MF",
    titleEn: "Check NIP on Polish VAT White List",
    subPl: "Akcja · Weryfikacja czynnego podatnika VAT i konta bankowego",
    subEn: "Action · Verify active VAT status & bank account",
    href: "/#sprawdz-kontrahenta",
    keywords: "biala lista vat nip mf sprawdz kontrahenta konto",
  },
  {
    id: "act-my-desk",
    group: "action",
    titlePl: "Otwórz Moje Biurko (zapisane dokumenty)",
    titleEn: "Open My Desk (saved documents)",
    subPl: "Akcja · Przejdź do zapisanych ofert, faktur, folderów i backupu",
    subEn: "Action · Jump to saved quotes, invoices, folders & backup",
    href: "/#moje-biurko",
    keywords: "moje biurko zapisane dokumenty foldery kosz backup",
  },
  {
    id: "act-shortcuts",
    group: "action",
    titlePl: "Pokaż skróty klawiszowe (?)",
    titleEn: "Show keyboard shortcuts (?)",
    subPl: "Akcja · Lista skrótów Ctrl+K, Ctrl+S, Ctrl+Z, Ctrl+P",
    subEn: "Action · Full list of Ctrl+K, Ctrl+S, Ctrl+Z, Ctrl+P shortcuts",
    actionType: "open-shortcuts",
    keywords: "skroty klawiszowe klawiatura pomoc shortcuts hotkeys ?",
  },
];

const STATIC_ENTRIES: SearchEntry[] = [
  {
    id: "gen-offers",
    group: "generator",
    titlePl: "Generator Ofert Handlowych A4",
    titleEn: "A4 Business Quote Generator",
    subPl: "Logo, znak wodny, podpis, 10 palet → PDF/JPG",
    subEn: "Logo, watermark, signature, 10 palettes → PDF/JPG",
    href: "/generator-ofert",
    keywords: "oferta wycena kosztorys pdf jpg logo",
  },
  {
    id: "gen-invoices",
    group: "generator",
    titlePl: "Generator Faktur VAT + KSeF FA(3) XML",
    titleEn: "VAT Invoice Generator + KSeF FA(3) XML",
    subPl: "9 typów faktur, walidacja NIP/NRB, Biała Lista MF",
    subEn: "9 invoice types, NIP/IBAN check, XML draft",
    href: "/generator-faktur",
    keywords: "faktura vat korekta zaliczka proforma ksef xml nrb",
  },
  {
    id: "gen-cmr",
    group: "generator",
    titlePl: "List Przewozowy CMR (4 kopie PDF)",
    titleEn: "CMR Consignment Note (4-copy PDF)",
    subPl: "Pełne pola 1–24 zgodne z Konwencją Genewską + LDM",
    subEn: "Full boxes 1–24, Geneva Convention + LDM",
    href: "/generator-cmr",
    keywords: "cmr transport list przewozowy tsl palety ldm",
  },
  {
    id: "gen-protocol",
    group: "generator",
    titlePl: "Protokół Odbioru Prac",
    titleEn: "Work Handover Protocol",
    subPl: "Odbiór robót budowlanych, checklista i 4 zdjęcia A4",
    subEn: "Construction handover, checklist & 4 photos A4",
    href: "/protokol-odbioru",
    keywords: "protokol odbioru remont budowa zdjecia checklista",
  },
  {
    id: "gen-car",
    group: "generator",
    titlePl: "Umowa Kupna-Sprzedaży Samochodu",
    titleEn: "Car Sale Agreement (A4 PDF)",
    subPl: "Walidacja VIN/PESEL, PL-DE/PL-EN + zgłoszenie zbycia",
    subEn: "VIN check, PL-DE/PL-EN + sale notice sheet",
    href: "/umowa-kupna-sprzedazy-samochodu",
    keywords: "umowa auto samochod vin pcc3 sprzedaz dwujezyczna zbycie",
  },
  {
    id: "calc-tiles",
    group: "calculator",
    titlePl: "Kalkulator Płytek 3D",
    titleEn: "3D Tile Calculator",
    subPl: "Wizualizacja pokoju, odpad, paczki → PDF / Oferta",
    subEn: "3D room preview, waste, boxes → PDF / Quote",
    href: "/kalkulator-plytek",
    keywords: "plytki glazura lazienka 3d",
  },
  {
    id: "calc-margin",
    group: "calculator",
    titlePl: "Kalkulator Marży, Narzutu i VAT",
    titleEn: "Margin, Markup & VAT Calculator",
    subPl: "Netto, brutto, VAT 23/8/5% i realny zysk",
    subEn: "Net, gross, VAT & real margin",
    href: "/kalkulator-marzy-vat",
    keywords: "marza narzut vat netto brutto",
  },
  {
    id: "calc-paint",
    group: "calculator",
    titlePl: "Kalkulator Farby",
    titleEn: "Paint Calculator",
    subPl: "Litry farby, warstwy, okna i drzwi",
    subEn: "Paint liters, coats, openings",
    href: "/kalkulator-farby",
    keywords: "farba malowanie sciany litry",
  },
  {
    id: "calc-floor",
    group: "calculator",
    titlePl: "Kalkulator Paneli Podłogowych",
    titleEn: "Flooring & Laminate Calculator",
    subPl: "Metraż, zapas na docinki, paczki",
    subEn: "Area, waste allowance, boxes",
    href: "/kalkulator-paneli",
    keywords: "panele podloga deska paczki",
  },
  {
    id: "calc-fuel",
    group: "calculator",
    titlePl: "Kalkulator Spalania i Dziennik Tankowań",
    titleEn: "Fuel & EV Consumption Log",
    subPl: "Benzyna, diesel, EV + raport miesięczny PDF",
    subEn: "Gas, diesel, EV + monthly PDF log",
    href: "/kalkulator-spalania",
    keywords: "spalanie paliwo ev tankowanie raport",
  },
  {
    id: "calc-house",
    group: "calculator",
    titlePl: "Kalkulator Budowy Domu 2026",
    titleEn: "House Construction Budget 2026",
    subPl: "6 etapów budowy, koszt za m², rezerwa",
    subEn: "6 build stages, cost per m²",
    href: "/kalkulator-budowy-domu",
    keywords: "budowa domu kosztorys m2 budzet",
  },
  {
    id: "calc-salary",
    group: "calculator",
    titlePl: "Kalkulator Wynagrodzeń (Brutto → Netto 2026)",
    titleEn: "Polish Salary Calculator (Gross → Net 2026)",
    subPl: "UoP, Zlecenie, Dzieło, PIT-2, PPK, B2B",
    subEn: "UoP, Mandate, Contract, PIT-2, B2B",
    href: "/kalkulator-wynagrodzen",
    keywords: "wynagrodzenie pensja brutto netto uop b2b zus pit",
  },
  {
    id: "calc-b2b",
    group: "calculator",
    titlePl: "Kalkulator Stawki Godzinowej B2B",
    titleEn: "B2B / Freelance Hourly Rate Calculator",
    subPl: "Urlop, koszty stałe, ZUS i podatki",
    subEn: "Vacation, overhead, taxes",
    href: "/kalkulator-stawki-godzinowej",
    keywords: "stawka godzinowa b2b freelance",
  },
  {
    id: "calc-tsl",
    group: "calculator",
    titlePl: "Kalkulator Kosztów Transportu TSL",
    titleEn: "Freight & Per-km Cost Calculator",
    subPl: "Paliwo, myto, kierowca i marża na trasie",
    subEn: "Fuel, tolls, driver & margin",
    href: "/kalkulator-transportu",
    keywords: "transport tsl fracht stawka km",
  },
  {
    id: "conf-hub",
    group: "configurator",
    titlePl: "Konfiguratory Firmowe 3D (Dostęp prywatny)",
    titleEn: "Private 3D Company Configurators (Locked)",
    subPl: "🔒 Wymagane logowanie uprawnionym kontem Google",
    subEn: "🔒 Authorized Google account sign-in required",
    href: "/konfiguratory",
    keywords: "konfigurator 3d meble kuchnia okna fotowoltaika pv remont",
  },
  {
    id: "blog-hub",
    group: "blog",
    titlePl: "Blog, Poradniki i Aktualizacje",
    titleEn: "Blog, Guides & Updates",
    subPl: "Praktyczna baza wiedzy o KSeF, CMR i wycenach",
    subEn: "Practical guides on KSeF, CMR & pricing",
    href: "/blog",
    keywords: "blog poradniki artykuly aktualizacje",
  },
];

function buildDynamicUserEntries(lang: Lang): SearchEntry[] {
  if (typeof window === "undefined") return [];
  const dynamic: SearchEntry[] = [];

  try {
    const deskItems = loadWorkspaceShortcuts(lang);
    for (const item of deskItems.slice(0, 35)) {
      dynamic.push({
        id: `desk-${item.id}`,
        group: "desk",
        titlePl: item.label,
        titleEn: item.label,
        subPl: `${item.meta || "Dokument"} · Moje Biurko`,
        subEn: `${item.meta || "Document"} · My Desk`,
        href: item.href,
        keywords: `${item.label} ${item.meta} ${item.sourceKind} biurko desk zapisane`.toLowerCase(),
      });
    }
  } catch {
    /* ignore */
  }

  try {
    const contractors = loadContractors();
    for (const c of contractors.slice(0, 20)) {
      dynamic.push({
        id: `ctr-${c.id}`,
        group: "contractor",
        titlePl: c.name,
        titleEn: c.name,
        subPl: `Kontrahent · ${c.nip || c.address || "Zapisany profil"}`,
        subEn: `Contractor · ${c.nip || c.address || "Saved profile"}`,
        href: "/generator-faktur",
        keywords: `${c.name} ${c.nip} ${c.address} kontrahent firma nip`.toLowerCase(),
      });
    }
  } catch {
    /* ignore */
  }

  return dynamic;
}

function buildStaticEntries(): SearchEntry[] {
  const templates: SearchEntry[] = POLISH_DOC_TEMPLATES.map((tpl) => ({
    id: `tpl-${tpl.slug}`,
    group: "template",
    titlePl: tpl.shortTitle,
    titleEn: tpl.shortTitle,
    subPl: "Gotowy wzór dokumentu A4 → PDF/JPG",
    subEn: "Polish A4 legal document template → PDF/JPG",
    href: `/dokumenty/${tpl.slug}`,
    keywords: `${tpl.slug} ${tpl.shortTitle} ${tpl.seoTitle}`.toLowerCase(),
  }));

  const articles: SearchEntry[] = BLOG_ARTICLES.map((a) => ({
    id: `blog-${a.slug}`,
    group: "blog",
    titlePl: a.titlePl,
    titleEn: a.titleEn,
    subPl: `Poradnik · ${a.readMinutes} min czytania`,
    subEn: `Guide · ${a.readMinutes} min read`,
    href: `/blog/${a.slug}`,
    keywords: `${a.titlePl} ${a.titleEn} ${a.category} ${a.excerptPl}`.toLowerCase(),
  }));

  return [...STATIC_ENTRIES, ...templates, ...articles];
}

function GroupIcon({
  group,
  actionType,
}: {
  group: SearchEntry["group"];
  actionType?: SearchEntry["actionType"];
}) {
  if (actionType === "toggle-theme") {
    return <Moon className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />;
  }
  if (actionType === "open-shortcuts") {
    return <Keyboard className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />;
  }
  switch (group) {
    case "action":
      return <Zap className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />;
    case "desk":
      return <FolderOpen className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />;
    case "contractor":
      return <Building2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />;
    case "calculator":
      return <Calculator className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />;
    case "configurator":
      return <Box className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />;
    case "blog":
      return <BookOpen className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />;
    default:
      return <FileText className="h-4 w-4 text-slate-700 dark:text-[#C5CCD8]" />;
  }
}

export function GlobalSearchModal({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [userEntries, setUserEntries] = useState<SearchEntry[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const pl = lang === "pl";
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (active) setSignedIn(Boolean(u));
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  const staticEntries = useMemo(
    () =>
      buildStaticEntries().filter(
        (entry) => signedIn || entry.group !== "configurator"
      ),
    [signedIn]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpenEvent = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("calcupdf-open-search", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("calcupdf-open-search", onOpenEvent);
    };
  }, []);

  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => {
        setUserEntries(buildDynamicUserEntries(lang));
        inputRef.current?.focus();
      }, 15);
      document.body.style.overflow = "hidden";
      return () => {
        window.clearTimeout(t);
        document.body.style.overflow = "";
      };
    }
    document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, lang]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = [...QUICK_ACTIONS, ...userEntries, ...staticEntries];
    if (!q) {
      return [
        ...QUICK_ACTIONS.slice(0, 4),
        ...userEntries.slice(0, 5),
        ...staticEntries.slice(0, 6),
      ];
    }
    return all
      .filter((e) =>
        `${e.titlePl} ${e.titleEn} ${e.subPl} ${e.subEn} ${e.keywords}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 18);
  }, [userEntries, staticEntries, query]);

  const executeEntry = (entry: SearchEntry) => {
    setOpen(false);
    setQuery("");
    setActiveIdx(0);
    if (entry.actionType === "toggle-theme") {
      const next = readStoredTheme() === "dark" ? "light" : "dark";
      setThemeMode(next);
      return;
    }
    if (entry.actionType === "open-shortcuts") {
      window.dispatchEvent(new Event("calcupdf-open-shortcuts"));
      return;
    }
    if (entry.href) {
      router.push(entry.href);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pl ? "Paleta poleceń CalcuPDF" : "CalcuPDF Command Palette"}
      className="fixed inset-0 z-70 flex items-start justify-center bg-slate-950/60 dark:bg-black/72 px-4 pt-[11vh] backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#10141B] shadow-2xl dark:shadow-[0_32px_80px_-20px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.08)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 dark:border-white/[0.08] px-5 py-4">
          <Search className="h-5 w-5 shrink-0 text-amber-600 dark:text-[#E4AB52]" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && results[activeIdx]) {
                e.preventDefault();
                executeEntry(results[activeIdx]);
              }
            }}
            placeholder={
              pl
                ? "Wpisz akcję, nazwę dokumentu z Biurka, kontrahenta, generator lub poradnik…"
                : "Type an action, saved Desk document, contractor, generator, or guide…"
            }
            aria-label={pl ? "Fraza wyszukiwania" : "Search query"}
            className="flex-1 border-none bg-transparent text-sm text-slate-950 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={pl ? "Zamknij wyszukiwarkę" : "Close search"}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-[55vh] overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06] p-2">
          {results.length === 0 ? (
            <li className="px-4 py-10 text-center text-sm text-slate-500 dark:text-[#9CA6B8]">
              {pl
                ? `Brak wyników dla „${query}”. Spróbuj np. nowa faktura, tryb ciemny, CMR, płytki lub KSeF.`
                : `No results for “${query}”. Try new invoice, dark mode, CMR, tiles, or KSeF.`}
            </li>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIdx;
              const groupLabel =
                item.group === "action"
                  ? pl
                    ? "Akcja"
                    : "Action"
                  : item.group === "desk"
                    ? pl
                      ? "Biurko"
                      : "Desk"
                    : item.group === "contractor"
                      ? pl
                        ? "Firma"
                        : "Client"
                      : null;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => executeEntry(item)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors cursor-pointer ${
                      active
                        ? "bg-amber-50/90 dark:bg-[#DFA44C]/12 text-slate-950 dark:text-[#F4F5F7]"
                        : "hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#161B26]">
                        <GroupIcon group={item.group} actionType={item.actionType} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-950 dark:text-[#F4F5F7]">
                            {pl ? item.titlePl : item.titleEn}
                          </span>
                          {groupLabel && (
                            <span className="shrink-0 rounded-md bg-slate-100 dark:bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-[#E4AB52]">
                              {groupLabel}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-[#9CA6B8]">
                          {pl ? item.subPl : item.subEn}
                        </div>
                      </div>
                    </div>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        active
                          ? "text-amber-700 dark:text-[#E4AB52] translate-x-0.5"
                          : "text-slate-300 dark:text-white/20"
                      }`}
                    />
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#0C0F15] px-5 py-2.5 text-[11px] text-slate-500 dark:text-[#8E98A8]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
            {pl
              ? "↑↓ wybierz · Enter uruchom · Esc zamknij"
              : "↑↓ select · Enter run · Esc close"}
          </span>
          <span className="font-mono tabular-nums">
            {results.length} {pl ? "wyników" : "results"}
          </span>
        </div>
      </div>
    </div>
  );
}
