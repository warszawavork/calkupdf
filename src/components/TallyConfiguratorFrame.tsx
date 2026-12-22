"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  buildTallyEmbedUrl,
  CONFIGURATOR_CATEGORY_LABELS,
  PrivateConfiguratorRule,
} from "@/lib/adminConfig";
import { Lang } from "@/lib/i18n";

interface TallyConfiguratorFrameProps {
  rule: PrivateConfiguratorRule;
  userEmail?: string | null;
  lang?: Lang;
  isAdmin?: boolean;
  onResetOrBack?: () => void;
}

export function TallyConfiguratorFrame({
  rule,
  userEmail,
  lang = "pl",
  isAdmin = false,
  onResetOrBack,
}: TallyConfiguratorFrameProps) {
  const pl = lang === "pl";
  const [frameKey, setFrameKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [frameHeight, setFrameHeight] = useState<number>(720);

  const embedUrl = useMemo(() => {
    if (!rule.tallyFormId) return "";
    return buildTallyEmbedUrl(rule.tallyFormId, {
      userEmail: userEmail || "",
      company: rule.clientCompany || "",
      cfgSlug: rule.slug,
    });
  }, [rule.tallyFormId, rule.clientCompany, rule.slug, userEmail]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== "https://tally.so") return;
      const data = event.data;
      let parsed: Record<string, unknown> | null = null;
      if (typeof data === "string") {
        try {
          parsed = JSON.parse(data) as Record<string, unknown>;
        } catch {
          return;
        }
      } else if (data && typeof data === "object") {
        parsed = data as Record<string, unknown>;
      }
      if (!parsed) return;

      const eventName = String(parsed.event || "");
      const payload =
        parsed.payload && typeof parsed.payload === "object"
          ? (parsed.payload as Record<string, unknown>)
          : null;

      if (eventName === "Tally.FormLoaded") {
        setLoading(false);
      }
      if (eventName === "Tally.FormSubmitted") {
        setSubmitted(true);
        setLoading(false);
      }
      const nextHeight = Number(payload?.height ?? parsed.height ?? 0);
      if (Number.isFinite(nextHeight) && nextHeight >= 320 && nextHeight <= 6000) {
        setFrameHeight(Math.ceil(nextHeight) + 28);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  if (!rule.tallyFormId || !embedUrl) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-sm font-semibold text-amber-950">
        {pl
          ? "Ten konfigurator Tally nie ma jeszcze ustawionego poprawnego linku formularza. Uzupełnij go w Panelu Administratora → Konfiguratory."
          : "This Tally configurator does not have a valid form URL yet. Set it in Admin Console → Configurators."}
      </div>
    );
  }

  const catMeta = CONFIGURATOR_CATEGORY_LABELS[rule.category] || CONFIGURATOR_CATEGORY_LABELS.inne;

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      {/* Executive Client Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/90 bg-slate-50/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catMeta.colorCls}`}
          >
            {pl ? catMeta.pl : catMeta.en}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            <ShieldCheck className="h-3 w-3" />
            {pl ? "Silnik Tally · Sesja zweryfikowana" : "Tally Engine · Verified"}
          </span>
          {userEmail && (
            <span className="truncate text-[11.5px] font-semibold text-slate-500">
              {pl ? "Przypisano do:" : "Signed in:"} <strong className="text-slate-800">{userEmail}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setLoading(true);
              setFrameKey((k) => k + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {pl ? "Odśwież formularz" : "Reload form"}
          </button>

          {isAdmin && (
            <a
              href={`https://tally.so/r/${encodeURIComponent(rule.tallyFormId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11.5px] font-bold text-indigo-800 hover:bg-indigo-100"
              title="Widoczne tylko dla Administratora"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {pl ? "Otwórz w Tally (Admin)" : "Open in Tally (Admin)"}
            </a>
          )}
        </div>
      </div>

      {/* Optional client notes */}
      {rule.notes && (
        <div className="flex items-start gap-2 border-b border-amber-200/70 bg-amber-50/50 px-5 py-2.5 text-xs font-medium text-amber-950">
          <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{rule.notes}</span>
        </div>
      )}

      {/* Submission confirmation banner */}
      {submitted && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-emerald-950">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>
              {pl
                ? "Dziękujemy! Twoje zgłoszenie z konfiguratora zostało zapisane."
                : "Thank you! Your configurator submission has been saved."}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setLoading(true);
                setFrameKey((k) => k + 1);
              }}
              className="rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
            >
              {pl ? "Wypełnij ponownie" : "Submit another"}
            </button>
            {onResetOrBack && (
              <button
                type="button"
                onClick={onResetOrBack}
                className="rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 cursor-pointer"
              >
                {pl ? "Wszystkie konfiguratory" : "All configurators"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Embedded Tally Workspace */}
      <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-2 text-[11px] text-slate-500">
        {pl ? (
          <>
            Formularz obsługiwany przez <strong>Tally BV (Belgia / UE)</strong>. Twój e-mail Google
            i odpowiedzi są przekazywane wyłącznie w celu obsługi zapytania/wyceny — szczegóły w{" "}
            <a href="/polityka-prywatnosci" className="font-semibold text-slate-700 underline">
              Polityce Prywatności
            </a>
            .
          </>
        ) : (
          <>
            Powered by <strong>Tally BV (Belgium / EU)</strong>. Your Google email and responses
            are transmitted solely to process your quote request — see our{" "}
            <a href="/en/privacy" className="font-semibold text-slate-700 underline">
              Privacy Policy
            </a>
            .
          </>
        )}
      </div>
      <div className="relative mx-auto max-w-[1060px] px-2 py-4 sm:px-6 sm:py-6">
        {loading && (
          <div className="pointer-events-none absolute inset-x-6 top-6 flex items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/90 py-10 text-xs font-bold text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-amber-600" />
            {pl ? "Ładuję konfigurator Tally..." : "Loading Tally configurator..."}
          </div>
        )}
        <iframe
          key={`${rule.tallyFormId}-${frameKey}`}
          src={embedUrl}
          title={rule.title}
          onLoad={() => setLoading(false)}
          className="w-full rounded-2xl border-0 bg-transparent transition-[height] duration-300"
          style={{ height: `${frameHeight}px`, minHeight: "560px" }}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="clipboard-write"
          loading="eager"
        />
      </div>
    </section>
  );
}
