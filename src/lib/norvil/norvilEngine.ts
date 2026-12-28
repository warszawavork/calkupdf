import type {
  NorvilConfigurationState,
  NorvilCostCalculationResult,
  NorvilCostLineItem,
  NorvilModelSpec,
  NorvilPricingRates,
} from "./norvilTypes";

export function getRecommendedTrucks(area: number): number {
  if (area <= 38) return 1;
  if (area <= 75) return 2;
  if (area <= 115) return 3;
  if (area <= 160) return 4;
  return 6;
}

export function generateNorvilQuoteNumber(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const seq = String(Math.floor(100 + (now.getTime() % 900)));
  return `NOR-${y}-${m}-${seq}`;
}

export function createInitialNorvilConfig(
  defaultItemVatRates: Record<string, number>,
  now: Date = new Date()
): NorvilConfigurationState {
  const isoDate = now.toISOString().slice(0, 10);
  return {
    clientName: "",
    clientPhone: "",
    clientEmail: "",
    clientLocation: "",
    quoteNumber: generateNorvilQuoteNumber(now),
    quoteDate: isoDate,
    offerValidityDays: 30,

    houseArea: 55,
    constructionStandard: "pod_klucz",
    insulationType: "wt2021",
    storeyType: "parter",
    uploadedSketchUrl: null,
    uploadedSketchName: null,

    architectPackage: "mieszkalny_70",

    radiatorsCount: 0,
    acCount: 1,
    underfloorHeatingEnabled: true,
    underfloorHeatingArea: 55,

    foundationType: "slupy",
    bathroomPackage: "podstawowy",

    coveredTerraceArea: 0,
    openTerraceArea: 0,

    transportType: "fabryczny",
    transportDistanceKm: 100,
    transportTrucksCount: getRecommendedTrucks(55),

    furniturePackage: "brak",
    fireplaceOption: "brak",
    roofOption: "standard",

    itemVatRates: { ...defaultItemVatRates },
    vatRate: 0.23,

    pdfPageLayout: "1_strona",
    pdfPricingMode: "pelny",
    hiddenItemPriceIds: [],
    excludedItemIds: [],
    customPdfItems: [],
    contactMethod: "email",
    notes: "",
    customAgreements: [],

    customDiscountAmount: 0,
    customDiscountLabel: "Rabat Inwestorski NORVIL",
    specialDiscountAmount: 0,
    specialDiscountLabel: "Rabat Specjalny / Negocjacyjny",
    finalOfferDiscountAmount: 0,
    finalOfferDiscountLabel: "Rabat Koncowy Oferty",
  };
}

export function computeOfferExpiryDate(quoteDateStr?: string, validityDays = 30): string {
  const base = quoteDateStr && /^\d{4}-\d{2}-\d{2}$/.test(quoteDateStr)
    ? new Date(`${quoteDateStr}T12:00:00Z`)
    : new Date();
  const safeDays = Math.max(1, Math.min(365, Math.round(Number(validityDays) || 30)));
  const exp = new Date(base.getTime() + safeDays * 24 * 60 * 60 * 1000);
  return exp.toISOString().slice(0, 10);
}

export function getFoundationTotalArea(
  config: Pick<
    NorvilConfigurationState,
    "houseArea" | "coveredTerraceArea" | "openTerraceArea" | "excludedItemIds"
  >
): { houseArea: number; terraceArea: number; totalArea: number } {
  const excluded = new Set(config.excludedItemIds || []);
  const houseArea = Math.max(0, Number(config.houseArea) || 0);
  const covered = excluded.has("terrace_covered")
    ? 0
    : Math.max(0, Number(config.coveredTerraceArea) || 0);
  const open = excluded.has("terrace_open")
    ? 0
    : Math.max(0, Number(config.openTerraceArea) || 0);
  const terraceArea = covered + open;
  return { houseArea, terraceArea, totalArea: houseArea + terraceArea };
}

