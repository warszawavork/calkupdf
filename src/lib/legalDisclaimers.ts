import type { Lang } from "@/lib/i18n";

export type LegalDisclaimerKind = "documents" | "invoices" | "calculators";

export interface LegalDisclaimerCopy {
  title: string;
  body: string;
  compact: string;
}

const DISCLAIMERS: Record<LegalDisclaimerKind, Record<Lang, LegalDisclaimerCopy>> = {
  documents: {
    pl: {
      title: "Nota prawna i wyłączenie odpowiedzialności (wzór pomocniczy)",
      body: "Wygenerowany dokument ma charakter wyłącznie pomocniczy i informacyjny - nie stanowi porady prawnej, podatkowej ani opinii radcy prawnego lub adwokata. Użytkownik ponosi wyłączną odpowiedzialność za poprawność wpisanych danych, dopasowanie klauzul do stanu faktycznego oraz skutki prawne podpisania dokumentu. W sprawach o wysokiej wartości lub wymagających formy szczególnej (np. akt notarialny w najmie okazjonalnym wg art. 19a u.o.p.l.) skonsultuj treść z prawnikiem lub notariuszem.",
      compact:
        "Wzór pomocniczy CalcuPDF - nie stanowi porady prawnej. Za treść, kompletność danych i skutki prawne odpowiada wyłącznie użytkownik.",
    },
    en: {
      title: "Legal Notice & Liability Disclaimer (Auxiliary Template)",
      body: "This generated document is an auxiliary, informational template only and does not constitute legal, tax, or professional advice. The user bears sole responsibility for verifying all data, adapting clauses to the specific transaction, and any legal consequences of executing the document. For high-value transactions or statutory formal requirements (such as notarized deeds under Polish law), consult a qualified lawyer or notary.",
      compact:
        "CalcuPDF auxiliary template - does not constitute legal advice. The user bears sole responsibility for its content and legal effect.",
    },
  },
  invoices: {
    pl: {
      title: "Nota podatkowa i KSeF (narzędzie techniczne)",
      body: "CalcuPDF udostępnia narzędzie techniczne do przygotowania wydruków A4 i roboczego pliku XML (szkic KSeF FA(3)). Serwis nie świadczy usług doradztwa podatkowego ani nie przesyła faktur automatycznie do systemu KSeF Ministerstwa Finansów. Prawidłowość stawek VAT, kodów GTU, adnotacji (MPP, odwrotne obciążenie, art. 113) oraz obowiązkowe wystawienie faktury w KSeF leżą wyłącznie po stronie podatnika.",
      compact:
        "Narzędzie techniczne - nie stanowi doradztwa podatkowego ani automatycznej wysyłki do KSeF. Za poprawność rozliczeń odpowiada podatnik.",
    },
    en: {
      title: "Tax & e-Invoicing (KSeF) Notice",
      body: "CalcuPDF provides a technical utility for formatting A4 invoices and draft XML files (KSeF FA(3) schema). It does not provide tax advisory services or submit invoices automatically to the Polish Ministry of Finance KSeF gateway. Correct VAT rates, statutory annotations, and mandatory e-invoice filing remain the sole responsibility of the taxpayer.",
      compact:
        "Technical formatting tool - not tax advice and not an automated KSeF gateway. Tax compliance remains the taxpayer's sole responsibility.",
    },
  },
  calculators: {
    pl: {
      title: "Nota informacyjna (wyliczenia szacunkowe 2026)",
      body: "Wyliczenia mają charakter wyłącznie orientacyjny i edukacyjny, oparty na wskaźnikach i stawkach obowiązujących w 2026 r. Nie stanowią wiążącej porady podatkowej, księgowej, kadrowej ani projektu technicznego. Przed złożeniem deklaracji, zamówieniem materiałów lub podpisaniem umowy zweryfikuj ostateczne kwoty z księgowym, wykonawcą lub aktualnymi komunikatami MF/ZUS.",
      compact:
        "Wyliczenie orientacyjne 2026 - nie stanowi porady podatkowej, księgowej ani projektu technicznego.",
    },
    en: {
      title: "Disclaimer (2026 Indicative Estimates)",
      body: "All calculations are indicative estimates for informational purposes only, based on 2026 reference parameters and rates. They do not constitute binding tax, accounting, payroll, or engineering advice. Always verify final figures with an accountant, contractor, or official statutory guidance before making financial or legal commitments.",
      compact:
        "2026 indicative estimate - does not constitute tax, accounting, or engineering advice.",
    },
  },
};

export function getLegalDisclaimer(
  kind: LegalDisclaimerKind,
  lang: Lang
): LegalDisclaimerCopy {
  return DISCLAIMERS[kind][lang];
}
