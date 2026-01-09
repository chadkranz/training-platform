#!/bin/bash

set -e

echo "=============================================="
echo "Stratum Training Platform - Start Script"
echo "=============================================="
echo ""

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR/.."

cd "$PROJECT_DIR"

check_redis() {
    echo "Checking Redis connection..."

    if command -v redis-cli &> /dev/null; then
        if redis-cli ping &> /dev/null; then
            echo "✓ Redis is running"
            return 0
        fi
    fi

    if command -v nc &> /dev/null; then
        if nc -z localhost 6379 2>/dev/null; then
            echo "✓ Redis is running"
            return 0
        fi
    fi

    echo "⚠ Redis not detected"
    echo "  The platform will use in-memory storage"
    echo "  Install Redis for full functionality:"
    echo "    ./scripts/install-redis.sh"
    echo ""

    export USE_MOCK_REDIS=true
    return 0
}

check_prisma() {
    echo "Checking database..."

    if [[ ! -f "$PROJECT_DIR/prisma/dev.db" ]]; then
        echo "Creating database..."
        npx prisma db push || {
            echo "⚠ Database creation failed"
            echo "  Running with minimal schema..."
        }
    else
        echo "✓ Database exists"
    fi
}

start_server() {
    echo ""
    echo "Starting Stratum Training Platform..."
    echo ""

    npm run dev
}

main() {
    check_redis
    check_prisma
    start_server
}

main "$@"
