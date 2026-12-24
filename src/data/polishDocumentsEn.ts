import type {
  BuiltPolishDocument,
  PolishDocField,
  PolishDocSlug,
  PolishDocTemplate,
} from "@/data/polishDocuments";

export interface PolishDocEnTranslation {
  title: string;
  shortTitle: string;
  hubTag: string;
  hubDesc: string;
  docHeaderTitle: string;
  legalBasis: string;
  partyATitle: string;
  partyBTitle: string;
  signatureALabel: string;
  signatureBLabel: string;
  legalTip: string;
  groupLabels?: Partial<Record<PolishDocField["group"], string>>;
  groupShortLabels?: Partial<Record<PolishDocField["group"], string>>;
  presets?: Record<string, string>;
  fields: Record<string, string>;
}

export const POLISH_DOC_EN: Record<PolishDocSlug, PolishDocEnTranslation> = {
  "umowa-najmu-mieszkania": {
    title: "Residential Apartment Lease Agreement",
    shortTitle: "Lease Agreement",
    hubTag: "Real Estate · Popular",
    hubDesc:
      "Complete apartment or room rental agreement: monthly rent, utilities, refundable security deposit, notice terms, and amounts in words.",
    docHeaderTitle: "RESIDENTIAL LEASE AGREEMENT",
    legalBasis:
      "Prepared under the Polish Civil Code (Art. 659-692) and the Polish Tenants' Rights Protection Act.",
    partyATitle: "LANDLORD (Owner)",
    partyBTitle: "TENANT",
    signatureALabel: "Landlord's legible signature",
    signatureBLabel: "Tenant's legible signature",
    legalTip:
      "Tip: Prepare 2 identical copies and attach a Handover Protocol (Art. 6c). Under Polish law, the security deposit cannot exceed 12× monthly rent and must be returned within 30 days after vacating (Art. 6(1),(4)). Occasional lease requires a notarized deed. Under GDPR data minimization, verify IDs without making unnecessary photocopies.",
    presets: {
      "czas-okreslony": "12-month fixed term (standard)",
      "czas-nieokreslony": "Indefinite term",
    },
    fields: {
      city: "City",
      date: "Execution date",
      landlordName: "Landlord's full name",
      landlordAddress: "Landlord's address",
      landlordId: "ID / PESEL number",
      tenantName: "Tenant's full name",
      tenantAddress: "Tenant's correspondence address",
      tenantId: "Tenant's ID / PESEL number",
      propertyAddress: "Leased property address",
      propertyDesc: "Floor area and rooms description",
      contractType: "Lease duration",
      rentPeriodEnd: "Termination / notice rules",
      rentPln: "Monthly rent (PLN)",
      adminFeePln: "Admin fee & utility advances (PLN)",
      depositPln: "Refundable security deposit (PLN)",
      payDay: "Payment due date (day of month)",
      bankAccount: "Bank account number (IBAN)",
    },
  },

  "najem-okazjonalny-pakiet": {
    title: "Occasional Lease Agreement + Annexes (Art. 19a)",
    shortTitle: "Occasional Lease",
    hubTag: "Real Estate · 2026",
    hubDesc:
      "Polish occasional residential lease agreement with fallback residence designation and owner's consent statement (notarial deed required).",
    docHeaderTitle: "OCCASIONAL RESIDENTIAL LEASE AGREEMENT",
    legalBasis:
      "Prepared under Art. 19a-19e of the Polish Tenants' Rights Protection Act of June 21, 2001.",
    partyATitle: "LANDLORD (Private Owner)",
    partyBTitle: "TENANT",
    signatureALabel: "Landlord's legible signature",
    signatureBLabel: "Tenant's legible signature",
    legalTip:
      "Important (Art. 19a): Occasional lease applies only to private individuals not running a rental business. Mandatory requirements: (1) Tenant's notarized enforcement submission (Art. 777 § 1(4) CCP), (2) designation of a fallback property, (3) consent statement of the fallback property owner, and (4) reporting the contract to the Tax Office within 14 days (Art. 19b). Deposit max 6× monthly rent.",
    fields: {
      city: "City",
      date: "Execution date",
      landlordName: "Landlord's full name",
      landlordAddress: "Landlord's address",
      landlordId: "ID / PESEL number",
      tenantName: "Tenant's full name",
      tenantAddress: "Tenant's correspondence address",
      tenantId: "Tenant's ID / PESEL number",
      propertyAddress: "Leased property address",
      propertyDesc: "Area and property description",
      fallbackAddress: "Fallback residence address (annex)",
      fallbackOwner: "Fallback property owner",
      durationYears: "Fixed duration (max. 10 years)",
      payDay: "Rent payment due date",
      rentPln: "Monthly rent (PLN)",
      adminFeePln: "Admin fees & utilities (PLN)",
      depositPln: "Security deposit (max. 6× rent, PLN)",
      bankAccount: "Bank account number (IBAN)",
    },
  },

  "protokol-zdawczo-odbiorczy-mieszkania": {
    title: "Apartment Handover Protocol (Meters & Keys)",
    shortTitle: "Apartment Protocol",
    hubTag: "Lease / Purchase",
    hubDesc:
      "Statutory handover annex for apartment move-in or move-out: electricity, water & gas meter readings, key inventory, and furnishings condition.",
    docHeaderTitle: "PREMISES HANDOVER PROTOCOL",
    legalBasis:
      "Prepared pursuant to Art. 6c of the Polish Tenants' Rights Protection Act documenting technical condition, furnishings, and meter readings.",
    partyATitle: "HANDING OVER PARTY",
    partyBTitle: "RECEIVING PARTY",
    signatureALabel: "Handing over party signature",
    signatureBLabel: "Receiving party signature",
    groupLabels: { amounts: "Meter Readings" },
    groupShortLabels: { amounts: "Meters" },
    legalTip:
      "Tip (Art. 6c): Before handing over a rented apartment, parties are statutorily required to prepare a protocol recording technical condition and utility meters - it serves as the settlement baseline upon return. Also take dated photos of all meters on handover day.",
    presets: {
      "wydanie-najem": "Move-in handover to Tenant",
      "zwrot-lokalu": "Move-out return to Landlord",
    },
    fields: {
      city: "City",
      date: "Handover date",
      handoverReason: "Purpose of protocol",
      propertyAddress: "Property address",
      partyAName: "Handing over party full name",
      partyAContact: "Phone / ID of handing over party",
      partyBName: "Receiving party full name",
      partyBContact: "Phone / ID of receiving party",
      meterPower: "Electricity meter (kWh / serial)",
      meterColdWater: "Cold water meter (m³)",
      meterHotWater: "Hot water meter (m³)",
      meterGasHeat: "Gas / District heating meter (m³ / GJ)",
      keysList: "Keys, fobs, and access cards handed over",
      equipmentNotes: "Technical condition, appliances, and remarks",
    },
  },

  "wypowiedzenie-umowy": {
    title: "Contract Termination Notice (Employment / Civil / Lease / B2B)",
    shortTitle: "Termination Notice",
    hubTag: "HR & Contracts",
    hubDesc:
      "Ready termination letter for employment contracts (Polish Labor Code Art. 30), mandate/service contracts, apartment leases, or subscriptions.",
    docHeaderTitle: "NOTICE OF CONTRACT TERMINATION",
    legalBasis:
      "Prepared in two identical copies (keep one copy signed with receipt confirmation).",
    partyATitle: "TERMINATING PARTY",
    partyBTitle: "RECIPIENT (Employer / Counterparty)",
    signatureALabel: "Terminating party signature",
    signatureBLabel: "Receipt acknowledgment (date & signature)",
    legalTip:
      "Tip: Under Polish Labor Code Art. 30 § 2¹, notice periods in months end on the last day of the month and in weeks on Saturday (employment contracts only). Civil contracts follow Civil Code Art. 112 or contract clauses. When an employer terminates an employment contract, they must state the reason and include a 21-day Labor Court appeal notice (Art. 30 § 4-5).",
    presets: {
      "uop-wypowiedzenie": "Employment contract (notice period)",
      "porozumienie-stron": "Mutual agreement termination",
      "wypowiedzenie-najmu-uslug": "Lease / Service / Subscription",
    },
    fields: {
      city: "City",
      date: "Letter date",
      senderName: "Sender full name / company",
      senderAddress: "Sender address",
      recipientName: "Recipient (Employer / Company / Landlord)",
      recipientAddress: "Recipient address",
      docKind: "Document title",
      contractRef: "Contract being terminated (type & date)",
      noticePeriod: "Notice period / effective end date",
      extraRequest: "Additional requests (leave payout, deposit, settlement)",
    },
  },

  "umowa-zlecenie-dzielo": {
    title: "Mandate Contract / Contract for Specific Work",
    shortTitle: "Mandate / Work Contract",
    hubTag: "Work & B2B / B2C",
    hubDesc:
      "Flexible Polish civil-law engagement contract: choose Mandate Contract (Art. 734 KC) or Contract for Specific Work (Art. 627 KC) with IP clause.",
    docHeaderTitle: "MANDATE / SPECIFIC WORK CONTRACT",
    legalBasis:
      "Prepared under the Polish Civil Code (Art. 734+ for Mandate or Art. 627+ for Specific Work).",
    partyATitle: "CLIENT / PRINCIPAL",
    partyBTitle: "CONTRACTOR",
    signatureALabel: "Client / Principal signature",
    signatureBLabel: "Contractor signature",
    legalTip:
      "Tip: Mandate Contracts are subject to the Polish statutory minimum hourly rate (2026: 31.40 PLN gross/h) and hour-confirmation records (Art. 8a-8b). Report new Specific Work Contracts to ZUS via form RUD within 7 days (unless with your own employer). Copyright transfer requires written form and explicit fields of exploitation (Art. 41 & 53 Polish Copyright Act).",
    presets: {
      zlecenie: "Mandate Contract (Art. 734 KC)",
      dzielo: "Specific Work Contract + IP transfer",
    },
    fields: {
      city: "City",
      date: "Execution date",
      contractMode: "Contract type",
      clientName: "Client company / full name",
      clientAddress: "Client address & Tax ID (NIP)",
      contractorName: "Contractor full name",
      contractorDetails: "Contractor address & PESEL",
      scopeOfWork: "Scope of services / deliverable description",
      workPeriod: "Performance period / delivery deadline",
      feePln: "Gross remuneration (PLN)",
      paymentTerm: "Payment method & deadline",
      ipClause: "Intellectual property / work nature clause",
    },
  },

  "pelnomocnictwo-upowaznienie": {
    title: "Power of Attorney / Authorization (Office, Post, Vehicle)",
    shortTitle: "Power of Attorney",
    hubTag: "Offices & Legal",
    hubDesc:
      "Universal authorization letter for vehicle registration (DMV/WK), post office pickup, banks, or administrative offices with ID numbers.",
    docHeaderTitle: "POWER OF ATTORNEY / AUTHORIZATION",
    legalBasis:
      "Granted under Art. 98+ of the Polish Civil Code and Art. 32-33 of the Code of Administrative Procedure.",
    partyATitle: "PRINCIPAL (Grantor)",
    partyBTitle: "ATTORNEY-IN-FACT (Authorized Person)",
    signatureALabel: "Principal's legible signature",
    signatureBLabel: "Attorney-in-fact signature (optional)",
    legalTip:
      "Tip: Stamp duty of 17 PLN is waived for close family (spouse, parents, grandparents, children, grandchildren, siblings). If an act requires a special form (e.g. notarized deed), the POA must match that form (Art. 99 § 1 KC). Note: Polish Tax Office proceedings require official PPS-1 or UPL-1 forms.",
    presets: {
      "wydzial-komunikacji": "Vehicle registration (DMV / WK)",
      "poczta-dokumenty": "Mail & official document pickup",
    },
    fields: {
      city: "City",
      date: "Issue date",
      principalName: "Principal's full name",
      principalAddress: "Principal's address",
      principalId: "Principal's PESEL & ID number",
      agentName: "Authorized person's full name",
      agentAddress: "Authorized person's address",
      agentId: "Authorized person's PESEL & ID number",
      scope: "Scope of authorization",
      relationship: "Family relationship (for stamp duty exemption)",
      validity: "Validity period",
    },
  },

  "wezwanie-do-zaplaty": {
    title: "Pre-Litigation Payment Demand Notice",
    shortTitle: "Payment Demand",
    hubTag: "B2B Debt Recovery",
    hubDesc:
      "Formal final demand letter for overdue invoices or contracts with principal amount, 7-day payment deadline, bank account, and statutory B2B notice.",
    docHeaderTitle: "PRE-LITIGATION PAYMENT DEMAND",
    legalBasis:
      "Constitutes an attempt at amicable dispute resolution pursuant to Art. 187 § 1(3) of the Polish Code of Civil Procedure.",
    partyATitle: "CREDITOR",
    partyBTitle: "DEBTOR",
    signatureALabel: "Creditor signature / Company stamp",
    signatureBLabel: "Receipt acknowledgment (optional)",
    legalTip:
      "Tip: Send by registered mail with return receipt (ZPO) and PDF email. In B2B transactions you may claim statutory commercial late-payment interest plus fixed recovery compensation of 40 / 70 / 100 EUR (Art. 7 & 10 Polish Late Payment Act). Credit bureau (BIG/KRD) listing requires statutory thresholds (min. 200 PLN consumer / 500 PLN B2B, 30 days overdue + 30 days from notice).",
    fields: {
      city: "City",
      date: "Issue date",
      creditorName: "Creditor company / full name",
      creditorAddress: "Creditor address & Tax ID (NIP)",
      debtorName: "Debtor company / full name",
      debtorAddress: "Debtor address & Tax ID (NIP)",
      invoiceRef: "Debt basis (invoice / contract no. & original due date)",
      amountPln: "Overdue principal amount (PLN)",
      deadlineDays: "Final payment deadline (days)",
      bankAccount: "Bank account for payment (IBAN)",
    },
  },

  "pokwitowanie-zadatku-zaliczki": {
    title: "Cash Receipt / Earnest Money (Zadatek) / Advance (KW)",
    shortTitle: "Cash Receipt KW",
    hubTag: "Safe Cash Proof",
    hubDesc:
      "Essential receipt when handing over cash for a car, renovation, or reservation - clearly distinguishing Earnest Money (Art. 394 KC) vs. Advance.",
    docHeaderTitle: "CASH PAYMENT RECEIPT (EARNEST MONEY / ADVANCE)",
    legalBasis:
      "Receipt confirming handover of funds pursuant to Art. 462 of the Polish Civil Code.",
    partyATitle: "RECIPIENT (Issuer)",
    partyBTitle: "PAYER",
    signatureALabel: "Recipient's legible signature",
    signatureBLabel: "Payer's legible signature",
    legalTip:
      "Tip: Under Polish Civil Code Art. 394, earnest money (zadatek) is forfeited or returned double if one party culpably fails to perform; on mutual cancellation or no-fault termination (Art. 394 § 3), it is refunded at face value like an advance. B2B notice: cash payments between Polish businesses are capped at 15,000 PLN gross (Art. 19 Entrepreneurs' Law).",
    presets: {
      zadatek: "Earnest money - Zadatek (Art. 394 KC)",
      zaliczka: "Refundable advance (Zaliczka)",
    },
    fields: {
      city: "City",
      date: "Payment date",
      paymentKind: "Nature of payment",
      receiverName: "Recipient's full name",
      receiverId: "Recipient's address & ID / PESEL",
      payerName: "Payer's full name",
      payerId: "Payer's address & ID / PESEL",
      amountPln: "Amount paid today (PLN)",
      totalPricePln: "Total agreed purchase / service price (PLN)",
      purpose: "Payment purpose (item / service / closing date)",
    },
  },

  "reklamacja-towaru": {
    title: "Product Defect Claim / Non-Conformity Complaint",
    shortTitle: "Product Claim",
    hubTag: "Consumer Rights",
    hubDesc:
      "Formal complaint for a defective product requesting repair, replacement, price reduction, or refund under Polish & EU Consumer Rights law.",
    docHeaderTitle: "CONSUMER PRODUCT COMPLAINT (NON-CONFORMITY)",
    legalBasis:
      "Submitted under the Polish Consumer Rights Act (Art. 43a+, EU Directive 2019/771) / Civil Code Warranty.",
    partyATitle: "BUYER (Claimant)",
    partyBTitle: "SELLER (Store / Company)",
    signatureALabel: "Buyer's legible signature",
    signatureBLabel: "Date received & Seller's signature",
    legalTip:
      "Tip: Consumers (and sole traders on non-professional purchases, Art. 7aa) first request repair or replacement (Art. 43d). Price reduction or refund applies under Art. 43e (e.g., refusal, failed repair, or major defect). Seller liability lasts 2 years (Art. 43c), and failure to respond within 14 calendar days constitutes automatic acceptance (Art. 7a(1)).",
    fields: {
      city: "City",
      date: "Claim date",
      buyerName: "Buyer's full name",
      buyerContact: "Buyer's address & phone / email",
      sellerName: "Store / Seller name",
      sellerAddress: "Store / Complaints department address",
      productName: "Product name & receipt / invoice number",
      productPricePln: "Purchase price (PLN)",
      claimRequest: "Requested remedy",
      defectDesc: "Defect description & date noticed",
      refundBankAccount: "Bank account (if refund / price reduction applies)",
    },
  },
};

