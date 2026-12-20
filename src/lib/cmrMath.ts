export interface CmrCargoInput {
  quantity: string;
  packaging: string;
  weightKg: number;
  volumeM3: number;
}

export interface CmrLoadMetrics {
  eurPallets: number;
  ldm: number;
  maxLdm: number;
  ldmFillPercent: number;
  totalWeightKg: number;
  maxPayloadKg: number;
  totalVolumeM3: number;
  palletOverload: boolean;
  weightOverload: boolean;
}

export const STANDARD_TRAILER_MAX_LDM = 13.6;
export const STANDARD_TRAILER_MAX_EUR_PALLETS = 33;
export const STANDARD_TRAILER_MAX_PAYLOAD_KG = 24_000;

export function parseNumericCount(raw: string): number {
  const match = raw.replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function isPalletPackaging(packaging: string): boolean {
  const low = packaging.toLowerCase();
  return (
    low.includes("palet") ||
    low.includes("epal") ||
    low.includes("eur") ||
    low.includes("pallet")
  );
}

/**
 * Computes EUR-pallet count, LDM (Loading Meters: 1 EUR pallet = 0.4 LDM),
 * and standard 13.6m / 24t curtain-sider trailer overload alerts.
 */
export function computeCmrLoadMetrics(items: CmrCargoInput[]): CmrLoadMetrics {
  let eurPallets = 0;
  let totalWeightKg = 0;
  let totalVolumeM3 = 0;

  for (const item of items) {
    const w = Number.isFinite(item.weightKg) && item.weightKg > 0 ? item.weightKg : 0;
    const v = Number.isFinite(item.volumeM3) && item.volumeM3 > 0 ? item.volumeM3 : 0;
    totalWeightKg += w;
    totalVolumeM3 += v;

    if (isPalletPackaging(item.packaging || "")) {
      eurPallets += parseNumericCount(item.quantity || "");
    }
  }

  const ldm = Math.round(eurPallets * 0.4 * 100) / 100;
  const ldmFillPercent = Math.min(
    150,
    Math.round((ldm / STANDARD_TRAILER_MAX_LDM) * 100)
  );

  return {
    eurPallets: Math.round(eurPallets * 10) / 10,
    ldm,
    maxLdm: STANDARD_TRAILER_MAX_LDM,
    ldmFillPercent,
    totalWeightKg: Math.round(totalWeightKg * 10) / 10,
    maxPayloadKg: STANDARD_TRAILER_MAX_PAYLOAD_KG,
    totalVolumeM3: Math.round(totalVolumeM3 * 100) / 100,
    palletOverload: eurPallets > STANDARD_TRAILER_MAX_EUR_PALLETS || ldm > STANDARD_TRAILER_MAX_LDM,
    weightOverload: totalWeightKg > STANDARD_TRAILER_MAX_PAYLOAD_KG,
  };
}
