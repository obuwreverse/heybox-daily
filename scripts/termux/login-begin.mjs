import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { getDeviceToken } from '../../dist/device-token.js';
import { createLoginConfig, normalizePhone, sendLoginCode } from '../../dist/login.js';
import { createNotifier } from '../../dist/notify.js';

const APP = path.resolve(import.meta.dirname, '../..');
const PENDING = path.join(APP, '.login-pending.json');

const phone = process.argv[2];
if (!phone) {
  console.error('usage: node scripts/termux/login-begin.mjs <phone>');
  process.exit(2);
}

const notifier = createNotifier();
try {
  console.log('正在获取设备令牌…');
  const token = await getDeviceToken();
  const config = createLoginConfig(token);
  await sendLoginCode(config, phone);
  writeFileSync(PENDING, JSON.stringify({ config, phone }), { mode: 0o600 });
  console.log('SMS_SENT ' + normalizePhone(phone).slice(-4));
} catch (error) {
  await notifier.notify({ kind: 'login-failure', error });
  console.error('登录发码失败：' + (error instanceof Error ? error.message : String(error)));
  process.exit(1);
}
