/*
 * browser.test.mjs — drives the real component in Chromium.
 *
 * The data test proves the ecology; this proves the thing a donor touches.
 * Needs the demo served locally:
 *   npx http-server vantatva -p 8137 &
 *   node vantatva/test/browser.test.mjs
 */

import { chromium } from 'playwright';

const URL = process.env.ECO_URL || 'http://127.0.0.1:8137/index.html';
const THRESHOLDS = [0, 1, 11, 51, 201, 1000];
/** Longer than CONFIG.easeMs, so readings are of settled values. */
const SETTLE = 750;

/** The demo fetches its data before exposing the component. */
const ready = (page) => page.waitForFunction(() => Boolean(window.__eco));

let failures = 0;
let checks = 0;
const ok = (cond, msg) => {
  checks += 1;
  if (!cond) { failures += 1; console.error(`  FAIL  ${msg}`); }
};
const section = (t) => console.log(`\n${t}`);

const browser = await chromium.launch();

/** Mount a fresh component with the given options and return its root selector. */
async function mount(page, options, id) {
  await page.evaluate(([opts, hostId]) => {
    const host = document.createElement('div');
    host.id = hostId;
    document.body.appendChild(host);
    window.__eco.createEcosystemSuccession(host, { data: window.__eco.data, ...opts });
  }, [options, id]);
  return `#${id}`;
}

/* ------------------------------------------------ slider and keyboard */
{
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await ready(page);
  await page.evaluate(() => window.__eco.mountAll());
  await page.waitForSelector('.eco-scene');

  section('Keyboard stepping');
  const slider = page.locator('#slider-demo .eco__slider');
  await slider.focus();
  for (let i = 1; i < THRESHOLDS.length; i += 1) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(SETTLE);
    const readout = await page.locator('#slider-demo .eco__readout').textContent();
    ok(readout.replace(/[^\d]/g, '') === String(THRESHOLDS[i]),
      `ArrowRight ${i} lands on threshold ${THRESHOLDS[i]} (got "${readout.trim()}")`);
  }
  await page.keyboard.press('Home');
  await page.waitForTimeout(SETTLE);
  ok((await page.locator('#slider-demo .eco__readout').textContent()).startsWith('0'),
    'Home returns to bare ground');

  section('Accessibility');
  const scene = page.locator('#slider-demo .eco-scene');
  ok(await scene.getAttribute('role') === 'img', 'scene is role="img"');
  await page.keyboard.press('End');
  await page.waitForTimeout(SETTLE);
  const aria = await scene.getAttribute('aria-label');
  ok(/Stage 5 of 5/.test(aria) && /species present/.test(aria),
    `aria-label reports stage and species (got "${aria}")`);

  const titles = await scene.evaluate((svg) =>
    [...svg.querySelectorAll('.eco-fauna')].map((g) => g.querySelector('title')?.textContent || ''));
  ok(titles.length > 0 && titles.every((x) => x.includes('/')),
    'every animal carries EN / HI names in its <title>');
  ok(titles.every((x) => /[ऀ-ॿ]/.test(x)), 'every <title> carries Devanagari');

  section('Nothing floats');
  // Every animal must sit inside the canopy or on the ground, never in open sky.
  const stray = await scene.evaluate((svg) => {
    const vb = svg.viewBox.baseVal;
    return [...svg.querySelectorAll('.eco-fauna')]
      .filter((g) => g.style.visibility === 'visible')
      .map((g) => {
        const m = /translate\(([\d.]+) ([\d.]+)\)/.exec(g.getAttribute('transform'));
        return { id: g.className.baseVal.split('--')[1], y: Number(m[2]), h: vb.height };
      })
      .filter((f) => f.y < 300);
  });
  ok(stray.length === 0, `no animal sits above the canopy (${stray.map((s) => s.id).join(', ')})`);

  ok(errors.length === 0, `no page errors (${errors.join('; ')})`);
  await page.close();
}

