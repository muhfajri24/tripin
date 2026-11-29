const { chromium } = require('./browser/node_modules/playwright-core');
const assert = require('assert');
const fs = require('fs');

const base = process.env.TRIPIN_QA_BASE_URL || 'http://127.0.0.1:8020';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.TRIPIN_QA_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  let lookups = 0;
  try {
    await page.route('**/api/v1/destinations/lookup*', async (route) => {
      lookups += 1;
      if (lookups === 1) {
        await new Promise((resolve) => setTimeout(resolve, 40000));
        await route.abort().catch(() => {});
      } else {
        await route.continue();
      }
    });
    await page.goto(`${base}/create`);
    await page.locator('#first-destination').fill('Semarang');
    await page.getByRole('button', { name: 'Lanjut pilih kategori' }).click();
    await page.getByRole('alert').getByText(/Pencarian daerah terlalu lama/).waitFor({ timeout: 35000 });
    assert.strictEqual(await page.locator('#first-destination').inputValue(), 'Semarang');
    await page.getByRole('button', { name: 'Lanjut pilih kategori' }).click();
    await page.getByRole('heading', { name: /Tempat seperti apa.*Semarang/ }).waitFor();
    assert.strictEqual(lookups, 2);
    assert.deepStrictEqual(errors, []);
    const report = { status: 'passed', retainedDestination: 'Semarang', lookups, pageErrors: errors };
    fs.writeFileSync('qa/release/lookup-timeout-browser.json', JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
