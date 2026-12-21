"""One eSpeak NG instance per process for synchronous WAV synthesis."""

import ctypes as c, sys, wave, os
from pathlib import Path
import espeakng_loader as loader


def speak(text, lang, rate, out):
    lib = c.CDLL(str(loader.get_library_path()))
    hz = lib.espeak_Initialize(
        2, 0, os.fsencode(Path(loader.get_data_path()).parent), 0
    )
    if hz <= 0 or lib.espeak_SetVoiceByName(lang.encode()):
        raise ValueError("voice unavailable: " + lang)
    lib.espeak_SetParameter(1, int(rate * 160), 0)
    with wave.open(str(out), "wb") as w:
        w.setparams((1, 2, hz, 0, "NONE", ""))

        @c.CFUNCTYPE(c.c_int, c.c_void_p, c.c_int, c.c_void_p)
        def callback(ptr, n, events):
            if ptr and n:
                w.writeframesraw(c.string_at(ptr, n * 2))
            return 0

        lib.espeak_SetSynthCallback(callback)
        b = text.encode()
        if lib.espeak_Synth(b, len(b) + 1, 0, 1, 0, 1, None, None):
            raise ValueError("speech synthesis failed")
        lib.espeak_Synchronize()


if __name__ == "__main__":
    speak(
        sys.stdin.buffer.read().decode(), sys.argv[1], float(sys.argv[2]), sys.argv[3]
    )
