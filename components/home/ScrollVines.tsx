"use client";

import React, { useEffect, useMemo, useRef } from "react";

/* -------------------------------------------------------------------------- */
/*  Light direction: upper-left                                               */
/*  Every gradient, stem crown highlight, leaf rim, and drop shadow follows   */
/*  the same upper-left key light using strictly the project CSS variables.   */
/* -------------------------------------------------------------------------- */

const VINE_STEM_DARK = "var(--rv-vine-stem-dark, #334a3e)";
const VINE_STEM = "var(--rv-vine-stem, #4c6b5b)";
const VINE_STEM_LIGHT = "var(--rv-vine-stem-light, #7c9b89)";
const VINE_LEAF_DARK = "var(--rv-vine-leaf-dark, #3f5d4e)";
const VINE_LEAF_MID = "var(--rv-vine-leaf-mid, #5e826e)";
const VINE_LEAF_LIGHT = "var(--rv-vine-leaf-light, #8eaf9b)";
const VINE_VEIN = "var(--rv-vine-vein, rgba(248, 244, 238, 0.42))";
const VINE_BUD = "var(--rv-vine-bud, #c97d5a)";
const VINE_BUD_LIGHT = "var(--rv-vine-bud-light, #e4a585)";
const VINE_SHADOW = "var(--rv-vine-shadow, rgba(28, 36, 32, 0.14))";

const INITIAL_PROGRESS = 0.09;
const VIEWBOX_W = 132;
const VIEWBOX_H = 960;

/* -------------------------------------------------------------------------- */
/*  Math & arc-length cubic Bezier spline utilities                           */
/* -------------------------------------------------------------------------- */

interface Point {
  x: number;
  y: number;
}

interface CubicSegment {
  p0: Point;
  p1: Point;
  p2: Point;
  p3: Point;
}

interface SampledPoint {
  x: number;
  y: number;
  angleDeg: number;
  fraction: number; // normalized cumulative arc length in [0, 1]
}

interface SampledSpline {
  d: string;
  samples: SampledPoint[];
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function fmt(n: number): string {
  return n.toFixed(2);
}

function evalCubic(seg: CubicSegment, t: number): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      mt3 * seg.p0.x +
      3 * mt2 * t * seg.p1.x +
      3 * mt * t2 * seg.p2.x +
      t3 * seg.p3.x,
    y:
      mt3 * seg.p0.y +
      3 * mt2 * t * seg.p1.y +
      3 * mt * t2 * seg.p2.y +
      t3 * seg.p3.y,
  };
}

function evalCubicTangent(seg: CubicSegment, t: number): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x:
      3 * mt2 * (seg.p1.x - seg.p0.x) +
      6 * mt * t * (seg.p2.x - seg.p1.x) +
      3 * t2 * (seg.p3.x - seg.p2.x),
    y:
      3 * mt2 * (seg.p1.y - seg.p0.y) +
      6 * mt * t * (seg.p2.y - seg.p1.y) +
      3 * t2 * (seg.p3.y - seg.p2.y),
  };
}

function buildSpline(segments: CubicSegment[], stepsPerSeg = 40): SampledSpline {
  if (segments.length === 0) {
    return { d: "", samples: [] };
  }

  let d = `M ${fmt(segments[0].p0.x)} ${fmt(segments[0].p0.y)}`;
  for (const seg of segments) {
    d += ` C ${fmt(seg.p1.x)} ${fmt(seg.p1.y)}, ${fmt(seg.p2.x)} ${fmt(seg.p2.y)}, ${fmt(seg.p3.x)} ${fmt(seg.p3.y)}`;
  }

  const raw: Array<{ x: number; y: number; angleDeg: number; len: number }> = [];
  let totalLen = 0;
  let prevX = segments[0].p0.x;
  let prevY = segments[0].p0.y;

  segments.forEach((seg, segIdx) => {
    const startStep = segIdx === 0 ? 0 : 1;
    for (let i = startStep; i <= stepsPerSeg; i += 1) {
      const t = i / stepsPerSeg;
      const pt = evalCubic(seg, t);
      const tan = evalCubicTangent(seg, t);
      totalLen += Math.hypot(pt.x - prevX, pt.y - prevY);
      prevX = pt.x;
      prevY = pt.y;
      raw.push({
        x: pt.x,
        y: pt.y,
        angleDeg: (Math.atan2(tan.y, tan.x) * 180) / Math.PI,
        len: totalLen,
      });
    }
  });

  const denom = totalLen || 1;
  return {
    d,
    samples: raw.map((item) => ({
      x: item.x,
      y: item.y,
      angleDeg: item.angleDeg,
      fraction: item.len / denom,
    })),
  };
}

function sampleAtFraction(spline: SampledSpline, fraction: number): SampledPoint {
  const f = clamp01(fraction);
  const { samples } = spline;
  if (samples.length === 0) {
    return { x: 0, y: 0, angleDeg: 90, fraction: f };
  }
  if (f <= samples[0].fraction) return samples[0];
  if (f >= samples[samples.length - 1].fraction) {
    return samples[samples.length - 1];
  }

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].fraction <= f) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.fraction - a.fraction || 1;
  const localT = (f - a.fraction) / span;

  let deltaAngle = b.angleDeg - a.angleDeg;
  if (deltaAngle > 180) deltaAngle -= 360;
  if (deltaAngle < -180) deltaAngle += 360;

  return {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT,
    angleDeg: a.angleDeg + deltaAngle * localT,
    fraction: f,
  };
}

/* -------------------------------------------------------------------------- */
/*  Botanical element types                                                   */
/* -------------------------------------------------------------------------- */

type BranchDir = "left" | "right";
type GradTone = "A" | "B" | "dark";
type LeafKind = "heartleaf" | "ivy" | "eucalyptus";

interface LeafSpec {
  stem: "primary" | "secondary";
  at: number; // arc-length fraction [0..1], strictly top -> bottom
  dir: BranchDir;
  /** Target angle relative to downward vertical (+90°): small = steep down, large = wide out */
  spreadDeg: number;
  kind: LeafKind;
  length: number;
  width: number;
  curve: number;
  tone: GradTone;
  layer: "back" | "front";
  opacity?: number;
  threshold?: number;
  span?: number;
}

interface SprigSpec {
  stem: "primary" | "secondary";
  at: number;
  dir: BranchDir;
  spreadDeg: number;
  twigLen: number;
  leafScale: number;
  curve: number;
  layer: "back" | "front";
  threshold?: number;
  span?: number;
}

interface BudSpec {
  stem: "primary" | "secondary";
  at: number;
  dir: BranchDir;
  spreadDeg: number;
  size: number;
  threshold?: number;
  span?: number;
}

interface TendrilSpec {
  at: number;
  dir: BranchDir;
  spreadDeg: number;
  reach: number;
  curlRadius: number;
  curlSign: -1 | 1;
  threshold: number;
  span: number;
}

interface BladeShapePaths {
  bladeD: string;
  litRimD: string;
  darkRimD: string;
  midribD: string;
  veinsD: string[];
}

interface ResolvedLeaf extends BladeShapePaths {
  x: number;
  y: number;
  angleDeg: number;
  settleSign: -1 | 1;
  threshold: number;
  span: number;
  petioleD: string;
  tone: GradTone;
  layer: "back" | "front";
  targetOpacity: number;
}

interface ResolvedSprigLeaf extends BladeShapePaths {
  x: number;
  y: number;
  angleDeg: number;
  tone: GradTone;
}

interface ResolvedSprig {
  x: number;
  y: number;
  angleDeg: number;
  settleSign: -1 | 1;
  threshold: number;
  span: number;
  twigD: string;
  layer: "back" | "front";
  targetOpacity: number;
  blades: ResolvedSprigLeaf[];
}

interface ResolvedBud {
  x: number;
  y: number;
  angleDeg: number;
  settleSign: -1 | 1;
  threshold: number;
  span: number;
  pedicelD: string;
  budD: string;
  sepalsD: string;
  highlightD: string;
  shadeArcD: string;
  calyxX: number;
  calyxY: number;
  calyxR: number;
}

interface ResolvedTendril {
  x: number;
  y: number;
  angleDeg: number;
  d: string;
  threshold: number;
  span: number;
}

interface ResolvedNode {
  x: number;
  y: number;
  r: number;
  threshold: number;
}

interface BotanicalSideData {
  primaryD: string;
  primaryWidth: number;
  secondaryD: string;
  secondaryWidth: number;
  secondaryStart: number;
  secondaryEnd: number;
  tendrils: ResolvedTendril[];
  backLeaves: ResolvedLeaf[];
  frontLeaves: ResolvedLeaf[];
  backSprigs: ResolvedSprig[];
  frontSprigs: ResolvedSprig[];
  buds: ResolvedBud[];
  nodes: ResolvedNode[];
}

/* -------------------------------------------------------------------------- */
/*  Direction helper (consistent downward-flowing hanging angles)             */
/* -------------------------------------------------------------------------- */

