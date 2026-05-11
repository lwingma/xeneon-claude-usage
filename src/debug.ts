import { chromium } from 'playwright';
import { USER_DATA_DIR, USAGE_URL } from './config.js';

async function main() {
  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    headless: false,
    channel: 'chrome',
    viewport: { width: 1280, height: 900 },
    args: ['--disable-blink-features=AutomationControlled', '--window-position=-2400,-2400'],
  });

  const page = context.pages()[0] ?? await context.newPage();
  await page.goto(USAGE_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(2500);

  const bodyText = await page.evaluate(() => document.body.innerText);

  console.log('\n========== RAW PAGE TEXT ==========\n');
  console.log(bodyText);
  console.log('\n========== END ==========\n');

  await context.close();
  process.exit(0);
}

main().catch((err) => { console.error(err); process.exit(1); });
