"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RotateCcw } from "lucide-react";
import {
  ConfiguratorModuleId,
  KitchenConfig,
  SolarConfig,
  TurnkeyConfig,
  WindowsConfig,
} from "@/lib/configuratorMath";
import {
  applyOrbitDrag,
  applyOrbitKey,
  applyOrbitZoom,
  CAMERA_PRESETS,
  CameraPresetId,
  clampOrbitCameraState,
  getConfiguratorDimensionSummary,
  OrbitCameraState,
  stepOrbitDamp,
} from "@/lib/configurator3dHelpers";

export interface Configurator3DProps {
  activeTab: ConfiguratorModuleId;
  kitchen: KitchenConfig;
  windows: WindowsConfig;
  solar: SolarConfig;
  turnkey: TurnkeyConfig;
  lang?: "pl" | "en";
}

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const param = dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const label = String(gl.getParameter(param) || "");
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(label);
  } catch {
    return false;
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m) materials.add(m);
      });
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

function buildKitchenGroup(cfg: KitchenConfig, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();

  const frontColorMap: Record<KitchenConfig["frontMaterial"], number> = {
    laminate: 0xe6e1d8,
    acrylic: 0x20252b,
    lacquer: 0xfaf8f4,
    veneer: 0xb88655,
  };
  const topColorMap: Record<KitchenConfig["countertop"], number> = {
    laminate: 0xd6cfc2,
    quartz: 0xe9e4dc,
    sintered: 0x2f3640,
  };

  const frontMat = new THREE.MeshStandardMaterial({
    color: frontColorMap[cfg.frontMaterial],
    roughness: cfg.frontMaterial === "acrylic" ? 0.16 : cfg.frontMaterial === "lacquer" ? 0.26 : 0.54,
    metalness: 0.08,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xd4cec4,
    roughness: 0.65,
    metalness: 0.05,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x2c333c,
    roughness: 0.58,
    metalness: 0.15,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe4dfd6,
    roughness: 0.86,
    metalness: 0.02,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: topColorMap[cfg.countertop],
    roughness: cfg.countertop === "laminate" ? 0.45 : 0.2,
    metalness: 0.1,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xd97724,
    roughness: 0.26,
    metalness: 0.84,
  });
  const hobMat = new THREE.MeshStandardMaterial({
    color: 0x161a20,
    roughness: 0.15,
    metalness: 0.2,
  });

  const safeLen = Number.isFinite(cfg.lengthMeters) ? cfg.lengthMeters : 4.4;
  const mainLen = Math.max(2.2, Math.min(5.2, safeLen * 0.72));
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = castShadow;
    group.add(m);
  };

  addBox(mainLen + 0.36, 2.28, 0.08, 0, 1.14, -1.06, wallMat);
  addBox(mainLen - 0.04, 0.1, 0.54, 0, 0.05, -0.73, plinthMat);

  addBox(mainLen, 0.72, 0.62, 0, 0.46, -0.7, bodyMat);
  addBox(mainLen + 0.04, 0.055, 0.66, 0, 0.848, -0.69, topMat);
  const doorCount = Math.max(3, Math.round(mainLen / 0.6));
  const doorW = mainLen / doorCount - 0.025;
  for (let i = 0; i < doorCount; i++) {
    const dx = -mainLen / 2 + (i + 0.5) * (mainLen / doorCount);
    addBox(doorW, 0.68, 0.032, dx, 0.46, -0.375, frontMat);
    addBox(0.14, 0.018, 0.025, dx, 0.71, -0.35, handleMat);
    addBox(doorW + 0.01, 0.68, 0.32, dx, 1.72, -0.85, bodyMat);
    addBox(doorW, 0.66, 0.03, dx, 1.72, -0.675, frontMat);
  }

  addBox(0.62, 0.02, 0.46, -mainLen * 0.2, 0.885, -0.68, handleMat);
  addBox(0.65, 0.025, 0.5, mainLen * 0.22, 0.885, -0.68, hobMat);

  if (cfg.layout === "L" || cfg.layout === "U") {
    const wingLen = 1.75;
    addBox(0.54, 0.1, wingLen - 0.06, -mainLen / 2 + 0.29, 0.05, 0.2, plinthMat);
    addBox(0.62, 0.72, wingLen, -mainLen / 2 + 0.31, 0.46, 0.2, bodyMat);
    addBox(0.66, 0.055, wingLen + 0.04, -mainLen / 2 + 0.32, 0.848, 0.21, topMat);
    addBox(0.032, 0.68, wingLen - 0.08, -mainLen / 2 + 0.635, 0.46, 0.2, frontMat);
  }

  if (cfg.layout === "U") {
    const wingLen = 1.75;
    addBox(0.54, 0.1, wingLen - 0.06, mainLen / 2 - 0.29, 0.05, 0.2, plinthMat);
    addBox(0.62, 0.72, wingLen, mainLen / 2 - 0.31, 0.46, 0.2, bodyMat);
    addBox(0.66, 0.055, wingLen + 0.04, mainLen / 2 - 0.32, 0.848, 0.21, topMat);
    addBox(0.032, 0.68, wingLen - 0.08, mainLen / 2 - 0.635, 0.46, 0.2, frontMat);
  }

  if (cfg.hasIsland) {
    const islW = Math.min(2.1, Math.max(1.3, mainLen * 0.52));
    addBox(islW - 0.1, 0.1, 0.72, 0, 0.05, 0.85, plinthMat);
    addBox(islW, 0.74, 0.82, 0, 0.47, 0.85, bodyMat);
    addBox(islW - 0.04, 0.7, 0.86, 0, 0.47, 0.85, frontMat);
    addBox(islW + 0.08, 0.058, 0.94, 0, 0.885, 0.85, topMat);
  }

  return group;
}

