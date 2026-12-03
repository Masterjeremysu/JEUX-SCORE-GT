"""
Blender 5.3 Headless Script — GT 25 FLOW RUNNER: CHRISTMAS SPECIAL PACK
Generates 5 studio-grade 3D models (.glb + .blend):
1. santa_sleigh_gt.glb  — Père Noël on red/gold sleigh pulled by Rudolph the Reindeer!
2. boss_fouettard.glb   — Le Père Fouettard (dark coat, pointed hat, coal sack, glowing eyes)
3. obs_candy_cane.glb   — Giant red & white striped Candy Cane (replaces spikes in Xmas level)
4. obs_gift_box.glb     — Giant glossy Gift Box with 3D golden ribbon & bow (replaces blocks)
5. env_christmas_bay.glb — North Pole Workshop bay (snowy pines, festive arches, glowing lights)
"""
import bpy
import math
import os

ROOT = r"C:\Users\jerem\.gemini\antigravity\scratch\gt-logistics-25ans-runner"
OUT_GLB = os.path.join(ROOT, "public", "models")
OUT_BLEND = os.path.join(ROOT, "scripts", "blender", "blends")
os.makedirs(OUT_GLB, exist_ok=True)
os.makedirs(OUT_BLEND, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.1, roughness=0.4, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(name, loc, scale, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=16):
    # Blender cylinders default to Z-axis; rotate +90deg on X so they stand upright along Y!
    r = (rot[0] + math.pi * 0.5, rot[1], rot[2])
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=r)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    return obj


def add_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=16):
    # Blender cones default to Z-axis; rotate -90deg on X so tip points +Y (upward)!
    r = (rot[0] - math.pi * 0.5, rot[1], rot[2])
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=r)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def export_model(filename_no_ext):
    blend_path = os.path.join(OUT_BLEND, f"{filename_no_ext}.blend")
    glb_path = os.path.join(OUT_GLB, f"{filename_no_ext}.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_materials="EXPORT",
        export_yup=False,
    )
    print(f"[OK] Exported {glb_path}")


