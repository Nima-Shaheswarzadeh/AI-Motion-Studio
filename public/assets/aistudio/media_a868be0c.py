"""Measure reference footage or follow a selected feature region with optical flow."""

import sys, cv2, numpy as np, subprocess, re
from pathlib import Path
from core import save


def analyze(path, box=None):
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS)
    if not fps:
        raise ValueError(path)
    prev = None
    means = []
    motion = []
    keys = []
    cuts = []
    i = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        frame = cv2.resize(frame, (320, max(2, int(h * 320 / w))))
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        H, W = gray.shape
        if i == 0:
            a, b, c, d = box or (0, 0, 1, 1)
            cx = (a + c / 2) * W
            cy = (b + d / 2) * H
        if prev is not None:
            m = cv2.absdiff(gray, prev).mean()
            motion.append(float(m))
            if m > 42:
                cuts.append(i / fps)
            if pts is not None:
                q, status, _ = cv2.calcOpticalFlowPyrLK(prev, gray, pts, None)
                good = status.reshape(-1) > 0
                if good.any():
                    dx, dy = np.median((q - pts)[good].reshape(-1, 2), axis=0)
                    cx = float(np.clip(cx + dx, 0, W))
                    cy = float(np.clip(cy + dy, 0, H))
                    pts = q[good]
                else:
                    pts = None
        if i % 5 == 0:
            keys.append([i / fps, cx / W, cy / H])
        if i % 10 == 0 or pts is None:
            mask = np.zeros_like(gray)
            cv2.rectangle(
                mask,
                (int(cx - c * W / 2), int(cy - d * H / 2)),
                (int(cx + c * W / 2), int(cy + d * H / 2)),
                255,
                -1,
            )
            pts = cv2.goodFeaturesToTrack(gray, 90, 0.01, 4, mask=mask)
        if i % 10 == 0:
            means.append(frame.mean(axis=(0, 1))[::-1])
        prev = gray
        i += 1
    cap.release()
    if not i:
        raise ValueError("no frames")
    sec = i / fps
    span = max(1, int(fps * 12))
    scores = [
        (np.mean(motion[k : k + span]), k / fps) for k in range(0, len(motion), span)
    ]
    silence = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(path),
            "-af",
            "silencedetect=n=-38dB:d=0.4",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
    ).stderr
    return dict(
        seconds=sec,
        mean_rgb=np.mean(means, axis=0).tolist(),
        cuts=cuts,
        track=keys,
        high_motion_start=max(scores, default=(0, 0))[1],
        silence=re.findall(r"silence_(start|end): ([.0-9]+)", silence),
    )


if __name__ == "__main__":
    p = Path(sys.argv[1]).resolve()
    r = analyze(p, list(map(float, sys.argv[2:])) or None)
    save(p.with_suffix(".analysis.json"), r)
    start = r["high_motion_start"]
    dur = min(12, r["seconds"] - start)
    save(
        p.with_suffix(".reel.json"),
        dict(
            format="9:16",
            fps=30,
            scenes=[
                dict(
                    clean=True,
                    dur=dur,
                    layers=[
                        dict(
                            src=p.name,
                            trim=start,
                            fit="cover",
                            focus_x=[[t - start, x] for t, x, y in r["track"]],
                        )
                    ],
                )
            ],
        ),
    )
