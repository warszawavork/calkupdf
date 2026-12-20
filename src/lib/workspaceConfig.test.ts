import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createWorkspaceFolder,
  DEFAULT_WORKSPACE_CONFIG,
  deleteTrashedItemPermanently,
  emptyWorkspaceTrash,
  isExternalHref,
  moveFolderToTrash,
  moveItemByDelta,
  moveItemToFolder,
  parseWorkspaceConfig,
  pushItemToTrash,
  renameWorkspaceItem,
  restoreTrashedItemFromConfig,
  sanitizeWorkspaceHref,
  togglePinnedTool,
} from "./workspaceConfig";

describe("workspaceConfig", () => {
  it("sanitizes safe internal and https URLs and rejects unsafe schemes", () => {
    assert.equal(sanitizeWorkspaceHref("/generator-ofert"), "/generator-ofert");
    assert.equal(sanitizeWorkspaceHref(" https://example.com/app "), "https://example.com/app");
    assert.equal(sanitizeWorkspaceHref("http://localhost:3000/test"), "http://localhost:3000/test");
    assert.equal(sanitizeWorkspaceHref("javascript:alert(1)"), null);
    assert.equal(sanitizeWorkspaceHref("data:text/html,hi"), null);
    assert.equal(sanitizeWorkspaceHref("//evil.example/path"), null);
    assert.equal(sanitizeWorkspaceHref("   "), null);
    assert.equal(isExternalHref("https://example.com"), true);
    assert.equal(isExternalHref("/generator-ofert"), false);
  });

  it("reorders items safely within bounds", () => {
    const start = ["offer", "invoice", "car"];
    assert.deepEqual(moveItemByDelta(start, 1, -1), ["invoice", "offer", "car"]);
    assert.deepEqual(moveItemByDelta(start, 0, -1), ["offer", "invoice", "car"]);
    assert.deepEqual(moveItemByDelta(start, 2, 1), ["offer", "invoice", "car"]);
    assert.deepEqual(moveItemByDelta(start, 0, 1), ["invoice", "offer", "car"]);
  });

  it("toggles valid catalog tools and ignores unknown IDs", () => {
    const pinned = ["offer", "invoice"];
    assert.deepEqual(togglePinnedTool(pinned, "cmr"), ["offer", "invoice", "cmr"]);
    assert.deepEqual(togglePinnedTool(pinned, "offer"), ["invoice"]);
    assert.deepEqual(togglePinnedTool(pinned, "nonexistent"), ["offer", "invoice"]);
  });

  it("creates folders, renames items, moves items into folders, and restores from Trash safely", () => {
    let cfg = createWorkspaceFolder(DEFAULT_WORKSPACE_CONFIG, "Klienci 2026", "amber", "folder-clients");
    assert.equal(cfg.folders.length, 1);
    assert.equal(cfg.folders[0].name, "Klienci 2026");

    cfg = renameWorkspaceItem(cfg, "offer-99", "Remont Kuchni Nowak");
    assert.equal(cfg.customNames["offer-99"], "Remont Kuchni Nowak");

    cfg = moveItemToFolder(cfg, "offer-99", "folder-clients");
    assert.equal(cfg.itemFolders["offer-99"], "folder-clients");

    // Moving folder to Trash safely releases contained items back to desktop root
    cfg = moveFolderToTrash(cfg, "folder-clients");
    assert.equal(cfg.folders.length, 0);
    assert.equal(cfg.itemFolders["offer-99"], undefined);
    assert.equal(cfg.trash.length, 1);
    assert.equal(cfg.trash[0].kind, "folder");

    // Restore folder from Trash
    const restored = restoreTrashedItemFromConfig(cfg, "folder-clients");
    cfg = restored.nextConfig;
    assert.equal(cfg.folders.length, 1);
    assert.equal(cfg.trash.length, 0);

    // Trash a custom shortcut and permanently empty Trash
    const customTile = {
      id: "custom-1",
      label: "Mój Link",
      sub: "CRM",
      href: "/generator-ofert",
      icon: "star" as const,
      accent: "amber" as const,
    };
    cfg = { ...cfg, customTiles: [customTile] };
    cfg = pushItemToTrash(cfg, {
      id: "custom-1",
      kind: "custom",
      title: "Mój Link",
      subtitle: "CRM",
      deletedAt: "2026-12-20T09:00:00.000Z",
      restorePayload: { customTile },
    });
    assert.equal(cfg.customTiles.length, 0);
    assert.equal(cfg.trash.length, 1);

    cfg = deleteTrashedItemPermanently(cfg, "nonexistent");
    assert.equal(cfg.trash.length, 1);

    cfg = emptyWorkspaceTrash(cfg);
    assert.equal(cfg.trash.length, 0);
  });

  it("normalizes corrupted JSON backup payloads cleanly", () => {
    const parsed = parseWorkspaceConfig({
      deskTitle: "Biuro Marka",
      layout: "compact",
      pinnedToolIds: ["offer", "offer", "invalid", "cmr"],
      customTiles: [
        { id: "c1", label: "Moja strona", sub: "Klienci", href: "https://firma.pl", accent: "blue", icon: "star" },
        { id: "c2", label: "Zły link", href: "javascript:alert(1)" },
      ],
      folders: [
        { id: "f1", name: "Faktury", color: "blue" },
        { id: "", name: "BadFolder" },
      ],
      customNames: { "offer-1": "Wycena dla Anny", bad: "   " },
      itemFolders: { "offer-1": "f1", "offer-2": "missing-folder" },
      trash: [
        { id: "t1", kind: "shortcut", title: "Stara oferta", subtitle: "OF/1" },
        { id: "t2", kind: "bogus", title: "Nieprawidłowy" },
      ],
      showNote: true,
      quickNote: "NIP: 123-456-78-90",
      showSavedShortcuts: false,
    });
    assert.equal(parsed.deskTitle, "Biuro Marka");
    assert.equal(parsed.layout, "compact");
    assert.deepEqual(parsed.pinnedToolIds, ["offer", "cmr"]);
    assert.equal(parsed.customTiles.length, 1);
    assert.equal(parsed.customTiles[0].href, "https://firma.pl/");
    assert.equal(parsed.folders.length, 1);
    assert.equal(parsed.customNames["offer-1"], "Wycena dla Anny");
    assert.equal(parsed.customNames.bad, undefined);
    assert.equal(parsed.itemFolders["offer-1"], "f1");
    assert.equal(parsed.itemFolders["offer-2"], undefined);
    assert.equal(parsed.trash.length, 1);
    assert.equal(parsed.showNote, true);
    assert.equal(parsed.showSavedShortcuts, false);
  });

  it("falls back to default config on invalid input", () => {
    const parsed = parseWorkspaceConfig(null);
    assert.deepEqual(parsed.pinnedToolIds, DEFAULT_WORKSPACE_CONFIG.pinnedToolIds);
    assert.equal(parsed.layout, "cards");
    assert.deepEqual(parsed.folders, []);
    assert.deepEqual(parsed.trash, []);
  });
});
