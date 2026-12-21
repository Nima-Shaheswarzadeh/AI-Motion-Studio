# -*- coding: utf-8 -*-
"""
=====================================================================
  MOTION ENGINE v1  -  spec-driven motion graphics renderer
  Persian/RTL + English/LTR | 9:16 / 16:9 / 1:1 | silent or with audio
=====================================================================
  The AI never writes render code. It only writes project.json.

      python engine.py project.json             -> video + cover + contact sheet
      python engine.py project.json --stills    -> fast layout test (PNGs only)
      python engine.py --check project.json     -> validate spec, no render
      python engine.py --list                   -> show palettes and icons
=====================================================================
"""
import os, sys, json, math, re, subprocess, urllib.request

import shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def encoder():
    if shutil.which("ffmpeg"):
        return "ffmpeg"
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()

FONT_URLS = {
    "Vazirmatn-Black.ttf":   "https://raw.githubusercontent.com/rastikerdar/vazirmatn/master/fonts/ttf/Vazirmatn-Black.ttf",
    "Vazirmatn-Bold.ttf":    "https://raw.githubusercontent.com/rastikerdar/vazirmatn/master/fonts/ttf/Vazirmatn-Bold.ttf",
    "Vazirmatn-Regular.ttf": "https://raw.githubusercontent.com/rastikerdar/vazirmatn/master/fonts/ttf/Vazirmatn-Regular.ttf",
}

def ensure_fonts(font_dir):
    os.makedirs(font_dir, exist_ok=True)
    for name, url in FONT_URLS.items():
        p = os.path.join(font_dir, name)
        if not os.path.exists(p):
            try:
                print("downloading font:", name)
                urllib.request.urlretrieve(url, p)
            except Exception as e:
                print("WARNING: font download failed:", name, e)
    need = ["Vazirmatn-Black.ttf", "Vazirmatn-Bold.ttf", "Vazirmatn-Regular.ttf"]
    missing = [f for f in need if not os.path.exists(os.path.join(font_dir, f))]
    if missing:
        raise SystemExit("FATAL: missing fonts in %s -> %s" % (font_dir, missing))

PALETTES = {
    "lime_dark":   dict(bg_top=(16, 20, 26), bg_bot=(4, 5, 8),   accent=(200, 255, 60),
                        text=(244, 248, 250), muted=(154, 168, 182), glow=(18, 34, 10)),
    "orange_dark": dict(bg_top=(24, 17, 14), bg_bot=(6, 4, 4),   accent=(255, 122, 40),
                        text=(250, 246, 242), muted=(186, 168, 158), glow=(40, 18, 4)),
    "blue_dark":   dict(bg_top=(12, 18, 30), bg_bot=(3, 5, 10),  accent=(86, 178, 255),
                        text=(240, 246, 252), muted=(150, 166, 184), glow=(6, 22, 38)),
    "red_dark":    dict(bg_top=(26, 12, 14), bg_bot=(6, 3, 4),   accent=(255, 62, 78),
                        text=(250, 244, 244), muted=(188, 164, 166), glow=(38, 6, 10)),
    "violet_dark": dict(bg_top=(18, 14, 28), bg_bot=(5, 4, 9),   accent=(166, 130, 255),
                        text=(246, 244, 252), muted=(168, 162, 186), glow=(24, 12, 44)),
    "gold_dark":   dict(bg_top=(22, 19, 12), bg_bot=(6, 5, 3),   accent=(238, 196, 84),
                        text=(250, 248, 242), muted=(184, 176, 156), glow=(40, 30, 8)),
    "paper_light": dict(bg_top=(248, 248, 245), bg_bot=(224, 229, 232), accent=(24, 26, 30),
                        text=(18, 20, 24), muted=(104, 112, 120), glow=(255, 255, 255)),
    "clean_light": dict(bg_top=(255, 255, 255), bg_bot=(230, 237, 244), accent=(20, 120, 255),
                        text=(14, 18, 24), muted=(110, 120, 132), glow=(255, 255, 255)),
}

def _circle(cx, cy, r, n=44):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]

def _arc(cx, cy, r, a0, a1, n=26):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

