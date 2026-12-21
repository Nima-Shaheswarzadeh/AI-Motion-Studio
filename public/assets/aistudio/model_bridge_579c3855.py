"""Submit an explicitly selected, trusted ComfyUI API workflow on this machine."""

import argparse, json, time, urllib.parse, urllib.request
from pathlib import Path
from core import read

BASE = "http://127.0.0.1:8188"


class LocalOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise PermissionError("redirect blocked")


def fetch(url, payload=None):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), LocalOnly())
    req = urllib.request.Request(
        BASE + url,
        None if payload is None else json.dumps(payload).encode(),
        {"Content-Type": "application/json"},
    )
    with opener.open(req, timeout=60) as f:
        return f.read()


def run(path, prompt, output, request=fetch):
    def replace(x):
        if isinstance(x, str):
            return x.replace("{{PROMPT}}", prompt)
        if isinstance(x, list):
            return [replace(v) for v in x]
        if isinstance(x, dict):
            return {k: replace(v) for k, v in x.items()}
        return x

    graph = replace(read(path))
    if not graph or not all("class_type" in node for node in graph.values()):
        raise ValueError("use API export")
    pid = json.loads(request("/prompt", {"prompt": graph}))["prompt_id"]
    output.mkdir(parents=True, exist_ok=False)
    for _ in range(900):
        info = json.loads(request("/history/" + urllib.parse.quote(pid, safe=""))).get(
            pid
        )
        if not info:
            time.sleep(2)
            continue
        if info.get("status", {}).get("status_str") == "error":
            raise RuntimeError("workflow failed")
        n = 0
        for node in info["outputs"].values():
            for key in ["images", "gifs", "videos", "audio"]:
                for obj in node.get(key, []):
                    ext = Path(obj["filename"]).suffix.lower()
                    if ext not in [
                        ".png",
                        ".jpg",
                        ".webp",
                        ".gif",
                        ".wav",
                        ".webm",
                        ".mp4",
                        ".mov",
                        ".mp3",
                    ]:
                        continue
                    url = urllib.parse.urlencode(
                        {
                            k: obj[k]
                            for k in ("filename", "subfolder", "type")
                            if k in obj
                        }
                    )
                    (output / f"asset-{n:03}{ext}").write_bytes(request("/view?" + url))
                    n += 1
        if not n:
            raise RuntimeError("no supported outputs")
        return n
    raise TimeoutError("check local queue")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("workflow")
    p.add_argument("prompt")
    p.add_argument("output", type=Path)
    a = p.parse_args()
    print(run(a.workflow, a.prompt, a.output))
