import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeEdgeHtmlCacheHeaders,
  resolveCanonicalRedirect,
  SAFE_HTML_CACHE_CONTROL,
} from "./workerResponseHeaders";

test("workerResponseHeaders rewrites stale long-lived Cache-Control on prerendered HTML & RSC", () => {
  const htmlRes = new Response("<!doctype html><html></html>", {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "s-maxage=31536000, stale-while-revalidate=2592000",
      etag: '"abc123"',
    },
  });

  const normalized = normalizeEdgeHtmlCacheHeaders("/asystenci-ai", htmlRes);
  assert.equal(normalized.headers.get("cache-control"), SAFE_HTML_CACHE_CONTROL);
  assert.equal(normalized.headers.get("cdn-cache-control"), "no-store");
  assert.equal(normalized.headers.get("etag"), '"abc123"');

  const rscRes = new Response("0:{}", {
    status: 200,
    headers: {
      "content-type": "text/x-component",
      "cache-control": "s-maxage=31536000, stale-while-revalidate=2592000",
    },
  });
  const normalizedRsc = normalizeEdgeHtmlCacheHeaders("/dokumenty", rscRes);
  assert.equal(normalizedRsc.headers.get("cache-control"), SAFE_HTML_CACHE_CONTROL);
});

test("workerResponseHeaders preserves immutable static assets, private/no-store HTML, and /api responses", () => {
  const chunkRes = new Response("console.log(1)", {
    status: 200,
    headers: {
      "content-type": "application/javascript",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
  const outChunk = normalizeEdgeHtmlCacheHeaders("/_next/static/chunks/main.js", chunkRes);
  assert.equal(outChunk, chunkRes);
  assert.equal(outChunk.headers.get("cache-control"), "public, max-age=31536000, immutable");

  const apiRes = new Response("<html></html>", {
    status: 200,
    headers: {
      "content-type": "text/html",
      "cache-control": "no-store",
    },
  });
  const outApi = normalizeEdgeHtmlCacheHeaders("/api/ai-quota", apiRes);
  assert.equal(outApi, apiRes);

  const privateHtml = new Response("<html></html>", {
    status: 200,
    headers: {
      "content-type": "text/html",
      "cache-control": "private, no-store",
    },
  });
  const outPrivate = normalizeEdgeHtmlCacheHeaders("/admin", privateHtml);
  assert.equal(outPrivate, privateHtml);
});

test("resolveCanonicalRedirect enforces https://calcupdf.com apex and strips trailing slashes with 301", () => {
  assert.equal(
    resolveCanonicalRedirect("https://www.calcupdf.com/generator-ofert?x=1"),
    "https://calcupdf.com/generator-ofert?x=1"
  );
  assert.equal(
    resolveCanonicalRedirect("http://calcupdf.com/kalkulator-plytek/"),
    "https://calcupdf.com/kalkulator-plytek"
  );
  assert.equal(
    resolveCanonicalRedirect("https://calcupdf.com/blog/"),
    "https://calcupdf.com/blog"
  );
  assert.equal(resolveCanonicalRedirect("https://calcupdf.com/"), null);
  assert.equal(resolveCanonicalRedirect("https://calcupdf.com/generator-ofert"), null);
  assert.equal(resolveCanonicalRedirect("http://localhost:3000/generator-ofert/"), null);
});
