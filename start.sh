#!/bin/bash

# 启动代理检测器前后端服务

echo "==================================="
echo "   代理订阅检测器启动脚本"
echo "==================================="

# 检查是否安装了pnpm
if ! command -v pnpm &> /dev/null; then
    echo "❌ 错误: 请先安装 pnpm"
    exit 1
fi

# 清理函数
cleanup() {
    echo ""
    echo "🛑 正在停止所有服务..."
    
    # 杀死相关进程
    pkill -f "wrangler dev" 2>/dev/null
    pkill -f "vite" 2>/dev/null
    pkill -f "pnpm dev" 2>/dev/null
    
    # 等待进程完全退出
    sleep 2
    
    # 强制释放端口
    lsof -ti:8787 | xargs kill -9 2>/dev/null
    lsof -ti:8888 | xargs kill -9 2>/dev/null
    lsof -ti:5173 | xargs kill -9 2>/dev/null
    
    echo "✅ 清理完成"
}

# 设置退出时清理
trap cleanup EXIT INT TERM

# 启动前先清理
echo "🧹 清理现有服务..."
cleanup

# 检查端口是否被占用
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "❌ 端口 $port 仍被占用"
        echo "   占用进程:"
        lsof -i :$port | grep LISTEN
        return 1
    else
        echo "✅ 端口 $port 已释放"
        return 0
    fi
}

echo ""
echo "📋 检查端口状态..."
check_port 8787 || exit 1
check_port 8888 || exit 1

# 获取项目根目录
PROJECT_ROOT="$(cd "$(dirname "$0")" && pwd)"

# 启动Worker后端
echo ""
echo "1️⃣ 启动 Worker 后端 (端口: 8787)..."
cd "$PROJECT_ROOT/worker"
echo "   执行: pnpm dev"
pnpm dev &
WORKER_PID=$!
echo "   ✅ Worker 进程 PID: $WORKER_PID"

# 等待Worker启动
echo "   等待Worker启动..."
sleep 3

# 检查Worker是否启动成功
if ! lsof -Pi :8787 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "❌ Worker 启动失败"
    exit 1
fi
echo "   ✅ Worker 已启动"

# 启动前端
echo ""
echo "2️⃣ 启动前端应用 (端口: 8888)..."
cd "$PROJECT_ROOT/frontend"
echo "   执行: pnpm dev"
pnpm dev &
FRONTEND_PID=$!
echo "   ✅ 前端进程 PID: $FRONTEND_PID"

# 等待前端启动
echo "   等待前端启动..."
sleep 3

# 检查前端是否启动成功
if ! lsof -Pi :8888 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "❌ 前端启动失败"
    kill $WORKER_PID 2>/dev/null
    exit 1
fi
echo "   ✅ 前端已启动"

echo ""
echo "==================================="
echo "✅ 服务启动完成！"
echo ""
echo "📝 访问地址:"
echo "   前端: http://localhost:8888"
echo "   Worker API: http://localhost:8787"
echo ""
echo "🛑 停止服务:"
echo "   按 Ctrl+C 或运行: ./stop.sh"
echo "==================================="
echo ""
echo "🔍 查看日志:"
echo "   Worker日志在终端中显示"
echo "   前端日志在终端中显示"
echo ""

# 等待进程
wait $WORKER_PID $FRONTEND_PID
