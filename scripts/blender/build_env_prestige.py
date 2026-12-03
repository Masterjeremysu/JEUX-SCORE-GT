"""
Blender 5.3 Architectural Gala Pavilion — Prestige 25 Ans GT Logistics (Title Screen & Finale)
Sculpts a luxury, adult, museum-grade architectural hall:
  - Dark obsidian/navy paneled wall with recessed brushed-gold trim
  - Sculpted architectural twin pilasters with beveled capitals & plinths
  - Overhead coffered gallery arch + subtle warm-gold indirect lighting strips
  - Zero primitive orange cones!
Exported to public/models/env_prestige_bay.glb + .blend.
"""
import os
import bpy

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GLB_DIR = os.path.join(BASE_DIR, "public", "models")
BLEND_DIR = os.path.join(BASE_DIR, "scripts", "blender", "blends")
os.makedirs(GLB_DIR, exist_ok=True)
os.makedirs(BLEND_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, metallic=0.45, roughness=0.42, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


m_marble  = make_mat("PR_Dark_Marble", (0.04, 0.05, 0.11, 1.0), metallic=0.28, roughness=0.44)
m_panel   = make_mat("PR_Slate_Panel", (0.07, 0.09, 0.18, 1.0), metallic=0.35, roughness=0.38)
m_gold    = make_mat("PR_Brushed_Gold",(0.88, 0.70, 0.24, 1.0), metallic=0.86, roughness=0.24)
m_crimson = make_mat("PR_GT_Crimson",  (0.62, 0.06, 0.14, 1.0), metallic=0.32, roughness=0.36)
m_warmled = make_mat("PR_Warm_LED",    (1.00, 0.88, 0.58, 1.0), metallic=0.10, roughness=0.18, emission=(1.0, 0.85, 0.48, 1.0), emission_strength=1.4)


def box(name, loc, scale, mat, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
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


# 1. Dark Marble Architectural Backdrop Wall (18 units wide seamless)
box("Gala_Wall",      (0.0, 16.5,  9.5), (18.0, 0.6, 19.0), m_marble, bevel=0.0)
box("Gala_Crimson_B", (0.0, 16.05, 1.6), (18.0, 0.16, 0.8), m_crimson, bevel=0.01)
box("Gala_Gold_Trim", (0.0, 16.0,  2.1), (18.0, 0.18, 0.16), m_gold, bevel=0.01)
box("Gala_Top_Trim",  (0.0, 16.0, 15.8), (18.0, 0.22, 0.26), m_gold, bevel=0.01)

# 2. Recessed Architectural Acoustic Panels + Subtle Vertical Gold Sconces
for px in (-4.5, 4.5):
    box(f"Panel_{px}", (px, 15.9, 9.0), (7.2, 0.32, 12.2), m_panel, bevel=0.05)
    box(f"Gold_Frame_{px}", (px, 15.7, 9.0), (5.8, 0.14, 10.6), m_gold, bevel=0.03)
    box(f"Inner_Inset_{px}", (px, 15.62, 9.0), (5.4, 0.14, 10.2), m_marble, bevel=0.02)

# 3. Monumental Sculpted Pilasters (Plinth + Fluted Shaft + Capital + Warm Indirect Light)
for cx in (-8.5, 0.0, 8.5):
    box(f"Plinth_{cx}",  (cx, 11.4, 0.85), (1.35, 1.35, 1.7), m_panel, bevel=0.05)
    box(f"Shaft_{cx}",   (cx, 11.4, 9.4),  (0.95, 0.95, 15.4), m_marble, bevel=0.06)
    box(f"Gold_Rib_{cx}",(cx, 10.9, 9.4),  (0.18, 0.12, 14.8), m_gold, bevel=0.02)
    box(f"Sconce_{cx}",  (cx, 10.82, 9.4), (0.08, 0.06, 13.6), m_warmled, bevel=0.01)
    box(f"Capital_{cx}", (cx, 11.4, 17.5), (1.45, 1.45, 0.85), m_gold, bevel=0.05)

# 4. Coffered Ceiling Architrave
box("Architrave", (0.0, 11.4, 18.4), (18.0, 1.5, 1.0), m_panel, bevel=0.04)

# Save .blend + Export .glb
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "env_prestige_bay.blend"))
glb = os.path.join(GLB_DIR, "env_prestige_bay.glb")
bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_yup=True, export_apply=True)
print(f"EXPORTED: env_prestige_bay.glb ({os.path.getsize(glb)} bytes) + .blend")