function branchAngle(tangentDeg: number, dir: BranchDir, spreadDeg: number): number {
  // Blend the stem tangent softly with true downward (+90°) so leaves always
  // drape naturally downward even across curved S-bends.
  const blendedDown = 90 + (tangentDeg - 90) * 0.34;
  return dir === "left" ? blendedDown + spreadDeg : blendedDown - spreadDeg;
}

/* -------------------------------------------------------------------------- */
/*  Silhouette builders (local coords rooted at attachment node 0,0)          */
/* -------------------------------------------------------------------------- */

function buildHeartleaf(
  startX: number,
  startY: number,
  L: number,
  W: number,
  curve: number
): BladeShapePaths {
  const x0 = startX;
  const y0 = startY;
  const tipX = x0 + L;
  const tipY = y0 + curve;

  // Authentic notched cordate philodendron base lobes tapering to a gentle drip-tip
  const notchX = x0 + L * 0.08;
  const topLobeX = x0 - L * 0.14;
  const topLobeY = y0 - W * 0.72 + curve * 0.1;
  const topBellyX = x0 + L * 0.32;
  const topBellyY = y0 - W * 1.12 + curve * 0.24;
  const topTipCtrlX = x0 + L * 0.78;
  const topTipCtrlY = y0 - W * 0.44 + curve * 0.74;

  const botTipCtrlX = x0 + L * 0.76;
  const botTipCtrlY = y0 + W * 0.46 + curve * 0.76;
  const botBellyX = x0 + L * 0.31;
  const botBellyY = y0 + W * 1.06 + curve * 0.26;
  const botLobeX = x0 - L * 0.12;
  const botLobeY = y0 + W * 0.68 + curve * 0.14;

  const bladeD = [
    `M ${fmt(notchX)} ${fmt(y0)}`,
    `C ${fmt(topLobeX)} ${fmt(topLobeY)}, ${fmt(topBellyX)} ${fmt(topBellyY)}, ${fmt(topTipCtrlX)} ${fmt(topTipCtrlY)}`,
    `Q ${fmt(x0 + L * 0.92)} ${fmt(y0 - W * 0.12 + curve * 0.92)}, ${fmt(tipX)} ${fmt(tipY)}`,
    `Q ${fmt(x0 + L * 0.91)} ${fmt(y0 + W * 0.14 + curve * 0.94)}, ${fmt(botTipCtrlX)} ${fmt(botTipCtrlY)}`,
    `C ${fmt(botBellyX)} ${fmt(botBellyY)}, ${fmt(botLobeX)} ${fmt(botLobeY)}, ${fmt(notchX)} ${fmt(y0)}`,
    "Z",
  ].join(" ");

  const litRimD = `M ${fmt(x0 + L * 0.05)} ${fmt(y0 - W * 0.42)} C ${fmt(x0 + L * 0.3)} ${fmt(y0 - W * 0.96 + curve * 0.2)}, ${fmt(x0 + L * 0.66)} ${fmt(y0 - W * 0.56 + curve * 0.58)}, ${fmt(x0 + L * 0.89)} ${fmt(y0 - W * 0.08 + curve * 0.86)}`;
  const darkRimD = `M ${fmt(x0 + L * 0.1)} ${fmt(y0 + W * 0.52)} C ${fmt(x0 + L * 0.36)} ${fmt(y0 + W * 0.96 + curve * 0.26)}, ${fmt(x0 + L * 0.72)} ${fmt(y0 + W * 0.48 + curve * 0.7)}, ${fmt(tipX - L * 0.04)} ${fmt(tipY + curve * 0.02)}`;

  const midribD = `M ${fmt(notchX - L * 0.02)} ${fmt(y0)} Q ${fmt(x0 + L * 0.48)} ${fmt(y0 + curve * 0.42)}, ${fmt(x0 + L * 0.92)} ${fmt(y0 + curve * 0.91)}`;

  // 3 pairs of delicate arcuate lateral veins
  const veinFracs = [0.28, 0.5, 0.71];
  const veinSpans = [0.66, 0.58, 0.38];
  const veinsD: string[] = [];

  veinFracs.forEach((vf, idx) => {
    const bx = x0 + L * vf;
    const by = y0 + curve * (vf * 0.88);
    const span = W * veinSpans[idx];
    const adv = L * (0.19 - idx * 0.03);
    veinsD.push(
      `M ${fmt(bx)} ${fmt(by)} Q ${fmt(bx + adv * 0.55)} ${fmt(by - span * 0.66)}, ${fmt(bx + adv)} ${fmt(by - span)}`
    );
    veinsD.push(
      `M ${fmt(bx + 0.3)} ${fmt(by + 0.1)} Q ${fmt(bx + adv * 0.58)} ${fmt(by + span * 0.62)}, ${fmt(bx + adv * 0.96)} ${fmt(by + span * 0.94)}`
    );
  });

  return { bladeD, litRimD, darkRimD, midribD, veinsD };
}

function buildEucalyptusBlade(
  startX: number,
  startY: number,
  L: number,
  W: number,
  curve: number
): BladeShapePaths {
  const x0 = startX;
  const y0 = startY;
  const tipX = x0 + L;
  const tipY = y0 + curve;

  const bladeD = [
    `M ${fmt(x0)} ${fmt(y0)}`,
    `C ${fmt(x0 + L * 0.24)} ${fmt(y0 - W * 1.12 + curve * 0.18)}, ${fmt(x0 + L * 0.68)} ${fmt(y0 - W * 0.78 + curve * 0.68)}, ${fmt(tipX)} ${fmt(tipY)}`,
    `C ${fmt(x0 + L * 0.66)} ${fmt(y0 + W * 0.76 + curve * 0.7)}, ${fmt(x0 + L * 0.22)} ${fmt(y0 + W * 1.06 + curve * 0.22)}, ${fmt(x0)} ${fmt(y0)}`,
    "Z",
  ].join(" ");

  const litRimD = `M ${fmt(x0 + L * 0.12)} ${fmt(y0 - W * 0.44)} Q ${fmt(x0 + L * 0.44)} ${fmt(y0 - W * 0.8 + curve * 0.36)}, ${fmt(x0 + L * 0.84)} ${fmt(y0 - W * 0.16 + curve * 0.82)}`;
  const darkRimD = `M ${fmt(x0 + L * 0.18)} ${fmt(y0 + W * 0.48)} Q ${fmt(x0 + L * 0.48)} ${fmt(y0 + W * 0.74 + curve * 0.48)}, ${fmt(x0 + L * 0.88)} ${fmt(y0 + W * 0.14 + curve * 0.86)}`;
  const midribD = `M ${fmt(x0 + L * 0.04)} ${fmt(y0)} Q ${fmt(x0 + L * 0.48)} ${fmt(y0 + curve * 0.44)}, ${fmt(x0 + L * 0.9)} ${fmt(y0 + curve * 0.9)}`;

  const veinsD: string[] = [];
  if (L >= 11.5) {
    const bx = x0 + L * 0.36;
    const by = y0 + curve * 0.32;
    veinsD.push(`M ${fmt(bx)} ${fmt(by)} Q ${fmt(bx + L * 0.11)} ${fmt(by - W * 0.36)}, ${fmt(bx + L * 0.2)} ${fmt(by - W * 0.52)}`);
    veinsD.push(`M ${fmt(bx)} ${fmt(by)} Q ${fmt(bx + L * 0.1)} ${fmt(by + W * 0.34)}, ${fmt(bx + L * 0.18)} ${fmt(by + W * 0.48)}`);
  }

  return { bladeD, litRimD, darkRimD, midribD, veinsD };
}

