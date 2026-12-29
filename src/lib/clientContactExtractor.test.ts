import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGmailComposeUrl,
  buildMailtoDispatchUrl,
  buildWhatsAppDispatchUrl,
  extractClientContactFromText,
  formatReplyForClientDispatch,
  normalizePhoneForWhatsApp,
} from "./clientContactExtractor";

test("extractClientContactFromText detects Polish name, phone, and email cleanly", () => {
  const inquiry =
    "Dzien dobry, nazywam sie Marek Kowalski. Interesuje mnie dom modulowy 70m2 w Piasecznie. Prosze o kontakt: 533 950 185 lub marek.kowalski@firma.pl";
  const res = extractClientContactFromText(inquiry);

  assert.equal(res.name, "Marek");
  assert.equal(res.phoneWaDigits, "48533950185");
  assert.equal(res.email, "marek.kowalski@firma.pl");
});

test("extractClientContactFromText detects sign-off name and international +48 phone", () => {
  const inquiry = "Witam, ile kosztuje dostawa do Krakowa?\nPozdrawiam, Anna\n+48 600-111-222";
  const res = extractClientContactFromText(inquiry);

  assert.equal(res.name, "Anna");
  assert.equal(res.phoneWaDigits, "48600111222");
  assert.equal(res.email, "");
});

test("WhatsApp, mailto, and Gmail dispatch URLs encode clean client-ready text", () => {
  assert.equal(normalizePhoneForWhatsApp("533 950 185"), "48533950185");
  assert.equal(normalizePhoneForWhatsApp("+48 533-950-185"), "48533950185");

  const clean = formatReplyForClientDispatch("**Dzien dobry Panie Marku,**\n\n### Oferta\nCena: `2500 zl`.");
  assert.equal(clean, "Dzien dobry Panie Marku,\n\nOferta\nCena: 2500 zl.");

  const waUrl = buildWhatsAppDispatchUrl({ phone: "533 950 185", message: clean });
  assert.ok(waUrl.startsWith("https://wa.me/48533950185?text="));

  const mailtoUrl = buildMailtoDispatchUrl({
    email: "marek@firma.pl",
    subject: "Oferta indywidualna",
    body: clean,
  });
  assert.ok(mailtoUrl.startsWith("mailto:marek%40firma.pl?subject="));

  const gmailUrl = buildGmailComposeUrl({
    email: "marek@firma.pl",
    subject: "Oferta indywidualna",
    body: clean,
  });
  assert.ok(gmailUrl.startsWith("https://mail.google.com/mail/?view=cm&fs=1&to=marek%40firma.pl"));
});
