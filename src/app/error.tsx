"use client";

import React from "react";
import { FoxLogo } from "@/components/FoxLogo";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6 text-center">
      <FoxLogo className="h-16 w-16 mb-5" />
      <h1 className="text-2xl font-extrabold text-slate-900">
        Ups! Coś poszło nie tak
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Wystąpił chwilowy błąd w przeglądarce. Twoje zapisane dane w{" "}
        <code>localStorage</code> są bezpieczne.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Spróbuj ponownie
        </button>
        <button
          type="button"
          onClick={() => {
            window.location.href = "/";
          }}
          className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Strona główna
        </button>
      </div>
    </div>
  );
}
