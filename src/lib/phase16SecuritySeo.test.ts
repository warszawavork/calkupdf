import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import nextConfig from "../../next.config";

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function walkProdFiles(dir: string): string[] {
  return walkFiles(dir).filter(
    (f) => /\.(ts|tsx|js|mjs)$/.test(f) && !/\.test\./.test(f)
  );
}

describe("Phase 16 / 16.1 Pre-Release Security, Indexing, Assets & Typography Gate", () => {
  it("Public directory contains zero aistudio paste artifacts and only allowlisted public web assets", () => {
    const root = process.cwd();
    const publicDir = path.join(root, "public");
    assert.equal(
      fs.existsSync(path.join(publicDir, "assets", "aistudio")),
      false,
      "public/assets/aistudio must not exist (workspace pastes must stay outside public/)"
    );

    const allowedPublicFiles = new Set([
      "ads.txt",
      "favicon.ico",
      "icon-48.png",
      "icon-96.png",
      "icon-192.png",
      "icon-512.png",
      "icon.svg",
      "pdf.worker.min.mjs",
      "sw.js",
      "assets/fox-ai-avatar.webp",
      "assets/fox-favicon.png",
      "assets/fox-hero-exact.webp",
      "assets/fox-logo-3d.jpg",
      "assets/fox-logo-clickable.webp",
      "assets/fox-scenes/fox-scene-404.jpg",
      "assets/fox-scenes/fox-scene-ai-studio.jpg",
      "assets/fox-scenes/fox-scene-blog.jpg",
      "assets/fox-scenes/fox-scene-calculators.jpg",
      "assets/fox-scenes/fox-scene-company.jpg",
      "assets/fox-scenes/fox-scene-configurators.jpg",
      "assets/fox-scenes/fox-scene-desk-roof.png",
      "assets/fox-scenes/fox-scene-documents.jpg",
      "assets/fox-scenes/fox-scene-inbox.jpg",
      "assets/fox-scenes/fox-scene-phone.jpg",
      "assets/blog/budowa-remont.webp",
      "assets/blog/cmr-transport.webp",
      "assets/blog/finanse-zus.webp",
      "assets/blog/ksef-faktury.webp",
      "assets/blog/nieruchomosci-prawo.webp",
      "assets/blog/umowa-samochod.webp",
      "assets/blog/blog-hero-studio.webp",
      "assets/blog/blog-tiles-interior.webp",
      "assets/blog/blog-home-blueprint.webp",
      "assets/blog/blog-fleet-fuel.webp",
      "assets/blog/blog-b2b-finance.webp",
      "assets/blog/blog-contracts-legal.webp",
      "assets/blog/oferta-bez-vat.webp",
      "assets/blog/faktura-proforma.webp",
      "assets/blog/wezwanie-do-zaplaty.webp",
      "assets/blog/leasing-kredyt.webp",
      "assets/blog/umowa-zlecenie.webp",
      "assets/blog/najem-okazjonalny.webp",
      "assets/blog/reklamacja-towaru.webp",
      "assets/blog/faktura-korygujaca.webp",
      "assets/blog/faktura-zaliczkowa.webp",
      "assets/blog/zadatek-zaliczka.webp",
      "assets/blog/pelnomocnictwo-urzad.webp",
      "assets/blog/protokol-mieszkania.webp",
      "assets/blog/stawka-godzinowa-b2b.webp",
      "assets/blog/biala-lista-vat.webp",
      "assets/blog/kurs-nbp-waluty.webp",
      "assets/blog/koszt-transportu-ldm.webp",
      "assets/blog/umowa-uzyczenia.webp",
      "assets/blog/kosztorys-remontu.webp",
      "assets/blog/ile-farby-gruntu.webp",
      "assets/blog/rentownosc-jdg.webp",
      "assets/blog/oferta-handlowa-pdf.webp",
      "bln-agent-manifest.webmanifest",
    ]);

    const actual = walkFiles(publicDir)
      .map((f) => path.relative(publicDir, f).split(path.sep).join("/"))
      .sort();

    const unexpected = actual.filter((f) => !allowedPublicFiles.has(f));
    assert.deepEqual(
      unexpected,
      [],
      `Unexpected files in public/ directory: ${unexpected.join(", ")}`
    );
  });

  it("Production source files contain zero typographic long dashes (U+2014 em dash / U+2013 en dash)", () => {
    const root = process.cwd();
    const files = [
      ...walkProdFiles(path.join(root, "src")),
      ...walkProdFiles(path.join(root, "cloudflare-email-worker")),
    ];
    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      if (/[\u2014\u2013]/.test(content)) {
        const rel = path.relative(root, file);
        const count = (content.match(/[\u2014\u2013]/g) || []).length;
        violations.push(`${rel} (${count})`);
      }
    }
    assert.deepEqual(
      violations,
      [],
      `Found forbidden typographic long dashes in production files: ${violations.join(", ")}`
    );
  });

  it("Root layout does not leak homepage canonical/hreflang; homepage defines canonical & /ustawienia-firmy is noindex", () => {
    const root = process.cwd();
    const layoutSrc = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
    assert.equal(
      /\balternates\s*:/.test(layoutSrc),
      false,
      "src/app/layout.tsx must not define root alternates (would leak canonical/hreflang onto child and 404 routes)"
    );

    const homeSrc = fs.readFileSync(path.join(root, "src/app/page.tsx"), "utf8");
    assert.ok(homeSrc.includes('canonical: "/"'), "src/app/page.tsx must define canonical: '/'");
    assert.ok(homeSrc.includes('"x-default": "/en"'), "src/app/page.tsx must define x-default hreflang");

    const settingsSrc = fs.readFileSync(
      path.join(root, "src/app/ustawienia-firmy/page.tsx"),
      "utf8"
    );
    assert.ok(
      /index\s*:\s*false/.test(settingsSrc) && /follow\s*:\s*false/.test(settingsSrc),
      "src/app/ustawienia-firmy/page.tsx must declare robots: { index: false, follow: false }"
    );
    assert.equal(
      /\balternates\s*:/.test(settingsSrc),
      false,
      "src/app/ustawienia-firmy/page.tsx should not declare canonical/hreflang while noindex"
    );
  });

  it("Every public indexable page.tsx defines canonical and only /admin, /konfiguratory, and /ustawienia-firmy set noindex", () => {
    const appDir = path.join(process.cwd(), "src/app");
    const pageFiles = walkProdFiles(appDir).filter((f) => f.endsWith(`${path.sep}page.tsx`));
    const noindexRoutes: string[] = [];
    const missingCanonical: string[] = [];

    for (const file of pageFiles) {
      const src = fs.readFileSync(file, "utf8");
      const rel = path.relative(appDir, file).split(path.sep).join("/");
      const isNoindex = /index\s*:\s*false/.test(src);
      if (isNoindex) {
        noindexRoutes.push(rel);
      } else if (!/canonical\s*:/.test(src)) {
        missingCanonical.push(rel);
      }
    }

    assert.deepEqual(
      missingCanonical,
      [],
      `Indexable pages missing canonical: ${missingCanonical.join(", ")}`
    );
    assert.deepEqual(
      noindexRoutes.sort(),
      [
        "a/[publicId]/page.tsx",
        "admin/page.tsx",
        "asystenci-ai/page.tsx",
        "asystenci-ai/sprawy/page.tsx",
        "bln-agent/page.tsx",
        "konfiguratory/page.tsx",
        "ustawienia-firmy/page.tsx",
      ],
      "Only /a/[publicId], /admin, /asystenci-ai, /asystenci-ai/sprawy, /bln-agent, /konfiguratory, and /ustawienia-firmy should declare noindex"
    );
  });

  it("Sitemap has 75 unique public indexable URLs with x-default on all bilingual pairs and zero private/settings routes", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    assert.equal(new Set(urls).size, urls.length, "Sitemap must not contain duplicate URLs");
    assert.equal(urls.length, 75, "Expected 75 public indexable URLs in sitemap");

    for (const url of urls) {
      assert.ok(url.startsWith("https://calcupdf.com"), `Sitemap URL must use canonical origin: ${url}`);
      const pathname = new URL(url).pathname;
      assert.equal(pathname.startsWith("/admin"), false);
      assert.equal(pathname.startsWith("/asystenci-ai"), false);
      assert.equal(pathname.startsWith("/konfiguratory"), false);
      assert.equal(pathname.startsWith("/ustawienia-firmy"), false);
      assert.equal(pathname.startsWith("/api"), false);
    }

    const bilingualPaths = [
      "/",
      "/en",
      "/polityka-prywatnosci",
      "/en/privacy",
      "/regulamin",
      "/en/terms",
      "/kontakt",
      "/en/contact",
    ];
    for (const p of bilingualPaths) {
      const entry = entries.find((e) => new URL(e.url).pathname === p);
      assert.ok(entry, `Missing bilingual entry ${p}`);
      const langs = entry.alternates?.languages as Record<string, string> | undefined;
      assert.ok(langs?.pl && langs?.en && langs?.["x-default"], `Missing pl/en/x-default on ${p}`);
    }
  });

  it("robots.txt blocks /api/ while allowing crawlers to observe noindex on /admin, /konfiguratory, and /ustawienia-firmy", () => {
    const rb = robots();
    const rule = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    const disallow = Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow];
    assert.ok(disallow.includes("/api/"));
    assert.equal(disallow.includes("/admin"), false);
    assert.equal(disallow.includes("/asystenci-ai"), false);
    assert.equal(disallow.includes("/konfiguratory"), false);
    assert.equal(disallow.includes("/ustawienia-firmy"), false);
    assert.equal(rb.sitemap, "https://calcupdf.com/sitemap.xml");
  });

  it("next.config.ts sets security headers and X-Robots-Tag: noindex, nofollow for /api, /admin, /konfiguratory, and /ustawienia-firmy", async () => {
    assert.equal(nextConfig.poweredByHeader, false);
    assert.ok(typeof nextConfig.headers === "function");
    const headerRules = await nextConfig.headers();

    const globalRule = headerRules.find((r) => r.source === "/(.*)");
    assert.ok(globalRule, "Missing global header rule");
    const globalKeys = new Set(globalRule.headers.map((h) => h.key));
    for (const required of [
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Strict-Transport-Security",
      "Permissions-Policy",
      "Content-Security-Policy",
      "Cross-Origin-Opener-Policy",
    ]) {
      assert.ok(globalKeys.has(required), `Missing security header: ${required}`);
    }

    for (const noindexSource of [
      "/api/(.*)",
      "/admin",
      "/asystenci-ai",
      "/konfiguratory",
      "/ustawienia-firmy",
    ]) {
      const rule = headerRules.find((r) => r.source === noindexSource);
      assert.ok(rule, `Missing X-Robots-Tag header rule for ${noindexSource}`);
      const xRobots = rule.headers.find((h) => h.key === "X-Robots-Tag");
      assert.equal(xRobots?.value, "noindex, nofollow");
    }
  });

  it("adminTestAiKeyHandler uses stream-bounded JSON parsing for chunked DoS protection", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/lib/adminTestAiKeyHandler.ts"),
      "utf8"
    );
    assert.ok(
      src.includes("readStreamBoundedJson"),
      "adminTestAiKeyHandler.ts must use readStreamBoundedJson"
    );
    assert.equal(
      /\breadBoundedJson\b/.test(src),
      false,
      "adminTestAiKeyHandler.ts should not use unbounded readBoundedJson"
    );
  });

  it("PL and EN privacy policies disclose optional Telegram contact notification subprocessor", () => {
    const plSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/polityka-prywatnosci/page.tsx"),
      "utf8"
    );
    const enSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/en/privacy/page.tsx"),
      "utf8"
    );
    assert.ok(plSrc.includes("Telegram (opcjonalnie)"), "PL privacy policy must disclose optional Telegram");
    assert.ok(enSrc.includes("Telegram (optional)"), "EN privacy policy must disclose optional Telegram");
  });

  it("firestore.rules preserves fail-closed Tally placeholder guard and default deny", () => {
    const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
    assert.ok(
      rules.includes('tallyWebhookUid() != "REPLACE_WITH_TALLY_WEBHOOK_UID"'),
      "firestore.rules must explicitly fail closed while placeholder UID is present"
    );
    assert.ok(
      rules.includes("allow read, write: if false;"),
      "firestore.rules must end with default deny-all rule"
    );
  });
});
