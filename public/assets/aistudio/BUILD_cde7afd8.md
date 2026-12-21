01  core.py, engine.py, settings, dependencies, legacy and docs · project inspection and stills
02  timeline.py, studio.py, demo.json, guide · 144 frame preview
03  audio.py, speech.py, dialogue.json, studio.py, guide · bilingual speech, ducking, SRT and VTT
04  effects.py, pulse.json, studio.py, guide · spectrum, HUD, particles and transitions
05  blender_stage.py, depth.py, mechanical.json, studio.py, guide · Cycles exploded assembly
06  director.py, media.py, guide · local planner, optical flow, reference metrics and reel JSON
07  gui.py, gui_test.py, guide · Qt offscreen save, reorder, duplicate
08  studio.py, core.py, cache.py, audio.py, effects.py, tests.py, gui_test.py, extra_tests.py, doctor.py, edit.py, model_bridge.py, plugin_example.py, queue.json, showcase.json, assembly.mp4, docs and optional dependencies. Final beta includes fixes for global sound offsets, cache isolation, compressed intermediates, normalized spectrum, exports and QC. Python modules formatted except legacy engine.

Milestones 01–07 are historical snapshots in the companion milestones archive. Extract one snapshot at a time into a separate directory. For regular use choose the final release. Tests in each stage exercise the representative path, not every combination. In stage 1 run python engine.py project.example.json --stills. In stages 2–6 use python studio.py with demo.json, dialogue.json, pulse.json, mechanical.json or the output of director.py new respectively, followed by an output MP4 path. Stage 7 adds python gui_test.py. Stage 8 adds python tests.py and python extra_tests.py.
