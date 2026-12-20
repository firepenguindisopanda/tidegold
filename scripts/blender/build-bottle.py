"""Turns the TideGold Liquid bottle mesh (model-inputs/user/liquid-bottle-mesh.blend, an AI-generated
sculpt) into the finished, printed bottle: model-inputs/blender/bottle.glb.

Run with:  npm run blender   (or: blender -b -P scripts/blender/build-bottle.py)

1. Clean: the body is meant to be perfectly round, so every vertex of the body is put back on the mesh's
   own average outline at its height (removes the lumps, keeps the moulded rings). The ribbed cap and
   neck are kept as sculpted.
2. Proportions: the straight part of the body is shortened so height : width matches the product photo
   (about 2.65 : 1; the sculpt is 3.06 : 1). Shoulder, neck and cap keep their own shape.
3. Size: body radius 0.5, standing on y = 0 (the site's bottle units; the site scales it by 0.6).
4. Reduced to about 60k triangles, smooth shaded.
5. Unwrapped round the bottle (u = 0.5 at the front, v = height) and painted: deep teal body, darker cap,
   and the site's own crisp label artwork (model-inputs/art/label.png and label-foil.png, exported from
   src/lib/textures.js) printed just under the shoulder, with the gold foil as metal.
"""
import math
import os

import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = lambda *parts: os.path.join(ROOT, *parts)
SRC = P('model-inputs', 'user', 'liquid-bottle-mesh.blend')
OUT = P('model-inputs', 'blender', 'bottle.glb')

# heights in the sculpt's own units (it stands from z = -1 to 1; measured with a radius profile)
Z_STRAIGHT = (-0.80, 0.47)   # plain cylinder between the two moulded rings: safe to shorten
Z_SHOULDER = 0.585           # straight wall ends, shoulder starts
Z_NECK = 0.712               # above this: neck ring and cap, kept as sculpted
PHOTO_BODY = 4.0             # photo: base to shoulder = 4.0 x body radius
TARGET_FACES = 60000
TEX = 4096
BODY, CAP = '#0a4a46', '#073f3b'
LABEL_H = 1.02               # label height for a body of radius 0.5 (as the site's label art)


def srgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)] + [1.0], dtype=np.float32)


