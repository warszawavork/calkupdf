import assert from "node:assert/strict";
import test from "node:test";

import {
  buildTelegramNotificationText,
  extractEmailSnippet,
  extractSafeEmailAddress,
  MAX_RAW_EMAIL_BYTES,
  MAX_TELEGRAM_TEXT_CHARS,
  processIncomingEmail,
  readStreamBoundedBytes,
  sanitizeHeaderValue,
} from "../../cloudflare-email-worker/email-to-telegram.js";
import { parseTrustedNotificationReply } from "@/lib/telegramSecurity";
import { handleAdminTestTallyPost } from "@/lib/adminTestTallyHandler";
import { resolveMirroredEntryWinner } from "@/lib/idbMirror";
import {
  addDaysToIsoDate,
  getWarsawMonthIso,
  getWarsawTodayIso,
  getWarsawYear,
} from "@/lib/warsawDate";
import {
  getPayrollParamsByYear,
  getPayrollParamsForDate,
  PAYROLL_PARAMS_2026,
  PAYROLL_PARAMS_2027,
} from "@/lib/payrollParams";
import {
  formatCurrency,
  formatDatePl,
  formatHours,
  formatPercent,
  formatUnit,
} from "@/lib/formatters";
import { DEMO_COMPANY, DEMO_PERSON_BUYER, DEMO_PERSON_SELLER } from "@/lib/demoData";
import { validatePesel } from "@/lib/vehicleValidators";
import { sanitizeSvgDataUrl, sanitizeSvgMarkup } from "@/lib/svgSanitizer";
import {
  type CommandEntry,
  filterCommandEntries,
  groupCommandEntries,
  normalizeSearchText,
  scoreCommandEntry,
} from "@/lib/commandPalette";
import { addRecentTool, MAX_RECENT_TOOLS, parseRecentTools } from "@/lib/recentTools";

// ---------------------------------------------------------------------------
// 1. Cloudflare Email Worker (P0-07)
// ---------------------------------------------------------------------------

test("email-to-telegram: stream-bounded read stops at MAX_RAW_EMAIL_BYTES", async () => {
  const chunk = new Uint8Array(64 * 1024).fill(65);
  let chunksServed = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      chunksServed++;
      controller.enqueue(chunk);
      if (chunksServed >= 10) controller.close();
    },
  });

  const result = await readStreamBoundedBytes(stream, MAX_RAW_EMAIL_BYTES);
  assert.equal(result.truncated, true);
  assert.equal(result.bytes.byteLength, MAX_RAW_EMAIL_BYTES);
});

test("email-to-telegram: sanitizes CRLF/bidi/HTML headers and extracts safe email", () => {
  assert.equal(
    sanitizeHeaderValue("Temat\r\nBcc: evil@attacker.invalid\u202E <script>"),
    "Temat Bcc: evil@attacker.invalid script"
  );
  assert.equal(
    extractSafeEmailAddress("Jan Kowalski <JAN.Kowalski@Example.INVALID>\r\n"),
    "jan.kowalski@example.invalid"
  );
  assert.equal(extractSafeEmailAddress("brak adresu"), "");
});

