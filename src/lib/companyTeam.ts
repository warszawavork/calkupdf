export const COMPANY_EMPLOYEES_STORAGE_KEY = "calcupdf_company_employees_v1";
export const ACTIVE_EMPLOYEE_ID_STORAGE_KEY = "calcupdf_active_employee_id_v1";
export const COMPANY_AUTO_APPLY_STORAGE_KEY = "calcupdf_company_auto_apply_v1";
export const MAX_COMPANY_EMPLOYEES = 25;

export interface CompanyAutoApplyPrefs {
  applyCompanyTo: {
    offers: boolean;
    invoices: boolean;
    protocols: boolean;
    contracts: boolean;
    emails: boolean;
  };
  applyEmployeeSigTo: {
    offers: boolean;
    invoices: boolean;
    protocols: boolean;
    emails: boolean;
  };
}

export const DEFAULT_COMPANY_AUTO_APPLY_PREFS: CompanyAutoApplyPrefs = {
  applyCompanyTo: {
    offers: true,
    invoices: true,
    protocols: true,
    contracts: true,
    emails: true,
  },
  applyEmployeeSigTo: {
    offers: true,
    invoices: true,
    protocols: true,
    emails: true,
  },
};

export function loadCompanyAutoApplyPrefs(): CompanyAutoApplyPrefs {
  if (typeof window === "undefined") return DEFAULT_COMPANY_AUTO_APPLY_PREFS;
  try {
    const raw = localStorage.getItem(COMPANY_AUTO_APPLY_STORAGE_KEY);
    if (!raw) return DEFAULT_COMPANY_AUTO_APPLY_PREFS;
    const parsed = JSON.parse(raw) as Partial<CompanyAutoApplyPrefs>;
    return {
      applyCompanyTo: {
        ...DEFAULT_COMPANY_AUTO_APPLY_PREFS.applyCompanyTo,
        ...(parsed.applyCompanyTo || {}),
      },
      applyEmployeeSigTo: {
        ...DEFAULT_COMPANY_AUTO_APPLY_PREFS.applyEmployeeSigTo,
        ...(parsed.applyEmployeeSigTo || {}),
      },
    };
  } catch {
    return DEFAULT_COMPANY_AUTO_APPLY_PREFS;
  }
}

export function saveCompanyAutoApplyPrefs(prefs: CompanyAutoApplyPrefs): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(COMPANY_AUTO_APPLY_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export interface CompanyEmployee {
  id: string;
  fullName: string;
  role: string;
  phone: string;
  email: string;
  signatureDataUrl: string | null;
  updatedAt: string;
}

export function loadCompanyEmployees(): CompanyEmployee[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(COMPANY_EMPLOYEES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is CompanyEmployee =>
          Boolean(x) && typeof x.id === "string" && typeof x.fullName === "string"
      )
      .slice(0, MAX_COMPANY_EMPLOYEES);
  } catch {
    return [];
  }
}

export function saveCompanyEmployees(list: CompanyEmployee[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      COMPANY_EMPLOYEES_STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_COMPANY_EMPLOYEES))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveEmployeeId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(ACTIVE_EMPLOYEE_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveEmployeeId(id: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id) {
      localStorage.setItem(ACTIVE_EMPLOYEE_ID_STORAGE_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_EMPLOYEE_ID_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}
