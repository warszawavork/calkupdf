"use client";

import React, { useEffect, useRef, useState } from "react";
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

export interface Configurator3DProps {
  activeTab: ConfiguratorModuleId;
  kitchen: KitchenConfig;
  windows: WindowsConfig;
  solar: SolarConfig;
  turnkey: TurnkeyConfig;
  lang?: "pl" | "en";
}

function isSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (!dbg) return false;
    const label = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
    return /SwiftShader|llvmpipe|Software/i.test(label);
  } catch {
    return false;
  }
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => m?.dispose());
    }
  });
}

function buildKitchenGroup(cfg: KitchenConfig, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();

  const frontColorMap: Record<KitchenConfig["frontMaterial"], number> = {
    laminate: 0xe2e8f0,
    acrylic: 0x1e293b,
    lacquer: 0xf8fafc,
    veneer: 0xb88655,
  };
  const topColorMap: Record<KitchenConfig["countertop"], number> = {
    laminate: 0xd6cfc2,
    quartz: 0xe2e8f0,
    sintered: 0x334155,
  };

  const frontMat = new THREE.MeshStandardMaterial({
    color: frontColorMap[cfg.frontMaterial],
    roughness: cfg.frontMaterial === "acrylic" ? 0.16 : cfg.frontMaterial === "lacquer" ? 0.26 : 0.52,
    metalness: 0.08,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.65,
    metalness: 0.05,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.58,
    metalness: 0.15,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    roughness: 0.85,
    metalness: 0.02,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: topColorMap[cfg.countertop],
    roughness: cfg.countertop === "laminate" ? 0.45 : 0.2,
    metalness: 0.1,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.85,
  });
  const hobMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
  });

  const mainLen = Math.max(2.2, Math.min(5.2, cfg.lengthMeters * 0.72));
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

  // Subtle architectural back wall & dark recessed toe-kick plinth for crisp white front contrast
  addBox(mainLen + 0.36, 2.28, 0.08, 0, 1.14, -1.06, wallMat);
  addBox(mainLen - 0.04, 0.1, 0.54, 0, 0.05, -0.73, plinthMat);

  // Back wall cabinets
  addBox(mainLen, 0.72, 0.62, 0, 0.46, -0.7, bodyMat);
  addBox(mainLen + 0.04, 0.055, 0.66, 0, 0.848, -0.69, topMat);
  const doorCount = Math.max(3, Math.round(mainLen / 0.6));
  const doorW = mainLen / doorCount - 0.025;
  for (let i = 0; i < doorCount; i++) {
    const dx = -mainLen / 2 + (i + 0.5) * (mainLen / doorCount);
    addBox(doorW, 0.68, 0.032, dx, 0.46, -0.375, frontMat);
    addBox(0.14, 0.018, 0.025, dx, 0.71, -0.35, handleMat);
    // Upper wall cabinet box + crisp front door
    addBox(doorW + 0.01, 0.68, 0.32, dx, 1.72, -0.85, bodyMat);
    addBox(doorW, 0.66, 0.03, dx, 1.72, -0.675, frontMat);
  }

  // Sink & hob accents on worktop
  addBox(0.62, 0.02, 0.46, -mainLen * 0.2, 0.885, -0.68, handleMat);
  addBox(0.65, 0.025, 0.5, mainLen * 0.22, 0.885, -0.68, hobMat);

  // L-shape return
  if (cfg.layout === "L" || cfg.layout === "U") {
    const wingLen = 1.75;
    addBox(0.54, 0.1, wingLen - 0.06, -mainLen / 2 + 0.29, 0.05, 0.2, plinthMat);
    addBox(0.62, 0.72, wingLen, -mainLen / 2 + 0.31, 0.46, 0.2, bodyMat);
    addBox(0.66, 0.055, wingLen + 0.04, -mainLen / 2 + 0.32, 0.848, 0.21, topMat);
    addBox(0.032, 0.68, wingLen - 0.08, -mainLen / 2 + 0.635, 0.46, 0.2, frontMat);
  }

  // U-shape right wing
  if (cfg.layout === "U") {
    const wingLen = 1.75;
    addBox(0.54, 0.1, wingLen - 0.06, mainLen / 2 - 0.29, 0.05, 0.2, plinthMat);
    addBox(0.62, 0.72, wingLen, mainLen / 2 - 0.31, 0.46, 0.2, bodyMat);
    addBox(0.66, 0.055, wingLen + 0.04, mainLen / 2 - 0.32, 0.848, 0.21, topMat);
    addBox(0.032, 0.68, wingLen - 0.08, mainLen / 2 - 0.635, 0.46, 0.2, frontMat);
  }

  // Optional Kitchen Island with recessed plinth & side framing
  if (cfg.hasIsland) {
    const islW = Math.min(2.1, Math.max(1.3, mainLen * 0.52));
    addBox(islW - 0.1, 0.1, 0.72, 0, 0.05, 0.85, plinthMat);
    addBox(islW, 0.74, 0.82, 0, 0.47, 0.85, bodyMat);
    addBox(islW - 0.04, 0.7, 0.86, 0, 0.47, 0.85, frontMat);
    addBox(islW + 0.08, 0.058, 0.94, 0, 0.885, 0.85, topMat);
  }

  return group;
}

