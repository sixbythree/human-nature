#!/usr/bin/env python3
"""Reel frames: one 1080x1920 card per show visitor, in the gardeners-gallery style.

Reads the visits from the show's Firestore (public read, see firestore.rules), keeps the ones
from one show day (New York time), and renders each card with headless Chrome: portrait,
garden title, and a "Human Nature · <label>" footer, on a transparent background with a soft
drop shadow. A copy of each on the gallery's cream color goes alongside.

  python3 tools/reel-frames.py 2026-12-18 "Winter Show · Day 1 · Dec 18" ~/Desktop/"Human Nature – Day 1 Frames"

Writes <out>/transparent/NN-title.png and <out>/on-cream/NN-title.jpg, numbered in visit order.
Needs Google Chrome and Pillow. Cards are top-aligned at the same height so a reel can cut
between them without the card jumping.
"""
import html, json, os, re, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from PIL import Image

# The public Firebase web key, read from the show's config rather than copied here.
CONFIG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "show-config.js")
API_KEY = re.search(r'apiKey:\s*"([^"]+)"', open(CONFIG).read()).group(1)
URL = "https://firestore.googleapis.com/v1/projects/human-nature-garden/databases/(default)/documents/visits"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
NY = timezone(timedelta(hours=-5))
CREAM = (247, 247, 240, 255)

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Inter:wght@400;500;600&display=swap');
html,body{margin:0;width:400px;height:711px;background:transparent;}
body{display:flex;align-items:flex-start;justify-content:center;box-sizing:border-box;padding-top:178px;font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;color:#1f2a1c;}
.card{width:318px;border-radius:24px;overflow:hidden;background:#fdfcf6;
 box-shadow:0 1px 2px rgb(30 40 20/.10),0 4px 10px rgb(30 40 20/.12),0 18px 34px rgb(30 40 20/.20),0 34px 60px -12px rgb(30 40 20/.28);}
.pic img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;}
.txt{padding:14px 20px 16px;}
h2{margin:0;font-family:Caveat,cursive;font-weight:700;font-size:40px;line-height:1;}
.foot{display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:10px;border-top:1px dashed rgb(31 42 28/.16);font-size:11px;color:#5f6b58;letter-spacing:.02em;}
.foot b{font-family:Caveat,cursive;font-size:18px;font-weight:700;color:#3f7d3a;letter-spacing:0;}
"""


def visits():
    docs, token = [], ""
    while True:
        q = f"{URL}?pageSize=100&key={API_KEY}" + (f"&pageToken={token}" if token else "")
        page = json.load(urllib.request.urlopen(q))
        docs += page.get("documents", [])
        token = page.get("nextPageToken", "")
        if not token:
            return docs


def card_html(title, img, label):
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="card">
<div class="pic"><img src="{html.escape(img)}"></div><div class="txt"><h2>{html.escape(title)}</h2>
<div class="foot"><b>Human Nature</b><span>{html.escape(label)}</span></div></div></div></body></html>"""


def render(page, png, profile):
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000",
                    "--force-device-scale-factor=2.7", "--window-size=400,711", "--virtual-time-budget=6000",
                    f"--user-data-dir={profile}", f"--screenshot={png}", f"file://{page}"],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    day, label, out = sys.argv[1], sys.argv[2], os.path.expanduser(sys.argv[3])
    rows = []
    for d in visits():
        f = d["fields"]
        s = lambda k: (f.get(k) or {}).get("stringValue") or ""
        t = datetime.fromisoformat(f["createdAt"]["timestampValue"].replace("Z", "+00:00")).astimezone(NY)
        if t.date().isoformat() == day:
            rows.append((t, s("title") or "Gardener", s("portraitPainted") or s("portrait") or s("thumb")))
    rows.sort()
    print(f"{len(rows)} visits on {day}")
    os.makedirs(f"{out}/transparent", exist_ok=True)
    os.makedirs(f"{out}/on-cream", exist_ok=True)
    work = tempfile.mkdtemp(prefix="reel-frames-")

    def one(i_row):
        i, (_, title, img) = i_row
        name = f"{i:02d}-{title.lower().replace(' ', '-')}"
        page = f"{work}/{name}.html"
        open(page, "w").write(card_html(title, img, label))
        png = f"{out}/transparent/{name}.png"
        render(page, png, f"{work}/profile-{name}")
        im = Image.open(png).convert("RGBA")
        bg = Image.new("RGBA", im.size, CREAM)
        bg.alpha_composite(im)
        bg.convert("RGB").save(f"{out}/on-cream/{name}.jpg", quality=93)
        return name

    with ThreadPoolExecutor(6) as pool:
        for name in pool.map(one, enumerate(rows, 1)):
            print(" ", name)
    print(f"Done: {out}")


if __name__ == "__main__":
    main()
