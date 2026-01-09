#!/bin/bash

set -e

echo "=============================================="
echo "Stratum Training Platform - Redis Installer"
echo "=============================================="
echo ""

detect_os() {
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "macos"
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        if command -v apt-get &> /dev/null; then
            echo "debian"
        elif command -v yum &> /dev/null; then
            echo "rhel"
        else
            echo "unknown"
        fi
    elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
        echo "windows"
    else
        echo "unknown"
    fi
}

install_macos() {
    echo "Detected: macOS"

    if command -v docker &> /dev/null; then
        echo ""
        echo "Starting Redis via Docker..."
        if docker ps -a --format '{{.Names}}' | grep -q "stratum-redis"; then
            if docker ps --format '{{.Names}}' | grep -q "stratum-redis"; then
                echo "Redis container already running"
            else
                echo "Starting existing Redis container..."
                docker start stratum-redis
            fi
        else
            echo "Creating and starting new Redis container..."
            docker run -d -p 6379:6379 --name stratum-redis redis:alpine
        fi
        echo ""
        echo "✓ Redis running on localhost:6379"
    elif command -v brew &> /dev/null; then
        echo ""
        echo "Installing Redis via Homebrew..."
        brew install redis
        echo ""
        echo "Starting Redis..."
        brew services start redis
        echo ""
        echo "✓ Redis installed and running"
    else
        echo ""
        echo "ERROR: Neither Docker nor Homebrew found."
        echo "Please install Docker or Homebrew first:"
        echo "  Docker: https://docker.com"
        echo "  Homebrew: https://brew.sh"
        exit 1
    fi
}

install_debian() {
    echo "Detected: Debian/Ubuntu"

    if command -v docker &> /dev/null; then
        echo ""
        echo "Starting Redis via Docker..."
        if docker ps -a --format '{{.Names}}' | grep -q "stratum-redis"; then
            if docker ps --format '{{.Names}}' | grep -q "stratum-redis"; then
                echo "Redis container already running"
            else
                echo "Starting existing Redis container..."
                docker start stratum-redis
            fi
        else
            echo "Creating and starting new Redis container..."
            docker run -d -p 6379:6379 --name stratum-redis redis:alpine
        fi
        echo ""
        echo "✓ Redis running on localhost:6379"
    else
        echo ""
        echo "Installing Redis via apt..."
        sudo apt-get update
        sudo apt-get install -y redis-server
        echo ""
        echo "Starting Redis..."
        sudo systemctl start redis
        echo ""
        echo "✓ Redis installed and running"
    fi
}

install_rhel() {
    echo "Detected: RHEL/CentOS/Fedora"

    if command -v docker &> /dev/null; then
        echo ""
        echo "Starting Redis via Docker..."
        if docker ps -a --format '{{.Names}}' | grep -q "stratum-redis"; then
            if docker ps --format '{{.Names}}' | grep -q "stratum-redis"; then
                echo "Redis container already running"
            else
                echo "Starting existing Redis container..."
                docker start stratum-redis
            fi
        else
            echo "Creating and starting new Redis container..."
            docker run -d -p 6379:6379 --name stratum-redis redis:alpine
        fi
        echo ""
        echo "✓ Redis running on localhost:6379"
    else
        echo ""
        echo "Installing Redis via yum..."
        sudo yum install -y redis
        echo ""
        echo "Starting Redis..."
        sudo systemctl start redis
        echo ""
        echo "✓ Redis installed and running"
    fi
}

install_windows() {
    echo "Detected: Windows"
    echo ""
    echo "For Windows, we recommend using Docker:"
    echo ""
    echo "1. Install Docker Desktop for Windows:"
    echo "   https://www.docker.com/products/docker-desktop"
    echo ""
    echo "2. Run this command in PowerShell or CMD:"
    echo "   docker run -d -p 6379:6379 --name stratum-redis redis:alpine"
    echo ""
    echo "Or install Redis for Windows directly:"
    echo "   https://github.com/microsoftarchive/redis/releases"
    echo ""
    echo "Note: The training platform can run without Redis"
    echo "      by setting USE_MOCK_REDIS=true in .env"
}

verify_redis() {
    echo ""
    echo "Verifying Redis connection..."

    if command -v redis-cli &> /dev/null; then
        if redis-cli ping &> /dev/null; then
            echo "✓ Redis is responding"
            redis-cli info server | head -5
            return 0
        fi
    fi

    if command -v nc &> /dev/null; then
        if nc -z localhost 6379 2>/dev/null; then
            echo "✓ Redis is listening on port 6379"
            return 0
        fi
    fi

    echo "⚠ Could not verify Redis connection"
    echo "  The service may still be starting up"
    return 0
}

main() {
    OS=$(detect_os)
    echo "Operating System: $OS"
    echo ""

    case $OS in
        macos)
            install_macos
            ;;
        debian)
            install_debian
            ;;
        rhel)
            install_rhel
            ;;
        windows)
            install_windows
            ;;
        *)
            echo "ERROR: Unsupported operating system"
            echo "Please install Redis manually or use Docker"
            exit 1
            ;;
    esac

    verify_redis

    echo ""
    echo "=============================================="
    echo "Installation complete!"
    echo "=============================================="
    echo ""
    echo "To start the training platform:"
    echo "  npm run dev"
    echo ""
    echo "Redis will be used automatically if available."
    echo "Set USE_MOCK_REDIS=true in .env to skip Redis."
}

main "$@"
