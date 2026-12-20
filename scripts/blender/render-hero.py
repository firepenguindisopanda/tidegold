"""Path-traced (Cycles) hero render of the real product models, used as the poster the page shows while
the live 3D scene loads (it then fades into the live scene, see .stage__poster in src/styles.css).

Run with:  npm run render-hero              (final: 2304 x 1536, 256 samples)
or:        blender -b -P scripts/blender/render-hero.py -- --draft   (quick look: 768 x 512)

Inputs:
  model-inputs/blender/{bottle,bag,rock,sprig}.glb   from build-bottle.py, build-bag.py, build-rock.py,
                                                     and the site's sprig (uncompressed copy)
  model-inputs/art/bag-atlas.png                     the site's own bag artwork (src/lib/textures.js)
  public/textures/bag-normal.webp                    crumpled paper (npm run textures -- bag)
  model-inputs/polyhaven/hdri/studio_small_09_2k.hdr Poly Haven, CC0 (reflections only)
Writes model-inputs/renders/hero.png; `npm run posters` turns it into the web images.

The layout is the live hero's (HeroScene.jsx): bottle, bag and sprig where the live scene puts them,
everything in the site's coordinates (y up, front +z) converted to Blender's z-up.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = lambda *parts: os.path.join(ROOT, *parts)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DRAFT = '--draft' in ARGS
OUT = P('model-inputs', 'renders', 'hero-draft.png' if DRAFT else 'hero.png')

# from HeroScene.jsx / dims.js
BOTTLE_POS, BOTTLE_SPIN, BOTTLE_SCALE = (-1.02, 0.0, 0.42), -0.16, 0.6
BAG_POS, BAG_SPIN = (0.55, 0.0, -0.12), -0.14
SPRIG_POS, SPRIG_SPIN, SPRIG_SCALE = (1.45, 0.0, 1.0), 0.25, 1.3


def site(x, y, z):
    return Vector((x, -z, y))


def hex_lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    root = bpy.data.objects.new(os.path.basename(path), None)
    bpy.context.scene.collection.objects.link(root)
    for o in roots:
        o.parent = root
    return root, [o for o in new if o.type == 'MESH']


def nodes_of(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    return nt, bsdf, out


def image_node(nt, path, colour=True):
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(path, check_existing=True)
    n.image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    n.interpolation = 'Cubic'
    return n


# ------------------------------------------------------------------ materials

def bag_material():
    mat = bpy.data.materials.new('Kraft bag')
    nt, bsdf, _ = nodes_of(mat)
    art = image_node(nt, P('model-inputs', 'art', 'bag-atlas.png'))
    nrm_img = image_node(nt, P('public', 'textures', 'bag-normal.webp'), colour=False)
    # the bag's UVs are stored for three.js canvas textures (v = 0 at the bottom of the bag after the
    # glTF flip); Blender's importer flips them once more, so flip v back here
    uvn = nt.nodes.new('ShaderNodeUVMap')
    flip = nt.nodes.new('ShaderNodeMapping')
    flip.inputs['Location'].default_value = (0, 1, 0)
    flip.inputs['Scale'].default_value = (1, -1, 1)
    nt.links.new(uvn.outputs['UV'], flip.inputs['Vector'])
    nt.links.new(flip.outputs['Vector'], art.inputs['Vector'])
    nt.links.new(flip.outputs['Vector'], nrm_img.inputs['Vector'])
    nrm = nt.nodes.new('ShaderNodeNormalMap')
    nrm.inputs['Strength'].default_value = 1.1
    nt.links.new(art.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(nrm_img.outputs['Color'], nrm.inputs['Color'])
    nt.links.new(nrm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Roughness'].default_value = 0.82
    bsdf.inputs['Sheen Weight'].default_value = 0.2    # paper fibres catch grazing light
    return mat


def brighten(objs, k):
    """The sprig's scanned colour has shading baked in; lift it as the site does (colour x 1.5)."""
    for o in objs:
        for slot in o.material_slots:
            nt = slot.material.node_tree
            bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
            link = next((l for l in nt.links if l.to_socket == bsdf.inputs['Base Color']), None)
            if not link:
                continue
            hsv = nt.nodes.new('ShaderNodeHueSaturation')
            hsv.inputs['Value'].default_value = k
            nt.links.new(link.from_socket, hsv.inputs['Color'])
            nt.links.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])


