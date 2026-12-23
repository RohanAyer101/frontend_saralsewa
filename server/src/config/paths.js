import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve paths relative to the server root (two levels up from src/config)
export const SERVER_ROOT = path.resolve(__dirname, '..', '..');
export const PRIVATE_STORAGE_DIR = path.isAbsolute(env.STORAGE_DIR)
  ? env.STORAGE_DIR
  : path.resolve(SERVER_ROOT, env.STORAGE_DIR);
export const DOCUMENTS_DIR = path.join(PRIVATE_STORAGE_DIR, 'documents');

export function ensureStorageDirs() {
  fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
}