function buildIvyLeaf(
  startX: number,
  startY: number,
  L: number,
  W: number,
  curve: number
): BladeShapePaths {
  const x0 = startX;
  const y0 = startY;
  const tipX = x0 + L;
  const tipY = y0 + curve;

  // Softly 3-lobed organic climbing ivy silhouette
  const topSideTipX = x0 + L * 0.36;
  const topSideTipY = y0 - W * 1.18 + curve * 0.2;
  const topSinusX = x0 + L * 0.56;
  const topSinusY = y0 - W * 0.5 + curve * 0.46;

  const botSideTipX = x0 + L * 0.34;
  const botSideTipY = y0 + W * 1.12 + curve * 0.22;
  const botSinusX = x0 + L * 0.55;
  const botSinusY = y0 + W * 0.46 + curve * 0.48;

  const bladeD = [
    `M ${fmt(x0)} ${fmt(y0)}`,
    `C ${fmt(x0 + L * 0.04)} ${fmt(y0 - W * 0.85)}, ${fmt(x0 + L * 0.22)} ${fmt(y0 - W * 1.12)}, ${fmt(topSideTipX)} ${fmt(topSideTipY)}`,
    `Q ${fmt(x0 + L * 0.44)} ${fmt(y0 - W * 0.72 + curve * 0.32)}, ${fmt(topSinusX)} ${fmt(topSinusY)}`,
    `Q ${fmt(x0 + L * 0.78)} ${fmt(y0 - W * 0.36 + curve * 0.68)}, ${fmt(tipX)} ${fmt(tipY)}`,
    `Q ${fmt(x0 + L * 0.76)} ${fmt(y0 + W * 0.34 + curve * 0.7)}, ${fmt(botSinusX)} ${fmt(botSinusY)}`,
    `Q ${fmt(x0 + L * 0.42)} ${fmt(y0 + W * 0.7 + curve * 0.34)}, ${fmt(botSideTipX)} ${fmt(botSideTipY)}`,
    `C ${fmt(x0 + L * 0.2)} ${fmt(y0 + W * 1.06)}, ${fmt(x0 + L * 0.03)} ${fmt(y0 + W * 0.8)}, ${fmt(x0)} ${fmt(y0)}`,
    "Z",
  ].join(" ");

  const litRimD = `M ${fmt(x0 + L * 0.14)} ${fmt(y0 - W * 0.62)} Q ${fmt(x0 + L * 0.26)} ${fmt(y0 - W * 0.98)}, ${fmt(topSideTipX)} ${fmt(topSideTipY + 0.5)}`;
  const darkRimD = `M ${fmt(botSinusX)} ${fmt(botSinusY)} Q ${fmt(x0 + L * 0.76)} ${fmt(y0 + W * 0.32 + curve * 0.68)}, ${fmt(tipX - 0.5)} ${fmt(tipY + 0.2)}`;

  // Classic palmate 3-vein ivy pattern
  const midribD = `M ${fmt(x0 + 0.4)} ${fmt(y0)} Q ${fmt(x0 + L * 0.45)} ${fmt(y0 + curve * 0.42)}, ${fmt(x0 + L * 0.84)} ${fmt(y0 + curve * 0.84)}`;
  const veinsD = [
    `M ${fmt(x0 + L * 0.12)} ${fmt(y0)} Q ${fmt(x0 + L * 0.22)} ${fmt(y0 - W * 0.48)}, ${fmt(topSideTipX - L * 0.06)} ${fmt(topSideTipY + W * 0.24)}`,
    `M ${fmt(x0 + L * 0.12)} ${fmt(y0)} Q ${fmt(x0 + L * 0.2)} ${fmt(y0 + W * 0.46)}, ${fmt(botSideTipX - L * 0.05)} ${fmt(botSideTipY - W * 0.24)}`,
  ];

  return { bladeD, litRimD, darkRimD, midribD, veinsD };
}

function buildLeafPetiole(petLen: number, curve: number): string {
  return `M 0 0 Q ${fmt(petLen * 0.52)} ${fmt(curve * 0.06)}, ${fmt(petLen)} ${fmt(curve * 0.16)}`;
}

function buildSprig(spec: SprigSpec): { twigD: string; blades: ResolvedSprigLeaf[] } {
  const L = spec.twigLen;
  const c = spec.curve;
  const s = spec.leafScale;

  const twigD = `M 0 0 Q ${fmt(L * 0.52)} ${fmt(c * 0.4)}, ${fmt(L)} ${fmt(c)}`;

  const blades: ResolvedSprigLeaf[] = [];
  const p1 = { x: L * 0.36, y: c * 0.26 };
  const p2 = { x: L * 0.72, y: c * 0.64 };
  const pEnd = { x: L, y: c };

  const pair1Top = buildEucalyptusBlade(0, 0, 10.6 * s, 3.0 * s, -0.9 * s);
  const pair1Bot = buildEucalyptusBlade(0, 0, 9.8 * s, 2.8 * s, 0.8 * s);
  const pair2Top = buildEucalyptusBlade(0, 0, 9.6 * s, 2.7 * s, -0.7 * s);
  const pair2Bot = buildEucalyptusBlade(0, 0, 9.2 * s, 2.6 * s, 0.7 * s);
  const tipBlade = buildEucalyptusBlade(0, 0, 10.8 * s, 2.8 * s, c * 0.12);

  blades.push(
    { ...pair1Top, x: p1.x, y: p1.y, angleDeg: -42, tone: "B" },
    { ...pair1Bot, x: p1.x, y: p1.y, angleDeg: 40, tone: "A" },
    { ...pair2Top, x: p2.x, y: p2.y, angleDeg: -34, tone: "B" },
    { ...pair2Bot, x: p2.x, y: p2.y, angleDeg: 36, tone: "B" },
    { ...tipBlade, x: pEnd.x, y: pEnd.y, angleDeg: 0, tone: "B" }
  );

  return { twigD, blades };
}

function buildBud(size: number): Omit<
  ResolvedBud,
  "x" | "y" | "angleDeg" | "settleSign" | "threshold" | "span"
> {
  const ped = size * 1.1;
  const rW = size * 0.62;
  const bL = size * 1.62;

  const pedicelD = `M 0 0 Q ${fmt(ped * 0.54)} ${fmt(-size * 0.14)}, ${fmt(ped)} 0`;
  const budD = [
    `M ${fmt(ped)} 0`,
    `C ${fmt(ped + bL * 0.18)} ${fmt(-rW * 1.16)}, ${fmt(ped + bL * 0.7)} ${fmt(-rW * 0.92)}, ${fmt(ped + bL)} 0`,
    `C ${fmt(ped + bL * 0.7)} ${fmt(rW * 0.92)}, ${fmt(ped + bL * 0.18)} ${fmt(rW * 1.16)}, ${fmt(ped)} 0`,
    "Z",
  ].join(" ");

  const sepalsD = [
    `M ${fmt(ped - size * 0.08)} 0 Q ${fmt(ped + bL * 0.28)} ${fmt(-rW * 1.24)}, ${fmt(ped + bL * 0.46)} ${fmt(-rW * 0.66)}`,
    `M ${fmt(ped - size * 0.08)} 0 Q ${fmt(ped + bL * 0.28)} ${fmt(rW * 1.24)}, ${fmt(ped + bL * 0.46)} ${fmt(rW * 0.66)}`,
    `M ${fmt(ped - size * 0.04)} 0 Q ${fmt(ped + bL * 0.2)} ${fmt(-rW * 0.18)}, ${fmt(ped + bL * 0.36)} 0`,
  ].join(" ");

  const highlightD = `M ${fmt(ped + bL * 0.24)} ${fmt(-rW * 0.32)} Q ${fmt(ped + bL * 0.54)} ${fmt(-rW * 0.48)}, ${fmt(ped + bL * 0.78)} ${fmt(-rW * 0.16)}`;
  const shadeArcD = `M ${fmt(ped + bL * 0.24)} ${fmt(rW * 0.46)} Q ${fmt(ped + bL * 0.56)} ${fmt(rW * 0.62)}, ${fmt(ped + bL * 0.84)} ${fmt(rW * 0.18)}`;

  return {
    pedicelD,
    budD,
    sepalsD,
    highlightD,
    shadeArcD,
    calyxX: ped,
    calyxY: 0,
    calyxR: size * 0.24,
  };
}

function buildTendrilPath(reach: number, curlRadius: number, curlSign: -1 | 1): string {
  const s1x = reach * 0.44;
  const s1y = -curlSign * reach * 0.15;
  const s2x = reach * 0.84;
  const s2y = curlSign * reach * 0.1;
  const startCurlX = reach;
  const startCurlY = curlSign * curlRadius * 0.14;

  const cx = startCurlX + curlRadius * 0.22;
  const cy = startCurlY + curlSign * curlRadius * 0.96;

  const parts: string[] = [
    "M 0 0",
    `C ${fmt(s1x)} ${fmt(s1y)}, ${fmt(s2x)} ${fmt(s2y)}, ${fmt(startCurlX)} ${fmt(startCurlY)}`,
  ];

  const totalTheta = Math.PI * 2.65;
  const baseAngle = Math.atan2(startCurlY - cy, startCurlX - cx);
  const startRadius = Math.hypot(startCurlX - cx, startCurlY - cy);
  const steps = 18;

  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const angle = baseAngle + curlSign * totalTheta * t;
    const r = startRadius * (1 - 0.76 * t);
    parts.push(`L ${fmt(cx + Math.cos(angle) * r)} ${fmt(cy + Math.sin(angle) * r)}`);
  }

  return parts.join(" ");
}

/* -------------------------------------------------------------------------- */
/*  Side resolver                                                             */
/* -------------------------------------------------------------------------- */

