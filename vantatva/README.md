# EcosystemSuccession — "From One Tree to a Forest"

One landscape that develops from bare, dusty ground into a living forest as the
tree count rises. It answers the donor's silent question — *what does one tree
actually do?* — by showing that the trees are not the outcome. The ecosystem
that assembles around them is.

Placement: Chapter 3 "The Proof", directly above the Shyam Bhilala hero. Also
reusable on the donation confirmation screen with the donor's own tree count.

```
open index.html      # or: npm run serve
npm test             # data, ecology, weight and gold policy
npm run test:browser # the real component in Chromium (needs the server running)
```

## Read this first — what was assumed

The brief names three prerequisites: `.cursor/rules/vantatva.mdc`,
`VANTATVA_VISUAL_ELEMENTS.md`, and an existing `forest.js`. **None of them
exist in this repository** (it contains an unrelated KYC demo), so the
component was built self-contained and the gaps were filled as follows. Each
one is a single, clearly marked file to delete or replace when this drops into
the real site.

| Missing prerequisite | What was done instead |
|---|---|
| Design tokens | `styles/tokens.css` defines `--vt-*` from the colours and fonts named in the brief. **Delete it** and let the site's own token layer supply the same variable names. |
| `forest.js` | `js/forest.js` was written as the canonical source for tree geometry *and* the impact formulas. If the site already ships one, keep ITS constants and delete the duplicates — do not fork the formulas. |
| `VANTATVA_VISUAL_ELEMENTS.md` §6 substitution table | Species are limited to exactly the MP natives named in the brief's stage table. Nothing was invented or substituted. Check them against §6 before launch. |
| Donation backend | `live=true` calls `endpoint` (default `/api/trees/total`) and accepts `{ trees | count | total }`. |
| Ambience audio | No audio ships. Pass `soundBase` to point at a directory of `birdsong.mp3` / `water.mp3` / `hornbill.mp3`; without it the mute control does not render, because there is nothing to mute. |

## Files

| File | What it is |
|---|---|
| `data/succession-stages.json` | **All** stage data: thresholds, bilingual copy, scene values, flora, fauna, ecological requirements. Nothing about the content lives in code. |
| `js/ecosystem.js` | The component. CONFIG / HELPERS / SCENE / UI / PUBLIC API. Framework-free. |
| `js/forest.js` | Shared tree geometry and the impact formulas. |
| `js/fauna.js` | Vector silhouettes, one per species. |
| `components/EcosystemSuccession.jsx` | React bridge — mount, sync props, tear down. |
| `styles/ecosystem.css` | Component styles, tokens only. |
| `index.html` | Standalone demo: slider, donor confirmation, scrollytelling. |

## API

```jsx
<EcosystemSuccession initialTrees={10} live={false} />
```

| Prop | Default | Meaning |
|---|---|---|
| `initialTrees` | `0` | Starting count. On the confirmation screen, the donor's own. |
| `live` | `false` | `true` reads the real total and locks the slider to it. |
| `endpoint` | `/api/trees/total` | Live counter URL. |
| `mode` | `'slider'` | `'scroll'` pins the scene and lets page scroll drive the count. |
| `lang` | `'en'` | Which language leads. Both always render. |
| `soundBase` | `null` | Directory of ambience files. Omit for no sound control. |
| `donorNudge` | `false` | Shows the "here is what the next N unlock" line. |
| `onStage` | — | `({ stageIndex, stage, trees, species }) => void`. |

Vanilla:

```js
import { createEcosystemSuccession } from './js/ecosystem.js';
const api = createEcosystemSuccession(host, { data, initialTrees: 0 });
api.setTrees(250);   // tweens
api.destroy();
```

## The stage model

Six stages, driven entirely by tree count, interpolated continuously between
them. Crossing a threshold is an arrival event.

| # | Trees | Stage | Arrives |
|---|---|---|---|
| 0 | 0 | Bare Ground / बंजर ज़मीन | — |
| 1 | 1–10 | First Roots / पहली जड़ें | plain tiger, dung beetle, black drongo |
| 2 | 11–50 | Grass Returns / घास लौटी | Indian roller, honeybee, palm squirrel |
| 3 | 51–200 | Canopy Closes / छत्र बंद हुआ | golden oriole, paradise flycatcher, chameleon, monitor lizard |
| 4 | 201–1000 | Water Returns / पानी लौटा | chital, chinkara, kingfisher, bullfrog |
| 5 | 1000+ | Living Forest / जीवित वन | giant squirrel, grey hornbill, sloth bear, tiger pugmarks |

