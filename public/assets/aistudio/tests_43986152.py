import os, tempfile, unittest, shutil
from pathlib import Path
from studio import render, probe
from core import read, save, commit, prepare, ROOT
from timeline import value
from effects import blend, Composite
from director import generate, TEMPLATES
from PIL import Image


class Tests(unittest.TestCase):
    def setUp(self):
        ctx = tempfile.TemporaryDirectory()
        self.addCleanup(ctx.cleanup)
        self.base = b = Path(ctx.name)
        self.src = b / "a.json"
        self.q = read(ROOT / "pulse.json")
        self.q.update(format=[240, 240], fps=24)
        for s in self.q["scenes"]:
            s["dur"] = 0.5
        self.q["tracks"] = self.q["tracks"][:1]
        save(self.src, self.q)

    def test_audio_offset(self):
        from audio import mix
        import wave

        def get(only):
            p, r = prepare(self.src, only=only)
            mix(p, r, self.base)
            with wave.open(str(self.base / "mix.wav")) as w:
                return w.readframes(w.getnframes())

        self.assertEqual(get(None)[48000 * 2 :], get(2))

    def test_bridge_mock(self):
        from model_bridge import run

        save(self.src, {"1": {"class_type": "Text", "inputs": {"text": "{{PROMPT}}"}}})

        def fake(url, data=None):
            if url == "/prompt":
                self.assertEqual(data["prompt"]["1"]["inputs"]["text"], "test")
                return b'{"prompt_id":"abc"}'
            if url.startswith("/history"):
                return b'{"abc":{"outputs":{"1":{"images":[{"filename":"x.png"}]}}}}'
            return b"test-bytes"

        self.assertEqual(run(self.src, "test", self.base / "result", fake), 1)

    def test_core(self):
        self.assertEqual(prepare(ROOT / "project.example.json")[0].nframes, 972)
        self.assertEqual(value({"x": [[0, 0], [1, 1]]}, "x", 0.5, 0), 0.5)
        commit(self.src, {"scenes": [{"layers": [{"src": "missing.mp4"}]}]})
        self.assertEqual(read(next((self.base / ".history/a").glob("*.json"))), self.q)
        with self.assertRaises(ValueError):
            prepare(self.src)

    def test_cache(self):
        o = self.base / "x.mp4"
        r = render(self.src, o)
        self.assertEqual(r["built"], [1, 2])
        self.q["scenes"][1]["layers"][1]["text"] = "سلام"
        save(self.src, self.q)
        self.assertEqual(render(self.src, o)["reused"], [1])
        self.assertEqual(render(self.src, o, only=2, fps=60)["frames"], 30)

    def test_fx(self):
        a = Image.new("RGBA", (120, 120), "red")
        b = Image.new("RGBA", a.size, "blue")
        for (
            name
        ) in "fade cut slide wipe flash burn zoom rgb glitch whip portal liquid dissolve ink smoke shatter scan sweep".split():
            self.assertEqual(blend(a, b, 0.5, name).size, a.size)
        for k in TEMPLATES:
            q = generate("ایده", k)
            q["format"] = [240, 240]
            save(self.src, q)
            p, r = prepare(self.src)
            if k != "music":
                self.assertEqual(Composite(p, 0, self.base).draw(12).size, (240, 240))

    def test_exports(self):
        for ext in "mp4 mov webm gif webp png jpg wav mp3".split():
            r = render(self.src, self.base / ("export." + ext), codec="h265", fps=24)
            self.assertEqual(r["qc"], "pass")

    def test_video(self):
        render(self.src, self.base / "in.mp4")
        save(
            self.src,
            dict(
                format=[240, 240],
                fps=30,
                scenes=[
                    dict(
                        clean=True,
                        dur=0.5,
                        bg="#00000000",
                        layers=[
                            dict(
                                src="in.mp4",
                                reverse=True,
                                source_time=[[0, 0], [0.5, 0.9]],
                                key=[0, 255, 0],
                                opacity=0.5,
                            )
                        ],
                    )
                ],
            ),
        )
        render(self.src, self.base / "test.mov")
        self.assertIn("yuva", probe(self.base / "test.mov")[0]["pix_fmt"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
