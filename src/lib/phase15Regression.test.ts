import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { BLOG_ARTICLES } from "@/data/blogArticles";
import { POLISH_DOC_TEMPLATES } from "@/data/polishDocuments";
import { INVOICE_SUBTYPES } from "@/data/siteMap";
import { INVOICE_SUBTYPE_META } from "@/types/invoice";

describe("Phase 15 E2E & Accessibility Regression Suite", () => {
  it("GlobalSearchModal preserves and restores keyboard focus on Escape/dismiss", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/components/GlobalSearchModal.tsx"),
      "utf8"
    );
    assert.ok(
      src.includes("previousFocusRef"),
      "GlobalSearchModal should track previousFocusRef"
    );
    assert.ok(
      src.includes("target.isConnected") && src.includes("target.focus()"),
      "GlobalSearchModal should restore focus to connected trigger element on close"
    );
    assert.ok(
      src.includes("skipRestoreFocusRef.current = true"),
      "GlobalSearchModal should skip restoring focus when executing navigation/action entry"
    );
  });

  it("All 9 invoice subtypes have unique headings and metadata in INVOICE_SUBTYPE_META", () => {
    assert.equal(INVOICE_SUBTYPES.length, 9);
    const titles = new Set<string>();
    for (const item of INVOICE_SUBTYPES) {
      const meta = INVOICE_SUBTYPE_META[item.id as keyof typeof INVOICE_SUBTYPE_META];
      assert.ok(meta, `Missing INVOICE_SUBTYPE_META for ${item.id}`);
      assert.ok(meta.title.trim().length > 0, `Empty title for ${item.id}`);
      titles.add(meta.title);
    }
    assert.equal(titles.size, 9, "All 9 invoice subtypes must have distinct headings");
    assert.equal(
      INVOICE_SUBTYPE_META["margin-invoice"].title,
      "Faktura VAT Marża (art. 119 / 120)"
    );
  });

  it("Sitemap covers all blog articles & document templates and excludes protected routes", () => {
    const entries = sitemap();
    const paths = new Set(entries.map((e) => new URL(e.url).pathname));

    assert.equal(paths.has("/admin"), false, "Sitemap must exclude /admin");
    assert.equal(paths.has("/konfiguratory"), false, "Sitemap must exclude /konfiguratory");

    for (const article of BLOG_ARTICLES) {
      assert.ok(
        paths.has(`/blog/${article.slug}`),
        `Sitemap missing blog article /blog/${article.slug}`
      );
    }
    for (const doc of POLISH_DOC_TEMPLATES) {
      assert.ok(
        paths.has(`/dokumenty/${doc.slug}`),
        `Sitemap missing document template /dokumenty/${doc.slug}`
      );
    }
  });

  it("robots.ts disallows /api/ without blocking noindex pages /admin and /konfiguratory", () => {
    const rb = robots();
    const rule = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    const disallow = Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow];
    assert.ok(disallow.includes("/api/"));
    assert.equal(disallow.includes("/admin"), false);
    assert.equal(disallow.includes("/konfiguratory"), false);
  });
});
