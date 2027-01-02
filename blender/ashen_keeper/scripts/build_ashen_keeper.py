"""
THE NINE GATES — Blender 5.3.1 Character Reconstruction: Demon I (The Ashen Keeper)
Step 1: Builds textured 2.5D layered meshes, sculpted curves, painterly NPR cel shaders,
flipped-hull ink outlines, Grease Pencil line details, and the orthographic 2D camera.
Saves: blender/ashen_keeper/ashen_keeper_model.blend
"""

import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Euler

BASE_DIR = Path(__file__).resolve().parent.parent
TEX_DIR = BASE_DIR / "textures"
BLEND_OUT = BASE_DIR / "ashen_keeper_model.blend"


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_collection(name: str, parent=None):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        if parent is None:
            bpy.context.scene.collection.children.link(col)
        else:
            parent.children.link(col)
    return col


def link_to_collection(obj, col) -> None:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def load_image(filename: str):
    path = str((TEX_DIR / filename).resolve())
    for img in bpy.data.images:
        if img.filepath == path:
            return img
    return bpy.data.images.load(path)


# ---------------------------------------------------------------------------
# MATERIALS (Painterly Cel-Shaded Dark-Fantasy NPR + Flipped-Hull Ink Outline)
# ---------------------------------------------------------------------------

