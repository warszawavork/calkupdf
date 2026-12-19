import {
  SavedOfferEntry,
  SavedStylePreset,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";

export interface WorkspaceShortcut {
  id: string;
  kind: "style" | "offer" | "calc";
  label: string;
  sub?: string;
  href: string;
  accentColor?: string;
}

/**
 * Reads the user's locally saved styles, offers, fuel log, and house budget
 * from localStorage (100% client-side, zero server/RODO overhead).
 */
export function loadWorkspaceShortcuts(): WorkspaceShortcut[] {
  if (typeof window === "undefined") return [];
  const list: WorkspaceShortcut[] = [];

  try {
    const stylesRaw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
    if (stylesRaw) {
      const styles = JSON.parse(stylesRaw) as SavedStylePreset[];
      if (Array.isArray(styles)) {
        for (const s of styles.slice(0, 6)) {
          list.push({
            id: `style-${s.id}`,
            kind: "style",
            label: s.name,
            sub: "Styl",
            href: `/generator-ofert?styleId=${encodeURIComponent(s.id)}`,
            accentColor: s.style?.accentColor || "#D97706",
          });
        }
      }
    }
  } catch {
    /* ignore */
  }

  try {
    const offersRaw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (offersRaw) {
      const offers = JSON.parse(offersRaw) as SavedOfferEntry[];
      if (Array.isArray(offers)) {
        for (const o of offers.slice(0, 6)) {
          list.push({
            id: `offer-${o.id}`,
            kind: "offer",
            label: o.customName || o.clientName || o.docNumber,
            sub: o.docNumber,
            href: `/generator-ofert?offerId=${encodeURIComponent(o.id)}`,
          });
        }
      }
    }
  } catch {
    /* ignore */
  }

  try {
    const fuelRaw = localStorage.getItem("calcupdf_fuel_log_v1");
    if (fuelRaw) {
      const logs = JSON.parse(fuelRaw);
      if (Array.isArray(logs) && logs.length > 0) {
        list.push({
          id: "calc-fuel-log",
          kind: "calc",
          label: `Dziennik tankowań (${logs.length})`,
          sub: "Auto / EV",
          href: "/kalkulator-spalania",
        });
      }
    }
  } catch {
    /* ignore */
  }

  try {
    const houseRaw = localStorage.getItem("calcupdf_house_budget_v1");
    if (houseRaw) {
      list.push({
        id: "calc-house-budget",
        kind: "calc",
        label: "Mój budżet budowy domu",
        sub: "6 etapów",
        href: "/kalkulator-budowy-domu",
      });
    }
  } catch {
    /* ignore */
  }

  try {
    const carRaw = localStorage.getItem("calcupdf_my_car_v1");
    if (carRaw) {
      const car = JSON.parse(carRaw);
      list.push({
        id: "doc-my-car",
        kind: "offer",
        label: car.carBrandModel || "Umowa sprzedaży auta",
        sub: car.carPlate || "Umowa A4",
        href: "/umowa-kupna-sprzedazy-samochodu",
      });
    }
  } catch {
    /* ignore */
  }

  return list;
}
