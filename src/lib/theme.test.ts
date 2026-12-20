import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTheme, resolveInitialTheme } from "./theme";

test("normalizeTheme defaults invalid values safely to light", () => {
  assert.equal(normalizeTheme("dark"), "dark");
  assert.equal(normalizeTheme("light"), "light");
  assert.equal(normalizeTheme("system"), "light");
  assert.equal(normalizeTheme(null), "light");
  assert.equal(normalizeTheme(undefined), "light");
});

test("resolveInitialTheme honors explicit stored choice over system preference", () => {
  assert.equal(resolveInitialTheme("light", true), "light");
  assert.equal(resolveInitialTheme("dark", false), "dark");
  assert.equal(resolveInitialTheme(null, true), "dark");
  assert.equal(resolveInitialTheme(null, false), "light");
  assert.equal(resolveInitialTheme(undefined, false), "light");
});
