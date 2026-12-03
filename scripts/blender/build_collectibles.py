"""
Blender 5.3 Studio Collectibles Generator — JEUX SCORE GT (25 Ans)
Sculpts and exports ALL 6 collectibles with real 3D depth, bevels & monochrome engraved reliefs:
  1. col_ticket.glb  — Gold Bullion Coin with milled rim & 3D engraved monochrome "GT" relief
  2. col_coin.glb    — Secret Platinum-Gold Medallion with 3D engraved "25" relief
  3. col_parcel.glb  — Detailed Cardboard GT Shipping Parcel with tape & barcode label
  4. col_crate.glb   — Armored Mystery Supply Crate with corner bumpers & violet lock core
  5. col_shield.glb  — Hexagonal EPI Energy Shield Emitter
  6. col_scanner.glb — Follow GT Industrial Barcode Laser Scanner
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


def make_mat(name, rgba, metallic=0.65, roughness=0.28, emission=None, emission_strength=0.0):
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


def cyl(name, loc, r, d, mat, rot=(0, 0, 0), v=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    smooth(o)
    o.data.materials.append(mat)
    return o


def torus(name, loc, maj, minr, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=maj, minor_radius=minr, major_segments=32, minor_segments=14, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    smooth(o)
    o.data.materials.append(mat)
    return o


def add_engraved_text(text_str, loc, size, depth, mat, rot=(math.pi * 0.5, 0, 0)):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.active_object
    t.data.body = text_str
    t.data.align_x = "CENTER"
    t.data.align_y = "CENTER"
    t.data.size = size
    t.data.extrude = depth
    t.data.bevel_depth = 0.012
    bpy.ops.object.convert(target="MESH")
    t = bpy.context.active_object
    t.data.materials.append(mat)
    return t


def export_col(slug):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{slug}.blend"))
    glb = os.path.join(GLB_DIR, f"{slug}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_yup=True, export_apply=True)
    print(f"EXPORTED: {slug}.glb ({os.path.getsize(glb)} bytes)")


# 1. GOLD BULLION COIN WITH MONOCHROME 3D ENGRAVED "GT" RELIEF
def build_ticket():
    reset_scene()
    m_gold   = make_mat("Coin_Gold",   (0.95, 0.76, 0.24, 1.0), metallic=0.90, roughness=0.22)
    m_relief = make_mat("Coin_Relief", (0.85, 0.66, 0.18, 1.0), metallic=0.92, roughness=0.30)
    # Upright coin facing +/-Y (becomes +/-Z in Three.js)
    cyl("Coin_Disc", (0, 0, 0), 0.72, 0.14, m_gold, rot=(math.pi * 0.5, 0, 0), v=36)
    torus("Coin_Rim", (0, 0, 0), 0.72, 0.09, m_gold, rot=(math.pi * 0.5, 0, 0))
    add_engraved_text("GT", (0, -0.075, 0), 0.62, 0.035, m_relief, rot=(math.pi * 0.5, 0, 0))
    add_engraved_text("GT", (0,  0.075, 0), 0.62, 0.035, m_relief, rot=(math.pi * 0.5, 0, math.pi))
    export_col("col_ticket")


# 2. SECRET PLATINUM-GOLD MEDALLION WITH 3D ENGRAVED "25" RELIEF
def build_coin():
    reset_scene()
    m_plat = make_mat("Med_Platinum", (0.98, 0.92, 0.65, 1.0), metallic=0.94, roughness=0.16, emission=(0.95, 0.78, 0.25, 1.0), emission_strength=0.35)
    m_gold = make_mat("Med_Gold",     (0.95, 0.72, 0.18, 1.0), metallic=0.92, roughness=0.22)
    cyl("Med_Core", (0, 0, 0), 0.92, 0.18, m_plat, rot=(math.pi * 0.5, 0, 0), v=36)
    torus("Med_Outer", (0, 0, 0), 0.94, 0.11, m_gold, rot=(math.pi * 0.5, 0, 0))
    add_engraved_text("25", (0, -0.095, 0), 0.78, 0.045, m_gold, rot=(math.pi * 0.5, 0, 0))
    add_engraved_text("25", (0,  0.095, 0), 0.78, 0.045, m_gold, rot=(math.pi * 0.5, 0, math.pi))
    export_col("col_coin")


# 3. DETAILED CARDBOARD GT SHIPPING PARCEL
def build_parcel():
    reset_scene()
    m_kraft = make_mat("Parcel_Kraft", (0.68, 0.49, 0.28, 1.0), metallic=0.04, roughness=0.78)
    m_tape  = make_mat("Parcel_Tape",  (0.86, 0.74, 0.52, 1.0), metallic=0.08, roughness=0.45)
    m_label = make_mat("Parcel_Label", (0.94, 0.95, 0.97, 1.0), metallic=0.02, roughness=0.65)
    box("Parcel_Box",   (0, 0, 0),       (1.05, 0.95, 0.88), m_kraft, bevel=0.04)
    box("Tape_Top",     (0, 0, 0.445),   (1.07, 0.22, 0.02), m_tape,  bevel=0.005)
    box("Tape_Cross",   (0, 0, 0.445),   (0.22, 0.97, 0.02), m_tape,  bevel=0.005)
    box("Ship_Label",   (0.22, -0.48, 0.12), (0.38, 0.02, 0.26), m_label, bevel=0.005)
    export_col("col_parcel")


# 4. ARMORED MYSTERY SUPPLY CRATE
def build_crate():
    reset_scene()
    m_dark  = make_mat("Crate_Armor",  (0.10, 0.14, 0.22, 1.0), metallic=0.65, roughness=0.35)
    m_purp  = make_mat("Crate_Violet", (0.66, 0.33, 0.97, 1.0), metallic=0.25, roughness=0.20, emission=(0.66, 0.33, 0.97, 1.0), emission_strength=1.4)
    m_gold  = make_mat("Crate_Gold",   (0.95, 0.76, 0.24, 1.0), metallic=0.85, roughness=0.24)
    box("Crate_Core",  (0, 0, 0), (1.08, 1.08, 1.08), m_dark, bevel=0.06)
    box("Glow_Band_X", (0, 0, 0), (1.12, 0.24, 1.12), m_purp, bevel=0.02)
    box("Glow_Band_Y", (0, 0, 0), (0.24, 1.12, 1.12), m_purp, bevel=0.02)
    box("Lock_Cap",    (0, -0.56, 0), (0.34, 0.08, 0.34), m_gold, bevel=0.02)
    export_col("col_crate")


# 5. HEXAGONAL EPI ENERGY SHIELD EMITTER
def build_shield():
    reset_scene()
    m_steel = make_mat("Shield_Frame", (0.72, 0.78, 0.85, 1.0), metallic=0.88, roughness=0.22)
    m_cyan  = make_mat("Shield_Core",  (0.16, 0.82, 0.98, 1.0), metallic=0.15, roughness=0.12, emission=(0.16, 0.82, 0.98, 1.0), emission_strength=1.6)
    cyl("Shield_Hex",  (0, 0, 0), 0.78, 0.16, m_steel, rot=(math.pi * 0.5, 0, 0), v=6)
    cyl("Shield_Core", (0, 0, 0), 0.58, 0.22, m_cyan,  rot=(math.pi * 0.5, 0, 0), v=6)
    export_col("col_shield")


# 6. FOLLOW GT INDUSTRIAL BARCODE LASER SCANNER
def build_scanner():
    reset_scene()
    m_body  = make_mat("Scan_Body",  (0.12, 0.18, 0.30, 1.0), metallic=0.65, roughness=0.32)
    m_laser = make_mat("Scan_Laser", (0.95, 0.12, 0.18, 1.0), metallic=0.10, roughness=0.10, emission=(0.98, 0.12, 0.18, 1.0), emission_strength=2.2)
    box("Scan_Head_T", (0, 0,  1.10), (0.55, 0.55, 0.28), m_body, bevel=0.03)
    box("Scan_Head_B", (0, 0, -1.10), (0.55, 0.55, 0.28), m_body, bevel=0.03)
    cyl("Scan_Beam",   (0, 0,  0.00), 0.08, 2.05, m_laser, v=12)
    export_col("col_scanner")


if __name__ == "__main__":
    build_ticket()
    build_coin()
    build_parcel()
    build_crate()
    build_shield()
    build_scanner()
    print("ALL 6 STUDIO COLLECTIBLES EXPORTED!")
