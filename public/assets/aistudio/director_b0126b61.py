"""Portable template library, shared briefs and optional model providers."""

import argparse, os, re, sys, json, urllib.request, base64, importlib.util
from pathlib import Path
from core import read, save, commit, ROOT
from PIL import Image

TEMPLATES = {
    "ad": ("gold_dark", "glow", "zoom", "particles", "1:1", 3),
    "cinema": ("gold_dark", "vignette", "burn", "flare", "16:9", 4),
    "tech": ("blue_dark", "glow", "scan", "hud", "9:16", 3),
    "sport": ("lime_dark", "grain", "whip", "bars", "9:16", 2.5),
    "auto": ("orange_dark", "vignette", "sweep", "hud", "16:9", 3),
    "learn": ("blue_dark", "grade", "slide", "bars", "16:9", 4),
    "news": ("red_dark", "grade", "wipe", "route", "16:9", 3),
    "social": ("violet_dark", "glow", "liquid", "particles", "9:16", 2.5),
    "gaming": ("lime_dark", "rgb", "glitch", "hud", "16:9", 3),
    "company": ("blue_dark", "grade", "fade", "particles", "4:5", 3.5),
    "doc": ("gold_dark", "grain", "ink", "route", "16:9", 4),
    "music": ("violet_dark", "glow", "portal", "spectrum", "1:1", 3),
}
ROLES = {
    "director": "story arc and audience",
    "animator": "layer keyframes",
    "editor": "cuts and take selection",
    "voice": "speaker, pronunciation and reading time",
    "sound": "music, gain and cue placement",
    "camera": "composition and camera path",
    "artist3d": "geometry, lights and materials",
    "color": "consistent style and palette",
    "translator": "localize text, preserve names",
    "inspector": "continuity, factual and timing problems",
}


def generate(text, template=None, variant=0, accent=None):
    if not template:
        template = next(
            (
                k
                for k, words in [
                    ("auto", "موتور|خودرو|car"),
                    ("music", "موسیقی|music"),
                    ("learn", "درس|آموزش|learn"),
                    ("gaming", "بازی|gaming"),
                    ("sport", "ورزش|sport"),
                    ("tech", "فناوری|اپلیکیشن|هوش|app|tech"),
                ]
                if re.search(words, text, re.I)
            ),
            "ad",
        )
    pal, fx, tr, kind, fmt, dur = TEMPLATES[template]
    ar = bool(re.search("[ء-ي]", text))
    lang = "fa" if re.search("[پچژگکی]", text) else "ar" if ar else "en"
    chunks = [a.strip() for a in re.split(r"[.!?؟؛\n]+", text) if a.strip()]
    lines = [
        " ".join(a.split()[i : i + 6])
        for a in chunks
        for i in range(0, len(a.split()), 6)
    ]
    if not lines:
        raise ValueError("empty brief")
    if len(lines) == 1:
        intro, outro = {
            "fa": ("از نزدیک ببین", "همین امروز شروع کن"),
            "ar": ("نظرة عن قرب", "ابدأ اليوم"),
            "en": ("A closer look", "Start today"),
        }[lang]
        lines = (
            [intro, lines[0], outro] if variant % 2 == 0 else [lines[0], intro, outro]
        )
    scenes = []
    for i, line in enumerate(lines):
        el = dict(kind=kind, scale=0.48, y=0.32)
        if kind == "route":
            el.update(points=[[0.1, 0.7], [0.3, 0.32], [0.55, 0.65], [0.9, 0.2]])
        if kind == "bars":
            el.update(values=[0.23, 0.54, 0.35, 0.92, 0.72, 1])
        if kind == "particles":
            el.update(scale=1, y=0.5, opacity=0.24)
        scenes.append(
            dict(
                clean=True,
                dur=dur,
                transition=[tr, "fade", "slide"][(i - 1 + variant) % 3],
                layers=[
                    el,
                    dict(
                        text=line,
                        y=[[0, 0.71], [0.75, 0.62]],
                        type="words" if variant % 2 == 0 else "type",
                    ),
                    dict(shape="box", w=[[0, 0.01], [1, 0.25]], h=0.006, y=0.74),
                ],
            )
        )
    q = dict(
        format=fmt, lang=lang, fps=30, style=dict(palette=pal, fx=[fx]), scenes=scenes
    )
    if accent:
        q["style"]["colors"] = {"accent": accent}
    if template == "music":
        q["tracks"] = [dict(sfx="pulse", role="music", gain=0.2)]
    return q


