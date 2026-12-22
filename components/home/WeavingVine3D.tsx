"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/* -------------------------------------------------------------------------- */
/*  Constants & palettes (calm botanical world, light + html.dark synced)     */
/* -------------------------------------------------------------------------- */

const DESKTOP_MIN_WIDTH = 1024;
const STEM_RINGS = 340;
const STEM_RADIAL = 10;
const RUNNER_RINGS = 360;
const RUNNER_RADIAL = 6;

const INITIAL_PROGRESS = 0.135;
const CAMERA_Y_TOP = 10.5;
const CAMERA_Y_BOTTOM = -51.5;

interface VinePalette {
  stem: number;
  leafPrimary: number;
  leafLight: number;
  leafDark: number;
  bud: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  envIntensity: number;
  exposure: number;
}

const LIGHT_PALETTE: VinePalette = {
  stem: 0x425e4f,
  leafPrimary: 0x527762,
  leafLight: 0x6c927d,
  leafDark: 0x3f5c4c,
  bud: 0xc97d5a,
  keyColor: 0xfff6ea,
  keyIntensity: 2.35,
  hemiSky: 0xf1f6f1,
  hemiGround: 0x9b8a77,
  hemiIntensity: 1.05,
  rimColor: 0xf4d7be,
  rimIntensity: 0.9,
  envIntensity: 0.68,
  exposure: 1.04,
};

const DARK_PALETTE: VinePalette = {
  stem: 0x557563,
  leafPrimary: 0x608671,
  leafLight: 0x7ca18c,
  leafDark: 0x476555,
  bud: 0xdf9a78,
  keyColor: 0xf4eee6,
  keyIntensity: 2.15,
  hemiSky: 0x8ea398,
  hemiGround: 0x2c2b28,
  hemiIntensity: 0.92,
  rimColor: 0xe6be9e,
  rimIntensity: 1.05,
  envIntensity: 0.56,
  exposure: 1.08,
};

/* -------------------------------------------------------------------------- */
/*  Math helpers (allocation-free)                                            */
/* -------------------------------------------------------------------------- */

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function computeCameraZ(aspect: number): number {
  // Keep sweeping ±10.8 vine framed gracefully on 1024px through ultrawide
  if (aspect >= 1.56) return 21.4;
  if (aspect >= 1.42) return 22.8;
  return Math.min(24.4, 22.8 + (1.42 - Math.max(1.0, aspect)) * 4.8);
}

/* -------------------------------------------------------------------------- */
/*  Parallel-transport frames along the 3D Catmull-Rom spline                 */
/* -------------------------------------------------------------------------- */

interface SplineFrameSet {
  points: THREE.Vector3[];
  tangents: THREE.Vector3[];
  normals: THREE.Vector3[];
  binormals: THREE.Vector3[];
}

function buildParallelTransportFrames(
  curve: THREE.CatmullRomCurve3,
  segments: number
): SplineFrameSet {
  const count = segments + 1;
  const points: THREE.Vector3[] = new Array(count);
  const tangents: THREE.Vector3[] = new Array(count);
  const normals: THREE.Vector3[] = new Array(count);
  const binormals: THREE.Vector3[] = new Array(count);

  for (let i = 0; i < count; i += 1) {
    const u = i / segments;
    points[i] = curve.getPointAt(u);
    tangents[i] = curve.getTangentAt(u).normalize();
  }

  // Seed initial normal perpendicular to tangent[0], biased toward camera +Z
  const ref = new THREE.Vector3(0, 0, 1);
  if (Math.abs(tangents[0].dot(ref)) > 0.92) {
    ref.set(1, 0, 0);
  }
  const n0 = new THREE.Vector3().copy(ref).addScaledVector(tangents[0], -tangents[0].dot(ref)).normalize();
  normals[0] = n0;
  binormals[0] = new THREE.Vector3().crossVectors(tangents[0], n0).normalize();

  const q = new THREE.Quaternion();
  for (let i = 1; i < count; i += 1) {
    const prevT = tangents[i - 1];
    const currT = tangents[i];
    q.setFromUnitVectors(prevT, currT);
    const nextN = normals[i - 1].clone().applyQuaternion(q);
    // Re-orthogonalize to kill floating-point drift over 360 rings
    nextN.addScaledVector(currT, -currT.dot(nextN)).normalize();
    normals[i] = nextN;
    binormals[i] = new THREE.Vector3().crossVectors(currT, nextN).normalize();
  }

  return { points, tangents, normals, binormals };
}

/* -------------------------------------------------------------------------- */
/*  Pre-allocated tapered tubular BufferGeometry (strict top -> bottom draw)  */
/* -------------------------------------------------------------------------- */

