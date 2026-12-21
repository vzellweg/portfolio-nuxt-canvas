"""blender --factory-startup -b /path/to/neurodevelopment.blend -P scripts/neuro.py"""
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc

objects = bpy.data.objects
brain = objects["Brain"].data
poses = [
    ("Vesicles3", "prosencephalon", "rhombencephalon"),
    ("Vesicles5", "optic-vesicle", "spinal-cord"),
    ("Hemispheres", "cerebral-hemispheres", "optic-cup"),
    ("HemispheresToBrainFinal1",),
    ("HemispheresToBrainFinal2",),
    ("HemispheresToBrainFinal3",),
    ("BrainFinal", "cerebellum"),
]

# Resample once in the shared body coordinates. Join the dorsal seam and
# collapse the two end rings so the morph stays closed in every pose.
cols, rows = 64, 136
uv = [p.vector[:] for p in brain.attributes["bodyCoordinates"].data]
triangles = [p.vertices[:] for p in brain.polygons]
surface = BVHTree.FromPolygons(uv, triangles, all_triangles=True)


def bind(x, y):
    point, _, face, _ = surface.find_nearest((x, y, 0))
    ids = triangles[face]
    return ids, poly_3d_calc([uv[i] for i in ids], point)


# Extra rings near the head, where the hemispheres expand.
rings = np.interp(np.linspace(0, 1, rows + 1), [0, .24, .57, .85, 1], [-3, -.8, 1.5, 2.75, 3])
bindings = [bind(x, y) for y in rings[1:-1] for x in np.linspace(-1, 1, cols, endpoint=False)]
ids, weights = map(np.array, zip(bind(0, -3), *bindings, bind(0, 3)))


def vertex(i, j):
    if j == 0:
        return 0
    if j == rows:
        return len(ids) - 1
    return 1 + (j - 1) * cols + i % cols


faces = []
for row in range(rows):
    for col in range(cols):
        a, b, c, d = (vertex(col + i, row + j) for i, j in [(0, 0), (1, 0), (1, 1), (0, 1)])
        if a != b:
            faces.append((a, c, b))
        if c != d:
            faces.append((a, d, c))


def smooth(data, steps):
    grid = data[1:-1].reshape(rows - 1, cols, -1)
    for _ in range(steps):
        along = np.concatenate([data[:1, None].repeat(cols, 1), grid, data[-1:, None].repeat(cols, 1)])
        grid[:] = .5 * grid + .125 * (along[:-2] + along[2:] + np.roll(grid, 1, 1) + np.roll(grid, -1, 1))
        data[0], data[-1] = grid[[0, -1]].mean(axis=1)
    return data


def region_mask(points, stage, region):
    mesh = objects[f"RegionPatch__{stage}__{region}"].data
    tree = BVHTree.FromPolygons([p.co for p in mesh.vertices], [p.vertices[:] for p in mesh.polygons])
    distance = np.array([tree.find_nearest(p)[3] for p in points])
    return smooth((distance < np.ptp(points, axis=0).max() * .003).astype(float)[:, None], 4)[:, 0]


def unit(v):
    return v / np.linalg.norm(v, axis=1)[:, None]


def pack(points, indices, masks=()):
    # Bake soft contact shadows into the moving surface.
    mesh = bpy.data.meshes.new("Preview")
    mesh.from_pydata(points.tolist(), [], indices)
    mesh.update()
    normals = np.array([p.normal[:] for p in mesh.vertices])
    tree = BVHTree.FromPolygons(points, indices, all_triangles=True)
    rng = np.random.default_rng(8)
    samples = unit(rng.normal(size=(80, 3)))
    ao = np.array([sum(tree.ray_cast(p + .001 * n, ray, .46)[0] is not None
                       for ray in unit(samples + n)) / len(samples)
                   for p, n in zip(points, normals)])
    if indices is faces:
        normals = unit(smooth(normals, 4))
        ao = smooth(ao[:, None], 6)[:, 0]
    data = np.zeros((len(points), 12), dtype=np.uint8)
    data[:, :6] = np.round(points * 32767).astype("<i2").view("u1").reshape(-1, 6)
    data[:, 6] = np.round(ao * 255)
    data[:, 8:11] = np.round(normals * 127).astype("i1")
    for i, mask in enumerate(masks):
        data[:, 7 + i * 4] = np.round(mask * 255)
    return data.tobytes()


def frame(points, angle):
    c, s = np.cos(angle), np.sin(angle)
    rotation = np.array([[0, c, -s], [0, s, c], [1, 0, 0]])
    rotated = points @ rotation.T
    center = (rotated.max(0) + rotated.min(0)) / 2
    scale = .89 / np.linalg.norm(rotated - center, axis=1).max()
    return lambda v: (v @ rotation.T - center) * scale


def header(count, indices):
    return np.array([count, len(indices) * 3], dtype="<u4").tobytes() + np.array(indices, dtype="<u2").tobytes()


output = bytearray(header(len(ids), faces))
for (stage, *regions), angle in zip(poses, [1.08, 1.04, 1.04, .84, .56, .27, .04]):
    source = np.array([p.co[:] for p in brain.shape_keys.key_blocks[stage].data])
    points = (source[ids] * weights[:, :, None]).sum(1)
    masks = [region_mask(points, stage, region) for region in regions]
    points = smooth(points, 10)
    transform = frame(points, angle)
    output.extend(pack(transform(points), faces, masks))

for region in ["diencephalon", "mesencephalon"]:
    obj = objects["InternalRegion__BrainFinal__" + region]
    obj.modifiers.new("Round", "SUBSURF").levels = 1
    mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    points = np.array([(obj.matrix_world @ p.co)[:] for p in mesh.vertices])
    indices = [t.vertices[:] for t in mesh.loop_triangles]
    output.extend(header(len(points), indices))
    output.extend(pack(transform(points), indices))

(Path(__file__).resolve().parents[1] / "public/neuro.bin").write_bytes(output)
