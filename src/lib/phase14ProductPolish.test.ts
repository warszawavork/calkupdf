import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function collectTsxFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) {
      results.push(full);
    }
  }
  return results;
}

test("Phase 14 CSS hygiene: globals.css has unified single ::selection, scrollbar, Studio focus-visible, and reduced-motion rules", () => {
  const css = readSrc("src/app/globals.css");

  const selectionMatches = css.match(/::selection\s*\{/g) ?? [];
  assert.equal(
    selectionMatches.length,
    1,
    `Expected exactly 1 ::selection rule in globals.css, found ${selectionMatches.length}`
  );

  const scrollbarMatches = css.match(/^::-webkit-scrollbar\s*\{/gm) ?? [];
  assert.equal(
    scrollbarMatches.length,
    1,
    `Expected exactly 1 root ::-webkit-scrollbar rule in globals.css, found ${scrollbarMatches.length}`
  );

  assert.match(css, /:focus-visible[\s\S]*?#A94D0E/i, "focus-visible should use accessible Amber Ink #A94D0E");
  assert.match(css, /accent-color:\s*#A94D0E/i, "Native inputs should use Studio accent-color #A94D0E");
  assert.match(css, /prefers-reduced-motion:\s*reduce/, "globals.css must support prefers-reduced-motion");
});

test("Phase 14 legacy pattern elimination: no obsidian-2k27, text-gradient-2k27, or card-3d classes remain in TSX components/routes", () => {
  const files = [
    ...collectTsxFiles(path.join(ROOT, "src/app")),
    ...collectTsxFiles(path.join(ROOT, "src/components")),
  ];

  const legacyRe = /\b(obsidian-2k27|text-gradient-2k27|card-3d)\b/;
  const offenders: string[] = [];

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    if (legacyRe.test(content)) {
      offenders.push(path.relative(ROOT, file));
    }
  }

  assert.deepEqual(offenders, [], `Legacy utility classes found in: ${offenders.join(", ")}`);
});

test("Phase 14 WCAG 2.2 AA & modal keyboard hygiene: all primary dialogs implement role=dialog and Escape handling", () => {
  const dialogFiles = [
    "src/components/ShortcutsHelpModal.tsx",
    "src/components/EmailCopyModal.tsx",
    "src/components/EncryptedBackupModal.tsx",
    "src/components/CatalogPickerModal.tsx",
    "src/components/StampCreatorModal.tsx",
    "src/components/WatermarkConstructorModal.tsx",
    "src/components/MobileA4PreviewSheet.tsx",
    "src/components/CookieConsentBar.tsx",
    "src/components/FoxHelperWidget.tsx",
  ];

  for (const rel of dialogFiles) {
    const src = readSrc(rel);
    assert.ok(src.includes('role="dialog"'), `${rel} must expose role="dialog"`);
    assert.ok(src.includes('"Escape"'), `${rel} must handle Escape key dismissal`);
  }

  const layout = readSrc("src/app/layout.tsx");
  assert.ok(layout.includes('href="#main-content"'), "layout.tsx must link skip-to-content to #main-content");
  assert.ok(layout.includes('id="main-content"'), "layout.tsx must expose #main-content landmark target");
  assert.ok(layout.includes("focus:bg-[#20252B]"), "Skip-to-content link must use Studio Graphite background");
});

test("Phase 14 StudioPrimitives contract: exposes danger variant, reduced-motion guard, and shared input/label tokens", () => {
  const prims = readSrc("src/components/ui/StudioPrimitives.tsx");
  assert.ok(prims.includes("danger:"), "StudioButton should support danger variant");
  assert.ok(prims.includes("motion-reduce:"), "StudioButton should guard hover translate under reduced motion");
  assert.ok(prims.includes("STUDIO_INPUT_CLS"), "StudioPrimitives should export STUDIO_INPUT_CLS");
  assert.ok(prims.includes("STUDIO_LABEL_CLS"), "StudioPrimitives should export STUDIO_LABEL_CLS");
  assert.ok(prims.includes("STUDIO_FIELD_ERROR_CLS"), "StudioPrimitives should export STUDIO_FIELD_ERROR_CLS");
});