function buildTaperedTubeGeometry(
  frames: SplineFrameSet,
  rings: number,
  radialSegments: number,
  radiusFn: (u: number, theta: number) => number,
  offsetFn?: (u: number, n: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3) => void
): THREE.BufferGeometry {
  const ringStride = radialSegments + 1; // duplicate seam vertex for smooth UV & normals
  const vertCount = (rings + 1) * ringStride;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint32Array(rings * radialSegments * 6);

  const center = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const radialDir = new THREE.Vector3();

  for (let i = 0; i <= rings; i += 1) {
    const u = i / rings;
    center.copy(frames.points[i]);
    const n = frames.normals[i];
    const b = frames.binormals[i];

    if (offsetFn) {
      offsetFn(u, n, b, offset);
      center.add(offset);
    }

    for (let j = 0; j <= radialSegments; j += 1) {
      const sIdx = j === radialSegments ? 0 : j;
      const theta = (sIdx / radialSegments) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      radialDir
        .set(
          n.x * cosT + b.x * sinT,
          n.y * cosT + b.y * sinT,
          n.z * cosT + b.z * sinT
        )
        .normalize();

      const r = radiusFn(u, theta);
      const vIdx = i * ringStride + j;
      const p3 = vIdx * 3;
      positions[p3] = center.x + radialDir.x * r;
      positions[p3 + 1] = center.y + radialDir.y * r;
      positions[p3 + 2] = center.z + radialDir.z * r;

      normals[p3] = radialDir.x;
      normals[p3 + 1] = radialDir.y;
      normals[p3 + 2] = radialDir.z;

      const u2 = vIdx * 2;
      uvs[u2] = j / radialSegments;
      uvs[u2 + 1] = u;
    }
  }

  let ptr = 0;
  for (let i = 0; i < rings; i += 1) {
    const rowA = i * ringStride;
    const rowB = (i + 1) * ringStride;
    for (let j = 0; j < radialSegments; j += 1) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j + 1;
      const d = rowB + j;
      indices[ptr] = a;
      indices[ptr + 1] = b;
      indices[ptr + 2] = d;
      indices[ptr + 3] = b;
      indices[ptr + 4] = c;
      indices[ptr + 5] = d;
      ptr += 6;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.setDrawRange(0, 0);
  return geo;
}

/* -------------------------------------------------------------------------- */
/*  Bespoke curved 3D botanical prototypes (no flat 2D planes!)               */
/* -------------------------------------------------------------------------- */

function createHeartleafGeometry(): THREE.BufferGeometry {
  // Authentic cordate philodendron leaf: rear notched heart lobes, V-fold midrib,
  // graceful arch & drip-tip droop, subtle margin undulation.
  const lenSegs = 18;
  const widSegs = 12;
  const bladeLen = 1.88;
  const maxHalfW = 0.78;

  const vertCount = (lenSegs + 1) * (widSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint16Array(lenSegs * widSegs * 6);

  let vPtr = 0;
  let uvPtr = 0;

  for (let i = 0; i <= lenSegs; i += 1) {
    const u = i / lenSegs;
    const widthCurve =
      Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.56))), 0.84) *
      (1 - 0.16 * Math.pow(u, 2.1));
    const halfW = Math.max(0.004, widthCurve * maxHalfW);

    for (let j = 0; j <= widSegs; j += 1) {
      const v = (j / widSegs) * 2 - 1; // -1 .. +1
      const s = Math.abs(v);

      // Gentle cordate notch pullback forming soft rounded rear heart lobes
      const baseEnv = Math.pow(1 - u, 3.1);
      const lobePull = 0.28 * baseEnv * Math.sin(s * Math.PI * 0.92);
      const xCurve = 0.055 * u * u;
      const x = v * halfW + xCurve;
      const y = u * bladeLen - lobePull;

      // Sculptural 3D V-fold along midrib + longitudinal arch + soft outer margin curl
      const vFold = Math.pow(s, 1.15) * 0.26 * (0.34 + 0.66 * Math.sin(u * Math.PI));
      const arch = 0.14 * Math.sin(u * Math.PI * 0.86) - 0.54 * Math.pow(u, 2.02);
      const edgeCurl = -0.055 * Math.pow(s, 2.6) * Math.sin(u * Math.PI * 0.95);
      const wave = 0.022 * Math.sin(u * Math.PI * 3.0) * s * s;
      const z = arch + vFold + edgeCurl + wave;

      positions[vPtr] = x;
      positions[vPtr + 1] = y;
      positions[vPtr + 2] = z;
      vPtr += 3;

      uvs[uvPtr] = j / widSegs;
      uvs[uvPtr + 1] = u;
      uvPtr += 2;
    }
  }

  let iPtr = 0;
  const stride = widSegs + 1;
  for (let i = 0; i < lenSegs; i += 1) {
    for (let j = 0; j < widSegs; j += 1) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      indices[iPtr] = a;
      indices[iPtr + 1] = b;
      indices[iPtr + 2] = d;
      indices[iPtr + 3] = b;
      indices[iPtr + 4] = c;
      indices[iPtr + 5] = d;
      iPtr += 6;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function createEucalyptusGeometry(): THREE.BufferGeometry {
  // Slender elongated olive/eucalyptus blade with cupped curvature, twist & droop
  const lenSegs = 16;
  const widSegs = 8;
  const bladeLen = 1.92;
  const maxHalfW = 0.34;

  const vertCount = (lenSegs + 1) * (widSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint16Array(lenSegs * widSegs * 6);

  let vPtr = 0;
  let uvPtr = 0;

  for (let i = 0; i <= lenSegs; i += 1) {
    const u = i / lenSegs;
    const widthCurve = Math.max(0.004, Math.sin(Math.PI * Math.pow(u, 0.72)));
    const halfW = widthCurve * maxHalfW;
    const twist = 0.28 * (u - 0.14);
    const cosTw = Math.cos(twist);
    const sinTw = Math.sin(twist);

    for (let j = 0; j <= widSegs; j += 1) {
      const v = (j / widSegs) * 2 - 1;
      const s = Math.abs(v);

      const rawX = v * halfW;
      const cup = 0.14 * s * s * Math.sin(u * Math.PI);
      const arch = 0.1 * Math.sin(u * Math.PI * 0.8) - 0.42 * Math.pow(u, 1.88);
      const rawZ = cup + 0.018 * Math.sin(u * Math.PI * 2.5) * v;

      // Subtle living helical twist along the blade axis
      const x = rawX * cosTw - rawZ * sinTw + 0.045 * u * u;
      const z = rawX * sinTw + rawZ * cosTw + arch;
      const y = u * bladeLen;

      positions[vPtr] = x;
      positions[vPtr + 1] = y;
      positions[vPtr + 2] = z;
      vPtr += 3;

      uvs[uvPtr] = j / widSegs;
      uvs[uvPtr + 1] = u;
      uvPtr += 2;
    }
  }

  let iPtr = 0;
  const stride = widSegs + 1;
  for (let i = 0; i < lenSegs; i += 1) {
    for (let j = 0; j < widSegs; j += 1) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride + 1;
      const d = a + stride;
      indices[iPtr] = a;
      indices[iPtr + 1] = b;
      indices[iPtr + 2] = d;
      indices[iPtr + 3] = b;
      indices[iPtr + 4] = c;
      indices[iPtr + 5] = d;
      iPtr += 6;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

function createPetioleGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3(0.02, 0.24, 0.05),
    new THREE.Vector3(0.0, 0.48, 0.02),
  ]);
  return new THREE.TubeGeometry(curve, 8, 0.026, 6, false);
}

function createBudGeometry(): THREE.BufferGeometry {
  // Plump organic teardrop terracotta bud profile
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const r =
      t === 0
        ? 0.045
        : t === 1
          ? 0.002
          : Math.max(0.002, Math.sin(Math.pow(t, 0.64) * Math.PI) * (0.24 - 0.05 * t));
    pts.push(new THREE.Vector2(r, t * 0.68));
  }
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

function createTipShootGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.042, 0.14),
    new THREE.Vector2(0.032, 0.34),
    new THREE.Vector2(0.016, 0.56),
    new THREE.Vector2(0.002, 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  return geo;
}

