#!/bin/bash

# 停止代理检测器前后端服务

echo "==================================="
echo "   停止代理订阅检测器服务"
echo "==================================="

echo ""
echo "🔍 查找运行中的服务..."

# 查找并显示进程
WRANGLER_PIDS=$(pgrep -f "wrangler dev" 2>/dev/null)
VITE_PIDS=$(pgrep -f "vite" 2>/dev/null)
PNPM_PIDS=$(pgrep -f "pnpm dev" 2>/dev/null)

if [ -z "$WRANGLER_PIDS" ] && [ -z "$VITE_PIDS" ] && [ -z "$PNPM_PIDS" ]; then
    echo "   没有找到运行中的服务"
else
    echo ""
    echo "找到以下进程:"
    [ ! -z "$WRANGLER_PIDS" ] && echo "   Worker进程: $WRANGLER_PIDS"
    [ ! -z "$VITE_PIDS" ] && echo "   前端进程: $VITE_PIDS"
    [ ! -z "$PNPM_PIDS" ] && echo "   pnpm进程: $PNPM_PIDS"
fi

echo ""
echo "🛑 停止所有服务..."

# 停止进程
pkill -f "wrangler dev" 2>/dev/null
pkill -f "vite" 2>/dev/null
pkill -f "pnpm dev" 2>/dev/null

# 等待进程退出
sleep 2

# 强制释放端口
echo ""
echo "🔓 释放端口..."

# 释放8787端口 (Worker)
if lsof -Pi :8787 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "   释放端口 8787..."
    lsof -ti:8787 | xargs kill -9 2>/dev/null
fi

# 释放8888端口 (前端)
if lsof -Pi :8888 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "   释放端口 8888..."
    lsof -ti:8888 | xargs kill -9 2>/dev/null
fi

# 释放5173端口 (备用前端端口)
if lsof -Pi :5173 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "   释放端口 5173..."
    lsof -ti:5173 | xargs kill -9 2>/dev/null
fi

# 清理残留的esbuild进程
pkill -f "esbuild" 2>/dev/null

echo ""
echo "📋 检查端口状态..."

# 检查端口是否已释放
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "   ⚠️  端口 $port 仍被占用"
        lsof -i :$port | grep LISTEN
        return 1
    else
        echo "   ✅ 端口 $port 已释放"
        return 0
    fi
}

check_port 8787
check_port 8888
check_port 5173

echo ""
echo "==================================="
echo "✅ 服务停止完成！"
echo "==================================="
