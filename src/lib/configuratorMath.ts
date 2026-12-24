import { OfferItem } from "@/types/offer";

export type ConfiguratorModuleId = "kitchen" | "windows" | "solar" | "turnkey";

export interface KitchenConfig {
  layout: "linear" | "L" | "U";
  lengthMeters: number;
  hasIsland: boolean;
  frontMaterial: "laminate" | "acrylic" | "lacquer" | "veneer";
  countertop: "laminate" | "quartz" | "sintered";
  hardwareTier: "standard" | "premium";
  includeInstallAndAppliancesFit: boolean;
}

export interface WindowsConfig {
  windowCount: number;
  avgWidthCm: number;
  avgHeightCm: number;
  glazing: "double" | "triple";
  frameColor: "white" | "anthracite" | "oak";
  patioHstCount: number;
  electricShuttersCount: number;
  warmInstall: boolean;
}

export interface SolarConfig {
  annualKwhUsage: number;
  roofType: "pitched" | "flat";
  batteryKwh: 0 | 5 | 10 | 15;
  heatPumpKw: 0 | 8 | 12 | 16;
  electricityPricePln: number;
}

export interface TurnkeyConfig {
  areaM2: number;
  bathroomsCount: number;
  tier: "eco" | "comfort" | "architect";
  includeDoorsAndTrim: boolean;
  includeLightingAndBuiltIns: boolean;
}

export interface ConfiguratorEstimate {
  moduleId: ConfiguratorModuleId;
  titlePl: string;
  titleEn: string;
  totalNet: number;
  vatRate: number;
  totalGross: number;
  headlineMetricPl: string;
  headlineMetricEn: string;
  secondaryMetricPl: string;
  secondaryMetricEn: string;
  specs: Array<{ labelPl: string; labelEn: string; valuePl: string; valueEn: string }>;
  items: OfferItem[];
}

export const DEFAULT_KITCHEN_CONFIG: KitchenConfig = {
  layout: "L",
  lengthMeters: 4.4,
  hasIsland: true,
  frontMaterial: "lacquer",
  countertop: "quartz",
  hardwareTier: "premium",
  includeInstallAndAppliancesFit: true,
};

export const DEFAULT_WINDOWS_CONFIG: WindowsConfig = {
  windowCount: 8,
  avgWidthCm: 150,
  avgHeightCm: 145,
  glazing: "triple",
  frameColor: "anthracite",
  patioHstCount: 1,
  electricShuttersCount: 6,
  warmInstall: true,
};

export const DEFAULT_SOLAR_CONFIG: SolarConfig = {
  annualKwhUsage: 6500,
  roofType: "pitched",
  batteryKwh: 10,
  heatPumpKw: 12,
  electricityPricePln: 1.15,
};

export const DEFAULT_TURNKEY_CONFIG: TurnkeyConfig = {
  areaM2: 68,
  bathroomsCount: 2,
  tier: "comfort",
  includeDoorsAndTrim: true,
  includeLightingAndBuiltIns: true,
};

