"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Box,
  Building2,
  Calculator,
  Clock,
  FileText,
  FolderOpen,
  Keyboard,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { loadContractors } from "@/lib/contractors";
import { Lang } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import { loadWorkspaceShortcuts } from "@/lib/workspaceShortcuts";
import {
  COMMAND_GROUP_LABELS,
  CommandEntry,
  CommandGroupId,
  filterCommandEntries,
  groupCommandEntries,
} from "@/lib/commandPalette";
import { loadRecentTools, recordRecentToolVisit } from "@/lib/recentTools";

const QUICK_ACTIONS: CommandEntry[] = [
  {
    id: "act-new-offer",
    group: "action",
    titlePl: "Nowa oferta handlowa PDF A4",
    titleEn: "New A4 Business Quote PDF",
    subPl: "Otwórz generator wycen A4 z logo i podpisem",
    subEn: "Open the A4 quote editor with logo & signature",
    href: "/generator-ofert",
    keywords: "nowa oferta wycena kosztorys szybka akcja",
  },
  {
    id: "act-new-invoice",
    group: "action",
    titlePl: "Nowa faktura VAT + KSeF",
    titleEn: "New VAT Invoice + KSeF",
    subPl: "Czysty formularz faktury VAT i szkic XML FA(3)",
    subEn: "Open a fresh VAT Invoice + KSeF XML form",
    href: "/generator-faktur?subtype=vat-invoice",
    keywords: "nowa faktura vat szybka akcja wystaw ksef",
  },
  {
    id: "act-smart-contract-filler",
    group: "action",
    titlePl: "Inteligentny Wypełniacz Umów (Ankieta -> PDF)",
    titleEn: "Smart Contract Filler (Q&A -> PDF)",
    subPl: "Wgraj umowę PDF/DOCX/TXT, zaznacz pola lub wykryj je automatycznie",
    subEn: "Upload PDF/DOCX/TXT contract, auto-detect blanks and fill live A4 PDF",
    href: "/wypelniacz-umow",
    keywords: "wypelniacz umow ankieta umowa zlecenie nda dzielo pelnomocnictwo docx pdf",
  },
  {
    id: "act-my-desk",
    group: "action",
    titlePl: "Otwórz Moje Biurko",
    titleEn: "Open My Desk",
    subPl: "Zapisane dokumenty, foldery, statusy i kopie zapasowe",
    subEn: "Saved documents, folders, statuses & backups",
    href: "/#moje-biurko",
    keywords: "moje biurko zapisane dokumenty foldery kosz backup",
  },
  {
    id: "act-vat-whitelist",
    group: "action",
    titlePl: "Sprawdź NIP w Białej Liście VAT MF",
    titleEn: "Check NIP on Polish VAT White List",
    subPl: "Weryfikacja czynnego podatnika VAT i konta bankowego",
    subEn: "Verify active VAT status & bank account",
    href: "/#sprawdz-kontrahenta",
    keywords: "biala lista vat nip mf sprawdz kontrahenta konto",
  },
  {
    id: "act-ai-assistants",
    group: "action",
    titlePl: "Otwórz Studio Asystentów AI",
    titleEn: "Open AI Assistants Studio",
    subPl: "Konfiguracja asystenta, baza wiedzy, rozmowy i link publiczny",
    subEn: "Assistant setup, knowledge base, conversations & public link",
    href: "/asystenci-ai",
    keywords: "asystenci ai czatbot baza wiedzy rozmowy studio beta",
  },
  {
    id: "act-company-settings",
    group: "action",
    titlePl: "Ustawienia Firmy (Logo, NIP, Konto)",
    titleEn: "Company Settings (Logo, Tax ID, Bank)",
    subPl: "Zapisz dane sprzedawcy raz - uzupełnią się w ofertach i fakturach",
    subEn: "Save seller profile once to autofill quotes & invoices",
    href: "/ustawienia-firmy",
    keywords: "ustawienia firmy profil logo nip konto bankowe pieczatka podpis",
  },
  {
    id: "act-shortcuts",
    group: "action",
    titlePl: "Pokaż skróty klawiszowe (?)",
    titleEn: "Show keyboard shortcuts (?)",
    subPl: "Lista skrótów Ctrl+K, Ctrl+S, Ctrl+Z, Ctrl+P",
    subEn: "Full list of Ctrl+K, Ctrl+S, Ctrl+Z, Ctrl+P shortcuts",
    actionType: "open-shortcuts",
    keywords: "skroty klawiszowe klawiatura pomoc shortcuts hotkeys ?",
  },
];

