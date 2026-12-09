"""Rend promo/index.html en MP4 1080p (30 i/s), image par image, sans IA.

Usage : python promo/render.py [sortie.mp4]
Nécessite : pip install playwright imageio-ffmpeg ; python -m playwright install chromium
"""
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

FPS = 30
HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "teachinenglish-promo.mp4"


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")  # Edge déjà installé sous Windows
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        page.goto((HERE / "index.html").as_uri(), wait_until="load")
        page.evaluate("document.fonts.ready")
        total = page.evaluate("window.TOTAL")
        frames = int(total * FPS)

        cmd = [
            imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
            "-f", "image2pipe", "-framerate", str(FPS), "-i", "-",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium",
            "-movflags", "+faststart", str(OUT),
        ]
        enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for i in range(frames):
            page.evaluate(f"window.seek({i / FPS})")
            enc.stdin.write(page.screenshot(type="jpeg", quality=92))
            if i % FPS == 0:
                print(f"{i // FPS:>2} s / {int(total)} s", flush=True)
        enc.stdin.close()
        enc.wait()
        browser.close()
    print(f"Vidéo : {OUT}")


if __name__ == "__main__":
    main()
