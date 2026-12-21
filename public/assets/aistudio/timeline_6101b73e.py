"""Scene-local clock. Keyframe time is seconds, coordinates are fractions of canvas."""

import math
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageChops, ImageFilter
import engine
from core import asset

cv2.setNumThreads(1)


def value(d, k, t, default):
    a = d.get(k, default)
    if not isinstance(a, list):
        return float(a)
    if not a or any(i[0] >= j[0] for i, j in zip(a, a[1:])):
        raise ValueError("increasing keys required")
    if t <= a[0][0]:
        return a[0][1]
    for (x, y), (z, w) in zip(a, a[1:]):
        if t <= z:
            u = (t - x) / (z - x)
            return (
                y
                + (w - y)
                * {
                    "smooth": u * u * (3 - 2 * u),
                    "linear": u,
                    "hold": 0,
                    "out": 1 - (1 - u) ** 3,
                    "back": engine.eback(u),
                }[d.get("ease", "smooth")]
            )
    return a[-1][1]


def text_image(P, d, t):
    text = d["text"]
    mode = d.get("type", "static")
    rtl = d.get("direction", "rtl" if engine.is_rtl_text(text) else "ltr")
    size = max(5, int(min(P.W, P.H) * d.get("size", 0.085)))

    def face(n):
        return (
            ImageFont.truetype(str(asset(Path(P.base), d["font"])), n)
            if d.get("font")
            else P.F(d.get("weight", "black"), n)
        )

    f = face(size)
    width = f.getlength(text, direction=rtl)
    if width > P.W * 0.92:
        f = face(max(5, int(size * P.W * 0.92 / width)))
    a, b, c, e = f.getbbox(text, direction=rtl)
    pad = f.size // 2 + 2
    im = Image.new("RGBA", (max(1, c - a + 2 * pad), max(1, e - b + 2 * pad)))
    u = min(1, max(0, t / d.get("reveal", 0.8)))
    if mode == "type":
        text = text[: math.ceil(len(text) * u)]
    if mode == "words":
        text = " ".join(text.split()[: math.ceil(len(text.split()) * u)])
    anchor = "ra" if rtl == "rtl" else "la"
    pos = (im.width - pad if rtl == "rtl" else pad, pad - b)
    draw = ImageDraw.Draw(im)
    if mode == "extrude":
        for n in range(max(1, f.size // 10), 0, -1):
            draw.text(
                (pos[0] + n, pos[1] + n),
                text,
                font=f,
                anchor=anchor,
                direction=rtl,
                fill="#435367",
            )
    draw.text(
        pos, text, font=f, anchor=anchor, direction=rtl, fill=d.get("color", "white")
    )
    if mode == "neon":
        im = Image.alpha_composite(
            im.filter(ImageFilter.GaussianBlur(max(2, f.size * 0.09))), im
        )
    return im


class Shot:
    def __init__(self, P, index, folder):
        self.P = P
        self.base = Path(P.base)
        self.i = index
        self.dir = folder
        self.s = P.spec["scenes"][index]
        self.size = P.W, P.H
        self.cache = {}
        self.R = engine.Renderer(P) if not self.s.get("clean") else None

    def close(self):
        for v in self.cache.values():
            if hasattr(v, "release"):
                v.release()

    def media(self, d, t):
        name = d["src"]
        p = asset(self.base, name)
        if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp", ".bmp"):
            if name not in self.cache:
                self.cache[name] = ImageOps.exif_transpose(Image.open(p)).convert(
                    "RGBA"
                )
            return self.cache[name].copy()
        key = id(d)
        if key not in self.cache:
            cap = cv2.VideoCapture(str(p))
            if not cap.isOpened():
                raise ValueError(name)
            self.cache[key] = cap
        cap = self.cache[key]
        fps = cap.get(cv2.CAP_PROP_FPS)
        count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        sec = value(d, "source_time", t, d.get("trim", 0) + t * d.get("speed", 1))
        frame = max(0, int(sec * fps + 1e-5))
        frame = frame % count if d.get("loop") else min(count - 1, frame)
        if d.get("reverse"):
            frame = count - 1 - frame
        if int(cap.get(cv2.CAP_PROP_POS_FRAMES)) != frame:
            cap.set(cv2.CAP_PROP_POS_FRAMES, frame)
        ok, im = cap.read()
        if not ok:
            raise ValueError(f"cannot decode {name} frame {frame}")
        return Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGR2RGBA))

    def draw(self, j):
        P = self.P
        w, h = self.size
        t = j / P.fps
        s = self.s
        if self.R:
            start = round(P.starts[self.i] * P.fps)
            im = self.R.frame(start + j).convert("RGBA")
        else:
            im = Image.new("RGBA", self.size, s.get("bg", P.pal["bg_top"]))
        for d in s.get("layers", []):
            u = t - d.get("start", 0)
            if u < 0 or t >= d.get("end", 1e10):
                continue
            v = lambda k, a: value(d, k, u, a)
            if "text" in d:
                obj = text_image(P, d, u)
            elif "src" in d:
                obj = self.media(d, u)
                if d.get("key"):
                    z = np.asarray(obj).astype("float32")
                    dist = np.linalg.norm(z[:, :, :3] - np.array(d["key"]), axis=2)
                    obj.putalpha(
                        Image.fromarray(
                            np.clip((dist - d.get("threshold", 80)) * 5, 0, 255).astype(
                                "uint8"
                            )
                        )
                    )
                if d.get("fit") == "cover":
                    obj = ImageOps.fit(
                        obj, self.size, centering=(v("focus_x", 0.5), v("focus_y", 0.5))
                    )
                else:
                    obj = ImageOps.contain(obj, self.size)
            elif d.get("shape"):
                obj = Image.new(
                    "RGBA", (max(1, int(w * v("w", 0.2))), max(1, int(h * v("h", 0.2))))
                )
                draw = ImageDraw.Draw(obj)
                getattr(
                    draw, {"circle": "ellipse", "box": "rounded_rectangle"}[d["shape"]]
                )(
                    (0, 0, obj.width - 1, obj.height - 1),
                    fill=d.get("color", P.pal["accent"]),
                )
            else:
                obj = self.special(d, u, j)
            if "mask_file" in d:
                obj.putalpha(
                    ImageChops.multiply(
                        obj.getchannel("A"),
                        Image.open(asset(self.base, d["mask_file"]))
                        .convert("L")
                        .resize(obj.size),
                    )
                )
            scale = v("scale", 1)
            if scale <= 0:
                continue
            if scale != 1:
                obj = obj.resize(
                    tuple(max(1, round(a * scale)) for a in obj.size),
                    Image.Resampling.BICUBIC,
                )
            if v("angle", 0):
                obj = obj.rotate(
                    v("angle", 0), expand=True, resample=Image.Resampling.BICUBIC
                )
            opacity = v("opacity", 1)
            if opacity < 1:
                obj.putalpha(obj.getchannel("A").point(lambda x: x * opacity))
            im.alpha_composite(
                obj,
                (
                    round(w * v("x", 0.5) - obj.width / 2),
                    round(h * v("y", 0.5) - obj.height / 2),
                ),
            )
        return self.finish(im, t, j)

    def special(self, d, u, j):
        raise ValueError(d)

    def finish(self, im, t, j):
        return im


def transition(a, b, u, kind):
    if kind == "cut":
        return b
    if kind == "fade":
        return Image.blend(a, b, u)
    w, h = a.size
    x = round(w * u)
    if kind == "slide":
        out = a.copy()
        out.paste(a, (-x, 0))
        out.paste(b, (w - x, 0))
        return out
    if kind == "wipe":
        out = a.copy()
        out.paste(b.crop((0, 0, x, h)), (0, 0))
        return out
    raise ValueError(kind)
