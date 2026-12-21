"""Lossless scene cache. Never expose a partially written cache entry."""

import json, hashlib, subprocess, os, shutil
from pathlib import Path
from PIL import Image
from core import CFG, digest, ROOT
from depth import depth
from effects import Composite, blend


def key(P, r, i, folder):
    s = P.spec["scenes"][i]
    metadata = {
        k: v
        for k, v in P.spec.items()
        if k not in ("scenes", "out", "audio", "tracks", "speakers", "font_dir")
    }
    visual = {k: v for k, v in s.items() if k not in ("tracks", "transition", "cross")}
    source = json.dumps(visual, ensure_ascii=False)
    deps = {k: v for k, v in r["files"].items() if k in source or k in str(metadata)}
    if not s.get("clean"):
        metadata.update(
            t=P.starts,
            total=P.total,
            index=i,
            previous=P.spec["scenes"][i - 1] if i else None,
        )
    for k, kind in [("mouth", "bot"), ("bands", "spectrum")]:
        if any(d.get("kind") == kind for d in s.get("layers", [])):
            deps[k] = digest(folder / (k + ".npy"))
            metadata["offset"] = P.starts[i]
    code = [
        digest(ROOT / p)
        for p in [
            "effects.py",
            "timeline.py",
            "blender_stage.py",
            "depth.py",
            "engine.py",
            "cache.py",
        ]
    ]
    fonts = [digest(p) for p in sorted((ROOT / "fonts").glob("*.ttf"))]
    data = [
        CFG,
        metadata,
        visual,
        deps,
        r["size"],
        r["cuts"][i + 1] - r["cuts"][i],
        code,
        fonts,
    ]
    return hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()


def frames(P, r, folder, cache):
    cache.mkdir(exist_ok=True, parents=True)
    prev = None
    last = None
    r["reused"] = []
    r["built"] = []
    r["transitions"] = []
    for i, (start, end) in enumerate(zip(r["cuts"], r["cuts"][1:])):
        path = cache / (key(P, r, i, folder) + ".mkv")
        s = P.spec["scenes"][i]
        count = end - start
        if not path.exists():
            need = (
                P.W
                * P.H
                * count
                * (
                    5
                    if any(d.get("kind") == "3d" for d in s.get("layers", []))
                    else 0.5
                )
            )
            if shutil.disk_usage(folder).free < need + CFG["reserve_mb"] * 2**20:
                raise OSError("insufficient estimated cache space")
            depth(P, r, i, folder)
            shot = Composite(P, i, folder)
            tmp = folder / "part.mkv"
            cmd = [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "rawvideo",
                "-pix_fmt",
                "rgba",
                "-s",
                f"{P.W}x{P.H}",
                "-r",
                str(P.fps),
                "-i",
                "-",
                "-c:v",
                "ffv1",
                "-pix_fmt",
                "bgra",
                "-threads",
                str(r["system"]["threads"]),
                str(tmp),
            ]
            try:
                with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
                    for j in range(count):
                        proc.stdin.write(shot.draw(j).tobytes())
                    proc.stdin.close()
                    if proc.wait():
                        raise RuntimeError("cache encode failed")
                os.replace(tmp, path)
            finally:
                shot.close()
                for f in folder.glob(f"{i}-*.png"):
                    f.unlink()
            r["built"].append(i + 1)
        else:
            r["reused"].append(i + 1)
        kind = s.get("transition", "auto" if s.get("clean") else "cut")
        if kind == "auto":
            prior = P.spec["scenes"][i - 1] if i else {}
            tags = {
                d.get("kind") for d in s.get("layers", []) + prior.get("layers", [])
            }
            kind = (
                "scan"
                if "hud" in tags
                else (
                    "zoom"
                    if "3d" in tags
                    else "sweep" if "spectrum" in tags else "fade"
                )
            )
            if kind == last:
                kind = "slide"
        last = kind
        r["transitions"].append(kind if i else "start")
        cmd = [
            "ffmpeg",
            "-v",
            "error",
            "-threads",
            "2",
            "-i",
            str(path),
            "-pix_fmt",
            "rgba",
            "-f",
            "rawvideo",
            "-",
        ]
        with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
            for j in range(count):
                raw = proc.stdout.read(P.W * P.H * 4)
                if len(raw) != P.W * P.H * 4:
                    proc.stdout.close()
                    proc.wait()
                    path.unlink(missing_ok=True)
                    raise RuntimeError("damaged cache removed, retry")
                im = Image.frombytes("RGBA", (P.W, P.H), raw)
                u = j / max(1, min(count, round(P.fps * s.get("cross", 0.35))))
                if prev is not None and u < 1:
                    im = blend(prev, im, u, kind)
                yield im
            if proc.wait():
                raise RuntimeError("cache decode failed")
            prev = im
