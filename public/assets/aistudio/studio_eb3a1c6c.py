"""Command line entry point. File extension chooses the delivery container."""

import argparse, subprocess, tempfile, os, sys, shutil, traceback, time, json
from pathlib import Path
from PIL import Image
from core import prepare, CFG, save, read
from audio import mix, subs
from cache import frames


def probe(p):
    return json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-count_frames",
                "-show_streams",
                "-of",
                "json",
                str(p),
            ]
        )
    )["streams"]


def video_flags(ext, codec, rate, r):
    enc = {
        "mp4": {"h264": "libx264", "h265": "libx265", "nvenc": "h264_nvenc"}[codec],
        "webm": "libvpx-vp9",
        "mov": "prores_ks",
        "gif": "gif",
        "webp": "libwebp_anim",
    }[ext]
    flags = ["-c:v", enc, "-threads", str(r["system"]["threads"])]
    if ext == "mov":
        return flags + ["-profile:v", "4", "-pix_fmt", "yuva444p10le"]
    if ext in ["gif", "webp"]:
        return flags + ["-loop", "0"]
    if ext == "webm":
        return flags + [
            "-pix_fmt",
            "yuva420p",
            "-b:v",
            rate or "0",
            "-crf",
            "25",
            "-auto-alt-ref",
            "0",
        ]
    if codec == "h265":
        flags += [
            "-x265-params",
            "pools=none:frame-threads=2:log-level=error",
            "-tag:v",
            "hvc1",
        ]
    flags += ["-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    return flags + (
        ["-b:v", rate]
        if rate
        else ["-cq" if codec == "nvenc" else "-crf", str(CFG["crf"])]
    )


