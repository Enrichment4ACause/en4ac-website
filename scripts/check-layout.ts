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
  for (const image of await page.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty('complete', true);
    await expect(image).not.toHaveJSProperty('naturalWidth', 0);
  }
}

try {
  for (const width of [1440, 980, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.locator('astro-island').first().evaluate(async island => {
      if (!island.hasAttribute('ssr')) return;
      await new Promise<void>(done => island.addEventListener('astro:hydrate', () => done(), { once: true }));
    });
    await page.evaluate(() => document.fonts.ready);

    await check(`${width}: statistics readable by assistive technology`, async () => {
      const tree = await page.getByRole('region', { name: 'Our club in numbers' }).ariaSnapshot();
      expect(tree).toContain('60+');
      expect(tree).toContain('100+');
      expect(tree).toContain('volunteer hours');
      expect(tree).toContain('schools');
    });
    await check(`${width}: footer landmark and readable text`, async () => {
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      await expect(page.locator('.project-info p').first()).toHaveCSS('font-size', '16px');
      await expect(page.locator('.copyright')).toHaveCSS('opacity', '1');
      await expect(page.getByRole('link', { name: 'Photo credits' })).toBeVisible();
    });
    await check(`${width}: image delivery and section geometry`, async () => {
      await loadImages(page);
      for (const image of await page.locator('.workshop-collage img, .mmc-photo img').all()) {
        expect(await image.getAttribute('srcset')).toContain('.webp');
      }
      await expect(page.locator('.mmc-photo-connect img')).toHaveCSS('object-fit', 'contain');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const columns = await page.locator('.project-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(width <= 760 ? 1 : 3);
      const clipped = await page.locator('h1, h2, h3, .project-info p, .club-stat, .header').evaluateAll(elements => elements.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
      expect(clipped).toEqual([]);
    });
    if (width > 760) await check(`${width}: project images align across the row`, async () => {
      const tops = await page.locator('.project-visual').evaluateAll(elements => elements.map(el => el.getBoundingClientRect().top));
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
    });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: `${artifacts}/home-${width}.png`, fullPage: true });

    await check(`${width}: named dialog preserves padding clicks and restores focus`, async () => {
      const card = page.locator('.project-card').first();
      await card.click();
      const dialog = page.locator('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleName('Low Profile Switch');
      await dialog.click({ position: { x: 15, y: 60 } });
      await expect(dialog).toBeVisible();
      const size = await dialog.getByRole('button', { name: 'Close project details' }).boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(44);
      expect(size?.height).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: `${artifacts}/dialog-${width}.png` });
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(card).toBeFocused();
      await card.click();
      await page.mouse.click(2, 2);
      await expect(dialog).toHaveCount(0);
      await expect(card).toBeFocused();
    });
    // Reset after a failed dialog assertion so later checks remain independent.
    await page.keyboard.press('Escape');

    if (width <= 980) {
      await check(`${width}: mobile keyboard order, Escape and outside dismissal`, async () => {
        const toggle = page.getByRole('button', { name: 'Toggle navigation' });
        const nav = page.getByRole('navigation', { name: 'Main navigation' });
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(nav).toBeVisible();
        await expect(toggle).toHaveAttribute('aria-controls', await nav.getAttribute('id') ?? 'missing');
        await page.keyboard.press('Tab');
        await expect(nav.getByRole('link', { name: 'Our purpose' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(nav).toBeHidden();
        await expect(toggle).toBeFocused();
        await toggle.click();
        await page.locator('.hero-copy > p').click();
        await expect(nav).toBeHidden();
        const size = await toggle.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(44);
        expect(size?.height).toBeGreaterThanOrEqual(44);
      });
    }
    await page.goto('/blog');
    await check(`${width}: blog footer and empty-state destination`, async () => {
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      if (await page.locator('.blog-empty').count()) {
        await expect(page.locator('.blog-empty a')).toHaveAttribute('href', '/#projects');
        await page.locator('.blog-empty a').click();
        await expect(page).toHaveURL(/\/#projects$/);
      }
    });
  }

  await check('statistics render truthful values without JavaScript', async () => {
    const noJS = await browser.newContext({ javaScriptEnabled: false, baseURL });
    try {
      const plain = await noJS.newPage();
      await plain.goto('/');
      await expect(plain.locator('.club-stat strong')).toHaveText(['60+', '100+', '3']);
      await plain.screenshot({ path: `${artifacts}/no-javascript.png`, fullPage: true });
    } finally { await noJS.close(); }
  });
  await check('both join controls support Escape, outside dismissal and repeat opening', async () => {
    await page.goto('/');
    for (const label of ['Join the club', 'Join En4AC']) {
      const trigger = page.getByRole('button', { name: label, exact: true });
      await trigger.click();
      const options = page.getByRole('group', { name: label, exact: true });
      await expect(options.getByRole('link', { name: 'Join our Discord' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(options).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await trigger.click();
      await page.locator('.hero-copy > p').click();
      await expect(options).toHaveCount(0);
      await trigger.click();
      await page.keyboard.press('Escape');
    }
  });
  await check('credits include both borrowed photo sources', async () => {
    await page.goto('/credits');
    await expect(page.getByRole('heading', { name: 'Photo credits' })).toBeVisible();
    await expect(page.getByRole('link', { name: /original photograph/ })).toHaveCount(4);
    await expect(page.locator('.nav a[href="/blog"]')).not.toHaveAttribute('aria-current', 'page');
  });
  await check('no browser runtime errors', async () => { expect(errors).toEqual([]); });
} finally {
  await context.tracing.stop({ path: `${artifacts}/trace.zip` });
  await writeFile(`${artifacts}/results.json`, JSON.stringify({ baseURL, results, errors }, null, 2));
  await browser.close();
}
console.log(`Artifacts: ${artifacts}`);
if (results.some(result => !result.passed)) process.exitCode = 1;
