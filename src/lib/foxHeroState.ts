import { Lang } from "./i18n";

export type FoxMood =
  | "typing"
  | "looking"
  | "clicked"
  | "reaching"
  | "guarding"
  | "cta-cheer";

export type FoxPose = "wave" | "glasses" | "celebrate" | "think";

export type DocsProximityZone = "far" | "approaching" | "touching";

export type FoxCtaTarget = "offer" | "docs" | null;

export const FOX_POSES: readonly FoxPose[] = [
  "wave",
  "glasses",
  "celebrate",
  "think",
];

export interface FoxGazeOffset {
  x: number;
  y: number;
}

export interface FoxHeadTransform {
  x: number;
  y: number;
  rotateDeg: number;
}

export interface FoxStageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FoxSpeechContext {
  mood: FoxMood;
  pose: FoxPose;
  docsHover: boolean;
  docsProximity?: DocsProximityZone;
  stealAttempts?: number;
  ctaTarget?: FoxCtaTarget;
  lang: Lang;
}

export interface FoxBubblePayload {
  text: string;
  badge?: string;
  ctaLabel?: string;
  ctaHref?: string;
  tone?: "default" | "guard" | "cheer";
}

/**
 * Cycles the fox through distinct expressive poses each time the user clicks him.
 */
export function getNextFoxPose(current: FoxPose | null): FoxPose {
  if (!current) return FOX_POSES[0];
  const idx = FOX_POSES.indexOf(current);
  if (idx === -1) return FOX_POSES[0];
  return FOX_POSES[(idx + 1) % FOX_POSES.length];
}

/**
 * Computes a 3-zone proximity radar relative to the A4 document stack on the right
 * side of the fox's desk:
 * - "touching": cursor is directly on/above the document stack
 * - "approaching": cursor is nearing the document side of the desk (triggers paw reach!)
 * - "far": cursor is away from the document stack
 */
export function computeDocsProximity(
  cursorX: number,
  cursorY: number,
  rect: FoxStageRect
): DocsProximityZone {
  if (rect.width <= 0 || rect.height <= 0) return "far";

  const stackCenterX = rect.left + rect.width * 0.77;
  const stackCenterY = rect.top + rect.height * 0.47;

  const rx = Math.max(rect.width * 0.125, 42);
  const ry = Math.max(rect.height * 0.125, 34);

  const normDist = Math.hypot(
    (cursorX - stackCenterX) / rx,
    (cursorY - stackCenterY) / ry
  );

  if (normDist <= 1.05) {
    return "touching";
  }

  const inRightDeskCorridor =
    cursorX >= rect.left + rect.width * 0.48 &&
    cursorX <= rect.left + rect.width * 1.08 &&
    cursorY >= rect.top + rect.height * 0.12 &&
    cursorY <= rect.top + rect.height * 0.86;

  if (inRightDeskCorridor && normDist <= 2.45) {
    return "approaching";
  }

  return "far";
}

/**
 * Computes a circularly clamped eye-pupil offset so the irises track the cursor
 * smoothly without ever escaping the sclera boundaries.
 */
export function computeEyeGaze(
  cursorX: number,
  cursorY: number,
  anchorX: number,
  anchorY: number,
  maxRadiusX = 3.2,
  maxRadiusY = 2.4,
  sensitivity = 220
): FoxGazeOffset {
  const dx = cursorX - anchorX;
  const dy = cursorY - anchorY;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { x: 0, y: 0 };

  const strength = Math.min(1, dist / sensitivity);
  const nx = dx / dist;
  const ny = dy / dist;

  return {
    x: Number((nx * maxRadiusX * strength).toFixed(3)),
    y: Number((ny * maxRadiusY * strength).toFixed(3)),
  };
}

/**
 * Converts normalized pointer position (-0.5..0.5) into subtle 2.5D head tilt and drift.
 */
