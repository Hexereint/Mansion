"""Drapes the sleeve of one character with Blender's cloth: python sleeve.py <id> <out.npz>
A tube of cloth, cut a little too long, lies on an arm that bends to the way a torch is held. What it settles into is turned back to
the straight arm that everything is bound to. y runs down the arm to the wrist at 0, x is the back of the hand, z the thumb's side."""
import sys, os; import numpy as np, bpy
from mathutils import Matrix, Vector
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# up, fore: length of the bones. r: radius of the sleeve at places along the arm, 0 at the shoulder and 1 at the wrist. end: how far short of the wrist it stops, and how wide it is there across the two axes
C = {'rationalist': dict(up=.275, fore=.275, r=[(-.12, .030), (-.05, .055), (0, .060), (.25, .057), (.5, .053), (.75, .046), (1, .040)], end=(.040, .0322, .0380), arm=(.043, .036, .024), long=.13, stiff=9, fat=.0012),
     'stranger': dict(up=.287, fore=.248, r=[(-.12, .034), (-.05, .064), (0, .069), (.25, .068), (.5, .063), (.75, .056), (1, .049)], end=(.022, .0400, .0450), arm=(.050, .043, .030), long=.09, stiff=26, fat=.0025),
     'coward': dict(up=.239, fore=.249, r=[(-.12, .030), (-.05, .050), (0, .054), (.25, .053), (.5, .050), (.75, .046), (1, .041)], end=(.046, .0300, .0345), arm=(.040, .034, .022), long=.13, stiff=18, fat=.002)}
RINGS, SEG = 96, 56; BENT = np.radians(72)
def bend_w(y, fore): return sm(-.055, .055, y + fore)   # how much of a point goes with the forearm
def pose(p, fore, a, back=False):
    """turns the forearm about the elbow, about x, thumb side toward the shoulder; back: undoes it"""
    w = bend_w(p[:, 1] if not back else back_y, fore)[:, None] if not back else None; e = np.array([0, -fore, 0]); c, s = np.cos(a), np.sin(a); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); return p * (1 - w) + ((p - e) @ R.T + e) * w
def tube(c):
    L = c['up'] + c['fore']; y1 = -c['end'][0]; y0 = -L - .045; v = np.linspace(0, 1, RINGS); y = y0 + (y1 - y0) * v; k = [q[0] for q in c['r']]; r = np.interp((y + L) / L, k, [q[1] for q in c['r']]); j = sm(-.11, -.022, y - y1); a = np.arange(SEG) / SEG * 2 * np.pi
    rx, rz = r * (1 - j) + c['end'][1] * j, r * (1 - j) + c['end'][2] * j; P = np.stack([np.cos(a)[None] * rx[:, None], np.repeat(y[:, None], SEG, 1), np.sin(a)[None] * rz[:, None]], -1); return P, y
