/*
 * ecosystem.js — "From One Tree to a Forest".
 *
 * One landscape that develops from bare, dusty ground into a living forest as
 * the tree count rises. It answers the donor's silent question — what does one
 * tree actually do? — by showing that the trees are not the outcome. The
 * ecosystem that assembles around them is.
 *
 * Structure: CONFIG / HELPERS / SCENE / UI / PUBLIC API.
 *
 * All stage copy, thresholds, species and scene values come from
 * data/succession-stages.json. Nothing about the content lives in here.
 *
 * Ecological honesty is enforced by data, not by this file: each species
 * declares what it `requires`, and test/succession.test.mjs fails the build if
 * anything arrives before its requirements exist. Do not add a species here.
 */

import {
  poissonDisc,
  treeSpec,
  mulberry32,
  hashString,
  clamp,
  lerp,
  smoothstep,
  mixHex,
  co2AbsorbedKgPerYear,
  groundwaterRechargeLitresPerYear,
  canopyCoverPercent,
  maturityFactor,
  formatMass,
  formatVolume,
  formatNumber,
} from './forest.js';
import { FAUNA_SHAPES } from './fauna.js';

/* ------------------------------------------------------------------ CONFIG */

export const CONFIG = {
  view: { w: 1000, h: 560 },

  /** Where the ground plane meets the hills. */
  horizon: 318,
  /**
   * Band the planted trees occupy, back edge to front edge. Both edges sit
   * below the horizon: a tree whose base is above it would be standing in
   * the sky.
   */
  treeBand: { top: 332, bottom: 486 },

  /**
   * Trees actually drawn. The count on the slider goes to 2,000; the scene
   * saturates well before that. 72 crowns at ~7 lobes each keeps the whole
   * scene under a thousand nodes so a 360 px phone stays at 60 fps.
   */
  maxDrawnTrees: 72,
  /*
   * Tuned so the disc yields comfortably more than maxDrawnTrees candidate
   * positions. If it yields fewer, the forest saturates early and the last
   * two stages stop growing — buildTrees() asserts against that.
   */
  poissonRadius: 44,

  maxTrees: 2000,
  seed: 'vantatva-succession',

  /** Arrival choreography. */
  arrivalMs: 800,
  chipMs: 3000,
  /** Gap between pulses when a stage brings several species at once. */
  chipStaggerMs: 420,
  /**
   * Captions shown per stage crossing. Every arrival still gets its gold
   * pulse; the chip is a caption, not a manifest, and four of them at three
   * seconds each is a quarter-minute of reading over a scene nobody can see.
   */
  maxChipsPerStage: 3,
  /** Ignore stage changes until the user stops scrubbing, or chips stampede. */
  settleMs: 180,

  /** Easing of the displayed count toward the target. */
  easeMs: 560,

  /** "See what 100 more do". */
  bumpTrees: 100,
  bumpHoldMs: 2000,

  /**
   * Scene values owned by one stage, which must not bleed backwards into the
   * stage before it. Water belongs to stage 4: interpolating it like the rest
   * would ghost a pond in across the whole of stage 3, before the roots that
   * hold it exist. Value is the stage index that owns the key.
   */
  keyGate: { water: 4, mist: 4 },
  /** Fraction of the owning stage over which a gated key ramps in. */
  gateRamp: 0.2,

  /** Anything not listed here is interpolated as a number. */
  colorKeys: ['skyTop', 'skyMid', 'skyBottom', 'soil'],
};

/** Static furniture: flora, dead wood, water-edge props. Gated by stage. */
const PROPS = [
  { id: 'shrub-a', stage: 2, x: 152, y: 492, s: 1.0, kind: 'shrub' },
  { id: 'shrub-b', stage: 2, x: 336, y: 504, s: 1.15, kind: 'shrub' },
  { id: 'shrub-c', stage: 2, x: 706, y: 486, s: 0.9, kind: 'shrub' },
  { id: 'shrub-flower', stage: 2, x: 452, y: 494, s: 1.05, kind: 'flowering' },
  { id: 'fern-a', stage: 3, x: 242, y: 522, s: 1.0, kind: 'fern' },
  { id: 'fern-b', stage: 3, x: 640, y: 514, s: 0.85, kind: 'fern' },
  { id: 'mushrooms', stage: 3, x: 392, y: 534, s: 1.0, kind: 'mushroom' },
  { id: 'deadwood', stage: 3, x: 152, y: 524, s: 1.0, kind: 'log' },
  { id: 'bamboo', stage: 4, x: 892, y: 500, s: 1.0, kind: 'bamboo' },
  { id: 'jamun', stage: 4, x: 566, y: 494, s: 1.0, kind: 'waterside' },
  { id: 'banyan-roots', stage: 4, x: 770, y: 476, s: 1.0, kind: 'roots' },
  { id: 'epiphytes', stage: 5, x: 306, y: 418, s: 1.0, kind: 'epiphyte' },
  { id: 'rot-log', stage: 5, x: 664, y: 540, s: 1.0, kind: 'rotlog' },
];