export function computeHeadTransform(
  nx: number,
  ny: number,
  mood: FoxMood
): FoxHeadTransform {
  const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
  const cx = clamp(nx, 0.6);
  const cy = clamp(ny, 0.6);

  if (mood === "reaching") {
    return { x: 5.5, y: 1.5, rotateDeg: 5.5 };
  }
  if (mood === "guarding") {
    return { x: 7, y: 2, rotateDeg: 7.5 };
  }
  if (mood === "cta-cheer") {
    return { x: -4, y: -2, rotateDeg: -4.5 };
  }
  if (mood === "looking") {
    return {
      x: Number((cx * 6).toFixed(2)),
      y: Number((cy * 4).toFixed(2)),
      rotateDeg: Number((cx * 9).toFixed(2)),
    };
  }
  if (mood === "clicked") {
    return {
      x: Number((cx * 4).toFixed(2)),
      y: Number((-3 + cy * 3).toFixed(2)),
      rotateDeg: Number((-2 + cx * 6).toFixed(2)),
    };
  }
  return {
    x: Number((cx * 2.2).toFixed(2)),
    y: Number((cy * 1.4).toFixed(2)),
    rotateDeg: Number((cx * 2.5).toFixed(2)),
  };
}

const GUARD_LINES_PL = [
  "Po co Ci moje oferty i dokumenty? Stwórz swoje!",
  "Hej, łapki precz od mojego stosu A4! Kliknij i wygeneruj własne.",
  "Znowu zaglądasz w moje oferty? Twoje zrobisz w 3 minuty!",
  "To moje tajne wyceny! Stwórz własną ofertę albo fakturę poniżej.",
] as const;

const GUARD_LINES_EN = [
  "Why are you eyeing my quotes and documents? Create your own!",
  "Hey, paws off my A4 stack! Click below to generate your own.",
  "Still peeking at my quotes? Yours will be ready in 3 minutes!",
  "Those are my secret estimates! Build your own quote or invoice below.",
] as const;

/**
 * Returns rich editorial speech bubble data (copy + optional badge & quick CTA).
 */
export function getFoxBubblePayload({
  mood,
  pose,
  docsHover,
  docsProximity = "far",
  stealAttempts = 0,
  ctaTarget = null,
  lang,
}: FoxSpeechContext): FoxBubblePayload | null {
  const pl = lang === "pl";

  const isDocDefense =
    mood === "guarding" ||
    mood === "reaching" ||
    docsHover ||
    docsProximity === "approaching" ||
    docsProximity === "touching";

  if (isDocDefense) {
    const lines = pl ? GUARD_LINES_PL : GUARD_LINES_EN;
    const isApproachingOnly =
      (mood === "reaching" || docsProximity === "approaching") &&
      mood !== "guarding" &&
      !docsHover &&
      docsProximity !== "touching";

    const idx =
      isApproachingOnly || stealAttempts <= 1
        ? 0
        : (stealAttempts - 1) % lines.length;

    const badge =
      stealAttempts >= 3
        ? pl
          ? `Próba #${stealAttempts} · nadal moje!`
          : `Attempt #${stealAttempts} · still mine!`
        : undefined;

    return {
      text: lines[idx],
      badge,
      ctaLabel: pl ? "Stwórz swoje" : "Create yours",
      ctaHref: "/generator-ofert",
      tone: "guard",
    };
  }

  if (mood === "cta-cheer" || ctaTarget) {
    if (ctaTarget === "docs") {
      return {
        text: pl
          ? "Świetny ruch! 14 gotowych wzorów A4 czeka poniżej."
          : "Great choice! 14 ready A4 templates are waiting below.",
        tone: "cheer",
      };
    }
    return {
      text: pl
        ? "O, to lubię! Złożymy Twoją ofertę A4 w 3 minuty."
        : "Now we're talking! Let's build your A4 quote in 3 minutes.",
      tone: "cheer",
    };
  }

  if (mood === "looking") {
    return {
      text: pl
        ? "Dzień dobry! Spróbuj podejść do moich dokumentów obok — zobaczymy co będzie."
        : "Hello! Try reaching for my documents on the desk — see what happens.",
      tone: "default",
    };
  }

  if (mood === "clicked") {
    if (pl) {
      switch (pose) {
        case "wave":
          return {
            text: "Miło Cię widzieć! Twoja wycena A4 może być gotowa w 3 minuty.",
            tone: "default",
          };
        case "glasses":
          return {
            text: "Logo, znak wodny i pieczątka? Wszystko mamy pod kontrolą.",
            tone: "default",
          };
        case "celebrate":
          return {
            text: "Gotowe. Kolejna godzina dziennie spokojnie zaoszczędzona.",
            tone: "cheer",
          };
        case "think":
          return {
            text: "Oferta, faktura VAT czy umowa? Wybierz poniżej, a przygotujemy A4.",
            tone: "default",
          };
      }
    } else {
      switch (pose) {
        case "wave":
          return {
            text: "Good to see you! Your A4 quote can be ready in 3 minutes.",
            tone: "default",
          };
        case "glasses":
          return {
            text: "Logo, watermark & stamp? Everything is under control.",
            tone: "default",
          };
        case "celebrate":
          return {
            text: "All set. Another calm hour saved in your workday.",
            tone: "cheer",
          };
        case "think":
          return {
            text: "Quote, VAT invoice, or contract? Choose below and we will prepare A4.",
            tone: "default",
          };
      }
    }
  }

  return null;
}