function buildWindowsGroup(
  cfg: WindowsConfig,
  castShadow: boolean,
  softwareGl: boolean
): THREE.Group {
  const group = new THREE.Group();
  const frameHex =
    cfg.frameColor === "anthracite"
      ? 0x242830
      : cfg.frameColor === "oak"
        ? 0x9a6338
        : 0xf4f2ee;

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameHex,
    roughness: 0.36,
    metalness: 0.2,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe4dfd6,
    roughness: 0.84,
    metalness: 0.02,
  });
  // Avoid costly multi-pass physical transmission shader on software WebGL
  const glassMat = softwareGl
    ? new THREE.MeshStandardMaterial({
        color: cfg.glazing === "triple" ? 0x9dc7eb : 0xbce0f7,
        roughness: 0.12,
        metalness: 0.15,
        transparent: true,
        opacity: 0.68,
      })
    : new THREE.MeshPhysicalMaterial({
        color: cfg.glazing === "triple" ? 0x93c5fd : 0xbae6fd,
        roughness: 0.08,
        metalness: 0.1,
        transmission: 0.58,
        transparent: true,
        opacity: 0.72,
      });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x3b424d,
    roughness: 0.45,
    metalness: 0.3,
  });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = castShadow;
    group.add(m);
  };

  const count = Math.max(1, Math.min(40, Math.round(cfg.windowCount) || 1));
  const baySpan = Math.min(4.8, 2.4 + Math.min(4, count) * 0.45);
  addBox(baySpan, 2.5, 0.24, 0, 1.25, -0.35, wallMat);

  const winScaleW = Math.max(0.6, Math.min(1.05, (Number(cfg.avgWidthCm) || 140) / 180));
  const winScaleH = Math.max(0.85, Math.min(1.35, (Number(cfg.avgHeightCm) || 145) / 145));
  const shownWin = Math.min(3, Math.max(1, Math.round(count / 2)));
  const startX = -((shownWin - 1) * 0.95) / 2 - (cfg.patioHstCount > 0 ? 0.55 : 0);

  for (let i = 0; i < shownWin; i++) {
    const wx = startX + i * 0.95;
    addBox(winScaleW, winScaleH, 0.28, wx, 1.38, -0.34, frameMat);
    addBox(winScaleW - 0.12, winScaleH - 0.14, 0.3, wx, 1.38, -0.34, glassMat);
    addBox(0.04, winScaleH - 0.12, 0.31, wx, 1.38, -0.34, frameMat);
    if (cfg.electricShuttersCount > 0) {
      addBox(winScaleW + 0.06, 0.18, 0.32, wx, 1.38 + winScaleH / 2 + 0.09, -0.3, shutterMat);
    }
  }

  if (cfg.patioHstCount > 0) {
    const px = baySpan / 2 - 0.92;
    addBox(1.42, 2.05, 0.28, px, 1.04, -0.34, frameMat);
    addBox(1.26, 1.88, 0.3, px, 1.04, -0.34, glassMat);
    addBox(0.06, 1.9, 0.31, px, 1.04, -0.34, frameMat);
    if (cfg.electricShuttersCount > 0) {
      addBox(1.48, 0.22, 0.32, px, 2.16, -0.3, shutterMat);
    }
  }

  return group;
}

