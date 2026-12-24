import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeRoomDiagramGeometry, RoomSurfaceInput } from "./roomVisualizerMath";

const DEFAULT_SURFACES: RoomSurfaceInput[] = [
  { id: "s1", name: "Ściana 1", widthM: 3.2, heightM: 2.6, deductM2: 1.6 },
  { id: "s2", name: "Ściana 2", widthM: 2.4, heightM: 2.6, deductM2: 0 },
  { id: "s3", name: "Ściana 3", widthM: 3.2, heightM: 2.6, deductM2: 0 },
  { id: "s4", name: "Ściana 4", widthM: 2.4, heightM: 2.6, deductM2: 0.8 },
  { id: "s5", name: "Podłoga", widthM: 3.2, heightM: 2.4, deductM2: 0 },
];

function polygonSpan(pts: Array<{ x: number; y: number }>) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

describe("roomVisualizerMath", () => {
  it("keeps all isometric polygons strictly inside the 400x265 SVG viewBox for standard rooms", () => {
    const geom = computeRoomDiagramGeometry(DEFAULT_SURFACES, 60, 60);
    assert.equal(geom.hasSurfaces, true);
    assert.equal(geom.isZeroArea, false);
    assert.ok(Math.abs(geom.totalNetM2 - 34.4) < 1e-6);

    const quads = [
      geom.floor.quad,
      geom.backLeftWall!.quad,
      geom.backRightWall!.quad,
      geom.frontLeftWall!.quad,
      geom.frontRightWall!.quad,
    ];
    for (const q of quads) {
      const box = polygonSpan(q.points);
      assert.ok(box.minX >= 30 && box.maxX <= 370, `X out of safe bounds: ${box.minX}..${box.maxX}`);
      assert.ok(box.minY >= 15 && box.maxY <= 240, `Y out of safe bounds: ${box.minY}..${box.maxY}`);
    }
    assert.ok(geom.backLeftWall?.cutout?.isDoorLike);
    assert.equal(geom.backRightWall?.cutout, null);
  });

  it("changes visual proportions when room dimensions change significantly", () => {
    const square = computeRoomDiagramGeometry(
      [{ id: "f", name: "Podłoga", widthM: 3.0, heightM: 3.0, deductM2: 0 }],
      60,
      60
    );
    const wide = computeRoomDiagramGeometry(
      [{ id: "f", name: "Podłoga", widthM: 9.0, heightM: 1.5, deductM2: 0 }],
      60,
      60
    );
    assert.ok(wide.topDownPlan.roomRect.width > wide.topDownPlan.roomRect.height * 2);
    assert.ok(
      Math.abs(square.topDownPlan.roomRect.width - square.topDownPlan.roomRect.height) < 1e-6
    );
  });

  it("adapts tile grid pattern aspect ratio for rectangular vs square tiles", () => {
    const squareTiles = computeRoomDiagramGeometry(DEFAULT_SURFACES, 60, 60);
    const plankTiles = computeRoomDiagramGeometry(DEFAULT_SURFACES, 30, 120);
    assert.equal(squareTiles.tilePatternWidthPx, squareTiles.tilePatternHeightPx);
    assert.ok(plankTiles.tilePatternHeightPx > plankTiles.tilePatternWidthPx * 2);
  });

  it("handles extreme, zero, negative, NaN inputs and >4 walls without throwing or overflowing", () => {
    const extreme = computeRoomDiagramGeometry(
      [
        { id: "w1", name: "Ściana 1", widthM: 25, heightM: 4.5, deductM2: 2 },
        { id: "w2", name: "Ściana 2", widthM: 0.4, heightM: 4.5, deductM2: 0 },
        { id: "w3", name: "Ściana 3", widthM: 25, heightM: 4.5, deductM2: 0 },
        { id: "w4", name: "Ściana 4", widthM: 0.4, heightM: 4.5, deductM2: 0 },
        { id: "w5", name: "Wnęka 5", widthM: 1.2, heightM: 2.5, deductM2: 0 },
        { id: "w6", name: "Słupek 6", widthM: 0.6, heightM: 2.5, deductM2: 0 },
        { id: "fl", name: "Podłoga", widthM: 25, heightM: 0.4, deductM2: 0 },
      ],
      NaN,
      -20
    );
    assert.equal(extreme.extraWalls.length, 2);
    assert.equal(extreme.extraWalls[0].surface.name, "Wnęka 5");
    const box = polygonSpan(extreme.floor.quad.points);
    assert.ok(box.minX >= 30 && box.maxX <= 370);
    assert.ok(box.minY >= 15 && box.maxY <= 240);

    const empty = computeRoomDiagramGeometry([], 60, 60);
    assert.equal(empty.hasSurfaces, false);
    assert.equal(empty.isZeroArea, true);
    assert.equal(empty.totalNetM2, 0);

    const zeroed = computeRoomDiagramGeometry(
      [{ id: "s1", name: "Ściana 1", widthM: -3, heightM: 2.6, deductM2: 5 }],
      60,
      60
    );
    assert.equal(zeroed.hasSurfaces, true);
    assert.equal(zeroed.isZeroArea, true);
    assert.equal(zeroed.totalNetM2, 0);
  });
});