# =====================================================================
# 1. SANTA SLEIGH + RUDOLPH REINDEER (Vehicle)
# =====================================================================
def build_santa_sleigh():
    clear_scene()
    m_red = make_mat("SantaRed", (0.85, 0.06, 0.08), metallic=0.35, roughness=0.22)
    m_gold = make_mat("SantaGold", (0.98, 0.78, 0.16), metallic=0.88, roughness=0.2)
    m_white = make_mat("SantaWhite", (0.96, 0.97, 0.99), metallic=0.0, roughness=0.65)
    m_skin = make_mat("SantaSkin", (0.95, 0.76, 0.62), metallic=0.0, roughness=0.55)
    m_brown = make_mat("ReindeerBrown", (0.38, 0.21, 0.10), metallic=0.05, roughness=0.65)
    m_dark = make_mat("DarkLeather", (0.12, 0.09, 0.08), metallic=0.1, roughness=0.5)
    m_nose = make_mat("RudolphNose", (1.0, 0.08, 0.08), emission=(1.0, 0.12, 0.12), emission_strength=4.5)
    m_gift1 = make_mat("GiftGreen", (0.08, 0.72, 0.28), metallic=0.2, roughness=0.3)
    m_gift2 = make_mat("GiftBlue", (0.12, 0.45, 0.95), metallic=0.2, roughness=0.3)

    # Sleigh runners (gold skis)
    for z in (-0.52, 0.52):
        add_box(f"Runner_{z}", (-0.35, 0.12, z), (1.85, 0.08, 0.08), m_gold)
        add_box(f"RunnerTip_{z}", (0.62, 0.26, z), (0.35, 0.08, 0.08), m_gold, rot=(0, 0, 0.7))
        add_box(f"StrutF_{z}", (0.15, 0.30, z), (0.08, 0.32, 0.08), m_gold)
        add_box(f"StrutB_{z}", (-0.75, 0.30, z), (0.08, 0.32, 0.08), m_gold)

    # Sleigh body (red laquered + gold trim)
    add_box("SleighBase", (-0.35, 0.50, 0), (1.55, 0.24, 1.02), m_red)
    add_box("SleighBack", (-1.05, 0.88, 0), (0.18, 0.68, 1.04), m_red, rot=(0, 0, 0.22))
    add_box("SleighFront", (0.38, 0.72, 0), (0.16, 0.44, 1.02), m_red, rot=(0, 0, -0.35))
    for z in (-0.49, 0.49):
        add_box(f"SleighSide_{z}", (-0.35, 0.72, z), (1.42, 0.34, 0.08), m_red)
        add_box(f"SleighTrim_{z}", (-0.35, 0.91, z), (1.46, 0.06, 0.10), m_gold)

    # Gift sack & presents in the back
    add_sphere("GiftSack", (-0.72, 0.92, 0), 0.36, m_brown, scale=(0.95, 1.05, 1.1))
    add_box("MiniGift1", (-0.65, 1.18, -0.18), (0.28, 0.28, 0.28), m_gift1, rot=(0.2, 0.4, 0.1))
    add_box("MiniGift2", (-0.78, 1.20, 0.20), (0.26, 0.26, 0.26), m_gift2, rot=(-0.2, -0.3, 0.2))

    # Santa Claus seated in sleigh!
    add_sphere("SantaBelly", (-0.12, 0.88, 0), 0.34, m_red, scale=(1.05, 1.05, 1.05))
    add_box("SantaBelt", (-0.10, 0.80, 0), (0.68, 0.10, 0.68), m_dark)
    add_box("SantaBuckle", (0.25, 0.80, 0), (0.06, 0.12, 0.16), m_gold)
    add_sphere("SantaHead", (-0.08, 1.32, 0), 0.20, m_skin)
    add_sphere("SantaBeard", (0.06, 1.24, 0), 0.18, m_white, scale=(0.8, 1.1, 0.95))
    add_cyl("SantaHatRim", (-0.08, 1.48, 0), 0.21, 0.08, m_white)
    add_cone("SantaHat", (-0.16, 1.66, 0), 0.19, 0.02, 0.36, m_red, rot=(0, 0, 0.38))
    add_sphere("SantaPompon", (-0.30, 1.82, 0), 0.08, m_white)

    # Reins connecting sleigh to Rudolph
    for z in (-0.22, 0.22):
        add_box(f"Rein_{z}", (0.78, 0.74, z), (1.05, 0.03, 0.03), m_gold, rot=(0, 0, -0.08))

    # Rudolph the Reindeer pulling in front (+X)
    rx = 1.48
    add_box("ReindeerBody", (rx, 0.64, 0), (0.74, 0.34, 0.34), m_brown)
    add_box("ReindeerNeck", (rx + 0.32, 0.88, 0), (0.18, 0.36, 0.20), m_brown, rot=(0, 0, -0.3))
    add_box("ReindeerHead", (rx + 0.44, 1.06, 0), (0.34, 0.20, 0.22), m_brown)
    add_sphere("RudolphRedNose", (rx + 0.64, 1.06, 0), 0.075, m_nose)
    # Golden Antlers
    for z in (-0.12, 0.12):
        add_box(f"AntlerMain_{z}", (rx + 0.36, 1.28, z), (0.05, 0.32, 0.05), m_gold, rot=(0.25 if z > 0 else -0.25, 0, 0.2))
        add_box(f"AntlerTip_{z}", (rx + 0.44, 1.36, z * 1.4), (0.04, 0.18, 0.04), m_gold, rot=(0, 0, -0.6))
    # 4 galloping legs
    for lx, rot_z in [(-0.26, 0.35), (0.26, -0.45)]:
        for z in (-0.12, 0.12):
            add_box(f"Leg_{lx}_{z}", (rx + lx, 0.32, z), (0.09, 0.42, 0.09), m_brown, rot=(0, 0, rot_z))

    export_model("santa_sleigh_gt")


