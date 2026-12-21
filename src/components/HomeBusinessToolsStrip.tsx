"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Loader2,
  SearchCheck,
} from "lucide-react";
import { Lang } from "@/lib/i18n";
import { inspectPolishIban } from "@/lib/polishBanks";
import { clientApiCache } from "@/lib/clientApiCache";

interface VatResult {
  ok: boolean;
  mode?: "check-pair" | "nip";
  nip?: string;
  name?: string;
  statusVat?: string;
  workingAddress?: string;
  checkedDate?: string;
  accountCount?: number;
  accountAssigned?: string;
  bankName?: string | null;
  primaryBankName?: string | null;
  error?: string;
}

interface NbpResult {
  currency: string;
  rate: number;
  tableNumber: string;
  effectiveDate: string;
  requestedDate?: string;
  fallbackUsed?: boolean;
}

/**
 * Optional business utility panel placed below core generators & calculators:
 * - Left: Verify Polish VAT taxpayer status + optional bank account (NRB pair check & Polish bank recognition) via `/api/vat-check`.
 * - Right: Look up official NBP Table A exchange rate with automatic weekend/holiday fallback (`fallback=1`) + instant PLN converter.
 */
export function HomeBusinessToolsStrip({ lang }: { lang: Lang }) {
  const pl = lang === "pl";
  const [expanded, setExpanded] = useState(false);
  const [nip, setNip] = useState("");
  const [account, setAccount] = useState("");
  const [vatLoading, setVatLoading] = useState(false);
  const [vatResult, setVatResult] = useState<VatResult | null>(null);
  const [copiedVat, setCopiedVat] = useState(false);

  const [currency, setCurrency] = useState<"EUR" | "USD" | "GBP" | "CHF">("EUR");
  const [rateDate, setRateDate] = useState("");
  const [convertAmount, setConvertAmount] = useState("100");
  const [nbpLoading, setNbpLoading] = useState(false);
  const [nbpResult, setNbpResult] = useState<NbpResult | null>(null);
  const [nbpError, setNbpError] = useState<string | null>(null);

  const liveIbanInfo = useMemo(() => {
    const trimmed = account.trim();
    if (!trimmed) return null;
    const digits = trimmed.toUpperCase().replace(/^PL/, "").replace(/[\s-]/g, "");
    if (digits.length < 6) return null;
    return inspectPolishIban(trimmed);
  }, [account]);

  const handleVatCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nip.trim() && !account.trim()) return;
    setVatLoading(true);
    setVatResult(null);
    setCopiedVat(false);
    try {
      const qs = new URLSearchParams();
      if (nip.trim()) qs.set("nip", nip.trim());
      if (account.trim()) qs.set("account", account.trim());
      const res = await fetch(`/api/vat-check?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setVatResult({
          ok: false,
          error:
            json.error ||
            (pl ? "Nie udało się zweryfikować danych." : "Could not verify details."),
        });
      } else if (json.mode === "check-pair") {
        setVatResult({
          ok: true,
          mode: "check-pair",
          nip: json.nip,
          accountAssigned: json.accountAssigned,
          bankName: json.bankName ?? null,
          checkedDate: json.checkedDate,
        });
      } else {
        setVatResult({
          ok: true,
          mode: "nip",
          nip: json.nip,
          name: json.name,
          statusVat: json.statusVat,
          workingAddress: json.workingAddress,
          checkedDate: json.checkedDate,
          accountCount: Array.isArray(json.accountNumbers) ? json.accountNumbers.length : 0,
          bankName: json.bankName ?? null,
          primaryBankName: json.primaryBankName ?? null,
        });
      }
    } catch {
      setVatResult({
        ok: false,
        error: pl
          ? "Brak połączenia z rejestrem Ministerstwa Finansów."
          : "Unable to reach the Ministry of Finance registry.",
      });
    } finally {
      setVatLoading(false);
    }
  };

  const handleCopyVat = async () => {
    if (!vatResult?.ok || !vatResult.name) return;
    const lines = [
      vatResult.name,
      vatResult.nip ? `NIP: ${vatResult.nip}` : "",
      vatResult.workingAddress || "",
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedVat(true);
      window.setTimeout(() => setCopiedVat(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleNbpCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setNbpLoading(true);
    setNbpError(null);
    setNbpResult(null);
    try {
      const qs = new URLSearchParams({ currency, fallback: "1" });
      if (rateDate) qs.set("date", rateDate);
      const cacheKey = `nbp:single:${qs.toString()}`;
      const payload = await clientApiCache.fetchDeduplicated<{
        ok: boolean;
        error?: string;
        data?: NbpResult;
      }>(cacheKey, 10 * 60 * 1000, async () => {
        const res = await fetch(`/api/nbp?${qs.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          return {
            ok: false,
            error:
              json.error ||
              (pl ? "Brak tabeli NBP dla wybranego dnia." : "No NBP table for this date."),
          };
        }
        return {
          ok: true,
          data: {
            currency: json.currency,
            rate: json.rate,
            tableNumber: json.tableNumber,
            effectiveDate: json.effectiveDate,
            requestedDate: json.requestedDate,
            fallbackUsed: Boolean(json.fallbackUsed),
          },
        };
      });
      if (!payload.ok || !payload.data) {
        setNbpError(
          payload.error ||
            (pl ? "Brak tabeli NBP dla wybranego dnia." : "No NBP table for this date.")
        );
      } else {
        setNbpResult(payload.data);
      }
    } catch {
      setNbpError(pl ? "Błąd połączenia z API NBP." : "Failed to connect to NBP API.");
    } finally {
      setNbpLoading(false);
    }
  };

  const parsedAmount = Number(convertAmount.replace(",", "."));
  const convertedPln =
    nbpResult && Number.isFinite(parsedAmount) && parsedAmount > 0
      ? parsedAmount * nbpResult.rate
      : null;

  return (
    <section
      id="sprawdz-kontrahenta"
      className="mt-8 sm:mt-10 scroll-mt-28 rounded-3xl border border-slate-200/90 bg-white card-3d overflow-hidden"
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6 sm:py-4.5 cursor-pointer transition-colors hover:bg-slate-50/70 ${
          expanded ? "border-b border-slate-100" : ""
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 max-w-2xl">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-amber-400">
            <SearchCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-xs font-bold text-amber-700 tabular-nums">
                04.
              </span>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950">
                {pl
                  ? "Biała Lista VAT, bank NRB i kursy NBP"
                  : "VAT White List, Polish IBAN & NBP FX"}
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                · {pl ? "Narzędzia dodatkowe MF i NBP" : "Optional MF & NBP tools"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 truncate sm:whitespace-normal">
              {pl
                ? "Sprawdź status podatnika VAT po NIP, konto NRB w banku oraz historyczny kurs NBP z przelicznikiem na PLN."
                : "Verify Polish VAT status by NIP, NRB bank account assignment, and historical NBP rates with PLN converter."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {expanded && (
            <Link
              href="/generator-faktur"
              onClick={(e) => e.stopPropagation()}
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900 transition-colors hover:border-amber-400 hover:bg-amber-50/70 whitespace-nowrap"
            >
              <span>{pl ? "Generator Faktur" : "Invoice Generator"}</span>
              <ArrowRight className="h-3.5 w-3.5 text-amber-700" />
            </Link>
          )}
          <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-300/90 bg-amber-50/80 px-3.5 py-1.5 text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100/80 whitespace-nowrap">
            <span>
              {expanded
                ? pl
                  ? "Zwiń"
                  : "Collapse"
                : pl
                  ? "Rozwiń narzędzia"
                  : "Expand tools"}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-amber-700 transition-transform duration-200 ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </span>
        </div>
      </div>

      {expanded && (
      <div className="p-5 sm:p-7">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:divide-x lg:divide-slate-200/80">
        {/* Left: MF VAT White List + NRB Pair & Bank Recognition */}
        <div className="lg:pr-6 space-y-3.5">
          <div className="flex items-center gap-2 text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
            <SearchCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>{pl ? "Biała Lista podatników VAT (NIP / NRB)" : "Poland VAT White List (NIP / NRB)"}</span>
          </div>
          <p className="text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
            {pl
              ? "Wpisz NIP kontrahenta (i opcjonalnie 26-cyfrowy rachunek NRB, aby sprawdzić przypisanie na Białej Liście MF)."
              : "Enter a contractor NIP (and optionally a 26-digit Polish NRB to verify account assignment on the MF White List)."}
          </p>
          <form onSubmit={handleVatCheck} className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="home-nip-input" className="sr-only">
                {pl ? "Numer NIP kontrahenta" : "Contractor NIP"}
              </label>
              <input
                id="home-nip-input"
                type="text"
                inputMode="numeric"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder={pl ? "NIP, np. 526-025-09-95" : "NIP, e.g. 526-025-09-95"}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3.5 py-2 text-sm font-mono text-slate-950 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] focus:border-amber-500 focus:bg-white dark:focus:bg-[#181E2A]"
              />
              <button
                type="submit"
                disabled={vatLoading || (!nip.trim() && !account.trim())}
                className="premium-cta inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] px-5 py-2 text-xs sm:text-sm font-bold text-white dark:text-[#090B0F] transition-colors hover:bg-slate-800 dark:hover:brightness-105 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {vatLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <SearchCheck className="h-4 w-4 text-emerald-400 dark:text-[#090B0F]" />
                )}
                <span>{pl ? "Sprawdź w MF" : "Verify MF"}</span>
              </button>
            </div>

            <div>
              <label htmlFor="home-nrb-input" className="sr-only">
                {pl ? "Opcjonalny numer rachunku NRB (26 cyfr)" : "Optional Polish NRB bank account (26 digits)"}
              </label>
              <input
                id="home-nrb-input"
                type="text"
                inputMode="numeric"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder={
                  pl
                    ? "Opcjonalnie: 26-cyfrowy numer konta NRB do weryfikacji pary NIP+konto"
                    : "Optional: 26-digit Polish NRB account for NIP+account pair check"
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-[#141923]/80 px-3.5 py-1.5 text-xs font-mono text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] focus:border-amber-500 focus:bg-white dark:focus:bg-[#181E2A]"
              />
              {liveIbanInfo && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  {liveIbanInfo.valid ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <Building2 className="h-3.5 w-3.5" />
                      {liveIbanInfo.bank
                        ? `${liveIbanInfo.bank.name} (${liveIbanInfo.bank.bic})`
                        : pl
                          ? "Poprawna suma kontrolna MOD-97"
                          : "Valid MOD-97 checksum"}
                    </span>
                  ) : (
                    <span className="text-amber-700 dark:text-[#E4AB52]">
                      {liveIbanInfo.reason}
                    </span>
                  )}
                </div>
              )}
            </div>
          </form>

          {vatResult && (
            <div
              className={`rounded-2xl border p-4 text-sm leading-relaxed ${
                vatResult.ok && vatResult.accountAssigned !== "NIE"
                  ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                  : "border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 text-rose-950 dark:text-rose-100"
              }`}
            >
              {vatResult.ok && vatResult.mode === "check-pair" ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    {vatResult.accountAssigned === "TAK" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <span>
                      {pl ? "Rachunek przypisany do NIP" : "Account assigned to NIP"}:{" "}
                      {vatResult.accountAssigned} · {vatResult.checkedDate}
                    </span>
                  </div>
                  {vatResult.bankName && (
                    <div className="text-xs text-slate-700 dark:text-[#C5CCD8]">
                      {pl ? "Bank" : "Bank"}: <strong>{vatResult.bankName}</strong>
                    </div>
                  )}
                </div>
              ) : vatResult.ok ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        Status VAT: {vatResult.statusVat} · {vatResult.checkedDate}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyVat}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/70 dark:border-emerald-400/30 bg-white/80 dark:bg-[#141923] px-2.5 py-1 text-[11px] font-bold text-emerald-900 dark:text-emerald-200 hover:bg-white cursor-pointer"
                    >
                      {copiedVat ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedVat
                        ? pl
                          ? "Skopiowano"
                          : "Copied"
                        : pl
                          ? "Kopiuj dane"
                          : "Copy details"}
                    </button>
                  </div>
                  <div className="font-semibold text-slate-950 dark:text-[#F4F5F7]">
                    {vatResult.name}
                  </div>
                  {vatResult.workingAddress && (
                    <div className="text-slate-700 dark:text-[#C5CCD8] text-xs sm:text-sm">
                      {vatResult.workingAddress}
                    </div>
                  )}
                  <div className="text-slate-700 dark:text-[#C5CCD8] text-xs sm:text-sm tabular-nums">
                    {pl
                      ? `Zgłoszone rachunki bankowe: ${vatResult.accountCount}`
                      : `Registered bank accounts: ${vatResult.accountCount}`}
                    {vatResult.primaryBankName ? ` · ${vatResult.primaryBankName}` : ""}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{vatResult.error}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: NBP Table A Rate Lookup + Weekend Auto-Fallback + Inline PLN Converter */}
        <div className="lg:pl-6 space-y-3.5 pt-6 lg:pt-0 border-t lg:border-t-0 border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2 text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
            <ArrowRightLeft className="h-4 w-4 text-amber-700 dark:text-[#E4AB52] shrink-0" />
            <span>{pl ? "Średni kurs waluty NBP (tabela A)" : "Official NBP FX Rate (Table A)"}</span>
          </div>
          <p className="text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
            {pl
              ? "Dla weekendu lub święta system automatycznie pobiera kurs z ostatniego poprzedniego dnia roboczego (art. 31a ustawy o VAT)."
              : "For weekends or holidays, automatically retrieves the preceding business day's official NBP Table A rate."}
          </p>
          <form onSubmit={handleNbpCheck} className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor="home-nbp-currency" className="sr-only">
              {pl ? "Waluta" : "Currency"}
            </label>
            <select
              id="home-nbp-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as "EUR" | "USD" | "GBP" | "CHF")}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3.5 py-2 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] focus:border-amber-500 focus:bg-white dark:focus:bg-[#181E2A]"
            >
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
              <option value="CHF">CHF</option>
            </select>

            <label htmlFor="home-nbp-date" className="sr-only">
              {pl ? "Data tabeli NBP" : "NBP table date"}
            </label>
            <input
              id="home-nbp-date"
              type="date"
              value={rateDate}
              onChange={(e) => setRateDate(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] px-3.5 py-2 text-sm text-slate-950 dark:text-[#F4F5F7] focus:border-amber-500 focus:bg-white dark:focus:bg-[#181E2A]"
            />
            <button
              type="submit"
              disabled={nbpLoading}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-300 dark:border-[#DFA44C]/35 bg-amber-50 dark:bg-[#DFA44C]/12 px-5 py-2 text-xs sm:text-sm font-bold text-amber-950 dark:text-[#F5DCAB] transition-colors hover:border-amber-400 hover:bg-amber-100 dark:hover:bg-[#DFA44C]/22 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {nbpLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRightLeft className="h-4 w-4 text-amber-700 dark:text-[#E4AB52]" />
              )}
              <span>{pl ? "Pobierz kurs" : "Fetch rate"}</span>
            </button>
          </form>

          {nbpResult && (
            <div className="space-y-3 rounded-2xl border border-amber-200 dark:border-[#DFA44C]/30 bg-amber-50/80 dark:bg-[#DFA44C]/10 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-600 dark:text-[#C5CCD8]">
                    {nbpResult.tableNumber} · {nbpResult.effectiveDate}
                    {nbpResult.fallbackUsed && nbpResult.requestedDate && (
                      <span className="ml-1.5 font-semibold text-amber-800 dark:text-[#E4AB52]">
                        ({pl ? `ostatni dzień roboczy przed ${nbpResult.requestedDate}` : `prev business day before ${nbpResult.requestedDate}`})
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold text-amber-900 dark:text-[#F5DCAB] font-mono tabular-nums">
                    1 {nbpResult.currency} = {nbpResult.rate.toFixed(4).replace(".", pl ? "," : ".")} PLN
                  </div>
                </div>
                <Link
                  href="/generator-faktur"
                  className="text-xs sm:text-sm font-bold text-slate-900 dark:text-[#F4F5F7] underline decoration-amber-400 dark:decoration-[#DFA44C]/60 underline-offset-4 hover:text-amber-800 dark:hover:text-[#F5DCAB]"
                >
                  {pl ? "Użyj w fakturze" : "Use on invoice"}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-amber-200/70 dark:border-[#DFA44C]/20 pt-2.5 text-xs">
                <label
                  htmlFor="home-nbp-convert"
                  className="font-semibold text-slate-700 dark:text-[#C5CCD8]"
                >
                  {pl ? "Przelicz kwotę:" : "Convert amount:"}
                </label>
                <input
                  id="home-nbp-convert"
                  type="number"
                  min="0"
                  step="any"
                  value={convertAmount}
                  onChange={(e) => setConvertAmount(e.target.value)}
                  className="w-24 rounded-lg border border-amber-300/80 dark:border-[#DFA44C]/35 bg-white dark:bg-[#141923] px-2.5 py-1 font-mono text-xs font-bold text-slate-900 dark:text-[#F4F5F7] tabular-nums"
                />
                <span className="font-semibold text-slate-700 dark:text-[#C5CCD8]">
                  {nbpResult.currency} =
                </span>
                <span className="font-mono font-extrabold text-slate-950 dark:text-[#F5DCAB] tabular-nums">
                  {convertedPln !== null
                    ? `${convertedPln.toFixed(2).replace(".", pl ? "," : ".")} PLN`
                    : "—"}
                </span>
              </div>
            </div>
          )}

          {nbpError && (
            <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-950">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{nbpError}</span>
            </div>
          )}
        </div>
      </div>
      </div>
      )}
    </section>
  );
}
