import { readFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { verifyLoginCode } from '../../dist/login.js';
import { saveConfig } from '../../dist/config.js';
import { accountLabel, createNotifier } from '../../dist/notify.js';

const APP = path.resolve(import.meta.dirname, '../..');
const PENDING = path.join(APP, '.login-pending.json');
const CONFIG_FILE = process.env.HEYBOX_CONFIG ? path.resolve(process.env.HEYBOX_CONFIG) : path.join(APP, 'private/config.json');

const code = process.argv[2];
if (!code) {
  console.error('usage: node scripts/termux/login-verify.mjs <code>');
  process.exit(2);
}

const pending = JSON.parse(readFileSync(PENDING, 'utf8'));
try {
  const config = await verifyLoginCode(pending.config, pending.phone, code);
  saveConfig(config, CONFIG_FILE);
  unlinkSync(PENDING);
  console.log('LOGIN_OK ' + accountLabel(config));
  await createNotifier().notify({ kind: 'login-success', account: accountLabel(config) });
} catch (error) {
  console.error('登录校验失败：' + (error instanceof Error ? error.message : String(error)));
  process.exit(1);
}
