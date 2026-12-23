import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..', '..');
export const TEST_DB_FILE = path.join(SERVER_ROOT, 'prisma', 'test.db');
export const TEST_STORAGE_DIR = path.join(SERVER_ROOT, 'storage', 'test-private');

// Must be configured before any src module (env.js) is imported.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'file:./test.db';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'saral-sewa-test-access-secret-0123456789abcdef';
process.env.JWT_ACCESS_TTL = '15m';
process.env.REFRESH_TOKEN_TTL_DAYS = '7';
process.env.OTP_SECRET = 'saral-sewa-test-otp-secret-0123456789abcdef';
process.env.OTP_TTL_MINUTES = '10';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';
process.env.BCRYPT_ROUNDS = '4';
process.env.MAIL_TRANSPORT = 'console';
process.env.STORAGE_DIR = 'storage/test-private';
process.env.MAX_UPLOAD_MB = '1';
process.env.VISIT_FEE = '150';
process.env.EMERGENCY_FEE = '100';

export function resetAndSeedDatabase() {
  fs.rmSync(TEST_STORAGE_DIR, { recursive: true, force: true });
  const prismaCli = path.join(SERVER_ROOT, 'node_modules', 'prisma', 'build', 'index.js');
  execFileSync(process.execPath, [prismaCli, 'db', 'push', '--force-reset', '--skip-generate'], {
    cwd: SERVER_ROOT,
    env: process.env,
    stdio: 'pipe'
  });
  execFileSync(process.execPath, [path.join(SERVER_ROOT, 'prisma', 'seed.js')], {
    cwd: SERVER_ROOT,
    env: process.env,
    stdio: 'pipe'
  });
}

export function removeTestArtifacts() {
  fs.rmSync(TEST_STORAGE_DIR, { recursive: true, force: true });
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    fs.rmSync(`${TEST_DB_FILE}${suffix}`, { force: true });
  }
}
