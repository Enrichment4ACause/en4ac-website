// End-to-end layout checks for the built site. Run against `astro preview` (or dev) with BASE_URL.
// Writes screenshots, a trace and results.json to ARTIFACT_DIR for review.
import { chromium, expect, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const baseURL = process.env.BASE_URL ?? 'http://127.0.0.1:4433';
const artifacts = resolve(process.env.ARTIFACT_DIR ?? '/tmp/en4ac-layout-check');
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
await context.tracing.start({ screenshots: true, snapshots: true });
const page = await context.newPage();
const errors: string[] = [];
const results: { name: string; passed: boolean; error?: string }[] = [];
page.on('pageerror', error => errors.push(error.message));

async function check(name: string, run: () => Promise<void>) {
  try {
    await run();
    results.push({ name, passed: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    results.push({ name, passed: false, error: message });
    console.error(`FAIL ${name}: ${message.split('\n')[0]}`);
  }
}

async function loadImages(page: Page) {
  // Only rendered images: duplicate marquee sets are hidden under reduced motion.
  for (const image of await page.locator('img:visible').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty('complete', true);
    await expect(image).not.toHaveJSProperty('naturalWidth', 0);
  }
}

async function hydrated(page: Page) {
  for (const island of await page.locator('astro-island[ssr]').all()) {
    await island.evaluate(el => new Promise<void>(done => {
      if (!el.hasAttribute('ssr')) return done();
      el.addEventListener('astro:hydrate', () => done(), { once: true });
    }));
  }
  await page.evaluate(() => document.fonts.ready);
}

try {
  for (const width of [1440, 980, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await hydrated(page);

    await check(`${width}: text-only About section and accessible chapter count`, async () => {
      await expect(page.locator('#about img')).toHaveCount(0);
      await expect(page.locator('#about-title')).toContainText('real problems for nonprofits');
      const tree = await page.getByRole('region', { name: 'Our club in numbers' }).ariaSnapshot();
      for (const text of ['60+', '100+', 'Volunteer hours', 'Chapters']) expect(tree).toContain(text);
      await expect(page.locator('.stats p').filter({ hasText: 'Chapters' }).locator('strong')).toHaveText('3');
    });
    await check(`${width}: reduced motion keeps CAD controls and skips videos`, async () => {
      const cad = page.getByRole('region', { name: 'Student CAD models' });
      await expect(cad.getByRole('button')).toHaveCount(3);
      await expect(cad.locator('video')).toHaveCount(0);
      await cad.getByRole('button', { name: 'Reading easel' }).click();
      await expect(cad.getByRole('heading')).toHaveText('Reading easel');
      await cad.getByRole('button', { name: 'Talking number button' }).click();
    });
    await check(`${width}: the round Makers Making Change mark stays in the caption's top right corner`, async () => {
      const caption = page.locator('.cad-caption');
      const mark = caption.getByRole('img', { name: 'For Makers Making Change' });
      await expect(mark).toHaveAttribute('src', '/images/mmc-gear.svg');
      const card = await caption.boundingBox();
      const logo = await mark.boundingBox();
      if (!card || !logo) throw new Error('Missing CAD caption or partner logo');
      expect(logo.width).toBe(logo.height);
      for (const inset of [logo.y - card.y, card.x + card.width - logo.x - logo.width]) {
        expect(inset).toBeGreaterThan(0);
        expect(inset).toBeLessThan(logo.width);
      }
    });
    await check(`${width}: school logos link to their campuses and show color on hover`, async () => {
      const schools = page.getByRole('list', { name: 'Member schools' });
      const marks = schools.getByRole('img');
      await expect(marks).toHaveCount(3);
      const campuses = [
        ['Round Rock High School', 'https://rrhs.roundrockisd.org/'],
        ['Westlake High School', 'https://whs.eanesisd.net/'],
        ['Liberal Arts and Science Academy', 'https://lasa.austinschools.org/'],
      ];
      for (const [name, url] of campuses) {
        const link = schools.getByRole('link', { name });
        await expect(link).toHaveAttribute('href', url);
        await link.hover();
        await expect(link.getByRole('img')).toHaveCSS('opacity', '1');
        await expect(schools.locator('a:not(:hover) img')).toHaveCount(2);
      }
      await page.mouse.move(0, 0);
      for (const mark of await marks.all()) await expect(mark).toHaveCSS('opacity', '0');
      await expect(marks.nth(1)).toHaveAccessibleName('Westlake High School');
      const heights = await marks.evaluateAll(els => els.map(el => el.getBoundingClientRect().height));
      expect(heights[1]).toBeGreaterThan(Math.max(heights[0], heights[2]));
    });
    await check(`${width}: partner logos announced once each`, async () => {
      const band = page.getByRole('region', { name: 'Organizations we’re working with' });
      await expect(band.getByRole('img')).toHaveCount(7);
      await expect(band.getByRole('img', { name: 'Follow The Beep Foundation' })).toBeVisible();
      const links = band.getByRole('link');
      await expect(links).toHaveCount(7);
      expect(await links.evaluateAll(as => as.every(a => a.getAttribute('target') === '_blank'))).toBe(true);
      await expect(band.getByRole('link', { name: 'Bayou City Waterkeeper' })).toHaveAttribute('href', 'https://bayoucitywaterkeeper.org/');
      // The duplicate set exists only for the loop; keyboard users must not tab through it.
      await expect(band.locator('.partner-set[aria-hidden] a:not([tabindex="-1"])')).toHaveCount(0);
    });
    await check(`${width}: no monospace text anywhere`, async () => {
      const mono = await page.locator('body *').evaluateAll(els => els.filter(el => /mono|courier|menlo|consolas/i.test(getComputedStyle(el).fontFamily)).length);
      expect(mono).toBe(0);
    });
    await check(`${width}: selected work rows`, async () => {
      const rows = page.locator('#projects .work-row');
      await expect(rows).toHaveCount(3);
      await expect(rows.getByRole('heading', { level: 3 })).toHaveText(['MakeWater coding kit', 'Texas community lens', 'Accessible Giant Connect Four']);
      const columns = await rows.first().evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(width <= 860 ? 1 : 2);
      const note = page.locator('#connect-four .image-note');
      await expect(note).toContainText('Representative image');
      await expect(note.getByRole('link', { name: 'elliemcc11' })).toHaveAttribute('href', /flickr\.com/);
      await expect(note.getByRole('link', { name: 'CC BY-SA 2.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/2.0/');
    });
    await check(`${width}: footer landmark and links`, async () => {
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      await expect(page.getByRole('navigation', { name: 'Footer' }).getByRole('link')).toHaveText(['Blog', 'About', 'Email us']);
      await expect(page.locator('.copyright')).toContainText('En4AC');
    });
    await check(`${width}: all team photos are manually scrollable with reduced motion`, async () => {
      const photos = page.locator('#get-involved').getByRole('region', { name: 'Club photos' });
      await expect(photos.getByRole('img')).toHaveCount(4);
      await expect(photos.locator('.team-set:visible')).toHaveCount(1);
      await expect(photos.locator('.team-track')).toHaveCSS('animation-name', 'none');
      await photos.scrollIntoViewIfNeeded();
      await photos.evaluate(el => el.scrollTo({ left: el.scrollWidth }));
      await expect(photos.getByRole('img').last()).toBeInViewport();
    });
    await check(`${width}: image delivery and geometry`, async () => {
      await loadImages(page);
      for (const image of await page.locator('#makewater img, .team-marquee img').all()) {
        expect(await image.getAttribute('srcset')).toContain('.webp');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const clipped = await page.locator('h1, h2, h3, .header, .cad-caption, .cad-controls').evaluateAll(els => els.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
      expect(clipped).toEqual([]);
    });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('.team-marquee').evaluate(el => el.scrollTo({ left: 0 }));
    await page.screenshot({ path: `${artifacts}/home-${width}.png`, fullPage: true });

    if (width <= 860) {
      await check(`${width}: mobile menu keyboard order, Escape and outside dismissal`, async () => {
        const toggle = page.getByRole('button', { name: 'Toggle navigation' });
        const nav = page.getByRole('navigation', { name: 'Main navigation' });
        await expect(nav).toBeHidden();
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(nav).toBeVisible();
        await expect(toggle).toHaveAttribute('aria-controls', await nav.getAttribute('id') ?? 'missing');
        await page.screenshot({ path: `${artifacts}/menu-${width}.png` });
        await page.keyboard.press('Escape');
        await expect(nav).toBeHidden();
        await expect(toggle).toBeFocused();
        await toggle.click();
        await page.locator('.hero-sub').click();
        await expect(nav).toBeHidden();
        const size = await toggle.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(44);
        expect(size?.height).toBeGreaterThanOrEqual(44);
      });
    } else {
      await check(`${width}: desktop navigation links`, async () => {
        const nav = page.getByRole('navigation', { name: 'Main navigation' });
        await expect(nav.getByRole('link')).toHaveText(['Projects', 'Blog', 'About', 'For nonprofits']);
        await expect(page.getByRole('button', { name: 'Toggle navigation' })).toBeHidden();
      });
    }

    await page.goto('/blog');
    await check(`${width}: blog footer and empty-state destination`, async () => {
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (await page.locator('.blog-empty').count()) {
        await expect(page.locator('.blog-empty a')).toHaveAttribute('href', '/#projects');
        await page.locator('.blog-empty a').click();
        await expect(page).toHaveURL(/\/#projects$/);
      }
    });
  }

  await check('big screens scale the layout without filling past the window', async () => {
    const big = await browser.newContext({ baseURL, viewport: { width: 2560, height: 1300 } });
    try {
      const wide = await big.newPage();
      await wide.goto('/');
      const root = await wide.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
      expect(root).toBeGreaterThan(17);
      expect(root).toBeLessThan(22);
      const heroBottom = await wide.locator('.hero').evaluate(el => el.getBoundingClientRect().bottom);
      expect(heroBottom).toBeLessThanOrEqual(1300);
      expect(await wide.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await wide.screenshot({ path: `${artifacts}/home-2560.png` });
    } finally { await big.close(); }
  });
  await check('statistics and schools render without JavaScript', async () => {
    const noJS = await browser.newContext({ javaScriptEnabled: false, baseURL });
    try {
      const plain = await noJS.newPage();
      await plain.goto('/');
      await expect(plain.locator('.stats strong')).toHaveText(['60+', '100+', '3']);
      await expect(plain.getByRole('list', { name: 'Member schools' }).getByRole('img')).toHaveCount(3);
      await plain.screenshot({ path: `${artifacts}/no-javascript.png`, fullPage: true });
    } finally { await noJS.close(); }
  });
  await check('carousel holds each assembly, waits longer on the last, loops, and stops on manual selection', async () => {
    const live = await browser.newPage({ baseURL, viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' });
    try {
      await live.clock.install();
      await live.goto('/');
      const cad = live.getByRole('region', { name: 'Student CAD models' });
      const clip = cad.locator('video');
      const selected = cad.locator('button[aria-pressed=true]');
      for (const [id, name] of [['button', 'Talking number button'], ['easel', 'Reading easel'], ['beacon', 'Hoop beacon']]) {
        await expect(selected).toHaveAccessibleName(name);
        await expect(clip).toHaveAttribute('src', `/images/cad/${id}.mp4`);
        await expect(clip).toHaveJSProperty('paused', false);
        await expect(clip).toHaveJSProperty('playbackRate', 0.85);
        await expect(cad.getByRole('button')).toHaveCount(3);
        await expect(cad.getByRole('img', { name: 'Makers Making Change' })).toBeVisible();
        await expect(clip).toHaveJSProperty('ended', true);
        // Keep the actual last frame visible throughout the caption hold.
        await live.clock.fastForward(id === 'beacon' ? 8500 : 5500);
        await expect(selected).toHaveAccessibleName(name);
        await expect(cad.locator('.cad-stage svg')).toHaveCSS('opacity', '1');
        await expect(clip).toHaveCSS('opacity', '1');
        await expect(cad.locator('.cad-model[aria-hidden=false] video')).toHaveJSProperty('ended', true);
        await cad.screenshot({ path: `${artifacts}/cad-${id}.png` });
        await live.clock.fastForward(1600);
      }
      await expect(selected).toHaveAccessibleName('Talking number button');
      await expect(clip).toHaveJSProperty('paused', false);
      await expect(cad.getByRole('button')).toHaveCount(3);
      await cad.getByRole('button', { name: 'Reading easel' }).click();
      await live.clock.fastForward(30000);
      await expect(selected).toHaveAccessibleName('Reading easel');
      await expect(clip).toHaveCount(0);
      for (const width of [320, 390, 861, 1440]) {
        await live.setViewportSize({ width, height: 1000 });
        await expect(selected).toBeInViewport({ ratio: 1 });
        await cad.screenshot({ path: `${artifacts}/cad-easel-${width}.png` });
      }
      await live.keyboard.press('ArrowRight');
      await expect(selected).toHaveAccessibleName('Hoop beacon');
    } finally { await live.close(); }
  });
  await check('partner marquee scrolls and loops without a seam', async () => {
    const moving = await browser.newContext({ baseURL, reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 } });
    try {
      const live = await moving.newPage();
      await live.goto('/');
      const track = live.locator('.partner-track');
      await expect(track).toHaveCSS('animation-name', 'marquee-scroll');
      for (const width of [390, 1440, 2000, 2560]) {
        await live.setViewportSize({ width, height: 1080 });
        await live.locator('.partner-marquee').hover();
        await expect(track).toHaveCSS('animation-play-state', 'paused');
        // At the last frame, the duplicate row alone has to fill the band.
        const metrics = await track.evaluate(el => {
          const animation = el.getAnimations()[0];
          animation.currentTime = Number(animation.effect!.getTiming().duration) - 1;
          const [first, copy] = Array.from(el.children, set => set.getBoundingClientRect());
          const [a, b] = el.querySelectorAll('img');
          const last = el.querySelector('ul:last-child li:last-child img')!.getBoundingClientRect();
          return {
            rowWidth: first.width, copyWidth: copy.width, rightEdge: copy.right,
            gap: b.getBoundingClientRect().left - a.getBoundingClientRect().right,
            endSpace: copy.right - last.right,
          };
        });
        expect(Math.abs(metrics.rowWidth - metrics.copyWidth)).toBeLessThan(1);
        expect(metrics.rightEdge).toBeGreaterThanOrEqual(width - 1);
        expect(Math.abs(metrics.endSpace * 2 - metrics.gap)).toBeLessThan(1);
        expect(await live.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await live.locator('.partner-band').screenshot({ path: `${artifacts}/partners-end-${width}.png` });
        await live.mouse.move(0, 0);
      }
      await expect(track).toHaveCSS('animation-play-state', 'running');
      // Keyboard focus on a logo pauses the scroll so the focused link stays put.
      await live.locator('.partner-band a').first().focus();
      await expect(track).toHaveCSS('animation-play-state', 'paused');
      await live.locator('.partner-band').screenshot({ path: `${artifacts}/partners-moving.png` });
    } finally { await moving.close(); }
  });
  await check('team photos scroll right and wrap without a gap', async () => {
    const live = await browser.newPage({ baseURL, reducedMotion: 'no-preference' });
    try {
      await live.goto('/#get-involved');
      const photos = live.getByRole('region', { name: 'Club photos' });
      const track = photos.locator('.team-track');
      await expect(photos.getByRole('img')).toHaveCount(4);
      await expect(live.locator('.partner-track')).toHaveCSS('animation-direction', 'normal');
      await expect(track).toHaveCSS('animation-direction', 'reverse');
      for (const width of [390, 861, 1440, 5120]) {
        await live.setViewportSize({ width, height: 900 });
        await photos.hover();
        await expect(track).toHaveCSS('animation-play-state', 'paused');
        const metrics = await track.evaluate(el => {
          const animation = el.getAnimations()[0];
          const duration = Number(animation.effect!.getTiming().duration);
          const [first, copy] = el.children;
          animation.currentTime = 0;
          const start = copy.getBoundingClientRect();
          animation.currentTime = duration - 1;
          const end = first.getBoundingClientRect();
          animation.currentTime = duration / 8;
          const [a, b] = first.children;
          return {
            panel: el.parentElement!.clientWidth,
            travel: copy.getBoundingClientRect().left - start.left,
            width: start.width,
            wrap: Math.abs(start.left - end.left),
            gap: b.getBoundingClientRect().left - a.getBoundingClientRect().right,
            join: copy.children[0].getBoundingClientRect().left - first.lastElementChild!.getBoundingClientRect().right,
          };
        });
        expect(metrics.travel).toBeGreaterThan(0);
        expect(metrics.width).toBeGreaterThanOrEqual(metrics.panel - 1);
        expect(metrics.wrap).toBeLessThan(1);
        expect(metrics.join).toBeCloseTo(metrics.gap, 1);
        await expect(photos.locator('.team-set').first().locator('img').last()).not.toHaveJSProperty('naturalWidth', 0);
        await live.locator('.closing').screenshot({ path: `${artifacts}/team-loop-${width}.png` });
        await live.mouse.move(0, 0);
      }
      await expect(track).toHaveCSS('animation-play-state', 'running');
      await live.getByRole('button', { name: 'Join En4AC' }).focus();
      await live.keyboard.press('Tab');
      await expect(photos).toBeFocused();
      await expect(track).toHaveCSS('animation-play-state', 'paused');
    } finally { await live.close(); }
  });
  await check('both join controls support Escape, outside dismissal and repeat opening', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await hydrated(page);
    for (const label of ['Join the club', 'Join En4AC']) {
      const trigger = page.getByRole('button', { name: label, exact: true });
      await trigger.click();
      const options = page.getByRole('group', { name: label, exact: true });
      await expect(options.getByRole('link', { name: 'Join our Discord' })).toBeFocused();
      await expect(options.getByRole('link', { name: 'Complete your registration' })).toHaveAttribute('href', /forms\.gle/);
      await page.keyboard.press('Escape');
      await expect(options).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await trigger.click();
      await page.locator('.hero-sub').click();
      await expect(options).toHaveCount(0);
    }
  });
  await check('the photo credits page is no longer served', async () => {
    expect((await page.request.get('/credits')).status()).toBe(404);
  });
  await check('no browser runtime errors', async () => { expect(errors).toEqual([]); });
} finally {
  await context.tracing.stop({ path: `${artifacts}/trace.zip` });
  await writeFile(`${artifacts}/results.json`, JSON.stringify({ baseURL, results, errors }, null, 2));
  await browser.close();
}
console.log(`Artifacts: ${artifacts}`);
if (results.some(result => !result.passed)) process.exitCode = 1;