def main():
    bpy.ops.wm.open_mainfile(filepath=SRC)
    obj = bpy.data.objects['geometry_0']
    me = obj.data
    me.transform(obj.matrix_world)
    obj.matrix_world.identity()

    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float64)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)
    zmin = co[:, 2].min()
    body = co[(co[:, 2] > -0.6) & (co[:, 2] < 0.4)]
    cx, cy = body[:, 0].mean(), body[:, 1].mean()
    x, y, z = co[:, 0] - cx, co[:, 1] - cy, co[:, 2]
    r = np.hypot(x, y)

    # 1. the sculpt's own outline: outer radius per height, lightly smoothed
    NB = 500
    edges = np.linspace(zmin, Z_NECK, NB + 1)
    idx = np.clip(np.digitize(z, edges) - 1, 0, NB - 1)
    prof = np.zeros(NB)
    for b in range(NB):
        rb = r[(idx == b) & (z < Z_NECK)]
        prof[b] = np.percentile(rb, 92) if len(rb) else np.nan
    prof = np.where(np.isnan(prof), np.nanmedian(prof), prof)
    prof = np.array([np.median(prof[max(0, b - 2):b + 3]) for b in range(NB)])
    # read the outline smoothly between bin centres (a stepped lookup terraces the sloping shoulder)
    centres = (edges[:-1] + edges[1:]) / 2
    target = np.interp(z, centres, prof)
    on_wall = (z < Z_NECK) & (np.abs(r - target) < 0.025)
    scale_r = np.where(on_wall, target / np.maximum(r, 1e-9), 1.0)
    x, y = x * scale_r, y * scale_r
    radius = float(np.median(prof[(edges[:-1] > -0.6) & (edges[:-1] < 0.4)]))

    # 2. shorten the straight body to the photo's proportions
    cut = (Z_SHOULDER - zmin) - PHOTO_BODY * radius
    a, b = Z_STRAIGHT
    k = (b - a - cut) / (b - a)
    z = np.where(z <= a, z, np.where(z <= b, a + (z - a) * k, z - cut))

    # 3. site units: body radius 0.5, base on 0
    s = 0.5 / radius
    co = np.stack([x * s, y * s, (z - zmin) * s], axis=1)
    me.vertices.foreach_set('co', co.ravel())
    me.update()
    height = float(co[:, 2].max())
    shoulder_y = (Z_SHOULDER - cut - zmin) * s
    neck_y = (Z_NECK - cut - zmin) * s
    print(f'bottle: radius {radius:.4f} -> 0.5, cut {cut:.3f}, height {height:.3f} (h:w {height:.2f}), shoulder {shoulder_y:.3f}, cap from {neck_y:.3f}')

    # 4. reduce and shade
    dec = obj.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = TARGET_FACES / len(me.polygons)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=dec.name)
    me = obj.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(40))

    # 5a. unwrap: u round the bottle (0.5 at the front, site +z = Blender -y), v up the height
    uv = me.uv_layers.new(name='UVMap')
    nl = len(me.loops)
    vi = np.empty(nl, dtype=np.int64)
    me.loops.foreach_get('vertex_index', vi)
    vco = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', vco)
    vco = vco.reshape(-1, 3)
    p = vco[vi]
    u = 0.5 + np.arctan2(p[:, 0], -p[:, 1]) / (2 * math.pi)
    v = p[:, 2] / height
    # faces that straddle the back seam: lift their low side past 1 (the texture repeats)
    start = np.empty(len(me.polygons), dtype=np.int64)
    total = np.empty(len(me.polygons), dtype=np.int64)
    me.polygons.foreach_get('loop_start', start)
    me.polygons.foreach_get('loop_total', total)
    for f in np.nonzero(total)[0]:
        sl = slice(start[f], start[f] + total[f])
        fu = u[sl]
        if fu.max() - fu.min() > 0.5:
            u[sl] = np.where(fu < 0.5, fu + 1, fu)
    uv.data.foreach_set('uv', np.stack([u, v], axis=1).ravel())

    # 5b. paint (pixel rows run bottom-up in Blender, as v does)
    rows = np.arange(TEX) / TEX * height
    colour = np.tile(srgb(BODY), (TEX, TEX, 1))
    colour[rows >= neck_y] = srgb(CAP)
    mr = np.zeros((TEX, TEX, 4), dtype=np.float32)
    mr[..., 0] = 1.0
    mr[..., 1] = 0.42           # satin HDPE
    mr[..., 3] = 1.0
    mr[rows >= neck_y, 1] = 0.5

    label_top = shoulder_y - 0.012
    r0 = int((label_top - LABEL_H) / height * TEX)
    r1 = int(label_top / height * TEX)

    def load(name, w, h):
        img = bpy.data.images.load(P('model-inputs', 'art', name))
        img.scale(w, h)
        a = np.empty(w * h * 4, dtype=np.float32)
        img.pixels.foreach_get(a)
        return a.reshape(h, w, 4)

    art = load('label.png', TEX, r1 - r0)
    al = art[..., 3:4]
    colour[r0:r1] = art * al + colour[r0:r1] * (1 - al)
    colour[r0:r1, :, 3] = 1.0
    foil = load('label-foil.png', TEX, r1 - r0)
    mr[r0:r1, :, 1] = foil[..., 1]
    mr[r0:r1, :, 2] = foil[..., 2]

    def save(name, px, colour_space):
        img = bpy.data.images.new(name, TEX, TEX, alpha=False)
        img.colorspace_settings.name = colour_space
        img.pixels.foreach_set(px.ravel())
        img.filepath_raw = P('model-inputs', 'art', name + '.png')
        img.file_format = 'PNG'
        img.save()
        return img

    col_img = save('bottle-colour', colour, 'sRGB')
    mr_img = save('bottle-mr', mr, 'Non-Color')

    mat = bpy.data.materials.new('TideGold Liquid')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexImage')
    tc.image = col_img
    tm = nt.nodes.new('ShaderNodeTexImage')
    tm.image = mr_img
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(tm.outputs['Color'], sep.inputs[0])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    bsdf.inputs['Coat Weight'].default_value = 0.25
    bsdf.inputs['Coat Roughness'].default_value = 0.3
    me.materials.clear()
    me.materials.append(mat)

    obj.name = 'Bottle'
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_texcoords=True, export_normals=True,
                              export_materials='EXPORT', export_image_format='AUTO', export_animations=False)
    print(f'bottle: {len(me.polygons)} faces, label {label_top - LABEL_H:.3f} to {label_top:.3f}, wrote {OUT}')


main()
