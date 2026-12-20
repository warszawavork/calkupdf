"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { isChunkLoadFailure, triggerSafeChunkReload } from "@/components/ChunkRecoveryGuard";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkLoadFailure(error);

  useEffect(() => {
    if (chunkError) {
      triggerSafeChunkReload();
    }
  }, [chunkError]);

  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col items-center justify-center px-6 text-center">
      <FoxLogo className="h-16 w-16 mb-5" />
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-[#F6F5F2]">
        {chunkError ? "Odświeżanie widoku..." : "Ups! Coś poszło nie tak"}
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-[#A7B1C2]">
        {chunkError
          ? "Wykryto aktualizację aplikacji w tle. Twoje zapisane dane w localStorage są bezpieczne."
          : "Wystąpił chwilowy błąd w przeglądarce. Twoje zapisane dane w "}
        {!chunkError && <code>localStorage</code>}
        {!chunkError && " są bezpieczne."}
      </p>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => (chunkError ? window.location.reload() : reset())}
          className="premium-cta rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] px-5 py-2.5 text-sm font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:brightness-105 cursor-pointer"
        >
          {chunkError ? "Odśwież stronę" : "Spróbuj ponownie"}
        </button>
        <Link
          href="/"
          className="rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-[#E5E8EE] hover:bg-slate-50 dark:hover:bg-[#1B2230]"
        >
          Strona główna
        </Link>
      </div>
    </div>
  );
}
