/*
 * forest.js — shared forest maths for the Vantatva site.
 *
 * CONFIG / helpers / geometry / metrics.
 *
 * This module is the single source of truth for two things:
 *   1. Tree geometry (seeded crown-lobe jitter, five-green palette, random
 *      lean, Poisson-disc placement) so every forest on the site looks like
 *      the same forest.
 *   2. Impact metrics. Any component showing CO2 / water / canopy numbers
 *      imports them from here, so the same tree count can never produce two
 *      different numbers on two different pages.
 *
 * If the production site already ships a forest.js, keep ITS constants and
 * delete the duplicates below — do not fork the formulas.
 */

/* ------------------------------------------------------------------ CONFIG */

/**
 * Field assumptions for a mixed native planting in the Madhya Pradesh tribal
 * belt. Every number a donor sees is derived from these five constants, so
 * they are stated in one place and can be corrected in one place.
 */
export const FOREST_CONFIG = {
  /** Planting spacing, m^2 of ground allotted per tree (≈3 m x 3 m). */
  SPACING_AREA_M2: 9,
  /** Crown area of a mature native broadleaf, m^2 (≈6 m crown diameter). */
  CROWN_AREA_M2: 28,
  /** CO2 sequestered by one mature native tree, kg per year. */
  CO2_PER_MATURE_TREE_KG_YR: 20,
  /**
   * Extra rainfall pushed into the ground rather than lost to runoff, litres
   * per tree per year at maturity. ≈15% infiltration gain over 1,100 mm of
   * annual rainfall across one tree's spacing area.
   */
  RECHARGE_PER_MATURE_TREE_L_YR: 1500,
  /** Tree count at which the modelled planting is treated as fully grown. */
  MATURITY_REFERENCE_TREES: 2000,
};

/** The five greens. Every crown on the site is one of these. */
export const TREE_GREENS = ['#1F3D2B', '#2E7D32', '#3E8E41', '#4C9A51', '#5FA95F'];

/** Trunk browns, keyed off the Earth Brown token. */
export const TRUNK_BROWNS = ['#5B3E33', '#6D4C41', '#7A5748'];

/* ----------------------------------------------------------------- HELPERS */

/** Deterministic 32-bit PRNG. Same seed, same forest, every render. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable string -> seed, so named scenes are reproducible. */
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Smoothstep, for tweens that should not start or stop abruptly. */
export const smoothstep = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

