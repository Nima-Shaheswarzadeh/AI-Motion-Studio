import os, tempfile

os.environ["QT_QPA_PLATFORM"] = "offscreen"
from gui import *

app = QApplication([])
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp) / "test.json"
    save(path, read(ROOT / "demo.json"))
    w = Editor(path)
    w.show()
    app.processEvents()
    w.duplicate()
    w.move_scene(1)
    w.auto()
    w.store()
    assert (
        len(read(path)["scenes"]) == 3 and path.with_suffix(".autosave.json").exists()
    )
    w.grab().save(str(Path(tmp) / "editor.png"))
    assert (Path(tmp) / "editor.png").stat().st_size > 10000
    w.close()
    print("UI OK")
