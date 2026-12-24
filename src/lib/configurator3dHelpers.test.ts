import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyOrbitDrag,
  applyOrbitKey,
  applyOrbitZoom,
  CAMERA_PRESETS,
  clampOrbitCameraState,
  getConfiguratorDimensionSummary,
  ORBIT_BOUNDS,
  stepOrbitDamp,
} from "./configurator3dHelpers";
import {
  DEFAULT_KITCHEN_CONFIG,
  DEFAULT_SOLAR_CONFIG,
  DEFAULT_TURNKEY_CONFIG,
  DEFAULT_WINDOWS_CONFIG,
} from "./configuratorMath";

describe("configurator3dHelpers", () => {
  it("clamps pitch, distance, and handles NaN values safely", () => {
    const clamped = clampOrbitCameraState({
      yaw: Number.NaN,
      pitch: 10,
      distance: 0.5,
    });
    assert.equal(clamped.yaw, CAMERA_PRESETS.iso.yaw);
    assert.equal(clamped.pitch, ORBIT_BOUNDS.maxPitch);
    assert.equal(clamped.distance, ORBIT_BOUNDS.minDistance);
  });

  it("updates orbit state deterministically on drag, wheel zoom, and keyboard controls", () => {
    const dragged = applyOrbitDrag(CAMERA_PRESETS.iso, 50, -30);
    assert.ok(dragged.yaw < CAMERA_PRESETS.iso.yaw);
    assert.ok(dragged.pitch < CAMERA_PRESETS.iso.pitch);

    const zoomedIn = applyOrbitZoom(CAMERA_PRESETS.iso, -200);
    assert.ok(zoomedIn.distance < CAMERA_PRESETS.iso.distance);

    const reset = applyOrbitKey({ yaw: 2.1, pitch: 1.0, distance: 9.0 }, "r");
    assert.equal(reset.handled, true);
    assert.equal(reset.preset, "iso");
    assert.deepEqual(reset.next, CAMERA_PRESETS.iso);
  });

  it("snaps immediately when instant=true and damps smoothly when instant=false", () => {
    const instantRes = stepOrbitDamp(CAMERA_PRESETS.iso, CAMERA_PRESETS.top, 0.016, true);
    assert.equal(instantRes.settled, true);
    assert.deepEqual(instantRes.next, CAMERA_PRESETS.top);

    const smoothRes = stepOrbitDamp(CAMERA_PRESETS.iso, CAMERA_PRESETS.top, 0.016, false);
    assert.equal(smoothRes.settled, false);
    assert.ok(smoothRes.next.pitch > CAMERA_PRESETS.iso.pitch);
    assert.ok(smoothRes.next.pitch < CAMERA_PRESETS.top.pitch);
  });

  it("generates accurate dimension summaries for each 3D configurator tab", () => {
    const kitchenChips = getConfiguratorDimensionSummary(
      "kitchen",
      DEFAULT_KITCHEN_CONFIG,
      DEFAULT_WINDOWS_CONFIG,
      DEFAULT_SOLAR_CONFIG,
      DEFAULT_TURNKEY_CONFIG,
      "pl"
    );
    assert.ok(kitchenChips.some((c) => c.includes("4.4 mb")));
    assert.ok(kitchenChips.some((c) => c.includes("Wyspa")));
  });
});
