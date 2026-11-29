const { chromium } = require('./browser/node_modules/playwright-core');
const fs = require('fs');
const assert = require('assert');

const base = process.env.TRIPIN_QA_BASE_URL || 'http://127.0.0.1:8015';
const area = process.env.TRIPIN_QA_AREA || 'Surabaya';
const output = 'qa/release/national-browser.json';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.TRIPIN_QA_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const report = { base, area, viewport: '390x844', steps: [], pageErrors: [] };
  page.on('pageerror', (error) => report.pageErrors.push(String(error)));
  page.on('response', (res) => {
    if (res.url().includes('/lodgings?')) {
      (report.hotelResponses ||= []).push({ status: res.status(), url: res.url() });
    }
  });
  async function step(name, action) {
    try {
      await action();
      report.steps.push({ name, status: 'passed' });
    } catch (error) {
      report.steps.push({ name, status: 'failed', error: error.message });
      throw error;
    }
  }
  try {
    await step('open planner', async () => {
      await page.goto(`${base}/create`);
      await page.getByRole('heading', { name: 'Mau liburan ke mana?' }).waitFor();
    });
    await step(`resolve ${area} and choose hotel`, async () => {
      await page.getByLabel('Kota atau daerah tujuan di Indonesia').fill(area);
      await page.getByRole('button', { name: 'Lanjut pilih kategori' }).click();
      await page.getByRole('button', { name: /Budaya & Sejarah/ }).click();
      await page.getByRole('button', { name: /Kuliner/ }).click();
      await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
      await page.getByRole('button', { name: /Pasangan/ }).click();
      await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
      await page.getByLabel('Biaya yang ingin dikeluarkan (Rp)').fill('2000000');
      await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
      await page.getByRole('button', { name: 'Tambah durasi' }).click();
      if (area === 'Surabaya') {
        await page.getByRole('searchbox', { name: 'Cari nama hotel' }).fill('hotel surabaya jaya');
        await page.getByText(/Nama itu belum cocok/).waitFor();
      }
      if (area === 'Banten') {
        await page.getByRole('searchbox', { name: 'Cari nama hotel' }).fill('the royal krakatau hotel');
        await page.getByRole('button', { name: 'Royal Krakatau Hotel' }).waitFor({ timeout: 12000 });
      }
      const hotel = area === 'Banten'
        ? page.getByRole('button', { name: 'Royal Krakatau Hotel' })
        : page.locator('[aria-label="Pilihan hotel"] button').first();
      await hotel.click();
      await page.getByText(/Hotel dipilih:/).waitFor();
      if (area === 'Banten') await page.getByText(/Rute difokuskan di sekitar hotel/).waitFor();
      await page.getByText('Lengkapi perkiraan harga lainnya').click();
      await page.getByLabel('Kamar per malam (Rp)').fill('200000');
      assert.strictEqual(await page.getByRole('button', { name: 'Susun sekarang' }).isEnabled(), true);
    });
    await step('mobile touch swipe scrolls the review page', async () => {
      const scrollContainer = page.locator('main').first();
      await scrollContainer.evaluate((element) => { element.scrollTop = 0; });
      const client = await page.context().newCDPSession(page);
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 220, y: 700 }] });
      for (let y = 650; y >= 250; y -= 50) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 220, y }] });
        await page.waitForTimeout(16);
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(250);
      assert(await scrollContainer.evaluate((element) => element.scrollTop > 80));
    });
    let trip;
    await step('plan with national ID and hotel anchor', async () => {
      const response = page.waitForResponse((res) => res.url().endsWith('/itineraries/plan') && res.request().method() === 'POST');
      await page.getByRole('button', { name: 'Susun sekarang' }).click();
      trip = (await (await response).json()).itinerary;
      assert(trip);
      assert(trip.request.destinationId.startsWith('osm-'));
      assert.strictEqual(trip.request.destinationName, area);
      assert.strictEqual(trip.request.lodging.placeId.startsWith('osm-'), true);
      if (area === 'Banten') assert.strictEqual(trip.request.lodging.placeId, 'osm-way-374196623');
      assert.strictEqual(trip.days[0].startAnchor.lat, trip.days[0].endAnchor.lat);
      await page.getByText(new RegExp(`Perjalanan 2 hari di ${area}`)).waitFor();
      await page.getByText(/Berangkat \d{2}\.\d{2}/).first().waitFor();
      await page.getByText(/Jeda makan siang|Waktu makan siang/).first().waitFor();
    });
    await step('save and reload', async () => {
      await page.getByRole('button', { name: 'Simpan itinerary' }).click();
      await page.reload();
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tripin_guest_itineraries_v1')));
      assert(stored.trips.some((item) => item.id === trip.id));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    });
  } catch (error) {
    report.error = error.message;
    report.visibleText = (await page.locator('body').innerText().catch(() => '')).slice(-1800);
    await page.screenshot({ path: 'qa/release/national-browser-failure.png', fullPage: true }).catch(() => {});
  }
  fs.writeFileSync(output, JSON.stringify(report, null, 2));
  await browser.close();
  console.log(JSON.stringify(report));
  if (report.error || report.pageErrors.length) process.exitCode = 1;
})().catch((error) => { console.error(error); process.exitCode = 1; });
