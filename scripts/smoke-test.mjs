/**
 * Lightweight smoke check for key CalcuPDF pages and API endpoints.
 * Usage: node scripts/smoke-test.mjs [baseUrl]
 */
const baseUrl = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const targets = [
  { path: "/", expectStatus: 200 },
  { path: "/en", expectStatus: 200 },
  { path: "/blog", expectStatus: 200 },
  { path: "/generator-faktur", expectStatus: 200 },
  { path: "/kalkulator-wynagrodzen", expectStatus: 200 },
  { path: "/kontakt", expectStatus: 200 },
  { path: "/rss.xml", expectStatus: 200 },
  { path: "/sitemap.xml", expectStatus: 200 },
  { path: "/api/health", expectStatus: 200 },
];

let failed = 0;
for (const t of targets) {
  const url = `${baseUrl}${t.path}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const ok = res.status === t.expectStatus;
    console.log(`${ok ? "PASS" : "FAIL"} ${res.status} ${t.path}`);
    if (!ok) failed++;
  } catch (err) {
    console.log(`FAIL ERR ${t.path}: ${err?.message || err}`);
    failed++;
  }
}

if (failed > 0) {
  console.error(`Smoke test failed: ${failed} endpoint(s).`);
  process.exit(1);
}
console.log(`Smoke test passed: ${targets.length}/${targets.length} routes.`);
