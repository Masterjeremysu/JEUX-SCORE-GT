"""
Blender 5.3 Final 4 Modular Architectural Environments — GT 25 • FLOW RUNNER
Completes 100% Full-Blender coverage across all 50 levels:
  1. env_isover_bay.glb    — Usine ISOVER 4.0 (cladding, steel columns, yellow insulation rolls, ducts)
  2. env_defense_bay.glb   — Base Défense Tactique (armored bunker walls, blast ribs, olive/graphite)
  3. env_space_bay.glb     — Station Orbitale GT (titanium hull, observation viewports, gold foil rings)
  4. env_transport_bay.glb — Viaduc & Hub TGV (concrete viaduct piers, steel arches, catenary gantries)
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


def make_mat(name, rgba, metallic=0.42, roughness=0.52, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def box(name, loc, scale, mat, bevel=0.03, rot=(0, 0, 0)):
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


def export_env(slug):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{slug}.blend"))
    glb = os.path.join(GLB_DIR, f"{slug}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_yup=True, export_apply=True)
    print(f"EXPORTED: {slug}.glb ({os.path.getsize(glb)} bytes)")


# 1. USINE ISOVER 4.0 (night_indus)
def build_isover():
    reset_scene()
    m_wall  = make_mat("ISO_Wall",   (0.06, 0.09, 0.16, 1.0), metallic=0.30, roughness=0.65)
    m_steel = make_mat("ISO_Steel",  (0.16, 0.22, 0.30, 1.0), metallic=0.68, roughness=0.38)
    m_yell  = make_mat("ISO_Yellow", (0.94, 0.78, 0.12, 1.0), metallic=0.08, roughness=0.68)
    m_duct  = make_mat("ISO_Duct",   (0.45, 0.50, 0.56, 1.0), metallic=0.72, roughness=0.35)
    m_led   = make_mat("ISO_LED",    (0.95, 0.90, 0.72, 1.0), metallic=0.10, roughness=0.20, emission=(0.95, 0.88, 0.65, 1.0), emission_strength=1.2)
    box("Back_Wall", (0.0, 16.5, 9.5), (18.0, 0.6, 19.0), m_wall, bevel=0.0)
    box("Yellow_Dado", (0.0, 16.1, 1.5), (18.0, 0.16, 0.45), m_yell, bevel=0.01)
    for cx in (-8.5, 8.5):
        box(f"Col_{cx}", (cx, 10.6, 9.5), (0.8, 0.9, 19.0), m_steel, bevel=0.04)
    box("Crane_Girder", (0.0, 11.4, 15.6), (18.0, 0.6, 0.75), m_yell, bevel=0.03)
    cyl("Vent_Duct", (0.0, 14.5, 13.8), 0.75, 18.0, m_duct, rot=(0, math.pi * 0.5, 0), v=20)
    # Stacked Yellow ISOVER Insulation Rolls on Industrial Racks
    for rx in (-4.8, 0.0, 4.8):
        box(f"Pallet_{rx}", (rx, 12.6, 0.35), (3.4, 2.2, 0.3), m_steel, bevel=0.02)
        for rz in (1.3, 3.0):
            cyl(f"Roll_{rx}_{rz}", (rx - 0.8, 12.6, rz), 0.78, 2.0, m_yell, rot=(math.pi * 0.5, 0, 0), v=20)
            cyl(f"RollB_{rx}_{rz}",(rx + 0.8, 12.6, rz), 0.78, 2.0, m_yell, rot=(math.pi * 0.5, 0, 0), v=20)
    for lx in (-4.5, 4.5):
        box(f"Lamp_{lx}", (lx, 10.6, 17.8), (2.4, 0.7, 0.15), m_led, bevel=0.01)
    export_env("env_isover_bay")


# 2. BASE DÉFENSE TACTIQUE (defense)
def build_defense():
    reset_scene()
    m_conc  = make_mat("DEF_Concrete", (0.08, 0.11, 0.09, 1.0), metallic=0.18, roughness=0.78)
    m_olive = make_mat("DEF_Olive",    (0.14, 0.20, 0.14, 1.0), metallic=0.35, roughness=0.58)
    m_armor = make_mat("DEF_Armor",    (0.10, 0.12, 0.13, 1.0), metallic=0.62, roughness=0.42)
    m_tac   = make_mat("DEF_Beacon",   (0.55, 0.88, 0.22, 1.0), metallic=0.10, roughness=0.20, emission=(0.55, 0.88, 0.22, 1.0), emission_strength=1.1)
    box("Bunker_Wall", (0.0, 16.5, 9.5), (18.0, 0.8, 19.0), m_conc, bevel=0.0)
    # Angled Armored Blast Ribs
    for cx in (-8.4, 0.0, 8.4):
        box(f"Blast_Rib_{cx}", (cx, 12.8, 9.5), (1.1, 2.6, 19.0), m_armor, bevel=0.06)
        box(f"Tac_Strip_{cx}", (cx, 11.45, 9.5), (0.14, 0.08, 12.0), m_tac, bevel=0.01)
    # Recessed Armored Hangar Blast Doors
    for dx in (-4.2, 4.2):
        box(f"Blast_Door_{dx}", (dx, 15.6, 6.2), (6.4, 0.45, 11.2), m_olive, bevel=0.05)
        box(f"Door_Bar_{dx}",   (dx, 15.3, 6.2), (6.0, 0.25, 0.55), m_armor, bevel=0.02)
    box("Roof_Bunker", (0.0, 11.8, 18.4), (18.0, 2.4, 1.1), m_armor, bevel=0.04)
    export_env("env_defense_bay")


# 3. STATION ORBITALE GT (space)
def build_space():
    reset_scene()
    m_hull  = make_mat("SPC_Titanium", (0.14, 0.17, 0.24, 1.0), metallic=0.72, roughness=0.34)
    m_white = make_mat("SPC_Ceramic",  (0.68, 0.72, 0.78, 1.0), metallic=0.25, roughness=0.45)
    m_gold  = make_mat("SPC_FoilGold", (0.90, 0.68, 0.18, 1.0), metallic=0.88, roughness=0.26)
    m_cyan  = make_mat("SPC_LED",      (0.30, 0.80, 0.98, 1.0), metallic=0.10, roughness=0.15, emission=(0.30, 0.80, 0.98, 1.0), emission_strength=1.2)
    # Open Orbital Hull Frame (leaves stars visible through giant viewports!)
    box("Lower_Hull", (0.0, 13.5, 2.0),  (18.0, 1.6, 4.0), m_hull, bevel=0.05)
    box("Upper_Hull", (0.0, 13.5, 17.2), (18.0, 1.6, 3.2), m_hull, bevel=0.05)
    for cx in (-8.5, 0.0, 8.5):
        box(f"Bulkhead_{cx}", (cx, 13.2, 9.6), (1.35, 1.8, 15.6), m_white, bevel=0.08)
        box(f"Gold_Ring_{cx}",(cx, 12.25, 9.6),(0.35, 0.16, 14.0), m_gold, bevel=0.02)
        box(f"Status_LED_{cx}",(cx, 12.18, 15.2),(0.8, 0.1, 0.18), m_cyan, bevel=0.01)
    export_env("env_space_bay")


# 4. VIADUC & HUB TGV (transport)
def build_transport():
    reset_scene()
    m_conc  = make_mat("TGV_Concrete", (0.20, 0.22, 0.26, 1.0), metallic=0.15, roughness=0.76)
    m_steel = make_mat("TGV_Steel",    (0.14, 0.18, 0.24, 1.0), metallic=0.72, roughness=0.36)
    m_red   = make_mat("TGV_Red",      (0.84, 0.10, 0.18, 1.0), metallic=0.35, roughness=0.35)
    m_glass = make_mat("TGV_Barrier",  (0.18, 0.26, 0.36, 1.0), metallic=0.65, roughness=0.20)
    # Concrete Viaduct Deck + Acoustic Glass Barrier + Steel Catenary Gantries (open sunset sky!)
    box("Viaduct_Deck", (0.0, 13.5, 3.6), (18.0, 2.2, 1.4), m_conc, bevel=0.04)
    box("Noise_Glass",  (0.0, 12.4, 5.2), (18.0, 0.16, 2.0), m_glass, bevel=0.01)
    box("GT_Rail_Trim", (0.0, 12.3, 4.2), (18.0, 0.18, 0.24), m_red, bevel=0.01)
    for px in (-6.0, 6.0):
        box(f"Pier_{px}", (px, 13.5, 1.6), (1.8, 2.0, 3.2), m_conc, bevel=0.05)
        box(f"Catenary_Post_{px}", (px, 12.6, 10.2), (0.38, 0.38, 12.5), m_steel, bevel=0.02)
    box("Catenary_Beam", (0.0, 12.6, 16.2), (18.0, 0.32, 0.32), m_steel, bevel=0.02)
    export_env("env_transport_bay")


if __name__ == "__main__":
    build_isover()
    build_defense()
    build_space()
    build_transport()
    print("ALL 4 FINAL ARCHITECTURAL BAYS EXPORTED!")
