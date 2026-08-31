/*
 * succession.test.mjs — guards the claims the component makes.
 *
 * The scene is an argument about ecology, so the data is tested like a proof:
 * nothing may arrive before the thing it eats or shelters in. Run with:
 *   node vantatva/test/succession.test.mjs
 */

import { readFileSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';

import { FAUNA_SHAPES } from '../js/fauna.js';
import { sceneFor, stageIndexFor, speciesUpTo, conditionsUpTo, CONFIG } from '../js/ecosystem.js';
import { canopyCoverPercent, co2AbsorbedKgPerYear, groundwaterRechargeLitresPerYear } from '../js/forest.js';

const here = dirname(fileURLToPath(import.meta.url));
const rootDir = join(here, '..');
const data = JSON.parse(readFileSync(join(rootDir, 'data/succession-stages.json'), 'utf8'));
const { stages } = data;

let failures = 0;
let checks = 0;

function ok(condition, message) {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`  FAIL  ${message}`);
}

function section(title, fn) {
  console.log(`\n${title}`);
  fn();
}

/* ------------------------------------------------- 1. shape of the stages */

section('Stage model', () => {
  ok(stages.length === 6, `six stages (found ${stages.length})`);
  for (let i = 1; i < stages.length; i += 1) {
    ok(stages[i].threshold > stages[i - 1].threshold,
      `thresholds strictly increase at stage ${i}`);
  }
  ok(stages[0].threshold === 0, 'stage 0 starts at zero trees');
  for (const stage of stages) {
    for (const field of ['name', 'caption', 'plainLine']) {
      ok(stage[field]?.en?.length > 0, `stage ${stage.id} ${field} has English`);
      ok(stage[field]?.hi?.length > 0, `stage ${stage.id} ${field} has Hindi`);
    }
    ok(!stage.caption.en.includes('!') && !stage.caption.hi.includes('!'),
      `stage ${stage.id} caption has no exclamation mark`);
  }
});

/* ------------------------------- 2. trophic order — the load-bearing test */

section('Trophic order', () => {
  // A species may only arrive once everything it requires already exists:
  // habitat from its own stage or earlier, and wildlife from earlier stages
  // or from earlier in its own stage's arrival order.
  for (let s = 0; s < stages.length; s += 1) {
    const available = new Set();
    for (let i = 0; i <= s; i += 1) for (const c of stages[i].habitat || []) available.add(c);
    for (let i = 0; i < s; i += 1) {
      for (const f of stages[i].fauna || []) for (const p of f.provides || []) available.add(p);
    }
    for (const animal of stages[s].fauna || []) {
      for (const need of animal.requires || []) {
        ok(available.has(need),
          `${animal.id} needs "${need}" — not present by stage ${s}`);
      }
      for (const p of animal.provides || []) available.add(p);
    }
  }

  // The brief's chain: insects -> insectivorous birds -> seed dispersers /
  // small mammals -> browsing herbivores -> predators.
  const firstStageOf = (guild) => {
    for (let s = 0; s < stages.length; s += 1) {
      if ((stages[s].fauna || []).some((f) => f.guild === guild)) return s;
    }
    return Infinity;
  };
  const chain = ['insect', 'insectivorous-bird', 'small-mammal', 'browsing-herbivore', 'apex-predator'];
  for (let i = 1; i < chain.length; i += 1) {
    ok(firstStageOf(chain[i - 1]) <= firstStageOf(chain[i]),
      `${chain[i - 1]} (stage ${firstStageOf(chain[i - 1])}) arrives no later than ${chain[i]} (stage ${firstStageOf(chain[i])})`);
  }

  // Named in the brief: no tiger before cover, no deer before browse.
  const stageOf = (id) => stages.findIndex((s) => (s.fauna || []).some((f) => f.id === id));
  const habitatStage = (key) => stages.findIndex((s) => (s.habitat || []).includes(key));
  ok(stageOf('tiger-pugmarks') >= habitatStage('cover'), 'no tiger sign before cover');
  ok(stageOf('chital') >= habitatStage('browse'), 'no deer before browse');
  ok(stageOf('chital') <= stageOf('tiger-pugmarks'), 'prey before predator');
});

/* --------------------------------------------- 3. species list discipline */

section('Species discipline', () => {
  const fauna = stages.flatMap((s) => s.fauna || []);
  const ids = fauna.map((f) => f.id);
  ok(new Set(ids).size === ids.length, 'no duplicate species ids');

  for (const f of fauna) {
    ok(typeof FAUNA_SHAPES[f.id] === 'function', `${f.id} has a shape in fauna.js`);
    ok(f.sci?.length > 0, `${f.id} carries a scientific name`);
    ok(f.name?.en && f.name?.hi, `${f.id} has EN and HI names for its <title>`);
    ok(f.scale <= 0.06, `${f.id} is at most 6% of scene height (is ${f.scale})`);
    ok(['ground', 'branch', 'trunk', 'water', 'shrub', 'air'].includes(f.anchor),
      `${f.id} is anchored to something (${f.anchor})`);
  }

  for (const id of Object.keys(FAUNA_SHAPES)) {
    ok(ids.includes(id), `shape "${id}" corresponds to a species in the data`);
  }

  // No charismatic megafauna as a full illustration. The tiger is sign only.
  const banned = /elephant|leopard|gaur|rhino/i;
  for (const f of fauna) {
    ok(!banned.test(f.id) && !banned.test(f.name.en), `${f.id} is not banned megafauna`);
  }
  // By species, not by name: the plain tiger is a butterfly.
  const tiger = fauna.find((f) => f.sci === 'Panthera tigris');
  ok(tiger?.sign === true, 'the tiger is present as sign only, never illustrated');
  ok(!FAUNA_SHAPES[tiger.id]().includes('part-head'), 'the pugmark shape draws no animal');
});

