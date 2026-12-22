"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";

/* -------------------------------------------------------------------------- */
/*  CSS token palette (adapts automatically to light & html.dark themes)      */
/* -------------------------------------------------------------------------- */

const VINE_STEM = "var(--rv-vine-stem, #4d6e5d)";
const VINE_LEAF = "var(--rv-vine-leaf, #6e8f7c)";
const VINE_LEAF_SOFT = "var(--rv-vine-leaf-soft, #8ba896)";
const VINE_BUD = "var(--rv-vine-bud, #c97e5b)";

const INITIAL_PROGRESS = 0.08;

/* -------------------------------------------------------------------------- */
/*  Math & cubic Bezier spline utilities                                      */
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

function fmt(n: number): string {
  return n.toFixed(2);
}

/**
 * Builds both an SVG path string and an arc-length-parameterized sample table
 * from the exact same cubic Bezier segments so every leaf, bud, and tendril
 * anchors flush onto its parent stem and activates at the exact moment the
 * growing stroke tip passes it.
 */
function buildSpline(segments: CubicSegment[], stepsPerSeg = 36): SampledSpline {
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
    if (samples[mid].fraction <= f) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.fraction - a.fraction || 1;
  const localT = (f - a.fraction) / span;

  // Shortest angular interpolation so angles never wrap wildly past +-180deg.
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
/*  Botanical geometry builders (local coordinates rooted at stem node 0,0)   */
/* -------------------------------------------------------------------------- */

type LeafShape = "lanceolate" | "almond" | "slender";

interface LeafSpec {
  stem: "primary" | "secondary";
  at: number; // arc-length fraction along parent stem
  side: -1 | 1; // which side of the stem tangent the leaf branches toward
  tilt: number; // degrees off stem forward tangent (e.g. 38..66)
  length: number;
  width: number;
  curve: number; // subtle asymmetric blade bow
  shape: LeafShape;
  soft?: boolean;
  /** Optional explicit activation threshold override. */
  threshold?: number;
  span?: number;
}

interface BudSpec {
  stem: "primary" | "secondary";
  at: number;
  side: -1 | 1;
  tilt: number;
  size: number;
  threshold?: number;
  span?: number;
}

interface TendrilSpec {
  at: number; // arc-length fraction along primary stem
  side: -1 | 1;
  tilt: number;
  reach: number;
  curlRadius: number;
  curlDir: -1 | 1;
  threshold: number;
  span: number;
}

interface ResolvedLeaf {
  x: number;
  y: number;
  angleDeg: number;
  side: -1 | 1;
  threshold: number;
  span: number;
  petioleD: string;
  bladeD: string;
  midribD: string;
  veinsD: string[];
  fill: string;
  fillOpacity: number;
  groupOpacity: number;
}

interface ResolvedBud {
  x: number;
  y: number;
  angleDeg: number;
  side: -1 | 1;
  threshold: number;
  span: number;
  pedicelD: string;
  budD: string;
  sepalsD: string;
  highlightD: string;
  size: number;
}

interface ResolvedTendril {
  x: number;
  y: number;
  angleDeg: number;
  d: string;
  threshold: number;
  span: number;
}

interface ResolvedStem {
  d: string;
  strokeWidth: number;
  opacity: number;
  start: number;
  end: number;
}

interface ResolvedNodeDot {
  x: number;
  y: number;
  r: number;
  threshold: number;
}

interface BotanicalSideData {
  primaryStem: ResolvedStem;
  secondaryStem: ResolvedStem;
  tendrils: ResolvedTendril[];
  leaves: ResolvedLeaf[];
  buds: ResolvedBud[];
  nodes: ResolvedNodeDot[];
}

function buildLeafGeometry(spec: LeafSpec): {
  petioleD: string;
  bladeD: string;
  midribD: string;
  veinsD: string[];
} {
  const L = spec.length;
  const W = spec.width;
  const pet = Math.max(3.2, Math.min(7.5, L * 0.2));
  const c = spec.curve;

  const x0 = pet;
  const y0 = c * 0.22;
  const tipX = pet + L;
  const tipY = c;

  // Shape profile factors control widest belly & tip taper.
  const bellyAt =
    spec.shape === "almond" ? 0.36 : spec.shape === "slender" ? 0.3 : 0.38;
  const shoulderAt =
    spec.shape === "almond" ? 0.72 : spec.shape === "slender" ? 0.66 : 0.7;
  const topScale =
    spec.shape === "almond" ? 1.06 : spec.shape === "slender" ? 0.96 : 1.0;
  const botScale =
    spec.shape === "almond" ? 0.98 : spec.shape === "slender" ? 0.92 : 0.94;

  const pTop1X = x0 + L * (bellyAt - 0.14);
  const pTop1Y = y0 - W * topScale + c * 0.18;
  const pTop2X = x0 + L * shoulderAt;
  const pTop2Y = y0 - W * 0.56 * topScale + c * 0.68;

  const pBot1X = x0 + L * shoulderAt;
  const pBot1Y = y0 + W * 0.54 * botScale + c * 0.68;
  const pBot2X = x0 + L * (bellyAt - 0.12);
  const pBot2Y = y0 + W * botScale + c * 0.24;

  const petioleD = `M 0 0 Q ${fmt(pet * 0.5)} ${fmt(y0 * 0.3)}, ${fmt(x0)} ${fmt(y0)}`;
  const bladeD = [
    `M ${fmt(x0)} ${fmt(y0)}`,
    `C ${fmt(pTop1X)} ${fmt(pTop1Y)}, ${fmt(pTop2X)} ${fmt(pTop2Y)}, ${fmt(tipX)} ${fmt(tipY)}`,
    `C ${fmt(pBot1X)} ${fmt(pBot1Y)}, ${fmt(pBot2X)} ${fmt(pBot2Y)}, ${fmt(x0)} ${fmt(y0)}`,
    "Z",
  ].join(" ");

  const midribEndX = x0 + L * 0.87;
  const midribEndY = y0 + (tipY - y0) * 0.88;
  const midribD = `M ${fmt(x0 * 0.95)} ${fmt(y0)} Q ${fmt(x0 + L * 0.44)} ${fmt(y0 + c * 0.44)}, ${fmt(midribEndX)} ${fmt(midribEndY)}`;

  // Add subtle lateral herbarium veins on medium/larger blades.
  const veinsD: string[] = [];
  if (L >= 19) {
    const v1BaseX = x0 + L * 0.28;
    const v1BaseY = y0 + c * 0.24;
    veinsD.push(
      `M ${fmt(v1BaseX)} ${fmt(v1BaseY)} Q ${fmt(v1BaseX + L * 0.11)} ${fmt(v1BaseY - W * 0.34)}, ${fmt(v1BaseX + L * 0.19)} ${fmt(v1BaseY - W * 0.48)}`
    );
    veinsD.push(
      `M ${fmt(v1BaseX + L * 0.04)} ${fmt(v1BaseY)} Q ${fmt(v1BaseX + L * 0.15)} ${fmt(v1BaseY + W * 0.3)}, ${fmt(v1BaseX + L * 0.22)} ${fmt(v1BaseY + W * 0.42)}`
    );
  }
  if (L >= 26) {
    const v2BaseX = x0 + L * 0.54;
    const v2BaseY = y0 + c * 0.52;
    veinsD.push(
      `M ${fmt(v2BaseX)} ${fmt(v2BaseY)} Q ${fmt(v2BaseX + L * 0.08)} ${fmt(v2BaseY - W * 0.25)}, ${fmt(v2BaseX + L * 0.15)} ${fmt(v2BaseY - W * 0.34)}`
    );
    veinsD.push(
      `M ${fmt(v2BaseX + L * 0.02)} ${fmt(v2BaseY)} Q ${fmt(v2BaseX + L * 0.1)} ${fmt(v2BaseY + W * 0.22)}, ${fmt(v2BaseX + L * 0.16)} ${fmt(v2BaseY + W * 0.29)}`
    );
  }

  return { petioleD, bladeD, midribD, veinsD };
}

function buildBudGeometry(size: number): {
  pedicelD: string;
  budD: string;
  sepalsD: string;
  highlightD: string;
} {
  const ped = size * 1.15;
  const rW = size * 0.56;
  const bL = size * 1.55;

  const pedicelD = `M 0 0 Q ${fmt(ped * 0.5)} ${fmt(-size * 0.12)}, ${fmt(ped)} 0`;
  const budD = [
    `M ${fmt(ped)} 0`,
    `C ${fmt(ped + bL * 0.18)} ${fmt(-rW * 1.1)}, ${fmt(ped + bL * 0.72)} ${fmt(-rW * 0.92)}, ${fmt(ped + bL)} 0`,
    `C ${fmt(ped + bL * 0.72)} ${fmt(rW * 0.92)}, ${fmt(ped + bL * 0.18)} ${fmt(rW * 1.1)}, ${fmt(ped)} 0`,
    "Z",
  ].join(" ");

  const sepalsD = [
    `M ${fmt(ped - size * 0.08)} 0 Q ${fmt(ped + bL * 0.26)} ${fmt(-rW * 1.2)}, ${fmt(ped + bL * 0.42)} ${fmt(-rW * 0.62)}`,
    `M ${fmt(ped - size * 0.08)} 0 Q ${fmt(ped + bL * 0.26)} ${fmt(rW * 1.2)}, ${fmt(ped + bL * 0.42)} ${fmt(rW * 0.62)}`,
  ].join(" ");

  const highlightD = `M ${fmt(ped + bL * 0.28)} ${fmt(-rW * 0.24)} Q ${fmt(ped + bL * 0.58)} ${fmt(-rW * 0.34)}, ${fmt(ped + bL * 0.78)} ${fmt(-rW * 0.1)}`;

  return { pedicelD, budD, sepalsD, highlightD };
}

/**
 * Generates an organic spiral tendril rooted flush at (0, 0) heading outward
 * along +x before curling gracefully into a fine 1.3-turn botanical coil.
 */
function buildTendrilPath(
  reach: number,
  curlRadius: number,
  curlDir: -1 | 1
): string {
  const s1x = reach * 0.48;
  const s1y = -curlDir * reach * 0.16;
  const s2x = reach * 0.85;
  const s2y = curlDir * reach * 0.08;
  const startCurlX = reach;
  const startCurlY = curlDir * curlRadius * 0.15;

  const cx = startCurlX + curlRadius * 0.32;
  const cy = startCurlY + curlDir * curlRadius * 0.95;

  const points: string[] = [
    `M 0 0`,
    `C ${fmt(s1x)} ${fmt(s1y)}, ${fmt(s2x)} ${fmt(s2y)}, ${fmt(startCurlX)} ${fmt(startCurlY)}`,
  ];

  // Spiral segments curling smoothly inward toward (cx, cy).
  const totalTheta = Math.PI * 2.55;
  const baseAngle = Math.atan2(startCurlY - cy, startCurlX - cx);
  const startRadius = Math.hypot(startCurlX - cx, startCurlY - cy);
  const steps = 16;

  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const angle = baseAngle + curlDir * totalTheta * t;
    const r = startRadius * (1 - 0.74 * t);
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    points.push(`L ${fmt(px)} ${fmt(py)}`);
  }

  return points.join(" ");
}

