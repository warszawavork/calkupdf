"use client";

import React from "react";

export interface RoomSurface {
  id: string;
  name: string;
  widthM: number;
  heightM: number;
  deductM2: number;
}

interface RoomVisualizer3DProps {
  surfaces: RoomSurface[];
  activeSurfaceId: string | null;
  onSelectSurface: (id: string) => void;
  tileWidthCm: number;
  tileHeightCm: number;
}

/**
 * Compact, pro-grade architectural 3D Isometric Room Visualizer.
 * Designed to sit sticky side-by-side next to the surface inputs so users see
 * every wall dimension & highlight update live without scrolling.
 */
export function RoomVisualizer3D({
  surfaces,
  activeSurfaceId,
  onSelectSurface,
  tileWidthCm,
  tileHeightCm,
}: RoomVisualizer3DProps) {
  const floor =
    surfaces.find((s) => s.name.toLowerCase().includes("podłog")) || null;
  const walls = surfaces.filter((s) => s.id !== floor?.id);

  const w1 = walls[0] || null;
  const w2 = walls[1] || null;
  const w3 = walls[2] || null;
  const w4 = walls[3] || null;

  const isSelected = (s: RoomSurface | null) =>
    Boolean(s && activeSurfaceId === s.id);

  const areaLabel = (s: RoomSurface | null) => {
    if (!s) return "—";
    const net = Math.max(0, s.widthM * s.heightM - s.deductM2);
    return `${net.toFixed(1)} m²`;
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-4 text-white shadow-md ring-1 ring-inset ring-white/10">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
          Podgląd 3D na żywo
        </span>
        <span className="text-[10px] font-mono text-slate-400">
          Płytka {tileWidthCm}×{tileHeightCm} cm
        </span>
      </div>

      {/* Crisp Isometric Architectural Room SVG */}
      <svg
        viewBox="0 0 380 245"
        className="w-full h-auto select-none"
        role="img"
        aria-label="Podgląd 3D pomieszczenia"
      >
        <defs>
          <pattern
            id="tileGridPro"
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 12 0 L 0 0 0 12"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="0.65"
            />
          </pattern>
        </defs>

        {/* Subtle ambient floor shadow */}
        <polygon
          points="190,126 326,174 190,226 54,174"
          fill="#000000"
          fillOpacity="0.35"
          transform="translate(0, 6)"
        />

        {/* WALL 1 (Back-Left) */}
        <g
          onClick={() => w1 && onSelectSurface(w1.id)}
          className={w1 ? "cursor-pointer" : "opacity-30"}
        >
          <polygon
            points="54,68 190,18 190,124 54,174"
            fill={isSelected(w1) ? "#D97706" : "#334155"}
            stroke={isSelected(w1) ? "#FDE68A" : "#64748B"}
            strokeWidth={isSelected(w1) ? "2.2" : "1.2"}
            className="transition-colors duration-200 hover:fill-amber-600/80"
          />
          <polygon
            points="54,68 190,18 190,124 54,174"
            fill="url(#tileGridPro)"
            pointerEvents="none"
          />
          {/* Door/Window cutout indicator if deductM2 > 0 */}
          {w1 && w1.deductM2 > 0 && (
            <polygon
              points="102,96 138,83 138,143 102,156"
              fill="#0F172A"
              fillOpacity="0.55"
              stroke="#94A3B8"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
          )}
          <text x="122" y="88" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800">
            {w1 ? w1.name : "Ściana 1"}
          </text>
          <text x="122" y="103" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontWeight="700">
            {areaLabel(w1)}
          </text>
        </g>

        {/* WALL 2 (Back-Right) */}
        <g
          onClick={() => w2 && onSelectSurface(w2.id)}
          className={w2 ? "cursor-pointer" : "opacity-30"}
        >
          <polygon
            points="190,18 326,68 326,174 190,124"
            fill={isSelected(w2) ? "#D97706" : "#1E293B"}
            stroke={isSelected(w2) ? "#FDE68A" : "#64748B"}
            strokeWidth={isSelected(w2) ? "2.2" : "1.2"}
            className="transition-colors duration-200 hover:fill-amber-600/80"
          />
          <polygon
            points="190,18 326,68 326,174 190,124"
            fill="url(#tileGridPro)"
            pointerEvents="none"
          />
          {w2 && w2.deductM2 > 0 && (
            <polygon
              points="242,74 282,89 282,126 242,111"
              fill="#0F172A"
              fillOpacity="0.55"
              stroke="#94A3B8"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
          )}
          <text x="258" y="88" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800">
            {w2 ? w2.name : "Ściana 2"}
          </text>
          <text x="258" y="103" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontWeight="700">
            {areaLabel(w2)}
          </text>
        </g>

        {/* FLOOR (Podłoga) */}
        <g
          onClick={() => floor && onSelectSurface(floor.id)}
          className={floor ? "cursor-pointer" : "opacity-35"}
        >
          <polygon
            points="190,124 326,174 190,224 54,174"
            fill={isSelected(floor) ? "#B45309" : "#475569"}
            stroke={isSelected(floor) ? "#FDE68A" : "#94A3B8"}
            strokeWidth={isSelected(floor) ? "2.2" : "1.2"}
            className="transition-colors duration-200 hover:fill-amber-700/80"
          />
          <polygon
            points="190,124 326,174 190,224 54,174"
            fill="url(#tileGridPro)"
            pointerEvents="none"
          />
          <text x="190" y="172" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800">
            {floor ? floor.name : "Podłoga"}
          </text>
          <text x="190" y="187" textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontWeight="700">
            {areaLabel(floor)}
          </text>
        </g>

        {/* WALL 3 (Front-Left Architectural Glass Cutaway) */}
        {w3 && (
          <g onClick={() => onSelectSurface(w3.id)} className="cursor-pointer">
            <polygon
              points="54,68 190,118 190,224 54,174"
              fill={isSelected(w3) ? "#F59E0B" : "#94A3B8"}
              fillOpacity={isSelected(w3) ? "0.32" : "0.07"}
              stroke={isSelected(w3) ? "#FDE68A" : "#64748B"}
              strokeWidth={isSelected(w3) ? "2" : "1"}
              strokeDasharray={isSelected(w3) ? "none" : "4 3"}
              className="transition-all duration-200 hover:fill-amber-500/25"
            />
            <rect
              x="76"
              y="188"
              width="86"
              height="20"
              rx="6"
              fill={isSelected(w3) ? "#D97706" : "#0F172A"}
              fillOpacity="0.92"
              stroke={isSelected(w3) ? "#FDE68A" : "#475569"}
              strokeWidth="1"
            />
            <text x="119" y="201" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700">
              {w3.name} · {areaLabel(w3)}
            </text>
          </g>
        )}

        {/* WALL 4 (Front-Right Architectural Glass Cutaway) */}
        {w4 && (
          <g onClick={() => onSelectSurface(w4.id)} className="cursor-pointer">
            <polygon
              points="190,118 326,68 326,174 190,224"
              fill={isSelected(w4) ? "#F59E0B" : "#94A3B8"}
              fillOpacity={isSelected(w4) ? "0.32" : "0.07"}
              stroke={isSelected(w4) ? "#FDE68A" : "#64748B"}
              strokeWidth={isSelected(w4) ? "2" : "1"}
              strokeDasharray={isSelected(w4) ? "none" : "4 3"}
              className="transition-all duration-200 hover:fill-amber-500/25"
            />
            <rect
              x="218"
              y="188"
              width="86"
              height="20"
              rx="6"
              fill={isSelected(w4) ? "#D97706" : "#0F172A"}
              fillOpacity="0.92"
              stroke={isSelected(w4) ? "#FDE68A" : "#475569"}
              strokeWidth="1"
            />
            <text x="261" y="201" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700">
              {w4.name} · {areaLabel(w4)}
            </text>
          </g>
        )}
      </svg>

      {/* Compact Horizontal Interactive Pills for Walls 1–6 & Floor */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {surfaces.map((s) => {
          const active = activeSurfaceId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectSurface(s.id)}
              className={`rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                active
                  ? "bg-amber-500 text-slate-950"
                  : "bg-white/10 text-slate-200 hover:bg-white/20"
              }`}
            >
              {s.name} · {areaLabel(s)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
