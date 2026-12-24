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

export interface CmrComplianceInput {
  cmrNumber: string;
  sender: string;
  consignee: string;
  deliveryPlace: string;
  loadingPlace: string;
  loadingDate: string;
  carrier: string;
  vehiclePlates: string;
  issuePlace: string;
  issueDate: string;
  adrEnabled?: boolean;
  adrClass?: string;
  adrUnNumber?: string;
  cargoRows: Array<{
    nature: string;
    packages: string;
    packing: string;
    weightKg: number;
    volumeM3: number;
  }>;
}

export interface CmrComplianceIssue {
  level: "warning" | "info";
  box: string;
  message: string;
}

/**
 * Validates CMR consignment note against Geneva CMR Convention (1956) Art. 6
 * and EU IRU 2007 road transport inspection requirements.
 */
export function getCmrComplianceIssues(input: CmrComplianceInput): CmrComplianceIssue[] {
  const issues: CmrComplianceIssue[] = [];

  if (!input.sender.trim()) {
    issues.push({
      level: "warning",
      box: "Pole 1",
      message: "Brak nazwy i adresu Nadawcy (wymagane wg art. 6 ust. 1 lit. b Konwencji CMR).",
    });
  }
  if (!input.consignee.trim()) {
    issues.push({
      level: "warning",
      box: "Pole 2",
      message: "Brak nazwy i adresu Odbiorcy (wymagane wg art. 6 ust. 1 lit. e Konwencji CMR).",
    });
  }
  if (!input.deliveryPlace.trim()) {
    issues.push({
      level: "warning",
      box: "Pole 3",
      message: "Brak miejsca przeznaczenia / rozładunku (art. 6 ust. 1 lit. d).",
    });
  }
  if (!input.loadingPlace.trim() || !input.loadingDate.trim()) {
    issues.push({
      level: "warning",
      box: "Pole 4",
      message: "Uzupełnij miejsce i datę przyjęcia towaru do przewozu (art. 6 ust. 1 lit. d).",
    });
  }
  if (!input.carrier.trim()) {
    issues.push({
      level: "warning",
      box: "Pole 16",
      message: "Brak danych Przewoźnika (wymagane wg art. 6 ust. 1 lit. c Konwencji CMR).",
    });
  }
  if (!input.vehiclePlates.trim()) {
    issues.push({
      level: "info",
      box: "Pole 16",
      message: "Wpisz numer rejestracyjny ciągnika i naczepy (wymagany przy kontrolach BAG/ITD w UE).",
    });
  }
  if (!input.issuePlace.trim() || !input.issueDate.trim()) {
    issues.push({
      level: "warning",
      box: "Pole 21",
      message: "Brak miejsca i daty wystawienia listu CMR (art. 6 ust. 1 lit. a).",
    });
  }

  const validCargo = input.cargoRows.filter((r) => r.nature.trim().length > 0);
  if (validCargo.length === 0) {
    issues.push({
      level: "warning",
      box: "Pola 6-12",
      message: "Podaj przynajmniej jedną pozycję towaru z opisem rodzaju ładunku (art. 6 ust. 1 lit. f).",
    });
  }

  const metrics = computeCmrLoadMetrics(
    input.cargoRows.map((r) => ({
      quantity: r.packages,
      packaging: r.packing,
      weightKg: r.weightKg,
      volumeM3: r.volumeM3,
    }))
  );

  if (metrics.totalWeightKg <= 0) {
    issues.push({
      level: "warning",
      box: "Pole 11",
      message: "Waga brutto ładunku (kg) musi być większa od zera (art. 6 ust. 1 lit. h).",
    });
  }

  if (metrics.weightOverload) {
    issues.push({
      level: "warning",
      box: "Pole 11",
      message: `Masa ładunku (${metrics.totalWeightKg} kg) przekracza standardową ładowność 24 000 kg (Dyrektywa UE 96/53/WE - sprawdź naciski osi).`,
    });
  }

  if (metrics.palletOverload) {
    issues.push({
      level: "warning",
      box: "Pola 7-8",
      message: `Liczba palet / LDM (${metrics.ldm} LDM) przekracza standardową naczepę 13,6 m (33 EUR).`,
    });
  }

  if (input.adrEnabled) {
    if (!input.adrUnNumber?.trim() || !input.adrClass?.trim()) {
      issues.push({
        level: "warning",
        box: "ADR",
        message: "Dla towarów niebezpiecznych ADR (art. 6 ust. 1 lit. f CMR / ADR 5.4.1) podaj numer UN oraz klasę ADR.",
      });
    }
  }

  return issues;
}

