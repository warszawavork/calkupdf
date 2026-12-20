export const CATALOG_ITEMS_STORAGE_KEY = "calcupdf_item_catalog_v1";
export const SELLER_PROFILES_STORAGE_KEY = "calcupdf_seller_profiles_v1";
export const MAX_CATALOG_ITEMS = 60;
export const MAX_SELLER_PROFILES = 15;

export interface CatalogItem {
  id: string;
  name: string;
  description: string;
  unit: string;
  netPrice: number;
  vatRate: number | "zw";
  updatedAt: string;
}

export interface SellerProfile {
  id: string;
  label: string;
  name: string;
  nip: string;
  address: string;
  phone: string;
  email: string;
  bankAccount: string;
  updatedAt: string;
}

export function upsertCatalogItem(
  list: CatalogItem[],
  input: {
    name: string;
    description?: string;
    unit?: string;
    netPrice: number;
    vatRate: number | "zw";
  },
  nowIso = "2026-12-20T12:00:00.000Z"
): CatalogItem[] {
  const name = input.name.trim();
  if (!name) return list;
  const key = name.toLowerCase();
  const idx = list.findIndex((i) => i.name.trim().toLowerCase() === key);
  const entry: CatalogItem = {
    id: idx >= 0 ? list[idx].id : `cat_${key.replace(/[^a-z0-9]+/g, "_").slice(0, 18)}_${list.length}`,
    name: name.slice(0, 140),
    description: (input.description ?? "").trim().slice(0, 260),
    unit: (input.unit ?? "szt.").trim().slice(0, 16) || "szt.",
    netPrice: Number.isFinite(input.netPrice) && input.netPrice >= 0 ? input.netPrice : 0,
    vatRate: input.vatRate,
    updatedAt: nowIso,
  };
  const rest = list.filter((_, i) => i !== idx);
  return [entry, ...rest].slice(0, MAX_CATALOG_ITEMS);
}

export function filterCatalogItems(list: CatalogItem[], query: string): CatalogItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.unit.toLowerCase().includes(q)
  );
}

export function loadCatalogItems(): CatalogItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CATALOG_ITEMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is CatalogItem => Boolean(x) && typeof x.name === "string" && x.name.trim().length > 0)
      .slice(0, MAX_CATALOG_ITEMS);
  } catch {
    return [];
  }
}

export function saveCatalogItems(list: CatalogItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CATALOG_ITEMS_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_CATALOG_ITEMS)));
  } catch {
    /* ignore storage errors */
  }
}

export function upsertSellerProfile(
  list: SellerProfile[],
  input: Omit<SellerProfile, "id" | "updatedAt">,
  nowIso = "2026-12-20T12:00:00.000Z"
): SellerProfile[] {
  const name = input.name.trim();
  const label = (input.label.trim() || name).slice(0, 60);
  if (!name) return list;
  const nipKey = input.nip.replace(/[\s-]/g, "").toUpperCase();
  const idx = list.findIndex((p) =>
    nipKey ? p.nip.replace(/[\s-]/g, "").toUpperCase() === nipKey : p.label.toLowerCase() === label.toLowerCase()
  );
  const entry: SellerProfile = {
    id: idx >= 0 ? list[idx].id : `sel_${(nipKey || label).replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 16)}_${list.length}`,
    label,
    name: name.slice(0, 140),
    nip: input.nip.trim().slice(0, 32),
    address: input.address.trim().slice(0, 220),
    phone: input.phone.trim().slice(0, 40),
    email: input.email.trim().slice(0, 120),
    bankAccount: input.bankAccount.trim().slice(0, 60),
    updatedAt: nowIso,
  };
  const rest = list.filter((_, i) => i !== idx);
  return [entry, ...rest].slice(0, MAX_SELLER_PROFILES);
}

export function loadSellerProfiles(): SellerProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SELLER_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is SellerProfile => Boolean(x) && typeof x.name === "string" && x.name.trim().length > 0)
      .slice(0, MAX_SELLER_PROFILES);
  } catch {
    return [];
  }
}

export function saveSellerProfiles(list: SellerProfile[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      SELLER_PROFILES_STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_SELLER_PROFILES))
    );
  } catch {
    /* ignore storage errors */
  }
}
