// Browser smoke test: the homepage loads cleanly and the header reaches the blog, projects and nonprofit section.
import { chromium, type Page } from '@playwright/test';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors: string[] = [];
const baseUrl = process.env.BASE_URL ?? 'http://localhost:4321';
page.on('pageerror', error => errors.push(error.message));

// Below 861px the header links live in the toggle menu.
async function openNav(page: Page, width: number) {
  if (width <= 860) await page.getByRole('button', { name: 'Toggle navigation' }).click();
}

for (const width of [1440, 980, 390]) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('h1').count(), 1);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Site overflows at ${width}px`);
  // Moving images never settle, so decode them without trying to scroll to them.
  for (const image of await page.locator('img:visible').all()) {
    if (!(await image.evaluate(el => el.closest('.partner-track, .team-track') !== null))) await image.scrollIntoViewIfNeeded();
    await image.evaluate(image => image instanceof HTMLImageElement ? image.decode() : Promise.resolve());
  }
  assert(await page.locator('img:visible').evaluateAll(images => images.every(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)));

  await openNav(page, width);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Blog' }).click();
  await page.waitForURL(/\/blog$/);
  assert.equal(await page.locator('h1').innerText(), 'Blog');
  const postLinks = page.locator('.blog-grid a');
  const postCount = await postLinks.count();
  if (postCount === 0) {
    assert.equal(await page.locator('.blog-empty p').innerText(), 'No posts yet.');
  } else {
    const title = await postLinks.first().locator('h2').innerText();
    await postLinks.first().click();
    await page.waitForURL(/\/blog\/.+/);
    assert.equal(await page.locator('h1').innerText(), title);
    assert((await page.locator('.blog-body').innerText()).length > 0);
    await page.getByRole('link', { name: 'All posts' }).click();
    await page.waitForURL(/\/blog$/);
    assert.equal(await page.locator('.blog-grid a').count(), postCount);
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Blog overflows at ${width}px`);

  await openNav(page, width);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Projects', exact: true }).click();
  await page.waitForURL(/\/projects$/);
  assert.equal(await page.locator('h1').innerText(), 'Projects');
  const projectLinks = page.locator('.blog-grid a');
  assert(await projectLinks.count() > 0, 'No project pages were built from GitHub');
  const projectTitle = await projectLinks.first().locator('h2').innerText();
  await projectLinks.first().click();
  await page.waitForURL(/\/projects\/.+/);
  assert.equal(await page.locator('h1').innerText(), projectTitle);
  assert.match(await page.getByRole('link', { name: 'View this project on GitHub' }).getAttribute('href') ?? '', /^https:\/\/github\.com\/Enrichment4ACause\//);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Project page overflows at ${width}px`);
  await page.getByRole('link', { name: 'All projects' }).click();
  await page.waitForURL(/\/projects$/);

  await openNav(page, width);
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'For nonprofits' }).click();
  await page.waitForURL(/\/#get-involved$/);
  assert(await page.locator('#get-involved').isVisible());
  console.log(`PASS home, blog and projects at ${width}px`);
}

assert.deepEqual(errors, []);
await browser.close();
