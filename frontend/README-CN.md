# Proxy Checker 前端

基于 React + TypeScript + Vite 的代理订阅检测器前端。

## 🚀 快速开始

### 安装依赖

```bash
pnpm install
```

### 启动开发服务器

```bash
pnpm dev
```

应用将在 **http://localhost:8888** 启动

## 📋 端口配置

前端默认运行在端口 **8888**。

端口配置位于 `vite.config.ts`：

```typescript
server: {
  port: 8888,
  strictPort: true, // 端口被占用时会报错
}
```

如需修改端口，请编辑 `vite.config.ts` 文件中的 `port` 值。

## 🔧 后端配置

确保 Cloudflare Worker 后端在 **http://localhost:8787** 运行。

如需修改后端地址，请编辑 `src/App.tsx` 中的 `WORKER_URL` 变量：

```typescript
const WORKER_URL = import.meta.env.DEV 
  ? 'http://localhost:8787'  // 开发环境
  : 'https://your-worker.workers.dev' // 生产环境
```

## 📦 构建部署

### 构建生产版本

```bash
pnpm build
```

构建产物将生成在 `dist` 目录。

### 预览生产版本

```bash
pnpm preview
```

## 🎨 技术栈

- React 19
- TypeScript 5
- Vite 7
- Tailwind CSS 3
- shadcn/ui 组件
- Lucide 图标

## ✨ 功能特性

- 支持多个订阅链接同时解析
- 自动去重节点
- 显示节点来源
- 批量检测节点连通性
- 实时显示检测状态
- 响应式设计
