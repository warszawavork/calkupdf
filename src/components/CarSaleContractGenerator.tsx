"use client";

import React, { useEffect, useRef, useState } from "react";
import { DEMO_PERSON_BUYER, DEMO_PERSON_SELLER } from "@/lib/demoData";
import { getWarsawTodayIso } from "@/lib/warsawDate";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Image as ImageIcon,
  Car,
  PenLine,
  FileCheck2,
  FileText,
  Globe,
  Layers,
  Printer,
  ShieldCheck,
  Save,
  Check,
  Edit3,
  Eye,
} from "lucide-react";
import { MobileA4PreviewSheet } from "@/components/MobileA4PreviewSheet";
import { SaveToast } from "@/components/SaveToast";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import {
  exportElementToJpg,
  exportElementToPdf,
  exportElementsToMultiPagePdf,
} from "@/lib/exportDocument";
import { isQuotaExceededError } from "@/lib/localStorageHealth";
import { amountToPolishWords } from "@/lib/numberToPolishWords";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";
import {
  validatePolishNipOrPesel,
  validateVin,
} from "@/lib/vehicleValidators";

interface CarSaleContractGeneratorProps {
  onBack: () => void;
}

type FillMode = "blank-buyer" | "full" | "blank-all";
type ContractLang = "pl" | "pl-de" | "pl-en";
type ActiveDocTab = "contract" | "notice";

const DOTS = "............................................................";
const DOTS_SHORT = "........................";