/* -------------------------------------------------------------------------- */
/*  Botanical layout specification (40 leaves + 9 terracotta buds)            */
/* -------------------------------------------------------------------------- */

interface LeafNodeSpec {
  t: number;
  side: -1 | 1;
  kind: "heart" | "eucalyptus";
  tone: "primary" | "light" | "dark";
  scale: number;
  yawOffset: number;
  droop: number;
  roll: number;
  phase: number;
}

interface BudNodeSpec {
  t: number;
  side: -1 | 1;
  scale: number;
  droop: number;
  phase: number;
}

interface AnimatedNode {
  pivot: THREE.Group;
  threshold: number;
  span: number;
  twistSign: -1 | 1;
  phase: number;
  swayAmp: number;
  baseScale: number;
}

function buildLeafSpecs(): LeafNodeSpec[] {
  // 40 sculptural leaves staggered monotonically from t=0.022 (Hero top) to t=0.968 (Footer)
  const specs: LeafNodeSpec[] = [];
  const total = 40;
  for (let i = 0; i < total; i += 1) {
    const u = i / (total - 1);
    const t = 0.022 + u * 0.946;
    // Asymmetric alternating left/right rhythm with occasional gentle doublets
    const side: -1 | 1 = i % 5 === 3 ? (i % 2 === 0 ? -1 : 1) : i % 2 === 0 ? 1 : -1;
    const isHeart = i % 9 !== 2 && i % 9 !== 5 && i % 9 !== 7 && i % 9 !== 8;
    const kind: "heart" | "eucalyptus" = isHeart ? "heart" : "eucalyptus";
    const tone: "primary" | "light" | "dark" =
      kind === "eucalyptus"
        ? i % 3 === 0
          ? "primary"
          : "light"
        : i % 4 === 1
          ? "dark"
          : i % 7 === 0
            ? "light"
            : "primary";

    // Lush natural size variation: slightly larger mid-hero and mid-sections, softer near tip
    const envelope = 1.0 - 0.14 * Math.pow(u, 2.2);
    const jitter = 0.8 + ((i * 37) % 11) * 0.044;
    const scale = (kind === "heart" ? 0.92 : 0.86) * envelope * jitter;
    const yawOffset = (((i * 23) % 13) - 6) * 0.055;
    const droop = 0.34 + ((i * 19) % 9) * 0.055;
    const roll = (((i * 17) % 7) - 3) * 0.06;
    const phase = i * 1.17;

    specs.push({ t, side, kind, tone, scale, yawOffset, droop, roll, phase });
  }
  return specs;
}

