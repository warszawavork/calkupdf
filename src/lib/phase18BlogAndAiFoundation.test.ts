import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  BLOG_ARTICLES,
  BLOG_HERO_COVER,
  getBlogArticleCover,
} from "@/data/blogArticles";
import {
  AI_ASSISTANT_PREVIEW_PRESETS,
  AI_PROVIDER_CATALOG,
  buildPreviewSystemInstruction,
  computeQuotaUtilizationPercent,
} from "@/lib/aiAssistantsContracts";
import { handleAiAssistantsAccessGet } from "@/lib/aiAssistantsAccessHandler";

describe("Phase 18 - Premium Blog & AI Assistants Product Foundation", () => {
  it("All 24 blog articles are substantively enriched with worked examples, common mistakes, checklists, FAQ, and valid WebP covers on disk", () => {
    assert.equal(BLOG_ARTICLES.length, 24);
    const root = process.cwd();
    const seenSlugs = new Set<string>();
    const seenCovers = new Set<string>([BLOG_HERO_COVER.src]);

    // Verify hero cover exists on disk and is lightweight WebP
    const heroPath = path.join(root, "public", BLOG_HERO_COVER.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(heroPath), `Missing blog hero cover: ${heroPath}`);
    assert.ok(BLOG_HERO_COVER.src.endsWith(".webp"));
    assert.ok(fs.statSync(heroPath).size < 250 * 1024);

    for (const article of BLOG_ARTICLES) {
      assert.equal(seenSlugs.has(article.slug), false, `Duplicate slug: ${article.slug}`);
      seenSlugs.add(article.slug);

      assert.equal(article.updatedAt, "2026-12-24", `Expected updatedAt 2026-12-24 on ${article.slug}`);
      assert.ok(article.publishedAt.length === 10, `Invalid publishedAt on ${article.slug}`);
      assert.ok(article.workedExample && article.workedExample.steps.length >= 2, `Missing workedExample on ${article.slug}`);
      assert.ok(article.commonMistakes && article.commonMistakes.length >= 3, `Missing commonMistakes on ${article.slug}`);
      assert.ok(article.checklist && article.checklist.length >= 4, `Missing checklist on ${article.slug}`);
      assert.ok(article.whenToUseTool && article.whenToUseTool.length > 30, `Missing whenToUseTool on ${article.slug}`);
      assert.ok(article.faq && article.faq.length >= 2, `Missing FAQ on ${article.slug}`);

      const cover = getBlogArticleCover(article.slug, article.category);
      assert.ok(cover.src.endsWith(".webp"), `Cover must be optimized WebP on ${article.slug}`);
      assert.equal(seenCovers.has(cover.src), false, `Duplicate blog cover image ${cover.src} on ${article.slug}`);
      seenCovers.add(cover.src);
      assert.ok(cover.altPl.length >= 15, `Cover altPl too short on ${article.slug}`);
      const coverDiskPath = path.join(root, "public", cover.src.replace(/^\//, ""));
      assert.ok(fs.existsSync(coverDiskPath), `Cover missing on disk: ${coverDiskPath}`);
      assert.ok(
        fs.statSync(coverDiskPath).size < 250 * 1024,
        `Cover exceeds 250 KB budget: ${cover.src}`
      );
    }
  });

  it("Server-side /api/ai-assistants/access fails closed for guests (401), non-admins (403), and unconfigured server (503)", async () => {
    const req = new Request("https://calcupdf.com/api/ai-assistants/access");

    const res401 = await handleAiAssistantsAccessGet(req, {
      verifyAdmin: async () => ({
        ok: false,
        status: 401,
        code: "MISSING_TOKEN",
        error: "Brak nagłówka Authorization.",
      }),
    });
    assert.equal(res401.status, 401);
    assert.equal(res401.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.ok(res401.headers.get("Cache-Control")?.includes("no-store"));
    const body401 = await res401.json();
    assert.equal(body401.ok, false);
    assert.equal(body401.access, "locked");

    const res403 = await handleAiAssistantsAccessGet(req, {
      verifyAdmin: async () => ({
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        error: "Brak uprawnień administratora.",
      }),
    });
    assert.equal(res403.status, 403);
    const body403 = await res403.json();
    assert.equal(body403.ok, false);
    assert.equal(body403.access, "locked");

    const res503 = await handleAiAssistantsAccessGet(req, {
      verifyAdmin: async () => ({
        ok: false,
        status: 503,
        code: "ADMIN_CONFIG_MISSING",
        error: "Admin auth unconfigured.",
      }),
    });
    assert.equal(res503.status, 503);
    const body503 = await res503.json();
    assert.equal(body503.ok, false);
    assert.equal(body503.access, "unconfigured");
  });

  it("Server-side /api/ai-assistants/access unlocks admin preview (200) and never leaks secret key values", async () => {
    const req = new Request("https://calcupdf.com/api/ai-assistants/access");
    const fakeSecret = "AIzaSySUPER_SECRET_NEVER_LEAK_12345";

    const res200 = await handleAiAssistantsAccessGet(req, {
      verifyAdmin: async () => ({
        ok: true,
        admin: {
          uid: "uid-admin-test-1",
          email: "admin@example.com",
          emailVerified: true,
          matchedBy: "uid",
          issuer: "https://securetoken.google.com/calcupdf-test",
          audience: "calcupdf-test",
          issuedAt: 1700000000,
          expiresAt: 1700003600,
        },
      }),
      env: {
        GEMINI_API_KEY: fakeSecret,
        GROQ_API_KEY: "",
        OPENROUTER_API_KEY: "or-secret-value",
      },
    });

    assert.equal(res200.status, 200);
    assert.equal(res200.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const rawText = await res200.text();
    assert.equal(rawText.includes(fakeSecret), false, "Must never leak GEMINI_API_KEY");
    assert.equal(rawText.includes("or-secret-value"), false, "Must never leak OPENROUTER_API_KEY");

    const parsed = JSON.parse(rawText);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.access, "admin_preview");
    assert.equal(parsed.mode, "preview");
    assert.equal(parsed.uid, "uid-admin-test-1");
    assert.equal(parsed.matchedBy, "uid");
    assert.deepEqual(parsed.providersConfigured, {
      gemini: true,
      groq: false,
      openrouter: true,
      cloudflareAi: false,
    });
  });

  it("New Asystenci AI modules contain zero hardcoded private owner emails and both navbars link /asystenci-ai with Lock icon", () => {
    const root = process.cwd();
    for (const rel of [
      "src/lib/aiAssistantsAccessHandler.ts",
      "src/lib/aiAssistantsContracts.ts",
      "src/components/AiAssistantsPageClient.tsx",
      "src/components/AiAssistantWizardPreview.tsx",
    ]) {
      const content = fs.readFileSync(path.join(root, rel), "utf8");
      assert.equal(
        content.includes("@gmail.com"),
        false,
        `Hardcoded personal Gmail found in ${rel}`
      );
    }

    for (const navFile of ["src/components/SiteNavbar.tsx", "src/components/Navbar.tsx"]) {
      const navSrc = fs.readFileSync(path.join(root, navFile), "utf8");
      assert.ok(navSrc.includes('href="/asystenci-ai"'), `${navFile} must link to /asystenci-ai`);
      assert.ok(navSrc.includes("t.navAiAssistants"), `${navFile} must use t.navAiAssistants`);
      const cfgIdx = navSrc.indexOf("t.navConfigurators");
      const aiIdx = navSrc.indexOf("t.navAiAssistants");
      assert.ok(cfgIdx > 0 && aiIdx > cfgIdx, `${navFile} must place Asystenci AI right after Konfiguratory`);
    }
  });

  it("AI platform contracts compute honest quota utilization and deterministic preview instructions", () => {
    assert.equal(AI_PROVIDER_CATALOG.length, 4);
    assert.equal(AI_ASSISTANT_PREVIEW_PRESETS.length, 2);

    assert.equal(computeQuotaUtilizationPercent(25, 100), 25);
    assert.equal(computeQuotaUtilizationPercent(150, 100), 100);
    assert.equal(computeQuotaUtilizationPercent(10, null), null);
    assert.equal(computeQuotaUtilizationPercent(10, 0), null);
    assert.equal(computeQuotaUtilizationPercent(-5, 100), 0);

    const prompt = buildPreviewSystemInstruction(AI_ASSISTANT_PREVIEW_PRESETS[0].draft);
    assert.ok(prompt.includes("Doradca Salonu Premium"));
    assert.ok(prompt.includes("OGRANICZENIA BEZPIECZEŃSTWA:"));
    assert.ok(prompt.includes("ZACHOWANIE FALLBACK:"));
  });

  it("AI architecture documentation exists and contains zero typographic long dashes", () => {
    const docPath = path.join(process.cwd(), "docs/AI-ASSISTANTS-ARCHITECTURE.md");
    assert.ok(fs.existsSync(docPath), "Missing docs/AI-ASSISTANTS-ARCHITECTURE.md");
    const doc = fs.readFileSync(docPath, "utf8");
    assert.equal(/[\u2014\u2013]/.test(doc), false, "docs/AI-ASSISTANTS-ARCHITECTURE.md must use ASCII hyphens");
    assert.ok(doc.includes("free_${request.auth.uid}"));
    assert.ok(doc.includes("AiProviderAdapter"));
  });
});