export function CarSaleContractGenerator({
  onBack,
}: CarSaleContractGeneratorProps) {
  const [fillMode, setFillMode] = useState<FillMode>("blank-buyer");
  const [contractLang, setContractLang] = useState<ContractLang>("pl");
  const [activeDocTab, setActiveDocTab] = useState<ActiveDocTab>("contract");
  const [city, setCity] = useState("Warszawa");
  const [date, setDate] = useState(() => getWarsawTodayIso());
  const [handoverTime, setHandoverTime] = useState("");
  const [leaveTimeBlank, setLeaveTimeBlank] = useState(true);
  const [leavePriceBlank, setLeavePriceBlank] = useState(false);
  const [hasCoOwner, setHasCoOwner] = useState(false);

  const [sellerName, setSellerName] = useState<string>(DEMO_PERSON_SELLER.fullName);
  const [sellerAddress, setSellerAddress] = useState<string>(DEMO_PERSON_SELLER.address);
  const [sellerPesel, setSellerPesel] = useState<string>(DEMO_PERSON_SELLER.peselSyntheticInvalid);
  const [sellerIdCard, setSellerIdCard] = useState<string>(DEMO_PERSON_SELLER.idCardPlaceholder);

  const [buyerName, setBuyerName] = useState<string>(DEMO_PERSON_BUYER.fullName);
  const [buyerAddress, setBuyerAddress] = useState<string>(DEMO_PERSON_BUYER.address);
  const [buyerPesel, setBuyerPesel] = useState<string>(DEMO_PERSON_BUYER.peselSyntheticInvalid);
  const [buyerIdCard, setBuyerIdCard] = useState<string>(DEMO_PERSON_BUYER.idCardPlaceholder);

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
  const router = useRouter();
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | "bundle" | null>(null);
  const [savedCarNotice, setSavedCarNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedSig, setLastSavedSig] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  const currentCarSig = JSON.stringify({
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
  });
  const isDirty = lastSavedSig !== null && currentCarSig !== lastSavedSig;
  useUnsavedGuard(isDirty);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDate(getWarsawTodayIso());
      let loadedSig = currentCarSig;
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
          loadedSig = JSON.stringify({
            city: p.city ?? city,
            sellerName: p.sellerName ?? sellerName,
            sellerAddress: p.sellerAddress ?? sellerAddress,
            sellerPesel: p.sellerPesel ?? sellerPesel,
            sellerIdCard: p.sellerIdCard ?? sellerIdCard,
            carBrandModel: p.carBrandModel ?? carBrandModel,
            carYear: p.carYear ?? carYear,
            carVin: p.carVin ?? carVin,
            carPlate: p.carPlate ?? carPlate,
            carRegDoc: p.carRegDoc ?? carRegDoc,
            carMileage: p.carMileage ?? carMileage,
            carColor: p.carColor ?? carColor,
          });
        }
      } catch {
        /* ignore */
      }
      setLastSavedSig(loadedSig);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveMyCar = () => {
    try {
      localStorage.setItem("calcupdf_my_car_v1", currentCarSig);
      setSaveError(null);
      setLastSavedSig(currentCarSig);
      setSavedCarNotice(true);
      setTimeout(() => setSavedCarNotice(false), 3800);
    } catch (err) {
      setSaveError(
        isQuotaExceededError(err)
          ? "Brak miejsca w przeglądarce — wyczyść stare szkice w Moim Biurku → Dostosuj."
          : "Nie udało się zapisać danych pojazdu w przeglądarce."
      );
    }
  };

  const isSellerBlank = fillMode === "blank-all";
  const isBuyerBlank = fillMode === "blank-buyer" || fillMode === "blank-all";
  const isCarBlank = fillMode === "blank-all";
  const showPriceBlank = leavePriceBlank || fillMode === "blank-all";
  const showTimeBlank = leaveTimeBlank || fillMode === "blank-all";
  const sellerIdStatus =
    !isSellerBlank && sellerPesel.trim()
      ? validatePolishNipOrPesel(sellerPesel)
      : null;
  const buyerIdStatus =
    !isBuyerBlank && buyerPesel.trim()
      ? validatePolishNipOrPesel(buyerPesel)
      : null;
  const vinStatus =
    !isCarBlank && carVin.trim() ? validateVin(carVin) : null;

  const persistCarDraftSilent = () => {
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
    } catch {
      /* ignore */
    }
  };

  const handleExportPDF = async () => {
    const targetNode = activeDocTab === "notice" ? noticeRef.current : exportRef.current;
    if (!targetNode) return;
    persistCarDraftSilent();
    setExporting("pdf");
    try {
      await exportElementToPdf(
        targetNode,
        activeDocTab === "notice"
          ? `zgloszenie_zbycia_${isCarBlank ? "wzor" : carPlate || "pojazd"}`
          : `umowa_auta_${isCarBlank ? "wzor" : carPlate || "pojazd"}`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    const targetNode = activeDocTab === "notice" ? noticeRef.current : exportRef.current;
    if (!targetNode) return;
    persistCarDraftSilent();
    setExporting("jpg");
    try {
      await exportElementToJpg(
        targetNode,
        activeDocTab === "notice"
          ? `zgloszenie_zbycia_${isCarBlank ? "wzor" : carPlate || "pojazd"}`
          : `umowa_auta_${isCarBlank ? "wzor" : carPlate || "pojazd"}`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportBundlePDF = async () => {
    if (!exportRef.current || !noticeRef.current) return;
    persistCarDraftSilent();
    setExporting("bundle");
    try {
      await exportElementsToMultiPagePdf(
        [exportRef.current, noticeRef.current],
        `umowa_i_zgloszenie_${isCarBlank ? "wzor" : carPlate || "pojazd"}`
      );
    } finally {
      setExporting(null);
    }
  };

  useGeneratorShortcuts({
    onSave: handleSaveMyCar,
    onPrint: () => void handleExportPDF(),
  });

  const numericPricePln = Math.max(0, Number(pricePln) || 0);
  // Dz.U. 2026 poz. 1354: from 2026-11-03 PCC-3 exemption threshold (art. 9 pkt 6) rose from 1 000 zł to 3 000 zł.
  const pccExemptThresholdPln = date >= "2026-11-03" ? 3000 : 1000;
  const pccTaxPln = numericPricePln > pccExemptThresholdPln ? Math.round(numericPricePln * 0.02) : 0;
  const addDaysLabel = (baseIso: string, days: number) => {
    const d = new Date(`${baseIso}T12:00:00Z`);
    if (Number.isNaN(d.getTime())) return "—";
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const pccDeadline = addDaysLabel(date, 14);
  const regDeadline = addDaysLabel(date, 30);

  const bi = (pl: string, de: string, en: string) => {
    if (contractLang === "pl-de") return `${pl} / ${de}`;
    if (contractLang === "pl-en") return `${pl} / ${en}`;
    return pl;
  };

  const renderContractSheet = (refProp?: React.Ref<HTMLDivElement>) => (
    <div
      ref={refProp}
      style={{
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        fontFamily:
          'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: contractLang === "pl" ? "10.4px" : "9.5px",
        lineHeight: contractLang === "pl" ? 1.44 : 1.35,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
      }}
    >
      {/* Top Accent Bar */}
      <div style={{ display: "flex", height: "5px", width: "100%" }}>
        <div style={{ flex: 3, backgroundColor: "#0F172A" }} />
        <div style={{ flex: 1, backgroundColor: "#D97706" }} />
      </div>

      <div style={{ padding: "26px 44px 16px 44px", flex: 1 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "9.8px",
            color: "#334155",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <span>
            {bi("Miejscowość", "Ort", "Place")}: <strong style={{ color: "#0F172A" }}>{isCarBlank ? DOTS_SHORT : city}</strong>
          </span>
          <span>
            {bi("Data", "Datum", "Date")}: <strong style={{ color: "#0F172A" }}>{isCarBlank ? "....-....-20...." : date}</strong> ·{" "}
            {bi("Godzina wydania", "Übergabezeit", "Handover time")}:{" "}
            <strong style={{ color: "#0F172A" }}>
              {showTimeBlank
                ? "...... : ......"
                : handoverTime || "...... : ......"}
            </strong>
          </span>
        </div>

        <div
          style={{
            textAlign: "center",
            fontSize: contractLang === "pl" ? "16.5px" : "14px",
            fontWeight: 900,
            marginTop: "10px",
            marginBottom: "12px",
            paddingBottom: "8px",
            borderBottom: "2px solid #0F172A",
            letterSpacing: "0.02em",
          }}
        >
          {bi(
            "UMOWA KUPNA-SPRZEDAŻY SAMOCHODU",
            "KAUFVERTRAG FÜR EIN KRAFTFAHRZEUG",
            "VEHICLE SALE AGREEMENT"
          )}
        </div>

        {/* Seller & Buyer Left-Accented Boxes */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "12px",
            marginBottom: "11px",
          }}
        >
          <div
            style={{
              border: "1px solid #CBD5E1",
              borderLeft: "3px solid #D97706",
              padding: "8px 11px",
              borderRadius: "5px",
              backgroundColor: "#FFFDF9",
            }}
          >
            <div
              style={{
                fontSize: "8.5px",
                fontWeight: 800,
                color: "#B45309",
                letterSpacing: "0.05em",
                marginBottom: "3px",
              }}
            >
              {bi("SPRZEDAJĄCY", "VERKÄUFER", "SELLER")}
            </div>
            <div>
              {bi("Imię i nazwisko", "Name", "Full name")}:{" "}
              <strong>{isSellerBlank ? DOTS_SHORT : sellerName}</strong>
            </div>
            <div>
              {bi("Adres", "Anschrift", "Address")}:{" "}
              <strong>{isSellerBlank ? DOTS_SHORT : sellerAddress}</strong>
            </div>
            <div style={{ fontVariantNumeric: "tabular-nums" }}>
              PESEL / NIP:{" "}
              <strong>{isSellerBlank ? DOTS_SHORT : sellerPesel}</strong>
            </div>
            <div>
              {bi("Dowód osobisty", "Ausweis-Nr.", "ID / Passport")}:{" "}
              <strong>{isSellerBlank ? DOTS_SHORT : sellerIdCard}</strong>
            </div>
            {hasCoOwner && (
              <div
                style={{
                  marginTop: "4px",
                  paddingTop: "4px",
                  borderTop: "1px dashed #CBD5E1",
                  fontSize: "8.8px",
                }}
              >
                {bi("Współwłaściciel", "Miteigentümer", "Co-owner")}: {DOTS}
              </div>
            )}
          </div>

          <div
            style={{
              border: "1px solid #CBD5E1",
              borderLeft: "3px solid #0F172A",
              padding: "8px 11px",
              borderRadius: "5px",
              backgroundColor: "#F8FAFC",
            }}
          >
            <div
              style={{
                fontSize: "8.5px",
                fontWeight: 800,
                color: "#0F172A",
                letterSpacing: "0.05em",
                marginBottom: "3px",
              }}
            >
              {bi("KUPUJĄCY", "KÄUFER", "BUYER")}
            </div>
            <div>
              {bi("Imię i nazwisko", "Name", "Full name")}:{" "}
              <strong>{isBuyerBlank ? DOTS_SHORT : buyerName}</strong>
            </div>
            <div>
              {bi("Adres", "Anschrift", "Address")}:{" "}
              <strong>{isBuyerBlank ? DOTS_SHORT : buyerAddress}</strong>
            </div>
            <div style={{ fontVariantNumeric: "tabular-nums" }}>
              PESEL / NIP:{" "}
              <strong>{isBuyerBlank ? DOTS_SHORT : buyerPesel}</strong>
            </div>
            <div>
              {bi("Dowód osobisty", "Ausweis-Nr.", "ID / Passport")}:{" "}
              <strong>{isBuyerBlank ? DOTS_SHORT : buyerIdCard}</strong>
            </div>
          </div>
        </div>

        {/* § 1 Structured Vehicle Specification Grid */}
        <div style={{ marginBottom: "9px" }}>
          <strong style={{ display: "block", marginBottom: "4px" }}>
            {bi("§ 1. Przedmiot umowy", "§ 1. Vertragsgegenstand", "§ 1. Subject of Agreement")}
          </strong>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              border: "1px solid #CBD5E1",
              fontSize: contractLang === "pl" ? "9.8px" : "9px",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <tbody>
              <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td style={{ padding: "4px 8px", backgroundColor: "#F8FAFC", color: "#475569", width: "22%", fontWeight: 600 }}>
                  {bi("Marka i model", "Marke / Modell", "Make & model")}:
                </td>
                <td style={{ padding: "4px 8px", fontWeight: 700, width: "33%" }}>
                  {isCarBlank ? DOTS_SHORT : carBrandModel}
                </td>
                <td style={{ padding: "4px 8px", backgroundColor: "#F8FAFC", color: "#475569", width: "20%", fontWeight: 600 }}>
                  {bi("Rok produkcji", "Baujahr", "Year")}:
                </td>
                <td style={{ padding: "4px 8px", fontWeight: 700 }}>
                  {isCarBlank ? ".........." : carYear}
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                <td style={{ padding: "4px 8px", backgroundColor: "#F8FAFC", color: "#475569", fontWeight: 600 }}>
                  Nr nadwozia (VIN):
                </td>
                <td style={{ padding: "4px 8px", fontWeight: 800, fontFamily: "monospace" }}>
                  {isCarBlank ? DOTS_SHORT : carVin}
                </td>
                <td style={{ padding: "4px 8px", backgroundColor: "#F8FAFC", color: "#475569", fontWeight: 600 }}>
                  {bi("Nr rejestracyjny", "Kennzeichen", "Reg. plate")}:
                </td>
                <td style={{ padding: "4px 8px", fontWeight: 800, fontFamily: "monospace" }}>
                  {isCarBlank ? "................" : carPlate}
                </td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", backgroundColor: "#F8FAFC", color: "#475569", fontWeight: 600 }}>
                  {bi("Dowód rej. / Kolor", "Brief / Farbe", "Reg. doc / Color")}:
                </td>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>
                  {isCarBlank ? "................" : `${carRegDoc} · ${carColor}`}
                </td>
                <td style={{ padding: "4px 8px", backgroundColor: "#F8FAFC", color: "#475569", fontWeight: 600 }}>
                  {bi("Przebieg (drogomierz)", "km-Stand", "Odometer")}:
                </td>
                <td style={{ padding: "4px 8px", fontWeight: 800 }}>
                  {isCarBlank ? "................ km" : carMileage}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style={{ marginBottom: "8px" }}>
          <strong>{bi("§ 2. Oświadczenia Sprzedającego", "§ 2. Erklärungen des Verkäufers", "§ 2. Seller's Representations")}</strong>
          <div>
            Sprzedający oświadcza, że pojazd stanowi jego wyłączną własność (lub współwłasność osób wymienionych powyżej), jest wolny od wad prawnych, zastawu rejestrowego, przewłaszczenia na zabezpieczenie oraz praw osób trzecich, nie toczy się wobec niego żadne postępowanie egzekucyjne, a wskazanie drogomierza odzwierciedla rzeczywisty stan znany Sprzedającemu (art. 306a KK).
          </div>
          {contractLang !== "pl" && (
            <div style={{ color: "#475569", fontStyle: "italic", marginTop: "2px" }}>
              {contractLang === "pl-de"
                ? "Der Verkäufer versichert, dass das Fahrzeug sein alleiniges Eigentum ist, frei von Rechten Dritter, Pfandrechten sowie Belastungen ist und der Kilometerstand nach bestem Wissen korrekt ist."
                : "The Seller represents that the vehicle is their sole property, free of legal defects, liens, and third-party claims, and that the odometer reading is accurate to the best of Seller's knowledge."}
            </div>
          )}
        </div>

        <div style={{ marginBottom: "8px" }}>
          <strong>{bi("§ 3. Cena i sposób zapłaty", "§ 3. Kaufpreis und Zahlung", "§ 3. Purchase Price and Payment")}</strong>
          <div>
            Strony ustaliły cenę sprzedaży pojazdu na kwotę:{" "}
            <strong style={{ fontVariantNumeric: "tabular-nums" }}>
              {showPriceBlank
                ? ".......................... zł"
                : `${pricePln.toLocaleString("pl-PL")} zł`}
            </strong>{" "}
            (słownie:{" "}
            <strong>
              {showPriceBlank ? DOTS : amountToPolishWords(pricePln, "zł")}
            </strong>
            ). Forma zapłaty: <strong>{paymentMethod}</strong>.{" "}
            {paymentMethod === "Przelew bankowy"
              ? "Kupujący zobowiązuje się do uiszczenia ceny przelewem bankowym; potwierdzenie przelewu stanowi dowód zapłaty."
              : "W przypadku płatności gotówką Sprzedający kwituje odbiór ceny z chwilą podpisania umowy (przy przelewie dowodem zapłaty jest potwierdzenie przelewu)."}
          </div>
          {contractLang !== "pl" && (
            <div style={{ color: "#475569", fontStyle: "italic", marginTop: "2px" }}>
              {contractLang === "pl-de"
                ? `Vereinbarter Kaufpreis: ${showPriceBlank ? ".............. PLN" : `${pricePln.toLocaleString("pl-PL")} PLN`}. Zahlungsart: ${paymentMethod}.`
                : `Agreed purchase price: ${showPriceBlank ? ".............. PLN" : `${pricePln.toLocaleString("pl-PL")} PLN`}. Payment method: ${paymentMethod}.`}
            </div>
          )}
        </div>

        <div style={{ marginBottom: "8px" }}>
          <strong>{bi("§ 4. Stan techniczny, wydanie i polisa OC", "§ 4. Zustand, Übergabe & Haftpflicht", "§ 4. Condition, Handover & Insurance")}</strong>
          <div>
            1. Kupujący oświadcza, że zapoznał się ze stanem technicznym pojazdu. Znane usterki / uwagi:{" "}
            <strong>{isCarBlank ? DOTS : knownDefects}</strong>
            <br />
            2. Wydanie pojazdu następuje w dniu i o godzinie wskazanych w nagłówku umowy. Sprzedający przekazuje Kupującemu: kluczyki (szt.{" "}
            <strong>{isCarBlank ? "...." : keysCount}</strong>), dowód rejestracyjny oraz polisę OC (
            <strong>{isCarBlank ? DOTS_SHORT : ocPolicy}</strong>). Zgodnie z art. 31 ustawy o ubezpieczeniach obowiązkowych prawa i obowiązki z polisy OC przechodzą na Kupującego z chwilą zawarcia umowy.
          </div>
          {contractLang !== "pl" && (
            <div style={{ color: "#475569", fontStyle: "italic", marginTop: "2px" }}>
              {contractLang === "pl-de"
                ? `Der Käufer hat das Fahrzeug besichtigt. Übergeben wurden: ${isCarBlank ? "..." : keysCount} Schlüssel, Zulassungsbescheinigung und Haftpflicht-Versicherungsschein (Übergang gem. Art. 31 poln. PflichtVG).`
                : `The Buyer has inspected the vehicle. Handed over: ${isCarBlank ? "..." : keysCount} keys, registration certificate, and third-party liability policy (transferred under Art. 31 Compulsory Insurance Act).`}
            </div>
          )}
        </div>

        <div style={{ marginBottom: "8px" }}>
          <strong>{bi("§ 5. Koszty, podatki i obowiązki urzędowe", "§ 5. Kosten und Steuern", "§ 5. Costs, Taxes & Registration")}</strong>
          <div>
            Koszty zawarcia umowy, w tym podatek PCC-3 (2% — termin 14 dni, gdy brak faktury VAT i wartość rynkowa przekracza {pccExemptThresholdPln.toLocaleString("pl-PL")} zł), obciążają Kupującego. Kupujący zobowiązany jest do złożenia wniosku o rejestrację pojazdu w terminie 30 dni (art. 73aa PoRD), a Sprzedający do zgłoszenia zbycia w ciągu 30 dni (gov.pl / mObywatel) i powiadomienia ubezpieczyciela OC w ciągu 14 dni.
            {contractLang === "pl-de" && (
              <div style={{ marginTop: "2px", color: "#475569" }}>
                Alle Vertragskosten einschl. Zivilrechtsverkehrssteuer (PCC-3 in Polen: 2%, Frist 14 Tage, bei Marktwert &gt; {pccExemptThresholdPln.toLocaleString("pl-PL")} PLN ohne MwSt.) trägt der Käufer. Zulassungsfrist: 30 Tage (Art. 73aa PoRD).
              </div>
            )}
            {contractLang === "pl-en" && (
              <div style={{ marginTop: "2px", color: "#475569" }}>
                All costs including civil law transaction tax (PCC-3 in Poland: 2% within 14 days if not VAT-taxed and market value exceeds {pccExemptThresholdPln.toLocaleString("pl-PL")} PLN) are borne by the Buyer. Registration deadline: 30 days (Art. 73aa PoRD).
              </div>
            )}
          </div>
        </div>

        <div>
          <strong>{bi("§ 6. Postanowienia końcowe", "§ 6. Schlussbestimmungen", "§ 6. Final Provisions")}</strong>
          <div>
            W sprawach nieuregulowanych niniejszą umową mają zastosowanie przepisy Kodeksu cywilnego (art. 535–556 i nast.). Umowę sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron.
            {contractLang === "pl-de" && (
              <div style={{ marginTop: "2px", color: "#475569" }}>
                In nicht geregelten Angelegenheiten gelten die Vorschriften des polnischen Zivilgesetzbuches (KC). Dieser Vertrag wurde in zwei gleichlautenden Ausfertigungen erstellt, je eine für jede Partei.
              </div>
            )}
            {contractLang === "pl-en" && (
              <div style={{ marginTop: "2px", color: "#475569" }}>
                Matters not regulated herein are governed by the Polish Civil Code (Art. 535 et seq.). Executed in two identical copies, one for each party.
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ padding: "0 44px 26px 44px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "72px",
            paddingTop: "28px",
            textAlign: "center",
            fontSize: "9.8px",
          }}
        >
          <div style={{ borderTop: "1px solid #64748B", paddingTop: "6px", fontWeight: 600 }}>
            {bi(
              `Czytelny podpis Sprzedającego${hasCoOwner ? " (i Współwłaściciela)" : ""}`,
              "Unterschrift Verkäufer",
              "Seller's signature"
            )}
          </div>
          <div style={{ borderTop: "1px solid #64748B", paddingTop: "6px", fontWeight: 600 }}>
            {bi("Czytelny podpis Kupującego", "Unterschrift Käufer", "Buyer's signature")}
          </div>
        </div>
      </div>
    </div>
  );

  const renderNoticeSheet = (refProp?: React.Ref<HTMLDivElement>) => (
    <div
      ref={refProp}
      style={{
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        padding: "46px 52px",
        fontFamily:
          'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: "11.5px",
        lineHeight: 1.58,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
      }}
    >
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#475569", marginBottom: "24px" }}>
          <div>
            <strong>{isSellerBlank ? DOTS_SHORT : sellerName}</strong>
            <div>{isSellerBlank ? DOTS_SHORT : sellerAddress}</div>
            <div>PESEL / NIP: {isSellerBlank ? DOTS_SHORT : sellerPesel}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div>{isCarBlank ? DOTS_SHORT : city}, dnia <strong>{isCarBlank ? "....-....-20...." : date}</strong></div>
          </div>
        </div>

        <div style={{ textAlign: "right", marginBottom: "28px", fontSize: "11px" }}>
          <div style={{ fontWeight: 700 }}>Do: Wydział Komunikacji (Starostwo / Urząd Miasta)</div>
          <div style={{ color: "#475569" }}>oraz / lub Towarzystwo Ubezpieczeń (OC): <strong>{isCarBlank ? DOTS_SHORT : ocPolicy}</strong></div>
        </div>

        <div style={{ textAlign: "center", fontSize: "16px", fontWeight: 800, marginBottom: "22px", letterSpacing: "0.02em" }}>
          ZAWIADOMIENIE O ZBYCIU POJAZDU
          <div style={{ fontSize: "11px", fontWeight: 600, color: "#B45309", marginTop: "4px" }}>
            (art. 78 ust. 2 pkt 1 Prawo o ruchu drogowym oraz art. 32 ustawy o ubezpieczeniach obowiązkowych)
          </div>
        </div>

        <p style={{ marginBottom: "16px", textAlign: "justify" }}>
          Niniejszym zawiadamiam, że w dniu <strong>{isCarBlank ? "....-....-20...." : date}</strong> na podstawie umowy kupna-sprzedaży dokonałem/am zbycia (sprzedaży) pojazdu o poniższych danych identyfikacyjnych:
        </p>

        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "18px", fontSize: "11px" }}>
          <tbody>
            <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
              <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", width: "38%", fontWeight: 600, color: "#475569" }}>Marka i model pojazdu:</td>
              <td style={{ padding: "7px 10px", fontWeight: 700 }}>{isCarBlank ? DOTS_SHORT : carBrandModel} ({isCarBlank ? "...." : carYear})</td>
            </tr>
            <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
              <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 600, color: "#475569" }}>Numer rejestracyjny:</td>
              <td style={{ padding: "7px 10px", fontWeight: 700 }}>{isCarBlank ? DOTS_SHORT : carPlate}</td>
            </tr>
            <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
              <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 600, color: "#475569" }}>Numer nadwozia (VIN):</td>
              <td style={{ padding: "7px 10px", fontWeight: 700 }}>{isCarBlank ? DOTS_SHORT : carVin}</td>
            </tr>
            <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
              <td style={{ padding: "7px 10px", backgroundColor: "#F8FAFC", fontWeight: 600, color: "#475569" }}>Nr dowodu rejestracyjnego / polisa OC:</td>
              <td style={{ padding: "7px 10px", fontWeight: 700 }}>{isCarBlank ? DOTS_SHORT : `${carRegDoc} · ${ocPolicy}`}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ border: "1px solid #CBD5E1", borderRadius: "6px", padding: "12px 14px", backgroundColor: "#FAF9F7", marginBottom: "18px" }}>
          <div style={{ fontSize: "10px", fontWeight: 800, color: "#B45309", marginBottom: "4px" }}>
            DANE NABYWCY (KUPUJĄCEGO POJAZD)
          </div>
          <div>Imię i nazwisko: <strong>{isBuyerBlank ? DOTS_SHORT : buyerName}</strong></div>
          <div>Adres zamieszkania: <strong>{isBuyerBlank ? DOTS_SHORT : buyerAddress}</strong></div>
          <div>PESEL / NIP: <strong>{isBuyerBlank ? DOTS_SHORT : buyerPesel}</strong></div>
        </div>

        <p style={{ marginBottom: "10px", textAlign: "justify" }}>
          Wnoszę o odnotowanie faktu zbycia pojazdu w Centralnej Ewidencji Pojazdów (CEP) oraz — w przypadku złożenia niniejszego pisma do ubezpieczyciela — o zaktualizowanie danych posiadacza pojazdu w polisie OC zgodnie z art. 32 ustawy z dnia 22 maja 2003 r. o ubezpieczeniach obowiązkowych.
        </p>
        <p style={{ fontSize: "10.5px", color: "#475569" }}>
          <strong>Załącznik:</strong> Kopia umowy kupna-sprzedaży pojazdu z dnia {isCarBlank ? "....-....-20...." : date}.
        </p>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: "48px" }}>
        <div style={{ width: "260px", textAlign: "center", borderTop: "1px solid #64748B", paddingTop: "8px", fontSize: "10.5px", color: "#475569" }}>
          Czytelny podpis Zbywającego (Sprzedającego)
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] shadow-xs hover:bg-slate-50 hover:text-slate-950"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
              Wydział Komunikacji · PCC-3 · KC
            </div>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Umowa Kupna-Sprzedaży Samochodu → PDF
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#9CA6B8]">
              Zgodny z polskim prawem (KC, Wydział Komunikacji, US PCC-3) — z
              trybem <strong>pustego miejsca na Kupującego</strong> i podglądem A4 na żywo.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveMyCar}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50 dark:bg-[#DFB36B]/15 px-3.5 py-2 text-xs font-bold text-amber-950 dark:text-[#F5DCAB] hover:border-amber-400 hover:bg-amber-100 cursor-pointer"
          >
            {savedCarNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Zapisano!
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
                {isDirty ? "Zapisz do Biurka •" : "Zapisz do Biurka"}
              </>
            )}
          </button>

          <div className="inline-flex lg:hidden rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setMobileView("edit")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                mobileView === "edit" ? "bg-slate-950 text-white" : "text-slate-600"
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edytuj
            </button>
            <button
              type="button"
              onClick={() => setMobileView("preview")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                mobileView === "preview" ? "bg-slate-950 text-white" : "text-slate-600"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Podgląd
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Drukuj
          </button>
          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4" />
            {exporting === "jpg" ? "Eksport..." : "JPG"}
          </button>
          <button
            type="button"
            onClick={handleExportBundlePDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-900 dark:border-[#E4AB52]/40 bg-slate-900 dark:bg-[#141923] px-3.5 py-2 text-xs font-bold text-amber-300 dark:text-[#F5DCAB] hover:bg-slate-800 cursor-pointer"
          >
            <Layers className="h-4 w-4" />
            {exporting === "bundle" ? "Składam..." : "Pakiet 2 str. (Umowa + Zbycie)"}
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-amber-700 hover:to-orange-600 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {exporting === "pdf" ? "Generuję..." : "Pobierz Umowę PDF"}
          </button>
        </div>
      </div>

      {/* Bilingual switcher + Companion Notice tab */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8] mr-1">
            <Globe className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
            Język umowy:
          </span>
          {(
            [
              { id: "pl", label: "Polski (PL)" },
              { id: "pl-de", label: "Dwujęzyczna PL–DE" },
              { id: "pl-en", label: "Dwujęzyczna PL–EN" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setContractLang(opt.id);
                setActiveDocTab("contract");
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                contractLang === opt.id
                  ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#0B0D11]"
                  : "border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:border-amber-400"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] p-1">
          <button
            type="button"
            onClick={() => setActiveDocTab("contract")}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
              activeDocTab === "contract"
                ? "bg-white dark:bg-[#1C2331] text-slate-950 dark:text-[#F6F5F2] shadow-xs"
                : "text-slate-600 dark:text-[#9CA6B8]"
            }`}
          >
            1. Umowa sprzedaży
          </button>
          <button
            type="button"
            onClick={() => setActiveDocTab("notice")}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
              activeDocTab === "notice"
                ? "bg-white dark:bg-[#1C2331] text-slate-950 dark:text-[#F6F5F2] shadow-xs"
                : "text-slate-600 dark:text-[#9CA6B8]"
            }`}
          >
            2. Zgłoszenie zbycia / OC
          </button>
        </div>
      </div>

      {/* 3 Smart Fill Modes */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setFillMode("blank-buyer")}
          className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
            fillMode === "blank-buyer"
              ? "border-amber-500 bg-amber-50/70 dark:bg-[#DFB36B]/14 shadow-sm ring-1 ring-amber-500/30"
              : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] hover:border-slate-300 dark:hover:border-white/20"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-[#F4F5F7]">
            <PenLine className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
            Kupujący wpisze się ręcznie
          </div>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-[#A7B1C2]">
            Wpisujesz swoje dane + auto, a dane klienta drukują się jako puste
            linie do wpisania długopisem na miejscu.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFillMode("full")}
          className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
            fillMode === "full"
              ? "border-slate-900 dark:border-[#E4AB52] bg-slate-900 dark:bg-[#DFB36B]/14 text-white dark:text-[#F6F5F2] shadow-sm"
              : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-900 dark:text-[#F4F5F7] hover:border-slate-300 dark:hover:border-white/20"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            <FileCheck2
              className={`h-4 w-4 ${fillMode === "full" ? "text-amber-400 dark:text-[#E4AB52]" : "text-slate-700 dark:text-[#C5CDD9]"}`}
            />
            Pełna umowa (obie strony)
          </div>
          <p
            className={`mt-1 text-[11px] ${fillMode === "full" ? "text-slate-300 dark:text-[#D5DCE6]" : "text-slate-600 dark:text-[#A7B1C2]"}`}
          >
            Wpisujesz dane Sprzedającego, Kupującego i pojazdu — gotowy druk
            tylko do podpisu.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFillMode("blank-all")}
          className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
            fillMode === "blank-all"
              ? "border-slate-900 dark:border-[#E4AB52] bg-slate-900 dark:bg-[#DFB36B]/14 text-white dark:text-[#F6F5F2] shadow-sm"
              : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-900 dark:text-[#F4F5F7] hover:border-slate-300 dark:hover:border-white/20"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            <FileText
              className={`h-4 w-4 ${fillMode === "blank-all" ? "text-amber-400 dark:text-[#E4AB52]" : "text-slate-700 dark:text-[#C5CDD9]"}`}
            />
            Pusty wzór (In blanco)
          </div>
          <p
            className={`mt-1 text-[11px] ${fillMode === "blank-all" ? "text-slate-300 dark:text-[#D5DCE6]" : "text-slate-600 dark:text-[#A7B1C2]"}`}
          >
            Czysty wzór A4 z samymi wykropkowanymi liniami — do wydruku i
            wypełnienia ręcznie.
          </p>
        </button>
      </div>

      {/* Main Split Editor + Sticky Live A4 Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div
          className={`lg:col-span-6 space-y-5 ${
            mobileView === "preview" ? "hidden lg:block" : "block"
          }`}
        >
        {/* Date, City & Handover Time */}
        <section className="card-3d rounded-2xl border border-slate-200/80 border-l-4 border-l-slate-900 bg-white/95 p-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
              Miejscowość
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              disabled={isCarBlank}
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
              Data zawarcia umowy
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isCarBlank}
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Godzina wydania auta
              </label>
              <label className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-[#E4AB52] cursor-pointer">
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
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-100 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
            />
          </div>
        </section>

        {/* Seller & Buyer */}
        <section className="card-3d rounded-2xl border border-slate-200/80 border-l-4 border-l-sky-600 bg-white/95 p-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-600 dark:text-[#E4AB52]">
                Sprzedający
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-[#A7B1C2] cursor-pointer">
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
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
            />
            <input
              type="text"
              value={sellerAddress}
              onChange={(e) => setSellerAddress(e.target.value)}
              disabled={isSellerBlank}
              placeholder="Adres zamieszkania"
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <input
                  type="text"
                  value={sellerPesel}
                  onChange={(e) => setSellerPesel(e.target.value)}
                  disabled={isSellerBlank}
                  placeholder="PESEL / NIP"
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm font-mono text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
                />
                {sellerIdStatus && (
                  <p
                    className={`mt-1 text-[10px] font-semibold ${
                      sellerIdStatus.valid ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-[#E4AB52]"
                    }`}
                  >
                    {sellerIdStatus.valid
                      ? `${sellerIdStatus.kind.toUpperCase()} OK`
                      : sellerIdStatus.reason}
                  </p>
                )}
              </div>
              <input
                type="text"
                value={sellerIdCard}
                onChange={(e) => setSellerIdCard(e.target.value)}
                disabled={isSellerBlank}
                placeholder="Dowód + organ wydający"
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-600 dark:text-[#E4AB52]">
                Kupujący
              </span>
              {isBuyerBlank && (
                <span className="text-[11px] font-bold text-amber-700 dark:text-[#E4AB52]">
                  Wykropkowane do wpisu ręcznego
                </span>
              )}
            </div>
            {isBuyerBlank ? (
              <div className="rounded-xl border border-dashed border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50/40 dark:bg-[#DFB36B]/12 p-4 text-xs text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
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
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E]"
                />
                <input
                  type="text"
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  placeholder="Adres zamieszkania"
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <input
                      type="text"
                      value={buyerPesel}
                      onChange={(e) => setBuyerPesel(e.target.value)}
                      placeholder="PESEL / NIP"
                      className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm font-mono text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E]"
                    />
                    {buyerIdStatus && (
                      <p
                        className={`mt-1 text-[10px] font-semibold ${
                          buyerIdStatus.valid ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-[#E4AB52]"
                        }`}
                      >
                        {buyerIdStatus.valid
                          ? `${buyerIdStatus.kind.toUpperCase()} OK`
                          : buyerIdStatus.reason}
                      </p>
                    )}
                  </div>
                  <input
                    type="text"
                    value={buyerIdCard}
                    onChange={(e) => setBuyerIdCard(e.target.value)}
                    placeholder="Dowód + organ wydający"
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E]"
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Vehicle & Price */}
        <section className="card-3d rounded-2xl border border-slate-200/80 border-l-4 border-l-emerald-600 bg-white/95 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-700 dark:text-[#C5CDD9]">
            <Car className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
            Dane pojazdu, dokumenty i cena sprzedaży
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Marka i model
              </label>
              <input
                type="text"
                value={carBrandModel}
                onChange={(e) => setCarBrandModel(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Rok produkcji
              </label>
              <input
                type="text"
                value={carYear}
                onChange={(e) => setCarYear(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  Numer nadwozia (VIN)
                </label>
                {vinStatus && (
                  <span
                    className={`text-[10px] font-semibold ${
                      vinStatus.valid ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-[#E4AB52]"
                    }`}
                  >
                    {vinStatus.valid
                      ? vinStatus.checkDigitStatus === "valid"
                        ? "17 znaków · ISO OK"
                        : "17 znaków OK"
                      : "Sprawdź VIN"}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={carVin}
                onChange={(e) => setCarVin(e.target.value.toUpperCase())}
                disabled={isCarBlank}
                maxLength={17}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm font-mono text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
              {vinStatus && !vinStatus.valid && (
                <p className="mt-1 text-[10px] font-semibold text-amber-700 dark:text-[#E4AB52]">
                  {vinStatus.reason}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Numer rejestracyjny
              </label>
              <input
                type="text"
                value={carPlate}
                onChange={(e) => setCarPlate(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm font-mono text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Nr dowodu rejestracyjnego
              </label>
              <input
                type="text"
                value={carRegDoc}
                onChange={(e) => setCarRegDoc(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm font-mono text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Aktualny przebieg
              </label>
              <input
                type="text"
                value={carMileage}
                onChange={(e) => setCarMileage(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Kolor nadwozia
              </label>
              <input
                type="text"
                value={carColor}
                onChange={(e) => setCarColor(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Liczba kluczyków
              </label>
              <input
                type="text"
                value={keysCount}
                onChange={(e) => setKeysCount(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Polisa OC (ubezpieczyciel / nr)
              </label>
              <input
                type="text"
                value={ocPolicy}
                onChange={(e) => setOcPolicy(e.target.value)}
                disabled={isCarBlank}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
              Znane usterki / uwagi do stanu technicznego (chroni przed sporami o rękojmię)
            </label>
            <input
              type="text"
              value={knownDefects}
              onChange={(e) => setKnownDefects(e.target.value)}
              disabled={isCarBlank}
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  Cena sprzedaży (zł)
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-[#E4AB52] cursor-pointer">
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
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-base font-bold text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-50 dark:disabled:bg-[#0C1017] dark:disabled:text-[#6F7B8E]"
              />
              {!showPriceBlank && (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                  Słownie:{" "}
                  <strong>{amountToPolishWords(pricePln, "zł")}</strong>
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Sposób zapłaty
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7]"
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

          {!showPriceBlank && pricePln > 0 && (
            <div className="mt-4 rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50/70 dark:bg-[#DFB36B]/10 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-950 dark:text-[#F5DCAB]">
                  Podatek PCC-3 (2% dla kupującego{pccTaxPln === 0 ? ` — zwolniony ≤ ${pccExemptThresholdPln.toLocaleString("pl-PL")} zł` : ""}):
                </span>
                <span className="text-sm font-extrabold text-amber-800 dark:text-[#F5DCAB] tabular-nums">
                  {pccTaxPln.toLocaleString("pl-PL")} zł
                </span>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-[11px] text-slate-700 dark:text-[#D5DCE6]">
                <div>• Deklaracja PCC-3 i wpłata US: do <strong>{pccDeadline}</strong> (14 dni)</div>
                <div>• Przerejestrowanie w Wydziale Komunikacji: do <strong>{regDeadline}</strong> (30 dni)</div>
              </div>
            </div>
          )}
        </section>

        {/* Quick Legal Reminder Strip */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-950/30 px-4 py-3 text-xs text-slate-700 dark:text-[#C5CDD9]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="leading-relaxed">
            <strong>Ważne po podpisaniu:</strong> Wydrukuj{" "}
            <strong>2 jednobrzmiące egzemplarze</strong>. Sprzedający ma{" "}
            <strong>30 dni</strong> na zgłoszenie zbycia (mObywatel / gov.pl) i{" "}
            <strong>14 dni</strong> na powiadomienie ubezpieczyciela OC (art. 32 ustawy o ubezpieczeniach obowiązkowych). Kupujący
            ma <strong>14 dni</strong> na złożenie deklaracji PCC-3 (2%, o ile nie było faktury VAT i <strong>wartość rynkowa</strong> &gt; {pccExemptThresholdPln.toLocaleString("pl-PL")} zł; próg podniesiony z 1 000 zł od 3.11.2026 r., Dz.U. 2026 poz. 1354) oraz{" "}
            <strong>30 dni</strong> na obowiązkową <strong>rejestrację pojazdu</strong> (60 dni przy spadku, 90 dni dla przedsiębiorców handlujących pojazdami — art. 73aa PoRD).
          </p>
        </div>
        </div>

        {/* Sticky Live Scaled A4 Preview */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-24 ${
            mobileView === "edit" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA6B8]">
            <span className="font-bold text-slate-700 dark:text-[#C5CDD9]">
              {activeDocTab === "notice"
                ? "Podgląd: Zgłoszenie zbycia / OC (A4)"
                : `Podgląd umowy A4 na żywo (${contractLang.toUpperCase()})`}
            </span>
            <span className="tabular-nums">Format 210 × 297 mm</span>
          </div>
          <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-100/70 dark:bg-[#141923] p-2 sm:p-3">
            <ScaledA4Preview>
              {activeDocTab === "notice" ? renderNoticeSheet() : renderContractSheet()}
            </ScaledA4Preview>
          </div>
        </div>
      </div>

      {/* Off-screen A4 Legal Car Sale Contract & Companion Notice */}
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
        {renderContractSheet(exportRef)}
        {renderNoticeSheet(noticeRef)}
      </div>

      <MobileA4PreviewSheet
        triggerLabel="Podgląd umowy"
        title={activeDocTab === "notice" ? "Zgłoszenie zbycia / OC" : "Umowa sprzedaży pojazdu"}
        onDownloadPdf={handleExportPDF}
        onDownloadJpg={handleExportJPG}
        busy={exporting === "bundle" ? "pdf" : exporting}
      >
        {activeDocTab === "notice" ? renderNoticeSheet() : renderContractSheet()}
      </MobileA4PreviewSheet>

      <SaveToast
        message={saveError || (savedCarNotice ? "Umowa auta zapisana w Moim Biurku" : null)}
        variant={saveError ? "error" : "success"}
        actionLabel={saveError ? undefined : "Otwórz Biurko"}
        onAction={saveError ? undefined : () => router.push("/#moje-biurko")}
        onDismiss={() => {
          setSavedCarNotice(false);
          setSaveError(null);
        }}
      />
    </div>
  );
}
