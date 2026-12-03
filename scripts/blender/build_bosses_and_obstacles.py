"""
Blender 5.3 Studio Bosses & Obstacles Generator — JEUX SCORE GT (25 Ans)
Sculpts and exports:
  - 4 Menacing Sculpted Bosses (boss_oht, boss_drone, boss_bug, boss_titan)
  - 3 Detailed Industrial Obstacles (obs_spike, obs_container, obs_saw)
Saved as both .glb (for Three.js) and .blend (for direct editing in Blender).
"""
import os
import math
import bpy

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GLB_DIR = os.path.join(BASE_DIR, "public", "models")
BLEND_DIR = os.path.join(BASE_DIR, "scripts", "blender", "blends")
os.makedirs(GLB_DIR, exist_ok=True)
os.makedirs(BLEND_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, metallic=0.45, roughness=0.35, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def palette():
    return {
        "armor":  make_mat("GT_Armor",  (0.11, 0.16, 0.25, 1.0), metallic=0.62, roughness=0.32),
        "steel":  make_mat("GT_Steel",  (0.76, 0.80, 0.86, 1.0), metallic=0.86, roughness=0.22),
        "dark":   make_mat("GT_Dark",   (0.06, 0.08, 0.12, 1.0), metallic=0.50, roughness=0.55),
        "gold":   make_mat("GT_Gold",   (0.96, 0.79, 0.30, 1.0), metallic=0.82, roughness=0.20),
        "red":    make_mat("GT_Red",    (0.92, 0.10, 0.22, 1.0), metallic=0.35, roughness=0.28, emission=(0.95, 0.10, 0.22, 1.0), emission_strength=2.4),
        "cyan":   make_mat("GT_Cyan",   (0.18, 0.82, 0.98, 1.0), metallic=0.20, roughness=0.15, emission=(0.18, 0.82, 0.98, 1.0), emission_strength=2.5),
        "accent": make_mat("GT_Biome_Accent", (0.96, 0.79, 0.30, 1.0), metallic=0.45, roughness=0.30, emission=(0.96, 0.79, 0.30, 1.0), emission_strength=1.4),
        "body":   make_mat("GT_Biome_Body",   (0.14, 0.24, 0.40, 1.0), metallic=0.48, roughness=0.38),
    }


def smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def box(name, loc, scale, mat, bevel=0.05, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    smooth(o)
    o.data.materials.append(mat)
    return o


def cyl(name, loc, r, d, mat, rot=(0, 0, 0), v=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    smooth(o)
    o.data.materials.append(mat)
    return o


def cone(name, loc, r1, r2, d, mat, rot=(0, 0, 0), v=24):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    smooth(o)
    o.data.materials.append(mat)
    return o


def sphere(name, loc, r, mat, scale=(1, 1, 1), segs=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    smooth(o)
    o.data.materials.append(mat)
    return o


def torus(name, loc, maj, minr, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=maj, minor_radius=minr, major_segments=32, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    smooth(o)
    o.data.materials.append(mat)
    return o


def export_model(slug):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{slug}.blend"))
    glb = os.path.join(GLB_DIR, f"{slug}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_yup=True, export_apply=True)
    print(f"EXPORTED: {slug}.glb ({os.path.getsize(glb)} bytes)")


# =============================================================================
# 4 SCULPTED STUDIO BOSSES
# =============================================================================
def build_boss_oht():
    reset_scene()
    m = palette()
    # Armored Cleanroom OHT Gantry Boss with Twin Articulated Claws & Laser Eye
    box("Core_Pod", (0, 0, 0.4), (2.6, 2.2, 2.4), m["steel"], bevel=0.18)
    box("Armor_Hood", (0, 0, 1.55), (3.1, 2.5, 0.7), m["armor"], bevel=0.12)
    sphere("Optic_Eye", (-1.28, 0, 0.45), 0.65, m["cyan"])
    torus("Eye_Ring", (-1.32, 0, 0.45), 0.72, 0.10, m["dark"], rot=(0, math.pi * 0.5, 0))
    for sy in (-1.25, 1.25):
        cyl("Arm_Upper", (-0.5, sy, -0.8), 0.24, 1.8, m["armor"], rot=(0, 0.45, 0))
        cone("Claw_Tip", (-1.55, sy * 0.88, -1.65), 0.28, 0.04, 1.1, m["red"], rot=(0, -1.2, 0))
    export_model("boss_oht")


def build_boss_drone():
    reset_scene()
    m = palette()
    # Heavy Industrial Twin-Turbine Mega-Drone
    sphere("Drone_Hull", (0, 0, 0), 1.65, m["armor"], scale=(1.35, 1.0, 0.72))
    box("Armor_Plate", (0, 0, 0.65), (2.8, 1.6, 0.42), m["gold"], bevel=0.10)
    sphere("Target_Eye", (-1.95, 0, 0.05), 0.52, m["red"])
    for sy in (-2.2, 2.2):
        torus("Rotor_Shroud", (0, sy, 0.45), 1.15, 0.16, m["steel"])
        cyl("Rotor_Hub", (0, sy, 0.45), 0.28, 0.45, m["dark"])
        box("Arm_Strut", (0, sy * 0.5, 0.35), (0.55, 1.8, 0.26), m["dark"], bevel=0.05)
    cyl("Plasma_Cannon", (-1.3, 0, -1.05), 0.32, 1.65, m["steel"], rot=(0, math.pi * 0.5, 0))
    export_model("boss_drone")


def build_boss_bug():
    reset_scene()
    m = palette()
    # Menacing Cyber-Insectoid Boss "LE BUG (SSO-404)"
    sphere("Carapace", (0.2, 0, 0.15), 1.55, m["armor"], scale=(1.25, 1.05, 0.92))
    box("Glitch_Spine", (0.35, 0, 1.35), (1.9, 0.65, 0.45), m["cyan"], bevel=0.08)
    # Dual Glowing Compound Eyes
    sphere("Eye_L", (-1.25,  0.62, 0.42), 0.46, m["red"])
    sphere("Eye_R", (-1.25, -0.62, 0.42), 0.46, m["red"])
    # Curved Cyber Antennae
    for sy in (-0.55, 0.55):
        cyl("Antenna", (-0.85, sy, 1.65), 0.09, 1.45, m["cyan"], rot=(sy * 0.35, -0.55, 0))
        sphere("Ant_Tip", (-1.35, sy * 1.45, 2.25), 0.22, m["red"])
    # Mandibles
    for sy in (-0.65, 0.65):
        cone("Mandible", (-1.65, sy, -0.45), 0.24, 0.03, 1.25, m["steel"], rot=(0, -1.35, sy * 0.25))
    export_model("boss_bug")


def build_boss_titan():
    reset_scene()
    m = palette()
    # Colossal Armored Titan GT-25 Boss
    box("Titan_Torso", (0, 0, 0), (2.8, 2.6, 3.2), m["armor"], bevel=0.22)
    box("Gold_Crest", (-0.2, 0, 1.95), (1.9, 2.8, 0.65), m["gold"], bevel=0.10)
    torus("Reactor_Ring", (-1.45, 0, 0.1), 0.85, 0.14, m["gold"], rot=(0, math.pi * 0.5, 0))
    sphere("Reactor_Core", (-1.42, 0, 0.1), 0.68, m["cyan"])
    for sy in (-1.95, 1.95):
        box("Shoulder_Pauldron", (0, sy, 1.15), (1.8, 1.1, 1.3), m["steel"], bevel=0.14)
        cyl("Shoulder_Cannon", (-1.45, sy, 1.25), 0.32, 2.1, m["dark"], rot=(0, math.pi * 0.5, 0))
        sphere("Cannon_Glow", (-2.48, sy, 1.25), 0.26, m["red"])
    export_model("boss_titan")


# =============================================================================
# 3 DETAILED BIOME-TINTABLE OBSTACLES
# =============================================================================
def build_obs_spike():
    reset_scene()
    m = palette()
    cyl("Base_Plate", (0, 0, -0.82), 0.92, 0.28, m["dark"], v=8)
    cone("Hazard_Spike", (0, 0, 0.12), 0.78, 0.04, 1.78, m["armor"], v=6)
    torus("Energy_Collar", (0, 0, -0.52), 0.72, 0.09, m["accent"])
    export_model("obs_spike")


def build_obs_container():
    reset_scene()
    m = palette()
    # Corrugated Industrial GT Container (1x1x1 unit scaled per obstacle!)
    box("Container_Core", (0, 0, 0), (0.96, 0.96, 0.96), m["body"], bevel=0.04)
    for ox in (-0.32, 0.0, 0.32):
        box(f"Rib_{ox}", (ox, 0, 0), (0.10, 1.02, 0.82), m["armor"], bevel=0.015)
    box("Top_Trim", (0, 0, 0.46), (1.0, 1.0, 0.08), m["accent"], bevel=0.015)
    export_model("obs_container")


def build_obs_saw():
    reset_scene()
    m = palette()
    cyl("Blade_Disc", (0, 0, 0), 1.05, 0.14, m["steel"], rot=(math.pi * 0.5, 0, 0), v=24)
    cyl("Center_Hub", (0, 0, 0), 0.42, 0.28, m["dark"], rot=(math.pi * 0.5, 0, 0), v=16)
    torus("Glow_Core", (0, 0, 0), 0.52, 0.08, m["accent"], rot=(math.pi * 0.5, 0, 0))
    for i in range(12):
        a = (i / 12.0) * math.pi * 2.0
        cone(f"Tooth_{i}", (math.cos(a) * 1.15, 0, math.sin(a) * 1.15), 0.18, 0.02, 0.38, m["steel"], rot=(0, -a + math.pi * 0.5, 0), v=4)
    export_model("obs_saw")


if __name__ == "__main__":
    build_boss_oht()
    build_boss_drone()
    build_boss_bug()
    build_boss_titan()
    build_obs_spike()
    build_obs_container()
    build_obs_saw()
    print("ALL 4 BOSSES & 3 OBSTACLES EXPORTED SUCCESSFULLY!")