# =====================================================================
# 2. BOSS: LE PÈRE FOUETTARD
# =====================================================================
def build_boss_fouettard():
    clear_scene()
    m_coat = make_mat("FouettardCoat", (0.08, 0.07, 0.10), metallic=0.15, roughness=0.7)
    m_trim = make_mat("FouettardTrim", (0.28, 0.06, 0.08), metallic=0.2, roughness=0.5)
    m_skin = make_mat("FouettardSkin", (0.62, 0.54, 0.48), metallic=0.0, roughness=0.7)
    m_beard = make_mat("FouettardBeard", (0.14, 0.14, 0.16), metallic=0.0, roughness=0.85)
    m_eye = make_mat("FouettardEye", (1.0, 0.15, 0.05), emission=(1.0, 0.2, 0.05), emission_strength=6.0)
    m_coal = make_mat("CoalEmber", (1.0, 0.35, 0.02), emission=(1.0, 0.32, 0.02), emission_strength=3.5)
    m_orange = make_mat("OrangeFruit", (1.0, 0.48, 0.04), metallic=0.05, roughness=0.35, emission=(0.9, 0.35, 0.0), emission_strength=0.6)

    # Floating dark armored cloak body
    add_cone("CloakLower", (0, -0.35, 0), 1.35, 0.65, 2.2, m_coat)
    add_box("Shoulders", (0, 0.65, 0), (1.3, 0.55, 1.85), m_coat)
    add_box("RedScarf", (0, 0.95, 0), (0.95, 0.22, 1.15), m_trim)

    # Menacing Head + Bushy Beard + Glowing Eyes
    add_sphere("Head", (0, 1.38, 0), 0.46, m_skin)
    add_cone("Beard", (-0.28, 1.05, 0), 0.42, 0.06, 0.72, m_beard, rot=(0, 0, -0.25))
    for z in (-0.18, 0.18):
        add_sphere(f"Eye_{z}", (-0.42, 1.44, z), 0.08, m_eye)

    # Tall Pointed Hat
    add_cyl("HatBrim", (0, 1.76, 0), 0.78, 0.08, m_coat)
    add_cone("HatCone", (0.12, 2.38, 0), 0.48, 0.04, 1.25, m_coat, rot=(0, 0, -0.22))
    add_cyl("HatBand", (0.04, 1.86, 0), 0.50, 0.12, m_trim)

    # Floating Coal Sack & Giant Orange Launcher!
    add_sphere("CoalSack", (0.78, 0.35, 0.75), 0.58, m_beard, scale=(1.0, 1.2, 0.9))
    add_sphere("GlowingCoal", (-0.85, 0.35, -0.72), 0.26, m_coal)
    add_sphere("GiantOrange", (-0.85, 0.35, 0.72), 0.28, m_orange)

    export_model("boss_fouettard")


# =====================================================================
# 3. OBSTACLE: CANDY CANE (Replaces Spikes in Christmas Level)
# =====================================================================
def build_obs_candy_cane():
    clear_scene()
    m_white = make_mat("CandyWhite", (0.98, 0.98, 1.0), metallic=0.05, roughness=0.22)
    m_red = make_mat("CandyRed", (0.92, 0.06, 0.10), metallic=0.1, roughness=0.2, emission=(0.7, 0.02, 0.04), emission_strength=0.35)

    # Vertical striped stalk
    for i in range(6):
        mat = m_red if i % 2 == 0 else m_white
        add_cyl(f"Stalk_{i}", (0, 0.14 + i * 0.22, 0), 0.16, 0.22, mat)

    # Curved hook at the top
    hook_pts = [
        (0.06, 1.48, -0.35),
        (0.22, 1.62, -1.05),
        (0.42, 1.60, -1.75),
        (0.54, 1.44, -2.55),
    ]
    for idx, (hx, hy, rot_z) in enumerate(hook_pts):
        mat = m_red if idx % 2 == 0 else m_white
        add_cyl(f"Hook_{idx}", (hx, hy, 0), 0.155, 0.24, mat, rot=(0, 0, rot_z))

    export_model("obs_candy_cane")


