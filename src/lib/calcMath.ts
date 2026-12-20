export type ContractType = "uop" | "zlecenie" | "dzielo";

export interface SalaryInput {
  contract: ContractType;
  grossSalary: number;
  under26: boolean;
  pit2: boolean;
  commutingKup: boolean;
  ppkEnabled: boolean;
  studentZlecenie: boolean;
  voluntaryChoroboweZlecenie?: boolean;
  dzieloKup50: boolean;
  higherTaxBracket?: boolean; // 32% II próg podatkowy > 120 000 zł
}

export interface SalaryResult {
  gross: number;
  zusEmerytalna: number;
  zusRentowa: number;
  zusChorobowa: number;
  zusTotal: number;
  zdrowotna: number;
  kup: number;
  ppkEmployee: number;
  ppkEmployer: number;
  pit: number;
  netSalary: number;
  employerExtra: number;
  totalEmployerCost: number;
}

/**
 * Polish 2026 payroll calculations (UoP, Umowa zlecenie, Umowa o dzieło).
 * Minimalna krajowa 2026: 4 806 zł brutto.
 */
export const MIN_WAGE_PL_2026 = 4806;

export function computePolishSalary(input: SalaryInput): SalaryResult {
  const g = Math.max(0, Number(input.grossSalary) || 0);
  const pitRate = input.higherTaxBracket ? 0.32 : 0.12;

  let zusEmerytalna = 0;
  let zusRentowa = 0;
  let zusChorobowa = 0;
  let zdrowotna = 0;
  let kup = 0;
  let ppkEmployee = 0;
  let ppkEmployer = 0;
  let pit = 0;
  let employerExtra = 0;

  if (input.contract === "uop") {
    zusEmerytalna = g * 0.0976;
    zusRentowa = g * 0.015;
    zusChorobowa = g * 0.0245;
    const zusSum = zusEmerytalna + zusRentowa + zusChorobowa;
    const healthBase = Math.max(0, g - zusSum);
    zdrowotna = healthBase * 0.09;
    kup = input.commutingKup ? 300 : 250;
    ppkEmployer = input.ppkEnabled ? g * 0.015 : 0;
    ppkEmployee = input.ppkEnabled ? g * 0.02 : 0;
    const taxBase = Math.max(0, Math.round(healthBase + ppkEmployer - kup));
    if (!input.under26) {
      const rawPit = Math.round(taxBase * pitRate) - (input.pit2 ? 300 : 0);
      pit = Math.max(0, rawPit);
    }
    employerExtra = g * 0.2048 + ppkEmployer;
  } else if (input.contract === "zlecenie") {
    if (!input.studentZlecenie) {
      zusEmerytalna = g * 0.0976;
      zusRentowa = g * 0.015;
      zusChorobowa = input.voluntaryChoroboweZlecenie ? g * 0.0245 : 0;
      const zusSum = zusEmerytalna + zusRentowa + zusChorobowa;
      const healthBase = Math.max(0, g - zusSum);
      zdrowotna = healthBase * 0.09;
      kup = healthBase * 0.2;
      const taxBase = Math.max(0, Math.round(healthBase - kup));
      if (!input.under26) {
        pit = Math.max(0, Math.round(taxBase * pitRate) - (input.pit2 ? 300 : 0));
      }
      employerExtra = g * 0.2048;
    }
  } else {
    // Umowa o dzieło: brak składek ZUS/zdrowotnej; brak ulgi dla młodych (art. 21 ust. 1 pkt 148), PIT-2 dopuszczalny od Polskiego Ładu 2.0
    const kupRate = input.dzieloKup50 ? 0.5 : 0.2;
    kup = g * kupRate;
    const taxBase = Math.max(0, Math.round(g - kup));
    pit = Math.max(0, Math.round(taxBase * pitRate) - (input.pit2 ? 300 : 0));
  }

  const zusTotal = zusEmerytalna + zusRentowa + zusChorobowa;
  const netSalary = Math.max(0, g - zusTotal - zdrowotna - pit - ppkEmployee);
  const totalEmployerCost = g + employerExtra;

  return {
    gross: g,
    zusEmerytalna,
    zusRentowa,
    zusChorobowa,
    zusTotal,
    zdrowotna,
    kup,
    ppkEmployee,
    ppkEmployer,
    pit,
    netSalary,
    employerExtra,
    totalEmployerCost,
  };
}

export interface FreelanceRateInput {
  targetNetMonthly: number;
  monthlyCosts: number;
  taxRatePct: number;
  billableHoursPerWeek: number;
  vacationWeeksPerYear: number;
}

