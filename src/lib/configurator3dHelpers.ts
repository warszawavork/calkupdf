import {
  ConfiguratorModuleId,
  KitchenConfig,
  SolarConfig,
  TurnkeyConfig,
  WindowsConfig,
} from "./configuratorMath";

export type CameraPresetId = "iso" | "front" | "top";

export interface OrbitCameraState {
  yaw: number;
  pitch: number;
  distance: number;
}

export const ORBIT_BOUNDS = {
  minPitch: 0.12,
  maxPitch: 1.25,
  minDistance: 3.6,
  maxDistance: 10.5,
} as const;

export const CAMERA_PRESETS: Record<CameraPresetId, OrbitCameraState> = {
  iso: { yaw: 0.58, pitch: 0.42, distance: 6.2 },
  front: { yaw: 0, pitch: 0.2, distance: 5.8 },
  top: { yaw: 0.15, pitch: 1.15, distance: 6.4 },
};

export function clampOrbitCameraState(state: OrbitCameraState): OrbitCameraState {
  const yaw = Number.isFinite(state.yaw) ? state.yaw : CAMERA_PRESETS.iso.yaw;
  const pitchRaw = Number.isFinite(state.pitch) ? state.pitch : CAMERA_PRESETS.iso.pitch;
  const distRaw = Number.isFinite(state.distance) ? state.distance : CAMERA_PRESETS.iso.distance;
  return {
    yaw,
    pitch: Math.max(ORBIT_BOUNDS.minPitch, Math.min(ORBIT_BOUNDS.maxPitch, pitchRaw)),
    distance: Math.max(ORBIT_BOUNDS.minDistance, Math.min(ORBIT_BOUNDS.maxDistance, distRaw)),
  };
}

export function applyOrbitDrag(
  state: OrbitCameraState,
  dx: number,
  dy: number
): OrbitCameraState {
  return clampOrbitCameraState({
    yaw: state.yaw - dx * 0.008,
    pitch: state.pitch + dy * 0.006,
    distance: state.distance,
  });
}

export function applyOrbitZoom(
  state: OrbitCameraState,
  deltaY: number
): OrbitCameraState {
  return clampOrbitCameraState({
    ...state,
    distance: state.distance + deltaY * 0.004,
  });
}

export function applyOrbitKey(
  state: OrbitCameraState,
  key: string
): { next: OrbitCameraState; preset?: CameraPresetId; handled: boolean } {
  switch (key) {
    case "ArrowLeft":
      return {
        next: clampOrbitCameraState({ ...state, yaw: state.yaw + 0.14 }),
        handled: true,
      };
    case "ArrowRight":
      return {
        next: clampOrbitCameraState({ ...state, yaw: state.yaw - 0.14 }),
        handled: true,
      };
    case "ArrowUp":
      return {
        next: clampOrbitCameraState({ ...state, pitch: state.pitch + 0.1 }),
        handled: true,
      };
    case "ArrowDown":
      return {
        next: clampOrbitCameraState({ ...state, pitch: state.pitch - 0.1 }),
        handled: true,
      };
    case "+":
    case "=":
      return {
        next: clampOrbitCameraState({ ...state, distance: state.distance - 0.45 }),
        handled: true,
      };
    case "-":
    case "_":
      return {
        next: clampOrbitCameraState({ ...state, distance: state.distance + 0.45 }),
        handled: true,
      };
    case "r":
    case "R":
    case "0":
      return {
        next: { ...CAMERA_PRESETS.iso },
        preset: "iso",
        handled: true,
      };
    default:
      return { next: state, handled: false };
  }
}

export function stepOrbitDamp(
  current: OrbitCameraState,
  target: OrbitCameraState,
  dtSeconds: number,
  instant: boolean
): { next: OrbitCameraState; settled: boolean } {
  const safeTarget = clampOrbitCameraState(target);
  if (instant) {
    return { next: safeTarget, settled: true };
  }
  const dt = Math.max(0.001, Math.min(0.08, dtSeconds));
  const alpha = 1 - Math.exp(-10 * dt);
  const next = clampOrbitCameraState({
    yaw: current.yaw + (safeTarget.yaw - current.yaw) * alpha,
    pitch: current.pitch + (safeTarget.pitch - current.pitch) * alpha,
    distance: current.distance + (safeTarget.distance - current.distance) * alpha,
  });

  const settled =
    Math.abs(next.yaw - safeTarget.yaw) < 0.002 &&
    Math.abs(next.pitch - safeTarget.pitch) < 0.002 &&
    Math.abs(next.distance - safeTarget.distance) < 0.01;

  return { next: settled ? safeTarget : next, settled };
}

export function getConfiguratorDimensionSummary(
  activeTab: ConfiguratorModuleId,
  kitchen: KitchenConfig,
  windows: WindowsConfig,
  solar: SolarConfig,
  turnkey: TurnkeyConfig,
  lang: "pl" | "en" = "pl"
): string[] {
  const pl = lang === "pl";
  if (activeTab === "kitchen") {
    const len = Math.max(1.5, Math.min(14, Number(kitchen.lengthMeters) || 3));
    return [
      pl ? `Ciąg ${len.toFixed(1)} mb` : `${len.toFixed(1)} m run`,
      kitchen.layout === "linear"
        ? pl
          ? "Jednorzędowa"
          : "Linear"
        : pl
          ? `Układ ${kitchen.layout}`
          : `${kitchen.layout}-shape`,
      ...(kitchen.hasIsland ? [pl ? "Wyspa 180×95 cm" : "Island 180×95 cm"] : []),
    ];
  }
  if (activeTab === "windows") {
    return [
      pl ? `${windows.windowCount} okien` : `${windows.windowCount} windows`,
      `${Math.max(40, windows.avgWidthCm)}×${Math.max(40, windows.avgHeightCm)} cm`,
      ...(windows.patioHstCount > 0 ? [`${windows.patioHstCount}× HST`] : []),
    ];
  }
  if (activeTab === "solar") {
    const kwp = Math.max(3, Math.round(((Number(solar.annualKwhUsage) || 5000) / 980) * 10) / 10);
    return [
      `${kwp.toFixed(1)} kWp`,
      solar.roofType === "flat" ? (pl ? "Dach płaski" : "Flat roof") : pl ? "Dach skośny" : "Pitched roof",
      ...(solar.batteryKwh > 0 ? [`Bateria ${solar.batteryKwh} kWh`] : []),
    ];
  }
  const area = Math.max(15, Math.min(450, Number(turnkey.areaM2) || 55));
  return [
    `${area} m²`,
    pl ? `${turnkey.bathroomsCount} łazienki` : `${turnkey.bathroomsCount} baths`,
    turnkey.tier === "architect"
      ? pl
        ? "Architekt"
        : "Architect"
      : turnkey.tier === "comfort"
        ? pl
          ? "Komfort"
          : "Comfort"
        : pl
          ? "Eko"
          : "Essential",
  ];
}
