"""
Blender 5.3 Headless Modeling Script — Fenwick GT Logistics 25 Ans
Generates a studio-grade, beveled, low-poly PBR forklift exported to public/models/fenwick_gt.glb.
Named materials (GT_Body_Navy, GT_Body_Red, GT_Gold_Accent, GT_Glow) are dynamically bound
in Three.js (Vehicle3D.ts) so all 10 Garage Skins recolor the Blender model in real time!
"""
import os
import math
import bpy

# 1. Clean default scene
bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, rgba, metallic=0.35, roughness=0.4, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

mat_navy   = make_mat("GT_Body_Navy",   (0.047, 0.118, 0.227, 1.0), metallic=0.42, roughness=0.36)
mat_red    = make_mat("GT_Body_Red",    (0.86,  0.08,  0.22,  1.0), metallic=0.36, roughness=0.32)
mat_gold   = make_mat("GT_Gold_Accent", (0.96,  0.79,  0.30,  1.0), metallic=0.72, roughness=0.24)
mat_glow   = make_mat("GT_Glow",        (0.22,  0.74,  0.97,  1.0), metallic=0.10, roughness=0.12, emission=(0.22, 0.74, 0.97, 1.0), emission_strength=2.2)
mat_rubber = make_mat("GT_Rubber",      (0.06,  0.07,  0.09,  1.0), metallic=0.05, roughness=0.88)
mat_steel  = make_mat("GT_Steel",       (0.76,  0.80,  0.85,  1.0), metallic=0.82, roughness=0.26)
mat_dark   = make_mat("GT_Dark_Metal",  (0.10,  0.13,  0.18,  1.0), metallic=0.45, roughness=0.52)
mat_amber  = make_mat("GT_Amber_LED",   (1.0,   0.62,  0.05,  1.0), metallic=0.10, roughness=0.15, emission=(1.0, 0.62, 0.05, 1.0), emission_strength=3.0)
mat_brake  = make_mat("GT_Brake_LED",   (0.95,  0.15,  0.15,  1.0), metallic=0.10, roughness=0.15, emission=(0.95, 0.15, 0.15, 1.0), emission_strength=2.4)

def add_beveled_box(name, loc, scale, mat, bevel=0.045, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.materials.append(mat)
    return obj

def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj

# NOTE: Blender is Z-up; glTF exporter converts +Z -> +Y and -Y -> +Z automatically.
# So here: X = forward (+X), Y = left/right, Z = up (+Z).

# 2. Heavy Sculpted Chassis & Rounded Counterweight
add_beveled_box("Chassis_Main",    (-0.15, 0.0, -0.22), (2.25, 1.48, 0.68), mat_navy,  bevel=0.07)
add_beveled_box("Counterweight",   (-1.08, 0.0,  0.04), (0.82, 1.44, 0.96), mat_red,   bevel=0.10)
add_beveled_box("Side_Trim_L",     (-0.10, 0.75, -0.18), (1.75, 0.06, 0.16), mat_gold, bevel=0.015)
add_beveled_box("Side_Trim_R",     (-0.10,-0.75, -0.18), (1.75, 0.06, 0.16), mat_gold, bevel=0.015)
add_beveled_box("Rear_Brake_Bar",  (-1.50, 0.0,  0.20), (0.08, 1.24, 0.16), mat_brake, bevel=0.015)

# 3. 4 Realistic Rubber Tires + Metallic Alloy Rims
wheel_specs = [
    ("Wheel_FL", ( 0.64,  0.76, -0.58), 0.42, 0.34),
    ("Wheel_FR", ( 0.64, -0.76, -0.58), 0.42, 0.34),
    ("Wheel_RL", (-0.92,  0.74, -0.62), 0.36, 0.30),
    ("Wheel_RR", (-0.92, -0.74, -0.62), 0.36, 0.30),
]
for wname, wloc, wrad, wdep in wheel_specs:
    add_cyl(wname + "_Tire", wloc, wrad, wdep, mat_rubber, rot=(math.pi * 0.5, 0, 0), verts=24)
    add_cyl(wname + "_Rim",  wloc, wrad * 0.54, wdep + 0.03, mat_steel, rot=(math.pi * 0.5, 0, 0), verts=16)

# 4. ROPS Safety Roll-Cage + Curved Roof Guard + Amber Beacon
add_beveled_box("Pillar_FL", ( 0.44,  0.58, 0.76), (0.11, 0.11, 1.32), mat_dark, bevel=0.015, rot=(0, -0.16, 0))
add_beveled_box("Pillar_FR", ( 0.44, -0.58, 0.76), (0.11, 0.11, 1.32), mat_dark, bevel=0.015, rot=(0, -0.16, 0))
add_beveled_box("Pillar_RL", (-0.92,  0.58, 0.86), (0.12, 0.12, 1.12), mat_dark, bevel=0.015, rot=(0,  0.08, 0))
add_beveled_box("Pillar_RR", (-0.92, -0.58, 0.86), (0.12, 0.12, 1.12), mat_dark, bevel=0.015, rot=(0,  0.08, 0))
add_beveled_box("Roof_Guard",(-0.26,  0.0,  1.42), (1.42, 1.28, 0.12), mat_navy, bevel=0.035)
add_cyl("Beacon_Base", (-0.78, 0.0, 1.52), 0.14, 0.10, mat_dark, verts=16)
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.14, location=(-0.78, 0.0, 1.62))
b_dome = bpy.context.active_object
b_dome.name = "Beacon_Dome"
b_dome.data.materials.append(mat_amber)

