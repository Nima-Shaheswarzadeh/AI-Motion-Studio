import os, sys, subprocess, wave, asyncio
from pathlib import Path
import numpy as np
from core import asset, ROOT, save

SR = 48000


def stamp(x):
    ms = round(x * 1000)
    s, ms = divmod(ms, 1000)
    m, s = divmod(s, 60)
    h, m = divmod(m, 60)
    return f"{h:02}:{m:02}:{s:02}.{ms:03}"


def subs(cues, path):
    for ext in ["srt", "vtt"]:
        txt = "WEBVTT\n\n" if ext == "vtt" else ""
        for i, (a, b, line) in enumerate(sorted(cues), 1):
            times = f"{stamp(a)} --> {stamp(b)}"
            txt += (
                f"{i}\n"
                + (times.replace(".", ",") if ext == "srt" else times)
                + "\n"
                + line
                + "\n\n"
            )
        Path(str(path) + "." + ext).write_text(txt, "utf8")


def synth(kind, dur):
    t = np.arange(round(SR * dur)) / SR
    noise = np.random.default_rng(42).standard_normal(len(t))
    if kind == "hit":
        return np.sin(6.283 * (53 * t - 2 * np.exp(-42 * t))) * np.exp(
            -7 * t
        ) + 0.18 * noise * np.exp(-36 * t)
    if kind == "sweep":
        return (
            np.convolve(noise, np.ones(10) / 5, "same") * np.sin(np.pi * t / dur) ** 3
        )
    if kind == "ui":
        return np.sin(6.283 * 880 * t) * np.exp(-14 * t)
    if kind == "ambient":
        return np.convolve(noise, np.ones(150) / 20, "same")
    if kind == "pulse":
        x = t % 0.5
        beat = t % 0.25
        notes = np.array(
            [
                330,
                494,
                660,
                494,
                294,
                440,
                587,
                880,
                262,
                392,
                523,
                659,
                294,
                440,
                494,
                370,
            ]
        )
        phase = 2 * np.pi * notes[(t * 4).astype(int) % len(notes)] * beat
        bell = (
            (np.sin(phase) + 0.23 * np.sin(phase * 2) + 0.09 * np.sin(phase * 3))
            * np.exp(-14 * beat)
            * np.minimum(beat * 350, 1)
        )
        return (
            0.27 * np.sin(6.283 * 110 * t)
            + 0.43 * bell
            + 0.2 * np.sin(6.283 * 165 * t)
            + np.sin(6.283 * (55 * x - 2 * np.exp(-55 * x))) * np.exp(-13 * x)
            + noise * 0.07 * np.exp(-38 * (t % 0.25))
        )
    raise ValueError(kind)


def voice(d, folder):
    text = d["say"]
    for a, b in d.get("lexicon", {}).items():
        text = text.replace(a, b)
    rate = d.get("rate", 1)
    if d.get("tts", "local") == "local":
        path = folder / "speech.wav"
        subprocess.run(
            [
                sys.executable,
                str(ROOT / "speech.py"),
                d.get("voice", "fa"),
                str(rate),
                str(path),
            ],
            input=text.encode(),
            check=True,
        )
    elif d["tts"] == "edge":
        if os.getenv("MOTION_ALLOW_NETWORK") != "1":
            raise PermissionError("enable network explicitly for Edge speech")
        import edge_tts

        path = folder / "speech.mp3"
        asyncio.run(
            edge_tts.Communicate(
                text,
                d["voice"],
                rate=f"{round((rate-1)*100):+d}%",
                pitch=f"{int(d.get('pitch',0)):+d}Hz",
            ).save(str(path))
        )
    else:
        raise ValueError("unknown speech provider")
    return path


def decode(path, d, dur):
    filters = ["aresample=48000"]
    if d.get("denoise"):
        filters.append("afftdn")
    if d.get("normalize"):
        filters.append("loudnorm=I=-18:TP=-2:LRA=9")
    cmd = (
        ["ffmpeg", "-v", "error"]
        + (["-stream_loop", "-1"] if d.get("loop") else [])
        + [
            "-ss",
            str(float(d.get("trim", 0))),
            "-i",
            str(path),
            "-t",
            str(dur),
            "-af",
            ",".join(filters),
            "-f",
            "f32le",
            "-ac",
            "2",
            "-ar",
            str(SR),
            "-",
        ]
    )
    return np.frombuffer(subprocess.check_output(cmd), "<f4").reshape(-1, 2).copy()


def spectrum(x, fps, n):
    result = []
    for i in range(n):
        y = x[round(i * SR / fps) : round((i + 1) * SR / fps)].mean(axis=1)
        z = np.abs(np.fft.rfft(y * np.hanning(len(y))))
        limits = np.unique(np.rint(np.geomspace(1, 1 + 8000 / fps, 21)).astype(int))
        peaks = np.array([z[a:b].max(initial=0) for a, b in zip(limits, limits[1:])])
        result.append(
            np.interp(np.linspace(0, len(peaks) - 1, 20), np.arange(len(peaks)), peaks)
        )
    a = np.log1p(np.array(result) * 2)
    return np.clip(a / np.maximum(np.percentile(a, 98, axis=0), 2.8), 0, 1)