const PROP_ART = {
  shrub: () => `
    <ellipse cx="0" cy="-8" rx="30" ry="20" fill="#1F3D2B"/>
    <ellipse cx="-16" cy="-2" rx="18" ry="13" fill="#2E7D32"/>
    <ellipse cx="17" cy="-6" rx="16" ry="12" fill="#3E8E41"/>`,
  flowering: () => `
    <ellipse cx="0" cy="-8" rx="28" ry="19" fill="#1F3D2B"/>
    <ellipse cx="-14" cy="-2" rx="16" ry="12" fill="#2E7D32"/>
    <g fill="#E8F5E9"><circle cx="-12" cy="-16" r="2.4"/><circle cx="6" cy="-19" r="2.2"/><circle cx="16" cy="-11" r="2"/></g>`,
  fern: () => `
    <g stroke="#1F3D2B" stroke-width="2.6" fill="none" stroke-linecap="round">
      <path d="M0 0 C-8 -12 -18 -18 -26 -20"/><path d="M0 0 C-4 -16 -6 -26 -4 -34"/>
      <path d="M0 0 C8 -12 18 -18 26 -20"/><path d="M0 0 C4 -16 8 -24 14 -30"/>
    </g>`,
  mushroom: () => `
    <g fill="#C8B79A"><rect x="-2" y="-9" width="4" height="9" rx="1.4"/><rect x="7" y="-6" width="3.4" height="6" rx="1.2"/></g>
    <ellipse cx="0" cy="-10" rx="9" ry="5" fill="#A8763F"/>
    <ellipse cx="8.6" cy="-7" rx="6" ry="3.6" fill="#B98A50"/>`,
  log: () => `
    <rect x="-34" y="-11" width="68" height="12" rx="6" fill="#6D4C41"/>
    <ellipse cx="-34" cy="-5" rx="4" ry="6" fill="#5B3E33"/>
    <path d="M-20 -9 L-6 -9 M4 -8 L20 -8" stroke="#5B3E33" stroke-width="1.6" stroke-linecap="round"/>`,
  bamboo: () => `
    <g stroke="#4C9A51" stroke-width="5" stroke-linecap="round" fill="none">
      <path d="M-12 0 L-16 -78"/><path d="M0 0 L2 -92"/><path d="M12 0 L20 -70"/>
    </g>
    <g stroke="#4C9A51" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M-16 -60 L-32 -70"/><path d="M2 -74 L18 -86"/><path d="M20 -54 L36 -62"/>
    </g>`,
  waterside: () => `
    <rect x="-4" y="-56" width="8" height="56" rx="3" fill="#5B3E33"/>
    <ellipse cx="0" cy="-64" rx="34" ry="22" fill="#1F3D2B"/>
    <ellipse cx="-18" cy="-58" rx="18" ry="13" fill="#2E7D32"/>
    <g fill="#3A2A5A"><circle cx="10" cy="-52" r="3"/><circle cx="-6" cy="-46" r="2.6"/></g>`,
  roots: () => `
    <g stroke="#6D4C41" stroke-width="4" stroke-linecap="round" fill="none">
      <path d="M-26 -70 L-24 0"/><path d="M-8 -74 L-6 0"/><path d="M12 -72 L16 0"/><path d="M30 -66 L34 0"/>
    </g>`,
  epiphyte: () => `
    <g fill="#4C9A51"><ellipse cx="0" cy="0" rx="13" ry="7"/><ellipse cx="16" cy="6" rx="9" ry="5"/></g>
    <g stroke="#5FA95F" stroke-width="2" stroke-linecap="round" fill="none">
      <path d="M-6 4 C-10 16 -8 26 -4 34"/><path d="M8 8 C6 18 10 26 14 32"/>
    </g>`,
  rotlog: () => `
    <rect x="-38" y="-12" width="76" height="13" rx="6.5" fill="#4E382F"/>
    <path d="M-24 -12 C-18 -18 -8 -18 -2 -12" fill="#3E2C25"/>
    <g fill="#C8B79A"><ellipse cx="-14" cy="-15" rx="6" ry="3.4"/><ellipse cx="6" cy="-14" rx="4.6" ry="2.8"/><ellipse cx="18" cy="-15" rx="3.6" ry="2.2"/></g>`,
};

