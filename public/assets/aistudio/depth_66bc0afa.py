import subprocess
from pathlib import Path
from core import CFG, ROOT, save, asset


def depth(P, r, i, folder):
    d = [a for a in P.spec["scenes"][i].get("layers", []) if a.get("kind") == "3d"]
    if not d:
        return
    if len(d) > 1:
        raise ValueError("use one 3D stage per shot")
    job = dict(
        d[0], index=i, frames=r["cuts"][i + 1] - r["cuts"][i], size=r["size"], fps=P.fps
    )
    if job.get("model"):
        job["model"] = str(asset(Path(P.base), job["model"]))
    job.setdefault("samples", CFG["samples"])
    path = folder / "stage.json"
    save(path, job)
    with open(folder / "blender.log", "w") as log:
        code = subprocess.call(
            [
                "blender",
                "-b",
                "--factory-startup",
                "--disable-autoexec",
                "-t",
                str(r["system"]["threads"]),
                "--python-exit-code",
                "1",
                "-P",
                str(ROOT / "blender_stage.py"),
                "--",
                str(path),
            ],
            stdout=log,
            stderr=subprocess.STDOUT,
        )
    if code:
        raise RuntimeError((folder / "blender.log").read_text(errors="replace")[-1500:])
