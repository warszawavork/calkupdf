export const COMPANY_EMPLOYEES_STORAGE_KEY = "calcupdf_company_employees_v1";
export const ACTIVE_EMPLOYEE_ID_STORAGE_KEY = "calcupdf_active_employee_id_v1";
export const MAX_COMPANY_EMPLOYEES = 25;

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