function resolveSide(input: {
  primarySegments: CubicSegment[];
  secondarySegments: CubicSegment[];
  primaryWidth: number;
  primaryOpacity: number;
  secondaryWidth: number;
  secondaryOpacity: number;
  secondaryStart?: number;
  secondaryEnd?: number;
  tendrils: TendrilSpec[];
  leaves: LeafSpec[];
  buds: BudSpec[];
}): BotanicalSideData {
  const primary = buildSpline(input.primarySegments);
  const secondary = buildSpline(input.secondarySegments);
  const secStart = input.secondaryStart ?? 0.03;
  const secEnd = input.secondaryEnd ?? 0.96;

  const leaves: ResolvedLeaf[] = input.leaves.map((spec) => {
    const spline = spec.stem === "primary" ? primary : secondary;
    const node = sampleAtFraction(spline, spec.at);
    const geom = buildLeafGeometry(spec);
    const stemGlobalThreshold =
      spec.stem === "primary"
        ? node.fraction
        : secStart + node.fraction * (secEnd - secStart);

    return {
      x: node.x,
      y: node.y,
      angleDeg: node.angleDeg + spec.side * spec.tilt,
      side: spec.side,
      threshold: clamp01(spec.threshold ?? stemGlobalThreshold - 0.015),
      span: spec.span ?? 0.11,
      ...geom,
      fill: spec.soft ? VINE_LEAF_SOFT : VINE_LEAF,
      fillOpacity: spec.soft ? 0.52 : 0.62,
      groupOpacity: spec.soft ? 0.56 : 0.64,
    };
  });

  const buds: ResolvedBud[] = input.buds.map((spec) => {
    const spline = spec.stem === "primary" ? primary : secondary;
    const node = sampleAtFraction(spline, spec.at);
    const geom = buildBudGeometry(spec.size);
    const stemGlobalThreshold =
      spec.stem === "primary"
        ? node.fraction
        : secStart + node.fraction * (secEnd - secStart);

    return {
      x: node.x,
      y: node.y,
      angleDeg: node.angleDeg + spec.side * spec.tilt,
      side: spec.side,
      threshold: clamp01(spec.threshold ?? stemGlobalThreshold),
      span: spec.span ?? 0.09,
      size: spec.size,
      ...geom,
    };
  });

  const tendrils: ResolvedTendril[] = input.tendrils.map((spec) => {
    const node = sampleAtFraction(primary, spec.at);
    return {
      x: node.x,
      y: node.y,
      angleDeg: node.angleDeg + spec.side * spec.tilt,
      d: buildTendrilPath(spec.reach, spec.curlRadius, spec.curlDir),
      threshold: spec.threshold,
      span: spec.span,
    };
  });

  const nodes: ResolvedNodeDot[] = tendrils.map((tendril) => ({
    x: tendril.x,
    y: tendril.y,
    r: 1.55,
    threshold: Math.max(0.02, tendril.threshold - 0.01),
  }));

  return {
    primaryStem: {
      d: primary.d,
      strokeWidth: input.primaryWidth,
      opacity: input.primaryOpacity,
      start: 0,
      end: 1,
    },
    secondaryStem: {
      d: secondary.d,
      strokeWidth: input.secondaryWidth,
      opacity: input.secondaryOpacity,
      start: secStart,
      end: secEnd,
    },
    tendrils,
    leaves,
    buds,
    nodes,
  };
}