const STATIC_ENTRIES: CommandEntry[] = [
  {
    id: "gen-offers",
    group: "generator",
    titlePl: "Generator Ofert Handlowych A4",
    titleEn: "A4 Business Quote Generator",
    subPl: "Logo, znak wodny, podpis, 10 palet → PDF/JPG",
    subEn: "Logo, watermark, signature, 10 palettes → PDF/JPG",
    href: "/generator-ofert",
    keywords: "oferta dla klienta wycena kosztorys pdf jpg logo handlowa",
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
    subPl: "Pełne pola 1-24 zgodne z Konwencją Genewską + LDM",
    subEn: "Full boxes 1-24, Geneva Convention + LDM",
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
    keywords: "obliczanie ilosci plytek plytki glazura lazienka 3d m2",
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
    titlePl: "Kalkulator Budowy Domu",
    titleEn: "House Construction Budget",
    subPl: "6 etapów budowy, koszt za m², rezerwa",
    subEn: "6 build stages, cost per m²",
    href: "/kalkulator-budowy-domu",
    keywords: "budowa domu kosztorys m2 budzet",
  },
  {
    id: "calc-salary",
    group: "calculator",
    titlePl: "Kalkulator Wynagrodzeń (2026 / 2027)",
    titleEn: "Polish Salary Calculator (2026 / 2027)",
    subPl: "UoP, Zlecenie, Dzieło, PIT-2, PPK, B2B",
    subEn: "UoP, Mandate, Contract, PIT-2, B2B",
    href: "/kalkulator-wynagrodzen",
    keywords: "wynagrodzenie pensja brutto netto uop b2b zus pit 2027",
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
    id: "hub-documents",
    group: "generator",
    titlePl: "Centrum Dokumentów A4 (14 wzorów)",
    titleEn: "A4 Document Center (14 templates)",
    subPl: "Wszystkie generatory umów, ofert, faktur, protokołów i pism",
    subEn: "All contract, quote, invoice, protocol & legal generators",
    href: "/dokumenty",
    keywords: "centrum dokumentow wszystkie dokumenty wzory umowy pisma",
  },
  {
    id: "hub-calculators",
    group: "calculator",
    titlePl: "Wszystkie Kalkulatory A4 (9 narzędzi)",
    titleEn: "All A4 Calculators (9 tools)",
    subPl: "Budowa, finanse B2B, wynagrodzenia 2026/2027 i transport TSL",
    subEn: "Construction, B2B finance, payroll 2026/2027 & TSL freight",
    href: "/kalkulatory",
    keywords: "wszystkie kalkulatory centrum kalkulatorow budowa finanse",
  },
  {
    id: "conf-hub",
    group: "configurator",
    titlePl: "Konfiguratory Firmowe 3D (Dostęp prywatny)",
    titleEn: "Private 3D Company Configurators (Locked)",
    subPl: "Wymagane logowanie uprawnionym kontem Google",
    subEn: "Authorized Google account sign-in required",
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
  {
    id: "ai-studio-hub",
    group: "action",
    titlePl: "Studio Asystentów AI i Lisek AI",
    titleEn: "AI Assistants Studio & Fox AI",
    subPl: "Twój asystent z bazą wiedzy (25 wiadomości bez konta / 100 po zalogowaniu)",
    subEn: "Knowledge AI assistant (25 guest / 100 signed-in daily messages)",
    href: "/asystenci-ai",
    keywords: "asystent ai asystenci lisek czat bot baza wiedzy rag 25 100",
  },
];

function buildDynamicUserEntries(lang: Lang): CommandEntry[] {
  if (typeof window === "undefined") return [];
  const dynamic: CommandEntry[] = [];

  try {
    const recents = loadRecentTools();
    for (const r of recents) {
      dynamic.push({
        id: `recent-${r.id}`,
        group: "recent",
        titlePl: r.titlePl,
        titleEn: r.titleEn,
        subPl: COMMAND_GROUP_LABELS[r.category]?.pl ?? "Narzędzie",
        subEn: COMMAND_GROUP_LABELS[r.category]?.en ?? "Tool",
        href: r.href,
        keywords: `${r.titlePl} ${r.titleEn} ostatnie recent`,
      });
    }
  } catch {
    /* ignore */
  }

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
        keywords: `${item.label} ${item.meta} ${item.sourceKind} biurko desk zapisane`,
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
        keywords: `${c.name} ${c.nip} ${c.address} kontrahent firma nip`,
      });
    }
  } catch {
    /* ignore */
  }

  return dynamic;
}

