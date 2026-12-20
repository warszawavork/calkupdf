import test from "node:test";
import assert from "node:assert/strict";
import {
  computeDocsProximity,
  computeEyeGaze,
  computeHeadTransform,
  FOX_POSES,
  getFingerLiftOffset,
  getFoxBubblePayload,
  getFoxSpeechBubble,
  getFoxStatusLabel,
  getNextFoxPose,
} from "./foxHeroState";

test("getNextFoxPose cycles smoothly through every pose", () => {
  assert.equal(getNextFoxPose(null), "wave");
  assert.equal(getNextFoxPose("wave"), "glasses");
  assert.equal(getNextFoxPose("glasses"), "celebrate");
  assert.equal(getNextFoxPose("celebrate"), "think");
  assert.equal(getNextFoxPose("think"), "wave");
  assert.equal(FOX_POSES.length, 4);
});

test("computeDocsProximity detects far, approaching, and touching zones accurately", () => {
  const rect = { left: 100, top: 100, width: 600, height: 450 };
  // Stack center is at (100 + 462 = 562, 100 + 211.5 = 311.5)
  assert.equal(computeDocsProximity(562, 311, rect), "touching");
  // Approaching from laptop side toward the document stack
  assert.equal(computeDocsProximity(440, 310, rect), "approaching");
  // Far on the left side over the fox/chair
  assert.equal(computeDocsProximity(200, 260, rect), "far");
  // Completely outside stage
  assert.equal(computeDocsProximity(20, 20, rect), "far");
  // Degenerate zero-size rect is safely "far"
  assert.equal(computeDocsProximity(562, 311, { left: 0, top: 0, width: 0, height: 0 }), "far");
});

test("computeEyeGaze returns zero at exact anchor and clamps within sclera radius", () => {
  assert.deepEqual(computeEyeGaze(100, 100, 100, 100), { x: 0, y: 0 });

  const farRight = computeEyeGaze(9000, 100, 100, 100, 3.2, 2.4);
  assert.equal(farRight.x, 3.2);
  assert.equal(farRight.y, 0);

  const farDown = computeEyeGaze(100, 9000, 100, 100, 3.2, 2.4);
  assert.equal(farDown.x, 0);
  assert.equal(farDown.y, 2.4);

  const diag = computeEyeGaze(1000, 1000, 100, 100, 3.2, 2.4);
  assert.ok(diag.x > 0 && diag.x <= 3.2);
  assert.ok(diag.y > 0 && diag.y <= 2.4);
});

test("computeHeadTransform tilts playfully right when reaching or guarding documents", () => {
  const reach = computeHeadTransform(0, 0, "reaching");
  assert.ok(reach.x > 0);
  assert.ok(reach.rotateDeg > 0);

  const guard = computeHeadTransform(0, 0, "guarding");
  assert.ok(guard.x > reach.x);
  assert.ok(guard.rotateDeg > reach.rotateDeg);

  const cheer = computeHeadTransform(0, 0, "cta-cheer");
  assert.ok(cheer.x < 0);

  const typing = computeHeadTransform(0, 0, "typing");
  assert.deepEqual(typing, { x: 0, y: 0, rotateDeg: 0 });
});

test("getFoxSpeechBubble returns witty 'Po co Ci moje oferty i dokumenty? Stwórz swoje!' and escalates on repeat attempts", () => {
  const plReach = getFoxBubblePayload({
    mood: "reaching",
    pose: "wave",
    docsHover: false,
    docsProximity: "approaching",
    stealAttempts: 0,
    lang: "pl",
  });
  assert.equal(plReach?.text, "Po co Ci moje oferty i dokumenty? Stwórz swoje!");
  assert.equal(plReach?.ctaHref, "/generator-ofert");
  assert.equal(plReach?.tone, "guard");
  assert.equal(plReach?.badge, undefined);

  const plEscalated = getFoxBubblePayload({
    mood: "guarding",
    pose: "wave",
    docsHover: true,
    docsProximity: "touching",
    stealAttempts: 3,
    lang: "pl",
  });
  assert.ok(plEscalated?.badge?.includes("#3"));
  assert.notEqual(plEscalated?.text, plReach?.text);

  const enHover = getFoxSpeechBubble({
    mood: "typing",
    pose: "wave",
    docsHover: true,
    lang: "en",
  });
  assert.ok(enHover?.toLowerCase().includes("create your own"));

  const ctaCheer = getFoxBubblePayload({
    mood: "cta-cheer",
    pose: "wave",
    docsHover: false,
    ctaTarget: "offer",
    lang: "pl",
  });
  assert.equal(ctaCheer?.tone, "cheer");
  assert.ok(ctaCheer?.text.includes("ofertę A4"));

  const quiet = getFoxSpeechBubble({
    mood: "typing",
    pose: "wave",
    docsHover: false,
    lang: "pl",
  });
  assert.equal(quiet, null);
});

test("getFoxStatusLabel tracks every interactive mood", () => {
  assert.equal(
    getFoxStatusLabel({
      mood: "typing",
      pose: "wave",
      docsHover: false,
      lang: "pl",
    }),
    "Pisze na bieżąco w CalcuPDF"
  );
  assert.equal(
    getFoxStatusLabel({
      mood: "reaching",
      pose: "wave",
      docsHover: false,
      lang: "pl",
    }),
    "Sięga łapką po swoje dokumenty"
  );
  assert.equal(
    getFoxStatusLabel({
      mood: "looking",
      pose: "wave",
      docsHover: false,
      lang: "en",
    }),
    "Looking at you & listening"
  );
});

test("getFingerLiftOffset lifts fingers asymmetrically while typing and rests otherwise", () => {
  assert.equal(getFingerLiftOffset(0, 1.5, false), 0);

  const samples = Array.from({ length: 8 }, (_, i) =>
    getFingerLiftOffset(i, 2.1, true)
  );
  assert.ok(samples.some((v) => v < 0), "at least one finger should lift up");
  assert.ok(
    samples.every((v) => v <= 0 && v >= -4.8),
    "finger lift stays bounded"
  );
});