# ------------------------------------------------------------------ scene

def place(root, pos, spin, scale=1.0):
    root.location = site(*pos)
    root.rotation_euler = (0, 0, spin)
    root.scale = (scale, scale, scale)


def area_light(name, pos, target, size, power, colour):
    data = bpy.data.lights.new(name, 'AREA')
    data.shape = 'RECTANGLE'
    data.size, data.size_y = size
    data.energy = power
    data.color = colour[:3]
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = site(*pos)
    obj.rotation_euler = (site(*target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    return obj


def plane(name, size, loc, rot, mat):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[1], 1)
    o.data.materials.append(mat)
    return o


def backdrop_material():
    """Deep teal studio paper, darker toward the edges, with the warm haze of the photo upper left."""
    mat = bpy.data.materials.new('Backdrop')
    nt, bsdf, out = nodes_of(mat)
    nt.nodes.remove(bsdf)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    grad = nt.nodes.new('ShaderNodeTexGradient')
    grad.gradient_type = 'SPHERICAL'
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Location'].default_value = (0.08, 0.32, 0)
    mapping.inputs['Scale'].default_value = (1.7, 2.4, 1)
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = hex_lin('#021617')
    ramp.color_ramp.elements[1].color = hex_lin('#0d4644')
    ramp.color_ramp.elements[0].position = 0.05
    ramp.color_ramp.elements[1].position = 0.75
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 3.0
    noise.inputs['Detail'].default_value = 3.0
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'OVERLAY'
    mix.inputs['Factor'].default_value = 0.18
    emit = nt.nodes.new('ShaderNodeEmission')
    emit.inputs['Strength'].default_value = 4.0
    nt.links.new(tc.outputs['Generated'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], grad.inputs['Vector'])
    nt.links.new(grad.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], mix.inputs['A'])
    nt.links.new(noise.outputs['Color'], mix.inputs['B'])
    # the amber haze of the photo, upper left
    hmap = nt.nodes.new('ShaderNodeMapping')
    # the camera sees about x 0.36-0.64, y 0.27-0.64 of this big plane; centre the haze upper left
    hmap.inputs['Location'].default_value = (-0.38 * 3.2, -0.66 * 3.2, 0)
    hmap.inputs['Scale'].default_value = (3.2, 3.2, 1)
    haze = nt.nodes.new('ShaderNodeTexGradient')
    haze.gradient_type = 'SPHERICAL'
    hcol = nt.nodes.new('ShaderNodeMix')
    hcol.data_type = 'RGBA'
    hcol.blend_type = 'ADD'
    hcol.inputs['B'].default_value = hex_lin('#b8660c')
    nt.links.new(tc.outputs['Generated'], hmap.inputs['Vector'])
    nt.links.new(hmap.outputs['Vector'], haze.inputs['Vector'])
    soft = nt.nodes.new('ShaderNodeMath')            # soft falloff, no visible edge
    soft.operation = 'POWER'
    soft.inputs[1].default_value = 2.6
    nt.links.new(haze.outputs['Fac'], soft.inputs[0])
    nt.links.new(soft.outputs[0], hcol.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], hcol.inputs['A'])
    nt.links.new(hcol.outputs['Result'], emit.inputs['Color'])
    nt.links.new(emit.outputs[0], out.inputs[0])
    return mat


