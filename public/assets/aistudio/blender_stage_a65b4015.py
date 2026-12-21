"""Run only inside Blender 4.x with --background --factory-startup."""

import bpy, sys, json, math
from mathutils import Vector
from pathlib import Path

job = Path(sys.argv[-1])
d = json.loads(job.read_text("utf8"))
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = d["samples"]
s.cycles.use_denoising = False
s.render.resolution_x, s.render.resolution_y = d["size"]
s.render.resolution_percentage = 100
s.render.film_transparent = True
s.render.image_settings.color_mode = "RGBA"
s.render.image_settings.file_format = "PNG"
s.render.fps = d["fps"]
s.render.use_motion_blur = d.get("motion_blur", False)
s.world = bpy.data.worlds.new("Studio")
s.world.color = (0.13, 0.16, 0.22)


def point(o, target=(0, 0, 0)):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


for xyz, color, power, width in [
    ((-3, -4, 5), (1, 0.92, 0.78), 800, 4),
    ((4, 1, 2), (0.18, 0.85, 1), 1150, 3),
    ((-2, 3, 1), (0.48, 0.53, 1), 800, 2),
]:
    bpy.ops.object.light_add(type="AREA", location=xyz)
    o = bpy.context.object
    o.data.energy = power
    o.data.color = color
    o.data.size = width
    point(o)
bpy.ops.object.camera_add()
cam = s.camera = bpy.context.object
cam.data.dof.use_dof = "focus" in d
cam.data.dof.aperture_fstop = d.get("fstop", 2.4)


def mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF").inputs
    color, metal, rough = {
        "metal": ((0.42, 0.51, 0.61), 0.96, 0.21),
        "black": ((0.03, 0.047, 0.065), 0.74, 0.22),
        "copper": ((0.74, 0.24, 0.055), 0.92, 0.2),
        "glass": ((0.65, 0.94, 1), 0, 0.05),
        "plastic": ((0.08, 0.44, 0.49), 0, 0.34),
        "wood": ((0.39, 0.14, 0.05), 0, 0.58),
        "cloth": ((0.15, 0.22, 0.33), 0, 0.86),
    }[name]
    p["Base Color"].default_value = (*color, 1)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = rough
    if name == "glass":
        p["Transmission Weight"].default_value = 1
    if name == "cloth":
        p["Sheen Weight"].default_value = 0.5
    if name in ["wood", "cloth"]:
        tex = m.node_tree.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 12 if name == "wood" else 150
        bump = m.node_tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.25
        m.node_tree.links.new(tex.outputs["Fac"], bump.inputs["Height"])
        m.node_tree.links.new(bump.outputs["Normal"], p["Normal"])
    return m


parts = []


def add(o, offset):
    parts.append((o, o.location.copy(), Vector(offset), o.rotation_euler.copy()))


if d.get("model"):
    bpy.ops.import_scene.gltf(filepath=d["model"])
    for o in bpy.context.selected_objects:
        if not o.parent:
            add(o, d.get("offsets", {}).get(o.name, [0, 0, 0]))
else:
    default = [
        dict(shape="disc", r=r, z=z, height=h, material=m, offset=[0, 0, z * 2.35])
        for r, z, h, m in [
            (1, -0.38, 0.22, "black"),
            (0.88, -0.21, 0.09, "copper"),
            (0.99, -0.09, 0.12, "metal"),
            (0.84, 0.05, 0.13, "black"),
            (0.82, 0.155, 0.05, "copper"),
            (0.88, 0.27, 0.15, "metal"),
            (0.72, 0.38, 0.07, "black"),
            (0.48, 0.46, 0.085, "copper"),
        ]
    ]
    default.extend(
        dict(shape="ring", r=r, z=0.52, material="metal", offset=[0, 0, 1.3])
        for r in [0.18, 0.27, 0.39]
    )
    for a in d.get("parts", default):
        shape = a["shape"]
        r = a.get("r", 1)
        if shape == "ring":
            bpy.ops.mesh.primitive_torus_add(
                major_radius=r, minor_radius=0.025, major_segments=80
            )
        elif shape == "disc":
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=96, radius=r, depth=a.get("height", 0.2)
            )
        elif shape == "ball":
            bpy.ops.mesh.primitive_uv_sphere_add(radius=r)
        elif shape == "box":
            bpy.ops.mesh.primitive_cube_add(size=r)
        elif shape == "text":
            bpy.ops.object.text_add(rotation=(math.pi / 2, 0, 0))
            font = bpy.context.object.data
            font.body = a["text"]
            font.align_x = "CENTER"
            font.extrude = 0.07
            font.size = r
        else:
            raise ValueError(shape)
        o = bpy.context.object
        o.location = a.get("xyz", [0, 0, a.get("z", 0)])
        o.data.materials.append(mat(a.get("material", "metal")))
        if shape in ("box", "disc"):
            b = o.modifiers.new("Soft edge", "BEVEL")
            b.width = 0.022
            b.segments = 4
            o.modifiers.new("Normals", "WEIGHTED_NORMAL")
        elif shape in ("ball", "ring"):
            bpy.ops.object.shade_smooth()
        add(o, a.get("offset", [0, 0, 0]))
N = d["frames"]
s.frame_end = N
for j in range(N):
    s.frame_set(j + 1)
    u = j / max(1, N - 1)
    a = math.radians(d.get("azimuth", -25) + d.get("orbit", 100) * u)
    dist = d.get("distance", 7) + d.get("dolly", 0) * u
    cam.location = (math.sin(a) * dist, -math.cos(a) * dist, d.get("elevation", 3.3))
    point(cam, (d.get("pan", 0) * u, 0, d.get("tilt", 0) * u))
    cam.data.lens = d.get("lens", 49) + d.get("zoom", 0) * u
    if "focus" in d:
        cam.data.dof.focus_distance = d["focus"][0] * (1 - u) + d["focus"][1] * u
    for o, base, offset, rotation in parts:
        o.location = base + offset * d.get("explode", 1) * math.sin(math.pi * u) ** 2
        o.rotation_euler = rotation
        o.rotation_euler.z += math.radians(d.get("spin", 0)) * u
        for prop in ["location", "rotation_euler"]:
            o.keyframe_insert(data_path=prop, frame=j + 1)
    for prop in ["location", "rotation_euler"]:
        cam.keyframe_insert(data_path=prop, frame=j + 1)
    cam.data.keyframe_insert(data_path="lens", frame=j + 1)
    if "focus" in d:
        cam.data.dof.keyframe_insert(data_path="focus_distance", frame=j + 1)
for j in range(N):
    s.frame_set(j + 1)
    s.render.filepath = str(job.parent / f"{d['index']}-{j:05}.png")
    bpy.ops.render.render(write_still=True)
