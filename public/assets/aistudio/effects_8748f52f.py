import math, random
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance, ImageOps
from timeline import Shot, value, text_image, transition


class Composite(Shot):
    def data(self, k):
        if k not in self.cache:
            path = self.dir / (k + ".npy")
            if not path.exists():
                raise ValueError(k + " requires an audio track")
            self.cache[k] = np.load(path)
        return self.cache[k]

    def special(self, d, u, j):
        w, h = self.size
        L = min(w, h)
        x, y = w // 2, h // 2
        k = d["kind"]
        P = self.P
        im = Image.new("RGBA", self.size)
        g = ImageDraw.Draw(im)
        c = d.get("color", P.pal["accent"])
        n = d.get("count", 75)
        r = int(L * 0.31)
        rng = random.Random(d.get("seed", 84))
        t = P.starts[self.i] + j / P.fps
        if k == "hud":
            for i in range(60):
                a = math.tau * i / 60 + u * 0.16
                z = r * (0.88 if i % 5 == 0 else 0.96)
                g.line(
                    [(x + b * math.cos(a), y + b * math.sin(a)) for b in (r, z)],
                    c,
                    max(1, L // 350),
                )
            for i in range(4):
                z = r * (0.55 + i * 0.105)
                a = u * (56 if i % 2 else -44) + i * 92
                for b in (a, a + 180):
                    g.arc((x - z, y - z, x + z, y + z), b, b + 65, c, max(1, L // 160))
            g.line((x - 9, y, x + 9, y), c, 2)
            g.line((x, y - 9, x, y + 9), c, 2)
        elif k in ("rain", "snow", "sparks", "particles", "fire", "smoke", "bokeh"):
            for i in range(n):
                v = rng.uniform(0.05, 0.21)
                a = rng.random() * w
                f = (rng.random() + u * v * (5 if k == "rain" else 1)) % 1
                b = h * (f if k in ("rain", "snow") else 1 - f)
                a += math.sin(i + u) * w * 0.025
                z = int(1 + v * L * 0.018)
                if k == "rain":
                    g.line((a, b, a - 3, b + L * 0.055), "#a7c3ec", 1)
                    continue
                if k in ("fire", "smoke", "sparks"):
                    a = x + (a - x) * (0.22 + f * 0.42)
                    b = h * (0.96 - f * 0.75)
                    z = (
                        max(1, int(L * 0.042 * (1 - f)))
                        if k == "fire"
                        else int(L * 0.085) if k == "smoke" else z
                    )
                    c = (
                        (255, round(75 + 160 * f), 36, int(230 * (1 - f)))
                        if k != "smoke"
                        else (172, 190, 210, int(110 * (1 - f)))
                    )
                if k == "bokeh":
                    z *= 6
                g.ellipse((a - z, b - z, a + z, b + z), fill=c)
            if k in ("smoke", "bokeh", "fire"):
                im = im.filter(ImageFilter.GaussianBlur(L * 0.025))
        elif k == "route":
            pts = [(w * a, h * b) for a, b in d["points"]]
            p = min(1, u / d.get("reveal", 2)) * (len(pts) - 1)
            i = min(int(p), len(pts) - 2)
            a, b = [v + (p - i) * (z - v) for v, z in zip(pts[i], pts[i + 1])]
            g.line(pts[: i + 1] + [(a, b)], c, max(2, L // 130), joint="curve")
            g.ellipse((a - 6, b - 6, a + 6, b + 6), "white")
        elif k in ("bars", "spectrum"):
            vals = d["values"] if k == "bars" else self.data("bands")[round(t * P.fps)]
            for i, v in enumerate(vals):
                a = w * (0.12 + i * 0.76 / len(vals))
                z = float(v) * min(1, u * 2)
                g.rounded_rectangle(
                    (a, h * 0.72 - L * 0.38 * z, a + w * 0.54 / len(vals), h * 0.72),
                    radius=3,
                    fill=c,
                )
        elif k == "bot":
            m = self.data("mouth")
            op = m[min(len(m) - 1, int(t * 100))]
            y += int(math.sin(4 * u) * L * 0.015)
            g.rounded_rectangle(
                (x - r, y - 0.68 * r, x + r, y + 0.68 * r),
                r * 0.4,
                fill="#143244",
                outline=c,
                width=3,
            )
            for a in [x - r * 0.4, x + r * 0.4]:
                e = r * (0.025 if u % 2.1 < 0.1 else 0.12)
                g.ellipse((a - e, y - e - r * 0.16, a + e, y + e - r * 0.16), c)
            e = r * (0.02 + 0.14 * op)
            g.rounded_rectangle(
                (x - 0.19 * r, y + 0.27 * r - e, x + 0.19 * r, y + 0.27 * r + e),
                e,
                fill=c,
            )
        elif k == "flare":
            for z in range(r, 0, -2):
                g.ellipse(
                    (x - z, y - z, x + z, y + z),
                    (255, 190, 98, int(200 * (1 - z / r) ** 6)),
                )
            g.line((0, y, w, y), (255, 230, 180, 160), 2)
        elif k == "3d":
            a = np.array(Image.open(self.dir / f"{self.i}-{j:05}.png").convert("RGBA"))
            if d.get("denoise", True):
                a[:, :, :3] = cv2.bilateralFilter(
                    cv2.medianBlur(a[:, :, :3], 3), 5, 40, 4
                )
            return Image.fromarray(a)
        else:
            raise ValueError(k)
        return im

    def finish(self, im, t, j):
        w, h = im.size
        s = self.s
        for fx in s.get("fx", self.P.spec.get("style", {}).get("fx", [])):
            if fx == "glow":
                blur = im.convert("RGB").filter(
                    ImageFilter.GaussianBlur(min(w, h) * 0.022)
                )
                img = ImageChops.screen(
                    im.convert("RGB"), ImageEnhance.Brightness(blur).enhance(0.44)
                )
                img.putalpha(im.getchannel("A"))
                im = img
            elif fx == "rgb":
                a, b, c, z = im.split()
                im = Image.merge(
                    "RGBA",
                    (ImageChops.offset(a, 3, 0), b, ImageChops.offset(c, -3, 0), z),
                )
            elif fx in ("night", "thermal"):
                obj = ImageOps.colorize(
                    im.convert("L"),
                    "#001900" if fx == "night" else "#180344",
                    "#aaff9c" if fx == "night" else "#ffef66",
                    mid="#278339" if fx == "night" else "#d51841",
                )
                obj.putalpha(im.getchannel("A"))
                im = obj
            elif fx == "scan":
                g = ImageDraw.Draw(im)
                for y in range(j % 5, h, 5):
                    g.line((0, y, w, y), (7, 21, 30, 245))
            elif fx in ("grain", "vignette"):
                a = np.array(im)
                y, x = np.ogrid[-1 : 1 : complex(h), -1 : 1 : complex(w)]
                a[:, :, :3] = np.clip(
                    (
                        a[:, :, :3] * (1 - 0.29 * (x * x + y * y)[:, :, None])
                        if fx == "vignette"
                        else a[:, :, :3]
                        + np.random.default_rng(j).normal(0, 5, (h, w, 1))
                    ),
                    0,
                    255,
                )
                im = Image.fromarray(a)
            elif fx == "blur":
                im = im.filter(ImageFilter.GaussianBlur(value(s, "blur", t, 3)))
            elif fx == "grade":
                for cls, key in [
                    (ImageEnhance.Color, "saturation"),
                    (ImageEnhance.Contrast, "contrast"),
                    (ImageEnhance.Brightness, "brightness"),
                ]:
                    im = cls(im).enhance(value(s, key, t, 1))
            elif fx == "shake":
                im = ImageChops.offset(
                    im, int(math.sin(44 * t) * 4), int(math.cos(37 * t) * 4)
                )
            else:
                raise ValueError(fx)
        if s.get("subtitle"):
            for i, line in enumerate(s["subtitle"].splitlines()):
                ob = text_image(
                    self.P,
                    {
                        "text": line,
                        "size": 0.043,
                        "weight": "bold",
                        "direction": s.get(
                            "directions",
                            [
                                (
                                    "rtl"
                                    if any("\u0600" <= a <= "\u06ff" for a in line)
                                    else "ltr"
                                )
                            ]
                            * 10,
                        )[i],
                    },
                    t,
                )
                a = (w - ob.width) // 2
                b = int(
                    h * s.get("subtitle_y", 0.84)
                    + i * min(w, h) * 0.062
                    - ob.height / 2
                    + max(0, 0.23 - t) * 40
                )
                ImageDraw.Draw(im).rounded_rectangle(
                    (a, b + ob.height * 0.17, a + ob.width, b + ob.height * 0.83),
                    6,
                    fill="#08101a",
                )
                im.alpha_composite(ob, (a, b))
        return im


def blend(a, b, u, kind):
    if kind in ("fade", "slide", "wipe", "cut"):
        return transition(a, b, u, kind)
    w, h = a.size
    v = math.sin(math.pi * u)
    if kind in ("flash", "burn"):
        return Image.blend(
            Image.blend(a, b, u),
            Image.new("RGBA", a.size, "white" if kind == "flash" else "#ff6b20"),
            v**4,
        )
    if kind == "zoom":
        p = int(w * 0.14 * v)
        q = int(h * 0.14 * v)
        return Image.blend(a, b, u).crop((p, q, w - p, h - q)).resize(a.size)
    if kind in ("rgb", "glitch", "whip"):
        im = Image.blend(a, b, u)
        if kind == "whip":
            return ImageChops.offset(im, int(w * u), 0).filter(
                ImageFilter.BoxBlur(v * 5)
            )
        if kind == "glitch":
            rng = random.Random(int(u * 89))
            for _ in range(18):
                y = int(rng.random() * h)
                im.paste(
                    ImageChops.offset(
                        im.crop((0, y, w, y + 12)),
                        int(rng.uniform(-1, 1) * v * w * 0.16),
                        0,
                    ),
                    (0, y),
                )
        r, g, bl, z = im.split()
        return Image.merge(
            "RGBA",
            (
                ImageChops.offset(r, int(v * 12), 0),
                g,
                ImageChops.offset(bl, -int(v * 12), 0),
                z,
            ),
        )
    y, x = np.ogrid[:h, :w]
    x = x / w
    y = y / h
    if kind == "portal":
        mask = np.hypot(x - 0.5, y - 0.5) * 1.414
    elif kind == "liquid":
        mask = x + np.sin(18 * y + 6 * u) * 0.1 * v
    elif kind in ("dissolve", "ink", "smoke", "shatter"):
        k = {"ink": 10, "smoke": 18, "dissolve": 180, "shatter": 24}[kind]
        mask = cv2.resize(
            np.random.default_rng(42).random((k, k)),
            (w, h),
            interpolation=(
                cv2.INTER_NEAREST
                if kind in ("dissolve", "shatter")
                else cv2.INTER_LINEAR
            ),
        )
        if kind == "ink":
            mask = mask * 0.35 + 0.65 * np.hypot(x - 0.5, y - 0.5) * 1.414
    elif kind in ("scan", "sweep"):
        mask = y + 0 * x if kind == "scan" else 0.75 * x + 0.25 * y
    else:
        raise ValueError(kind)
    m = Image.fromarray(
        np.clip(((u * 1.08 - mask) / 0.08) * 255, 0, 255).astype("uint8")
    )
    return Image.composite(b, a, m)
