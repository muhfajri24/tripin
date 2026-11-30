const { chromium } = require('./browser/node_modules/playwright-core');
const assert = require('assert');
const fs = require('fs');

const base = process.env.TRIPIN_QA_BASE_URL || 'http://127.0.0.1:3000';
const fixture = JSON.parse(fs.readFileSync('contracts/fixtures/valid/itinerary-snapshot.json', 'utf8'));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const report = { base, checks: [], pageErrors: [] };
  try {
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const discovery = await desktop.newPage();
    discovery.on('pageerror', (error) => report.pageErrors.push(String(error)));
    await discovery.goto(`${base}/discovery`);
    await discovery.getByRole('button', { name: 'Cari tempat' }).click();
    await discovery.getByRole('textbox', { name: 'Cari nama tempat, kota, atau kategori' }).fill('Malioboro');
    await discovery.getByRole('button', { name: 'Cari tempat' }).click();
    await discovery.waitForURL(/\?q=Malioboro/);
    report.checks.push('Local Discovery search button submits the query');

    const main = discovery.locator('main');
    assert(await main.evaluate((element) => element.scrollHeight > element.clientHeight), 'Discovery main must have scrollable content');
    await discovery.mouse.move(1000, 700);
    await discovery.mouse.wheel(0, 650);
    await discovery.waitForFunction(() => document.querySelector('main').scrollTop > 100);
    report.checks.push('Local Discovery desktop wheel scrolls the app viewport');
    await desktop.close();

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mobilePage = await mobile.newPage();
    mobilePage.on('pageerror', (error) => report.pageErrors.push(String(error)));
    await mobilePage.goto(`${base}/discovery`);
    await mobilePage.getByRole('textbox', { name: 'Cari nama tempat, kota, atau kategori' }).fill('Malioboro');
    await mobilePage.getByRole('button', { name: 'Cari tempat' }).click();
    await mobilePage.waitForURL(/\?q=Malioboro/);
    report.checks.push('Local Discovery mobile search button is tappable');
    assert(await mobilePage.evaluate(() => document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight), 'Mobile Discovery document must have scrollable content');
    const cdp = await mobile.newCDPSession(mobilePage);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 10, y: 680, id: 1 }] });
    for (let y = 650; y >= 230; y -= 30) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 10, y, id: 1 }] });
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mobilePage.waitForFunction(() => document.scrollingElement.scrollTop > 100);
    report.checks.push('Local Discovery mobile touch gesture scrolls the document');

    const trips = [
      { ...fixture, id: 'fixture-malioboro', title: 'Liburan Malioboro' },
      { ...fixture, id: 'fixture-kuliner', title: 'Kuliner Yogya' },
    ];
    await mobile.addInitScript((saved) => {
      localStorage.setItem('tripin_guest_itineraries_v1', JSON.stringify({ version: 1, trips: saved }));
    }, trips);
    const itineraryPage = await mobile.newPage();
    itineraryPage.on('pageerror', (error) => report.pageErrors.push(String(error)));
    await itineraryPage.goto(`${base}/my-itineraries`);
    await itineraryPage.getByRole('link', { name: 'Buka Rencana' }).first().waitFor();
    assert.strictEqual(await itineraryPage.getByRole('link', { name: 'Buka Rencana' }).count(), 2);
    await itineraryPage.getByRole('searchbox', { name: 'Cari rencana perjalanan' }).fill('Malioboro');
    await itineraryPage.getByRole('button', { name: 'Cari rencana' }).click();
    assert.strictEqual(await itineraryPage.getByRole('link', { name: 'Buka Rencana' }).count(), 1);
    assert(await itineraryPage.getByText('Liburan Malioboro').isVisible());
    await itineraryPage.getByRole('button', { name: 'Hapus pencarian rencana' }).click();
    assert.strictEqual(await itineraryPage.getByRole('link', { name: 'Buka Rencana' }).count(), 2);
    report.checks.push('My Itineraries search button filters saved trips and clear restores them');
    await mobile.close();

    assert.deepStrictEqual(report.pageErrors, []);
    fs.writeFileSync('qa/release/search-scroll-browser.json', JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
