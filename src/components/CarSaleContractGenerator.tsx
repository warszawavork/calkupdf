"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Image as ImageIcon,
  Car,
  PenLine,
  FileCheck2,
  FileText,
  Printer,
  ShieldCheck,
  Save,
  Check,
} from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { amountToPolishWords } from "@/lib/numberToPolishWords";

interface CarSaleContractGeneratorProps {
  onBack: () => void;
}

type FillMode = "blank-buyer" | "full" | "blank-all";

const DOTS = "............................................................";
const DOTS_SHORT = "........................";

export function CarSaleContractGenerator({
  onBack,
}: CarSaleContractGeneratorProps) {
  const [fillMode, setFillMode] = useState<FillMode>("blank-buyer");
  const [city, setCity] = useState("Warszawa");
  const [date, setDate] = useState("2026-12-19");
  const [handoverTime, setHandoverTime] = useState("");
  const [leaveTimeBlank, setLeaveTimeBlank] = useState(true);
  const [leavePriceBlank, setLeavePriceBlank] = useState(false);
  const [hasCoOwner, setHasCoOwner] = useState(false);

  const [sellerName, setSellerName] = useState("Jan Kowalski");
  const [sellerAddress, setSellerAddress] = useState(
    "ul. Przykładowa 10, 00-001 Warszawa"
  );
  const [sellerPesel, setSellerPesel] = useState("85010112345");
  const [sellerIdCard, setSellerIdCard] = useState(
    "ABC 123456 (wyd. Prezydent m.st. Warszawy)"
  );

  const [buyerName, setBuyerName] = useState("Anna Nowak");
  const [buyerAddress, setBuyerAddress] = useState(
    "ul. Słoneczna 5, 30-001 Kraków"
  );
  const [buyerPesel, setBuyerPesel] = useState("90020254321");
  const [buyerIdCard, setBuyerIdCard] = useState(
    "DEF 654321 (wyd. Prezydent Miasta Krakowa)"
  );

  const [carBrandModel, setCarBrandModel] = useState(
    "Toyota Corolla 1.8 Hybrid"
  );
  const [carYear, setCarYear] = useState("2021");
  const [carVin, setCarVin] = useState("SB1K93BE00E123456");
  const [carPlate, setCarPlate] = useState("WX 12345");
  const [carRegDoc, setCarRegDoc] = useState("DR/BAL 1234567");
  const [carMileage, setCarMileage] = useState("68 500 km");
  const [carColor, setCarColor] = useState("Srebrny metalik");
  const [keysCount, setKeysCount] = useState("2");
  const [ocPolicy, setOcPolicy] = useState("PZU / nr polisy ................");
  const [knownDefects, setKnownDefects] = useState(
    "Brak ukrytych wad; drobne ślady normalnego użytkowania."
  );

  const [pricePln, setPricePln] = useState(89000);
  const [paymentMethod, setPaymentMethod] = useState(
    "Gotówka / Przelew bankowy"
  );
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [savedCarNotice, setSavedCarNotice] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDate(new Date().toISOString().slice(0, 10));
    try {
      const saved = localStorage.getItem("calcupdf_my_car_v1");
      if (saved) {
        const p = JSON.parse(saved);
        if (p.city) setCity(p.city);
        if (p.sellerName) setSellerName(p.sellerName);
        if (p.sellerAddress) setSellerAddress(p.sellerAddress);
        if (p.sellerPesel) setSellerPesel(p.sellerPesel);
        if (p.sellerIdCard) setSellerIdCard(p.sellerIdCard);
        if (p.carBrandModel) setCarBrandModel(p.carBrandModel);
        if (p.carYear) setCarYear(p.carYear);
        if (p.carVin) setCarVin(p.carVin);
        if (p.carPlate) setCarPlate(p.carPlate);
        if (p.carRegDoc) setCarRegDoc(p.carRegDoc);
        if (p.carMileage) setCarMileage(p.carMileage);
        if (p.carColor) setCarColor(p.carColor);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const handleSaveMyCar = () => {
    try {
      localStorage.setItem(
        "calcupdf_my_car_v1",
        JSON.stringify({
          city,
          sellerName,
          sellerAddress,
          sellerPesel,
          sellerIdCard,
          carBrandModel,
          carYear,
          carVin,
          carPlate,
          carRegDoc,
          carMileage,
          carColor,
        })
      );
      setSavedCarNotice(true);
      setTimeout(() => setSavedCarNotice(false), 2500);
    } catch {
      /* ignore */
    }
  };

  const isSellerBlank = fillMode === "blank-all";
  const isBuyerBlank = fillMode === "blank-buyer" || fillMode === "blank-all";
  const isCarBlank = fillMode === "blank-all";
  const showPriceBlank = leavePriceBlank || fillMode === "blank-all";
  const showTimeBlank = leaveTimeBlank || fillMode === "blank-all";

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(
        exportRef.current,
        `umowa_auta_${isCarBlank ? "wzor" : carPlate || "pojazd"}`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(
        exportRef.current,
        `umowa_auta_${isCarBlank ? "wzor" : carPlate || "pojazd"}`
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
      {/* Header */}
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
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Generator Umowy Kupna-Sprzedaży Samochodu → PDF
            </h1>
            <p className="text-sm text-slate-500">
              Zgodny z polskim prawem (KC, Wydział Komunikacji, US PCC-3) — z
              trybem <strong>wydruku z pustym miejscem na Kupującego</strong>{" "}
              oraz <strong>godziną wydania auta</strong>.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveMyCar}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            {savedCarNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Zapisano na Starcie!
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-amber-400" />
                Zapisz dane auta
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Drukuj
          </button>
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

      {/* 3 Smart Fill Modes */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setFillMode("blank-buyer")}
          className={`rounded-2xl border p-4 text-left transition-all ${
            fillMode === "blank-buyer"
              ? "border-amber-500 bg-amber-50/70 shadow-sm ring-1 ring-amber-500/30"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <PenLine className="h-4 w-4 text-amber-600" />
            Kupujący wpisze się ręcznie
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            Wpisujesz swoje dane + auto, a dane klienta drukują się jako puste
            linie do wpisania długopisem na miejscu.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFillMode("full")}
          className={`rounded-2xl border p-4 text-left transition-all ${
            fillMode === "full"
              ? "border-slate-900 bg-slate-900 text-white shadow-sm"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            <FileCheck2
              className={`h-4 w-4 ${fillMode === "full" ? "text-amber-400" : "text-slate-700"}`}
            />
            Pełna umowa (obie strony)
          </div>
          <p
            className={`mt-1 text-[11px] ${fillMode === "full" ? "text-slate-300" : "text-slate-600"}`}
          >
            Wpisujesz dane Sprzedającego, Kupującego i pojazdu — gotowy druk
            tylko do podpisu.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFillMode("blank-all")}
          className={`rounded-2xl border p-4 text-left transition-all ${
            fillMode === "blank-all"
              ? "border-slate-900 bg-slate-900 text-white shadow-sm"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            <FileText
              className={`h-4 w-4 ${fillMode === "blank-all" ? "text-amber-400" : "text-slate-700"}`}
            />
            Pusty wzór (In blanco)
          </div>
          <p
            className={`mt-1 text-[11px] ${fillMode === "blank-all" ? "text-slate-300" : "text-slate-600"}`}
          >
            Czysty wzór A4 z samymi wykropkowanymi liniami — do wydruku i
            wypełnienia ręcznie.
          </p>
        </button>
      </div>

      {/* Form Sections */}
      <div className="space-y-5">
        {/* Date, City & Handover Time */}
        <section className="card-3d rounded-2xl border border-white/80 bg-white/95 p-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Miejscowość
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={isCarBlank}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Data zawarcia umowy
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isCarBlank}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600">
                Godzina wydania auta
              </label>
              <label className="inline-flex items-center gap-1 text-[11px] text-amber-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leaveTimeBlank}
                  onChange={(e) => setLeaveTimeBlank(e.target.checked)}
                />
                Wpiszę ręcznie
              </label>
            </div>
            <input
              type="time"
              value={handoverTime}
              onChange={(e) => setHandoverTime(e.target.value)}
              disabled={showTimeBlank}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
        </section>

        {/* Seller & Buyer */}
        <section className="card-3d rounded-2xl border border-white/80 bg-white/95 p-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-600">
                Sprzedający
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasCoOwner}
                  onChange={(e) => setHasCoOwner(e.target.checked)}
                />
                + Pole na współwłaściciela
              </label>
            </div>
            <input
              type="text"
              value={sellerName}
              onChange={(e) => setSellerName(e.target.value)}
              disabled={isSellerBlank}
              placeholder="Imię i nazwisko"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
            <input
              type="text"
              value={sellerAddress}
              onChange={(e) => setSellerAddress(e.target.value)}
              disabled={isSellerBlank}
              placeholder="Adres zamieszkania"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={sellerPesel}
                onChange={(e) => setSellerPesel(e.target.value)}
                disabled={isSellerBlank}
                placeholder="PESEL / NIP"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
              />
              <input
                type="text"
                value={sellerIdCard}
                onChange={(e) => setSellerIdCard(e.target.value)}
                disabled={isSellerBlank}
                placeholder="Dowód + organ wydający"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-600">
                Kupujący
              </span>
              {isBuyerBlank && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                  Puste linie do wpisania ręcznie
                </span>
              )}
            </div>
            {isBuyerBlank ? (
              <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/40 p-4 text-xs text-slate-600 leading-relaxed">
                Na wydruku A4 sekcja <strong>Kupujący</strong> będzie miała
                czyste, wykropkowane linie na: <em>Imię i nazwisko, Adres,
                PESEL/NIP, Serię i nr dowodu + organ wydający</em> — idealne do
                wypełnienia długopisem w momencie sprzedaży auta.
              </div>
            ) : (
              <>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Imię i nazwisko"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  placeholder="Adres zamieszkania"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={buyerPesel}
                    onChange={(e) => setBuyerPesel(e.target.value)}
                    placeholder="PESEL / NIP"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                  <input
                    type="text"
                    value={buyerIdCard}
                    onChange={(e) => setBuyerIdCard(e.target.value)}
                    placeholder="Dowód + organ wydający"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Vehicle & Price */}
        <section className="card-3d rounded-2xl border border-white/80 bg-white/95 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-700">
            <Car className="h-4 w-4 text-amber-600" />
            Dane pojazdu, dokumenty i cena sprzedaży
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Marka i model
              </label>
              <input
                type="text"
                value={carBrandModel}
                onChange={(e) => setCarBrandModel(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Rok produkcji
              </label>
              <input
                type="text"
                value={carYear}
                onChange={(e) => setCarYear(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Numer nadwozia (VIN)
              </label>
              <input
                type="text"
                value={carVin}
                onChange={(e) => setCarVin(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Numer rejestracyjny
              </label>
              <input
                type="text"
                value={carPlate}
                onChange={(e) => setCarPlate(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nr dowodu rejestracyjnego
              </label>
              <input
                type="text"
                value={carRegDoc}
                onChange={(e) => setCarRegDoc(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Aktualny przebieg
              </label>
              <input
                type="text"
                value={carMileage}
                onChange={(e) => setCarMileage(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Kolor nadwozia
              </label>
              <input
                type="text"
                value={carColor}
                onChange={(e) => setCarColor(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Liczba kluczyków
              </label>
              <input
                type="text"
                value={keysCount}
                onChange={(e) => setKeysCount(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Polisa OC (ubezpieczyciel / nr)
              </label>
              <input
                type="text"
                value={ocPolicy}
                onChange={(e) => setOcPolicy(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Znane usterki / uwagi do stanu technicznego (chroni przed sporami o rękojmię)
            </label>
            <input
              type="text"
              value={knownDefects}
              onChange={(e) => setKnownDefects(e.target.value)}
              disabled={isCarBlank}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">
                  Cena sprzedaży (zł)
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] text-amber-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leavePriceBlank}
                    onChange={(e) => setLeavePriceBlank(e.target.checked)}
                  />
                  Zostaw puste (po negocjacjach)
                </label>
              </div>
              <input
                type="number"
                min={0}
                step="500"
                value={pricePln}
                disabled={showPriceBlank}
                onChange={(e) => setPricePln(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-bold text-slate-900 disabled:bg-slate-50"
              />
              {!showPriceBlank && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Słownie:{" "}
                  <strong>{amountToPolishWords(pricePln, "zł")}</strong>
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Sposób zapłaty
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Gotówka / Przelew bankowy">
                  Gotówka / Przelew bankowy (do zakreślenia)
                </option>
                <option value="Przelew bankowy">Przelew bankowy</option>
                <option value="Gotówka przy podpisaniu umowy">
                  Gotówka przy podpisaniu umowy
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* Quick Legal Reminder Strip */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 text-xs text-slate-700">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="leading-relaxed">
            <strong>Ważne po podpisaniu:</strong> Wydrukuj{" "}
            <strong>2 jednobrzmiące egzemplarze</strong>. Sprzedający ma{" "}
            <strong>30 dni</strong> na zgłoszenie zbycia (mObywatel / gov.pl) i{" "}
            <strong>14 dni</strong> na powiadomienie ubezpieczyciela OC. Kupujący
            ma <strong>14 dni</strong> na podatek PCC-3 (2%) oraz{" "}
            <strong>30 dni</strong> na przerejestrowanie pojazdu.
          </p>
        </div>
      </div>

      {/* Off-screen A4 Legal Car Sale Contract (Standard Otomoto / Rankomat / KC) */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <div
          ref={exportRef}
          style={{
            width: "794px",
            minHeight: "1123px",
            backgroundColor: "#FFFFFF",
            color: "#0F172A",
            padding: "38px 48px",
            fontFamily: "sans-serif",
            fontSize: "10.8px",
            lineHeight: 1.48,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "10.5px",
                color: "#334155",
              }}
            >
              <span>
                Miejscowość:{" "}
                <strong>{isCarBlank ? DOTS_SHORT : city}</strong>
              </span>
              <span>
                Data: <strong>{isCarBlank ? "....-....-20...." : date}</strong>{" "}
                · Godzina wydania pojazdu:{" "}
                <strong>
                  {showTimeBlank ? "...... : ......" : handoverTime || "...... : ......"}
                </strong>
              </span>
            </div>

            <div
              style={{
                textAlign: "center",
                fontSize: "17px",
                fontWeight: 800,
                marginTop: "14px",
                marginBottom: "14px",
                letterSpacing: "0.03em",
              }}
            >
              UMOWA KUPNA-SPRZEDAŻY SAMOCHODU
            </div>

            {/* Seller & Buyer Boxes */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "14px",
                marginBottom: "14px",
              }}
            >
              <div
                style={{
                  border: "1px solid #CBD5E1",
                  padding: "10px 12px",
                  borderRadius: "6px",
                }}
              >
                <div
                  style={{
                    fontSize: "9.5px",
                    fontWeight: 800,
                    color: "#B45309",
                    marginBottom: "4px",
                  }}
                >
                  SPRZEDAJĄCY
                </div>
                <div>
                  Imię i nazwisko:{" "}
                  <strong>{isSellerBlank ? DOTS_SHORT : sellerName}</strong>
                </div>
                <div>
                  Adres:{" "}
                  <strong>{isSellerBlank ? DOTS_SHORT : sellerAddress}</strong>
                </div>
                <div>
                  PESEL / NIP:{" "}
                  <strong>{isSellerBlank ? DOTS_SHORT : sellerPesel}</strong>
                </div>
                <div>
                  Dowód osobisty:{" "}
                  <strong>{isSellerBlank ? DOTS_SHORT : sellerIdCard}</strong>
                </div>
                {hasCoOwner && (
                  <div
                    style={{
                      marginTop: "6px",
                      paddingTop: "5px",
                      borderTop: "1px dashed #CBD5E1",
                      fontSize: "9.5px",
                    }}
                  >
                    Współwłaściciel (imię, PESEL, dowód): {DOTS}
                  </div>
                )}
              </div>

              <div
                style={{
                  border: "1px solid #CBD5E1",
                  padding: "10px 12px",
                  borderRadius: "6px",
                }}
              >
                <div
                  style={{
                    fontSize: "9.5px",
                    fontWeight: 800,
                    color: "#B45309",
                    marginBottom: "4px",
                  }}
                >
                  KUPUJĄCY
                </div>
                <div>
                  Imię i nazwisko:{" "}
                  <strong>{isBuyerBlank ? DOTS_SHORT : buyerName}</strong>
                </div>
                <div>
                  Adres:{" "}
                  <strong>{isBuyerBlank ? DOTS_SHORT : buyerAddress}</strong>
                </div>
                <div>
                  PESEL / NIP:{" "}
                  <strong>{isBuyerBlank ? DOTS_SHORT : buyerPesel}</strong>
                </div>
                <div>
                  Dowód osobisty:{" "}
                  <strong>{isBuyerBlank ? DOTS_SHORT : buyerIdCard}</strong>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <strong>§ 1. Przedmiot umowy</strong>
              <div>
                Przedmiotem niniejszej umowy jest przeniesienie własności
                pojazdu marki i modelu:{" "}
                <strong>{isCarBlank ? DOTS_SHORT : carBrandModel}</strong>, rok
                produkcji: <strong>{isCarBlank ? ".........." : carYear}</strong>
                , numer nadwozia (VIN):{" "}
                <strong>{isCarBlank ? DOTS_SHORT : carVin}</strong>, numer
                rejestracyjny:{" "}
                <strong>{isCarBlank ? "................" : carPlate}</strong>,
                nr dowodu rejestracyjnego:{" "}
                <strong>{isCarBlank ? "................" : carRegDoc}</strong>,
                kolor: <strong>{isCarBlank ? "................" : carColor}</strong>
                , aktualny przebieg:{" "}
                <strong>{isCarBlank ? "................ km" : carMileage}</strong>.
              </div>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <strong>§ 2. Oświadczenia Sprzedającego</strong>
              <div>
                Sprzedający oświadcza, że pojazd będący przedmiotem umowy
                stanowi jego wyłączną własność (lub współwłasność osób
                wymienionych powyżej), jest wolny od wad prawnych oraz praw osób
                trzecich, nie toczy się żadne postępowanie, którego przedmiotem
                jest ten pojazd, ani nie stanowi on przedmiotu zabezpieczenia.
              </div>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <strong>§ 3. Cena i sposób zapłaty</strong>
              <div>
                Strony ustaliły cenę sprzedaży pojazdu na kwotę:{" "}
                <strong>
                  {showPriceBlank
                    ? ".......................... zł"
                    : `${pricePln.toLocaleString("pl-PL")} zł`}
                </strong>{" "}
                (słownie:{" "}
                <strong>
                  {showPriceBlank
                    ? DOTS
                    : amountToPolishWords(pricePln, "zł")}
                </strong>
                ). Forma zapłaty: <strong>{paymentMethod}</strong>. Sprzedający
                kwituje odbiór ceny (przy płatności gotówką) z chwilą podpisania
                umowy.
              </div>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <strong>§ 4. Stan techniczny i wydanie pojazdu</strong>
              <div>
                1. Kupujący oświadcza, że zapoznał się ze stanem technicznym
                pojazdu. Znane usterki / uwagi:{" "}
                <strong>{isCarBlank ? DOTS : knownDefects}</strong>
                <br />
                2. Wydanie pojazdu następuje w dniu i o godzinie wskazanych w
                nagłówku umowy. Sprzedający przekazuje Kupującemu: kluczyki (szt.{" "}
                <strong>{isCarBlank ? "...." : keysCount}</strong>), dowód
                rejestracyjny oraz polisę OC (
                <strong>{isCarBlank ? DOTS_SHORT : ocPolicy}</strong>).
              </div>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <strong>§ 5. Koszty i podatki</strong>
              <div>
                Wszelkie koszty związane z zawarciem niniejszej umowy, w tym
                podatek od czynności cywilnoprawnych (PCC-3), obciążają
                Kupującego.
              </div>
            </div>

            <div>
              <strong>§ 6. Postanowienia końcowe</strong>
              <div>
                W sprawach nieuregulowanych niniejszą umową mają zastosowanie
                przepisy Kodeksu Cywilnego (art. 535 i nast.). Umowę sporządzono
                w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze
                stron.
              </div>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "80px",
              paddingTop: "42px",
              textAlign: "center",
              fontSize: "10.5px",
            }}
          >
            <div style={{ borderTop: "1px solid #64748B", paddingTop: "6px" }}>
              Czytelny podpis Sprzedającego{hasCoOwner ? " (i Współwłaściciela)" : ""}
            </div>
            <div style={{ borderTop: "1px solid #64748B", paddingTop: "6px" }}>
              Czytelny podpis Kupującego
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
