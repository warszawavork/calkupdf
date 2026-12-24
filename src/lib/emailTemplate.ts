export interface DocumentEmailParams {
  kind: "invoice" | "offer";
  lang: "pl" | "en";
  docNumber: string;
  recipientName?: string;
  senderName?: string;
  totalGrossLabel: string;
  dueDateOrValidity?: string;
  bankAccount?: string;
}

export interface GeneratedEmailDraft {
  subject: string;
  body: string;
}

export function buildDocumentEmailDraft(params: DocumentEmailParams): GeneratedEmailDraft {
  const docNo = params.docNumber.trim() || (params.kind === "invoice" ? "FV" : "OF");
  const sender = params.senderName?.trim() || "CalcuPDF";
  const recipient = params.recipientName?.trim();
  const due = params.dueDateOrValidity?.trim();
  const account = params.bankAccount?.trim();

  if (params.lang === "en") {
    if (params.kind === "invoice") {
      const subject = `Invoice ${docNo} - ${sender}`;
      const lines = [
        recipient ? `Dear ${recipient},` : "Hello,",
        "",
        `Please find attached invoice ${docNo} for the total amount of ${params.totalGrossLabel}.`,
        due ? `Payment due date: ${due}.` : "",
        account ? `Bank account (IBAN): ${account}` : "",
        "",
        "If you have any questions, please feel free to reply to this message.",
        "",
        "Best regards,",
        sender,
      ].filter((l, i, arr) => !(l === "" && arr[i - 1] === ""));
      return { subject, body: lines.join("\n").trim() };
    }

    const subject = `Quote / Proposal ${docNo} - ${sender}`;
    const lines = [
      recipient ? `Dear ${recipient},` : "Hello,",
      "",
      `Please find attached our quote ${docNo} with a total value of ${params.totalGrossLabel}.`,
      due ? `Offer validity: ${due}.` : "",
      "",
      "Please let us know if you would like to proceed or adjust any items.",
      "",
      "Best regards,",
      sender,
    ].filter((l, i, arr) => !(l === "" && arr[i - 1] === ""));
    return { subject, body: lines.join("\n").trim() };
  }

  if (params.kind === "invoice") {
    const subject = `Faktura ${docNo} - ${sender}`;
    const lines = [
      recipient ? `Dzień dobry (${recipient}),` : "Dzień dobry,",
      "",
      `w załączniku przesyłam fakturę nr ${docNo} na kwotę ${params.totalGrossLabel} brutto.`,
      due ? `Termin płatności: ${due}.` : "",
      account ? `Numer rachunku do przelewu: ${account}` : "",
      "",
      "W razie jakichkolwiek pytań pozostaję do dyspozycji.",
      "",
      "Pozdrawiam serdecznie,",
      sender,
    ].filter((l, i, arr) => !(l === "" && arr[i - 1] === ""));
    return { subject, body: lines.join("\n").trim() };
  }

  const subject = `Oferta handlowa ${docNo} - ${sender}`;
  const lines = [
    recipient ? `Dzień dobry (${recipient}),` : "Dzień dobry,",
    "",
    `w załączniku przesyłam przygotowaną ofertę nr ${docNo} na łączną kwotę ${params.totalGrossLabel}.`,
    due ? `Ważność oferty: ${due}.` : "",
    "",
    "Chętnie omówię szczegóły lub dopasuję zakres prac do Państwa potrzeb.",
    "",
    "Pozdrawiam serdecznie,",
    sender,
  ].filter((l, i, arr) => !(l === "" && arr[i - 1] === ""));
  return { subject, body: lines.join("\n").trim() };
}