function resolveSide(input: {
  primarySegments: CubicSegment[];
  secondarySegments: CubicSegment[];
  primaryWidth: number;
  secondaryWidth: number;
  secondaryStart: number;
  secondaryEnd: number;
  tendrils: TendrilSpec[];
  leaves: LeafSpec[];
  sprigs: SprigSpec[];
  buds: BudSpec[];
}): BotanicalSideData {
  const primary = buildSpline(input.primarySegments);
  const secondary = buildSpline(input.secondarySegments);
  const secSpan = input.secondaryEnd - input.secondaryStart;

  const backLeaves: ResolvedLeaf[] = [];
  const frontLeaves: ResolvedLeaf[] = [];

  for (const spec of input.leaves) {
    const spline = spec.stem === "primary" ? primary : secondary;
    const node = sampleAtFraction(spline, spec.at);
    const petLen =
      spec.kind === "heartleaf"
        ? Math.max(3.4, Math.min(5.8, spec.length * 0.24))
        : spec.kind === "ivy"
          ? Math.max(2.6, Math.min(4.6, spec.length * 0.26))
          : Math.max(2.4, Math.min(4.2, spec.length * 0.2));

    const startY = spec.curve * 0.16;
    const shape =
      spec.kind === "heartleaf"
        ? buildHeartleaf(petLen, startY, spec.length, spec.width, spec.curve)
        : spec.kind === "ivy"
          ? buildIvyLeaf(petLen, startY, spec.length, spec.width, spec.curve)
          : buildEucalyptusBlade(petLen, startY, spec.length, spec.width, spec.curve);

    const stemThreshold =
      spec.stem === "primary"
        ? node.fraction
        : input.secondaryStart + node.fraction * secSpan;

    const span = spec.span ?? 0.095;
    const threshold = clamp01(spec.threshold ?? Math.min(0.99 - span, Math.max(0.02, stemThreshold - 0.015)));

    const resolved: ResolvedLeaf = {
      x: node.x,
      y: node.y,
      angleDeg: branchAngle(node.angleDeg, spec.dir, spec.spreadDeg),
      settleSign: spec.dir === "left" ? 1 : -1,
      threshold,
      span,
      petioleD: buildLeafPetiole(petLen, spec.curve),
      tone: spec.tone,
      layer: spec.layer,
      targetOpacity:
        spec.opacity ?? (spec.layer === "back" ? 0.52 : spec.kind === "heartleaf" ? 0.84 : 0.78),
      ...shape,
    };

    if (spec.layer === "back") backLeaves.push(resolved);
    else frontLeaves.push(resolved);
  }

  const backSprigs: ResolvedSprig[] = [];
  const frontSprigs: ResolvedSprig[] = [];

  for (const spec of input.sprigs) {
    const spline = spec.stem === "primary" ? primary : secondary;
    const node = sampleAtFraction(spline, spec.at);
    const stemThreshold =
      spec.stem === "primary"
        ? node.fraction
        : input.secondaryStart + node.fraction * secSpan;
    const span = spec.span ?? 0.11;
    const threshold = clamp01(spec.threshold ?? Math.min(0.99 - span, Math.max(0.04, stemThreshold - 0.01)));
    const { twigD, blades } = buildSprig(spec);

    const resolved: ResolvedSprig = {
      x: node.x,
      y: node.y,
      angleDeg: branchAngle(node.angleDeg, spec.dir, spec.spreadDeg),
      settleSign: spec.dir === "left" ? 1 : -1,
      threshold,
      span,
      twigD,
      layer: spec.layer,
      targetOpacity: spec.layer === "back" ? 0.54 : 0.82,
      blades,
    };

    if (spec.layer === "back") backSprigs.push(resolved);
    else frontSprigs.push(resolved);
  }

  const buds: ResolvedBud[] = input.buds.map((spec) => {
    const spline = spec.stem === "primary" ? primary : secondary;
    const node = sampleAtFraction(spline, spec.at);
    const stemThreshold =
      spec.stem === "primary"
        ? node.fraction
        : input.secondaryStart + node.fraction * secSpan;
    const span = spec.span ?? 0.085;
    const threshold = clamp01(spec.threshold ?? Math.min(0.99 - span, stemThreshold));
    return {
      x: node.x,
      y: node.y,
      angleDeg: branchAngle(node.angleDeg, spec.dir, spec.spreadDeg),
      settleSign: spec.dir === "left" ? 1 : -1,
      threshold,
      span,
      ...buildBud(spec.size),
    };
  });

  const tendrils: ResolvedTendril[] = input.tendrils.map((spec) => {
    const node = sampleAtFraction(primary, spec.at);
    return {
      x: node.x,
      y: node.y,
      angleDeg: branchAngle(node.angleDeg, spec.dir, spec.spreadDeg),
      d: buildTendrilPath(spec.reach, spec.curlRadius, spec.curlSign),
      threshold: spec.threshold,
      span: spec.span,
    };
  });

  const nodes: ResolvedNode[] = [
    ...tendrils.map((t) => ({ x: t.x, y: t.y, r: 1.5, threshold: Math.max(0.02, t.threshold - 0.01) })),
    ...frontSprigs.map((s) => ({ x: s.x, y: s.y, r: 1.4, threshold: Math.max(0.02, s.threshold - 0.01) })),
  ];

  return {
    primaryD: primary.d,
    primaryWidth: input.primaryWidth,
    secondaryD: secondary.d,
    secondaryWidth: input.secondaryWidth,
    secondaryStart: input.secondaryStart,
    secondaryEnd: input.secondaryEnd,
    tendrils,
    backLeaves,
    frontLeaves,
    backSprigs,
    frontSprigs,
    buds,
    nodes,
  };
}

/* -------------------------------------------------------------------------- */
/*  Asymmetric botanical compositions (strictly top y=-10 -> bottom y=970)    */
/*  Left strictly inside x ∈ [6, 64] | Right strictly inside x ∈ [68, 126]    */
/* -------------------------------------------------------------------------- */