/** Small piece of habitat drawn behind an animal so nothing ever floats. */
const ANCHOR_ART = {
  branch: () => `
    <ellipse cx="-52" cy="-2" rx="30" ry="20" fill="#2E7D32"/>
    <ellipse cx="-34" cy="10" rx="20" ry="14" fill="#1F3D2B"/>
    <path d="M-46 6 C-20 2 6 0 34 -4" stroke="#5B3E33" stroke-width="4.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="30" cy="-8" rx="14" ry="9" fill="#3E8E41"/>
    <path d="M-8 1 C-4 -8 2 -13 10 -16" stroke="#3E8E41" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  trunk: () => `<rect x="-9" y="-46" width="18" height="96" rx="5" fill="#6D4C41"/>
    <path d="M-3 -34 L-3 34" stroke="#5B3E33" stroke-width="2" stroke-linecap="round"/>`,
  water: () => `<path d="M0 4 C-14 -6 -26 -12 -40 -14" stroke="#5B3E33" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M-16 -2 C-20 -10 -18 -18 -12 -24" stroke="#4C9A51" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  shrub: () => `<g stroke="#3E8E41" stroke-width="2.6" fill="none" stroke-linecap="round">
      <path d="M0 26 L0 6"/><path d="M0 12 C-8 8 -12 2 -12 -4"/><path d="M0 10 C8 6 12 0 12 -6"/>
    </g><circle cx="-12" cy="-6" r="3.4" fill="#FBFAF6"/><circle cx="12" cy="-8" r="3" fill="#FBFAF6"/>`,
  air: () => `<path d="M28 -6 C18 -14 4 -16 -8 -12" stroke="#3E8E41" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="-10" cy="-14" rx="9" ry="5" fill="#4C9A51" transform="rotate(-20 -10 -14)"/>`,
  ground: () => '',
};

/* ----------------------------------------------------------------- HELPERS */

const SVG_NS = 'http://www.w3.org/2000/svg';

const svgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

const htmlEl = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
};

/** Log position of a tree count in 0..1. The slider and the scene share it. */
const logPos = (trees, max) => clamp(Math.log10(1 + Math.max(0, trees)) / Math.log10(1 + max), 0, 1);

const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pick a localised string out of a { en, hi } pair. */
const t = (pair, lang) => (pair ? pair[lang] ?? pair.en ?? '' : '');

const fill = (template, values) =>
  template.replace(/\{(\w+)\}/g, (_, k) => (values[k] != null ? values[k] : `{${k}}`));

/** Index of the stage a tree count is in. */
export function stageIndexFor(trees, stages) {
  let idx = 0;
  for (let i = 0; i < stages.length; i += 1) if (trees >= stages[i].threshold) idx = i;
  return idx;
}

/** Position inside the current stage, 0..1, measured in log space. */
export function stageProgress(trees, stages) {
  const i = stageIndexFor(trees, stages);
  const lo = stages[i].threshold;
  const hi = i + 1 < stages.length ? stages[i + 1].threshold : CONFIG.maxTrees;
  if (hi <= lo) return 0;
  const a = Math.log10(1 + lo);
  const b = Math.log10(1 + hi);
  return clamp((Math.log10(1 + clamp(trees, lo, hi)) - a) / (b - a), 0, 1);
}

/**
 * Every scene value for a tree count, interpolated continuously between the
 * two bracketing stages. This is what makes the sky read as a progress bar:
 * it keeps moving between arrivals.
 */
export function sceneFor(trees, stages) {
  const i = stageIndexFor(trees, stages);
  const next = stages[Math.min(i + 1, stages.length - 1)];
  const a = stages[i].scene;
  const b = next.scene;
  const tRaw = stageProgress(trees, stages);
  const out = {};
  for (const key of Object.keys(a)) {
    const gate = CONFIG.keyGate[key];
    if (gate != null && i < gate) {
      // Not this stage's to show yet.
      out[key] = 0;
      continue;
    }
    if (gate != null && i === gate) {
      // Ramps in over the opening of the stage that brings it.
      out[key] = lerp(0, a[key], smoothstep(clamp(tRaw / CONFIG.gateRamp, 0, 1)));
      continue;
    }
    out[key] = CONFIG.colorKeys.includes(key)
      ? mixHex(a[key], b[key], smoothstep(tRaw))
      : lerp(a[key], b[key], smoothstep(tRaw));
  }
  return out;
}

/** Everything present at or below a stage, in arrival order. */
export function speciesUpTo(stageIndex, stages) {
  const flora = [];
  const fauna = [];
  for (let i = 0; i <= stageIndex; i += 1) {
    flora.push(...(stages[i].flora || []));
    fauna.push(...(stages[i].fauna || []));
  }
  return { flora, fauna, count: flora.length + fauna.length };
}

/** Conditions satisfied at a stage: habitat from the land, tags from wildlife. */
export function conditionsUpTo(stageIndex, stages) {
  const set = new Set();
  for (let i = 0; i <= stageIndex; i += 1) {
    for (const c of stages[i].habitat || []) set.add(c);
    for (const f of stages[i].fauna || []) for (const p of f.provides || []) set.add(p);
  }
  return set;
}

/** localStorage that cannot throw. Private browsing must not break live mode. */
const store = {
  get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* full, blocked or unavailable — the component works without it */
    }
  },
};

/**
 * The real tree total. Falls back to the last cached value and then to the
 * caller's initial figure. A donor never sees a failure here; a stale number
 * is a far smaller problem than an error message on a thank-you screen.
 */
export async function fetchLiveTreeCount(endpoint, { cacheKey = 'vantatva.treeCount', signal } = {}) {
  try {
    const res = await fetch(endpoint, { headers: { accept: 'application/json' }, signal });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    const n = Number(data.trees ?? data.count ?? data.total);
    if (!Number.isFinite(n) || n < 0) throw new Error('unusable payload');
    store.set(cacheKey, { trees: n, at: Date.now() });
    return { trees: n, stale: false };
  } catch {
    const cached = store.get(cacheKey);
    if (cached && Number.isFinite(cached.trees)) return { trees: cached.trees, stale: true };
    return null;
  }
}

/* ------------------------------------------------------------------- SCENE */

function buildTrees(seed) {
  const { treeBand, view, maxDrawnTrees, poissonRadius } = CONFIG;
  const bandH = treeBand.bottom - treeBand.top;
  const points = poissonDisc({
    width: view.w,
    height: bandH,
    radius: poissonRadius,
    seed: hashString(`${seed}:trees`),
  });

  if (points.length < maxDrawnTrees) {
    // Would cap the forest below its intended density: stages 4 and 5 would
    // add fauna but no trees, and the scene would stop answering the slider.
    console.warn(
      `ecosystem: Poisson radius ${poissonRadius} yields only ${points.length} of ${maxDrawnTrees} tree slots`,
    );
  }

  const trees = points.slice(0, maxDrawnTrees).map((p, i) =>
    treeSpec({
      x: p.x,
      y: treeBand.top + p.y,
      depth: clamp(p.y / bandH, 0, 1),
      seed: hashString(`${seed}:tree:${i}`),
    }),
  );

  // Painter's order: far trees first, so near crowns overlap them.
  trees.sort((a, b) => a.y - b.y);

  // Reveal order is shuffled, not depth-ordered, so the forest fills in
  // across the whole plot rather than marching front to back.
  const rng = mulberry32(hashString(`${seed}:reveal`));
  const order = trees.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  order.forEach((treeIdx, rank) => {
    trees[treeIdx].rank = rank;
  });

  return trees;
}

function treeMarkup(tree) {
  const lobes = tree.lobes
    .map((l) => `<circle cx="${l.cx.toFixed(1)}" cy="${l.cy.toFixed(1)}" r="${l.r.toFixed(1)}" fill="${l.fill}"/>`)
    .join('');
  const th = tree.trunkHeight;
  const tw = tree.trunkWidth;
  return `
    <ellipse class="eco-tree__grass" cx="0" cy="2" rx="${(tree.radius * 1.5).toFixed(1)}" ry="${(tree.radius * 0.5).toFixed(1)}"/>
    <rect x="${(-tw / 2).toFixed(1)}" y="${(-th).toFixed(1)}" width="${tw.toFixed(1)}" height="${th.toFixed(1)}" rx="${(tw / 2).toFixed(1)}" fill="${tree.trunkFill}"/>
    <g transform="translate(0 ${(-th - tree.radius * 0.42).toFixed(1)}) rotate(${tree.lean.toFixed(1)})">${lobes}</g>`;
}

/** How many drawn trees a count is worth, as a float so the edge tree grows. */
function drawnTreesFor(trees) {
  if (trees <= 0) return 0;
  const target = CONFIG.maxDrawnTrees * logPos(trees, CONFIG.maxTrees);
  // Never draw more trees than were planted: at 3 trees the donor sees 3.
  return Math.min(trees, target);
}

function buildScene(state) {
  const { view } = CONFIG;
  const uid = state.uid;
  const svg = svgEl('svg', {
    class: 'eco-scene',
    viewBox: `0 0 ${view.w} ${view.h}`,
    preserveAspectRatio: 'xMidYMid slice',
    role: 'img',
    'aria-label': '',
  });

  const defs = svgEl('defs');
  defs.innerHTML = `
    <linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1">
      <stop class="eco-sky-top" offset="0"/>
      <stop class="eco-sky-mid" offset="0.62"/>
      <stop class="eco-sky-bottom" offset="1"/>
    </linearGradient>
    <linearGradient id="${uid}-water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8FB6C4"/>
      <stop offset="1" stop-color="#4E7894"/>
    </linearGradient>
    <radialGradient id="${uid}-warm" cx="0.72" cy="0.18" r="0.7">
      <stop offset="0" stop-color="#F0DCAE" stop-opacity="0.62"/>
      <stop offset="1" stop-color="#F0DCAE" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="${uid}-ground"><rect x="0" y="${CONFIG.horizon}" width="${view.w}" height="${view.h - CONFIG.horizon}"/></clipPath>`;
  svg.appendChild(defs);

  const layer = (name) => {
    const g = svgEl('g', { class: `eco-layer eco-layer--${name}` });
    svg.appendChild(g);
    return g;
  };

  /* Back to front, exactly as the brief orders them. */
  const sky = layer('sky');
  const cloud = layer('cloud');
  const hills = layer('hills');
  const canopy = layer('canopy');
  const mid = layer('mid');
  const ground = layer('ground');
  const understory = layer('understory');
  const water = layer('water');
  const faunaLayer = layer('fauna');
  const foreground = layer('foreground');

  /* --- sky, haze, light ------------------------------------------------- */
  sky.innerHTML = `
    <rect x="0" y="0" width="${view.w}" height="${view.h}" fill="url(#${uid}-sky)"/>
    <rect class="eco-warm" x="0" y="0" width="${view.w}" height="${view.h}" fill="url(#${uid}-warm)"/>
    <rect class="eco-haze" x="0" y="0" width="${view.w}" height="${CONFIG.horizon + 60}" fill="#D8CDB4"/>`;

  /* --- one cumulus, IMG_1191 ------------------------------------------- */
  cloud.innerHTML = `
    <g class="eco-cloud" fill="#FBFAF6">
      <ellipse cx="700" cy="96" rx="74" ry="34"/>
      <ellipse cx="652" cy="108" rx="48" ry="24"/>
      <ellipse cx="748" cy="110" rx="54" ry="26"/>
      <ellipse cx="706" cy="74" rx="42" ry="28"/>
    </g>`;

  /* --- distant hills and the ground plane ------------------------------- */
  hills.innerHTML = `
    <g class="eco-hills">
      <path d="M0 ${CONFIG.horizon} C120 262 220 250 330 268 C460 290 520 252 640 262 C760 272 880 250 1000 264 L1000 ${CONFIG.horizon} Z" fill="#7F9A93"/>
      <path d="M0 ${CONFIG.horizon} C140 286 260 274 400 288 C560 304 700 278 1000 292 L1000 ${CONFIG.horizon} Z" fill="#5E7F76"/>
    </g>
    <rect class="eco-soil" x="0" y="${CONFIG.horizon - 1}" width="${view.w}" height="${view.h - CONFIG.horizon + 1}"/>
    <rect class="eco-grassmat" x="0" y="${CONFIG.horizon - 1}" width="${view.w}" height="${view.h - CONFIG.horizon + 1}" fill="#3E8E41"/>`;

  /* --- trees ------------------------------------------------------------ */
  const treeEls = state.trees.map((tree) => {
    const holder = svgEl('g', { class: 'eco-tree', transform: `translate(${tree.x.toFixed(1)} ${tree.y.toFixed(1)})` });
    const grow = svgEl('g', { class: 'eco-tree__grow', transform: 'scale(0.001)' });
    // treeMarkup opens with the tree's own grass halo: soil darkens and grass
    // takes hold under a tree before it takes hold anywhere else. It lives
    // inside the growth transform so it spreads as the tree does.
    grow.innerHTML = treeMarkup(tree);
    holder.appendChild(grow);
    holder.style.opacity = '0';
    (tree.depth < 0.42 ? canopy : mid).appendChild(holder);
    return { holder, grow, tree, lastScale: -1 };
  });

  /* --- ground detail: cracks, grass mat, shade -------------------------- */
  const groundRng = mulberry32(hashString(`${state.uid}:ground`));
  let cracks = '';
  for (let i = 0; i < 16; i += 1) {
    const x = groundRng() * view.w;
    const y = CONFIG.horizon + 24 + groundRng() * (view.h - CONFIG.horizon - 40);
    const dx = (groundRng() - 0.5) * 90;
    const dy = (groundRng() - 0.5) * 26;
    cracks += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l${dx.toFixed(0)} ${dy.toFixed(0)} l${(dx * 0.4).toFixed(0)} ${(-dy * 0.8).toFixed(0)}" stroke="#8A6B3E" stroke-width="1.6" fill="none" opacity="0.7"/>`;
  }
  let tufts = '';
  for (let i = 0; i < 200; i += 1) {
    const x = groundRng() * view.w;
    const y = CONFIG.horizon + 10 + groundRng() ** 0.6 * (view.h - CONFIG.horizon - 12);
    const h = 4 + (y - CONFIG.horizon) * 0.035 + groundRng() * 4;
    const green = ['#1F3D2B', '#2E7D32', '#3E8E41', '#4C9A51'][Math.floor(groundRng() * 4)];
    const lean = (groundRng() - 0.5) * h * 0.7;
    tufts += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(lean * 0.4).toFixed(1)} ${(-h * 0.6).toFixed(1)} ${lean.toFixed(1)} ${(-h).toFixed(1)}" stroke="${green}" stroke-width="1.2" stroke-linecap="round" fill="none"/>`;
  }
  ground.innerHTML = `
    <g clip-path="url(#${uid}-ground)">
      <g class="eco-cracks">${cracks}</g>
      <g class="eco-shade">
        <ellipse cx="300" cy="462" rx="200" ry="26" fill="#1F3D2B"/>
        <ellipse cx="740" cy="452" rx="170" ry="22" fill="#1F3D2B"/>
        <ellipse cx="520" cy="508" rx="230" ry="24" fill="#1F3D2B"/>
      </g>
      <g class="eco-tufts">${tufts}</g>
    </g>`;

  /* --- understory props ------------------------------------------------- */
  const propEls = PROPS.map((p) => {
    const g = svgEl('g', {
      class: `eco-prop eco-prop--${p.kind}`,
      transform: `translate(${p.x} ${p.y}) scale(${p.s})`,
    });
    g.innerHTML = PROP_ART[p.kind]();
    g.style.opacity = '0';
    understory.appendChild(g);
    return { el: g, prop: p, shown: false };
  });

  /* --- water and dawn mist --------------------------------------------- */
  water.innerHTML = `
    <g class="eco-water" clip-path="url(#${uid}-ground)">
      <path d="M140 508 C210 486 330 480 424 488 C512 496 548 514 522 530 C486 552 330 558 232 548 C150 540 108 524 140 508 Z" fill="url(#${uid}-water)"/>
      <path d="M212 508 C258 501 320 499 366 503" stroke="#DCEBF2" stroke-width="3" fill="none" opacity="0.65"/>
      <path d="M268 528 C314 523 372 523 412 527" stroke="#DCEBF2" stroke-width="2.4" fill="none" opacity="0.45"/>
    </g>
    <g class="eco-mist">
      <ellipse cx="400" cy="496" rx="330" ry="26" fill="#FBFAF6"/>
      <ellipse cx="770" cy="470" rx="230" ry="20" fill="#FBFAF6"/>
    </g>`;

  /* --- fauna ------------------------------------------------------------ */
  const faunaEls = [];
  state.stages.forEach((stage, stageIndex) => {
    for (const animal of stage.fauna || []) {
      const shape = FAUNA_SHAPES[animal.id];
      if (!shape) continue;
      const x = animal.pos.x * view.w;
      const y = animal.pos.y * view.h;
      const size = animal.scale * view.h; // brief caps fauna at 6% of scene height
      const s = size / 100;

      const g = svgEl('g', { class: `eco-fauna eco-fauna--${animal.id}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
      const title = svgEl('title');
      title.textContent = `${t(animal.name, 'en')} / ${t(animal.name, 'hi')} (${animal.sci})`;
      g.appendChild(title);

      const anchorArt = ANCHOR_ART[animal.anchor] ? ANCHOR_ART[animal.anchor]() : '';
      const shadow = animal.anchor === 'ground' || animal.anchor === 'water'
        ? `<ellipse cx="0" cy="2" rx="${(size * 0.42).toFixed(1)}" ry="${(size * 0.1).toFixed(1)}" fill="#1F3D2B" opacity="0.22"/>`
        : '';

      const body = svgEl('g', { class: `eco-fauna__body eco-idle eco-idle--${animal.idle || 'none'}` });
      body.innerHTML = `<g transform="scale(${s.toFixed(4)}) translate(-50 -100)">${shape()}</g>`;

      const anchor = svgEl('g', { class: 'eco-fauna__anchor', transform: `scale(${Math.max(0.6, s * 1.1).toFixed(3)})` });
      anchor.innerHTML = anchorArt + shadow;

      g.appendChild(anchor);
      g.appendChild(body);
      g.style.opacity = '0';
      g.style.visibility = 'hidden';
      faunaLayer.appendChild(g);
      faunaEls.push({ el: g, animal, stageIndex, x, y, size, shown: false });
    }
  });

  /* --- foreground grass ------------------------------------------------- */
  let fgBlades = '';
  for (let i = 0; i < 48; i += 1) {
    const x = groundRng() * view.w;
    const h = 22 + groundRng() * 30;
    fgBlades += `<path d="M${x.toFixed(0)} ${view.h + 4} C${(x + 6).toFixed(0)} ${(view.h - h * 0.5).toFixed(0)} ${(x - 4).toFixed(0)} ${(view.h - h * 0.8).toFixed(0)} ${(x + 2).toFixed(0)} ${(view.h - h).toFixed(0)}" stroke="#1F3D2B" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  }
  foreground.innerHTML = `<g class="eco-foreground">${fgBlades}</g>`;

  return { svg, treeEls, propEls, faunaEls, faunaLayer };
}

/* ---------------------------------------------------------------------- UI */

/**
 * Sound is opt-in and off by default. Nothing autoplays, nothing is fetched
 * until the donor asks for it, and if the files are missing the control simply
 * does not appear — the scene never ships a broken speaker icon.
 */
function createSound(base) {
  const tracks = new Map();
  let on = false;
  const spec = { birdsong: 3, water: 4, hornbill: 5 };

  const load = (name) => {
    if (tracks.has(name)) return tracks.get(name);
    const audio = new Audio(`${base}/${name}.mp3`);
    audio.loop = true;
    audio.volume = 0;
    audio.preload = 'none';
    const entry = { audio, ok: true };
    audio.addEventListener('error', () => {
      entry.ok = false;
    });
    tracks.set(name, entry);
    return entry;
  };

  return {
    get enabled() {
      return on;
    },
    toggle(next) {
      on = next ?? !on;
      if (!on) for (const { audio } of tracks.values()) audio.pause();
      return on;
    },
    update(stageIndex) {
      if (!on) return;
      for (const [name, minStage] of Object.entries(spec)) {
        const entry = load(name);
        if (!entry.ok) continue;
        const want = stageIndex >= minStage;
        if (want && entry.audio.paused) entry.audio.play().then(
          () => { entry.audio.volume = 0.35; },
          () => { entry.ok = false; },
        );
        if (!want && !entry.audio.paused) entry.audio.pause();
      }
    },
    stop() {
      on = false;
      for (const { audio } of tracks.values()) audio.pause();
    },
  };
}

function buildChrome(state) {
  const { data, lang, mode } = state;
  const ui = data.ui;

  const wrap = htmlEl('div', 'eco');
  wrap.dataset.mode = mode;

  const stageEl = htmlEl('figure', 'eco__stage');
  wrap.appendChild(stageEl);

  const caption = htmlEl('div', 'eco__caption');
  const captionEn = htmlEl('p', 'eco__caption-en');
  const captionHi = htmlEl('p', 'eco__caption-hi');
  caption.append(captionEn, captionHi);

  const chip = htmlEl('div', 'eco__chip');
  chip.setAttribute('role', 'status');
  chip.setAttribute('aria-live', 'polite');
  chip.hidden = true;

  const controls = htmlEl('div', 'eco__controls');

  const sliderLabel = htmlEl('label', 'eco__slider-label');
  sliderLabel.htmlFor = `${state.uid}-slider`;
  const labelText = htmlEl('span', 'eco__slider-text');
  labelText.append(
    htmlEl('span', 'eco__lang-en', t(ui.sliderLabel, 'en')),
    htmlEl('span', 'eco__lang-hi', t(ui.sliderLabel, 'hi')),
  );
  const readout = htmlEl('output', 'eco__readout');
  readout.htmlFor = `${state.uid}-slider`;
  sliderLabel.append(labelText, readout);

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.className = 'eco__slider';
  slider.id = `${state.uid}-slider`;
  slider.min = '0';
  slider.max = '1000';
  slider.step = '1';
  slider.setAttribute('list', `${state.uid}-ticks`);

  const ticks = document.createElement('datalist');
  ticks.id = `${state.uid}-ticks`;
  for (const stage of data.stages) {
    const opt = document.createElement('option');
    opt.value = String(Math.round(logPos(stage.threshold, CONFIG.maxTrees) * 1000));
    opt.label = t(stage.name, lang);
    ticks.appendChild(opt);
  }

  const buttons = htmlEl('div', 'eco__buttons');
  const bump = htmlEl('button', 'eco__button eco__button--gold');
  bump.type = 'button';
  bump.append(
    htmlEl('span', 'eco__lang-en', t(ui.moreLabel, 'en')),
    htmlEl('span', 'eco__lang-hi', t(ui.moreLabel, 'hi')),
  );
  bump.hidden = true;

  const mute = htmlEl('button', 'eco__button eco__button--quiet');
  mute.type = 'button';
  mute.setAttribute('aria-pressed', 'false');
  mute.hidden = true;
  buttons.append(bump, mute);

  controls.append(sliderLabel, slider, ticks, buttons);

  const metrics = htmlEl('div', 'eco__metrics');
  const metricEls = {};
  for (const key of ['co2', 'water', 'species', 'canopy']) {
    const cell = htmlEl('div', 'eco__metric');
    const value = htmlEl('span', 'eco__metric-value', '—');
    const name = htmlEl('span', 'eco__metric-label');
    name.append(
      htmlEl('span', 'eco__lang-en', t(ui.metrics[key], 'en')),
      htmlEl('span', 'eco__lang-hi', t(ui.metrics[key], 'hi')),
    );
    cell.append(value, name);
    metrics.appendChild(cell);
    metricEls[key] = value;
  }

  const plain = htmlEl('p', 'eco__plain');
  const plainEn = htmlEl('span', 'eco__lang-en');
  const plainHi = htmlEl('span', 'eco__lang-hi');
  plain.append(plainEn, plainHi);

  stageEl.append(chip);
  wrap.append(caption, controls, metrics, plain);

  return {
    wrap, stageEl, caption, captionEn, captionHi, chip, controls,
    slider, readout, bump, mute, metrics, metricEls, plain, plainEn, plainHi,
  };
}

/* --------------------------------------------------------------- PUBLIC API */

let instanceSeq = 0;

/**
 * Mount the component.
 *
 * @param {HTMLElement} root     container
 * @param {object}      options
 * @param {object}      options.data          parsed succession-stages.json
 * @param {number}     [options.initialTrees] starting count
 * @param {boolean}    [options.live]         lock to the real total
 * @param {string}     [options.endpoint]     live counter URL
 * @param {'en'|'hi'}  [options.lang]         which language leads
 * @param {'slider'|'scroll'|'static'} [options.mode]
 * @param {string}     [options.soundBase]    directory of ambience files
 * @param {string}     [options.seed]
 * @param {(s:object)=>void} [options.onStage]
 */
export function createEcosystemSuccession(root, options = {}) {
  const {
    data,
    initialTrees = 0,
    live = false,
    endpoint = '/api/trees/total',
    lang = 'en',
    mode = 'slider',
    soundBase = null,
    seed = CONFIG.seed,
    onStage = null,
    donorNudge = false,
  } = options;

  if (!data || !Array.isArray(data.stages)) {
    throw new Error('createEcosystemSuccession: data (succession-stages.json) is required');
  }

  instanceSeq += 1;
  const start = clamp(Math.round(initialTrees), 0, CONFIG.maxTrees);
  const state = {
    uid: `eco${instanceSeq}`,
    data,
    stages: data.stages,
    lang,
    mode,
    /** The count we are heading toward. */
    trees: start,
    /** The count currently on screen, mid-tween. */
    displayed: start,
    stageIndex: -1,
    reduced: prefersReducedMotion(),
    liveTotal: null,
    destroyed: false,
  };

  const chrome = buildChrome(state);
  const scene = buildScene({ uid: state.uid, trees: buildTrees(seed), stages: state.stages });
  chrome.stageEl.insertBefore(scene.svg, chrome.chip);
  root.appendChild(chrome.wrap);

  const sound = soundBase && !state.reduced ? createSound(soundBase) : null;
  if (sound) {
    chrome.mute.hidden = false;
    setMuteLabel(false);
  }

  function setMuteLabel(on) {
    chrome.mute.textContent = '';
    const label = t(data.ui.muteLabel, lang);
    chrome.mute.append(document.createTextNode(`${on ? '🔊' : '🔇'} ${label}`));
    chrome.mute.setAttribute('aria-pressed', String(on));
  }

  /* ---- chip queue ---- */
  const chipQueue = [];
  let chipTimer = null;

  /** Cut whatever is on screen — the donor has moved on from that stage. */
  function clearChips() {
    clearTimeout(chipTimer);
    chipTimer = null;
    chipQueue.length = 0;
    chrome.chip.classList.remove('is-in');
    chrome.chip.hidden = true;
  }

  function pumpChips() {
    if (chipTimer || !chipQueue.length) return;
    const text = chipQueue.shift();
    chrome.chip.textContent = '';
    chrome.chip.append(
      htmlEl('span', 'eco__lang-en', text.en),
      htmlEl('span', 'eco__lang-hi', text.hi),
    );
    chrome.chip.hidden = false;
    chrome.chip.classList.add('is-in');
    chipTimer = setTimeout(() => {
      chrome.chip.classList.remove('is-in');
      chipTimer = setTimeout(() => {
        chrome.chip.hidden = true;
        chipTimer = null;
        pumpChips();
      }, 240);
    }, CONFIG.chipMs);
  }

  function pulseArrival(entry, delay = 0) {
    if (state.reduced) return;
    if (delay > 0) {
      setTimeout(() => pulseArrival(entry), delay);
      return;
    }
    const ring = svgEl('circle', {
      class: 'eco-arrival',
      cx: entry.x,
      cy: entry.y - entry.size * 0.4,
      r: Math.max(14, entry.size * 0.7),
    });
    scene.faunaLayer.appendChild(ring);
    const done = () => ring.remove();
    ring.addEventListener('animationend', done);
    setTimeout(done, CONFIG.arrivalMs + 400);
  }

  /* ---- rendering ---- */
  let lastMetrics = {};
  let lastAria = '';

  function renderScene(trees) {
    const s = sceneFor(trees, state.stages);
    const style = scene.svg.style;
    style.setProperty('--sky-top', s.skyTop);
    style.setProperty('--sky-mid', s.skyMid);
    style.setProperty('--sky-bottom', s.skyBottom);
    style.setProperty('--soil', s.soil);
    style.setProperty('--haze', s.haze.toFixed(3));
    style.setProperty('--cloud', s.cloud.toFixed(3));
    style.setProperty('--hills', s.hills.toFixed(3));
    style.setProperty('--grass', s.grass.toFixed(3));
    // Patches lead the open sward: green shows under the trees long before
    // it covers the ground between them.
    style.setProperty('--grass-patch', Math.min(1, s.grass * 2.6).toFixed(3));
    style.setProperty('--canopy', s.canopy.toFixed(3));
    style.setProperty('--water', s.water.toFixed(3));
    style.setProperty('--mist', s.mist.toFixed(3));
    style.setProperty('--warmth', s.warmth.toFixed(3));
    style.setProperty('--shade', s.shade.toFixed(3));
    style.setProperty('--cracks', s.cracks.toFixed(3));

    const frontier = drawnTreesFor(trees);
    // A forest closes its canopy by growing, not only by adding stems. Every
    // standing tree broadens as the planting matures, which is what carries
    // the change through stages 4 and 5 once the ground is full — and what
    // keeps thirty saplings reading as saplings rather than as woodland.
    const spread = 0.3 + 0.7 * maturityFactor(trees);
    for (const entry of scene.treeEls) {
      const growth = clamp(frontier - entry.tree.rank, 0, 1);
      const scale = growth <= 0 ? 0 : (0.12 + smoothstep(growth) * 0.88) * spread;
      if (Math.abs(scale - entry.lastScale) < 0.003) continue;
      entry.lastScale = scale;
      if (scale <= 0) {
        entry.holder.style.opacity = '0';
        entry.grow.setAttribute('transform', 'scale(0.001)');
      } else {
        entry.holder.style.opacity = String(Math.min(1, growth * 6));
        entry.grow.setAttribute('transform', `scale(${scale.toFixed(3)})`);
      }
    }
  }

  function renderPresence(stageIndex, { announce }) {
    for (const entry of scene.propEls) {
      const want = stageIndex >= entry.prop.stage;
      if (want === entry.shown) continue;
      entry.shown = want;
      entry.el.style.opacity = want ? '1' : '0';
    }
    for (const entry of scene.faunaEls) {
      const want = stageIndex >= entry.stageIndex;
      if (want === entry.shown) continue;
      entry.shown = want;
      entry.el.style.visibility = want ? 'visible' : 'hidden';
      entry.el.style.opacity = want ? '1' : '0';
      if (want && announce) {
        pulseArrival(entry);
        chipQueue.push({
          en: t(entry.animal.arrival, 'en'),
          hi: t(entry.animal.arrival, 'hi'),
        });
      }
    }
    if (announce) pumpChips();
  }

  function renderMetrics(trees) {
    const stageIndex = stageIndexFor(trees, state.stages);
    const species = speciesUpTo(stageIndex, state.stages).count;
    const next = {
      co2: formatMass(co2AbsorbedKgPerYear(trees)),
      water: formatVolume(groundwaterRechargeLitresPerYear(trees)),
      species: formatNumber(species),
      canopy: `${Math.round(canopyCoverPercent(trees))}%`,
    };
    for (const [key, value] of Object.entries(next)) {
      if (lastMetrics[key] === value) continue;
      lastMetrics[key] = value;
      chrome.metricEls[key].textContent = value;
    }
    return { stageIndex, species };
  }

  function renderStageText(stageIndex, species, trees) {
    const stage = state.stages[stageIndex];
    chrome.captionEn.textContent = t(stage.caption, 'en');
    chrome.captionHi.textContent = t(stage.caption, 'hi');
    chrome.plainEn.textContent = t(stage.plainLine, 'en');
    chrome.plainHi.textContent = t(stage.plainLine, 'hi');

    const aria = fill(t(data.ui.ariaTemplate, lang), {
      n: stageIndex,
      total: state.stages.length - 1,
      stage: t(stage.name, lang),
      species,
      canopy: `${Math.round(canopyCoverPercent(trees))}%`,
    });
    if (aria !== lastAria) {
      lastAria = aria;
      scene.svg.setAttribute('aria-label', aria);
    }
  }

  function renderReadout(trees) {
    // The label beside it already says what is being counted.
    const label = formatNumber(Math.round(trees));
    if (chrome.readout.textContent !== label) chrome.readout.textContent = label;
  }

  /* ---- the one place a new count enters the component ---- */
  let settleTimer = null;
  function commit(trees, { announce = true } = {}) {
    renderScene(trees);
    const { stageIndex, species } = renderMetrics(trees);
    renderReadout(trees);

    if (stageIndex !== state.stageIndex) {
      const first = state.stageIndex === -1;
      const goingUp = stageIndex > state.stageIndex;
      state.stageIndex = stageIndex;
      renderStageText(stageIndex, species, trees);

      // Reveal immediately so the scene never lags the number; hold the
      // celebration until the donor stops scrubbing.
      renderPresence(stageIndex, { announce: false });
      clearTimeout(settleTimer);
      if (announce && goingUp && !first) {
        settleTimer = setTimeout(() => {
          // Drop anything still on screen or queued from a stage the donor
          // has scrubbed past — the chips must describe where they are now.
          clearChips();
          const arriving = scene.faunaEls.filter((e) => e.stageIndex === state.stageIndex);
          arriving.forEach((entry, i) => {
            // Cascade the pulses so a stage reads as a sequence of arrivals
            // rather than the whole guest list appearing at once.
            pulseArrival(entry, i * CONFIG.chipStaggerMs);
            if (i < CONFIG.maxChipsPerStage) {
              chipQueue.push({ en: t(entry.animal.arrival, 'en'), hi: t(entry.animal.arrival, 'hi') });
            }
          });
          pumpChips();
        }, CONFIG.settleMs);
      }
      if (sound) sound.update(stageIndex);
      if (onStage) onStage({ stageIndex, stage: state.stages[stageIndex], trees, species });
    } else {
      renderStageText(stageIndex, species, trees);
      renderPresence(stageIndex, { announce: false });
    }
  }

  /* ---- eased transport ---- */
  let raf = 0;
  let easeFrom = state.trees;
  let easeTo = state.trees;
  let easeStart = 0;

  function tick(now) {
    const p = clamp((now - easeStart) / CONFIG.easeMs, 0, 1);
    const value = lerp(easeFrom, easeTo, smoothstep(p));
    state.displayed = value;
    commit(value);
    if (p < 1) raf = requestAnimationFrame(tick);
    else raf = 0;
  }

  function setTrees(next, { animate = true } = {}) {
    const target = clamp(Math.round(next), 0, CONFIG.maxTrees);
    state.trees = target;
    if (!animate || state.reduced) {
      cancelAnimationFrame(raf);
      raf = 0;
      state.displayed = target;
      commit(target);
      return;
    }
    easeFrom = state.displayed;
    easeTo = target;
    easeStart = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  /* ---- slider ---- */
  const sliderToTrees = (v) => Math.round(10 ** ((v / 1000) * Math.log10(1 + CONFIG.maxTrees)) - 1);
  const treesToSlider = (n) => Math.round(logPos(n, CONFIG.maxTrees) * 1000);
  const thresholds = state.stages.map((s) => s.threshold);

  function snap(trees) {
    // Magnetic thresholds: the stage boundaries are the meaningful values, so
    // let the handle settle on them.
    for (const th of thresholds) {
      if (th === 0) continue;
      if (Math.abs(treesToSlider(trees) - treesToSlider(th)) <= 8) return th;
    }
    return trees;
  }

  function onSliderInput() {
    if (live) return;
    setTrees(snap(sliderToTrees(Number(chrome.slider.value))), { animate: false });
  }

  function onSliderKey(event) {
    if (live) return;
    const idx = stageIndexFor(state.trees, state.stages);
    let target = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      target = thresholds[Math.min(idx + 1, thresholds.length - 1)];
      if (target <= state.trees) target = CONFIG.maxTrees;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      target = state.trees > thresholds[idx] ? thresholds[idx] : thresholds[Math.max(idx - 1, 0)];
    } else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = CONFIG.maxTrees;
    if (target == null) return;
    event.preventDefault();
    chrome.slider.value = String(treesToSlider(target));
    setTrees(target);
  }

  chrome.slider.addEventListener('input', onSliderInput);
  chrome.slider.addEventListener('keydown', onSliderKey);

  chrome.mute.addEventListener('click', () => {
    if (!sound) return;
    const on = sound.toggle();
    setMuteLabel(on);
    sound.update(state.stageIndex);
  });

  /* ---- live mode ---- */
  let bumpTimer = null;
  chrome.bump.addEventListener('click', () => {
    const base = state.liveTotal ?? state.trees;
    setTrees(base + CONFIG.bumpTrees);
    clearTimeout(bumpTimer);
    bumpTimer = setTimeout(() => setTrees(base), CONFIG.bumpHoldMs);
  });

  async function startLive() {
    chrome.slider.disabled = true;
    chrome.slider.setAttribute('aria-disabled', 'true');
    chrome.bump.hidden = false;
    const result = await fetchLiveTreeCount(endpoint);
    if (state.destroyed) return;
    // Endpoint down, no cache: keep the figure we were handed. No error, ever.
    const total = result ? result.trees : state.trees;
    state.liveTotal = total;
    chrome.slider.value = String(treesToSlider(total));
    setTrees(total);
  }

  /* ---- scrollytelling ---- */
  /*
   * Embedded in Chapter 3 the slider goes away and the page's own scroll
   * drives the count. The scene pins while a tall track scrolls past it, so
   * each stage caption holds still long enough to be read.
   */
  let onScroll = null;
  let scrollRoot = null;
  function startScroll() {
    chrome.controls.hidden = true;
    chrome.wrap.classList.add('is-scroll');

    scrollRoot = htmlEl('div', 'eco-scroll');
    const track = htmlEl('div', 'eco-scroll__track');
    chrome.wrap.replaceWith(scrollRoot);
    track.appendChild(chrome.wrap);
    scrollRoot.appendChild(track);

    let queued = false;
    const read = () => {
      queued = false;
      const rect = scrollRoot.getBoundingClientRect();
      const span = Math.max(1, rect.height - window.innerHeight);
      const p = clamp(-rect.top / span, 0, 1);
      setTrees(sliderToTrees(p * 1000), { animate: false });
    };
    onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(read);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    read();
  }

  /* ---- reduced motion, live ---- */
  const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const onMotionChange = (e) => {
    state.reduced = e.matches;
    chrome.wrap.classList.toggle('is-reduced', state.reduced);
    if (state.reduced && sound) {
      sound.stop();
      setMuteLabel(false);
    }
  };
  motionQuery?.addEventListener?.('change', onMotionChange);
  chrome.wrap.classList.toggle('is-reduced', state.reduced);

  /* ---- donor nudge ---- */
  if (donorNudge && initialTrees > 0) {
    const idx = stageIndexFor(initialTrees, state.stages);
    const nextThreshold = state.stages[Math.min(idx + 1, state.stages.length - 1)].threshold;
    const nudge = htmlEl('p', 'eco__nudge');
    nudge.append(
      htmlEl('span', 'eco__lang-en', fill(t(data.ui.donorNudge, 'en'), {
        trees: formatNumber(initialTrees), stage: idx, next: formatNumber(Math.max(1, nextThreshold - initialTrees)),
      })),
      htmlEl('span', 'eco__lang-hi', fill(t(data.ui.donorNudge, 'hi'), {
        trees: formatNumber(initialTrees), stage: idx, next: formatNumber(Math.max(1, nextThreshold - initialTrees)),
      })),
    );
    chrome.wrap.appendChild(nudge);
  }

  /* ---- go ---- */
  chrome.slider.value = String(treesToSlider(state.trees));
  commit(state.trees, { announce: false });
  if (live) startLive();
  else if (mode === 'scroll') startScroll();

  return {
    element: chrome.wrap,
    setTrees,
    getState: () => ({
      trees: state.trees,
      stageIndex: state.stageIndex,
      stage: state.stages[state.stageIndex],
    }),
    destroy() {
      state.destroyed = true;
      cancelAnimationFrame(raf);
      clearChips();
      clearTimeout(settleTimer);
      clearTimeout(bumpTimer);
      sound?.stop();
      if (onScroll) {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
      }
      motionQuery?.removeEventListener?.('change', onMotionChange);
      (scrollRoot || chrome.wrap).remove();
    },
  };
}

export default createEcosystemSuccession;
