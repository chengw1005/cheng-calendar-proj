# Online Calendar

一个可本地运行、可部署到 Vercel 的在线日历应用。按天标记活动、查看当日全部记录、管理活动，以及过去一年的统计图表。

数据不使用数据库，而是以**单个 JSON 文件**保存在一个 GitHub 仓库里，通过 GitHub Contents API 读写。适合低频个人使用：无数据库需要维护，不会被免费版数据库自动暂停，每次写入就是一次 commit，天然带历史版本和备份。

## 亮点

- 无数据库依赖，数据就是一个可读可备份的 JSON 文件
- 三个月月历视图，默认显示当前月、前后各一个月
- 日期点选后，按活动快速新增或删除标记
- 同一天可按不同活动分别记录
- 首次使用自动创建默认活动（俯卧撑、引体向上、深蹲、爬行），也可自定义
- 独立活动管理页，支持新增、编辑、删除
- 日期搜索页，可快速查看当天全部标记
- 统计页默认展示最近 30 天次数和过去 12 个月月度图表
- 移动端适配，日期弹层在手机上以底部抽屉方式展示

## 页面结构

- `/calendar`：月历主界面
- `/activities`：活动管理
- `/search`：日期搜索
- `/stats`：统计分析

## 快速开始

本地开发无需任何配置，数据默认写入 `data/calendar.json`：

```bash
npm install
npm run dev
```

打开 `http://localhost:3000`。

### 本地验证

```bash
npm test
npm run build
```

## 部署到 Vercel

Vercel 的文件系统是临时的，因此线上必须使用 GitHub 作为存储后端。

1. 新建一个**私有** GitHub 仓库用于存放数据，例如 `yourname/calendar-data`。
2. 创建一个 Fine-grained personal access token，仅授予该数据仓库的 `Contents: Read and write` 权限。
3. 将本项目推送到 GitHub 并在 Vercel 导入。
4. 在 Vercel 项目里配置环境变量：

```bash
GITHUB_DATA_TOKEN=github_pat_xxx
GITHUB_DATA_REPO=yourname/calendar-data
GITHUB_DATA_PATH=data/calendar.json
GITHUB_DATA_BRANCH=main
```

5. 部署。首次写入时若文件不存在会自动创建。
6. 访问 `/api/health` 可确认当前使用的后端和读写状态。

> 应用本身没有登录认证，任何能访问该 URL 的人都能读写数据。如果部署在公网，建议在 Vercel 项目设置里开启 Deployment Protection（Vercel Authentication），或自行加一层访问控制。

## 环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `GITHUB_DATA_TOKEN` | 线上必填 | GitHub token，需要数据仓库的 Contents 读写权限 |
| `GITHUB_DATA_REPO` | 线上必填 | 数据仓库，格式 `owner/repo` |
| `GITHUB_DATA_PATH` | 否 | JSON 文件路径，默认 `data/calendar.json` |
| `GITHUB_DATA_BRANCH` | 否 | 分支，默认 `main` |
| `LOCAL_DATA_FILE` | 否 | 本地回退文件路径，默认 `./data/calendar.json` |

未设置 `GITHUB_DATA_TOKEN` 和 `GITHUB_DATA_REPO` 时，自动回退到本地文件存储。

## 从 Supabase 迁移旧数据（一次性）

早期版本把数据存在 Supabase。`scripts/migrate-from-supabase.mjs` 可以把旧数据导出成现在的 JSON 格式，不依赖 Supabase SDK，直接用 node 运行。

先用 `--dry-run` 看一眼会迁移多少条：

```bash
SUPABASE_URL=https://xxx.supabase.co \
SUPABASE_ANON_KEY=<anon key> \
SUPABASE_EMAIL=you@example.com \
SUPABASE_PASSWORD=<密码> \
node scripts/migrate-from-supabase.mjs --dry-run
```

确认无误后去掉 `--dry-run`，数据会写到 `data/calendar.json`；加 `--push` 可直接提交到 GitHub 数据仓库（远端已有数据时需要再加 `--force`）：

```bash
... node scripts/migrate-from-supabase.mjs --push
```

说明：

- 用邮箱密码登录时，RLS 会自动只返回你自己的数据。也可以改用 `SUPABASE_SERVICE_ROLE_KEY`（绕过 RLS），此时若项目里有多个用户需要用 `--user-id=<uuid>` 指定。
- 旧表没有「同一天同一活动唯一」的约束，脚本会保留最早的一条，其余重复项会打印出来并跳过。
- 指向已删除活动的记录会保留，但清空其 `activityId`。

## REST API

- `GET /api/activities`
- `POST /api/activities`
- `PUT /api/activities`
- `DELETE /api/activities?id=...`
- `GET /api/entries?month=YYYY-MM`
- `POST /api/entries`
- `GET /api/entries/date/YYYY-MM-DD`
- `PUT /api/entries/:id`
- `DELETE /api/entries/:id`
- `GET /api/stats?activityId=<uuid>`
- `GET /api/health`

## 实现说明

- `CalendarRepository` 接口由 `JsonCalendarRepository` 实现，持久化目标通过 `StoreAdapter` 注入。
- `src/lib/json-store.ts` 提供三种适配器：`GitHubStoreAdapter`（线上）、`LocalFileStoreAdapter`（本地）、`MemoryStoreAdapter`（测试）。
- 读取有 5 秒的进程内缓存，避免单次页面加载重复请求 GitHub API。
- 写入使用 GitHub 的 `sha` 做乐观并发控制，发生冲突时自动重读并重试一次。
- 数据量级假设为个人使用（数千条以内），每次操作读写整个 JSON 文件。

## 技术栈

- Next.js 15
- TypeScript
- GitHub Contents API（数据存储）
- dayjs
- Vitest
- Zod
