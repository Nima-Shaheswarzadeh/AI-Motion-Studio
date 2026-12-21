"""Inspect dependencies without downloading anything."""

import sys, subprocess, shutil, importlib.metadata as meta, re
from pathlib import Path
from PIL import features

failed = sys.version_info < (3, 11)
for group in ("requirements.txt", "optional.txt"):
    for dep in Path(__file__).with_name(group).read_text().splitlines():
        name, _, minimum = dep.partition(">=")
        try:
            v = meta.version(name)
            ok = not minimum or tuple(map(int, v.split(".")[:2])) >= tuple(
                map(int, minimum.split("."))
            )
        except meta.PackageNotFoundError:
            v = "missing"
            ok = False
        print(group, dep, v, ok)
        failed |= not ok and group == "requirements.txt"
for name in ["ffmpeg", "ffprobe", "blender"]:
    exe = shutil.which(name)
    print(name, exe or "missing")
    if not exe and name != "blender":
        failed = True
if shutil.which("ffmpeg"):
    enc = subprocess.check_output(["ffmpeg", "-hide_banner", "-encoders"], text=True)
    for name in [
        "libx264",
        "ffv1",
        "aac",
        "libx265",
        "prores_ks",
        "libvpx-vp9",
        "libwebp_anim",
        "libmp3lame",
        "h264_nvenc",
    ]:
        print(name, name in enc)
        if name in ["libx264", "ffv1", "aac"] and name not in enc:
            failed = True
print("RTL", features.check("raqm"))
sys.exit(int(failed or not features.check("raqm")))
