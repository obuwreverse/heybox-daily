import { mkdirSync, openSync, closeSync, writeSync, readFileSync, unlinkSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const APP = path.resolve(import.meta.dirname, '../..');
const STATE = process.env.HEYBOX_STATE_DIR || path.join(homedir(), '.local/state/heybox-daily');
const LOCK = path.join(STATE, 'run.lock');

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function acquireRunLock() {
  mkdirSync(STATE, { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(LOCK, 'wx');
      writeSync(fd, String(process.pid));
      closeSync(fd);
      return true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let pid = 0;
      try {
        pid = Number(readFileSync(LOCK, 'utf8').trim());
      } catch {
        /* unknown holder */
      }
      if (pid && !pidAlive(pid)) {
        try {
          unlinkSync(LOCK);
        } catch {
          /* retry */
        }
        continue;
      }
      return false;
    }
  }
  return false;
}

export function releaseRunLock() {
  try {
    unlinkSync(LOCK);
  } catch {
    /* already gone */
  }
}

async function main() {
  if (!acquireRunLock()) {
    console.log('已有任务在跑，跳过本次执行');
    return 0;
  }
  try {
    return await new Promise(resolve => {
      const child = spawn(process.execPath, [path.join(APP, 'dist/cli.js'), 'run'], {
        cwd: APP,
        stdio: 'inherit',
        env: process.env,
      });
      child.on('error', error => {
        console.error('启动任务失败：' + error.message);
        resolve(1);
      });
      child.on('exit', code => resolve(code ?? 1));
    });
  } finally {
    releaseRunLock();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main());
}