def mix(P, r, folder):
    if hasattr(P, "full"):
        full = P.full
        meta = dict(
            r,
            cuts=[round(t * P.fps) for t in full.starts] + [full.nframes],
            seconds=full.nframes / P.fps,
        )
        cues = mix(full, meta, folder)
        start = P.offset / P.fps
        end = start + r["seconds"]
        if (folder / "mix.wav").exists():
            with wave.open(str(folder / "mix.wav"), "rb") as w:
                w.setpos(round(start * SR))
                data = w.readframes(round(r["seconds"] * SR))
            with wave.open(str(folder / "mix.wav"), "wb") as w:
                w.setparams((2, 2, SR, 0, "NONE", ""))
                w.writeframes(data)
            for name, i, n in [
                ("bands", P.offset, P.nframes),
                ("mouth", round(start * 100), round(r["seconds"] * 100) + 1),
            ]:
                path = folder / (name + ".npy")
                np.save(path, np.load(path)[i : i + n])
            r["onset_frames"] = [
                x - P.offset
                for x in meta["onset_frames"]
                if P.offset <= x < P.offset + P.nframes
            ]
        return [
            (max(0, a - start), min(end, b) - start, line)
            for a, b, line in cues
            if a < end and b > start
        ]
    q = P.spec
    total = r["seconds"]
    N = round(total * SR)
    tracks = list(q.get("tracks", []))
    cues = []
    if q.get("audio"):
        a = q["audio"]
        a = {"path": a} if isinstance(a, str) else a
        tracks.append(
            dict(src=a["path"], gain=a.get("volume", 1), loop=True, role="music")
        )
    for i, s in enumerate(q["scenes"]):
        start = r["cuts"][i] / P.fps
        end = r["cuts"][i + 1] / P.fps
        for d in s.get("tracks", []):
            t = start + d.get("at", 0)
            t = start + (
                d["frame"] / P.fps
                if "frame" in d
                else (
                    d["beat"] * 60 / q.get("bpm", 120)
                    if "beat" in d
                    else d.get("at", 0)
                )
            )
            tracks.append(
                dict(
                    {k: v for k, v in d.items() if k not in ("frame", "beat")},
                    at=t,
                    dur=d.get("dur", end - t),
                )
            )
        if s.get("subtitle"):
            cues.append((start, end, s["subtitle"]))
    if not tracks:
        return cues
    if N * 100 > min(2.5e9, (r["system"]["ram_free_mb"] or 4000) * 2**20 * 0.65):
        raise MemoryError("Mix in shorter chapters or use a proxy")
    buses = {k: np.zeros((N, 2), "f") for k in ("music", "voice", "fx")}
    for raw in tracks:
        d = {**q.get("speakers", {}).get(raw.get("speaker"), {}), **raw}
        a = (
            d.get("frame", 0) / P.fps
            if "frame" in d
            else (
                d.get("beat", 0) * 60 / q.get("bpm", 120)
                if "beat" in d
                else d.get("at", 0)
            )
        )
        dur = min(total - a, d.get("dur", total - a))
        k = round(a * SR)
        if a < 0 or dur <= 0:
            raise ValueError("audio cue outside timeline")
        role = d.get("role", "voice" if "say" in d else "fx")
        if "sfx" in d:
            x = np.repeat(synth(d["sfx"], dur)[:, None], 2, axis=1).astype("f")
        else:
            p = asset(Path(P.base), d["src"]) if "src" in d else voice(d, folder)
            x = decode(p, d, dur + 1 if role == "voice" else dur)
        n = min(len(x), round(dur * SR), N - k)
        if n < 1:
            raise ValueError("empty track")
        if len(x) > n + 0.05 * SR and role == "voice":
            r["warnings"].append(f"voice clipped at {a+dur:.2f}s")
        x = x[:n] * float(d.get("gain", 0.75))
        for data, key in [(x, "fade_in"), (x[::-1], "fade_out")]:
            m = min(n, int(SR * d.get(key, 0.015)))
            if m > 0:
                data[:m] *= np.linspace(0, 1, m)[:, None]
        buses[role][k : k + n] += x
        line = d.get("caption", d.get("say"))
        if line:
            cues.append((a, a + n / SR, line))
    music, vo, fx = buses.values()

    def envelope(x):
        return np.array([np.max(abs(x[i : i + 480])) for i in range(0, N, 480)])

    env = envelope(vo)
    gate = np.convolve(
        np.pad((env > 0.02).astype(float), 15), np.ones(31) / 10, "valid"
    ).clip(0, 1)
    music *= 1 - float(q.get("duck", 0.72)) * np.repeat(gate, 480)[:N, None]
    mixdown = vo + music + fx
    bands = spectrum(music if music.any() else mixdown, P.fps, P.nframes)
    flux = np.maximum(0, np.diff(bands, axis=0)).sum(axis=1)
    beats = []
    for i, z in enumerate(flux, 1):
        if z > flux.mean() + flux.std() and (not beats or i - beats[-1] > 0.22 * P.fps):
            beats.append(i)
    r["onset_frames"] = beats
    np.save(folder / "bands.npy", bands)
    np.save(folder / "mouth.npy", np.clip(env * 3, 0, 1))
    with wave.open(str(folder / "mix.wav"), "wb") as w:
        w.setparams((2, 2, SR, 0, "NONE", ""))
        w.writeframes(
            (mixdown * (31000 / max(1, np.max(abs(mixdown))))).astype("<i2").tobytes()
        )
    return cues
