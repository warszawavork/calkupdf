/**
 * Pure, clamped calculation helpers for CalcuPDF Studio construction & automotive calculators.
 * Preserves existing valid-input formulas while safely handling 0, negative, NaN, and division-by-zero inputs.
 */

export interface PaintInput {
  wallAreaM2: number;
  ceilingAreaM2: number;
  deductM2: number;
  coats: number;
  coverageM2PerL: number;
  bucketLiters: number;
  pricePerBucket: number;
}

export interface PaintResult {
  netArea: number;
  totalPaintArea: number;
  litersNeeded: number;
  bucketsNeeded: number;
  primerLiters: number;
  estimatedCost: number;
}

function nonNegative(value: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function ceilSafe(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(Math.round(value * 1e9) / 1e9);
}

export function computePaintNeeds(input: PaintInput): PaintResult {
  const wall = nonNegative(input.wallAreaM2);
  const ceiling = nonNegative(input.ceilingAreaM2);
  const deduct = nonNegative(input.deductM2);
  const coats = Math.max(1, Math.round(nonNegative(input.coats) || 1));
  const coverage = nonNegative(input.coverageM2PerL);
  const bucketLiters = nonNegative(input.bucketLiters);
  const pricePerBucket = nonNegative(input.pricePerBucket);

  const netArea = Math.max(0, wall + ceiling - deduct);
  const totalPaintArea = netArea * coats;
  const litersNeeded = coverage > 0 ? totalPaintArea / coverage : 0;
  const bucketsNeeded =
    bucketLiters > 0 && litersNeeded > 0 ? ceilSafe(litersNeeded / bucketLiters) : 0;
  const primerLiters = netArea > 0 ? ceilSafe(netArea / 10) : 0;
  const estimatedCost = bucketsNeeded * pricePerBucket;

  return {
    netArea,
    totalPaintArea,
    litersNeeded,
    bucketsNeeded,
    primerLiters,
    estimatedCost,
  };
}

export interface FlooringInput {
  lengthM: number;
  widthM: number;
  wastePct: number;
  packM2: number;
  pricePerM2: number;
}

export interface FlooringResult {
  netM2: number;
  withWasteM2: number;
  packsNeeded: number;
  purchasedM2: number;
  perimeterM: number;
  skirtingPieces: number;
  underlayM2: number;
  estimatedCost: number;
}

export function computeFlooringNeeds(input: FlooringInput): FlooringResult {
  const length = nonNegative(input.lengthM);
  const width = nonNegative(input.widthM);
  const wastePct = Math.min(100, nonNegative(input.wastePct));
  const packM2 = nonNegative(input.packM2);
  const pricePerM2 = nonNegative(input.pricePerM2);

  const netM2 = length * width;
  const withWasteM2 = netM2 * (1 + wastePct / 100);
  const packsNeeded =
    packM2 > 0 && withWasteM2 > 0 ? ceilSafe(withWasteM2 / packM2) : 0;
  const purchasedM2 = packsNeeded * packM2;
  const perimeterM = length > 0 && width > 0 ? 2 * (length + width) : 0;
  const skirtingPieces = perimeterM > 0 ? ceilSafe(perimeterM / 2.4) : 0;
  const underlayM2 = netM2 > 0 ? ceilSafe(netM2) : 0;
  const estimatedCost = purchasedM2 * pricePerM2;

  return {
    netM2,
    withWasteM2,
    packsNeeded,
    purchasedM2,
    perimeterM,
    skirtingPieces,
    underlayM2,
    estimatedCost,
  };
}

export interface TileSurfaceInput {
  widthM: number;
  heightM: number;
  deductM2: number;
}

export interface TileSurfaceResult {
  raw: number;
  net: number;
  withWaste: number;
  tilesCount: number;
  boxesNeeded: number;
  glueKg: number;
  groutKg: number;
}

export interface TileCalculationInput {
  surfaces: TileSurfaceInput[];
  tileWidthCm: number;
  tileHeightCm: number;
  wastePercent: number;
  boxAreaM2: number;
  pricePerM2: number;
  /** Optional editable adhesive (klej) settings */
  includeGlue?: boolean;
  glueKgPerM2?: number;
  glueBagKg?: number;
  gluePricePerBag?: number;
  /** Optional editable grout (fuga) settings */
  includeGrout?: boolean;
  groutKgPerM2?: number;
  groutPackKg?: number;
  groutPricePerPack?: number;
}

export interface TileCalculationResult {
  surfaceRows: TileSurfaceResult[];
  totalNetM2: number;
  totalWithWasteM2: number;
  tilesCount: number;
  safeBoxM2: number;
  boxesNeeded: number;
  purchasedM2: number;
  glueKg: number;
  glueBagKg: number;
  glueBags25kg: number;
  glueBagsNeeded: number;
  glueCost: number;
  groutKg: number;
  groutPackKg: number;
  groutPacksNeeded: number;
  groutCost: number;
  /** Backward-compatible tile purchase cost */
  estimatedCost: number;
  /** Combined cost: tiles + adhesive + grout */
  totalMaterialCost: number;
}

export function computeTileNeeds(input: TileCalculationInput): TileCalculationResult {
  const wastePercent = Math.min(100, nonNegative(input.wastePercent));
  const tileW = Math.max(1, nonNegative(input.tileWidthCm) || 1);
  const tileH = Math.max(1, nonNegative(input.tileHeightCm) || 1);
  const singleTileM2 = (tileW / 100) * (tileH / 100);
  const safeBoxM2 = nonNegative(input.boxAreaM2) > 0 ? nonNegative(input.boxAreaM2) : 1;

  const includeGlue = input.includeGlue !== false;
  const glueKgPerM2 =
    input.glueKgPerM2 !== undefined ? nonNegative(input.glueKgPerM2) : 5;
  const glueBagKg =
    input.glueBagKg !== undefined && nonNegative(input.glueBagKg) > 0
      ? nonNegative(input.glueBagKg)
      : 25;
  const gluePricePerBag =
    input.gluePricePerBag !== undefined ? nonNegative(input.gluePricePerBag) : 0;

  const includeGrout = input.includeGrout !== false;
  const groutKgPerM2 =
    input.groutKgPerM2 !== undefined ? nonNegative(input.groutKgPerM2) : 0.5;
  const groutPackKg =
    input.groutPackKg !== undefined && nonNegative(input.groutPackKg) > 0
      ? nonNegative(input.groutPackKg)
      : 2;
  const groutPricePerPack =
    input.groutPricePerPack !== undefined ? nonNegative(input.groutPricePerPack) : 0;

  const surfaceRows: TileSurfaceResult[] = input.surfaces.map((s) => {
    const raw = nonNegative(s.widthM) * nonNegative(s.heightM);
    const net = Math.max(0, raw - nonNegative(s.deductM2));
    const withWaste = net * (1 + wastePercent / 100);
    const rowTiles =
      singleTileM2 > 0 && withWaste > 0 ? ceilSafe(withWaste / singleTileM2) : 0;
    const rowBoxes = withWaste > 0 ? ceilSafe(withWaste / safeBoxM2) : 0;
    const rowGlueKg = includeGlue && net > 0 ? Math.round(net * glueKgPerM2 * 10) / 10 : 0;
    const rowGroutKg = includeGrout && net > 0 ? Math.round(net * groutKgPerM2 * 10) / 10 : 0;
    return {
      raw,
      net,
      withWaste,
      tilesCount: rowTiles,
      boxesNeeded: rowBoxes,
      glueKg: rowGlueKg,
      groutKg: rowGroutKg,
    };
  });

  const totalNetM2 = surfaceRows.reduce((sum, s) => sum + s.net, 0);
  const totalWithWasteM2 = totalNetM2 * (1 + wastePercent / 100);

  const tilesCount =
    singleTileM2 > 0 && totalWithWasteM2 > 0
      ? ceilSafe(totalWithWasteM2 / singleTileM2)
      : 0;

  const boxesNeeded = totalWithWasteM2 > 0 ? ceilSafe(totalWithWasteM2 / safeBoxM2) : 0;
  const purchasedM2 = boxesNeeded * safeBoxM2;

  const glueKg = includeGlue && totalNetM2 > 0 ? ceilSafe(totalNetM2 * glueKgPerM2) : 0;
  const glueBagsNeeded = glueKg > 0 ? ceilSafe(glueKg / glueBagKg) : 0;
  const glueBags25kg = glueKg > 0 ? ceilSafe(glueKg / 25) : 0;
  const glueCost = includeGlue ? glueBagsNeeded * gluePricePerBag : 0;

  const groutKg =
    includeGrout && totalNetM2 > 0
      ? Math.max(groutKgPerM2 > 0 ? 1 : 0, ceilSafe(totalNetM2 * groutKgPerM2))
      : 0;
  const groutPacksNeeded = groutKg > 0 ? ceilSafe(groutKg / groutPackKg) : 0;
  const groutCost = includeGrout ? groutPacksNeeded * groutPricePerPack : 0;

  const estimatedCost = purchasedM2 * nonNegative(input.pricePerM2);
  const totalMaterialCost = estimatedCost + glueCost + groutCost;

  return {
    surfaceRows,
    totalNetM2,
    totalWithWasteM2,
    tilesCount,
    safeBoxM2,
    boxesNeeded,
    purchasedM2,
    glueKg,
    glueBagKg,
    glueBags25kg,
    glueBagsNeeded,
    glueCost,
    groutKg,
    groutPackKg,
    groutPacksNeeded,
    groutCost,
    estimatedCost,
    totalMaterialCost,
  };
}

export interface HouseBudgetItemInput {
  enabled: boolean;
  cost: number;
}

export interface HouseBudgetResult {
  baseTotal: number;
  reservePctClamped: number;
  reserveAmount: number;
  grandTotal: number;
  costPerM2: number;
}

export function computeHouseBudget(
  items: HouseBudgetItemInput[],
  houseAreaM2: number,
  reservePct: number
): HouseBudgetResult {
  const baseTotal = items
    .filter((i) => i.enabled)
    .reduce((sum, i) => sum + nonNegative(i.cost), 0);
  const reservePctClamped = Math.min(100, nonNegative(reservePct));
  const reserveAmount = (baseTotal * reservePctClamped) / 100;
  const grandTotal = baseTotal + reserveAmount;
  const safeArea = nonNegative(houseAreaM2);
  const costPerM2 = safeArea > 0 ? grandTotal / safeArea : 0;

  return {
    baseTotal,
    reservePctClamped,
    reserveAmount,
    grandTotal,
    costPerM2,
  };
}

export interface FuelEntryInput {
  distanceKm: number;
  amount: number;
  unitPrice: number;
}

export interface FuelEntryResult {
  consumptionPer100: number;
  totalCost: number;
  costPer100Km: number;
}

export function computeFuelStats(input: FuelEntryInput): FuelEntryResult {
  const distanceKm = nonNegative(input.distanceKm);
  const amount = nonNegative(input.amount);
  const unitPrice = nonNegative(input.unitPrice);

  const consumptionPer100 = distanceKm > 0 ? (amount / distanceKm) * 100 : 0;
  const totalCost = amount * unitPrice;
  const costPer100Km = distanceKm > 0 ? (totalCost / distanceKm) * 100 : 0;

  return {
    consumptionPer100,
    totalCost,
    costPer100Km,
  };
}

export interface FuelLogSummary {
  totalLogKm: number;
  totalLogCost: number;
  avgLogConsumption: number;
  avgCostPerKm: number;
}

export function computeFuelLogSummary(
  entries: Array<{ distanceKm: number; totalCost: number; consumptionPer100: number }>,
  fallback: FuelEntryResult
): FuelLogSummary {
  const totalLogKm = entries.reduce((sum, e) => sum + nonNegative(e.distanceKm), 0);
  const totalLogCost = entries.reduce((sum, e) => sum + nonNegative(e.totalCost), 0);
  const avgLogConsumption =
    entries.length > 0
      ? entries.reduce((sum, e) => sum + nonNegative(e.consumptionPer100), 0) / entries.length
      : fallback.consumptionPer100;
  const avgCostPerKm = totalLogKm > 0 ? totalLogCost / totalLogKm : fallback.costPer100Km / 100;

  return {
    totalLogKm,
    totalLogCost,
    avgLogConsumption,
    avgCostPerKm,
  };
}