const DOTS_LINE = "........................................................";
const DOTS_SHORT = "..........................";

function valOrDots(
  values: Record<string, string>,
  key: string,
  blankDots: boolean,
  fallbackDots = DOTS_LINE
): string {
  if (blankDots) return fallbackDots;
  const raw = (values[key] ?? "").trim();
  return raw || fallbackDots;
}

function parsePln(raw: string | undefined): number {
  if (!raw) return 0;
  const normalized = raw.replace(/\s+/g, "").replace(",", ".");
  const n = Number.parseFloat(normalized);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function formatPlnEn(raw: string | undefined): string {
  const n = parsePln(raw);
  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)} PLN`;
}

/**
 * Pure English A4 document compiler matching all 9 Polish/EU templates
 * so users switching to EN get a complete, professional English document ready for PDF/JPG/Print.
 */
export function buildEnglishDocument(
  template: PolishDocTemplate,
  values: Record<string, string>,
  blankPartyB: boolean
): BuiltPolishDocument {
  const en = POLISH_DOC_EN[template.slug];
  const city = (values.city || "").trim() || DOTS_SHORT;
  const date = (values.date || "").trim() || "....-....-20....";

  switch (template.slug) {
    case "umowa-najmu-mieszkania": {
      const rent = parsePln(values.rentPln);
      const admin = parsePln(values.adminFeePln);
      return {
        city,
        date,
        docNumber: "Residential Lease",
        docTitle: en.docHeaderTitle,
        docSubtitle: en.legalBasis,
        partyATitle: en.partyATitle,
        partyALines: [
          `Full name: ${valOrDots(values, "landlordName", false)}`,
          `Address: ${valOrDots(values, "landlordAddress", false)}`,
          `ID / PESEL: ${valOrDots(values, "landlordId", false)}`,
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          `Full name: ${valOrDots(values, "tenantName", blankPartyB)}`,
          `Address: ${valOrDots(values, "tenantAddress", blankPartyB)}`,
          `ID / PESEL: ${valOrDots(values, "tenantId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "§ 1. Subject of Lease",
            paragraphs: [
              `The Landlord leases to the Tenant for residential purposes the premises located at: ${valOrDots(values, "propertyAddress", false)}, described as: ${valOrDots(values, "propertyDesc", false)}.`,
              "The technical condition, furnishings, and utility meter readings on handover day are recorded in a separate Handover Protocol. Where required by law, the Landlord provides a copy of the Energy Performance Certificate.",
            ],
          },
          {
            heading: "§ 2. Duration of Agreement",
            paragraphs: [
              `This Agreement is concluded for: ${valOrDots(values, "contractType", false)}, terminating: ${valOrDots(values, "rentPeriodEnd", false)}.`,
            ],
          },
          {
            heading: "§ 3. Rent and Operating Charges",
            paragraphs: [
              `1. The Tenant agrees to pay the Landlord a monthly base rent of ${formatPlnEn(values.rentPln)}.`,
              `2. In addition to base rent, the Tenant covers administrative fees and utility advances currently estimated at ${formatPlnEn(values.adminFeePln)} per month, payable ${valOrDots(values, "payDay", false)} to bank account: ${valOrDots(values, "bankAccount", false)}.`,
            ],
          },
          {
            heading: "§ 4. Security Deposit",
            paragraphs: [
              `To secure the Landlord's claims for unpaid rent or property damage, the Tenant pays a refundable deposit of ${formatPlnEn(values.depositPln)}, returnable within 30 days after vacating and final settlement.`,
            ],
          },
          {
            heading: "§ 5. Final Provisions",
            paragraphs: [
              `The Tenant may not sublet the premises without the Landlord's prior written consent. Total fixed monthly charges at signing amount to ${formatPlnEn(String(rent + admin))}. Executed in two identical copies, one for each Party.`,
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };
    }

    case "najem-okazjonalny-pakiet":
      return {
        city,
        date,
        docNumber: "Art. 19a Lease",
        docTitle: en.docHeaderTitle,
        docSubtitle: en.legalBasis,
        partyATitle: en.partyATitle,
        partyALines: [
          `Full name: ${valOrDots(values, "landlordName", false)}`,
          `Address: ${valOrDots(values, "landlordAddress", false)}`,
          `ID / PESEL: ${valOrDots(values, "landlordId", false)}`,
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          `Full name: ${valOrDots(values, "tenantName", blankPartyB)}`,
          `Address: ${valOrDots(values, "tenantAddress", blankPartyB)}`,
          `ID / PESEL: ${valOrDots(values, "tenantId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "§ 1. Subject & Fixed Term (Occasional Lease)",
            paragraphs: [
              `The Landlord (natural person not conducting rental business activity) leases to the Tenant the residential premises at: ${valOrDots(values, "propertyAddress", false)} (${valOrDots(values, "propertyDesc", false)}).`,
              `Concluded for a fixed period of: ${valOrDots(values, "durationYears", false)} (maximum 10 years under Art. 19a(1)).`,
            ],
          },
          {
            heading: "§ 2. Rent, Fees & Security Deposit (max. 6× rent)",
            paragraphs: [
              `Monthly base rent is ${formatPlnEn(values.rentPln)}, plus estimated administrative fees and utilities of ${formatPlnEn(values.adminFeePln)}/month, payable ${valOrDots(values, "payDay", false)} to IBAN: ${valOrDots(values, "bankAccount", false)}.`,
              `The Tenant pays a security deposit of ${formatPlnEn(values.depositPln)}, refundable within 30 days after vacating and settlement (Art. 19a(4)-(5)).`,
            ],
          },
          {
            heading: "§ 3. Mandatory Statutory Annexes (Art. 19a(2))",
            paragraphs: [
              "1. Tenant's notarized declaration of voluntary submission to enforcement and obligation to vacate the premises (Art. 777 § 1(4) Polish Code of Civil Procedure).",
              `2. Designation of fallback residential premises where the Tenant may reside upon enforcement: ${valOrDots(values, "fallbackAddress", blankPartyB)}.`,
              `3. Written consent statement of the fallback premises owner (${valOrDots(values, "fallbackOwner", blankPartyB)}) permitting the Tenant to reside there (notarized signature if requested by Landlord).`,
            ],
          },
          {
            heading: "§ 4. Tax Office Registration & Handover Protocol",
            paragraphs: [
              "The Landlord shall report this Agreement to the competent Tax Office within 14 days from lease commencement (Art. 19b). Premises condition and utility meters are recorded in the attached Handover Protocol.",
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };

    case "protokol-zdawczo-odbiorczy-mieszkania":
      return {
        city,
        date,
        docNumber: "Handover Protocol",
        docTitle: en.docHeaderTitle,
        docSubtitle: `${valOrDots(values, "handoverReason", false)} · Premises: ${valOrDots(values, "propertyAddress", false)}`,
        partyATitle: en.partyATitle,
        partyALines: [
          `Full name: ${valOrDots(values, "partyAName", false)}`,
          `Contact / ID: ${valOrDots(values, "partyAContact", false)}`,
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          `Full name: ${valOrDots(values, "partyBName", blankPartyB)}`,
          `Contact / ID: ${valOrDots(values, "partyBContact", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "1. Utility Meter Readings at Handover",
            paragraphs: [],
            keyValues: [
              { label: "Electricity meter", value: valOrDots(values, "meterPower", false) },
              { label: "Cold water meter", value: valOrDots(values, "meterColdWater", false) },
              { label: "Hot water meter", value: valOrDots(values, "meterHotWater", false) },
              { label: "Gas / Heating meter", value: valOrDots(values, "meterGasHeat", false) },
            ],
          },
          {
            heading: "2. Keys, Access Cards & Remotes",
            paragraphs: [valOrDots(values, "keysList", false)],
          },
          {
            heading: "3. Technical Condition, Furnishings & Remarks",
            paragraphs: [
              valOrDots(values, "equipmentNotes", false),
              "Both Parties confirm that the above details accurately reflect the actual condition of the premises at the moment of signing.",
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };

    case "wypowiedzenie-umowy":
      return {
        city,
        date,
        docNumber: "Official Notice",
        docTitle: en.docHeaderTitle,
        docSubtitle: en.legalBasis,
        partyATitle: en.partyATitle,
        partyALines: [
          valOrDots(values, "senderName", false),
          valOrDots(values, "senderAddress", false),
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          valOrDots(values, "recipientName", blankPartyB),
          valOrDots(values, "recipientAddress", blankPartyB),
        ],
        sections: [
          {
            heading: "Statement of Termination",
            paragraphs: [
              `I hereby give formal notice of termination of: ${valOrDots(values, "contractRef", false)}, ${valOrDots(values, "noticePeriod", false)}.`,
              valOrDots(values, "extraRequest", false),
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };

    case "umowa-zlecenie-dzielo": {
      const isDzielo = values.contractMode === "Umowa o Dzieło";
      return {
        city,
        date,
        docNumber: isDzielo ? "Art. 627 KC" : "Art. 734 KC",
        docTitle: isDzielo ? "CONTRACT FOR SPECIFIC WORK" : "MANDATE SERVICE CONTRACT",
        docSubtitle: en.legalBasis,
        partyATitle: en.partyATitle,
        partyALines: [
          valOrDots(values, "clientName", false),
          valOrDots(values, "clientAddress", false),
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          `Contractor: ${valOrDots(values, "contractorName", blankPartyB)}`,
          `Details: ${valOrDots(values, "contractorDetails", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "§ 1. Scope of Engagement",
            paragraphs: [
              `${isDzielo ? "The Client commissions and the Contractor undertakes to create and deliver:" : "The Principal engages and the Contractor undertakes to perform with due diligence:"} ${valOrDots(values, "scopeOfWork", false)}`,
            ],
          },
          {
            heading: "§ 2. Schedule & Delivery",
            paragraphs: [
              `The Parties agree on the following performance period / deadline: ${valOrDots(values, "workPeriod", false)}.`,
            ],
          },
          {
            heading: "§ 3. Remuneration & Settlement",
            paragraphs: [
              `For proper performance, the Parties agree on gross remuneration of ${formatPlnEn(values.feePln)}. Payment terms: ${valOrDots(values, "paymentTerm", false)}.`,
              ...(!isDzielo
                ? [
                    "The Parties shall confirm the number of hours worked in writing or electronically prior to payment (Polish minimum hourly rate 2026: 31.40 PLN gross/h).",
                  ]
                : []),
            ],
          },
          {
            heading: "§ 4. Intellectual Property & Final Provisions",
            paragraphs: [
              valOrDots(values, "ipClause", false),
              "Matters not regulated herein are governed by the Polish Civil Code. Executed in two identical copies.",
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };
    }

    case "pelnomocnictwo-upowaznienie":
      return {
        city,
        date,
        docNumber: "Art. 98 KC / KPA",
        docTitle: en.docHeaderTitle,
        docSubtitle: en.legalBasis,
        partyATitle: en.partyATitle,
        partyALines: [
          `Full name: ${valOrDots(values, "principalName", false)}`,
          `Address: ${valOrDots(values, "principalAddress", false)}`,
          `ID / PESEL: ${valOrDots(values, "principalId", false)}`,
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          `Full name: ${valOrDots(values, "agentName", blankPartyB)}`,
          `Address: ${valOrDots(values, "agentAddress", blankPartyB)}`,
          `ID / PESEL: ${valOrDots(values, "agentId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "Grant of Authorization",
            paragraphs: [
              `I, the undersigned, hereby authorize the Attorney-in-Fact named above (relationship: ${valOrDots(values, "relationship", false)}) to:`,
              valOrDots(values, "scope", false),
              `Validity: ${valOrDots(values, "validity", false)}. The Attorney-in-Fact may / may not grant substitute powers of attorney (strike inapplicable).`,
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };

    case "wezwanie-do-zaplaty":
      return {
        city,
        date,
        docNumber: "Payment Demand",
        docTitle: en.docHeaderTitle,
        docSubtitle: en.legalBasis,
        partyATitle: en.partyATitle,
        partyALines: [
          valOrDots(values, "creditorName", false),
          valOrDots(values, "creditorAddress", false),
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          valOrDots(values, "debtorName", blankPartyB),
          valOrDots(values, "debtorAddress", blankPartyB),
        ],
        sections: [
          {
            heading: "Basis & Overdue Amount",
            paragraphs: [
              `I formally demand immediate payment of the overdue debt arising from: ${valOrDots(values, "invoiceRef", false)}, in the total principal amount of ${formatPlnEn(values.amountPln)}.`,
              `Payment must be credited within ${valOrDots(values, "deadlineDays", false)} of receipt of this notice to the Creditor's bank account: ${valOrDots(values, "bankAccount", false)}.`,
            ],
          },
          {
            heading: "Consequences of Non-Payment",
            paragraphs: [
              "Failure to settle the full amount within the stated deadline will result in legal proceedings without further notice, exposing the Debtor to court fees, statutory late-payment interest, enforcement costs, and potential statutory credit bureau reporting (BIG/KRD).",
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
        hideSignatureB: true,
      };

    case "pokwitowanie-zadatku-zaliczki": {
      const amount = parsePln(values.amountPln);
      const total = parsePln(values.totalPricePln);
      const remaining = Math.max(0, total - amount);
      return {
        city,
        date,
        docNumber: "Receipt KW",
        docTitle: en.docHeaderTitle,
        docSubtitle: `Payment nature: ${valOrDots(values, "paymentKind", false)}`,
        partyATitle: en.partyATitle,
        partyALines: [
          `Full name: ${valOrDots(values, "receiverName", false)}`,
          `Details: ${valOrDots(values, "receiverId", false)}`,
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          `Full name: ${valOrDots(values, "payerName", blankPartyB)}`,
          `Details: ${valOrDots(values, "payerId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "Confirmation of Cash Receipt",
            paragraphs: [
              `I hereby confirm receipt of cash in the amount of ${formatPlnEn(values.amountPln)} as ${valOrDots(values, "paymentKind", false)}.`,
              `Purpose: ${valOrDots(values, "purpose", false)}`,
            ],
            keyValues: [
              { label: "Amount paid today", value: formatPlnEn(values.amountPln) },
              { label: "Total agreed price", value: formatPlnEn(values.totalPricePln) },
              { label: "Balance due on closing", value: formatPlnEn(String(remaining)) },
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };
    }

    case "reklamacja-towaru":
      return {
        city,
        date,
        docNumber: "Consumer Claim",
        docTitle: en.docHeaderTitle,
        docSubtitle: en.legalBasis,
        partyATitle: en.partyATitle,
        partyALines: [
          valOrDots(values, "buyerName", false),
          valOrDots(values, "buyerContact", false),
        ],
        partyBTitle: en.partyBTitle,
        partyBLines: [
          valOrDots(values, "sellerName", blankPartyB),
          valOrDots(values, "sellerAddress", blankPartyB),
        ],
        sections: [
          {
            heading: "Product Details & Defect Description",
            paragraphs: [
              `I hereby report non-conformity of the purchased product: ${valOrDots(values, "productName", false)}, purchase price ${formatPlnEn(values.productPricePln)}.`,
              `Defect description: ${valOrDots(values, "defectDesc", false)}`,
            ],
          },
          {
            heading: "Buyer's Requested Remedy",
            paragraphs: [
              `Pursuant to applicable consumer protection law, I request: ${valOrDots(values, "claimRequest", false)}.`,
              `If a refund or price reduction applies, please transfer the funds to bank account: ${valOrDots(values, "refundBankAccount", false)}. Please respond within the statutory 14-day period.`,
            ],
          },
        ],
        signatureALabel: en.signatureALabel,
        signatureBLabel: en.signatureBLabel,
      };
  }
}