/**
 * Returns plain text speech bubble message matching the current interaction.
 */
export function getFoxSpeechBubble(ctx: FoxSpeechContext): string | null {
  return getFoxBubblePayload(ctx)?.text ?? null;
}

/**
 * Short human-readable status displayed below the desk stage.
 */
export function getFoxStatusLabel({
  mood,
  pose,
  docsHover,
  docsProximity = "far",
  ctaTarget = null,
  lang,
}: FoxSpeechContext): string {
  const pl = lang === "pl";

  if (mood === "reaching" || docsProximity === "approaching") {
    return pl ? "Sięga łapką po swoje dokumenty" : "Reaching paw for his documents";
  }
  if (mood === "guarding" || docsHover || docsProximity === "touching") {
    return pl ? "Pilnuje swoich ofert A4" : "Guarding his A4 quotes";
  }
  if (mood === "cta-cheer" || ctaTarget) {
    return pl ? "Kibicuje Twojemu dokumentowi" : "Cheering on your document";
  }
  if (mood === "looking") {
    return pl ? "Patrzy na Ciebie i uważnie słucha" : "Looking at you & listening";
  }
  if (mood === "clicked") {
    if (pl) {
      switch (pose) {
        case "wave":
          return "Wita Cię zza biurka";
        case "glasses":
          return "Poprawia okulary";
        case "celebrate":
          return "Podsumowuje gotowy PDF";
        case "think":
          return "Planuje układ wyceny";
      }
    } else {
      switch (pose) {
        case "wave":
          return "Warmly greeting you";
        case "glasses":
          return "Adjusting his glasses";
        case "celebrate":
          return "Reviewing a finished PDF";
        case "think":
          return "Planning your quote layout";
      }
    }
  }
  return pl ? "Pisze na bieżąco w CalcuPDF" : "Typing live in CalcuPDF";
}

/**
 * Returns the vertical lift (px, negative = lifted up) for a single typing finger
 * to produce an organic, polyrhythmic key-tapping wave while typing.
 */
export function getFingerLiftOffset(
  fingerIndex: number,
  phaseRad: number,
  isTyping: boolean
): number {
  if (!isTyping) return 0;
  // Stagger each finger with prime-ish multipliers so paws feel genuinely alive
  const speed = 1.0 + (fingerIndex % 3) * 0.24;
  const offset = fingerIndex * 1.37;
  const wave = Math.sin(phaseRad * speed + offset);
  // Lift cleanly when wave > 0.35; rest lightly on keycap otherwise
  return wave > 0.35 ? Number((-((wave - 0.35) / 0.65) * 4.8).toFixed(2)) : 0;
}