let cachedCatalogEntries: CommandEntry[] | null = null;
let catalogEntriesPromise: Promise<CommandEntry[]> | null = null;

async function loadLazyCatalogEntries(): Promise<CommandEntry[]> {
  if (cachedCatalogEntries) return cachedCatalogEntries;
  if (!catalogEntriesPromise) {
    catalogEntriesPromise = Promise.all([
      import("@/data/polishDocuments"),
      import("@/data/blogArticles"),
    ])
      .then(([{ POLISH_DOC_TEMPLATES }, { BLOG_ARTICLES }]) => {
        const templates: CommandEntry[] = POLISH_DOC_TEMPLATES.map((tpl) => ({
          id: `tpl-${tpl.slug}`,
          group: "template",
          titlePl: tpl.shortTitle,
          titleEn: tpl.shortTitle,
          subPl: "Gotowy wzór dokumentu A4 → PDF/JPG",
          subEn: "Polish A4 legal document template → PDF/JPG",
          href: `/dokumenty/${tpl.slug}`,
          keywords: `${tpl.slug} ${tpl.shortTitle} ${tpl.seoTitle}`,
        }));

        const articles: CommandEntry[] = BLOG_ARTICLES.map((a) => ({
          id: `blog-${a.slug}`,
          group: "blog",
          titlePl: a.titlePl,
          titleEn: a.titleEn,
          subPl: `Poradnik · ${a.readMinutes} min czytania`,
          subEn: `Guide · ${a.readMinutes} min read`,
          href: `/blog/${a.slug}`,
          keywords: `${a.titlePl} ${a.titleEn} ${a.category} ${a.excerptPl}`,
        }));

        cachedCatalogEntries = [...templates, ...articles];
        return cachedCatalogEntries;
      })
      .catch(() => {
        catalogEntriesPromise = null;
        return [];
      });
  }
  return catalogEntriesPromise;
}

function GroupIcon({
  group,
  actionType,
}: {
  group: CommandGroupId;
  actionType?: CommandEntry["actionType"];
}) {
  if (actionType === "open-shortcuts") {
    return <Keyboard className="h-4 w-4 text-[#A94D0E]" />;
  }
  switch (group) {
    case "recent":
      return <Clock className="h-4 w-4 text-[#1F4E4A]" />;
    case "action":
      return <Zap className="h-4 w-4 text-[#A94D0E]" />;
    case "desk":
      return <FolderOpen className="h-4 w-4 text-[#A94D0E]" />;
    case "contractor":
      return <Building2 className="h-4 w-4 text-[#1F4E4A]" />;
    case "calculator":
      return <Calculator className="h-4 w-4 text-[#20252B]" />;
    case "configurator":
      return <Box className="h-4 w-4 text-[#A94D0E]" />;
    case "blog":
      return <BookOpen className="h-4 w-4 text-[#1F4E4A]" />;
    default:
      return <FileText className="h-4 w-4 text-[#20252B]" />;
  }
}

