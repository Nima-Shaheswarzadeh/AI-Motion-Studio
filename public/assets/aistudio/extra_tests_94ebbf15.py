from unittest.mock import patch
import tempfile
from core import *
from director import team, generate, ROLES, plugin
from audio import mix
from effects import Composite
from media import analyze
from studio import render


def checks():
    with tempfile.TemporaryDirectory() as b:
        b = Path(b)
        q = read(ROOT / "dialogue.json")
        q["format"] = [320, 180]
        for s in q["scenes"]:
            s["layers"][0]["y"] = 0.78
            s["layers"].append(dict(kind="bot", scale=0.64, y=0.4))
        save(b / "q.json", q)
        r = render(b / "q.json", b / "a.mp4", fps=25)
        assert len(read(ROOT / "queue.json")) == 3
        assert "aac" in r["streams"] and "سلام" in (b / "a.srt").read_text("utf8")
        assert analyze(b / "a.mp4")["track"]
        for action in ["stable", "proxy", "trim-silence", "loop"]:
            out = b / (action + ".mp4")
            subprocess.run(
                [
                    sys.executable,
                    str(ROOT / "edit.py"),
                    action,
                    str(b / "a.mp4"),
                    str(out),
                ],
                check=True,
            )
            assert out.stat().st_size > 100
        assert (
            plugin(ROOT / "plugin_example.py", q)["style"]["colors"]["accent"]
            == "#FFC978"
        )
        reply = {
            "choices": [
                {"message": {"content": json.dumps(dict(project=q, note="reviewed"))}}
            ]
        }
        with patch.dict(os.environ, MOTION_MODEL="test"), patch(
            "director.request", return_value=reply
        ):
            assert len(team("test", q, ROLES)["notes"]) == 10
    print("Extended checks passed")


if __name__ == "__main__":
    checks()
