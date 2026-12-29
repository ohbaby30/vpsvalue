<div align="center">

# VPS 剩余价值计算器

**零数据库、支持 Cloudflare Workers 免费托管与 Docker 部署的 VPS 剩余价值计算器**

支持 11 种货币与 7 种付款周期 · 自动汇率与离线兜底 · 一键生成可直接嵌入论坛的票券风格 SVG 分享卡片

[功能特性](#功能特性) · [Cloudflare Workers + GitHub](#cloudflare-workers--github) · [Docker Compose](#docker-compose) · [计算规则](#计算规则)

<br>

![VPS 剩余价值票券风格 SVG 分享卡片预览](card.svg)

<sub>内置 `/card` 接口生成的票券风格 SVG 分享卡片（点击分享自动复制 Markdown 图片链接）</sub>

</div>

## 功能特性

- **多货币与多周期计算**：支持 11 种常用货币与 7 种付款周期，自动拉取实时汇率并支持手动覆写。
- **SVG 票券分享卡片**：一键生成动态 SVG 剩余价值卡片并弹出预览，自动复制 Markdown 图片链接用于论坛或文档引用，卡片底部自动标注当前部署域名。
- **零外部前端依赖**：纯原生 HTML、CSS 与 JavaScript，不加载第三方字体、脚本或样式，支持系统字体与原生日期控件。
- **双部署形态，零数据库维护**：支持 Cloudflare Workers（配合 Cache API 缓存汇率 6 小时）与 Docker Compose（Node.js 内存缓存）两种部署方式，无需配置数据库、KV 或应用 API Key。

## Cloudflare Workers + GitHub

1. 在 Cloudflare 的 **Workers & Pages → Create application → Import a repository** 选择本仓库。
2. Worker 名称填写 **vpsvalue**（与 `wrangler.jsonc` 保持一致）。
3. 生产分支选择 **main**，根目录留空，构建命令留空，部署命令填写 **npx wrangler deploy**。
4. 点击 **Save and Deploy**，部署完成后即可访问 Cloudflare 分配的 `workers.dev` 地址或自定义域名。

无需配置环境变量、数据库、KV 或应用 API Key。GitHub 与 Cloudflare 的部署授权均在平台界面完成，请勿将 Token 写入仓库。后续合入 `main` 分支的提交将由已关联的 Cloudflare 项目自动部署。

网页与静态资源由 Workers Assets 托管；Worker 提供 `/api/rates`、`/card` 与 `/health` 接口。汇率响应在 Cloudflare Cache API 中缓存 6 小时（按边缘数据中心生效）；分享卡片按 `Asia/Shanghai` 时区的生成当天计算。

本地开发需要 Node.js 22.19 或更高版本：

```bash
npm ci
npm run dev
```

## Docker Compose

仓库同时提供基于 Node.js 的 Docker 部署方案：

```bash
docker compose up -d --build
```

默认仅监听 `127.0.0.1:18086`。如需自定义端口、监听地址或卡片展示域名，请将 `.env.example` 复制为 `.env` 并修改后再启动。

## 计算规则

- 年付周期按 365.25 天折算，其余周期按对应比例或倍数换算。
- 到期当天计入剩余天数，不对剩余价值设置总价上限。
- 分享链接不包含用户手动选择的交易日期，SVG 卡片按生成当天实时计算。
- 上游汇率发布日期超过 7 天时按获取失败处理，并自动回退至页面注明的备用估算值（汇率仅供折算参考）。

上游汇率数据源自 [Currency API](https://github.com/fawazahmed0/exchange-api)（CC0 协议）。
