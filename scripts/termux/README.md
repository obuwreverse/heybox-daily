# Termux 无 Docker 运行与 Gotify 推送说明

本分支在原项目 [Cansiny0320/heybox-daily](https://github.com/Cansiny0320/heybox-daily) 基础上，增加了：

1. **Gotify 推送通知**（`src/notify.ts`，接入 `src/cli.ts` / `src/login.ts`）：签到成功/失败、登录过期、短信登录结果自动推送；不配置 `.env` 时静默关闭，推送失败不影响任务退出码。
2. **Termux 纯 Node 调度与工具脚本**（`scripts/termux/`）：无需 Docker，在 Android Termux 中常驻定时运行。

## 文件说明

| 文件 | 用途 |
|---|---|
| `scheduler.mjs` | 常驻调度器：每天北京时间 `06:00` + 随机 `5~10 分钟` 抖动触发签到，日志写入 `~/.local/state/heybox-daily/service.log` |
| `run-locked.mjs` | PID 锁包装（`run.lock`），防止并发重复运行 `dist/cli.js run` |
| `login-begin.mjs` | 两步非交互短信登录第 1 步：发送验证码并暂存 `.login-pending.json` |
| `login-verify.mjs` | 两步非交互短信登录第 2 步：校验验证码并写入 `private/config.json` |
| `run-now.sh` | 加载 `.env` 后手动立即执行一次签到 |
| `check-now.sh` | 加载 `.env` 后手动查看当日签到与分享任务状态 |
| `60-start-heybox-daily` | Termux:Boot 开机自启脚本（含 `termux-wake-lock` 与进程去重） |

## 快速部署（Termux，Node >= 24）

```sh
# 1. 安装依赖并构建 dist/
pnpm install
pnpm build

# 2. 配置 Gotify（可选）
cp .env.example .env
# 编辑 .env 填入 GOTIFY_URL 与 GOTIFY_TOKEN

# 3. 短信登录（任选其一）
# 方式 A：交互式登录
node dist/cli.js login
# 方式 B：非交互两步登录（适合 SSH 远程）
node scripts/termux/login-begin.mjs 13800138000
node scripts/termux/login-verify.mjs 123456

# 4. 手动验证
sh scripts/termux/check-now.sh
sh scripts/termux/run-now.sh

# 5. 配置 Termux:Boot 开机自启
mkdir -p ~/.termux/boot
cp scripts/termux/60-start-heybox-daily ~/.termux/boot/
chmod 700 ~/.termux/boot/60-start-heybox-daily
sh ~/.termux/boot/60-start-heybox-daily
```

## 可选环境变量

- `HEYBOX_APP`：`60-start-heybox-daily` 使用的项目路径（默认 `$HOME/heybox-daily`）
- `HEYBOX_STATE_DIR`：日志与锁文件目录（默认 `$HOME/.local/state/heybox-daily`）
- `HEYBOX_CONFIG`：账号配置文件路径（默认 `private/config.json`）
- `NODE_BIN`：覆盖 `run-now.sh` / `check-now.sh` 使用的 `node` 路径