def _cubic(p0, p1, p2, p3, n=40):
    out = []
    for i in range(n + 1):
        u = i / n
        a, b, c, d = (1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u * u, u ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
                    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out

ICONS = {
    "spark": [[(50, 6), (50, 94)], [(6, 50), (94, 50)], [(23, 23), (77, 77)], [(77, 23), (23, 77)], _circle(50, 50, 26)],
    "camera": [[(14, 32), (86, 32), (86, 73), (14, 73), (14, 32)], _circle(50, 52.5, 13), [(37, 32), (37, 19), (63, 19), (63, 32)], _circle(26, 41, 2.4, 14)],
    "video": [[(12, 34), (60, 34), (60, 66), (12, 66), (12, 34)], [(66, 44), (88, 32), (88, 68), (66, 56)], _circle(36, 50, 8)],
    "doc": [[(24, 10), (76, 10), (76, 90), (24, 90), (24, 10)], [(35, 33), (65, 33)], [(35, 47), (65, 47)], [(35, 61), (54, 61)]],
    "route": [_cubic((16, 84), (16, 46), (54, 66), (54, 40), 44) + [(86, 22)], _circle(16, 84, 6.5, 30), _circle(54, 40, 5, 30), _circle(86, 22, 7.5, 30), [(76, 30), (86, 22), (94, 30)]],
    "dumbbell": [[(36, 50), (64, 50)], [(29, 33), (29, 67)], [(21, 39), (21, 61)], [(71, 33), (71, 67)], [(79, 39), (79, 61)], [(13, 45), (13, 55)], [(87, 45), (87, 55)]],
    "plate": [_circle(44, 58, 26, 48), [(44, 32), (44, 21), (52, 14)], [(52, 14), (63, 14), (63, 25), (52, 27), (52, 14)], [(78, 26), (78, 78)], [(84, 26), (84, 78)]],
    "pulse": [_circle(50, 50, 38, 60), [(14, 52), (32, 52), (40, 30), (50, 72), (58, 44), (64, 52), (86, 52)]],
    "chart": [[(18, 16), (18, 84), (90, 84)], [(33, 84), (33, 62)], [(48, 84), (48, 50)], [(63, 84), (63, 56)], [(78, 84), (78, 38)], [(28, 44), (46, 30), (60, 36), (82, 16)], [(70, 16), (82, 16), (82, 28)]],
    "arrow": [[(22, 78), (74, 26)], [(52, 26), (74, 26), (74, 48)], [(22, 78), (22, 30)], [(22, 78), (70, 78)]],
    "ball": [_circle(50, 50, 38, 56), [(50, 12), (50, 30)], [(24, 68), (40, 58)], [(76, 68), (60, 58)], [(26, 30), (42, 40)], [(74, 30), (58, 40)]],
    "trophy": [[(32, 16), (68, 16), (68, 46)], [(32, 16), (32, 46)], [(32, 46), (68, 46)], _arc(26, 30, 10, 90, 270, 20), _arc(74, 30, 10, -90, 90, 20), [(50, 46), (50, 70)], [(36, 82), (64, 82)], [(36, 82), (36, 70), (64, 70), (64, 82)]],
    "target": [_circle(50, 50, 40, 56), _circle(50, 50, 24, 44), _circle(50, 50, 7, 24)],
    "clock": [_circle(50, 50, 40, 56), [(50, 26), (50, 52), (68, 62)]],
    "calendar": [[(16, 26), (84, 26), (84, 88), (16, 88), (16, 26)], [(16, 44), (84, 44)], [(33, 14), (33, 32)], [(67, 14), (67, 32)], [(30, 58), (44, 58)], [(56, 58), (70, 58)], [(30, 72), (44, 72)], [(56, 72), (70, 72)]],
    "users": [_circle(36, 34, 14, 34), _arc(36, 88, 26, 180, 360, 24), _circle(70, 40, 11, 30), _arc(70, 86, 20, 200, 340, 20)],
    "mic": [_circle(50, 36, 16, 34), _arc(50, 52, 16, 0, 180, 20), [(50, 68), (50, 84)], [(34, 88), (66, 88)]],
    "megaphone": [[(20, 44), (56, 32), (56, 68), (20, 56), (20, 44)], [(64, 20), (86, 10), (86, 90), (64, 80)], [(26, 56), (32, 82), (46, 82), (42, 58)]],
    "play": [_circle(50, 50, 40, 56), [(42, 34), (68, 50), (42, 66), (42, 34)]],
    "pin": [_cubic((50, 90), (20, 60), (24, 30), (50, 16), 40) + _cubic((50, 16), (76, 30), (80, 60), (50, 90), 40), _circle(50, 40, 11, 30)],
    "shield": [[(50, 10), (84, 24), (84, 52)], [(50, 10), (16, 24), (16, 52)], [(16, 52), (50, 90), (84, 52)], [(36, 50), (46, 62), (66, 38)]],
    "heart": [_cubic((50, 86), (14, 60), (8, 32), (30, 22), 30) + _cubic((30, 22), (44, 16), (50, 28), (50, 34), 20) + _cubic((50, 34), (50, 28), (56, 16), (70, 22), 20) + _cubic((70, 22), (92, 32), (86, 60), (50, 86), 30)],
    "check": [_circle(50, 50, 40, 56), [(30, 52), (44, 66), (70, 34)]],
    "globe": [_circle(50, 50, 40, 56), [(10, 50), (90, 50)], _arc(50, 50, 40, 250, 290, 14), _arc(50, 50, 40, 70, 110, 14), [(50, 10), (40, 50), (50, 90)], [(50, 10), (60, 50), (50, 90)]],
    "money": [[(16, 34), (84, 34), (84, 78), (16, 78), (16, 34)], _circle(50, 56, 13, 30), [(26, 44), (26, 50)], [(74, 62), (74, 68)], [(50, 22), (50, 34)]],
    "brain": [[(46, 14), (30, 20), (24, 36), (30, 48), (24, 62), (34, 82), (46, 86)], [(54, 14), (70, 20), (76, 36), (70, 48), (76, 62), (66, 82), (54, 86)], [(46, 14), (54, 14)], [(46, 86), (54, 86)], [(34, 38), (44, 44)], [(66, 38), (56, 44)], [(32, 62), (44, 58)], [(68, 62), (56, 58)]],
    "star": [[(50, 8), (61, 38), (92, 38), (67, 57), (76, 88), (50, 70), (24, 88), (33, 57), (8, 38), (39, 38), (50, 8)]],
    "bolt": [[(56, 8), (28, 54), (48, 54), (42, 92), (72, 44), (52, 44), (56, 8)]],
    "none": [],
}

def clamp(v, a=0.0, b=1.0):
    return a if v < a else (b if v > b else v)

def eo3(p):
    p = clamp(p); return 1 - (1 - p) ** 3

def eo5(p):
    p = clamp(p); return 1 - (1 - p) ** 5

def eio(p):
    p = clamp(p); return 3 * p * p - 2 * p ** 3

def eback(p, s=1.4):
    p = clamp(p); return 1 + (s + 1) * (p - 1) ** 3 + s * (p - 1) ** 2

def anim(t, t0, dur):
    return clamp((t - t0) / dur) if dur > 0 else 1.0

RTL_RE = re.compile("[\u0590-\u08FF]")
ZWNJ = "\u200c"
FA_MAP = str.maketrans("0123456789", "\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9")

def is_rtl_text(txt):
    return bool(RTL_RE.search(txt or ""))

def fmt_num(n, rtl=True):
    s = "%02d" % n
    return s.translate(FA_MAP) if rtl else s

def hex_rgb(h):
    h = h.strip().lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


class Project:
    def __init__(self, spec, base_dir="."):
        self.spec = spec
        self.base = base_dir
        fmt = spec.get("format", "9:16")
        sizes = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080),
                 "4:5": (1080, 1350), "4:3": (1440, 1080)}
        if isinstance(fmt, (list, tuple)):
            self.W, self.H = int(fmt[0]), int(fmt[1])
        else:
            self.W, self.H = sizes.get(str(fmt), sizes["9:16"])
        self.fps = int(spec.get("fps", 30))
        self.out = spec.get("out", "output/motion.mp4")

        pal = PALETTES.get(spec.get("palette", "lime_dark"), PALETTES["lime_dark"]).copy()
        for k in ("bg_top", "bg_bot", "accent", "text", "muted", "glow"):
            if isinstance(spec.get("colors", {}).get(k), str):
                pal[k] = hex_rgb(spec["colors"][k])
        self.pal = pal

        self.font_dir = spec.get("font_dir") or os.path.join(base_dir, "fonts")
        if not spec.get("font_dir") and not os.path.isdir(self.font_dir):
            self.font_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts")
        ensure_fonts(self.font_dir)
        self._fcache = {}
        self.m = int(min(self.W, self.H) * 0.096)
        self.right = self.W - self.m
        self.left = self.m
        self.head_size = int(spec.get("head_size") or min(self.W, self.H) * 0.080)
        self.body_size = int(spec.get("body_size") or min(self.W, self.H) * 0.042)
        self.lh = int(self.head_size * 1.30)
        self.icon_cy = int(self.H * float(spec.get("icon_y", 0.40)))
        self.head_y = int(self.H * float(spec.get("head_y", 0.545)))
        self.icon_size = int(min(self.W, self.H) * float(spec.get("icon_size", 0.30)))

        self.rtl_default = spec.get("lang", "auto") != "en"
        self.scenes = [self._norm_scene(s) for s in spec.get("scenes", [])]
        if not self.scenes:
            raise SystemExit("FATAL: spec has no scenes")
        self.starts, acc = [], 0.0
        for s in self.scenes:
            self.starts.append(acc); acc += s["dur"]
        self.total = acc
        self.nframes = int(round(self.total * self.fps))

    # ---------------- normalisation ----------------
    def _norm_scene(self, s):
        head = s.get("head") or s.get("title") or ""
        if isinstance(head, str):
            head = [head]
        head = [str(h) for h in head]
        sc = dict(
            head=head,
            body=str(s.get("body", "") or ""),
            eyebrow=str(s.get("eyebrow", "") or ""),
            cta=str(s.get("cta", "") or ""),
            icon=s.get("icon", "none") if s.get("icon", "none") in ICONS else "check",
            dur=float(s.get("dur", 3.4)),
            num=bool(s.get("num", True)),
        )
        txt = " ".join(head + [sc["body"], sc["eyebrow"]])
        sc["rtl"] = is_rtl_text(txt) if self.rtl_default else False
        return sc

    # ---------------- fonts / text ----------------
    def F(self, weight, size):
        k = (weight, size)
        if k not in self._fcache:
            files = {"black": "Vazirmatn-Black.ttf", "bold": "Vazirmatn-Bold.ttf",
                     "reg": "Vazirmatn-Regular.ttf"}
            self._fcache[k] = ImageFont.truetype(os.path.join(self.font_dir, files[weight]), int(size))
        return self._fcache[k]

    def measure(self, txt, font, rtl):
        d = ImageDraw.Draw(Image.new("RGB", (4, 4)))
        if rtl:
            return d.textlength(txt, font=font, direction="rtl", language="fa")
        return d.textlength(txt, font=font)

    def fit(self, weight, size, txt, maxw, rtl, minimum=40):
        while size > minimum and self.measure(txt.replace("*", ""), self.F(weight, size), rtl) > maxw:
            size -= 2
        return self.F(weight, size)

    def wrap(self, tokens, font, maxw, rtl):
        lines, cur = [], []
        for tk in tokens:
            if cur and self.measure(" ".join(cur + [tk]).replace("*", ""), font, rtl) > maxw:
                lines.append(cur); cur = [tk]
            else:
                cur.append(tk)
        if cur:
            lines.append(cur)
        return lines

    def put(self, d, xy, txt, font, fill, rtl, anchor):
        if rtl:
            d.text(xy, txt, font=font, fill=fill, anchor=anchor,
                   direction="rtl", language="fa")
        else:
            d.text(xy, txt, font=font, fill=fill, anchor=anchor)

    def tokens_line(self, d, tokens, baseline, font, color, tl, t0, rtl,
                    rise=34, stagger=0.075, dur=0.55, x=None):
        x = self.right if x is None else x
        base_color = tuple(color)[:3]
        space = self.measure(" ", font, rtl)
        for i, tk in enumerate(tokens):
            accent = tk.startswith("*") and tk.endswith("*") and len(tk) > 2
            txt = tk.strip("*")
            p = eo3(anim(tl, t0 + i * stagger, dur))
            if p > 0:
                col = self.pal["accent"] if accent else base_color
                a = int(255 * clamp(p * 1.15))
                if rtl:
                    pos = (x, baseline + (1 - p) * rise)
                    self.put(d, pos, txt, font, col + (a,), rtl, "rs")
                    x -= self.measure(txt, font, rtl) + space
                else:
                    self.put(d, (x, baseline + (1 - p) * rise), txt, font, col + (a,), rtl, "ls")
                    x += self.measure(txt, font, rtl) + space

    # ---------------- background ----------------
    def build_bg(self):
        W, H = self.W, self.H
        x = np.linspace(0, 1, W)[None, :]
        y = np.linspace(0, 1, H)[:, None]
        xf = np.broadcast_to(x, (H, W)); yf = np.broadcast_to(y, (H, W))
        g = np.broadcast_to((1 - y)[..., None] * np.array(self.pal["bg_top"], float) +
                            y[..., None] * np.array(self.pal["bg_bot"], float),
                            (H, W, 3)).astype(float).copy()
        r1 = np.sqrt((xf - 0.62) ** 2 + ((yf - 0.14) * 0.62) ** 2)
        g += (np.clip(1 - r1 / 0.60, 0, 1) ** 2.2)[..., None] * np.array(self.pal["glow"], float)
        r2 = np.sqrt((xf - 0.10) ** 2 + ((yf - 0.92) * 0.55) ** 2)
        g += (np.clip(1 - r2 / 0.65, 0, 1) ** 2.4)[..., None] * np.array(self.pal["glow"], float) * 0.5
        rv = np.sqrt((xf - 0.5) ** 2 * 1.15 + (yf - 0.5) ** 2 * 0.78)
        g *= np.clip(1 - 0.85 * rv ** 3, 0.0, 1.0)[..., None]
        return Image.fromarray(np.clip(g, 0, 255).astype("uint8"), "RGB")

    def build_grid(self):
        gw, gh = self.W * 2, self.H * 2
        mask = Image.new("L", (gw, gh), 0)
        d = ImageDraw.Draw(mask)
        step = max(48, int(min(self.W, self.H) * 0.089))
        for gx in range(0, gw, step):
            d.line([(gx, 0), (gx, gh)], fill=9)
        for gy in range(0, gh, step):
            d.line([(0, gy), (gw, gy)], fill=9)
        tint = (255, 255, 255) if sum(self.pal["bg_top"]) < 300 else (0, 0, 0)
        out = Image.new("RGBA", (gw, gh), tint + (0,))
        out.putalpha(mask)
        return out

    def blob_sprite(self, size, color, power=2.0):
        yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
        c = (size - 1) / 2
        r = np.sqrt((xx - c) ** 2 + (yy - c) ** 2) / c
        a = (np.clip(1 - r, 0, 1) ** power * 255).astype("uint8")
        alpha = Image.fromarray(a, "L")
        sp = Image.new("RGBA", (size, size), color + (0,))
        sp.paste(Image.new("RGB", (size, size), color), (0, 0), alpha)
        sp.putalpha(alpha)
        return sp

    # ---------------- icon / decor ----------------
    def draw_icon(self, lay, name, tl, delay=0.08):
        paths = ICONS.get(name) or []
        if not paths:
            return
        box = self.icon_size + 140
        layer = Image.new("RGBA", (box, box), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        sc = (self.icon_size) / 100.0
        off = 70
        sp = [[(p[0] * sc + off, p[1] * sc + off) for p in path] for path in paths]
        prog = eo5(anim(tl, delay, 0.95))
        if prog <= 0:
            return
        w = max(5, int(self.icon_size * 0.028))
        total = sum(sum(math.dist(p[k], p[k + 1]) for k in range(len(p) - 1)) for p in sp)
        budget = total * clamp(prog)
        glow = Image.new("RGBA", (box, box), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        accent = self.pal["accent"]
        for path in sp:
            if budget <= 0:
                break
            seg = sum(math.dist(path[k], path[k + 1]) for k in range(len(path) - 1))
            take = min(budget, seg); budget -= take
            pts, acc = [path[0]], 0.0
            for k in range(len(path) - 1):
                dd = math.dist(path[k], path[k + 1])
                if acc + dd <= take:
                    pts.append(path[k + 1]); acc += dd
                else:
                    f = (take - acc) / dd if dd else 0.0
                    pts.append((path[k][0] + (path[k + 1][0] - path[k][0]) * f,
                                path[k][1] + (path[k + 1][1] - path[k][1]) * f))
                    break
            if len(pts) > 1:
                gd.line(pts, fill=accent + (110,), width=w * 3, joint="curve")
                d.line(pts, fill=accent + (255,), width=w, joint="curve")
                r = w / 2
                for pt in (pts[0], pts[-1]):
                    d.ellipse([pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r], fill=accent + (255,))
        from PIL import ImageFilter
        glow = glow.filter(ImageFilter.GaussianBlur(int(w * 2.2)))
        layer.alpha_composite(glow)
        lay.alpha_composite(layer, (int(self.W / 2 - box / 2), int(self.icon_cy - box / 2)))

    def draw_ring(self, lay, t_abs, prog):
        if not self.spec.get("show_ring", True) or prog <= 0:
            return
        size = int(self.icon_size * 1.85)
        layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx = cy = size / 2
        rot = t_abs * 26
        accent = self.pal["accent"]
        for k in range(3):
            r = size * (0.38 + k * 0.046)
            a = 40 if k == 0 else 22
            seg = 16 + k * 4
            for i in range(0, 360, seg):
                a0 = i + rot * (1 if k % 2 == 0 else -1)
                d.arc([cx - r, cy - r, cx + r, cy + r], a0, a0 + seg * 0.45,
                      fill=accent + (a,), width=3 if k == 0 else 2)
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * clamp(prog * 1.6))))
        lay.alpha_composite(layer, (int(self.W / 2 - size / 2), int(self.icon_cy - size / 2)))

    def draw_badge(self, lay, label, tl, rtl, y):
        if not label:
            return
        p = eback(anim(tl, 0.05, 0.6), 1.1)
        if p <= 0:
            return
        f = self.F("bold", int(min(self.W, self.H) * 0.030))
        tw = self.measure(label, f, rtl)
        w = tw + 58 * clamp(p)
        h = int(min(self.W, self.H) * 0.052 * clamp(p))
        pad = 230
        layer = Image.new("RGBA", (int(w) + pad, h + 60), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        accent = self.pal["accent"]
        x1 = layer.size[0] - 10
        d.rounded_rectangle([x1 - w, 20, x1, 20 + h], radius=h / 2,
                            outline=accent + (int(130 * clamp(p)),), width=2)
        if p > 0.45:
            a = int(255 * clamp((p - 0.45) / 0.55))
            self.put(d, ((x1 - w + x1) / 2, 20 + h / 2 + f.size * 0.36), label, f,
                     accent + (a,), rtl, "ms")
        x = int(self.right - layer.size[0] + 10) if rtl else int(self.left - 10)
        lay.alpha_composite(layer, (x, int(y - 20)))

    # ---------------- one scene ----------------
    def scene_layer(self, sc, tl, t_abs, idx=0):
        lay = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        rtl = sc["rtl"]
        accent, txt, muted = self.pal["accent"], self.pal["text"], self.pal["muted"]
        xhead = self.right if rtl else self.left

        eyebrow_y = self.icon_cy - int(self.icon_size * 0.93)
        if self.spec.get("show_numbers", True) and sc["num"]:
            self.draw_badge(lay, fmt_num(idx + 1, rtl), tl, rtl, eyebrow_y - int(self.head_size * 1.05))
        self.draw_ring(lay, t_abs, anim(tl, 0.0, 0.9))
        self.draw_icon(lay, sc["icon"], tl, 0.06)

        # eyebrow
        if sc["eyebrow"]:
            pe = eo3(anim(tl, 0.12, 0.55))
            if pe > 0:
                fe = self.F("bold", int(min(self.W, self.H) * 0.0305))
                wid = self.measure(sc["eyebrow"], fe, rtl)
                y = eyebrow_y + (1 - pe) * 20
                a = int(240 * pe)
                self.put(d, (xhead, y), sc["eyebrow"], fe, accent + (a,), rtl, "rs" if rtl else "ls")
                bar_x = (self.right - wid - 40, self.right - wid - 16) if rtl else (self.left + wid + 16, self.left + wid + 40)
                d.rounded_rectangle([bar_x[0], y - 9, bar_x[1], y + 1], radius=5, fill=accent + (a,))

        # headline
        fh = self.fit("black", self.head_size, " ".join(sc["head"]), (self.right - self.left) - 20, rtl)
        by = self.head_y
        for li, line in enumerate(sc["head"]):
            self.tokens_line(d, line.split(" "), by + li * self.lh, fh, txt + (255,),
                             tl, 0.30 + li * 0.15, rtl, x=xhead)
        head_bottom = by + (len(sc["head"]) - 1) * self.lh

        # accent underline
        pu = eo5(anim(tl, 0.74, 0.55))
        if pu > 0:
            bw = int(min(self.W, self.H) * 0.148)
            y = head_bottom + int(self.head_size * 0.48)
            if rtl:
                d.rounded_rectangle([self.right - bw * pu, y, self.right, y + 8], radius=4, fill=accent + (255,))
            else:
                d.rounded_rectangle([self.left, y, self.left + bw * pu, y + 8], radius=4, fill=accent + (255,))

        # body
        body_top = head_bottom + int(self.head_size * 1.52)
        if sc["body"]:
            fb = self.F("reg", self.body_size)
            lines = self.wrap(sc["body"].split(" "), fb, self.right - self.left, rtl)
            n = 0
            for li, ln in enumerate(lines):
                self.tokens_line(d, ln, body_top + li * int(self.body_size * 1.55), fb,
                                 muted + (255,), tl, 0.82 + n * 0.05, rtl, rise=22, stagger=0.05, dur=0.5, x=xhead)
                n += len(ln)

        # CTA pill
        if sc["cta"]:
            pc = eback(anim(tl, 0.9, 0.65), 1.2)
            if pc > 0:
                fc = self.F("black", int(min(self.W, self.H) * 0.046))
                wid = self.measure(sc["cta"], fc, rtl)
                padx, pady = int(min(self.W, self.H) * 0.05), int(min(self.W, self.H) * 0.028)
                cy = body_top + int(self.body_size * 1.9) if sc["body"] else body_top
                x1 = self.right if rtl else self.left + (wid + padx * 2) * clamp(pc)
                x0 = x1 - (wid + padx * 2) * clamp(pc) if rtl else self.left
                d.rounded_rectangle([x0, cy, x1, cy + int(fc.size * 1.0) + pady * 2],
                                    radius=(fc.size + pady * 2) / 2, fill=accent + (int(255 * clamp(pc)),))
                if pc > 0.45:
                    a = int(255 * clamp((pc - 0.45) / 0.55))
                    bg = self.pal["bg_bot"]
                    self.put(d, ((x0 + x1) / 2, cy + pady + fc.size * 0.36), sc["cta"], fc,
                             bg + (a,), rtl, "ms")
        return lay


# =====================================================================
#  RENDERER
# =====================================================================
class Renderer:
    def __init__(self, P):
        self.P = P
        self.BG = P.build_bg()
        self.GRID = P.build_grid()
        blob_col = P.pal["accent"] if sum(P.pal["bg_top"]) < 330 else P.pal["text"]
        self.BLOBS = [(P.blob_sprite(int(min(P.W, P.H) * 0.72), blob_col, 2.0), 0.30),
                      (P.blob_sprite(int(min(P.W, P.H) * 0.62), P.pal["glow"] if sum(P.pal["glow"]) > 60 else blob_col, 2.2), 0.35)]

    def background(self, frame, t):
        P = self.P
        pos = [(0.72 + 0.10 * math.sin(t * 0.5), 0.10 + 0.05 * math.sin(t * 0.37 + 1.0)),
               (0.18 + 0.12 * math.sin(t * 0.42 + 2.0), 0.80 + 0.06 * math.cos(t * 0.51))]
        for (sprite, inten), (bx, by) in zip(self.BLOBS, pos):
            size = sprite.size[0]
            a = (np.array(sprite.getchannel("A"), dtype=np.float32) * inten / 255.0).astype("uint8")
            mask = Image.fromarray(a, "L")
            col = sprite.getpixel((size // 2, size // 2))[:3]
            frame.paste(Image.new("RGB", sprite.size, col), (int(bx * P.W - size / 2), int(by * P.H - size / 2)), mask)
        step = max(48, int(min(P.W, P.H) * 0.089))
        ox, oy = int((t * 9) % step), int((t * 6) % step)
        grid = self.GRID.crop((ox, oy, ox + P.W, oy + P.H))
        frame.paste(grid, (0, 0), grid)

    def overlay(self, frame, t, idx):
        P = self.P
        d = ImageDraw.Draw(frame)
        accent, muted = P.pal["accent"], P.pal["muted"]
        brand = P.spec.get("brand", {}) or {}
        f = P.F("bold", int(min(P.W, P.H) * 0.028))
        # logo image or text mark
        logo = brand.get("logo")
        if logo and os.path.exists(os.path.join(P.base, logo)):
            lg = Image.open(os.path.join(P.base, logo)).convert("RGBA")
            h = int(min(P.W, P.H) * 0.056)
            lg = lg.resize((int(lg.width * h / lg.height), h))
            frame.alpha_composite(lg, (P.right - lg.width, int(P.H * 0.037)))
        elif brand.get("text"):
            btxt = brand["text"]
            rtl = is_rtl_text(btxt) and P.rtl_default
            d.ellipse([P.right - 14, int(P.H * 0.043), P.right, int(P.H * 0.043) + 14], fill=accent)
            P.put(d, (P.right - 26, int(P.H * 0.052)), btxt, f, muted + (255,), rtl, "rs")
            if brand.get("side_text"):
                st = brand["side_text"]
                P.put(d, (P.left, int(P.H * 0.052)), st, f, muted + (255,), is_rtl_text(st) and P.rtl_default, "ls")
        # progress bar
        if P.spec.get("show_progress", True):
            y = int(P.H * 0.957)
            track = tuple(min(255, int(c * 0.4 + 55)) for c in P.pal["bg_bot"])
            d.line([(P.left, y), (P.right, y)], fill=track, width=3)
            p = clamp(t / P.total)
            x = P.left + (P.right - P.left) * p
            d.line([(P.left, y), (x, y)], fill=accent, width=3)
            d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=accent)
            for st in P.starts[1:]:
                tx = P.left + (P.right - P.left) * (st / P.total)
                d.line([(tx, y - 6), (tx, y + 6)], fill=(90, 96, 104), width=2)
            if P.spec.get("show_counter", True):
                if P.rtl_default:
                    lab = "%s \u0627\u0632 %s" % (fmt_num(idx + 1, True), fmt_num(len(P.scenes), True))
                else:
                    lab = "%02d / %02d" % (idx + 1, len(P.scenes))
                P.put(d, (P.right, y - int(P.H * 0.023)), lab, P.F("bold", int(min(P.W, P.H) * 0.027)),
                      (110, 118, 128, 255), P.rtl_default, "rs" if P.rtl_default else "ls")

    def frame(self, i):
        P = self.P
        t = i / P.fps
        idx = max([k for k in range(len(P.starts)) if t >= P.starts[k]])
        tl = t - P.starts[idx]
        cl = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 0))
        CROSS = float(P.spec.get("crossfade", 0.34))
        if idx > 0 and tl < CROSS:
            prev = P.scenes[idx - 1]
            pl = P.scene_layer(prev, prev["dur"] + tl, t, idx - 1)
            pl.putalpha(pl.getchannel("A").point(lambda v: int(v * (1 - eio(tl / CROSS)))))
            cl.alpha_composite(pl)
        cl.alpha_composite(P.scene_layer(P.scenes[idx], tl, t, idx))

        frame = self.BG.copy().convert("RGBA")
        self.background(frame, t)
        frame.alpha_composite(cl)
        self.overlay(frame, t, idx)
        return frame.convert("RGB")