test("email-to-telegram: skips binary attachments, truncates snippet with marker, preserves plain-text reply header", async () => {
  const rawMime = [
    "From: client@example.invalid",
    "To: kontakt@calcupdf.com",
    "Subject: Pytanie o ofertę",
    'Content-Type: multipart/mixed; boundary="BOUND123"',
    "",
    "--BOUND123",
    "Content-Type: text/plain; charset=utf-8",
    "",
    "A".repeat(2000),
    "--BOUND123",
    "Content-Type: application/pdf",
    'Content-Disposition: attachment; filename="secret.pdf"',
    "",
    "%PDF-1.7-BINARY-DATA",
    "--BOUND123--",
  ].join("\r\n");

  const extracted = extractEmailSnippet(rawMime);
  assert.equal(extracted.skippedAttachments, 1);
  assert.equal(extracted.truncated, true);
  assert.ok(extracted.snippet.endsWith("… [skrócono]"));
  assert.ok(!extracted.snippet.includes("%PDF-1.7"));

  const text = buildTelegramNotificationText({
    recipient: "kontakt@calcupdf.com",
    fromEmail: "Client <client@example.invalid>",
    subject: "Pytanie o ofertę",
    snippet: extracted.snippet,
    truncated: extracted.truncated,
    skippedAttachments: extracted.skippedAttachments,
  });

  assert.ok(text.length <= MAX_TELEGRAM_TEXT_CHARS);
  assert.ok(text.startsWith("📥 Nowy e-mail na kontakt@calcupdf.com\n📧 E-mail: client@example.invalid\n📌 Temat: Pytanie o ofertę\n\n"));

  const parsedTarget = parseTrustedNotificationReply(
    { from: { is_bot: true, id: 123456789 }, text },
    "123456789"
  );
  assert.equal(parsedTarget.ok, true);
  if (parsedTarget.ok) {
    assert.equal(parsedTarget.sourceType, "incoming_email");
    assert.equal(parsedTarget.email, "client@example.invalid");
  }

  // Mocked end-to-end Worker flow
  const rawStream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(rawMime));
      controller.close();
    },
  });

  let capturedBody: Record<string, unknown> | null = null;
  let capturedRedirect: RequestRedirect | undefined;
  const mockFetch = async (_url: unknown, init?: RequestInit) => {
    capturedRedirect = init?.redirect;
    capturedBody = JSON.parse(String(init?.body || "{}"));
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  const blocked = await processIncomingEmail(
    { to: "inne@example.invalid", from: "client@example.invalid", raw: rawStream },
    { TELEGRAM_BOT_TOKEN: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij", TELEGRAM_CHAT_ID: "123456789" },
    mockFetch
  );
  assert.equal(blocked.skipped, true);
  assert.equal(blocked.reason, "recipient_not_allowed");

  const ok = await processIncomingEmail(
    {
      to: "kontakt@calcupdf.com",
      from: "client@example.invalid",
      headers: {
        get: (name: string) => (name.toLowerCase() === "subject" ? "Wycena\r\nEvil: 1" : null),
      },
      raw: rawStream,
    },
    { TELEGRAM_BOT_TOKEN: "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij", TELEGRAM_CHAT_ID: "123456789" },
    mockFetch
  );
  assert.equal(ok.ok, true);
  assert.equal(capturedRedirect, "error");
  assert.equal((capturedBody as { parse_mode?: string } | null)?.parse_mode, undefined);
  assert.ok(String((capturedBody as { text?: string } | null)?.text || "").includes("📌 Temat: Wycena Evil: 1"));
});

// ---------------------------------------------------------------------------
// 2. /api/admin/test-tally (P0-01 fail-closed diagnostic)
// ---------------------------------------------------------------------------

