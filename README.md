# 订阅链接有效性检查器

一个基于 Cloudflare Workers 和 React 的代理订阅链接有效性检测工具，专门针对 V2RayN 客户端优化。

## ✨ 特性

- 🎯 **专为 V2RayN 优化** - 使用正确的 User-Agent 绕过订阅服务限制
- 🚀 **快速检测** - 基于 Cloudflare Workers 全球边缘节点
- 🎨 **现代化界面** - React + shadcn/ui + Tailwind CSS
- 📋 **便捷复制** - 支持单个/批量复制有效链接
- 📱 **响应式设计** - 完美支持移动端
- 🆓 **完全免费** - 利用免费的云服务部署
- ⚡ **实时检测** - 区分有效/无效链接，显示内容大小和节点信息

## 🔧 技术栈

- **前端**: React + TypeScript + Vite + shadcn/ui + Tailwind CSS
- **后端**: Cloudflare Workers + TypeScript  
- **部署**: Vercel (前端) + Cloudflare Workers (后端)
- **图标**: Lucide Icons

## 🌐 在线演示

- **前端应用**: https://proxychecker.caigq.site
- **API 后端**: https://proxycheckerapi.caigq.site

## 📁 项目结构

```
proxy-checker/
├── frontend/          # React 前端应用
│   ├── src/
│   │   ├── components/   # UI 组件
│   │   ├── lib/         # 工具函数
│   │   └── App.tsx      # 主应用组件
│   └── package.json
├── worker/           # Cloudflare Worker 后端
│   ├── src/
│   │   └── index.ts    # Worker 主文件
│   ├── wrangler.toml   # Worker 配置
│   └── package.json
└── README.md
```

## 本地开发

### 前置要求

- Node.js 20.19+
- pnpm
- Cloudflare 账号（用于部署 Worker）
- Vercel CLI（可选，用于部署前端）

### 安装依赖

```bash
# 安装前端依赖
cd frontend
pnpm install

# 安装 Worker 依赖
cd ../worker
pnpm install
```

### 启动开发服务器

1) 启动 Worker（8787）：
```bash
cd worker
pnpm dev
```

2) 启动前端（8888）：
```bash
cd frontend
pnpm dev
```

## 部署

### 部署 Cloudflare Worker（后端）

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

- 建议在 Cloudflare 面板为 Worker 绑定自定义域名，例如：`proxycheckerapi.caigq.site`

### 部署前端（Vercel）

更新 `frontend/src/App.tsx` 中生产环境的 API：
```ts
const WORKER_URL = import.meta.env.DEV
  ? 'http://localhost:8787'
  : 'https://你的自定义域名';
```

构建并部署：
```bash
cd frontend
pnpm build
vercel --prod
```

如果你使用其他平台（Netlify、Cloudflare Pages 等），请将 `dist/` 作为静态输出目录即可。

## API 接口

### 检查订阅链接有效性

- 方法：`POST /api/parse`
- 描述：批量检查订阅链接是否可访问，并尝试判断是否包含订阅节点（不解析节点具体内容）。系统会优先使用 `v2rayN` 的 UA 进行请求，必要时做多策略重试。

请求体（支持单个或多个）：
```json
{
  "urls": [
    "https://example.com/subscribe1",
    "https://example.com/subscribe2"
  ]
}
```

响应示例：
```json
{
  "valid": [
    {
      "url": "https://example.com/subscribe1",
      "contentLength": 16344,
      "hasNodes": true
    }
  ],
  "invalid": [
    {
      "url": "https://example.com/subscribe2",
      "error": "403 - 访问被拒绝（可能来源限制/需要鉴权）"
    }
  ],
  "summary": {
    "total": 2,
    "valid": 1,
    "invalid": 1
  }
}
```

## 支持与说明

- 当前检测逻辑不解析具体节点，仅判断订阅链接是否可访问，并尝试识别是否包含常见的节点协议（vmess/vless/trojan/ss、Clash YAML 等）。
- 某些订阅服务对 `User-Agent` 有严格限制，仅允许 V2RayN 等特定客户端访问；本项目已内置 `v2rayN` UA 优先策略。
- 如果订阅服务屏蔽 Cloudflare 边缘出口 IP，可能仍然返回 403。建议绑定自定义域名和来源，或改用你自有出口的后端进行检测。

## 注意事项

1. **V2RayN 专用**：当前仅面向 V2RayN 订阅链接场景做了优化（UA 策略）。
2. **Workers 限制**：无法进行 TCP 层探测；有效性仅代表“可以 HTTP 获取到订阅内容”。
3. **超时与重试**：默认超时 5s，403 会尝试更换 UA/防缓存参数做有限次重试。
4. **并发**：批量请求时做了简单的并发与节流控制，避免超时。
5. **CORS**：Worker 已配置 CORS，允许所有来源访问。

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

如果你遇到问题或有改进建议，请在 GitHub 上创建 Issue。

## 相关项目

- [V2RayN](https://github.com/2dust/v2rayN) - 最受欢迎的 V2Ray Windows/Linux 客户端
- [Cloudflare Workers](https://workers.cloudflare.com/) - 无服务器边缘计算平台
- [shadcn/ui](https://ui.shadcn.com/) - 现代化 React UI 组件库

---

<div align="center">

🔗 **简单、高效、可靠的订阅链接检查器**

Created with ❤️ using React and Cloudflare Workers

</div>