def water_material():
    mat = bpy.data.materials.new('Water')
    nt, bsdf, _ = nodes_of(mat)
    bsdf.inputs['Base Color'].default_value = hex_lin('#032b29')
    bsdf.inputs['Roughness'].default_value = 0.08
    bsdf.inputs['IOR'].default_value = 1.33
    wave = nt.nodes.new('ShaderNodeTexNoise')
    wave.inputs['Scale'].default_value = 2.2
    wave.inputs['Detail'].default_value = 6
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.25
    nt.links.new(wave.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def use_gpu(scene):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'ONEAPI', 'HIP', 'METAL'):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == kind]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == kind
            scene.cycles.device = 'GPU'
            print('render: GPU', kind, [d.name for d in gpus])
            return
    scene.cycles.device = 'CPU'
    print('render: CPU')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # products
    bottle_root, _ = import_glb(P('model-inputs', 'blender', 'bottle.glb'))   # printed, own material
    place(bottle_root, BOTTLE_POS, BOTTLE_SPIN, BOTTLE_SCALE)

    bag_root, bag = import_glb(P('model-inputs', 'blender', 'bag.glb'))
    for o in bag:
        o.data.materials.clear()
        o.data.materials.append(bag_material())
    place(bag_root, BAG_POS, BAG_SPIN)

    sprig_root, sprig = import_glb(P('model-inputs', 'blender', 'sprig.glb'))
    brighten(sprig, 1.5)
    place(sprig_root, SPRIG_POS, SPRIG_SPIN, SPRIG_SCALE)

    import_glb(P('model-inputs', 'blender', 'rock.glb'))

    # set: water out to a teal studio backdrop
    plane('Water', (60, 40), site(0, -0.74, -8), (0, 0, 0), water_material())
    plane('Backdrop', (46, 22), site(0, 4, -14), (math.radians(90), 0, 0), backdrop_material())

    # light: HDRI for reflections, then the photo's lighting: warm key upper left, teal rim, soft fill
    world = bpy.data.worlds.new('Studio')
    scene.world = world
    world.use_nodes = True
    wn = world.node_tree
    env = wn.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(P('model-inputs', 'polyhaven', 'hdri', 'studio_small_09_2k.hdr'))
    bg = wn.nodes['Background']
    bg.inputs['Strength'].default_value = 0.35
    wn.links.new(env.outputs['Color'], bg.inputs['Color'])

    area_light('Key', (-5.5, 5.2, 4.2), (0.2, 0.9, 0), (4.5, 3.5), 2300, hex_lin('#ffeedd'))
    rim = area_light('Rim', (5.5, 3.2, -4.5), (0.4, 1.0, 0), (2.5, 5.0), 900, hex_lin('#8fe6d6'))
    rim.visible_glossy = False          # or the water mirrors it as a bright patch
    area_light('Fill', (1.5, 1.4, 7.5), (0.2, 0.9, 0), (3.0, 3.0), 260, hex_lin('#fff1dc'))
    area_light('Top', (0.5, 7.5, 1.0), (0.2, 0.0, 0.2), (6.0, 6.0), 500, hex_lin('#fff4e0'))

    # camera: tight on the products, a little left of square-on and just above the stone
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.sensor_fit = 'VERTICAL'
    cam_data.angle = math.radians(24)
    cam_data.dof.use_dof = True
    cam_data.dof.aperture_fstop = 5.6
    cam = bpy.data.objects.new('Camera', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    target = site(0.25, 1.08, 0.15)
    az, el, dist = -0.14, 0.1, 7.8
    cam.location = target + site(dist * math.sin(az) * math.cos(el), dist * math.sin(el), dist * math.cos(az) * math.cos(el))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.dof.focus_distance = (site(0.0, 1.0, 0.3) - cam.location).length

    # render
    scene.render.engine = 'CYCLES'
    use_gpu(scene)
    scene.cycles.samples = 64 if DRAFT else 256
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.render.resolution_x, scene.render.resolution_y = (768, 512) if DRAFT else (2304, 1536)
    # Khronos PBR Neutral keeps printed brand colours true (made for product renders)
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.view_settings.exposure = -1.1
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = OUT
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print('render: wrote', OUT)


main()
