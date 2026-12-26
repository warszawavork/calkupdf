import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TOOL_PREFERENCES,
  getSuggestedToolIds,
  parseToolPreferences,
  recordToolUsageInState,
  toggleFavoriteToolInState,
} from "./toolPreferences";

describe("toolPreferences (Local-First Favorites & Personalization)", () => {
  it("parses null or corrupt JSON safely to defaults", () => {
    assert.deepEqual(parseToolPreferences(null), DEFAULT_TOOL_PREFERENCES);
    assert.deepEqual(parseToolPreferences("{invalid-json"), DEFAULT_TOOL_PREFERENCES);
  });

  it("toggles valid favorite tools and rejects unknown tool ids", () => {
    const s1 = toggleFavoriteToolInState(DEFAULT_TOOL_PREFERENCES, "gen-offers");
    assert.deepEqual(s1.favoriteToolIds, ["gen-offers"]);

    const s2 = toggleFavoriteToolInState(s1, "calc-margin");
    assert.deepEqual(s2.favoriteToolIds, ["calc-margin", "gen-offers"]);

    const s3 = toggleFavoriteToolInState(s2, "nonexistent-tool");
    assert.deepEqual(s3.favoriteToolIds, ["calc-margin", "gen-offers"]);

    const s4 = toggleFavoriteToolInState(s3, "gen-offers");
    assert.deepEqual(s4.favoriteToolIds, ["calc-margin"]);
  });

  it("ranks frequently used tools when personalization is enabled and hides suggestions when disabled", () => {
    let state = { ...DEFAULT_TOOL_PREFERENCES, usageCounts: {} };
    state = recordToolUsageInState(state, "calc-margin");
    state = recordToolUsageInState(state, "calc-margin");
    state = recordToolUsageInState(state, "calc-margin");
    state = recordToolUsageInState(state, "gen-invoices");
    state = recordToolUsageInState(state, "gen-cmr");
    state = recordToolUsageInState(state, "gen-cmr");

    assert.deepEqual(getSuggestedToolIds(state, 3), [
      "calc-margin",
      "gen-cmr",
      "gen-invoices",
    ]);

    // Starring calc-margin excludes it from separate suggestions (already shown first)
    const starred = toggleFavoriteToolInState(state, "calc-margin");
    assert.deepEqual(getSuggestedToolIds(starred, 3), ["gen-cmr", "gen-invoices"]);

    // Turning off personalization immediately returns empty suggestions
    const disabled = { ...starred, personalizationEnabled: false };
    assert.deepEqual(getSuggestedToolIds(disabled, 3), []);
  });
});
