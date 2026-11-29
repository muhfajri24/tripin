const { chromium } = require('./browser/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const base = process.env.TRIPIN_QA_BASE_URL || 'http://127.0.0.1:8037';
const output = process.env.TRIPIN_QA_OUTPUT || 'qa/release/active-ux-audit';
const chrome = process.env.TRIPIN_QA_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const routes = ['/', '/create', '/my-itineraries', '/discovery', '/dashboard'];
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const report = { base, routes: [], generatedAt: new Date().toISOString() };
  try {
    for (const device of [
      { name: 'desktop', viewport: { width: 1440, height: 960 } },
      { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    ]) {
      const context = await browser.newContext(device);
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(String(error)));
      for (const route of routes) {
        const entry = { device: device.name, route };
        try {
          const response = await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
          await page.waitForTimeout(700);
          entry.status = response.status();
          entry.url = page.url();
          entry.title = await page.title();
          entry.audit = await page.evaluate(() => ({
            viewportWidth: innerWidth,
            documentWidth: document.documentElement.scrollWidth,
            scrollHeight: document.documentElement.scrollHeight,
            buttonsWithoutName: [...document.querySelectorAll('button')].filter(el =>
              ![el.getAttribute('aria-label'), el.getAttribute('title'), el.innerText].some(value => value && value.trim())
            ).length,
            fieldsWithoutName: [...document.querySelectorAll('input,textarea,select')].filter(el =>
              el.type !== 'hidden' && ![el.getAttribute('aria-label'), el.getAttribute('title'), el.labels?.[0]?.textContent].some(value => value && value.trim())
            ).length,
            headings: [...document.querySelectorAll('h1')].map(el => el.textContent.trim()),
            alerts: [...document.querySelectorAll('[role="alert"]')].map(el => el.textContent.trim()).slice(0, 3),
          }));
          if (route === '/dashboard') {
            entry.audit.emptyState = await page.getByText('Belum ada itinerary tersimpan.', { exact: false }).count() > 0;
          }
          await page.keyboard.press('Tab');
          entry.keyboard = await page.evaluate(() => ({
            tag: document.activeElement?.tagName || null,
            name: document.activeElement?.getAttribute('aria-label') || document.activeElement?.innerText?.trim().slice(0, 60) || null,
          }));
          if (route === '/') {
            for (let y = 0; y < entry.audit.scrollHeight; y += 700) {
              await page.evaluate(value => window.scrollTo(0, value), y);
              await page.waitForTimeout(80);
            }
            entry.audit.scrollReached = await page.evaluate(() => scrollY);
            await page.evaluate(() => window.scrollTo(0, 0));
          }
          if (['/', '/create', '/discovery'].includes(route)) {
            const name = `${device.name}-${route === '/' ? 'home' : route.slice(1)}.png`;
            await page.screenshot({ path: path.join(output, name), fullPage: true, animations: 'disabled' });
            entry.screenshot = name;
          }
        } catch (error) {
          entry.error = String(error);
        }
        entry.pageErrors = pageErrors.splice(0);
        report.routes.push(entry);
      }
      await context.close();
    }
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  }
  console.log(JSON.stringify(report, null, 2));
  if (report.routes.some(row => row.error || row.pageErrors.length ||
    row.audit?.documentWidth > row.audit?.viewportWidth ||
    row.audit?.buttonsWithoutName || row.audit?.fieldsWithoutName ||
    !row.keyboard?.tag || (row.route === '/' && !row.audit?.scrollReached) ||
    (row.route === '/dashboard' && !row.audit?.emptyState))) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
