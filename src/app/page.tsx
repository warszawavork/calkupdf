"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ActiveSection, Navbar } from "@/components/Navbar";
import { OfferGenerator, OfferMode } from "@/components/OfferGenerator";
import { TileCalculator } from "@/components/TileCalculator";
import {
  InvoiceGenerator,
  InvoiceSubtypeId,
} from "@/components/InvoiceGenerator";
import { CmrGenerator } from "@/components/CmrGenerator";
import { ProtocolGenerator } from "@/components/ProtocolGenerator";
import { PaintCalculator } from "@/components/PaintCalculator";
import { FlooringCalculator } from "@/components/FlooringCalculator";
import { MarginVatCalculator } from "@/components/MarginVatCalculator";
import { FuelCalculator } from "@/components/FuelCalculator";
import { HouseBuildCalculator } from "@/components/HouseBuildCalculator";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { FoxMascot } from "@/components/FoxMascot";
import { AdSlot } from "@/components/AdSlot";
import { INVOICE_SUBTYPES } from "@/data/siteMap";
import { LANG_STORAGE_KEY, Lang, UI_TEXT } from "@/lib/i18n";
import { OfferItem } from "@/types/offer";
import {
  FileText,
  Receipt,
  Truck,
  ClipboardCheck,
  Calculator,
  Grid2x2,
  PaintBucket,
  Layers,
  Percent,
  Fuel,
  Home as HomeIcon,
  Car,
  Wallet,
  ArrowRight,
  ArrowLeft,
  Zap,
  Palette,
  SlidersHorizontal,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export default function Home() {
  const [lang, setLang] = useState<Lang>("pl");
  const [searchQuery, setSearchQuery] = useState("");
  const [section, setSection] = useState<ActiveSection>("home");
  const [offerMode, setOfferMode] = useState<OfferMode>("custom");
  const [invoiceSubtype, setInvoiceSubtype] =
    useState<InvoiceSubtypeId>("vat-invoice");
  const [transferredItems, setTransferredItems] = useState<OfferItem[] | null>(
    null
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "pl") setLang(saved);
    } catch {
      // Ignore
    }
  }, []);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
  };

  const t = UI_TEXT[lang];
  const q = searchQuery.trim().toLowerCase();
  const matches = (keywords: string) =>
    q === "" || keywords.toLowerCase().includes(q);

  const navigateTo = (next: ActiveSection) => {
    setSection(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const openOfferEditor = (mode: OfferMode, items?: OfferItem[]) => {
    setOfferMode(mode);
    setTransferredItems(items ?? null);
    navigateTo("offers-editor");
  };

  const openInvoiceEditor = (subtype: InvoiceSubtypeId) => {
    setInvoiceSubtype(subtype);
    navigateTo("invoices-editor");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Navbar
        activeSection={section}
        onNavigate={navigateTo}
        lang={lang}
        onLangChange={handleLangChange}
      />

      <main className="flex-1">
        {/* 1. WELCOME PAGE (STRONA GŁÓWNA) — MODERN 3D LUXURY SAAS MESH */}
        {section === "home" && (
          <div className="relative overflow-hidden bg-luxury-mesh">
            <div className="relative mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-9">
            {/* Ultra-Light, Airy, Magnetic Hero — Zero Clutter, Instant Focus on Tools */}
            <div className="mx-auto max-w-3xl text-center mb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/70 bg-white/80 px-3.5 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs backdrop-blur mb-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {lang === "pl"
                  ? "100% za darmo · Bez rejestracji · Pliki PDF i JPG"
                  : "100% Free · No Signup · Instant PDF & JPG"}
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                {t.heroTitle1}
                <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
                  {t.heroTitleAccent}
                </span>
              </h1>

              <p className="mt-3 text-sm sm:text-base text-slate-500 max-w-xl mx-auto leading-relaxed">
                {lang === "pl"
                  ? "Wybierz gotowy generator lub kalkulator poniżej i pobierz czysty dokument A4 w mniej niż minutę."
                  : "Pick a generator or calculator below and download a crisp A4 document in under a minute."}
              </p>
            </div>

            {/* 2 Main Bento Columns: Left = Generators, Right = Calculators */}
            <div className="animate-fade-in grid grid-cols-1 gap-7 lg:grid-cols-2">
              {/* LEFT COLUMN: GENERATORY DOKUMENTÓW */}
              <section className="card-3d rounded-3xl border border-white/80 bg-white/85 backdrop-blur-md p-6 sm:p-8 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        {t.genSectionTitle}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {t.genSectionSub}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    {t.activeBadge}
                  </span>
                </div>

                <div className="space-y-3 flex-1">
                  {/* Flagship Dark Executive Card: Generator Ofert */}
                  {matches("oferta quote wycena kosztorys pdf jpg logo") && (
                  <button
                    type="button"
                    onClick={() => setSection("offers-choice")}
                    className="group relative w-full overflow-hidden rounded-2xl obsidian-2k27 p-5 text-left text-white ring-1 ring-inset ring-white/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-amber-500/20 blur-2xl transition-opacity group-hover:opacity-100 opacity-70"
                    />
                    <div className="relative flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md ring-1 ring-white/20">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold tracking-tight text-white">
                              {t.offerTitle}
                            </span>
                            <span className="rounded-full bg-amber-500/20 border border-amber-400/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              PRO
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                            {t.offerDesc}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-amber-400 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </button>
                  )}

                  {/* Clickable Hub: Generator Faktur i Dokumentów (5 typów) */}
                  {matches("faktura vat invoice proforma receipt rachunek po purchase order wz packing slip") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("invoices-hub")}
                    className="group w-full rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/60 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-105">
                          <Receipt className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900 group-hover:text-amber-700">
                              {t.invoiceHubTitle}
                            </span>
                            <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                              {t.invoiceHubBadge}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                            {t.invoiceHubDesc}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-amber-600" />
                    </div>
                  </button>
                  )}

                  {/* LIVE: Generator CMR (Logistyka / Transport) */}
                  {matches("cmr list przewozowy transport logistyka spedycja consignment") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("cmr-editor")}
                    className="group w-full rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/60 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white shadow-xs transition-transform group-hover:scale-105">
                          <Truck className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900 group-hover:text-blue-700">
                              {t.cmrTitle}
                            </span>
                            <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-700">
                              {t.cmrBadge}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                            {t.cmrDesc}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-700" />
                    </div>
                  </button>
                  )}

                  {/* LIVE: Protokół Odbioru Prac */}
                  {matches("protokol odbioru prac roboty remont protocol handover") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("protocol-editor")}
                    className="group w-full rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/60 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-white shadow-xs transition-transform group-hover:scale-105">
                          <ClipboardCheck className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900 group-hover:text-amber-700">
                              {t.protocolTitle}
                            </span>
                            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                              {t.activeBadge}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                            {t.protocolDesc}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-amber-600" />
                    </div>
                  </button>
                  )}

                  {/* LIVE: Umowa Kupna-Sprzedaży Samochodu (A4 PDF/JPG) */}
                  <Link
                    href="/umowa-kupna-sprzedazy-samochodu"
                    className="group block w-full rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/50 to-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs transition-transform group-hover:scale-105">
                          <Car className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900 group-hover:text-amber-700">
                              {lang === "pl"
                                ? "Umowa Kupna-Sprzedaży Samochodu"
                                : "Car Sale Contract (A4 PDF)"}
                            </span>
                            <span className="rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                              {lang === "pl" ? "Nowość" : "New"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                            {lang === "pl"
                              ? "Gotowy druk A4 z numerem VIN, przebiegiem, ceną słownie i paragrafami do Wydziału Komunikacji."
                              : "Ready A4 vehicle sale agreement with VIN, mileage, amount in words, and legal clauses."}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-amber-600 transition-transform group-hover:translate-x-1" />
                    </div>
                  </Link>
                </div>
              </section>

              {/* RIGHT COLUMN: KALKULATORY -> PDF */}
              <section className="card-3d rounded-3xl border border-white/80 bg-white/85 backdrop-blur-md p-6 sm:p-8 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-600 text-white">
                      <Calculator className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        {t.calcSectionTitle}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {t.calcSectionSub}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    {t.activeBadge}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
                  {/* Flagship Dark Executive Card: Kalkulator Płytek */}
                  {matches("plytki płytki gres glazura tiles paczki odpad klej") && (
                  <button
                    type="button"
                    onClick={() => setSection("calculators")}
                    className="group relative overflow-hidden rounded-2xl obsidian-2k27 p-5 text-left text-white ring-1 ring-inset ring-white/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl flex flex-col justify-between"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-amber-500/20 blur-2xl"
                    />
                    <div className="relative">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md ring-1 ring-white/20">
                          <Grid2x2 className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-amber-500/20 border border-amber-400/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          HIT
                        </span>
                      </div>
                      <h3 className="text-sm font-bold tracking-tight text-white">
                        {t.tileTitle}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                        {t.tileDesc}
                      </p>
                    </div>
                  </button>
                  )}

                  {/* Active: Kalkulator Marży i VAT */}
                  {matches("marza marża narzut vat netto brutto zysk margin markup") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("calc-margin")}
                    className="group rounded-2xl border border-slate-200/90 bg-white p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/60 hover:shadow-md flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-105">
                          <Percent className="h-4 w-4" />
                        </div>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                          {t.activeBadge}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700">
                        {t.marginTitle}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        {t.marginDesc}
                      </p>
                    </div>
                  </button>
                  )}

                  {/* Active: Kalkulator Farby */}
                  {matches("farba malowanie sciany sufit litry wiadra paint") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("calc-paint")}
                    className="group rounded-2xl border border-slate-200/90 bg-white p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/60 hover:shadow-md flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-105">
                          <PaintBucket className="h-4 w-4" />
                        </div>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                          {t.activeBadge}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700">
                        {t.paintTitle}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        {t.paintDesc}
                      </p>
                    </div>
                  </button>
                  )}

                  {/* Active: Kalkulator Paneli */}
                  {matches("panele podloga podłoga podklad listwy flooring laminate") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("calc-flooring")}
                    className="group rounded-2xl border border-slate-200/90 bg-white p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/60 hover:shadow-md flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-105">
                          <Layers className="h-4 w-4" />
                        </div>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                          {t.activeBadge}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700">
                        {t.floorTitle}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        {t.floorDesc}
                      </p>
                    </div>
                  </button>
                  )}

                  {/* Active: Kalkulator Spalania & Dziennik Tankowań (Benzyna / Diesel / EV) */}
                  <button
                    type="button"
                    onClick={() => navigateTo("calc-fuel")}
                    className="group sm:col-span-2 rounded-2xl border border-amber-200/90 bg-amber-50/40 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500 hover:bg-white hover:shadow-md flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs transition-transform group-hover:scale-105">
                        <Fuel className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 group-hover:text-amber-700">
                            {lang === "pl"
                              ? "Kalkulator Spalania i Dziennik Tankowań (Benzyna / Diesel / EV)"
                              : "Fuel & EV Consumption Calculator + Monthly Log PDF"}
                          </span>
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                            {lang === "pl" ? "Nowość" : "New"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {lang === "pl"
                            ? "Zapisuj tankowania dla swojego auta w przeglądarce i raz w miesiącu pobierz raport PDF/JPG."
                            : "Save refuels & EV charges for your car in the browser and export a monthly A4 PDF report."}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-amber-600 transition-transform group-hover:translate-x-1" />
                  </button>

                  {/* Active: Kalkulator Budowy Domu (6 etapów -> PDF) */}
                  <button
                    type="button"
                    onClick={() => navigateTo("calc-house")}
                    className="group sm:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500 hover:shadow-md flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-transform group-hover:scale-105">
                        <HomeIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 group-hover:text-amber-700">
                            {lang === "pl"
                              ? "Kalkulator Budowy Domu 2026 (Działka + Media + Stan Surowy + Płot)"
                              : "House Construction Cost Calculator (Land + Utilities + Build PDF)"}
                          </span>
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                            6 etapów
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {lang === "pl"
                            ? "Architekt, geodeta, prąd, woda/studnia, szambo/oczyszczalnia, fundament, wykończenie → Budżet PDF."
                            : "Full 6-stage home building budget with per-m² cost, reserve %, and A4 PDF export."}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-amber-600" />
                  </button>

                  {/* Active: Kalkulator Wynagrodzeń PL (Brutto -> Netto) */}
                  <Link
                    href="/kalkulator-wynagrodzen"
                    className="group sm:col-span-2 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/50 to-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500 hover:shadow-md flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs transition-transform group-hover:scale-105">
                        <Wallet className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                            {lang === "pl"
                              ? "Kalkulator Wynagrodzeń (Brutto → Netto, UoP / Zlecenie / Dzieło)"
                              : "Poland Salary Calculator (Gross → Net, ZUS & PIT)"}
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                            HIT PL
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {lang === "pl"
                            ? "ZUS, zdrowotna 9%, PIT-2, ulga do 26 lat, PPK i koszt pracodawcy → eksport A4 PDF/JPG."
                            : "Full Polish payroll breakdown with ZUS, 9% health, PIT-2, under-26 relief, and PDF export."}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-emerald-600 transition-transform group-hover:translate-x-1" />
                  </Link>

                  {/* Link to Full Calculators Hub (Wynagrodzenia 2026, B2B, Transport TSL) */}
                  <Link
                    href="/kalkulatory"
                    className="sm:col-span-2 mt-1 flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-2.5 text-xs font-bold text-slate-700 transition-all hover:border-amber-500 hover:bg-amber-50/60 hover:text-amber-800"
                  >
                    {lang === "pl"
                      ? "Zobacz wszystkie 9 kalkulatorów (w tym Wynagrodzenia 2026, B2B, Transport TSL) →"
                      : "View all 9 calculators (Salary, B2B Hourly Rate, Freight TSL) →"}
                  </Link>
                </div>
              </section>
            </div>

            {/* 3-Step Visual Workflow ("Jak to działa w 3 krokach") */}
            <div className="mt-8 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
              <div className="mb-6 text-center">
                <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  {lang === "pl" ? "Prosty proces · 60 sekund" : "Simple Workflow · 60 Seconds"}
                </span>
                <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">
                  {lang === "pl"
                    ? "Jak działa CalcuPDF w 3 krokach?"
                    : "How CalcuPDF Works in 3 Steps"}
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[
                  {
                    step: "01",
                    title: lang === "pl" ? "Wybierz narzędzie" : "Pick a Tool",
                    desc:
                      lang === "pl"
                        ? "Kliknij Generator Ofert, Fakturę VAT, CMR lub jeden z kalkulatorów budowlanych."
                        : "Choose Offer Generator, VAT Invoice, CMR Note, or a construction calculator.",
                  },
                  {
                    step: "02",
                    title: lang === "pl" ? "Wpisz dane i swój styl" : "Enter Data & Brand",
                    desc:
                      lang === "pl"
                        ? "Dodaj pozycje, logo firmy, znak wodny lub podpis odręczny — styl zapisze się w przeglądarce."
                        : "Add items, logo, watermark, or handwritten signature — saved locally in your browser.",
                  },
                  {
                    step: "03",
                    title: lang === "pl" ? "Pobierz PDF lub JPG" : "Export PDF or JPG",
                    desc:
                      lang === "pl"
                        ? "Jednym kliknięciem wygeneruj czysty dokument A4 gotowy do wysłania klientowi lub druku."
                        : "Generate a crisp A4 document in 1 click, ready to send to clients or print.",
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5"
                  >
                    <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-extrabold text-amber-400">
                      {s.step}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{s.title}</h3>
                    <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                      {s.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* AdSense-ready Horizontal Slot (CLS-safe) */}
            <div className="mt-8">
              <AdSlot variant="leaderboard" slotId="home-mid-leaderboard" />
            </div>

            {/* 3-Card Trust / Why CalcuPDF Feature Strip + Fox Mascot below the fold */}
            <div className="mt-10 rounded-2xl border border-slate-200/80 bg-white/80 p-6 sm:p-8 shadow-xs">
              <div className="mb-6">
                <FoxMascot lang={lang} />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === "pl"
                    ? "Własny branding na każdym PDF"
                    : "Your Own Brand on Every PDF"}
                </h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {lang === "pl"
                    ? "Wgraj logo, znak wodny i podpis odręczny raz — przeglądarka zapamięta Twój styl na kolejne dokumenty."
                    : "Upload your logo, watermark, and handwritten signature once — saved automatically in your browser."}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Zap className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === "pl"
                    ? "Z kalkulatora prosto do oferty"
                    : "Calculator Straight to Quote"}
                </h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {lang === "pl"
                    ? "Policz płytki, farbę lub panele i jednym kliknięciem przenieś gotowe pozycje do oferty PDF."
                    : "Calculate tiles, paint, or flooring and transfer the items into a client-ready PDF quote in 1 click."}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === "pl"
                    ? "100% prywatności (Local-First)"
                    : "100% Privacy (Local-First)"}
                </h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {lang === "pl"
                    ? "Bez konta i bez wysyłania danych firmy na serwer — wszystko dzieje się lokalnie u Ciebie."
                    : "No signup, no server uploads — all documents and calculations stay strictly on your device."}
                </p>
              </div>
              </div>
            </div>

            {/* Subtle Future Option #3: Konfiguratory */}
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-5 w-5 text-slate-400" />
                <div>
                  <span className="text-sm font-bold text-slate-700">
                    {t.option3Title}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    {t.option3Desc}
                  </span>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">
                {t.option3Badge}
              </span>
            </div>
            </div>
          </div>
        )}

        {/* 2. CHOICE SCREEN: SZYBKA OFERTA VS INDYWIDUALNY DESIGN */}
        {section === "offers-choice" && (
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
            <button
              type="button"
              onClick={() => setSection("home")}
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Wróć na stronę główną
            </button>

            <div className="text-center mb-10">
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Jaką ofertę chcesz stworzyć?
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-500">
                Wybierz tryb pracy — w każdej chwili możesz przełączyć się między nimi.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {/* Karta 1: Szybka Oferta PDF (Biała kartka) */}
              <button
                type="button"
                onClick={() => openOfferEditor("quick")}
                className="group rounded-2xl border-2 border-slate-200 bg-white p-7 text-left shadow-xs transition-all hover:border-slate-900 hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-900 group-hover:bg-slate-900 group-hover:text-white transition-colors">
                    <Zap className="h-6 w-6" />
                  </div>
                  <div className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 mb-2">
                    Opcja 1 · Błyskawiczna
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Szybka Oferta PDF
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Czysta <strong>biała kartka A4</strong> — tylko najważniejsze
                    informacje: nazwa firmy, klient, tabela pozycji i kwota.
                    Idealna, gdy potrzebujesz oferty w 60 sekund.
                  </p>
                </div>

                <div className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-slate-900 group-hover:text-amber-600">
                  Otwórz Szybką Ofertę
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Karta 2: Indywidualny Design (Executive Obsidian Accent) */}
              <button
                type="button"
                onClick={() => openOfferEditor("custom")}
                className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-7 text-left text-white shadow-lg ring-1 ring-inset ring-white/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl flex flex-col justify-between"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-amber-500/20 blur-2xl"
                />
                <div className="relative">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
                    <Palette className="h-6 w-6" />
                  </div>
                  <div className="inline-block rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 mb-2">
                    Opcja 2 · Pełna personalizacja PRO
                  </div>
                  <h2 className="text-xl font-bold text-white">
                    Stwórz Indywidualny Design
                  </h2>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Dodaj <strong className="text-white">logo firmy</strong>, wybierz{" "}
                    <strong className="text-white">10 palet kolorów</strong>, włącz{" "}
                    <strong className="text-white">znak wodny i podpis odręczny</strong>{" "}
                    oraz zapisz swój styl w przeglądarce.
                  </p>
                </div>

                <div className="relative mt-6 inline-flex items-center gap-2 text-sm font-bold text-amber-400">
                  Otwórz Indywidualny Design
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            </div>
          </div>
        )}

        {/* 3. OFFER GENERATOR EDITOR */}
        {section === "offers-editor" && (
          <OfferGenerator
            key={`${offerMode}-${transferredItems ? "transferred" : "default"}`}
            initialMode={offerMode}
            initialItems={transferredItems}
            onBack={() => setSection("offers-choice")}
          />
        )}

        {/* 4. INVOICES HUB (CHOICE OF 5 DOCUMENT TYPES) */}
        {section === "invoices-hub" && (
          <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <button
              type="button"
              onClick={() => setSection("home")}
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Wróć na stronę główną
            </button>

            <div className="mb-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 mb-3">
                Architektura gotowa · Wspólny silnik A4 PDF/JPG
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                Jaką fakturę lub dokument chcesz wystawić?
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-500">
                Wybierz typ dokumentu sprzedażowego — wszystkie będą korzystać z
                tego samego silnika A4, Twojego logo i zapisanego stylu.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {INVOICE_SUBTYPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    openInvoiceEditor(item.id as InvoiceSubtypeId)
                  }
                  className="group rounded-2xl border-2 border-slate-200 bg-white p-6 text-left shadow-xs transition-all hover:border-slate-900 hover:shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        {item.badge}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {item.enTitle}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-amber-700">
                      {item.title}
                    </h2>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 group-hover:text-amber-600 inline-flex items-center gap-1">
                      Otwórz generator
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                    <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                      Aktywne
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4B. LIVE INVOICE / SALES DOCUMENT EDITOR */}
        {section === "invoices-editor" && (
          <InvoiceGenerator
            key={invoiceSubtype}
            subtype={invoiceSubtype}
            onBack={() => setSection("invoices-hub")}
          />
        )}

        {/* 4C. LIVE CMR GENERATOR */}
        {section === "cmr-editor" && (
          <CmrGenerator onBack={() => setSection("home")} />
        )}

        {/* 4D. LIVE PROTOCOL GENERATOR */}
        {section === "protocol-editor" && (
          <ProtocolGenerator onBack={() => setSection("home")} />
        )}

        {/* 5. LIVE TILE CALCULATOR -> PDF/JPG & TRANSFER TO OFFER */}
        {section === "calculators" && (
          <TileCalculator
            onBack={() => setSection("home")}
            onTransferToOffer={(items) => openOfferEditor("custom", items)}
          />
        )}

        {/* 5B. LIVE PAINT CALCULATOR */}
        {section === "calc-paint" && (
          <PaintCalculator
            onBack={() => setSection("home")}
            onTransferToOffer={(items) => openOfferEditor("custom", items)}
          />
        )}

        {/* 5C. LIVE FLOORING CALCULATOR */}
        {section === "calc-flooring" && (
          <FlooringCalculator
            onBack={() => setSection("home")}
            onTransferToOffer={(items) => openOfferEditor("custom", items)}
          />
        )}

        {/* 6. LIVE MARGIN & VAT CALCULATOR */}
        {section === "calc-margin" && (
          <MarginVatCalculator onBack={() => navigateTo("home")} />
        )}

        {/* 7. LIVE FUEL & EV CONSUMPTION CALCULATOR + MONTHLY LOG */}
        {section === "calc-fuel" && (
          <FuelCalculator onBack={() => navigateTo("home")} />
        )}

        {/* 8. LIVE HOUSE CONSTRUCTION COST CALCULATOR (6 STAGES -> PDF) */}
        {section === "calc-house" && (
          <HouseBuildCalculator onBack={() => navigateTo("home")} />
        )}
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