export function estimateKitchen(cfg: KitchenConfig): ConfiguratorEstimate {
  const len = Math.max(1.5, Math.min(14, Number(cfg.lengthMeters) || 3));
  const layoutMultiplier = cfg.layout === "U" ? 1.18 : cfg.layout === "L" ? 1.08 : 1.0;
  const effectiveLen = Math.round(len * layoutMultiplier * 10) / 10;

  const frontRateMap = {
    laminate: 2400,
    acrylic: 3100,
    lacquer: 3750,
    veneer: 4400,
  };
  const topRateMap = {
    laminate: 550,
    quartz: 1650,
    sintered: 2450,
  };

  const cabinetryUnitPrice = Math.round(frontRateMap[cfg.frontMaterial] * (cfg.hardwareTier === "premium" ? 1.14 : 1));
  const countertopUnitPrice = topRateMap[cfg.countertop];
  const islandCost = cfg.hasIsland ? 7400 : 0;
  const installCost = cfg.includeInstallAndAppliancesFit ? Math.round(len * 850 + (cfg.hasIsland ? 1200 : 0)) : 0;

  const items: OfferItem[] = [
    {
      id: "kit-cab",
      title: `Zabudowa kuchenna na wymiar (${cfg.layout === "linear" ? "jednorzędowa" : `układ ${cfg.layout}`})`,
      description: `Fronty: ${cfg.frontMaterial}, okucia ${cfg.hardwareTier === "premium" ? "Blum/Hettich cichy domyk" : "standardowe"}`,
      quantity: effectiveLen,
      unit: "mb",
      netPrice: cabinetryUnitPrice,
      vatRate: 23,
    },
    {
      id: "kit-top",
      title: `Blat roboczy (${cfg.countertop === "laminate" ? "laminat HPL" : cfg.countertop === "quartz" ? "konglomerat kwarcowy" : "spiek kwarcowy"})`,
      description: `Wycięcia pod zlew i płytę + obróbka krawędzi`,
      quantity: effectiveLen,
      unit: "mb",
      netPrice: countertopUnitPrice,
      vatRate: 23,
    },
  ];

  if (cfg.hasIsland) {
    items.push({
      id: "kit-island",
      title: "Wyspa kuchenna z szufladami i cokołem",
      description: "Korpus wolnostojący 180×95 cm z wykończeniem blatu",
      quantity: 1,
      unit: "kpl.",
      netPrice: islandCost,
      vatRate: 23,
    });
  }

  if (installCost > 0) {
    items.push({
      id: "kit-install",
      title: "Transport, montaż zabudowy i podłączenie AGD",
      description: "Poziomowanie korpusów, regulacja frontów, silikonowanie",
      quantity: 1,
      unit: "usł.",
      netPrice: installCost,
      vatRate: 8,
    });
  }

  const totalNet = items.reduce((s, it) => s + it.quantity * it.netPrice, 0);
  const totalGross = items.reduce((s, it) => s + it.quantity * it.netPrice * (1 + it.vatRate / 100), 0);

  return {
    moduleId: "kitchen",
    titlePl: "Konfigurator Kuchni i Mebli na Wymiar",
    titleEn: "Custom Kitchen & Cabinetry Configurator",
    totalNet,
    vatRate: 23,
    totalGross,
    headlineMetricPl: `${effectiveLen.toFixed(1)} mb zabudowy`,
    headlineMetricEn: `${effectiveLen.toFixed(1)} m cabinetry`,
    secondaryMetricPl: cfg.hasIsland ? "Z wyspą kuchenną" : `Układ ${cfg.layout}`,
    secondaryMetricEn: cfg.hasIsland ? "With kitchen island" : `${cfg.layout} layout`,
    specs: [
      { labelPl: "Układ zabudowy", labelEn: "Layout", valuePl: cfg.layout === "linear" ? "Jednorzędowy" : `Układ ${cfg.layout}`, valueEn: cfg.layout },
      { labelPl: "Długość robocza", labelEn: "Effective length", valuePl: `${effectiveLen.toFixed(1)} mb`, valueEn: `${effectiveLen.toFixed(1)} m` },
      { labelPl: "Okucia", labelEn: "Hardware", valuePl: cfg.hardwareTier === "premium" ? "Premium (cichy domyk)" : "Standard", valueEn: cfg.hardwareTier },
    ],
    items,
  };
}

export function estimateWindows(cfg: WindowsConfig): ConfiguratorEstimate {
  const count = Math.max(1, Math.min(40, Math.round(cfg.windowCount) || 1));
  const areaEach = (Math.max(40, cfg.avgWidthCm) / 100) * (Math.max(40, cfg.avgHeightCm) / 100);
  const totalArea = Math.round(areaEach * count * 100) / 100;
  const glazingPricePerM2 = cfg.glazing === "triple" ? 1320 : 980;
  const colorMult = cfg.frameColor === "white" ? 1 : cfg.frameColor === "anthracite" ? 1.16 : 1.22;
  const unitWindowPrice = Math.round(areaEach * glazingPricePerM2 * colorMult);

  const items: OfferItem[] = [
    {
      id: "win-std",
      title: `Okna PVC (${cfg.avgWidthCm}×${cfg.avgHeightCm} cm, pakiet ${cfg.glazing === "triple" ? "3-szybowy" : "2-szybowy"})`,
      description: `Kolor okleiny: ${cfg.frameColor === "white" ? "Biel" : cfg.frameColor === "anthracite" ? "Antracyt obustronny" : "Złoty dąb"}`,
      quantity: count,
      unit: "szt.",
      netPrice: unitWindowPrice,
      vatRate: 23,
    },
  ];

  if (cfg.patioHstCount > 0) {
    items.push({
      id: "win-hst",
      title: "Drzwi tarasowe przesuwne HST (300×230 cm)",
      description: "Niski próg aluminiowy, pakiet ciepły 3-szybowy",
      quantity: cfg.patioHstCount,
      unit: "szt.",
      netPrice: 12800,
      vatRate: 23,
    });
  }

  if (cfg.electricShuttersCount > 0) {
    items.push({
      id: "win-shut",
      title: "Rolety zewnętrzne aluminiowe z napędem elektrycznym",
      description: "Pancerz ocieplony pianką + sterowanie przewodowe/radiowe",
      quantity: cfg.electricShuttersCount,
      unit: "szt.",
      netPrice: 1450,
      vatRate: 23,
    });
  }

  if (cfg.warmInstall) {
    items.push({
      id: "win-inst",
      title: "Ciepły montaż warstwowy (taśmy paroszczelne i paroprzepuszczalne)",
      description: "Przygotowanie ościeży, taśmy SWS, kotwy i ciepły parapet XPS",
      quantity: count + cfg.patioHstCount,
      unit: "otw.",
      netPrice: 490,
      vatRate: 8,
    });
  }

  const totalNet = items.reduce((s, it) => s + it.quantity * it.netPrice, 0);
  const totalGross = items.reduce((s, it) => s + it.quantity * it.netPrice * (1 + it.vatRate / 100), 0);

  return {
    moduleId: "windows",
    titlePl: "Konfigurator Okien, Drzwi i Rolet",
    titleEn: "Windows, Doors & Shutters Configurator",
    totalNet,
    vatRate: 23,
    totalGross,
    headlineMetricPl: `${totalArea.toFixed(1)} m² przeszkleń`,
    headlineMetricEn: `${totalArea.toFixed(1)} m² glazing`,
    secondaryMetricPl: `${count} okien + ${cfg.patioHstCount} HST`,
    secondaryMetricEn: `${count} windows + ${cfg.patioHstCount} HST`,
    specs: [
      { labelPl: "Pakiet szybowy", labelEn: "Glazing", valuePl: cfg.glazing === "triple" ? "3-szybowy (Ug 0.5)" : "2-szybowy (Ug 1.0)", valueEn: cfg.glazing },
      { labelPl: "Kolor ramy", labelEn: "Frame finish", valuePl: cfg.frameColor === "anthracite" ? "Antracyt" : cfg.frameColor === "oak" ? "Złoty dąb" : "Biel", valueEn: cfg.frameColor },
      { labelPl: "Montaż", labelEn: "Installation", valuePl: cfg.warmInstall ? "Ciepły (taśmy)" : "Bez montażu", valueEn: cfg.warmInstall ? "Warm tape install" : "Supply only" },
    ],
    items,
  };
}

