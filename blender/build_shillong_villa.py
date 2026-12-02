"""
Photorealistic Shillong Assam-Type Heritage Residence — Blender 5.2.2 LTS Cycles Builder (v2 Look-Dev)
Key realism features:
- Recessed interior rooms with actual wall openings, dark interior depth, wood floors, furniture & 2800K lamps
- Multi-pane white timber casement windows with Thin-Wall architectural glass + draped sheer curtains
- True 3D sinusoidal corrugated maroon CGI roofs + timber-louvered gables + exposed rafters & gutters
- Curved cast-concrete horseshoe balcony + 11-step exterior staircase + wrought-iron gate + weathered balusters
- Real botanical leaf-blade & multi-petal flower geometry (zero smooth icosphere balloons!)
- Organic curved overhanging cedar/pine boughs casting dappled shadows onto the facade

Usage:
  blender -b --factory-startup --python-exit-code 1 -P build_shillong_villa.py -- --mode lookdev
"""
import argparse
import math
import os
import random
import sys
import time

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["lookdev", "posters", "seq_day", "seq_night", "save"], default="lookdev")
    parser.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "out"))
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--width", type=int, default=1152)
    parser.add_argument("--height", type=int, default=648)
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(samples=48, width=1280, height=720):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"

    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    use_optix = False
    for d in prefs.devices:
        if d.type == "OPTIX":
            d.use = True
            use_optix = True
        else:
            d.use = False
    if not use_optix:
        prefs.compute_device_type = "CUDA"
        prefs.refresh_devices()
        for d in prefs.devices:
            d.use = d.type == "CUDA"

    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.022
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPTIX" if use_optix else "OPENIMAGEDENOISE"
        scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    except Exception:
        pass

    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.volume_bounces = 0
    scene.cycles.volume_step_rate = 1.5
    scene.cycles.volume_preview_step_rate = 1.5
    scene.cycles.volume_max_steps = 64
    scene.cycles.sample_clamp_indirect = 8.0
    scene.render.use_persistent_data = True

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = -0.6


