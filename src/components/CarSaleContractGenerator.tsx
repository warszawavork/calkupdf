"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Car } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { amountToPolishWords } from "@/lib/numberToPolishWords";

interface CarSaleContractGeneratorProps {
  onBack: () => void;
}

export function CarSaleContractGenerator({
  onBack,
}: CarSaleContractGeneratorProps) {
  const [city, setCity] = useState("Warszawa");
  const [date, setDate] = useState("2026-12-19");

  const [sellerName, setSellerName] = useState("Jan Kowalski");
  const [sellerAddress, setSellerAddress] = useState("ul. Przykładowa 10, 00-001 Warszawa");
  const [sellerId, setSellerId] = useState("PESEL: 85010112345 · Dowód: ABC 123456");

  const [buyerName, setBuyerName] = useState("Anna Nowak");
  const [buyerAddress, setBuyerAddress] = useState("ul. Słoneczna 5, 30-001 Kraków");
  const [buyerId, setBuyerId] = useState("PESEL: 90020254321 · Dowód: DEF 654321");

  const [carBrandModel, setCarBrandModel] = useState("Toyota Corolla 1.8 Hybrid");
  const [carYear, setCarYear] = useState("2021");
  const [carVin, setCarVin] = useState("SB1K93BE00E123456");
  const [carPlate, setCarPlate] = useState("WX 12345");
  const [carMileage, setCarMileage] = useState("68 500 km");
  const [carColor, setCarColor] = useState("Srebrny metalik");
  const [pricePln, setPricePln] = useState(89000);
  const [paymentMethod, setPaymentMethod] = useState("Przelew bankowy");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDate(new Date().toISOString().slice(0, 10));
  }, []);

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `umowa_auta_${carPlate}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `umowa_auta_${carPlate}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Generator Umowy Kupna-Sprzedaży Samochodu → PDF
              </h1>
            </div>
            <p className="text-sm text-slate-500">
              Gotowy, czytelny druk A4 z numerem VIN, przebiegiem, ceną słownie i paragrafami — do wydruku w 2 egzemplarzach.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4" />
            JPG
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-amber-700 hover:to-orange-600"
          >
            <Download className="h-4 w-4" />
            Pobierz Umowę PDF
          </button>
        </div>
      </div>

      <div className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Miejscowość</label>
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Data zawarcia umowy</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase text-amber-600">Sprzedający</div>
            <input type="text" value={sellerName} onChange={(e) => setSellerName(e.target.value)} placeholder="Imię i nazwisko" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={sellerAddress} onChange={(e) => setSellerAddress(e.target.value)} placeholder="Adres zamieszkania" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={sellerId} onChange={(e) => setSellerId(e.target.value)} placeholder="PESEL / Seria i nr dowodu" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase text-amber-600">Kupujący</div>
            <input type="text" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="Imię i nazwisko" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={buyerAddress} onChange={(e) => setBuyerAddress(e.target.value)} placeholder="Adres zamieszkania" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={buyerId} onChange={(e) => setBuyerId(e.target.value)} placeholder="PESEL / Seria i nr dowodu" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-700">
            <Car className="h-4 w-4 text-amber-600" />
            Dane pojazdu i cena sprzedaży
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Marka i model</label>
              <input type="text" value={carBrandModel} onChange={(e) => setCarBrandModel(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Rok produkcji</label>
              <input type="text" value={carYear} onChange={(e) => setCarYear(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Numer nadwozia (VIN)</label>
              <input type="text" value={carVin} onChange={(e) => setCarVin(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Numer rejestracyjny</label>
              <input type="text" value={carPlate} onChange={(e) => setCarPlate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Aktualny przebieg</label>
              <input type="text" value={carMileage} onChange={(e) => setCarMileage(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Kolor nadwozia</label>
              <input type="text" value={carColor} onChange={(e) => setCarColor(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Cena sprzedaży (zł)</label>
              <input type="number" min={0} step="500" value={pricePln} onChange={(e) => setPricePln(parseFloat(e.target.value) || 0)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-bold text-slate-900" />
              <p className="mt-1 text-[11px] text-slate-500">
                Słownie: <strong>{amountToPolishWords(pricePln, "zł")}</strong>
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Sposób zapłaty</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="Przelew bankowy">Przelew bankowy</option>
                <option value="Gotówka przy podpisaniu umowy">Gotówka przy podpisaniu umowy</option>
              </select>
            </div>
          </div>
        </section>
      </div>

      {/* Off-screen A4 Legal Car Sale Contract */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{
            width: "794px",
            minHeight: "1123px",
            backgroundColor: "#FFFFFF",
            color: "#0F172A",
            padding: "44px 52px",
            fontFamily: "sans-serif",
            fontSize: "11.5px",
            lineHeight: 1.55,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ textAlign: "right", fontSize: "11px", color: "#475569" }}>
              {city}, dnia <strong>{date}</strong>
            </div>
            <div style={{ textAlign: "center", fontSize: "18px", fontWeight: 800, marginTop: "14px", marginBottom: "18px", letterSpacing: "0.03em" }}>
              UMOWA KUPNA-SPRZEDAŻY SAMOCHODU
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "18px" }}>
              <div style={{ border: "1px solid #CBD5E1", padding: "12px", borderRadius: "6px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#D97706" }}>SPRZEDAJĄCY</div>
                <div style={{ fontWeight: 700, marginTop: "3px" }}>{sellerName}</div>
                <div>{sellerAddress}</div>
                <div style={{ fontSize: "10.5px", color: "#475569" }}>{sellerId}</div>
              </div>
              <div style={{ border: "1px solid #CBD5E1", padding: "12px", borderRadius: "6px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#D97706" }}>KUPUJĄCY</div>
                <div style={{ fontWeight: 700, marginTop: "3px" }}>{buyerName}</div>
                <div>{buyerAddress}</div>
                <div style={{ fontSize: "10.5px", color: "#475569" }}>{buyerId}</div>
              </div>
            </div>

            <div style={{ marginBottom: "12px" }}>
              <strong>§ 1. Przedmiot umowy</strong>
              <div>
                Przedmiotem umowy jest sprzedaż pojazdu marki i modelu <strong>{carBrandModel}</strong>, rok produkcji <strong>{carYear}</strong>, numer nadwozia (VIN): <strong>{carVin}</strong>, numer rejestracyjny: <strong>{carPlate}</strong>, kolor: <strong>{carColor}</strong>, o aktualnym przebiegu: <strong>{carMileage}</strong>.
              </div>
            </div>

            <div style={{ marginBottom: "12px" }}>
              <strong>§ 2. Oświadczenia Sprzedającego</strong>
              <div>
                Sprzedający oświadcza, że pojazd stanowi jego wyłączną własność, jest wolny od wad prawnych oraz praw osób trzecich, nie toczy się żadne postępowanie, którego przedmiotem jest ten pojazd, ani nie stanowi on przedmiotu zabezpieczenia.
              </div>
            </div>

            <div style={{ marginBottom: "12px" }}>
              <strong>§ 3. Cena i płatność</strong>
              <div>
                Strony ustaliły cenę sprzedaży pojazdu na kwotę <strong>{pricePln.toLocaleString("pl-PL")} zł</strong> (słownie: <strong>{amountToPolishWords(pricePln, "zł")}</strong>). Płatność następuje w formie: <strong>{paymentMethod}</strong>.
              </div>
            </div>

            <div style={{ marginBottom: "12px" }}>
              <strong>§ 4. Wydanie pojazdu i stan techniczny</strong>
              <div>
                Kupujący oświadcza, że stan techniczny pojazdu jest mu znany i nie wnosi do niego zastrzeżeń. Sprzedający przekazuje Kupującemu pojazd wraz z kompletem kluczyków, dowodem rejestracyjnym oraz polisą OC.
              </div>
            </div>

            <div>
              <strong>§ 5. Postanowienia końcowe</strong>
              <div>
                W sprawach nieuregulowanych niniejszą umową mają zastosowanie przepisy Kodeksu Cywilnego. Koszty związane z zawarciem umowy (w tym podatek PCC-3) ponosi Kupujący. Umowę sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron.
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "80px", paddingTop: "48px", textAlign: "center", fontSize: "11px" }}>
            <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px" }}>Podpis Sprzedającego</div>
            <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px" }}>Podpis Kupującego</div>
          </div>
        </div>
      </div>
    </div>
  );
}
