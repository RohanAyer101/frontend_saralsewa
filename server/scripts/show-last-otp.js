import fs from 'node:fs';
import path from 'node:path';
import { SERVER_ROOT } from '../src/config/paths.js';

const logPath = path.join(SERVER_ROOT, 'storage', 'dev-mail.log');
if (!fs.existsSync(logPath)) {
  console.error('No development mail log found yet. Trigger a login/registration OTP first.');
  process.exit(1);
}

const lines = fs.readFileSync(logPath, 'utf8').trim().split(/\r?\n/).filter(Boolean);
const latest = JSON.parse(lines[lines.length - 1]);
console.log(`To: ${latest.to}`);
console.log(`Subject: ${latest.subject}`);
console.log(latest.text);