function buildSolarGroup(cfg: SolarConfig, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1eb, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2c333c, roughness: 0.55 });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x161b24,
    roughness: 0.2,
    metalness: 0.45,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x9aa3af, roughness: 0.3, metalness: 0.7 });
  const batteryMat = new THREE.MeshStandardMaterial({ color: 0xe98636, roughness: 0.35, metalness: 0.25 });
  const hpMat = new THREE.MeshStandardMaterial({ color: 0xd4cec4, roughness: 0.42, metalness: 0.28 });

  const house = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 2.4), wallMat);
  house.position.set(0, 0.675, 0);
  house.castShadow = castShadow;
  house.receiveShadow = castShadow;
  group.add(house);

  const isFlat = cfg.roofType === "flat";
  const roofPitch = isFlat ? 0.08 : Math.PI / 7;

  if (isFlat) {
    const flatRoof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 2.6), roofMat);
    flatRoof.position.set(0, 1.42, 0);
    flatRoof.castShadow = castShadow;
    group.add(flatRoof);
  } else {
    const frontRoof = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 1.52), roofMat);
    frontRoof.position.set(0, 1.66, 0.62);
    frontRoof.rotation.x = roofPitch;
    frontRoof.castShadow = castShadow;
    group.add(frontRoof);

    const backRoof = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.12, 1.52), roofMat);
    backRoof.position.set(0, 1.66, -0.62);
    backRoof.rotation.x = -roofPitch;
    backRoof.castShadow = castShadow;
    group.add(backRoof);
  }

  const safeKwh = Number.isFinite(cfg.annualKwhUsage) ? cfg.annualKwhUsage : 6500;
  const kwp = Math.max(3, Math.round((safeKwh / 980) * 10) / 10);
  const panelCount = Math.min(12, Math.max(4, Math.round(kwp)));
  const cols = 4;
  for (let i = 0; i < panelCount; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const px = -1.2 + col * 0.8;
    const pz = isFlat ? -0.5 + row * 0.55 : 0.28 + row * 0.46;
    const py = isFlat ? 1.58 : 1.88 - row * 0.21;

    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.4), frameMat);
    pFrame.position.set(px, py, pz);
    pFrame.rotation.x = isFlat ? 0.25 : roofPitch;
    pFrame.castShadow = castShadow;
    group.add(pFrame);

    const pCell = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.36), panelMat);
    pCell.position.set(px, py + 0.005, pz);
    pCell.rotation.x = isFlat ? 0.25 : roofPitch;
    group.add(pCell);
  }

  if (cfg.batteryKwh > 0) {
    const scaleH = 0.55 + (cfg.batteryKwh / 15) * 0.45;
    const bat = new THREE.Mesh(new THREE.BoxGeometry(0.55, scaleH, 0.24), batteryMat);
    bat.position.set(-1.35, scaleH / 2 + 0.15, 1.32);
    bat.castShadow = castShadow;
    group.add(bat);
  }

  if (cfg.heatPumpKw > 0) {
    const hpScale = 0.85 + (cfg.heatPumpKw / 16) * 0.2;
    const hp = new THREE.Mesh(new THREE.BoxGeometry(0.85 * hpScale, 0.9, 0.42), hpMat);
    hp.position.set(1.25, 0.45, 1.44);
    hp.castShadow = castShadow;
    group.add(hp);

    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), panelMat);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(1.25, 0.52, 1.66);
    group.add(fan);
  }

  return group;
}

