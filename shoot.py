"""Shoot the 4 TUMBLEWORKS screenshot scenes with headless Chromium.
Usage: ~/workspace/firefox_env/bin/python shoot.py
Reads shots.json, waits for window.__shotReady, saves JPEGs to screenshots/.
Prints console errors / page errors / __gameErrors for each scene.
"""
import json
import pathlib
import sys

import os

from playwright.sync_api import sync_playwright

CHROME_1255 = os.path.expanduser(
    "~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
)

ROOT = pathlib.Path.home() / "workspace" / "makefun" / "best-physics-sandbox-game-20261129-0300"
SHOTS = json.loads((ROOT / "shots.json").read_text())
OUT = ROOT / "screenshots"
OUT.mkdir(exist_ok=True)

failures = []
with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=CHROME_1255,
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errors = []

    def on_console(msg):
        if msg.type in ("error", "warning") and "favicon" not in msg.text:
            errors.append(f"console.{msg.type}: {msg.text}")

    def on_pageerror(err):
        errors.append(f"pageerror: {err}")

    page.on("console", on_console)
    page.on("pageerror", on_pageerror)

    for shot in SHOTS:
        errors.clear()
        url = f"http://localhost:8123/{shot['query']}"
        page.goto(url, wait_until="load", timeout=30000)
        try:
            page.wait_for_function("window.__shotReady === true", timeout=20000)
        except Exception as e:
            failures.append(f"{shot['name']}: __shotReady never fired ({e})")
            continue
        page.wait_for_timeout(400)
        game_errors = page.evaluate("window.__gameErrors || []")
        dest = OUT / shot["name"]
        page.screenshot(path=str(dest), type="jpeg", quality=82)
        size = dest.stat().st_size
        status = "OK" if size < 262144 else "TOO BIG"
        print(f"{shot['name']}: {size} bytes [{status}] errors={errors + game_errors}")
        if game_errors or errors:
            failures.append(f"{shot['name']}: {errors + game_errors}")
    browser.close()

if failures:
    print("FAILURES:")
    for f in failures:
        print(" -", f)
    sys.exit(1)
print("All 4 screenshots taken.")