# 5. Cockpit: Bucket Seat, Steering Column, Driver Helmet + Visor
add_beveled_box("Seat_Base",    (-0.46, 0.0, 0.24), (0.48, 0.56, 0.16), mat_dark, bevel=0.03)
add_beveled_box("Seat_Back",    (-0.68, 0.0, 0.58), (0.16, 0.54, 0.58), mat_dark, bevel=0.03, rot=(0, -0.14, 0))
add_cyl("Steering_Col", (0.28, 0.0, 0.48), 0.055, 0.62, mat_dark, rot=(0, -0.45, 0), verts=12)
bpy.ops.mesh.primitive_torus_add(major_radius=0.19, minor_radius=0.035, location=(0.14, 0.0, 0.72), rotation=(0, 1.05, 0))
bpy.context.active_object.data.materials.append(mat_dark)
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.25, location=(-0.38, 0.0, 0.94))
helm = bpy.context.active_object
helm.name = "Driver_Helmet"
helm.data.materials.append(mat_gold)
add_beveled_box("Driver_Visor", (-0.17, 0.0, 0.95), (0.14, 0.36, 0.14), mat_glow, bevel=0.02)

# 6. Dual Front LED Headlights
add_beveled_box("Headlight_L", (0.98,  0.48, 0.14), (0.12, 0.26, 0.18), mat_glow, bevel=0.02)
add_beveled_box("Headlight_R", (0.98, -0.48, 0.14), (0.12, 0.26, 0.18), mat_glow, bevel=0.02)

# 7. Dual Steel Hydraulic Mast + Lift Cylinder + Tapered Forks
add_beveled_box("Mast_L",      (1.08,  0.44,  0.42), (0.16, 0.16, 2.38), mat_steel, bevel=0.02)
add_beveled_box("Mast_R",      (1.08, -0.44,  0.42), (0.16, 0.16, 2.38), mat_steel, bevel=0.02)
add_beveled_box("Mast_Top",    (1.08,  0.0,   1.52), (0.16, 1.04, 0.16), mat_steel, bevel=0.02)
add_cyl("Hydraulic_Piston",    (1.04,  0.0,   0.35), 0.08, 2.05, mat_dark, verts=14)
add_beveled_box("Fork_Carriage",(1.20, 0.0,  -0.46), (0.14, 1.06, 0.42), mat_dark, bevel=0.02)
add_beveled_box("Fork_L",      (1.78,  0.34, -0.66), (1.16, 0.15, 0.08), mat_steel, bevel=0.015)
add_beveled_box("Fork_R",      (1.78, -0.34, -0.66), (1.16, 0.15, 0.08), mat_steel, bevel=0.015)

# 8. Export optimized glTF 2.0 Binary (.glb)
out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models"))
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "fenwick_gt.glb")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    use_selection=False,
    export_yup=True,
    export_apply=True,
)
print(f"EXPORTED_GLB: {out_path} ({os.path.getsize(out_path)} bytes)")
