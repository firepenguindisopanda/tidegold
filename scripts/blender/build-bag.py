"""Turns the TideGold Soil bag mesh (model-inputs/user/soil-bag-mesh.blend, an AI-generated sculpt)
into the site's bag: model-inputs/blender/bag.glb. `npm run models` then compresses it.

Run with:  npm run blender   (or: blender -b -P scripts/blender/build-bag.py)

1. Size: H = 2.46 tall (BAG in src/lib/dims.js), same proportions as the sculpt, standing on y = 0.
2. Reduced to about 90k triangles, smooth shaded; every fold of the sculpt is kept.
3. Unwrapped for the site's bag artwork (bagAtlas in src/lib/textures.js), which is one strip round the
   bag: u = 0.5 is the centre of the front, 0 / 1 the centre of the back, v = height / H. Front and back
   are projected straight on, so the print is not bent by the folds; the gussets get the strips between.
"""
import os

import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'model-inputs', 'user', 'soil-bag-mesh.blend')
OUT = os.path.join(ROOT, 'model-inputs', 'blender', 'bag.glb')

# must match BAG in src/lib/dims.js
W, H, D, R = 1.8, 2.46, 0.724, 0.2
P = 4 * (W / 2 - R) + 2 * (D - 2 * R) + 4 * (np.pi * R / 2)
TARGET_FACES = 90000


def main():
    bpy.ops.wm.open_mainfile(filepath=SRC, use_scripts=False)
    obj = next(o for o in bpy.data.objects if o.type == 'MESH')
    me = obj.data
    me.transform(obj.matrix_world)
    obj.matrix_world.identity()

    # 1. size
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    lo, hi = co.min(0), co.max(0)
    s = H / (hi[2] - lo[2])
    co = (co - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * s
    me.vertices.foreach_set('co', co.ravel())
    me.update()
    print('bag: size', np.ptp(co, axis=0).round(3))

    # 2. reduce
    bpy.context.view_layer.objects.active = obj
    dec = obj.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = TARGET_FACES / len(me.polygons)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    me = obj.data
    me.shade_smooth()

    # 3. unwrap. Site axes: x = x, y (up) = z, z (front) = -y
    n = len(me.vertices)
    co = np.empty(n * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(n, 3)
    x, y, z = co[:, 0], co[:, 2], -co[:, 1]
    NB = 60                                        # half width and half depth at each height, smoothed
    b = np.clip((y / H * NB).astype(int), 0, NB - 1)
    half = lambda a: np.convolve(np.pad([np.abs(a[b == k]).max() for k in range(NB)], 3, 'edge'), np.ones(7) / 7, 'valid')
    centres = (np.arange(NB) + 0.5) / NB * H
    hw, hd = half(x), half(z)

    assert all(p.loop_total == 3 for p in me.polygons)
    vi = np.empty(len(me.loops), dtype=np.int64)
    me.loops.foreach_get('vertex_index', vi)
    tri = vi.reshape(-1, 3)                        # triangles, in loop order
    fx, fy, fz = x[tri].mean(1), y[tri].mean(1), z[tri].mean(1)
    w, d = np.interp(fy, centres, hw), np.interp(fy, centres, hd)
    side = np.abs(fx) - (w - 0.35 * d) > 0.5 * np.abs(fz)
    X, Y, Z = x[tri], y[tri], z[tri]
    strip = 0.25 - (W / 2) / P                     # half the width of a gusset strip
    front_u, back_u = 0.5 + X / P, 1.0 - X / P     # the back runs past 1: the artwork repeats
    sgn = np.sign(fx)[:, None]
    side_u = 0.5 + sgn * 0.25 - sgn * Z / (D / 2) * strip
    u = np.where(side[:, None], side_u, np.where(fz[:, None] >= 0, front_u, back_u))
    # Blender's exporter flips v; the site's canvas textures expect v = height / H in the file
    uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', np.stack([u, 1.0 - Y / H], axis=2).ravel())

    me.materials.clear()
    obj.name = 'Bag'
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True,
                              export_texcoords=True, export_normals=True, export_materials='NONE',
                              export_animations=False)
    print(f'bag: {len(me.polygons)} faces, {side.mean():.0%} gusset, wrote {OUT}')


main()
