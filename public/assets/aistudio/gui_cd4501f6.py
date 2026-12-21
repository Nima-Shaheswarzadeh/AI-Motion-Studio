"""Small desktop timeline and keyframe editor. Rendering runs outside the UI process."""

import json, sys, tempfile
from pathlib import Path
from PySide6.QtWidgets import (
    QApplication,
    QWidget,
    QVBoxLayout,
    QHBoxLayout,
    QListWidget,
    QPlainTextEdit,
    QPushButton,
    QFileDialog,
    QLabel,
    QLineEdit,
    QComboBox,
    QMessageBox,
    QSplitter,
)
from PySide6.QtCore import QProcess, QTimer, Qt
from PySide6.QtGui import QPixmap
from core import read, commit, save, ROOT
from director import generate, TEMPLATES


class Editor(QWidget):
    def __init__(self, path):
        super().__init__()
        self.setWindowTitle("AI Motion Studio   /   Timeline")
        self.resize(1080, 670)
        self.setStyleSheet(
            "QWidget{background:#0d1925;color:#e3eff7;font-size:14px}QPlainTextEdit,QListWidget,QLineEdit,QComboBox{background:#142838;padding:8px;border:1px solid #26465a}QPushButton{padding:9px;background:#1f4559;border-radius:5px}QPushButton:hover{background:#166a68}QListWidget::item:selected{background:#187672}"
        )
        self.layout0 = QVBoxLayout(self)
        top = QHBoxLayout()
        self.layout0.addLayout(top)
        self.brief = QLineEdit()
        self.brief.setPlaceholderText("ایده یا متن کوتاه")
        self.styles = QComboBox()
        self.styles.addItems(list(TEMPLATES))
        top.addWidget(self.brief)
        top.addWidget(self.styles)

        def button(row, name, fn):
            b = QPushButton(name)
            b.clicked.connect(lambda: fn())
            row.addWidget(b)

        button(top, "پروژه جدید", self.new)
        button(top, "باز کردن", self.open)
        button(top, "ذخیره", self.store)
        box = QSplitter()
        self.layout0.addWidget(box)
        self.list = QListWidget()
        self.code = QPlainTextEdit()
        self.preview = QLabel("Preview")
        self.preview.setAlignment(Qt.AlignCenter)
        for a in (self.list, self.code, self.preview):
            box.addWidget(a)
        box.setSizes([170, 450, 460])
        self.log = QLabel()
        self.layout0.addWidget(self.log)
        row = QHBoxLayout()
        self.layout0.addLayout(row)
        for name, fn in [
            ("↑", lambda: self.move_scene(-1)),
            ("↓", lambda: self.move_scene(1)),
            ("تکثیر", self.duplicate),
            ("پیش‌نمایش", lambda: self.run(True)),
            ("رندر کامل", lambda: self.run(False)),
            ("توقف", self.stop),
        ]:
            button(row, name, fn)
        self.timer = QTimer()
        self.timer.setSingleShot(True)
        self.timer.timeout.connect(self.auto)
        self.code.textChanged.connect(lambda: self.timer.start(850))
        self.list.currentRowChanged.connect(self.select)
        self.proc = QProcess(self)
        self.proc.finished.connect(self.done)
        self.load(path)

    def load(self, path):
        self.path = Path(path).resolve()
        self.q = read(path)
        self.index = None
        self.refresh(0)
        self.log.setText(str(path))

    def refresh(self, i):
        self.list.blockSignals(True)
        self.list.clear()
        for k, s in enumerate(self.q["scenes"]):
            self.list.addItem(f"{k+1:02}     {s.get('dur',3.4)} s")
        self.list.blockSignals(False)
        self.index = None
        self.list.setCurrentRow(i)

    def update_scene(self):
        if self.index is not None:
            try:
                data = json.loads(self.code.toPlainText())
                if not isinstance(data, dict) or float(data.get("dur", 3.4)) <= 0:
                    raise ValueError("duration")
                self.q["scenes"][self.index] = data
                self.list.item(self.index).setText(
                    f"{self.index+1:02}     {data.get('dur',3.4)} s"
                )
            except Exception as e:
                self.log.setText(str(e))
                return False
        return True

    def select(self, i):
        if i < 0:
            return
        if not self.update_scene():
            self.list.blockSignals(True)
            self.list.setCurrentRow(self.index)
            self.list.blockSignals(False)
            return
        self.index = i
        self.code.setPlainText(
            json.dumps(self.q["scenes"][i], indent=2, ensure_ascii=False)
        )

    def auto(self):
        if self.update_scene():
            save(self.path.with_suffix(".autosave.json"), self.q)

    def store(self):
        if not self.update_scene():
            return False
        commit(self.path, self.q)
        self.log.setText("Saved • " + str(self.path))
        return True

    def move_scene(self, delta):
        i = self.index
        j = i + delta
        s = self.q["scenes"]
        if 0 <= j < len(s) and self.update_scene():
            s[i], s[j] = s[j], s[i]
            self.refresh(j)

    def duplicate(self):
        if self.update_scene():
            i = self.index + 1
            self.q["scenes"].insert(i, json.loads(self.code.toPlainText()))
            self.refresh(i)

    def new(self):
        if not self.brief.text().strip():
            return
        path, _ = QFileDialog.getSaveFileName(self, "New", "idea.json", "JSON (*.json)")
        if path:
            self.auto()
            commit(path, generate(self.brief.text(), self.styles.currentText()))
            self.load(path)

    def open(self):
        path, _ = QFileDialog.getOpenFileName(self, "Open", "", "JSON (*.json)")
        if path:
            self.auto()
            self.load(path)

    def stop(self):
        if self.proc.state() != QProcess.NotRunning:
            self.proc.kill()

    def run(self, quick):
        if self.proc.state() != QProcess.NotRunning or not self.store():
            return
        self.out = self.path.with_suffix(".preview.mp4" if quick else ".render.mp4")
        args = [str(ROOT / "studio.py"), str(self.path), str(self.out)]
        if quick:
            args += ["--preview", "--scene", str(self.index + 1)]
        self.log.setText("Rendering…")
        self.proc.start(sys.executable, args)

    def done(self, code, *args):
        if code:
            self.log.setText(
                bytes(self.proc.readAllStandardError()).decode(errors="replace")[-130:]
            )
            return
        import cv2
        from PySide6.QtGui import QImage

        cap = cv2.VideoCapture(str(self.out))
        cap.set(1, int(cap.get(7) * 0.7))
        ok, f = cap.read()
        cap.release()
        if ok:
            h, w = f.shape[:2]
            im = QImage(f.data, w, h, 3 * w, QImage.Format_BGR888).copy()
            self.preview.setPixmap(
                QPixmap.fromImage(im).scaled(
                    390, 460, Qt.KeepAspectRatio, Qt.SmoothTransformation
                )
            )
        self.log.setText(str(self.out))


if __name__ == "__main__":
    app = QApplication([])
    win = Editor(sys.argv[1] if len(sys.argv) > 1 else ROOT / "pulse.json")
    win.show()
    sys.exit(app.exec())
