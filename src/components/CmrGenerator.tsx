"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Flame,
  Globe,
  Image as ImageIcon,
  Info,
  Layers,
  Plus,
  Printer,
  Save,
  Stamp,
  Trash2,
} from "lucide-react";
import { MobileA4PreviewSheet } from "@/components/MobileA4PreviewSheet";
import { SaveToast } from "@/components/SaveToast";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { StampCreatorModal } from "@/components/StampCreatorModal";
import { computeCmrLoadMetrics, getCmrComplianceIssues } from "@/lib/cmrMath";
import {
  exportElementToJpg,
  exportElementToPdf,
  exportElementsToMultiPagePdf,
} from "@/lib/exportDocument";
import { isQuotaExceededError } from "@/lib/localStorageHealth";
import { useUnsavedGuard } from "@/lib/useUnsavedGuard";
import { useGeneratorShortcuts } from "@/lib/useGeneratorShortcuts";

interface CmrGeneratorProps {
  onBack: () => void;
}

interface CmrCargoRow {
  id: string;
  marks: string;
  packages: string;
  packing: string;
  nature: string;
  statNumber: string;
  weightKg: number;
  volumeM3: number;
}

type CmrCopyType = "red" | "blue" | "green" | "black";
type CmrLangMode = "eu" | "pl-en" | "pl" | "en";

const CMR_COPY_STYLES: Record<
  CmrCopyType,
  {
    label: string;
    copyNum: string;
    copyTitlePl: string;
    copyTitleEn: string;
    copyTitleDe: string;
    color: string;
    bgTint: string;
  }
> = {
  red: {
    label: "1. Czerwony (Nadawca)",
    copyNum: "1",
    copyTitlePl: "EGZEMPLARZ DLA NADAWCY",
    copyTitleEn: "COPY FOR SENDER",
    copyTitleDe: "EXEMPLAR FÜR DEN ABSENDER",
    color: "#DC2626",
    bgTint: "#FEF2F2",
  },
  blue: {
    label: "2. Niebieski (Odbiorca)",
    copyNum: "2",
    copyTitlePl: "EGZEMPLARZ DLA ODBIORCY",
    copyTitleEn: "COPY FOR CONSIGNEE",
    copyTitleDe: "EXEMPLAR FÜR DEN EMPFÄNGER",
    color: "#1D4ED8",
    bgTint: "#EFF6FF",
  },
  green: {
    label: "3. Zielony (Przewoźnik)",
    copyNum: "3",
    copyTitlePl: "EGZEMPLARZ DLA PRZEWOŹNIKA",
    copyTitleEn: "COPY FOR CARRIER",
    copyTitleDe: "EXEMPLAR FÜR DEN FRACHTFÜHRER",
    color: "#15803D",
    bgTint: "#F0FDF4",
  },
  black: {
    label: "4. Czarny (Archiwum)",
    copyNum: "4",
    copyTitlePl: "EGZEMPLARZ DODATKOWY",
    copyTitleEn: "ADDITIONAL COPY",
    copyTitleDe: "ZUSÄTZLICHES EXEMPLAR",
    color: "#0F172A",
    bgTint: "#F8FAFC",
  },
};

const CMR_PROFILE_KEY = "calcupdf_cmr_profile_v1";
const CMR_ROUTES_KEY = "calcupdf_cmr_routes_v1";

interface SavedCmrRoute {
  id: string;
  label: string;
  dest: string;
  consignee: string;
}