export function GlobalSearchModal({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [userEntries, setUserEntries] = useState<CommandEntry[]>([]);
  const [catalogEntries, setCatalogEntries] = useState<CommandEntry[]>(
    () => cachedCatalogEntries ?? []
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const skipRestoreFocusRef = useRef(false);
  const pl = lang === "pl";
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!open || catalogEntries.length > 0) return;
    let active = true;
    void loadLazyCatalogEntries().then((loaded) => {
      if (active && loaded.length > 0) {
        setCatalogEntries(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [open, catalogEntries.length]);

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
      [...STATIC_ENTRIES, ...catalogEntries].filter(
        (entry) => signedIn || entry.group !== "configurator"
      ),
    [signedIn, catalogEntries]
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
      if (!wasOpenRef.current) {
        previousFocusRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        skipRestoreFocusRef.current = false;
      }
      wasOpenRef.current = true;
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
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (!skipRestoreFocusRef.current && target && target.isConnected) {
        window.requestAnimationFrame(() => {
          if (target.isConnected) target.focus();
        });
      }
      skipRestoreFocusRef.current = false;
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, lang]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) {
      const recents = userEntries.filter((e) => e.group === "recent").slice(0, 4);
      const desk = userEntries.filter((e) => e.group === "desk").slice(0, 4);
      return [
        ...recents,
        ...QUICK_ACTIONS.slice(0, 5),
        ...desk,
        ...staticEntries.slice(0, 6),
      ];
    }
    const all = [...userEntries, ...QUICK_ACTIONS, ...staticEntries];
    return filterCommandEntries(all, q, 18);
  }, [userEntries, staticEntries, query]);

  const grouped = useMemo(() => groupCommandEntries(results), [results]);
  const safeActiveIdx =
    results.length === 0 ? 0 : Math.max(0, Math.min(activeIdx, results.length - 1));
  const activeEntry = results[safeActiveIdx];

  useEffect(() => {
    if (!open || !activeEntry) return;
    const el = document.getElementById(`cmd-opt-${activeEntry.id}`);
    el?.scrollIntoView({ block: "nearest" });
  }, [open, activeEntry]);

  const executeEntry = (entry: CommandEntry) => {
    skipRestoreFocusRef.current = true;
    setOpen(false);
    setQuery("");
    setActiveIdx(0);
    if (entry.actionType === "open-shortcuts") {
      window.dispatchEvent(new Event("calcupdf-open-shortcuts"));
      return;
    }
    if (entry.href) {
      if (
        entry.group === "generator" ||
        entry.group === "calculator" ||
        entry.group === "template" ||
        entry.group === "configurator" ||
        entry.group === "blog"
      ) {
        recordRecentToolVisit({
          id: entry.id,
          href: entry.href,
          titlePl: entry.titlePl,
          titleEn: entry.titleEn,
          category: entry.group,
        });
      }
      router.push(entry.href);
    }
  };

  if (!open) return null;

  const emptySuggestions = pl
    ? ["faktura", "oferta", "CMR", "asystenci", "wynagrodzenia"]
    : ["invoice", "quote", "CMR", "assistants", "salary"];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pl ? "Paleta poleceń CalcuPDF Studio" : "CalcuPDF Studio Command Palette"}
      className="fixed inset-0 z-70 flex items-start justify-center bg-[#20252B]/55 px-4 pt-[10vh] backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-[#20252B]/12 bg-[#FAF8F4] shadow-[0_32px_72px_-20px_rgba(32,37,43,0.42)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#20252B]/10 bg-white px-5 py-4">
          <Search className="h-5 w-5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={true}
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeEntry ? `cmd-opt-${activeEntry.id}` : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) => Math.min(Math.max(0, results.length - 1), i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && activeEntry) {
                e.preventDefault();
                executeEntry(activeEntry);
              }
            }}
            placeholder={
              pl
                ? "Szukaj narzędzia, akcji, dokumentu z Biurka lub kontrahenta…"
                : "Search tools, actions, saved Desk docs, or contractors…"
            }
            aria-label={pl ? "Fraza wyszukiwania" : "Search query"}
            className="flex-1 border-none bg-transparent text-sm font-medium text-[#20252B] placeholder:text-[#626C7A] focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={pl ? "Zamknij paletę poleceń" : "Close command palette"}
            className="rounded-lg p-1.5 text-[#626C7A] hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          id="command-palette-listbox"
          role="listbox"
          aria-label={pl ? "Wyniki wyszukiwania" : "Search results"}
          className="max-h-[56vh] overflow-y-auto p-2.5 space-y-3"
        >
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center space-y-3">
              <p className="text-sm font-bold text-[#20252B]">
                {pl ? `Brak wyników dla „${query}”.` : `No results for “${query}”.`}
              </p>
              <p className="text-xs text-[#626C7A]">
                {pl
                  ? "Wybierz jedną z popularnych fraz lub wyczyść wyszukiwanie:"
                  : "Pick a popular search term or clear your query:"}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {emptySuggestions.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      setActiveIdx(0);
                      inputRef.current?.focus();
                    }}
                    className="min-h-[34px] rounded-xl border border-[#20252B]/14 bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF1E5] cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveIdx(0);
                    inputRef.current?.focus();
                  }}
                  className="min-h-[34px] rounded-xl bg-[#20252B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
                >
                  {pl ? "Wyczyść" : "Clear"}
                </button>
              </div>
            </div>
          ) : (
            grouped.map(({ group, items }) => (
              <div key={group}>
                <div className="px-3 pb-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#626C7A]">
                  {pl ? COMMAND_GROUP_LABELS[group].pl : COMMAND_GROUP_LABELS[group].en}
                </div>
                <div className="space-y-0.5">
                  {items.map(({ entry, flatIndex }) => {
                    const active = flatIndex === safeActiveIdx;
                    return (
                      <button
                        key={entry.id}
                        id={`cmd-opt-${entry.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIdx(flatIndex)}
                        onClick={() => executeEntry(entry)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? "bg-[#FDF1E5] text-[#20252B]"
                            : "hover:bg-white/90 text-[#20252B]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                              active
                                ? "border-[#E98636]/50 bg-white"
                                : "border-[#20252B]/10 bg-white"
                            }`}
                          >
                            <GroupIcon group={entry.group} actionType={entry.actionType} />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#20252B]">
                              {pl ? entry.titlePl : entry.titleEn}
                            </div>
                            <div className="truncate text-xs text-[#626C7A]">
                              {pl ? entry.subPl : entry.subEn}
                            </div>
                          </div>
                        </div>
                        <ArrowRight
                          className={`h-4 w-4 shrink-0 transition-transform ${
                            active ? "text-[#A94D0E] translate-x-0.5" : "text-[#20252B]/25"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#20252B]/10 bg-white px-5 py-2.5 text-[11px] text-[#626C7A]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
            {pl
              ? "↑↓ wybierz · Enter uruchom · Esc zamknij · wyszukiwanie 100% lokalne"
              : "↑↓ select · Enter open · Esc close · 100% local search"}
          </span>
          <span className="font-mono tabular-nums">
            {results.length}{" "}
            {pl
              ? results.length === 1
                ? "wynik"
                : results.length >= 2 && results.length <= 4
                  ? "wyniki"
                  : "wyników"
              : results.length === 1
                ? "result"
                : "results"}
          </span>
        </div>
      </div>
    </div>
  );
}
