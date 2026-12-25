import type { TaskExecution, TaskSnapshot } from './types.js';

export interface RunSummary {
  completed: boolean;
  expDelta?: number;
  coinDelta?: number;
  batteryDelta?: number;
  execution: TaskExecution;
  snapshot: TaskSnapshot;
}

export type NotificationEvent =
  | {
      kind: 'run-success';
      summary: RunSummary;
      account: string;
    }
  | {
      kind: 'run-failure';
      error: unknown;
      account: string;
      stage?: string;
    }
  | {
      kind: 'login-success';
      account: string;
    }
  | {
      kind: 'login-failure';
      error: unknown;
    };

export interface GotifyOptions {
  url: string;
  token: string;
  priority?: number;
  titlePrefix?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface Notifier {
  enabled: boolean;
  notify(event: NotificationEvent): Promise<void>;
}

const taskNames: Record<'sign' | '1' | '19' | '31', string> = {
  sign: '签到',
  '1': '分享帖子',
  '19': '分享游戏',
  '31': '分享游戏评价',
};

export function accountLabel(input: {
  profile?: {
    nickname?: string;
  };
  session: {
    heybox_id: string;
  };
}): string {
  const nickname = input.profile?.nickname?.trim();
  if (nickname) return nickname;
  const id = input.session.heybox_id.trim();
  return id ? `尾号${id.slice(-4)}` : '账号';
}

function beijingDate(now = Date.now()): string {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
}

function mark(action: 'executed' | 'skipped' | undefined): string {
  if (action === 'executed') return '✅ 执行';
  if (action === 'skipped') return '⏭️ 跳过';
  return '—';
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function formatNotification(
  event: NotificationEvent,
  now = Date.now(),
): {
  title: string;
  message: string;
  priority: number;
} {
  const date = beijingDate(now);
  if (event.kind === 'run-success') {
    const { summary, account } = event;
    const lines = [`账号：${account}`, `日期：${date}`, '', `签到：${mark(summary.execution.sign)}`];
    for (const id of ['1', '19', '31'] as const) {
      lines.push(`${taskNames[id]}：${mark(summary.execution[id])}`);
    }
    const exp = summary.expDelta === undefined ? '经验 未确认' : `经验 +${summary.expDelta}`;
    const coin = `H币 +${summary.coinDelta ?? 0}`;
    lines.push('', `本次：${exp}，${coin}`);
    return { title: `小黑盒签到成功 ${date}`, message: lines.join('\n'), priority: 5 };
  }
  if (event.kind === 'run-failure') {
    const reason = reasonOf(event.error);
    const expired = /登录已过期|重新运行登录|重新登录|lack_token|relogin/i.test(reason);
    const lines = [`账号：${event.account}`, `日期：${date}`];
    if (event.stage) lines.push(`阶段：${event.stage}`);
    lines.push(`原因：${reason}`);
    return {
      title: `${expired ? '小黑盒登录已过期' : '小黑盒签到失败'} ${date}`,
      message: lines.join('\n'),
      priority: 8,
    };
  }
  if (event.kind === 'login-success') {
    return {
      title: `小黑盒登录成功 ${date}`,
      message: `账号：${event.account}\n登录成功，账号配置已保存。`,
      priority: 5,
    };
  }
  if (event.kind === 'login-failure') {
    return {
      title: `小黑盒登录失败 ${date}`,
      message: `原因：${reasonOf(event.error)}`,
      priority: 8,
    };
  }
  throw new Error('未知通知事件');
}

export function gotifyFromEnv(env: NodeJS.ProcessEnv = process.env): GotifyOptions | undefined {
  const url = env.GOTIFY_URL?.trim();
  const token = env.GOTIFY_TOKEN?.trim();
  if (!url || !token) return undefined;
  const priority = Number(env.GOTIFY_PRIORITY);
  const timeout = Number(env.GOTIFY_TIMEOUT_MS);
  return {
    url,
    token,
    priority: Number.isFinite(priority) && priority >= 0 ? priority : undefined,
    titlePrefix: env.GOTIFY_TITLE?.trim() || undefined,
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : undefined,
  };
}

export async function sendGotify(
  options: GotifyOptions,
  payload: {
    title: string;
    message: string;
    priority: number;
  },
): Promise<boolean> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const base = options.url.replace(/\/+$/, '');
  try {
    const response = await fetchImpl(`${base}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Gotify-Key': options.token },
      body: JSON.stringify({
        title: options.titlePrefix ? `${options.titlePrefix} · ${payload.title}` : payload.title,
        message: payload.message,
        priority: options.priority ?? payload.priority,
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
      redirect: 'error',
    });
    if (!response.ok) {
      console.error(`Gotify 通知发送失败：HTTP ${response.status}`);
      return false;
    }
    return true;
  } catch (error) {
    // Notifications must never change task execution or its exit status.
    console.error(`Gotify 通知发送失败：${reasonOf(error)}`);
    return false;
  }
}

export function createNotifier(
  options: GotifyOptions | undefined = gotifyFromEnv(),
  now: () => number = Date.now,
): Notifier {
  return {
    enabled: Boolean(options),
    async notify(event: NotificationEvent) {
      if (!options) return;
      try {
        await sendGotify(options, formatNotification(event, now()));
      } catch (error) {
        console.error(`Gotify 通知发送失败：${reasonOf(error)}`);
      }
    },
  };
}
