# 部署手册

> 项目：chenyi · AI 开发入门向导
> 公网：http://118.178.182.215（Demo 模式，无需 Key）

## 部署链路

```
本地 push main ──> GitHub ──> Actions(deploy workflow) ──SSH──> ECS root@118.178.182.215
                                                                    │
                                                                    v
                                              /srv/chenyi/deploy/deploy.sh
                                              （fetch + reset + docker compose up -d --build）
```

- Push 到 `main` 自动触发 `.github/workflows/deploy.yml`。
- 服务器从 gh-proxy.com 镜像拉取仓库代码（服务器直连 GitHub 超时，仓库 remote 已配置为 `https://gh-proxy.com/https://github.com/xiaxiami3738/chenyi.git`）。
- Workflow 通过 `appleboy/ssh-action` 以 root 身份连接 ECS 执行部署脚本。

## GitHub Secrets（仓库 Settings → Secrets → Actions）

| Name | 值 |
| --- | --- |
| `SERVER_HOST` | `118.178.182.215` |
| `SERVER_USER` | `root` |
| `SERVER_SSH_KEY` | ECS root 私钥（`~/.ssh/dsh_ecs` 内容） |

> 本地 push 用的 GitHub SSH（443 端口）：`~/.ssh/config` 中 `Host github.com` 指向 `ssh.github.com:443`，IdentityFile 为 `~/.ssh/github_chenyi`。两者是不同用途：一个是本地→GitHub，一个是 Actions→ECS。

## 服务器布局（/srv/chenyi）

| 路径 | 说明 |
| --- | --- |
| `app/` | FastAPI 应用源码 |
| `deploy/` | Dockerfile / docker-compose.yml / nginx.conf / deploy.sh |
| `data/` | SQLite 数据库 + seed 数据（属主 `10001:10001`，容器非 root 用户需可写） |
| `deploy/certs/` | HTTPS 证书预留目录 |

## 服务拓扑（Docker Compose，项目名 chenyi）

| 服务 | 镜像 | 端口 | 说明 |
| --- | --- | --- | --- |
| `app` | python:3.12-slim 构建 | 8000（仅容器内） | uvicorn 运行 FastAPI，非 root（uid 10001），HEALTHCHECK /api/healthz |
| `nginx` | nginx:1.27-alpine | 80:80, 443:443 | 反向代理 + SSE 关闭缓冲 + 限流 60r/m + 安全头；443 段注释预留 HTTPS |

数据卷：`../data` 挂载到容器 `/app/data`（SQLite 持久化）。

## 常用操作

```bash
# 手动部署（服务器上）
bash /srv/chenyi/deploy/deploy.sh

# 查看日志
docker compose -f /srv/chenyi/deploy/docker-compose.yml logs -f app

# 服务器本机健康检查
curl http://127.0.0.1:8000/api/healthz

# 重建单个服务
docker compose -f /srv/chenyi/deploy/docker-compose.yml up -d --build app
```

## 回滚

```bash
cd /srv/chenyi
git log --oneline -5          # 找到上一个正常提交
git reset --hard <commit>
bash deploy/deploy.sh
```

## 环境变量

通过 `.env` 文件注入（Compose `${VAR:-default}` 语法），不传任何 LLM Key：

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `APP_MODE` | `demo` | `demo`/`live`；live 需访客自带 Key |
| `MODE_SWITCH_TOKEN` | 空 | 全站模式切换管理员令牌；配置后可在页面切换，模式会保存到 SQLite 并在重启后保留 |
| `DB_PATH` | `/app/data/app.db` | SQLite 路径 |
| `RATE_LIMIT_PER_MINUTE` | `10` | 写接口限流 |
| `MAX_CONCURRENCY` | `2` | LLM 并发上限 |
| `REQUEST_TIMEOUT_SECONDS` | `120` | LLM 请求超时 |
| `MAX_INPUT_CHARS` | `8000` | 用户目标最大长度 |
| `TRUST_PROXY_HEADERS` | `true` | 信任 Nginx X-Forwarded-For |
| `VAULT_MASTER_KEY` | 空 | 服务端加密代存主密钥（任意长随机串）；留空则代存功能关闭 |

`MODE_SWITCH_TOKEN` 请使用高熵随机值并仅写在服务器 `.env`（不要提交），例如用 `openssl rand -hex 32` 生成。顶部模式切换需要输入该令牌；数据库中已保存的模式优先于 `APP_MODE`，首次切换后重启仍保持最后选择。

## 服务端加密代存（M7.3，可选）

「服务端加密代存」允许访客把模型 Key 用服务器主密钥加密保存、之后免填生成。启用条件：

1. `APP_MODE=live`（Demo 模式不调用真实模型，代存无意义）；
2. 服务器 `.env`（`/srv/chenyi/.env`）设置 `VAULT_MASTER_KEY=<任意长随机串>`，如 `openssl rand -base64 32`；
3. HTTPS 就绪（见下节）——代存写接口强制 HTTPS，否则 403。

配置后重启：

```bash
cd /srv/chenyi
# 首次需把 VAULT_MASTER_KEY 写进 deploy 目录的 .env（别提交进 git）
echo 'VAULT_MASTER_KEY=...' >> deploy/.env
bash deploy/deploy.sh
```

两点提醒：

- **别把 `VAULT_MASTER_KEY` 提交进 git**（`deploy/.env` 已在 .gitignore）。
- 主密钥更换会让旧密文无法解密：访客会看到「无法解密代存的 Key，请重新保存」的提示，重新保存即可，不影响纯浏览器 BYOK。

## HTTPS 升级（预留）

1. 买域名 + 备案后，把证书放进 `deploy/certs/fullchain.pem` / `privkey.pem`。
2. 取消 nginx.conf 结尾 443 server 段注释，加 HSTS 与 80→301 跳转。
3. `docker compose up -d nginx` 生效。