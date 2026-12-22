"use client";

import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { cn } from "@/lib/utils";

export interface BotanicalStage3DProps {
  modelUrl: string;
  variant: "hero" | "process";
  progressRef?: MutableRefObject<number>;
  className?: string;
}

interface LightingPalette {
  exposure: number;
  envIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
  shadowColor: string;
  shadowOpacity: number;
  pedestalColor: string;
  pedestalBevelColor: string;
  dustColor: string;
}

const LIGHT_PALETTE_HERO: LightingPalette = {
  exposure: 1.02,
  envIntensity: 0.56,
  hemiSky: "#fffaf2",
  hemiGround: "#d4c8b8",
  hemiIntensity: 0.78,
  keyColor: "#fff4e2",
  keyIntensity: 2.35,
  rimColor: "#f6d8b9",
  rimIntensity: 0.95,
  shadowColor: "#4b4136",
  shadowOpacity: 0.18,
  pedestalColor: "#e3dacd",
  pedestalBevelColor: "#d5c9b8",
  dustColor: "#e6cfa8",
};

const DARK_PALETTE_HERO: LightingPalette = {
  exposure: 0.98,
  envIntensity: 0.42,
  hemiSky: "#e6e2da",
  hemiGround: "#282927",
  hemiIntensity: 0.52,
  keyColor: "#fff1db",
  keyIntensity: 2.05,
  rimColor: "#e6ccb2",
  rimIntensity: 1.35,
  shadowColor: "#0c0d0c",
  shadowOpacity: 0.3,
  pedestalColor: "#343735",
  pedestalBevelColor: "#2c2f2d",
  dustColor: "#d8c3a5",
};

const LIGHT_PALETTE_PROCESS: LightingPalette = {
  ...LIGHT_PALETTE_HERO,
  pedestalColor: "#3a342e",
  pedestalBevelColor: "#4b433b",
};

const DARK_PALETTE_PROCESS: LightingPalette = {
  ...DARK_PALETTE_HERO,
  pedestalColor: "#202824",
  pedestalBevelColor: "#2b3630",
};

const TEXTURE_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "alphaMap",
  "aoMap",
  "bumpMap",
  "emissiveMap",
] as const;

const ANISO_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
] as const;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function isDarkMode(): boolean {
  return document.documentElement.classList.contains("dark");
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a subtle matte mineral/travertine texture in neutral near-white
 * so material.color can cleanly tint it for both light and dark modes.
 */
function createStoneTexture(variant: "hero" | "process"): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const rand = seededRandom(variant === "hero" ? 4219 : 7823);
    ctx.fillStyle = "#f2f0ec";
    ctx.fillRect(0, 0, size, size);

    // Subtle horizontal mineral veins for travertine/basalt character
    const veinCount = variant === "hero" ? 48 : 36;
    for (let i = 0; i < veinCount; i++) {
      const y = rand() * size;
      const h = 1 + rand() * 3.5;
      const alpha = variant === "hero" ? 0.03 + rand() * 0.05 : 0.04 + rand() * 0.06;
      const dark = rand() > 0.35;
      ctx.fillStyle = dark
        ? `rgba(80, 74, 66, ${alpha.toFixed(3)})`
        : `rgba(255, 253, 248, ${(alpha * 0.9).toFixed(3)})`;
      ctx.fillRect(0, y, size, h);
    }

    // Fine mineral speckles
    const grainCount = 2600;
    for (let i = 0; i < grainCount; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = rand() > 0.85 ? 1.5 : 1;
      const alpha = 0.02 + rand() * 0.045;
      ctx.fillStyle =
        rand() > 0.45
          ? `rgba(60, 56, 50, ${alpha.toFixed(3)})`
          : `rgba(255, 255, 252, ${alpha.toFixed(3)})`;
      ctx.fillRect(x, y, r, r);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(variant === "hero" ? 2 : 1.5, variant === "hero" ? 2 : 1.5);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft circular sprite for warm dust motes (no harsh edges or neon glow).
 */
function createDustSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.45, "rgba(255, 255, 255, 0.55)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      if (obj.geometry) {
        geometries.add(obj.geometry);
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        const record = mat as unknown as Record<string, unknown>;
        for (const key of TEXTURE_KEYS) {
          const tex = record[key];
          if (tex instanceof THREE.Texture) {
            textures.add(tex);
          }
        }
      }
    }
  });

  textures.forEach((tex) => tex.dispose());
  materials.forEach((mat) => mat.dispose());
  geometries.forEach((geo) => geo.dispose());
}

