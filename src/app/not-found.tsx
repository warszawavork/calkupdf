"use client";

import Link from "next/link";
import { useSiteLang } from "@/lib/useSiteLang";
import { getLocalizedRouteSet } from "@/lib/localeRouting";

export default function NotFound() {
  const lang = useSiteLang();
  const pl = lang === "pl";
  const routes = getLocalizedRouteSet(lang);

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full max-w-lg rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] px-6 py-8 sm:px-10 sm:py-10 shadow-[0_24px_60px_-34px_rgba(32,37,43,0.16)] flex flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/fox-scenes/fox-scene-404.jpg"
          alt={
            pl
              ? "Lisek CalcuPDF z lupą szukający zaginionej strony"
              : "CalcuPDF Fox with a magnifying glass searching for a missing page"
          }
          width={802}
          height={987}
          decoding="async"
          className="w-[152px] sm:w-[178px] h-auto object-contain mix-blend-multiply select-none pointer-events-none mb-4"
        />
        <span className="text-xs font-extrabold tracking-[0.22em] text-[#A94D0E] mb-1.5">
          404
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
          {pl ? "Nie znaleziono tej strony" : "Page not found"}
        </h1>
        <p className="mt-2 max-w-md text-sm text-[#4E5866] leading-relaxed">
          {pl
            ? "Adres mógł się zmienić. Wróć na stronę główną CalcuPDF, gdzie czeka pełen zestaw generatorów A4 PDF, JPG i KSeF XML."
            : "This URL may have moved. Return to CalcuPDF Home for browser-native A4 PDF, JPG, and KSeF XML generators."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={routes.home}
            className="inline-flex min-h-[42px] items-center rounded-xl bg-[#20252B] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#323A44]"
          >
            {pl ? "← Wróć na stronę główną" : "← Back to Home"}
          </Link>
          <Link
            href="/blog"
            className="inline-flex min-h-[42px] items-center rounded-xl border border-[#20252B]/15 bg-white px-5 py-2.5 text-sm font-semibold text-[#20252B] transition-colors hover:border-[#E98636]"
          >
            {pl ? "Blog i poradniki" : "Blog & guides"}
          </Link>
        </div>
      </div>
    </div>
  );
}
