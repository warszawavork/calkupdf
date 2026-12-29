"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Box,
  Download,
  Grid2x2,
  Image as ImageIcon,
  Info,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { computeTileNeeds } from "@/lib/constructionMath";
import {
  computeRoomDiagramGeometry,
  computeSurfaceNetM2,
  formatDimMeters,
} from "@/lib/roomVisualizerMath";
import { formatCurrency } from "@/lib/formatters";
import { buildCalcScenarioId, saveCalcToDesk } from "@/lib/calcStorage";
import { buildSketchPathD, type SketchStroke } from "./RoomVisualizer3D";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";
import { AdSlot } from "./AdSlot";
import { ScaledA4Preview } from "./ScaledA4Preview";

const RoomVisualizer3D = dynamic(
  () => import("./RoomVisualizer3D").then((m) => m.RoomVisualizer3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] items-center justify-center rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] text-xs font-semibold text-[#4E5866]">
        Ładowanie podglądu 3D pomieszczenia...
      </div>
    ),
  }
);

interface Surface {
  id: string;
  name: string;
  widthM: number;
  heightM: number;
  deductM2: number;
}

interface TileCalculatorProps {
  onBack: () => void;
  onTransferToOffer: (items: OfferItem[]) => void;
}

const TILE_PRESETS = [
  { label: "60 × 60 cm", w: 60, h: 60, boxM2: 1.44 },
  { label: "60 × 120 cm", w: 60, h: 120, boxM2: 1.44 },
  { label: "30 × 60 cm", w: 30, h: 60, boxM2: 1.08 },
  { label: "30 × 30 cm", w: 30, h: 30, boxM2: 1.0 },
];

const fmtIntPln = (value: number) =>
  formatCurrency("PLN", Math.round(value), { alwaysTwoDecimals: false });

