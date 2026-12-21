import os, json, time, sys, shutil, hashlib, subprocess, re, tempfile
from pathlib import Path
from PIL import features
import engine

ROOT = Path(__file__).resolve().parent


def read(p):
    return json.loads(Path(p).read_text("utf-8-sig"))


CFG = read(ROOT / "settings.json")


def save(p, obj):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        "w", encoding="utf8", dir=p.parent, delete=False
    ) as t:
        json.dump(obj, t, ensure_ascii=False, indent=2, allow_nan=False)
    os.replace(t.name, p)


def commit(path, data):
    path = Path(path)
    if path.exists():
        save(
            path.parent / ".history" / path.stem / f"{time.time_ns()}.json", read(path)
        )
    save(path, data)


def asset(base, name):
    p = (base / name).resolve()
    if not p.is_relative_to(base.resolve()) or not p.is_file():
        raise ValueError(f"Missing or outside project: {name}")
    return p


def digest(p):
    with open(p, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def system():
    gpu = ""
    if shutil.which("nvidia-smi"):
        gpu = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,memory.free", "--format=csv,noheader"],
            capture_output=True,
            text=True,
        ).stdout.strip()
    try:
        import psutil

        free = psutil.virtual_memory().available // 2**20
    except ImportError:
        free = None
    return dict(
        cpu=os.cpu_count(),
        ram_free_mb=free,
        nvidia=gpu,
        threads=max(1, min(os.cpu_count() or 1, CFG["threads"])),
        raqm=features.check("raqm"),
    )


def prepare(path, preview=False, only=None, size=None, fps=None):
    path = Path(path).resolve()
    base = path.parent
    q = read(path)
    if size:
        q["format"] = (
            list(map(int, size.lower().split("x"))) if isinstance(size, str) else size
        )
    if fps:
        q["fps"] = fps
    all_scenes = q.get("scenes", [])
    if only is not None:
        if not 1 <= only <= len(q["scenes"]):
            raise ValueError("scene index starts at 1")
        q["scenes"] = [q["scenes"][only - 1]]
    style = q.get("style", {})
    for k in ("palette", "colors", "brand", "lang", "head_size", "body_size"):
        if k in style:
            q[k] = style[k]
    q["font_dir"] = str(ROOT / "fonts")
    if not q.get("scenes"):
        raise ValueError("empty timeline")
    fmt = q.get("format", "9:16")
    if isinstance(fmt, str) and fmt not in ["9:16", "16:9", "4:5", "4:3", "1:1"]:
        raise ValueError("invalid format")
    if any(not 0.05 <= float(s.get("dur", 3.4)) <= 3600 for s in q["scenes"]):
        raise ValueError("duration")
    P = engine.Project(q, str(base))
    w, h, f = P.W, P.H, P.fps
    if not (
        1 <= f <= 120 and min(w, h) >= 120 and max(w, h) <= 8192 and w % 2 == h % 2 == 0
    ):
        raise ValueError("even dimensions 120..8192, fps 1..120")
    hw = system()
    if not hw["raqm"] and re.search("[\u0600-\u06ff]", str(q)):
        raise ValueError("RTL requires Pillow with libraqm")
    if preview:
        scale = min(
            1,
            (
                min(360, CFG["preview"])
                if (hw["ram_free_mb"] or 9999) < 2048
                else CFG["preview"]
            )
            / max(w, h),
        )
        q["format"] = [max(2, round(x * scale / 2) * 2) for x in (w, h)]
        for k in ("head_size", "body_size"):
            if q.get(k):
                q[k] = round(q[k] * scale)
        P = engine.Project(q, str(base))
    refs = set()

    def collect(d):
        if isinstance(d, dict):
            for k, v in d.items():
                if (
                    k in ("src", "logo", "path", "model", "font", "mask_file")
                    and isinstance(v, str)
                    and v
                ):
                    refs.add(v)
                else:
                    collect(v)
        elif isinstance(d, list):
            for v in d:
                collect(v)

    if isinstance(q.get("audio"), str):
        refs.add(q["audio"])
    collect(q)
    files = {r: digest(asset(base, r)) for r in sorted(refs)}
    cuts = [round(x * f) for x in P.starts] + [P.nframes]
    if any(a >= b for a, b in zip(cuts, cuts[1:])):
        raise ValueError("scene shorter than one frame")
    px = P.W * P.H
    report = dict(
        system=hw,
        files=files,
        cuts=cuts,
        seconds=P.nframes / f,
        size=[P.W, P.H],
        fps=f,
        frames=P.nframes,
        estimated_h264_MB=round(px * P.nframes * 0.09 / 8e6, 2),
        estimated_2d_seconds=round(px * P.nframes / 15e6, 2),
        warnings=engine.validate(P),
    )
    if shutil.disk_usage(base).free < CFG["reserve_mb"] * 2**20 + px * P.nframes * 0.05:
        raise OSError("low disk space")
    if only is not None:
        P.full = engine.Project(dict(q, scenes=all_scenes), str(base))
        P.offset = round(P.full.starts[only - 1] * f)
        P.nframes = round((P.full.starts[only - 1] + P.scenes[0]["dur"]) * f) - P.offset
        report.update(frames=P.nframes, cuts=[0, P.nframes], seconds=P.nframes / f)
        collect(all_scenes)
        report["files"] = {r: digest(asset(base, r)) for r in sorted(refs)}
    return P, report


if __name__ == "__main__":
    path = Path(sys.argv[1])
    if len(sys.argv) > 2:
        if sys.argv[2] == "restore":
            commit(
                path,
                read(
                    path.parent
                    / ".history"
                    / path.stem
                    / (str(int(sys.argv[3])) + ".json")
                ),
            )
        elif sys.argv[2] == "patch":
            d = read(path)
            i = int(sys.argv[3])
            assert 1 <= i <= len(d["scenes"])
            d["scenes"][i - 1].update(read(sys.argv[4]))
            commit(path, d)
        else:
            raise ValueError("patch INDEX patch.json | restore TIMESTAMP")
    print(json.dumps(prepare(path)[1], ensure_ascii=False, indent=2))
