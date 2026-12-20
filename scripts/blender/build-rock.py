"""Turns the Poly Haven scan "namaqualand_boulder_05" (CC0, polyhaven.com) into the stone the products
stand on, and exports it to model-inputs/blender/rock.glb (then `npm run models` compresses it).

Run with:  npm run blender   (this script runs after build-bottle.py and build-bag.py)
or:        blender -b -P scripts/blender/build-rock.py

The scan has a gently domed top. The dome is pressed flat (keeping all the scanned surface detail),
the rock is scaled to the old slab's footprint (6.6 x 3.6, same proportions as the scan), the top is
put at y = 0 and small pads under the products are levelled so they stand without floating.
"""
import math
import os

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'model-inputs', 'polyhaven', 'boulder', 'namaqualand_boulder_05_4k.gltf')
OUT = os.path.join(ROOT, 'model-inputs', 'blender', 'rock.glb')

WIDTH = 6.6                  # along x, as the old slab
CENTRE = (0.15, 0.1)         # where the old slab sat (site x, site z)
# product footprints in site coordinates (x, z, radius): bottle, bag (see HeroScene.jsx)
PADS = [(-1.02, 0.42, 0.42), (0.55, -0.12, 1.05)]


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def solve(a, b):
    """Gaussian elimination for the small least-squares system."""
    n = len(b)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(m[r][c]))
        m[c], m[p] = m[p], m[c]
        for r in range(n):
            if r != c:
                f = m[r][c] / m[c][c]
                for k in range(c, n + 1):
                    m[r][k] -= f * m[c][k]
    return [m[i][n] / m[i][i] for i in range(n)]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    obj = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    obj.data.transform(obj.matrix_world)
    obj.matrix_world.identity()
    mesh = obj.data
    vs = mesh.vertices
    mn = Vector((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
    mx = Vector((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
    cx, cy = (mn.x + mx.x) / 2, (mn.y + mx.y) / 2

    # 1. fit a smooth dome z = a + bx + cy + dx^2 + exy + fy^2 to the upward-facing top
    top = [v for v in vs if v.normal.z > 0.6 and v.co.z > mx.z - 0.16]
    rows = [[1, v.co.x - cx, v.co.y - cy, (v.co.x - cx) ** 2, (v.co.x - cx) * (v.co.y - cy), (v.co.y - cy) ** 2] for v in top]
    ata = [[sum(r[i] * r[j] for r in rows) for j in range(6)] for i in range(6)]
    atb = [sum(r[i] * v.co.z for r, v in zip(rows, top)) for i in range(6)]
    k = solve(ata, atb)
    dome = lambda x, y: k[0] + k[1] * x + k[2] * y + k[3] * x * x + k[4] * x * y + k[5] * y * y
    peak = max(dome(v.co.x - cx, v.co.y - cy) for v in top)
    print(f'rock: {len(top)} top vertices, dome peak {peak:.3f}, scan top {mx.z:.3f}')

    # 2. press the middle of the dome flat. The push fades out toward the rim and down the sides, so
    #    the edges keep the scan's own rounded fall-off (pushing them too stretches their texture).
    z_side = mx.z - 0.2
    hx, hy = (mx.x - mn.x) / 2, (mx.y - mn.y) / 2
    for v in vs:
        rim = math.hypot((v.co.x - cx) / hx, (v.co.y - cy) / hy)
        w = smoothstep(z_side, z_side + 0.12, v.co.z) * (1 - smoothstep(0.45, 0.85, rim))
        if w > 0:
            v.co.z += min(peak - dome(v.co.x - cx, v.co.y - cy), 0.05) * w

    # 3. scale to the slab's width, top at z = 0, centred where the slab was (site z = -blender y)
    s = WIDTH / (mx.x - mn.x)
    flat_top = sorted(v.co.z for v in vs)[int(len(vs) * 0.995)]
    for v in vs:
        v.co = Vector(((v.co.x - cx) * s + CENTRE[0], (v.co.y - cy) * s - CENTRE[1], (v.co.z - flat_top) * s))

    # 4. level a pad under each product: pull the surface toward its local average height
    for (px, pz, r) in PADS:
        by = -pz
        near = [v for v in vs if (v.co.x - px) ** 2 + (v.co.y - by) ** 2 < (r * 1.4) ** 2 and v.co.z > -0.6]
        if not near:
            continue
        level = sorted(v.co.z for v in near)[int(len(near) * 0.8)]
        for v in near:
            d = math.hypot(v.co.x - px, v.co.y - by)
            # only the top surface: leave the rock's sides alone
            w = (1 - smoothstep(r * 0.7, r * 1.4, d)) * smoothstep(level - 0.25, level - 0.1, v.co.z)
            v.co.z += (level - v.co.z) * w * 0.85
    # products stand on y = 0: lift so the levelled pads sit there
    pad_levels = []
    for (px, pz, r) in PADS:
        near = [v.co.z for v in vs if (v.co.x - px) ** 2 + (v.co.y + pz) ** 2 < (r * 0.5) ** 2]
        pad_levels.append(sorted(near)[int(len(near) * 0.7)])
    lift = -sum(pad_levels) / len(pad_levels)
    for v in vs:
        v.co.z += lift
    mesh.update()
    zs = [v.co.z for v in vs]
    print(f'rock: scale {s:.3f}, height {max(zs) - min(zs):.3f}, top {max(zs):.3f}, bottom {min(zs):.3f}')

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_texcoords=True, export_normals=True,
                              export_materials='EXPORT', export_image_format='JPEG', export_animations=False)
    print('rock: wrote', OUT)


main()
