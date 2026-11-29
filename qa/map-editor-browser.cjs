const { chromium } = require('./browser/node_modules/playwright-core');
const fs = require('fs');
const assert = require('assert');

const base = process.env.TRIPIN_QA_BASE_URL || 'http://127.0.0.1:8020';
const trip = JSON.parse(fs.readFileSync('contracts/fixtures/valid/itinerary-snapshot.json', 'utf8'));

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.TRIPIN_QA_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  let blockedTiles = 0;
  page.on('pageerror', (error) => errors.push(String(error)));
  const report = { base, viewport: '390x844', steps: [], pageErrors: errors };
  async function step(name, fn) {
    try { await fn(); report.steps.push({ name, status: 'passed' }); }
    catch (error) { report.steps.push({ name, status: 'failed', error: error.message }); throw error; }
  }
  try {
    await page.addInitScript((value) => {
      localStorage.setItem('tripin_guest_itineraries_v1', JSON.stringify({ version: 1, trips: [value] }));
    }, trip);
    await page.route(/https:\/\/[a-z]\.tile\.openstreetmap\.org\//, (route) => {
      blockedTiles += 1;
      return route.abort();
    });
    await step('saved result renders stop marker and an ordered route link', async () => {
      await page.goto(`${base}/itinerary/${trip.id}`);
      await page.locator('.leaflet-marker-icon').first().waitFor();
      assert.strictEqual(await page.locator('.leaflet-marker-icon').count(), trip.days[0].stops.length);
      const href = await page.getByRole('link', { name: /Buka rute Hari 1 di Google Maps/ }).getAttribute('href');
      const url = new URL(href);
      assert.strictEqual(url.searchParams.get('travelmode'), 'driving');
      assert(url.searchParams.get('origin'));
      assert(url.searchParams.get('destination'));
      report.routeUrl = href;
    });
    await step('tile outage stays visible without crashing the itinerary', async () => {
      await page.waitForFunction(() => document.querySelectorAll('.leaflet-tile').length > 0);
      assert(blockedTiles > 0, 'Tile outage was not injected');
      await page.getByText('Peta dasar belum dapat dimuat. Jadwal dan koordinat tetap tersedia.').waitFor();
      assert(await page.getByText('Jadwal Hari 1').count() > 0);
    });
    await step('result to editor and back keeps map lifecycle clean', async () => {
      await page.getByRole('link', { name: 'Ubah jadwal' }).click();
      await page.waitForURL(/\/edit$/);
      await page.goBack();
      await page.locator('.leaflet-marker-icon').first().waitFor();
      assert.strictEqual(await page.locator('.leaflet-marker-icon').count(), trip.days[0].stops.length);
      assert.deepStrictEqual(errors, []);
    });
  } catch (error) {
    report.error = error.message;
  } finally {
    fs.writeFileSync('qa/release/map-editor-browser.json', JSON.stringify(report, null, 2));
    await browser.close();
  }
  console.log(JSON.stringify(report));
  if (report.error || report.pageErrors.length) process.exitCode = 1;
})().catch((error) => { console.error(error); process.exitCode = 1; });
