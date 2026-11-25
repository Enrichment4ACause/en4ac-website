import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({headless:true});
const page=await browser.newPage();
const errors: string[]=[];
const baseUrl=process.env.BASE_URL ?? 'http://localhost:4321';
page.on('pageerror',error=>errors.push(error.message));

for(const width of [1440,980,390]){
  await page.setViewportSize({width,height:900});
  await page.goto(baseUrl,{waitUntil:'networkidle'});
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('h1').count(),1);
  assert.equal(await page.locator('.theme-one').count(),1);
  assert.equal(await page.locator('.switcher').count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Site overflows at ${width}px`);
  for(const image of await page.locator('img').all()){
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(image=>image instanceof HTMLImageElement?image.decode():Promise.resolve());
  }
  assert(await page.locator('img').evaluateAll(images=>images.every(image=>image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0)));

  await page.locator('.project-card').first().click();
  assert(await page.locator('dialog').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog').count(),0);

  if(width<=980){
    await page.getByRole('button',{name:'Toggle navigation'}).click();
    assert(await page.getByRole('navigation',{name:'Main navigation'}).isVisible());
  }
  await page.getByRole('link',{name:'Blog'}).click();
  await page.waitForURL(/\/blog$/);
  assert.equal(await page.locator('h1').innerText(),'Blog');
  const postLinks=page.locator('.blog-grid a');
  const postCount=await postLinks.count();
  if(postCount===0){
    assert.equal(await page.locator('.blog-empty p').innerText(),'No posts yet.');
  }else{
    const title=await postLinks.first().locator('h2').innerText();
    await postLinks.first().click();
    await page.waitForURL(/\/blog\/.+/);
    assert.equal(await page.locator('h1').innerText(),title);
    assert((await page.locator('.blog-body').innerText()).length>0);
    assert(await page.locator('.blog-body li').count()>0||await page.locator('.blog-body p').count()>0);
    await page.getByRole('link',{name:'All posts'}).click();
    await page.waitForURL(/\/blog$/);
    assert.equal(await page.locator('.blog-grid a').count(),postCount);
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Blog overflows at ${width}px`);
  if(width<=980) await page.getByRole('button',{name:'Toggle navigation'}).click();
  await page.getByRole('link',{name:'Projects',exact:true}).click();
  await page.waitForURL(/\/projects$/);
  assert.equal(await page.locator('h1').innerText(),'Projects');
  const projectLinks=page.locator('.blog-grid a');
  assert(await projectLinks.count()>0,'No project pages were built from GitHub');
  const projectTitle=await projectLinks.first().locator('h2').innerText();
  await projectLinks.first().click();
  await page.waitForURL(/\/projects\/.+/);
  assert.equal(await page.locator('h1').innerText(),projectTitle);
  assert.match(await page.getByRole('link',{name:'View this project on GitHub'}).getAttribute('href')??'',/^https:\/\/github\.com\/Enrichment4ACause\//);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Project page overflows at ${width}px`);
  await page.getByRole('link',{name:'All projects'}).click();
  await page.waitForURL(/\/projects$/);
  if(width<=980) await page.getByRole('button',{name:'Toggle navigation'}).click();
  await page.getByRole('link',{name:'Our purpose'}).click();
  await page.waitForURL(/\/#about$/);
  assert(await page.locator('#about').isVisible());
  console.log(`PASS / and /blog at ${width}px`);
}

assert.deepEqual(errors,[]);
await browser.close();
