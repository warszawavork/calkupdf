import { validateAnyIban, validateNip } from "./invoiceMath";

/**
 * Pure server/client structural validator for KSeF FA(3) XML drafts.
 * Checks XML well-formedness (balanced tags, unescaped characters), required FA(3) elements,
 * Seller & Buyer NIP checksums, Polish bank account (NrRB) MOD-97 checksum, date ordering,
 * and P_11 / P_13 / P_14 vs P_15 numeric coherence.
 */

export interface KsefXmlValidationIssue {
  level: "error" | "warning";
  field: string;
  messagePl: string;
  messageEn: string;
  tipPl: string;
  tipEn: string;
}

export interface KsefXmlValidationResult {
  valid: boolean;
  errors: KsefXmlValidationIssue[];
  warnings: KsefXmlValidationIssue[];
  summary: {
    hasFaNamespace: boolean;
    invoiceType: string;
    currency: string;
    lineCount: number;
    grossTotal: number | null;
    buyerNipValid: boolean | null;
    ibanValid: boolean | null;
  };
}

const MAX_KSEF_XML_CHARS = 256 * 1024;
const MAX_XML_NODES = 5_000;
const MAX_XML_DEPTH = 40;
const MAX_ENTITY_REFS = 2_000;

function extractTagValue(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`);
  const m = xml.match(re);
  return m ? m[1].trim() : null;
}

function extractAllTagValues(xml: string, tag: string): string[] {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = re.exec(xml)) !== null && guard < MAX_XML_NODES) {
    out.push(m[1].trim());
    guard += 1;
  }
  return out;
}

function hasBalancedTags(xml: string): {
  ok: boolean;
  badTag?: string;
  reason?: "MISMATCH" | "MAX_DEPTH" | "MAX_NODES";
} {
  const stripped = xml
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const tokenRe = /<\/?([A-Za-z_][A-Za-z0-9_.-]*)(?:\s[^>]*)?(\/?)>/g;
  const stack: string[] = [];
  let nodeCount = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(stripped)) !== null) {
    nodeCount += 1;
    if (nodeCount > MAX_XML_NODES) {
      return { ok: false, reason: "MAX_NODES" };
    }
    const full = match[0];
    const tagName = match[1];
    const selfClosing = match[2] === "/";
    if (selfClosing) continue;
    if (full.startsWith("</")) {
      const top = stack.pop();
      if (top !== tagName) {
        return { ok: false, badTag: tagName, reason: "MISMATCH" };
      }
    } else {
      stack.push(tagName);
      if (stack.length > MAX_XML_DEPTH) {
        return { ok: false, badTag: tagName, reason: "MAX_DEPTH" };
      }
    }
  }

  if (stack.length > 0) {
    return { ok: false, badTag: stack[stack.length - 1], reason: "MISMATCH" };
  }
  return { ok: true };
}

function emptySummary() {
  return {
    hasFaNamespace: false,
    invoiceType: "",
    currency: "",
    lineCount: 0,
    grossTotal: null,
    buyerNipValid: null,
    ibanValid: null,
  };
}

export function validateKsefFa3Xml(rawXml: string): KsefXmlValidationResult {
  const issues: KsefXmlValidationIssue[] = [];
  const xml = (rawXml || "").trim();

  if (!xml) {
    issues.push({
      level: "error",
      field: "XML",
      messagePl: "Przesłany dokument XML jest pusty.",
      messageEn: "Submitted XML document is empty.",
      tipPl: "Wygeneruj szkic XML w Generatorze Faktur przed walidacją.",
      tipEn: "Generate an XML draft in the Invoice Generator before validating.",
    });
    return {
      valid: false,
      errors: issues,
      warnings: [],
      summary: emptySummary(),
    };
  }

  if (xml.length > MAX_KSEF_XML_CHARS) {
    issues.push({
      level: "error",
      field: "XML",
      messagePl: "Dokument XML przekracza maksymalny dozwolony rozmiar (256 KB).",
      messageEn: "XML document exceeds the maximum allowed size (256 KB).",
      tipPl: "Skróć dokument XML przed ponowną walidacją.",
      tipEn: "Reduce XML document size before validating again.",
    });
    return {
      valid: false,
      errors: issues,
      warnings: [],
      summary: emptySummary(),
    };
  }

  // Reject disallowed XML 1.0 control characters (including NUL byte)
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(xml)) {
    issues.push({
      level: "error",
      field: "XML",
      messagePl: "Wykryto niedozwolone znaki sterujące w dokumencie XML.",
      messageEn: "Disallowed control characters detected in XML document.",
      tipPl: "Usuń znaki kontrolne (ASCII 0x00-0x1F poza tab/CR/LF) i zakoduj plik jako UTF-8.",
      tipEn: "Remove control characters and encode the file as UTF-8.",
    });
    return {
      valid: false,
      errors: issues,
      warnings: [],
      summary: emptySummary(),
    };
  }

  // Block DTD, external entities (XXE), and entity declarations (defense-in-depth)
  if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml)) {
    issues.push({
      level: "error",
      field: "Bezpieczeństwo XML",
      messagePl: "Deklaracje DOCTYPE oraz ENTITY są zablokowane ze względów bezpieczeństwa.",
      messageEn: "DOCTYPE and ENTITY declarations are blocked for security reasons.",
      tipPl: "Prześlij czysty dokument faktury FA(3) bez definicji DTD i encji zewnętrznych.",
      tipEn: "Submit a clean FA(3) invoice XML without DTD or external entity declarations.",
    });
    return {
      valid: false,
      errors: issues,
      warnings: [],
      summary: emptySummary(),
    };
  }

  // Cap entity references to prevent excessive expansion patterns
  const entityCount = (xml.match(/&[a-zA-Z0-9#]+;/g) || []).length;
  if (entityCount > MAX_ENTITY_REFS) {
    issues.push({
      level: "error",
      field: "Bezpieczeństwo XML",
      messagePl: "Zbyt duża liczba encji XML w dokumencie.",
      messageEn: "Too many XML entity references in the document.",
      tipPl: "Sprawdź, czy dokument nie zawiera nadmiarowej liczby encji.",
      tipEn: "Verify the document does not contain excessive entity references.",
    });
    return {
      valid: false,
      errors: issues,
      warnings: [],
      summary: emptySummary(),
    };
  }

  if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(xml)) {
    issues.push({
      level: "error",
      field: "Znaki specjalne (&)",
      messagePl: "Wykryto niezakodowany znak '&' w treści XML.",
      messageEn: "Found an unescaped '&' character inside the XML.",
      tipPl: "Zastąp każdy wolny znak '&' encją '&amp;'.",
      tipEn: "Replace bare '&' characters with '&amp;'.",
    });
  }

  const balance = hasBalancedTags(xml);
  if (!balance.ok) {
    if (balance.reason === "MAX_DEPTH" || balance.reason === "MAX_NODES") {
      issues.push({
        level: "error",
        field: "Struktura XML",
        messagePl:
          balance.reason === "MAX_DEPTH"
            ? `Przekroczono maksymalną głębokość zagnieżdżenia XML (${MAX_XML_DEPTH}).`
            : `Przekroczono maksymalną liczbę węzłów XML (${MAX_XML_NODES}).`,
        messageEn:
          balance.reason === "MAX_DEPTH"
            ? `Maximum XML nesting depth exceeded (${MAX_XML_DEPTH}).`
            : `Maximum XML node count exceeded (${MAX_XML_NODES}).`,
        tipPl: "Prześlij standardowy dokument faktury KSeF FA(3).",
        tipEn: "Submit a standard KSeF FA(3) invoice document.",
      });
      return {
        valid: false,
        errors: issues,
        warnings: [],
        summary: emptySummary(),
      };
    }

    issues.push({
      level: "error",
      field: balance.badTag || "Struktura XML",
      messagePl: `Niezamknięty lub niepasujący tag XML: <${balance.badTag}>.`,
      messageEn: `Unclosed or mismatched XML tag: <${balance.badTag}>.`,
      tipPl: "Sprawdź poprawność otwarcia i zamknięcia wskazanego węzła.",
      tipEn: "Verify opening and closing tags for the reported element.",
    });
  }

  const hasFaNamespace = xml.includes("http://crd.gov.pl/wzor/2025/06/25/13775/");
  if (!hasFaNamespace) {
    issues.push({
      level: "warning",
      field: "xmlns",
      messagePl: "Brak przestrzeni nazw schemy KSeF FA(3) (2025/06/25/13775).",
      messageEn: "Missing KSeF FA(3) XML namespace (2025/06/25/13775).",
      tipPl: "Upewnij się, że element <Faktura> zawiera oficjalny atrybut xmlns dla FA(3).",
      tipEn: "Ensure <Faktura> declares the official FA(3) xmlns attribute.",
    });
  }

  const requiredTags: Array<{ tag: string; label: string }> = [
    { tag: "KodFormularza", label: "Naglowek / KodFormularza" },
    { tag: "Podmiot1", label: "Podmiot1 (Sprzedawca)" },
    { tag: "Podmiot2", label: "Podmiot2 (Nabywca)" },
    { tag: "P_1", label: "P_1 (Data wystawienia)" },
    { tag: "P_2", label: "P_2 (Numer faktury)" },
    { tag: "P_15", label: "P_15 (Kwota należności ogółem)" },
  ];

  for (const req of requiredTags) {
    if (!xml.includes(`<${req.tag}`)) {
      issues.push({
        level: "error",
        field: req.tag,
        messagePl: `Brak wymaganego pola: ${req.label}.`,
        messageEn: `Missing required element: ${req.label}.`,
        tipPl: `Uzupełnij dane odpowiadające elementowi <${req.tag}>.`,
        tipEn: `Fill in the data mapped to <${req.tag}>.`,
      });
    }
  }

  // Seller NIP inside Podmiot1
  const podmiot1Block = extractTagValue(xml, "Podmiot1") || "";
  const sellerNip = extractTagValue(podmiot1Block, "NIP");
  if (sellerNip) {
    const check = validateNip(sellerNip);
    if (!check.valid || check.isForeignEuVat) {
      issues.push({
        level: "error",
        field: "Podmiot1/NIP",
        messagePl: `Nieprawidłowa suma kontrolna NIP Sprzedawcy (${sellerNip}).`,
        messageEn: `Invalid Seller NIP checksum (${sellerNip}).`,
        tipPl: "Podaj poprawny 10-cyfrowy polski NIP bez kresek i spacji.",
        tipEn: "Provide a valid 10-digit Polish NIP without hyphens or spaces.",
      });
    }
  } else if (podmiot1Block) {
    issues.push({
      level: "error",
      field: "Podmiot1/NIP",
      messagePl: "Brak NIP Sprzedawcy w sekcji Podmiot1.",
      messageEn: "Missing Seller NIP in Podmiot1.",
      tipPl: "KSeF wymaga polskiego NIP sprzedawcy.",
      tipEn: "KSeF requires a Polish Seller NIP.",
    });
  }

  // Buyer NIP or EU VAT ID (<KodUE> + <NrVatUE>) inside Podmiot2 (optional for B2C)
  const podmiot2Block = extractTagValue(xml, "Podmiot2") || "";
  const buyerNip = extractTagValue(podmiot2Block, "NIP");
  const buyerKodUe = extractTagValue(podmiot2Block, "KodUE");
  const buyerNrVatUe = extractTagValue(podmiot2Block, "NrVatUE");
  let buyerNipValid: boolean | null = null;
  if (buyerKodUe && buyerNrVatUe) {
    const euCheck = validateNip(`${buyerKodUe}${buyerNrVatUe}`);
    buyerNipValid = euCheck.valid;
    if (!buyerNipValid) {
      issues.push({
        level: "error",
        field: "Podmiot2/NrVatUE",
        messagePl: `Nieprawidłowy numer VAT-UE Nabywcy (${buyerKodUe}${buyerNrVatUe}).`,
        messageEn: `Invalid Buyer EU VAT ID (${buyerKodUe}${buyerNrVatUe}).`,
        tipPl: "Podaj poprawny dwuliterowy kod kraju UE (np. DE, FR, NL) i numer VAT-UE.",
        tipEn: "Provide a valid 2-letter EU country prefix (e.g. DE, FR, NL) and VAT number.",
      });
    }
  } else if (buyerNip) {
    const bCheck = validateNip(buyerNip);
    buyerNipValid = bCheck.valid && !bCheck.isForeignEuVat;
    if (!buyerNipValid) {
      issues.push({
        level: "error",
        field: "Podmiot2/NIP",
        messagePl: `Nieprawidłowa suma kontrolna NIP Nabywcy (${buyerNip}).`,
        messageEn: `Invalid Buyer NIP checksum (${buyerNip}).`,
        tipPl: "Sprawdź 10-cyfrowy NIP nabywcy lub usuń pole NIP dla konsumenta (B2C).",
        tipEn: "Verify the 10-digit buyer NIP or omit it for B2C invoices.",
      });
    }
  }

  // Optional bank account check inside <NrRB> (supports Polish NRB & international ISO 13616 IBAN)
  const nrRb = extractTagValue(xml, "NrRB");
  let ibanValid: boolean | null = null;
  if (nrRb) {
    const ibanCheck = validateAnyIban(nrRb);
    ibanValid = ibanCheck.valid && !ibanCheck.isPlaceholder;
    if (!ibanValid) {
      issues.push({
        level: "warning",
        field: "Platnosc/NrRB",
        messagePl: ibanCheck.isPlaceholder
          ? "Rachunek bankowy <NrRB> wygląda na szablonowy numer zerowy."
          : "Numer rachunku bankowego <NrRB> nie przechodzi kontroli MOD-97.",
        messageEn: ibanCheck.isPlaceholder
          ? "Bank account <NrRB> looks like a placeholder zero number."
          : "Bank account <NrRB> failed MOD-97 checksum validation.",
        tipPl: "Wpisz poprawny numer rachunku NRB/IBAN przed wysyłką do KSeF.",
        tipEn: "Provide a valid NRB/IBAN bank account before submitting to KSeF.",
      });
    }
  }

  const p1 = extractTagValue(xml, "P_1");
  if (p1 && !/^\d{4}-\d{2}-\d{2}$/.test(p1)) {
    issues.push({
      level: "error",
      field: "P_1",
      messagePl: `Data wystawienia P_1 ma niepoprawny format (${p1}).`,
      messageEn: `Issue date P_1 has invalid format (${p1}).`,
      tipPl: "Użyj formatu ISO RRRR-MM-DD (np. 2026-12-20).",
      tipEn: "Use ISO format YYYY-MM-DD (e.g. 2026-12-20).",
    });
  }

  // Payment due date should not precede issue date P_1
  const termin = extractTagValue(xml, "Termin");
  if (p1 && termin && /^\d{4}-\d{2}-\d{2}$/.test(p1) && /^\d{4}-\d{2}-\d{2}$/.test(termin)) {
    if (termin < p1) {
      issues.push({
        level: "warning",
        field: "Platnosc/Termin",
        messagePl: `Termin płatności (${termin}) jest wcześniejszy niż data wystawienia P_1 (${p1}).`,
        messageEn: `Payment due date (${termin}) precedes issue date P_1 (${p1}).`,
        tipPl: "Skoryguj termin płatności lub datę wystawienia faktury.",
        tipEn: "Adjust the payment due date or invoice issue date.",
      });
    }
  }

  const lineCount = (xml.match(/<FaWiersz>/g) || []).length;
  if (lineCount === 0) {
    issues.push({
      level: "error",
      field: "FaWiersz",
      messagePl: "Faktura nie zawiera żadnego wiersza pozycji (<FaWiersz>).",
      messageEn: "Invoice contains no line items (<FaWiersz>).",
      tipPl: "Dodaj przynajmniej jedną pozycję towaru lub usługi.",
      tipEn: "Add at least one line item.",
    });
  }

  const p15Raw = extractTagValue(xml, "P_15");
  const grossTotal = p15Raw && Number.isFinite(Number(p15Raw)) ? Number(p15Raw) : null;

  const netTags = [
    "P_13_1",
    "P_13_2",
    "P_13_3",
    "P_13_6_1",
    "P_13_6_2",
    "P_13_7",
    "P_13_8",
    "P_13_9",
    "P_13_11",
  ];
  const sumTags = [...netTags, "P_14_1", "P_14_2", "P_14_3"];

  let computedNet = 0;
  let hasAnyNetTag = false;
  for (const tag of netTags) {
    const val = extractTagValue(xml, tag);
    if (val !== null && Number.isFinite(Number(val))) {
      hasAnyNetTag = true;
      computedNet += Number(val);
    }
  }

  let computedGross = 0;
  let hasAnySumTag = false;
  for (const tag of sumTags) {
    const val = extractTagValue(xml, tag);
    if (val !== null && Number.isFinite(Number(val))) {
      hasAnySumTag = true;
      computedGross += Number(val);
    }
  }

  if (hasAnySumTag && grossTotal !== null && Math.abs(computedGross - grossTotal) > 0.05) {
    issues.push({
      level: "warning",
      field: "P_15",
      messagePl: `Suma pól P_13/P_14 (${computedGross.toFixed(2)}) różni się od P_15 (${grossTotal.toFixed(2)}).`,
      messageEn: `Sum of P_13/P_14 (${computedGross.toFixed(2)}) differs from P_15 (${grossTotal.toFixed(2)}).`,
      tipPl: "Sprawdź zaokrąglenia groszowe stawek VAT i wartości brutto.",
      tipEn: "Check rounding across VAT rate buckets and gross total.",
    });
  }

  // Compare sum of P_11 line-item net values against P_13 net buckets when no global discount distorts it
  const p11Values = extractAllTagValues(xml, "P_11")
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n));
  if (hasAnyNetTag && p11Values.length > 0 && p11Values.length === lineCount) {
    const linesNet = p11Values.reduce((s, n) => s + n, 0);
    if (Math.abs(linesNet - computedNet) > 0.05 && linesNet > 0 && computedNet > 0) {
      issues.push({
        level: "warning",
        field: "FaWiersz/P_11",
        messagePl: `Suma wartości netto pozycji P_11 (${linesNet.toFixed(2)}) różni się od sumy stawek P_13 (${computedNet.toFixed(2)}).`,
        messageEn: `Sum of line P_11 net values (${linesNet.toFixed(2)}) differs from P_13 total (${computedNet.toFixed(2)}).`,
        tipPl: "Jeśli zastosowano rabat globalny, upewnij się, że został rozliczony w polach P_11 lub P_10.",
        tipEn: "If a global discount applies, verify it is reflected consistently in P_11 or P_10.",
      });
    }
  }

  const invoiceType = extractTagValue(xml, "RodzajFaktury") || "VAT";
  const currency = extractTagValue(xml, "KodWaluty") || "PLN";

  // Art. 106e ust. 11: Foreign currency invoice with positive VAT must declare P_14_*W in PLN
  if (currency && currency !== "PLN") {
    const vatPairs: Array<[string, string]> = [
      ["P_14_1", "P_14_1W"],
      ["P_14_2", "P_14_2W"],
      ["P_14_3", "P_14_3W"],
    ];
    for (const [vatTag, plnTag] of vatPairs) {
      const vatVal = Number(extractTagValue(xml, vatTag) || "0");
      if (Number.isFinite(vatVal) && vatVal > 0 && extractTagValue(xml, plnTag) === null) {
        issues.push({
          level: "warning",
          field: plnTag,
          messagePl: `Waluta ${currency} i VAT > 0 (${vatTag}): brak wymaganego przeliczenia podatku VAT na PLN (<${plnTag}>).`,
          messageEn: `Currency ${currency} with VAT > 0 (${vatTag}): missing mandatory PLN VAT conversion (<${plnTag}>).`,
          tipPl: "Zgodnie z art. 106e ust. 11 ustawy o VAT uzupełnij kurs NBP, aby wygenerować pole P_14_*W.",
          tipEn: "Under Art. 106e(11) Polish VAT Act, provide the NBP exchange rate to populate P_14_*W.",
        });
      }
    }
  }

  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      hasFaNamespace,
      invoiceType,
      currency,
      lineCount,
      grossTotal,
      buyerNipValid,
      ibanValid,
    },
  };
}