/* -------------------------------------------------------- reduced motion */
{
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await ready(page);
  const host = await mount(page, { initialTrees: 0 }, 'rm-host');
  await page.waitForSelector(`${host} .eco-scene`);

  section('Reduced motion');
  ok(await page.locator(`${host} .eco`).evaluate((el) => el.classList.contains('is-reduced')),
    'component knows motion is reduced');
  await page.evaluate((sel) => {
    const el = document.querySelector(`${sel} .eco__slider`);
    el.value = '1000';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, host);
  await page.waitForTimeout(500);
  ok(await page.locator(`${host} .eco-arrival`).count() === 0, 'no arrival ring pulses');
  const anim = await page.locator(`${host} .eco-idle--tailFlick .part-tail`).first()
    .evaluate((el) => getComputedStyle(el).animationName);
  ok(anim === 'none', `idle loops are off (animation-name: ${anim})`);
  ok(await page.locator(`${host} .eco-scene`).getAttribute('aria-label') !== '',
    'the scene still reports its stage');
  await page.close();
}

/* -------------------------------------------------------------- live mode */
{
  section('Live mode');
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  await page.route('**/api/trees/total', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ trees: 640 }) }));
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await ready(page);
  const host = await mount(page, { initialTrees: 0, live: true }, 'live-ok');
  await page.waitForSelector(`${host} .eco-scene`);
  await page.waitForTimeout(900);
  ok((await page.locator(`${host} .eco__readout`).textContent()).replace(/[^\d]/g, '') === '640',
    'live total drives the scene');
  ok(await page.locator(`${host} .eco__slider`).isDisabled(), 'slider is locked in live mode');
  ok(await page.locator(`${host} .eco__button--gold`).isVisible(), '"see what 100 more do" is offered');

  // The endpoint failing must never surface to a donor.
  await page.unroute('**/api/trees/total');
  await page.route('**/api/trees/total', (route) => route.abort('failed'));
  const host2 = await mount(page, { initialTrees: 250, live: true }, 'live-down');
  await page.waitForSelector(`${host2} .eco-scene`);
  await page.waitForTimeout(900);
  const readout2 = (await page.locator(`${host2} .eco__readout`).textContent()).replace(/[^\d]/g, '');
  // 640 was cached by the successful call above; either that or the initial
  // figure is acceptable. An error message is not.
  ok(readout2 === '640' || readout2 === '250', `falls back quietly (showing ${readout2})`);
  const text = await page.locator(host2).innerText();
  ok(!/error|failed|unavailable|sorry/i.test(text), 'no error text reaches the donor');
  await page.close();
}

/* ------------------------------------------------------------ phone budget */
{
  section('360 px phone');
  const page = await browser.newPage({ viewport: { width: 360, height: 720 } });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await ready(page);
  await page.evaluate(() => window.__eco.mountAll());
  await page.waitForSelector('.eco-scene');
  await page.evaluate(() => {
    const el = document.querySelector('#slider-demo .eco__slider');
    el.value = '1000';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(600);

  const fps = await page.evaluate(() => new Promise((resolve) => {
    let frames = 0;
    const start = performance.now();
    const tick = () => {
      frames += 1;
      if (performance.now() - start < 1500) requestAnimationFrame(tick);
      else resolve(Math.round((frames * 1000) / (performance.now() - start)));
    };
    requestAnimationFrame(tick);
  }));
  ok(fps >= 55, `holds ${fps} fps with the idle loops running`);

  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(overflow <= 0, `no horizontal overflow (${overflow}px)`);

  const nodes = await page.locator('#slider-demo .eco-scene *').count();
  ok(nodes < 1600, `scene stays light (${nodes} SVG nodes)`);
  await page.close();
}

/* --------------------------------------------------------- scrollytelling */
{
  section('Scrollytelling');
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await ready(page);
  await page.evaluate(() => window.__eco.mountAll());
  await page.waitForSelector('#scroll-demo .eco-scene');

  ok(await page.locator('#scroll-demo .eco__controls').isHidden(),
    'the slider gives way to the page');

  const root = page.locator('#scroll-demo .eco-scroll');
  ok(await page.locator('#scroll-demo .eco-scroll__track')
    .evaluate((el) => getComputedStyle(el).position) === 'sticky', 'the scene pins');

  const box = await root.boundingBox();
  const seen = new Set();
  for (const f of [0, 0.2, 0.4, 0.6, 0.8, 0.98]) {
    await page.evaluate(([top, height, frac, vh]) => {
      window.scrollTo(0, top + frac * (height - vh));
    }, [box.y, box.height, f, 800]);
    await page.waitForTimeout(220);
    const aria = await page.locator('#scroll-demo .eco-scene').getAttribute('aria-label');
    seen.add(/Stage (\d)/.exec(aria)?.[1]);
  }
  ok(seen.size >= 5, `scrolling walks the stages (reached ${[...seen].sort().join(', ')})`);
  await page.close();
}

await browser.close();
console.log(`\n${failures ? 'FAILED' : 'PASSED'} — ${checks - failures}/${checks} checks`);
process.exit(failures ? 1 : 0);
