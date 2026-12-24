import { Lang } from "./i18n";

export type FoxMood =
  | "typing"
  | "laptop-focus"
  | "looking"
  | "clicked"
  | "alert"
  | "reaching"
  | "guarding"
  | "cta-cheer";

export type FoxPose = "wave" | "glasses" | "celebrate" | "think";

export type DocsProximityZone = "far" | "alert" | "approaching" | "touching";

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

export interface SpringState {
  value: number;
  velocity: number;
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
 * Damped harmonic spring integrator for silky 60fps 3D stage tilt and physical recoil.
 */
export function stepSpringValue(
  state: SpringState,
  target: number,
  stiffness = 180,
  damping = 18,
  dtSec = 1 / 60
): SpringState {
  const dt = Math.max(0.001, Math.min(0.05, dtSec));
  const force = (target - state.value) * stiffness;
  const accel = force - state.velocity * damping;
  const velocity = state.velocity + accel * dt;
  const value = state.value + velocity * dt;
  return { value, velocity };
}

/**
 * Organic non-robotic cadence (ms) for live paw-typing alternation (`typing` <-> `typingB`).
 */
const TYPING_CADENCE_MS = [290, 180, 240, 420, 195, 560, 220, 340] as const;

export function getNextTypingDelayMs(stepIndex: number, fastMode = false): number {
  const base = TYPING_CADENCE_MS[Math.abs(stepIndex) % TYPING_CADENCE_MS.length];
  return fastMode ? Math.max(120, Math.round(base * 0.58)) : base;
}

/**
 * Computes a 4-zone proximity radar relative to the white A4 document stack
 * sitting on the right side of the fox's desk:
 * - "touching": cursor is directly on the document stack -> snatch under paws!
 * - "approaching": cursor is nearing the document stack -> paw stretches across desk!
 * - "alert": cursor enters the outer right corridor -> fox glances sharply with "!" alert!
 * - "far": cursor is away from the document area
 */
export function computeDocsProximity(
  cursorX: number,
  cursorY: number,
  rect: FoxStageRect
): DocsProximityZone {
  if (rect.width <= 0 || rect.height <= 0) return "far";

  const stackCenterX = rect.left + rect.width * 0.79;
  const stackCenterY = rect.top + rect.height * 0.49;

  const rx = Math.max(rect.width * 0.12, 42);
  const ry = Math.max(rect.height * 0.125, 34);

  const normDist = Math.hypot(
    (cursorX - stackCenterX) / rx,
    (cursorY - stackCenterY) / ry
  );

  if (normDist <= 1.05) {
    return "touching";
  }

  const inApproachingCorridor =
    cursorX >= rect.left + rect.width * 0.52 &&
    cursorX <= rect.left + rect.width * 1.08 &&
    cursorY >= rect.top + rect.height * 0.15 &&
    cursorY <= rect.top + rect.height * 0.85;

  if (inApproachingCorridor && normDist <= 2.3) {
    return "approaching";
  }

  const inAlertCorridor =
    cursorX >= rect.left + rect.width * 0.44 &&
    cursorX <= rect.left + rect.width * 1.14 &&
    cursorY >= rect.top + rect.height * 0.08 &&
    cursorY <= rect.top + rect.height * 0.92;

  if (inAlertCorridor && normDist <= 3.15) {
    return "alert";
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

  if (mood === "alert") {
    return { x: 3.2, y: -1, rotateDeg: 3.2 };
  }
  if (mood === "reaching") {
    return { x: 6, y: 1.5, rotateDeg: 5.8 };
  }
  if (mood === "guarding") {
    return { x: 7.5, y: 2, rotateDeg: 7.5 };
  }
  if (mood === "cta-cheer") {
    return { x: -4.2, y: -2, rotateDeg: -4.5 };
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
  "Nic tu nie podpatrzysz - lepiej kliknij i złóż swój PDF A4!",
  "Pilnuję ich jak oka w głowie! Twoje dokumenty czekają jeden klik stąd.",
] as const;

const GUARD_LINES_EN = [
  "Why are you eyeing my quotes and documents? Create your own!",
  "Hey, paws off my A4 stack! Click below to generate your own.",
  "Still peeking at my quotes? Yours will be ready in 3 minutes!",
  "Those are my secret estimates! Build your own quote or invoice below.",
  "No peeking here - click below and craft your own A4 PDF!",
  "Guarding these closely! Your own document is just one click away.",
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
      stealAttempts >= 2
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

  if (mood === "alert" || docsProximity === "alert") {
    return {
      text: pl
        ? "Hmm… widzę, że zmierzasz w stronę moich dokumentów!"
        : "Hmm… I see you heading toward my documents!",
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

  if (mood === "laptop-focus") {
    return {
      text: pl
        ? "Składam ofertę A4 na żywo - Twoja też powstanie w 3 minuty!"
        : "Drafting an A4 quote live - yours takes just 3 minutes too!",
      tone: "default",
    };
  }

  if (mood === "looking") {
    return {
      text: pl
        ? "Cześć! Spróbuj podejść do moich dokumentów obok - zobaczymy co będzie."
        : "Hi! Try reaching for my documents on the desk - see what happens.",
      tone: "default",
    };
  }

  if (mood === "clicked") {
    if (pl) {
      switch (pose) {
        case "wave":
          return {
            text: "Miło Cię widzieć! Twoja wycena A4 może być gotowa w 3 minuty.",
            tone: "cheer",
          };
        case "glasses":
          return {
            text: "Logo, znak wodny i pieczątka? Wszystko mamy pod kontrolą.",
            tone: "default",
          };
        case "celebrate":
          return {
            text: "Gotowe! Kolejna godzina dziennie spokojnie zaoszczędzona.",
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
            tone: "cheer",
          };
        case "glasses":
          return {
            text: "Logo, watermark & stamp? Everything is under control.",
            tone: "default",
          };
        case "celebrate":
          return {
            text: "All set! Another calm hour saved in your workday.",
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

  if (mood === "alert" || docsProximity === "alert") {
    return pl ? "Czujnie obserwuje Twój kursor" : "Watching your cursor closely";
  }
  if (mood === "reaching" || docsProximity === "approaching") {
    return pl ? "Sięga łapką po swoje dokumenty" : "Reaching paw for his documents";
  }
  if (mood === "guarding" || docsHover || docsProximity === "touching") {
    return pl ? "Pilnuje swoich ofert A4" : "Guarding his A4 quotes";
  }
  if (mood === "cta-cheer" || ctaTarget) {
    return pl ? "Kibicuje Twojemu dokumentowi" : "Cheering on your document";
  }
  if (mood === "laptop-focus") {
    return pl ? "Szybko składa ofertę na laptopie" : "Rapidly drafting a quote";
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
  const speed = 1.0 + (fingerIndex % 3) * 0.24;
  const offset = fingerIndex * 1.37;
  const wave = Math.sin(phaseRad * speed + offset);
  return wave > 0.35 ? Number((-((wave - 0.35) / 0.65) * 4.8).toFixed(2)) : 0;
}
