"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { isChunkLoadFailure, triggerSafeChunkReload } from "@/components/ChunkRecoveryGuard";
import { useSiteLang } from "@/lib/useSiteLang";
import { getLocalizedRouteSet } from "@/lib/localeRouting";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkLoadFailure(error);
  const lang = useSiteLang();
  const pl = lang === "pl";
  const routes = getLocalizedRouteSet(lang);

  useEffect(() => {
    if (chunkError) {
      triggerSafeChunkReload();
    }
  }, [chunkError]);

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col items-center justify-center px-6 text-center">
      <FoxLogo className="h-16 w-16 mb-5" />
      <h1 className="text-2xl font-extrabold text-[#20252B]">
        {chunkError
          ? pl
            ? "Odświeżanie widoku..."
            : "Refreshing view..."
          : pl
            ? "Ups! Coś poszło nie tak"
            : "Something went wrong"}
      </h1>
      <p className="mt-2 max-w-md text-sm text-[#4E5866] leading-relaxed">
        {chunkError ? (
          pl ? (
            "Wykryto aktualizację aplikacji w tle. Twoje zapisane dane w localStorage są bezpieczne."
          ) : (
            "An application update was detected in the background. Your saved data in localStorage is safe."
          )
        ) : pl ? (
          <>
            Wystąpił chwilowy błąd w przeglądarce. Twoje zapisane dane w{" "}
            <code className="font-mono text-[#20252B]">localStorage</code> są bezpieczne.
          </>
        ) : (
          <>
            A temporary browser error occurred. Your saved drafts in{" "}
            <code className="font-mono text-[#20252B]">localStorage</code> remain safe.
          </>
        )}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => (chunkError ? window.location.reload() : reset())}
          className="inline-flex min-h-[42px] items-center rounded-xl bg-[#20252B] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#323A44] cursor-pointer"
        >
          {chunkError
            ? pl
              ? "Odśwież stronę"
              : "Reload page"
            : pl
              ? "Spróbuj ponownie"
              : "Try again"}
        </button>
        <Link
          href={routes.home}
          className="inline-flex min-h-[42px] items-center rounded-xl border border-[#20252B]/15 bg-white px-5 py-2.5 text-sm font-semibold text-[#20252B] transition-colors hover:border-[#E98636]"
        >
          {pl ? "Strona główna" : "Home"}
        </Link>
      </div>
    </div>
  );
}
