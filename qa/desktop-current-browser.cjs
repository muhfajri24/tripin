const { chromium } = require('./browser/node_modules/playwright-core');
const assert = require('assert');
const fs = require('fs');

const base = process.env.TRIPIN_QA_BASE_URL || 'http://127.0.0.1:8020';
const output = 'qa/release/desktop-current-browser.json';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.TRIPIN_QA_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const report = { base, viewport: '1440x960', steps: [], pageErrors: [] };
  page.on('pageerror', (error) => report.pageErrors.push(String(error)));
  async function step(name, fn) {
    try { await fn(); report.steps.push({ name, status: 'passed' }); }
    catch (error) { report.steps.push({ name, status: 'failed', error: error.message }); throw error; }
  }
  try {
    let original;
    await step('dashboard brief sends canonical plan', async () => {
      await page.goto(base);
      await page.getByLabel('Mau liburan ke mana?').fill(
        'Saya mau ke Semarang 1 hari bersama pasangan, kuliner dan budaya, budget Rp800.000 total'
      );
      const plan = page.waitForResponse((response) => response.url().endsWith('/itineraries/plan') && response.request().method() === 'POST');
      await page.getByRole('button', { name: 'Susun Perjalanan' }).first().click();
      const response = await plan;
      assert.strictEqual(response.status(), 200);
      original = (await response.json()).itinerary;
      assert(original?.days?.[0]?.stops?.length > 0);
      assert.strictEqual(original.request.destinationName, 'Semarang');
      await page.getByText('Jadwal Hari 1').waitFor();
    });
    await step('save and reload retain the exact itinerary', async () => {
      await page.getByRole('button', { name: 'Simpan itinerary' }).click();
      await page.getByText('Tersimpan di My Itineraries').waitFor();
      await page.getByRole('link', { name: 'Buka', exact: true }).click();
      await page.getByText('My Itineraries').first().waitFor();
      await page.getByRole('link', { name: 'Buka Rencana' }).first().click();
      await page.reload();
      await page.getByText('Jadwal Hari 1').waitFor();
      assert(page.url().includes(`/itinerary/${original.id}`), `Expected ${original.id} in ${page.url()}`);
    });
    await step('editor closure calls backend and saves revision', async () => {
      await page.getByRole('link', { name: 'Ubah jadwal' }).click();
      await page.getByRole('heading', { name: 'Edit & reschedule' }).waitFor();
      await page.getByLabel('Tempat ditutup').selectOption(original.days[0].stops[0].placeId);
      await page.getByLabel('Tanggal penutupan').fill(original.days[0].date);
      const replan = page.waitForResponse((response) => response.url().endsWith('/itineraries/replan') && response.request().method() === 'POST');
      await page.getByRole('button', { name: 'Terapkan penutupan' }).click();
      const answer = await (await replan).json();
      assert(answer.revised, JSON.stringify(answer.violations || answer));
      assert(answer.revised.revision > original.revision);
      await page.getByRole('button', { name: 'Simpan revisi saat ini' }).click();
      await page.reload();
      await page.getByRole('heading', { name: 'Edit & reschedule' }).waitFor();
      assert((await page.locator('header p').first().textContent()).includes(`Revisi ${answer.revised.revision}`));
    });
    await step('delay returns a backend revision or explicit conflict', async () => {
      const replan = page.waitForResponse((response) => response.url().endsWith('/itineraries/replan') && response.request().method() === 'POST');
      await page.getByRole('button', { name: 'Simulasi terlambat 2 jam' }).click();
      const response = await replan;
      assert.strictEqual(response.status(), 200);
      const answer = await response.json();
      assert(answer.revised || answer.violations?.length > 0);
    });
  } catch (error) {
    report.error = error.message;
  } finally {
    fs.writeFileSync(output, JSON.stringify(report, null, 2));
    await browser.close();
  }
  console.log(JSON.stringify(report));
  if (report.error || report.pageErrors.length) process.exitCode = 1;
})().catch((error) => { console.error(error); process.exitCode = 1; });
