#!/usr/bin/env python3
"""Render the share card and app icons with a headless Chromium browser."""
import math
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
BROWSERS = [
    os.environ.get("BROWSER", ""),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    shutil.which("google-chrome") or "",
    shutil.which("chromium") or "",
]
MONO = "ui-monospace, 'SF Mono', Menlo, monospace"
SANS = "-apple-system, 'SF Pro Display', 'PingFang SC', 'Hiragino Sans GB', sans-serif"


def browser():
    for candidate in BROWSERS:
        if candidate and Path(candidate).exists():
            return candidate
    raise SystemExit("No Chromium browser found. Set BROWSER=/path/to/chrome and retry.")


def shoot(html, target, width, height):
    with tempfile.TemporaryDirectory() as folder:
        page = Path(folder) / "page.html"
        page.write_text(html, encoding="utf-8")
        profile = Path(folder) / "profile"
        subprocess.run(
            [
                browser(),
                "--headless=new",
                "--disable-gpu",
                "--no-first-run",
                "--hide-scrollbars",
                "--force-device-scale-factor=1",
                f"--user-data-dir={profile}",
                f"--screenshot={target}",
                f"--window-size={width},{height}",
                page.as_uri(),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=90,
        )


def arc_path(cx, cy, radius, start, end):
    x0 = cx + radius * math.cos(start)
    y0 = cy + radius * math.sin(start)
    x1 = cx + radius * math.cos(end)
    y1 = cy + radius * math.sin(end)
    large = 1 if end - start > math.pi else 0
    return f"M{x0:.2f} {y0:.2f}A{radius} {radius} 0 {large} 1 {x1:.2f} {y1:.2f}"


def orbit_svg():
    cx, cy, radius = 256, 212, 148
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 424" width="512" height="424">',
        "<defs>",
        '<radialGradient id="core" cx="50%" cy="50%" r="50%">',
        '<stop offset="0" stop-color="#c9a227" stop-opacity=".55"/>',
        '<stop offset=".45" stop-color="#c9a227" stop-opacity=".12"/>',
        '<stop offset="1" stop-color="#0a0908" stop-opacity="0"/>',
        "</radialGradient>",
        "</defs>",
        '<g fill="none">',
    ]
    for factor in (0.3, 0.5, 0.72, 0.9):
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{radius * factor:.1f}" stroke="#5c574d" stroke-width="1"/>')
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="{radius * 1.08:.1f}" stroke="#6a655a" stroke-width="1" stroke-dasharray="2 7"/>')
    for i in range(8):
        angle = math.tau * i / 8
        x = cx + math.cos(angle) * radius * 1.06
        y = cy + math.sin(angle) * radius * 1.06
        parts.append(f'<line x1="{cx + math.cos(angle) * radius * .14:.1f}" y1="{cy + math.sin(angle) * radius * .14:.1f}" x2="{x:.1f}" y2="{y:.1f}" stroke="#4a463e"/>')
    for i in range(108):
        angle = math.tau * i / 108
        long = i % 9 == 0
        inner = radius * 1.015
        outer = radius * (1.058 if long else 1.035)
        parts.append(
            f'<line x1="{cx + math.cos(angle) * inner:.1f}" y1="{cy + math.sin(angle) * inner:.1f}" '
            f'x2="{cx + math.cos(angle) * outer:.1f}" y2="{cy + math.sin(angle) * outer:.1f}" '
            f'stroke="{"#918b7e" if long else "#6a655a"}" stroke-width="{1.2 if long else .8}"/>'
        )
    counts = [55, 76, 85, 32, 38, 9, 14, 6, 5, 28, 21, 5, 17, 14, 15, 29, 11, 11, 12, 7, 5, 17, 12, 3, 11, 132, 5]
    step = math.tau / 27
    for i, count in enumerate(counts):
        start = -math.pi / 2 + i * step + step * .19
        end = start + step * .62
        color = ["#c9a227", "#b5543c", "#6f7f8f", "#a35d4d", "#8a6a1f", "#7f8a72"][i % 6]
        width = 3 if i % 5 == 0 else 2
        parts.append(f'<path d="{arc_path(cx, cy, radius * .93, start, end)}" stroke="{color}" stroke-width="{width}" stroke-opacity="{0.28 + math.sqrt(count / 132) * 0.6:.2f}"/>')
        angle = (start + end) / 2
        parts.append(
            f'<text x="{cx + math.cos(angle) * radius * 1.16:.1f}" y="{cy + math.sin(angle) * radius * 1.16 + 3:.1f}" '
            f'fill="#9a9486" font-family="{MONO}" font-size="9" text-anchor="middle">{i + 1:02d}</text>'
        )
    seed = lambda n: (math.sin(n * 127.1 + 311.7) * 43758.5453) % 1
    for i, count in enumerate(counts):
        for k in range(2 + count % 4):
            angle = -math.pi / 2 + i * step + step * (.2 + seed(i * 17 + k * 13 + 9) * .6)
            distance = radius * (.34 + seed(i * 31 + k * 7 + 3) * .46)
            color = ["#c9a227", "#b5543c", "#6f7f8f", "#a35d4d", "#8a6a1f", "#7f8a72"][i % 6]
            parts.append(f'<circle cx="{cx + math.cos(angle) * distance:.1f}" cy="{cy + math.sin(angle) * distance:.1f}" r="1.3" fill="{color}" fill-opacity=".8"/>')
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="{radius * .4:.1f}" fill="url(#core)"/>')
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="3" fill="#c9a227"/>')
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="9" stroke="#c9a227" stroke-opacity=".5"/>')
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="16" stroke="#c9a227" stroke-opacity=".22" stroke-dasharray="2 5"/>')
    parts.append("</g></svg>")
    return "".join(parts)