function createLeftVine(): BotanicalSideData {
  // Primary climbing stem weaving smoothly inside x ∈ [19, 44]
  const primarySegments: CubicSegment[] = [
    { p0: { x: 24, y: -10 }, p1: { x: 18, y: 74 }, p2: { x: 45, y: 122 }, p3: { x: 40, y: 204 } },
    { p0: { x: 40, y: 204 }, p1: { x: 35, y: 282 }, p2: { x: 18, y: 320 }, p3: { x: 22, y: 402 } },
    { p0: { x: 22, y: 402 }, p1: { x: 26, y: 482 }, p2: { x: 46, y: 524 }, p3: { x: 41, y: 604 } },
    { p0: { x: 41, y: 604 }, p1: { x: 36, y: 684 }, p2: { x: 19, y: 726 }, p3: { x: 24, y: 804 } },
    { p0: { x: 24, y: 804 }, p1: { x: 29, y: 874 }, p2: { x: 43, y: 922 }, p3: { x: 34, y: 970 } },
  ];

  // Thinner asymmetric companion runner weaving behind primary
  const secondarySegments: CubicSegment[] = [
    { p0: { x: 37, y: -10 }, p1: { x: 44, y: 78 }, p2: { x: 21, y: 158 }, p3: { x: 27, y: 248 } },
    { p0: { x: 27, y: 248 }, p1: { x: 33, y: 332 }, p2: { x: 48, y: 396 }, p3: { x: 40, y: 486 } },
    { p0: { x: 40, y: 486 }, p1: { x: 32, y: 568 }, p2: { x: 20, y: 634 }, p3: { x: 29, y: 722 } },
    { p0: { x: 29, y: 722 }, p1: { x: 38, y: 804 }, p2: { x: 46, y: 878 }, p3: { x: 40, y: 970 } },
  ];

  // 6 curling spiral tendrils staggered top -> bottom (t ∈ [0.14..0.88])
  const tendrils: TendrilSpec[] = [
    { at: 0.15, dir: "right", spreadDeg: 44, reach: 15, curlRadius: 5.5, curlSign: 1, threshold: 0.14, span: 0.11 },
    { at: 0.29, dir: "left", spreadDeg: 48, reach: 14, curlRadius: 5.2, curlSign: -1, threshold: 0.28, span: 0.11 },
    { at: 0.44, dir: "right", spreadDeg: 42, reach: 14, curlRadius: 5.4, curlSign: 1, threshold: 0.43, span: 0.11 },
    { at: 0.59, dir: "right", spreadDeg: 46, reach: 15, curlRadius: 5.6, curlSign: -1, threshold: 0.58, span: 0.11 },
    { at: 0.74, dir: "left", spreadDeg: 44, reach: 14, curlRadius: 5.2, curlSign: 1, threshold: 0.73, span: 0.11 },
    { at: 0.87, dir: "right", spreadDeg: 38, reach: 14, curlRadius: 5.0, curlSign: 1, threshold: 0.86, span: 0.1 },
  ];

  // Layered leaves: hero heartleaves, young eucalyptus blades, and 3-lobed ivy sprouts
  const leaves: LeafSpec[] = [
    // Hero corner initial sprout (visible right at scrollY = 0!)
    { stem: "primary", at: 0.036, dir: "right", spreadDeg: 40, kind: "heartleaf", length: 16.5, width: 7.4, curve: 1.4, tone: "A", layer: "front", threshold: 0.015, span: 0.072 },
    { stem: "secondary", at: 0.056, dir: "left", spreadDeg: 38, kind: "ivy", length: 12.2, width: 5.0, curve: -1.1, tone: "B", layer: "front", threshold: 0.025, span: 0.068 },
    { stem: "primary", at: 0.095, dir: "left", spreadDeg: 46, kind: "heartleaf", length: 15.0, width: 6.4, curve: -1.2, tone: "dark", layer: "back", threshold: 0.07, span: 0.09 },

    { stem: "primary", at: 0.185, dir: "left", spreadDeg: 42, kind: "heartleaf", length: 18.0, width: 8.2, curve: -1.5, tone: "A", layer: "front" },
    { stem: "secondary", at: 0.215, dir: "right", spreadDeg: 40, kind: "eucalyptus", length: 16.2, width: 4.8, curve: 1.2, tone: "dark", layer: "back" },
    { stem: "primary", at: 0.255, dir: "right", spreadDeg: 46, kind: "ivy", length: 13.8, width: 5.6, curve: 1.3, tone: "B", layer: "front" },

    { stem: "primary", at: 0.34, dir: "right", spreadDeg: 44, kind: "heartleaf", length: 19.2, width: 8.4, curve: 1.8, tone: "A", layer: "front" },
    { stem: "secondary", at: 0.385, dir: "left", spreadDeg: 40, kind: "heartleaf", length: 16.0, width: 6.8, curve: -1.3, tone: "dark", layer: "back" },
    { stem: "primary", at: 0.425, dir: "left", spreadDeg: 34, kind: "eucalyptus", length: 15.0, width: 4.4, curve: -1.1, tone: "B", layer: "front" },

    { stem: "primary", at: 0.505, dir: "right", spreadDeg: 48, kind: "ivy", length: 14.2, width: 5.8, curve: 1.4, tone: "dark", layer: "back" },
    { stem: "primary", at: 0.555, dir: "left", spreadDeg: 42, kind: "heartleaf", length: 18.8, width: 8.4, curve: -1.7, tone: "A", layer: "front" },
    { stem: "secondary", at: 0.61, dir: "right", spreadDeg: 36, kind: "heartleaf", length: 15.5, width: 6.8, curve: 1.3, tone: "dark", layer: "back" },

    { stem: "primary", at: 0.675, dir: "right", spreadDeg: 46, kind: "heartleaf", length: 19.0, width: 8.2, curve: 1.6, tone: "A", layer: "front" },
    { stem: "primary", at: 0.725, dir: "right", spreadDeg: 32, kind: "ivy", length: 13.0, width: 5.4, curve: 1.0, tone: "B", layer: "front" },
    { stem: "secondary", at: 0.785, dir: "left", spreadDeg: 42, kind: "eucalyptus", length: 15.4, width: 4.5, curve: -1.1, tone: "dark", layer: "back" },

    { stem: "primary", at: 0.84, dir: "left", spreadDeg: 36, kind: "heartleaf", length: 17.2, width: 7.4, curve: -1.5, tone: "A", layer: "front" },
    { stem: "secondary", at: 0.90, dir: "right", spreadDeg: 38, kind: "ivy", length: 13.2, width: 5.4, curve: 1.2, tone: "B", layer: "front", threshold: 0.88, span: 0.085 },
    { stem: "primary", at: 0.935, dir: "left", spreadDeg: 32, kind: "heartleaf", length: 15.4, width: 6.6, curve: -1.2, tone: "dark", layer: "back", threshold: 0.90, span: 0.085 },
  ];

  // Paired eucalyptus / olive sprigs for fine multi-scale botanical branching
  const sprigs: SprigSpec[] = [
    { stem: "primary", at: 0.13, dir: "right", spreadDeg: 36, twigLen: 16.5, leafScale: 0.92, curve: 1.6, layer: "front" },
    { stem: "secondary", at: 0.31, dir: "right", spreadDeg: 38, twigLen: 15.5, leafScale: 0.88, curve: 1.2, layer: "back" },
    { stem: "primary", at: 0.475, dir: "left", spreadDeg: 38, twigLen: 16.0, leafScale: 0.9, curve: -1.4, layer: "front" },
    { stem: "secondary", at: 0.65, dir: "left", spreadDeg: 36, twigLen: 15.0, leafScale: 0.86, curve: -1.2, layer: "back" },
    { stem: "primary", at: 0.80, dir: "right", spreadDeg: 36, twigLen: 16.5, leafScale: 0.9, curve: 1.4, layer: "front", threshold: 0.79, span: 0.1 },
  ];

  // 5 warm terracotta buds with sage sepals
  const buds: BudSpec[] = [
    { stem: "primary", at: 0.19, dir: "right", spreadDeg: 28, size: 4.1 },
    { stem: "secondary", at: 0.36, dir: "left", spreadDeg: 26, size: 4.3 },
    { stem: "primary", at: 0.52, dir: "right", spreadDeg: 30, size: 4.2 },
    { stem: "primary", at: 0.70, dir: "left", spreadDeg: 28, size: 4.0 },
    { stem: "primary", at: 0.90, dir: "right", spreadDeg: 24, size: 4.1, threshold: 0.88, span: 0.085 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 2.05,
    secondaryWidth: 1.15,
    secondaryStart: 0.02,
    secondaryEnd: 0.97,
    tendrils,
    leaves,
    sprigs,
    buds,
  });
}

function createRightVine(): BotanicalSideData {
  // Distinct asymmetric S-curve inside x ∈ [88, 113] (never a mirror of left!)
  const primarySegments: CubicSegment[] = [
    { p0: { x: 108, y: -10 }, p1: { x: 114, y: 58 }, p2: { x: 87, y: 114 }, p3: { x: 92, y: 188 } },
    { p0: { x: 92, y: 188 }, p1: { x: 97, y: 264 }, p2: { x: 115, y: 318 }, p3: { x: 110, y: 396 } },
    { p0: { x: 110, y: 396 }, p1: { x: 105, y: 472 }, p2: { x: 86, y: 514 }, p3: { x: 91, y: 590 } },
    { p0: { x: 91, y: 590 }, p1: { x: 96, y: 668 }, p2: { x: 114, y: 718 }, p3: { x: 108, y: 794 } },
    { p0: { x: 108, y: 794 }, p1: { x: 102, y: 864 }, p2: { x: 90, y: 918 }, p3: { x: 98, y: 970 } },
  ];

  const secondarySegments: CubicSegment[] = [
    { p0: { x: 94, y: -10 }, p1: { x: 88, y: 84 }, p2: { x: 112, y: 162 }, p3: { x: 106, y: 254 } },
    { p0: { x: 106, y: 254 }, p1: { x: 100, y: 342 }, p2: { x: 86, y: 410 }, p3: { x: 94, y: 498 } },
    { p0: { x: 94, y: 498 }, p1: { x: 102, y: 582 }, p2: { x: 113, y: 646 }, p3: { x: 104, y: 734 } },
    { p0: { x: 104, y: 734 }, p1: { x: 96, y: 814 }, p2: { x: 87, y: 888 }, p3: { x: 93, y: 970 } },
  ];

  // 6 staggered curling tendrils (distinct phases & curl signs vs left)
  const tendrils: TendrilSpec[] = [
    { at: 0.16, dir: "left", spreadDeg: 44, reach: 15, curlRadius: 5.4, curlSign: -1, threshold: 0.15, span: 0.11 },
    { at: 0.31, dir: "right", spreadDeg: 46, reach: 13.5, curlRadius: 5.0, curlSign: 1, threshold: 0.3, span: 0.11 },
    { at: 0.46, dir: "left", spreadDeg: 44, reach: 14.5, curlRadius: 5.5, curlSign: -1, threshold: 0.45, span: 0.11 },
    { at: 0.62, dir: "left", spreadDeg: 48, reach: 15, curlRadius: 5.6, curlSign: 1, threshold: 0.61, span: 0.11 },
    { at: 0.76, dir: "right", spreadDeg: 40, reach: 13.5, curlRadius: 5.0, curlSign: -1, threshold: 0.75, span: 0.11 },
    { at: 0.88, dir: "left", spreadDeg: 40, reach: 14.5, curlRadius: 5.2, curlSign: -1, threshold: 0.87, span: 0.095 },
  ];

  const leaves: LeafSpec[] = [
    // Initial top-right hero sprout (visible right at scrollY = 0!)
    { stem: "primary", at: 0.04, dir: "left", spreadDeg: 42, kind: "heartleaf", length: 16.0, width: 7.2, curve: -1.4, tone: "A", layer: "front", threshold: 0.015, span: 0.072 },
    { stem: "secondary", at: 0.052, dir: "right", spreadDeg: 38, kind: "eucalyptus", length: 13.5, width: 4.1, curve: 1.0, tone: "B", layer: "front", threshold: 0.028, span: 0.068 },
    { stem: "primary", at: 0.105, dir: "right", spreadDeg: 42, kind: "heartleaf", length: 14.8, width: 6.4, curve: 1.2, tone: "dark", layer: "back", threshold: 0.08, span: 0.09 },

    { stem: "primary", at: 0.175, dir: "right", spreadDeg: 40, kind: "ivy", length: 13.6, width: 5.6, curve: 1.2, tone: "B", layer: "front" },
    { stem: "secondary", at: 0.225, dir: "left", spreadDeg: 42, kind: "heartleaf", length: 17.5, width: 7.8, curve: -1.6, tone: "dark", layer: "back" },
    { stem: "primary", at: 0.265, dir: "left", spreadDeg: 46, kind: "heartleaf", length: 18.8, width: 8.2, curve: -1.7, tone: "A", layer: "front" },

    { stem: "primary", at: 0.355, dir: "left", spreadDeg: 42, kind: "ivy", length: 13.8, width: 5.6, curve: -1.2, tone: "B", layer: "front" },
    { stem: "secondary", at: 0.405, dir: "right", spreadDeg: 38, kind: "heartleaf", length: 15.8, width: 6.8, curve: 1.3, tone: "dark", layer: "back" },
    { stem: "primary", at: 0.445, dir: "right", spreadDeg: 36, kind: "heartleaf", length: 17.8, width: 7.8, curve: 1.5, tone: "A", layer: "front" },

    { stem: "primary", at: 0.525, dir: "left", spreadDeg: 46, kind: "heartleaf", length: 19.0, width: 8.4, curve: -1.7, tone: "A", layer: "front" },
    { stem: "secondary", at: 0.575, dir: "left", spreadDeg: 34, kind: "eucalyptus", length: 15.4, width: 4.5, curve: -1.0, tone: "dark", layer: "back" },
    { stem: "primary", at: 0.615, dir: "right", spreadDeg: 44, kind: "ivy", length: 13.6, width: 5.5, curve: 1.2, tone: "B", layer: "front" },

    { stem: "primary", at: 0.695, dir: "left", spreadDeg: 42, kind: "heartleaf", length: 18.4, width: 8.0, curve: -1.6, tone: "A", layer: "front" },
    { stem: "secondary", at: 0.745, dir: "right", spreadDeg: 38, kind: "heartleaf", length: 15.8, width: 6.8, curve: 1.3, tone: "dark", layer: "back" },
    { stem: "primary", at: 0.79, dir: "right", spreadDeg: 34, kind: "eucalyptus", length: 14.8, width: 4.3, curve: 1.0, tone: "B", layer: "front" },

    { stem: "primary", at: 0.855, dir: "right", spreadDeg: 36, kind: "ivy", length: 13.4, width: 5.5, curve: 1.1, tone: "dark", layer: "back", threshold: 0.83, span: 0.09 },
    { stem: "primary", at: 0.905, dir: "left", spreadDeg: 40, kind: "heartleaf", length: 17.6, width: 7.6, curve: -1.5, tone: "A", layer: "front", threshold: 0.88, span: 0.085 },
    { stem: "secondary", at: 0.94, dir: "right", spreadDeg: 32, kind: "eucalyptus", length: 14.0, width: 4.2, curve: 0.9, tone: "B", layer: "front", threshold: 0.9, span: 0.085 },
  ];

  const sprigs: SprigSpec[] = [
    { stem: "primary", at: 0.125, dir: "left", spreadDeg: 36, twigLen: 16.0, leafScale: 0.9, curve: -1.5, layer: "front" },
    { stem: "secondary", at: 0.30, dir: "left", spreadDeg: 38, twigLen: 15.5, leafScale: 0.88, curve: -1.2, layer: "back" },
    { stem: "primary", at: 0.495, dir: "right", spreadDeg: 34, twigLen: 15.5, leafScale: 0.88, curve: 1.3, layer: "front" },
    { stem: "secondary", at: 0.665, dir: "right", spreadDeg: 36, twigLen: 15.0, leafScale: 0.86, curve: 1.2, layer: "back" },
    { stem: "primary", at: 0.815, dir: "left", spreadDeg: 36, twigLen: 16.5, leafScale: 0.92, curve: -1.4, layer: "front", threshold: 0.8, span: 0.095 },
  ];

  const buds: BudSpec[] = [
    { stem: "primary", at: 0.21, dir: "left", spreadDeg: 28, size: 4.2 },
    { stem: "secondary", at: 0.375, dir: "right", spreadDeg: 26, size: 4.1 },
    { stem: "primary", at: 0.55, dir: "left", spreadDeg: 30, size: 4.3 },
    { stem: "primary", at: 0.725, dir: "right", spreadDeg: 28, size: 4.0 },
    { stem: "primary", at: 0.925, dir: "left", spreadDeg: 24, size: 4.1, threshold: 0.89, span: 0.085 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 2.05,
    secondaryWidth: 1.15,
    secondaryStart: 0.02,
    secondaryEnd: 0.97,
    tendrils,
    leaves,
    sprigs,
    buds,
  });
}

