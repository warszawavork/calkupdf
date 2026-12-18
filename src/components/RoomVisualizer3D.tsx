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
 * Interactive 3D Isometric Room Visualizer for the Tile Calculator.
 * Highlights Walls 1–6 and Floor dynamically with live dimensions, tile grid pattern,
 * and click-to-select synchronization with the surface inputs.
 */
export function RoomVisualizer3D({
  surfaces,
  activeSurfaceId,
  onSelectSurface,
  tileWidthCm,
  tileHeightCm,
}: RoomVisualizer3DProps) {
  // Map user surfaces to 3D room slots (up to 4 walls + floor, plus badges for extra walls 5, 6+)
  const floor =
    surfaces.find((s) => s.name.toLowerCase().includes("podłog")) || null;
  const walls = surfaces.filter((s) => s.id !== floor?.id);

  const w1 = walls[0] || null; // Back-left wall
  const w2 = walls[1] || null; // Back-right wall
  const w3 = walls[2] || null; // Front-left cutaway wall
  const w4 = walls[3] || null; // Front-right cutaway wall
  const extraWalls = walls.slice(4); // Walls 5, 6, ...

  const isSelected = (s: RoomSurface | null) =>
    Boolean(s && activeSurfaceId === s.id);

  const areaLabel = (s: RoomSurface | null) => {
    if (!s) return "—";
    const net = Math.max(0, s.widthM * s.heightM - s.deductM2);
    return `${net.toFixed(1)} m²`;
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-4 sm:p-5 text-white shadow-md">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Wizualizacja 3D pokoju
          </span>
          <h2 className="mt-1 text-sm font-bold text-white">
            Kliknij ścianę lub podłogę, aby ją podświetlić
          </h2>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          Format płytki: {tileWidthCm}×{tileHeightCm} cm
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_200px] items-center">
        {/* Isometric 3D Room SVG */}
        <svg
          viewBox="0 0 420 270"
          className="w-full max-h-[250px] select-none"
          role="img"
          aria-label="Wizualizacja 3D pomieszczenia ze ścianami 1-6 i podłogą"
        >
          <defs>
            <pattern
              id="tileGrid"
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 14 0 L 0 0 0 14"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>

          {/* WALL 1 (Back-Left) */}
          <g
            onClick={() => w1 && onSelectSurface(w1.id)}
            className={w1 ? "cursor-pointer" : "opacity-35"}
          >
            <polygon
              points="70,70 210,20 210,130 70,180"
              fill={isSelected(w1) ? "#D97706" : "#334155"}
              stroke={isSelected(w1) ? "#FDE68A" : "#64748B"}
              strokeWidth={isSelected(w1) ? "2.5" : "1.5"}
              className="transition-colors duration-200 hover:fill-amber-600/80"
            />
            <polygon
              points="70,70 210,20 210,130 70,180"
              fill="url(#tileGrid)"
              pointerEvents="none"
            />
            <text
              x="140"
              y="96"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="800"
            >
              {w1 ? w1.name : "Ściana 1"}
            </text>
            <text
              x="140"
              y="112"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="10"
              fontWeight="700"
            >
              {areaLabel(w1)}
            </text>
          </g>

          {/* WALL 2 (Back-Right) */}
          <g
            onClick={() => w2 && onSelectSurface(w2.id)}
            className={w2 ? "cursor-pointer" : "opacity-35"}
          >
            <polygon
              points="210,20 350,70 350,180 210,130"
              fill={isSelected(w2) ? "#D97706" : "#1E293B"}
              stroke={isSelected(w2) ? "#FDE68A" : "#64748B"}
              strokeWidth={isSelected(w2) ? "2.5" : "1.5"}
              className="transition-colors duration-200 hover:fill-amber-600/80"
            />
            <polygon
              points="210,20 350,70 350,180 210,130"
              fill="url(#tileGrid)"
              pointerEvents="none"
            />
            <text
              x="280"
              y="96"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="800"
            >
              {w2 ? w2.name : "Ściana 2"}
            </text>
            <text
              x="280"
              y="112"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="10"
              fontWeight="700"
            >
              {areaLabel(w2)}
            </text>
          </g>

          {/* FLOOR (Podłoga) */}
          <g
            onClick={() => floor && onSelectSurface(floor.id)}
            className={floor ? "cursor-pointer" : "opacity-40"}
          >
            <polygon
              points="210,130 350,180 210,235 70,180"
              fill={isSelected(floor) ? "#B45309" : "#475569"}
              stroke={isSelected(floor) ? "#FDE68A" : "#94A3B8"}
              strokeWidth={isSelected(floor) ? "2.5" : "1.5"}
              className="transition-colors duration-200 hover:fill-amber-700/80"
            />
            <polygon
              points="210,130 350,180 210,235 70,180"
              fill="url(#tileGrid)"
              pointerEvents="none"
            />
            <text
              x="210"
              y="180"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="800"
            >
              {floor ? floor.name : "Podłoga"}
            </text>
            <text
              x="210"
              y="196"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="10"
              fontWeight="700"
            >
              {areaLabel(floor)}
            </text>
          </g>

          {/* WALL 3 (Front-Left Cutaway Guide) */}
          {w3 && (
            <g
              onClick={() => onSelectSurface(w3.id)}
              className="cursor-pointer"
            >
              <polygon
                points="70,180 210,235 210,255 70,200"
                fill={isSelected(w3) ? "#D97706" : "#0F172A"}
                fillOpacity="0.85"
                stroke={isSelected(w3) ? "#FDE68A" : "#94A3B8"}
                strokeWidth="1.5"
              />
              <text
                x="136"
                y="224"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="700"
              >
                {w3.name} ({areaLabel(w3)})
              </text>
            </g>
          )}

          {/* WALL 4 (Front-Right Cutaway Guide) */}
          {w4 && (
            <g
              onClick={() => onSelectSurface(w4.id)}
              className="cursor-pointer"
            >
              <polygon
                points="210,235 350,180 350,200 210,255"
                fill={isSelected(w4) ? "#D97706" : "#0F172A"}
                fillOpacity="0.85"
                stroke={isSelected(w4) ? "#FDE68A" : "#94A3B8"}
                strokeWidth="1.5"
              />
              <text
                x="284"
                y="224"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="700"
              >
                {w4.name} ({areaLabel(w4)})
              </text>
            </g>
          )}
        </svg>

        {/* Legend & Extra Walls 5, 6+ */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Powierzchnie w pokoju ({surfaces.length})
          </div>
          {surfaces.map((s, idx) => {
            const active = activeSurfaceId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSurface(s.id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? "bg-amber-500 text-slate-950 font-bold"
                    : "bg-white/5 text-slate-200 hover:bg-white/10"
                }`}
              >
                <span className="truncate">
                  {idx + 1}. {s.name}
                </span>
                <span className="ml-2 shrink-0 font-mono text-[11px]">
                  {areaLabel(s)}
                </span>
              </button>
            );
          })}
          {extraWalls.length > 0 && (
            <div className="pt-1 text-[10px] text-amber-300">
              + {extraWalls.length} dodatkowe ściany (np. wnęki / ścianka 5–6)
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