const BUD_SPECS: BudNodeSpec[] = [
  { t: 0.064, side: -1, scale: 0.96, droop: 0.48, phase: 0.4 },
  { t: 0.175, side: 1, scale: 1.08, droop: 0.42, phase: 1.3 },
  { t: 0.295, side: -1, scale: 0.92, droop: 0.52, phase: 2.2 },
  { t: 0.415, side: 1, scale: 1.04, droop: 0.45, phase: 3.1 },
  { t: 0.535, side: -1, scale: 1.1, droop: 0.4, phase: 4.0 },
  { t: 0.655, side: 1, scale: 0.95, droop: 0.5, phase: 4.9 },
  { t: 0.775, side: -1, scale: 1.05, droop: 0.46, phase: 5.8 },
  { t: 0.885, side: 1, scale: 0.98, droop: 0.44, phase: 0.9 },
  { t: 0.958, side: -1, scale: 0.88, droop: 0.38, phase: 1.8 },
];

/* -------------------------------------------------------------------------- */
/*  Sweeping 3D weaving spline (Y: +22.0 -> -58.5, 80.5 world units)            */
/* -------------------------------------------------------------------------- */

function createVineSpline(): THREE.CatmullRomCurve3 {
  const controlPoints = [
    // Hero entry (starts cleanly off-screen above top edge at scrollY = 0)
    new THREE.Vector3(12.2, 22.0, -0.8),
    new THREE.Vector3(10.6, 16.5, -0.5),
    new THREE.Vector3(9.8, 10.6, 1.5),
    new THREE.Vector3(6.2, 7.6, 0.4),
    new THREE.Vector3(0.4, 4.4, -1.9), // tucks behind Hero studio card
    // #servicios: sweeps boldly left
    new THREE.Vector3(-7.6, 0.6, 1.2),
    new THREE.Vector3(-10.4, -3.6, 1.7),
    new THREE.Vector3(-6.0, -8.0, -0.3),
    // Crosses right behind service photograph
    new THREE.Vector3(2.4, -12.4, -2.3),
    new THREE.Vector3(9.8, -16.8, 1.0),
    new THREE.Vector3(10.6, -21.4, 1.6),
    // #espacio: sweeps left into calm editorial space
    new THREE.Vector3(3.2, -25.8, -1.8),
    new THREE.Vector3(-7.0, -30.0, 0.9),
    new THREE.Vector3(-10.3, -34.4, 1.5),
    // #proceso: winds gracefully right
    new THREE.Vector3(-2.4, -38.6, -2.2),
    new THREE.Vector3(7.6, -42.6, 0.9),
    new THREE.Vector3(10.0, -46.4, 1.4),
    // #recursos & #profesional -> #contacto & Footer
    new THREE.Vector3(2.0, -50.2, -1.9),
    new THREE.Vector3(-7.2, -53.8, 1.0),
    new THREE.Vector3(-3.6, -56.4, 1.1),
    new THREE.Vector3(2.4, -58.5, 0.4),
  ];

  return new THREE.CatmullRomCurve3(controlPoints, false, "catmullrom", 0.5);
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export function WeavingVine3D(): React.JSX.Element {
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let disposed = false;
    let teardownScene: (() => void) | null = null;

    const mountScene = () => {
      if (disposed || teardownScene) return;
      if (window.innerWidth < DESKTOP_MIN_WIDTH) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
      } catch {
        return;
      }

      const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      let reducedMotion = reducedMotionQuery.matches;

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const canvas = renderer.domElement;
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      wrapper.appendChild(canvas);

      const scene = new THREE.Scene();
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      const aspect = width / height;

      const camera = new THREE.PerspectiveCamera(36, aspect, 0.5, 120);
      camera.position.set(0, CAMERA_Y_TOP, computeCameraZ(aspect));
      camera.lookAt(0, CAMERA_Y_TOP - 2.6, 0);
      renderer.setSize(width, height, false);

      // Soft studio environment reflections (cleanly disposed)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmrem.dispose();

      // Studio physical lighting rig (upper-left key + soft hemisphere + warm rim)
      const keyLight = new THREE.DirectionalLight(LIGHT_PALETTE.keyColor, LIGHT_PALETTE.keyIntensity);
      keyLight.position.set(-14, 24, 18);
      scene.add(keyLight);

      const hemiLight = new THREE.HemisphereLight(
        LIGHT_PALETTE.hemiSky,
        LIGHT_PALETTE.hemiGround,
        LIGHT_PALETTE.hemiIntensity
      );
      scene.add(hemiLight);

      const rimLight = new THREE.DirectionalLight(LIGHT_PALETTE.rimColor, LIGHT_PALETTE.rimIntensity);
      rimLight.position.set(16, -8, -14);
      scene.add(rimLight);

      // Satin-matte physical botanical materials
      const stemMat = new THREE.MeshPhysicalMaterial({
        color: LIGHT_PALETTE.stem,
        roughness: 0.62,
        metalness: 0.0,
        clearcoat: 0.08,
        clearcoatRoughness: 0.55,
      });

      const leafPrimaryMat = new THREE.MeshPhysicalMaterial({
        color: LIGHT_PALETTE.leafPrimary,
        roughness: 0.5,
        metalness: 0.0,
        clearcoat: 0.14,
        clearcoatRoughness: 0.45,
        side: THREE.DoubleSide,
      });

      const leafLightMat = new THREE.MeshPhysicalMaterial({
        color: LIGHT_PALETTE.leafLight,
        roughness: 0.48,
        metalness: 0.0,
        clearcoat: 0.15,
        clearcoatRoughness: 0.42,
        side: THREE.DoubleSide,
      });

      const leafDarkMat = new THREE.MeshPhysicalMaterial({
        color: LIGHT_PALETTE.leafDark,
        roughness: 0.56,
        metalness: 0.0,
        clearcoat: 0.12,
        clearcoatRoughness: 0.48,
        side: THREE.DoubleSide,
      });

      const budMat = new THREE.MeshPhysicalMaterial({
        color: LIGHT_PALETTE.bud,
        roughness: 0.46,
        metalness: 0.0,
        clearcoat: 0.18,
        clearcoatRoughness: 0.4,
      });

      const applyTheme = () => {
        const isDark = document.documentElement.classList.contains("dark");
        const pal = isDark ? DARK_PALETTE : LIGHT_PALETTE;
        stemMat.color.setHex(pal.stem);
        leafPrimaryMat.color.setHex(pal.leafPrimary);
        leafLightMat.color.setHex(pal.leafLight);
        leafDarkMat.color.setHex(pal.leafDark);
        budMat.color.setHex(pal.bud);
        keyLight.color.setHex(pal.keyColor);
        keyLight.intensity = pal.keyIntensity;
        hemiLight.color.setHex(pal.hemiSky);
        hemiLight.groundColor.setHex(pal.hemiGround);
        hemiLight.intensity = pal.hemiIntensity;
        rimLight.color.setHex(pal.rimColor);
        rimLight.intensity = pal.rimIntensity;
        scene.environmentIntensity = pal.envIntensity;
        renderer.toneMappingExposure = pal.exposure;
      };
      applyTheme();

      // Build primary meandering spline & parallel-transport frames
      const vineCurve = createVineSpline();
      const stemFrames = buildParallelTransportFrames(vineCurve, STEM_RINGS);
      const runnerFrames = buildParallelTransportFrames(vineCurve, RUNNER_RINGS);

      const primaryRadiusAt = (u: number, theta: number): number => {
        const taper = lerp(0.155, 0.008, Math.pow(u, 0.92));
        const barkFlute = 1 + 0.055 * Math.sin(theta * 3 + u * 28) + 0.04 * Math.sin(u * 64);
        return Math.max(0.008, taper * barkFlute);
      };

      const stemGeo = buildTaperedTubeGeometry(
        stemFrames,
        STEM_RINGS,
        STEM_RADIAL,
        primaryRadiusAt
      );
      stemGeo.computeVertexNormals();
      // Average seam normals so there is zero visible longitudinal shading crease
      const sNorm = stemGeo.getAttribute("normal") as THREE.BufferAttribute;
      const sStride = STEM_RADIAL + 1;
      for (let i = 0; i <= STEM_RINGS; i += 1) {
        const i0 = i * sStride;
        const iLast = i0 + STEM_RADIAL;
        const nx = (sNorm.getX(i0) + sNorm.getX(iLast)) * 0.5;
        const ny = (sNorm.getY(i0) + sNorm.getY(iLast)) * 0.5;
        const nz = (sNorm.getZ(i0) + sNorm.getZ(iLast)) * 0.5;
        const invLen = 1 / Math.max(1e-6, Math.hypot(nx, ny, nz));
        sNorm.setXYZ(i0, nx * invLen, ny * invLen, nz * invLen);
        sNorm.setXYZ(iLast, nx * invLen, ny * invLen, nz * invLen);
      }
      sNorm.needsUpdate = true;
      const stemMesh = new THREE.Mesh(stemGeo, stemMat);
      stemMesh.frustumCulled = false;
      scene.add(stemMesh);

      // Companion helical coiling runner tendril (~4.5 organic revolutions)
      const runnerOffsetAt = (
        u: number,
        n: THREE.Vector3,
        b: THREE.Vector3,
        out: THREE.Vector3
      ) => {
        const angle = u * Math.PI * 2 * 4.5 + Math.sin(u * Math.PI * 5.2) * 0.45;
        const baseR = lerp(0.155, 0.008, Math.pow(u, 0.92));
        const orbitR =
          baseR * 1.45 + 0.24 + 0.34 * (0.5 + 0.5 * Math.sin(u * Math.PI * 9.0 + 0.7));
        const taperTail = u > 0.92 ? lerp(1, 0.38, (u - 0.92) / 0.08) : 1;
        const r = orbitR * taperTail;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        out.set(n.x * c * r + b.x * s * r, n.y * c * r + b.y * s * r, n.z * c * r + b.z * s * r);
      };

      const runnerGeo = buildTaperedTubeGeometry(
        runnerFrames,
        RUNNER_RINGS,
        RUNNER_RADIAL,
        (u) => lerp(0.042, 0.008, Math.pow(u, 0.9)),
        runnerOffsetAt
      );
      const runnerMesh = new THREE.Mesh(runnerGeo, stemMat);
      runnerMesh.frustumCulled = false;
      scene.add(runnerMesh);

      // Living tapered shoot tip caps riding the growing ends
      const tipShootGeo = createTipShootGeometry();
      const stemTipMesh = new THREE.Mesh(tipShootGeo, stemMat);
      stemTipMesh.frustumCulled = false;
      scene.add(stemTipMesh);

      const runnerTipMesh = new THREE.Mesh(tipShootGeo, stemMat);
      runnerTipMesh.scale.setScalar(0.36);
      runnerTipMesh.frustumCulled = false;
      scene.add(runnerTipMesh);

      // Shared bespoke 3D leaf & bud prototypes
      const heartGeo = createHeartleafGeometry();
      const eucaGeo = createEucalyptusGeometry();
      const petioleGeo = createPetioleGeometry();
      const budGeo = createBudGeometry();

      const leafSpecs = buildLeafSpecs();
      const animatedNodes: AnimatedNode[] = [];

      // Pre-allocated scratch vectors/matrices for node orientation
      const tmpPos = new THREE.Vector3();
      const tmpTan = new THREE.Vector3();
      const tmpLeafDir = new THREE.Vector3();
      const tmpFace = new THREE.Vector3();
      const tmpRight = new THREE.Vector3();
      const tmpMat = new THREE.Matrix4();
      const tmpUp = new THREE.Vector3(0, 1, 0);
      const tmpRunnerPos = new THREE.Vector3();
      const tmpRunnerOff = new THREE.Vector3();
      const tmpRunnerNext = new THREE.Vector3();
      const tmpRunnerDir = new THREE.Vector3();
      const tmpLookTarget = new THREE.Vector3();

      // Build 40 curved 3D botanical leaf assemblies
      for (const spec of leafSpecs) {
        vineCurve.getPointAt(spec.t, tmpPos);
        vineCurve.getTangentAt(spec.t, tmpTan).normalize();

        const anchor = new THREE.Group();
        anchor.position.copy(tmpPos);

        // Aim leaf gracefully outward left/right, softly draped downward, facing camera + light
        const zDepthBias = spec.tone === "dark" ? -0.45 : 0.48 + Math.sin(spec.phase) * 0.25;
        tmpLeafDir
          .set(spec.side * (0.94 + spec.yawOffset * 0.3), -spec.droop, zDepthBias)
          .normalize();
        tmpFace.set(spec.side * 0.14 - 0.18, 0.32, 0.94);
        tmpFace.addScaledVector(tmpLeafDir, -tmpLeafDir.dot(tmpFace)).normalize();
        tmpRight.crossVectors(tmpLeafDir, tmpFace).normalize();
        tmpFace.crossVectors(tmpRight, tmpLeafDir).normalize();

        tmpMat.makeBasis(tmpRight, tmpLeafDir, tmpFace);
        anchor.quaternion.setFromRotationMatrix(tmpMat);
        anchor.rotateY(spec.roll);

        const pivot = new THREE.Group();
        const petiole = new THREE.Mesh(petioleGeo, stemMat);
        const bladeMat =
          spec.tone === "primary"
            ? leafPrimaryMat
            : spec.tone === "light"
              ? leafLightMat
              : leafDarkMat;
        const blade = new THREE.Mesh(spec.kind === "heart" ? heartGeo : eucaGeo, bladeMat);
        blade.position.set(0, 0.44, 0.02);

        pivot.add(petiole);
        pivot.add(blade);
        pivot.visible = false;
        anchor.add(pivot);
        scene.add(anchor);

        // Early hero leaves are already open on initial frame
        const threshold = Math.max(0.015, Math.min(0.91, spec.t - 0.015));
        animatedNodes.push({
          pivot,
          threshold,
          span: 0.09,
          twistSign: spec.side,
          phase: spec.phase,
          swayAmp: spec.kind === "heart" ? 0.044 : 0.052,
          baseScale: spec.scale,
        });
      }

      // Build 9 sculpted terracotta bud assemblies
      for (const spec of BUD_SPECS) {
        vineCurve.getPointAt(spec.t, tmpPos);
        const anchor = new THREE.Group();
        anchor.position.copy(tmpPos);

        tmpLeafDir.set(spec.side * 0.78, -spec.droop, 0.56).normalize();
        anchor.quaternion.setFromUnitVectors(tmpUp, tmpLeafDir);

        const pivot = new THREE.Group();
        const pedicel = new THREE.Mesh(petioleGeo, stemMat);
        pedicel.scale.set(0.85, 0.72, 0.85);
        const bud = new THREE.Mesh(budGeo, budMat);
        bud.position.set(0, 0.32, 0.01);

        pivot.add(pedicel);
        pivot.add(bud);
        pivot.visible = false;
        anchor.add(pivot);
        scene.add(anchor);

        animatedNodes.push({
          pivot,
          threshold: Math.max(0.03, Math.min(0.91, spec.t - 0.01)),
          span: 0.085,
          twistSign: spec.side,
          phase: spec.phase,
          swayAmp: 0.034,
          baseScale: spec.scale,
        });
      }

      // Scroll state & tracking
      const readTargetProgress = (): number => {
        const doc = document.documentElement;
        const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
        return clamp01(window.scrollY / maxScroll);
      };

      let targetP = readTargetProgress();
      let currentP = targetP;
      let lastFormattedP = "";
      let rafId = 0;
      let lastTime = performance.now();
      let elapsed = 0;

      const updateFrame = (now: number) => {
        const dt = Math.min(0.05, Math.max(0, (now - lastTime) * 0.001));
        lastTime = now;

        if (reducedMotion) {
          currentP = targetP;
        } else {
          const damp = 1 - Math.exp(-7.5 * Math.max(0.008, dt));
          currentP += (targetP - currentP) * damp;
          if (Math.abs(targetP - currentP) < 0.00025) {
            currentP = targetP;
          }
          elapsed += dt;
        }

        const effectiveP = INITIAL_PROGRESS + currentP * (1 - INITIAL_PROGRESS);
        const formatted = effectiveP.toFixed(3);
        if (formatted !== lastFormattedP) {
          wrapper.dataset.vineProgress = formatted;
          lastFormattedP = formatted;
        }

        // Strict top-to-bottom draw range growth (zero per-frame allocations)
        const activeStemRings = Math.max(1, Math.min(STEM_RINGS, Math.round(effectiveP * STEM_RINGS)));
        stemGeo.setDrawRange(0, activeStemRings * STEM_RADIAL * 6);

        const runnerP = Math.max(0.015, effectiveP - 0.016);
        const activeRunnerRings = Math.max(
          1,
          Math.min(RUNNER_RINGS, Math.round(runnerP * RUNNER_RINGS))
        );
        runnerGeo.setDrawRange(0, activeRunnerRings * RUNNER_RADIAL * 6);

        // Ride living tapered shoot tips smoothly scaled to exact stem width
        stemTipMesh.position.copy(stemFrames.points[activeStemRings]);
        stemTipMesh.quaternion.setFromUnitVectors(tmpUp, stemFrames.tangents[activeStemRings]);
        const stemR = lerp(0.155, 0.008, Math.pow(effectiveP, 0.92));
        const stemXZ = stemR / 0.036;
        stemTipMesh.scale.set(stemXZ, lerp(1.25, 0.72, effectiveP), stemXZ);

        const rIdx = activeRunnerRings;
        const rPrev = Math.max(0, rIdx - 1);
        const rU = rIdx / RUNNER_RINGS;
        const rPrevU = rPrev / RUNNER_RINGS;
        runnerOffsetAt(rU, runnerFrames.normals[rIdx], runnerFrames.binormals[rIdx], tmpRunnerOff);
        tmpRunnerPos.copy(runnerFrames.points[rIdx]).add(tmpRunnerOff);
        runnerOffsetAt(
          rPrevU,
          runnerFrames.normals[rPrev],
          runnerFrames.binormals[rPrev],
          tmpRunnerOff
        );
        tmpRunnerNext.copy(runnerFrames.points[rPrev]).add(tmpRunnerOff);
        tmpRunnerDir.subVectors(tmpRunnerPos, tmpRunnerNext);
        if (tmpRunnerDir.lengthSq() > 1e-8) {
          tmpRunnerDir.normalize();
          runnerTipMesh.quaternion.setFromUnitVectors(tmpUp, tmpRunnerDir);
        }
        runnerTipMesh.position.copy(tmpRunnerPos);
        const runnerR = lerp(0.042, 0.008, Math.pow(runnerP, 0.9));
        const runnerXZ = runnerR / 0.036;
        runnerTipMesh.scale.set(runnerXZ, lerp(0.58, 0.34, runnerP), runnerXZ);

        // Smooth unfurl + gentle living breeze sway on every leaf & bud node
        for (let i = 0; i < animatedNodes.length; i += 1) {
          const node = animatedNodes[i];
          const raw = clamp01((effectiveP - node.threshold) / node.span);
          if (raw <= 0) {
            node.pivot.visible = false;
            continue;
          }
          node.pivot.visible = true;
          const eased = easeOutCubic(raw);
          const sc = (0.0001 + 0.9999 * eased) * node.baseScale;
          node.pivot.scale.set(sc, sc, sc);

          const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.75 + node.phase) * node.swayAmp;
          node.pivot.rotation.z = (1 - eased) * -0.55 * node.twistSign + sway;
          node.pivot.rotation.x = (1 - eased) * 0.42 + sway * 0.55;
        }

        // Camera glides smoothly downward with gentle sinusoidal perspective parallax
        const camY = lerp(CAMERA_Y_TOP, CAMERA_Y_BOTTOM, currentP);
        const camX = Math.sin(currentP * Math.PI * 2.2) * 1.15;
        camera.position.x = camX;
        camera.position.y = camY;
        tmpLookTarget.set(0, camY - 2.6, 0);
        camera.lookAt(tmpLookTarget);

        renderer.render(scene, camera);
      };

      const startLoop = () => {
        if (rafId || document.hidden || reducedMotion) return;
        lastTime = performance.now();
        const tick = (now: number) => {
          if (disposed || document.hidden || reducedMotion) {
            rafId = 0;
            return;
          }
          updateFrame(now);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      };

      const stopLoop = () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const onScroll = () => {
        targetP = readTargetProgress();
        if (reducedMotion && !document.hidden) {
          updateFrame(performance.now());
        }
      };

      const onResize = () => {
        if (window.innerWidth < DESKTOP_MIN_WIDTH) return;
        targetP = readTargetProgress();
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        const nextAspect = w / h;
        camera.aspect = nextAspect;
        camera.position.z = computeCameraZ(nextAspect);
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(w, h, false);
        updateFrame(performance.now());
      };

      const onVisibilityChange = () => {
        if (document.hidden) {
          stopLoop();
        } else if (!reducedMotion) {
          lastTime = performance.now();
          startLoop();
        }
      };

      const onMotionChange = (ev: MediaQueryListEvent) => {
        reducedMotion = ev.matches;
        if (reducedMotion) {
          stopLoop();
          updateFrame(performance.now());
        } else {
          startLoop();
        }
      };

      const themeObserver = new MutationObserver(() => {
        applyTheme();
        if (!document.hidden) {
          renderer.render(scene, camera);
        }
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      });

      const docResizeObserver = new ResizeObserver(() => {
        targetP = readTargetProgress();
      });
      docResizeObserver.observe(document.documentElement);

      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize, { passive: true });
      document.addEventListener("visibilitychange", onVisibilityChange);
      reducedMotionQuery.addEventListener("change", onMotionChange);

      // Render initial frame cleanly before fading in over 700ms
      updateFrame(performance.now());
      const fadeRaf = window.requestAnimationFrame(() => {
        if (!disposed) {
          wrapper.classList.remove("opacity-0");
          wrapper.classList.add("opacity-80");
        }
      });
      startLoop();

      teardownScene = () => {
        window.cancelAnimationFrame(fadeRaf);
        stopLoop();
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        reducedMotionQuery.removeEventListener("change", onMotionChange);
        themeObserver.disconnect();
        docResizeObserver.disconnect();

        stemGeo.dispose();
        runnerGeo.dispose();
        heartGeo.dispose();
        eucaGeo.dispose();
        petioleGeo.dispose();
        budGeo.dispose();
        tipShootGeo.dispose();

        stemMat.dispose();
        leafPrimaryMat.dispose();
        leafLightMat.dispose();
        leafDarkMat.dispose();
        budMat.dispose();

        scene.environment = null;
        envRT.dispose();
        renderer.dispose();

        if (canvas.parentNode === wrapper) {
          wrapper.removeChild(canvas);
        }
        wrapper.classList.remove("opacity-80");
        wrapper.classList.add("opacity-0");
      };
    };

    const unmountScene = () => {
      if (teardownScene) {
        teardownScene();
        teardownScene = null;
      }
    };

    const onBreakpointResize = () => {
      if (window.innerWidth >= DESKTOP_MIN_WIDTH) {
        mountScene();
      } else {
        unmountScene();
      }
    };

    window.addEventListener("resize", onBreakpointResize, { passive: true });
    mountScene();

    return () => {
      disposed = true;
      window.removeEventListener("resize", onBreakpointResize);
      unmountScene();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      data-vine-mode="3d-weaving"
      data-vine-progress="0.135"
      className="pointer-events-none fixed inset-0 z-[1] hidden select-none overflow-hidden opacity-0 transition-opacity duration-700 ease-out lg:block"
    />
  );
}
