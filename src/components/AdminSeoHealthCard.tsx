"use client";

import React, { useState } from "react";
import { CheckCircle2, Globe, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase";

interface SeoCheckItem {
  id: string;
  label: string;
  ok: boolean;
  status: number;
  detail: string;
}

interface SeoHealthResponse {
  ok: boolean;
  allOk?: boolean;
  checkedAt?: string;
  sitemapUrlCount?: number;
  server5xxCount?: number;
  checks?: SeoCheckItem[];
  error?: string;
}

export function AdminSeoHealthCard() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SeoHealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runCheck = async () => {
    setLoading(true);
    setError(null);
    try {
      const auth = await getFirebaseAuth();
      const idToken = await auth?.currentUser?.getIdToken();
      if (!idToken) {
        setError("Zaloguj sie ponownie jako Administrator.");
        return;
      }
      const res = await fetch("/api/admin/seo-health", {
        method: "GET",
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      const json = (await res.json()) as SeoHealthResponse;
      if (!res.ok || !json.ok) {
        setError(json.error || "Nie udalo sie wykonac testu SEO.");
        return;
      }
      setData(json);
    } catch {
      setError("Blad polaczenia podczas sprawdzania statusu SEO.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-3xl border border-[#20252B]/12 bg-white p-5 shadow-xs space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
            <Globe className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold text-[#20252B]">
                Status SEO i indeksowania (Google Search Console)
              </h3>
              {data?.checks && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                    data.allOk
                      ? "bg-[#DCE8E6] text-[#1F4E4A]"
                      : "bg-[#FBEAE8] text-[#9A2C22]"
                  }`}
                >
                  {data.allOk ? "Wszystko OK" : "Wymaga uwagi"}
                </span>
              )}
            </div>
            <p className="text-xs text-[#5A626C]">
              Sprawdza na zywo przekierowanie 301 (www -&gt; apex), robots.txt, sitemap.xml oraz brak bledow 5xx.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void runCheck()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#20252B] px-4 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-55 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E98636]" aria-hidden="true" />
              <span>Sprawdzam na zywo...</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{data ? "Odswiez test SEO" : "Sprawdz status SEO"}</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] px-3.5 py-2 text-xs font-semibold text-[#9A2C22]"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {data?.checks && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {data.checks.map((item) => (
            <div
              key={item.id}
              className={`flex items-start gap-2.5 rounded-2xl border p-3 text-xs ${
                item.ok
                  ? "border-[#1F4E4A]/20 bg-[#EDF4F2]/60"
                  : "border-[#9A2C22]/25 bg-[#FBEAE8]/70"
              }`}
            >
              {item.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
              ) : (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9A2C22]" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <div className="font-extrabold text-[#20252B]">{item.label}</div>
                <div className="mt-0.5 text-[11px] font-medium text-[#4E5866] break-words">
                  {item.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
