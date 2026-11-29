const { chromium } = require('./browser/node_modules/playwright-core');
const assert = require('assert');
const fs = require('fs');

const base = process.env.TRIPIN_QA_BASE_URL || 'http://127.0.0.1:8020';
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const report = { base, checks: [], pageErrors: [] };
  page.on('pageerror', (error) => report.pageErrors.push(String(error)));
  try {
    await page.goto(`${base}/discovery`);
    await page.getByRole('button', { name: /Lihat detail/ }).first().waitFor();
    const count = await page.getByRole('button', { name: /Lihat detail/ }).count();
    assert(count > 0, 'expected planning catalog cards');
    assert(!await page.getByText('Terverifikasi', { exact: true }).count(), 'unsourced verification badge');
    report.checks.push({ name: 'planning catalog loads without fabricated verified badge', count });

    await page.getByRole('tab', { name: 'Sampel demo Jabodetabek' }).click();
    await page.getByText('Sampel demo belum lengkap').waitFor();
    await page.getByRole('button', { name: /Lihat detail/ }).first().waitFor();
    const demoCount = await page.getByRole('button', { name: /Lihat detail/ }).count();
    assert(demoCount > 0, 'expected separate demo catalog');
    await page.getByRole('button', { name: /Lihat detail/ }).first().click();
    await page.getByText('Sumber dicek:').waitFor();
    assert.strictEqual(await page.getByRole('button', { name: 'Rencanakan ke sini' }).count(), 0);
    await page.getByRole('button', { name: 'Tutup detail tempat' }).click();
    report.checks.push({ name: 'separate demo catalog shows provenance and no planner CTA', count: demoCount });

    await page.getByLabel('Area', { exact: true }).selectOption('Bogor');
    await page.getByLabel('Wilayah administrasi').selectOption('Kota Bogor');
    await page.getByRole('tab', { name: 'Kuliner' }).click();
    await page.waitForFunction(() => document.querySelectorAll('[aria-label^="Lihat detail"]').length === 1);
    assert.strictEqual(await page.getByRole('button', { name: /Lihat detail/ }).count(), 1);
    report.checks.push({ name: 'demo area, administrative area, and kind filters agree' });
    await page.getByRole('button', { name: 'Reset filter' }).click();

    await page.route(/\/api\/v1\/demo\/places(\?|$)/, (route) => route.abort());
    await page.getByRole('tab', { name: 'Katalog perencana Yogyakarta' }).click();
    await page.getByRole('tab', { name: 'Sampel demo Jabodetabek' }).click();
    await page.getByRole('alert').filter({ hasText: 'Katalog belum dapat dihubungi' }).waitFor();
    await page.waitForFunction(() => document.querySelectorAll('[aria-label^="Lihat detail"]').length === 0);
    assert.strictEqual(await page.getByRole('button', { name: /Lihat detail/ }).count(), 0);
    await page.unroute(/\/api\/v1\/demo\/places(\?|$)/);
    await page.getByRole('button', { name: 'Coba lagi' }).click();
    await page.getByRole('button', { name: /Lihat detail/ }).first().waitFor();
    report.checks.push({ name: 'demo 503 equivalent failure and retry recover without mock' });

    await page.route(/\/api\/v1\/(places|demo\/places)(\?|$)/, (route) => route.abort());
    await page.reload();
    await page.getByRole('alert').filter({ hasText: 'Katalog belum dapat dihubungi' }).waitFor();
    const outageCount = await page.getByRole('button', { name: /Lihat detail/ }).count();
    assert.strictEqual(outageCount, 0, 'outage must not display mock places');
    report.checks.push({ name: 'both catalog outages show error and zero mock cards', count: outageCount });
    assert.deepStrictEqual(report.pageErrors, []);
    fs.writeFileSync('qa/release/discovery-browser.json', JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
