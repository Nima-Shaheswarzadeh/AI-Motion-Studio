"""Non-destructive utility jobs. Only local files and fixed filter graphs."""

import argparse, subprocess, re, json
from pathlib import Path
from core import save


def remove_pauses(src, dst):
    log = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(src),
            "-af",
            "silencedetect=n=-38dB:d=0.45",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    ).stderr
    if "Audio:" not in log:
        raise ValueError("missing audio stream")
    duration = float(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "csv=p=0",
                str(src),
            ]
        )
    )
    cursor = 0
    spans = []
    for kind, ts in re.findall(r"silence_(start|end): ([.0-9]+)", log):
        if kind == "start":
            if float(ts) - cursor > 0.08:
                spans.append((cursor, min(duration, float(ts) + 0.08)))
        else:
            cursor = max(0, float(ts) - 0.08)
    if duration - cursor > 0.12:
        spans.append((cursor, duration))
    if not spans:
        raise ValueError("no spoken segments detected")
    filters = []
    labels = ""
    for i, (a, b) in enumerate(spans):
        filters.extend(
            [
                f"[0:v]trim=start={a}:end={b},setpts=PTS-STARTPTS[v{i}]",
                f"[0:a]atrim=start={a}:end={b},asetpts=PTS-STARTPTS[a{i}]",
            ]
        )
        labels += f"[v{i}][a{i}]"
    filters.append(labels + f"concat=n={len(spans)}:v=1:a=1[v][a]")
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-n",
            "-i",
            str(src),
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[v]",
            "-map",
            "[a]",
            "-c:v",
            "libx264",
            "-c:a",
            "aac",
            str(dst),
        ],
        check=True,
    )
    save(dst.with_suffix(".edits.json"), spans)


def main():
    p = argparse.ArgumentParser()
    p.add_argument(
        "action",
        choices=[
            "proxy",
            "stable",
            "trim-silence",
            "loop",
            "upscale",
            "key",
            "cutout",
            "inpaint",
        ],
    )
    p.add_argument("src", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--mask", type=Path)
    a = p.parse_args()
    if a.out.exists():
        raise FileExistsError(a.out)
    if a.action == "trim-silence":
        return remove_pauses(a.src, a.out)
    if a.action == "inpaint":
        import cv2
        import numpy as np

        def load(path, mode):
            return cv2.imdecode(np.fromfile(path, dtype="uint8"), mode)

        obj = cv2.inpaint(load(a.src, 1), load(a.mask, 0), 4, cv2.INPAINT_TELEA)
        cv2.imencode(a.out.suffix, obj)[1].tofile(a.out)
        return
    if a.action == "cutout":
        from rembg import remove

        a.out.write_bytes(remove(a.src.read_bytes()))
        return
    filters = {
        "proxy": "scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2",
        "stable": "deshake=rx=16:ry=16",
        "upscale": "scale=iw*2:ih*2:flags=lanczos",
        "key": "format=rgba,colorkey=0x00ff00:0.23:0.08",
        "loop": "split[a][b];[b]reverse,trim=start_frame=1,setpts=PTS-STARTPTS[c];[a][c]concat=n=2:v=1:a=0",
    }
    cmd = ["ffmpeg", "-v", "error", "-n", "-i", str(a.src), "-vf", filters[a.action]]
    if a.action == "loop":
        cmd += ["-an"]
    if a.action == "key" and a.out.suffix == ".mov":
        cmd += ["-c:v", "prores_ks", "-profile:v", "4", "-pix_fmt", "yuva444p10le"]
    subprocess.run(cmd + [str(a.out)], check=True)


if __name__ == "__main__":
    main()