export function calculateModelPreviewPrices(
  model: NorvilModelSpec,
  rates: NorvilPricingRates
) {
  const podKluczRate = rates.baseM2Price.pod_klucz;
  const deweloperskiRate = rates.baseM2Price.deweloperski;
  const rekreacyjnyRate = podKluczRate + rates.insulationM2Diff.rekreacyjny;

  const podKluczNet = model.area * podKluczRate;
  const podKluczGross = Math.round(podKluczNet * 1.08);
  const deweloperskiNet = model.area * deweloperskiRate;
  const deweloperskiGross = Math.round(deweloperskiNet * 1.08);
  const rekreacyjnyNet = model.area * rekreacyjnyRate;
  const rekreacyjnyGross = Math.round(rekreacyjnyNet * 1.08);

  return {
    podKluczNet,
    podKluczGross,
    podKluczRate,
    deweloperskiNet,
    deweloperskiGross,
    deweloperskiRate,
    rekreacyjnyNet,
    rekreacyjnyGross,
    rekreacyjnyRate,
  };
}

export function sanitizeNorvilPricingRates(
  raw: unknown,
  fallback: NorvilPricingRates
): NorvilPricingRates {
  if (!raw || typeof raw !== "object") {
    return structuredClone(fallback);
  }
  const src = raw as Record<string, unknown>;
  const num = (val: unknown, fb: number): number => {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fb;
  };
  const obj = (val: unknown): Record<string, unknown> =>
    val && typeof val === "object" ? (val as Record<string, unknown>) : {};

  const baseM2 = obj(src.baseM2Price);
  const insDiff = obj(src.insulationM2Diff);
  const storey = obj(src.storeyMultiplier);
  const arch = obj(src.architect);
  const found = obj(src.foundationM2Price);
  const bath = obj(src.bathroom);
  const furn = obj(src.furniture);
  const fire = obj(src.fireplace);

  return {
    baseM2Price: {
      pod_klucz: num(baseM2.pod_klucz, fallback.baseM2Price.pod_klucz),
      deweloperski: num(baseM2.deweloperski, fallback.baseM2Price.deweloperski),
    },
    insulationM2Diff: {
      wt2021: num(insDiff.wt2021, fallback.insulationM2Diff.wt2021),
      rekreacyjny: num(insDiff.rekreacyjny, fallback.insulationM2Diff.rekreacyjny),
    },
    storeyMultiplier: {
      parter: num(storey.parter, fallback.storeyMultiplier.parter),
      poddasze: num(storey.poddasze, fallback.storeyMultiplier.poddasze),
      pietro: num(storey.pietro, fallback.storeyMultiplier.pietro),
    },
    architect: {
      letniskowy: num(arch.letniskowy, fallback.architect.letniskowy),
      mieszkalny_70: num(arch.mieszkalny_70, fallback.architect.mieszkalny_70),
      mieszkalny_120: num(arch.mieszkalny_120, fallback.architect.mieszkalny_120),
      premium: num(arch.premium, fallback.architect.premium),
      wlasny: 0,
    },
    radiatorUnit: num(src.radiatorUnit, fallback.radiatorUnit),
    acUnit: num(src.acUnit, fallback.acUnit),
    underfloorHeatingM2: num(src.underfloorHeatingM2, fallback.underfloorHeatingM2),
    foundationM2Price: {
      slupy: num(found.slupy, fallback.foundationM2Price.slupy),
      lawy: num(found.lawy, fallback.foundationM2Price.lawy),
      plyta: num(found.plyta, fallback.foundationM2Price.plyta),
      brak: 0,
    },
    bathroom: {
      podstawowy: num(bath.podstawowy, fallback.bathroom.podstawowy),
      premium: num(bath.premium, fallback.bathroom.premium),
      brak: 0,
    },
    coveredTerraceM2Price: num(src.coveredTerraceM2Price, fallback.coveredTerraceM2Price),
    openTerraceM2Price: num(src.openTerraceM2Price, fallback.openTerraceM2Price),
    transportKmPerTruck: num(src.transportKmPerTruck, fallback.transportKmPerTruck),
    furniture: {
      kuchnia: num(furn.kuchnia, fallback.furniture.kuchnia),
      kuchnia_meble: num(furn.kuchnia_meble, fallback.furniture.kuchnia_meble),
      meble: num(furn.meble, fallback.furniture.meble),
      brak: 0,
    },
    fireplace: {
      koza: num(fire.koza, fallback.fireplace.koza),
      przygotowanie: num(fire.przygotowanie, fallback.fireplace.przygotowanie),
      brak: 0,
    },
    roofMpzpM2Price: num(src.roofMpzpM2Price, fallback.roofMpzpM2Price),
    globalDiscountAmount: num(src.globalDiscountAmount, fallback.globalDiscountAmount),
  };
}

