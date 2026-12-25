import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const APP = path.resolve(import.meta.dirname, '../..');
const STATE = process.env.HEYBOX_STATE_DIR || path.join(homedir(), '.local/state/heybox-daily');
const LOG = path.join(STATE, 'service.log');
const RUN_LOCKED = path.join(import.meta.dirname, 'run-locked.mjs');
const DELAY_MIN_MS = 5 * 60 * 1000;
const DELAY_MAX_MS = 10 * 60 * 1000;

mkdirSync(STATE, { recursive: true });

function loadEnv() {
  const env = { ...process.env };
  try {
    for (const line of readFileSync(path.join(APP, '.env'), 'utf8').split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
      if (!m) continue;
      let value = m[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      env[m[1]] = value;
    }
  } catch {
    /* .env optional */
  }
  return env;
}

function stamp() {
  return new Date().toISOString();
}

// Next 06:00 Beijing (UTC+8) == 22:00 UTC on the previous calendar day.
function baseNext() {
  const now = Date.now();
  const bj = new Date(now + 8 * 3600e3);
  let target = Date.UTC(bj.getUTCFullYear(), bj.getUTCMonth(), bj.getUTCDate(), 6, 0, 0) - 8 * 3600e3;
  if (target <= now) target += 86400e3;
  return target;
}

function randomDelay() {
  return DELAY_MIN_MS + Math.floor(Math.random() * (DELAY_MAX_MS - DELAY_MIN_MS + 1));
}

async function runOnce() {
  const env = loadEnv();
  await new Promise(resolve => {
    let output = '';
    const child = spawn(process.execPath, [RUN_LOCKED], {
      cwd: APP,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', chunk => {
      output += chunk;
    });
    child.stderr.on('data', chunk => {
      output += chunk;
    });
    child.on('error', error => {
      appendFileSync(LOG, `[${stamp()}] spawn error ${error.message}\n`);
      resolve();
    });
    child.on('exit', code => {
      appendFileSync(LOG, `[${stamp()}] run exit ${code}\n${output}\n`);
      resolve();
    });
  });
}

for (;;) {
  const delay = randomDelay();
  const target = baseNext() + delay;
  appendFileSync(
    LOG,
    `[${stamp()}] next run ${new Date(target).toISOString()} (06:00 基准 + ${Math.round(delay / 1000)}s)\n`,
  );
  await new Promise(resolve => setTimeout(resolve, Math.max(1000, target - Date.now())));
  await runOnce();
}
