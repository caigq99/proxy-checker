#!/bin/bash

# 检查代理检测器服务状态

echo "==================================="
echo "   代理订阅检测器服务状态"
echo "==================================="

echo ""
echo "📋 端口状态检查:"
echo ""

# 检查端口函数
check_service() {
    local port=$1
    local service=$2
    
    echo -n "   $service (端口 $port): "
    
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "✅ 运行中"
        echo -n "      进程: "
        lsof -i :$port | grep LISTEN | awk '{print $1, $2}' | tail -1
    else
        echo "❌ 未运行"
    fi
}

check_service 8787 "Worker后端"
check_service 8888 "前端应用"

echo ""
echo "📊 进程状态:"
echo ""

# 检查相关进程
echo -n "   Wrangler进程: "
if pgrep -f "wrangler dev" >/dev/null 2>&1; then
    count=$(pgrep -f "wrangler dev" | wc -l | tr -d ' ')
    echo "✅ $count 个进程运行中"
else
    echo "❌ 未运行"
fi

echo -n "   Vite进程: "
if pgrep -f "vite" >/dev/null 2>&1; then
    count=$(pgrep -f "vite" | wc -l | tr -d ' ')
    echo "✅ $count 个进程运行中"
else
    echo "❌ 未运行"
fi

echo -n "   pnpm dev进程: "
if pgrep -f "pnpm dev" >/dev/null 2>&1; then
    count=$(pgrep -f "pnpm dev" | wc -l | tr -d ' ')
    echo "✅ $count 个进程运行中"
else
    echo "❌ 未运行"
fi

echo ""
echo "🔗 服务地址:"
echo ""

# 检查服务是否可访问
if lsof -Pi :8787 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "   Worker API: http://localhost:8787"
    # 测试API健康检查
    if curl -s http://localhost:8787/api/health >/dev/null 2>&1; then
        echo "      健康检查: ✅ 正常"
    else
        echo "      健康检查: ⚠️  无响应"
    fi
else
    echo "   Worker API: 未启动"
fi

if lsof -Pi :8888 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "   前端应用: http://localhost:8888"
else
    echo "   前端应用: 未启动"
fi

echo ""
echo "==================================="

# 根据状态给出建议
if ! lsof -Pi :8787 -sTCP:LISTEN -t >/dev/null 2>&1 || ! lsof -Pi :8888 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo ""
    echo "💡 提示: 服务未完全启动"
    echo "   运行 ./start.sh 启动所有服务"
else
    echo ""
    echo "✅ 所有服务运行正常"
fi

echo "===================================" 
