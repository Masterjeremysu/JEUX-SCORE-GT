"""
Blender 5.3 Modular Architectural Environment — Chapter 1: Hub Logistique GT Logistics 25 Ans
Sculpts a seamless 18-unit wide modular Warehouse Bay (steel H-columns, roof trusses,
high-bay LED fixtures, 3-tier pallet racking with Euro-pallets & cartons, ribbed back cladding,
and overhead crane rail) exported to public/models/env_warehouse_bay.glb + .blend.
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


mat_wall     = make_mat("WH_Wall_Cladding", (0.06, 0.11, 0.20, 1.0), metallic=0.35, roughness=0.62)
mat_steel    = make_mat("WH_Steel_Blue",    (0.10, 0.18, 0.32, 1.0), metallic=0.72, roughness=0.32)
mat_rack_org = make_mat("WH_Rack_Orange",   (0.90, 0.34, 0.05, 1.0), metallic=0.35, roughness=0.38)
mat_wood     = make_mat("WH_Euro_Pallet",   (0.58, 0.40, 0.22, 1.0), metallic=0.05, roughness=0.82)
mat_carton   = make_mat("WH_Carton_Kraft",  (0.68, 0.50, 0.30, 1.0), metallic=0.04, roughness=0.78)
mat_crate_bl = make_mat("WH_Crate_GTBlue",  (0.08, 0.32, 0.62, 1.0), metallic=0.25, roughness=0.45)
mat_gt_red   = make_mat("WH_GT_Red_Stripe", (0.86, 0.08, 0.18, 1.0), metallic=0.30, roughness=0.35)
mat_gold     = make_mat("WH_Safety_Yellow", (0.95, 0.76, 0.18, 1.0), metallic=0.25, roughness=0.38)
mat_led      = make_mat("WH_HighBay_LED",   (0.92, 0.97, 1.00, 1.0), metallic=0.10, roughness=0.12, emission=(0.85, 0.95, 1.0, 1.0), emission_strength=3.2)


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


# Blender Z-up -> glTF Y-up:
# X = along track (-9..+9 = 18 units wide seamless module)
# Y = depth into background (+Y in Blender becomes -Z in Three.js!)
# Z = vertical height (+Z in Blender becomes +Y in Three.js!)

# 1. Ribbed Architectural Back Cladding Wall (18 units wide, seamless)
box("Back_Wall",       (0.0, 16.5,  9.5), (18.0, 0.6, 19.0), mat_wall, bevel=0.0)
box("Wall_Red_Stripe", (0.0, 16.1, 14.2), (18.0, 0.15, 0.65), mat_gt_red, bevel=0.0)
box("Wall_Dado_Gold",  (0.0, 16.1,  1.4), (18.0, 0.18, 0.32), mat_gold, bevel=0.0)
for rx in (-6.0, -2.0, 2.0, 6.0):
    box(f"Wall_Rib_{rx}", (rx, 16.15, 9.5), (0.35, 0.25, 19.0), mat_steel, bevel=0.02)

# 2. Heavy Steel Structural H-Columns + Overhead Roof Truss + High-Bay LEDs
for cx in (-8.5, 8.5):
    box(f"Column_{cx}", (cx, 9.8, 9.5), (0.75, 0.85, 19.0), mat_steel, bevel=0.04)
    box(f"Col_Base_{cx}", (cx, 9.8, 0.6), (1.15, 1.15, 1.2), mat_gold, bevel=0.04)

box("Roof_Girder_Main", (0.0, 9.8, 18.4), (18.0, 0.9, 0.95), mat_steel, bevel=0.04)
box("Crane_Track_Beam", (0.0, 11.6, 15.8), (18.0, 0.55, 0.65), mat_gold, bevel=0.03)
for lx in (-4.5, 4.5):
    box(f"LED_Housing_{lx}", (lx, 9.8, 17.6), (2.8, 0.9, 0.22), mat_steel, bevel=0.02)
    box(f"LED_Panel_{lx}",   (lx, 9.8, 17.44), (2.5, 0.72, 0.08), mat_led, bevel=0.01)

# 3. 3-Tier Industrial Pallet Racking + Euro-Pallets + GT Cartons & Crates
for bay_x in (-4.2, 4.2):
    # Uprights
    for ux in (-3.2, 3.2):
        box(f"Rack_Up_{bay_x}_{ux}", (bay_x + ux, 12.2, 6.8), (0.28, 1.6, 13.6), mat_steel, bevel=0.02)
    # 3 Storage Tiers
    for tier_idx, tz in enumerate((3.4, 7.2, 11.0)):
        box(f"Beam_{bay_x}_{tz}", (bay_x, 11.45, tz), (6.6, 0.18, 0.28), mat_rack_org, bevel=0.02)
        box(f"BeamB_{bay_x}_{tz}", (bay_x, 12.95, tz), (6.6, 0.18, 0.28), mat_rack_org, bevel=0.02)
        # 2 Euro-Pallets + Cargo per tier
        for px in (-1.6, 1.6):
            box(f"Pallet_{bay_x}_{tz}_{px}", (bay_x + px, 12.2, tz + 0.24), (2.4, 1.7, 0.22), mat_wood, bevel=0.02)
            cargo_mat = mat_crate_bl if (tier_idx + int(px > 0) + int(bay_x > 0)) % 2 == 0 else mat_carton
            cargo_h = 1.95 if (tier_idx % 2 == 0) else 1.55
            box(f"Cargo_{bay_x}_{tz}_{px}", (bay_x + px, 12.2, tz + 0.35 + cargo_h * 0.5), (2.15, 1.5, cargo_h), cargo_mat, bevel=0.05)

# 4. Save .blend + Export .glb
blend_path = os.path.join(BLEND_DIR, "env_warehouse_bay.blend")
glb_path = os.path.join(GLB_DIR, "env_warehouse_bay.glb")
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
bpy.ops.export_scene.gltf(filepath=glb_path, export_format="GLB", export_yup=True, export_apply=True)
print(f"EXPORTED: env_warehouse_bay.glb ({os.path.getsize(glb_path)} bytes) + .blend")
