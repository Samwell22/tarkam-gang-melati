#!/usr/bin/env python3
"""Regenerate screenshots/ from the real game via headless Chrome.

Reads shots.json, serves game/ via python http.server on 8902,
screenshots each ?shot= URL at 1280x720, converts to JPEG quality 85.
Verifies size <= 256 KiB each.
"""
import json, os, subprocess, sys

CHROME = "/home/hatch/workspace/custom-connectors/custom.chrome-devtools/browsers/chrome-headless-shell/linux-158.0.8127.107/chrome-headless-shell-linux64/chrome-headless-shell"
GAME = "/home/hatch/workspace/makefun/soccer-game"
PORT = "8902"
BASE = f"http://127.0.0.1:{PORT}"

shots = json.load(open(os.path.join(GAME, "shots.json")))
os.makedirs("/tmp/shots-soccer", exist_ok=True)
from PIL import Image

server = subprocess.Popen([sys.executable, "-m", "http.server", PORT,
                           "--directory", os.path.join(GAME, "game")],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    import time
    time.sleep(1.0)
    for shot in shots:
        name, query = shot["name"], shot["query"]
        png = f"/tmp/shots-soccer/{name}.png"
        out = os.path.join(GAME, "screenshots", name)
        r = subprocess.run([CHROME, "--headless", "--disable-gpu", "--no-sandbox",
                            "--hide-scrollbars", "--window-size=1280,720",
                            "--virtual-time-budget=5000", f"--screenshot={png}",
                            BASE + "/" + query],
                           capture_output=True, text=True, timeout=120)
        if not os.path.exists(png):
            print("FAIL", name, r.stdout, r.stderr); sys.exit(1)
        Image.open(png).convert("RGB").save(out, "JPEG", quality=85)
        size = os.path.getsize(out)
        print(name, size, "bytes", "OK" if size <= 256 * 1024 else "TOO BIG")
        assert size <= 256 * 1024, name
finally:
    server.terminate()
print("all screenshots done")
