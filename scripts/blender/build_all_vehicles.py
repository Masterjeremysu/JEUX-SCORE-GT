"""
Blender 5.3 Studio Vehicle Fleet Generator — JEUX SCORE GT (25 Ans)
Sculpts and exports ALL 5 player vehicles in high-craft beveled, smooth-shaded PBR:
  1. fenwick_gt.glb  (.blend) — Fenwick GT Logistics 25 Ans
  2. rocket_gt.glb   (.blend) — Fusée Aérospatiale GT-25
  3. ball_gt.glb     (.blend) — Sphère Gyroscopique GT
  4. wave_gt.glb     (.blend) — Intercepteur Onde Laser
  5. spider_gt.glb   (.blend) — Spider Mech Tactique
All models share named materials (GT_Body_Navy, GT_Body_Red, GT_Gold_Accent, GT_Glow)
so Three.js dynamically binds all 10 Garage Skins in real time!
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


def make_mat(name, rgba, metallic=0.35, roughness=0.38, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_palette():
    return {
        "navy":   make_mat("GT_Body_Navy",   (0.047, 0.118, 0.227, 1.0), metallic=0.45, roughness=0.34),
        "red":    make_mat("GT_Body_Red",    (0.86,  0.08,  0.22,  1.0), metallic=0.38, roughness=0.30),
        "gold":   make_mat("GT_Gold_Accent", (0.96,  0.79,  0.30,  1.0), metallic=0.78, roughness=0.22),
        "glow":   make_mat("GT_Glow",        (0.22,  0.74,  0.97,  1.0), metallic=0.10, roughness=0.12, emission=(0.22, 0.74, 0.97, 1.0), emission_strength=2.2),
        "rubber": make_mat("GT_Rubber",      (0.05,  0.06,  0.08,  1.0), metallic=0.04, roughness=0.88),
        "steel":  make_mat("GT_Steel",       (0.78,  0.82,  0.87,  1.0), metallic=0.85, roughness=0.24),
        "dark":   make_mat("GT_Dark_Metal",  (0.10,  0.13,  0.18,  1.0), metallic=0.48, roughness=0.48),
        "glass":  make_mat("GT_Glass",       (0.08,  0.18,  0.32,  1.0), metallic=0.88, roughness=0.08),
        "amber":  make_mat("GT_Amber_LED",   (1.0,   0.62,  0.05,  1.0), metallic=0.10, roughness=0.15, emission=(1.0, 0.62, 0.05, 1.0), emission_strength=3.0),
        "brake":  make_mat("GT_Brake_LED",   (0.95,  0.15,  0.15,  1.0), metallic=0.10, roughness=0.15, emission=(0.95, 0.15, 0.15, 1.0), emission_strength=2.4),
    }


def smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_box(name, loc, scale, mat, bevel=0.04, segs=3, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = segs
        bpy.ops.object.modifier_apply(modifier=mod.name)
    smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=28):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=28):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1), segs=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    smooth(obj)
    obj.data.materials.append(mat)
    return obj


def add_torus(name, loc, maj, minr, mat, rot=(0, 0, 0), maj_seg=32, min_seg=14):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=maj, minor_radius=minr, major_segments=maj_seg, minor_segments=min_seg, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    smooth(obj)
    obj.data.materials.append(mat)
    return obj


def export_model(slug):
    blend_path = os.path.join(BLEND_DIR, f"{slug}.blend")
    glb_path = os.path.join(GLB_DIR, f"{slug}.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=True,
    )
    print(f"EXPORTED: {slug}.glb ({os.path.getsize(glb_path)} bytes) + .blend")


# =============================================================================
# 1. FENWICK GT 25 ANS (Ultra-Refined Industrial Forklift)
# =============================================================================
def build_fenwick():
    reset_scene()
    m = make_palette()
    add_box("Chassis_Main",    (-0.15,  0.0,  -0.22), (2.28, 1.48, 0.68), m["navy"],  bevel=0.08)
    add_box("Counterweight",   (-1.08,  0.0,   0.04), (0.86, 1.44, 0.98), m["red"],   bevel=0.14)
    add_box("Side_Trim_L",     (-0.10,  0.75, -0.18), (1.76, 0.06, 0.16), m["gold"],  bevel=0.02)
    add_box("Side_Trim_R",     (-0.10, -0.75, -0.18), (1.76, 0.06, 0.16), m["gold"],  bevel=0.02)
    add_box("Rear_Brake_Bar",  (-1.52,  0.0,   0.22), (0.08, 1.24, 0.16), m["brake"], bevel=0.02)
    # 4 Rubber Tires + Alloy Rims + Center Hubs
    for wname, wloc, wrad, wdep in [
        ("Wheel_FL", ( 0.64,  0.76, -0.58), 0.43, 0.34),
        ("Wheel_FR", ( 0.64, -0.76, -0.58), 0.43, 0.34),
        ("Wheel_RL", (-0.92,  0.74, -0.62), 0.37, 0.30),
        ("Wheel_RR", (-0.92, -0.74, -0.62), 0.37, 0.30),
    ]:
        add_cyl(wname + "_Tire", wloc, wrad, wdep, m["rubber"], rot=(math.pi * 0.5, 0, 0), verts=32)
        add_cyl(wname + "_Rim",  wloc, wrad * 0.56, wdep + 0.03, m["steel"], rot=(math.pi * 0.5, 0, 0), verts=20)
        add_cyl(wname + "_Hub",  wloc, wrad * 0.22, wdep + 0.06, m["gold"],  rot=(math.pi * 0.5, 0, 0), verts=14)
    # ROPS Roll-Cage + Roof + Amber Beacon
    add_box("Pillar_FL", ( 0.44,  0.58, 0.76), (0.11, 0.11, 1.32), m["dark"], bevel=0.02, rot=(0, -0.16, 0))
    add_box("Pillar_FR", ( 0.44, -0.58, 0.76), (0.11, 0.11, 1.32), m["dark"], bevel=0.02, rot=(0, -0.16, 0))
    add_box("Pillar_RL", (-0.92,  0.58, 0.86), (0.12, 0.12, 1.12), m["dark"], bevel=0.02, rot=(0,  0.08, 0))
    add_box("Pillar_RR", (-0.92, -0.58, 0.86), (0.12, 0.12, 1.12), m["dark"], bevel=0.02, rot=(0,  0.08, 0))
    add_box("Roof_Guard",(-0.26,  0.0,  1.42), (1.44, 1.30, 0.12), m["navy"], bevel=0.04)
    add_cyl("Beacon_Base", (-0.78, 0.0, 1.52), 0.14, 0.10, m["dark"], verts=20)
    add_sphere("Beacon_Dome", (-0.78, 0.0, 1.63), 0.15, m["amber"])
    # Cockpit + Full 3D GT Logistics Driver (EPI Hi-Vis Vest, Arms gripping wheel, Legs, Hard-Hat!)
    m_vest  = make_mat("Driver_EPI_Vest", (0.95, 0.82, 0.08, 1.0), metallic=0.05, roughness=0.72)
    m_skin  = make_mat("Driver_Skin",     (0.84, 0.65, 0.52, 1.0), metallic=0.02, roughness=0.68)
    m_pants = make_mat("Driver_Pants",    (0.08, 0.12, 0.20, 1.0), metallic=0.05, roughness=0.82)
    m_hat   = make_mat("Driver_HardHat",  (0.92, 0.94, 0.96, 1.0), metallic=0.15, roughness=0.35)

    add_box("Seat_Base", (-0.46, 0.0, 0.24), (0.48, 0.56, 0.16), m["dark"], bevel=0.03)
    add_box("Seat_Back", (-0.68, 0.0, 0.58), (0.16, 0.54, 0.58), m["dark"], bevel=0.03, rot=(0, -0.14, 0))
    add_cyl("Steering_Col", (0.28, 0.0, 0.48), 0.055, 0.62, m["dark"], rot=(0, -0.45, 0), verts=14)
    add_torus("Steering_Wheel", (0.14, 0.0, 0.72), 0.19, 0.035, m["dark"], rot=(0, 1.05, 0))

    # Driver Torso (Hi-Vis EPI Safety Vest + Reflective Stripe)
    add_box("Driver_Torso",  (-0.44, 0.0, 0.58), (0.28, 0.42, 0.48), m_vest, bevel=0.06, rot=(0, 0.10, 0))
    add_box("Driver_Stripe", (-0.43, 0.0, 0.54), (0.30, 0.44, 0.07), m["steel"], bevel=0.01, rot=(0, 0.10, 0))
    # Driver Seated Legs + Safety Boots
    for sy in (-0.13, 0.13):
        add_cyl(f"Driver_Thigh_{sy}", (-0.18, sy, 0.34), 0.085, 0.42, m_pants, rot=(0, math.pi * 0.5, 0), verts=14)
        add_cyl(f"Driver_Shin_{sy}",  ( 0.05, sy, 0.18), 0.075, 0.36, m_pants, rot=(0, 0.22, 0), verts=14)
        add_box(f"Driver_Boot_{sy}",  ( 0.14, sy, 0.05), (0.20, 0.11, 0.10), m["dark"], bevel=0.02)
    # Driver Arms & Gloved Hands Gripping Steering Wheel
    for sy in (-0.23, 0.23):
        add_cyl(f"Driver_Arm_{sy}",  (-0.22, sy, 0.72), 0.065, 0.46, m_pants, rot=(0, 1.48, -sy * 0.65), verts=14)
        add_sphere(f"Driver_Hand_{sy}", (0.06, sy * 0.72, 0.73), 0.068, m["dark"], segs=12, rings=10)
    # Driver Neck, Head, Safety Glasses & White GT Hard-Hat with Brim
    add_cyl("Driver_Neck", (-0.38, 0.0, 0.85), 0.065, 0.10, m_skin, verts=12)
    add_sphere("Driver_Helmet", (-0.36, 0.0, 0.98), 0.17, m_skin, segs=18, rings=14)
    add_sphere("Driver_HardHat_Dome", (-0.36, 0.0, 1.03), 0.195, m_hat, scale=(1.08, 1.02, 0.82), segs=18, rings=12)
    add_box("Driver_HardHat_Brim", (-0.20, 0.0, 1.02), (0.16, 0.30, 0.03), m_hat, bevel=0.01)
    add_box("Driver_Visor", (-0.21, 0.0, 0.96), (0.06, 0.24, 0.07), m["dark"], bevel=0.015)
    # LED Headlights + Hydraulic Mast + Forks
    add_box("Headlight_L", (0.98,  0.48, 0.14), (0.12, 0.26, 0.18), m["glow"], bevel=0.02)
    add_box("Headlight_R", (0.98, -0.48, 0.14), (0.12, 0.26, 0.18), m["glow"], bevel=0.02)
    add_box("Mast_L",      (1.08,  0.44, 0.42), (0.16, 0.16, 2.38), m["steel"], bevel=0.02)
    add_box("Mast_R",      (1.08, -0.44, 0.42), (0.16, 0.16, 2.38), m["steel"], bevel=0.02)
    add_box("Mast_Top",    (1.08,  0.0,  1.52), (0.16, 1.04, 0.16), m["steel"], bevel=0.02)
    add_cyl("Hydraulic_Piston", (1.04, 0.0, 0.35), 0.08, 2.05, m["dark"], verts=16)
    add_box("Fork_Carriage", (1.20, 0.0, -0.46), (0.14, 1.06, 0.42), m["dark"], bevel=0.02)
    add_box("Fork_L", (1.78,  0.34, -0.66), (1.16, 0.15, 0.08), m["steel"], bevel=0.015)
    add_box("Fork_R", (1.78, -0.34, -0.66), (1.16, 0.15, 0.08), m["steel"], bevel=0.015)
    export_model("fenwick_gt")


# =============================================================================
# 2. ROCKET GT-25 (Aerospace Interceptor)
# =============================================================================
def build_rocket():
    reset_scene()
    m = make_palette()
    # Sleek tapered fuselage (+X forward)
    add_cyl("Fuselage_Main", (-0.15, 0.0, 0.0), 0.58, 2.35, m["navy"], rot=(0, math.pi * 0.5, 0), verts=32)
    add_cone("Nose_Cone", (1.58, 0.0, 0.0), 0.58, 0.06, 1.15, m["red"], rot=(0, math.pi * 0.5, 0), verts=32)
    add_sphere("Canopy", (0.35, 0.0, 0.44), 0.42, m["glass"], scale=(1.55, 0.72, 0.65))
    add_box("Stripe_Ring", (0.85, 0.0, 0.0), (0.18, 1.18, 1.18), m["gold"], bevel=0.03)
    # Swept Delta Wings + Winglets
    add_box("Wing_L", (-0.35,  1.12, -0.05), (1.25, 1.35, 0.10), m["red"],   bevel=0.03, rot=(0, 0, -0.32))
    add_box("Wing_R", (-0.35, -1.12, -0.05), (1.25, 1.35, 0.10), m["red"],   bevel=0.03, rot=(0, 0,  0.32))
    add_box("Fin_Top", (-0.75, 0.0, 0.72), (0.95, 0.10, 0.85), m["gold"], bevel=0.025, rot=(0, 0.35, 0))
    # Brushed-Titanium Thruster Nozzle + Plasma Core
    add_cone("Nozzle", (-1.52, 0.0, 0.0), 0.36, 0.52, 0.55, m["steel"], rot=(0, math.pi * 0.5, 0), verts=28)
    add_sphere("Plasma_Core", (-1.78, 0.0, 0.0), 0.32, m["glow"], scale=(1.4, 0.85, 0.85))
    export_model("rocket_gt")


# =============================================================================
# 3. BALL GYRO GT (Precision Industrial Gyro-Sphere)
# =============================================================================
def build_ball():
    reset_scene()
    m = make_palette()
    add_sphere("Core_Sphere", (0, 0, 0), 0.92, m["navy"], segs=32, rings=24)
    add_torus("Gyro_Ring_1", (0, 0, 0), 1.04, 0.12, m["gold"], rot=(0, 0, 0))
    add_torus("Gyro_Ring_2", (0, 0, 0), 1.04, 0.12, m["red"],  rot=(math.pi * 0.5, 0, 0))
    add_torus("Energy_Band", (0, 0, 0), 0.96, 0.06, m["glow"], rot=(0, math.pi * 0.5, 0))
    for ox in (-0.98, 0.98):
        add_cyl("Hub_Cap", (ox, 0, 0), 0.26, 0.14, m["steel"], rot=(0, math.pi * 0.5, 0), verts=20)
    export_model("ball_gt")


# =============================================================================
# 4. WAVE INTERCEPTOR (Stealth Laser Dart)
# =============================================================================
def build_wave():
    reset_scene()
    m = make_palette()
    add_cone("Dart_Hull", (0.25, 0.0, 0.0), 0.72, 0.04, 2.65, m["navy"], rot=(0, math.pi * 0.5, 0), verts=6)
    add_box("Wing_Blade_L", (-0.45,  0.72, 0.0), (1.35, 0.95, 0.08), m["red"],  bevel=0.02, rot=(0, 0, -0.45))
    add_box("Wing_Blade_R", (-0.45, -0.72, 0.0), (1.35, 0.95, 0.08), m["red"],  bevel=0.02, rot=(0, 0,  0.45))
    add_box("Energy_Spine", (-0.05, 0.0, 0.28), (1.85, 0.14, 0.14), m["glow"], bevel=0.03)
    add_sphere("Rear_Core", (-1.12, 0.0, 0.0), 0.34, m["gold"])
    export_model("wave_gt")


# =============================================================================
# 5. SPIDER MECH GT (Articulated Tactical Quadruped)
# =============================================================================
def build_spider():
    reset_scene()
    m = make_palette()
    add_box("Mech_Torso", (0.0, 0.0, 0.22), (1.55, 1.25, 0.68), m["navy"], bevel=0.10)
    add_box("Armor_Top",  (-0.10, 0.0, 0.62), (1.15, 0.96, 0.22), m["red"], bevel=0.06)
    add_box("Optic_Visor",(0.76, 0.0, 0.26), (0.14, 0.78, 0.24), m["glow"], bevel=0.03)
    add_cyl("Turret_Cap", (-0.25, 0.0, 0.78), 0.28, 0.16, m["gold"], verts=20)
    # 4 Articulated Hydraulic Legs
    for sx in (-0.52, 0.52):
        for sy in (-0.72, 0.72):
            sign_y = 1 if sy > 0 else -1
            add_sphere("Joint", (sx, sy * 0.85, 0.10), 0.16, m["steel"])
            add_cyl("Upper_Leg", (sx, sy * 1.18, 0.18), 0.09, 0.62, m["dark"], rot=(sign_y * 1.15, 0, 0), verts=14)
            add_cyl("Lower_Leg", (sx, sy * 1.48, -0.35), 0.08, 0.92, m["steel"], rot=(sign_y * 0.22, 0, 0), verts=14)
            add_box("Foot_Pad",  (sx, sy * 1.56, -0.78), (0.28, 0.28, 0.12), m["rubber"], bevel=0.03)
    export_model("spider_gt")


if __name__ == "__main__":
    build_fenwick()
    build_rocket()
    build_ball()
    build_wave()
    build_spider()
    print("ALL 5 STUDIO VEHICLES EXPORTED SUCCESSFULLY!")