# =====================================================================
# 4. OBSTACLE: GIANT GIFT BOX (Replaces Blocks in Christmas Level)
# =====================================================================
def build_obs_gift_box():
    clear_scene()
    m_box = make_mat("GiftWrap", (0.85, 0.08, 0.16), metallic=0.25, roughness=0.28)
    m_ribbon = make_mat("GiftGoldRibbon", (1.0, 0.82, 0.18), metallic=0.85, roughness=0.2, emission=(0.6, 0.45, 0.05), emission_strength=0.25)

    add_box("GiftCube", (0, 0, 0), (0.96, 0.96, 0.96), m_box)
    add_box("RibbonX", (0, 0, 0), (1.00, 1.00, 0.22), m_ribbon)
    add_box("RibbonZ", (0, 0, 0), (0.22, 1.00, 1.00), m_ribbon)
    # 3D Festive Bow on top
    add_box("BowL", (-0.18, 0.56, 0), (0.34, 0.14, 0.18), m_ribbon, rot=(0, 0, 0.45))
    add_box("BowR", (0.18, 0.56, 0), (0.34, 0.14, 0.18), m_ribbon, rot=(0, 0, -0.45))
    add_sphere("BowKnot", (0, 0.54, 0), 0.11, m_ribbon)

    export_model("obs_gift_box")


# =====================================================================
# 5. ENVIRONMENT: NORTH POLE CHRISTMAS BAY
# =====================================================================
def build_env_christmas_bay():
    clear_scene()
    m_snow = make_mat("SnowFloor", (0.90, 0.95, 1.0), metallic=0.05, roughness=0.65)
    m_wood = make_mat("ChaletWood", (0.26, 0.14, 0.08), metallic=0.05, roughness=0.75)
    m_pine = make_mat("PineGreen", (0.06, 0.34, 0.14), metallic=0.05, roughness=0.6)
    m_red = make_mat("FestiveRed", (0.88, 0.08, 0.12), metallic=0.2, roughness=0.3)
    m_gold = make_mat("FestiveGold", (1.0, 0.82, 0.20), emission=(1.0, 0.80, 0.22), emission_strength=3.2)
    m_cyan = make_mat("IceGlow", (0.35, 0.85, 1.0), emission=(0.35, 0.85, 1.0), emission_strength=2.4)

    # Snowy backdrop wall & chalet timber arches
    add_box("SnowBank", (0, 1.0, -10.5), (16.0, 2.2, 4.0), m_snow)
    for x in (-7.2, 7.2):
        add_box(f"ChaletPillar_{x}", (x, 7.5, -10.0), (1.1, 15.0, 1.1), m_wood)
        add_box(f"CandyStripe_{x}", (x, 7.5, -9.4), (1.16, 1.2, 0.16), m_red)
    add_box("RoofBeam", (0, 14.5, -10.0), (16.0, 1.0, 1.2), m_wood)
    add_box("GarlandGlow", (0, 13.7, -9.2), (15.0, 0.18, 0.18), m_gold)

    # 3D Decorated Christmas Pine Trees
    for tx, tz, sc in [(-4.2, -9.2, 1.1), (0.0, -10.2, 1.35), (4.4, -9.0, 1.05)]:
        add_cyl(f"Trunk_{tx}", (tx, 1.5, tz), 0.35 * sc, 2.0 * sc, m_wood)
        add_cone(f"Pine1_{tx}", (tx, 3.8 * sc, tz), 2.1 * sc, 0.4 * sc, 3.2 * sc, m_pine)
        add_cone(f"Pine2_{tx}", (tx, 6.0 * sc, tz), 1.6 * sc, 0.3 * sc, 2.8 * sc, m_pine)
        add_cone(f"Pine3_{tx}", (tx, 7.9 * sc, tz), 1.1 * sc, 0.05, 2.4 * sc, m_pine)
        add_sphere(f"TreeStar_{tx}", (tx, 9.2 * sc, tz), 0.36 * sc, m_gold)
        add_sphere(f"BaubleA_{tx}", (tx - 0.8 * sc, 4.2 * sc, tz + 1.0 * sc), 0.22 * sc, m_red)
        add_sphere(f"BaubleB_{tx}", (tx + 0.7 * sc, 5.8 * sc, tz + 0.8 * sc), 0.22 * sc, m_cyan)

    export_model("env_christmas_bay")


if __name__ == "__main__":
    build_santa_sleigh()
    build_boss_fouettard()
    build_obs_candy_cane()
    build_obs_gift_box()
    build_env_christmas_bay()
    print("[DONE] All 5 Christmas 3D models built successfully!")