export interface FreelanceRateResult {
  workingWeeksPerYear: number;
  annualBillableHours: number;
  monthlyRevenueNet: number;
  annualRevenueNet: number;
  hourlyNet: number;
  hourlyGross23: number;
  dailyNet8h: number;
}

export function computeFreelanceRate(input: FreelanceRateInput): FreelanceRateResult {
  const workingWeeksPerYear = Math.max(1, 52 - Math.max(0, input.vacationWeeksPerYear));
  const annualBillableHours = workingWeeksPerYear * Math.max(1, input.billableHoursPerWeek);
  const annualTargetTakeHome = Math.max(0, input.targetNetMonthly) * 12;
  const annualCosts = Math.max(0, input.monthlyCosts) * 12;
  const taxFactor = Math.max(0.1, 1 - Math.max(0, Math.min(80, input.taxRatePct)) / 100);
  const annualRevenueNet = (annualTargetTakeHome + annualCosts) / taxFactor;
  const monthlyRevenueNet = annualRevenueNet / 12;
  const hourlyNet = annualRevenueNet / annualBillableHours;
  const hourlyGross23 = hourlyNet * 1.23;
  const dailyNet8h = hourlyNet * 8;

  return {
    workingWeeksPerYear,
    annualBillableHours,
    monthlyRevenueNet,
    annualRevenueNet,
    hourlyNet,
    hourlyGross23,
    dailyNet8h,
  };
}

export interface MarginVatResult {
  profitNet: number;
  marginPct: number;
  markupPct: number;
  vatAmount: number;
  sellGross: number;
  monthlyProfitNet: number;
}

export function computeMarginVat(
  costNet: number,
  sellNet: number,
  vatRate: number,
  monthlyUnits: number
): MarginVatResult {
  const cost = Math.max(0, costNet);
  const sell = Math.max(0, sellNet);
  const vat = Math.max(0, Math.min(100, vatRate));
  const units = Math.max(1, monthlyUnits);

  const profitNet = sell - cost;
  const marginPct = sell > 0 ? (profitNet / sell) * 100 : 0;
  const markupPct = cost > 0 ? (profitNet / cost) * 100 : 0;
  const vatAmount = (sell * vat) / 100;
  const sellGross = sell + vatAmount;
  const monthlyProfitNet = profitNet * units;

  return {
    profitNet,
    marginPct,
    markupPct,
    vatAmount,
    sellGross,
    monthlyProfitNet,
  };
}

export interface TransportCostResult {
  litersTotal: number;
  fuelCost: number;
  totalCost: number;
  suggestedFreightNet: number;
  profitNet: number;
  ratePerKm: number;
}

export function computeTransportCost(
  distanceKm: number,
  fuelPer100Km: number,
  fuelPricePerL: number,
  tollsCost: number,
  driverAndOtherCost: number,
  targetMarginPct: number
): TransportCostResult {
  const dist = Math.max(0, distanceKm);
  const litersTotal = (dist / 100) * Math.max(0, fuelPer100Km);
  const fuelCost = litersTotal * Math.max(0, fuelPricePerL);
  const totalCost = fuelCost + Math.max(0, tollsCost) + Math.max(0, driverAndOtherCost);
  const margin = Math.max(0, Math.min(80, targetMarginPct));
  const suggestedFreightNet = margin < 99 ? totalCost / (1 - margin / 100) : totalCost;
  const profitNet = suggestedFreightNet - totalCost;
  const ratePerKm = dist > 0 ? suggestedFreightNet / dist : 0;

  return {
    litersTotal,
    fuelCost,
    totalCost,
    suggestedFreightNet,
    profitNet,
    ratePerKm,
  };
}

export interface SalaryComparisonRow {
  id: string;
  label: string;
  subtitle: string;
  monthlyBudget: number;
  netTakeHome: number;
  totalTaxesAndZus: number;
  retentionPct: number;
}

/**
 * Compares 6 Polish 2026 forms of work for the same monthly employer / client budget (superbrutto / netto na fakturze B2B).
 * B2B values use approximate 2026 Duży ZUS social (~1 926 zł/mies. without chorobowe — poglądowo) + health contribution.
 */