/* -------------------------------------------------------------------------- */
/*  Imperative DOM updater (zero React re-renders during scroll)              */
/* -------------------------------------------------------------------------- */

interface SideDomRefs {
  wrapper: HTMLDivElement | null;
  primaryShadow: SVGPathElement | null;
  primaryBase: SVGPathElement | null;
  primaryLight: SVGPathElement | null;
  secondaryEdge: SVGPathElement | null;
  secondaryBase: SVGPathElement | null;
  tendrils: Array<SVGPathElement | null>;
  tendrilShadows: Array<SVGPathElement | null>;
  backLeaves: Array<SVGGElement | null>;
  frontLeaves: Array<SVGGElement | null>;
  backSprigs: Array<SVGGElement | null>;
  frontSprigs: Array<SVGGElement | null>;
  buds: Array<SVGGElement | null>;
  nodes: Array<SVGCircleElement | null>;
}

function createEmptySideRefs(): SideDomRefs {
  return {
    wrapper: null,
    primaryShadow: null,
    primaryBase: null,
    primaryLight: null,
    secondaryEdge: null,
    secondaryBase: null,
    tendrils: [],
    tendrilShadows: [],
    backLeaves: [],
    frontLeaves: [],
    backSprigs: [],
    frontSprigs: [],
    buds: [],
    nodes: [],
  };
}

function localProgress(p: number, start: number, span: number): number {
  if (span <= 0) return p >= start ? 1 : 0;
  return clamp01((p - start) / span);
}

function applyFoliageState(
  el: SVGGElement | null,
  effectiveP: number,
  threshold: number,
  span: number,
  settleSign: -1 | 1,
  targetOpacity: number,
  maxTiltDeg = 14
): void {
  if (!el) return;
  const raw = localProgress(effectiveP, threshold, span);
  const eased = easeOutCubic(raw);
  const scale = 0.01 + eased * 0.99;
  const settleDeg = (1 - eased) * (maxTiltDeg * settleSign);
  const opacity = raw <= 0 ? 0 : Math.min(1, raw * 3.1) * targetOpacity;
  el.setAttribute("transform", `rotate(${settleDeg.toFixed(2)}) scale(${scale.toFixed(4)})`);
  el.style.opacity = opacity.toFixed(3);
}

function applySideProgress(
  refs: SideDomRefs,
  data: BotanicalSideData,
  effectiveP: number
): void {
  if (refs.wrapper) {
    refs.wrapper.setAttribute("data-vine-progress", effectiveP.toFixed(3));
  }

  const primDash = ((1 - clamp01(effectiveP)) * 100).toFixed(3);
  if (refs.primaryShadow) refs.primaryShadow.style.strokeDashoffset = primDash;
  if (refs.primaryBase) refs.primaryBase.style.strokeDashoffset = primDash;
  if (refs.primaryLight) refs.primaryLight.style.strokeDashoffset = primDash;

  const secLp = localProgress(
    effectiveP,
    data.secondaryStart,
    data.secondaryEnd - data.secondaryStart
  );
  const secDash = ((1 - secLp) * 100).toFixed(3);
  if (refs.secondaryEdge) refs.secondaryEdge.style.strokeDashoffset = secDash;
  if (refs.secondaryBase) refs.secondaryBase.style.strokeDashoffset = secDash;

  for (let i = 0; i < data.tendrils.length; i += 1) {
    const t = data.tendrils[i];
    const lp = easeOutCubic(localProgress(effectiveP, t.threshold, t.span));
    const dash = ((1 - lp) * 100).toFixed(3);
    const el = refs.tendrils[i];
    const sh = refs.tendrilShadows[i];
    if (el) el.style.strokeDashoffset = dash;
    if (sh) sh.style.strokeDashoffset = dash;
  }

  for (let i = 0; i < data.backLeaves.length; i += 1) {
    const leaf = data.backLeaves[i];
    applyFoliageState(refs.backLeaves[i], effectiveP, leaf.threshold, leaf.span, leaf.settleSign, leaf.targetOpacity);
  }

  for (let i = 0; i < data.backSprigs.length; i += 1) {
    const sprig = data.backSprigs[i];
    applyFoliageState(refs.backSprigs[i], effectiveP, sprig.threshold, sprig.span, sprig.settleSign, sprig.targetOpacity, 12);
  }

  for (let i = 0; i < data.frontLeaves.length; i += 1) {
    const leaf = data.frontLeaves[i];
    applyFoliageState(refs.frontLeaves[i], effectiveP, leaf.threshold, leaf.span, leaf.settleSign, leaf.targetOpacity);
  }

  for (let i = 0; i < data.frontSprigs.length; i += 1) {
    const sprig = data.frontSprigs[i];
    applyFoliageState(refs.frontSprigs[i], effectiveP, sprig.threshold, sprig.span, sprig.settleSign, sprig.targetOpacity, 12);
  }

  for (let i = 0; i < data.buds.length; i += 1) {
    const bud = data.buds[i];
    applyFoliageState(refs.buds[i], effectiveP, bud.threshold, bud.span, bud.settleSign, 0.92, 11);
  }

  for (let i = 0; i < data.nodes.length; i += 1) {
    const el = refs.nodes[i];
    if (!el) continue;
    const raw = localProgress(effectiveP, data.nodes[i].threshold, 0.05);
    el.style.opacity = (raw * 0.72).toFixed(3);
  }
}