export function calculateNorvilCost(
  config: NorvilConfigurationState,
  rates: NorvilPricingRates,
  defaultItemVatRates: Record<string, number> = {}
): NorvilCostCalculationResult {
  const rawItems: Array<{
    id: string;
    category: string;
    label: string;
    details: string;
    calculationDetails: string;
    netPrice: number;
    included: boolean;
    customVat?: number;
  }> = [];

  const houseArea = Math.max(0, Number(config.houseArea) || 0);

  // 1. Konstrukcja i standard bazowy
  if (houseArea > 0) {
    const baseStandardM2 =
      config.constructionStandard === "deweloperski"
        ? rates.baseM2Price.deweloperski
        : rates.baseM2Price.pod_klucz;
    const insulationM2 =
      config.insulationType === "rekreacyjny"
        ? rates.insulationM2Diff.rekreacyjny
        : rates.insulationM2Diff.wt2021;
    const storeyFactor = rates.storeyMultiplier[config.storeyType] ?? 1;
    const effectiveM2Rate = Math.round((baseStandardM2 + insulationM2) * storeyFactor);

    const stdLabel =
      config.constructionStandard === "deweloperski"
        ? "Standard Deweloperski"
        : "Standard NORVIL (Pod Klucz)";
    const insLabel =
      config.insulationType === "rekreacyjny" ? "Rekreacyjny" : "Caloroczny WT2021";
    const storeyLabel =
      config.storeyType === "poddasze"
        ? "Poddasze uzytkowe"
        : config.storeyType === "pietro"
          ? "Pietro"
          : "Parter";

    rawItems.push({
      id: "base_construction",
      category: "Konstrukcja i Standard",
      label: `Budynek modulowy ${houseArea} m2 (${stdLabel})`,
      details: `${insLabel}, uklad: ${storeyLabel}`,
      calculationDetails: `${houseArea} m2 x ${effectiveM2Rate.toLocaleString("pl-PL")} zl/m2`,
      netPrice: houseArea * effectiveM2Rate,
      included: true,
    });
  }

  // 2. Projekt architektoniczny
  const architectLabels: Record<string, string> = {
    letniskowy: "Projekt letniskowy do 70 m2",
    mieszkalny_70: "Projekt budowlany mieszkalny do 70 m2",
    mieszkalny_120: "Projekt budowlany mieszkalny 70-120 m2",
    premium: "Projekt indywidualny Premium + formalnosci",
    wlasny: "Wlasny projekt Inwestora",
  };
  const architectNet = rates.architect[config.architectPackage] ?? 0;
  if (config.architectPackage !== "wlasny" && architectNet !== 0) {
    rawItems.push({
      id: "architect",
      category: "Projekt",
      label: "Dokumentacja architektoniczno-budowlana",
      details: architectLabels[config.architectPackage] || config.architectPackage,
      calculationDetails: "Pakiet projektowy",
      netPrice: architectNet,
      included: true,
    });
  }

  // 3. Ogrzewanie i klimatyzacja
  if (config.radiatorsCount > 0) {
    rawItems.push({
      id: "radiators",
      category: "Ogrzewanie i HVAC",
      label: "Grzejniki elektryczne energooszczedne WiFi",
      details: "Konwektory ze sterowaniem elektronicznym",
      calculationDetails: `${config.radiatorsCount} szt. x ${rates.radiatorUnit.toLocaleString("pl-PL")} zl`,
      netPrice: config.radiatorsCount * rates.radiatorUnit,
      included: true,
    });
  }

  if (config.acCount > 0) {
    rawItems.push({
      id: "ac",
      category: "Ogrzewanie i HVAC",
      label: "Klimatyzacja z funkcja grzania (Split Inverter)",
      details: "Chlodzenie latem i dogrzewanie zima",
      calculationDetails: `${config.acCount} jedn. x ${rates.acUnit.toLocaleString("pl-PL")} zl`,
      netPrice: config.acCount * rates.acUnit,
      included: true,
    });
  }

  if (config.underfloorHeatingEnabled && config.underfloorHeatingArea > 0) {
    rawItems.push({
      id: "underfloor_heating",
      category: "Ogrzewanie i HVAC",
      label: "Ogrzewanie podlogowe (maty grzewcze + termostaty)",
      details: "System folii grzewczych z termostatami WiFi",
      calculationDetails: `${config.underfloorHeatingArea} m2 x ${rates.underfloorHeatingM2.toLocaleString("pl-PL")} zl/m2`,
      netPrice: config.underfloorHeatingArea * rates.underfloorHeatingM2,
      included: true,
    });
  }

  // 4. Fundament (dom + taras zadaszony + taras otwarty)
  const foundationFootprint = getFoundationTotalArea(config);
  if (config.foundationType !== "brak" && foundationFootprint.totalArea > 0) {
    const foundationLabels: Record<string, string> = {
      slupy: "Fundament punktowy (slupy betonowe / geowkrety)",
      lawy: "Lawy fundamentowe zelbetowe",
      plyta: "Plyta fundamentowa ocieplona",
      brak: "Przygotowanie podloza po stronie Inwestora",
    };
    const fRate = rates.foundationM2Price[config.foundationType] ?? 0;
    const areaBreakdown =
      foundationFootprint.houseArea > 0 && foundationFootprint.terraceArea > 0
        ? ` (${foundationFootprint.totalArea} m2: dom ${foundationFootprint.houseArea} m2 + taras ${foundationFootprint.terraceArea} m2)`
        : foundationFootprint.houseArea === 0 && foundationFootprint.terraceArea > 0
          ? ` (taras ${foundationFootprint.terraceArea} m2)`
          : "";
    rawItems.push({
      id: "foundation",
      category: "Posadowienie",
      label: "Posadowienie i fundament",
      details: `${foundationLabels[config.foundationType] || config.foundationType}${areaBreakdown}`,
      calculationDetails: `${foundationFootprint.totalArea} m2 x ${fRate.toLocaleString("pl-PL")} zl/m2`,
      netPrice: fRate * foundationFootprint.totalArea,
      included: true,
    });
  }

  // 5. Lazienka
  if (config.bathroomPackage !== "brak") {
    const bathDetails: Record<string, string> = {
      podstawowy:
        "Pakiet Podstawowy (prysznic/wanna, bojler, geberit, umywalka z szafka, lustro)",
      premium:
        "Pakiet Rozszerzony (armatura podtynkowa, odplyw liniowy, gres wielkoformatowy)",
      brak: "Bez wykonczenia bialego montazu",
    };
    const bathNet = rates.bathroom[config.bathroomPackage] ?? 0;
    rawItems.push({
      id: "bathroom",
      category: "Wykonczenie Wnetrz",
      label: `Kompleksowe wykonczenie lazienki (${
        config.bathroomPackage === "premium" ? "Pakiet Rozszerzony" : "Pakiet Podstawowy"
      })`,
      details: bathDetails[config.bathroomPackage] || "",
      calculationDetails: "Pakiet ryczaltowy",
      netPrice: bathNet,
      included: true,
    });
  }

  // 6. Tarasy
  if (config.coveredTerraceArea > 0) {
    rawItems.push({
      id: "terrace_covered",
      category: "Tarasy i Zewnetrze",
      label: `Taras Drewniany Zadaszony (${config.coveredTerraceArea} m2)`,
      details: "Konstrukcja drewniana z zadaszeniem i deska tarasowa",
      calculationDetails: `${config.coveredTerraceArea} m2 x ${rates.coveredTerraceM2Price.toLocaleString("pl-PL")} zl/m2`,
      netPrice: config.coveredTerraceArea * rates.coveredTerraceM2Price,
      included: true,
    });
  }

  if (config.openTerraceArea > 0) {
    rawItems.push({
      id: "terrace_open",
      category: "Tarasy i Zewnetrze",
      label: `Taras Drewniany Otwarty (${config.openTerraceArea} m2)`,
      details: "Podest drewniany z deski tarasowej impregnowanej",
      calculationDetails: `${config.openTerraceArea} m2 x ${rates.openTerraceM2Price.toLocaleString("pl-PL")} zl/m2`,
      netPrice: config.openTerraceArea * rates.openTerraceM2Price,
      included: true,
    });
  }

  // 7. Opcje dodatkowe: meble, kominek, dach MPZP
  if (config.furniturePackage !== "brak") {
    const furnLabels: Record<string, string> = {
      kuchnia: "Zabudowa kuchenna na wymiar ze sprzetem AGD",
      kuchnia_meble: "Pelny pakiet: Kuchnia na wymiar + szafy wnekowe i meble",
      meble: "Pakiet szaf wnekowych i mebli ruchomych",
      brak: "Brak",
    };
    rawItems.push({
      id: "furniture",
      category: "Wyposazenie Dodatkowe",
      label: "Zabudowa meblowa i kuchnia",
      details: furnLabels[config.furniturePackage] || config.furniturePackage,
      calculationDetails: "Pakiet meblowy",
      netPrice: rates.furniture[config.furniturePackage] ?? 0,
      included: true,
    });
  }

  if (config.fireplaceOption !== "brak") {
    const fireLabels: Record<string, string> = {
      koza: "Kominek wolnostojacy typu Koza + przewod kominowy",
      przygotowanie: "Przygotowanie instalacji kominowej i doplywu powietrza",
      brak: "Brak",
    };
    rawItems.push({
      id: "fireplace",
      category: "Wyposazenie Dodatkowe",
      label: "Pakiet kominkowy",
      details: fireLabels[config.fireplaceOption] || config.fireplaceOption,
      calculationDetails: "Komplet instalacyjny",
      netPrice: rates.fireplace[config.fireplaceOption] ?? 0,
      included: true,
    });
  }

  if (config.roofOption === "mpzp" && houseArea > 0) {
    rawItems.push({
      id: "roof",
      category: "Konstrukcja i Standard",
      label: "Modyfikacja konstrukcji dachu pod wymogi MPZP / WZ",
      details: "Dach dwuspadowy o kacie nachylenia zgodnym z MPZP",
      calculationDetails: `${houseArea} m2 x ${rates.roofMpzpM2Price.toLocaleString("pl-PL")} zl/m2`,
      netPrice: houseArea * rates.roofMpzpM2Price,
      included: true,
    });
  }

  // 8. Transport
  if (config.transportType === "fabryczny" && config.transportDistanceKm > 0) {
    const trucks = Math.max(1, config.transportTrucksCount || getRecommendedTrucks(houseArea));
    rawItems.push({
      id: "transport",
      category: "Logistyka",
      label: "Transport ponadgabarytowy i logistyka",
      details: `Transport fabryczny z Laz: ${config.transportDistanceKm} km, ${trucks} zestawy niskopodwoziowe`,
      calculationDetails: `${config.transportDistanceKm} km x ${trucks} aut x ${rates.transportKmPerTruck} zl`,
      netPrice: config.transportDistanceKm * rates.transportKmPerTruck * trucks,
      included: true,
    });
  }

  // 9. Pozycje reczne
  if (Array.isArray(config.customPdfItems) && config.customPdfItems.length > 0) {
    for (const item of config.customPdfItems) {
      if (!item || !item.id || !item.label.trim()) continue;
      rawItems.push({
        id: item.id,
        category: "Pozycja Indywidualna",
        label: item.label.trim(),
        details: item.details?.trim() || "",
        calculationDetails: item.calculationDetails || "Pozycja indywidualna",
        netPrice: Number(item.netPrice) || 0,
        included: true,
        customVat: item.vatRate === 0.23 ? 0.23 : 0.08,
      });
    }
  }

  // 10. Rabaty (3 warstwy + rabat globalny z cennika)
  if (config.customDiscountAmount !== 0) {
    const isDiscount = config.customDiscountAmount < 0;
    const absNet = Math.abs(config.customDiscountAmount);
    rawItems.push({
      id: "custom_discount",
      category: "Upusty i Rabaty",
      label:
        config.customDiscountLabel.trim() ||
        (isDiscount ? "Rabat Inwestorski NORVIL" : "Korekta Ceny / Doplata"),
      details: isDiscount
        ? "Indywidualny rabat handlowy uzgodniony z opiekunem oferty"
        : "Indywidualna doplata do specyfikacji",
      calculationDetails: isDiscount
        ? `-${absNet.toLocaleString("pl-PL")} zl`
        : `+${absNet.toLocaleString("pl-PL")} zl`,
      netPrice: config.customDiscountAmount,
      included: true,
      customVat: 0.08,
    });
  }

  if (config.specialDiscountAmount !== 0) {
    const isDiscount = config.specialDiscountAmount < 0;
    const absNet = Math.abs(config.specialDiscountAmount);
    rawItems.push({
      id: "special_discount",
      category: "Upusty i Rabaty",
      label:
        config.specialDiscountLabel.trim() ||
        (isDiscount ? "Rabat Specjalny / Negocjacyjny" : "Korekta Specjalna"),
      details: "Dodatkowa bonifikata uzgodniona z Dyrekcja Sprzedazy",
      calculationDetails: isDiscount
        ? `-${absNet.toLocaleString("pl-PL")} zl`
        : `+${absNet.toLocaleString("pl-PL")} zl`,
      netPrice: config.specialDiscountAmount,
      included: true,
      customVat: 0.08,
    });
  }

  if (config.finalOfferDiscountAmount !== 0) {
    const isDiscount = config.finalOfferDiscountAmount < 0;
    const absNet = Math.abs(config.finalOfferDiscountAmount);
    rawItems.push({
      id: "final_offer_discount",
      category: "Upusty i Rabaty",
      label:
        config.finalOfferDiscountLabel.trim() ||
        (isDiscount ? "Rabat Koncowy Oferty" : "Doplata Koncowa"),
      details: "Ostateczny rabat indywidualny przed wygenerowaniem kosztorysu",
      calculationDetails: isDiscount
        ? `-${absNet.toLocaleString("pl-PL")} zl`
        : `+${absNet.toLocaleString("pl-PL")} zl`,
      netPrice: config.finalOfferDiscountAmount,
      included: true,
      customVat: 0.23,
    });
  }

  if (rates.globalDiscountAmount !== 0) {
    rawItems.push({
      id: "rates_global_discount",
      category: "Upusty i Rabaty",
      label: "Rabat Cennikowy (Profil Promocyjny)",
      details: "Upust kwotowy wynikajacy z zastosowanego profilu cennikowego",
      calculationDetails: `${rates.globalDiscountAmount.toLocaleString("pl-PL")} zl`,
      netPrice: rates.globalDiscountAmount,
      included: true,
      customVat: 0.23,
    });
  }

  const excludedSet = new Set(config.excludedItemIds || []);
  const filteredRaw = excludedSet.size
    ? rawItems.filter((item) => !excludedSet.has(item.id))
    : rawItems;

  const items: NorvilCostLineItem[] = filteredRaw.map((raw) => {
    const itemVatRate =
      config.itemVatRates?.[raw.id] ??
      raw.customVat ??
      defaultItemVatRates[raw.id] ??
      config.vatRate ??
      0.23;
    const vatAmount = raw.included ? Math.round(raw.netPrice * itemVatRate) : 0;
    const grossPrice = raw.included ? raw.netPrice + vatAmount : 0;
    return {
      id: raw.id,
      category: raw.category,
      label: raw.label,
      details: raw.details,
      calculationDetails: raw.calculationDetails,
      netPrice: raw.netPrice,
      vatRate: itemVatRate,
      vatAmount,
      grossPrice,
      included: raw.included,
    };
  });

  const totalNet = items.reduce((s, i) => (i.included ? s + i.netPrice : s), 0);
  const vatAmount8 = items.reduce(
    (s, i) => (i.included && Math.abs(i.vatRate - 0.08) < 0.01 ? s + i.vatAmount : s),
    0
  );
  const vatAmount23 = items.reduce(
    (s, i) => (i.included && Math.abs(i.vatRate - 0.23) < 0.01 ? s + i.vatAmount : s),
    0
  );
  const totalVat = items.reduce((s, i) => (i.included ? s + i.vatAmount : s), 0);
  const totalGross = totalNet + totalVat;

  const pricePerM2Net = houseArea > 0 ? Math.round(totalNet / houseArea) : 0;
  const pricePerM2Gross = houseArea > 0 ? Math.round(totalGross / houseArea) : 0;

  const totalDiscountNet = items.reduce(
    (s, i) => (i.included && i.netPrice < 0 ? s + i.netPrice : s),
    0
  );
  const totalDiscountGross = items.reduce(
    (s, i) => (i.included && i.grossPrice < 0 ? s + i.grossPrice : s),
    0
  );
  const totalNetBeforeDiscount = totalNet - totalDiscountNet;
  const totalGrossBeforeDiscount = totalGross - totalDiscountGross;
  const hasDiscount = totalDiscountNet < 0 || totalDiscountGross < 0;
  const discountPercent =
    hasDiscount && totalGrossBeforeDiscount > 0
      ? Math.round((Math.abs(totalDiscountGross) / totalGrossBeforeDiscount) * 1000) / 10
      : 0;

  return {
    items,
    totalNet,
    totalVat,
    vatAmount8,
    vatAmount23,
    totalGross,
    pricePerM2Net,
    pricePerM2Gross,
    hasDiscount,
    totalDiscountNet,
    totalDiscountGross,
    totalNetBeforeDiscount,
    totalGrossBeforeDiscount,
    discountPercent,
  };
}