/* -------------------------------------------------------------------------- */
/*  Imperative DOM updater (zero React re-renders during scroll)              */
/* -------------------------------------------------------------------------- */

interface SideDomRefs {
  primaryStem: SVGPathElement | null;
  secondaryStem: SVGPathElement | null;
  tendrils: Array<SVGPathElement | null>;
  leaves: Array<SVGGElement | null>;
  buds: Array<SVGGElement | null>;
  nodes: Array<SVGCircleElement | null>;
}

function createEmptySideRefs(): SideDomRefs {
  return {
    primaryStem: null,
    secondaryStem: null,
    tendrils: [],
    leaves: [],
    buds: [],
    nodes: [],
  };
}

function localProgress(p: number, start: number, span: number): number {
  if (span <= 0) return p >= start ? 1 : 0;
  return clamp01((p - start) / span);
}

function applySideProgress(
  refs: SideDomRefs,
  data: BotanicalSideData,
  effectiveP: number
): void {
  if (refs.primaryStem) {
    const lp = localProgress(
      effectiveP,
      data.primaryStem.start,
      data.primaryStem.end - data.primaryStem.start
    );
    refs.primaryStem.style.strokeDashoffset = ((1 - lp) * 100).toFixed(3);
  }

  if (refs.secondaryStem) {
    const lp = localProgress(
      effectiveP,
      data.secondaryStem.start,
      data.secondaryStem.end - data.secondaryStem.start
    );
    refs.secondaryStem.style.strokeDashoffset = ((1 - lp) * 100).toFixed(3);
  }

  for (let i = 0; i < data.tendrils.length; i += 1) {
    const el = refs.tendrils[i];
    if (!el) continue;
    const t = data.tendrils[i];
    const lp = easeOutCubic(localProgress(effectiveP, t.threshold, t.span));
    el.style.strokeDashoffset = ((1 - lp) * 100).toFixed(3);
  }

  for (let i = 0; i < data.leaves.length; i += 1) {
    const el = refs.leaves[i];
    if (!el) continue;
    const leaf = data.leaves[i];
    const raw = localProgress(effectiveP, leaf.threshold, leaf.span);
    const eased = easeOutCubic(raw);
    const scale = 0.001 + eased * 0.999;
    const settleAngle = (1 - eased) * (-18 * leaf.side);
    const opacity = raw <= 0 ? 0 : Math.min(1, raw * 3.4) * leaf.groupOpacity;
    el.setAttribute(
      "transform",
      `rotate(${settleAngle.toFixed(2)}) scale(${scale.toFixed(4)})`
    );
    el.style.opacity = opacity.toFixed(3);
  }

  for (let i = 0; i < data.buds.length; i += 1) {
    const el = refs.buds[i];
    if (!el) continue;
    const bud = data.buds[i];
    const raw = localProgress(effectiveP, bud.threshold, bud.span);
    const eased = easeOutCubic(raw);
    const scale = 0.001 + eased * 0.999;
    const settleAngle = (1 - eased) * (-12 * bud.side);
    const opacity = raw <= 0 ? 0 : Math.min(1, raw * 3.8) * 0.65;
    el.setAttribute(
      "transform",
      `rotate(${settleAngle.toFixed(2)}) scale(${scale.toFixed(4)})`
    );
    el.style.opacity = opacity.toFixed(3);
  }

  for (let i = 0; i < data.nodes.length; i += 1) {
    const el = refs.nodes[i];
    if (!el) continue;
    const node = data.nodes[i];
    const raw = localProgress(effectiveP, node.threshold, 0.05);
    el.style.opacity = (raw * 0.56).toFixed(3);
  }
}

/* -------------------------------------------------------------------------- */
/*  Reusable SVG botanical layer renderer                                     */
/* -------------------------------------------------------------------------- */

