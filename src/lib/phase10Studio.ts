import type { DocumentStepState } from "@/lib/documentStudio";
import type { PolishDocField } from "@/data/polishDocuments";

export type DocumentHubSortMode = "default" | "az" | "za";

export interface CmrStepInput {
  cmrNumber: string;
  sender: string;
  consignee: string;
  deliveryPlace: string;
  loadingPlaceDate: string;
  carrier: string;
  tractorPlate: string;
  establishedIn: string;
  adrEnabled: boolean;
  adrUnNumber: string;
  adrClass: string;
  cargoRows: Array<{ nature: string; weightKg: number }>;
  instructions: string;
  paymentTerms: string;
  reservations: string;
  warningCount: number;
}

export function computeCmrStepStates(input: CmrStepInput): DocumentStepState[] {
  const partiesOk = Boolean(
    input.cmrNumber.trim() &&
      input.sender.trim() &&
      input.consignee.trim() &&
      input.establishedIn.trim()
  );
  const routeOk = Boolean(
    input.deliveryPlace.trim() &&
      input.loadingPlaceDate.trim() &&
      input.carrier.trim() &&
      input.tractorPlate.trim()
  );
  const hasCargo =
    input.cargoRows.length > 0 &&
    input.cargoRows.some((r) => r.nature.trim().length > 0 || Number(r.weightKg) > 0);
  const adrMissing =
    input.adrEnabled && (!input.adrUnNumber.trim() || !input.adrClass.trim());
  const cargoOk = hasCargo && !adrMissing;
  const totalKg = input.cargoRows.reduce((s, r) => s + (Number(r.weightKg) || 0), 0);
  const termsOk = Boolean(input.paymentTerms.trim() && input.warningCount === 0);

  return [
    {
      key: "s1",
      number: 1,
      label: "1. Strony i dokument",
      shortLabel: "Strony",
      complete: partiesOk,
      summary: input.cmrNumber.trim() || "Uzupełnij dane stron",
    },
    {
      key: "s2",
      number: 2,
      label: "2. Trasa i przewoźnik",
      shortLabel: "Trasa",
      complete: routeOk,
      summary: input.deliveryPlace.trim() || input.carrier.trim() || "Uzupełnij trasę",
    },
    {
      key: "s3",
      number: 3,
      label: "3. Ładunek i ADR",
      shortLabel: "Ładunek",
      complete: cargoOk,
      summary: adrMissing
        ? "Uzupełnij dane ADR"
        : hasCargo
          ? `${input.cargoRows.length} poz. · ${totalKg} kg`
          : "Dodaj pozycję",
    },
    {
      key: "s4",
      number: 4,
      label: "4. Warunki i podpisy",
      shortLabel: "Warunki",
      complete: termsOk,
      summary:
        input.warningCount > 0
          ? `${input.warningCount} ostrz. zgodności`
          : "Gotowe do druku",
    },
  ];
}

export interface ProtocolStepInput {
  protocolNo: string;
  date: string;
  location: string;
  contractor: string;
  client: string;
  scope: string;
  status: string;
  defectDeadline: string;
  warrantyMonths: string;
  checklistCount: number;
  checklistCheckedCount: number;
  photosCount: number;
  remarks: string;
}

export function computeProtocolStepStates(input: ProtocolStepInput): DocumentStepState[] {
  const partiesOk = Boolean(
    input.protocolNo.trim() &&
      input.date.trim() &&
      input.location.trim() &&
      input.contractor.trim() &&
      input.client.trim()
  );
  const needsDeadline = input.status.toLowerCase().includes("warunkow");
  const missingDeadline = needsDeadline && !input.defectDeadline.trim();
  const scopeOk = Boolean(input.scope.trim() && !missingDeadline);
  const extrasOk = input.checklistCount > 0 || Boolean(input.remarks.trim());

  return [
    {
      key: "s1",
      number: 1,
      label: "1. Typ, nagłówek i strony",
      shortLabel: "Strony",
      complete: partiesOk,
      summary: input.protocolNo.trim() || "Uzupełnij strony",
    },
    {
      key: "s2",
      number: 2,
      label: "2. Zakres prac i wynik",
      shortLabel: "Zakres",
      complete: scopeOk,
      summary: missingDeadline
        ? "Podaj termin poprawek"
        : input.warrantyMonths.trim() || "Uzupełnij zakres",
    },
    {
      key: "s3",
      number: 3,
      label: "3. Checklista, zdjęcia i uwagi",
      shortLabel: "Załączniki",
      complete: extrasOk,
      summary: `${input.checklistCheckedCount}/${input.checklistCount} pkt · ${input.photosCount}/4 zdj.`,
    },
  ];
}

