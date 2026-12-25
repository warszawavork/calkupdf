import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resetRateLimitBucketsForTest } from "@/lib/apiSecurity";
import {
  buildFallbackDocumentReply,
  handleDocumentAiReplyPost,
} from "@/lib/documentAiReplyHandler";

const SAMPLE_INVOICE_CTX = {
  docTitle: "Faktura VAT",
  docNumber: "FV/2026/12/019",
  sellerName: "Studio Budowlane Nowak Sp. z o.o.",
  buyerName: "Biuro Alfa Sp. z o.o.",
  issueDate: "2026-12-25",
  dueDateOrValidity: "2027-01-08",
  currency: "PLN",
  totalNetLabel: "10 000,00 zł",
  totalVatLabel: "2 300,00 zł",
  totalGrossLabel: "12 300,00 zł",
  vatExempt: false,
  paymentMethod: "Przelew bankowy",
  items: [
    { name: "Wykończenie biura 45 m2", qty: "1 kpl.", totalLabel: "12 300,00 zł" },
  ],
  notes: "Płatność w 14 dni.",
};

test("document-reply: rejects non-JSON Content-Type and oversized payload", async () => {
  resetRateLimitBucketsForTest();
  const badCt = new Request("https://calcupdf.com/api/ai/document-reply", {
    method: "POST",
    headers: { "Content-Type": "text/plain", "cf-connecting-ip": "198.51.100.91" },
    body: "{}",
  });
  assert.equal((await handleDocumentAiReplyPost(badCt)).status, 415);

  const bigReq = new Request("https://calcupdf.com/api/ai/document-reply", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.92" },
    body: JSON.stringify({ clientMessage: "A".repeat(16_000) }),
  });
  assert.equal((await handleDocumentAiReplyPost(bigReq)).status, 413);
});

test("document-reply: generates real AI email reply with parsed subject using document context and client message without leaking secrets", async () => {
  resetRateLimitBucketsForTest();
  const fakeGemKey = "AIzaSy-DOC-REPLY-SECRET-TEST-999";
  let seenPrompt = "";
  let seenRedirect: RequestRedirect | undefined;

  const req = new Request("https://calcupdf.com/api/ai/document-reply", {
    method: "POST",
    headers: { "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.93" },
    body: JSON.stringify({
      docType: "invoice",
      channel: "email_long",
      tone: "formal",
      lang: "pl",
      documentContext: SAMPLE_INVOICE_CTX,
      clientMessage: "Dzień dobry, czy możemy przedłużyć termin płatności o 7 dni?",
      extraInstruction: "Zgódź się na 7 dni dłuższy termin.",
    }),
  });

  const res = await handleDocumentAiReplyPost(req, {
    env: { GEMINI_API_KEY: fakeGemKey },
    fetchImpl: async (_url, init) => {
      seenRedirect = init?.redirect;
      seenPrompt = String(init?.body || "");
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: "TEMAT: Faktura VAT FV/2026/12/019 - potwierdzenie dłuższego terminu\n\nSzanowni Państwo,\n\nw załączniku przesyłam fakturę FV/2026/12/019 na kwotę 12 300,00 zł brutto. Oczywiście możemy wydłużyć termin płatności o 7 dni.\n\nZ poważaniem,\nStudio Budowlane Nowak Sp. z o.o.",
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });

  assert.equal(res.status, 200);
  assert.equal(seenRedirect, "follow");
  assert.ok(seenPrompt.includes("FV/2026/12/019"));
  assert.ok(seenPrompt.includes("<WIADOMOSC_KLIENTA>"));
  assert.equal(res.headers.get("X-Robots-Tag"), "noindex, nofollow");

  const rawText = await res.text();
  assert.equal(rawText.includes(fakeGemKey), false);
  const body = JSON.parse(rawText) as { ok: boolean; source: string; subject: string; reply: string };
  assert.equal(body.ok, true);
  assert.equal(body.source, "ai");
  assert.equal(body.subject, "Faktura VAT FV/2026/12/019 - potwierdzenie dłuższego terminu");
  assert.ok(body.reply.includes("12 300,00 zł"));
});

test("document-reply: produces clean fallback drafts for email_long, whatsapp_short, and email_followup with zero long dashes", async () => {
  resetRateLimitBucketsForTest();
  for (const channel of ["email_long", "whatsapp_short", "email_followup"] as const) {
    const draft = buildFallbackDocumentReply({
      docType: "offer",
      channel,
      tone: "friendly",
      lang: "pl",
      documentContext: {
        ...SAMPLE_INVOICE_CTX,
        docTitle: "Oferta Handlowa",
        docNumber: "OF/2026/088",
        dueDateOrValidity: "14 dni",
      },
      clientMessage: "Czy cena obejmuje montaż?",
      extraInstruction: "",
    });
    assert.ok(draft.reply.includes("OF/2026/088"));
    assert.equal(/[\u2013\u2014]/.test(draft.subject + draft.reply), false);
    if (channel === "whatsapp_short") {
      assert.equal(draft.subject, "");
    } else {
      assert.ok(draft.subject.length > 5);
    }
  }

  const source = fs.readFileSync(
    path.join(process.cwd(), "src/lib/documentAiReplyHandler.ts"),
    "utf8"
  );
  assert.equal(/[\u2013\u2014]/.test(source), false);
  const componentSource = fs.readFileSync(
    path.join(process.cwd(), "src/components/DocumentAiReplyAssistant.tsx"),
    "utf8"
  );
  assert.equal(/[\u2013\u2014]/.test(componentSource), false);
});

test("document-reply: supports cmr, protocol, car_contract, and legal_doc in PL and EN", async () => {
  resetRateLimitBucketsForTest();
  const types = ["cmr", "protocol", "car_contract", "legal_doc"] as const;
  for (const docType of types) {
    for (const lang of ["pl", "en"] as const) {
      const draft = buildFallbackDocumentReply({
        docType,
        channel: "email_long",
        tone: "formal",
        lang,
        documentContext: {
          ...SAMPLE_INVOICE_CTX,
          docTitle: `Test ${docType}`,
          docNumber: `DOC-${docType.toUpperCase()}-1`,
        },
        clientMessage: "",
        extraInstruction: "",
      });
      assert.ok(draft.subject.includes(`DOC-${docType.toUpperCase()}-1`));
      assert.ok(draft.reply.includes(`DOC-${docType.toUpperCase()}-1`));
      assert.equal(/[\u2013\u2014]/.test(draft.subject + draft.reply), false);
    }
  }
});
