"use client";

import React, { useId, useMemo, useState } from "react";
import { Box, Layers } from "lucide-react";
import {
  computeRoomDiagramGeometry,
  computeSurfaceNetM2,
  formatDimMeters,
  RoomSurfaceInput,
  WallVisual,
} from "@/lib/roomVisualizerMath";

export type RoomSurface = RoomSurfaceInput;

interface RoomVisualizer3DProps {
  surfaces: RoomSurface[];
  activeSurfaceId: string | null;
  onSelectSurface: (id: string) => void;
  tileWidthCm: number;
  tileHeightCm: number;
}

type ViewMode = "iso" | "plan";

/**
 * Proportional Architectural 3D Isometric & 2D Floor Plan Room Visualizer.
 * Adapts SVG geometry proportions to actual room length/depth/height,
 * scales tile pattern aspect ratio dynamically, surfaces >4 walls cleanly,
 * and handles empty/zero/extreme inputs safely.
 */
export function RoomVisualizer3D({
  surfaces,
  activeSurfaceId,
  onSelectSurface,
  tileWidthCm,
  tileHeightCm,
}: RoomVisualizer3DProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("iso");
  const rawPatternId = useId();
  const patternId = `tileGrid-${rawPatternId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const geom = useMemo(
    () => computeRoomDiagramGeometry(surfaces, tileWidthCm, tileHeightCm),
    [surfaces, tileWidthCm, tileHeightCm]
  );

  const activeSurface = useMemo(
    () => surfaces.find((s) => s.id === activeSurfaceId) ?? null,
    [surfaces, activeSurfaceId]
  );

  const isSelected = (s: RoomSurface | null) =>
    Boolean(s && activeSurfaceId === s.id);

  const areaLabel = (s: RoomSurface | null) => {
    if (!s) return "-";
    return `${computeSurfaceNetM2(s).toFixed(1).replace(".", ",")} m²`;
  };

  const renderCutawayWall = (wall: WallVisual) => {
    const selected = isSelected(wall.surface);
    const { quad } = wall;
    const pillW = 86;
    const pillH = 19;
    const xShift = wall.role === "front-left" ? -30 : 30;
    const pillX = Math.max(8, Math.min(400 - pillW - 8, quad.center.x - pillW / 2 + xShift));
    const pillY = Math.max(22, Math.min(226, quad.center.y + 22));

    return (
      <g
        key={wall.surface.id}
        onClick={() => onSelectSurface(wall.surface.id)}
        className="cursor-pointer"
      >
        <polygon
          points={quad.pointsAttr}
          fill={selected ? "#E98636" : "#94A3B8"}
          fillOpacity={selected ? "0.28" : "0.06"}
          stroke={selected ? "#F3BA83" : "#647080"}
          strokeWidth={selected ? "2" : "1"}
          strokeDasharray={selected ? "none" : "4 3"}
          className="transition-all duration-200 motion-reduce:transition-none hover:fill-[#E98636]/25"
        />
        <rect
          x={pillX}
          y={pillY}
          width={pillW}
          height={pillH}
          rx="6"
          fill={selected ? "#A94D0E" : "#171B20"}
          fillOpacity="0.94"
          stroke={selected ? "#F3BA83" : "#4E5866"}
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
          {wall.surface.name.slice(0, 10)} · {areaLabel(wall.surface)}
        </text>
      </g>
    );
  };

  const renderBackWall = (wall: WallVisual | null, fallbackName: string, defaultFill: string) => {
    if (!wall) return null;
    const selected = isSelected(wall.surface);
    const { quad, cutout } = wall;
    const minLabelSpace = Math.hypot(
      quad.points[1].x - quad.points[0].x,
      quad.points[1].y - quad.points[0].y
    );
    const topMidY = (quad.points[0].y + quad.points[1].y) / 2;
    const wallSpanY = Math.max(24, quad.points[2].y - quad.points[1].y);
    const labelY = cutout ? topMidY + wallSpanY * 0.22 : quad.center.y;

    return (
      <g
        onClick={() => onSelectSurface(wall.surface.id)}
        className="cursor-pointer"
      >
        <polygon
          points={quad.pointsAttr}
          fill={selected ? "#E98636" : defaultFill}
          stroke={selected ? "#F3BA83" : "#647080"}
          strokeWidth={selected ? "2.2" : "1.2"}
          className="transition-colors duration-200 motion-reduce:transition-none hover:fill-[#E98636]/80"
        />
        <polygon
          points={quad.pointsAttr}
          fill={`url(#${patternId})`}
          pointerEvents="none"
        />
        {cutout && (
          <polygon
            points={cutout.pointsAttr}
            fill="#171B20"
            fillOpacity="0.62"
            stroke="#94A3B8"
            strokeWidth="1.1"
            strokeDasharray="3 2"
            pointerEvents="none"
          />
        )}
        {minLabelSpace > 36 && (
          <>
            <text
              x={quad.center.x}
              y={labelY - 5}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="800"
            >
              {wall.surface.name.slice(0, 14) || fallbackName}
            </text>
            <text
              x={quad.center.x}
              y={labelY + 9}
              textAnchor="middle"
              fill={selected ? "#FFF7ED" : "#F3BA83"}
              fontSize="9"
              fontWeight="700"
            >
              {areaLabel(wall.surface)}
            </text>
          </>
        )}
      </g>
    );
  };

  return (
    <div
      data-testid="room-visualizer-3d"
      className="rounded-3xl border border-[#20252B]/15 bg-[#20252B] p-4 sm:p-5 text-white shadow-[0_18px_36px_-26px_rgba(32,37,43,0.45)]"
    >
      {/* Header Controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode("iso")}
            aria-pressed={viewMode === "iso"}
            className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
              viewMode === "iso"
                ? "bg-[#E98636] text-[#20252B]"
                : "bg-white/10 text-white/80 hover:bg-white/16"
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            Izo 3D
          </button>
          <button
            type="button"
            onClick={() => setViewMode("plan")}
            aria-pressed={viewMode === "plan"}
            className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
              viewMode === "plan"
                ? "bg-[#E98636] text-[#20252B]"
                : "bg-white/10 text-white/80 hover:bg-white/16"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Rzut 2D
          </button>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] font-medium text-white/75 tabular-nums">
          <span>
            {formatDimMeters(geom.rawLengthM)} × {formatDimMeters(geom.rawDepthM)}
          </span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="text-[#F3BA83]">
            {geom.tileWidthCm}×{geom.tileHeightCm} cm
          </span>
        </div>
      </div>

      {/* Empty State vs Interactive Architectural SVG */}
      {!geom.hasSurfaces ? (
        <div className="flex h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-white/5 px-5 text-center">
          <p className="text-xs font-bold text-white/90">
            Brak zdefiniowanych powierzchni
          </p>
          <p className="mt-1 text-[11px] text-white/60">
            Kliknij „Dodaj ścianę / podłogę” po lewej stronie, aby wyświetlić rzut pomieszczenia.
          </p>
        </div>
      ) : (
        <div className="relative rounded-2xl bg-[#181C21] border border-white/8 p-1.5">
          {geom.isZeroArea && (
            <div className="mb-1.5 rounded-lg border border-[#E98636]/45 bg-[#E98636]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F3BA83]">
              Suma powierzchni netto wynosi 0,00 m² - sprawdź wymiary lub odjęte otwory.
            </div>
          )}

          <svg
            viewBox="0 0 400 265"
            className="w-full h-auto select-none"
            role="img"
            aria-label={`Schemat pomieszczenia ${formatDimMeters(geom.rawLengthM)} na ${formatDimMeters(geom.rawDepthM)}, wysokość ${formatDimMeters(geom.rawHeightM)}, suma netto ${geom.totalNetM2.toFixed(1)} metrów kwadratowych`}
          >
            <defs>
              <pattern
                id={patternId}
                width={geom.tilePatternWidthPx}
                height={geom.tilePatternHeightPx}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${geom.tilePatternWidthPx} 0 L 0 0 0 ${geom.tilePatternHeightPx}`}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="0.65"
                />
              </pattern>
            </defs>

            {viewMode === "iso" ? (
              <>
                {/* Ground Ambient Shadow */}
                <polygon
                  points={geom.floor.shadowPointsAttr}
                  fill="#000000"
                  fillOpacity="0.38"
                />

                {/* Back Walls */}
                {renderBackWall(geom.backLeftWall, "Ściana 1", "#303741")}
                {renderBackWall(geom.backRightWall, "Ściana 2", "#272D35")}

                {/* Floor */}
                <g
                  onClick={() =>
                    geom.floor.surface && onSelectSurface(geom.floor.surface.id)
                  }
                  className={geom.floor.surface ? "cursor-pointer" : "opacity-40"}
                >
                  <polygon
                    points={geom.floor.quad.pointsAttr}
                    fill={isSelected(geom.floor.surface) ? "#A94D0E" : "#3B434F"}
                    stroke={isSelected(geom.floor.surface) ? "#F3BA83" : "#7D8896"}
                    strokeWidth={isSelected(geom.floor.surface) ? "2.2" : "1.2"}
                    className="transition-colors duration-200 motion-reduce:transition-none hover:fill-[#E98636]/75"
                  />
                  <polygon
                    points={geom.floor.quad.pointsAttr}
                    fill={`url(#${patternId})`}
                    pointerEvents="none"
                  />
                  <text
                    x={geom.floor.quad.center.x}
                    y={geom.floor.quad.center.y - 9}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="800"
                  >
                    {geom.floor.surface ? geom.floor.surface.name : "Podłoga"}
                  </text>
                  <text
                    x={geom.floor.quad.center.x}
                    y={geom.floor.quad.center.y + 4}
                    textAnchor="middle"
                    fill="#F3BA83"
                    fontSize="9"
                    fontWeight="700"
                  >
                    {areaLabel(geom.floor.surface)}
                  </text>
                </g>

                {/* Front Cutaway Walls */}
                {geom.frontLeftWall && renderCutawayWall(geom.frontLeftWall)}
                {geom.frontRightWall && renderCutawayWall(geom.frontRightWall)}

                {/* Perimeter Dimension Callouts */}
                <g pointerEvents="none" opacity="0.88">
                  <line
                    x1={geom.dimensionCallouts.lengthStart.x}
                    y1={geom.dimensionCallouts.lengthStart.y}
                    x2={geom.dimensionCallouts.lengthEnd.x}
                    y2={geom.dimensionCallouts.lengthEnd.y}
                    stroke="#94A3B8"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                  <text
                    x={(geom.dimensionCallouts.lengthStart.x + geom.dimensionCallouts.lengthEnd.x) / 2 - 6}
                    y={(geom.dimensionCallouts.lengthStart.y + geom.dimensionCallouts.lengthEnd.y) / 2 + 12}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    {geom.dimensionCallouts.lengthLabel}
                  </text>

                  <line
                    x1={geom.dimensionCallouts.depthStart.x}
                    y1={geom.dimensionCallouts.depthStart.y}
                    x2={geom.dimensionCallouts.depthEnd.x}
                    y2={geom.dimensionCallouts.depthEnd.y}
                    stroke="#94A3B8"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                  <text
                    x={(geom.dimensionCallouts.depthStart.x + geom.dimensionCallouts.depthEnd.x) / 2 + 8}
                    y={(geom.dimensionCallouts.depthStart.y + geom.dimensionCallouts.depthEnd.y) / 2 + 12}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    {geom.dimensionCallouts.depthLabel}
                  </text>

                  <line
                    x1={geom.dimensionCallouts.heightStart.x}
                    y1={geom.dimensionCallouts.heightStart.y}
                    x2={geom.dimensionCallouts.heightEnd.x}
                    y2={geom.dimensionCallouts.heightEnd.y}
                    stroke="#94A3B8"
                    strokeWidth="0.9"
                    strokeDasharray="2 2"
                  />
                  <text
                    x={Math.max(22, geom.dimensionCallouts.heightStart.x - 6)}
                    y={(geom.dimensionCallouts.heightStart.y + geom.dimensionCallouts.heightEnd.y) / 2}
                    textAnchor="end"
                    fill="#F3BA83"
                    fontSize="8.5"
                    fontWeight="700"
                  >
                    h {geom.dimensionCallouts.heightLabel}
                  </text>
                </g>
              </>
            ) : (
              /* 2D Top-Down Architectural Floor Plan */
              <g>
                {(() => {
                  const r = geom.topDownPlan.roomRect;
                  const seg = geom.topDownPlan.wallSegments;
                  const floorActive = isSelected(geom.floor.surface);

                  return (
                    <>
                      <rect
                        x={r.x}
                        y={r.y}
                        width={r.width}
                        height={r.height}
                        fill={floorActive ? "#A94D0E" : "#343C47"}
                        stroke="#647080"
                        strokeWidth="1.5"
                        onClick={() =>
                          geom.floor.surface && onSelectSurface(geom.floor.surface.id)
                        }
                        className={geom.floor.surface ? "cursor-pointer" : ""}
                      />
                      <rect
                        x={r.x}
                        y={r.y}
                        width={r.width}
                        height={r.height}
                        fill={`url(#${patternId})`}
                        pointerEvents="none"
                      />

                      {/* Clickable Perimeter Walls */}
                      {seg.top && (
                        <g
                          onClick={() => onSelectSurface(seg.top!.id)}
                          className="cursor-pointer"
                        >
                          <line
                            x1={r.x}
                            y1={r.y}
                            x2={r.x + r.width}
                            y2={r.y}
                            stroke={isSelected(seg.top) ? "#E98636" : "#94A3B8"}
                            strokeWidth={isSelected(seg.top) ? "5" : "3"}
                          />
                          <text
                            x={r.x + r.width / 2}
                            y={r.y - 10}
                            textAnchor="middle"
                            fill={isSelected(seg.top) ? "#F3BA83" : "#E2E8F0"}
                            fontSize="9.5"
                            fontWeight="700"
                          >
                            {seg.top.name} ({areaLabel(seg.top)})
                          </text>
                        </g>
                      )}

                      {seg.bottom && (
                        <g
                          onClick={() => onSelectSurface(seg.bottom!.id)}
                          className="cursor-pointer"
                        >
                          <line
                            x1={r.x}
                            y1={r.y + r.height}
                            x2={r.x + r.width}
                            y2={r.y + r.height}
                            stroke={isSelected(seg.bottom) ? "#E98636" : "#94A3B8"}
                            strokeWidth={isSelected(seg.bottom) ? "5" : "3"}
                          />
                          <text
                            x={r.x + r.width / 2}
                            y={r.y + r.height + 16}
                            textAnchor="middle"
                            fill={isSelected(seg.bottom) ? "#F3BA83" : "#E2E8F0"}
                            fontSize="9.5"
                            fontWeight="700"
                          >
                            {seg.bottom.name} ({areaLabel(seg.bottom)})
                          </text>
                        </g>
                      )}

                      {seg.left && (
                        <g
                          onClick={() => onSelectSurface(seg.left!.id)}
                          className="cursor-pointer"
                        >
                          <line
                            x1={r.x}
                            y1={r.y}
                            x2={r.x}
                            y2={r.y + r.height}
                            stroke={isSelected(seg.left) ? "#E98636" : "#94A3B8"}
                            strokeWidth={isSelected(seg.left) ? "5" : "3"}
                          />
                          <text
                            x={r.x - 10}
                            y={r.y + r.height / 2}
                            textAnchor="end"
                            fill={isSelected(seg.left) ? "#F3BA83" : "#CBD5E1"}
                            fontSize="9"
                            fontWeight="700"
                          >
                            {seg.left.name}
                          </text>
                        </g>
                      )}

                      {seg.right && (
                        <g
                          onClick={() => onSelectSurface(seg.right!.id)}
                          className="cursor-pointer"
                        >
                          <line
                            x1={r.x + r.width}
                            y1={r.y}
                            x2={r.x + r.width}
                            y2={r.y + r.height}
                            stroke={isSelected(seg.right) ? "#E98636" : "#94A3B8"}
                            strokeWidth={isSelected(seg.right) ? "5" : "3"}
                          />
                          <text
                            x={r.x + r.width + 10}
                            y={r.y + r.height / 2}
                            textAnchor="start"
                            fill={isSelected(seg.right) ? "#F3BA83" : "#CBD5E1"}
                            fontSize="9"
                            fontWeight="700"
                          >
                            {seg.right.name}
                          </text>
                        </g>
                      )}

                      {/* Center Floor Label */}
                      <text
                        x={r.x + r.width / 2}
                        y={r.y + r.height / 2 - 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10.5"
                        fontWeight="800"
                      >
                        {geom.floor.surface ? geom.floor.surface.name : "Rzut podłogi"}
                      </text>
                      <text
                        x={r.x + r.width / 2}
                        y={r.y + r.height / 2 + 12}
                        textAnchor="middle"
                        fill="#F3BA83"
                        fontSize="9.5"
                        fontWeight="700"
                      >
                        {geom.topDownPlan.lengthLabel} × {geom.topDownPlan.depthLabel}
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            {/* Extra Walls Badge (>4 walls) */}
            {geom.extraWalls.length > 0 && (
              <g pointerEvents="none">
                <rect
                  x="278"
                  y="6"
                  width="116"
                  height="20"
                  rx="6"
                  fill="#20252B"
                  stroke="#E98636"
                  strokeWidth="1"
                />
                <text
                  x="336"
                  y="19"
                  textAnchor="middle"
                  fill="#F3BA83"
                  fontSize="8.5"
                  fontWeight="700"
                >
                  +{geom.extraWalls.length} dodatk. pow.
                </text>
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Interactive Keyboard-Accessible Surface Pills */}
      {geom.hasSurfaces && (
        <div
          className="mt-3 flex flex-wrap gap-1.5"
          role="group"
          aria-label="Wybór powierzchni na schemacie"
        >
          {surfaces.map((s) => {
            const active = activeSurfaceId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSurface(s.id)}
                aria-pressed={active}
                className={`min-h-[30px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
                  active
                    ? "bg-[#E98636] text-[#20252B]"
                    : "bg-white/10 text-white/85 hover:bg-white/18"
                }`}
              >
                {s.name} · {areaLabel(s)}
              </button>
            );
          })}
        </div>
      )}

      {/* Architectural Legend & Live Selection Summary */}
      <div
        aria-live="polite"
        className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[10.5px] text-white/70"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-[#E98636]" />
            Wybrana
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs border border-dashed border-[#94A3B8] bg-[#171B20]" />
            Otwory (-m²)
          </span>
        </div>
        <span className="font-mono text-white/85 tabular-nums">
          {activeSurface
            ? `${activeSurface.name}: ${String(activeSurface.widthM).replace(".", ",")}×${String(activeSurface.heightM).replace(".", ",")} m (${areaLabel(activeSurface)})`
            : `Suma netto: ${geom.totalNetM2.toFixed(1).replace(".", ",")} m²`}
        </span>
      </div>
    </div>
  );
}