def get_col(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def add_bevel(obj, width=0.012, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    return mod


def make_box(name, size, loc, col, mat=None, rot=(0, 0, 0), bevel=0.01):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    if bevel and bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    link_obj(obj, col)
    return obj


def build_wall_with_opening(prefix, wall_w, wall_h, wall_t, open_w, open_h, open_dx, open_dz, loc, rot_z, col, mat):
    """Build a solid exterior wall pierced by a real rectangular window/door opening (4 segments)."""
    parent = bpy.data.objects.new(f"{prefix}_Root", None)
    parent.location = loc
    parent.rotation_euler = (0, 0, rot_z)
    link_obj(parent, col)

    left_edge = -wall_w * 0.5
    right_edge = wall_w * 0.5
    bot_edge = -wall_h * 0.5
    top_edge = wall_h * 0.5

    ox0 = open_dx - open_w * 0.5
    ox1 = open_dx + open_w * 0.5
    oz0 = open_dz - open_h * 0.5
    oz1 = open_dz + open_h * 0.5

    segs = []
    if ox0 > left_edge + 0.01:
        segs.append(("LeftPier", ox0 - left_edge, wall_h, (left_edge + ox0) * 0.5, 0.0))
    if right_edge > ox1 + 0.01:
        segs.append(("RightPier", right_edge - ox1, wall_h, (ox1 + right_edge) * 0.5, 0.0))
    if oz0 > bot_edge + 0.01:
        segs.append(("SillWall", open_w, oz0 - bot_edge, open_dx, (bot_edge + oz0) * 0.5))
    if top_edge > oz1 + 0.01:
        segs.append(("HeaderWall", open_w, top_edge - oz1, open_dx, (oz1 + top_edge) * 0.5))

    for sname, sw, sh, sx, sz in segs:
        o = make_box(f"{prefix}_{sname}", (sw, wall_t, sh), (0, 0, 0), col, mat, bevel=0.008)
        o.parent = parent
        o.location = (sx, 0.0, sz)
    return parent


# ==============================================================================
# PROCEDURAL PBR ARCHITECTURAL & BOTANICAL MATERIALS
# ==============================================================================
def load_tex_image(filename, colorspace="sRGB"):
    tex_path = os.path.join(os.path.dirname(__file__), "textures", filename)
    if not os.path.exists(tex_path):
        tex_path = os.path.join(os.path.dirname(__file__), "..", "assets", "generated", filename)
    if not os.path.exists(tex_path):
        return None
    img = bpy.data.images.load(tex_path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def build_materials():
    mats = {}
    img_stone = load_tex_image("tex-khasi-stone.png", "sRGB")
    img_pine = load_tex_image("tex-shillong-pine.png", "sRGB")

    def new_mat(name):
        m = bpy.data.materials.new(name=name)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        return m, nt, bsdf

    # 1. Weathered Assam Lime-Plaster (vertical rain-streak grunge + Cycles AO crevice shadow + fine grit bump)
    m, nt, bsdf = new_mat("Assam_Plaster")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp_st = nt.nodes.new("ShaderNodeMapping")
    mp_st.inputs["Scale"].default_value = (1.6, 1.6, 0.28)
    n1 = nt.nodes.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 3.2
    n1.inputs["Detail"].default_value = 5.0
    n1.inputs["Roughness"].default_value = 0.72
    n2 = nt.nodes.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = 36.0
    n2.inputs["Detail"].default_value = 5.0
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.55
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.28
    cr.color_ramp.elements[0].color = (0.44, 0.29, 0.15, 1.0)
    cr.color_ramp.elements[1].position = 0.76
    cr.color_ramp.elements[1].color = (0.72, 0.54, 0.31, 1.0)
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Factor"].default_value = 0.42
    rr = nt.nodes.new("ShaderNodeValToRGB")
    rr.color_ramp.elements[0].color = (0.68, 0.68, 0.68, 1.0)
    rr.color_ramp.elements[1].color = (0.94, 0.94, 0.94, 1.0)
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.14
    bmp.inputs["Distance"].default_value = 0.006
    nt.links.new(tc.outputs["Object"], mp_st.inputs["Vector"])
    nt.links.new(mp_st.outputs["Vector"], n1.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
    nt.links.new(n1.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(n1.outputs["Fac"], rr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], mix_ao.inputs[6])
    nt.links.new(ao.outputs["AO"], mix_ao.inputs[7])
    nt.links.new(n2.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(rr.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
    mats["plaster"] = m

    # 2. Painted White Timber Frame & Battens (grain bump + AO corner grime)
    m, nt, bsdf = new_mat("White_Timber_Paint")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 14.0
    ns.inputs["Detail"].default_value = 5.0
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 0.25
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].color = (0.74, 0.69, 0.58, 1.0)
    cr.color_ramp.elements[1].color = (0.91, 0.87, 0.77, 1.0)
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Factor"].default_value = 0.35
    rr = nt.nodes.new("ShaderNodeValToRGB")
    rr.color_ramp.elements[0].color = (0.30, 0.30, 0.30, 1.0)
    rr.color_ramp.elements[1].color = (0.58, 0.58, 0.58, 1.0)
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.06
    bmp.inputs["Distance"].default_value = 0.003
    nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(ns.outputs["Fac"], rr.inputs["Fac"])
    nt.links.new(ns.outputs["Fac"], bmp.inputs["Height"])
    nt.links.new(cr.outputs["Color"], mix_ao.inputs[6])
    nt.links.new(ao.outputs["AO"], mix_ao.inputs[7])
    nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(rr.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
    mats["white_wood"] = m

    # 3. Corrugated Maroon-Red CGI Metal Roof (rain streaks + dual roughness + subtle edge wear)
    m, nt, bsdf = new_mat("Maroon_Corrugated_Roof")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp_rf = nt.nodes.new("ShaderNodeMapping")
    mp_rf.inputs["Scale"].default_value = (1.0, 0.35, 1.0)
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 3.6
    ns.inputs["Detail"].default_value = 5.0
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 6
    ao.inputs["Distance"].default_value = 0.35
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.28
    cr.color_ramp.elements[0].color = (0.015, 0.058, 0.036, 1.0)
    cr.color_ramp.elements[1].position = 0.78
    cr.color_ramp.elements[1].color = (0.045, 0.145, 0.092, 1.0)
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Factor"].default_value = 0.45
    rr = nt.nodes.new("ShaderNodeValToRGB")
    rr.color_ramp.elements[0].color = (0.22, 0.22, 0.22, 1.0)
    rr.color_ramp.elements[1].color = (0.58, 0.58, 0.58, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.28
    bsdf.inputs["Coat Weight"].default_value = 0.28
    bsdf.inputs["Coat Roughness"].default_value = 0.32
    nt.links.new(tc.outputs["Object"], mp_rf.inputs["Vector"])
    nt.links.new(mp_rf.outputs["Vector"], ns.inputs["Vector"])
    nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
    nt.links.new(ns.outputs["Fac"], rr.inputs["Fac"])
    nt.links.new(cr.outputs["Color"], mix_ao.inputs[6])
    nt.links.new(ao.outputs["AO"], mix_ao.inputs[7])
    nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(rr.outputs["Color"], bsdf.inputs["Roughness"])
    mats["maroon_roof"] = m

    # 4. Dark Gable Timber Louvers (tex-shillong-pine.png + crisp horizontal louver bands)
    m, nt, bsdf = new_mat("Dark_Shillong_Timber")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = "Z"
    wv.inputs["Scale"].default_value = 24.0
    wv.inputs["Distortion"].default_value = 0.5
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 8.0
    ns.inputs["Detail"].default_value = 5.0
    mix_t = nt.nodes.new("ShaderNodeMix")
    mix_t.data_type = "FLOAT"
    mix_t.inputs["Factor"].default_value = 0.32
    nt.links.new(wv.outputs["Fac"], mix_t.inputs["A"])
    nt.links.new(ns.outputs["Fac"], mix_t.inputs["B"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.24
    cr.color_ramp.elements[0].color = (0.042, 0.020, 0.014, 1.0)
    cr.color_ramp.elements[1].position = 0.78
    cr.color_ramp.elements[1].color = (0.175, 0.095, 0.055, 1.0)
    bmp_w = nt.nodes.new("ShaderNodeBump")
    bmp_w.inputs["Strength"].default_value = 0.36
    bmp_w.inputs["Distance"].default_value = 0.014
    bsdf.inputs["Roughness"].default_value = 0.54
    nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
    nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    nt.links.new(mix_t.outputs["Result"], cr.inputs["Fac"])
    nt.links.new(wv.outputs["Fac"], bmp_w.inputs["Height"])
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bmp_w.outputs["Normal"], bsdf.inputs["Normal"])
    mats["dark_wood"] = m

    # Warm interior plaster
    m, nt, bsdf = new_mat("Interior_Warm_Plaster")
    bsdf.inputs["Base Color"].default_value = (0.48, 0.42, 0.35, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.86
    mats["interior_wall"] = m

    # 5. Box-Mapped Khasi Stone, Wet Courtyard Moss & Weathered Concrete Balustrade (with damp puddle specularity!)
    def make_concrete(name, col_a, col_b, moss_strength=0.0, bump_str=0.18, stone_mix=0.0, puddle_wet=False):
        m, nt, bsdf = new_mat(name)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = 2.6
        ns.inputs["Detail"].default_value = 5.0
        ns.inputs["Roughness"].default_value = 0.74
        ns_fine = nt.nodes.new("ShaderNodeTexNoise")
        ns_fine.inputs["Scale"].default_value = 28.0
        ns_fine.inputs["Detail"].default_value = 5.0
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.45

        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].position = 0.24
        cr.color_ramp.elements[0].color = (*col_a, 1.0)
        cr.color_ramp.elements[1].position = 0.78
        cr.color_ramp.elements[1].color = (*col_b, 1.0)

        base_out = cr.outputs["Color"]
        bump_src = ns_fine.outputs["Fac"]

        if img_stone is not None and stone_mix > 0.0:
            mp_s = nt.nodes.new("ShaderNodeMapping")
            mp_s.inputs["Scale"].default_value = (0.55, 0.55, 0.55)
            tex_s = nt.nodes.new("ShaderNodeTexImage")
            tex_s.image = img_stone
            tex_s.projection = "BOX"
            tex_s.projection_blend = 0.24
            nt.links.new(tc.outputs["Object"], mp_s.inputs["Vector"])
            nt.links.new(mp_s.outputs["Vector"], tex_s.inputs["Vector"])

            mix_st = nt.nodes.new("ShaderNodeMix")
            mix_st.data_type = "RGBA"
            mix_st.blend_type = "MIX"
            mix_st.inputs["Factor"].default_value = stone_mix
            nt.links.new(base_out, mix_st.inputs[6])
            nt.links.new(tex_s.outputs["Color"], mix_st.inputs[7])
            base_out = mix_st.outputs[2]
            bump_src = tex_s.outputs["Color"]

        if moss_strength > 0:
            moss_ns = nt.nodes.new("ShaderNodeTexNoise")
            moss_ns.inputs["Scale"].default_value = 2.1
            moss_ns.inputs["Detail"].default_value = 5.0
            nt.links.new(tc.outputs["Object"], moss_ns.inputs["Vector"])
            moss_cr = nt.nodes.new("ShaderNodeValToRGB")
            moss_cr.color_ramp.elements[0].position = 0.40
            moss_cr.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
            moss_cr.color_ramp.elements[1].position = 0.70
            moss_cr.color_ramp.elements[1].color = (moss_strength, moss_strength, moss_strength, 1.0)
            nt.links.new(moss_ns.outputs["Fac"], moss_cr.inputs["Fac"])

            mix_m = nt.nodes.new("ShaderNodeMix")
            mix_m.data_type = "RGBA"
            mix_m.inputs["B"].default_value = (0.048, 0.075, 0.024, 1.0)
            nt.links.new(moss_cr.outputs["Color"], mix_m.inputs["Factor"])
            nt.links.new(base_out, mix_m.inputs["A"])
            base_out = mix_m.outputs["Result"]

        mix_ao = nt.nodes.new("ShaderNodeMix")
        mix_ao.data_type = "RGBA"
        mix_ao.blend_type = "MULTIPLY"
        mix_ao.inputs["Factor"].default_value = 0.48
        nt.links.new(base_out, mix_ao.inputs[6])
        nt.links.new(ao.outputs["AO"], mix_ao.inputs[7])

        rr = nt.nodes.new("ShaderNodeValToRGB")
        if puddle_wet:
            rr.color_ramp.elements[0].position = 0.34
            rr.color_ramp.elements[0].color = (0.16, 0.16, 0.16, 1.0)
            rr.color_ramp.elements[1].position = 0.62
            rr.color_ramp.elements[1].color = (0.86, 0.86, 0.86, 1.0)
        else:
            rr.color_ramp.elements[0].color = (0.62, 0.62, 0.62, 1.0)
            rr.color_ramp.elements[1].color = (0.94, 0.94, 0.94, 1.0)

        bmp = nt.nodes.new("ShaderNodeBump")
        bmp.inputs["Strength"].default_value = bump_str
        bmp.inputs["Distance"].default_value = 0.012

        nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
        nt.links.new(tc.outputs["Object"], ns_fine.inputs["Vector"])
        nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
        nt.links.new(ns.outputs["Fac"], rr.inputs["Fac"])
        nt.links.new(bump_src, bmp.inputs["Height"])
        nt.links.new(mix_ao.outputs[2], bsdf.inputs["Base Color"])
        nt.links.new(rr.outputs["Color"], bsdf.inputs["Roughness"])
        nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
        return m

    mats["concrete_balustrade"] = make_concrete("Concrete_Balustrade", (0.44, 0.39, 0.32), (0.64, 0.58, 0.49), moss_strength=0.25, bump_str=0.14)
    mats["courtyard_moss"] = make_concrete("Courtyard_Mossy_Concrete", (0.15, 0.14, 0.11), (0.31, 0.29, 0.23), moss_strength=0.58, bump_str=0.22, stone_mix=0.45, puddle_wet=True)
    mats["stone_retaining"] = make_concrete("Khasi_Stone_Wall", (0.24, 0.23, 0.21), (0.42, 0.40, 0.37), moss_strength=0.38, bump_str=0.28, stone_mix=0.78)

    # 6. Architectural Thin Glass (Transparent + Glossy * 0.14 Facing, full Shadow Ray passthrough)
    m = bpy.data.materials.new(name="Arch_Glass")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out_g = nt.nodes.new("ShaderNodeOutputMaterial")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.28
    math_m = nt.nodes.new("ShaderNodeMath")
    math_m.operation = "MULTIPLY"
    math_m.inputs[1].default_value = 0.14
    trans_g = nt.nodes.new("ShaderNodeBsdfTransparent")
    trans_g.inputs["Color"].default_value = (0.97, 0.99, 1.0, 1.0)
    gloss_g = nt.nodes.new("ShaderNodeBsdfGlossy")
    gloss_g.inputs["Color"].default_value = (0.96, 0.98, 1.0, 1.0)
    gloss_g.inputs["Roughness"].default_value = 0.045
    mix_fg = nt.nodes.new("ShaderNodeMixShader")
    lp = nt.nodes.new("ShaderNodeLightPath")
    mix_sh_g = nt.nodes.new("ShaderNodeMixShader")
    trans_shad = nt.nodes.new("ShaderNodeBsdfTransparent")
    trans_shad.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(lw.outputs["Facing"], math_m.inputs[0])
    nt.links.new(math_m.outputs["Value"], mix_fg.inputs["Fac"])
    nt.links.new(trans_g.outputs["BSDF"], mix_fg.inputs[1])
    nt.links.new(gloss_g.outputs["BSDF"], mix_fg.inputs[2])
    nt.links.new(lp.outputs["Is Shadow Ray"], mix_sh_g.inputs["Fac"])
    nt.links.new(mix_fg.outputs["Shader"], mix_sh_g.inputs[1])
    nt.links.new(trans_shad.outputs["BSDF"], mix_sh_g.inputs[2])
    nt.links.new(mix_sh_g.outputs["Shader"], out_g.inputs["Surface"])
    mats["glass"] = m

    # 7. Sheer Pleated White Cotton-Lace Curtains (Principled + Translucent BSDF + pleated Dusk warm glow)
    m = bpy.data.materials.new(name="Sheer_Curtain")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out_c = nt.nodes.new("ShaderNodeOutputMaterial")
    mix_sh = nt.nodes.new("ShaderNodeMixShader")
    mix_sh.inputs["Fac"].default_value = 0.45
    princ = nt.nodes.new("ShaderNodeBsdfPrincipled")
    princ.name = "Curtain_Princ"
    princ.inputs["Roughness"].default_value = 0.88
    tc_c = nt.nodes.new("ShaderNodeTexCoord")
    wv_c = nt.nodes.new("ShaderNodeTexWave")
    wv_c.wave_type = "BANDS"
    wv_c.bands_direction = "X"
    wv_c.inputs["Scale"].default_value = 18.0
    wv_c.inputs["Distortion"].default_value = 0.5
    nt.links.new(tc_c.outputs["Object"], wv_c.inputs["Vector"])
    cr_c = nt.nodes.new("ShaderNodeValToRGB")
    cr_c.color_ramp.elements[0].color = (0.76, 0.74, 0.70, 1.0)
    cr_c.color_ramp.elements[1].color = (0.96, 0.94, 0.90, 1.0)
    nt.links.new(wv_c.outputs["Fac"], cr_c.inputs["Fac"])
    nt.links.new(cr_c.outputs["Color"], princ.inputs["Base Color"])

    # Warm pleated emission ramp for Dusk residential window radiance
    cr_em = nt.nodes.new("ShaderNodeValToRGB")
    cr_em.color_ramp.elements[0].color = (0.62, 0.36, 0.14, 1.0)
    cr_em.color_ramp.elements[1].color = (1.0, 0.74, 0.38, 1.0)
    nt.links.new(wv_c.outputs["Fac"], cr_em.inputs["Fac"])
    nt.links.new(cr_em.outputs["Color"], princ.inputs["Emission Color"])
    princ.inputs["Emission Strength"].default_value = 0.0

    transl = nt.nodes.new("ShaderNodeBsdfTranslucent")
    transl.inputs["Color"].default_value = (1.0, 0.94, 0.84, 1.0)
    nt.links.new(princ.outputs["BSDF"], mix_sh.inputs[1])
    nt.links.new(transl.outputs["BSDF"], mix_sh.inputs[2])
    nt.links.new(mix_sh.outputs["Shader"], out_c.inputs["Surface"])
    mats["curtain"] = m

    # 8. Wrought Iron Gate & Hardware
    m, nt, bsdf = new_mat("Wrought_Iron")
    bsdf.inputs["Base Color"].default_value = (0.08, 0.045, 0.038, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.72
    bsdf.inputs["Roughness"].default_value = 0.55
    mats["iron"] = m

    # 9. Terracotta & Teal Ceramic Flower Pots
    def make_pot_mat(name, c1, c2):
        m, nt, bsdf = new_mat(name)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = 8.0
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].color = (*c1, 1.0)
        cr.color_ramp.elements[1].color = (*c2, 1.0)
        bmp = nt.nodes.new("ShaderNodeBump")
        bmp.inputs["Strength"].default_value = 0.08
        bmp.inputs["Distance"].default_value = 0.005
        bsdf.inputs["Roughness"].default_value = 0.68
        nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
        nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
        nt.links.new(ns.outputs["Fac"], bmp.inputs["Height"])
        nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
        return m

    mats["pot_terracotta"] = make_pot_mat("Pot_Terracotta", (0.36, 0.12, 0.065), (0.58, 0.22, 0.115))
    mats["pot_teal"] = make_pot_mat("Pot_Teal", (0.11, 0.26, 0.23), (0.21, 0.42, 0.37))

    # 10. Organic Leaf & Flower Materials (Subsurface leaf translucency + ObjectInfo per-plant color diversity)
    def make_foliage(name, c1, c2, sss=0.35, rough=0.46, vary=False):
        m, nt, bsdf = new_mat(name)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = 10.0
        ns.inputs["Detail"].default_value = 4.0
        cr = nt.nodes.new("ShaderNodeValToRGB")
        cr.color_ramp.elements[0].color = (*c1, 1.0)
        cr.color_ramp.elements[1].color = (*c2, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Scale"].default_value = 0.02
        nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
        nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
        if vary:
            oi = nt.nodes.new("ShaderNodeObjectInfo")
            mr_h = nt.nodes.new("ShaderNodeMapRange")
            mr_h.inputs["To Min"].default_value = 0.465
            mr_h.inputs["To Max"].default_value = 0.535
            mr_v = nt.nodes.new("ShaderNodeMapRange")
            mr_v.inputs["To Min"].default_value = 0.80
            mr_v.inputs["To Max"].default_value = 1.18
            hsv = nt.nodes.new("ShaderNodeHueSaturation")
            nt.links.new(oi.outputs["Random"], mr_h.inputs["Value"])
            nt.links.new(oi.outputs["Random"], mr_v.inputs["Value"])
            nt.links.new(mr_h.outputs["Result"], hsv.inputs["Hue"])
            nt.links.new(mr_v.outputs["Result"], hsv.inputs["Value"])
            nt.links.new(cr.outputs["Color"], hsv.inputs["Color"])
            nt.links.new(hsv.outputs["Color"], bsdf.inputs["Base Color"])
        else:
            nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
        return m

    mats["leaf_deep"] = make_foliage("Leaf_Deep_Green", (0.028, 0.095, 0.020), (0.095, 0.21, 0.045), sss=0.40, vary=True)
    mats["leaf_cedar"] = make_foliage("Cedar_Canopy", (0.040, 0.11, 0.024), (0.14, 0.25, 0.058), sss=0.35, rough=0.52, vary=True)
    mats["flower_red"] = make_foliage("Geranium_Red", (0.48, 0.028, 0.032), (0.86, 0.08, 0.072), sss=0.48, rough=0.42, vary=True)
    mats["flower_pink"] = make_foliage("Geranium_Pink", (0.62, 0.12, 0.22), (0.92, 0.32, 0.42), sss=0.48, rough=0.42, vary=True)
    mats["flower_white"] = make_foliage("Hydrangea_White", (0.68, 0.67, 0.82), (0.94, 0.93, 0.98), sss=0.52, rough=0.45, vary=True)

    mats["bark"] = make_pot_mat("Tree_Bark", (0.075, 0.048, 0.030), (0.16, 0.10, 0.062))

    # Box-mapped Shillong Pine Wood interior floor
    m_fl, nt_fl, bsdf_fl = new_mat("Interior_Timber_Floor")
    if img_pine is not None:
        tc_f = nt_fl.nodes.new("ShaderNodeTexCoord")
        tex_f = nt_fl.nodes.new("ShaderNodeTexImage")
        tex_f.image = img_pine
        tex_f.projection = "BOX"
        tex_f.projection_blend = 0.25
        nt_fl.links.new(tc_f.outputs["Object"], tex_f.inputs["Vector"])
        nt_fl.links.new(tex_f.outputs["Color"], bsdf_fl.inputs["Base Color"])
        bsdf_fl.inputs["Roughness"].default_value = 0.46
    else:
        bsdf_fl.inputs["Base Color"].default_value = (0.24, 0.14, 0.07, 1.0)
        bsdf_fl.inputs["Roughness"].default_value = 0.48
    mats["interior_floor"] = m_fl

    mats["soil"] = make_pot_mat("Garden_Soil", (0.045, 0.030, 0.020), (0.085, 0.055, 0.035))

    m_br, _, bsdf_br = new_mat("Aged_Brass")
    bsdf_br.inputs["Base Color"].default_value = (0.72, 0.54, 0.24, 1.0)
    bsdf_br.inputs["Metallic"].default_value = 0.92
    bsdf_br.inputs["Roughness"].default_value = 0.28
    mats["brass"] = m_br

    m_sc, _, bsdf_sc = new_mat("Exterior_Sconce_Glass")
    bsdf_sc.inputs["Base Color"].default_value = (0.92, 0.88, 0.78, 1.0)
    bsdf_sc.inputs["Roughness"].default_value = 0.25
    bsdf_sc.inputs["Emission Color"].default_value = (1.0, 0.74, 0.38, 1.0)
    bsdf_sc.inputs["Emission Strength"].default_value = 0.0
    mats["sconce_glass"] = m_sc

    m_lamp, nt, bsdf = new_mat("Interior_Lamp_Glow")
    bsdf.inputs["Base Color"].default_value = (1.0, 0.82, 0.56, 1.0)
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.72, 0.36, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 18.0
    mats["lamp_glow"] = m_lamp

    mats["hills"] = make_foliage("Khasi_Hills", (0.032, 0.082, 0.035), (0.075, 0.15, 0.062), sss=0.0, rough=0.94)
    return mats


# ==============================================================================
# ARCHITECTURAL COMPONENTS
# ==============================================================================
def build_corrugated_roof_panel(name, width, length, rot_euler, loc, col, mat, amp=0.020, freq=9.5, corrugate_along="Y"):
    """Build corrugated CGI roof panel. corrugate_along='Y' puts ribs along X (front-back water run); 'X' puts ribs along Y (gable L-R water run)."""
    nx = max(48, int(width * 18)) if corrugate_along == "Y" else 8
    ny = 8 if corrugate_along == "Y" else max(48, int(length * 18))
    bm = bmesh.new()
    verts_grid = []
    for j in range(ny + 1):
        row = []
        y = (j / ny - 0.5) * length
        for i in range(nx + 1):
            x = (i / nx - 0.5) * width
            phase_coord = x if corrugate_along == "Y" else y
            z = math.sin(phase_coord * math.pi * 2.0 * freq) * amp
            row.append(bm.verts.new((x, y, z)))
        verts_grid.append(row)

    for j in range(ny):
        for i in range(nx):
            bm.faces.new((verts_grid[j][i], verts_grid[j][i + 1], verts_grid[j + 1][i + 1], verts_grid[j + 1][i]))

    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.016)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot_euler
    obj.data.materials.append(mat)
    link_obj(obj, col)
    return obj


def build_pitched_wing_roof(prefix, width, depth, z_eave, center_xy, col, mats, pitch=24.0):
    """Build authentic front-facing Assam-type gable roof (ridge runs Y front-to-back, sloping down left and right) + horizontal lower veranda eave."""
    cx, cy = center_xy
    half_w = width / 2.0 + 0.35
    rad = math.radians(pitch)
    slope_w = half_w / math.cos(rad)
    ridge_h = half_w * math.tan(rad)
    front_y = cy - depth * 0.52

    # Horizontal lower verandah eave projecting cleanly forward (+pitch around X tilts -Y DOWN toward camera!)
    build_corrugated_roof_panel(
        f"{prefix}_VerandaEave",
        width + 0.7,
        1.15,
        (math.radians(12.0), 0.0, 0.0),
        (cx, front_y - 0.32, z_eave + 0.06),
        col,
        mats["maroon_roof"],
        corrugate_along="Y",
    )
    make_box(f"{prefix}_FrontFascia", (width + 0.72, 0.06, 0.14), (cx, front_y - 0.88, z_eave - 0.09), col, mats["white_wood"], bevel=0.008)
    make_box(f"{prefix}_Gutter", (width + 0.76, 0.09, 0.08), (cx, front_y - 0.93, z_eave - 0.14), col, mats["maroon_roof"], bevel=0.015)

    # Recessed upper clerestory / collar band supporting the main front-facing gable
    gable_base_z = z_eave + 0.42
    make_box(f"{prefix}_Clerestory", (width - 0.3, depth - 0.4, 0.46), (cx, cy + 0.25, z_eave + 0.22), col, mats["white_wood"], bevel=0.01)

    # Left & Right main CGI slopes shifted cleanly outward by 0.08m along slope so upper edges meet beneath RidgeCap with ZERO overlap!
    shift_x = 0.08 * math.cos(rad)
    shift_z = 0.08 * math.sin(rad)
    build_corrugated_roof_panel(
        f"{prefix}_SlopeL",
        slope_w + 0.16,
        depth + 0.62,
        (0.0, -rad, 0.0),
        (cx - half_w * 0.5 - shift_x, cy + 0.12, gable_base_z + ridge_h * 0.5 + 0.055 - shift_z),
        col,
        mats["maroon_roof"],
        corrugate_along="X",
    )
    build_corrugated_roof_panel(
        f"{prefix}_SlopeR",
        slope_w + 0.16,
        depth + 0.62,
        (0.0, rad, 0.0),
        (cx + half_w * 0.5 + shift_x, cy + 0.12, gable_base_z + ridge_h * 0.5 + 0.055 - shift_z),
        col,
        mats["maroon_roof"],
        corrugate_along="X",
    )
    make_box(f"{prefix}_RidgeCap", (0.28, depth + 0.68, 0.10), (cx, cy + 0.12, gable_base_z + ridge_h + 0.09), col, mats["maroon_roof"], bevel=0.02)

    # Triangular front gable wall flush at front_y + 0.05 in dark louvered Assam timber (solidify 0.24 backward)
    gw = width + 0.18
    bm = bmesh.new()
    bm.faces.new((bm.verts.new((-gw * 0.49, 0, 0)), bm.verts.new((gw * 0.49, 0, 0)), bm.verts.new((0, 0, ridge_h * 0.92))))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.24)
    gmesh = bpy.data.meshes.new(f"{prefix}_GableTympanum")
    bm.to_mesh(gmesh)
    bm.free()
    gobj = bpy.data.objects.new(f"{prefix}_GableTympanum", gmesh)
    gobj.location = (cx, front_y + 0.05, gable_base_z - 0.02)
    gobj.data.materials.append(mats["dark_wood"])
    link_obj(gobj, col)

    # Crisp maroon fascia strips cleanly wrapping beneath the projecting SlopeL/SlopeR front edge
    barge_len = math.hypot(half_w, ridge_h) + 0.14
    make_box(f"{prefix}_TrimL", (barge_len, 0.06, 0.09), (cx - half_w * 0.5, front_y - 0.17, gable_base_z + ridge_h * 0.5 - 0.06), col, mats["maroon_roof"], rot=(0, -rad, 0), bevel=0.008)
    make_box(f"{prefix}_TrimR", (barge_len, 0.06, 0.09), (cx + half_w * 0.5, front_y - 0.17, gable_base_z + ridge_h * 0.5 - 0.06), col, mats["maroon_roof"], rot=(0, rad, 0), bevel=0.008)

    # Subtle short rafter tails under the front verandah eave
    rafter_count = max(5, int(width / 0.65))
    for i in range(rafter_count + 1):
        rx = cx - width * 0.48 + i * (width * 0.96) / rafter_count
        make_box(f"{prefix}_EaveRafter_{i}", (0.05, 1.08, 0.08), (rx, front_y - 0.30, z_eave - 0.02), col, mats["white_wood"], rot=(math.radians(12.0), 0, 0), bevel=0.004)


def build_window_bay(prefix, w, h, loc, rot_z, panes, col, mats, with_curtain=True):
    parent = bpy.data.objects.new(f"{prefix}_Root", None)
    parent.location = loc
    parent.rotation_euler = (0, 0, rot_z)
    link_obj(parent, col)

    def add_part(name, size, p_loc, mat, bev=0.004):
        o = make_box(f"{prefix}_{name}", size, (0, 0, 0), col, mat, bevel=bev)
        o.parent = parent
        o.location = p_loc
        return o

    frame_d = 0.12
    add_part("Sill", (w + 0.14, 0.20, 0.06), (0, -0.04, -h * 0.5 - 0.02), mats["white_wood"])
    add_part("Head", (w + 0.08, frame_d, 0.07), (0, 0, h * 0.5), mats["white_wood"])
    add_part("JambL", (0.06, frame_d, h), (-w * 0.5, 0, 0), mats["white_wood"])
    add_part("JambR", (0.06, frame_d, h), (w * 0.5, 0, 0), mats["white_wood"])

    transom_z = -h * 0.5 + h * 0.74
    add_part("TransomBar", (w, frame_d, 0.05), (0, 0, transom_z), mats["white_wood"])

    for i in range(1, panes):
        mx = -w * 0.5 + (i * w) / panes
        add_part(f"Mullion_{i}", (0.045, frame_d, h), (mx, 0, 0), mats["white_wood"])

    for iz in (transom_z - h * 0.25, transom_z - h * 0.5):
        add_part(f"GlazeBar_{iz:.2f}", (w, 0.03, 0.025), (0, 0, iz), mats["white_wood"], bev=0.002)

    # Single flat glass quad plane at y = 0.0 (zero double-face refraction artifacts)
    bm_g = bmesh.new()
    gw_h, gh_h = (w - 0.06) * 0.5, (h - 0.04) * 0.5
    bm_g.faces.new((bm_g.verts.new((-gw_h, 0.0, -gh_h)), bm_g.verts.new((gw_h, 0.0, -gh_h)), bm_g.verts.new((gw_h, 0.0, gh_h)), bm_g.verts.new((-gw_h, 0.0, gh_h))))
    gm = bpy.data.meshes.new(f"{prefix}_Glass")
    bm_g.to_mesh(gm)
    bm_g.free()
    gobj = bpy.data.objects.new(f"{prefix}_Glass", gm)
    gobj.parent = parent
    gobj.location = (0.0, 0.0, 0.0)
    gobj.data.materials.append(mats["glass"])
    link_obj(gobj, col)

    if with_curtain:
        pleats = max(16, panes * 7)
        bm = bmesh.new()
        rows = 6
        grid = []
        for r in range(rows + 1):
            row = []
            z = -h * 0.47 + (r / rows) * (h * 0.92)
            for c in range(pleats + 1):
                x = -w * 0.47 + (c / pleats) * (w * 0.94)
                y = 0.09 + math.sin(c * math.pi * 0.9) * 0.032
                row.append(bm.verts.new((x, y, z)))
            grid.append(row)
        for r in range(rows):
            for c in range(pleats):
                bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
        cmesh = bpy.data.meshes.new(f"{prefix}_Curtain")
        bm.to_mesh(cmesh)
        bm.free()
        for p in cmesh.polygons:
            p.use_smooth = True
        cobj = bpy.data.objects.new(f"{prefix}_Curtain", cmesh)
        cobj.parent = parent
        cobj.data.materials.append(mats["curtain"])
        link_obj(cobj, col)


def create_baluster_mesh(name="CastBalusterMesh"):
    bm = bmesh.new()
    profile = [(0.068, 0.00), (0.068, 0.08), (0.042, 0.14), (0.070, 0.30), (0.066, 0.42), (0.036, 0.56), (0.046, 0.64), (0.064, 0.69), (0.064, 0.74)]
    segs = 14
    rings = []
    for rad, z in profile:
        rings.append([bm.verts.new((math.cos(s * 2 * math.pi / segs) * rad, math.sin(s * 2 * math.pi / segs) * rad, z)) for s in range(segs)])
    for r in range(len(rings) - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((rings[r][s], rings[r][ns], rings[r + 1][ns], rings[r + 1][s]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return mesh


def build_balustrade_run(prefix, p_start, p_end, z_base, baluster_mesh, col, mats):
    v0 = Vector((p_start[0], p_start[1], z_base))
    v1 = Vector((p_end[0], p_end[1], z_base))
    delta = v1 - v0
    length = delta.length
    mid = (v0 + v1) * 0.5
    angle = math.atan2(delta.y, delta.x)
    make_box(f"{prefix}_Curb", (length, 0.16, 0.12), (mid.x, mid.y, z_base + 0.06), col, mats["concrete_balustrade"], rot=(0, 0, angle), bevel=0.01)
    make_box(f"{prefix}_Rail", (length + 0.08, 0.21, 0.11), (mid.x, mid.y, z_base + 0.89), col, mats["concrete_balustrade"], rot=(0, 0, angle), bevel=0.018)
    count = max(2, int(length / 0.26))
    for i in range(1, count):
        pos = v0.lerp(v1, i / count)
        bo = bpy.data.objects.new(f"{prefix}_Bal_{i}", baluster_mesh)
        bo.location = (pos.x, pos.y, z_base + 0.11)
        bo.data.materials.append(mats["concrete_balustrade"])
        link_obj(bo, col)


# ==============================================================================
# REAL BOTANICAL LEAF-BLADE & BLOSSOM MESHES (NO SMOOTH BALLOONS!)
# ==============================================================================
def create_leaf_cluster_mesh(name, leaf_count=32, spread_r=0.14, spread_h=0.18, leaf_len=0.09, leaf_w=0.042, seed=1):
    """Build genuine curved, pointed leaf blades arranged naturally in a botanical rosette."""
    rng = random.Random(seed)
    bm = bmesh.new()
    for _ in range(leaf_count):
        ang = rng.uniform(0, math.pi * 2)
        pitch = rng.uniform(0.15, 1.05)
        r0 = rng.uniform(0.0, spread_r * 0.35)
        z0 = rng.uniform(0.0, spread_h * 0.45)
        ll = leaf_len * rng.uniform(0.75, 1.3)
        lw = leaf_w * rng.uniform(0.8, 1.2)

        # 6-vertex folded leaf blade
        v_base = bm.verts.new((0, 0, 0))
        v_ml = bm.verts.new((-lw * 0.5, ll * 0.45, ll * 0.08))
        v_mc = bm.verts.new((0, ll * 0.48, ll * 0.04))
        v_mr = bm.verts.new((lw * 0.5, ll * 0.45, ll * 0.08))
        v_tip = bm.verts.new((0, ll, -ll * 0.12))

        bm.faces.new((v_base, v_ml, v_mc))
        bm.faces.new((v_base, v_mc, v_mr))
        bm.faces.new((v_ml, v_tip, v_mc))
        bm.faces.new((v_mc, v_tip, v_mr))

        rot = Euler((pitch - 0.5, rng.uniform(-0.25, 0.25), ang)).to_matrix().to_4x4()
        xf = Matrix.Translation((math.cos(ang) * r0, math.sin(ang) * r0, z0)) @ rot
        bmesh.ops.transform(bm, matrix=xf, verts=[v_base, v_ml, v_mc, v_mr, v_tip])

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return mesh


def create_flower_umbel_mesh(name, umbel_count=12, spread=0.18, petal_sz=0.042, seed=2):
    """Build dense rounded flower umbel pom-poms (geranium florets + petals) visible at courtyard scale."""
    rng = random.Random(seed)
    bm = bmesh.new()
    for _ in range(umbel_count):
        cx = rng.uniform(-spread, spread)
        cy = rng.uniform(-spread, spread)
        cz = rng.uniform(-0.02, 0.11)
        # Central floret globe for lush volume + surrounding cupped petals
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=petal_sz * 0.55)
        bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=res["verts"])
        for p in range(5):
            a = p * (math.pi * 2 / 5) + rng.uniform(-0.25, 0.25)
            p_rot = Euler((rng.uniform(0.15, 0.45), 0, a)).to_matrix().to_4x4()
            v0 = bm.verts.new((0, 0, 0))
            v1 = bm.verts.new((-petal_sz * 0.55, petal_sz * 0.78, petal_sz * 0.22))
            v2 = bm.verts.new((0, petal_sz * 1.15, petal_sz * 0.08))
            v3 = bm.verts.new((petal_sz * 0.55, petal_sz * 0.78, petal_sz * 0.22))
            bm.faces.new((v0, v1, v2, v3))
            xf = Matrix.Translation((cx, cy, cz)) @ p_rot
            bmesh.ops.transform(bm, matrix=xf, verts=[v0, v1, v2, v3])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return mesh


def create_pot_template(name, mat):
    bm = bmesh.new()
    segs = 18
    profile = [(0.105, 0.0), (0.145, 0.23), (0.158, 0.23), (0.162, 0.275), (0.142, 0.275), (0.135, 0.22)]
    rings = [[bm.verts.new((math.cos(s * 2 * math.pi / segs) * r, math.sin(s * 2 * math.pi / segs) * r, z)) for s in range(segs)] for r, z in profile]
    for k in range(len(rings) - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((rings[k][s], rings[k][ns], rings[k + 1][ns], rings[k + 1][s]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    mesh.materials.append(mat)
    return mesh


def create_cedar_spray_mesh(name="CedarSprayMesh"):
    """Feathery flat-needle cedar/pine branchlet fan (casts lacy realistic shadows!)."""
    rng = random.Random(909)
    bm = bmesh.new()
    for i in range(42):
        ang = rng.uniform(-1.35, 1.35)
        dist = rng.uniform(0.08, 0.85)
        z = rng.uniform(-0.10, 0.14)
        nl = rng.uniform(0.14, 0.28)
        nw = rng.uniform(0.032, 0.055)
        v0 = bm.verts.new((0, 0, 0))
        v1 = bm.verts.new((-nw, nl * 0.5, 0.015))
        v2 = bm.verts.new((0, nl, -0.02))
        v3 = bm.verts.new((nw, nl * 0.5, 0.015))
        bm.faces.new((v0, v1, v2, v3))
        rot = Euler((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), ang)).to_matrix().to_4x4()
        xf = Matrix.Translation((math.sin(ang) * dist * 0.5, math.cos(ang) * dist, z)) @ rot
        bmesh.ops.transform(bm, matrix=xf, verts=[v0, v1, v2, v3])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return mesh


def build_organic_pine_canopy_and_trees(col, mats):
    rng = random.Random(2026)
    spray_mesh = create_cedar_spray_mesh()
    spray_mesh.materials.append(mats["leaf_cedar"])

    curve_data = bpy.data.curves.new("OverhangBoughs", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.14
    curve_data.bevel_resolution = 4

    boughs = [
        [(-7.6, -5.8, 0.0), (-7.0, -5.2, 3.6), (-5.5, -4.6, 5.9), (-3.0, -4.4, 6.7), (-1.1, -4.2, 6.9)],
        [(-6.8, -5.1, 4.1), (-5.0, -4.5, 5.4), (-3.2, -4.3, 5.7)],
        [(-7.2, -5.3, 5.0), (-5.8, -5.0, 6.8), (-3.8, -4.8, 7.6), (-1.8, -4.7, 7.7)],
    ]
    foliage_pts = []
    for pts in boughs:
        sp = curve_data.splines.new("NURBS")
        sp.points.add(len(pts) - 1)
        for idx, pt in enumerate(pts):
            sp.points[idx].co = (*pt, 1.0)
        sp.use_endpoint_u = True
        for k in range(1, len(pts)):
            p0, p1 = Vector(pts[k - 1]), Vector(pts[k])
            for t in (0.25, 0.55, 0.85, 1.0):
                bp = p0.lerp(p1, t)
                if bp.z > 4.2:
                    for _ in range(7):
                        off = Vector((rng.uniform(-0.8, 0.8), rng.uniform(-0.6, 0.6), rng.uniform(-0.35, 0.35)))
                        foliage_pts.append((bp + off, rng.uniform(0.95, 1.55)))

    bough_obj = bpy.data.objects.new("Overhang_Pine_Trunk", curve_data)
    bough_obj.data.materials.append(mats["bark"])
    link_obj(bough_obj, col)

    for idx, (fp, sc) in enumerate(foliage_pts):
        fobj = bpy.data.objects.new(f"Overhang_Foliage_{idx}", spray_mesh)
        fobj.location = fp
        fobj.rotation_euler = (rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(0, math.pi * 2))
        fobj.scale = (sc, sc, sc)
        link_obj(fobj, col)

    # Background dense multi-tier Khasi pines framing the misty hills (eliminates bare ridge silhouette!)
    bg_tree_coords = [
        (-16.5, 13.5, 0.4, 1.35),
        (-12.0, 16.0, 0.7, 1.4),
        (-7.5, 17.8, 0.9, 1.45),
        (-2.5, 19.2, 1.1, 1.42),
        (2.8, 19.6, 1.15, 1.38),
        (7.5, 17.5, 0.9, 1.38),
        (12.8, 14.5, 0.6, 1.3),
        (16.5, 13.8, 0.5, 1.28),
    ]
    for tid, (tx, ty, tz, ts) in enumerate(bg_tree_coords):
        tr_curve = bpy.data.curves.new(f"BgPineTrunk_{tid}", type="CURVE")
        tr_curve.dimensions = "3D"
        tr_curve.bevel_depth = 0.18 * ts
        sp = tr_curve.splines.new("POLY")
        h = 10.5 * ts
        pts = [(tx, ty, tz), (tx + rng.uniform(-0.3, 0.3), ty, tz + h * 0.5), (tx + rng.uniform(-0.4, 0.4), ty, tz + h)]
        sp.points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            sp.points[i].co = (*p, 1.0)
        tobj = bpy.data.objects.new(f"BgPine_{tid}", tr_curve)
        tobj.data.materials.append(mats["bark"])
        link_obj(tobj, col)

        for tier in range(6):
            bz = tz + h * (0.45 + tier * 0.10)
            rad = (2.4 - tier * 0.25) * ts
            for b in range(6):
                ang = b * (math.pi * 2 / 6) + tier * 0.5
                so = bpy.data.objects.new(f"BgPineSpray_{tid}_{tier}_{b}", spray_mesh)
                so.location = (tx + math.cos(ang) * rad * 0.5, ty + math.sin(ang) * rad * 0.5, bz)
                so.scale = (1.8 * ts, 1.8 * ts, 1.5 * ts)
                so.rotation_euler = (0.15, 0, ang)
                link_obj(so, col)


# ==============================================================================
# MAIN SCENE ASSEMBLY
# ==============================================================================
def build_scene():
    clear_scene()
    mats = build_materials()

    c_env = get_col("Environment")
    c_arch = get_col("Shillong_Heritage_House")
    c_int = get_col("Interior_Furnishings")
    c_garden = get_col("Garden_Pots_And_Flora")
    c_lights = get_col("Lighting")

    # 1. Courtyard, Left Stepped Entrance, Right Terraced Driveway & Rolling Pine Ridges Backdrop
    make_box("Courtyard_Floor", (44.0, 32.0, 0.25), (0, -7.5, -0.125), c_env, mats["courtyard_moss"], bevel=0)
    # Left & center entry steps (x = -7.2 .. 1.55) matching photo stairs cleanly without burying plant rack!
    for s in range(3):
        make_box(f"Courtyard_Step_{s}", (8.8, 1.55 - s * 0.28, 0.16), (-2.8, -5.55 + s * 0.42, 0.08 + s * 0.14), c_env, mats["courtyard_moss"], bevel=0.015)

    bm_hill = bmesh.new()
    bmesh.ops.create_grid(bm_hill, x_segments=48, y_segments=40, size=100.0)
    for v in bm_hill.verts:
        x, y = v.co.x, v.co.y
        v.co.z = ((y - 9.0) * 0.26 + math.sin(x * 0.08) * math.cos(y * 0.08) * 3.8) if y > 9.0 else -0.4
    hmesh = bpy.data.meshes.new("Khasi_Hills_Terrain")
    bm_hill.to_mesh(hmesh)
    bm_hill.free()
    for p in hmesh.polygons:
        p.use_smooth = True
    hobj = bpy.data.objects.new("Khasi_Hills_Terrain", hmesh)
    hobj.location = (0, 24.0, 0.0)
    hobj.data.materials.append(mats["hills"])
    link_obj(hobj, c_env)

    # Neighboring Shillong roof edge on far right
    make_box("Neighbor_Wall", (4.5, 4.0, 3.2), (10.8, 2.8, 1.6), c_env, mats["plaster"], bevel=0.02)
    build_corrugated_roof_panel("Neighbor_Roof", 5.2, 2.6, (math.radians(22), 0.0, 0.0), (10.8, 1.5, 3.5), c_env, mats["maroon_roof"])

    # 2. HOUSE SHELL WITH REAL RECESSED INTERIOR ROOMS & PIERCED WALL OPENINGS!
    make_box("Left_Base_Plinth", (5.2, 7.6, 0.65), (-4.0, 1.0, 0.325), c_arch, mats["stone_retaining"], bevel=0.02)
    # Right terrace block (Khasi stone retaining wall) + solid ground wall directly behind terrace
    make_box("Right_Terrace_Block", (6.0, 8.6, 1.68), (4.2, 0.6, 0.84), c_arch, mats["stone_retaining"], bevel=0.02)
    make_box("Right_Terrace_Slab", (6.2, 8.8, 0.16), (4.2, 0.55, 1.72), c_arch, mats["concrete_balustrade"], bevel=0.02)
    make_box("Right_UnderSunroom_SolidWall", (5.1, 0.40, 1.35), (4.15, -2.95, 2.22), c_arch, mats["plaster"], bevel=0.015)

    # Signature Shillong oval-cutout concrete dado frieze along top face of retaining wall under terrace balustrade
    make_box("Terrace_Dado_Band", (5.25, 0.18, 0.24), (4.26, -3.72, 1.64), c_arch, mats["concrete_balustrade"], bevel=0.015)
    for oval_idx, ox in enumerate([2.05 + k * 0.44 for k in range(11)]):
        make_box(f"Terrace_OvalInset_{oval_idx}", (0.26, 0.05, 0.13), (ox, -3.80, 1.64), c_arch, mats["courtyard_moss"], bevel=0.04)

    # Interior room enclosures (back walls, side walls, ceilings) so windows look into REAL lit rooms!
    make_box("Left_BackWall", (5.0, 0.25, 4.9), (-3.9, 3.9, 3.0), c_arch, mats["interior_wall"])
    make_box("Left_SideOuter", (0.25, 6.4, 4.9), (-6.15, 0.9, 3.0), c_arch, mats["plaster"], bevel=0.015)
    make_box("Left_SideInner", (0.25, 6.4, 4.9), (-1.75, 0.9, 3.0), c_arch, mats["plaster"], bevel=0.015)
    make_box("Left_Ceiling", (4.6, 6.4, 0.18), (-3.95, 0.9, 5.42), c_arch, mats["interior_wall"])

    make_box("Right_BackWall", (5.2, 0.25, 3.4), (4.1, 3.6, 3.85), c_arch, mats["interior_wall"])
    make_box("Right_SideOuter", (0.25, 7.2, 3.8), (6.5, 0.35, 3.60), c_arch, mats["plaster"], bevel=0.015)
    make_box("Right_SideInner", (0.25, 7.2, 3.8), (1.85, 0.35, 3.60), c_arch, mats["plaster"], bevel=0.015)
    make_box("Right_Ceiling", (4.9, 6.8, 0.18), (4.15, 0.35, 5.38), c_arch, mats["interior_wall"])

    # Pierced Lower Left Bay Wall + Lower Bay Window + Positive-Pitch Drip Hood
    build_wall_with_opening("Lower_Left_Front", 4.5, 2.25, 0.22, 2.35, 1.38, 0.0, 0.05, (-3.95, -2.25, 1.72), 0.0, c_arch, mats["plaster"])
    build_window_bay("Lower_Bay_Win", 2.35, 1.38, (-3.95, -2.35, 1.77), 0.0, 3, c_arch, mats, with_curtain=True)
    build_corrugated_roof_panel("Lower_Bay_Hood", 3.1, 0.95, (math.radians(18), 0.0, 0.0), (-3.95, -2.55, 2.66), c_arch, mats["maroon_roof"])

    # Lower Recessed Entry Wall & White 6-Pane French Door
    build_wall_with_opening("Lower_Center_Front", 3.6, 2.3, 0.22, 1.15, 2.05, -0.35, -0.1, (0.0, -0.82, 1.68), 0.0, c_arch, mats["plaster"])
    build_window_bay("Lower_French_Door", 1.15, 2.05, (-0.35, -0.82, 1.58), 0.0, 2, c_arch, mats, with_curtain=False)
    make_box("Lower_Door_Step", (1.6, 0.9, 0.25), (-0.35, -1.15, 0.62), c_arch, mats["concrete_balustrade"], bevel=0.015)

    # Pierced Upper Left Wing Front Wall
    build_wall_with_opening("Upper_Left_Front", 4.5, 2.55, 0.22, 2.25, 1.72, 0.2, 0.12, (-3.95, -2.25, 4.18), 0.0, c_arch, mats["plaster"])
    build_window_bay("Upper_Left_Win", 2.25, 1.72, (-3.75, -2.28, 4.30), 0.0, 2, c_arch, mats, with_curtain=True)

    # Pierced Upper Right Wing 4-Bay Sun-Room Front Wall
    build_wall_with_opening("Upper_Right_Front", 4.8, 2.65, 0.22, 3.65, 1.62, 0.0, 0.12, (4.15, -3.08, 4.10), 0.0, c_arch, mats["plaster"])
    build_window_bay("Upper_Right_FrontWin", 3.65, 1.62, (4.15, -3.12, 4.22), 0.0, 4, c_arch, mats, with_curtain=True)

    # Assam-Type Vertical & Horizontal Timber Battens
    for bx in (-6.15, -4.95, -2.5, -1.72, 1.78, 2.22, 6.45):
        y_pos = -3.09 if bx > 1.7 else -2.26
        make_box(f"Batten_V_{bx:.1f}", (0.06, 0.05, 4.65 if bx < 1.7 else 2.65), (bx, y_pos, 3.05 if bx < 1.7 else 4.10), c_arch, mats["white_wood"], bevel=0.004)
    make_box("Belt_Course_Left", (4.5, 0.08, 0.11), (-3.95, -2.28, 2.86), c_arch, mats["white_wood"], bevel=0.008)
    make_box("Belt_Course_Right", (4.8, 0.08, 0.11), (4.15, -3.10, 2.84), c_arch, mats["white_wood"], bevel=0.008)

    # Central Recessed Upper Veranda Porch + Open French Doors (warm glowing interior room behind!)
    make_box("Upper_Center_BackWall", (3.8, 0.22, 2.75), (0.0, 2.6, 4.15), c_arch, mats["interior_wall"])
    make_box("Upper_Center_Floor", (4.0, 4.6, 0.18), (0.0, 0.2, 2.76), c_arch, mats["concrete_balustrade"], bevel=0.01)
    make_box("Upper_Center_WallL", (0.2, 4.2, 2.65), (-1.75, 0.3, 4.15), c_arch, mats["plaster"], bevel=0.01)
    make_box("Upper_Center_WallR", (0.2, 4.2, 2.65), (1.75, 0.3, 4.15), c_arch, mats["plaster"], bevel=0.01)

    # Veranda wall pierced for left window, open center doorway, right window (header tucked cleanly below veranda roof!)
    make_box("Veranda_TopHeader", (3.6, 0.18, 0.34), (0.0, -1.65, 5.00), c_arch, mats["plaster"])
    make_box("Veranda_SillL", (1.2, 0.18, 0.55), (-1.15, -1.65, 3.05), c_arch, mats["plaster"])
    make_box("Veranda_SillR", (1.2, 0.18, 0.55), (1.15, -1.65, 3.05), c_arch, mats["plaster"])
    build_window_bay("Veranda_WinL", 1.12, 1.65, (-1.12, -1.65, 4.18), 0.0, 2, c_arch, mats, with_curtain=True)
    build_window_bay("Veranda_WinR", 1.12, 1.65, (1.12, -1.65, 4.18), 0.0, 2, c_arch, mats, with_curtain=True)
    make_box("Entry_DoorFrameL", (0.07, 0.14, 2.2), (-0.52, -1.65, 3.92), c_arch, mats["white_wood"])
    make_box("Entry_DoorFrameR", (0.07, 0.14, 2.2), (0.52, -1.65, 3.92), c_arch, mats["white_wood"])
    make_box("Entry_Leaf_Open", (0.52, 0.05, 2.12), (0.38, -1.42, 3.88), c_arch, mats["white_wood"], rot=(0, 0, math.radians(-58)))
    # Aged brass lever handles on upper French door + lower courtyard door
    make_box("Handle_UpperDoor", (0.04, 0.13, 0.03), (0.24, -1.25, 3.85), c_arch, mats["brass"], bevel=0.005)
    make_box("Handle_LowerDoor", (0.035, 0.06, 0.14), (-0.28, -0.89, 1.55), c_arch, mats["brass"], bevel=0.004)

    # 3. CURVED HORSESHOE BALCONY, STAIRCASE & CAST-CONCRETE BALUSTRADES
    baluster_mesh = create_baluster_mesh()
    bm_balc = bmesh.new()
    segs, arc_r, cx_b, cy_b, bz = 20, 1.48, -0.35, -2.05, 2.75
    all_pts = [(-1.82, -1.55), (1.12, -1.55)] + [(cx_b + math.cos(math.pi * i / segs) * arc_r, cy_b - math.sin(math.pi * i / segs) * arc_r) for i in range(segs + 1)]
    tv = [bm_balc.verts.new((px, py, bz)) for px, py in all_pts]
    bv = [bm_balc.verts.new((px, py, bz - 0.18)) for px, py in all_pts]
    bm_balc.faces.new(tv)
    bm_balc.faces.new(bv[::-1])
    for i in range(len(all_pts)):
        ni = (i + 1) % len(all_pts)
        bm_balc.faces.new((bv[i], bv[ni], tv[ni], tv[i]))
    bmesh.ops.recalc_face_normals(bm_balc, faces=bm_balc.faces)
    balc_mesh = bpy.data.meshes.new("Curved_Balcony_Slab")
    bm_balc.to_mesh(balc_mesh)
    bm_balc.free()
    balc_obj = bpy.data.objects.new("Curved_Balcony_Slab", balc_mesh)
    balc_obj.data.materials.append(mats["concrete_balustrade"])
    add_bevel(balc_obj, 0.015)
    link_obj(balc_obj, c_arch)

    make_box("Balcony_Support_Col", (0.20, 0.20, 2.55), (-0.35, -3.35, 1.38), c_arch, mats["concrete_balustrade"], bevel=0.02)

    for i in range(0, segs + 1, 2):
        ang = math.pi * i / segs
        bx, by = cx_b + math.cos(ang) * (arc_r - 0.12), cy_b - math.sin(ang) * (arc_r - 0.12)
        if bx > 0.45 and by > -2.35:
            continue
        bo = bpy.data.objects.new(f"CurveBal_{i}", baluster_mesh)
        bo.location = (bx, by, bz + 0.02)
        bo.data.materials.append(mats["concrete_balustrade"])
        link_obj(bo, c_arch)

    arc_curve = bpy.data.curves.new("CurvedBalconyRail", type="CURVE")
    arc_curve.dimensions = "3D"
    arc_curve.bevel_depth = 0.08
    sp = arc_curve.splines.new("POLY")
    rail_pts = [(cx_b + math.cos(math.pi * i / segs) * (arc_r - 0.12), cy_b - math.sin(math.pi * i / segs) * (arc_r - 0.12), bz + 0.82) for i in range(4, segs + 1)]
    sp.points.add(len(rail_pts) - 1)
    for idx, rp in enumerate(rail_pts):
        sp.points[idx].co = (*rp, 1.0)
    rail_obj = bpy.data.objects.new("Curved_Balcony_Rail", arc_curve)
    rail_obj.data.materials.append(mats["concrete_balustrade"])
    link_obj(rail_obj, c_arch)

    for st in range(11):
        t = st / 10.0
        make_box(f"Stair_Tread_{st}", (1.18, 0.28, 0.16), (0.85, -4.55 + t * 2.45, 0.56 + t * 2.12), c_arch, mats["courtyard_moss"], bevel=0.01)

    stair_angle = math.atan2(2.12, 2.45)
    stair_len = math.hypot(2.45, 2.12)
    for side_x in (0.24, 1.44):
        make_box(f"Stair_Stringer_{side_x:.2f}", (0.14, stair_len, 0.22), (side_x, -3.32, 1.62), c_arch, mats["concrete_balustrade"], rot=(stair_angle, 0, 0), bevel=0.012)
        make_box(f"Stair_Handrail_{side_x:.2f}", (0.16, stair_len + 0.12, 0.11), (side_x, -3.32, 2.48), c_arch, mats["concrete_balustrade"], rot=(stair_angle, 0, 0), bevel=0.015)
        for bi in range(8):
            bt = (bi + 0.5) / 8.0
            bo = bpy.data.objects.new(f"StairBal_{side_x:.2f}_{bi}", baluster_mesh)
            bo.location = (side_x, -4.52 + bt * 2.4, 0.62 + bt * 2.12)
            bo.data.materials.append(mats["concrete_balustrade"])
            link_obj(bo, c_arch)

    for pid, ploc in enumerate([(0.24, -4.62, 0.55), (1.44, -4.62, 0.55), (1.58, -3.72, 1.68), (6.95, -3.72, 1.68)]):
        make_box(f"Terrace_Pier_{pid}", (0.28, 0.28, 1.12), (ploc[0], ploc[1], ploc[2] + 0.56), c_arch, mats["concrete_balustrade"], bevel=0.018)
        make_box(f"Terrace_PierCap_{pid}", (0.34, 0.34, 0.08), (ploc[0], ploc[1], ploc[2] + 1.15), c_arch, mats["concrete_balustrade"], bevel=0.015)

    build_balustrade_run("Front_Terrace_Bal", (1.68, -3.72), (6.88, -3.72), 1.72, baluster_mesh, c_arch, mats)

    for gx in (0.38, 0.52, 0.66, 0.80, 0.94, 1.08, 1.22):
        make_box(f"Gate_Bar_{gx:.2f}", (0.022, 0.022, 1.12), (gx, -4.62, 1.12), c_arch, mats["iron"], bevel=0.002)
    make_box("Gate_Rail_Top", (0.98, 0.03, 0.03), (0.80, -4.62, 1.62), c_arch, mats["iron"], bevel=0.002)
    make_box("Gate_Rail_Bot", (0.98, 0.03, 0.03), (0.80, -4.62, 0.72), c_arch, mats["iron"], bevel=0.002)

    # 4. TWIN MAROON GABLE ROOFS + SNAPPED VERANDA FASCIA
    build_pitched_wing_roof("LeftWingRoof", 4.9, 6.8, 5.48, (-3.95, 0.85), c_arch, mats, pitch=25.0)
    build_pitched_wing_roof("RightWingRoof", 5.2, 7.2, 5.44, (4.15, 0.45), c_arch, mats, pitch=25.0)

    # Central veranda sloping corrugated roof (+veranda_pitch tilts -Y DOWN toward camera cleanly!)
    veranda_pitch = 13.0
    veranda_len = 4.6
    vz_c, vy_c = 5.42, -0.35
    build_corrugated_roof_panel("Center_Veranda_Roof", 4.1, veranda_len, (math.radians(veranda_pitch), 0.0, 0.0), (0.0, vy_c, vz_c), c_arch, mats["maroon_roof"])
    front_eave_y = vy_c - math.cos(math.radians(veranda_pitch)) * (veranda_len * 0.5)
    front_eave_z = vz_c - math.sin(math.radians(veranda_pitch)) * (veranda_len * 0.5)
    make_box("Center_Veranda_Fascia", (4.1, 0.06, 0.13), (0.0, front_eave_y, front_eave_z - 0.05), c_arch, mats["white_wood"])
    for ri in range(7):
        rx = -1.65 + ri * 0.55
        make_box(f"Center_Rafter_{ri}", (0.055, veranda_len * 0.96, 0.09), (rx, vy_c, vz_c - 0.06), c_arch, mats["white_wood"], rot=(math.radians(veranda_pitch), 0, 0))

    make_box("Downspout_Right", (0.08, 0.08, 3.6), (6.45, -3.15, 3.55), c_arch, mats["maroon_roof"], bevel=0.02)
    make_box("Downspout_ElbowTop", (0.14, 0.10, 0.08), (6.48, -3.22, 5.32), c_arch, mats["maroon_roof"], rot=(0, math.radians(-35), 0), bevel=0.015)
    make_box("Downspout_ShoeBot", (0.12, 0.16, 0.09), (6.45, -3.22, 1.82), c_arch, mats["maroon_roof"], rot=(math.radians(32), 0, 0), bevel=0.015)
    for bz in (2.35, 3.45, 4.55):
        make_box(f"PipeBracket_{bz:.2f}", (0.12, 0.10, 0.045), (6.45, -3.13, bz), c_arch, mats["iron"], bevel=0.005)

    # Clerestory dark-wood ventilator louver strips below both main gables
    make_box("Left_Clerestory_Grille", (2.6, 0.12, 0.28), (-3.95, -2.28, 5.66), c_arch, mats["dark_wood"], bevel=0.006)
    make_box("Right_Clerestory_Grille", (3.2, 0.12, 0.28), (4.15, -3.08, 5.64), c_arch, mats["dark_wood"], bevel=0.006)

    # Vintage exterior wrought-iron sconces & terrace pier lanterns (frosted glass glows warm at Night!)
    sconce_locs = [
        ("VerandaL", (-0.72, -1.68, 4.48)),
        ("VerandaR", (0.72, -1.68, 4.48)),
        ("LowerDoor", (-0.35, -0.94, 2.52)),
        ("PierL", (1.58, -3.72, 3.02)),
        ("PierR", (6.95, -3.72, 3.02)),
    ]
    for sname, sloc in sconce_locs:
        make_box(f"SconceCap_{sname}", (0.20, 0.20, 0.05), (sloc[0], sloc[1], sloc[2] + 0.13), c_arch, mats["iron"], bevel=0.01)
        make_box(f"SconceGlass_{sname}", (0.14, 0.14, 0.18), sloc, c_arch, mats["sconce_glass"], bevel=0.025)
        make_box(f"SconceBase_{sname}", (0.16, 0.16, 0.04), (sloc[0], sloc[1], sloc[2] - 0.11), c_arch, mats["iron"], bevel=0.008)

    # Overhead Shillong residential service cable anchoring at upper-left eave
    wire_curve = bpy.data.curves.new("Shillong_ServiceWire", type="CURVE")
    wire_curve.dimensions = "3D"
    wire_curve.bevel_depth = 0.010
    wsp = wire_curve.splines.new("POLY")
    w_pts = [(-3.8, -2.1, 5.85), (-5.8, -4.0, 6.35), (-8.5, -7.2, 7.25), (-12.5, -11.5, 8.85)]
    wsp.points.add(len(w_pts) - 1)
    for i, wp in enumerate(w_pts):
        wsp.points[i].co = (*wp, 1.0)
    wobj = bpy.data.objects.new("Shillong_ServiceWire", wire_curve)
    wobj.data.materials.append(mats["iron"])
    link_obj(wobj, c_arch)

    # 5. FURNISHED WARM INTERIOR + SOFT CEILING AREA LIGHTS (no distracting floating orbs!)
    make_box("Interior_Floor_Upper", (11.5, 6.2, 0.12), (0.1, 0.8, 2.84), c_int, mats["interior_floor"], bevel=0.005)
    make_box("Interior_Floor_Lower", (5.0, 5.6, 0.12), (-3.8, 0.8, 0.68), c_int, mats["interior_floor"], bevel=0.005)

    for lid, lpos in enumerate([(-3.8, -0.8, 4.25), (0.0, 0.25, 4.25), (4.15, -1.25, 4.25), (-3.95, -0.95, 1.95)]):
        ldata = bpy.data.lights.new(name=f"IntLight_{lid}", type="POINT")
        ldata.shadow_soft_size = 0.55
        ldata.energy = 260.0
        ldata.color = (1.0, 0.72, 0.36)
        lobj = bpy.data.objects.new(name=f"IntLight_{lid}", object_data=ldata)
        lobj.location = lpos
        # Hide bare light emitter sphere from glass transmission/glossy rays so curtains & walls glow cleanly!
        lobj.visible_glossy = False
        lobj.visible_transmission = False
        link_obj(lobj, c_lights)

    # Single small classic brass porch lantern in the open central gallery doorway
    make_box("Porch_Lantern_Stem", (0.03, 0.03, 0.45), (-0.1, -0.5, 4.95), c_int, mats["iron"], bevel=0.002)
    make_box("Porch_Lantern_Glow", (0.14, 0.14, 0.22), (-0.1, -0.5, 4.65), c_int, mats["lamp_glow"], bevel=0.02)

    make_box("Interior_Sofa", (2.2, 0.85, 0.72), (4.1, -1.2, 3.25), c_int, mats["dark_wood"], bevel=0.04)
    make_box("Interior_Table", (1.3, 0.7, 0.42), (-3.6, -0.7, 3.08), c_int, mats["interior_floor"], bevel=0.02)

    # 6. BOTANICAL GARDEN — LUSH FULL GERANIUM POTS ON 3-TIER WROUGHT-IRON RACK, WHITE SHRUB & PINE CANOPY
    rng = random.Random(77)
    pot_tc = create_pot_template("Pot_Terracotta_Mesh", mats["pot_terracotta"])
    pot_tl = create_pot_template("Pot_Teal_Mesh", mats["pot_teal"])

    leaf_variants = [
        create_leaf_cluster_mesh(f"LeafCluster_{k}", leaf_count=76, spread_r=0.27, spread_h=0.24, leaf_len=0.16, leaf_w=0.088, seed=10 + k)
        for k in range(3)
    ]
    for lm in leaf_variants:
        lm.materials.append(mats["leaf_deep"])

    bloom_red = create_flower_umbel_mesh("Blooms_Red", umbel_count=15, spread=0.21, petal_sz=0.044, seed=31)
    bloom_red.materials.append(mats["flower_red"])
    bloom_pink = create_flower_umbel_mesh("Blooms_Pink", umbel_count=15, spread=0.21, petal_sz=0.042, seed=32)
    bloom_pink.materials.append(mats["flower_pink"])
    bloom_white = create_flower_umbel_mesh("Blooms_White", umbel_count=14, spread=0.20, petal_sz=0.038, seed=33)
    bloom_white.materials.append(mats["flower_white"])
    bloom_choices = [bloom_red, bloom_pink, bloom_red, bloom_white]

    def create_soil_disc_mesh():
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=14, radius1=0.135, radius2=0.142, depth=0.04)
        mesh = bpy.data.meshes.new("Pot_Soil_Disc")
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(mats["soil"])
        return mesh

    soil_mesh = create_soil_disc_mesh()

    def place_potted_plant(idx, loc, scale, pot_mesh):
        root = bpy.data.objects.new(f"FlowerPot_{idx}", pot_mesh)
        root.location = loc
        root.scale = (scale, scale, scale)
        link_obj(root, c_garden)

        so = bpy.data.objects.new(f"PotSoil_{idx}", soil_mesh)
        so.parent = root
        so.location = (0, 0, 0.245)
        link_obj(so, c_garden)

        lo = bpy.data.objects.new(f"PotLeaves_{idx}", rng.choice(leaf_variants))
        lo.parent = root
        lo.location = (0, 0, 0.25)
        lo.rotation_euler = (0, 0, rng.uniform(0, math.pi * 2))
        link_obj(lo, c_garden)

        fo = bpy.data.objects.new(f"PotBlooms_{idx}", rng.choice(bloom_choices))
        fo.parent = root
        fo.location = (0, 0, 0.42)
        fo.rotation_euler = (0, 0, rng.uniform(0, math.pi * 2))
        link_obj(fo, c_garden)

    # Wrought-iron 3-tier stepped shelf rails on the right retaining wall (x = 1.65..6.85)
    for rack_z, rack_y in ((0.14, -4.35), (0.68, -4.15), (1.22, -3.95)):
        make_box(f"PlantRack_Bar_{rack_z:.2f}", (5.3, 0.04, 0.04), (4.25, rack_y, rack_z), c_garden, mats["iron"], bevel=0.002)
    for post_x in (1.7, 3.4, 5.1, 6.8):
        make_box(f"PlantRack_Post_{post_x:.1f}", (0.035, 0.035, 1.35), (post_x, -4.15, 0.68), c_garden, mats["iron"], bevel=0.002)

    pot_idx = 0
    for row_z, row_y in ((0.06, -4.35), (0.64, -4.15), (1.18, -3.95)):
        for px in [1.75 + k * 0.48 for k in range(11)]:
            pmesh = pot_tc if row_z > 0.3 or rng.random() > 0.25 else pot_tl
            place_potted_plant(pot_idx, (px + rng.uniform(-0.04, 0.04), row_y + rng.uniform(-0.03, 0.03), row_z), rng.uniform(1.0, 1.22), pmesh)
            pot_idx += 1

    # Pots rising neatly beside the staircase + right retaining wall stairs
    for st in range(7):
        t = st / 6.0
        px = 0.05 if st < 3 else 1.55
        place_potted_plant(pot_idx, (px, -4.3 + t * 1.9, 0.56 + t * 1.35), rng.uniform(0.95, 1.15), pot_tl if st % 2 == 0 else pot_tc)
        pot_idx += 1

    # Small teal pots lined on the upper curved concrete balcony sill
    for bx in (-1.35, -0.98, -0.58, -0.18):
        place_potted_plant(pot_idx, (bx, -3.12, 2.77), 0.72, pot_tl)
        pot_idx += 1

    # Lush front courtyard flower pots flanking the left steps (z matches concrete step tops cleanly!)
    for fx, fy, fz in [(-5.1, -4.85, 0.36), (-4.1, -5.15, 0.22), (-3.1, -5.50, 0.08), (-1.9, -4.90, 0.36), (-0.7, -5.52, 0.08), (0.15, -5.15, 0.22)]:
        place_potted_plant(pot_idx, (fx, fy, fz), rng.uniform(1.12, 1.42), pot_tl if fx < -1.0 else pot_tc)
        pot_idx += 1

    # Dense billowing left garden flowering shrub
    bush_leaf_mesh = create_leaf_cluster_mesh("Bush_Leaf_Tuft", leaf_count=72, spread_r=0.42, spread_h=0.40, leaf_len=0.15, leaf_w=0.07, seed=55)
    bush_leaf_mesh.materials.append(mats["leaf_deep"])
    bush_bloom_mesh = create_flower_umbel_mesh("Bush_White_Umbel", umbel_count=20, spread=0.30, petal_sz=0.032, seed=56)
    bush_bloom_mesh.materials.append(mats["flower_white"])

    bush_center = Vector((-4.5, -3.55, 1.52))
    for i in range(62):
        ang = rng.uniform(0, math.pi * 2)
        rad = rng.uniform(0.05, 1.25)
        bz = rng.uniform(-0.90, 1.25)
        pos = bush_center + Vector((math.cos(ang) * rad, math.sin(ang) * rad * 0.72, bz))
        bo = bpy.data.objects.new(f"BushTuft_{i}", bush_leaf_mesh)
        bo.location = pos
        bo.rotation_euler = (rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(0, math.pi * 2))
        sc = rng.uniform(1.05, 1.55)
        bo.scale = (sc, sc, sc)
        link_obj(bo, c_garden)
        fl = bpy.data.objects.new(f"BushBloom_{i}", bush_bloom_mesh)
        fl.location = pos + Vector((0, -0.16, 0.10))
        fl.rotation_euler = (rng.uniform(-0.4, 0.4), 0, rng.uniform(0, math.pi * 2))
        link_obj(fl, c_garden)

    build_organic_pine_canopy_and_trees(c_garden, mats)

    # 7. WORLD SKY & CAMERA FLYTHROUGH (Pulled back cleanly so full twin maroon roofs + stairs fit!)
    world = bpy.data.worlds.new("Shillong_World")
    world.use_nodes = True
    bpy.context.scene.world = world
    wnt = world.node_tree
    wnt.nodes.clear()
    out_w = wnt.nodes.new("ShaderNodeOutputWorld")
    bg_w = wnt.nodes.new("ShaderNodeBackground")
    sky_w = wnt.nodes.new("ShaderNodeTexSky")
    sky_w.sky_type = "MULTIPLE_SCATTERING"
    sky_w.sun_disc = True
    sky_w.air_density = 1.2
    sky_w.aerosol_density = 1.3
    sky_w.ground_albedo = 0.24
    wnt.links.new(sky_w.outputs["Color"], bg_w.inputs["Color"])
    wnt.links.new(bg_w.outputs["Background"], out_w.inputs["Surface"])

    target = bpy.data.objects.new("Cam_Target", None)
    target.location = (0.1, -0.8, 3.35)
    link_obj(target, c_env)

    cam_curve_data = bpy.data.curves.new("Flythrough_Path", type="CURVE")
    cam_curve_data.dimensions = "3D"
    sp_c = cam_curve_data.splines.new("NURBS")
    # Wider hero framing capturing FULL twin pitched maroon roofs + overhanging pines + terraced flower pots!
    cam_pts = [
        (-2.6, -15.6, 2.35),   # Frame 1: Reference-inspired low courtyard three-quarter angle
        (0.4, -14.8, 2.75),    # Frame 16: Center sweep across terracotta pots & curved balcony
        (4.2, -14.2, 3.25),    # Frame 32: Three-quarter architectural sweep past right terrace
        (8.6, -14.5, 4.10),    # Frame 48: Elevated panoramic view showing both wings + Shillong hills
    ]
    sp_c.points.add(len(cam_pts) - 1)
    for i, cp in enumerate(cam_pts):
        sp_c.points[i].co = (*cp, 1.0)
    sp_c.use_endpoint_u = True
    sp_c.order_u = 4

    cam_path = bpy.data.objects.new("Flythrough_Path", cam_curve_data)
    link_obj(cam_path, c_env)

    cam_data = bpy.data.cameras.new("Hero_Cam")
    cam_data.lens = 28.0
    cam_data.sensor_width = 36.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = target
    cam_data.dof.aperture_fstop = 7.1
    cam_obj = bpy.data.objects.new("Hero_Cam", cam_data)
    link_obj(cam_obj, c_env)
    bpy.context.scene.camera = cam_obj

    c_follow = cam_obj.constraints.new(type="FOLLOW_PATH")
    c_follow.target = cam_path
    c_follow.use_fixed_location = True
    c_track = cam_obj.constraints.new(type="TRACK_TO")
    c_track.target = target
    c_track.track_axis = "TRACK_NEGATIVE_Z"
    c_track.up_axis = "UP_Y"

    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 32
    c_follow.offset_factor = 0.0
    c_follow.keyframe_insert(data_path="offset_factor", frame=1)
    c_follow.offset_factor = 1.0
    c_follow.keyframe_insert(data_path="offset_factor", frame=32)
    if cam_obj.animation_data and cam_obj.animation_data.action:
        for layer in cam_obj.animation_data.action.layers:
            for strip in layer.strips:
                for ch_bag in strip.channelbags:
                    for fc in ch_bag.fcurves:
                        for kp in fc.keyframe_points:
                            kp.interpolation = "BEZIER"

    porch_ldata = bpy.data.lights.new(name="Porch_Light", type="POINT")
    porch_ldata.energy = 120.0
    porch_ldata.color = (1.0, 0.74, 0.42)
    porch_ldata.shadow_soft_size = 0.35
    porch_lobj = bpy.data.objects.new(name="Porch_Light", object_data=porch_ldata)
    porch_lobj.location = (0.0, -2.0, 4.35)
    link_obj(porch_lobj, c_lights)

    # 8. VOLUMETRIC ATMOSPHERIC MIST CUBE + MOTIVATED DAY & NIGHT LIGHT-RAY SPOTLIGHTS
    def create_aimed_spot(name, loc, aim_pt, spot_deg=48.0, blend=0.38, color=(1.0, 0.9, 0.75), energy=1000.0, radius=0.18):
        ld = bpy.data.lights.new(name=name, type="SPOT")
        ld.energy = energy
        ld.color = color
        ld.spot_size = math.radians(spot_deg)
        ld.spot_blend = blend
        ld.shadow_soft_size = radius
        lo = bpy.data.objects.new(name=name, object_data=ld)
        lo.location = loc
        direction = (Vector(aim_pt) - Vector(loc)).normalized()
        lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        link_obj(lo, c_lights)
        return lo

    # Daytime crepuscular sunbeams backlighting through upper-left cedar needles & gable ridge into mist volume!
    create_aimed_spot("Sun_GodRays", (-11.5, 2.5, 11.2), (1.8, -5.2, 1.2), spot_deg=52.0, blend=0.30, color=(1.0, 0.88, 0.62), energy=145000.0, radius=0.06)
    # Nighttime silvery-blue moonbeam through upper-left pine canopy
    create_aimed_spot("Moon_RayCaster", (-11.5, 1.8, 11.2), (1.2, -4.8, 1.4), spot_deg=56.0, blend=0.38, color=(0.45, 0.66, 1.0), energy=0.0, radius=0.14)
    # Nighttime tight warm doorway, lower French door, & pier lantern volumetric cones
    create_aimed_spot("Porch_RaySpot", (0.0, -0.75, 4.80), (0.3, -3.5, 0.75), spot_deg=42.0, blend=0.35, color=(1.0, 0.72, 0.36), energy=0.0, radius=0.10)
    create_aimed_spot("LowerDoor_RaySpot", (-0.35, -0.94, 2.45), (-0.35, -3.2, 0.35), spot_deg=44.0, blend=0.38, color=(1.0, 0.72, 0.36), energy=0.0, radius=0.08)
    create_aimed_spot("Terrace_Pier_Spot_L", (1.58, -3.72, 2.86), (2.45, -4.25, 0.35), spot_deg=38.0, blend=0.32, color=(1.0, 0.70, 0.34), energy=0.0, radius=0.07)
    create_aimed_spot("Terrace_Pier_Spot_R", (6.95, -3.72, 2.86), (5.55, -4.15, 0.35), spot_deg=38.0, blend=0.32, color=(1.0, 0.70, 0.34), energy=0.0, radius=0.07)
    create_aimed_spot("Garden_Accent_Spot", (-4.1, -4.6, 3.8), (-4.4, -3.4, 0.9), spot_deg=46.0, blend=0.45, color=(1.0, 0.76, 0.42), energy=0.0, radius=0.14)

    # Bounding scatter volume kept ahead of camera (y = -12.8..+10.2) so shadows stay ultra-crisp!
    bm_v = bmesh.new()
    bmesh.ops.create_cube(bm_v, size=1.0)
    vm = bpy.data.meshes.new("Shillong_Mist_Volume")
    bm_v.to_mesh(vm)
    bm_v.free()
    m_vol = bpy.data.materials.new("Shillong_Mist_Mat")
    m_vol.use_nodes = True
    vnt = m_vol.node_tree
    vnt.nodes.clear()
    vout = vnt.nodes.new("ShaderNodeOutputMaterial")
    vp = vnt.nodes.new("ShaderNodeVolumePrincipled")
    vp.name = "Mist_Volume"
    vp.inputs["Color"].default_value = (0.86, 0.91, 0.98, 1.0)
    vp.inputs["Density"].default_value = 0.008
    vp.inputs["Anisotropy"].default_value = 0.62
    vnt.links.new(vp.outputs[0], vout.inputs["Volume"])
    vm.materials.append(m_vol)
    vobj = bpy.data.objects.new("Shillong_Mist_Volume", vm)
    vobj.location = (1.0, -1.3, 5.4)
    vobj.scale = (34.0, 23.0, 12.0)
    vobj.display_type = "BOUNDS"
    link_obj(vobj, c_env)
    mats["mist_volume"] = m_vol

    # 9. BLENDER 5.2 COMPOSITOR BLOOM (photographic sunlight & lantern glow)
    try:
        sc = bpy.context.scene
        ctree = bpy.data.node_groups.new("Avana_Comp", "CompositorNodeTree")
        if not any(s.in_out == "OUTPUT" for s in ctree.interface.items_tree if s.item_type == "SOCKET"):
            ctree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        rl = ctree.nodes.new("CompositorNodeRLayers")
        gl = ctree.nodes.new("CompositorNodeGlare")
        gl.inputs["Type"].default_value = "Bloom"
        gl.inputs["Quality"].default_value = "High"
        gl.inputs["Threshold"].default_value = 1.15
        gl.inputs["Strength"].default_value = 0.22
        gl.inputs["Size"].default_value = 0.58
        gout = ctree.nodes.new("NodeGroupOutput")
        ctree.links.new(gl.inputs["Image"], rl.outputs["Image"])
        ctree.links.new(gout.inputs[0], gl.outputs["Image"])
        sc.compositing_node_group = ctree
        sc.render.use_compositing = True
    except Exception as exc:
        print(f"COMPOSITOR_SKIPPED: {exc}")

    return mats, sky_w, bg_w, c_lights


def apply_mood(mood, sky_w, bg_w, c_lights, mats=None):
    scene = bpy.context.scene
    curtain_emit = 0.0
    sconce_emit = 0.0
    vol_density = 0.012
    vol_aniso = 0.72
    vol_color = (0.94, 0.95, 0.98, 1.0)

    if mood == "day":
        curtain_emit = 0.0
        sconce_emit = 0.0
        vol_density = 0.0055
        vol_aniso = 0.64
        vol_color = (0.98, 0.94, 0.84, 1.0)
        sky_w.sun_elevation = math.radians(22.0)
        sky_w.sun_rotation = math.radians(136.0)
        sky_w.air_density = 0.98
        sky_w.aerosol_density = 0.75
        bg_w.inputs["Strength"].default_value = 0.60
        scene.view_settings.exposure = -0.86
        for obj in c_lights.objects:
            if obj.type != "LIGHT":
                continue
            if obj.name == "Sun_GodRays":
                obj.data.energy = 165000.0
            elif obj.name in ("Moon_RayCaster", "Porch_RaySpot", "LowerDoor_RaySpot", "Terrace_Pier_Spot_L", "Terrace_Pier_Spot_R", "Garden_Accent_Spot"):
                obj.data.energy = 0.0
            elif "IntLight" in obj.name:
                obj.data.energy = 120.0
            else:
                obj.data.energy = 35.0
    elif mood == "night":
        curtain_emit = 1.85
        sconce_emit = 18.0
        vol_density = 0.022
        vol_aniso = 0.60
        vol_color = (0.76, 0.84, 0.98, 1.0)
        sky_w.sun_elevation = math.radians(-8.5)
        sky_w.sun_rotation = math.radians(118.0)
        sky_w.air_density = 1.85
        sky_w.aerosol_density = 1.4
        bg_w.inputs["Strength"].default_value = 0.16
        scene.view_settings.exposure = 0.36
        for obj in c_lights.objects:
            if obj.type != "LIGHT":
                continue
            if obj.name == "Sun_GodRays":
                obj.data.energy = 0.0
            elif obj.name == "Moon_RayCaster":
                obj.data.energy = 48000.0
            elif obj.name == "Porch_RaySpot":
                obj.data.energy = 4600.0
            elif obj.name == "LowerDoor_RaySpot":
                obj.data.energy = 2100.0
            elif obj.name in ("Terrace_Pier_Spot_L", "Terrace_Pier_Spot_R"):
                obj.data.energy = 2400.0
            elif obj.name == "Garden_Accent_Spot":
                obj.data.energy = 900.0
            elif "IntLight" in obj.name:
                obj.data.energy = 1450.0
            else:
                obj.data.energy = 380.0

    if mats:
        if "curtain" in mats and mats["curtain"].node_tree:
            princ = mats["curtain"].node_tree.nodes.get("Curtain_Princ")
            if princ and "Emission Strength" in princ.inputs:
                princ.inputs["Emission Strength"].default_value = curtain_emit
        if "sconce_glass" in mats and mats["sconce_glass"].node_tree:
            bsdf_sc = mats["sconce_glass"].node_tree.nodes.get("Principled BSDF")
            if bsdf_sc and "Emission Strength" in bsdf_sc.inputs:
                bsdf_sc.inputs["Emission Strength"].default_value = sconce_emit
        if "mist_volume" in mats and mats["mist_volume"].node_tree:
            vp = mats["mist_volume"].node_tree.nodes.get("Mist_Volume")
            if vp:
                vp.inputs["Density"].default_value = vol_density
                vp.inputs["Anisotropy"].default_value = vol_aniso
                vp.inputs["Color"].default_value = vol_color


def main():
    args = parse_args()
    os.makedirs(args.out, exist_ok=True)
    setup_cycles(samples=args.samples, width=args.width, height=args.height)
    mats, sky_w, bg_w, c_lights = build_scene()

    blend_path = os.path.join(os.path.dirname(__file__), "shillong_villa.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"SAVED_BLEND: {blend_path}")

    scene = bpy.context.scene
    if args.mode == "save":
        return

    if args.mode == "lookdev":
        for mood, frame in (("day", 12), ("night", 18)):
            apply_mood(mood, sky_w, bg_w, c_lights, mats)
            scene.frame_set(frame)
            out_file = os.path.join(args.out, f"lookdev_detail_{mood}.png")
            scene.render.filepath = out_file
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"RENDERED_LOOKDEV {mood} f{frame}: {time.time() - t0:.2f}s -> {out_file}")
    elif args.mode == "posters":
        for mood, frame in (("day", 14), ("night", 14)):
            apply_mood(mood, sky_w, bg_w, c_lights, mats)
            scene.frame_set(frame)
            out_file = os.path.join(args.out, f"poster-{mood}.png")
            scene.render.filepath = out_file
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"RENDERED_POSTER {mood}: {time.time() - t0:.2f}s -> {out_file}")
    elif args.mode in ("seq_day", "seq_night"):
        mood = "day" if args.mode == "seq_day" else "night"
        apply_mood(mood, sky_w, bg_w, c_lights, mats)
        frames_dir = os.path.join(args.out, mood)
        os.makedirs(frames_dir, exist_ok=True)
        for f in range(1, 33):
            scene.frame_set(f)
            scene.render.filepath = os.path.join(frames_dir, f"frame_{f:02d}.png")
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"{mood.upper()} FRAME {f:02d}/32: {time.time() - t0:.2f}s")


if __name__ == "__main__":
    main()
