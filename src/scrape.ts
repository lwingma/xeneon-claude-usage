import { chromium, BrowserContext } from 'playwright';
import fs from 'node:fs/promises';
import { USER_DATA_DIR, USAGE_DATA_PATH, USAGE_URL } from './config.js';

export interface UsageSnapshot {
  session: number | null;
  weekAll: number | null;
  weekOpus: number | null;
  weekSonnet: number | null;
  sessionResetText: string | null;
  weekResetText: string | null;
  scrapedAt: string;
}

/**
 * Reads the Claude usage settings page using the persistent Chrome profile
 * created by `npm run login`. Cloudflare is happier with a real Chrome + a
 * real profile than with bundled Chromium, so we run minimised rather than
 * headless. The window is created off-screen so it doesn't get in the way.
 */
export async function scrapeUsage(): Promise<UsageSnapshot> {
  let context: BrowserContext | undefined;

  try {
    try {
      await fs.access(USER_DATA_DIR);
    } catch {
      throw new Error(`no profile at ${USER_DATA_DIR}. run "npm run login" first.`);
    }

    context = await chromium.launchPersistentContext(USER_DATA_DIR, {
      headless: false,
      channel: 'chrome',
      viewport: { width: 1280, height: 900 },
      args: [
        '--disable-blink-features=AutomationControlled',
        '--window-position=-2400,-2400',  // off-screen so it doesn't pop up
        '--window-size=1280,900',
      ],
    });

    const page = context.pages()[0] ?? await context.newPage();
    await page.goto(USAGE_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });

    // The meters are rendered late, long after networkidle: real scrapes take
    // ~35s. A fixed 2s settle raced them, and roughly half the runs read the
    // page before it painted and wrote an all-null snapshot in ~6s. Wait for a
    // percentage to actually be on the page rather than guessing at a delay.
    await page
      .waitForFunction(() => /\d+%\s*used/i.test(document.body.innerText), null, {
        timeout: 60_000,
        polling: 500,
      })
      .catch(() => {});
    await page.waitForTimeout(500); // the other meters land alongside the first

    const bodyText = await page.evaluate(() => document.body.innerText);

    const snapshot: UsageSnapshot = {
      session: extractPctNear(bodyText, ['Current session']),
      weekAll: extractPctNear(bodyText, ['All models']),
      weekOpus: null, // Max 5x has no separate Opus weekly limit
      weekSonnet: extractPctNear(bodyText, ['Sonnet only']),
      sessionResetText: extractResetText(bodyText, /Resets?\s+in\s+([0-9]+\s*hr?\s*[0-9]*\s*m?i?n?)/i),
      weekResetText: extractResetText(bodyText, /Resets?\s+(Sat|Sun|Mon|Tue|Wed|Thu|Fri)[^\n]*/i),
      scrapedAt: new Date().toISOString(),
    };

    return snapshot;
  } finally {
    await context?.close().catch(() => {});
  }
}

function extractPctNear(text: string, anchors: string[]): number | null {
  for (const anchor of anchors) {
    const idx = text.indexOf(anchor);
    if (idx === -1) continue;
    const slice = text.slice(idx, idx + 200);
    const match = slice.match(/(\d+(?:\.\d+)?)\s*%/);
    if (match) {
      const v = parseFloat(match[1]);
      if (!Number.isNaN(v)) return v;
    }
  }
  return null;
}

function extractResetText(text: string, re: RegExp): string | null {
  const m = text.match(re);
  return m ? m[0].trim() : null;
}

export async function writeSnapshot(snap: UsageSnapshot): Promise<void> {
  await fs.writeFile(USAGE_DATA_PATH, JSON.stringify(snap, null, 2), 'utf8');
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('scrape.ts')) {
  scrapeUsage()
    .then(async (snap) => {
      await writeSnapshot(snap);
      console.log('[scrape] ok', snap);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[scrape] failed:', err.message);
      process.exit(1);
    });
}
