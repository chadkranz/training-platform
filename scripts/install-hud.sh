#!/bin/bash

set -e

echo "=============================================="
echo "Stratum Training Platform - HUD Installer"
echo "=============================================="
echo ""

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LUA_DIR="$SCRIPT_DIR/../lua"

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

get_xplane_path() {
    local default_path=""

    case $(detect_os) in
        macos)
            default_path="$HOME/Library/Application Support/X-Plane 12"
            ;;
        linux)
            default_path="$HOME/.x-plane/X-Plane 12"
            ;;
        windows)
            default_path="$HOME/AppData/Local/X-Plane 12"
            ;;
    esac

    echo "${1:-$default_path}"
}

validate_xplane_path() {
    local path="$1"

    if [[ ! -d "$path" ]]; then
        return 1
    fi

    if [[ ! -d "$path/Resources/plugins/FlyWithLua" ]]; then
        return 1
    fi

    if [[ ! -d "$path/Resources/plugins/FlyWithLua/Scripts" ]]; then
        return 1
    fi

    return 0
}

install_macos_linux() {
    local xplane_path="$1"

    echo "Installing HUD to: $xplane_path/Resources/plugins/FlyWithLua/Scripts/"
    echo ""

    mkdir -p "$xplane_path/Resources/plugins/FlyWithLua/Scripts"

    cp "$LUA_DIR/stratum-hud.lua" "$xplane_path/Resources/plugins/FlyWithLua/Scripts/"

    echo "✓ HUD installed successfully!"
    echo ""
    echo "Files copied:"
    ls -la "$xplane_path/Resources/plugins/FlyWithLua/Scripts/" | grep -E "(stratum|compatible)" || true
}

install_windows() {
    local xplane_path="$1"

    echo "Installing HUD to: $xplane_path\\Resources\\plugins\\FlyWithLua\\Scripts\\"
    echo ""

    if [[ ! -d "$xplane_path\\Resources\\plugins\\FlyWithLua\\Scripts" ]]; then
        echo "Creating Scripts directory..."
        mkdir -p "$xplane_path\\Resources\\plugins\\FlyWithLua\\Scripts"
    fi

    cp "$LUA_DIR/stratum-hud.lua" "$xplane_path/Resources/plugins/FlyWithLua/Scripts/"

    echo "HUD installed successfully!"
    echo ""
    echo "Files copied:"
    dir "$xplane_path\\Resources\\plugins\\FlyWithLua\\Scripts" | findstr "stratum"
}

print_instructions() {
    echo ""
    echo "=============================================="
    echo "Setup Complete!"
    echo "=============================================="
    echo ""
    echo "Next steps:"
    echo ""
    echo "1. Start X-Plane 12"
    echo "2. Enable FlyWithLua plugin:"
    echo "   Settings > Plugins > FlyWithLua > Enable All"
    echo ""
    echo "3. Reload Lua scripts:"
    echo "   Settings > Plugins > FlyWithLua > Reload all Lua scripts"
    echo ""
    echo "4. The HUD should appear at the top of your display"
    echo ""
    echo "5. Start the training platform:"
    echo "   npm run dev"
    echo ""
    echo "=============================================="
}

main() {
    local custom_path="${1:-}"

    if [[ -n "$custom_path" ]]; then
        echo "Using custom X-Plane path: $custom_path"
    fi

    local xplane_path
    xplane_path=$(get_xplane_path "$custom_path")

    echo "Detected X-Plane path: $xplane_path"
    echo ""

    if ! validate_xplane_path "$xplane_path"; then
        echo "⚠ X-Plane installation not found at: $xplane_path"
        echo ""
        echo "Please provide the correct path to your X-Plane 12 installation:"
        echo "  $0 /path/to/X-Plane-12"
        echo ""
        echo "Common paths:"
        case $(detect_os) in
            macos)
                echo "  macOS: ~/Library/Application\\ Support/X-Plane\\ 12"
                ;;
            linux)
                echo "  Linux: ~/.x-plane/X-Plane\\ 12"
                ;;
            windows)
                echo "  Windows: C:\\Users\\%USERNAME%\\AppData\\Local\\X-Plane\\ 12"
                ;;
        esac
        exit 1
    fi

    echo "✓ Valid X-Plane installation found"
    echo ""

    case $(detect_os) in
        macos|linux)
            install_macos_linux "$xplane_path"
            ;;
        windows)
            install_windows "$xplane_path"
            ;;
        *)
            echo "ERROR: Unsupported operating system"
            exit 1
            ;;
    esac

    print_instructions
}

main "$@"
