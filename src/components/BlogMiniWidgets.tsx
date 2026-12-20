"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calculator,
  Car,
  CheckCircle2,
  Landmark,
  Loader2,
  Percent,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { BlogCategory } from "@/data/blogArticles";
import { inspectPolishIban } from "@/lib/polishBanks";

export type MiniWidgetTab = "vat" | "pcc3" | "nip" | "iban";

export function resolveDefaultBlogWidget(
  slug: string,
  category?: BlogCategory
): MiniWidgetTab {
  const s = slug.toLowerCase();
  if (s.includes("samochod") || s.includes("pcc3") || s.includes("auto")) {
    return "pcc3";
  }
  if (s.includes("ksef") || s.includes("faktura") || s.includes("nip") || s.includes("vat-obowiazkowe")) {
    return "nip";
  }
  if (category === "prawo-i-faktury") return "nip";
  return "vat";
}

interface VatCheckResponse {
  found: boolean;
  name?: string;
  nip?: string;
  statusVat?: string;
  residenceAddress?: string;
  workingAddress?: string;
  accountNumbers?: string[];
  error?: string;
}

function formatPln(val: number): string {
  return new Intl.NumberFormat("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(val) ? val : 0);
}

export function BlogMiniWidgets({
  slug,
  category,
}: {
  slug: string;
  category?: BlogCategory;
}) {
  const [activeTab, setActiveTab] = useState<MiniWidgetTab>(() =>
    resolveDefaultBlogWidget(slug, category)
  );

  // 1. VAT Netto <-> Brutto state
  const [vatMode, setVatMode] = useState<"net-to-gross" | "gross-to-net">("net-to-gross");
  const [vatAmount, setVatAmount] = useState<string>("1000");
  const [vatRate, setVatRate] = useState<number>(23);

  const vatCalc = useMemo(() => {
    const raw = parseFloat(vatAmount.replace(",", ".")) || 0;
    const clamped = Math.max(0, raw);
    if (vatMode === "net-to-gross") {
      const vat = (clamped * vatRate) / 100;
      return { net: clamped, vat, gross: clamped + vat };
    }
    const net = clamped / (1 + vatRate / 100);
    return { net, vat: clamped - net, gross: clamped };
  }, [vatAmount, vatRate, vatMode]);

  // 2. PCC-3 2% Car Tax state
  const [carPrice, setCarPrice] = useState<string>("35000");
  const pccCalc = useMemo(() => {
    const price = Math.max(0, parseFloat(carPrice.replace(",", ".")) || 0);
    const exempt = price <= 1000;
    const taxExact = exempt ? 0 : price * 0.02;
    const taxRounded = Math.round(taxExact);
    return { price, exempt, taxExact, taxRounded };
  }, [carPrice]);

  // 3. MF VAT White List quick NIP check state
  const [nipInput, setNipInput] = useState<string>("");
  const [nipLoading, setNipLoading] = useState(false);
  const [nipResult, setNipResult] = useState<VatCheckResponse | null>(null);
  const [nipError, setNipError] = useState<string | null>(null);

  // 4. Instant Polish NRB / IBAN & Bank lookup state
  const [ibanInput, setIbanInput] = useState<string>("");
  const ibanCheck = useMemo(() => {
    const trimmed = ibanInput.trim();
    if (!trimmed) return null;
    return inspectPolishIban(trimmed);
  }, [ibanInput]);

  const handleCheckNip = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nipInput.replace(/\D/g, "");
    if (cleaned.length !== 10) {
      setNipError("Wpisz poprawny 10-cyfrowy numer NIP.");
      setNipResult(null);
      return;
    }
    setNipLoading(true);
    setNipError(null);
    setNipResult(null);
    try {
      const res = await fetch(`/api/vat-check?nip=${encodeURIComponent(cleaned)}`);
      const data = (await res.json()) as VatCheckResponse;
      if (!res.ok) {
        setNipError(data.error || "Nie udało się sprawdzić numeru NIP w rejestrze MF.");
      } else {
        setNipResult(data);
      }
    } catch {
      setNipError("Błąd połączenia z usługą weryfikacji Białej Listy MF.");
    } finally {
      setNipLoading(false);
    }
  };

  return (
    <section
      aria-label="Interaktywne mini-narzędzia do artykułu"
      className="mt-6 rounded-2xl border border-amber-300/75 dark:border-[#DFA44C]/35 bg-gradient-to-br from-amber-50/55 via-white to-slate-50/80 dark:from-[#151A24] dark:via-[#121720] dark:to-[#181612] p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/[0.08] pb-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 dark:bg-gradient-to-br dark:from-[#E4AB52] dark:to-[#C98B32] text-amber-400 dark:text-[#090B0F]">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-[#E4AB52]">
              Interaktywny kalkulator w artykule
            </div>
            <h3 className="text-sm font-extrabold text-slate-950 dark:text-[#F4F5F7]">
              Policz lub sprawdź od razu bez opuszczania poradnika
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0D1118] p-1">
          {(
            [
              { id: "vat", label: "Netto ↔ Brutto VAT", icon: Percent },
              { id: "pcc3", label: "Podatek PCC-3 (2%)", icon: Car },
              { id: "nip", label: "Biała Lista NIP", icon: Building2 },
              { id: "iban", label: "Konto NRB / Bank", icon: Landmark },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                    : "text-slate-600 dark:text-[#9CA6B8] hover:text-slate-950 dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* WIDGET 1: VAT NETTO <-> BRUTTO */}
      {activeTab === "vat" && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-[#A7B1C2]">
                Kierunek przeliczenia
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1118] p-1">
                <button
                  type="button"
                  onClick={() => setVatMode("net-to-gross")}
                  className={`rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
                    vatMode === "net-to-gross"
                      ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                      : "text-slate-600 dark:text-[#9CA6B8]"
                  }`}
                >
                  Netto → Brutto
                </button>
                <button
                  type="button"
                  onClick={() => setVatMode("gross-to-net")}
                  className={`rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
                    vatMode === "gross-to-net"
                      ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                      : "text-slate-600 dark:text-[#9CA6B8]"
                  }`}
                >
                  Brutto → Netto
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="blog-vat-amount"
                className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-[#A7B1C2]"
              >
                {vatMode === "net-to-gross" ? "Kwota netto (PLN)" : "Kwota brutto (PLN)"}
              </label>
              <input
                id="blog-vat-amount"
                type="number"
                min="0"
                step="0.01"
                value={vatAmount}
                onChange={(e) => setVatAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3 py-2 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-[#A7B1C2]">
                Stawka VAT
              </label>
              <div className="grid grid-cols-4 gap-1">
                {[23, 8, 5, 0].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setVatRate(r)}
                    className={`rounded-xl border py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                      vatRate === r
                        ? "border-amber-500 bg-amber-50 dark:bg-[#DFA44C]/18 text-amber-900 dark:text-[#F5DCAB]"
                        : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1118] text-slate-700 dark:text-[#9CA6B8]"
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1118] px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-[#8E98AB]">
                Wartość netto
              </div>
              <div className="mt-0.5 text-base font-extrabold tabular-nums text-slate-950 dark:text-[#F4F5F7]">
                {formatPln(vatCalc.net)} zł
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1118] px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-[#8E98AB]">
                Podatek VAT ({vatRate}%)
              </div>
              <div className="mt-0.5 text-base font-extrabold tabular-nums text-amber-700 dark:text-[#E4AB52]">
                {formatPln(vatCalc.vat)} zł
              </div>
            </div>
            <div className="rounded-xl border border-amber-300/80 dark:border-[#DFA44C]/35 bg-amber-50/70 dark:bg-[#DFA44C]/10 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-amber-800 dark:text-[#F5DCAB]">
                Kwota brutto do zapłaty
              </div>
              <div className="mt-0.5 text-base font-extrabold tabular-nums text-slate-950 dark:text-[#F6F5F2]">
                {formatPln(vatCalc.gross)} zł
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/kalkulator-marzy-vat"
              className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-[#E4AB52] hover:underline"
            >
              Otwórz pełny Kalkulator Marży i VAT → PDF
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/generator-faktur"
              className="font-semibold text-slate-600 dark:text-[#A7B1C2] hover:text-slate-950 dark:hover:text-white"
            >
              Wystaw fakturę VAT A4
            </Link>
          </div>
        </div>
      )}

      {/* WIDGET 2: PCC-3 2% CAR TAX */}
      {activeTab === "pcc3" && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="blog-pcc-price"
                className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-[#A7B1C2]"
              >
                Wartość rynkowa pojazdu z umowy (PLN)
              </label>
              <input
                id="blog-pcc-price"
                type="number"
                min="0"
                step="100"
                value={carPrice}
                onChange={(e) => setCarPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3 py-2 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-amber-300/80 dark:border-[#DFA44C]/35 bg-amber-50/70 dark:bg-[#DFA44C]/10 px-4 py-2.5 flex flex-col justify-center">
              <div className="text-[11px] font-semibold text-amber-800 dark:text-[#F5DCAB]">
                Podatek PCC-3 (2% · zaokrąglony do pełnych zł)
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-xl font-extrabold tabular-nums text-slate-950 dark:text-[#F6F5F2]">
                  {pccCalc.exempt ? "0 zł (zwolnienie)" : `${pccCalc.taxRounded} zł`}
                </span>
                {!pccCalc.exempt && (
                  <span className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                    (dokładnie {formatPln(pccCalc.taxExact)} zł)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-slate-600 dark:text-[#A7B1C2]">
            <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1118] p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                <strong className="text-slate-900 dark:text-[#F4F5F7]">14 dni</strong> na złożenie deklaracji PCC-3 i opłacenie podatku (chyba że kupujesz na fakturę VAT / VAT marża lub auto kosztuje ≤ 1 000 zł).
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1118] p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>
                <strong className="text-slate-900 dark:text-[#F4F5F7]">30 dni</strong> na przerejestrowanie pojazdu w Wydziale Komunikacji oraz zgłoszenie zbycia przez sprzedającego (w pakiecie z naszą umową PDF).
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/umowa-kupna-sprzedazy-samochodu"
              className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-[#E4AB52] hover:underline"
            >
              Wygeneruj Umowę Kupna-Sprzedaży + Zgłoszenie Zbycia PDF
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* WIDGET 3: MF VAT WHITE LIST NIP CHECKER */}
      {activeTab === "nip" && (
        <div className="mt-4 space-y-3">
          <form onSubmit={handleCheckNip} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              inputMode="numeric"
              value={nipInput}
              onChange={(e) => setNipInput(e.target.value)}
              placeholder="Wpisz 10-cyfrowy NIP firmy, np. 5261040828"
              aria-label="Numer NIP do sprawdzenia w Białej Liście VAT MF"
              className="flex-1 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3.5 py-2.5 text-sm font-semibold text-slate-950 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={nipLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2.5 text-xs font-extrabold text-white dark:text-[#090B0F] hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {nipLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sprawdzam MF…
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Sprawdź w Białej Liście MF
                </>
              )}
            </button>
          </form>

          {nipError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {nipError}
            </div>
          )}

          {nipResult && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                nipResult.found
                  ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                  : "border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 text-amber-950 dark:text-amber-100"
              }`}
            >
              {nipResult.found ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-sm">{nipResult.name}</span>
                    <span className="rounded-md bg-emerald-600/15 dark:bg-emerald-400/20 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                      Status VAT: {nipResult.statusVat || "Czynny"}
                    </span>
                  </div>
                  <div className="text-[11px] opacity-85">
                    NIP: {nipResult.nip} · {nipResult.workingAddress || nipResult.residenceAddress || "Adres w rejestrze MF"}
                  </div>
                  {nipResult.accountNumbers && nipResult.accountNumbers.length > 0 && (
                    <div className="pt-1 font-mono text-[11px] opacity-90">
                      Konto z Białej Listy: {nipResult.accountNumbers[0]}
                    </div>
                  )}
                </div>
              ) : (
                <div>Nie znaleziono podmiotu o tym numerze NIP w Wykazie Podatników VAT MF.</div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/generator-faktur"
              className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-[#E4AB52] hover:underline"
            >
              Wystaw fakturę VAT + szkic KSeF FA(3) XML
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* WIDGET 4: INSTANT POLISH NRB / BANK DIRECTORY CHECKER */}
      {activeTab === "iban" && (
        <div className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="blog-iban-input"
              className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-[#A7B1C2]"
            >
              Polski numer rachunku bankowego (26 cyfr NRB lub IBAN PL)
            </label>
            <input
              id="blog-iban-input"
              type="text"
              inputMode="numeric"
              value={ibanInput}
              onChange={(e) => setIbanInput(e.target.value)}
              placeholder="Wklej 26 cyfr, np. 61 1090 1014 0000 0712 1981 2874"
              className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-950 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] focus:border-amber-500 focus:outline-none"
            />
          </div>

          {ibanCheck && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                ibanCheck.valid
                  ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                  : "border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 text-amber-950 dark:text-amber-100"
              }`}
            >
              {ibanCheck.valid ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-sm">
                      {ibanCheck.bank ? ibanCheck.bank.name : "Poprawny polski rachunek NRB"}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      MOD-97 OK {ibanCheck.bank ? `· BIC ${ibanCheck.bank.bic}` : ""}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] opacity-90 tabular-nums">
                    IBAN: {ibanCheck.formattedIban}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{ibanCheck.reason}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/#sprawdz-kontrahenta"
              className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-[#E4AB52] hover:underline"
            >
              Zweryfikuj parę NIP + konto na Białej Liście VAT MF
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
