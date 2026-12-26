# draws the pictures of t_front.cjs: python -I test/draw_front.py in.json out.png
import json, sys
from PIL import Image, ImageDraw
P = json.load(open(sys.argv[1])); n = 8; S = 230; H = 270
im = Image.new("RGB", (n * S, ((len(P) + n - 1) // n) * H), (24, 34, 42)); d = ImageDraw.Draw(im)
for i, p in enumerate(P):
    ox, oy = (i % n) * S, (i // n) * H; X = lambda u: ox + S / 2 + u * 2.7; Y = lambda v: oy + H / 2 + 8 - v * 2.7
    d.rectangle([ox + 2, oy + 2, ox + S - 3, oy + H - 3], fill=(44, 58, 66)); d.line([X(-p["half"]), oy + 16, X(-p["half"]), oy + H - 4], fill=(70, 86, 96)); d.line([X(p["half"]), oy + 16, X(p["half"]), oy + H - 4], fill=(70, 86, 96)); d.line([ox + 4, Y(0), ox + S - 5, Y(0)], fill=(70, 86, 96))
    for l in p["l"]:
        for a, b in zip(l, l[1:]):
            if abs(a[0] - b[0]) + abs(a[1] - b[1]) < 4: d.line([X(a[0]), Y(a[1]), X(b[0]), Y(b[1])], fill=(255, 226, 120) if a[2] else (90, 120, 140), width=2)
    for c in p["c"]:
        if abs(c[0]) > 40 or abs(c[1]) > 44: continue
        x, y = X(c[0]), Y(c[1]); col = (80, 165, 240) if c[2] == "B" else (240, 90, 74); r = 2 if c[4] else 3.4; d.ellipse([x - r, y - r, x + r, y + r], fill=col, outline=(255, 255, 255) if c[3] else None)
    d.text((ox + 7, oy + 5), p["t"], fill=(230, 238, 242))
im.save(sys.argv[2])