def main(id, out):
    c = C[id]; fore = c['fore']; P, y = tube(c); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.fps = 24; s.frame_end = 66
    F = [(j * SEG + i, (j + 1) * SEG + i, (j + 1) * SEG + (i + 1) % SEG, j * SEG + (i + 1) % SEG) for j in range(RINGS - 1) for i in range(SEG)]
    def mesh(n, v, f): m = bpy.data.meshes.new(n); m.from_pydata(np.asarray(v).tolist(), [], f); m.update(); o = bpy.data.objects.new(n, m); s.collection.objects.link(o); return o
    ad = bpy.data.armatures.new('a'); rig = bpy.data.objects.new('a', ad); s.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    for n, a, b in (('up', -fore - c['up'], -fore), ('fore', -fore, 0)): e = ad.edit_bones.new(n); e.head, e.tail = (0, a, 0), (0, b, 0); e.roll = 0
    ad.edit_bones['fore'].parent = ad.edit_bones['up']; bpy.ops.object.mode_set(mode='OBJECT'); pb = rig.pose.bones['fore']; pb.rotation_mode = 'AXIS_ANGLE'; ax = ad.bones['fore'].matrix_local.to_3x3().inverted() @ Vector((1, 0, 0))
    for fr in range(1, 33): k = sm(3, 32, fr); pb.rotation_axis_angle = (BENT * float(k), *ax); pb.keyframe_insert('rotation_axis_angle', frame=fr)
    def bind(o, y): g = [o.vertex_groups.new(name=n) for n in ('up', 'fore')]; w = bend_w(y, fore); [(g[0].add([i], float(1 - q), 'REPLACE'), g[1].add([i], float(q), 'REPLACE')) for i, q in enumerate(w)]; m = o.modifiers.new('a', 'ARMATURE'); m.object = rig
    # the arm inside
    n = 40; ya = np.linspace(-fore - c['up'] - .06, .03, n); ra = np.interp(ya, [-fore - c['up'], -fore, 0], c['arm']); a = np.arange(24) / 24 * 2 * np.pi; A = np.stack([np.cos(a)[None] * ra[:, None], np.repeat(ya[:, None], 24, 1), np.sin(a)[None] * ra[:, None]], -1).reshape(-1, 3)
    arm = mesh('arm', A, [(j * 24 + i, (j + 1) * 24 + i, (j + 1) * 24 + (i + 1) % 24, j * 24 + (i + 1) % 24) for j in range(n - 1) for i in range(24)]); bind(arm, A[:, 1]); arm.modifiers.new('c', 'COLLISION'); arm.collision.thickness_outer = .002; arm.collision.cloth_friction = 12
    rng = np.random.default_rng({'rationalist': 3, 'stranger': 8, 'coward': 5}[id]); q = P.reshape(-1, 3); t = np.repeat((y - y[0]) / (y[-1] - y[0]), SEG); th = np.tile(np.arange(SEG) / SEG * 2 * np.pi, RINGS); wob = sum(rng.normal() * np.sin(k * th + t * w + rng.uniform(0, 6.3)) for k, w in ((1, 40), (2, 55), (1, 75), (3, 30), (2, 95))) * .0009 * np.minimum(sm(0, .12, t), sm(1, .93, t)); q = q.copy(); q[:, [0, 2]] *= (1 + wob / .05)[:, None]
    o = mesh('sleeve', q, F); bind(o, q[:, 1]); pin = o.vertex_groups.new(name='pin'); [pin.add(list(range(j * SEG, j * SEG + SEG)), w, 'REPLACE') for j, w in [(k, 1. if k < 7 else .5 - .05 * (k - 7)) for k in range(15)] + [(RINGS - 1 - k, 1.) for k in range(5)]]
    m = o.modifiers.new('c', 'CLOTH'); k = m.settings; k.quality = 5; k.use_pressure = True; k.uniform_pressure_force = .22; k.mass = .12; k.tension_stiffness = k.compression_stiffness = 14; k.shear_stiffness = 5; k.bending_stiffness = c['stiff'] * .012; k.tension_damping = k.compression_damping = 8; k.shear_damping = 6; k.air_damping = 2; k.vertex_group_mass = 'pin'; k.pin_stiffness = 2; k.shrink_min = -c['long']
    k.effector_weights.gravity = .5; z = m.collision_settings; z.collision_quality = 2; z.distance_min = .0025; z.use_self_collision = True; z.self_distance_min = c['fat']; m.point_cache.frame_start, m.point_cache.frame_end = 1, 66
    for fr in range(1, 67): s.frame_set(fr)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); W = np.array([v.co for v in ev.vertices]); w = bend_w(q[:, 1], fore)
    # back to the straight arm, each point with the turn it was given
    ca, sa = np.cos(BENT), np.sin(BENT); R = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]); e = np.array([0, -fore, 0]); B = np.empty_like(W)
    for i, (x, k) in enumerate(zip(W, w)): M = np.eye(3) * (1 - k) + R * k; B[i] = np.linalg.solve(M, x - e * k + R @ e * k - 0 * e)
    # folds that ran into each other are eased apart, most at the elbow
    for _ in range(4): e = np.concatenate([B[SEG:2 * SEG], B, B[-2 * SEG:-SEG]]).reshape(RINGS + 2, SEG, 3); g = B.reshape(RINGS, SEG, 3); a = (e[:-2] + e[2:] + np.roll(g, 1, 1) + np.roll(g, -1, 1)) / 4; k = (.12 + .40 * np.exp(-((y + fore) / .05) ** 2))[:, None, None] * (np.arange(RINGS) % (RINGS - 1) > 0)[:, None, None]; B = (g + (a - g) * k).reshape(-1, 3)
    np.savez(out, bind=B.reshape(RINGS, SEG, 3), posed=W.reshape(RINGS, SEG, 3), w=w.reshape(RINGS, SEG)); print(id, 'sleeve', B.min(0).round(3), B.max(0).round(3))
if __name__ == '__main__': main(*sys.argv[1:3])
