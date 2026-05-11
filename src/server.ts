import express from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { PUBLIC_DIR, SCRAPE_INTERVAL_MS, SERVER_PORT, USAGE_DATA_PATH } from './config.js';
import { scrapeUsage, writeSnapshot } from './scrape.js';

const app = express();

// permissive CORS so the iCUE widget (and any browser preview) can fetch this
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  next();
});

app.get('/usage.json', async (_req, res) => {
  try {
    const raw = await fs.readFile(USAGE_DATA_PATH, 'utf8');
    res.type('application/json').send(raw);
  } catch {
    res.status(503).json({ error: 'no snapshot yet' });
  }
});

// optional: keep /index.html available for browser preview
app.use(express.static(PUBLIC_DIR));
app.get('/', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

app.post('/refresh', async (_req, res) => {
  try {
    const snap = await scrapeUsage();
    await writeSnapshot(snap);
    res.json({ ok: true, snap });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

async function runScrape() {
  const t0 = Date.now();
  try {
    const snap = await scrapeUsage();
    await writeSnapshot(snap);
    console.log(`[scrape] ${new Date().toISOString()} ok in ${Date.now() - t0}ms`, {
      session: snap.session,
      weekAll: snap.weekAll,
      weekSonnet: snap.weekSonnet,
    });
  } catch (err: any) {
    console.error(`[scrape] ${new Date().toISOString()} failed:`, err.message);
  }
}

app.listen(SERVER_PORT, '127.0.0.1', () => {
  console.log(`\n[server] xeneon-claude-usage running on http://localhost:${SERVER_PORT}`);
  console.log(`[server] usage.json served at /usage.json\n`);
  runScrape();
  setInterval(runScrape, SCRAPE_INTERVAL_MS);
});