export function estimateSolar(cfg: SolarConfig): ConfiguratorEstimate {
  const usage = Math.max(2000, Math.min(35000, Number(cfg.annualKwhUsage) || 5000));
  const kwp = Math.max(3, Math.round((usage / 980) * 10) / 10);
  const panelsCount = Math.ceil((kwp * 1000) / 450); // 450 Wp panels
  const pvPricePerKwp = cfg.roofType === "flat" ? 3950 : 3550;

  const items: OfferItem[] = [
    {
      id: "sol-pv",
      title: `Instalacja fotowoltaiczna ${kwp.toFixed(1)} kWp (${panelsCount} × 450 Wp)`,
      description: `Konstrukcja na dach ${cfg.roofType === "flat" ? "płaski (balast/ekierki)" : "skośny"}, falownik hybrydowy 3-fazowy`,
      quantity: kwp,
      unit: "kWp",
      netPrice: pvPricePerKwp,
      vatRate: 8,
    },
  ];

  if (cfg.batteryKwh > 0) {
    items.push({
      id: "sol-bat",
      title: `Magazyn energii LiFePO4 (${cfg.batteryKwh} kWh)`,
      description: "Moduł bateryjny wysokonapięciowy z BMS i funkcją backup EPS",
      quantity: cfg.batteryKwh,
      unit: "kWh",
      netPrice: 1750,
      vatRate: 8,
    });
  }

  if (cfg.heatPumpKw > 0) {
    items.push({
      id: "sol-hp",
      title: `Pompa ciepła powietrze-woda ${cfg.heatPumpKw} kW (R290)`,
      description: "Jednostka monoblok/split, zasobnik CWU 250 L, bufor i montaż",
      quantity: 1,
      unit: "kpl.",
      netPrice: 28000 + cfg.heatPumpKw * 1150,
      vatRate: 8,
    });
  }

  const totalNet = items.reduce((s, it) => s + it.quantity * it.netPrice, 0);
  const totalGross = items.reduce((s, it) => s + it.quantity * it.netPrice * (1 + it.vatRate / 100), 0);
  const annualSavings = Math.round(kwp * 950 * (cfg.batteryKwh > 0 ? 0.92 : 0.72) * cfg.electricityPricePln);
  const paybackYears = annualSavings > 0 ? Math.max(2.5, Math.round((totalGross / annualSavings) * 10) / 10) : 0;

  return {
    moduleId: "solar",
    titlePl: "Konfigurator Fotowoltaiki i Pomp Ciepła",
    titleEn: "Solar PV & Heat Pump Configurator",
    totalNet,
    vatRate: 8,
    totalGross,
    headlineMetricPl: `${kwp.toFixed(1)} kWp (${panelsCount} paneli)`,
    headlineMetricEn: `${kwp.toFixed(1)} kWp (${panelsCount} panels)`,
    secondaryMetricPl: `Oszczędność ~${annualSavings.toLocaleString("pl-PL")} zł/rok · zwrot ${paybackYears} lat`,
    secondaryMetricEn: `~${annualSavings.toLocaleString("en-US")} PLN/yr savings · ${paybackYears} yrs ROI`,
    specs: [
      { labelPl: "Liczba modułów", labelEn: "PV Modules", valuePl: `${panelsCount} szt. (450 Wp)`, valueEn: `${panelsCount} pcs (450 Wp)` },
      { labelPl: "Magazyn energii", labelEn: "Battery", valuePl: cfg.batteryKwh > 0 ? `${cfg.batteryKwh} kWh` : "Brak", valueEn: cfg.batteryKwh > 0 ? `${cfg.batteryKwh} kWh` : "None" },
      { labelPl: "Pompa ciepła", labelEn: "Heat Pump", valuePl: cfg.heatPumpKw > 0 ? `${cfg.heatPumpKw} kW` : "Brak", valueEn: cfg.heatPumpKw > 0 ? `${cfg.heatPumpKw} kW` : "None" },
    ],
    items,
  };
}