/* -------------------------------------------------------------------------- */
/*  SVG sub-renderers                                                         */
/* -------------------------------------------------------------------------- */

function gradUrl(prefix: string, tone: GradTone): string {
  if (tone === "A") return `url(#${prefix}-leafGradA)`;
  if (tone === "B") return `url(#${prefix}-leafGradB)`;
  return `url(#${prefix}-leafGradDark)`;
}

function LeafGraphic({
  blade,
  prefix,
  tone,
}: {
  blade: BladeShapePaths;
  prefix: string;
  tone: GradTone;
}): React.JSX.Element {
  return (
    <>
      <path
        d={blade.bladeD}
        fill={gradUrl(prefix, tone)}
        stroke={VINE_STEM_DARK}
        strokeWidth={tone === "dark" ? 0.5 : 0.62}
        strokeLinejoin="round"
        strokeOpacity={tone === "dark" ? 0.42 : 0.58}
      />
      <path
        d={blade.litRimD}
        stroke={tone === "dark" ? VINE_LEAF_LIGHT : VINE_VEIN}
        strokeWidth={tone === "dark" ? 0.42 : 0.68}
        strokeLinecap="round"
        strokeOpacity={tone === "dark" ? 0.34 : 0.72}
      />
      <path
        d={blade.darkRimD}
        stroke={VINE_STEM_DARK}
        strokeWidth={0.5}
        strokeLinecap="round"
        strokeOpacity={tone === "dark" ? 0.24 : 0.32}
      />
      <path
        d={blade.midribD}
        stroke={VINE_VEIN}
        strokeWidth={0.54}
        strokeLinecap="round"
        strokeOpacity={tone === "dark" ? 0.45 : 0.85}
      />
      {blade.veinsD.map((vd, idx) => (
        <path
          key={idx}
          d={vd}
          stroke={VINE_VEIN}
          strokeWidth={0.38}
          strokeLinecap="round"
          strokeOpacity={tone === "dark" ? 0.32 : 0.68}
        />
      ))}
    </>
  );
}

