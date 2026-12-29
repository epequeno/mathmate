set shell := ["bash", "-euo", "pipefail", "-c"]

default: list

# List available recipes
list:
    @just --list

# Install frontend dependencies into mathmate/node_modules
frontend-install:
    cd mathmate && if [ ! -d node_modules ]; then npm ci; fi

# Build the frontend SPA into mathmate/dist
frontend-build: frontend-install
    cd mathmate && npm run build

# Run frontend unit tests
frontend-test: frontend-install
    cd mathmate && npm test

# Type-check Rust sources
rust-check:
    cd mathmate/src-tauri && cargo check

# Build the Tauri release binary (frontend embedded, no OS bundles)
desktop-build: frontend-install
    cd mathmate && npm run tauri build -- --no-bundle

# Build Tauri OS packages (deb, rpm, AppImage, etc. for the host OS)
bundle: frontend-install
    cd mathmate && npm run tauri build

# Build only the Debian/Ubuntu package
bundle-deb: frontend-install
    cd mathmate && npm run tauri build -- --bundles deb

# Build only the AppImage
bundle-appimage: frontend-install
    cd mathmate && npm run tauri build -- --bundles appimage

# Run the release binary from the build tree
run: desktop-build
    bash packaging/run.sh

# Install MathMate for the current user (binary, launcher, desktop entry, icons)
install-desktop: desktop-build
    bash packaging/install.sh

# Remove the user install created by install-desktop (config and data are kept)
uninstall-desktop:
    bash packaging/install.sh --uninstall

# Run frontend build, frontend tests and Rust check
check: frontend-install
    cd mathmate && npm run build && npm test && cd src-tauri && cargo check

# Validate packaging shell scripts
check-packaging:
    bash -n packaging/run.sh packaging/install.sh packaging/tests/scripts.sh
    bash packaging/tests/scripts.sh