const POLISH_GROUP_META: Array<{
  group: PolishDocField["group"];
  labelPl: string;
  shortPl: string;
  labelEn: string;
  shortEn: string;
}> = [
  { group: "meta", labelPl: "Nagłówek i data", shortPl: "Nagłówek", labelEn: "Header & date", shortEn: "Header" },
  { group: "partyA", labelPl: "Strona A", shortPl: "Strona A", labelEn: "Party A", shortEn: "Party A" },
  { group: "partyB", labelPl: "Strona B", shortPl: "Strona B", labelEn: "Party B", shortEn: "Party B" },
  { group: "amounts", labelPl: "Kwoty i dane", shortPl: "Kwoty", labelEn: "Amounts & data", shortEn: "Amounts" },
  { group: "details", labelPl: "Treść i warunki", shortPl: "Treść", labelEn: "Terms & details", shortEn: "Terms" },
];

const STEP_KEYS: DocumentStepState["key"][] = ["s1", "s2", "s3", "s4", "s5"];

const BOTTOM_GENERATOR_BAR_ROUTES = new Set<string>([
  "/generator-ofert",
  "/generator-faktur",
  "/generator-cmr",
  "/protokol-odbioru",
]);

/**
 * Returns true for routes that render bottom generator action bars
 * (DocumentActionBar on desktop and MobileGeneratorBar on mobile).
 */
export function routeHasBottomGeneratorBar(
  pathname: string | null | undefined
): boolean {
  if (!pathname) return false;
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (BOTTOM_GENERATOR_BAR_ROUTES.has(normalized)) return true;
  return normalized.startsWith("/dokumenty/");
}

/**
 * Returns a balanced responsive Tailwind grid class so document hub categories
 * never leave orphan single cards on desktop or tablet viewports.
 */
export function getDocumentHubGridClass(count: number): string {
  if (count <= 1) return "grid grid-cols-1 gap-4";
  if (count === 2) return "grid grid-cols-1 gap-4 sm:grid-cols-2";
  if (count === 4) return "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4";
  return "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";
}

export function computePolishDocStepStates(
  fields: PolishDocField[],
  values: Record<string, string>,
  blankPartyB: boolean,
  lang: "pl" | "en",
  groupLabels?: Partial<Record<PolishDocField["group"], string>>,
  groupShortLabels?: Partial<Record<PolishDocField["group"], string>>
): DocumentStepState[] {
  const pl = lang === "pl";
  const present = POLISH_GROUP_META.filter((m) =>
    fields.some((f) => f.group === m.group)
  );

  return present.slice(0, 5).map((meta, idx) => {
    const groupFields = fields.filter((f) => f.group === meta.group);
    const isBlankPartyB =
      meta.group === "partyB" &&
      blankPartyB &&
      groupFields.some((f) => f.blankablePartyB);
    const filled = groupFields.filter((f) => Boolean((values[f.key] ?? "").trim())).length;
    const complete = isBlankPartyB || filled === groupFields.length;
    const customLabel = groupLabels?.[meta.group];
    const customShortLabel = groupShortLabels?.[meta.group];
    return {
      key: STEP_KEYS[idx],
      number: idx + 1,
      label: customLabel || (pl ? meta.labelPl : meta.labelEn),
      shortLabel: customShortLabel || (pl ? meta.shortPl : meta.shortEn),
      complete,
      summary: isBlankPartyB
        ? pl
          ? "Wykropkowane"
          : "Dotted lines"
        : `${filled}/${groupFields.length}`,
    };
  });
}

export function sortDocumentHubItems<T extends { title: string }>(
  items: readonly T[],
  mode: DocumentHubSortMode,
  lang: "pl" | "en"
): T[] {
  const copy = [...items];
  if (mode === "default") return copy;
  const locale = lang === "pl" ? "pl" : "en";
  copy.sort((a, b) => a.title.localeCompare(b.title, locale, { sensitivity: "base" }));
  return mode === "za" ? copy.reverse() : copy;
}