export function computeSalaryComparison2026(
  monthlyGrossUop: number,
  opts?: { under26?: boolean; dzieloKup50?: boolean; b2bRyczaltPct?: number }
): SalaryComparisonRow[] {
  const gross = Math.max(0, Number(monthlyGrossUop) || 0);
  const under26 = Boolean(opts?.under26);
  const dzieloKup50 = opts?.dzieloKup50 ?? true;
  const ryczaltRate = (opts?.b2bRyczaltPct ?? 12) / 100;

  const uop = computePolishSalary({
    contract: "uop",
    grossSalary: gross,
    under26,
    pit2: true,
    commutingKup: false,
    ppkEnabled: false,
    studentZlecenie: false,
    dzieloKup50: false,
  });

  // Same employer total cost budget across contracts
  const budget = Math.round(uop.totalEmployerCost);

  const zlecenieGross = budget / 1.2048;
  const zlecenie = computePolishSalary({
    contract: "zlecenie",
    grossSalary: zlecenieGross,
    under26,
    pit2: true,
    commutingKup: false,
    ppkEnabled: false,
    studentZlecenie: false,
    dzieloKup50: false,
  });

  const dzielo = computePolishSalary({
    contract: "dzielo",
    grossSalary: budget,
    under26: false,
    pit2: true,
    commutingKup: false,
    ppkEnabled: false,
    studentZlecenie: false,
    dzieloKup50,
  });

  // Approximate 2026 B2B Duży ZUS (spoleczne pogladowo ~1774 zł bez chorobowego; zdrowotna wg formy)
  const b2bZusSpoleczne = 1774;
  const annualB2b = budget * 12;

  // Ryczałt (np. 12% IT / usługi, zdrowotna progowa 2026 poglądowo)
  const ryczaltHealth =
    annualB2b <= 60000 ? 498 : annualB2b <= 300000 ? 830 : 1495;
  const ryczaltTaxBase = Math.max(0, budget - b2bZusSpoleczne - ryczaltHealth * 0.5);
  const ryczaltTax = ryczaltTaxBase * ryczaltRate;
  const b2bRyczaltNet = Math.max(0, budget - b2bZusSpoleczne - ryczaltHealth - ryczaltTax);

  // Podatek liniowy 19% (zdrowotna 4.9%, min ~432 zł)
  const linIncomeBeforeHealth = Math.max(0, budget - b2bZusSpoleczne);
  const linHealth = Math.max(432, linIncomeBeforeHealth * 0.049);
  const linHealthDed = Math.min(linHealth, 12900 / 12);
  const linTax = Math.max(0, (linIncomeBeforeHealth - linHealthDed) * 0.19);
  const b2bLinNet = Math.max(0, budget - b2bZusSpoleczne - linHealth - linTax);

  // Skala podatkowa 12% / 32% (zdrowotna 9%, min ~432 zł, kwota wolna 30k/12 = 2500/mies. -> 300 zł)
  const skIncome = Math.max(0, budget - b2bZusSpoleczne);
  const skHealth = Math.max(432, skIncome * 0.09);
  const annualTaxBase = Math.max(0, skIncome * 12 - 30000);
  const skAnnualTax =
    annualTaxBase <= 90000
      ? annualTaxBase * 0.12
      : 90000 * 0.12 + (annualTaxBase - 90000) * 0.32;
  const skMonthlyTax = skAnnualTax / 12;
  const b2bSkalaNet = Math.max(0, budget - b2bZusSpoleczne - skHealth - skMonthlyTax);

  const row = (
    id: string,
    label: string,
    subtitle: string,
    netTakeHome: number
  ): SalaryComparisonRow => {
    const net = Math.round(netTakeHome);
    return {
      id,
      label,
      subtitle,
      monthlyBudget: budget,
      netTakeHome: net,
      totalTaxesAndZus: Math.max(0, budget - net),
      retentionPct: budget > 0 ? Math.round((net / budget) * 1000) / 10 : 0,
    };
  };

  return [
    row("uop", "Umowa o pracę (UoP)", `Brutto: ${Math.round(gross).toLocaleString("pl-PL")} zł`, uop.netSalary),
    row("zlecenie", "Umowa zlecenie", `Brutto: ${Math.round(zlecenieGross).toLocaleString("pl-PL")} zł`, zlecenie.netSalary),
    row("dzielo", `Umowa o dzieło (KUP ${dzieloKup50 ? "50%" : "20%"})`, "Brak ZUS i zdrowotnej", dzielo.netSalary),
    row("b2b-ryczalt", `B2B Ryczałt ${opts?.b2bRyczaltPct ?? 12}%`, "Duży ZUS (poglądowo 2026)", b2bRyczaltNet),
    row("b2b-liniowy", "B2B Liniowy 19%", "Zdrowotna 4,9% (poglądowo)", b2bLinNet),
    row("b2b-skala", "B2B Skala 12% / 32%", "Kwota wolna 30 tys., zdr. 9%", b2bSkalaNet),
  ];
}