function buildTurnkeyGroup(cfg: TurnkeyConfig, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const floorHex =
    cfg.tier === "architect" ? 0xa37345 : cfg.tier === "comfort" ? 0xc29567 : 0xd6d1c8;
  const wallHex = cfg.tier === "architect" ? 0xf6f3ee : 0xfaf8f4;
  const sofaHex =
    cfg.tier === "architect" ? 0x20252b : cfg.tier === "comfort" ? 0x454d58 : 0x626b77;

  const floorMat = new THREE.MeshStandardMaterial({ color: floorHex, roughness: 0.42 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78 });
  const bathMat = new THREE.MeshStandardMaterial({ color: 0xdce8e6, roughness: 0.24 });
  const bathFixtureMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: sofaHex, roughness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe98636, roughness: 0.34, metalness: 0.2 });

  const safeArea = Math.max(15, Math.min(450, Number(cfg.areaM2) || 68));
  const scaleFactor = Math.min(1.3, Math.max(0.85, Math.sqrt(safeArea / 65)));
  const w = 3.2 * scaleFactor;
  const d = 2.4 * scaleFactor;

  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = castShadow;
    group.add(m);
  };

  addBox(w, 0.08, d, 0, 0.04, 0, floorMat);
  addBox(w, 1.55, 0.12, 0, 0.815, -d / 2 + 0.06, wallMat);
  addBox(0.12, 1.55, d, -w / 2 + 0.06, 0.815, 0, wallMat);

  if (cfg.bathroomsCount > 0) {
    addBox(1.1, 0.09, 1.0, -w / 2 + 0.65, 0.05, -d / 2 + 0.62, bathMat);
    addBox(0.1, 1.5, 1.05, -w / 2 + 1.2, 0.8, -d / 2 + 0.62, wallMat);
    addBox(0.75, 0.38, 0.42, -w / 2 + 0.6, 0.27, -d / 2 + 0.35, bathFixtureMat);
  }

  if (cfg.includeDoorsAndTrim) {
    const doors = Math.min(4, Math.max(2, Math.round(safeArea / 18)));
    for (let i = 0; i < doors; i++) {
      const dx = -w / 2 + 1.45 + i * 0.55;
      if (dx < w / 2 - 0.3) {
        addBox(0.42, 1.28, 0.06, dx, 0.72, -d / 2 + 0.13, accentMat);
      }
    }
  }

  if (cfg.includeLightingAndBuiltIns) {
    addBox(w * 0.65, 0.06, 0.1, 0.25, 1.52, -d / 2 + 0.55, accentMat);
  }

  addBox(1.4, 0.42, 0.68, w * 0.18, 0.29, d * 0.15, sofaMat);
  addBox(0.68, 0.26, 0.48, w * 0.18, 0.21, -d * 0.12, accentMat);

  return group;
}