def make_ink_outline_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("Mat_InkOutline")
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.012, 0.004, 0.004, 1.0)
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_cel_material(
    name: str,
    base_rgb: tuple,
    shadow_rgb: tuple,
    highlight_rgb: tuple | None = None,
    tex_filename: str | None = None,
    emissive_filename: str | None = None,
    rim_rgb: tuple | None = None,
    rim_strength: float = 0.0,
    emission_strength: float = 0.0,
    roughness: float = 0.85,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    diff.inputs["Roughness"].default_value = roughness

    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    nt.links.new(diff.outputs["BSDF"], s2r.inputs["Shader"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "CONSTANT"
    # Shadow band -> Midtone -> Optional highlight
    cr.elements[0].position = 0.0
    cr.elements[0].color = (*shadow_rgb, 1.0)
    cr.elements[1].position = 0.28
    cr.elements[1].color = (*base_rgb, 1.0)
    if highlight_rgb is not None:
        e2 = cr.elements.new(0.76)
        e2.color = (*highlight_rgb, 1.0)

    nt.links.new(s2r.outputs["Color"], ramp.inputs["Fac"])

    if tex_filename:
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.image = load_image(tex_filename)
        tex_node.extension = "EXTEND"
        uv_node = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(uv_node.outputs["UV"], tex_node.inputs["Vector"])

        mix_tex = nt.nodes.new("ShaderNodeMix")
        mix_tex.data_type = "RGBA"
        mix_tex.blend_type = "MULTIPLY"
        mix_tex.inputs["Factor"].default_value = 0.88
        nt.links.new(tex_node.outputs["Color"], mix_tex.inputs["A"])
        nt.links.new(ramp.outputs["Color"], mix_tex.inputs["B"])
        color_socket = mix_tex.outputs["Result"]
    else:
        color_socket = ramp.outputs["Color"]

    # Optional warm/ember Fresnel rim highlight
    if rim_rgb is not None and rim_strength > 0.0:
        lw = nt.nodes.new("ShaderNodeLayerWeight")
        lw.inputs["Blend"].default_value = 0.35
        rim_ramp = nt.nodes.new("ShaderNodeValToRGB")
        rim_ramp.color_ramp.interpolation = "EASE"
        rim_ramp.color_ramp.elements[0].position = 0.55
        rim_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        rim_ramp.color_ramp.elements[1].position = 0.88
        rim_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        nt.links.new(lw.outputs["Facing"], rim_ramp.inputs["Fac"])

        mix_rim = nt.nodes.new("ShaderNodeMix")
        mix_rim.data_type = "RGBA"
        mix_rim.blend_type = "ADD"
        nt.links.new(rim_ramp.outputs["Color"], mix_rim.inputs["Factor"])
        nt.links.new(color_socket, mix_rim.inputs["A"])
        mix_rim.inputs["B"].default_value = (
            rim_rgb[0] * rim_strength,
            rim_rgb[1] * rim_strength,
            rim_rgb[2] * rim_strength,
            1.0,
        )
        color_socket = mix_rim.outputs["Result"]

    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    nt.links.new(color_socket, em.inputs["Color"])

    if emissive_filename and emission_strength > 0.0:
        em_tex = nt.nodes.new("ShaderNodeTexImage")
        em_tex.image = load_image(emissive_filename)
        uv_node2 = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(uv_node2.outputs["UV"], em_tex.inputs["Vector"])
        em_add = nt.nodes.new("ShaderNodeEmission")
        em_add.inputs["Strength"].default_value = emission_strength
        nt.links.new(em_tex.outputs["Color"], em_add.inputs["Color"])
        add_sh = nt.nodes.new("ShaderNodeAddShader")
        nt.links.new(em.outputs["Emission"], add_sh.inputs[0])
        nt.links.new(em_add.outputs["Emission"], add_sh.inputs[1])
        nt.links.new(add_sh.outputs["Shader"], out.inputs["Surface"])
    else:
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])

    return mat


def make_claw_gradient_material() -> bpy.types.Material:
    """Fades smoothly from charred black wrist -> blood crimson -> glowing fiery orange-red talon tips."""
    mat = bpy.data.materials.new("Mat_EmberClaw")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    uv = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv.outputs["UV"], sep.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "EASE"
    cr.elements[0].position = 0.04
    cr.elements[0].color = (0.015, 0.007, 0.007, 1.0)
    e1 = cr.elements.new(0.45)
    e1.color = (0.38, 0.028, 0.018, 1.0)
    e2 = cr.elements.new(0.78)
    e2.color = (0.78, 0.09, 0.022, 1.0)
    cr.elements[1].position = 0.98
    cr.elements[1].color = (0.96, 0.20, 0.038, 1.0)
    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])

    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.05
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_emission_material(name: str, rgba: tuple, strength: float = 2.6) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*rgba[:3], 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_flame_material(name: str, inner: bool = False) -> bpy.types.Material:
    """Stylized gradient dark-fantasy fire ribbon material (crimson edge -> orange -> incandescent yellow-white)."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    uv = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv.outputs["UV"], sep.inputs["Vector"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "EASE"
    if inner:
        cr.elements[0].position = 0.0
        cr.elements[0].color = (1.0, 0.78, 0.22, 1.0)
        e1 = cr.elements.new(0.45)
        e1.color = (1.0, 0.94, 0.56, 1.0)
        cr.elements[1].position = 0.96
        cr.elements[1].color = (1.0, 0.42, 0.06, 1.0)
    else:
        cr.elements[0].position = 0.0
        cr.elements[0].color = (0.88, 0.22, 0.04, 1.0)
        e1 = cr.elements.new(0.45)
        e1.color = (1.0, 0.36, 0.06, 1.0)
        cr.elements[1].position = 0.98
        cr.elements[1].color = (0.62, 0.06, 0.02, 1.0)

    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 2.0 if inner else 1.45
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_lantern_glass_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("Mat_LanternGlass")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    uv = nt.nodes.new("ShaderNodeTexCoord")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = load_image("lantern_glass_emissive.png")
    tex.extension = "EXTEND"
    nt.links.new(uv.outputs["UV"], tex.inputs["Vector"])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 3.2
    nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def add_ink_outline(obj: bpy.types.Object, ink_mat: bpy.types.Material, thickness: float = 0.014) -> None:
    if len(obj.data.materials) == 1:
        obj.data.materials.append(ink_mat)
    mod = obj.modifiers.new("InkOutline", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = 1


def create_mesh_obj(name: str, bm: bmesh.types.BMesh, col, mat, ink_mat=None, outline_w: float = 0.014, smooth: bool = True):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    link_to_collection(obj, col)
    obj.data.materials.append(mat)
    if ink_mat is not None and outline_w > 0:
        add_ink_outline(obj, ink_mat, outline_w)
    return obj


# ---------------------------------------------------------------------------
# GEOMETRY HELPERS
# ---------------------------------------------------------------------------

def make_tapered_limb_mesh(
    name: str,
    pts: list[tuple[float, float, float]],
    radii: list[float],
    segments: int,
    col,
    mat,
    ink_mat,
    outline_w: float = 0.013,
) -> bpy.types.Object:
    """Builds a smooth connected multi-ring tubular limb mesh along pts with per-ring radius."""
    bm = bmesh.new()
    rings = []
    for idx, (pt, rad) in enumerate(zip(pts, radii)):
        p = Vector(pt)
        if idx == 0:
            tangent = (Vector(pts[1]) - p).normalized()
        elif idx == len(pts) - 1:
            tangent = (p - Vector(pts[-2])).normalized()
        else:
            tangent = (Vector(pts[idx + 1]) - Vector(pts[idx - 1])).normalized()
        up_ref = Vector((0, 1, 0)) if abs(tangent.y) < 0.9 else Vector((1, 0, 0))
        binorm = tangent.cross(up_ref).normalized()
        norm = binorm.cross(tangent).normalized()

        ring = []
        for s in range(segments):
            ang = (s / segments) * math.pi * 2.0
            offset = (binorm * math.cos(ang) + norm * math.sin(ang)) * rad
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for r_i in range(len(rings) - 1):
        r0 = rings[r_i]
        r1 = rings[r_i + 1]
        for s in range(segments):
            s_next = (s + 1) % segments
            bm.faces.new((r0[s], r0[s_next], r1[s_next], r1[s]))

    # End caps
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            v = l.vert.co
            l[uv_layer].uv = (0.5 + v.x * 2.0, (v.z - pts[0][2]) / max(0.05, (pts[-1][2] - pts[0][2])))

    return create_mesh_obj(name, bm, col, mat, ink_mat, outline_w, smooth=True)


def make_extruded_cloth_strip(
    name: str,
    front_poly: list[tuple[float, float, float]],
    depth: float,
    col,
    mat,
    ink_mat,
    outline_w: float = 0.013,
    subdiv_z: int = 10,
    uv_bounds: tuple[float, float, float, float] | None = None,
) -> bpy.types.Object:
    """
    Creates a deformable, beveled 2.5D cloth sheet from a 2D silhouette outline (XZ)
    subdivided cleanly for armature/cloth bending so tattered cloth ripples smoothly!
    """
    bm = bmesh.new()
    verts = [bm.verts.new(p) for p in front_poly]
    face = bm.faces.new(verts)

    # Subdivide vertically by slicing with horizontal planes so knees/hips/cloth bones deform cleanly
    xs = [p[0] for p in front_poly]
    zs = [p[2] for p in front_poly]
    min_x, max_x = min(xs), max(xs)
    min_z, max_z = min(zs), max(zs)

    if subdiv_z > 1 and (max_z - min_z) > 0.05:
        for i in range(1, subdiv_z):
            z_cut = min_z + (max_z - min_z) * (i / subdiv_z)
            geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
            bmesh.ops.bisect_plane(
                bm,
                geom=geom,
                plane_co=(0.0, 0.0, z_cut),
                plane_no=(0.0, 0.0, 1.0),
                clear_inner=False,
                clear_outer=False,
            )

    # Triangulate quads/n-gons cleanly before solidify extrusion
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method="BEAUTY", ngon_method="BEAUTY")

    # Extrude slightly in +Y for crisp 2.5D volume & proper Solidify ink outline
    geom_all = list(bm.verts) + list(bm.edges) + list(bm.faces)
    res = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    extr_verts = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    for v in extr_verts:
        v.co.y += depth

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))

    # Project clean planar UV along -Y
    uv_layer = bm.loops.layers.uv.new("UVMap")
    ux0, ux1, uz0, uz1 = uv_bounds if uv_bounds else (min_x, max_x, min_z, max_z)
    dx = max(0.001, ux1 - ux0)
    dz = max(0.001, uz1 - uz0)
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            l[uv_layer].uv = ((co.x - ux0) / dx, (co.z - uz0) / dz)

    obj = create_mesh_obj(name, bm, col, mat, ink_mat, outline_w, smooth=False)
    return obj


def make_flame_ribbon(
    name: str,
    width: float,
    height: float,
    depth: float,
    wave: float,
    origin: tuple[float, float, float],
    col,
    mat,
    ink_mat=None,
    outline_w: float = 0.009,
    segs_z: int = 12,
) -> bpy.types.Object:
    """Sculpted stylized jagged flame tongue ribbon rising from origin (0,0,0 locally -> world origin)."""
    bm = bmesh.new()
    rings = []
    for i in range(segs_z + 1):
        t = i / segs_z
        # Organic S-curved teardrop flame tapering at BOTH base and tip (zero flat rectangular root!)
        env = math.sin(t * math.pi) ** 0.72
        half_w = max(0.003, width * 0.52 * env * (1.0 - 0.35 * t))
        cx = math.sin(t * math.pi * 2.0) * wave * t
        cz = t * height
        v_l = bm.verts.new((cx - half_w, -depth * 0.3, cz))
        v_m = bm.verts.new((cx, -depth * 0.8, cz))
        v_r = bm.verts.new((cx + half_w, -depth * 0.3, cz))
        v_b = bm.verts.new((cx, depth * 0.5, cz))
        rings.append((v_l, v_m, v_r, v_b))

    for i in range(segs_z):
        a = rings[i]
        b = rings[i + 1]
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((a[k], a[kn], b[kn], b[k]))

    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            l[uv_layer].uv = (0.5 + l.vert.co.x / max(0.01, width), l.vert.co.z / max(0.01, height))

    obj = create_mesh_obj(name, bm, col, mat, ink_mat, outline_w, smooth=True)
    obj.location = origin
    return obj


# ---------------------------------------------------------------------------
# CHARACTER PART BUILDERS (EXACT MATCH TO charactersdesign/ashen_keeper.jpg)
# ---------------------------------------------------------------------------

def build_skull_and_face(col, mats) -> dict:
    """Builds the smooth carved ivory skull mask + eyes + calm/rage/final mouth + GP cracks & sigil."""
    parts = {}

    # 1. Sculpted Ivory Skull Mask (centered at Z = 1.98, R ≈ 0.195m)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=24, radius=0.195)
    for v in bm.verts:
        # Subtle tall dark-fantasy cranium & clean jaw taper matching ashen_keeper.jpg
        v.co.z *= 1.07
        v.co.y *= 0.90
        if v.co.z < 0:
            taper = 1.0 - 0.12 * min(1.0, abs(v.co.z) / 0.21)
            v.co.x *= taper
            v.co.y *= taper
        v.co.z += 1.98

    uv_layer = bm.loops.layers.uv.new("UVMap")
    back_mask_col = bm.loops.layers.color.new("BackMask")
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            u = 0.5 + (co.x / 0.39)
            v_uv = 0.5 + ((co.z - 1.98) / 0.42)
            l[uv_layer].uv = (max(0.01, min(0.99, u)), max(0.01, min(0.99, v_uv)))
            # Smooth back-of-cranium mask locked to mesh vertices (0 = ivory mask, 1 = dark charcoal back)
            back_val = max(0.0, min(1.0, (co.y + 0.01) / 0.06))
            l[back_mask_col] = (back_val, back_val, back_val, 1.0)

    parts["skull"] = create_mesh_obj("AK_SkullMask", bm, col, mats["skull"], mats["ink"], outline_w=0.015, smooth=True)

    # 2. Fierce Angled Dark Eye Sockets + Glowing Red-Orange Cores (Left & Right)
    for side_lbl, sx in [("L", 0.068), ("R", -0.068)]:
        bm_s = bmesh.new()
        bmesh.ops.create_uvsphere(bm_s, u_segments=16, v_segments=12, radius=1.0)
        for v in bm_s.verts:
            v.co.x *= 0.056
            v.co.y *= 0.022
            v.co.z *= 0.028
        obj_s = create_mesh_obj(f"AK_EyeSocket_{side_lbl}", bm_s, col, mats["ink_solid"], None, 0, smooth=True)
        obj_s.location = (sx, -0.155, 1.955)
        obj_s.rotation_euler = (0.0, 0.28 if sx < 0 else -0.28, -0.26 if sx < 0 else 0.26)
        parts[f"eye_socket_{side_lbl}"] = obj_s

        bm_e = bmesh.new()
        bmesh.ops.create_uvsphere(bm_e, u_segments=16, v_segments=12, radius=1.0)
        for v in bm_e.verts:
            v.co.x *= 0.036
            v.co.y *= 0.018
            v.co.z *= 0.016
        obj_e = create_mesh_obj(f"AK_EyeGlow_{side_lbl}", bm_e, col, mats["eye_glow"], None, 0, smooth=True)
        obj_e.location = (sx, -0.168, 1.955)
        obj_e.rotation_euler = (0.0, 0.28 if sx < 0 else -0.28, -0.26 if sx < 0 else 0.26)
        parts[f"eye_glow_{side_lbl}"] = obj_e

    # 3. Glowing Forehead Flame Teardrop Sigil Relief + Stem (just in front of skull brow!)
    bm_sig = bmesh.new()
    outer_pts = []
    inner_pts = []
    for i in range(24):
        t = i / 24.0
        ang = t * math.pi * 2.0
        rx = math.sin(ang) * 0.028 * (0.22 + 0.78 * math.sin(t * math.pi))
        rz = -math.cos(ang) * 0.050 + 2.082
        outer_pts.append(bm_sig.verts.new((rx, -0.175, rz)))
        inner_pts.append(bm_sig.verts.new((rx * 0.48, -0.177, 2.082 + (rz - 2.082) * 0.48)))
    for i in range(24):
        inext = (i + 1) % 24
        bm_sig.faces.new((outer_pts[i], outer_pts[inext], inner_pts[inext], inner_pts[i]))
    # Central vertical stem
    s0 = bm_sig.verts.new((-0.005, -0.177, 2.008))
    s1 = bm_sig.verts.new((0.005, -0.177, 2.008))
    s2 = bm_sig.verts.new((0.005, -0.177, 2.152))
    s3 = bm_sig.verts.new((-0.005, -0.177, 2.152))
    bm_sig.faces.new((s0, s1, s2, s3))
    bmesh.ops.recalc_face_normals(bm_sig, faces=list(bm_sig.faces))
    parts["sigil"] = create_mesh_obj("AK_ForeheadSigil", bm_sig, col, mats["sigil_glow"], None, 0, smooth=False)

    # 4. Stern Mouth Curve (Calm/Rage) + Jagged Final Flame Maw (toggled per state!)
    bm_m = bmesh.new()
    m_pts = [(-0.042, -0.162, 1.852), (-0.015, -0.170, 1.862), (0.015, -0.170, 1.862), (0.042, -0.162, 1.852)]
    for i in range(len(m_pts) - 1):
        p0, p1 = Vector(m_pts[i]), Vector(m_pts[i + 1])
        v0 = bm_m.verts.new((p0.x, p0.y, p0.z - 0.006))
        v1 = bm_m.verts.new((p1.x, p1.y, p1.z - 0.006))
        v2 = bm_m.verts.new((p1.x, p1.y, p1.z + 0.006))
        v3 = bm_m.verts.new((p0.x, p0.y, p0.z + 0.006))
        bm_m.faces.new((v0, v1, v2, v3))
    parts["mouth_calm"] = create_mesh_obj("AK_MouthCalm", bm_m, col, mats["ink_solid"], None, 0, smooth=False)

    bm_ff = bmesh.new()
    maw_pts = [
        (-0.068, -0.160, 1.865),
        (-0.035, -0.170, 1.842),
        (0.0, -0.172, 1.864),
        (0.035, -0.170, 1.842),
        (0.068, -0.160, 1.865),
        (0.042, -0.165, 1.824),
        (0.0, -0.168, 1.836),
        (-0.042, -0.165, 1.824),
    ]
    bm_ff.faces.new([bm_ff.verts.new(p) for p in maw_pts])
    parts["mouth_final"] = create_mesh_obj("AK_MouthFinalFlame", bm_ff, col, mats["eye_glow"], mats["ink"], 0.007, smooth=False)
    parts["mouth_final"].scale = (0.001, 0.001, 0.001)

    return parts


def build_broken_halo_and_bells(col, mats) -> dict:
    """
    Reconstructs the exact broken temple-wheel halo (`Broken Halo` & `Temple Bell` details):
    - Fractured outer bronze ring (broken gap at bottom-left + weathered notches)
    - Intact inner concentric bronze ring
    - Horizontal crossbar piercing left/right with pointed spear tips
    - 7 individual radial spokes & forged spear-spikes
    - 4 separate hanging bronze temple bells (2 outer, 2 inner) with clappers
    """
    parts = {}
    hc_z = 2.10
    hc_y = 0.21

    # 1. Fractured Outer Wheel Arc Segments + Inner Wheel Crescent + Horizontal Crossbar + Spear Spikes
    bm = bmesh.new()

    def add_arc_tube(r_maj: float, r_min: float, a0: float, a1: float, steps: int = 36):
        rings = []
        for i in range(steps + 1):
            ang = a0 + (a1 - a0) * (i / steps)
            cx = math.cos(ang) * r_maj
            cz = hc_z + math.sin(ang) * r_maj
            rad_dir = Vector((math.cos(ang), 0.0, math.sin(ang)))
            y_dir = Vector((0.0, 1.0, 0.0))
            ring = []
            for s in range(10):
                sa = (s / 10.0) * math.pi * 2.0
                pos = Vector((cx, hc_y, cz)) + (rad_dir * math.cos(sa) + y_dir * math.sin(sa)) * r_min
                ring.append(bm.verts.new(pos))
            rings.append(ring)
        for i in range(steps):
            for s in range(10):
                sn = (s + 1) % 10
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    # Broken outer wheel: 3 fractured segments matching ashen_keeper.jpg!
    add_arc_tube(0.56, 0.036, math.radians(-16), math.radians(148), 34)
    add_arc_tube(0.56, 0.036, math.radians(157), math.radians(212), 14)
    add_arc_tube(0.56, 0.036, math.radians(255), math.radians(338), 18)

    # Thin inner concentric wheel arc behind crown (matching Front/Combat Pose!)
    add_arc_tube(0.31, 0.016, math.radians(-18), math.radians(198), 28)

    # Helper to add tapered square/octagonal spoke or spear spike in XZ plane
    def add_bar(p0: Vector, p1: Vector, w0: float, w1: float, d0: float, d1: float):
        d = (p1 - p0).normalized()
        perp = Vector((-d.z, 0.0, d.x))
        y_vec = Vector((0.0, 1.0, 0.0))
        r0 = [
            bm.verts.new(p0 + perp * w0),
            bm.verts.new(p0 + y_vec * d0),
            bm.verts.new(p0 - perp * w0),
            bm.verts.new(p0 - y_vec * d0),
        ]
        r1 = [
            bm.verts.new(p1 + perp * w1),
            bm.verts.new(p1 + y_vec * d1),
            bm.verts.new(p1 - perp * w1),
            bm.verts.new(p1 - y_vec * d1),
        ]
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
        bm.faces.new(list(reversed(r0)))
        bm.faces.new(r1)

    # Horizontal crossbar with tapered spear ends
    add_bar(Vector((-0.84, hc_y, hc_z)), Vector((-0.68, hc_y, hc_z)), 0.004, 0.026, 0.004, 0.020)
    add_bar(Vector((-0.68, hc_y, hc_z)), Vector((0.68, hc_y, hc_z)), 0.026, 0.026, 0.020, 0.020)
    add_bar(Vector((0.68, hc_y, hc_z)), Vector((0.84, hc_y, hc_z)), 0.026, 0.004, 0.020, 0.004)

    # Radial spokes + forged outer spear-spikes (12:00 tall crown + diagonals + lower stubs)
    spike_specs = [
        (90.0, 0.28, 0.90, 0.036, 0.003),   # Tall top center spear!
        (132.0, 0.28, 0.82, 0.032, 0.003),  # Upper-left spear
        (48.0, 0.28, 0.82, 0.032, 0.003),   # Upper-right spear
        (160.0, 0.52, 0.76, 0.026, 0.003),  # Mid-upper-left spike
        (20.0, 0.52, 0.76, 0.026, 0.003),   # Mid-upper-right spike
        (220.0, 0.28, 0.65, 0.024, 0.003),  # Lower-left fractured spoke
        (320.0, 0.28, 0.68, 0.024, 0.003),  # Lower-right spoke
    ]
    for deg, r_start, r_end, bw, tw in spike_specs:
        ang = math.radians(deg)
        dir_v = Vector((math.cos(ang), 0.0, math.sin(ang)))
        p_in = Vector((0.0, hc_y, hc_z)) + dir_v * r_start
        p_rim = Vector((0.0, hc_y, hc_z)) + dir_v * 0.56
        p_tip = Vector((0.0, hc_y, hc_z)) + dir_v * r_end
        if r_start < 0.50:
            add_bar(p_in, p_rim, bw * 0.58, bw * 0.66, 0.016, 0.016)
        # Collar flange at outer rim
        add_bar(p_rim - dir_v * 0.02, p_rim + dir_v * 0.04, bw * 1.25, bw * 1.15, 0.024, 0.024)
        add_bar(p_rim + dir_v * 0.04, p_tip, bw, tw, 0.020, 0.003)

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            l[uv_layer].uv = (0.5 + co.x * 0.55, 0.5 + (co.z - hc_z) * 0.55)

    parts["halo"] = create_mesh_obj("AK_BrokenHalo", bm, col, mats["bronze"], mats["ink"], outline_w=0.014, smooth=False)

    # 2. Four Individual Hanging Temple Bells (cleanly inside/outside rim without overlapping spokes!)
    bell_specs = [
        ("Bell_Outer_L", -0.74, 0.25, 0.062, 0.125),
        ("Bell_Inner_L", -0.43, 0.16, 0.046, 0.095),
        ("Bell_Inner_R", 0.43, 0.16, 0.046, 0.095),
        ("Bell_Outer_R", 0.74, 0.25, 0.062, 0.125),
    ]
    for bname, bx, chain_len, rad, bh in bell_specs:
        bm_b = bmesh.new()
        top_z = hc_z - 0.02
        # Hanging rod/chain
        r0 = [bm_b.verts.new((bx + math.cos(a) * 0.008, hc_y + math.sin(a) * 0.008, top_z)) for a in [0, 1.57, 3.14, 4.71]]
        r1 = [bm_b.verts.new((bx + math.cos(a) * 0.008, hc_y + math.sin(a) * 0.008, top_z - chain_len)) for a in [0, 1.57, 3.14, 4.71]]
        for k in range(4):
            kn = (k + 1) % 4
            bm_b.faces.new((r0[k], r0[kn], r1[kn], r1[k]))

        # Sculpted flared bronze temple bell dome
        bz0 = top_z - chain_len
        profile = [
            (0.0, 0.018),
            (0.18, rad * 0.56),
            (0.55, rad * 0.72),
            (0.84, rad * 0.88),
            (1.0, rad * 1.05),
            (1.04, rad * 0.82),
        ]
        rings = []
        for t_h, rr in profile:
            z_cur = bz0 - t_h * bh
            ring = [
                bm_b.verts.new((bx + math.cos(s / 14 * math.pi * 2) * rr, hc_y + math.sin(s / 14 * math.pi * 2) * rr, z_cur))
                for s in range(14)
            ]
            rings.append(ring)
        for ri in range(len(rings) - 1):
            for s in range(14):
                sn = (s + 1) % 14
                bm_b.faces.new((rings[ri][s], rings[ri][sn], rings[ri + 1][sn], rings[ri + 1][s]))
        bm_b.faces.new(list(reversed(rings[0])))
        bm_b.faces.new(rings[-1])

        # Bell clapper bead underneath
        res_cl = bmesh.ops.create_uvsphere(bm_b, u_segments=10, v_segments=8, radius=rad * 0.25)
        for v in res_cl["verts"]:
            v.co += Vector((bx, hc_y, bz0 - bh * 1.08))

        bmesh.ops.recalc_face_normals(bm_b, faces=list(bm_b.faces))
        uv_l = bm_b.loops.layers.uv.new("UVMap")
        for f in bm_b.faces:
            for l in f.loops:
                l[uv_l].uv = (0.5 + (l.vert.co.x - bx) * 4.0, 0.5 + (l.vert.co.z - bz0) * 4.0)

        parts[bname] = create_mesh_obj(f"AK_{bname}", bm_b, col, mats["bronze"], mats["ink"], outline_w=0.011, smooth=True)

    return parts


def build_limbs_and_claws(col, mats) -> dict:
    """
    Builds slender black stickman neck, legs, feet, arms, and long crimson-glowing clawed hands.
    """
    parts = {}

    # Neck (set slightly behind skull base so chin edge stays clean)
    parts["neck"] = make_tapered_limb_mesh(
        "AK_Neck",
        [(0.0, 0.025, 1.56), (0.0, 0.025, 1.79)],
        [0.028, 0.024],
        12,
        col,
        mats["limb"],
        mats["ink"],
        0.009,
    )

    # Legs (Left/Right symmetrical A-stance matching Front pose; knees & ankles deform cleanly!)
    for side_lbl, sx_hip, sx_knee, sx_foot in [
        ("L", 0.08, 0.13, 0.20),
        ("R", -0.08, -0.13, -0.20),
    ]:
        pts = [
            (sx_hip, 0.0, 1.08),
            ((sx_hip + sx_knee) * 0.5, 0.0, 0.80),
            (sx_knee, 0.0, 0.54),
            ((sx_knee + sx_foot) * 0.5, 0.0, 0.28),
            (sx_foot, 0.0, 0.03),
        ]
        radii = [0.036, 0.031, 0.028, 0.025, 0.022]
        parts[f"leg_{side_lbl}"] = make_tapered_limb_mesh(
            f"AK_Leg_{side_lbl}", pts, radii, 12, col, mats["limb"], mats["ink"], 0.011
        )

        # Pointed Stickman Foot
        dir_x = 1.0 if sx_foot >= 0 else -1.0
        foot_poly = [
            (sx_foot - 0.032 * dir_x, -0.024, 0.002),
            (sx_foot + 0.115 * dir_x, -0.024, 0.002),
            (sx_foot + 0.125 * dir_x, -0.024, 0.028),
            (sx_foot + 0.025 * dir_x, -0.024, 0.056),
            (sx_foot - 0.032 * dir_x, -0.024, 0.044),
        ]
        parts[f"foot_{side_lbl}"] = make_extruded_cloth_strip(
            f"AK_Foot_{side_lbl}", foot_poly, 0.048, col, mats["limb"], mats["ink"], 0.010, subdiv_z=1
        )

    # Casting Arm (Viewer Left `-X` in Front pose, sweeping long stick arm to Wrist at (-0.42, -0.03, 1.00))
    cast_pts = [
        (-0.13, -0.01, 1.56),
        (-0.22, -0.015, 1.42),
        (-0.30, -0.02, 1.28),
        (-0.36, -0.025, 1.14),
        (-0.42, -0.03, 1.00),
    ]
    parts["arm_cast"] = make_tapered_limb_mesh(
        "AK_Arm_Cast", cast_pts, [0.030, 0.027, 0.025, 0.023, 0.021], 12, col, mats["limb"], mats["ink"], 0.010
    )

    # Long Crimson-Glowing 4-Talon Clawed Hand (`Clawed Hand` detail box!)
    bm_claw = bmesh.new()
    palm_pts = [(-0.42, -0.03, 1.00), (-0.45, -0.035, 0.94), (-0.48, -0.04, 0.89)]
    # Add palm + 4 splayed curved crimson talons
    def add_finger_strip(pts_f, rads):
        rings = []
        for idx, (pt, rr) in enumerate(zip(pts_f, rads)):
            p = Vector(pt)
            tang = (Vector(pts_f[min(idx + 1, len(pts_f) - 1)]) - Vector(pts_f[max(idx - 1, 0)])).normalized()
            binorm = tang.cross(Vector((0, 1, 0))).normalized()
            norm = binorm.cross(tang).normalized()
            ring = [
                bm_claw.verts.new(p + (binorm * math.cos(a) + norm * math.sin(a)) * rr)
                for a in [0, 1.57, 3.14, 4.71, 5.5]
            ]
            rings.append(ring)
        for ri in range(len(rings) - 1):
            for k in range(5):
                kn = (k + 1) % 5
                bm_claw.faces.new((rings[ri][k], rings[ri][kn], rings[ri + 1][kn], rings[ri + 1][k]))
        bm_claw.faces.new(list(reversed(rings[0])))
        bm_claw.faces.new(rings[-1])

    add_finger_strip(palm_pts, [0.024, 0.030, 0.020])
    talon_specs = [
        [(-0.44, -0.03, 0.96), (-0.54, -0.035, 0.90), (-0.61, -0.04, 0.82)],   # Outer thumb/index
        [(-0.46, -0.035, 0.93), (-0.56, -0.04, 0.83), (-0.62, -0.045, 0.72)], # Long claw 1
        [(-0.47, -0.035, 0.91), (-0.52, -0.04, 0.79), (-0.54, -0.045, 0.67)], # Long claw 2
        [(-0.46, -0.035, 0.89), (-0.46, -0.04, 0.78), (-0.44, -0.045, 0.68)], # Inner claw 3
    ]
    for tp in talon_specs:
        add_finger_strip(tp, [0.014, 0.009, 0.002])

    bmesh.ops.recalc_face_normals(bm_claw, faces=list(bm_claw.faces))
    uv_c = bm_claw.loops.layers.uv.new("UVMap")
    for f in bm_claw.faces:
        for l in f.loops:
            # Map v=0 at wrist -> v=1 at fiery fingertips!
            dist = (Vector((-0.42, -0.03, 1.00)) - l.vert.co).length
            l[uv_c].uv = (0.5, min(1.0, dist / 0.34))
    parts["claw_cast"] = create_mesh_obj("AK_Claw_Cast", bm_claw, col, mats["claw"], mats["ink"], 0.008, smooth=True)

    # Lantern Arm (Viewer Right `+X` in Front pose: shoulder (0.13, -0.01, 1.56) -> elbow (0.28, -0.02, 1.24) -> hand (0.43, -0.04, 1.32))
    lantern_pts = [
        (0.13, -0.01, 1.56),
        (0.21, -0.015, 1.40),
        (0.28, -0.02, 1.24),
        (0.36, -0.03, 1.28),
        (0.43, -0.04, 1.32),
    ]
    parts["arm_lantern"] = make_tapered_limb_mesh(
        "AK_Arm_Lantern", lantern_pts, [0.030, 0.027, 0.025, 0.023, 0.021], 12, col, mats["limb"], mats["ink"], 0.010
    )

    # Hooked Crimson Claw Hand gripping the top of the lantern chain
    bm_lh = bmesh.new()
    res_lh = bmesh.ops.create_uvsphere(bm_lh, u_segments=10, v_segments=8, radius=0.026)
    for v in res_lh["verts"]:
        v.co += Vector((0.44, -0.04, 1.32))
    # Two curved gripping talons
    for z_off in [0.012, -0.012]:
        v0 = bm_lh.verts.new((0.44, -0.04, 1.32 + z_off))
        v1 = bm_lh.verts.new((0.50, -0.045, 1.30 + z_off))
        v2 = bm_lh.verts.new((0.49, -0.04, 1.25 + z_off))
        v3 = bm_lh.verts.new((0.45, -0.04, 1.28 + z_off))
        bm_lh.faces.new((v0, v1, v2, v3))
    uv_lh = bm_lh.loops.layers.uv.new("UVMap")
    for f in bm_lh.faces:
        for l in f.loops:
            l[uv_lh].uv = (0.5, 0.72)
    parts["claw_lantern"] = create_mesh_obj("AK_Claw_Lantern", bm_lh, col, mats["claw"], mats["ink"], 0.008, smooth=True)

    return parts


def build_robes_and_tabard(col, mats) -> dict:
    """
    Reconstructs the draped cowl, X-wrapped chest tunic, jagged side coat flaps,
    torn casting sleeve streamers, belt + circular bronze buckle, and crimson diamond-sigil tabard.
    """
    parts = {}

    # 1. Cinched Torso Tunic + X-Wrapped Chest Bands
    torso_poly = [
        (-0.145, -0.038, 1.56),
        (0.145, -0.038, 1.56),
        (0.105, -0.038, 1.06),
        (-0.105, -0.038, 1.06),
    ]
    parts["torso"] = make_extruded_cloth_strip(
        "AK_TorsoTunic", torso_poly, 0.076, col, mats["robe"], mats["ink"], 0.012, subdiv_z=6
    )

    # Raised Diagonal X-Wrap Cloth Bands across chest (lighter burnt-taupe for crisp contrast!)
    band1 = [(-0.135, -0.052, 1.54), (-0.075, -0.052, 1.54), (0.102, -0.052, 1.09), (0.052, -0.052, 1.09)]
    band2 = [(0.075, -0.055, 1.54), (0.135, -0.055, 1.54), (-0.052, -0.055, 1.09), (-0.102, -0.055, 1.09)]
    parts["xwrap_1"] = make_extruded_cloth_strip("AK_XWrap_1", band1, 0.02, col, mats["robe_light"], mats["ink"], 0.009, 5)
    parts["xwrap_2"] = make_extruded_cloth_strip("AK_XWrap_2", band2, 0.02, col, mats["robe_light"], mats["ink"], 0.009, 5)

    # 2. Folded Draped Shoulder Cowl Collar (covers shoulder seam organically)
    cowl_poly = [
        (-0.23, -0.068, 1.62),
        (-0.14, -0.068, 1.72),
        (0.0, -0.068, 1.68),
        (0.14, -0.068, 1.72),
        (0.23, -0.068, 1.62),
        (0.16, -0.068, 1.50),
        (0.0, -0.068, 1.44),
        (-0.16, -0.068, 1.50),
    ]
    parts["cowl"] = make_extruded_cloth_strip("AK_ShoulderCowl", cowl_poly, 0.136, col, mats["robe_light"], mats["ink"], 0.013, 5)

    # 3. Jagged Shredded Casting-Arm Sleeve Streamers (draping along left `-X` arm) + Right Shoulder Tatter
    sleeve_poly = [
        (-0.12, -0.048, 1.58),
        (-0.26, -0.048, 1.52),
        (-0.40, -0.048, 1.24),
        (-0.43, -0.048, 1.06),
        (-0.36, -0.048, 1.18),
        (-0.32, -0.048, 1.02),
        (-0.26, -0.048, 1.22),
        (-0.20, -0.048, 1.08),
        (-0.14, -0.048, 1.38),
    ]
    parts["sleeve"] = make_extruded_cloth_strip(
        "AK_TornSleeve", sleeve_poly, 0.068, col, mats["robe"], mats["ink"], 0.012, subdiv_z=8
    )

    sh_r_poly = [
        (0.12, -0.042, 1.58),
        (0.24, -0.042, 1.48),
        (0.22, -0.042, 1.36),
        (0.17, -0.042, 1.42),
        (0.13, -0.042, 1.34),
    ]
    parts["shoulder_tatter_R"] = make_extruded_cloth_strip(
        "AK_ShoulderTatter_R", sh_r_poly, 0.055, col, mats["robe"], mats["ink"], 0.010, subdiv_z=4
    )

    # 4. Left & Right Jagged Tattered Coat Flaps + Back Skirt
    skirt_l = [
        (-0.08, -0.030, 1.07),
        (-0.26, -0.030, 0.72),
        (-0.38, -0.030, 0.44),
        (-0.22, -0.030, 0.56),
        (-0.16, -0.030, 0.34),
        (-0.05, -0.030, 0.62),
    ]
    skirt_r = [
        (0.08, -0.030, 1.07),
        (0.05, -0.030, 0.62),
        (0.16, -0.030, 0.34),
        (0.22, -0.030, 0.56),
        (0.38, -0.030, 0.44),
        (0.26, -0.030, 0.72),
    ]
    skirt_back = [
        (-0.14, 0.048, 1.12),
        (0.14, 0.048, 1.12),
        (0.28, 0.048, 0.46),
        (0.14, 0.048, 0.60),
        (0.02, 0.048, 0.32),
        (-0.12, 0.048, 0.58),
        (-0.26, 0.048, 0.42),
    ]
    parts["skirt_L"] = make_extruded_cloth_strip("AK_Skirt_L", skirt_l, 0.055, col, mats["robe"], mats["ink"], 0.012, 9)
    parts["skirt_R"] = make_extruded_cloth_strip("AK_Skirt_R", skirt_r, 0.055, col, mats["robe"], mats["ink"], 0.012, 9)
    parts["skirt_back"] = make_extruded_cloth_strip("AK_Skirt_Back", skirt_back, 0.05, col, mats["robe"], mats["ink"], 0.012, 9)

    # 5. Waist Belt + Circular Bronze Ring Buckle (hollow torus ring over dark inset!)
    belt_poly = [(-0.115, -0.058, 1.08), (0.115, -0.058, 1.08), (0.115, -0.058, 1.01), (-0.115, -0.058, 1.01)]
    parts["belt"] = make_extruded_cloth_strip("AK_Belt", belt_poly, 0.115, col, mats["ink_solid"], mats["ink"], 0.008, 2)

    bm_bk = bmesh.new()
    # Sculpted torus buckle ring
    for i in range(20):
        a = (i / 20.0) * 6.283185
        cx, cz = math.cos(a) * 0.044, 1.045 + math.sin(a) * 0.044
        r_dir = Vector((math.cos(a), 0.0, math.sin(a)))
        y_dir = Vector((0.0, 1.0, 0.0))
        for s in range(8):
            sa = (s / 8.0) * 6.283185
            bm_bk.verts.new(Vector((cx, -0.072, cz)) + (r_dir * math.cos(sa) + y_dir * math.sin(sa)) * 0.013)
    bm_bk.verts.ensure_lookup_table()
    for i in range(20):
        inext = (i + 1) % 20
        for s in range(8):
            sn = (s + 1) % 8
            v0 = bm_bk.verts[i * 8 + s]
            v1 = bm_bk.verts[i * 8 + sn]
            v2 = bm_bk.verts[inext * 8 + sn]
            v3 = bm_bk.verts[inext * 8 + s]
            bm_bk.faces.new((v0, v1, v2, v3))
    bmesh.ops.recalc_face_normals(bm_bk, faces=list(bm_bk.faces))
    uv_bk = bm_bk.loops.layers.uv.new("UVMap")
    for f in bm_bk.faces:
        for l in f.loops:
            l[uv_bk].uv = (0.5 + l.vert.co.x * 5.0, 0.5 + (l.vert.co.z - 1.045) * 5.0)
    parts["buckle"] = create_mesh_obj("AK_BeltBuckle", bm_bk, col, mats["bronze"], mats["ink"], 0.008, smooth=True)

    # 6. Red-Orange Central Cloth Tabard with Glowing Diamond Sigil (`Torn Cloth & Sigil`!)
    tab_poly = [
        (-0.088, -0.072, 1.03),
        (0.088, -0.072, 1.03),
        (0.115, -0.072, 0.62),
        (0.042, -0.072, 0.50),
        (0.002, -0.072, 0.36),
        (-0.048, -0.072, 0.52),
        (-0.110, -0.072, 0.64),
    ]
    parts["tabard"] = make_extruded_cloth_strip(
        "AK_CrimsonTabard",
        tab_poly,
        0.028,
        col,
        mats["tabard"],
        mats["ink"],
        0.012,
        subdiv_z=10,
        uv_bounds=(-0.115, 0.115, 0.36, 1.03),
    )

    return parts


def build_lantern_and_chain(col, mats) -> dict:
    """
    Reconstructs the 4-link bronze chain + ornate hexagonal bronze cage lantern
    with glowing fire glass, internal flickering hearth flame, and external flames/sparks!
    """
    parts = {}
    hx, hy, hz = 0.48, -0.04, 1.29  # Hangs from lantern hand

    # 1. 4 Interlocking Chain Links (each a separate mesh so Chain_1..4 swing organically!)
    for idx in range(4):
        bm = bmesh.new()
        cz = hz - 0.035 - idx * 0.062
        rot_y = 0.0 if idx % 2 == 0 else math.pi * 0.42
        steps = 16
        rings = []
        for i in range(steps):
            a = (i / steps) * math.pi * 2.0
            lx = math.cos(a) * 0.022
            lz = math.sin(a) * 0.038
            # Rotate around Z for alternating link visibility
            rx = lx * math.cos(rot_y)
            ry = lx * math.sin(rot_y)
            tang = Vector((-math.sin(a) * math.cos(rot_y), -math.sin(a) * math.sin(rot_y), math.cos(a))).normalized()
            norm = Vector((math.cos(a) * math.cos(rot_y), math.cos(a) * math.sin(rot_y), math.sin(a))).normalized()
            binorm = tang.cross(norm).normalized()
            ring = [
                bm.verts.new(Vector((hx + rx, hy + ry, cz + lz)) + (norm * math.cos(s / 8 * 6.283) + binorm * math.sin(s / 8 * 6.283)) * 0.009)
                for s in range(8)
            ]
            rings.append(ring)
        for i in range(steps):
            inext = (i + 1) % steps
            for s in range(8):
                sn = (s + 1) % 8
                bm.faces.new((rings[i][s], rings[i][sn], rings[inext][sn], rings[inext][s]))
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        uv_l = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for l in f.loops:
                l[uv_l].uv = (0.5, 0.5)
        parts[f"chain_{idx}"] = create_mesh_obj(
            f"AK_LanternChain_{idx}", bm, col, mats["bronze"], mats["ink"], 0.008, smooth=True
        )

    # 2. Ornate Hexagonal Bronze Cage Lantern (top at Z = 1.02 -> bottom finial at Z = 0.58)
    lt_z = 1.02
    bm_cage = bmesh.new()

    def add_lathe_ring(z_val: float, radius: float, segs: int = 6):
        return [
            bm_cage.verts.new((hx + math.cos(i / segs * 6.283 + 0.52) * radius, hy + math.sin(i / segs * 6.283 + 0.52) * radius, z_val))
            for i in range(segs)
        ]

    # Top dome cap + flared eaves + lower tray + pointed finial
    cap_rings = [
        add_lathe_ring(lt_z + 0.02, 0.015),
        add_lathe_ring(lt_z - 0.02, 0.085),
        add_lathe_ring(lt_z - 0.07, 0.145),
        add_lathe_ring(lt_z - 0.095, 0.115),
    ]
    for ri in range(len(cap_rings) - 1):
        for s in range(6):
            sn = (s + 1) % 6
            bm_cage.faces.new((cap_rings[ri][s], cap_rings[ri][sn], cap_rings[ri + 1][sn], cap_rings[ri + 1][s]))
    bm_cage.faces.new(list(reversed(cap_rings[0])))
    bm_cage.faces.new(cap_rings[-1])

    # Lower tray & finial
    bot_rings = [
        add_lathe_ring(lt_z - 0.34, 0.110),
        add_lathe_ring(lt_z - 0.365, 0.140),
        add_lathe_ring(lt_z - 0.40, 0.075),
        add_lathe_ring(lt_z - 0.46, 0.004),
    ]
    for ri in range(len(bot_rings) - 1):
        for s in range(6):
            sn = (s + 1) % 6
            bm_cage.faces.new((bot_rings[ri][s], bot_rings[ri][sn], bot_rings[ri + 1][sn], bot_rings[ri + 1][s]))
    bm_cage.faces.new(list(reversed(bot_rings[0])))
    bm_cage.faces.new(bot_rings[-1])

    # 6 Vertical bronze cage corner bars
    for s in range(6):
        ang = s / 6.0 * 6.283 + 0.52
        bx = hx + math.cos(ang) * 0.105
        by = hy + math.sin(ang) * 0.105
        res_bar = bmesh.ops.create_cube(bm_cage, size=1.0)
        for v in res_bar["verts"]:
            v.co = Vector((bx + v.co.x * 0.018, by + v.co.y * 0.018, (lt_z - 0.215) + v.co.z * 0.265))

    bmesh.ops.recalc_face_normals(bm_cage, faces=list(bm_cage.faces))
    uv_cage = bm_cage.loops.layers.uv.new("UVMap")
    for f in bm_cage.faces:
        for l in f.loops:
            l[uv_cage].uv = (0.5 + (l.vert.co.x - hx) * 3.0, 0.5 + (l.vert.co.z - lt_z) * 2.0)
    parts["lantern_cage"] = create_mesh_obj("AK_LanternCage", bm_cage, col, mats["bronze"], mats["ink"], 0.011, smooth=False)

    # Glowing Amber Glass Flame Chamber inside cage
    bm_glass = bmesh.new()
    g_top = [bm_glass.verts.new((hx + math.cos(i / 6 * 6.283 + 0.52) * 0.095, hy + math.sin(i / 6 * 6.283 + 0.52) * 0.095, lt_z - 0.092)) for i in range(6)]
    g_bot = [bm_glass.verts.new((hx + math.cos(i / 6 * 6.283 + 0.52) * 0.088, hy + math.sin(i / 6 * 6.283 + 0.52) * 0.088, lt_z - 0.342)) for i in range(6)]
    for s in range(6):
        sn = (s + 1) % 6
        bm_glass.faces.new((g_top[s], g_top[sn], g_bot[sn], g_bot[s]))
    uv_gl = bm_glass.loops.layers.uv.new("UVMap")
    for f in bm_glass.faces:
        for l in f.loops:
            l[uv_gl].uv = (0.5 + (l.vert.co.x - hx) / 0.19, (l.vert.co.z - (lt_z - 0.342)) / 0.25)
    parts["lantern_glass"] = create_mesh_obj("AK_LanternGlass", bm_glass, col, mats["lantern_glass"], None, 0, smooth=False)

    # Intense Internal Flame Tongue + External Licking Flames & Rising Sparks around Lantern!
    parts["lantern_flame_in"] = make_flame_ribbon(
        "AK_LanternFlameCore", 0.09, 0.21, 0.02, 0.018, (hx, hy - 0.095, lt_z - 0.33), col, mats["flame_in"], None, 0.0, 8
    )
    parts["lantern_flame_ext_L"] = make_flame_ribbon(
        "AK_LanternFlameExt_L", 0.10, 0.24, 0.02, 0.025, (hx - 0.105, hy - 0.02, lt_z - 0.31), col, mats["flame_out"], mats["ink"], 0.007, 9
    )
    parts["lantern_flame_ext_R"] = make_flame_ribbon(
        "AK_LanternFlameExt_R", 0.10, 0.22, 0.02, -0.024, (hx + 0.105, hy - 0.02, lt_z - 0.30), col, mats["flame_out"], mats["ink"], 0.007, 9
    )

    # External Lantern Sparks (clustered floating embers)
    bm_sp = bmesh.new()
    spark_offsets = [(-0.13, -0.06, 0.14, 0.012), (0.14, -0.05, 0.10, 0.014), (-0.06, -0.08, 0.30, 0.010), (0.09, -0.06, 0.26, 0.011)]
    for ox, oy, oz, sr in spark_offsets:
        res_s = bmesh.ops.create_uvsphere(bm_sp, u_segments=8, v_segments=6, radius=sr)
        for v in res_s["verts"]:
            v.co += Vector((hx + ox, hy + oy, lt_z - 0.32 + oz))
    parts["lantern_sparks"] = create_mesh_obj("AK_LanternSparks", bm_sp, col, mats["eye_glow"], None, 0, smooth=True)

    return parts


def build_back_and_crown_flames(col, mats) -> dict:
    """
    Reconstructs stylized multi-tongue crown flames, blazing swept back/shoulder flames,
    and a spiked molten fireball casting orb matching charactersdesign/ashen_keeper.jpg!
    """
    parts = {}

    # Helper: merges multiple sculpted flame tongues into one multi-forked flame object
    def make_multi_flame(name: str, tongues: list[tuple[float, float, float, float, float, float]], origin: tuple[float, float, float], is_in: bool):
        bm = bmesh.new()
        for ox, oz, w, h, wv, tilt in tongues:
            segs = 11
            rings = []
            for i in range(segs + 1):
                t = i / segs
                env = math.sin(t * math.pi) ** 0.72
                half_w = max(0.003, w * 0.52 * env * (1.0 - 0.35 * t))
                cx = ox + math.sin(t * math.pi * 2.0) * wv * t + math.sin(tilt) * t * h
                cz = oz + math.cos(tilt) * t * h
                v_l = bm.verts.new((cx - half_w, -0.015, cz))
                v_m = bm.verts.new((cx, -0.032, cz))
                v_r = bm.verts.new((cx + half_w, -0.015, cz))
                v_b = bm.verts.new((cx, 0.022, cz))
                rings.append((v_l, v_m, v_r, v_b))
            for i in range(segs):
                a, b = rings[i], rings[i + 1]
                for k in range(4):
                    kn = (k + 1) % 4
                    bm.faces.new((a[k], a[kn], b[kn], b[k]))
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        uv_l = bm.loops.layers.uv.new("UVMap")
        max_h = max(t[1] + t[3] for t in tongues)
        for f in bm.faces:
            for l in f.loops:
                l[uv_l].uv = (0.5 + l.vert.co.x, max(0.0, min(1.0, l.vert.co.z / max(0.05, max_h))))
        obj = create_mesh_obj(
            name,
            bm,
            col,
            mats["flame_in"] if is_in else mats["flame_out"],
            None if is_in else mats["ink"],
            0.0 if is_in else 0.009,
            smooth=True,
        )
        obj.location = origin
        obj.scale = (0.001, 0.001, 0.001)
        return obj

    # Crown Flame (3 forked licking tongues matching Side / Combat Pose / Phase III!)
    parts["AK_Flame_Crown_Outer"] = make_multi_flame(
        "AK_Flame_Crown_Outer",
        [(0.0, 0.0, 0.20, 0.44, 0.055, -0.18), (-0.08, 0.02, 0.14, 0.31, -0.04, -0.45), (0.07, 0.03, 0.13, 0.28, 0.04, 0.15)],
        (0.04, 0.02, 2.08),
        False,
    )
    parts["AK_Flame_Crown_Inner"] = make_multi_flame(
        "AK_Flame_Crown_Inner",
        [(0.0, 0.02, 0.11, 0.30, 0.04, -0.18), (-0.06, 0.03, 0.07, 0.20, -0.025, -0.42)],
        (0.03, -0.01, 2.10),
        True,
    )

    # Swept Back & Shoulder Flame Wings (flaring outward cleanly behind shoulders & halo)
    parts["AK_Flame_Back_L_Out"] = make_multi_flame(
        "AK_Flame_Back_L_Out",
        [(0.0, 0.0, 0.34, 0.78, -0.09, -0.32), (-0.08, -0.05, 0.26, 0.60, -0.08, -0.68), (-0.04, 0.08, 0.24, 0.56, 0.05, -0.12)],
        (-0.28, 0.30, 1.56),
        False,
    )
    parts["AK_Flame_Back_L_In"] = make_multi_flame(
        "AK_Flame_Back_L_In",
        [(0.0, 0.12, 0.15, 0.42, -0.05, -0.32), (-0.06, 0.06, 0.10, 0.30, -0.04, -0.62)],
        (-0.28, 0.285, 1.58),
        True,
    )
    parts["AK_Flame_Back_R_Out"] = make_multi_flame(
        "AK_Flame_Back_R_Out",
        [(0.0, 0.0, 0.34, 0.76, 0.09, 0.32), (0.08, -0.05, 0.26, 0.58, 0.08, 0.68), (0.04, 0.08, 0.24, 0.54, -0.05, 0.12)],
        (0.28, 0.30, 1.56),
        False,
    )
    parts["AK_Flame_Back_R_In"] = make_multi_flame(
        "AK_Flame_Back_R_In",
        [(0.0, 0.12, 0.15, 0.40, 0.05, 0.32), (0.06, 0.06, 0.10, 0.28, 0.04, 0.62)],
        (0.28, 0.285, 1.58),
        True,
    )
    parts["AK_Flame_Halo_Top"] = make_multi_flame(
        "AK_Flame_Halo_Top",
        [(0.0, 0.0, 0.42, 0.92, 0.07, 0.0), (-0.12, 0.02, 0.28, 0.70, -0.06, -0.25), (0.12, 0.02, 0.28, 0.68, 0.06, 0.25)],
        (0.0, 0.34, 1.98),
        False,
    )

    # Spiked Fiery Fireball Casting Orb (blazing radial tendrils + bright core!)
    bm_orb = bmesh.new()
    bmesh.ops.create_uvsphere(bm_orb, u_segments=16, v_segments=12, radius=0.115)
    for idx in range(7):
        ang = (idx / 7.0) * math.pi * 2.0
        dir_v = Vector((math.cos(ang), 0.0, math.sin(ang)))
        perp = Vector((-math.sin(ang), 0.0, math.cos(ang)))
        v0 = bm_orb.verts.new(dir_v * 0.08 + perp * 0.045)
        v1 = bm_orb.verts.new(dir_v * 0.08 - perp * 0.045)
        v2 = bm_orb.verts.new(dir_v * 0.24 + perp * 0.006)
        v3 = bm_orb.verts.new(dir_v * 0.08 + Vector((0, -0.03, 0)))
        bm_orb.faces.new((v0, v1, v2))
        bm_orb.faces.new((v0, v2, v3))
        bm_orb.faces.new((v1, v3, v2))
    for v in bm_orb.verts:
        v.co += Vector((-0.54, -0.05, 0.82))
    bmesh.ops.recalc_face_normals(bm_orb, faces=list(bm_orb.faces))
    uv_o = bm_orb.loops.layers.uv.new("UVMap")
    for f in bm_orb.faces:
        for l in f.loops:
            dist = (l.vert.co - Vector((-0.54, -0.05, 0.82))).length
            l[uv_o].uv = (0.5, min(1.0, dist / 0.24))
    orb_obj = create_mesh_obj("AK_Flame_Cast_Orb", bm_orb, col, mats["flame_in"], mats["ink"], 0.007, smooth=True)
    orb_obj.scale = (0.001, 0.001, 0.001)
    parts["AK_Flame_Cast_Orb"] = orb_obj
    return parts


def build_grease_pencil_details(col) -> dict:
    """
    Creates genuine Blender 5.3 Grease Pencil ink linework layers attached to Skull, Robes & Cowl
    for hand-drawn hairline cracks, crisp fold creases, and stylized brow/mouth lines.
    """
    # Skull GP cracks + cloth fold ink layer
    gp_data = bpy.data.grease_pencils.new("AK_InkDetails_GP")
    gp_obj = bpy.data.objects.new("AK_InkDetails_GP", gp_data)
    link_to_collection(gp_obj, col)

    ink_gp_mat = bpy.data.materials.new("Mat_GP_Ink")
    bpy.data.materials.create_gpencil_data(ink_gp_mat)
    ink_gp_mat.grease_pencil.color = (0.035, 0.014, 0.012, 1.0)
    ink_gp_mat.grease_pencil.show_stroke = True
    ink_gp_mat.grease_pencil.show_fill = False
    gp_data.materials.append(ink_gp_mat)

    layer_cracks = gp_data.layers.new("SkullCracks")
    frame_cracks = layer_cracks.frames.new(1)
    drawing = frame_cracks.drawing

    crack_strokes = [
        # Crisp cowl rim crease and forehead hairline accent (avoids overlapping painted UV cracks)
        [(-0.072, -0.175, 2.135), (-0.056, -0.184, 2.085), (-0.076, -0.188, 2.055), (-0.065, -0.190, 2.030)],
        [(0.112, -0.154, 1.892), (0.088, -0.168, 1.872)],
    ]
    drawing.add_strokes([len(s) for s in crack_strokes])
    for s_idx, pts in enumerate(crack_strokes):
        st = drawing.strokes[s_idx]
        st.material_index = 0
        for p_idx, pt in enumerate(pts):
            st.points[p_idx].position = pt
            st.points[p_idx].radius = 0.0028
            st.points[p_idx].opacity = 0.85

    # Robe fold ink strokes (separate object weighted to Chest/Hips)
    gp_robe = bpy.data.grease_pencils.new("AK_RobeInk_GP")
    gp_robe_obj = bpy.data.objects.new("AK_RobeInk_GP", gp_robe)
    link_to_collection(gp_robe_obj, col)
    gp_robe.materials.append(ink_gp_mat)

    l_robe = gp_robe.layers.new("FoldLines")
    f_robe = l_robe.frames.new(1)
    d_robe = f_robe.drawing
    fold_strokes = [
        # Cowl crescent fold (placed cleanly in front of Solidify outline at Y=-0.092)
        [(-0.15, -0.092, 1.59), (0.0, -0.094, 1.52), (0.15, -0.092, 1.59)],
        # Skirt diagonal pleats
        [(-0.09, -0.058, 0.98), (-0.16, -0.058, 0.72), (-0.23, -0.058, 0.55)],
        [(0.09, -0.058, 0.98), (0.16, -0.058, 0.72), (0.23, -0.058, 0.55)],
    ]
    d_robe.add_strokes([len(s) for s in fold_strokes])
    for s_idx, pts in enumerate(fold_strokes):
        st = d_robe.strokes[s_idx]
        st.material_index = 0
        for p_idx, pt in enumerate(pts):
            st.points[p_idx].position = pt
            st.points[p_idx].radius = 0.0032
            st.points[p_idx].opacity = 0.75

    return {"gp_skull": gp_obj, "gp_robe": gp_robe_obj}


def setup_scene_and_camera(col) -> bpy.types.Object:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.film_transparent = True
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"

    # Dark atmospheric world background (used only if film_transparent is False)
    world = bpy.data.worlds.new("World_NineGates")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.03, 0.016, 0.018, 1.0)

    # Orthographic camera looking straight along +Y (zero perspective distortion, generous framing for top spear & flames!)
    cam_data = bpy.data.cameras.new("OrthoCam_2D")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 3.45
    cam_data.clip_start = 0.1
    cam_data.clip_end = 50.0
    cam_obj = bpy.data.objects.new("OrthoCam_2D", cam_data)
    link_to_collection(cam_obj, col)
    cam_obj.location = (0.0, -6.5, 1.46)
    cam_obj.rotation_euler = (math.pi * 0.5, 0.0, 0.0)
    scene.camera = cam_obj

    # Directional Cel Key Light (upper-left warm ember light) + Subtle Cool Fill
    key_data = bpy.data.lights.new("KeyLight_Cel", type="SUN")
    key_data.energy = 3.2
    key_data.color = (1.0, 0.94, 0.86)
    key_obj = bpy.data.objects.new("KeyLight_Cel", key_data)
    link_to_collection(key_obj, col)
    key_obj.rotation_euler = (math.radians(38), math.radians(-18), math.radians(28))

    fill_data = bpy.data.lights.new("FillLight_Rim", type="SUN")
    fill_data.energy = 0.75
    fill_data.color = (0.85, 0.65, 0.58)
    fill_obj = bpy.data.objects.new("FillLight_Rim", fill_data)
    link_to_collection(fill_obj, col)
    fill_obj.rotation_euler = (math.radians(65), math.radians(25), math.radians(-145))

    return cam_obj


def build_all() -> None:
    clear_scene()
    col_scene = get_or_create_collection("SceneSetup")
    col_body = get_or_create_collection("AshenKeeper_Body")
    col_robes = get_or_create_collection("AshenKeeper_Robes")
    col_halo = get_or_create_collection("AshenKeeper_HaloBells")
    col_lantern = get_or_create_collection("AshenKeeper_Lantern")
    col_fx = get_or_create_collection("AshenKeeper_FireFX")

    ink_mat = make_ink_outline_material()
    # Dark-back-of-skull blend so Pose_Back matches official Back view (dark hood/charcoal back of head!)
    skull_mat = make_cel_material(
        "Mat_IvorySkull",
        base_rgb=(0.98, 0.94, 0.89),
        shadow_rgb=(0.76, 0.67, 0.61),
        highlight_rgb=(1.0, 0.98, 0.95),
        tex_filename="skull_mask_albedo.png",
        rim_rgb=(1.0, 0.42, 0.16),
        rim_strength=0.12,
    )
    # Mix front ivory mask with dark umber back-cranium via vertex-locked BackMask attribute!
    snt = skull_mat.node_tree
    sn_out = snt.nodes.get("Material Output")
    prev_em = sn_out.inputs["Surface"].links[0].from_node
    attr_bm = snt.nodes.new("ShaderNodeAttribute")
    attr_bm.attribute_name = "BackMask"
    back_em = snt.nodes.new("ShaderNodeEmission")
    back_em.inputs["Color"].default_value = (0.055, 0.025, 0.024, 1.0)
    mix_sh = snt.nodes.new("ShaderNodeMixShader")
    snt.links.new(attr_bm.outputs["Fac"], mix_sh.inputs["Fac"])
    snt.links.new(prev_em.outputs["Emission"], mix_sh.inputs[1])
    snt.links.new(back_em.outputs["Emission"], mix_sh.inputs[2])
    snt.links.new(mix_sh.outputs["Shader"], sn_out.inputs["Surface"])

    mats = {
        "ink": ink_mat,
        "ink_solid": make_emission_material("Mat_SolidInk", (0.025, 0.010, 0.010, 1.0), 1.0),
        "skull": skull_mat,
        "limb": make_cel_material(
            "Mat_StickLimb",
            base_rgb=(0.024, 0.014, 0.016),
            shadow_rgb=(0.010, 0.006, 0.008),
            highlight_rgb=(0.068, 0.038, 0.036),
            rim_rgb=(0.85, 0.30, 0.14),
            rim_strength=0.14,
        ),
        "robe": make_cel_material(
            "Mat_RobeCloth",
            base_rgb=(0.84, 0.64, 0.56),
            shadow_rgb=(0.48, 0.30, 0.25),
            highlight_rgb=(0.96, 0.78, 0.68),
            tex_filename="robe_fabric_albedo.png",
            rim_rgb=(1.0, 0.42, 0.16),
            rim_strength=0.14,
        ),
        "robe_light": make_cel_material(
            "Mat_RobeLight",
            base_rgb=(1.0, 0.80, 0.70),
            shadow_rgb=(0.64, 0.42, 0.35),
            highlight_rgb=(1.0, 0.90, 0.80),
            tex_filename="robe_fabric_albedo.png",
            rim_rgb=(1.0, 0.46, 0.18),
            rim_strength=0.12,
        ),
        "tabard": make_cel_material(
            "Mat_CrimsonTabard",
            base_rgb=(0.92, 0.42, 0.32),
            shadow_rgb=(0.56, 0.20, 0.16),
            highlight_rgb=(1.0, 0.52, 0.38),
            tex_filename="tabard_sigil_albedo.png",
            emissive_filename="tabard_sigil_emissive.png",
            emission_strength=1.45,
        ),
        "bronze": make_cel_material(
            "Mat_BronzeHalo",
            base_rgb=(0.88, 0.68, 0.50),
            shadow_rgb=(0.46, 0.30, 0.20),
            highlight_rgb=(1.0, 0.84, 0.64),
            tex_filename="bronze_halo_albedo.png",
            rim_rgb=(1.0, 0.55, 0.22),
            rim_strength=0.12,
        ),
        "claw": make_claw_gradient_material(),
        "eye_glow": make_emission_material("Mat_EyeGlow", (1.0, 0.16, 0.04, 1.0), 2.5),
        "sigil_glow": make_emission_material("Mat_SigilGlow", (0.86, 0.10, 0.05, 1.0), 1.6),
        "flame_in": make_flame_material("Mat_FlameInner", inner=True),
        "flame_out": make_flame_material("Mat_FlameOuter", inner=False),
        "lantern_glass": make_lantern_glass_material(),
    }

    setup_scene_and_camera(col_scene)
    build_skull_and_face(col_body, mats)
    build_limbs_and_claws(col_body, mats)
    build_robes_and_tabard(col_robes, mats)
    build_broken_halo_and_bells(col_halo, mats)
    build_lantern_and_chain(col_lantern, mats)
    build_back_and_crown_flames(col_fx, mats)
    build_grease_pencil_details(col_body)

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"Saved model blend to {BLEND_OUT}")


if __name__ == "__main__":
    build_all()