export function CmrGenerator({ onBack }: CmrGeneratorProps) {
  const [copyType, setCopyType] = useState<CmrCopyType>("red");
  const [cmrLang, setCmrLang] = useState<CmrLangMode>("eu");
  const [cmrNumber, setCmrNumber] = useState(() => {
    const now = new Date();
    return `CMR/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/001`;
  });
  const [sender, setSender] = useState(
    "TWOJA FIRMA SP. Z O.O.\nul. Przykładowa 12, 00-001 Warszawa, POLSKA\nNIP: PL1234567890"
  );
  const [consignee, setConsignee] = useState(
    "EURO LOGISTICS GMBH\nIndustriestrasse 44, 10115 Berlin, NIEMCY"
  );
  const [deliveryPlace, setDeliveryPlace] = useState("10115 Berlin, NIEMCY");
  const [loadingPlaceDate, setLoadingPlaceDate] = useState(
    "Warszawa, POLSKA · 2026-12-18"
  );
  const [loadingTime, setLoadingTime] = useState("");
  const [attachedDocs, setAttachedDocs] = useState(
    "Faktura VAT, Specyfikacja wysyłkowa (Packing List)"
  );
  const [carrier, setCarrier] = useState(
    "TRANS-EXPERT SP. Z O.O.\nul. Transportowa 8, 60-001 Poznań, POLSKA"
  );
  const [successiveCarriers, setSuccessiveCarriers] = useState("");
  const [tractorPlate, setTractorPlate] = useState("WX 12345");
  const [trailerPlate, setTrailerPlate] = useState("WX 67890");
  const [reservations, setReservations] = useState("");
  const [specialAgreements, setSpecialAgreements] = useState("");
  const [toBePaidBySender, setToBePaidBySender] = useState("Wg zlecenia");
  const [toBePaidByConsignee, setToBePaidByConsignee] = useState("—");
  const [instructions, setInstructions] = useState(
    "Awizacja telefoniczna 2h przed rozładunkiem. Wymiana palet EPAL: NIE."
  );
  const [paymentTerms, setPaymentTerms] = useState("Przewoźne opłacone (Franco)");
  const [cashOnDelivery, setCashOnDelivery] = useState("Brak (0,00 EUR)");
  const [establishedIn, setEstablishedIn] = useState("Warszawa, 2026-12-18");
  const [arrivalTime, setArrivalTime] = useState("");
  const [departureTime, setDepartureTime] = useState("");

  // ADR Dangerous Goods (Art. 6(1)(f) CMR & ADR 5.4.1)
  const [adrEnabled, setAdrEnabled] = useState(false);
  const [adrUnNumber, setAdrUnNumber] = useState("");
  const [adrClass, setAdrClass] = useState("");
  const [adrPackingGroup, setAdrPackingGroup] = useState("");
  const [adrTunnelCode, setAdrTunnelCode] = useState("");

  const [cargoRows, setCargoRows] = useState<CmrCargoRow[]>([
    {
      id: "c1",
      marks: "PAL-01..12",
      packages: "12 szt.",
      packing: "Europalety EPAL",
      nature: "Towar handlowy — zabezpieczony folią stretch i pasami",
      statNumber: "8479.89",
      weightKg: 4800,
      volumeM3: 18.5,
    },
  ]);

  const router = useRouter();
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [exporting, setExporting] = useState<"pdf" | "jpg" | "bundle" | null>(null);
  const [savedProfile, setSavedProfile] = useState(false);
  const [savedRoutes, setSavedRoutes] = useState<SavedCmrRoute[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [stampDataUrl, setStampDataUrl] = useState<string | null>(null);
  const [stampBox, setStampBox] = useState<"sender" | "carrier">("sender");
  const [stampModalOpen, setStampModalOpen] = useState(false);
  const [lastSavedSig, setLastSavedSig] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const redRef = useRef<HTMLDivElement>(null);
  const blueRef = useRef<HTMLDivElement>(null);
  const greenRef = useRef<HTMLDivElement>(null);
  const blackRef = useRef<HTMLDivElement>(null);

  const currentSig = JSON.stringify({ sender, carrier, tractorPlate, trailerPlate, cmrNumber, consignee, deliveryPlace, cargoRows });
  const isDirty = lastSavedSig !== null && currentSig !== lastSavedSig;
  useUnsavedGuard(isDirty);

  useEffect(() => {
    const hydrateFromStorage = (updateDates: boolean) => {
      const today = new Date().toISOString().slice(0, 10);
      if (updateDates) {
        setLoadingPlaceDate(`Warszawa, POLSKA · ${today}`);
        setEstablishedIn(`Warszawa, ${today}`);
      }
      let s = sender;
      let c = carrier;
      let tp = tractorPlate;
      let trp = trailerPlate;
      try {
        const saved = localStorage.getItem(CMR_PROFILE_KEY);
        if (saved) {
          const p = JSON.parse(saved);
          if (p.sender) { s = p.sender; setSender(p.sender); }
          if (p.carrier) { c = p.carrier; setCarrier(p.carrier); }
          if (p.tractorPlate) { tp = p.tractorPlate; setTractorPlate(p.tractorPlate); }
          if (p.trailerPlate) { trp = p.trailerPlate; setTrailerPlate(p.trailerPlate); }
          if (p.cmrLang === "eu" || p.cmrLang === "pl-en" || p.cmrLang === "pl" || p.cmrLang === "en") {
            setCmrLang(p.cmrLang);
          }
        }
        const rawRoutes = localStorage.getItem(CMR_ROUTES_KEY);
        if (rawRoutes) {
          const parsedRoutes = JSON.parse(rawRoutes);
          if (Array.isArray(parsedRoutes)) setSavedRoutes(parsedRoutes.slice(0, 8));
        }
      } catch {
        /* ignore */
      }
      if (updateDates) {
        setLastSavedSig(JSON.stringify({ sender: s, carrier: c, tractorPlate: tp, trailerPlate: trp, cmrNumber, consignee, deliveryPlace, cargoRows }));
      }
    };

    const timer = window.setTimeout(() => hydrateFromStorage(true), 0);
    const onCloudSync = () => hydrateFromStorage(false);
    window.addEventListener("calcupdf-workspace-sync", onCloudSync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-workspace-sync", onCloudSync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveProfile = () => {
    try {
      localStorage.setItem(
        CMR_PROFILE_KEY,
        JSON.stringify({ sender, carrier, tractorPlate, trailerPlate, cmrLang })
      );
      setSaveError(null);
      setLastSavedSig(currentSig);
      setSavedProfile(true);
      window.setTimeout(() => setSavedProfile(false), 3800);
    } catch (err) {
      setSaveError(
        isQuotaExceededError(err)
          ? "Brak miejsca w przeglądarce — wyczyść stare szkice w Moim Biurku → Dostosuj."
          : "Nie udało się zapisać profilu CMR w przeglądarce."
      );
    }
  };

  const addCargoRow = () => {
    setCargoRows((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        marks: "",
        packages: "1 szt.",
        packing: "Paleta",
        nature: "",
        statNumber: "",
        weightKg: 0,
        volumeM3: 0,
      },
    ]);
  };

  const updateCargo = (id: string, patch: Partial<CmrCargoRow>) => {
    setCargoRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  };

  const removeCargo = (id: string) => {
    setCargoRows((prev) => prev.filter((r) => r.id !== id));
  };

  const totalWeight = cargoRows.reduce((s, r) => s + (Number(r.weightKg) || 0), 0);
  const totalVolume = cargoRows.reduce((s, r) => s + (Number(r.volumeM3) || 0), 0);
  const loadMetrics = computeCmrLoadMetrics(
    cargoRows.map((r) => ({
      quantity: r.packages,
      packaging: r.packing,
      weightKg: Number(r.weightKg) || 0,
      volumeM3: Number(r.volumeM3) || 0,
    }))
  );
  const cmrIssues = getCmrComplianceIssues({
    cmrNumber,
    sender,
    consignee,
    deliveryPlace,
    loadingPlace: loadingPlaceDate,
    loadingDate: loadingPlaceDate,
    carrier,
    vehiclePlates: `${tractorPlate} ${trailerPlate}`.trim(),
    issuePlace: establishedIn,
    issueDate: establishedIn,
    adrEnabled,
    adrClass,
    adrUnNumber,
    cargoRows,
  });
  const isFranco = paymentTerms.toLowerCase().includes("franco") && !paymentTerms.toLowerCase().includes("nieopłac");

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    saveProfile();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, cmrNumber || "cmr");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    saveProfile();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, cmrNumber || "cmr");
    } finally {
      setExporting(null);
    }
  };

  const handleExportBundlePDF = async () => {
    const nodes = [redRef.current, blueRef.current, greenRef.current, blackRef.current].filter(
      (el): el is HTMLDivElement => el !== null
    );
    if (nodes.length === 0) return;
    saveProfile();
    setExporting("bundle");
    try {
      await exportElementsToMultiPagePdf(nodes, `${cmrNumber || "cmr"}_komplet_4_kopie`);
    } finally {
      setExporting(null);
    }
  };

  const handleSaveCurrentRoute = () => {
    const label = deliveryPlace.trim().slice(0, 18) || "Trasa";
    const entry: SavedCmrRoute = {
      id: `rt_${Date.now()}`,
      label,
      dest: deliveryPlace,
      consignee,
    };
    const next = [entry, ...savedRoutes.filter((r) => r.label.toLowerCase() !== label.toLowerCase())].slice(0, 6);
    setSavedRoutes(next);
    try {
      localStorage.setItem(CMR_ROUTES_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  useGeneratorShortcuts({
    onSave: saveProfile,
    onPrint: () => void handleExportPDF(),
  });

  const tCmr = (pl: string, en: string, de?: string) => {
    if (cmrLang === "pl") return pl;
    if (cmrLang === "en") return en;
    if (cmrLang === "pl-en") return `${pl} · ${en}`;
    return de ? `${pl} · ${en} · ${de}` : `${pl} · ${en}`;
  };

  const renderCmrSheet = (
    copyKey: CmrCopyType = copyType,
    refProp?: React.Ref<HTMLDivElement>
  ) => {
    const theme = CMR_COPY_STYLES[copyKey];
    const copyTitleText = tCmr(theme.copyTitlePl, theme.copyTitleEn, theme.copyTitleDe);
    const mainTitle =
      cmrLang === "en"
        ? "INTERNATIONAL CONSIGNMENT NOTE CMR"
        : "MIĘDZYNARODOWY LIST PRZEWOZOWY CMR";
    const subTitle =
      cmrLang === "pl"
        ? "Konwencja o umowie międzynarodowego przewozu drogowego towarów (CMR)"
        : cmrLang === "en"
          ? "Convention on the Contract for the International Carriage of Goods by Road"
          : cmrLang === "pl-en"
            ? "INTERNATIONAL CONSIGNMENT NOTE (GENEVA 1956 · IRU 2007)"
            : "INTERNATIONAL CONSIGNMENT NOTE · INTERNATIONALER FRACHTBRIEF";
    const paramountClause =
      cmrLang === "pl"
        ? "Przewóz podlega, bez względu na jakąkolwiek przeciwną klauzulę, przepisom Konwencji o umowie międzynarodowego przewozu drogowego towarów (CMR, Genewa 1956)."
        : cmrLang === "en"
          ? "This carriage is subject, notwithstanding any clause to the contrary, to the Convention on the Contract for the International Carriage of Goods by Road (CMR, Geneva 1956)."
          : cmrLang === "pl-en"
            ? "Przewóz podlega, bez względu na jakąkolwiek przeciwną klauzulę, Konwencji CMR (Genewa 1956) / This carriage is subject, notwithstanding any clause to the contrary, to the CMR Convention."
            : "Przewóz podlega, bez względu na jakąkolwiek przeciwną klauzulę, Konwencji CMR (Genewa 1956) / This carriage is subject, notwithstanding any clause to the contrary, to the CMR Convention / Diese Beförderung unterliegt trotz einer gegenteiligen Abmachung den Bestimmungen des CMR.";

    return (
    <div
      ref={refProp}
      style={{
        width: "794px",
        minHeight: "1123px",
        backgroundColor: "#FFFFFF",
        color: "#0F172A",
        fontFamily:
          'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
      }}
    >
      <div style={{ height: "6px", backgroundColor: theme.color }} />
      <div style={{ padding: "20px 32px 16px 32px", flex: 1 }}>
        {/* Official IRU 2007 Top Header with Copy Number, CMR Title & Art. 6(1)(k) Paramount Clause */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.15fr 1fr",
            gap: "12px",
            borderBottom: `2px solid ${theme.color}`,
            paddingBottom: "10px",
            marginBottom: "10px",
            alignItems: "stretch",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "4px",
                backgroundColor: theme.color,
                color: "#FFFFFF",
                fontSize: "20px",
                fontWeight: 900,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {theme.copyNum}
            </div>
            <div>
              <div style={{ fontSize: "14px", fontWeight: 900, color: theme.color, letterSpacing: "-0.01em", lineHeight: 1.15 }}>
                {mainTitle}
              </div>
              <div style={{ fontSize: "8.5px", fontWeight: 700, color: "#334155", marginTop: "2px" }}>
                {subTitle}
              </div>
              <div style={{ fontSize: "7.5px", fontWeight: 700, color: theme.color, marginTop: "3px" }}>
                {copyTitleText}
              </div>
            </div>
          </div>

          <div
            style={{
              border: `1px solid ${theme.color}`,
              backgroundColor: theme.bgTint,
              borderRadius: "4px",
              padding: "6px 8px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span style={{ fontSize: "8px", fontWeight: 800, color: theme.color, letterSpacing: "0.04em" }}>
                CMR · IRU 2007 (ART. 6(1)(k))
              </span>
              <span
                style={{
                  backgroundColor: theme.color,
                  color: "#FFFFFF",
                  fontWeight: 800,
                  fontSize: "10.5px",
                  padding: "2px 8px",
                  borderRadius: "3px",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {cmrNumber}
              </span>
            </div>
            <div style={{ fontSize: "7.3px", color: "#334155", lineHeight: 1.3 }}>
              {paramountClause}
            </div>
          </div>
        </div>

        {/* CMR Boxes 1-5 & 14-18 */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            border: `1.5px solid ${theme.color}`,
            fontSize: "10px",
          }}
        >
          <div
            style={{
              padding: "8px 10px",
              borderRight: `1px solid ${theme.color}`,
              borderBottom: `1px solid ${theme.color}`,
            }}
          >
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              1. {tCmr("Nadawca (nazwa, adres, kraj)", "Sender (name, address, country)", "Absender")}
            </div>
            <div style={{ marginTop: "3px", whiteSpace: "pre-line", fontWeight: 600, lineHeight: 1.35 }}>
              {sender || "—"}
            </div>
          </div>

          <div style={{ padding: "8px 10px", borderBottom: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              16. {tCmr("Przewoźnik (nazwa, adres, kraj)", "Carrier (name, address, country)", "Frachtführer")}
            </div>
            <div style={{ marginTop: "3px", whiteSpace: "pre-line", fontWeight: 600, lineHeight: 1.35 }}>
              {carrier || "—"}
            </div>
            <div style={{ marginTop: "5px", fontSize: "9.5px", color: "#334155", fontVariantNumeric: "tabular-nums" }}>
              {tCmr("Ciągnik", "Truck", "Zugmaschine")}: <strong>{tractorPlate || "—"}</strong> ·{" "}
              {tCmr("Naczepa", "Trailer", "Auflieger")}: <strong>{trailerPlate || "—"}</strong>
            </div>
          </div>

          <div
            style={{
              padding: "8px 10px",
              borderRight: `1px solid ${theme.color}`,
              borderBottom: `1px solid ${theme.color}`,
            }}
          >
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              2. {tCmr("Odbiorca (nazwa, adres, kraj)", "Consignee (name, address, country)", "Empfänger")}
            </div>
            <div style={{ marginTop: "3px", whiteSpace: "pre-line", fontWeight: 600, lineHeight: 1.35 }}>
              {consignee || "—"}
            </div>
          </div>

          <div style={{ padding: "8px 10px", borderBottom: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              17. {tCmr("Kolejni przewoźnicy", "Successive carriers", "Nachfolgende Frachtführer")}
            </div>
            <div style={{ marginTop: "2px", fontSize: "9px", whiteSpace: "pre-line", color: "#334155" }}>
              {successiveCarriers.trim() || "—"}
            </div>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color, marginTop: "6px" }}>
              18. {tCmr("Zastrzeżenia i uwagi przewoźnika (Art. 8)", "Carrier's reservations & observations (Art. 8)", "Vorbehalte")}
            </div>
            {reservations.trim() ? (
              <div style={{ marginTop: "2px", fontWeight: 500, minHeight: "14px", color: "#0F172A" }}>
                {reservations.trim()}
              </div>
            ) : (
              <div style={{ marginTop: "12px", borderBottom: "1px dotted #94A3B8", width: "100%" }} />
            )}
          </div>

          <div style={{ padding: "8px 10px", borderRight: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              3. {tCmr("Miejsce przeznaczenia", "Place of delivery", "Auslieferungsort")}
            </div>
            <div style={{ marginTop: "2px", fontWeight: 600 }}>{deliveryPlace || "—"}</div>
            <div
              style={{
                fontSize: "8px",
                fontWeight: 700,
                color: theme.color,
                marginTop: "7px",
              }}
            >
              4. {tCmr("Miejsce i data załadowania", "Place & date of taking over", "Ort u. Tag der Übernahme")}
            </div>
            <div style={{ marginTop: "2px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
              {loadingPlaceDate || "—"}
              {loadingTime.trim()
                ? ` · ${cmrLang === "en" ? "time" : "godz."} ${loadingTime.trim()}`
                : ""}
            </div>
          </div>

          <div style={{ padding: "8px 10px" }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              5. {tCmr("Załączone dokumenty", "Documents attached", "Beigefügte Dokumente")}
            </div>
            <div style={{ marginTop: "2px", fontWeight: 600 }}>{attachedDocs || "—"}</div>
            <div
              style={{
                fontSize: "8px",
                fontWeight: 700,
                color: theme.color,
                marginTop: "7px",
              }}
            >
              14. {tCmr("Postanowienia odnośnie przewoźnego", "Payment instructions", "Frachtzahlungsanweisungen")}
            </div>
            <div style={{ marginTop: "3px", display: "flex", alignItems: "center", gap: "12px", fontSize: "9px", fontWeight: 600 }}>
              <span>{isFranco ? "☑" : "☐"} {tCmr("Franco (opłacone)", "Carriage paid (Franco)", "Frei")}</span>
              <span>{!isFranco ? "☑" : "☐"} {tCmr("Non-franco (nieopłacone)", "Carriage forward", "Unfrei")}</span>
            </div>
          </div>
        </div>

        {/* Cargo Table (Boxes 6-12 + Optional ADR Dangerous Goods Strip) */}
        <table
          style={{
            width: "100%",
            marginTop: "10px",
            borderCollapse: "collapse",
            border: `1.5px solid ${theme.color}`,
            fontSize: "9.5px",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <thead>
            <tr
              style={{
                backgroundColor: theme.bgTint,
                borderBottom: `1px solid ${theme.color}`,
                fontSize: "8.2px",
              }}
            >
              <th style={{ padding: "5px 6px", textAlign: "left", borderRight: `1px solid ${theme.color}`, width: "76px" }}>
                6. {tCmr("Cechy", "Marks", "Kennz.")}
              </th>
              <th style={{ padding: "5px 6px", textAlign: "left", borderRight: `1px solid ${theme.color}`, width: "66px" }}>
                7. {tCmr("Ilość", "Qty", "Anzahl")}
              </th>
              <th style={{ padding: "5px 6px", textAlign: "left", borderRight: `1px solid ${theme.color}`, width: "92px" }}>
                8. {tCmr("Opakow.", "Packing", "Art")}
              </th>
              <th style={{ padding: "5px 6px", textAlign: "left", borderRight: `1px solid ${theme.color}` }}>
                9. {tCmr("Rodzaj towaru", "Nature of goods", "Bezeichnung des Gutes")}
              </th>
              <th style={{ padding: "5px 6px", textAlign: "left", borderRight: `1px solid ${theme.color}`, width: "64px" }}>
                10. {tCmr("Nr stat.", "Stat. No", "HS")}
              </th>
              <th style={{ padding: "5px 6px", textAlign: "right", borderRight: `1px solid ${theme.color}`, width: "74px" }}>
                11. {tCmr("Brutto kg", "Gross kg")}
              </th>
              <th style={{ padding: "5px 6px", textAlign: "right", width: "62px" }}>
                12. {tCmr("Obj. m³", "Vol. m³")}
              </th>
            </tr>
          </thead>
          <tbody>
            {cargoRows.map((row) => (
              <tr key={row.id} style={{ borderBottom: "1px solid #CBD5E1" }}>
                <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}` }}>
                  {row.marks || "—"}
                </td>
                <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}`, fontWeight: 600 }}>
                  {row.packages}
                </td>
                <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}` }}>
                  {row.packing}
                </td>
                <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}` }}>
                  {row.nature}
                </td>
                <td style={{ padding: "6px", borderRight: `1px solid ${theme.color}`, color: "#475569" }}>
                  {row.statNumber || "—"}
                </td>
                <td style={{ padding: "6px", textAlign: "right", borderRight: `1px solid ${theme.color}`, fontWeight: 700 }}>
                  {row.weightKg} kg
                </td>
                <td style={{ padding: "6px", textAlign: "right" }}>
                  {row.volumeM3} m³
                </td>
              </tr>
            ))}
            {adrEnabled && (
              <tr style={{ backgroundColor: "#FFF7ED", borderBottom: `1px solid ${theme.color}` }}>
                <td colSpan={7} style={{ padding: "5px 8px", fontSize: "9px", color: "#9A3412" }}>
                  <strong>ADR ({tCmr("Towary niebezpieczne", "Dangerous goods", "Gefahrgut")} · Art. 6(1)(f) CMR):</strong>{" "}
                  UN: <strong>{adrUnNumber || "—"}</strong> · {tCmr("Klasa", "Class")}:{" "}
                  <strong>{adrClass || "—"}</strong>
                  {adrPackingGroup ? (
                    <>
                      {" · "}{tCmr("Grupa pak.", "PG")}: <strong>{adrPackingGroup}</strong>
                    </>
                  ) : null}
                  {adrTunnelCode ? (
                    <>
                      {" · "}{tCmr("Kod tunelu", "Tunnel")}: <strong>{adrTunnelCode}</strong>
                    </>
                  ) : null}
                </td>
              </tr>
            )}
            <tr style={{ backgroundColor: theme.bgTint, fontWeight: 800 }}>
              <td
                colSpan={5}
                style={{
                  padding: "6px",
                  textAlign: "right",
                  borderRight: `1px solid ${theme.color}`,
                }}
              >
                {tCmr("RAZEM", "TOTAL", "GESAMT")}:
              </td>
              <td
                style={{
                  padding: "6px",
                  textAlign: "right",
                  borderRight: `1px solid ${theme.color}`,
                  color: theme.color,
                }}
              >
                {totalWeight.toLocaleString(cmrLang === "en" ? "en-GB" : "pl-PL")} kg
              </td>
              <td style={{ padding: "6px", textAlign: "right", color: theme.color }}>
                {totalVolume.toFixed(1)} m³
              </td>
            </tr>
          </tbody>
        </table>

        {/* Boxes 19 & 20 */}
        <div
          style={{
            marginTop: "9px",
            display: "grid",
            gridTemplateColumns: "1.2fr 1fr",
            border: `1px solid ${theme.color}`,
            fontSize: "9.5px",
          }}
        >
          <div style={{ padding: "7px 10px", borderRight: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              19. {tCmr("Postanowienia specjalne", "Special agreements", "Besondere Vereinbarungen")}
            </div>
            <div style={{ marginTop: "3px", whiteSpace: "pre-line", color: "#334155" }}>
              {specialAgreements.trim() || "—"}
            </div>
          </div>
          <div style={{ padding: "7px 10px" }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              20. {tCmr("Do zapłacenia przez", "To be paid by", "Zu zahlen vom")}
            </div>
            <div style={{ marginTop: "3px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", fontSize: "9px" }}>
              <div>
                <span style={{ color: "#64748B" }}>{tCmr("Nadawca", "Sender")}: </span>
                <strong>{toBePaidBySender.trim() || "—"}</strong>
              </div>
              <div>
                <span style={{ color: "#64748B" }}>{tCmr("Odbiorca", "Consignee")}: </span>
                <strong>{toBePaidByConsignee.trim() || "—"}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Box 13, 15 & Box 21 */}
        <div
          style={{
            marginTop: "9px",
            display: "grid",
            gridTemplateColumns: "1.4fr 1fr 1fr",
            border: `1px solid ${theme.color}`,
            fontSize: "9.5px",
          }}
        >
          <div style={{ padding: "8px 10px", borderRight: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              13. {tCmr("Instrukcje nadawcy", "Sender's instructions", "Anweisungen des Absenders")}
            </div>
            <div style={{ marginTop: "3px" }}>{instructions || "—"}</div>
          </div>
          <div style={{ padding: "8px 10px", borderRight: `1px solid ${theme.color}` }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              15. {tCmr("Zapłata / Pobranie (COD)", "Cash on delivery", "Rückerstattung")}
            </div>
            <div style={{ marginTop: "3px", fontWeight: 600 }}>{cashOnDelivery || "—"}</div>
          </div>
          <div style={{ padding: "8px 10px" }}>
            <div style={{ fontSize: "8px", fontWeight: 700, color: theme.color }}>
              21. {tCmr("Wystawiono w", "Established in", "Ausgefertigt in")}
            </div>
            <div style={{ marginTop: "3px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
              {establishedIn || "—"}
            </div>
          </div>
        </div>

        {/* Signatures (Boxes 22, 23, 24 with EU Arrival / Departure timestamps) */}
        <div
          style={{
            marginTop: "14px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "12px",
            fontSize: "9px",
          }}
        >
          <div
            style={{
              border: `1px solid ${theme.color}`,
              padding: "8px 10px",
              minHeight: "100px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontWeight: 700, color: theme.color, fontSize: "8.2px" }}>
              22. {tCmr("Podpis i pieczęć nadawcy", "Signature & stamp of sender", "Absender")}
            </span>
            {stampDataUrl && stampBox === "sender" && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={stampDataUrl}
                alt="Pieczątka nadawcy"
                style={{ maxHeight: "48px", maxWidth: "170px", objectFit: "contain", margin: "4px auto" }}
              />
            )}
            <span style={{ color: "#94A3B8", fontSize: "8px" }}>
              {tCmr("Data / Podpis i pieczęć", "Date / Signature & stamp")}
            </span>
          </div>
          <div
            style={{
              border: `1px solid ${theme.color}`,
              padding: "8px 10px",
              minHeight: "100px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontWeight: 700, color: theme.color, fontSize: "8.2px" }}>
              23. {tCmr("Podpis i pieczęć przewoźnika", "Signature & stamp of carrier", "Frachtführer")}
            </span>
            {stampDataUrl && stampBox === "carrier" && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={stampDataUrl}
                alt="Pieczątka przewoźnika"
                style={{ maxHeight: "48px", maxWidth: "170px", objectFit: "contain", margin: "4px auto" }}
              />
            )}
            <span style={{ color: "#94A3B8", fontSize: "8px" }}>
              {tCmr("Data / Podpis i pieczęć", "Date / Signature & stamp")}
            </span>
          </div>
          <div
            style={{
              border: `1px solid ${theme.color}`,
              padding: "8px 10px",
              minHeight: "100px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontWeight: 700, color: theme.color, fontSize: "8.2px" }}>
              24. {tCmr("Potwierdzenie odbioru", "Goods received", "Gut empfangen")}
            </span>
            <div style={{ fontSize: "8px", color: "#475569", lineHeight: 1.45, fontVariantNumeric: "tabular-nums" }}>
              <div>{tCmr("Przyjazd", "Arrival")}: <strong>{arrivalTime.trim() || "____ : ____"}</strong></div>
              <div>{tCmr("Odjazd", "Departure")}: <strong>{departureTime.trim() || "____ : ____"}</strong></div>
            </div>
            <span style={{ color: "#94A3B8", fontSize: "8px" }}>
              {tCmr("Miejscowość / Data / Podpis i pieczęć", "Place / Date / Signature & stamp")}
            </span>
          </div>
        </div>
      </div>

      <div
        style={{
          padding: "8px 32px",
          borderTop: "1px solid #E2E8F0",
          fontSize: "7.8px",
          color: "#64748B",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ maxWidth: "86%", lineHeight: 1.3 }}>
          {cmrLang === "en"
            ? "CMR Consignment Note compliant with Geneva Convention (19.05.1956) & IRU 2007 (Boxes 1–24). Carrier liability limited to 8.33 SDR/kg gross weight (Art. 23(3) CMR). Print 4 copies for international haulage."
            : "Wzór zgodny z Konwencją CMR (Genewa, 19.05.1956) oraz układem IRU 2007 (pola 1–24). Odpowiedzialność przewoźnika: maks. 8,33 SDR/kg wagi brutto (art. 23 ust. 3 CMR). W transporcie międzynarodowym zalecamy komplet 4 egzemplarzy."}
        </span>
        <span style={{ flexShrink: 0, fontWeight: 600 }}>
          {cmrLang === "en" ? "Page 1 of 1" : "Strona 1 z 1"}
        </span>
      </div>
    </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-3 pt-4 pb-24 sm:px-8 lg:pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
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
              Transport międzynarodowy TSL · Pola 1–24
            </div>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Generator CMR — List Przewozowy → PDF / JPG
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#9CA6B8]">
              4 kolory egzemplarzy CMR, wielopozycyjny ładunek, kody statystyczne i podgląd A4 na żywo.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStampModalOpen(true)}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <Stamp className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
            <span>{stampDataUrl ? "Zmień pieczątkę" : "Pieczątka PNG"}</span>
          </button>

          <button
            type="button"
            onClick={saveProfile}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50 dark:bg-[#DFB36B]/15 px-3.5 py-2 text-xs font-bold text-amber-950 dark:text-[#F5DCAB] hover:border-amber-400 hover:bg-amber-100 transition-colors cursor-pointer"
          >
            {savedProfile ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                <span>Zapisano!</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
                <span>{isDirty ? "Zapisz do Biurka •" : "Zapisz do Biurka"}</span>
              </>
            )}
          </button>

          {/* Mobile view switch */}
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
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-900 dark:border-[#E4AB52]/40 bg-slate-900 px-3.5 py-2 text-xs font-bold text-amber-300 shadow-sm hover:bg-slate-800 disabled:opacity-60"
          >
            <Layers className="h-4 w-4" />
            {exporting === "bundle" ? "Składam 4 kopie..." : "Komplet 4 kopii PDF"}
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-amber-700 hover:to-orange-600 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {exporting === "pdf" ? "Generuję..." : "Pobierz PDF A4"}
          </button>
        </div>
      </div>

      {/* 1-Click CMR Language Switcher + 4 Official Copy Colors */}
      <div className="mb-5 space-y-2.5 rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-white/[0.07]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8] mr-1">
              <Globe className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
              Język druku CMR:
            </span>
            {(
              [
                { id: "eu", label: "UE (PL / EN / DE)" },
                { id: "pl-en", label: "PL + EN" },
                { id: "pl", label: "Polski (PL)" },
                { id: "en", label: "English (EN)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCmrLang(opt.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  cmrLang === opt.id
                    ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#0B0D11]"
                    : "border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D1118] text-slate-700 dark:text-[#C5CDD9] hover:border-amber-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
            Konwencja CMR Genewa 1956 · IRU 2007 · Limit Art. 23: 8,33 SDR/kg
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8] mr-1">
            Kolor egzemplarza:
          </span>
          {(Object.keys(CMR_COPY_STYLES) as CmrCopyType[]).map((key) => {
            const item = CMR_COPY_STYLES[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCopyType(key)}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  copyType === key
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:border-slate-300"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </button>
            );
          })}

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400">Trasa:</span>
          {savedRoutes.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => {
                setDeliveryPlace(rt.dest);
                setConsignee(rt.consignee);
              }}
              className="rounded-lg border border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50 dark:bg-[#DFB36B]/12 px-2 py-1 text-[11px] font-semibold text-amber-900 dark:text-[#F5DCAB] cursor-pointer"
              title="Wczytaj zapisaną trasę"
            >
              {rt.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSaveCurrentRoute}
            title="Zapisz bieżącego odbiorcę i miejsce dostawy jako szablon trasy"
            className="rounded-lg border border-dashed border-slate-300 dark:border-white/20 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2] hover:border-amber-400 hover:text-amber-800 dark:hover:text-[#F5DCAB] cursor-pointer"
          >
            + Zapisz trasę
          </button>
          {[
            {
              label: "PL → DE",
              dest: "10115 Berlin, NIEMCY",
              consignee: "EURO LOGISTICS GMBH\nIndustriestrasse 44, 10115 Berlin, NIEMCY",
            },
            {
              label: "PL → NL",
              dest: "3011 Rotterdam, HOLANDIA",
              consignee: "DUTCH PORT CARGO B.V.\nMaasvlakte 12, 3011 Rotterdam, HOLANDIA",
            },
            {
              label: "PL → PL",
              dest: "50-001 Wrocław, POLSKA",
              consignee: "CENTRUM DYSTRYBUCJI SP. Z O.O.\nul. Magazynowa 5, 50-001 Wrocław, POLSKA",
            },
          ].map((route) => (
            <button
              key={route.label}
              type="button"
              onClick={() => {
                setDeliveryPlace(route.dest);
                setConsignee(route.consignee);
              }}
              className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#C5CDD9] hover:border-amber-500 hover:bg-amber-50 hover:text-slate-950"
            >
              {route.label}
            </button>
          ))}
        </div>
      </div>
      </div>

      {/* Main Split Editor + Sticky Live A4 Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobileView === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          <section className="card-3d rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Numer CMR
              </label>
              <input
                type="text"
                value={cmrNumber}
                onChange={(e) => setCmrNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                21. Wystawiono w (Miejsce i data)
              </label>
              <input
                type="text"
                value={establishedIn}
                onChange={(e) => setEstablishedIn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                1. Nadawca (Sender)
              </label>
              <textarea
                rows={3}
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                2. Odbiorca (Consignee)
              </label>
              <textarea
                rows={3}
                value={consignee}
                onChange={(e) => setConsignee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                16. Przewoźnik (Carrier)
              </label>
              <textarea
                rows={2}
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Nr rej. ciągnika
                </label>
                <input
                  type="text"
                  value={tractorPlate}
                  onChange={(e) => setTractorPlate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-mono text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  Nr rej. naczepy
                </label>
                <input
                  type="text"
                  value={trailerPlate}
                  onChange={(e) => setTrailerPlate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-mono text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                3. Miejsce przeznaczenia
              </label>
              <input
                type="text"
                value={deliveryPlace}
                onChange={(e) => setDeliveryPlace(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                4. Miejsce i data załadowania
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={loadingPlaceDate}
                  onChange={(e) => setLoadingPlaceDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={loadingTime}
                  onChange={(e) => setLoadingTime(e.target.value)}
                  placeholder="Godz."
                  title="Godzina załadunku (opcjonalnie)"
                  className="w-24 shrink-0 rounded-xl border border-slate-300 dark:border-white/15 px-2.5 py-2 text-sm tabular-nums text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                5. Załączone dokumenty
              </label>
              <input
                type="text"
                value={attachedDocs}
                onChange={(e) => setAttachedDocs(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                14. Postanowienia odnośnie przewoźnego
              </label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              >
                <option value="Przewoźne opłacone (Franco)">Przewoźne opłacone (Franco)</option>
                <option value="Przewoźne nieopłacone (Do zapłaty przy odbiorze)">
                  Przewoźne nieopłacone (Non-franco / Do zapłaty)
                </option>
              </select>
            </div>
          </section>

          {/* Live EU / Geneva CMR Convention Compliance Card */}
          <section className="rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] px-4 py-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800 dark:text-[#E6E9EF]">
                Kontrola zgodności CMR (Konwencja Genewska 1956 · IRU 2007 · UE)
              </span>
              {cmrIssues.filter((i) => i.level === "warning").length === 0 ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Kompletny (art. 6)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 dark:bg-[#DFB36B]/20 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:text-[#F5DCAB]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {cmrIssues.filter((i) => i.level === "warning").length} do uzupełnienia
                </span>
              )}
            </div>
            {cmrIssues.length > 0 && (
              <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-[#A7B1C2]">
                {cmrIssues.map((iss, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    {iss.level === "warning" ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-[#E4AB52]" />
                    ) : (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                    <span>
                      <strong className="text-slate-800 dark:text-[#E6E9EF]">{iss.box}:</strong>{" "}
                      {iss.message}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Cargo Rows */}
          <section className="card-3d rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                Pola 6–12: Ładunek ({totalWeight.toLocaleString("pl-PL")} kg · {totalVolume.toFixed(1)} m³)
              </h2>
              <button
                type="button"
                onClick={addCargoRow}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-950 dark:bg-[#DFA44C] px-3 py-1.5 text-xs font-bold text-white dark:text-[#0B0D11] hover:bg-slate-800 dark:hover:bg-[#E8B765] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Dodaj pozycję
              </button>
            </div>

            {/* Live EUR-pallet & LDM calculator strip */}
            <div
              data-testid="cmr-ldm-strip"
              className={`rounded-xl border p-3 text-xs ${
                loadMetrics.palletOverload || loadMetrics.weightOverload
                  ? "border-red-300 dark:border-red-500/40 bg-red-50/70 dark:bg-red-950/30"
                  : "border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#0D1118]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold text-slate-700 dark:text-[#D5DCE6] tabular-nums">
                  <span>
                    Palety EUR: <strong className="text-slate-950 dark:text-[#F6F5F2]">{loadMetrics.eurPallets}</strong> / 33
                  </span>
                  <span>
                    LDM: <strong className="text-amber-700 dark:text-[#E4AB52]">{loadMetrics.ldm.toFixed(1)}</strong> / {loadMetrics.maxLdm} m
                  </span>
                  <span>
                    Ładowność: <strong className="text-slate-950 dark:text-[#F6F5F2]">{loadMetrics.totalWeightKg.toLocaleString("pl-PL")}</strong> / 24 000 kg
                  </span>
                </div>
                <span className="text-[11px] font-bold text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                  Zapełnienie naczepy: {Math.min(100, loadMetrics.ldmFillPercent)}%
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className={`h-full rounded-full transition-all ${
                    loadMetrics.palletOverload
                      ? "bg-red-500"
                      : loadMetrics.ldmFillPercent >= 85
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.min(100, loadMetrics.ldmFillPercent)}%` }}
                />
              </div>
              {(loadMetrics.palletOverload || loadMetrics.weightOverload) && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold text-red-700 dark:text-red-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {loadMetrics.palletOverload && (
                    <span>Przekroczono 33 palety EUR / 13.6 LDM dla standardowej naczepy!</span>
                  )}
                  {loadMetrics.weightOverload && (
                    <span>Przekroczono 24 000 kg DMC ładunku!</span>
                  )}
                </div>
              )}
              {stampDataUrl && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 dark:border-white/10 pt-2 text-[11px]">
                  <span className="font-semibold text-slate-600 dark:text-[#A7B1C2]">
                    Pieczątka PNG w polu:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStampBox("sender")}
                      className={`rounded-lg px-2 py-0.5 font-bold cursor-pointer ${
                        stampBox === "sender"
                          ? "bg-amber-600 text-white"
                          : "bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] border border-slate-200 dark:border-white/10"
                      }`}
                    >
                      22. Nadawca
                    </button>
                    <button
                      type="button"
                      onClick={() => setStampBox("carrier")}
                      className={`rounded-lg px-2 py-0.5 font-bold cursor-pointer ${
                        stampBox === "carrier"
                          ? "bg-amber-600 text-white"
                          : "bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] border border-slate-200 dark:border-white/10"
                      }`}
                    >
                      23. Przewoźnik
                    </button>
                    <button
                      type="button"
                      onClick={() => setStampDataUrl(null)}
                      className="ml-1 font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      Usuń
                    </button>
                  </div>
                </div>
              )}
            </div>

            {cargoRows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={row.marks}
                  onChange={(e) => updateCargo(row.id, { marks: e.target.value })}
                  placeholder="Cechy/nr"
                  className="col-span-1 sm:col-span-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.packages}
                  onChange={(e) => updateCargo(row.id, { packages: e.target.value })}
                  placeholder="Ilość"
                  className="col-span-1 sm:col-span-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.packing}
                  onChange={(e) => updateCargo(row.id, { packing: e.target.value })}
                  placeholder="Opakowanie"
                  className="col-span-2 sm:col-span-3 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={row.statNumber}
                  onChange={(e) => updateCargo(row.id, { statNumber: e.target.value })}
                  placeholder="Nr stat./HS"
                  className="col-span-1 sm:col-span-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs font-mono"
                />
                <input
                  type="number"
                  min={0}
                  value={row.weightKg}
                  onChange={(e) =>
                    updateCargo(row.id, { weightKg: parseFloat(e.target.value) || 0 })
                  }
                  placeholder="Waga kg"
                  className="col-span-1 sm:col-span-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs font-bold tabular-nums"
                />
                <div className="col-span-2 sm:col-span-10">
                  <input
                    type="text"
                    value={row.nature}
                    onChange={(e) => updateCargo(row.id, { nature: e.target.value })}
                    placeholder="9. Rodzaj towaru"
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="col-span-2 sm:col-span-2 flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={row.volumeM3}
                    onChange={(e) =>
                      updateCargo(row.id, { volumeM3: parseFloat(e.target.value) || 0 })
                    }
                    placeholder="m³"
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2 py-1.5 text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Usuń pozycję ładunku"
                    onClick={() => removeCargo(row.id)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {/* ADR Dangerous Goods Toggle (Art. 6(1)(f) CMR & EU ADR 5.4.1) */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0D1118] p-3">
              <label className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-[#E6E9EF] cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className={`h-3.5 w-3.5 ${adrEnabled ? "text-orange-600" : "text-slate-400"}`} />
                  Ładunek niebezpieczny ADR (Art. 6(1)(f) CMR · ADR 5.4.1)
                </span>
                <input
                  type="checkbox"
                  checked={adrEnabled}
                  onChange={(e) => setAdrEnabled(e.target.checked)}
                  className="h-4 w-4 accent-amber-600 rounded"
                />
              </label>
              {adrEnabled && (
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <input
                    type="text"
                    value={adrUnNumber}
                    onChange={(e) => setAdrUnNumber(e.target.value)}
                    placeholder="Nr UN (np. UN 1203)"
                    className="rounded-lg border border-orange-300 dark:border-orange-500/40 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={adrClass}
                    onChange={(e) => setAdrClass(e.target.value)}
                    placeholder="Klasa ADR (np. 3)"
                    className="rounded-lg border border-orange-300 dark:border-orange-500/40 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={adrPackingGroup}
                    onChange={(e) => setAdrPackingGroup(e.target.value)}
                    placeholder="Grupa pak. (I / II / III)"
                    className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={adrTunnelCode}
                    onChange={(e) => setAdrTunnelCode(e.target.value)}
                    placeholder="Kod tunelu (np. (D/E))"
                    className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  13. Instrukcje nadawcy
                </label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  15. Zapłata / Pobranie (COD)
                </label>
                <input
                  type="text"
                  value={cashOnDelivery}
                  onChange={(e) => setCashOnDelivery(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  18. Zastrzeżenia przewoźnika (Art. 8)
                </label>
                <input
                  type="text"
                  value={reservations}
                  onChange={(e) => setReservations(e.target.value)}
                  placeholder="Pozostaw puste do ręcznego wpisu kierowcy..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs"
                />
                <div className="mt-1 flex flex-wrap gap-1">
                  {[
                    { label: "Nieobecny przy załadunku", text: "Kierowca nieobecny przy załadunku — brak możliwości sprawdzenia ilości (Art. 8 CMR)" },
                    { label: "Brak zastrzeżeń", text: "Brak zastrzeżeń / No reservations" },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setReservations(p.text)}
                      className="rounded-md border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D1118] px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-[#A7B1C2] hover:border-amber-400 hover:text-amber-800 cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 border-t border-slate-100 dark:border-white/10">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  17. Kolejni przewoźnicy (opcjonalnie)
                </label>
                <input
                  type="text"
                  value={successiveCarriers}
                  onChange={(e) => setSuccessiveCarriers(e.target.value)}
                  placeholder="Nazwa, adres kolejnego przewoźnika..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  19. Postanowienia specjalne
                </label>
                <input
                  type="text"
                  value={specialAgreements}
                  onChange={(e) => setSpecialAgreements(e.target.value)}
                  placeholder="np. Temperatura +2°C..+6°C, plomba celna nr..."
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  20. Do zapłacenia przez — Nadawca
                </label>
                <input
                  type="text"
                  value={toBePaidBySender}
                  onChange={(e) => setToBePaidBySender(e.target.value)}
                  placeholder="np. Przewoźne, opłaty celne"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  20. Do zapłacenia przez — Odbiorca
                </label>
                <input
                  type="text"
                  value={toBePaidByConsignee}
                  onChange={(e) => setToBePaidByConsignee(e.target.value)}
                  placeholder="np. Brak / dopłata postoju"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  24. Godzina przyjazdu (opcjonalnie)
                </label>
                <input
                  type="text"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  placeholder="np. 08:30 (puste = linia do wpisu)"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                  24. Godzina odjazdu (opcjonalnie)
                </label>
                <input
                  type="text"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  placeholder="np. 10:15 (puste = linia do wpisu)"
                  className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Live Scaled A4 Preview */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-24 ${
            mobileView === "edit" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA6B8]">
            <span className="font-bold text-slate-700 dark:text-[#C5CDD9]">Podgląd listu CMR A4 na żywo</span>
            <span className="tabular-nums">Format 210 × 297 mm</span>
          </div>
          <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-100/70 dark:bg-[#141923] p-2 sm:p-3">
            <ScaledA4Preview>{renderCmrSheet(copyType)}</ScaledA4Preview>
          </div>
        </div>
      </div>

      {/* Hidden 1:1 Sheets for Single & 4-Copy Bundle Export */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        {renderCmrSheet(copyType, exportRef)}
        {renderCmrSheet("red", redRef)}
        {renderCmrSheet("blue", blueRef)}
        {renderCmrSheet("green", greenRef)}
        {renderCmrSheet("black", blackRef)}
      </div>

      <MobileA4PreviewSheet
        triggerLabel="Podgląd CMR"
        title={`CMR ${cmrNumber}`}
        onDownloadPdf={handleExportPDF}
        onDownloadJpg={handleExportJPG}
        busy={exporting === "bundle" ? "pdf" : exporting}
      >
        {renderCmrSheet(copyType)}
      </MobileA4PreviewSheet>

      <StampCreatorModal
        open={stampModalOpen}
        onClose={() => setStampModalOpen(false)}
        onApply={(pngDataUrl) => setStampDataUrl(pngDataUrl)}
        initialCompany={sender.split("\n")[0] || ""}
        initialAddress={sender.split("\n")[1] || ""}
        initialNip={sender.split("\n")[2] || ""}
      />

      <SaveToast
        message={saveError || (savedProfile ? "Profil CMR zapisany w Moim Biurku" : null)}
        variant={saveError ? "error" : "success"}
        actionLabel={saveError ? undefined : "Otwórz Biurko"}
        onAction={saveError ? undefined : () => router.push("/#moje-biurko")}
        onDismiss={() => {
          setSavedProfile(false);
          setSaveError(null);
        }}
      />
    </div>
  );
}