function BotanicalSvg({
  data,
  viewBox,
  preserveAspectRatio,
  refs,
  initialEffectiveP,
  className,
}: {
  data: BotanicalSideData;
  viewBox: string;
  preserveAspectRatio: string;
  refs: React.MutableRefObject<SideDomRefs>;
  initialEffectiveP: number;
  className: string;
}): React.JSX.Element {
  const primDash = ((1 - clamp01(initialEffectiveP)) * 100).toFixed(3);
  const secDash = (
    (1 -
      localProgress(
        initialEffectiveP,
        data.secondaryStem.start,
        data.secondaryStem.end - data.secondaryStem.start
      )) *
    100
  ).toFixed(3);

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio={preserveAspectRatio}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Secondary intertwined stem (behind primary for organic depth) */}
      <path
        ref={(el) => {
          refs.current.secondaryStem = el;
        }}
        d={data.secondaryStem.d}
        pathLength={100}
        stroke={VINE_STEM}
        strokeWidth={data.secondaryStem.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={100}
        strokeOpacity={data.secondaryStem.opacity}
        style={{ strokeDashoffset: secDash }}
      />

      {/* Primary winding botanical vine stem */}
      <path
        ref={(el) => {
          refs.current.primaryStem = el;
        }}
        d={data.primaryStem.d}
        pathLength={100}
        stroke={VINE_STEM}
        strokeWidth={data.primaryStem.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={100}
        strokeOpacity={data.primaryStem.opacity}
        style={{ strokeDashoffset: primDash }}
      />

      {/* Curling tendrils branching seamlessly off the main stem */}
      {data.tendrils.map((tendril, idx) => {
        const lp = easeOutCubic(
          localProgress(initialEffectiveP, tendril.threshold, tendril.span)
        );
        const dash = ((1 - lp) * 100).toFixed(3);
        return (
          <g
            key={`t-${idx}`}
            transform={`translate(${fmt(tendril.x)} ${fmt(tendril.y)}) rotate(${fmt(tendril.angleDeg)})`}
          >
            <path
              ref={(el) => {
                refs.current.tendrils[idx] = el;
              }}
              d={tendril.d}
              pathLength={100}
              stroke={VINE_STEM}
              strokeWidth={0.85}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={100}
              strokeOpacity={0.48}
              style={{ strokeDashoffset: dash }}
            />
          </g>
        );
      })}

      {/* Subtle herbarium node dots at tendril forks */}
      {data.nodes.map((node, idx) => {
        const raw = localProgress(initialEffectiveP, node.threshold, 0.05);
        return (
          <circle
            key={`n-${idx}`}
            ref={(el) => {
              refs.current.nodes[idx] = el;
            }}
            cx={fmt(node.x)}
            cy={fmt(node.y)}
            r={node.r}
            fill={VINE_STEM}
            style={{ opacity: (raw * 0.56).toFixed(3) }}
          />
        );
      })}

      {/* Veined botanical leaves */}
      {data.leaves.map((leaf, idx) => {
        const raw = localProgress(initialEffectiveP, leaf.threshold, leaf.span);
        const eased = easeOutCubic(raw);
        const scale = 0.001 + eased * 0.999;
        const settleAngle = (1 - eased) * (-18 * leaf.side);
        const opacity =
          raw <= 0 ? 0 : Math.min(1, raw * 3.4) * leaf.groupOpacity;

        return (
          <g
            key={`l-${idx}`}
            transform={`translate(${fmt(leaf.x)} ${fmt(leaf.y)}) rotate(${fmt(leaf.angleDeg)})`}
          >
            <g
              ref={(el) => {
                refs.current.leaves[idx] = el;
              }}
              transform={`rotate(${settleAngle.toFixed(2)}) scale(${scale.toFixed(4)})`}
              style={{ opacity: opacity.toFixed(3) }}
            >
              <path
                d={leaf.petioleD}
                stroke={VINE_STEM}
                strokeWidth={0.72}
                strokeLinecap="round"
                strokeOpacity={0.78}
              />
              <path
                d={leaf.bladeD}
                fill={leaf.fill}
                fillOpacity={leaf.fillOpacity}
                stroke={VINE_STEM}
                strokeWidth={0.68}
                strokeLinejoin="round"
                strokeOpacity={0.76}
              />
              <path
                d={leaf.midribD}
                stroke={VINE_STEM}
                strokeWidth={0.56}
                strokeLinecap="round"
                strokeOpacity={0.72}
              />
              {leaf.veinsD.map((vd, vIdx) => (
                <path
                  key={vIdx}
                  d={vd}
                  stroke={VINE_STEM}
                  strokeWidth={0.38}
                  strokeLinecap="round"
                  strokeOpacity={0.52}
                />
              ))}
            </g>
          </g>
        );
      })}

      {/* Rare warm terracotta buds with tiny sage sepals */}
      {data.buds.map((bud, idx) => {
        const raw = localProgress(initialEffectiveP, bud.threshold, bud.span);
        const eased = easeOutCubic(raw);
        const scale = 0.001 + eased * 0.999;
        const settleAngle = (1 - eased) * (-12 * bud.side);
        const opacity = raw <= 0 ? 0 : Math.min(1, raw * 3.8) * 0.65;

        return (
          <g
            key={`b-${idx}`}
            transform={`translate(${fmt(bud.x)} ${fmt(bud.y)}) rotate(${fmt(bud.angleDeg)})`}
          >
            <g
              ref={(el) => {
                refs.current.buds[idx] = el;
              }}
              transform={`rotate(${settleAngle.toFixed(2)}) scale(${scale.toFixed(4)})`}
              style={{ opacity: opacity.toFixed(3) }}
            >
              <path
                d={bud.pedicelD}
                stroke={VINE_STEM}
                strokeWidth={0.7}
                strokeLinecap="round"
                strokeOpacity={0.75}
              />
              <path
                d={bud.budD}
                fill={VINE_BUD}
                fillOpacity={0.86}
                stroke={VINE_BUD}
                strokeWidth={0.52}
                strokeOpacity={0.92}
              />
              <path
                d={bud.highlightD}
                stroke="#fff7f0"
                strokeWidth={0.45}
                strokeLinecap="round"
                strokeOpacity={0.45}
              />
              <path
                d={bud.sepalsD}
                stroke={VINE_STEM}
                strokeWidth={0.62}
                strokeLinecap="round"
                strokeOpacity={0.82}
              />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Global ScrollVines geometry (asymmetric left & right herbarium lianas)    */
/* -------------------------------------------------------------------------- */

function createGlobalLeftVine(): BotanicalSideData {
  // Graceful S-curve hugging the left outer edge (x ~ 16..56 so primary stem
  // remains richly framed even at 1024px where slice shows ~0..73 viewBox px).
  const primarySegments: CubicSegment[] = [
    {
      p0: { x: 24, y: -22 },
      p1: { x: 18, y: 58 },
      p2: { x: 56, y: 112 },
      p3: { x: 48, y: 186 },
    },
    {
      p0: { x: 48, y: 186 },
      p1: { x: 40, y: 262 },
      p2: { x: 14, y: 294 },
      p3: { x: 20, y: 372 },
    },
    {
      p0: { x: 20, y: 372 },
      p1: { x: 26, y: 448 },
      p2: { x: 60, y: 486 },
      p3: { x: 52, y: 564 },
    },
    {
      p0: { x: 52, y: 564 },
      p1: { x: 44, y: 638 },
      p2: { x: 15, y: 676 },
      p3: { x: 22, y: 746 },
    },
    {
      p0: { x: 22, y: 746 },
      p1: { x: 28, y: 814 },
      p2: { x: 52, y: 862 },
      p3: { x: 38, y: 924 },
    },
  ];

  // Thinner companion strand weaving behind & across the primary stem.
  const secondarySegments: CubicSegment[] = [
    {
      p0: { x: 44, y: -16 },
      p1: { x: 54, y: 72 },
      p2: { x: 20, y: 138 },
      p3: { x: 28, y: 224 },
    },
    {
      p0: { x: 28, y: 224 },
      p1: { x: 36, y: 306 },
      p2: { x: 66, y: 360 },
      p3: { x: 54, y: 442 },
    },
    {
      p0: { x: 54, y: 442 },
      p1: { x: 42, y: 518 },
      p2: { x: 18, y: 584 },
      p3: { x: 30, y: 664 },
    },
    {
      p0: { x: 30, y: 664 },
      p1: { x: 42, y: 740 },
      p2: { x: 64, y: 804 },
      p3: { x: 48, y: 916 },
    },
  ];

  const tendrils: TendrilSpec[] = [
    { at: 0.15, side: -1, tilt: 48, reach: 26, curlRadius: 11, curlDir: 1, threshold: 0.15, span: 0.14 },
    { at: 0.32, side: -1, tilt: 54, reach: 30, curlRadius: 12, curlDir: -1, threshold: 0.32, span: 0.14 },
    { at: 0.50, side: 1, tilt: 44, reach: 22, curlRadius: 10, curlDir: 1, threshold: 0.50, span: 0.13 },
    { at: 0.68, side: -1, tilt: 50, reach: 32, curlRadius: 13, curlDir: -1, threshold: 0.68, span: 0.14 },
    { at: 0.82, side: -1, tilt: 42, reach: 26, curlRadius: 11, curlDir: 1, threshold: 0.82, span: 0.13 },
  ];

  // 17 asymmetrically spaced herbarium leaves across primary + secondary stems.
  const leaves: LeafSpec[] = [
    { stem: "primary", at: 0.055, side: -1, tilt: 50, length: 21, width: 7.4, curve: -2.2, shape: "slender", threshold: 0.05, span: 0.1 },
    { stem: "primary", at: 0.095, side: 1, tilt: 48, length: 25, width: 9.2, curve: 2.0, shape: "almond", soft: true },
    { stem: "primary", at: 0.175, side: -1, tilt: 56, length: 30, width: 10.6, curve: -2.8, shape: "lanceolate" },
    { stem: "secondary", at: 0.19, side: -1, tilt: 46, length: 20, width: 7.2, curve: -1.8, shape: "slender", soft: true },
    { stem: "primary", at: 0.25, side: 1, tilt: 54, length: 24, width: 8.8, curve: 2.4, shape: "almond", soft: true },
    { stem: "primary", at: 0.30, side: -1, tilt: 44, length: 28, width: 9.8, curve: -2.1, shape: "lanceolate" },
    { stem: "secondary", at: 0.36, side: -1, tilt: 58, length: 26, width: 9.4, curve: -2.6, shape: "almond" },
    { stem: "primary", at: 0.42, side: -1, tilt: 60, length: 31, width: 11.2, curve: -3.0, shape: "almond" },
    { stem: "primary", at: 0.47, side: 1, tilt: 46, length: 22, width: 7.6, curve: 1.8, shape: "slender", soft: true },
    { stem: "primary", at: 0.54, side: -1, tilt: 52, length: 27, width: 9.6, curve: -2.4, shape: "lanceolate" },
    { stem: "secondary", at: 0.57, side: -1, tilt: 48, length: 23, width: 8.4, curve: -2.0, shape: "slender", soft: true },
    { stem: "primary", at: 0.62, side: 1, tilt: 52, length: 26, width: 9.4, curve: 2.2, shape: "almond", soft: true },
    { stem: "primary", at: 0.70, side: -1, tilt: 58, length: 30, width: 10.8, curve: -2.8, shape: "lanceolate" },
    { stem: "secondary", at: 0.76, side: -1, tilt: 44, length: 22, width: 8.0, curve: -1.8, shape: "almond", soft: true },
    { stem: "primary", at: 0.80, side: 1, tilt: 48, length: 21, width: 7.4, curve: 1.9, shape: "slender", soft: true },
    { stem: "primary", at: 0.86, side: -1, tilt: 54, length: 28, width: 10.0, curve: -2.5, shape: "almond" },
    { stem: "primary", at: 0.925, side: -1, tilt: 42, length: 22, width: 7.6, curve: -1.9, shape: "slender", threshold: 0.91, span: 0.085 },
  ];

  // 4 rare warm terracotta buds.
  const buds: BudSpec[] = [
    { stem: "primary", at: 0.215, side: -1, tilt: 36, size: 4.8 },
    { stem: "secondary", at: 0.445, side: -1, tilt: 34, size: 5.2 },
    { stem: "primary", at: 0.655, side: -1, tilt: 40, size: 5.0 },
    { stem: "primary", at: 0.885, side: 1, tilt: 32, size: 4.5, threshold: 0.88, span: 0.09 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 1.75,
    primaryOpacity: 0.56,
    secondaryWidth: 0.92,
    secondaryOpacity: 0.42,
    tendrils,
    leaves,
    buds,
  });
}

function createGlobalRightVine(): BotanicalSideData {
  // Distinct asymmetric S-curve (NOT a mirror of left!), hugging the right edge
  // (x ~ 86..126 so primary stem stays richly visible at 1024px+ slice bounds).
  const primarySegments: CubicSegment[] = [
    {
      p0: { x: 122, y: -22 },
      p1: { x: 130, y: 42 },
      p2: { x: 90, y: 88 },
      p3: { x: 94, y: 158 },
    },
    {
      p0: { x: 94, y: 158 },
      p1: { x: 98, y: 230 },
      p2: { x: 130, y: 274 },
      p3: { x: 124, y: 348 },
    },
    {
      p0: { x: 124, y: 348 },
      p1: { x: 118, y: 416 },
      p2: { x: 82, y: 446 },
      p3: { x: 88, y: 522 },
    },
    {
      p0: { x: 88, y: 522 },
      p1: { x: 94, y: 598 },
      p2: { x: 128, y: 632 },
      p3: { x: 120, y: 706 },
    },
    {
      p0: { x: 120, y: 706 },
      p1: { x: 112, y: 778 },
      p2: { x: 86, y: 828 },
      p3: { x: 102, y: 924 },
    },
  ];

  // Distinctly phased secondary stem weaving gracefully down the right margin.
  const secondarySegments: CubicSegment[] = [
    {
      p0: { x: 98, y: -14 },
      p1: { x: 88, y: 68 },
      p2: { x: 122, y: 146 },
      p3: { x: 114, y: 238 },
    },
    {
      p0: { x: 114, y: 238 },
      p1: { x: 106, y: 318 },
      p2: { x: 76, y: 368 },
      p3: { x: 90, y: 454 },
    },
    {
      p0: { x: 90, y: 454 },
      p1: { x: 104, y: 536 },
      p2: { x: 126, y: 594 },
      p3: { x: 110, y: 686 },
    },
    {
      p0: { x: 110, y: 686 },
      p1: { x: 96, y: 764 },
      p2: { x: 78, y: 834 },
      p3: { x: 92, y: 916 },
    },
  ];

  const tendrils: TendrilSpec[] = [
    { at: 0.15, side: 1, tilt: 52, reach: 28, curlRadius: 11, curlDir: -1, threshold: 0.15, span: 0.14 },
    { at: 0.32, side: -1, tilt: 44, reach: 22, curlRadius: 9.5, curlDir: 1, threshold: 0.32, span: 0.13 },
    { at: 0.50, side: 1, tilt: 56, reach: 31, curlRadius: 12.5, curlDir: 1, threshold: 0.50, span: 0.14 },
    { at: 0.68, side: 1, tilt: 48, reach: 27, curlRadius: 11, curlDir: -1, threshold: 0.68, span: 0.14 },
    { at: 0.82, side: 1, tilt: 46, reach: 29, curlRadius: 12, curlDir: 1, threshold: 0.82, span: 0.13 },
  ];

  // 18 veined botanical leaves across primary & secondary right stems.
  const leaves: LeafSpec[] = [
    { stem: "primary", at: 0.052, side: 1, tilt: 52, length: 22, width: 8.0, curve: 2.0, shape: "almond", threshold: 0.05, span: 0.1 },
    { stem: "primary", at: 0.088, side: -1, tilt: 46, length: 20, width: 7.0, curve: -1.6, shape: "slender", soft: true },
    { stem: "primary", at: 0.14, side: 1, tilt: 58, length: 29, width: 10.2, curve: 2.6, shape: "lanceolate" },
    { stem: "secondary", at: 0.185, side: 1, tilt: 48, length: 23, width: 8.4, curve: 2.1, shape: "almond", soft: true },
    { stem: "primary", at: 0.23, side: -1, tilt: 52, length: 24, width: 8.6, curve: -2.0, shape: "almond", soft: true },
    { stem: "primary", at: 0.285, side: 1, tilt: 50, length: 30, width: 10.8, curve: 2.8, shape: "lanceolate" },
    { stem: "secondary", at: 0.34, side: 1, tilt: 56, length: 25, width: 9.0, curve: 2.3, shape: "slender" },
    { stem: "primary", at: 0.39, side: 1, tilt: 60, length: 27, width: 9.8, curve: 2.4, shape: "almond" },
    { stem: "primary", at: 0.445, side: -1, tilt: 46, length: 22, width: 7.6, curve: -1.9, shape: "slender", soft: true },
    { stem: "primary", at: 0.515, side: 1, tilt: 54, length: 31, width: 11.2, curve: 3.0, shape: "almond" },
    { stem: "secondary", at: 0.55, side: 1, tilt: 44, length: 21, width: 7.5, curve: 1.7, shape: "slender", soft: true },
    { stem: "primary", at: 0.60, side: -1, tilt: 50, length: 25, width: 8.8, curve: -2.1, shape: "lanceolate", soft: true },
    { stem: "primary", at: 0.665, side: 1, tilt: 56, length: 28, width: 9.8, curve: 2.5, shape: "lanceolate" },
    { stem: "secondary", at: 0.72, side: 1, tilt: 50, length: 24, width: 8.6, curve: 2.2, shape: "almond", soft: true },
    { stem: "primary", at: 0.77, side: -1, tilt: 48, length: 22, width: 7.8, curve: -1.8, shape: "slender", soft: true },
    { stem: "primary", at: 0.835, side: 1, tilt: 54, length: 29, width: 10.4, curve: 2.7, shape: "almond" },
    { stem: "secondary", at: 0.89, side: 1, tilt: 42, length: 20, width: 7.2, curve: 1.8, shape: "slender", soft: true },
    { stem: "primary", at: 0.935, side: 1, tilt: 44, length: 24, width: 8.4, curve: 2.1, shape: "lanceolate", threshold: 0.915, span: 0.085 },
  ];

  // 4 rare warm terracotta buds.
  const buds: BudSpec[] = [
    { stem: "primary", at: 0.195, side: 1, tilt: 34, size: 4.9 },
    { stem: "secondary", at: 0.415, side: 1, tilt: 38, size: 5.1 },
    { stem: "primary", at: 0.635, side: 1, tilt: 36, size: 4.8 },
    { stem: "primary", at: 0.90, side: -1, tilt: 32, size: 4.6, threshold: 0.89, span: 0.085 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 1.75,
    primaryOpacity: 0.56,
    secondaryWidth: 0.92,
    secondaryOpacity: 0.42,
    tendrils,
    leaves,
    buds,
  });
}

/* -------------------------------------------------------------------------- */
/*  PinnedStageVines geometry ("services" and "process" variants)             */
/* -------------------------------------------------------------------------- */

function createServicesLeftVine(): BotanicalSideData {
  // Lower-corner creeping arch rising softly up the left frame of #servicios.
  const primarySegments: CubicSegment[] = [
    {
      p0: { x: 14, y: 742 },
      p1: { x: 46, y: 678 },
      p2: { x: 74, y: 604 },
      p3: { x: 54, y: 518 },
    },
    {
      p0: { x: 54, y: 518 },
      p1: { x: 34, y: 432 },
      p2: { x: 14, y: 366 },
      p3: { x: 36, y: 280 },
    },
    {
      p0: { x: 36, y: 280 },
      p1: { x: 52, y: 218 },
      p2: { x: 42, y: 174 },
      p3: { x: 58, y: 138 },
    },
  ];

  const secondarySegments: CubicSegment[] = [
    {
      p0: { x: 34, y: 742 },
      p1: { x: 64, y: 696 },
      p2: { x: 92, y: 638 },
      p3: { x: 78, y: 558 },
    },
    {
      p0: { x: 78, y: 558 },
      p1: { x: 68, y: 500 },
      p2: { x: 48, y: 462 },
      p3: { x: 60, y: 416 },
    },
  ];

  const tendrils: TendrilSpec[] = [
    { at: 0.28, side: 1, tilt: 48, reach: 20, curlRadius: 9, curlDir: -1, threshold: 0.26, span: 0.16 },
    { at: 0.62, side: 1, tilt: 42, reach: 22, curlRadius: 9.5, curlDir: 1, threshold: 0.6, span: 0.16 },
  ];

  const leaves: LeafSpec[] = [
    { stem: "primary", at: 0.08, side: 1, tilt: 48, length: 22, width: 8.0, curve: 2.0, shape: "almond", threshold: 0.05, span: 0.12 },
    { stem: "primary", at: 0.18, side: -1, tilt: 50, length: 20, width: 7.4, curve: -1.8, shape: "slender", soft: true },
    { stem: "secondary", at: 0.24, side: 1, tilt: 46, length: 19, width: 7.2, curve: 1.8, shape: "almond", soft: true },
    { stem: "primary", at: 0.36, side: 1, tilt: 52, length: 26, width: 9.4, curve: 2.4, shape: "lanceolate" },
    { stem: "secondary", at: 0.66, side: 1, tilt: 44, length: 20, width: 7.4, curve: 1.9, shape: "slender", soft: true },
    { stem: "primary", at: 0.54, side: -1, tilt: 48, length: 23, width: 8.2, curve: -2.0, shape: "almond", soft: true },
    { stem: "primary", at: 0.72, side: 1, tilt: 54, length: 25, width: 9.2, curve: 2.3, shape: "almond" },
    { stem: "primary", at: 0.86, side: -1, tilt: 44, length: 19, width: 6.8, curve: -1.7, shape: "slender", soft: true },
    { stem: "primary", at: 0.94, side: 1, tilt: 34, length: 20, width: 7.2, curve: 1.6, shape: "lanceolate", threshold: 0.88, span: 0.11 },
  ];

  const buds: BudSpec[] = [
    { stem: "primary", at: 0.45, side: 1, tilt: 36, size: 4.5 },
    { stem: "secondary", at: 0.88, side: 1, tilt: 28, size: 4.2, span: 0.12 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 1.55,
    primaryOpacity: 0.52,
    secondaryWidth: 0.85,
    secondaryOpacity: 0.38,
    secondaryStart: 0.08,
    secondaryEnd: 0.68,
    tendrils,
    leaves,
    buds,
  });
}

function createServicesRightVine(): BotanicalSideData {
  // Asymmetric lower-right arch for #servicios.
  const primarySegments: CubicSegment[] = [
    {
      p0: { x: 108, y: 742 },
      p1: { x: 76, y: 684 },
      p2: { x: 42, y: 618 },
      p3: { x: 60, y: 526 },
    },
    {
      p0: { x: 60, y: 526 },
      p1: { x: 78, y: 438 },
      p2: { x: 104, y: 360 },
      p3: { x: 82, y: 266 },
    },
    {
      p0: { x: 82, y: 266 },
      p1: { x: 64, y: 196 },
      p2: { x: 76, y: 148 },
      p3: { x: 58, y: 108 },
    },
  ];

  const secondarySegments: CubicSegment[] = [
    {
      p0: { x: 86, y: 742 },
      p1: { x: 54, y: 700 },
      p2: { x: 26, y: 644 },
      p3: { x: 44, y: 572 },
    },
    {
      p0: { x: 44, y: 572 },
      p1: { x: 56, y: 522 },
      p2: { x: 70, y: 486 },
      p3: { x: 56, y: 440 },
    },
  ];

  const tendrils: TendrilSpec[] = [
    { at: 0.24, side: -1, tilt: 50, reach: 21, curlRadius: 9, curlDir: 1, threshold: 0.24, span: 0.16 },
    { at: 0.58, side: -1, tilt: 46, reach: 23, curlRadius: 9.5, curlDir: -1, threshold: 0.56, span: 0.16 },
    { at: 0.80, side: -1, tilt: 40, reach: 18, curlRadius: 8, curlDir: 1, threshold: 0.78, span: 0.14 },
  ];

  const leaves: LeafSpec[] = [
    { stem: "primary", at: 0.09, side: -1, tilt: 50, length: 21, width: 7.8, curve: -1.8, shape: "almond", threshold: 0.05, span: 0.12 },
    { stem: "primary", at: 0.20, side: 1, tilt: 46, length: 19, width: 7.0, curve: 1.6, shape: "slender", soft: true },
    { stem: "secondary", at: 0.30, side: -1, tilt: 48, length: 20, width: 7.5, curve: -1.9, shape: "almond", soft: true },
    { stem: "primary", at: 0.38, side: -1, tilt: 54, length: 27, width: 9.6, curve: -2.4, shape: "lanceolate" },
    { stem: "primary", at: 0.52, side: 1, tilt: 48, length: 22, width: 8.0, curve: 1.9, shape: "almond", soft: true },
    { stem: "secondary", at: 0.76, side: -1, tilt: 42, length: 18, width: 6.8, curve: -1.6, shape: "slender", soft: true },
    { stem: "primary", at: 0.68, side: -1, tilt: 52, length: 26, width: 9.2, curve: -2.3, shape: "lanceolate" },
    { stem: "primary", at: 0.84, side: 1, tilt: 44, length: 19, width: 7.0, curve: 1.6, shape: "slender", soft: true },
    { stem: "primary", at: 0.94, side: -1, tilt: 36, length: 21, width: 7.6, curve: -1.7, shape: "almond", threshold: 0.88, span: 0.11 },
  ];

  const buds: BudSpec[] = [
    { stem: "primary", at: 0.46, side: -1, tilt: 36, size: 4.4 },
    { stem: "primary", at: 0.78, side: -1, tilt: 30, size: 4.3 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 1.55,
    primaryOpacity: 0.52,
    secondaryWidth: 0.85,
    secondaryOpacity: 0.38,
    secondaryStart: 0.06,
    secondaryEnd: 0.66,
    tendrils,
    leaves,
    buds,
  });
}

function createProcessLeftVine(): BotanicalSideData {
  // Taller, airier slender ascending stem for #proceso Acts 01 -> 03.
  const primarySegments: CubicSegment[] = [
    {
      p0: { x: 20, y: 742 },
      p1: { x: 16, y: 632 },
      p2: { x: 52, y: 556 },
      p3: { x: 42, y: 454 },
    },
    {
      p0: { x: 42, y: 454 },
      p1: { x: 32, y: 356 },
      p2: { x: 16, y: 274 },
      p3: { x: 38, y: 186 },
    },
    {
      p0: { x: 38, y: 186 },
      p1: { x: 50, y: 138 },
      p2: { x: 48, y: 98 },
      p3: { x: 56, y: 68 },
    },
  ];

  const secondarySegments: CubicSegment[] = [
    {
      p0: { x: 42, y: 742 },
      p1: { x: 56, y: 650 },
      p2: { x: 34, y: 556 },
      p3: { x: 54, y: 468 },
    },
    {
      p0: { x: 54, y: 468 },
      p1: { x: 68, y: 406 },
      p2: { x: 62, y: 356 },
      p3: { x: 70, y: 312 },
    },
  ];

  const tendrils: TendrilSpec[] = [
    { at: 0.34, side: 1, tilt: 44, reach: 20, curlRadius: 8.5, curlDir: 1, threshold: 0.32, span: 0.16 },
    { at: 0.70, side: 1, tilt: 40, reach: 22, curlRadius: 9, curlDir: -1, threshold: 0.68, span: 0.15 },
  ];

  const leaves: LeafSpec[] = [
    { stem: "primary", at: 0.08, side: 1, tilt: 46, length: 20, width: 6.8, curve: 1.6, shape: "slender", threshold: 0.05, span: 0.12 },
    { stem: "primary", at: 0.22, side: -1, tilt: 48, length: 21, width: 7.4, curve: -1.8, shape: "lanceolate", soft: true },
    { stem: "secondary", at: 0.32, side: 1, tilt: 46, length: 19, width: 6.8, curve: 1.6, shape: "slender", soft: true },
    { stem: "primary", at: 0.42, side: 1, tilt: 50, length: 25, width: 8.4, curve: 2.0, shape: "lanceolate" },
    { stem: "primary", at: 0.56, side: -1, tilt: 46, length: 21, width: 7.2, curve: -1.7, shape: "almond", soft: true },
    { stem: "secondary", at: 0.80, side: 1, tilt: 38, length: 18, width: 6.2, curve: 1.5, shape: "slender", soft: true },
    { stem: "primary", at: 0.74, side: 1, tilt: 50, length: 24, width: 8.2, curve: 2.0, shape: "lanceolate" },
    { stem: "primary", at: 0.90, side: 1, tilt: 36, length: 19, width: 6.6, curve: 1.5, shape: "slender", threshold: 0.85, span: 0.12 },
  ];

  const buds: BudSpec[] = [
    { stem: "primary", at: 0.29, side: 1, tilt: 34, size: 4.3 },
    { stem: "secondary", at: 0.94, side: 1, tilt: 22, size: 4.2, span: 0.12 },
    { stem: "primary", at: 0.84, side: -1, tilt: 30, size: 4.4 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 1.45,
    primaryOpacity: 0.5,
    secondaryWidth: 0.8,
    secondaryOpacity: 0.36,
    secondaryStart: 0.1,
    secondaryEnd: 0.72,
    tendrils,
    leaves,
    buds,
  });
}

function createProcessRightVine(): BotanicalSideData {
  // Asymmetric ascending right companion stem for #proceso Acts 01 -> 03.
  const primarySegments: CubicSegment[] = [
    {
      p0: { x: 100, y: 742 },
      p1: { x: 106, y: 636 },
      p2: { x: 64, y: 548 },
      p3: { x: 74, y: 444 },
    },
    {
      p0: { x: 74, y: 444 },
      p1: { x: 84, y: 340 },
      p2: { x: 104, y: 262 },
      p3: { x: 78, y: 170 },
    },
    {
      p0: { x: 78, y: 170 },
      p1: { x: 64, y: 120 },
      p2: { x: 68, y: 84 },
      p3: { x: 58, y: 54 },
    },
  ];

  const secondarySegments: CubicSegment[] = [
    {
      p0: { x: 78, y: 742 },
      p1: { x: 62, y: 656 },
      p2: { x: 86, y: 564 },
      p3: { x: 62, y: 472 },
    },
    {
      p0: { x: 62, y: 472 },
      p1: { x: 46, y: 410 },
      p2: { x: 54, y: 356 },
      p3: { x: 44, y: 304 },
    },
  ];

  const tendrils: TendrilSpec[] = [
    { at: 0.30, side: -1, tilt: 46, reach: 20, curlRadius: 8.5, curlDir: -1, threshold: 0.28, span: 0.16 },
    { at: 0.66, side: -1, tilt: 42, reach: 22, curlRadius: 9, curlDir: 1, threshold: 0.64, span: 0.15 },
  ];

  const leaves: LeafSpec[] = [
    { stem: "primary", at: 0.075, side: -1, tilt: 46, length: 20, width: 6.8, curve: -1.6, shape: "slender", threshold: 0.05, span: 0.12 },
    { stem: "primary", at: 0.19, side: 1, tilt: 48, length: 21, width: 7.4, curve: 1.7, shape: "almond", soft: true },
    { stem: "secondary", at: 0.30, side: -1, tilt: 44, length: 19, width: 6.8, curve: -1.7, shape: "slender", soft: true },
    { stem: "primary", at: 0.39, side: -1, tilt: 52, length: 26, width: 8.6, curve: -2.1, shape: "lanceolate" },
    { stem: "primary", at: 0.54, side: 1, tilt: 46, length: 21, width: 7.2, curve: 1.8, shape: "lanceolate", soft: true },
    { stem: "secondary", at: 0.78, side: -1, tilt: 40, length: 18, width: 6.4, curve: -1.5, shape: "slender", soft: true },
    { stem: "primary", at: 0.72, side: -1, tilt: 50, length: 24, width: 8.2, curve: -2.0, shape: "almond" },
    { stem: "primary", at: 0.88, side: 1, tilt: 38, length: 18, width: 6.2, curve: 1.5, shape: "slender", soft: true },
    { stem: "primary", at: 0.94, side: -1, tilt: 32, length: 20, width: 6.8, curve: -1.6, shape: "lanceolate", threshold: 0.87, span: 0.11 },
  ];

  const buds: BudSpec[] = [
    { stem: "primary", at: 0.25, side: -1, tilt: 34, size: 4.3 },
    { stem: "secondary", at: 0.95, side: -1, tilt: 24, size: 4.2, span: 0.12 },
    { stem: "primary", at: 0.82, side: -1, tilt: 30, size: 4.4 },
  ];

  return resolveSide({
    primarySegments,
    secondarySegments,
    primaryWidth: 1.45,
    primaryOpacity: 0.5,
    secondaryWidth: 0.8,
    secondaryOpacity: 0.36,
    secondaryStart: 0.1,
    secondaryEnd: 0.74,
    tendrils,
    leaves,
    buds,
  });
}

/* -------------------------------------------------------------------------- */
/*  Export 1: Global ScrollVines (1:1 continuous document scroll growth)      */
/* -------------------------------------------------------------------------- */

export function ScrollVines(): React.JSX.Element {
  const leftData = useMemo(() => createGlobalLeftVine(), []);
  const rightData = useMemo(() => createGlobalRightVine(), []);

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
      const rawP = clamp01(window.scrollY / maxScroll);
      const effectiveP = INITIAL_PROGRESS + rawP * (1 - INITIAL_PROGRESS);
      applySideProgress(leftRefs.current, leftData, effectiveP);
      applySideProgress(rightRefs.current, rightData, effectiveP);
    };

    const schedule = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    // Unconditional 1:1 scroll growth (runs even under prefers-reduced-motion).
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
      <div className="fixed inset-y-0 left-0 z-20 hidden w-[62px] pointer-events-none select-none overflow-hidden lg:block xl:w-[78px] 2xl:w-[144px]">
        <BotanicalSvg
          data={leftData}
          viewBox="0 0 140 900"
          preserveAspectRatio="xMinYMin slice"
          refs={leftRefs}
          initialEffectiveP={INITIAL_PROGRESS}
          className="h-full w-full"
        />
      </div>

      <div className="fixed inset-y-0 right-0 z-20 hidden w-[62px] pointer-events-none select-none overflow-hidden lg:block xl:w-[78px] 2xl:w-[144px]">
        <BotanicalSvg
          data={rightData}
          viewBox="0 0 140 900"
          preserveAspectRatio="xMaxYMin slice"
          refs={rightRefs}
          initialEffectiveP={INITIAL_PROGRESS}
          className="h-full w-full"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Export 2: PinnedStageVines (imperatively driven inside sticky viewports)  */
/* -------------------------------------------------------------------------- */

export interface PinnedStageVinesHandle {
  update: (progress: number) => void;
}

export const PinnedStageVines = forwardRef<
  PinnedStageVinesHandle,
  { variant?: "services" | "process"; className?: string }
>(function PinnedStageVines({ variant = "services", className = "" }, ref) {
  const { leftData, rightData } = useMemo(() => {
    if (variant === "process") {
      return {
        leftData: createProcessLeftVine(),
        rightData: createProcessRightVine(),
      };
    }
    return {
      leftData: createServicesLeftVine(),
      rightData: createServicesRightVine(),
    };
  }, [variant]);

  const leftRefs = useRef<SideDomRefs>(createEmptySideRefs());
  const rightRefs = useRef<SideDomRefs>(createEmptySideRefs());

  const apply = useCallback(
    (progress: number) => {
      const clamped = clamp01(progress);
      const effectiveP = INITIAL_PROGRESS + clamped * (1 - INITIAL_PROGRESS);
      applySideProgress(leftRefs.current, leftData, effectiveP);
      applySideProgress(rightRefs.current, rightData, effectiveP);
    },
    [leftData, rightData]
  );

  useImperativeHandle(
    ref,
    () => ({
      update: apply,
    }),
    [apply]
  );

  useEffect(() => {
    // Initialize with a gentle living botanical whisper on mount.
    apply(0);
  }, [apply]);

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-y-0 left-0 right-0 pointer-events-none select-none overflow-hidden hidden lg:block ${className}`.trim()}
    >
      <div className="absolute inset-y-0 left-0 w-[86px] xl:w-[100px] 2xl:w-[116px]">
        <BotanicalSvg
          data={leftData}
          viewBox="0 0 120 720"
          preserveAspectRatio="xMinYMax slice"
          refs={leftRefs}
          initialEffectiveP={INITIAL_PROGRESS}
          className="h-full w-full"
        />
      </div>

      <div className="absolute inset-y-0 right-0 w-[86px] xl:w-[100px] 2xl:w-[116px]">
        <BotanicalSvg
          data={rightData}
          viewBox="0 0 120 720"
          preserveAspectRatio="xMaxYMax slice"
          refs={rightRefs}
          initialEffectiveP={INITIAL_PROGRESS}
          className="h-full w-full"
        />
      </div>
    </div>
  );
});
