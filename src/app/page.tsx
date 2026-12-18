"use client";

import { useState } from "react";
import { ActiveTab, Navbar } from "@/components/Navbar";
import { OfferGenerator } from "@/components/OfferGenerator";
import { Calculator, Receipt } from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("offers");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Navbar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="flex-1">
        {activeTab === "offers" && <OfferGenerator />}

        {activeTab === "invoices" && (
          <div className="mx-auto max-w-2xl px-6 py-20 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Receipt className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Generator Faktur (w przygotowaniu)
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Ten moduł powstanie jako kolejny krok na bazie naszego silnika A4
              PDF/JPG.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("offers")}
              className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Wróć do Generatora Ofert
            </button>
          </div>
        )}

        {activeTab === "calculators" && (
          <div className="mx-auto max-w-2xl px-6 py-20 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-600 text-white">
              <Calculator className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Kalkulatory → PDF (w przygotowaniu)
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Tutaj dodamy Kalkulator Płytek i kolejne kalkulatory z
              bezpośrednim eksportem do PDF/JPG oraz przenoszeniem pozycji do
              Generatora Ofert.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("offers")}
              className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Wróć do Generatora Ofert
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
