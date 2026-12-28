import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const CANONICAL_FOX_ASSETS: ReadonlyArray<{
  relPath: string;
  sha256: string;
}> = [
  {
    relPath: "public/assets/fox-favicon.png",
    sha256: "360a56fc066007d7723748104486d04c6cdb089819aa3fe981b8670a6baf9247",
  },
  {
    relPath: "public/assets/fox-hero-exact.webp",
    sha256: "b1f5237c2112cfed365f88327ba6e8831c5ac630bb8434abe1c59e584ed4b5b7",
  },
  {
    relPath: "public/assets/fox-logo-3d.jpg",
    sha256: "42552cc1b8a6126e24c0bc93ee547f7737180c5c50fca59b738f5ff8d9220e87",
  },
  {
    relPath: "public/assets/fox-logo-clickable.webp",
    sha256: "f441512e1894713d1e105ffae65325ba372f2a680aa7003b941c787e2ba6a3b8",
  },
];

const FOX_COMPONENTS = [
  "src/components/FoxLogo.tsx",
  "src/components/FoxMascot.tsx",
  "src/components/LivingFoxStage.tsx",
  "src/components/FoxHelperWidget.tsx",
] as const;

test("Original CalcuPDF Fox assets remain byte-for-byte identical", () => {
  for (const asset of CANONICAL_FOX_ASSETS) {
    const abs = path.join(ROOT, asset.relPath);
    assert.ok(fs.existsSync(abs), `Missing original fox asset: ${asset.relPath}`);
    const bytes = fs.readFileSync(abs);
    const actualHash = crypto.createHash("sha256").update(bytes).digest("hex");
    assert.equal(
      actualHash,
      asset.sha256,
      `Original fox asset ${asset.relPath} was modified (expected ${asset.sha256}, got ${actualHash})`
    );
  }
});

test("All fox components reuse canonical assets with zero recolor/stylization filters", () => {
  const forbiddenFilters = [
    /hue-rotate/i,
    /saturate\(/i,
    /sepia\(/i,
    /invert\(/i,
    /grayscale\(/i,
    /brightness\(/i,
    /contrast\(/i,
  ];

  const allowedSrcs = new Set([
    "/assets/fox-logo-clickable.webp",
    "/assets/fox-ai-avatar.webp",
    "/assets/fox-hero-exact.webp",
    "/assets/fox-scenes/fox-scene-documents.jpg",
    "/assets/fox-scenes/fox-scene-calculators.jpg",
    "/assets/fox-scenes/fox-scene-phone.jpg",
    "/assets/fox-scenes/fox-scene-blog.jpg",
  ]);

  for (const rel of FOX_COMPONENTS) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const imgSrcMatches = [...src.matchAll(/src="(\/assets\/[^"]+)"/g)].map(
      (m) => m[1]
    );
    assert.ok(imgSrcMatches.length >= 1, `${rel} must render a canonical fox asset`);
    for (const imgSrc of imgSrcMatches) {
      assert.ok(
        allowedSrcs.has(imgSrc),
        `${rel} references non-canonical fox asset: ${imgSrc}`
      );
    }

    for (const filterRe of forbiddenFilters) {
      assert.ok(
        !filterRe.test(src),
        `${rel} applies forbidden visual filter matching ${filterRe}`
      );
    }

    const longDashes = src.match(/[\u2013\u2014]/g) ?? [];
    assert.equal(longDashes.length, 0, `${rel} contains forbidden long dash characters`);
  }
});

test("LivingFoxStage stays static and FoxHelperWidget uses safe whole-asset motion with reduced-motion guards", () => {
  const css = fs
    .readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8")
    .replace(/\r\n/g, "\n");
  const requiredClasses = [
    ".animate-fox-float",
    ".animate-fox-idle-sway",
    ".animate-fox-launcher-idle",
    ".animate-fox-click-hop",
    ".animate-fox-click-hop-alt",
    ".animate-fox-chat-enter",
    ".animate-fox-thinking-nod",
  ];

  const reducedBlockIdx = css.indexOf("@media (prefers-reduced-motion: reduce) {\n  .animate-fox-float");
  assert.ok(
    reducedBlockIdx > -1,
    "globals.css must include a prefers-reduced-motion block covering .animate-fox-float"
  );
  const reducedBlock = css.slice(reducedBlockIdx, reducedBlockIdx + 1200);
  for (const cls of requiredClasses) {
    assert.ok(
      reducedBlock.includes(cls),
      `prefers-reduced-motion block must disable ${cls}`
    );
  }

  const stage = fs.readFileSync(path.join(ROOT, "src/components/LivingFoxStage.tsx"), "utf8");
  assert.ok(stage.includes('src="/assets/fox-hero-exact.webp"'));
  assert.equal(stage.includes("animate-fox-idle-sway"), false);
  assert.equal(stage.includes("animate-fox-click-hop"), false);

  const helper = fs.readFileSync(path.join(ROOT, "src/components/FoxHelperWidget.tsx"), "utf8");
  assert.ok(helper.includes('src="/assets/fox-ai-avatar.webp"'));
  assert.ok(helper.includes("animate-fox-chat-enter"));
  assert.ok(helper.includes("animate-fox-launcher-idle"));
  assert.ok(helper.includes("animate-fox-thinking-nod"));
  assert.ok(helper.includes("motion-reduce:animate-none"));
});