# =====================================================================
#  OUTPUT
# =====================================================================
def render_video(P, path):
    R = Renderer(P)
    ff = encoder()
    cmd = [ff, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (P.W, P.H),
           "-r", str(P.fps), "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium",
           "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for i in range(P.nframes):
        proc.stdin.write(R.frame(i).tobytes())
        if i % 90 == 0:
            print("  frame %d / %d" % (i, P.nframes), flush=True)
    proc.stdin.close()
    if proc.wait(): raise RuntimeError("FFmpeg encode failed")
    return R

def add_audio(video_path, audio_spec, base_dir):
    src = audio_spec if isinstance(audio_spec, str) else audio_spec.get("path")
    if not src:
        return video_path
    src = src if os.path.isabs(src) else os.path.join(base_dir, src)
    if not os.path.exists(src):
        print("WARNING: audio not found ->", src); return video_path
    vol = 1.0 if isinstance(audio_spec, str) else float(audio_spec.get("volume", 1.0))
    tmp = video_path.replace(".mp4", "_audio.mp4")
    ff = encoder()
    cmd = [ff, "-y", "-i", video_path, "-stream_loop", "-1", "-i", src,
           "-filter:a", "volume=%.2f" % vol, "-c:v", "copy", "-c:a", "aac",
           "-shortest", tmp]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if os.path.exists(tmp):
        os.replace(tmp, video_path)
    return video_path

def save_cover(P, R, path):
    t = P.starts[0] + min(P.scenes[0]["dur"] * 0.85, P.total)
    R.frame(int(t * P.fps)).save(path)

def save_contact(P, R, path, cols=3, thumb_w=300):
    n = len(P.scenes)
    rows = int(math.ceil(n / cols))
    tw = thumb_w; th = int(tw * P.H / P.W)
    sheet = Image.new("RGB", (cols * tw, rows * th), (18, 20, 24))
    for k, sc in enumerate(P.scenes):
        t = P.starts[k] + min(sc["dur"] * 0.8, sc["dur"])
        im = R.frame(int(t * P.fps)).resize((tw, th))
        sheet.paste(im, ((k % cols) * tw, (k // cols) * th))
    sheet.save(path)


# =====================================================================
#  VALIDATION + CLI
# =====================================================================
def validate(P):
    warn = []
    if len(P.scenes) > 12:
        warn.append("%d scenes: %.1fs total is too long for a reel (>40s). Trim to 6-9 scenes." %
                    (len(P.scenes), P.total))
    if P.total > 60:
        warn.append("total duration %.1fs exceeds 60s" % P.total)
    for k, sc in enumerate(P.scenes):
        n = k + 1
        if sc["dur"] < 2.4:
            warn.append("scene %d: dur=%.1fs is too fast to read (use 3.0-4.0)" % (n, sc["dur"]))
        if sc["dur"] > 5.0:
            warn.append("scene %d: dur=%.1fs is long (use 3.0-4.0)" % (n, sc["dur"]))
        for line in sc["head"]:
            nw = len([w for w in line.split(" ") if w])
            if nw > 5:
                warn.append("scene %d: headline line has %d words -> keep it <= 5" % (n, nw))
            f = P.F("black", P.head_size)
            if P.measure(line.replace("*", ""), f, sc["rtl"]) > (P.right - P.left) * 1.02:
                warn.append("scene %d: headline may overflow, font auto-shrunk" % n)
        if len(sc["body"]) > 90:
            warn.append("scene %d: body text is long (%d chars) -> split or shorten" % (n, len(sc["body"])))
    return warn

def main(argv):
    if "--list" in argv:
        print("PALETTES:", ", ".join(sorted(PALETTES)))
        print("ICONS:", ", ".join(sorted(ICONS)))
        return
    args = [a for a in argv if not a.startswith("--")]
    if not args:
        print(__doc__); return
    spec_path = args[0]
    with open(spec_path, encoding="utf-8") as f:
        spec = json.load(f)
    base = os.path.dirname(os.path.abspath(spec_path))
    P = Project(spec, base)
    print("spec: %dx%d @%dfps | %d scenes | %.1fs | %d frames | palette=%s" %
          (P.W, P.H, P.fps, len(P.scenes), P.total, P.nframes, spec.get("palette", "lime_dark")))
    for w in validate(P):
        print("  ! " + w)
    if "--check" in argv:
        print("spec OK"); return

    R = Renderer(P)
    if "--stills" in argv:
        outdir = os.path.join(base, "stills"); os.makedirs(outdir, exist_ok=True)
        for k, sc in enumerate(P.scenes):
            R.frame(int((P.starts[k] + sc["dur"] * 0.85) * P.fps)).save(os.path.join(outdir, "scene%d.png" % (k + 1)))
        print("stills written to", outdir); return

    out = spec.get("out", "output/motion.mp4")
    out = out if os.path.isabs(out) else os.path.join(base, out)
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    render_video(P, out)
    if spec.get("audio"):
        add_audio(out, spec["audio"], base)
    save_cover(P, R, os.path.splitext(out)[0] + "_cover.png")
    save_contact(P, R, os.path.splitext(out)[0] + "_contact.png")
    print("DONE:", out)
    print("video:", out)
    print("cover:", os.path.splitext(out)[0] + "_cover.png")
    print("contact sheet:", os.path.splitext(out)[0] + "_contact.png")
    print("duration: %.1fs | size: %.1fs frames | %dx%d" % (P.total, P.nframes / P.fps, P.W, P.H))


if __name__ == "__main__":
    main(sys.argv[1:])