function BotanicalSvg({
  side,
  data,
  refs,
  initialEffectiveP,
}: {
  side: "left" | "right";
  data: BotanicalSideData;
  refs: React.MutableRefObject<SideDomRefs>;
  initialEffectiveP: number;
}): React.JSX.Element {
  const prefix = `rv-vine-${side}`;
  const preserveAspectRatio = side === "left" ? "xMinYMid slice" : "xMaxYMid slice";

  const primDash = ((1 - clamp01(initialEffectiveP)) * 100).toFixed(3);
  const secDash = (
    (1 - localProgress(initialEffectiveP, data.secondaryStart, data.secondaryEnd - data.secondaryStart)) *
    100
  ).toFixed(3);

  const initTransform = (threshold: number, span: number, settleSign: -1 | 1, maxTilt = 14) => {
    const raw = localProgress(initialEffectiveP, threshold, span);
    const eased = easeOutCubic(raw);
    const scale = 0.01 + eased * 0.99;
    const settleDeg = (1 - eased) * (maxTilt * settleSign);
    return {
      raw,
      transform: `rotate(${settleDeg.toFixed(2)}) scale(${scale.toFixed(4)})`,
    };
  };

  return (
    <svg
      viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
      preserveAspectRatio={preserveAspectRatio}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full"
    >
      <defs>
        {/* 3-tone directional gradients aligned to upper-left key light */}
        <linearGradient id={`${prefix}-leafGradA`} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor={VINE_LEAF_LIGHT} />
          <stop offset="46%" stopColor={VINE_LEAF_MID} />
          <stop offset="100%" stopColor={VINE_LEAF_DARK} />
        </linearGradient>

        <linearGradient id={`${prefix}-leafGradB`} x1="10%" y1="10%" x2="90%" y2="90%">
          <stop offset="0%" stopColor={VINE_LEAF_LIGHT} />
          <stop offset="56%" stopColor={VINE_LEAF_MID} stopOpacity="0.92" />
          <stop offset="100%" stopColor={VINE_LEAF_DARK} stopOpacity="0.96" />
        </linearGradient>

        <linearGradient id={`${prefix}-leafGradDark`} x1="16%" y1="10%" x2="84%" y2="92%">
          <stop offset="0%" stopColor={VINE_LEAF_MID} />
          <stop offset="52%" stopColor={VINE_LEAF_DARK} />
          <stop offset="100%" stopColor={VINE_STEM_DARK} />
        </linearGradient>

        <radialGradient id={`${prefix}-budGrad`} cx="30%" cy="28%" r="76%">
          <stop offset="0%" stopColor={VINE_BUD_LIGHT} />
          <stop offset="48%" stopColor={VINE_BUD} />
          <stop offset="100%" stopColor={VINE_BUD} stopOpacity="0.96" />
        </radialGradient>

        <filter id={`${prefix}-shadow`} x="-35%" y="-10%" width="170%" height="120%">
          <feDropShadow
            dx="0.8"
            dy="1.4"
            stdDeviation="1.4"
            floodColor={VINE_SHADOW}
            floodOpacity="1"
          />
        </filter>
      </defs>

      {/* Layer 1: recessed background under-leaves & distant sprigs */}
      <g>
        {data.backLeaves.map((leaf, idx) => {
          const st = initTransform(leaf.threshold, leaf.span, leaf.settleSign);
          const opacity = st.raw <= 0 ? 0 : Math.min(1, st.raw * 3.1) * leaf.targetOpacity;
          return (
            <g
              key={`bl-${idx}`}
              transform={`translate(${fmt(leaf.x)} ${fmt(leaf.y)}) rotate(${fmt(leaf.angleDeg)})`}
            >
              <g
                ref={(el) => {
                  refs.current.backLeaves[idx] = el;
                }}
                transform={st.transform}
                style={{ opacity: opacity.toFixed(3) }}
              >
                <path
                  d={leaf.petioleD}
                  stroke={VINE_STEM_DARK}
                  strokeWidth={0.7}
                  strokeLinecap="round"
                  strokeOpacity={0.58}
                />
                <LeafGraphic blade={leaf} prefix={prefix} tone={leaf.tone} />
              </g>
            </g>
          );
        })}

        {data.backSprigs.map((sprig, idx) => {
          const st = initTransform(sprig.threshold, sprig.span, sprig.settleSign, 12);
          const opacity = st.raw <= 0 ? 0 : Math.min(1, st.raw * 3.1) * sprig.targetOpacity;
          return (
            <g
              key={`bs-${idx}`}
              transform={`translate(${fmt(sprig.x)} ${fmt(sprig.y)}) rotate(${fmt(sprig.angleDeg)})`}
            >
              <g
                ref={(el) => {
                  refs.current.backSprigs[idx] = el;
                }}
                transform={st.transform}
                style={{ opacity: opacity.toFixed(3) }}
              >
                <path
                  d={sprig.twigD}
                  stroke={VINE_STEM_DARK}
                  strokeWidth={0.72}
                  strokeLinecap="round"
                  strokeOpacity={0.6}
                />
                {sprig.blades.map((b, bIdx) => (
                  <g
                    key={bIdx}
                    transform={`translate(${fmt(b.x)} ${fmt(b.y)}) rotate(${fmt(b.angleDeg)})`}
                  >
                    <LeafGraphic blade={b} prefix={prefix} tone="dark" />
                  </g>
                ))}
              </g>
            </g>
          );
        })}
      </g>

      {/* Layer 2: intertwined companion runner stem (2 synchronized passes) */}
      <g>
        <path
          ref={(el) => {
            refs.current.secondaryEdge = el;
          }}
          d={data.secondaryD}
          pathLength={100}
          transform="translate(0.55 0.95)"
          stroke={VINE_STEM_DARK}
          strokeWidth={data.secondaryWidth + 0.55}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={100}
          strokeOpacity={0.22}
          style={{ strokeDashoffset: secDash }}
        />
        <path
          ref={(el) => {
            refs.current.secondaryBase = el;
          }}
          d={data.secondaryD}
          pathLength={100}
          stroke={VINE_STEM}
          strokeWidth={data.secondaryWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={100}
          strokeOpacity={0.66}
          style={{ strokeDashoffset: secDash }}
        />
      </g>

      {/* Layer 3: multi-pass sculpted primary climbing stem (3 synchronized passes) */}
      <g>
        <path
          ref={(el) => {
            refs.current.primaryShadow = el;
          }}
          d={data.primaryD}
          pathLength={100}
          transform="translate(0.9 1.3)"
          stroke={VINE_SHADOW}
          strokeWidth={data.primaryWidth + 1.3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={100}
          strokeOpacity={0.95}
          style={{ strokeDashoffset: primDash }}
        />
        <path
          ref={(el) => {
            refs.current.primaryBase = el;
          }}
          data-vine-stem="primary"
          d={data.primaryD}
          pathLength={100}
          stroke={VINE_STEM}
          strokeWidth={data.primaryWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={100}
          strokeOpacity={0.9}
          style={{ strokeDashoffset: primDash }}
        />
        <path
          ref={(el) => {
            refs.current.primaryLight = el;
          }}
          d={data.primaryD}
          pathLength={100}
          transform="translate(-0.7 -0.5)"
          stroke={VINE_STEM_LIGHT}
          strokeWidth={Math.max(0.62, data.primaryWidth * 0.36)}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={100}
          strokeOpacity={0.78}
          style={{ strokeDashoffset: primDash }}
        />
      </g>

      {/* Delicate botanical node stipules at branch forks */}
      <g>
        {data.nodes.map((node, idx) => {
          const raw = localProgress(initialEffectiveP, node.threshold, 0.05);
          return (
            <circle
              key={`nd-${idx}`}
              ref={(el) => {
                refs.current.nodes[idx] = el;
              }}
              cx={fmt(node.x)}
              cy={fmt(node.y)}
              r={node.r}
              fill={VINE_STEM_DARK}
              style={{ opacity: (raw * 0.72).toFixed(3) }}
            />
          );
        })}
      </g>

      {/* Layer 4: sunlit foreground foliage, tendrils, sprigs & terracotta buds with organic depth shadow */}
      <g filter={`url(#${prefix}-shadow)`}>
        {/* Curling spiral tendrils */}
        {data.tendrils.map((tendril, idx) => {
          const lp = easeOutCubic(localProgress(initialEffectiveP, tendril.threshold, tendril.span));
          const dash = ((1 - lp) * 100).toFixed(3);
          return (
            <g
              key={`td-${idx}`}
              transform={`translate(${fmt(tendril.x)} ${fmt(tendril.y)}) rotate(${fmt(tendril.angleDeg)})`}
            >
              <path
                ref={(el) => {
                  refs.current.tendrilShadows[idx] = el;
                }}
                d={tendril.d}
                pathLength={100}
                transform="translate(0.45 0.65)"
                stroke={VINE_STEM_DARK}
                strokeWidth={1.1}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={100}
                strokeOpacity={0.22}
                style={{ strokeDashoffset: dash }}
              />
              <path
                ref={(el) => {
                  refs.current.tendrils[idx] = el;
                }}
                d={tendril.d}
                pathLength={100}
                stroke={VINE_STEM}
                strokeWidth={0.92}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={100}
                strokeOpacity={0.72}
                style={{ strokeDashoffset: dash }}
              />
            </g>
          );
        })}

        {/* Paired eucalyptus / olive sprigs */}
        {data.frontSprigs.map((sprig, idx) => {
          const st = initTransform(sprig.threshold, sprig.span, sprig.settleSign, 12);
          const opacity = st.raw <= 0 ? 0 : Math.min(1, st.raw * 3.1) * sprig.targetOpacity;
          return (
            <g
              key={`fs-${idx}`}
              transform={`translate(${fmt(sprig.x)} ${fmt(sprig.y)}) rotate(${fmt(sprig.angleDeg)})`}
            >
              <g
                ref={(el) => {
                  refs.current.frontSprigs[idx] = el;
                }}
                transform={st.transform}
                style={{ opacity: opacity.toFixed(3) }}
              >
                <path
                  d={sprig.twigD}
                  stroke={VINE_STEM}
                  strokeWidth={0.85}
                  strokeLinecap="round"
                  strokeOpacity={0.82}
                />
                {sprig.blades.map((b, bIdx) => (
                  <g
                    key={bIdx}
                    transform={`translate(${fmt(b.x)} ${fmt(b.y)}) rotate(${fmt(b.angleDeg)})`}
                  >
                    <LeafGraphic blade={b} prefix={prefix} tone={b.tone} />
                  </g>
                ))}
              </g>
            </g>
          );
        })}

        {/* Foreground hero heartleaf philodendron, ivy sprouts & eucalyptus blades */}
        {data.frontLeaves.map((leaf, idx) => {
          const st = initTransform(leaf.threshold, leaf.span, leaf.settleSign);
          const opacity = st.raw <= 0 ? 0 : Math.min(1, st.raw * 3.1) * leaf.targetOpacity;
          return (
            <g
              key={`fl-${idx}`}
              transform={`translate(${fmt(leaf.x)} ${fmt(leaf.y)}) rotate(${fmt(leaf.angleDeg)})`}
            >
              <g
                ref={(el) => {
                  refs.current.frontLeaves[idx] = el;
                }}
                transform={st.transform}
                style={{ opacity: opacity.toFixed(3) }}
              >
                <path
                  d={leaf.petioleD}
                  stroke={VINE_STEM}
                  strokeWidth={0.88}
                  strokeLinecap="round"
                  strokeOpacity={0.84}
                />
                <LeafGraphic blade={leaf} prefix={prefix} tone={leaf.tone} />
              </g>
            </g>
          );
        })}

        {/* Warm terracotta botanical buds with cradling sage sepals */}
        {data.buds.map((bud, idx) => {
          const st = initTransform(bud.threshold, bud.span, bud.settleSign, 11);
          const opacity = st.raw <= 0 ? 0 : Math.min(1, st.raw * 3.1) * 0.92;
          return (
            <g
              key={`bd-${idx}`}
              transform={`translate(${fmt(bud.x)} ${fmt(bud.y)}) rotate(${fmt(bud.angleDeg)})`}
            >
              <g
                ref={(el) => {
                  refs.current.buds[idx] = el;
                }}
                transform={st.transform}
                style={{ opacity: opacity.toFixed(3) }}
              >
                <path
                  d={bud.pedicelD}
                  stroke={VINE_STEM}
                  strokeWidth={0.8}
                  strokeLinecap="round"
                  strokeOpacity={0.84}
                />
                <path
                  d={bud.budD}
                  fill={`url(#${prefix}-budGrad)`}
                  stroke={VINE_STEM_DARK}
                  strokeWidth={0.46}
                  strokeOpacity={0.42}
                />
                <path
                  d={bud.shadeArcD}
                  stroke={VINE_STEM_DARK}
                  strokeWidth={0.55}
                  strokeLinecap="round"
                  strokeOpacity={0.28}
                />
                <path
                  d={bud.highlightD}
                  stroke={VINE_BUD_LIGHT}
                  strokeWidth={0.68}
                  strokeLinecap="round"
                  strokeOpacity={0.88}
                />
                <path
                  d={bud.sepalsD}
                  stroke={VINE_STEM}
                  strokeWidth={0.72}
                  strokeLinecap="round"
                  strokeOpacity={0.9}
                />
                <circle cx={fmt(bud.calyxX)} cy={fmt(bud.calyxY)} r={bud.calyxR} fill={VINE_STEM_DARK} fillOpacity={0.75} />
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Global top-to-bottom ScrollVines (0% -> 100% document scroll progress)    */
/* -------------------------------------------------------------------------- */

export function ScrollVines(): React.JSX.Element {
  const leftData = useMemo(() => createLeftVine(), []);
  const rightData = useMemo(() => createRightVine(), []);

  const leftRefs = useRef<SideDomRefs>(createEmptySideRefs());
  const rightRefs = useRef<SideDomRefs>(createEmptySideRefs());

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const p = clamp01(window.scrollY / maxScroll);
      const effectiveP = INITIAL_PROGRESS + p * (1 - INITIAL_PROGRESS);
      applySideProgress(leftRefs.current, leftData, effectiveP);
      applySideProgress(rightRefs.current, rightData, effectiveP);
    };

    const schedule = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    // Unconditional continuous scroll growth (runs even under prefers-reduced-motion)
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(schedule);
      resizeObserver.observe(document.documentElement);
    }

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resizeObserver?.disconnect();
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [leftData, rightData]);

  return (
    <div aria-hidden="true" className="pointer-events-none select-none">
      <div
        ref={(el) => {
          leftRefs.current.wrapper = el;
        }}
        data-scroll-vines-side="left"
        data-vine-progress={INITIAL_PROGRESS.toFixed(3)}
        className="fixed inset-y-0 left-0 z-20 hidden w-[74px] pointer-events-none select-none overflow-hidden xl:block 2xl:w-[126px]"
      >
        <BotanicalSvg
          side="left"
          data={leftData}
          refs={leftRefs}
          initialEffectiveP={INITIAL_PROGRESS}
        />
      </div>

      <div
        ref={(el) => {
          rightRefs.current.wrapper = el;
        }}
        data-scroll-vines-side="right"
        data-vine-progress={INITIAL_PROGRESS.toFixed(3)}
        className="fixed inset-y-0 right-0 z-20 hidden w-[74px] pointer-events-none select-none overflow-hidden xl:block 2xl:w-[126px]"
      >
        <BotanicalSvg
          side="right"
          data={rightData}
          refs={rightRefs}
          initialEffectiveP={INITIAL_PROGRESS}
        />
      </div>
    </div>
  );
}