def render(
    src,
    out,
    preview=False,
    only=None,
    codec=None,
    rate=None,
    mute=None,
    size=None,
    fps=None,
):
    src = Path(src).resolve()
    out = Path(out).resolve()
    out.parent.mkdir(exist_ok=True, parents=True)
    t0 = time.monotonic()
    ext = out.suffix[1:].lower()
    if ext not in "mp4 mov webm gif webp png jpg wav mp3".split():
        raise ValueError("unsupported extension")
    P, r = prepare(src, preview, only, size, fps)
    if any((src.parent / name).resolve() == out for name in r["files"]):
        raise ValueError("output cannot replace input")
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        raise RuntimeError("Install FFmpeg and ffprobe")
    if mute:
        for s in [P.spec, *P.spec["scenes"]] + (
            [P.full.spec, *P.full.spec["scenes"]] if hasattr(P, "full") else []
        ):
            s["tracks"] = [
                a
                for a in s.get("tracks", [])
                if a.get("role", "voice" if "say" in a else "fx") != mute
            ]
        if mute == "music":
            P.spec.pop("audio", None)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        folder = Path(temp)
        tmp = folder / ("film." + ext)
        cues = mix(P, r, folder)
        wav = folder / "mix.wav"
        audio = wav.is_file() and ext in ["mov", "mp4", "webm", "wav", "mp3"]
        if ext in ("wav", "mp3"):
            if not audio:
                raise ValueError("no audio tracks")
            subprocess.run(
                ["ffmpeg", "-v", "error", "-i", str(wav), str(tmp)], check=True
            )
        else:
            seq = ext in ("png", "jpg")
            if seq:
                tmp = folder / "sequence"
                tmp.mkdir()
                dest = out.with_suffix("." + ext + "-frames")
                if dest.exists():
                    raise FileExistsError(dest)
            else:
                sound = (
                    [
                        "-i",
                        str(wav),
                        "-c:a",
                        dict(mov="pcm_s16le", webm="libopus", mp4="aac")[ext],
                    ]
                    if audio
                    else []
                )
                flags = video_flags(ext, codec or CFG["codec"], rate, r)
                cmd = [
                    "ffmpeg",
                    "-loglevel",
                    "error",
                    "-y",
                    "-f",
                    "rawvideo",
                    "-s",
                    f"{P.W}x{P.H}",
                    "-r",
                    str(P.fps),
                    "-pix_fmt",
                    "rgba",
                    "-i",
                    "-",
                    *sound,
                    *flags,
                    str(tmp),
                ]
                proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
            cuts = r["cuts"]
            picks = {
                int(a + 0.74 * (b - a)): i
                for i, (a, b) in enumerate(zip(cuts, cuts[1:]))
            }
            width = 260
            height = round(width * P.H / P.W)
            cols = min(len(picks), 3)
            board = Image.new(
                "RGB", (width * cols, height * ((len(picks) + cols - 1) // cols))
            )
            try:
                for j, im in enumerate(
                    frames(P, r, folder, out.parent / ".motion-cache")
                ):
                    if j in picks:
                        i = picks[j]
                        board.paste(
                            im.resize((width, height)),
                            ((i % cols) * width, (i // cols) * height),
                        )
                        if i == 0:
                            im.save(folder / "cover.png")
                    if seq:
                        (im if ext == "png" else im.convert("RGB")).save(
                            tmp / f"{j:06}.{ext}"
                        )
                    else:
                        proc.stdin.write(im.tobytes())
            finally:
                if not seq:
                    try:
                        proc.stdin.close()
                    finally:
                        proc.wait()
            if not seq and proc.returncode:
                raise RuntimeError("FFmpeg export failed")
            if seq:
                if len(list(tmp.iterdir())) != P.nframes:
                    raise ValueError("sequence length")
                out = dest
            os.replace(folder / "cover.png", out.with_suffix(".cover.png"))
            board.save(out.with_suffix(".board.png"))
        if tmp.is_file():
            if ext == "webp":
                with Image.open(tmp) as img:
                    if img.size != (P.W, P.H) or not 1 <= img.n_frames <= P.nframes:
                        raise ValueError("WebP mismatch")
            else:
                streams = probe(tmp)
                r["streams"] = [s["codec_name"] for s in streams]
                if audio and not any(s["codec_type"] == "audio" for s in streams):
                    raise ValueError("missing audio")
                if ext not in ("wav", "mp3"):
                    v = next(s for s in streams if s["codec_type"] == "video")
                    if [v["width"], v["height"]] != r["size"] or int(
                        v["nb_read_frames"]
                    ) != P.nframes:
                        raise ValueError("frame mismatch")
                subprocess.run(
                    [
                        "ffmpeg",
                        "-v",
                        "error",
                        "-xerror",
                        "-i",
                        str(tmp),
                        "-f",
                        "null",
                        "-",
                    ],
                    check=True,
                )
            r["bytes"] = tmp.stat().st_size
        os.replace(tmp, out)
        if cues:
            subs(cues, out.with_suffix(""))
        r.update(elapsed=round(time.monotonic() - t0, 2), qc="pass")
        save(out.with_suffix(".report.json"), r)
        print(out, r["qc"], r["elapsed"], r.get("reused", []), flush=True)
        return r


def main():
    p = argparse.ArgumentParser()
    p.add_argument("project")
    p.add_argument("out", nargs="?")
    p.add_argument("--preview", action="store_true")
    p.add_argument("--scene", type=int)
    p.add_argument("--codec", choices=["h264", "h265", "nvenc"])
    p.add_argument("--bitrate")
    p.add_argument("--mute", choices=["voice", "music", "fx"])
    p.add_argument("--size")
    p.add_argument("--fps", type=int)
    p.add_argument("--queue", action="store_true")
    a = p.parse_args()
    if a.queue:
        path = Path(a.project).resolve()
        jobs = read(path)
        state = path.with_suffix(".status.json")
        for i, job in enumerate(jobs):
            if path.with_suffix(".pause").exists():
                break
            save(state, dict(current=i + 1, total=len(jobs)))
            render(
                path.parent / job["src"],
                path.parent / job["out"],
                **job.get("options", {}),
            )
            save(state, dict(finished=i + 1, total=len(jobs)))
    else:
        if not a.out:
            p.error("output required")
        render(
            a.project,
            a.out,
            a.preview,
            a.scene,
            a.codec,
            a.bitrate,
            a.mute,
            a.size,
            a.fps,
        )


if __name__ == "__main__":
    try:
        main()
    except Exception:
        Path("motion-error.log").write_text(traceback.format_exc(), "utf8")
        raise
