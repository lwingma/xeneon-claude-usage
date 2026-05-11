import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { USER_DATA_DIR } from './config.js';

async function main() {
  console.log('\n[login] launching Chrome with a persistent profile.');
  console.log('[login] log in to claude.ai (do the Cloudflare check, sign in normally),');
  console.log('[login] navigate to claude.ai/settings/usage, then return here.\n');

  await fs.mkdir(USER_DATA_DIR, { recursive: true });

  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    headless: false,
    channel: 'chrome',                  // use installed Chrome, not bundled Chromium
    viewport: { width: 1280, height: 900 },
    args: [
      '--disable-blink-features=AutomationControlled',
    ],
  });

  const page = context.pages()[0] ?? await context.newPage();
  await page.goto('https://claude.ai/login');

  const rl = readline.createInterface({ input, output });
  await rl.question('press enter once you are logged in and have opened settings/usage... ');
  rl.close();

  // try to confirm we can read the usage page
  try {
    await page.goto('https://claude.ai/settings/usage', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(2000);
    console.log('[login] usage page reachable. profile saved.');
  } catch (err) {
    console.warn('[login] could not verify usage page, but profile is saved. you may need to retry.');
  }

  await context.close();
  console.log(`[login] persistent profile saved to ${USER_DATA_DIR}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('[login] failed:', err);
  process.exit(1);
});
