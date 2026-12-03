"""
Blender 5.3 Modular Architectural Environments — Adult Industrial Studio Style
Sculpts & exports 3 seamless 18-unit modular bays (.glb + .blend):
  1. env_cea_bay.glb    — CEA ISO-4 Sterile Cleanroom (stainless steel, HEPA filters, glass bays)
  2. env_aero_bay.glb   — SAFRAN / Airbus Aerospace Hangar (graphite steel trusses, concrete bays)
  3. env_follow_bay.glb — Follow By GT Data Center (slate server racks, cobalt status strips)
"""
import os
import bpy

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GLB_DIR = os.path.join(BASE_DIR, "public", "models")
BLEND_DIR = os.path.join(BASE_DIR, "scripts", "blender", "blends")
os.makedirs(GLB_DIR, exist_ok=True)
os.makedirs(BLEND_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, metallic=0.45, roughness=0.48, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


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
    o.data.materials.append(mat)
    return o


def export_env(slug):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{slug}.blend"))
    glb = os.path.join(GLB_DIR, f"{slug}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_yup=True, export_apply=True)
    print(f"EXPORTED: {slug}.glb ({os.path.getsize(glb)} bytes)")


# 1. CEA ISO-4 CLEANROOM BAY
def build_cea_bay():
    reset_scene()
    m_wall  = make_mat("CEA_Wall",  (0.10, 0.17, 0.24, 1.0), metallic=0.35, roughness=0.52)
    m_steel = make_mat("CEA_Steel", (0.62, 0.68, 0.75, 1.0), metallic=0.78, roughness=0.28)
    m_glass = make_mat("CEA_Glass", (0.06, 0.20, 0.32, 1.0), metallic=0.82, roughness=0.14)
    m_led   = make_mat("CEA_LED",   (0.70, 0.92, 1.00, 1.0), metallic=0.10, roughness=0.18, emission=(0.45, 0.82, 1.0, 1.0), emission_strength=1.4)
    box("Back_Wall", (0.0, 16.5, 9.5), (18.0, 0.6, 19.0), m_wall, bevel=0.0)
    for cx in (-8.5, 0.0, 8.5):
        box(f"Col_{cx}", (cx, 11.2, 9.5), (0.65, 0.75, 19.0), m_steel, bevel=0.04)
    for gx in (-4.25, 4.25):
        box(f"Glass_Bay_{gx}", (gx, 14.5, 7.2), (7.2, 0.25, 8.2), m_glass, bevel=0.02)
        box(f"Glass_Frame_{gx}", (gx, 14.3, 3.0), (7.5, 0.35, 0.35), m_steel, bevel=0.02)
        box(f"Glass_Top_{gx}", (gx, 14.3, 11.4), (7.5, 0.35, 0.35), m_steel, bevel=0.02)
    box("OHT_Monorail", (0.0, 10.6, 16.2), (18.0, 0.6, 0.55), m_steel, bevel=0.03)
    for lx in (-4.5, 4.5):
        box(f"HEPA_Light_{lx}", (lx, 11.0, 18.0), (3.8, 1.1, 0.16), m_led, bevel=0.01)
    export_env("env_cea_bay")


# 2. SAFRAN / AIRBUS AEROSPACE HANGAR BAY
def build_aero_bay():
    reset_scene()
    m_wall  = make_mat("AERO_Concrete", (0.09, 0.12, 0.18, 1.0), metallic=0.22, roughness=0.72)
    m_truss = make_mat("AERO_Graphite", (0.14, 0.19, 0.27, 1.0), metallic=0.68, roughness=0.38)
    m_amber = make_mat("AERO_Safety",   (0.88, 0.64, 0.14, 1.0), metallic=0.30, roughness=0.40)
    m_led   = make_mat("AERO_Spot",     (0.95, 0.94, 0.88, 1.0), metallic=0.10, roughness=0.20, emission=(0.95, 0.90, 0.75, 1.0), emission_strength=1.5)
    box("Hangar_Wall", (0.0, 17.5, 10.0), (18.0, 0.7, 20.0), m_wall, bevel=0.0)
    for cx in (-8.5, 8.5):
        box(f"Hangar_Col_{cx}", (cx, 10.5, 10.0), (0.9, 1.1, 20.0), m_truss, bevel=0.05)
        box(f"Col_Stripe_{cx}", (cx, 9.9, 2.2), (0.96, 0.15, 0.5), m_amber, bevel=0.01)
    box("Roof_Truss", (0.0, 10.5, 18.6), (18.0, 1.1, 1.2), m_truss, bevel=0.04)
    box("Crane_Bridge", (0.0, 12.2, 15.2), (18.0, 0.6, 0.75), m_amber, bevel=0.03)
    for lx in (-5.0, 0.0, 5.0):
        box(f"Hangar_Lamp_{lx}", (lx, 10.5, 17.8), (1.8, 0.8, 0.15), m_led, bevel=0.01)
    export_env("env_aero_bay")


# 3. FOLLOW BY GT DATA CENTER BAY
def build_follow_bay():
    reset_scene()
    m_wall  = make_mat("FGT_Slate",  (0.05, 0.09, 0.19, 1.0), metallic=0.38, roughness=0.58)
    m_rack  = make_mat("FGT_Server", (0.08, 0.13, 0.24, 1.0), metallic=0.58, roughness=0.38)
    m_blue  = make_mat("FGT_Cobalt", (0.18, 0.36, 0.75, 1.0), metallic=0.30, roughness=0.30, emission=(0.18, 0.45, 0.95, 1.0), emission_strength=1.2)
    m_steel = make_mat("FGT_Steel",  (0.45, 0.52, 0.62, 1.0), metallic=0.75, roughness=0.32)
    box("Data_Wall", (0.0, 16.5, 9.5), (18.0, 0.6, 19.0), m_wall, bevel=0.0)
    for rx in (-6.0, -2.0, 2.0, 6.0):
        box(f"Server_Cab_{rx}", (rx, 13.4, 5.8), (2.8, 2.2, 11.6), m_rack, bevel=0.05)
        box(f"Server_LED_{rx}", (rx, 12.25, 5.8), (0.14, 0.08, 10.2), m_blue, bevel=0.01)
    box("Catwalk_Deck", (0.0, 11.8, 12.4), (18.0, 2.4, 0.35), m_steel, bevel=0.02)
    box("Catwalk_Rail", (0.0, 10.65, 13.6), (18.0, 0.12, 0.12), m_steel, bevel=0.01)
    export_env("env_follow_bay")


if __name__ == "__main__":
    build_cea_bay()
    build_aero_bay()
    build_follow_bay()
    print("ALL 3 ARCHITECTURAL SECTOR BAYS EXPORTED!")
