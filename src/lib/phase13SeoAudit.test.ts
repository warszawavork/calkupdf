import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  getLocalizedRouteSet,
  normalizePathname,
  resolveLangSwitchHref,
  validateContactFormInput,
} from "./localeRouting";
import { BLOG_ARTICLES, BLOG_CATEGORIES } from "@/data/blogArticles";
import { INVOICE_SUBTYPES } from "@/data/siteMap";
import { POLISH_DOC_TEMPLATES } from "@/data/polishDocuments";

test("localeRouting: resolveLangSwitchHref maps all bilingual route pairs bidirectionally", () => {
  assert.equal(resolveLangSwitchHref("/", "en"), "/en");
  assert.equal(resolveLangSwitchHref("/en", "pl"), "/");
  assert.equal(resolveLangSwitchHref("/en/", "pl"), "/");

  assert.equal(resolveLangSwitchHref("/kontakt", "en"), "/en/contact");
  assert.equal(resolveLangSwitchHref("/en/contact", "pl"), "/kontakt");

  assert.equal(resolveLangSwitchHref("/polityka-prywatnosci", "en"), "/en/privacy");
  assert.equal(resolveLangSwitchHref("/en/privacy", "pl"), "/polityka-prywatnosci");

  assert.equal(resolveLangSwitchHref("/regulamin", "en"), "/en/terms");
  assert.equal(resolveLangSwitchHref("/en/terms", "pl"), "/regulamin");

  // Same-language switches return null (no navigation needed)
  assert.equal(resolveLangSwitchHref("/en/contact", "en"), null);
  assert.equal(resolveLangSwitchHref("/kontakt", "pl"), null);

  // Single-URL routes reactively switch via localStorage without redirecting
  assert.equal(resolveLangSwitchHref("/blog", "en"), null);
  assert.equal(resolveLangSwitchHref("/blog/ksef-fa3-faktura-vat-obowiazkowe-pola-2026", "en"), null);
  assert.equal(resolveLangSwitchHref("/kalkulator-plytek", "en"), null);
  assert.equal(resolveLangSwitchHref("/dokumenty", "pl"), null);
});

test("localeRouting: normalizePathname and getLocalizedRouteSet", () => {
  assert.equal(normalizePathname("/kontakt/?foo=1#top"), "/kontakt");
  assert.equal(normalizePathname("/"), "/");

  const plRoutes = getLocalizedRouteSet("pl");
  assert.equal(plRoutes.home, "/");
  assert.equal(plRoutes.contact, "/kontakt");
  assert.equal(plRoutes.privacy, "/polityka-prywatnosci");
  assert.equal(plRoutes.terms, "/regulamin");
  assert.equal(plRoutes.deskAnchor, "/#moje-biurko");

  const enRoutes = getLocalizedRouteSet("en");
  assert.equal(enRoutes.home, "/en");
  assert.equal(enRoutes.contact, "/en/contact");
  assert.equal(enRoutes.privacy, "/en/privacy");
  assert.equal(enRoutes.terms, "/en/terms");
  assert.equal(enRoutes.deskAnchor, "/en#moje-biurko");
});

test("validateContactFormInput validates name, email, and message in PL and EN", () => {
  const valid = validateContactFormInput(
    {
      name: "Jan Kowalski",
      email: "jan@firma.pl",
      message: "Zgłaszam propozycję nowego szablonu do generatora dokumentów.",
    },
    "pl"
  );
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.fieldErrors, {});

  const invalidPl = validateContactFormInput(
    { name: "J", email: "niepoprawny", message: "za krótkie" },
    "pl"
  );
  assert.equal(invalidPl.isValid, false);
  assert.ok(invalidPl.fieldErrors.name?.includes("2 znaki"));
  assert.ok(invalidPl.fieldErrors.email?.includes("e-mail"));
  assert.ok(invalidPl.fieldErrors.message?.includes("15 znaków"));

  const invalidEn = validateContactFormInput(
    { name: "A", email: "bad@", message: "too short" },
    "en"
  );
  assert.equal(invalidEn.isValid, false);
  assert.ok(invalidEn.fieldErrors.name?.includes("2 characters"));
  assert.ok(invalidEn.fieldErrors.email?.includes("valid email"));
  assert.ok(invalidEn.fieldErrors.message?.includes("15 characters"));
});

test("BLOG_ARTICLES integrity: unique slugs, valid ISO dates, all categories populated, valid internal tool links", () => {
  const slugs = new Set<string>();
  const blogSlugs = new Set<string>(BLOG_ARTICLES.map((a) => a.slug));
  const docSlugs = new Set<string>(POLISH_DOC_TEMPLATES.map((d) => d.slug));
  const appRoot = path.resolve(process.cwd(), "src/app");

  const routeExists = (href: string): boolean => {
    const clean = href.split("?")[0]?.split("#")[0] || "/";
    if (clean.startsWith("/blog/")) {
      return blogSlugs.has(clean.replace("/blog/", ""));
    }
    if (clean.startsWith("/dokumenty/")) {
      return docSlugs.has(clean.replace("/dokumenty/", ""));
    }
    const pageFile =
      clean === "/"
        ? path.join(appRoot, "page.tsx")
        : path.join(appRoot, clean.replace(/^\//, ""), "page.tsx");
    return fs.existsSync(pageFile);
  };

  for (const cat of BLOG_CATEGORIES) {
    const count = BLOG_ARTICLES.filter((a) => a.category === cat.id).length;
    assert.ok(count > 0, `Category ${cat.id} should have at least 1 article`);
  }

  for (const article of BLOG_ARTICLES) {
    assert.ok(!slugs.has(article.slug), `Duplicate blog slug: ${article.slug}`);
    slugs.add(article.slug);

    assert.ok(article.titlePl.trim().length > 10);
    assert.ok(article.titleEn.trim().length > 10);
    assert.ok(article.excerptPl.trim().length > 20);
    assert.ok(article.excerptEn.trim().length > 20);
    assert.match(article.publishedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(article.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(article.publishedAt <= article.updatedAt, `updatedAt < publishedAt for ${article.slug}`);
    assert.ok(article.keyTakeaways.length > 0, `Missing keyTakeaways for ${article.slug}`);
    assert.ok(article.sections.length > 0, `Missing sections for ${article.slug}`);
    assert.ok(article.relatedTool.labelEn.trim().length > 3, `Missing relatedTool.labelEn for ${article.slug}`);
    assert.ok(article.relatedTool.descEn.trim().length > 10, `Missing relatedTool.descEn for ${article.slug}`);

    assert.ok(
      routeExists(article.relatedTool.href),
      `Broken relatedTool.href "${article.relatedTool.href}" on ${article.slug}`
    );
    if (article.secondaryTool) {
      assert.ok(
        routeExists(article.secondaryTool.href),
        `Broken secondaryTool.href "${article.secondaryTool.href}" on ${article.slug}`
      );
    }
  }
});

test("INVOICE_SUBTYPES all include non-empty English title and description", () => {
  for (const item of INVOICE_SUBTYPES) {
    assert.ok(item.enTitle.trim().length > 2, `Missing enTitle on ${item.id}`);
    assert.ok(item.enDescription.trim().length > 15, `Missing enDescription on ${item.id}`);
  }
});
