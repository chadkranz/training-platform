#!/bin/bash

set -e

echo "=============================================="
echo "Stratum Training Platform - Stop Script"
echo "=============================================="
echo ""

stop_node() {
    echo "Stopping Node.js processes..."

    if pgrep -f "tsx watch src/server.ts" > /dev/null; then
        pkill -f "tsx watch src/server.ts" || true
        echo "✓ Development server stopped"
    fi

    if pgrep -f "node dist/server.js" > /dev/null; then
        pkill -f "node dist/server.js" || true
        echo "✓ Production server stopped"
    fi
}

stop_redis() {
    local stop_redis_container=false

    if command -v docker &> /dev/null; then
        if docker ps --format '{{.Names}}' | grep -q "stratum-redis"; then
            echo "Stopping Redis container..."
            docker stop stratum-redis > /dev/null || true
            echo "✓ Redis container stopped"
            stop_redis_container=true
        fi
    fi

    if command -v redis-cli &> /dev/null; then
        if redis-cli ping &> /dev/null 2>/dev/null; then
            if [[ "$stop_redis_container" == "false" ]]; then
                echo "Stopping Redis service..."
                case $(detect_os) in
                    macos)
                        brew services stop redis 2>/dev/null || true
                        ;;
                    linux)
                        sudo systemctl stop redis 2>/dev/null || true
                        ;;
                esac
                echo "✓ Redis service stopped"
            fi
        fi
    fi
}

detect_os() {
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "macos"
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        echo "linux"
    elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
        echo "windows"
    else
        echo "unknown"
    fi
}

main() {
    stop_node
    stop_redis

    echo ""
    echo "=============================================="
    echo "All services stopped!"
    echo "=============================================="
}

main "$@"
