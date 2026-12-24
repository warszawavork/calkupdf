export interface RoomSurfaceInput {
  id: string;
  name: string;
  widthM: number;
  heightM: number;
  deductM2: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface IsoQuad {
  points: [Point2D, Point2D, Point2D, Point2D];
  pointsAttr: string;
  center: Point2D;
}

export interface OpeningCutout {
  pointsAttr: string;
  areaM2: number;
  isDoorLike: boolean;
}

export interface WallVisual {
  surface: RoomSurfaceInput;
  netM2: number;
  quad: IsoQuad;
  cutout: OpeningCutout | null;
  role: "back-left" | "back-right" | "front-left" | "front-right";
}

export interface FloorVisual {
  surface: RoomSurfaceInput | null;
  netM2: number;
  quad: IsoQuad;
  shadowPointsAttr: string;
}

export interface ExtraWallVisual {
  surface: RoomSurfaceInput;
  netM2: number;
}

export interface TopDownPlanGeometry {
  roomRect: { x: number; y: number; width: number; height: number };
  lengthLabel: string;
  depthLabel: string;
  wallSegments: {
    top: RoomSurfaceInput | null;
    right: RoomSurfaceInput | null;
    bottom: RoomSurfaceInput | null;
    left: RoomSurfaceInput | null;
  };
}

export interface RoomDiagramGeometry {
  hasSurfaces: boolean;
  isZeroArea: boolean;
  totalNetM2: number;
  rawLengthM: number;
  rawDepthM: number;
  rawHeightM: number;
  tilePatternWidthPx: number;
  tilePatternHeightPx: number;
  tileWidthCm: number;
  tileHeightCm: number;
  floor: FloorVisual;
  backLeftWall: WallVisual | null;
  backRightWall: WallVisual | null;
  frontLeftWall: WallVisual | null;
  frontRightWall: WallVisual | null;
  extraWalls: ExtraWallVisual[];
  dimensionCallouts: {
    lengthLabel: string;
    depthLabel: string;
    heightLabel: string;
    lengthStart: Point2D;
    lengthEnd: Point2D;
    depthStart: Point2D;
    depthEnd: Point2D;
    heightStart: Point2D;
    heightEnd: Point2D;
  };
  topDownPlan: TopDownPlanGeometry;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function nonNegativeNum(value: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function computeSurfaceNetM2(surface: Pick<RoomSurfaceInput, "widthM" | "heightM" | "deductM2">): number {
  const raw = nonNegativeNum(surface.widthM) * nonNegativeNum(surface.heightM);
  return Math.max(0, raw - nonNegativeNum(surface.deductM2));
}

export function formatDimMeters(meters: number): string {
  const clean = nonNegativeNum(meters);
  return `${clean.toFixed(clean % 1 === 0 ? 1 : 2).replace(".", ",")} m`;
}

export function toPointsAttr(pts: Point2D[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

function lerpPoint(a: Point2D, b: Point2D, t: number): Point2D {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function bilerpQuad(
  tl: Point2D,
  tr: Point2D,
  br: Point2D,
  bl: Point2D,
  u: number,
  v: number
): Point2D {
  const top = lerpPoint(tl, tr, u);
  const bottom = lerpPoint(bl, br, u);
  return lerpPoint(top, bottom, v);
}

function makeQuad(pts: [Point2D, Point2D, Point2D, Point2D]): IsoQuad {
  return {
    points: pts,
    pointsAttr: toPointsAttr(pts),
    center: {
      x: (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4,
      y: (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4,
    },
  };
}

function buildCutout(
  wall: RoomSurfaceInput,
  quad: IsoQuad
): OpeningCutout | null {
  const deduct = nonNegativeNum(wall.deductM2);
  if (deduct <= 0) return null;

  const rawArea = nonNegativeNum(wall.widthM) * nonNegativeNum(wall.heightM);
  const ratio = rawArea > 0 ? clamp(deduct / rawArea, 0.08, 0.62) : 0.2;
  const isDoorLike = deduct >= 1.2 || /drzwi|door/i.test(wall.name);

  // Proportional width & height in normalized quad [u, v] space (v=0 is top, v=1 is bottom)
  const uSpan = clamp(Math.sqrt(ratio) * 0.72, 0.16, 0.44);
  const u0 = 0.5 - uSpan / 2;
  const u1 = 0.5 + uSpan / 2;

  const v1 = isDoorLike ? 1.0 : clamp(0.62 + ratio * 0.22, 0.55, 0.78);
  const v0 = isDoorLike
    ? clamp(1.0 - clamp(ratio * 1.45, 0.52, 0.82), 0.14, 0.48)
    : clamp(v1 - clamp(ratio * 1.05, 0.22, 0.44), 0.18, 0.45);

  const [tl, tr, br, bl] = quad.points;
  const pts: Point2D[] = [
    bilerpQuad(tl, tr, br, bl, u0, v0),
    bilerpQuad(tl, tr, br, bl, u1, v0),
    bilerpQuad(tl, tr, br, bl, u1, v1),
    bilerpQuad(tl, tr, br, bl, u0, v1),
  ];

  return {
    pointsAttr: toPointsAttr(pts),
    areaM2: deduct,
    isDoorLike,
  };
}

/**
 * Computes proportional 3D isometric + 2D top-down room geometry inside SVG viewBox 400x265.
 * Clamps visual aspect ratios safely so tiny (0.4 m) and huge (20 m) rooms remain readable and never overflow.
 */
export function computeRoomDiagramGeometry(
  surfaces: RoomSurfaceInput[],
  tileWidthCm: number,
  tileHeightCm: number
): RoomDiagramGeometry {
  const safeSurfaces = Array.isArray(surfaces) ? surfaces : [];
  const floorSurface =
    safeSurfaces.find((s) => /pod[łl]og|floor/i.test(s.name)) ?? null;
  const walls = safeSurfaces.filter((s) => s.id !== floorSurface?.id);

  const w1 = walls[0] ?? null;
  const w2 = walls[1] ?? null;
  const w3 = walls[2] ?? null;
  const w4 = walls[3] ?? null;
  const extraWalls: ExtraWallVisual[] = walls.slice(4).map((s) => ({
    surface: s,
    netM2: computeSurfaceNetM2(s),
  }));

  const totalNetM2 = safeSurfaces.reduce((sum, s) => sum + computeSurfaceNetM2(s), 0);

  // Determine raw room extents from floor or primary walls
  const rawLengthM =
    nonNegativeNum(floorSurface?.widthM ?? 0) > 0
      ? nonNegativeNum(floorSurface?.widthM ?? 0)
      : nonNegativeNum(w1?.widthM ?? 0) > 0
      ? nonNegativeNum(w1?.widthM ?? 0)
      : 3.2;

  const rawDepthM =
    nonNegativeNum(floorSurface?.heightM ?? 0) > 0
      ? nonNegativeNum(floorSurface?.heightM ?? 0)
      : nonNegativeNum(w2?.widthM ?? 0) > 0
      ? nonNegativeNum(w2?.widthM ?? 0)
      : 2.4;

  const positiveWallHeights = [w1, w2, w3, w4]
    .map((w) => (w ? nonNegativeNum(w.heightM) : 0))
    .filter((h) => h > 0);
  const rawHeightM =
    positiveWallHeights.length > 0
      ? positiveWallHeights.reduce((a, b) => a + b, 0) / positiveWallHeights.length
      : 2.6;

  // Map raw meters into clamped visual world units so extreme ratios (e.g. 20m vs 0.6m) remain legible
  const clampedLen = clamp(rawLengthM, 0.75, 14);
  const clampedDep = clamp(rawDepthM, 0.75, 14);
  const clampedH = clamp(rawHeightM, 0.85, 5.2);

  // Compress extreme aspect ratios subtly via pow(0.62) while preserving ordering & proportional feedback
  const visX = Math.pow(clampedLen, 0.62);
  const visZ = Math.pow(clampedDep, 0.62);
  const visY = Math.pow(clampedH, 0.62) * 0.92;

  // 30-degree isometric projection basis
  const cos30 = 0.8660254;
  const sin30 = 0.44; // slightly flatter vertical foreshortening for clearer wall surfaces

  const projectRaw = (x: number, y: number, z: number): Point2D => ({
    x: (x - z) * cos30,
    y: (x + z) * sin30 - y,
  });

  // 8 box corners in unscaled space
  const cornersRaw = [
    projectRaw(0, 0, 0),
    projectRaw(visX, 0, 0),
    projectRaw(visX, 0, visZ),
    projectRaw(0, 0, visZ),
    projectRaw(0, visY, 0),
    projectRaw(visX, visY, 0),
    projectRaw(visX, visY, visZ),
    projectRaw(0, visY, visZ),
  ];

  const minX = Math.min(...cornersRaw.map((p) => p.x));
  const maxX = Math.max(...cornersRaw.map((p) => p.x));
  const minY = Math.min(...cornersRaw.map((p) => p.y));
  const maxY = Math.max(...cornersRaw.map((p) => p.y));

  // Target safe viewport box inside viewBox 400 x 265 (leave room for dimension callouts around perimeter)
  const targetLeft = 48;
  const targetRight = 352;
  const targetTop = 24;
  const targetBottom = 226;

  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const scale = Math.min((targetRight - targetLeft) / spanX, (targetBottom - targetTop) / spanY);

  const projWidth = spanX * scale;
  const projHeight = spanY * scale;
  const offsetX = targetLeft + (targetRight - targetLeft - projWidth) / 2 - minX * scale;
  const offsetY = targetTop + (targetBottom - targetTop - projHeight) / 2 - minY * scale;

  const project = (x: number, y: number, z: number): Point2D => {
    const p = projectRaw(x, y, z);
    return {
      x: p.x * scale + offsetX,
      y: p.y * scale + offsetY,
    };
  };

  // Isometric corners:
  // Back-Top-Center = (0, visY, 0)
  // Back-Left-Top = (0, visY, visZ), Back-Left-Bottom = (0, 0, visZ)
  // Back-Right-Top = (visX, visY, 0), Back-Right-Bottom = (visX, 0, 0)
  // Back-Bottom-Corner = (0, 0, 0)
  // Front-Bottom-Corner = (visX, 0, visZ), Front-Top-Corner = (visX, visY, visZ)
  const pBackTop = project(0, visY, 0);
  const pBackBot = project(0, 0, 0);
  const pLeftTop = project(0, visY, visZ);
  const pLeftBot = project(0, 0, visZ);
  const pRightTop = project(visX, visY, 0);
  const pRightBot = project(visX, 0, 0);
  const pFrontTop = project(visX, visY, visZ);
  const pFrontBot = project(visX, 0, visZ);

  const floorQuad = makeQuad([pBackBot, pRightBot, pFrontBot, pLeftBot]);
  const shadowPts = [pBackBot, pRightBot, pFrontBot, pLeftBot].map((pt) => ({
    x: pt.x,
    y: pt.y + 6,
  }));

  const backLeftQuad = makeQuad([pLeftTop, pBackTop, pBackBot, pLeftBot]);
  const backRightQuad = makeQuad([pBackTop, pRightTop, pRightBot, pBackBot]);
  const frontLeftQuad = makeQuad([pLeftTop, pFrontTop, pFrontBot, pLeftBot]);
  const frontRightQuad = makeQuad([pFrontTop, pRightTop, pRightBot, pFrontBot]);

  const floorVisual: FloorVisual = {
    surface: floorSurface,
    netM2: floorSurface ? computeSurfaceNetM2(floorSurface) : 0,
    quad: floorQuad,
    shadowPointsAttr: toPointsAttr(shadowPts),
  };

  const makeWallVisual = (
    wall: RoomSurfaceInput | null,
    quad: IsoQuad,
    role: WallVisual["role"]
  ): WallVisual | null => {
    if (!wall) return null;
    return {
      surface: wall,
      netM2: computeSurfaceNetM2(wall),
      quad,
      cutout: role === "back-left" || role === "back-right" ? buildCutout(wall, quad) : null,
      role,
    };
  };

  // Dynamic tile grid pattern proportional to tileWidthCm : tileHeightCm
  const safeTileW = clamp(nonNegativeNum(tileWidthCm) || 60, 5, 300);
  const safeTileH = clamp(nonNegativeNum(tileHeightCm) || 60, 5, 300);
  const maxTileSide = Math.max(safeTileW, safeTileH);
  const tilePatternWidthPx = clamp((safeTileW / maxTileSide) * 18, 6, 24);
  const tilePatternHeightPx = clamp((safeTileH / maxTileSide) * 18, 6, 24);

  // Dimension callouts outside the isometric box perimeter
  const lengthStart = { x: pLeftBot.x - 2, y: pLeftBot.y + 15 };
  const lengthEnd = { x: pFrontBot.x - 2, y: pFrontBot.y + 15 };
  const depthStart = { x: pFrontBot.x + 2, y: pFrontBot.y + 15 };
  const depthEnd = { x: pRightBot.x + 2, y: pRightBot.y + 15 };
  const heightStart = { x: pLeftBot.x - 12, y: pLeftBot.y };
  const heightEnd = { x: pLeftTop.x - 12, y: pLeftTop.y };

  // 2D Top-Down Floor Plan geometry inside same 400 x 265 viewBox
  const planMaxW = 240;
  const planMaxH = 148;
  const planScale = Math.min(planMaxW / visX, planMaxH / visZ);
  const planW = Math.max(44, visX * planScale);
  const planH = Math.max(44, visZ * planScale);
  const planX = (400 - planW) / 2;
  const planY = (242 - planH) / 2;

  return {
    hasSurfaces: safeSurfaces.length > 0,
    isZeroArea: totalNetM2 <= 0,
    totalNetM2,
    rawLengthM,
    rawDepthM,
    rawHeightM,
    tilePatternWidthPx,
    tilePatternHeightPx,
    tileWidthCm: safeTileW,
    tileHeightCm: safeTileH,
    floor: floorVisual,
    backLeftWall: makeWallVisual(w1, backLeftQuad, "back-left"),
    backRightWall: makeWallVisual(w2, backRightQuad, "back-right"),
    frontLeftWall: makeWallVisual(w3, frontLeftQuad, "front-left"),
    frontRightWall: makeWallVisual(w4, frontRightQuad, "front-right"),
    extraWalls,
    dimensionCallouts: {
      lengthLabel: formatDimMeters(rawLengthM),
      depthLabel: formatDimMeters(rawDepthM),
      heightLabel: formatDimMeters(rawHeightM),
      lengthStart,
      lengthEnd,
      depthStart,
      depthEnd,
      heightStart,
      heightEnd,
    },
    topDownPlan: {
      roomRect: { x: planX, y: planY, width: planW, height: planH },
      lengthLabel: formatDimMeters(rawLengthM),
      depthLabel: formatDimMeters(rawDepthM),
      wallSegments: {
        top: w1,
        right: w2,
        bottom: w3,
        left: w4,
      },
    },
  };
}
