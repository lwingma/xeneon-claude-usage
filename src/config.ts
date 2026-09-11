import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT = path.resolve(__dirname, '..');
export const USER_DATA_DIR = path.join(ROOT, '.profile');
export const USAGE_DATA_PATH = path.join(ROOT, 'public', 'usage.json');
export const PUBLIC_DIR = path.join(ROOT, 'public');

export const USAGE_URL = 'https://claude.ai/new#settings/usage';
export const SCRAPE_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
export const SERVER_PORT = 7878;
