import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGmailComposeUrl,
  buildMailtoDispatchUrl,
  buildPreferredEmailDispatchUrl,
  buildWhatsAppDispatchUrl,
  extractClientContactFromText,
  formatReplyForClientDispatch,
  normalizePhoneForWhatsApp,
} from "./clientContactExtractor";
import { polishAssistantReplyFormatting } from "./ragQualityGuard";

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

  const outlookLive = buildPreferredEmailDispatchUrl({
    client: "outlook_live",
    email: "marek@firma.pl",
    subject: "Oferta",
    body: clean,
  });
  assert.ok(outlookLive.startsWith("https://outlook.live.com/mail/0/deeplink/compose?to=marek%40firma.pl"));

  const outlookOffice = buildPreferredEmailDispatchUrl({
    client: "outlook_office",
    email: "marek@firma.pl",
    subject: "Oferta",
    body: clean,
  });
  assert.ok(outlookOffice.startsWith("https://outlook.office.com/mail/0/deeplink/compose?to=marek%40firma.pl"));
});

test("polishAssistantReplyFormatting strips [business_data] and [1], preserves Markdown links, and repairs glued/duplicate numbering", () => {
  const messy =
    "Dzien dobry! Koszt ustalamy indywidualnie na podstawie wytycznych [business_data]. Potrzebuje kilku informacji: 1. **Wybrany model** - zobacz [Katalog modeli](https://example.com/katalog) [business_data].\n\n1. **Przeznaczenie** - dom caloroczny czy letniskowy? [1]\n2. **Lokalizacja** - miejscowosc lub kod pocztowy.";

  const cleaned = polishAssistantReplyFormatting(messy);
  assert.doesNotMatch(cleaned, /\[business_data\]/);
  assert.doesNotMatch(cleaned, /\[1\]/);
  assert.match(cleaned, /\[Katalog modeli\]\(https:\/\/example\.com\/katalog\)/);
  assert.match(cleaned, /informacji:\n\n1\. \*\*Wybrany model\*\*/);
  assert.match(cleaned, /2\. \*\*Przeznaczenie\*\*/);
  assert.match(cleaned, /3\. \*\*Lokalizacja\*\*/);
});
