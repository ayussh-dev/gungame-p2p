#!/usr/bin/env python3
"""
GunGame P2P - Run Script
Launches the signaling server and serves the frontend.
"""

import subprocess
import sys
import os
import time
import webbrowser
import threading
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path


def install_node_deps():
    """Install npm dependencies for signaling server."""
    signaling_dir = Path(__file__).parent / "signaling-server"
    if not (signaling_dir / "node_modules").exists():
        print("📦 Installing signaling server dependencies...")
        result = subprocess.run(["npm", "install"], cwd=signaling_dir)
        if result.returncode != 0:
            print("❌ Failed to install dependencies")
            return False
        print("✅ Dependencies installed")
    return True


def start_signaling_server():
    """Start the WebSocket signaling server."""
    signaling_dir = Path(__file__).parent / "signaling-server"
    print("🚀 Starting signaling server on ws://localhost:3001...")
    return subprocess.Popen(
        ["node", "server.js"],
        cwd=signaling_dir,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1
    )


def start_web_server(port=3000):
    """Start the HTTP server for the frontend."""
    game_dir = Path(__file__).parent
    os.chdir(game_dir)

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(game_dir), **kwargs)

        def log_message(self, format, *args):
            pass  # Suppress default log

    server = HTTPServer(("", port), Handler)
    print(f"🌐 Starting web server on http://localhost:{port}...")
    return server


def print_server_output(process, prefix):
    """Print output from a subprocess."""
    for line in process.stdout:
        print(f"[{prefix}] {line.rstrip()}")


def main():
    print("=" * 60)
    print("🎯 GunGame P2P - Browser Tactical Shooter")
    print("=" * 60)
    print()

    # Check for Node.js
    try:
        subprocess.run(["node", "--version"], capture_output=True, check=True)
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("❌ Node.js not found. Please install Node.js 18+ first.")
        print("   Download from: https://nodejs.org/")
        return 1

    # Install dependencies
    if not install_node_deps():
        return 1

    print()

    # Start signaling server
    signaling_proc = start_signaling_server()

    # Start web server
    web_server = start_web_server(3000)

    # Print signaling output in background
    output_thread = threading.Thread(
        target=print_server_output,
        args=(signaling_proc, "SIGNAL"),
        daemon=True
    )
    output_thread.start()

    # Wait a moment for servers to start
    time.sleep(2)

    print()
    print("✅ Servers running!")
    print("   📡 Signaling: ws://localhost:3001")
    print("   🌐 Game:      http://localhost:3000")
    print()
    print("🎮 Open http://localhost:3000 in multiple tabs to test")
    print("   Or share the link with friends on same network!")
    print()
    print("Press Ctrl+C to stop")
    print("=" * 60)

    # Open browser
    try:
        webbrowser.open("http://localhost:3000")
    except:
        pass

    try:
        # Run web server (blocking)
        web_server.serve_forever()
    except KeyboardInterrupt:
        print("\n🛑 Shutting down...")
    finally:
        signaling_proc.terminate()
        web_server.shutdown()
        print("✅ Stopped")


if __name__ == "__main__":
    sys.exit(main())