test("admin test-tally: fails closed without auth and passes synthetic HMAC/schema check when admin authenticated", async () => {
  const unauthRes = await handleAdminTestTallyPost(
    new Request("https://calcupdf.com/api/admin/test-tally", {
      method: "POST",
      headers: { "cf-connecting-ip": "198.51.100.210" },
    }),
    { env: { ADMIN_UIDS: "admin-1" } }
  );
  assert.equal(unauthRes.status, 401);

  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );
  const pubJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as Record<string, unknown>;
  const kid = "phase08-test-kid";
  const b64u = (str: string) =>
    Buffer.from(str, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const nowSec = Math.floor(Date.now() / 1000);
  const unsigned = `${b64u(JSON.stringify({ alg: "RS256", kid, typ: "JWT" }))}.${b64u(
    JSON.stringify({
      iss: "https://securetoken.google.com/calcupdf-test",
      aud: "calcupdf-test",
      sub: "admin-uid-phase08",
      email: "admin@example.invalid",
      email_verified: true,
      iat: nowSec - 10,
      exp: nowSec + 300,
    })
  )}`;
  const sigBuf = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    pair.privateKey,
    new TextEncoder().encode(unsigned)
  );
  const token = `${unsigned}.${Buffer.from(sigBuf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;

  let unexpectedFetch = false;
  const res = await handleAdminTestTallyPost(
    new Request("https://calcupdf.com/api/admin/test-tally", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "cf-connecting-ip": "198.51.100.211",
      },
    }),
    {
      env: {
        NEXT_PUBLIC_FIREBASE_PROJECT_ID: "calcupdf-test",
        NEXT_PUBLIC_FIREBASE_API_KEY: "demo-api-key",
        ADMIN_UIDS: "admin-uid-phase08",
        TALLY_WEBHOOK_SECRET: "super-secret-value-not-leaked",
        TALLY_WEBHOOK_UID: "REPLACE_WITH_TALLY_WEBHOOK_UID",
      },
      jwksOverride: [
        {
          ...(pubJwk as JsonWebKey),
          kid,
          kty: String(pubJwk.kty || "RSA"),
          alg: "RS256",
          use: "sig",
        },
      ],
      fetchImpl: async () => {
        unexpectedFetch = true;
        throw new Error("Should never call Firestore");
      },
    }
  );

  assert.equal(res.status, 200);
  assert.equal(unexpectedFetch, false);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.ready, false);
  assert.equal(body.checks.webhookSecretConfigured, true);
  assert.equal(body.checks.techUidConfigured, false);
  assert.equal(body.checks.hmacSelfTestPassed, true);
  assert.equal(body.checks.schemaSelfTestPassed, true);
  assert.equal(body.checks.firestoreWriteSkipped, true);
  assert.ok(!JSON.stringify(body).includes("super-secret-value-not-leaked"));
});

// ---------------------------------------------------------------------------
// 3. IndexedDB <-> localStorage conflict resolution
// ---------------------------------------------------------------------------

test("resolveMirroredEntryWinner: prefers IDB on quota failure or missing local, respects newer timestamp", () => {
  // Missing local -> IDB wins with warning
  const missingLocal = resolveMirroredEntryWinner(null, {
    __calcupdfVaultMeta: 1,
    updatedAt: 1000,
    raw: '{"docs":[1]}',
  });
  assert.equal(missingLocal.source, "idb");
  assert.equal(missingLocal.value, '{"docs":[1]}');
  assert.equal(missingLocal.idbOnlyWarning, true);

  // localSyncFailed: true -> IDB wins even when local has stale data
  const quotaFail = resolveMirroredEntryWinner('{"docs":[1]}', {
    __calcupdfVaultMeta: 1,
    updatedAt: 2000,
    raw: '{"docs":[1,2]}',
    localSyncFailed: true,
  });
  assert.equal(quotaFail.source, "idb");
  assert.equal(quotaFail.value, '{"docs":[1,2]}');
  assert.equal(quotaFail.idbOnlyWarning, true);

  // Newer timestamp in IDB wins cleanly
  const idbNewer = resolveMirroredEntryWinner(
    '{"docs":[1]}',
    { __calcupdfVaultMeta: 1, updatedAt: 5000, raw: '{"docs":[2]}' },
    3000
  );
  assert.equal(idbNewer.source, "idb");
  assert.equal(idbNewer.value, '{"docs":[2]}');

  // Equal payload stays local without warning
  const equal = resolveMirroredEntryWinner('{"a":1}', {
    __calcupdfVaultMeta: 1,
    updatedAt: 1000,
    raw: '{"a":1}',
  });
  assert.equal(equal.source, "local");
  assert.equal(equal.idbOnlyWarning, false);
});

// ---------------------------------------------------------------------------
// 4. Europe/Warsaw dates & 2026/2027 versioned payroll params
// ---------------------------------------------------------------------------

test("warsawDate: handles UTC midnight year rollover to Europe/Warsaw accurately", () => {
  const newYearEdge = new Date("2026-12-31T23:30:00Z"); // 2027-01-01 00:30 CET
  assert.equal(getWarsawTodayIso(newYearEdge), "2027-01-01");
  assert.equal(getWarsawYear(newYearEdge), 2027);
  assert.equal(getWarsawMonthIso(newYearEdge), "2027-01");
  assert.equal(addDaysToIsoDate("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToIsoDate("2027-01-01", -1), "2026-12-31");
});

test("payrollParams: switches cleanly between 2026 and 2027 (Dz.U. 2026 poz. 1213)", () => {
  assert.equal(PAYROLL_PARAMS_2026.minWageGrossMonthly, 4806);
  assert.equal(PAYROLL_PARAMS_2026.minHourlyGross, 31.4);
  assert.equal(PAYROLL_PARAMS_2026.provisionalCarriedFrom2026, false);

  assert.equal(PAYROLL_PARAMS_2027.minWageGrossMonthly, 4950);
  assert.equal(PAYROLL_PARAMS_2027.minHourlyGross, 32.3);
  assert.equal(PAYROLL_PARAMS_2027.legalAct, "Dz.U. 2026 poz. 1213");
  assert.equal(PAYROLL_PARAMS_2027.provisionalCarriedFrom2026, true);

  assert.equal(getPayrollParamsForDate("2026-12-31").year, 2026);
  assert.equal(getPayrollParamsForDate("2027-01-01").year, 2027);
  assert.equal(getPayrollParamsByYear(2026).minWageGrossMonthly, 4806);
  assert.equal(getPayrollParamsByYear(2027).minWageGrossMonthly, 4950);
});

// ---------------------------------------------------------------------------
// 5. Polish formatters & synthetic demo data
// ---------------------------------------------------------------------------

test("formatters: produce normalized Polish currency, percent, hours, units, and dates", () => {
  assert.equal(formatCurrency("PLN", 8500), "8 500,00 zł");
  assert.equal(formatCurrency("EUR", 1234.5), "1 234,50 €");
  assert.equal(formatCurrency("USD", 99), "99,00 $");
  assert.equal(formatCurrency("GBP", 42.1), "42,10 £");
  assert.equal(formatPercent(23.5), "23,5%");
  assert.equal(formatHours(160), "160 godz.");
  assert.equal(formatUnit(42.5, "m²"), "42,5 m²");
  assert.equal(formatDatePl("2027-01-05"), "05.01.2027");
});

test("demoData: uses RFC 2606 .invalid emails and invalid synthetic PESEL", () => {
  assert.ok(DEMO_PERSON_SELLER.email.endsWith(".invalid"));
  assert.ok(DEMO_PERSON_BUYER.email.endsWith(".invalid"));
  assert.ok(DEMO_COMPANY.email.endsWith(".invalid"));
  assert.equal(validatePesel(DEMO_PERSON_SELLER.peselSyntheticInvalid).valid, false);
  assert.equal(validatePesel(DEMO_PERSON_BUYER.peselSyntheticInvalid).valid, false);
});

// ---------------------------------------------------------------------------
// 6. SVG logo sanitizer
// ---------------------------------------------------------------------------

test("svgSanitizer: strips scripts, event handlers, foreignObject, external images, preserves clean SVG", () => {
  const dirty = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" viewBox="0 0 10 10"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><image href="https://evil.invalid/pixel.png"/><circle cx="5" cy="5" r="4" fill="#E98636"/></svg>`;
  const res = sanitizeSvgMarkup(dirty);
  assert.equal(res.ok, true);
  assert.ok(res.sanitizedSvg && !res.sanitizedSvg.includes("script"));
  assert.ok(res.sanitizedSvg && !res.sanitizedSvg.includes("onload"));
  assert.ok(res.sanitizedSvg && !res.sanitizedSvg.includes("foreignObject"));
  assert.ok(res.sanitizedSvg && !res.sanitizedSvg.includes("evil.invalid"));
  assert.ok(res.sanitizedSvg && res.sanitizedSvg.includes("<circle"));
  assert.ok(res.dataUrl?.startsWith("data:image/svg+xml;charset=utf-8,"));

  const base64Clean = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>').toString("base64")}`;
  assert.equal(sanitizeSvgDataUrl(base64Clean).ok, true);
  assert.equal(sanitizeSvgDataUrl("data:text/html,<script>alert(1)</script>").ok, false);
});