/* ------------------------------------------------ 4. continuous scene tween */

section('Scene interpolation', () => {
  let lastStage = -1;
  for (let n = 0; n <= CONFIG.maxTrees; n += 1) {
    const scene = sceneFor(n, stages);
    for (const [k, v] of Object.entries(scene)) {
      const good = typeof v === 'string' ? /^#[0-9a-f]{6}$/i.test(v) : Number.isFinite(v);
      if (!good) { ok(false, `scene value ${k} at ${n} trees is unusable (${v})`); return; }
    }
    const idx = stageIndexFor(n, stages);
    if (idx !== lastStage) { ok(idx === lastStage + 1, `stage rises one at a time at ${n} trees`); lastStage = idx; }
  }
  ok(lastStage === stages.length - 1, 'all six stages are reachable inside 0–2,000 trees');

  // Water belongs to stage 4. It must not ghost in during stage 3.
  const waterStage = stages.findIndex((s) => (s.habitat || []).includes('water'));
  ok(sceneFor(stages[waterStage].threshold - 1, stages).water === 0,
    'no water on screen the tree before the stream returns');
  ok(sceneFor(CONFIG.maxTrees, stages).water > 0.9, 'water is present in the living forest');

  // The sky is the progress bar: it must keep moving between arrivals.
  const haze = [0, 5, 30, 120, 400].map((n) => sceneFor(n, stages).haze);
  for (let i = 1; i < haze.length; i += 1) {
    ok(haze[i] < haze[i - 1], 'haze keeps clearing between arrivals');
  }
});

/* --------------------------------------------------------- 5. the numbers */

section('Metrics', () => {
  // The strip reads straight from forest.js, so the only thing to prove is
  // that the curves behave over the slider's whole range.
  let prevCo2 = -1;
  let prevWater = -1;
  let prevCanopy = -1;
  for (let n = 0; n <= CONFIG.maxTrees; n += 7) {
    const co2 = co2AbsorbedKgPerYear(n);
    const water = groundwaterRechargeLitresPerYear(n);
    const canopy = canopyCoverPercent(n);
    if (co2 < prevCo2 || water < prevWater || canopy < prevCanopy) {
      ok(false, `metrics went backwards at ${n} trees`);
      break;
    }
    [prevCo2, prevWater, prevCanopy] = [co2, water, canopy];
  }
  ok(prevCanopy <= 100, 'canopy cover never exceeds 100%');
  ok(canopyCoverPercent(0) === 0 && co2AbsorbedKgPerYear(0) === 0,
    'bare ground claims nothing');

  // Species count feeds both the strip and the aria-label.
  ok(speciesUpTo(0, stages).count === 0, 'stage 0 has no species');
  ok(speciesUpTo(5, stages).count === speciesUpTo(4, stages).count + stages[5].flora.length + stages[5].fauna.length,
    'species count accumulates');
  ok(conditionsUpTo(5, stages).has('cover'), 'conditions accumulate through the stages');
});

/* ------------------------------------------------------- 6. weight budget */

section('Asset weight', () => {
  const shipped = ['js', 'styles', 'data', 'components'];
  let bytes = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (['.js', '.jsx', '.css', '.json', '.svg'].includes(extname(entry.name))) {
        bytes += statSync(full).size;
      }
    }
  };
  for (const dir of shipped) walk(join(rootDir, dir));
  const kb = bytes / 1024;
  ok(kb < 250, `total shipped weight ${kb.toFixed(1)} KB is under the 250 KB budget`);
  console.log(`  (uncompressed source: ${kb.toFixed(1)} KB)`);
});

/* --------------------------------------------------------- 7. gold policy */

section('Gold policy', () => {
  const css = readFileSync(join(rootDir, 'styles/ecosystem.css'), 'utf8');
  // Check the rule that uses gold, not the declaration line, so the selector
  // is what gets judged.
  const allowed = /\.eco-arrival|\.eco__button--gold/;
  let goldRules = 0;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!body.includes('--vt-sunrise-gold')) continue;
    goldRules += 1;
    ok(allowed.test(selector), `gold used only for arrivals and the CTA — found in "${selector.trim()}"`);
  }
  ok(goldRules > 0, 'gold is actually used for the arrival pulse and the CTA');
  ok(!/#f9a825/i.test(css.replace(/--vt-sunrise-gold:.*/g, '')),
    'gold is referenced by token, never hard-coded');

  // The scene artwork lives in JS, so check it too: gold must reach the page
  // only through the arrival ring and the CTA, both of which use the token.
  for (const file of ['js/fauna.js', 'js/ecosystem.js', 'index.html']) {
    ok(!/#f9a825/i.test(readFileSync(join(rootDir, file), 'utf8')),
      `no gold hard-coded in ${file}`);
  }
});

/* ---------------------------------------------------------------- report */

console.log(`\n${failures ? 'FAILED' : 'PASSED'} — ${checks - failures}/${checks} checks`);
process.exit(failures ? 1 : 0);