def share_card():
    html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
html,body{{margin:0;width:1200px;height:630px;overflow:hidden;background:#0a0908;color:#f2efe7;font-family:{SANS}}}
.grid{{position:absolute;inset:0;background-image:linear-gradient(#1a1814 1px,transparent 1px),linear-gradient(90deg,#1a1814 1px,transparent 1px);background-size:48px 48px;opacity:.55}}
.frame{{position:absolute;inset:24px;border:1px solid #5c574d}}
.corner{{position:absolute;width:18px;height:18px;border-color:#c9a227;border-style:solid}}
.kicker{{position:absolute;left:72px;top:76px;display:flex;align-items:center;gap:12px;font-family:{MONO};font-size:13px;letter-spacing:.24em;color:#9a9486}}
.dot{{width:6px;height:6px;border-radius:50%;background:#c9a227}}
.word{{position:absolute;left:64px;top:168px;display:flex;align-items:center;font-size:152px;font-weight:600;line-height:.8;letter-spacing:-.06em;white-space:nowrap}}
.o{{position:relative;display:block;width:.74em;height:.74em;border:.042em solid #f2efe7;border-radius:50%;margin-right:.005em}}
.o::before{{content:"";position:absolute;inset:19%;border:2px solid #c9a227;border-radius:50%}}
.o::after{{content:"";position:absolute;left:50%;top:50%;width:9px;height:9px;border-radius:50%;background:#e04a32;transform:translate(-50%,-50%)}}
.beacon{{position:absolute;right:8%;top:14%;width:10px;height:10px;border-radius:50%;background:#e04a32}}
.data{{position:absolute;left:72px;top:386px;display:flex;gap:0;font-family:{MONO};font-size:11px;letter-spacing:.14em;color:#9a9486}}
.data div{{padding:0 18px;border-left:1px solid #5c574d}}
.data div:first-child{{padding-left:0;border-left:0}}
.data b{{display:block;font-size:28px;font-weight:500;color:#f2efe7;letter-spacing:-.02em;margin-bottom:2px}}
.foot{{position:absolute;left:72px;bottom:64px;font-family:{MONO};font-size:10px;letter-spacing:.18em;color:#918b7e}}
.panel{{position:absolute;right:48px;top:56px;width:512px;height:518px;background:#12110e;border:1px solid #3a3630}}
.bar{{position:absolute;left:0;right:0;top:0;height:38px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;border-bottom:1px solid #5c574d;font-family:{MONO};font-size:9px;letter-spacing:.16em;color:#9a9486}}
.live{{display:flex;align-items:center;gap:7px;color:#9a9486}}
.readout{{position:absolute;left:14px;right:14px;bottom:14px;display:flex;justify-content:space-between;font-family:{MONO};font-size:9px;letter-spacing:.14em;color:#9a9486}}
.readout b{{color:#c9a227;font-weight:500}}
</style></head><body>
<div class="grid"></div><div class="frame"></div>
<div class="corner" style="left:24px;top:24px;border-width:2px 0 0 2px"></div>
<div class="corner" style="right:24px;bottom:24px;border-width:0 2px 2px 0"></div>
<div class="kicker"><span class="dot"></span>ORBIS / DEEP INDEX</div>
<div class="word"><span class="o"><span class="beacon"></span></span>RBIS</div>
<div class="data"><div><b>675</b>RECORDS</div><div><b>27</b>SECTORS</div><div><b>34</b>ALLIANCES</div></div>
<div class="foot">SOURCE-LINKED / NON-OFFICIAL / STATIC</div>
<div class="panel">
  <div class="bar"><span>SECTOR MAP / 27 FIELDS</span><span>34 ALLIANCES</span></div>
  {orbit_svg()}
  <div class="readout"><span><b>01</b> // PLATFORMS</span><span><b>55</b> LISTS</span></div>
</div>
</body></html>"""
    shoot(html, SRC / "og.png", 1200, 630)


def app_icon():
    html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
html,body{{margin:0;width:512px;height:512px;overflow:hidden;background:#0a0908}}
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<rect x="24" y="24" width="464" height="464" rx="110" fill="#12110e" stroke="#5c574d" stroke-width="3"/>
<g fill="none">
<ellipse cx="256" cy="256" rx="176" ry="70" transform="rotate(-30 256 256)" stroke="#c9a227" stroke-width="13" opacity=".92"/>
<ellipse cx="256" cy="256" rx="176" ry="70" transform="rotate(30 256 256)" stroke="#e04a32" stroke-width="13" opacity=".62"/>
<circle cx="256" cy="256" r="66" stroke="#c9a227" stroke-width="6"/>
<circle cx="256" cy="256" r="112" stroke="#918b7e" stroke-width="2" stroke-dasharray="3 12"/>
</g>
<circle cx="256" cy="256" r="21" fill="#c9a227"/>
<circle cx="398" cy="160" r="9" fill="#e04a32"/>
<g stroke="#918b7e" stroke-width="5" stroke-linecap="round" opacity=".8">
<path d="M256 48v22M256 442v22M48 256h22M442 256h22"/>
</g>
</svg></body></html>"""
    target = SRC / "icon-source.png"
    shoot(html, target, 512, 512)
    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png")):
        subprocess.run(
            ["/usr/bin/sips", "-z", str(size), str(size), str(target), "--out", str(SRC / name)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    target.unlink(missing_ok=True)


share_card()
app_icon()
print("assets written:", SRC / "og.png")