export function Configurator3DCanvas({
  activeTab,
  kitchen,
  windows,
  solar,
  turnkey,
  lang = "pl",
}: Configurator3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const [contextLost, setContextLost] = useState(false);
  const [anglePreset, setAnglePreset] = useState<CameraPresetId>("iso");
  const pl = lang === "pl";

  const dimensionChips = useMemo(
    () =>
      getConfiguratorDimensionSummary(
        activeTab,
        kitchen,
        windows,
        solar,
        turnkey,
        lang
      ),
    [activeTab, kitchen, windows, solar, turnkey, lang]
  );

  const orbitCurrentRef = useRef<OrbitCameraState>({ ...CAMERA_PRESETS.iso });
  const orbitTargetRef = useRef<OrbitCameraState>({ ...CAMERA_PRESETS.iso });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const castShadowRef = useRef(true);
  const softwareGlRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envTex: THREE.Texture | null = null;
    let ro: ResizeObserver | null = null;
    let frameId = 0;
    let fenceTimeoutId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTimestamp = performance.now();

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
    } catch {
      const t = window.setTimeout(() => setContextLost(true), 0);
      return () => window.clearTimeout(t);
    }

    const software = detectSoftwareGl(renderer);
    softwareGlRef.current = software;
    castShadowRef.current = !software;
    const instantMotion = software || prefersReducedMotion;

    renderer.setPixelRatio(software ? 1 : Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !software;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("data-canvas-3d", "configurator");
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "none";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefeae1);
    scene.fog = new THREE.FogExp2(0xefeae1, 0.025);
    sceneRef.current = scene;

    pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(40, 1.5, 0.1, 60);

    // Warm architectural plinth & subtle perimeter ring
    const floorGeo = new THREE.CircleGeometry(3.6, 56);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xdfd8ce,
      roughness: 0.9,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.01;
    floorMesh.receiveShadow = !software;
    scene.add(floorMesh);

    const ringGeo = new THREE.RingGeometry(3.54, 3.6, 56);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc5bdb1,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = -0.005;
    scene.add(ringMesh);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.15);
    keyLight.position.set(4.5, 7, 5.5);
    keyLight.castShadow = !software;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe6dfd6, 0.95);
    rimLight.position.set(-4.5, 4.5, -5.0);
    scene.add(rimLight);

    scene.add(new THREE.HemisphereLight(0xfefcf9, 0x9c9285, 0.85));

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);
    modelRootRef.current = modelRoot;

    const afterDraw = (done: () => void) => {
      if (!renderer || disposed) {
        done();
        return;
      }
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === "function") {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (state === gl.UNSIGNALED) {
              fenceTimeoutId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              fenceTimeoutId = window.setTimeout(done, 80);
            }
          };
          fenceTimeoutId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        /* fallback cleanly if WebGL1 */
      }
      fenceTimeoutId = window.setTimeout(done, 80);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed || !renderer) return;
        renderDirty = false;

        const now = performance.now();
        const dt = (now - lastTimestamp) / 1000;
        lastTimestamp = now;

        const step = stepOrbitDamp(
          orbitCurrentRef.current,
          orbitTargetRef.current,
          dt,
          instantMotion
        );
        orbitCurrentRef.current = step.next;

        const o = step.next;
        const cp = Math.cos(o.pitch);
        camera.position.set(
          o.distance * cp * Math.sin(o.yaw),
          o.distance * Math.sin(o.pitch) + 0.55,
          o.distance * cp * Math.cos(o.yaw)
        );
        camera.lookAt(0, 0.65, 0);
        renderer.render(scene, camera);

        const finishFrame = () => {
          renderBusy = false;
          if (renderDirty || !step.settled) {
            requestRender();
          }
        };

        if (software) {
          afterDraw(finishFrame);
        } else {
          finishFrame();
        }
      });
    };
    requestRenderRef.current = requestRender;

    const updateSize = () => {
      if (!renderer || !container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      requestRender();
    };
    updateSize();
    ro = new ResizeObserver(updateSize);
    ro.observe(container);

    const dom = renderer.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
      requestRender();
    };
    dom.addEventListener("webglcontextlost", onLost);
    dom.addEventListener("webglcontextrestored", onRestored);

    const onDown = (e: PointerEvent) => {
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        prevPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      } else {
        prevPinchDistRef.current = null;
      }
    };

    const onMove = (e: PointerEvent) => {
      const prev = pointersRef.current.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (prevPinchDistRef.current !== null) {
          const delta = prevPinchDistRef.current - dist;
          const next = clampOrbitCameraState({
            ...orbitTargetRef.current,
            distance: orbitTargetRef.current.distance + delta * 0.015,
          });
          orbitTargetRef.current = next;
          orbitCurrentRef.current = next;
          requestRender();
        }
        prevPinchDistRef.current = dist;
        return;
      }

      const next = applyOrbitDrag(orbitTargetRef.current, dx, dy);
      orbitTargetRef.current = next;
      orbitCurrentRef.current = next;
      requestRender();
    };

    const onUp = (e: PointerEvent) => {
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) {
        prevPinchDistRef.current = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const next = applyOrbitZoom(orbitTargetRef.current, e.deltaY);
      orbitTargetRef.current = next;
      orbitCurrentRef.current = next;
      requestRender();
    };

    dom.addEventListener("pointerdown", onDown);
    dom.addEventListener("pointermove", onMove);
    dom.addEventListener("pointerup", onUp);
    dom.addEventListener("pointercancel", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(fenceTimeoutId);
      ro?.disconnect();
      dom.removeEventListener("webglcontextlost", onLost);
      dom.removeEventListener("webglcontextrestored", onRestored);
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerup", onUp);
      dom.removeEventListener("pointercancel", onUp);
      dom.removeEventListener("wheel", onWheel);
      if (modelRootRef.current) disposeObjectTree(modelRootRef.current);
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTex?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
    };
  }, []);

  useEffect(() => {
    const root = modelRootRef.current;
    if (!root) return;
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      disposeObjectTree(child);
    }

    const shadows = castShadowRef.current;
    const softwareGl = softwareGlRef.current;
    let built: THREE.Group;
    if (activeTab === "kitchen") built = buildKitchenGroup(kitchen, shadows);
    else if (activeTab === "windows") built = buildWindowsGroup(windows, shadows, softwareGl);
    else if (activeTab === "solar") built = buildSolarGroup(solar, shadows);
    else built = buildTurnkeyGroup(turnkey, shadows);

    root.add(built);
    requestRenderRef.current();
  }, [activeTab, kitchen, windows, solar, turnkey]);

  const setPreset = (preset: CameraPresetId) => {
    setAnglePreset(preset);
    orbitTargetRef.current = { ...CAMERA_PRESETS[preset] };
    requestRenderRef.current();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const res = applyOrbitKey(orbitTargetRef.current, e.key);
    if (!res.handled) return;
    e.preventDefault();
    if (res.preset) setAnglePreset(res.preset);
    orbitTargetRef.current = res.next;
    requestRenderRef.current();
  };

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#20252B]/12 bg-[#EFEAE1] shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/10 bg-[#FAF8F4] px-3.5 py-2.5 sm:px-4 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-extrabold text-[#20252B]">
            {pl ? "Podgląd 3D" : "Live 3D Preview"}
          </span>
          <div className="flex flex-wrap items-center gap-1" aria-live="polite">
            {dimensionChips.map((chip) => (
              <span
                key={chip}
                className="rounded-md border border-[#20252B]/10 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#4E5866]"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0" role="group" aria-label={pl ? "Ustawienia kamery 3D" : "3D camera presets"}>
          {(["iso", "front", "top"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={anglePreset === p}
              onClick={() => setPreset(p)}
              className={`min-h-[28px] rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer ${
                anglePreset === p
                  ? "bg-[#20252B] text-white"
                  : "bg-[#EFEAE1] text-[#4E5866] hover:bg-[#E5DFD5] hover:text-[#20252B]"
              }`}
            >
              {p === "iso" ? (pl ? "3D Izo" : "3D Iso") : p === "front" ? "Front" : pl ? "Z góry" : "Top"}
            </button>
          ))}
          <button
            type="button"
            aria-label={pl ? "Resetuj kamerę" : "Reset camera"}
            title={pl ? "Resetuj kamerę (R)" : "Reset camera (R)"}
            onClick={() => setPreset("iso")}
            className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] transition-colors hover:border-[#E98636] hover:text-[#20252B] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {contextLost ? (
        <div className="flex h-[250px] sm:h-[310px] flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[#4E5866]">
          <p className="font-bold text-[#20252B]">
            {pl ? "Podgląd WebGL niedostępny w tej przeglądarce" : "WebGL preview unavailable"}
          </p>
          <p className="max-w-sm">
            {pl
              ? "Parametry modelu i wycena działają w pełni poniżej (" + dimensionChips.join(" · ") + ")."
              : "Configuration and pricing remain active below (" + dimensionChips.join(" · ") + ")."}
          </p>
        </div>
      ) : (
        <div className="relative">
          <div
            ref={containerRef}
            data-testid="configurator-3d-canvas"
            tabIndex={0}
            role="application"
            aria-label={
              pl
                ? `Interaktywny model 3D (${dimensionChips.join(", ")}). Przeciągnij, aby obrócić lub użyj strzałek oraz R aby zresetować.`
                : `Interactive 3D model (${dimensionChips.join(", ")}). Drag to orbit or use arrow keys and R to reset.`
            }
            onKeyDown={handleKeyDown}
            className="h-[250px] sm:h-[310px] w-full cursor-grab active:cursor-grabbing touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E98636] focus-visible:ring-inset"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none bottom-2.5 left-3 absolute rounded-lg border border-[#20252B]/10 bg-white/88 px-2.5 py-1 text-[10px] font-semibold text-[#4E5866]"
          >
            {pl
              ? "Przeciągnij: obrót · Kółko / 2 palce: przybliżenie · R: reset"
              : "Drag: orbit · Wheel / pinch: zoom · R: reset"}
          </div>
        </div>
      )}
    </div>
  );
}