// ---------------------------------------------------------------------------
// 7. Command Palette & Recent Tools
// ---------------------------------------------------------------------------

test("commandPalette & recentTools: diacritic-insensitive Polish search, grouping, and safe recent list", () => {
  assert.equal(normalizeSearchText("Płytki Łódź Żółć Źdźbło"), "plytki lodz zolc zdzblo");

  const entries: CommandEntry[] = [
    {
      id: "tiles",
      group: "calculator",
      titlePl: "Kalkulator Płytek 3D",
      titleEn: "3D Tile Calculator",
      subPl: "Podłoga i ściana",
      subEn: "Floor & wall",
      href: "/kalkulator-plytek",
      keywords: "płytki glazura gres fugi m2",
    },
    {
      id: "invoice",
      group: "generator",
      titlePl: "Generator Faktur VAT",
      titleEn: "VAT Invoice Generator",
      subPl: "Faktura A4 PDF",
      subEn: "A4 Invoice PDF",
      href: "/generator-faktur",
      keywords: "ksef rachunek proforma",
    },
  ];

  assert.equal(filterCommandEntries(entries, "plytki")[0]?.id, "tiles");
  assert.equal(filterCommandEntries(entries, "ksef")[0]?.id, "invoice");
  assert.ok(scoreCommandEntry(entries[0], "kalkulator plytek 3d") > scoreCommandEntry(entries[0], "gres"));

  const grouped = groupCommandEntries(entries);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].group, "calculator");
  assert.equal(grouped[1].group, "generator");

  // Recent tools dedupe, cap, and reject non-relative URLs
  let list = addRecentTool([], {
    id: "bad",
    href: "javascript:alert(1)",
    titlePl: "Bad",
    titleEn: "Bad",
    category: "calculator",
  });
  assert.equal(list.length, 0);

  for (let i = 0; i < MAX_RECENT_TOOLS + 3; i++) {
    list = addRecentTool(
      list,
      {
        id: `t-${i}`,
        href: `/tool-${i}`,
        titlePl: `Narzędzie ${i}`,
        titleEn: `Tool ${i}`,
        category: "calculator",
      },
      1000 + i
    );
  }
  assert.equal(list.length, MAX_RECENT_TOOLS);
  assert.equal(list[0].id, `t-${MAX_RECENT_TOOLS + 2}`);

  const parsed = parseRecentTools(JSON.stringify([...list, { id: "evil", href: "https://evil.invalid", titlePl: "X", titleEn: "X", category: "blog", visitedAt: 1 }]));
  assert.equal(parsed.length, MAX_RECENT_TOOLS);
  assert.ok(parsed.every((it) => it.href.startsWith("/")));
});