export function formatPln(amount: number): string {
  return `${Math.round(amount).toLocaleString("pl-PL")} zl`;
}

export function kwotaSlowniePl(amount: number): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const zlotych = Math.floor(safe);
  const groszy = Math.round((safe - zlotych) * 100);

  const jednosci = [
    "",
    "jeden",
    "dwa",
    "trzy",
    "cztery",
    "piec",
    "szesc",
    "siedem",
    "osiem",
    "dziewiec",
  ];
  const nastki = [
    "dziesiec",
    "jedenascie",
    "dwanascie",
    "trzynascie",
    "czternascie",
    "pietnascie",
    "szesnascie",
    "siedemnascie",
    "osiemnascie",
    "dziewietnascie",
  ];
  const dziesiatki = [
    "",
    "dziesiec",
    "dwadziescia",
    "trzydziesci",
    "czterdziesci",
    "piecdziesiat",
    "szescdziesiat",
    "siedemdziesiat",
    "osiemdziesiat",
    "dziewiecdziesiat",
  ];
  const setki = [
    "",
    "sto",
    "dwiescie",
    "trzysta",
    "czterysta",
    "piecset",
    "szescset",
    "siedemset",
    "osiemset",
    "dziewiecset",
  ];

  const groupToWords = (n: number): string => {
    const parts: string[] = [];
    const s = Math.floor(n / 100);
    const d = Math.floor((n % 100) / 10);
    const j = n % 10;
    if (s > 0) parts.push(setki[s]);
    if (d === 1) {
      parts.push(nastki[j]);
    } else {
      if (d > 1) parts.push(dziesiatki[d]);
      if (j > 0) parts.push(jednosci[j]);
    }
    return parts.join(" ");
  };

  const odmiana = (n: number, form1: string, form2: string, form5: string): string => {
    if (n === 1) return form1;
    const mod100 = n % 100;
    const mod10 = n % 10;
    if (mod100 >= 12 && mod100 <= 14) return form5;
    if (mod10 >= 2 && mod10 <= 4) return form2;
    return form5;
  };

  if (zlotych === 0) {
    return `zero zlotych ${String(groszy).padStart(2, "0")}/100`;
  }

  const parts: string[] = [];
  const miliony = Math.floor(zlotych / 1_000_000);
  const tysiace = Math.floor((zlotych % 1_000_000) / 1_000);
  const reszta = zlotych % 1_000;

  if (miliony > 0) {
    parts.push(groupToWords(miliony), odmiana(miliony, "milion", "miliony", "milionow"));
  }
  if (tysiace > 0) {
    if (tysiace === 1) {
      parts.push("tysiac");
    } else {
      parts.push(groupToWords(tysiace), odmiana(tysiace, "tysiac", "tysiace", "tysiecy"));
    }
  }
  if (reszta > 0) {
    parts.push(groupToWords(reszta));
  }

  parts.push(odmiana(zlotych, "zloty", "zlote", "zlotych"));
  parts.push(`${String(groszy).padStart(2, "0")}/100`);

  return parts.filter(Boolean).join(" ");
}