function buildWindowsGroup(cfg: WindowsConfig, castShadow: boolean): THREE.Group {
  const group = new THREE.Group();
  const frameHex =
    cfg.frameColor === "anthracite"
      ? 0x27272a
      : cfg.frameColor === "oak"
      ? 0x9a6338
      : 0xf1f5f9;

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameHex,
    roughness: 0.35,
    metalness: 0.2,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.82,
    metalness: 0.02,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: cfg.glazing === "triple" ? 0x93c5fd : 0xbae6fd,
    roughness: 0.08,
    metalness: 0.1,
    transmission: 0.58,
    transparent: true,
    opacity: 0.72,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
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

  const baySpan = Math.min(4.8, 2.4 + Math.min(4, cfg.windowCount) * 0.45);
  addBox(baySpan, 2.5, 0.24, 0, 1.25, -0.35, wallMat);

  const winScaleW = Math.max(0.6, Math.min(1.05, cfg.avgWidthCm / 180));
  const winScaleH = Math.max(0.85, Math.min(1.35, cfg.avgHeightCm / 145));
  const shownWin = Math.min(3, Math.max(1, Math.round(cfg.windowCount / 2)));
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
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.18,
    metalness: 0.45,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.7 });
  const batteryMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.25 });
  const hpMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.3 });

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

  const kwp = Math.max(3, Math.round((cfg.annualKwhUsage / 980) * 10) / 10);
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
    cfg.tier === "architect" ? 0xa37345 : cfg.tier === "comfort" ? 0xc29567 : 0xd6d3d1;
  const wallHex = cfg.tier === "architect" ? 0xf5f5f4 : 0xf8fafc;
  const sofaHex =
    cfg.tier === "architect" ? 0x1e293b : cfg.tier === "comfort" ? 0x475569 : 0x64748b;

  const floorMat = new THREE.MeshStandardMaterial({ color: floorHex, roughness: 0.42 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78 });
  const bathMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.22 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: sofaHex, roughness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.2 });

  const scaleFactor = Math.min(1.3, Math.max(0.85, Math.sqrt(cfg.areaM2 / 65)));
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
    addBox(
      0.75,
      0.38,
      0.42,
      -w / 2 + 0.6,
      0.27,
      -d / 2 + 0.35,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
  }

  if (cfg.includeDoorsAndTrim) {
    const doors = Math.min(4, Math.max(2, Math.round(cfg.areaM2 / 18)));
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
  const [anglePreset, setAnglePreset] = useState<"iso" | "front" | "top">("iso");
  const pl = lang === "pl";

  const orbitStateRef = useRef({
    yaw: 0.58,
    pitch: 0.42,
    distance: 6.2,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const castShadowRef = useRef(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envTex: THREE.Texture | null = null;
    let ro: ResizeObserver | null = null;
    let dirty = true;
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      const t = window.setTimeout(() => setContextLost(true), 0);
      return () => window.clearTimeout(t);
    }

    const software = isSoftwareGl(renderer);
    castShadowRef.current = !software;
    renderer.setPixelRatio(software ? 1 : Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !software;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("data-canvas-3d", "configurator");
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6ecf4);
    scene.fog = new THREE.FogExp2(0xe6ecf4, 0.028);
    sceneRef.current = scene;

    pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(40, 1.5, 0.1, 60);

    const floorGeo = new THREE.CircleGeometry(3.6, 56);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xcfd8e3,
      roughness: 0.88,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.01;
    floorMesh.receiveShadow = !software;
    scene.add(floorMesh);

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

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.9);
    rimLight.position.set(-4.5, 4.5, -5.0);
    scene.add(rimLight);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 0.85));

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);
    modelRootRef.current = modelRoot;

    const renderNow = () => {
      rafId = 0;
      if (!dirty || !renderer) return;
      dirty = false;
      const o = orbitStateRef.current;
      const cp = Math.cos(o.pitch);
      camera.position.set(
        o.distance * cp * Math.sin(o.yaw),
        o.distance * Math.sin(o.pitch) + 0.55,
        o.distance * cp * Math.cos(o.yaw)
      );
      camera.lookAt(0, 0.65, 0);
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      dirty = true;
      if (!rafId) rafId = window.requestAnimationFrame(renderNow);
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
      orbitStateRef.current.dragging = true;
      orbitStateRef.current.lastX = e.clientX;
      orbitStateRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      const o = orbitStateRef.current;
      if (!o.dragging) return;
      const dx = e.clientX - o.lastX;
      const dy = e.clientY - o.lastY;
      o.lastX = e.clientX;
      o.lastY = e.clientY;
      o.yaw -= dx * 0.008;
      o.pitch = Math.max(0.12, Math.min(1.25, o.pitch + dy * 0.006));
      requestRender();
    };
    const onUp = () => {
      orbitStateRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitStateRef.current.distance = Math.max(
        3.6,
        Math.min(10.5, orbitStateRef.current.distance + e.deltaY * 0.004)
      );
      requestRender();
    };

    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      dom.removeEventListener("webglcontextlost", onLost);
      dom.removeEventListener("webglcontextrestored", onRestored);
      dom.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
      if (modelRootRef.current) disposeObjectTree(modelRootRef.current);
      floorGeo.dispose();
      floorMat.dispose();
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
    let built: THREE.Group;
    if (activeTab === "kitchen") built = buildKitchenGroup(kitchen, shadows);
    else if (activeTab === "windows") built = buildWindowsGroup(windows, shadows);
    else if (activeTab === "solar") built = buildSolarGroup(solar, shadows);
    else built = buildTurnkeyGroup(turnkey, shadows);

    root.add(built);
    requestRenderRef.current();
  }, [activeTab, kitchen, windows, solar, turnkey]);

  const setPreset = (preset: "iso" | "front" | "top") => {
    setAnglePreset(preset);
    if (preset === "iso") {
      orbitStateRef.current.yaw = 0.58;
      orbitStateRef.current.pitch = 0.42;
      orbitStateRef.current.distance = 6.2;
    } else if (preset === "front") {
      orbitStateRef.current.yaw = 0;
      orbitStateRef.current.pitch = 0.2;
      orbitStateRef.current.distance = 5.8;
    } else {
      orbitStateRef.current.yaw = 0.15;
      orbitStateRef.current.pitch = 1.15;
      orbitStateRef.current.distance = 6.4;
    }
    requestRenderRef.current();
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-[#e6ecf4]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141923] px-3.5 py-2.5 sm:px-4 text-xs">
        <span className="font-bold text-slate-900 dark:text-[#F4F5F7]">
          {pl ? "Podgląd 3D · przeciągnij, aby obrócić" : "Live 3D Preview · drag to orbit"}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {(["iso", "front", "top"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreset(p)}
              className={`min-h-[28px] rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors ${
                anglePreset === p
                  ? "bg-slate-950 text-white"
                  : "bg-slate-100 dark:bg-[#1A2130] text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-200"
              }`}
            >
              {p === "iso" ? (pl ? "3D Izo" : "3D Iso") : p === "front" ? "Front" : pl ? "Z góry" : "Top"}
            </button>
          ))}
          <button
            type="button"
            aria-label={pl ? "Resetuj kamerę" : "Reset camera"}
            onClick={() => setPreset("iso")}
            className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-500 dark:text-[#9CA6B8] hover:text-slate-950"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {contextLost ? (
        <div className="flex h-[250px] sm:h-[310px] items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-[#9CA6B8]">
          {pl
            ? "Podgląd 3D niedostępny w tym trybie karty graficznej — konfiguracja i wycena działają w pełni poniżej."
            : "3D viewport unavailable in current graphics mode — configuration and pricing remain active below."}
        </div>
      ) : (
        <div
          ref={containerRef}
          data-testid="configurator-3d-canvas"
          className="h-[250px] sm:h-[310px] w-full cursor-grab active:cursor-grabbing"
        />
      )}
    </div>
  );
}