/** #rrggbb -> [r,g,b]. */
export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** [r,g,b] -> #rrggbb. */
export function rgbToHex(rgb) {
  return `#${rgb.map((c) => clamp(Math.round(c), 0, 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Blend two hex colours. Used for every continuous scene tween. */
export function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex(ca.map((v, i) => lerp(v, cb[i], clamp(t, 0, 1))));
}

/* ---------------------------------------------------------------- GEOMETRY */

/**
 * Poisson-disc sampling (Bridson). Points are minimum `radius` apart, so a
 * growing forest reads as "filling in" rather than "stamping" — new trees
 * land in the gaps left by the old ones.
 *
 * Returns points in insertion order; take the first N for N trees.
 */
export function poissonDisc({ width, height, radius, seed = 1, tries = 24 }) {
  const rng = mulberry32(seed);
  const cell = radius / Math.SQRT2;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const grid = new Array(cols * rows).fill(-1);
  const points = [];
  const active = [];

  const gridIndex = (x, y) => Math.floor(y / cell) * cols + Math.floor(x / cell);

  const fits = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    for (let iy = Math.max(0, gy - 2); iy <= Math.min(rows - 1, gy + 2); iy += 1) {
      for (let ix = Math.max(0, gx - 2); ix <= Math.min(cols - 1, gx + 2); ix += 1) {
        const idx = grid[iy * cols + ix];
        if (idx === -1) continue;
        const p = points[idx];
        if ((p.x - x) ** 2 + (p.y - y) ** 2 < radius * radius) return false;
      }
    }
    return true;
  };

  const push = (x, y) => {
    grid[gridIndex(x, y)] = points.length;
    points.push({ x, y });
    active.push(points.length - 1);
  };

  push(rng() * width, rng() * height);

  while (active.length) {
    const pick = Math.floor(rng() * active.length);
    const origin = points[active[pick]];
    let placed = false;
    for (let i = 0; i < tries; i += 1) {
      const angle = rng() * Math.PI * 2;
      const dist = radius * (1 + rng());
      const x = origin.x + Math.cos(angle) * dist;
      const y = origin.y + Math.sin(angle) * dist;
      if (fits(x, y)) {
        push(x, y);
        placed = true;
        break;
      }
    }
    if (!placed) active.splice(pick, 1);
  }

  return points;
}

/**
 * Crown-lobe jitter. A crown is 5-8 overlapping blobs, each nudged off centre
 * and off size, so no two trees repeat. Returned in painter's order (back
 * lobes first) with a green picked per lobe from the five-green palette.
 */
export function crownLobes(rng, radius) {
  const count = 5 + Math.floor(rng() * 4);
  // One base green per tree, lobes varying only a step either side of it, so
  // a crown reads as a single mass rather than a cluster of bubbles.
  const base = Math.floor(rng() * TREE_GREENS.length);
  const lobes = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.7;
    const spread = radius * (0.28 + rng() * 0.34);
    const shade = clamp(base + Math.floor(rng() * 3) - 1, 0, TREE_GREENS.length - 1);
    lobes.push({
      cx: Math.cos(angle) * spread,
      cy: Math.sin(angle) * spread * 0.72 - radius * 0.12,
      r: radius * (0.5 + rng() * 0.38),
      fill: TREE_GREENS[shade],
    });
  }
  // Big lobes first so the small bright ones read on top.
  lobes.sort((a, b) => b.r - a.r);
  return lobes;
}

/**
 * One tree's full geometry. `depth` (0 = far, 1 = near) drives scale so the
 * same routine draws the distant canopy band and the foreground trees.
 */
export function treeSpec({ x, y, depth, seed }) {
  const rng = mulberry32(seed);
  const scale = lerp(0.34, 1, depth) * (0.82 + rng() * 0.36);
  const radius = 62 * scale;
  return {
    x,
    y,
    depth,
    scale,
    radius,
    lean: (rng() - 0.5) * 9,
    trunkWidth: Math.max(1.8, 9 * scale),
    trunkHeight: 54 * scale,
    trunkFill: TRUNK_BROWNS[Math.floor(rng() * TRUNK_BROWNS.length)],
    lobes: crownLobes(rng, radius),
    /** Per-tree phase so idle sway does not move in lockstep. */
    phase: rng(),
  };
}

/* ----------------------------------------------------------------- METRICS */

/**
 * How grown the planting is, 0..1, derived from tree count.
 *
 * The site treats tree count as the proxy for project scale AND age — a block
 * of 2,000 trees is an older block. The curve is squared-log so the early
 * stages (1-200 trees, where most donors sit) get visible room instead of
 * being crushed against zero.
 */
export function maturityFactor(trees) {
  const { MATURITY_REFERENCE_TREES } = FOREST_CONFIG;
  if (trees <= 0) return 0;
  const t = Math.log10(1 + trees) / Math.log10(1 + MATURITY_REFERENCE_TREES);
  return clamp(t, 0, 1) ** 2;
}

/** CO2 absorbed, kg per year. */
export function co2AbsorbedKgPerYear(trees) {
  if (trees <= 0) return 0;
  return trees * FOREST_CONFIG.CO2_PER_MATURE_TREE_KG_YR * maturityFactor(trees);
}

/** Groundwater recharged, litres per year. */
export function groundwaterRechargeLitresPerYear(trees) {
  if (trees <= 0) return 0;
  return trees * FOREST_CONFIG.RECHARGE_PER_MATURE_TREE_L_YR * maturityFactor(trees);
}

/**
 * Canopy cover, 0..100%.
 *
 * Crowns overlap, so cover saturates rather than adding linearly: a tree that
 * lands in another tree's shadow adds shade, not area. Poisson exposure model.
 */
export function canopyCoverPercent(trees) {
  if (trees <= 0) return 0;
  const { CROWN_AREA_M2, SPACING_AREA_M2 } = FOREST_CONFIG;
  const density = (CROWN_AREA_M2 / SPACING_AREA_M2) * maturityFactor(trees);
  return clamp(100 * (1 - Math.exp(-density)), 0, 100);
}

/** Ground area under management, m^2. */
export function plantedAreaM2(trees) {
  return Math.max(0, trees) * FOREST_CONFIG.SPACING_AREA_M2;
}

/* ------------------------------------------------------------- FORMATTING */

/** Indian digit grouping, matching the rest of the site. */
export function formatNumber(value, locale = 'en-IN', options = {}) {
  return new Intl.NumberFormat(locale, options).format(value);
}

/** kg -> "0.4 kg" / "820 kg" / "16.5 t", whichever a donor can picture. */
export function formatMass(kg, locale = 'en-IN') {
  if (kg >= 1000) return `${formatNumber(kg / 1000, locale, { maximumFractionDigits: 1 })} t`;
  // A single seedling absorbs well under a kilo. Say so rather than "0 kg".
  if (kg > 0 && kg < 1) return `${formatNumber(kg, locale, { maximumFractionDigits: 2 })} kg`;
  return `${formatNumber(Math.round(kg), locale)} kg`;
}

/** litres -> "45,000 L" / "1.2 million L". */
export function formatVolume(litres, locale = 'en-IN') {
  if (litres >= 1e6) {
    return `${formatNumber(litres / 1e6, locale, { maximumFractionDigits: 1 })} million L`;
  }
  return `${formatNumber(Math.round(litres), locale)} L`;
}