def request(endpoint, body):
    url = os.environ.get("MOTION_API", "http://127.0.0.1:11434/v1").rstrip("/")
    if not re.fullmatch(r"http://(localhost|127\.0\.0\.1)(:\d+)?/v1", url):
        if not url.startswith("https://") or os.getenv("MOTION_ALLOW_NETWORK") != "1":
            raise ValueError("explicit HTTPS network opt-in required")
    hdr = {"Content-Type": "application/json"}
    if os.getenv("MOTION_KEY"):
        hdr["Authorization"] = "Bearer " + os.environ["MOTION_KEY"]

    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a):
            raise ValueError("redirect blocked")

    req = urllib.request.Request(url + "/" + endpoint, json.dumps(body).encode(), hdr)
    with urllib.request.build_opener(NoRedirect()).open(req, timeout=240) as r:
        return json.load(r)


def team(text, project, roles):
    # Each pass sees the same project and all earlier review notes.
    shared = {"brief": text, "project": project, "notes": {}}
    for role in roles:
        instruction = (
            ROLES[role]
            + '. Return JSON {"note":"...","project":{...}} with the full updated project. Preserve paths, make no new file references, no commands. Seconds for dur, clean:true, text layers use x,y between 0 and 1.'
        )
        ans = request(
            "chat/completions",
            dict(
                model=os.environ["MOTION_MODEL"],
                messages=[
                    dict(role="system", content=instruction),
                    dict(role="user", content=json.dumps(shared, ensure_ascii=False)),
                ],
            ),
        )
        result = json.loads(ans["choices"][0]["message"]["content"])
        if not result["project"].get("scenes"):
            raise ValueError("invalid model reply")
        shared["notes"][role] = result["note"]
        shared["project"] = result["project"]
    return shared


def plugin(path, job):
    spec = importlib.util.spec_from_file_location("motion_user_plugin", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.run(job)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument(
        "action", choices=["list", "new", "team", "image", "plugin", "reuse"]
    )
    p.add_argument("text", nargs="?", default="")
    p.add_argument("out", nargs="?")
    p.add_argument("--style", choices=TEMPLATES)
    p.add_argument("--accent")
    p.add_argument("--variant", type=int, default=0)
    p.add_argument("--source")
    p.add_argument("--roles", default="director,editor,inspector")
    a = p.parse_args()
    if a.action == "list":
        for k, v in TEMPLATES.items():
            if a.text.lower() in str((k, v)).lower():
                print(k, *v)
    elif a.action == "new":
        commit(a.out, generate(a.text, a.style, a.variant, a.accent))
    elif a.action == "team":
        r = team(a.text, read(a.source), a.roles.split(","))
        commit(a.out, r["project"])
        save(a.out + ".notes.json", r["notes"])
    elif a.action == "image":
        b = request(
            "images/generations",
            dict(
                model=os.environ["MOTION_IMAGE_MODEL"],
                prompt=a.text,
                response_format="b64_json",
            ),
        )
        import io

        im = Image.open(io.BytesIO(base64.b64decode(b["data"][0]["b64_json"])))
        im.save(a.out)
    elif a.action == "reuse":
        q = read(a.source)
        items = a.text.split("|")
        targets = [d for s in q["scenes"] for d in s.get("layers", []) if "text" in d]
        if len(items) != len(targets):
            raise ValueError(f"expected {len(targets)} texts")
        for d, t in zip(targets, items):
            d["text"] = t
        commit(a.out, q)
    else:
        commit(a.out, plugin(a.source, read(a.text)))
