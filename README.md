<h1 align="center">Heybox Daily</h1>
<p align="center">小黑盒自动签到和每日任务，支持在线托管和 Docker 运行。</p>
<p align="center">
  <a href="https://github.com/Cansiny0320/heybox-daily/actions/workflows/ci.yml"><img src="https://github.com/Cansiny0320/heybox-daily/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License"></a>
</p>
<p align="center">
  <a href="#本分支说明termux--gotify">Termux 部署</a> ·
  <a href="#自部署">自部署</a> ·
  <a href="docs/usage.md">使用说明</a> ·
  <a href="https://github.com/Cansiny0320/heybox-daily/issues">问题反馈</a>
</p>

## 本分支说明（Termux + Gotify）

本分支（`termux`）基于上游 [Cansiny0320/heybox-daily](https://github.com/Cansiny0320/heybox-daily) 维护（`main` 分支保持与上游同步），额外增加了面向 **Android Termux 无 Docker 运行** 的适配与推送能力：

- **Gotify 推送通知**（`src/notify.ts`）：签到成功/失败、登录过期提醒、短信登录结果自动推送；通过项目根目录 `.env` 配置（变量说明见 [`.env.example`](.env.example)），未配置时不启用，推送失败不影响任务本身。
- **Termux 纯 Node 调度脚本**（[`scripts/termux/`](scripts/termux/README.md)）：
  - `scheduler.mjs`：每日北京时间 `06:00` + 随机 `5~10 分钟` 抖动自动执行；
  - `run-locked.mjs`：PID 锁防重入；
  - `login-begin.mjs` / `login-verify.mjs`：两步非交互短信登录（适合 SSH 远程操作）；
  - `run-now.sh` / `check-now.sh` / `60-start-heybox-daily`：手动运行与 Termux:Boot 开机自启脚本。

快速上手（Node >= 24）：

```bash
git clone -b termux https://github.com/obuwreverse/heybox-daily.git
cd heybox-daily
pnpm install && pnpm build
cp .env.example .env   # 可选：填写 GOTIFY_URL 与 GOTIFY_TOKEN
node dist/cli.js login # 或使用 scripts/termux/login-begin.mjs 两步登录
sh scripts/termux/run-now.sh
```

完整 Termux 部署、环境变量与开机自启步骤见 [scripts/termux/README.md](scripts/termux/README.md)。下文为原项目文档：

---

## 在线使用

- 项目介绍 <https://heybox.cansiny.top/about>
- 在线登录 <https://heybox.cansiny.top/login>

在线登录后会自动运行当天任务，之后每天自动执行。

支持多账号登录和切换，可以查看任务结果、暂停、补跑或删除托管数据。退出登录会暂停当前账号的自动任务。

在“我的任务”展开“抽奖活动”，可按账号资格选择参与，完成分享并查看抽奖券。需要关注的活动会明确显示“关注并参与”。

## 自部署

服务器先装好 Docker 和 Docker Compose，然后拉取项目：

```bash
git clone https://github.com/Cansiny0320/heybox-daily.git
cd heybox-daily
```

构建镜像，按提示输入手机号和验证码：

```bash
docker compose build heybox login
docker compose run --rm login
```

登录后就可以查看和执行任务：

```bash
# 看今天的任务进度
docker compose run --rm heybox check

# 完成今天剩下的任务
docker compose run --rm heybox run
```

想每天自动运行，需要在服务器上加一个 cron 任务，配置方法和更新步骤见 [使用说明](docs/usage.md)。

网站的开发、部署和数据备份见 [网站部署说明](docs/hosting.md)。

## 几点说明

- 登录可能会让手机上的小黑盒退出登录。手机重新登录后，留意下一次任务是否正常。
- 提示登录过期时，在线使用的用户重新登录；自部署的用户执行 `docker compose run --rm login`。
- 这里的分享任务不会真的给微信好友发消息，也不会替你发帖或写评价。

## 反馈

有问题可以提 [Issue](https://github.com/Cansiny0320/heybox-daily/issues)，带上服务器架构和报错信息。发日志前先删掉账号、Cookie 等个人信息。

## 许可证

代码采用 [MIT License](LICENSE)，第三方代码和 APP 资源的许可说明见 [NOTICE.md](NOTICE.md)。

## 赞助

觉得好用的话，欢迎通过微信或支付宝支持一下。

![微信与支付宝赞助二维码](.github/sponsorship/sponsorship-cats.webp)