### Ordering is enforced, not asserted

Succession order is the argument the whole component makes, so it is tested
rather than trusted. Every species in the data declares what it `requires`
(`browse`, `cover`, `insects`, `water`, `deadwood`, …) and what it `provides`.
`test/succession.test.mjs` fails if anything arrives before its requirements
exist — the tiger before cover, the deer before browse, a bird before the
insects it eats.

That is why requirements are used rather than a flat trophic rank: a monitor
lizard is a predator but eats insects, so it belongs at stage 3, while the
tiger waits for herbivores at stage 5. Ranking alone would have put them in the
same bucket.

**Adding a species:** add it to `succession-stages.json` with its `requires`,
`provides` and a shape in `fauna.js`, then run the tests. If the ordering is
wrong the test says which requirement is missing and at which stage.

## Metrics

The strip reads straight from `forest.js`, so the same tree count cannot
produce two different numbers on two different pages. Every figure derives from
five constants in `FOREST_CONFIG` — spacing, crown area, CO₂ per mature tree,
recharge per mature tree, and the maturity reference — stated in one place so
they can be corrected in one place.

Tree count doubles as the proxy for project age: 2,000 trees is an older block
than 20. `maturityFactor()` is the squared-log curve that encodes it, and it
drives both the numbers and how wide the crowns are drawn, so the picture and
the percentage always agree.

"Species present" counts flora, fungi and fauna together — the ecosystem, not
just the wildlife.

## Decisions worth knowing

- **The sky is the progress bar.** Every scene value tweens continuously
  between stages, so the land keeps changing between arrivals rather than
  jumping at thresholds.
- **Water is gated, not tweened.** Interpolating it like everything else
  ghosted a pond in across the whole of stage 3, before the roots that hold it
  existed. `CONFIG.keyGate` pins it to the stage that earns it.
- **Grass spreads from the trees.** Each tree carries its own grass halo inside
  its growth transform, so green can only appear where something was planted.
  The open sward trails behind it.
- **Canopy closes by growing.** Crowns broaden with maturity as well as
  multiplying, which is what carries the change through stages 4 and 5 once the
  ground is full — and what keeps thirty saplings reading as saplings.
- **Gold appears twice.** The arrival ring and the CTA. The gold-hour light in
  stage 5 is warm cream, not Sunrise Gold, deliberately; a test enforces this
  across the CSS *and* the SVG artwork.
- **The tiger is sign only.** Pugmarks, never an animal. The forest's proof is
  that small things return in order.
- **Chips are captions, not a manifest.** Every arrival gets its gold pulse,
  staggered into a cascade; at most three carry a caption, because four at
  three seconds each is a quarter-minute of reading over a scene nobody can
  see.

## Accessibility and performance

- `role="img"` with an `aria-label` that updates per stage, not per frame.
- Native `<input type="range">`; arrow keys step one threshold at a time, Home
  and End jump to the ends. Thresholds are magnetic when dragging.
- Every animal carries a `<title>` with its English and Hindi names and its
  scientific name.
- `prefers-reduced-motion`: cross-fade only. No tweens, no idle loops, no ring
  pulses, no sound — and the count snaps instead of easing.
- Lazy: nothing builds its SVG until it is within 200 px of the viewport. Stage
  0 in `index.html` is painted by CSS before any JS runs.
- Measured at 360 px in Chromium: 60 fps with the idle loops running, no
  horizontal overflow, ~1,000 SVG nodes. Shipped source is ~110 KB
  uncompressed, all vector, no binary assets.

## Known gaps

- The scene is tuned against Chromium. Check Safari's handling of
  `transform-box: fill-box` on the idle loops before launch.
- Ambience files are not included; the sound path is written but unexercised.
- Species and Hindi names follow the brief. Have them checked by someone who
  works on the ground before this goes in front of donors.