export function TileCalculator({
  onBack,
  onTransferToOffer,
}: TileCalculatorProps) {
  const [projectName, setProjectName] = useState("Łazienka główna");
  const [activeSurfaceId, setActiveSurfaceId] = useState<string | null>("s1");
  const [surfaces, setSurfaces] = useState<Surface[]>([
    { id: "s1", name: "Ściana 1", widthM: 3.2, heightM: 2.6, deductM2: 1.6 },
    { id: "s2", name: "Ściana 2", widthM: 2.4, heightM: 2.6, deductM2: 0 },
    { id: "s3", name: "Ściana 3", widthM: 3.2, heightM: 2.6, deductM2: 0 },
    { id: "s4", name: "Ściana 4", widthM: 2.4, heightM: 2.6, deductM2: 0.8 },
    { id: "s5", name: "Podłoga", widthM: 3.2, heightM: 2.4, deductM2: 0 },
  ]);

  const [tileWidthCm, setTileWidthCm] = useState(60);
  const [tileHeightCm, setTileHeightCm] = useState(60);
  const [wastePercent, setWastePercent] = useState(10);
  const [boxAreaM2, setBoxAreaM2] = useState(1.44);
  const [pricePerM2, setPricePerM2] = useState(129);

  // Editable adhesive (klej) & grout (fuga) settings
  const [includeGlue, setIncludeGlue] = useState(true);
  const [glueKgPerM2, setGlueKgPerM2] = useState(5);
  const [glueBagKg, setGlueBagKg] = useState(25);
  const [gluePricePerBag, setGluePricePerBag] = useState(59);

  const [includeGrout, setIncludeGrout] = useState(true);
  const [groutKgPerM2, setGroutKgPerM2] = useState(0.5);
  const [groutPackKg, setGroutPackKg] = useState(2);
  const [groutPricePerPack, setGroutPricePerPack] = useState(38);

  // PDF print options: 3D visualization + detailed per-wall breakdown + manual notes + 3D sketch
  const [include3dInPdf, setInclude3dInPdf] = useState(true);
  const [includeWallDetailsInPdf, setIncludeWallDetailsInPdf] = useState(true);
  const [customPdfNotes, setCustomPdfNotes] = useState("");
  const [sketchStrokes, setSketchStrokes] = useState<SketchStroke[]>([]);

  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);

  const exportRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(1);

  const calc = computeTileNeeds({
    surfaces,
    tileWidthCm,
    tileHeightCm,
    wastePercent,
    boxAreaM2,
    pricePerM2,
    includeGlue,
    glueKgPerM2,
    glueBagKg,
    gluePricePerBag,
    includeGrout,
    groutKgPerM2,
    groutPackKg,
    groutPricePerPack,
  });

  const surfaceRows = surfaces.map((s, idx) => ({
    ...s,
    raw: calc.surfaceRows[idx]?.raw ?? 0,
    net: calc.surfaceRows[idx]?.net ?? 0,
    withWaste: calc.surfaceRows[idx]?.withWaste ?? 0,
    tilesCount: calc.surfaceRows[idx]?.tilesCount ?? 0,
    boxesNeeded: calc.surfaceRows[idx]?.boxesNeeded ?? 0,
    glueKg: calc.surfaceRows[idx]?.glueKg ?? 0,
    groutKg: calc.surfaceRows[idx]?.groutKg ?? 0,
  }));

  const pdfDiagram = useMemo(
    () => computeRoomDiagramGeometry(surfaces, tileWidthCm, tileHeightCm),
    [surfaces, tileWidthCm, tileHeightCm]
  );

  const hasSecondPdfPage =
    include3dInPdf || includeWallDetailsInPdf || customPdfNotes.trim().length > 0;
  const pdfTotalPages = hasSecondPdfPage ? 2 : 1;

  const addSurface = () => {
    const id = `surf-${nextIdRef.current++}`;
    setSurfaces((prev) => [
      ...prev,
      {
        id,
        name: `Ściana ${prev.length + 1}`,
        widthM: 2.5,
        heightM: 2.6,
        deductM2: 0,
      },
    ]);
  };

  const updateSurface = (id: string, patch: Partial<Surface>) => {
    setSurfaces((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const removeSurface = (id: string) => {
    setSurfaces((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: buildCalcScenarioId("tiles", projectName),
      toolSlug: "tiles",
      title: `Płytki · ${projectName || "Projekt"}`,
      meta: `${calc.boxesNeeded} paczek (${calc.purchasedM2.toFixed(1)} m²) · Razem ${fmtIntPln(calc.totalMaterialCost)}`,
      href: "/kalkulator-plytek",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setUiError(null);
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(
        exportRef.current,
        `kalkulator_plytek_${projectName}`
      );
    } catch (err) {
      console.error(err);
      setUiError("Nie udało się wygenerować PDF. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setUiError(null);
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(
        exportRef.current,
        `kalkulator_plytek_${projectName}`
      );
    } catch (err) {
      console.error(err);
      setUiError("Nie udało się wygenerować JPG. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  const handleSendToOffer = () => {
    const baseId = nextIdRef.current;
    nextIdRef.current += 3;
    const items: OfferItem[] = [
      {
        id: `tile-${baseId}`,
        title: `Płytki ${tileWidthCm}×${tileHeightCm} cm - ${projectName}`,
        description: `Powierzchnia netto ${calc.totalNetM2.toFixed(2)} m² + odpad ${wastePercent}% = ${calc.boxesNeeded} paczek (${calc.purchasedM2.toFixed(2)} m²)`,
        quantity: Number(calc.purchasedM2.toFixed(2)),
        unit: "m²",
        netPrice: pricePerM2 > 0 ? pricePerM2 : 120,
        vatRate: 23,
      },
    ];
    if (includeGlue && calc.glueBagsNeeded > 0) {
      items.push({
        id: `tile-${baseId + 1}`,
        title: `Klej do płytek (worki ${calc.glueBagKg} kg)`,
        description: `Zużycie ${glueKgPerM2} kg/m² · łącznie ok. ${calc.glueKg} kg kleju`,
        quantity: calc.glueBagsNeeded,
        unit: "worków",
        netPrice: gluePricePerBag > 0 ? gluePricePerBag : 59,
        vatRate: 23,
      });
    }
    if (includeGrout && calc.groutPacksNeeded > 0) {
      items.push({
        id: `tile-${baseId + 2}`,
        title: `Fuga do płytek (opak. ${calc.groutPackKg} kg)`,
        description: `Zużycie ${groutKgPerM2} kg/m² · łącznie ok. ${calc.groutKg} kg fugi`,
        quantity: calc.groutPacksNeeded,
        unit: "opak.",
        netPrice: groutPricePerPack > 0 ? groutPricePerPack : 38,
        vatRate: 23,
      });
    }
    onTransferToOffer(items);
  };

  const renderPdfA4Pages = (prefix: string) => (
    <div
      style={{
        width: "794px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        backgroundColor: "#FFFFFF",
      }}
    >
          {/* PAGE 1: Summary, Shopping List & Cost Breakdown (Płytki + Klej + Fuga) */}
          <div
            data-a4-page="true"
            data-a4-native-footer="true"
            style={{
              width: "794px",
              height: "1123px",
              backgroundColor: "#FFFFFF",
              color: "#20252B",
              fontFamily:
                'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflow: "hidden",
              boxSizing: "border-box",
            }}
          >
            <div style={{ height: "7px", backgroundColor: "#E98636", flexShrink: 0 }} />
            <div style={{ padding: "32px 44px 20px 44px", flex: 1 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  borderBottom: "2px solid #20252B",
                  paddingBottom: "16px",
                }}
              >
                <div>
                  <div style={{ fontSize: "21px", fontWeight: 800 }}>
                    KALKULACJA PŁYTEK, KLEJU I FUGI
                  </div>
                  <div
                    style={{
                      fontSize: "13px",
                      color: "#A94D0E",
                      fontWeight: 700,
                      marginTop: "4px",
                    }}
                  >
                    Projekt: {projectName}
                  </div>
                </div>
                <div
                  style={{
                    backgroundColor: "#20252B",
                    color: "#FFFFFF",
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "6px 14px",
                    borderRadius: "6px",
                  }}
                >
                  CALCUPDF.COM
                </div>
              </div>

              <div
                style={{
                  marginTop: "20px",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 1fr",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    border: "1.5px solid #E98636",
                    borderRadius: "8px",
                    padding: "13px",
                    backgroundColor: "#FDF1E5",
                  }}
                >
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#A94D0E" }}>
                    DO ZAKUPU (PACZKI)
                  </div>
                  <div style={{ fontSize: "23px", fontWeight: 800, marginTop: "4px" }}>
                    {calc.boxesNeeded} paczek
                  </div>
                  <div style={{ fontSize: "11px", color: "#4E5866" }}>
                    ({calc.purchasedM2.toFixed(2).replace(".", ",")} m² łącznie)
                  </div>
                </div>

                <div
                  style={{
                    border: "1px solid #D8D2C8",
                    borderRadius: "8px",
                    padding: "13px",
                    backgroundColor: "#F6F3EE",
                  }}
                >
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#4E5866" }}>
                    FORMAT PŁYTKI / ODPAD
                  </div>
                  <div style={{ fontSize: "20px", fontWeight: 800, marginTop: "4px" }}>
                    {tileWidthCm} × {tileHeightCm} cm
                  </div>
                  <div style={{ fontSize: "11px", color: "#4E5866" }}>
                    Odpad: +{wastePercent}% · ok. {calc.tilesCount} szt.
                  </div>
                </div>

                <div
                  style={{
                    border: "1px solid #D8D2C8",
                    borderRadius: "8px",
                    padding: "13px",
                    backgroundColor: "#F6F3EE",
                  }}
                >
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#4E5866" }}>
                    KLEJ I FUGA
                  </div>
                  <div style={{ fontSize: "17px", fontWeight: 800, marginTop: "4px" }}>
                    {includeGlue ? `${calc.glueBagsNeeded} worków (${calc.glueBagKg} kg)` : "Bez kleju"}
                  </div>
                  <div style={{ fontSize: "11px", color: "#4E5866" }}>
                    {includeGrout
                      ? `Fuga: ${calc.groutPacksNeeded} opak. (${calc.groutKg} kg)`
                      : "Bez fugi"}
                  </div>
                </div>
              </div>

              {/* Shopping & Cost Table */}
              <div style={{ marginTop: "22px" }}>
                <div style={{ fontSize: "13px", fontWeight: 800, marginBottom: "8px" }}>
                  Lista zakupów i zestawienie kosztów materiałów
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "11px",
                    border: "1px solid #D8D2C8",
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: "#F6F3EE", borderBottom: "1.5px solid #D8D2C8" }}>
                      <th style={{ padding: "8px 10px", textAlign: "left" }}>Materiał</th>
                      <th style={{ padding: "8px 10px", textAlign: "right" }}>Ilość do zakupu</th>
                      <th style={{ padding: "8px 10px", textAlign: "right" }}>Cena jedn.</th>
                      <th style={{ padding: "8px 10px", textAlign: "right" }}>Wartość</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: "1px solid #E5E0D8" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 700 }}>
                        Płytki {tileWidthCm}×{tileHeightCm} cm ({calc.boxesNeeded} paczek po {boxAreaM2} m²)
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        {calc.purchasedM2.toFixed(2).replace(".", ",")} m²
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        {pricePerM2 > 0 ? `${pricePerM2} zł/m²` : "-"}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700 }}>
                        {pricePerM2 > 0 ? fmtIntPln(calc.estimatedCost) : "-"}
                      </td>
                    </tr>
                    {includeGlue && (
                      <tr style={{ borderBottom: "1px solid #E5E0D8" }}>
                        <td style={{ padding: "8px 10px", fontWeight: 700 }}>
                          Klej do płytek (zużycie {glueKgPerM2} kg/m², łącznie ok. {calc.glueKg} kg)
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "right" }}>
                          {calc.glueBagsNeeded} worków ({calc.glueBagKg} kg)
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "right" }}>
                          {gluePricePerBag > 0 ? `${gluePricePerBag} zł/worek` : "-"}
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700 }}>
                          {gluePricePerBag > 0 ? fmtIntPln(calc.glueCost) : "-"}
                        </td>
                      </tr>
                    )}
                    {includeGrout && (
                      <tr style={{ borderBottom: "1px solid #E5E0D8" }}>
                        <td style={{ padding: "8px 10px", fontWeight: 700 }}>
                          Fuga do płytek (zużycie {groutKgPerM2} kg/m², łącznie ok. {calc.groutKg} kg)
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "right" }}>
                          {calc.groutPacksNeeded} opak. ({calc.groutPackKg} kg)
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "right" }}>
                          {groutPricePerPack > 0 ? `${groutPricePerPack} zł/opak.` : "-"}
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700 }}>
                          {groutPricePerPack > 0 ? fmtIntPln(calc.groutCost) : "-"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {calc.totalMaterialCost > 0 && (
                  <div
                    style={{
                      marginTop: "12px",
                      border: "1.5px solid #20252B",
                      borderRadius: "8px",
                      padding: "12px 16px",
                      backgroundColor: "#DCE8E6",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontSize: "12.5px", fontWeight: 800, color: "#1F4E4A" }}>
                      ŁĄCZNY SZACOWANY KOSZT MATERIAŁÓW (PŁYTKI + KLEJ + FUGA):
                    </span>
                    <span style={{ fontSize: "18px", fontWeight: 800, color: "#1F4E4A" }}>
                      {fmtIntPln(calc.totalMaterialCost)}
                    </span>
                  </div>
                )}
              </div>

              {/* Compact Surfaces Summary Table */}
              <div style={{ marginTop: "22px" }}>
                <div style={{ fontSize: "13px", fontWeight: 800, marginBottom: "8px" }}>
                  Zestawienie zmierzonych powierzchni ({surfaceRows.length})
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "11px",
                    border: "1px solid #D8D2C8",
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: "#F6F3EE", borderBottom: "1.5px solid #D8D2C8" }}>
                      <th style={{ padding: "7px 10px", textAlign: "left" }}>Powierzchnia</th>
                      <th style={{ padding: "7px 10px", textAlign: "right" }}>Wymiary (m)</th>
                      <th style={{ padding: "7px 10px", textAlign: "right" }}>Otwory (-m²)</th>
                      <th style={{ padding: "7px 10px", textAlign: "right" }}>Netto (m²)</th>
                      <th style={{ padding: "7px 10px", textAlign: "right" }}>Z odpadem (+{wastePercent}%)</th>
                      <th style={{ padding: "7px 10px", textAlign: "right" }}>Płytki (szt.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {surfaceRows.map((s) => (
                      <tr key={s.id} style={{ borderBottom: "1px solid #E5E0D8" }}>
                        <td style={{ padding: "7px 10px", fontWeight: 700 }}>{s.name}</td>
                        <td style={{ padding: "7px 10px", textAlign: "right" }}>
                          {s.widthM} × {s.heightM} m
                        </td>
                        <td style={{ padding: "7px 10px", textAlign: "right" }}>
                          -{s.deductM2} m²
                        </td>
                        <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 700 }}>
                          {s.net.toFixed(2).replace(".", ",")} m²
                        </td>
                        <td style={{ padding: "7px 10px", textAlign: "right" }}>
                          {s.withWaste.toFixed(2).replace(".", ",")} m²
                        </td>
                        <td style={{ padding: "7px 10px", textAlign: "right" }}>
                          ok. {s.tilesCount} szt.
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div
              style={{
                padding: "12px 44px",
                borderTop: "1px solid #E5E0D8",
                fontSize: "10px",
                color: "#4E5866",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>Wygenerowano w CalcuPDF · {projectName}</span>
              <span style={{ fontWeight: 700, color: "#A94D0E" }}>
                Strona 1 z {pdfTotalPages}
              </span>
            </div>
          </div>

          {/* PAGE 2: Print-Ready 3D Visualization + Detailed Per-Wall Description */}
          {hasSecondPdfPage && (
            <div
              data-a4-page="true"
              data-a4-native-footer="true"
              style={{
                width: "794px",
                height: "1123px",
                backgroundColor: "#FFFFFF",
                color: "#20252B",
                fontFamily:
                  'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                overflow: "hidden",
                boxSizing: "border-box",
              }}
            >
              <div style={{ height: "7px", backgroundColor: "#E98636", flexShrink: 0 }} />
              <div style={{ padding: "28px 44px 20px 44px", flex: 1 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderBottom: "1.5px solid #20252B",
                    paddingBottom: "12px",
                    marginBottom: "18px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "17px", fontWeight: 800 }}>
                      WIZUALIZACJA 3D I SZCZEGÓŁOWY OPIS ŚCIAN
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#A94D0E", fontWeight: 700, marginTop: "2px" }}>
                      Projekt: {projectName} · Format płytek: {tileWidthCm} × {tileHeightCm} cm · Wymiary:{" "}
                      {formatDimMeters(pdfDiagram.rawLengthM)} × {formatDimMeters(pdfDiagram.rawDepthM)} × h{" "}
                      {formatDimMeters(pdfDiagram.rawHeightM)}
                    </div>
                  </div>
                  <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#4E5866" }}>
                    Strona 2 z {pdfTotalPages}
                  </div>
                </div>

                {/* Crisp Vector 3D Isometric Room Diagram for Print */}
                {include3dInPdf && pdfDiagram.hasSurfaces && (
                  <div
                    style={{
                      borderRadius: "12px",
                      border: "1.5px solid #CBD5E1",
                      backgroundColor: "#20252B",
                      padding: "16px",
                      marginBottom: "20px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "8px",
                        fontSize: "10.5px",
                        fontWeight: 700,
                        color: "#F3BA83",
                      }}
                    >
                      <span>WIZUALIZACJA IZOMETRYCZNA 3D POMIESZCZENIA</span>
                      <span style={{ color: "#CBD5E1" }}>
                        Suma netto: {pdfDiagram.totalNetM2.toFixed(2).replace(".", ",")} m²
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 400 265"
                      width="100%"
                      height="290"
                      style={{ display: "block", backgroundColor: "#181C21", borderRadius: "8px" }}
                    >
                      <defs>
                        <pattern
                          id={`${prefix}-pdfTileGrid3d`}
                          width={pdfDiagram.tilePatternWidthPx}
                          height={pdfDiagram.tilePatternHeightPx}
                          patternUnits="userSpaceOnUse"
                        >
                          <path
                            d={`M ${pdfDiagram.tilePatternWidthPx} 0 L 0 0 0 ${pdfDiagram.tilePatternHeightPx}`}
                            fill="none"
                            stroke="rgba(255,255,255,0.18)"
                            strokeWidth="0.65"
                          />
                        </pattern>
                      </defs>
                      <polygon
                        points={pdfDiagram.floor.shadowPointsAttr}
                        fill="#000000"
                        fillOpacity="0.38"
                      />
                      {[
                        { wall: pdfDiagram.backLeftWall, fill: "#303741" },
                        { wall: pdfDiagram.backRightWall, fill: "#272D35" },
                      ].map(({ wall, fill }, idx) =>
                        wall ? (
                          <g key={`bw-${idx}`}>
                            <polygon
                              points={wall.quad.pointsAttr}
                              fill={fill}
                              stroke="#94A3B8"
                              strokeWidth="1.2"
                            />
                            <polygon points={wall.quad.pointsAttr} fill={`url(#${prefix}-pdfTileGrid3d)`} />
                            {wall.cutout && (
                              <polygon
                                points={wall.cutout.pointsAttr}
                                fill="#171B20"
                                fillOpacity="0.65"
                                stroke="#CBD5E1"
                                strokeWidth="1"
                                strokeDasharray="3 2"
                              />
                            )}
                            <text
                              x={wall.quad.center.x}
                              y={wall.quad.center.y - 4}
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize="10"
                              fontWeight="800"
                            >
                              {wall.surface.name.slice(0, 14)}
                            </text>
                            <text
                              x={wall.quad.center.x}
                              y={wall.quad.center.y + 9}
                              textAnchor="middle"
                              fill="#F3BA83"
                              fontSize="9"
                              fontWeight="700"
                            >
                              {computeSurfaceNetM2(wall.surface).toFixed(1).replace(".", ",")} m²
                            </text>
                          </g>
                        ) : null
                      )}

                      {/* Floor */}
                      <polygon
                        points={pdfDiagram.floor.quad.pointsAttr}
                        fill="#3B434F"
                        stroke="#94A3B8"
                        strokeWidth="1.2"
                      />
                      <polygon points={pdfDiagram.floor.quad.pointsAttr} fill={`url(#${prefix}-pdfTileGrid3d)`} />
                      <text
                        x={pdfDiagram.floor.quad.center.x}
                        y={pdfDiagram.floor.quad.center.y - 7}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10"
                        fontWeight="800"
                      >
                        {pdfDiagram.floor.surface ? pdfDiagram.floor.surface.name : "Podłoga"}
                      </text>
                      <text
                        x={pdfDiagram.floor.quad.center.x}
                        y={pdfDiagram.floor.quad.center.y + 6}
                        textAnchor="middle"
                        fill="#F3BA83"
                        fontSize="9"
                        fontWeight="700"
                      >
                        {pdfDiagram.floor.surface
                          ? `${computeSurfaceNetM2(pdfDiagram.floor.surface).toFixed(1).replace(".", ",")} m²`
                          : "-"}
                      </text>

                      {/* Front Cutaway Walls Labels */}
                      {[pdfDiagram.frontLeftWall, pdfDiagram.frontRightWall].map((wall, idx) => {
                        if (!wall) return null;
                        const pillW = 94;
                        const pillH = 19;
                        const xShift = wall.role === "front-left" ? -30 : 30;
                        const pillX = Math.max(
                          8,
                          Math.min(400 - pillW - 8, wall.quad.center.x - pillW / 2 + xShift)
                        );
                        const pillY = Math.max(22, Math.min(226, wall.quad.center.y + 22));
                        return (
                          <g key={`fw-${idx}`}>
                            <polygon
                              points={wall.quad.pointsAttr}
                              fill="#94A3B8"
                              fillOpacity="0.08"
                              stroke="#647080"
                              strokeWidth="1"
                              strokeDasharray="4 3"
                            />
                            <rect
                              x={pillX}
                              y={pillY}
                              width={pillW}
                              height={pillH}
                              rx="6"
                              fill="#171B20"
                              stroke="#E98636"
                              strokeWidth="1"
                            />
                            <text
                              x={pillX + pillW / 2}
                              y={pillY + 12.5}
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize="8.5"
                              fontWeight="700"
                            >
                              {wall.surface.name.slice(0, 10)} ·{" "}
                              {computeSurfaceNetM2(wall.surface).toFixed(1).replace(".", ",")} m²
                            </text>
                          </g>
                        );
                      })}
                      {sketchStrokes.length > 0 && (
                        <g>
                          {sketchStrokes.map((st) => (
                            <path
                              key={`pdf-${st.id}`}
                              d={buildSketchPathD(st.points)}
                              fill="none"
                              stroke={st.color}
                              strokeWidth={st.width}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          ))}
                        </g>
                      )}
                    </svg>
                  </div>
                )}

                {customPdfNotes.trim().length > 0 && (
                  <div
                    style={{
                      borderRadius: "10px",
                      border: "1px solid #F1C9A3",
                      backgroundColor: "#FDF6EE",
                      padding: "12px 14px",
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 800,
                        color: "#A94D0E",
                        textTransform: "uppercase",
                        marginBottom: "4px",
                      }}
                    >
                      Dodatkowe uwagi i ustalenia ręczne
                    </div>
                    <div
                      style={{
                        fontSize: "11.5px",
                        lineHeight: 1.5,
                        color: "#20252B",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {customPdfNotes.trim()}
                    </div>
                  </div>
                )}

                {/* Detailed Per-Wall & Floor Breakdown Cards */}
                {includeWallDetailsInPdf && (
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 800, marginBottom: "10px" }}>
                      Szczegółowy opis każdej ściany i podłogi ({surfaceRows.length} powierzchni)
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "10px",
                      }}
                    >
                      {surfaceRows.map((s, idx) => (
                        <div
                          key={s.id}
                          style={{
                            border: "1px solid #CBD5E1",
                            borderLeft: "3.5px solid #E98636",
                            borderRadius: "8px",
                            padding: "10px 12px",
                            backgroundColor: "#F8FAFC",
                            fontSize: "10.5px",
                            lineHeight: 1.45,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: "4px",
                            }}
                          >
                            <strong style={{ fontSize: "11.5px", color: "#0F172A" }}>
                              {idx + 1}. {s.name}
                            </strong>
                            <span
                              style={{
                                fontWeight: 800,
                                color: "#A94D0E",
                                fontSize: "11px",
                              }}
                            >
                              {s.net.toFixed(2).replace(".", ",")} m² netto
                            </span>
                          </div>
                          <div style={{ color: "#475569" }}>
                            Wymiary: <strong>{s.widthM} m × {s.heightM} m</strong> (brutto{" "}
                            {s.raw.toFixed(2).replace(".", ",")} m²
                            {s.deductM2 > 0
                              ? `, odjęto otwory -${s.deductM2.toFixed(2).replace(".", ",")} m²`
                              : ", bez odliczeń otworów"}
                            )
                          </div>
                          <div style={{ color: "#334155", marginTop: "3px" }}>
                            Z zapasem +{wastePercent}%:{" "}
                            <strong>{s.withWaste.toFixed(2).replace(".", ",")} m²</strong> ·{" "}
                            <strong>ok. {s.tilesCount} płytek</strong> (~{s.boxesNeeded} pacz.)
                          </div>
                          {(includeGlue || includeGrout) && (
                            <div style={{ color: "#1F4E4A", marginTop: "3px", fontWeight: 600 }}>
                              {includeGlue ? `Klej: ok. ${s.glueKg} kg` : ""}
                              {includeGlue && includeGrout ? " · " : ""}
                              {includeGrout ? `Fuga: ok. ${s.groutKg} kg` : ""}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: "12px 44px",
                  borderTop: "1px solid #E5E0D8",
                  fontSize: "10px",
                  color: "#4E5866",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>Wygenerowano w CalcuPDF · Wizualizacja 3D i opis ścian</span>
                <span style={{ fontWeight: 700, color: "#A94D0E" }}>
                  Strona 2 z {pdfTotalPages}
                </span>
              </div>
            </div>
          )}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow="Wykończenie wnętrz · Podgląd 3D, cennik kleju i fugi oraz PDF"
        title="Kalkulator Płytek → PDF / JPG"
        description="Policz metraż, odpad, paczki, klej i fugę z własnymi cenami - pobierz wielostronicowy PDF A4 z wizualizacją 3D i opisem każdej ściany lub przenieś prosto do oferty."
        onBack={onBack}
        onSave={handleSaveToDesk}
        saved={savedNotice}
        onExportJPG={handleExportJPG}
        jpgLabel="Pobierz JPG"
        onExportPDF={handleExportPDF}
        pdfLabel={hasSecondPdfPage ? "Pobierz PDF A4 (2 str.)" : "Pobierz PDF A4"}
        exporting={exporting}
      />

      {uiError && (
        <div
          role="alert"
          className="mb-5 inline-flex items-center gap-3 rounded-xl border border-[#F1C9A3] bg-[#FDF1E5] px-4 py-2.5 text-xs font-semibold text-[#A94D0E]"
        >
          <span>{uiError}</span>
          <button
            type="button"
            onClick={() => setUiError(null)}
            className="underline cursor-pointer"
          >
            Zamknij
          </button>
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        {/* LEFT: Inputs */}
        <div className="space-y-5 min-w-0">
          {/* 1. Project Name & Surfaces */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-[#20252B]">
                  1. Powierzchnie (ściany i podłoga)
                </h2>
                <p className="mt-0.5 text-xs text-[#4E5866]">
                  Podaj szerokość i wysokość w metrach. Opcjonalnie odejmij otwory (np. drzwi 1,6 m², okno).
                </p>
              </div>
              <button
                type="button"
                onClick={addSurface}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2E353E] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#E98636]" />
                Dodaj ścianę / podłogę
              </button>
            </div>

            <div className="mb-4">
              <label
                htmlFor="tile-project-name"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Nazwa pomieszczenia / projektu (na wydruk PDF)
              </label>
              <input
                id="tile-project-name"
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="min-h-[44px] w-full max-w-md rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-2.5">
              {surfaceRows.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setActiveSurfaceId(s.id)}
                  className={`grid grid-cols-1 gap-2.5 rounded-2xl border p-3 sm:grid-cols-[1fr_92px_92px_100px_76px_40px] items-end transition-colors ${
                    activeSurfaceId === s.id
                      ? "border-[#E98636] bg-[#FDF1E5]/65"
                      : "border-[#20252B]/10 bg-[#FAF8F4] hover:border-[#20252B]/25"
                  }`}
                >
                  <div>
                    <label
                      htmlFor={`tile-surf-name-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Nazwa
                    </label>
                    <input
                      id={`tile-surf-name-${s.id}`}
                      type="text"
                      value={s.name}
                      onChange={(e) => updateSurface(s.id, { name: e.target.value })}
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-medium text-[#20252B] focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`tile-surf-w-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Szer. (m)
                    </label>
                    <input
                      id={`tile-surf-w-${s.id}`}
                      type="number"
                      min={0}
                      step="0.05"
                      value={s.widthM}
                      onChange={(e) =>
                        updateSurface(s.id, { widthM: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`tile-surf-h-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Wys./Dł. (m)
                    </label>
                    <input
                      id={`tile-surf-h-${s.id}`}
                      type="number"
                      min={0}
                      step="0.05"
                      value={s.heightM}
                      onChange={(e) =>
                        updateSurface(s.id, { heightM: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`tile-surf-ded-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Otwory (-m²)
                    </label>
                    <input
                      id={`tile-surf-ded-${s.id}`}
                      type="number"
                      min={0}
                      step="0.1"
                      value={s.deductM2}
                      onChange={(e) =>
                        updateSurface(s.id, { deductM2: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div className="pb-2 text-right text-xs font-extrabold text-[#20252B] tabular-nums">
                    {s.net.toFixed(2).replace(".", ",")} m²
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSurface(s.id);
                    }}
                    aria-label={`Usuń ${s.name}`}
                    title={`Usuń ${s.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#20252B]/12 bg-white text-[#4E5866] transition-colors hover:border-[#B42318]/40 hover:bg-[#FEF3F2] hover:text-[#B42318] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Tile format, waste & box */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
            <h2 className="mb-4 text-sm font-extrabold tracking-tight text-[#20252B]">
              2. Format płytki, odpad i cennik płytek
            </h2>

            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Popularne formaty płytek">
              {TILE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={tileWidthCm === p.w && tileHeightCm === p.h}
                  onClick={() => {
                    setTileWidthCm(p.w);
                    setTileHeightCm(p.h);
                    setBoxAreaM2(p.boxM2);
                  }}
                  className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    tileWidthCm === p.w && tileHeightCm === p.h
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <div>
                <label
                  htmlFor="tile-width-cm"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Szer. płytki (cm)
                </label>
                <input
                  id="tile-width-cm"
                  type="number"
                  min={1}
                  value={tileWidthCm}
                  onChange={(e) => setTileWidthCm(Math.max(1, parseFloat(e.target.value) || 1))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-height-cm"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Wys. płytki (cm)
                </label>
                <input
                  id="tile-height-cm"
                  type="number"
                  min={1}
                  value={tileHeightCm}
                  onChange={(e) => setTileHeightCm(Math.max(1, parseFloat(e.target.value) || 1))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-waste-pct"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Odpad (%)
                </label>
                <input
                  id="tile-waste-pct"
                  type="number"
                  min={0}
                  max={40}
                  value={wastePercent}
                  onChange={(e) =>
                    setWastePercent(Math.max(0, Math.min(40, parseFloat(e.target.value) || 0)))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-box-m2"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  m² w paczce
                </label>
                <input
                  id="tile-box-m2"
                  type="number"
                  min={0.1}
                  step="0.01"
                  value={boxAreaM2}
                  onChange={(e) => setBoxAreaM2(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-price-m2"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Cena płytek (zł/m²)
                </label>
                <input
                  id="tile-price-m2"
                  type="number"
                  min={0}
                  step="1"
                  value={pricePerM2}
                  onChange={(e) => setPricePerM2(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 3. Klej i fuga - ustawienia zużycia i cennik */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
            <div className="mb-4">
              <h2 className="text-sm font-extrabold tracking-tight text-[#20252B]">
                3. Klej i fuga - ustawienia zużycia i cennik
              </h2>
              <p className="mt-0.5 text-xs text-[#4E5866]">
                Dostosuj wydajność, wielkość opakowań oraz ceny kleju i fugi - koszty przeliczają się automatycznie w podsumowaniu i PDF.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Adhesive (Klej) */}
              <div
                className={`rounded-2xl border p-4 transition-colors ${
                  includeGlue
                    ? "border-[#E98636]/40 bg-[#FDF1E5]/35"
                    : "border-[#20252B]/10 bg-[#FAF8F4] opacity-70"
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#20252B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeGlue}
                      onChange={(e) => setIncludeGlue(e.target.checked)}
                      className="h-4 w-4 accent-[#E98636]"
                    />
                    <span>Uwzględnij klej do płytek</span>
                  </label>
                  {includeGlue && (
                    <span className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#A94D0E] tabular-nums border border-[#E98636]/30">
                      {calc.glueBagsNeeded} worków · {fmtIntPln(calc.glueCost)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="tile-glue-kg-m2"
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Zużycie (kg/m²)
                    </label>
                    <input
                      id="tile-glue-kg-m2"
                      type="number"
                      min={0}
                      step="0.5"
                      disabled={!includeGlue}
                      value={glueKgPerM2}
                      onChange={(e) =>
                        setGlueKgPerM2(Math.max(0, parseFloat(e.target.value) || 0))
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tile-glue-bag-kg"
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Worek (kg)
                    </label>
                    <input
                      id="tile-glue-bag-kg"
                      type="number"
                      min={1}
                      step="1"
                      disabled={!includeGlue}
                      value={glueBagKg}
                      onChange={(e) =>
                        setGlueBagKg(Math.max(1, parseFloat(e.target.value) || 25))
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tile-glue-price"
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Cena (zł/worek)
                    </label>
                    <input
                      id="tile-glue-price"
                      type="number"
                      min={0}
                      step="1"
                      disabled={!includeGlue}
                      value={gluePricePerBag}
                      onChange={(e) =>
                        setGluePricePerBag(Math.max(0, parseFloat(e.target.value) || 0))
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>

              {/* Grout (Fuga) */}
              <div
                className={`rounded-2xl border p-4 transition-colors ${
                  includeGrout
                    ? "border-[#1F4E4A]/30 bg-[#DCE8E6]/35"
                    : "border-[#20252B]/10 bg-[#FAF8F4] opacity-70"
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#20252B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeGrout}
                      onChange={(e) => setIncludeGrout(e.target.checked)}
                      className="h-4 w-4 accent-[#1F4E4A]"
                    />
                    <span>Uwzględnij fugę</span>
                  </label>
                  {includeGrout && (
                    <span className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#1F4E4A] tabular-nums border border-[#1F4E4A]/25">
                      {calc.groutPacksNeeded} opak. · {fmtIntPln(calc.groutCost)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="tile-grout-kg-m2"
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Zużycie (kg/m²)
                    </label>
                    <input
                      id="tile-grout-kg-m2"
                      type="number"
                      min={0}
                      step="0.1"
                      disabled={!includeGrout}
                      value={groutKgPerM2}
                      onChange={(e) =>
                        setGroutKgPerM2(Math.max(0, parseFloat(e.target.value) || 0))
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tile-grout-pack-kg"
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Opak. (kg)
                    </label>
                    <input
                      id="tile-grout-pack-kg"
                      type="number"
                      min={0.5}
                      step="0.5"
                      disabled={!includeGrout}
                      value={groutPackKg}
                      onChange={(e) =>
                        setGroutPackKg(Math.max(0.5, parseFloat(e.target.value) || 2))
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tile-grout-price"
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Cena (zł/opak.)
                    </label>
                    <input
                      id="tile-grout-price"
                      type="number"
                      min={0}
                      step="1"
                      disabled={!includeGrout}
                      value={groutPricePerPack}
                      onChange={(e) =>
                        setGroutPricePerPack(Math.max(0, parseFloat(e.target.value) || 0))
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Guide & FAQ */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
              <Info className="h-4 w-4 text-[#A94D0E]" />
              Jak poprawnie policzyć płytki z odpadem? (Poradnik)
            </div>
            <div className="grid grid-cols-1 gap-4 text-xs text-[#4E5866] leading-relaxed sm:grid-cols-2">
              <div>
                <h3 className="font-bold text-[#20252B] mb-1">
                  Jaki zapas (odpad %) wybrać?
                </h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong className="text-[#20252B]">10%</strong> - standardowe układanie proste (najczęstszy wybór).
                  </li>
                  <li>
                    <strong className="text-[#20252B]">15%</strong> - układanie w karo, jodełkę lub w małych łazienkach z dużą liczbą docinek.
                  </li>
                  <li>
                    <strong className="text-[#20252B]">5-7%</strong> - duże, proste powierzchnie bez wnęk.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-[#20252B] mb-1">
                  Dlaczego warto kupić pełne paczki?
                </h3>
                <p>
                  Sklepy budowlane sprzedają płytki na pełne opakowania. Zawsze warto zostawić 2-3 zapasowe płytki z tej samej partii (tonacji i kalibru) na ewentualne naprawy w przyszłości.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: Sticky 3D Room Visualizer + Live Summary Card */}
        <aside className="lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar lg:pr-1.5 pb-4 space-y-4">
          <RoomVisualizer3D
            surfaces={surfaces}
            activeSurfaceId={activeSurfaceId}
            onSelectSurface={setActiveSurfaceId}
            tileWidthCm={tileWidthCm}
            tileHeightCm={tileHeightCm}
            sketchStrokes={sketchStrokes}
            onSketchChange={setSketchStrokes}
          />

          <div className="rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)]">
            <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
              <Grid2x2 className="h-4 w-4 text-[#A94D0E]" />
              Podsumowanie kalkulacji
            </div>

            <div className="rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] p-5 text-center mb-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
                Liczba paczek do zakupu
              </div>
              <div className="mt-1 text-4xl font-extrabold text-[#20252B] tabular-nums">
                {calc.boxesNeeded}{" "}
                <span className="text-lg font-bold text-[#A94D0E]">paczek</span>
              </div>
              <div className="mt-1 text-xs text-[#4E5866] tabular-nums">
                łącznie <strong className="text-[#20252B]">{calc.purchasedM2.toFixed(2).replace(".", ",")} m²</strong> (w tym zapas{" "}
                {wastePercent}%)
              </div>
            </div>

            <div className="space-y-2 text-sm border-b border-[#20252B]/10 pb-4 mb-4 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Powierzchnia netto:</span>
                <strong className="text-[#20252B]">{calc.totalNetM2.toFixed(2).replace(".", ",")} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Z odpadem (+{wastePercent}%):</span>
                <strong className="text-[#20252B]">{calc.totalWithWasteM2.toFixed(2).replace(".", ",")} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Liczba płytek:</span>
                <strong className="text-[#20252B]">ok. {calc.tilesCount} szt.</strong>
              </div>
              {includeGlue && (
                <div className="flex justify-between">
                  <span className="text-[#4E5866]">Klej ({glueKgPerM2} kg/m²):</span>
                  <strong className="text-[#20252B]">
                    {calc.glueBagsNeeded} worków ({calc.glueBagKg} kg)
                  </strong>
                </div>
              )}
              {includeGrout && (
                <div className="flex justify-between">
                  <span className="text-[#4E5866]">Fuga ({groutKgPerM2} kg/m²):</span>
                  <strong className="text-[#20252B]">
                    {calc.groutPacksNeeded} opak. ({calc.groutKg} kg)
                  </strong>
                </div>
              )}

              <div className="pt-2.5 mt-2 border-t border-[#20252B]/10 space-y-1.5 text-xs">
                {pricePerM2 > 0 && (
                  <div className="flex justify-between text-[#4E5866]">
                    <span>Koszt płytek:</span>
                    <strong className="text-[#20252B]">{fmtIntPln(calc.estimatedCost)}</strong>
                  </div>
                )}
                {includeGlue && gluePricePerBag > 0 && (
                  <div className="flex justify-between text-[#4E5866]">
                    <span>Koszt kleju ({calc.glueBagsNeeded} × {gluePricePerBag} zł):</span>
                    <strong className="text-[#20252B]">{fmtIntPln(calc.glueCost)}</strong>
                  </div>
                )}
                {includeGrout && groutPricePerPack > 0 && (
                  <div className="flex justify-between text-[#4E5866]">
                    <span>Koszt fugi ({calc.groutPacksNeeded} × {groutPricePerPack} zł):</span>
                    <strong className="text-[#20252B]">{fmtIntPln(calc.groutCost)}</strong>
                  </div>
                )}
                {calc.totalMaterialCost > 0 && (
                  <div className="flex justify-between pt-2 border-t border-[#20252B]/10 text-sm">
                    <span className="font-extrabold text-[#20252B]">RAZEM MATERIAŁY:</span>
                    <strong className="text-base font-extrabold text-[#A94D0E]">
                      {fmtIntPln(calc.totalMaterialCost)}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            {/* PDF Print Options: 3D Visualization + Per-Wall Breakdown */}
            <div className="mb-4 space-y-2 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#4E5866]">
                Opcje wydruku PDF ({pdfTotalPages} {pdfTotalPages === 1 ? "strona A4" : "strony A4"})
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={include3dInPdf}
                  onChange={(e) => setInclude3dInPdf(e.target.checked)}
                  className="h-4 w-4 accent-[#E98636]"
                />
                <Box className="h-3.5 w-3.5 text-[#A94D0E] shrink-0" />
                <span>Drukuj wizualizację 3D pomieszczenia</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-[#20252B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeWallDetailsInPdf}
                  onChange={(e) => setIncludeWallDetailsInPdf(e.target.checked)}
                  className="h-4 w-4 accent-[#E98636]"
                />
                <Layers className="h-3.5 w-3.5 text-[#1F4E4A] shrink-0" />
                <span>Szczegółowy opis każdej ściany i podłogi</span>
              </label>

              <div className="pt-2 border-t border-[#20252B]/10">
                <label
                  htmlFor="tile-custom-pdf-notes"
                  className="block text-[11px] font-bold text-[#20252B] mb-1"
                >
                  Własne notatki / ustalenia ręczne do PDF (opcjonalnie)
                </label>
                <textarea
                  id="tile-custom-pdf-notes"
                  rows={2}
                  maxLength={600}
                  value={customPdfNotes}
                  onChange={(e) => setCustomPdfNotes(e.target.value)}
                  placeholder="Np. Płytki 120x60 na ścianie prysznica, odpływ liniowy 80 cm, zaliczka 30%..."
                  className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] placeholder:text-[#7A828E] focus:border-[#E98636] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSendToOffer}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)] transition-colors hover:bg-[#2E353E] cursor-pointer"
              >
                Przenieś wynik do Generatora Ofert
                <ArrowRight className="h-4 w-4 text-[#E98636]" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportPDF}
                  disabled={exporting !== null}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-3 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#DF7928] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {hasSecondPdfPage ? "PDF (2 str.)" : "Lista PDF"}
                </button>
                <button
                  type="button"
                  onClick={handleExportJPG}
                  disabled={exporting !== null}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] disabled:opacity-50 cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#4E5866]" />
                  Lista JPG
                </button>
              </div>
            </div>
          </div>

          <AdSlot variant="rectangle" slotId="tile-sidebar-rect" />
          {/* Live Scaled A4 PDF Preview - standard CalcuPDF right-column document view */}
          <div className="rounded-3xl border border-[#20252B]/12 bg-white p-4 shadow-[0_14px_34px_rgba(32,37,43,0.06)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
                  Podgląd dokumentu PDF A4
                </p>
                <p className="text-xs font-semibold text-[#20252B]">
                  Dokładny widok tego, co pobierzesz ({pdfTotalPages} {pdfTotalPages === 1 ? "strona" : "strony"} A4)
                </p>
              </div>
              <span className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#4E5866]">
                Na żywo
              </span>
            </div>
            <ScaledA4Preview>
              {renderPdfA4Pages("live")}
            </ScaledA4Preview>
          </div>

        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="tiles"
        lang="pl"
        currentTitle={projectName.trim() || "Kalkulacja płytek 3D"}
        currentPrimaryLabel="Liczba paczek"
        currentPrimaryValue={`${calc.boxesNeeded} paczek`}
        currentMetrics={[
          { key: "netArea", labelPl: "Powierzchnia netto", labelEn: "Net area", value: Number(calc.totalNetM2.toFixed(2)), unit: "m²", formatted: `${calc.totalNetM2.toFixed(2)} m²` },
          { key: "withWaste", labelPl: "Z zapasem na docinki", labelEn: "With waste", value: Number(calc.totalWithWasteM2.toFixed(2)), unit: "m²", formatted: `${calc.totalWithWasteM2.toFixed(2)} m²` },
          { key: "boxes", labelPl: "Liczba paczek", labelEn: "Boxes", value: calc.boxesNeeded, unit: "paczek", formatted: `${calc.boxesNeeded} paczek` },
          { key: "cost", labelPl: "Razem materiały", labelEn: "Total materials", value: Math.round(calc.totalMaterialCost), unit: "PLN", formatted: fmtIntPln(calc.totalMaterialCost) },
        ]}
        currentInputs={{
          projectName,
          tileWidthCm,
          tileHeightCm,
          wastePercent,
          boxAreaM2,
          pricePerM2,
          includeGlue,
          glueKgPerM2,
          glueBagKg,
          gluePricePerBag,
          includeGrout,
          groutKgPerM2,
          groutPackKg,
          groutPricePerPack,
          include3dInPdf,
          includeWallDetailsInPdf,
          surfaces,
        }}
        onRestore={(saved) => {
          if (typeof saved.projectName === "string") setProjectName(saved.projectName);
          if (typeof saved.tileWidthCm === "number") setTileWidthCm(saved.tileWidthCm);
          if (typeof saved.tileHeightCm === "number") setTileHeightCm(saved.tileHeightCm);
          if (typeof saved.wastePercent === "number") setWastePercent(saved.wastePercent);
          if (typeof saved.boxAreaM2 === "number") setBoxAreaM2(saved.boxAreaM2);
          if (typeof saved.pricePerM2 === "number") setPricePerM2(saved.pricePerM2);
          if (typeof saved.includeGlue === "boolean") setIncludeGlue(saved.includeGlue);
          if (typeof saved.glueKgPerM2 === "number") setGlueKgPerM2(saved.glueKgPerM2);
          if (typeof saved.glueBagKg === "number") setGlueBagKg(saved.glueBagKg);
          if (typeof saved.gluePricePerBag === "number") setGluePricePerBag(saved.gluePricePerBag);
          if (typeof saved.includeGrout === "boolean") setIncludeGrout(saved.includeGrout);
          if (typeof saved.groutKgPerM2 === "number") setGroutKgPerM2(saved.groutKgPerM2);
          if (typeof saved.groutPackKg === "number") setGroutPackKg(saved.groutPackKg);
          if (typeof saved.groutPricePerPack === "number") setGroutPricePerPack(saved.groutPricePerPack);
          if (typeof saved.include3dInPdf === "boolean") setInclude3dInPdf(saved.include3dInPdf);
          if (typeof saved.includeWallDetailsInPdf === "boolean") {
            setIncludeWallDetailsInPdf(saved.includeWallDetailsInPdf);
          }
          if (Array.isArray(saved.surfaces) && saved.surfaces.length > 0) {
            setSurfaces(saved.surfaces as Surface[]);
          }
        }}
      />

      {/* Off-screen Multi-Page A4 Shopping List, 3D Visualization & Per-Wall Breakdown */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{
            width: "794px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            backgroundColor: "#FFFFFF",
          }}
        >
          {renderPdfA4Pages("export")}
        </div>
      </div>
    </div>
  );
}
