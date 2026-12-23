/**
 * Versioned Polish statutory payroll parameters (2026 & 2027).
 *
 * Official sources:
 * - 2026: Dz.U. 2025 poz. 1242 (min wage 4 806,00 zł, min hourly 31,40 zł/h)
 * - 2027: Dz.U. 2026 poz. 1213 (min wage 4 950,00 zł, min hourly 32,30 zł/h)
 *
 * Unconfirmed 2027 ZUS/health/PIT parameters are explicitly marked as
 * `provisionalCarriedFrom2026: true` until officially published — formulas are
 * not silently altered.
 */

import {
  LINIOWY_HEALTH_DEDUCTION_2026,
  MIN_HEALTH_2026,
  MIN_HOURLY_PL_2026,
  MIN_WAGE_PL_2026,
  RYCZALT_HEALTH_2026,
  ZUS_2026_BASE,
  ZUS_2026_DUZY_BEZ_CHOROBOWEJ,
  ZUS_2026_DUZY_Z_CHOROBOWA,
  ZUS_30X_LIMIT_2026,
} from "./calcMath";
import { getWarsawTodayIso } from "./warsawDate";

export interface PayrollParamsVersion {
  year: number;
  effectiveFrom: string; // YYYY-MM-DD
  legalAct: string;
  minWageGrossMonthly: number;
  minHourlyGross: number;
  minHealthMonthly: number;
  zus30xLimit: number;
  zusBigBase: number;
  zusBigWithoutSickness: number;
  zusBigWithSickness: number;
  liniowyHealthDeductionAnnual: number;
  ryczaltHealthTiers: {
    tier1: number;
    tier2: number;
    tier3: number;
  };
  provisionalFieldsNote: string | null;
  provisionalCarriedFrom2026: boolean;
}

export const PAYROLL_PARAMS_2026: PayrollParamsVersion = {
  year: 2026,
  effectiveFrom: "2026-01-01",
  legalAct: "Dz.U. 2025 poz. 1242",
  minWageGrossMonthly: MIN_WAGE_PL_2026,
  minHourlyGross: MIN_HOURLY_PL_2026,
  minHealthMonthly: MIN_HEALTH_2026,
  zus30xLimit: ZUS_30X_LIMIT_2026,
  zusBigBase: ZUS_2026_BASE,
  zusBigWithoutSickness: ZUS_2026_DUZY_BEZ_CHOROBOWEJ,
  zusBigWithSickness: ZUS_2026_DUZY_Z_CHOROBOWA,
  liniowyHealthDeductionAnnual: LINIOWY_HEALTH_DEDUCTION_2026,
  ryczaltHealthTiers: { ...RYCZALT_HEALTH_2026 },
  provisionalFieldsNote: null,
  provisionalCarriedFrom2026: false,
};

export const PAYROLL_PARAMS_2027: PayrollParamsVersion = {
  year: 2027,
  effectiveFrom: "2027-01-01",
  legalAct: "Dz.U. 2026 poz. 1213",
  minWageGrossMonthly: 4950,
  minHourlyGross: 32.3,
  // Explicitly carried over until final ZUS/MF/GUS 2027 announcements
  minHealthMonthly: MIN_HEALTH_2026,
  zus30xLimit: ZUS_30X_LIMIT_2026,
  zusBigBase: ZUS_2026_BASE,
  zusBigWithoutSickness: ZUS_2026_DUZY_BEZ_CHOROBOWEJ,
  zusBigWithSickness: ZUS_2026_DUZY_Z_CHOROBOWA,
  liniowyHealthDeductionAnnual: LINIOWY_HEALTH_DEDUCTION_2026,
  ryczaltHealthTiers: { ...RYCZALT_HEALTH_2026 },
  provisionalFieldsNote:
    "Płaca minimalna (4 950,00 zł) i stawka godzinowa (32,30 zł/h) wg Dz.U. 2026 poz. 1213. Parametry ZUS/zdrowotnej przeniesione poglądowo z 2026 r. do czasu publikacji finalnych obwieszczeń.",
  provisionalCarriedFrom2026: true,
};

export const PAYROLL_PARAMS_VERSIONS: readonly PayrollParamsVersion[] = [
  PAYROLL_PARAMS_2026,
  PAYROLL_PARAMS_2027,
];

/**
 * Selects the applicable statutory payroll configuration for a given ISO date (`YYYY-MM-DD`).
 * Defaults to today's calendar date in `Europe/Warsaw`.
 */
export function getPayrollParamsForDate(
  isoDate: string = getWarsawTodayIso()
): PayrollParamsVersion {
  const normalized = String(isoDate || "").slice(0, 10);
  let selected = PAYROLL_PARAMS_2026;
  for (const version of PAYROLL_PARAMS_VERSIONS) {
    if (normalized >= version.effectiveFrom) {
      selected = version;
    }
  }
  return selected;
}

/**
 * Selects payroll parameters explicitly by year (supports 2026 and 2027).
 */
export function getPayrollParamsByYear(year: number): PayrollParamsVersion {
  return year >= 2027 ? PAYROLL_PARAMS_2027 : PAYROLL_PARAMS_2026;
}
