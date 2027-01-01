"""Papiers peints, carrelages et parquets dessinés pour chaque époque (tableaux numpy)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = np.random.default_rng(7)


def bruit(img, v=8, flou=0):
    n = R.normal(0, v, img.shape[:2]); 
    if flou: n = np.asarray(Image.fromarray(((n - n.min()) / np.ptp(n) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(flou)), float); n = (n - n.mean()) / (n.std() + 1e-6) * v
    return np.clip(img.astype(float) + n[..., None], 0, 255).astype("uint8")


def rgb(h): h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def carreaux(c1, c2=None, joint="#4a3a30", n=4, px=1024, var=16, j=7):
    im = Image.new("RGB", (px, px), rgb(joint)); d = ImageDraw.Draw(im); s = px // n
    for a in range(n):
        for b in range(n):
            c = rgb(c2 if c2 and (a + b) % 2 else c1); k = R.integers(-var, var + 1); d.rounded_rectangle((a * s + j / 2, b * s + j / 2, (a + 1) * s - j / 2, (b + 1) * s - j / 2), 6, tuple(int(np.clip(x + k, 0, 255)) for x in c))
    return bruit(np.asarray(im), 7, 3)


def hexagones(c, joint="#5b3a2a", px=1024, nx=6, var=20):
    im = Image.new("RGB", (px, px), rgb(joint)); d = ImageDraw.Draw(im); w = px / nx; ny = round(px / (w * .866)); ny += ny % 2; hy = px / ny; vals = {}
    for r in range(-1, ny + 1):
        for q in range(-1, nx + 1):
            k = vals.setdefault((q % nx, r % ny), R.integers(-var, var + 1)); cx, cy = (q + (.5 if r % 2 else 0) + .5) * w, (r + .5) * hy
            d.polygon([(cx + .47 * w * 1.12 * np.sin(np.pi / 3 * t), cy + .47 * hy * 1.31 * np.cos(np.pi / 3 * t)) for t in range(6)], tuple(int(np.clip(x + k, 0, 255)) for x in rgb(c)))
    return bruit(np.asarray(im), 6, 3)


def dalles(c, joint="#3b342c", px=1024):
    im = Image.new("RGB", (px, px), rgb(joint)); d = ImageDraw.Draw(im); y = 0
    for h in (220, 290, 240, 274):
        cuts = sorted([0, px] + list(R.choice(np.arange(200, 860, 60), 2, False)))
        for a, b in zip(cuts, cuts[1:]):
            if b - a > 20: k = R.integers(-22, 22); d.rounded_rectangle((a + 5, y + 5, b - 5, y + h - 5), 16, tuple(int(np.clip(x + k, 0, 255)) for x in rgb(c)))
        y += h
    return bruit(bruit(np.asarray(im), 14, 12), 6, 2)


def veines(l, h, c, v=22):
    g = R.normal(0, 1, (h, max(4, l // 24))); g = np.asarray(Image.fromarray((np.clip(g * 40 + 128, 0, 255)).astype("uint8")).resize((l, h), Image.BICUBIC), float) / 128 - 1
    return np.clip(np.array(rgb(c))[None, None] + g[..., None] * v + R.integers(-14, 14), 0, 255).astype("uint8")


def parquet(c, px=1024, n=8, j="#2c1a0e"):
    im = Image.new("RGB", (px, px), rgb(j)); h = px // n
    for r in range(n):
        x = -int(R.integers(0, 400))
        while x < px: l = int(R.integers(380, 640)); im.paste(Image.fromarray(veines(l - 3, h - 4, c)), (x, r * h + 2)); x += l
    return np.asarray(im)


def point_hongrie(c, px=1024, n=4, k=14, j="#2a170c"):
    im = Image.new("RGB", (px, px), rgb(j)); d = ImageDraw.Draw(im); w = px // n; h = px // k; tex = [Image.fromarray(veines(int(w * 1.6), h * 2, c)) for _ in range(9)]
    for a in range(n):
        up = a % 2
        for b in range(-9, k + 9):
            m = Image.new("L", (px, px), 0); s = w * .62 * (1 if up else -1); y = b * h
            ImageDraw.Draw(m).polygon([(a * w + 2, y + (s if s > 0 else 0) + 2), ((a + 1) * w - 2, y + (0 if s > 0 else -s) + 2), ((a + 1) * w - 2, y + h + (0 if s > 0 else -s) - 1), (a * w + 2, y + h + (s if s > 0 else 0) - 1)], fill=255)
            t = tex[(a * 3 + b) % 9].rotate(32 if up else -32, expand=True).resize((w + 200, int(h + abs(s) + 60))); full = Image.new("RGB", (px, px), rgb(c)); full.paste(t, (a * w - 60, int(y - 20))); im.paste(full, (0, 0), m)
    return np.asarray(im)


def rayures(c1, c2, c3, px=512):
    im = Image.new("RGB", (px, px), rgb(c1)); d = ImageDraw.Draw(im)
    for k in range(2):
        a = k * 256; d.rectangle((a + 120, 0, a + 232, px), fill=rgb(c2)); [d.rectangle((a + t, 0, a + t + 4, px), fill=rgb(c3)) for t in (112, 236)]
        for y in range(0, px, 128): cx = a + 176; d.ellipse((cx - 9, y + 40, cx + 9, y + 72), fill=rgb(c3)); [d.ellipse((cx + s * 16 - 8, y + 56, cx + s * 16 + 8, y + 82), fill=rgb(c3)) for s in (-1, 1)]; d.line((cx, y + 72, cx, y + 108), fill=rgb(c3), width=4)
    return bruit(np.asarray(im), 3)


def damas(c1, c2, px=512):
    s = 2; im = Image.new("RGB", (px * s, px * s), rgb(c1)); d = ImageDraw.Draw(im); P = px * s; c = rgb(c2)
    def fleur(cx, cy, k):
        for t in range(-3, 4): a = t * .42; x, y = cx + np.sin(a) * 120 * k, cy - np.cos(a) * 130 * k; e = Image.new("L", (int(70 * k), int(170 * k)), 0); ImageDraw.Draw(e).ellipse((4, 4, 70 * k - 4, 170 * k - 4), fill=255); e = e.rotate(-np.degrees(a), expand=True); im.paste(c, (int(x - e.width / 2), int(y - e.height / 2)), e)
        for sg in (-1, 1): d.arc((cx + sg * 95 * k - 90 * k, cy + 20 * k, cx + sg * 95 * k + 90 * k, cy + 210 * k), 180 if sg < 0 else 270, 90 if sg < 0 else 360 if sg < 0 else 0, fill=c, width=int(20 * k)); 
        d.ellipse((cx - 26 * k, cy + 30 * k, cx + 26 * k, cy + 130 * k), fill=c)
    for cx, cy in ((P / 2, P / 4), (0, P * 3 / 4), (P, P * 3 / 4)): fleur(cx, cy, 1.0)
    return bruit(np.asarray(im.resize((px, px), Image.LANCZOS)), 4)


def fleurettes(c1, tige, petale, px=512):
    im = Image.new("RGB", (px, px), rgb(c1)); d = ImageDraw.Draw(im)
    for cx, cy in ((128, 128), (384, 384), (384, 128), (128, 384)):
        k = 1 if (cx + cy) % 512 == 256 or cx == cy else .6; d.arc((cx - 60 * k, cy - 10, cx + 60 * k, cy + 110 * k), 200, 340, fill=rgb(tige), width=5)
        for s in (-1, 1): d.ellipse((cx + s * 38 * k - 15 * k, cy + 26 * k, cx + s * 38 * k + 15 * k, cy + 48 * k), fill=rgb(tige))
        for t in range(6): a = t * np.pi / 3; x, y = cx + 19 * k * np.cos(a), cy + 19 * k * np.sin(a); d.ellipse((x - 13 * k, y - 13 * k, x + 13 * k, y + 13 * k), fill=rgb(petale))
        d.ellipse((cx - 8 * k, cy - 8 * k, cx + 8 * k, cy + 8 * k), fill=(214, 170, 70))
    return bruit(np.asarray(im), 3)


def deco(c1, c2, c3, px=512):
    im = Image.new("RGB", (px, px), rgb(c1)); d = ImageDraw.Draw(im)
    for cx, cy in ((128, 256), (384, 256), (0, 512), (256, 512), (512, 512), (0, 0), (256, 0), (512, 0)):
        for r, c in ((126, c2), (112, c1), (92, c3), (84, c1), (60, c2), (48, c1)): d.pieslice((cx - r, cy - r, cx + r, cy + r), 180, 360, fill=rgb(c))
    return bruit(np.asarray(im), 3)


def seventies(c1, c2, c3, c4, px=1024):
    im = Image.new("RGB", (px, px), rgb(c1)); d = ImageDraw.Draw(im)
    for a in range(2):
        for b in range(2):
            cx, cy = a * 512 + 256, b * 512 + 256
            for r, c in ((248, c2), (196, c3), (140, c4), (78, c1)): d.rounded_rectangle((cx - r, cy - r, cx + r, cy + r), int(r * .82), fill=rgb(c))
    return bruit(np.asarray(im), 3)


def tapis(c1, c2, c3, l=900, h=560):
    im = Image.new("RGB", (l, h), rgb(c1)); d = ImageDraw.Draw(im)
    for k, c in ((14, c3), (24, c2), (74, c3), (84, c1)): d.rectangle((k, k, l - k, h - k), fill=rgb(c))
    for x in range(50, l - 40, 44):
        for y in (49, h - 49): d.polygon([(x, y - 17), (x + 15, y), (x, y + 17), (x - 15, y)], fill=rgb(c3)); d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=rgb(c1))
    for y in range(94, h - 80, 44):
        for x in (49, l - 49): d.polygon([(x, y - 17), (x + 15, y), (x, y + 17), (x - 15, y)], fill=rgb(c3))
    cx, cy = l / 2, h / 2
    for r, c in ((1, c2), (.86, c3), (.8, c2), (.56, c3), (.5, c1), (.26, c3)): d.polygon([(cx + r * 300 * np.cos(t) * (1 + .09 * np.cos(8 * t)), cy + r * 160 * np.sin(t) * (1 + .09 * np.cos(8 * t))) for t in np.linspace(0, 6.283, 120)], fill=rgb(c))
    for sx in (-1, 1):
        for sy in (-1, 1): d.pieslice((cx + sx * (l / 2 - 84) - 110, cy + sy * (h / 2 - 84) - 90, cx + sx * (l / 2 - 84) + 110, cy + sy * (h / 2 - 84) + 90), 0, 360, fill=rgb(c2)) if False else None
    return bruit(np.asarray(im), 9)
