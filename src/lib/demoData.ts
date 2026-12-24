/**
 * Standardized synthetic example data for CalcuPDF generators & previews.
 *
 * All identifiers are intentionally fictional / invalid for real-world registries:
 * - Email uses RFC 2606 `.invalid` domain so no real mailbox can ever receive mail.
 * - Synthetic PESEL `11111111111` intentionally FAILS `validatePesel()`.
 * - NIP / IBAN / phone / address are clear illustrative placeholders.
 */

export const DEMO_DATA_NOTICE_PL =
  "DANE PRZYKŁADOWE - NIE SĄ DANYMI PRAWDZIWEJ OSOBY.";

export const DEMO_DATA_NOTICE_EN =
  "EXAMPLE DATA - NOT A REAL PERSON OR COMPANY.";

export const DEMO_PERSON_SELLER = {
  fullName: "Jan Kowalski",
  email: "jan.kowalski@example.invalid",
  phone: "+48 000 000 000",
  address: "ul. Przykładowa 10, 00-001 Warszawa",
  peselSyntheticInvalid: "11111111111",
  idCardPlaceholder: "ABC 000000 (DANE PRZYKŁADOWE)",
} as const;

export const DEMO_PERSON_BUYER = {
  fullName: "Anna Nowak",
  email: "anna.nowak@example.invalid",
  phone: "+48 000 000 001",
  address: "ul. Słoneczna 5, 30-001 Kraków",
  peselSyntheticInvalid: "11111111111",
  idCardPlaceholder: "DEF 000000 (DANE PRZYKŁADOWE)",
} as const;

export const DEMO_COMPANY = {
  name: "Twoja Firma Sp. z o.o. (DANE PRZYKŁADOWE)",
  nipPlaceholder: "000-000-00-00",
  ibanPlaceholder: "PL 00 0000 0000 0000 0000 0000 0000",
  email: "kontakt@example.invalid",
  address: "ul. Przykładowa 12, 00-001 Warszawa",
} as const;