export function estimateTurnkey(cfg: TurnkeyConfig): ConfiguratorEstimate {
  const area = Math.max(15, Math.min(450, Number(cfg.areaM2) || 55));
  const baths = Math.max(1, Math.min(5, Math.round(cfg.bathroomsCount) || 1));

  const tierRate = {
    eco: { baseM2: 1450, bath: 16500, labelPl: "Ekonomiczny", labelEn: "Essential" },
    comfort: { baseM2: 2150, bath: 24500, labelPl: "Komfort", labelEn: "Comfort" },
    architect: { baseM2: 3250, bath: 36000, labelPl: "Premium Architekt", labelEn: "Architect Premium" },
  }[cfg.tier];

  const items: OfferItem[] = [
    {
      id: "turn-base",
      title: `Wykończenie pod klucz - pakiet ${tierRate.labelPl}`,
      description: "Gładzie, malowanie dwukrotne, podłogi z listwami, biały montaż elektryczny",
      quantity: area,
      unit: "m²",
      netPrice: tierRate.baseM2,
      vatRate: 8,
    },
    {
      id: "turn-bath",
      title: "Kompleksowe wykonanie łazienek z hydroizolacją",
      description: "Płytki gresowe, zabudowy GK/stelaże, armatura podtynkowa, fugowanie",
      quantity: baths,
      unit: "szt.",
      netPrice: tierRate.bath,
      vatRate: 8,
    },
  ];

  if (cfg.includeDoorsAndTrim) {
    const doorsCount = Math.max(2, Math.round(area / 14));
    items.push({
      id: "turn-doors",
      title: "Drzwi wewnętrzne bezprzylgowe z montażem",
      description: "Ościeżnice regulowane, klamki i obróbka progów",
      quantity: doorsCount,
      unit: "kpl.",
      netPrice: cfg.tier === "architect" ? 2950 : cfg.tier === "comfort" ? 2100 : 1450,
      vatRate: 8,
    });
  }

  if (cfg.includeLightingAndBuiltIns) {
    items.push({
      id: "turn-light",
      title: "Oświetlenie LED, sufity podwieszane i szafy wnękowe",
      description: "Szyny magnetyczne, taśmy LED architektoniczne + zabudowa przedpokoju",
      quantity: area,
      unit: "m²",
      netPrice: cfg.tier === "architect" ? 580 : 320,
      vatRate: 8,
    });
  }

  const totalNet = items.reduce((s, it) => s + it.quantity * it.netPrice, 0);
  const totalGross = items.reduce((s, it) => s + it.quantity * it.netPrice * (1 + it.vatRate / 100), 0);

  return {
    moduleId: "turnkey",
    titlePl: "Konfigurator Wykończenia Pod Klucz",
    titleEn: "Turnkey Interior Fit-Out Configurator",
    totalNet,
    vatRate: 8,
    totalGross,
    headlineMetricPl: `${area} m² · Pakiet ${tierRate.labelPl}`,
    headlineMetricEn: `${area} m² · ${tierRate.labelEn} Tier`,
    secondaryMetricPl: `${Math.round(totalGross / area).toLocaleString("pl-PL")} zł/m² brutto`,
    secondaryMetricEn: `${Math.round(totalGross / area).toLocaleString("en-US")} PLN/m² gross`,
    specs: [
      { labelPl: "Powierzchnia lokalu", labelEn: "Floor Area", valuePl: `${area} m²`, valueEn: `${area} m²` },
      { labelPl: "Łazienki", labelEn: "Bathrooms", valuePl: `${baths} szt.`, valueEn: `${baths}` },
      { labelPl: "Standard prac", labelEn: "Finish Tier", valuePl: tierRate.labelPl, valueEn: tierRate.labelEn },
    ],
    items,
  };
}