export function BotanicalStage3D({
  modelUrl,
  variant,
  progressRef,
  className,
}: BotanicalStage3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setFailed(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setFailed(true);
      return;
    }

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDarkMode() ? 0.98 : 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.className = "block h-full w-full opacity-0 transition-opacity duration-700 ease-out";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    // Physical studio IBL via PMREM + RoomEnvironment.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    let targetLookY = variant === "hero" ? 1.05 : 1.05;
    let narrowFactor = 1;

    // Raking morning studio sunlight setup.
    const hemiLight = new THREE.HemisphereLight(0xfff6e8, 0xcbbba6, 0.52);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffefd4, 2.35);
    keyLight.position.set(3.6, 4.6, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 16.0;
    keyLight.shadow.camera.left = -2.6;
    keyLight.shadow.camera.right = 2.6;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 3;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf0c4a0, 1.15);
    rimLight.position.set(-3.4, 3.2, -4.0);
    scene.add(rimLight);

    // Architectural pedestal grounded beneath y = 0 so objects rest with physical weight.
    const pedestalGroup = new THREE.Group();
    const stoneTexture = createStoneTexture(variant);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: variant === "hero" ? 0xdcd2c4 : 0x3a342e,
      map: stoneTexture,
      roughness: variant === "hero" ? 0.86 : 0.78,
      metalness: variant === "hero" ? 0.02 : 0.05,
    });
    const pedestalBevelMat = new THREE.MeshStandardMaterial({
      color: variant === "hero" ? 0xcfc3b3 : 0x4b433b,
      map: stoneTexture,
      roughness: variant === "hero" ? 0.88 : 0.74,
      metalness: variant === "hero" ? 0.02 : 0.06,
    });

    if (variant === "hero") {
      // Travertine low auxiliary side table (y = -0.18 to 0.00).
      const baseGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.06, 64);
      const baseMesh = new THREE.Mesh(baseGeo, pedestalBevelMat);
      baseMesh.position.y = -0.15;
      baseMesh.receiveShadow = true;
      baseMesh.castShadow = true;
      pedestalGroup.add(baseMesh);

      const topGeo = new THREE.CylinderGeometry(1.34, 1.34, 0.12, 64);
      const topMesh = new THREE.Mesh(topGeo, pedestalMat);
      topMesh.position.y = -0.06;
      topMesh.receiveShadow = true;
      topMesh.castShadow = true;
      pedestalGroup.add(topMesh);
    } else {
      // Low dark walnut / matte basalt architectural plinth (y = -0.22 to 0.00).
      const plinthGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.204, 64);
      const plinthMesh = new THREE.Mesh(plinthGeo, pedestalMat);
      plinthMesh.position.y = -0.118;
      plinthMesh.receiveShadow = true;
      plinthMesh.castShadow = true;
      pedestalGroup.add(plinthMesh);

      const bevelGeo = new THREE.CylinderGeometry(1.155, 1.18, 0.016, 64);
      const bevelMesh = new THREE.Mesh(bevelGeo, pedestalBevelMat);
      bevelMesh.position.y = -0.008;
      bevelMesh.receiveShadow = true;
      bevelMesh.castShadow = true;
      pedestalGroup.add(bevelMesh);
    }
    scene.add(pedestalGroup);

    // Contact shadow plane seated directly beneath the pedestal.
    const shadowGeo = new THREE.PlaneGeometry(8.5, 8.5);
    const shadowMat = new THREE.ShadowMaterial({
      color: 0x26302c,
      opacity: 0.22,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = variant === "hero" ? -0.18 : -0.22;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // Subtle floating solar dust motes (hero only).
    const dustCount = 32;
    let dustPoints: THREE.Points | null = null;
    let dustGeo: THREE.BufferGeometry | null = null;
    let dustMat: THREE.PointsMaterial | null = null;
    let dustTex: THREE.CanvasTexture | null = null;
    let dustBase: Float32Array | null = null;
    let dustPhase: Float32Array | null = null;

    if (variant === "hero") {
      const rand = seededRandom(9031);
      const positions = new Float32Array(dustCount * 3);
      dustBase = new Float32Array(dustCount * 3);
      dustPhase = new Float32Array(dustCount * 2);

      for (let i = 0; i < dustCount; i++) {
        const angle = rand() * Math.PI * 2;
        const radius = 0.55 + rand() * 1.15;
        const x = Math.cos(angle) * radius;
        const y = 0.12 + rand() * 2.45;
        const z = Math.sin(angle) * radius * 0.78;
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
        dustBase[i * 3] = x;
        dustBase[i * 3 + 1] = y;
        dustBase[i * 3 + 2] = z;
        dustPhase[i * 2] = rand() * Math.PI * 2;
        dustPhase[i * 2 + 1] = 0.18 + rand() * 0.24;
      }

      dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      dustTex = createDustSpriteTexture();
      dustMat = new THREE.PointsMaterial({
        size: 0.056,
        map: dustTex,
        color: 0xe6cfa8,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        sizeAttenuation: true,
      });
      dustPoints = new THREE.Points(dustGeo, dustMat);
      scene.add(dustPoints);
    }

    const modelPivot = new THREE.Group();
    scene.add(modelPivot);

    const getPalette = (dark: boolean): LightingPalette => {
      if (variant === "hero") {
        return dark ? DARK_PALETTE_HERO : LIGHT_PALETTE_HERO;
      }
      return dark ? DARK_PALETTE_PROCESS : LIGHT_PALETTE_PROCESS;
    };

    let currentBaseRimIntensity = getPalette(isDarkMode()).rimIntensity;
    let currentBaseKeyIntensity = getPalette(isDarkMode()).keyIntensity;

    const applyTheme = (dark: boolean) => {
      const p = getPalette(dark);
      renderer.toneMappingExposure = p.exposure;
      scene.environmentIntensity = p.envIntensity;

      hemiLight.color.set(p.hemiSky);
      hemiLight.groundColor.set(p.hemiGround);
      hemiLight.intensity = p.hemiIntensity;

      keyLight.color.set(p.keyColor);
      keyLight.intensity = p.keyIntensity;

      rimLight.color.set(p.rimColor);
      rimLight.intensity = p.rimIntensity;

      shadowMat.color.set(p.shadowColor);
      shadowMat.opacity = p.shadowOpacity;

      pedestalMat.color.set(p.pedestalColor);
      pedestalBevelMat.color.set(p.pedestalBevelColor);

      if (dustMat) {
        dustMat.color.set(p.dustColor);
      }
      currentBaseKeyIntensity = p.keyIntensity;
      currentBaseRimIntensity = p.rimIntensity;
    };

    applyTheme(isDarkMode());

    let smoothProgress = clamp01(progressRef?.current ?? 0);
    let lastRenderedProgress = -1;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let elapsed = 0;
    let modelLoaded = false;
    let revealed = false;
    let cancelled = false;

    // Pre-allocated colors for zero-allocation scroll-driven daylight shift.
    const keyColorAct1 = new THREE.Color("#fff0d8"); // Warm morning ivory
    const keyColorAct2 = new THREE.Color("#f6f8f4"); // Crisp balanced daylight
    const keyColorAct3 = new THREE.Color("#f2b98b"); // Golden-amber rim contrast
    const rimColorBase = new THREE.Color("#f0c4a0");
    const rimColorWarm = new THREE.Color("#f4b581");
    const tempKeyColor = new THREE.Color();
    const tempRimColor = new THREE.Color();

    const applyHeroFraming = () => {
      const dist = 5.95 * narrowFactor;
      const elev = targetLookY + 0.42;
      camera.position.set(0, elev, dist);
      camera.lookAt(0, targetLookY, 0);
      keyLight.position.set(3.5, 4.4, 2.7);
      rimLight.position.set(-3.2, 3.1, -3.6);
    };

    const applyProcessPose = (p: number) => {
      const clamped = clamp01(p);
      // Full ~215° azimuthal orbit around the ceramic vessel (-0.45 rad -> +3.30 rad).
      const orbitAngle = lerp(-0.45, 3.3, clamped);
      const midArc = Math.sin(clamped * Math.PI);

      // Gentle camera dolly-in & elevation arc across 0 -> 0.5 -> 1.0 (start ~7.45 -> mid ~6.70 -> end ~6.95).
      const dist = (lerp(7.45, 6.95, clamped) - midArc * 0.5) * narrowFactor;
      const elev = lerp(1.22, 1.58, clamped) + midArc * 0.22;

      camera.position.set(
        Math.sin(orbitAngle) * dist,
        elev,
        Math.cos(orbitAngle) * dist,
      );
      camera.lookAt(0, targetLookY, 0);
      modelPivot.rotation.set(0, 0, 0);

      // Raking daylight sweep rotating with the orbit so the vessel stays sculpted.
      const lightAngle = orbitAngle + lerp(0.95, 1.38, clamped);
      const lightElev = lerp(4.4, 3.35, clamped) + midArc * 0.45;
      keyLight.position.set(
        Math.sin(lightAngle) * 4.6,
        lightElev,
        Math.cos(lightAngle) * 4.6,
      );

      // Golden-amber rim counter-light opposite the key for Act 3 dark-forest separation.
      const rimAngle = orbitAngle - lerp(2.1, 2.5, clamped);
      rimLight.position.set(
        Math.sin(rimAngle) * 4.2,
        lerp(2.6, 3.5, clamped),
        Math.cos(rimAngle) * 4.2,
      );

      // Smooth key-light hue shift: #fff0d8 (Act 1) -> #f6f8f4 (Act 2) -> #f2b98b (Act 3).
      if (clamped <= 0.5) {
        tempKeyColor.lerpColors(keyColorAct1, keyColorAct2, smoothstep(0.05, 0.5, clamped));
      } else {
        tempKeyColor.lerpColors(keyColorAct2, keyColorAct3, smoothstep(0.5, 0.96, clamped));
      }
      keyLight.color.copy(tempKeyColor);

      const act3Warmth = smoothstep(0.55, 0.96, clamped);
      tempRimColor.lerpColors(rimColorBase, rimColorWarm, act3Warmth);
      rimLight.color.copy(tempRimColor);

      keyLight.intensity = currentBaseKeyIntensity * lerp(1.0, 1.08, act3Warmth);
      rimLight.intensity = currentBaseRimIntensity * lerp(0.95, 1.75, act3Warmth);
    };

    const renderOnce = () => {
      renderer.render(scene, camera);
    };

    const revealCanvas = () => {
      if (revealed || cancelled) return;
      revealed = true;
      canvas.classList.remove("opacity-0");
      canvas.classList.add("opacity-100");
    };

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const aspect = width / height;
      camera.aspect = aspect;
      narrowFactor =
        aspect < 0.85
          ? Math.min(1.85, 0.85 / Math.max(0.45, aspect))
          : 1;

      if (variant === "hero") {
        applyHeroFraming();
      } else {
        applyProcessPose(smoothProgress);
      }

      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      if (modelLoaded) {
        renderOnce();
      }
    };

    resize();

    const resizeObserver = new ResizeObserver(() => {
      resize();
    });
    resizeObserver.observe(container);

    const themeObserver = new MutationObserver(() => {
      applyTheme(isDarkMode());
      if (variant === "process") {
        applyProcessPose(smoothProgress);
      }
      if (modelLoaded) {
        renderOnce();
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const onPointerMove = (e: PointerEvent) => {
      if (variant !== "hero") return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerTargetX = Math.max(-1, Math.min(1, nx));
      pointerTargetY = Math.max(-1, Math.min(1, ny));
    };

    const onPointerLeave = () => {
      pointerTargetX = 0;
      pointerTargetY = 0;
    };

    if (variant === "hero" && !prefersReduced) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("pointerleave", onPointerLeave);
    }

    let rafId = 0;
    let revealRafId = 0;
    let lastTime = performance.now();
    let isVisible = true;
    let isRunning = false;

    const tick = (now: number) => {
      if (!isVisible || cancelled) {
        isRunning = false;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (variant === "hero") {
        if (!prefersReduced) {
          const damp = 1 - Math.exp(-dt * 4.5);
          pointerX = lerp(pointerX, pointerTargetX, damp);
          pointerY = lerp(pointerY, pointerTargetY, damp);

          modelPivot.rotation.y = Math.sin(elapsed * 0.22) * 0.08 + pointerX * 0.14;
          modelPivot.rotation.x = pointerY * 0.045;

          // Drift warm dust motes gently around the plant.
          if (dustGeo && dustBase && dustPhase) {
            const posAttr = dustGeo.getAttribute("position") as THREE.BufferAttribute;
            const arr = posAttr.array as Float32Array;
            for (let i = 0; i < dustCount; i++) {
              const phase = dustPhase[i * 2];
              const speed = dustPhase[i * 2 + 1];
              const bx = dustBase[i * 3];
              const by = dustBase[i * 3 + 1];
              const bz = dustBase[i * 3 + 2];
              arr[i * 3] = bx + Math.sin(elapsed * speed + phase) * 0.14;
              arr[i * 3 + 1] = by + Math.sin(elapsed * speed * 0.72 + phase * 1.4) * 0.11;
              arr[i * 3 + 2] = bz + Math.cos(elapsed * speed * 0.85 + phase) * 0.1;
            }
            posAttr.needsUpdate = true;
          }
        }
        renderOnce();
      } else {
        // Scroll-driven orbit/dolly ALWAYS tracks progressRef.current, even under reduced motion.
        const targetProgress = clamp01(progressRef?.current ?? 0);
        if (prefersReduced) {
          smoothProgress = targetProgress;
        } else {
          const lerpFactor = 1 - Math.exp(-dt * 7.5);
          smoothProgress = lerp(smoothProgress, targetProgress, lerpFactor);
          if (Math.abs(targetProgress - smoothProgress) < 0.00025) {
            smoothProgress = targetProgress;
          }
        }

        if (Math.abs(smoothProgress - lastRenderedProgress) > 0.0001) {
          lastRenderedProgress = smoothProgress;
          applyProcessPose(smoothProgress);
          renderOnce();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      // Allow process loop even when prefersReduced is true so scroll-synced orbit always runs.
      const allowLoop = variant === "process" || !prefersReduced;
      if (!allowLoop || isRunning || !isVisible || !modelLoaded || cancelled) {
        return;
      }
      isRunning = true;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      isRunning = false;
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisible = entry.isIntersecting;
        if (isVisible) {
          if (!modelLoaded) return;
          if (variant === "process" || !prefersReduced) {
            startLoop();
          } else {
            renderOnce();
          }
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const loader = new GLTFLoader();

    loader.load(
      modelUrl,
      (gltf) => {
        const rawModel = gltf.scene;
        if (cancelled) {
          disposeObjectTree(rawModel);
          return;
        }

        rawModel.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(rawModel);
        const rawSize = new THREE.Vector3();
        const rawCenter = new THREE.Vector3();
        rawBox.getSize(rawSize);
        rawBox.getCenter(rawCenter);

        const targetHeight = 2.45;
        const maxWidth = 2.55;
        let scale = rawSize.y > 0.0001 ? targetHeight / rawSize.y : 1;
        const maxHoriz = Math.max(rawSize.x, rawSize.z);
        if (maxHoriz > 0.0001 && maxHoriz * scale > maxWidth) {
          scale = maxWidth / maxHoriz;
        }

        const normalizationGroup = new THREE.Group();
        normalizationGroup.add(rawModel);
        normalizationGroup.scale.setScalar(scale);
        normalizationGroup.position.set(
          -rawCenter.x * scale,
          -rawBox.min.y * scale,
          -rawCenter.z * scale,
        );

        normalizationGroup.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          child.castShadow = true;
          child.receiveShadow = true;

          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];

          for (const mat of mats) {
            if (!mat) continue;
            const record = mat as unknown as Record<string, unknown>;

            for (const key of ANISO_KEYS) {
              const tex = record[key];
              if (tex instanceof THREE.Texture) {
                tex.anisotropy = maxAnisotropy;
              }
            }

            if (mat instanceof THREE.MeshStandardMaterial) {
              const isCutout =
                mat.alphaTest > 0 || mat.transparent || Boolean(mat.alphaMap);
              if (isCutout) {
                mat.side = THREE.DoubleSide;
                if (mat.alphaTest <= 0) {
                  mat.alphaTest = 0.45;
                }
                mat.needsUpdate = true;
              }
            }
          }
        });

        modelPivot.add(normalizationGroup);
        modelPivot.updateMatrixWorld(true);

        targetLookY = variant === "hero" ? 1.02 : 1.05;
        modelLoaded = true;

        if (variant === "hero") {
          applyHeroFraming();
        } else {
          smoothProgress = clamp01(progressRef?.current ?? 0);
          lastRenderedProgress = smoothProgress;
          applyProcessPose(smoothProgress);
        }

        renderOnce();
        revealRafId = window.requestAnimationFrame(() => {
          revealCanvas();
        });

        if ((variant === "process" || !prefersReduced) && isVisible) {
          startLoop();
        }
      },
      undefined,
      () => {
        if (!cancelled) {
          setFailed(true);
        }
      },
    );

    return () => {
      cancelled = true;
      stopLoop();
      if (revealRafId) {
        window.cancelAnimationFrame(revealRafId);
        revealRafId = 0;
      }
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      if (variant === "hero" && !prefersReduced) {
        window.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("pointerleave", onPointerLeave);
      }

      disposeObjectTree(modelPivot);
      disposeObjectTree(pedestalGroup);
      stoneTexture.dispose();

      if (dustPoints) {
        scene.remove(dustPoints);
      }
      dustGeo?.dispose();
      dustMat?.dispose();
      dustTex?.dispose();

      scene.environment = null;
      roomEnv.dispose();
      envRT.dispose();
      pmrem.dispose();

      shadowGeo.dispose();
      shadowMat.dispose();

      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [modelUrl, variant, progressRef]);

  if (failed) {
    return (
      <div
        className={cn("min-h-[260px] w-full", className)}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative min-h-[260px] w-full select-none", className)}
      aria-hidden="true"
    />
  );
}
