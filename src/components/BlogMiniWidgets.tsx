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
import { useSiteLang } from "@/lib/useSiteLang";
import type { Lang } from "@/lib/i18n";

export type MiniWidgetTab = "vat" | "pcc3" | "nip" | "iban";

export function resolveDefaultBlogWidget(
  slug: string,
  category?: BlogCategory
): MiniWidgetTab {
  const s = slug.toLowerCase();
  if (s.includes("samochod") || s.includes("pcc3") || s.includes("auto")) {
    return "pcc3";
  }
  if (
    s.includes("ksef") ||
    s.includes("faktura") ||
    s.includes("nip") ||
    s.includes("vat-obowiazkowe")
  ) {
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

function formatPln(val: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === "pl" ? "pl-PL" : "en-GB", {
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
  const lang = useSiteLang();
  const pl = lang === "pl";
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
      setNipError(
        pl
          ? "Wpisz poprawny 10-cyfrowy numer NIP."
          : "Please enter a valid 10-digit Polish NIP tax number."
      );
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
        setNipError(
          data.error ||
            (pl
              ? "Nie udało się sprawdzić numeru NIP w rejestrze MF."
              : "Could not verify the NIP number in the Ministry of Finance registry.")
        );
      } else {
        setNipResult(data);
      }
    } catch {
      setNipError(
        pl
          ? "Błąd połączenia z usługą weryfikacji Białej Listy MF."
          : "Connection error while checking the Ministry of Finance VAT White List."
      );
    } finally {
      setNipLoading(false);
    }
  };

  return (
    <section
      aria-label={pl ? "Interaktywne mini-narzędzia do artykułu" : "Interactive guide utilities"}
      className="mt-6 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-5 shadow-[0_1px_2px_rgba(32,37,43,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
            <Calculator className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A94D0E]">
              {pl ? "Interaktywny kalkulator w artykule" : "Interactive article calculator"}
            </div>
            <h3 className="text-sm font-extrabold text-[#20252B]">
              {pl
                ? "Policz lub sprawdź od razu bez opuszczania poradnika"
                : "Calculate or verify right inside this guide"}
            </h3>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={pl ? "Wybierz mini-narzędzie" : "Choose interactive tool"}
          className="flex flex-wrap items-center gap-1 rounded-xl border border-[#20252B]/12 bg-white p-1"
        >
          {(
            [
              { id: "vat", labelPl: "Netto ↔ Brutto VAT", labelEn: "Net ↔ Gross VAT", icon: Percent },
              { id: "pcc3", labelPl: "Podatek PCC-3 (2%)", labelEn: "PCC-3 Tax (2%)", icon: Car },
              { id: "nip", labelPl: "Biała Lista NIP", labelEn: "VAT White List", icon: Building2 },
              { id: "iban", labelPl: "Konto NRB / Bank", labelEn: "Polish IBAN / Bank", icon: Landmark },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#20252B] text-white"
                    : "text-[#4E5866] hover:bg-[#FAF8F4] hover:text-[#20252B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? tab.labelPl : tab.labelEn}</span>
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
              <span className="mb-1 block text-[11px] font-bold text-[#4E5866]">
                {pl ? "Kierunek przeliczenia" : "Conversion direction"}
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#20252B]/12 bg-white p-1">
                <button
                  type="button"
                  aria-pressed={vatMode === "net-to-gross"}
                  onClick={() => setVatMode("net-to-gross")}
                  className={`rounded-lg py-1.5 text-[11px] font-bold cursor-pointer transition-colors ${
                    vatMode === "net-to-gross"
                      ? "bg-[#20252B] text-white"
                      : "text-[#4E5866] hover:text-[#20252B]"
                  }`}
                >
                  {pl ? "Netto → Brutto" : "Net → Gross"}
                </button>
                <button
                  type="button"
                  aria-pressed={vatMode === "gross-to-net"}
                  onClick={() => setVatMode("gross-to-net")}
                  className={`rounded-lg py-1.5 text-[11px] font-bold cursor-pointer transition-colors ${
                    vatMode === "gross-to-net"
                      ? "bg-[#20252B] text-white"
                      : "text-[#4E5866] hover:text-[#20252B]"
                  }`}
                >
                  {pl ? "Brutto → Netto" : "Gross → Net"}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="blog-vat-amount"
                className="mb-1 block text-[11px] font-bold text-[#4E5866]"
              >
                {vatMode === "net-to-gross"
                  ? pl
                    ? "Kwota netto (PLN)"
                    : "Net amount (PLN)"
                  : pl
                    ? "Kwota brutto (PLN)"
                    : "Gross amount (PLN)"}
              </label>
              <input
                id="blog-vat-amount"
                type="number"
                min="0"
                step="0.01"
                value={vatAmount}
                onChange={(e) => setVatAmount(e.target.value)}
                className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-sm font-bold text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-bold text-[#4E5866]">
                {pl ? "Stawka VAT" : "VAT rate"}
              </span>
              <div className="grid grid-cols-4 gap-1">
                {[23, 8, 5, 0].map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={vatRate === r}
                    onClick={() => setVatRate(r)}
                    className={`rounded-xl border py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                      vatRate === r
                        ? "border-[#E98636] bg-[#FDF1E5] text-[#A94D0E]"
                        : "border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#20252B]/25"
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-[#20252B]/10 bg-white px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-[#626C7A]">
                {pl ? "Wartość netto" : "Net value"}
              </div>
              <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#20252B]">
                {formatPln(vatCalc.net, lang)} zł
              </div>
            </div>
            <div className="rounded-xl border border-[#20252B]/10 bg-white px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-[#626C7A]">
                {pl ? `Podatek VAT (${vatRate}%)` : `VAT tax (${vatRate}%)`}
              </div>
              <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#A94D0E]">
                {formatPln(vatCalc.vat, lang)} zł
              </div>
            </div>
            <div className="rounded-xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/55 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-[#1F4E4A]">
                {pl ? "Kwota brutto do zapłaty" : "Gross total due"}
              </div>
              <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#20252B]">
                {formatPln(vatCalc.gross, lang)} zł
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/kalkulator-marzy-vat"
              className="inline-flex items-center gap-1 font-bold text-[#A94D0E] hover:underline"
            >
              <span>
                {pl
                  ? "Otwórz pełny Kalkulator Marży i VAT → PDF"
                  : "Open full Margin & VAT Calculator → PDF"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/generator-faktur"
              className="font-semibold text-[#4E5866] hover:text-[#20252B]"
            >
              {pl ? "Wystaw fakturę VAT A4" : "Issue A4 VAT Invoice"}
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
                className="mb-1 block text-[11px] font-bold text-[#4E5866]"
              >
                {pl
                  ? "Wartość rynkowa pojazdu z umowy (PLN)"
                  : "Vehicle contract / market value (PLN)"}
              </label>
              <input
                id="blog-pcc-price"
                type="number"
                min="0"
                step="100"
                value={carPrice}
                onChange={(e) => setCarPrice(e.target.value)}
                className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-sm font-bold text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-center rounded-xl border border-[#E98636]/40 bg-[#FDF1E5] px-4 py-2.5">
              <div className="text-[11px] font-semibold text-[#A94D0E]">
                {pl
                  ? "Podatek PCC-3 (2% · zaokrąglony do pełnych zł)"
                  : "PCC-3 Tax (2% · rounded to full PLN)"}
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-xl font-extrabold tabular-nums text-[#20252B]">
                  {pccCalc.exempt
                    ? pl
                      ? "0 zł (zwolnienie)"
                      : "0 PLN (exempt)"
                    : `${pccCalc.taxRounded} ${pl ? "zł" : "PLN"}`}
                </span>
                {!pccCalc.exempt && (
                  <span className="text-[11px] text-[#4E5866]">
                    ({pl ? "dokładnie" : "exact"} {formatPln(pccCalc.taxExact, lang)}{" "}
                    {pl ? "zł" : "PLN"})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-[#4E5866]">
            <div className="flex items-start gap-2 rounded-xl border border-[#20252B]/10 bg-white p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
              <span>
                <strong className="text-[#20252B]">{pl ? "14 dni" : "14 days"}</strong>{" "}
                {pl
                  ? "na złożenie deklaracji PCC-3 i opłacenie podatku (chyba że kupujesz na fakturę VAT / VAT marża lub auto kosztuje ≤ 1 000 zł)."
                  : "to file Polish PCC-3 and pay the 2% transfer tax (unless buying on VAT/margin invoice or price ≤ 1,000 PLN)."}
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-[#20252B]/10 bg-white p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
              <span>
                <strong className="text-[#20252B]">{pl ? "30 dni" : "30 days"}</strong>{" "}
                {pl
                  ? "na przerejestrowanie pojazdu w Wydziale Komunikacji oraz zgłoszenie zbycia przez sprzedającego (w pakiecie z naszą umową PDF)."
                  : "to register the vehicle and file the seller disposal notice (included in our PDF contract pack)."}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/umowa-kupna-sprzedazy-samochodu"
              className="inline-flex items-center gap-1 font-bold text-[#A94D0E] hover:underline"
            >
              <span>
                {pl
                  ? "Wygeneruj Umowę Kupna-Sprzedaży + Zgłoszenie Zbycia PDF"
                  : "Generate Car Sale Contract + Disposal Notice PDF"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
              placeholder={
                pl
                  ? "Wpisz 10-cyfrowy NIP firmy, np. 5261040828"
                  : "Enter 10-digit Polish NIP, e.g. 5261040828"
              }
              aria-label={
                pl
                  ? "Numer NIP do sprawdzenia w Białej Liście VAT MF"
                  : "NIP number to check on the Polish VAT White List"
              }
              className="min-h-[42px] flex-1 rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-sm font-semibold text-[#20252B] placeholder:text-[#7B8491] focus:border-[#E98636] focus:outline-none"
            />
            <button
              type="submit"
              disabled={nipLoading}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2E353E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {nipLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{pl ? "Sprawdzam MF…" : "Checking MF…"}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                  <span>{pl ? "Sprawdź w Białej Liście MF" : "Verify MF White List"}</span>
                </>
              )}
            </button>
          </form>

          {nipError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{nipError}</span>
            </div>
          )}

          {nipResult && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                nipResult.found
                  ? "border-[#1F4E4A]/25 bg-[#DCE8E6]/55 text-[#1F4E4A]"
                  : "border-[#E98636]/40 bg-[#FDF1E5] text-[#20252B]"
              }`}
            >
              {nipResult.found ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-[#20252B]">{nipResult.name}</span>
                    <span className="rounded-md bg-[#1F4E4A]/12 px-2 py-0.5 text-[11px] font-bold text-[#1F4E4A]">
                      {pl ? "Status VAT:" : "VAT Status:"} {nipResult.statusVat || (pl ? "Czynny" : "Active")}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#4E5866]">
                    NIP: {nipResult.nip} ·{" "}
                    {nipResult.workingAddress ||
                      nipResult.residenceAddress ||
                      (pl ? "Adres w rejestrze MF" : "Address registered at MF")}
                  </div>
                  {nipResult.accountNumbers && nipResult.accountNumbers.length > 0 && (
                    <div className="pt-1 font-mono text-[11px] text-[#20252B]">
                      {pl ? "Konto z Białej Listy:" : "White List account:"}{" "}
                      {nipResult.accountNumbers[0]}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {pl
                    ? "Nie znaleziono podmiotu o tym numerze NIP w Wykazie Podatników VAT MF."
                    : "No entity found for this NIP in the Polish Ministry of Finance VAT registry."}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/generator-faktur"
              className="inline-flex items-center gap-1 font-bold text-[#A94D0E] hover:underline"
            >
              <span>
                {pl
                  ? "Wystaw fakturę VAT + szkic KSeF FA(3) XML"
                  : "Issue VAT Invoice + KSeF FA(3) XML draft"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
              className="mb-1 block text-[11px] font-bold text-[#4E5866]"
            >
              {pl
                ? "Polski numer rachunku bankowego (26 cyfr NRB lub IBAN PL)"
                : "Polish bank account number (26-digit NRB or PL IBAN)"}
            </label>
            <input
              id="blog-iban-input"
              type="text"
              inputMode="numeric"
              value={ibanInput}
              onChange={(e) => setIbanInput(e.target.value)}
              placeholder={
                pl
                  ? "Wklej 26 cyfr, np. 61 1090 1014 0000 0712 1981 2874"
                  : "Paste 26 digits, e.g. 61 1090 1014 0000 0712 1981 2874"
              }
              className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-[#20252B] placeholder:text-[#7B8491] focus:border-[#E98636] focus:outline-none"
            />
          </div>

          {ibanCheck && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                ibanCheck.valid
                  ? "border-[#1F4E4A]/25 bg-[#DCE8E6]/55 text-[#1F4E4A]"
                  : "border-[#E98636]/40 bg-[#FDF1E5] text-[#20252B]"
              }`}
            >
              {ibanCheck.valid ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-[#20252B]">
                      {ibanCheck.bank
                        ? ibanCheck.bank.name
                        : pl
                          ? "Poprawny polski rachunek NRB"
                          : "Valid Polish NRB bank account"}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#1F4E4A]">
                      MOD-97 OK {ibanCheck.bank ? `· BIC ${ibanCheck.bank.bic}` : ""}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#4E5866] tabular-nums">
                    IBAN: {ibanCheck.formattedIban}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                  <span>{ibanCheck.reason}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <Link
              href="/#sprawdz-kontrahenta"
              className="inline-flex items-center gap-1 font-bold text-[#A94D0E] hover:underline"
            >
              <span>
                {pl
                  ? "Zweryfikuj parę NIP + konto na Białej Liście VAT MF"
                  : "Verify NIP + IBAN pair on the VAT White List"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
