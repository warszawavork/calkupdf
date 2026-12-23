import test from "node:test";
import assert from "node:assert/strict";
import { validateKsefFa3Xml } from "./ksefValidator";

const VALID_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">
  <Naglowek>
    <KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza>
  </Naglowek>
  <Podmiot1>
    <DaneIdentyfikacyjne><NIP>5260250995</NIP><Nazwa>Test Sp. z o.o.</Nazwa></DaneIdentyfikacyjne>
  </Podmiot1>
  <Podmiot2>
    <DaneIdentyfikacyjne><BrakID>1</BrakID><Nazwa>Klient</Nazwa></DaneIdentyfikacyjne>
  </Podmiot2>
  <Fa>
    <KodWaluty>PLN</KodWaluty>
    <P_1>2026-12-20</P_1>
    <P_2>FV/2026/01</P_2>
    <P_13_1>100.00</P_13_1>
    <P_14_1>23.00</P_14_1>
    <P_15>123.00</P_15>
    <RodzajFaktury>VAT</RodzajFaktury>
    <FaWiersz><NrWierszaFa>1</NrWierszaFa><P_7>Usluga</P_7></FaWiersz>
  </Fa>
</Faktura>`;

test("validateKsefFa3Xml accepts valid FA(3) draft", () => {
  const res = validateKsefFa3Xml(VALID_SAMPLE);
  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);
  assert.equal(res.summary.grossTotal, 123);
  assert.equal(res.summary.lineCount, 1);
});

test("validateKsefFa3Xml catches unescaped ampersand and mismatched gross sum", () => {
  const bad = VALID_SAMPLE.replace("Klient", "Jan & Anna").replace("123.00", "200.00");
  const res = validateKsefFa3Xml(bad);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.field.includes("&")));
  assert.ok(res.warnings.some((w) => w.field === "P_15"));
});

test("validateKsefFa3Xml checks Buyer NIP checksum, NrRB IBAN, and due-date order", () => {
  const xml = VALID_SAMPLE.replace(
    "<BrakID>1</BrakID>",
    "<NIP>1234567890</NIP>"
  ).replace(
    "</Fa>",
    "<Platnosc><Termin>2026-12-10</Termin><RachunekBankowy><NrRB>00000000000000000000000000</NrRB></RachunekBankowy></Platnosc></Fa>"
  );
  const res = validateKsefFa3Xml(xml);
  assert.equal(res.valid, false);
  assert.equal(res.summary.buyerNipValid, false);
  assert.equal(res.summary.ibanValid, false);
  assert.ok(res.errors.some((e) => e.field === "Podmiot2/NIP"));
  assert.ok(res.warnings.some((w) => w.field === "Platnosc/NrRB"));
  assert.ok(res.warnings.some((w) => w.field === "Platnosc/Termin"));
});

test("validateKsefFa3Xml accepts EU P_13_6_2/P_13_9 without false P_15 warning and flags missing P_14_1W in EUR", () => {
  const euXml = VALID_SAMPLE.replace("<P_13_1>100.00</P_13_1>", "<P_13_9>100.00</P_13_9>")
    .replace("<P_14_1>23.00</P_14_1>", "")
    .replace("<P_15>123.00</P_15>", "<P_15>100.00</P_15>");
  const euRes = validateKsefFa3Xml(euXml);
  assert.equal(euRes.valid, true);
  assert.equal(euRes.warnings.length, 0);

  const eurMissingPlnVat = VALID_SAMPLE.replace("<KodWaluty>PLN</KodWaluty>", "<KodWaluty>EUR</KodWaluty>");
  const eurRes = validateKsefFa3Xml(eurMissingPlnVat);
  assert.ok(eurRes.warnings.some((w) => w.field === "P_14_1W"));
});

