"""Builds one arm of one character: hand, cuff and sleeve on a skeleton with joints in every finger, and its two pictures.
python arm.py <id> <sleeve.npz> <out dir>. The straight arm runs along y with the wrist at 0; see handshape.py for the axes."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import numpy as np, bpy
import handshape as H; from sleeve import C as SL, sm, bend_w
unit = H.unit; G = H.G
# hand: size against the sculpture; skin and cloth as they are in Hexen's own pictures of the three
LOOK = {'rationalist': dict(size=.955, wide=1.0, skin=(.715, .540, .448), cloth=(.690, .632, .522), cuff=(.700, .644, .535), dirt=.10),
        'stranger': dict(size=.985, wide=1.05, skin=(.640, .468, .392), cloth=(.318, .306, .283), cuff=(.150, .152, .158), dirt=.26),
        'coward': dict(size=.860, wide=.93, skin=(.775, .600, .520), cloth=(.500, .285, .305), cuff=(.262, .226, .222), dirt=.12)}
BONES = ['upper', 'fore', 'twist', 'hand'] + [f'{n}{k}' for n in ('thumb',) + H.FINGERS for k in (1, 2, 3)] + ['cap']
def noise(p, f, seed):   # smooth lattice noise, -1..1
    q = p * f + seed * 17.3; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); h = lambda a: (np.sin((a @ np.array([127.1, 311.7, 74.7])[:a.shape[-1]]) + seed) * 43758.5453) % 1; o = 0
    n = p.shape[-1]
    for c in range(1 << n): b = np.array([(c >> e) & 1 for e in range(n)]); o = o + h((i + b).astype(float)) * np.prod(np.where(b, t, 1 - t), -1)
    return o * 2 - 1
def fbm(p, f, seed, n=4): return sum(noise(p, f * 2 ** k, seed + k) * .5 ** k for k in range(n)) / 1.6
def line(p, pts, w):     # nearness to a drawn line, given in y and z
    pts = np.asarray(pts, float)
    for _ in range(3): pts = np.vstack([pts[:1], np.stack([pts[:-1] * .75 + pts[1:] * .25, pts[:-1] * .25 + pts[1:] * .75], 1).reshape(-1, 2), pts[-1:]])
    d = np.full(len(p), 9.); q = p[:, 1:]
    for a, b in zip(pts[:-1], pts[1:]): t = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - np.outer(t, b - a), axis=1))
    return G(d, w)
def nails(p):
    J = H.joints(); o = np.full(len(p), 9.); along = np.zeros(len(p))
    for i, n in enumerate(H.FINGERS + ('thumb',)):
        P, U = J[n]; T = n == 'thumb'; r = (H.TR if T else H.RAD[i])[3]; f = unit(P[3] - P[2]); u = U[2]; s = np.cross(f, u); q = p - (P[3] - f * r * (1.12 if T else 1.05)); y, x, z = q @ f, q @ u, q @ s
        w, h = r * (.80 if T else .76), r * (1.30 if T else 1.18); m = (((np.abs(z) / w) ** 3.2 + (np.abs(y) / h) ** 3.2) ** (1 / 3.2) - 1) * w; m = np.where(x > r * .3, m, 9); k = m < o; o[k] = m[k]; along[k] = (y / h)[k]
    return o, along
def weights(p):
    """which joints move a point of the hand"""
    J = H.joints(); W = np.zeros((len(p), len(BONES))); _, f, th = H.field(p); D = np.vstack([th[None], f]); mem = np.exp(-np.clip(D - D.min(0), 0, None) / .0016); mem /= mem.sum(0); rest = np.ones(len(p))
    for i, n in enumerate(('thumb',) + H.FINGERS):
        P, U = J[n]; R = H.TR if i == 0 else H.RAD[i - 1]; dirs = [unit(P[k + 1] - P[k]) for k in range(3)]; g = []
        for k in range(3):
            pre = dirs[k - 1] if k else unit(P[0] - [-.001, .010, .008] if i == 0 else [0, 1, 0]); d = unit(pre + dirs[k]); w = R[k] * (.75 if k else (1.5 if i == 0 else .95)); g.append(sm(-w, w, (p - P[k]) @ d))
        near = mem[i] * (np.exp(-(np.clip(D[0], 0, None) / .010) ** 2) if i == 0 else 1); a = near * g[0]; b = a * g[1]; c = b * g[2]; j = BONES.index(n + '1'); W[:, j], W[:, j + 1], W[:, j + 2] = a - b, b - c, c; rest = rest - a
    h = sm(-.022, .014, p[:, 1]); W[:, 3] = rest * h; W[:, 2] = rest * (1 - h); return W
def obj(n, v, f, uv=None):
    m = bpy.data.meshes.new(n); m.from_pydata(np.asarray(v, float).tolist(), [], np.asarray(f).tolist()); m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); m.update(); o = bpy.data.objects.new(n, m); bpy.context.scene.collection.objects.link(o); return o
def hand(L, tmp):
    c = np.load(tmp + '/hand_hi.npz'); v, f = c['v'].copy(), c['f']; o = obj('hi', v, f); m = o.data; n = np.empty(len(v) * 3); m.vertices.foreach_get('normal', n); n = n.reshape(-1, 3)
    # small things: lines of the palm, veins, the grain of the skin
    J = H.joints(); back = n[:, 0] > .1; pal = np.clip(-n[:, 0] * 2 - .5, 0, 1) * (v[:, 1] > .012) * (v[:, 1] < .090)
    lines = pal * np.clip(line(v, [(.088, .010), (.076, .002), (.069, -.014), (.068, -.036)], .0011) + line(v, [(.072, .034), (.066, .016), (.056, -.006), (.046, -.022)], .0011) + line(v, [(.071, .033), (.060, .020), (.042, .008), (.024, .005)], .0013) + .4 * line(v, [(.014, .004), (.045, .001), (.070, -.002)], .0010), 0, 1)
    wrist = np.clip(-n[:, 0] * 2, 0, 1) * (G(v[:, 1] + .001 + v[:, 2] ** 2 * 4, .0009) + .7 * G(v[:, 1] - .006 + v[:, 2] ** 2 * 4, .0008)); ve = np.clip(n[:, 0] * 2 - .4, 0, 1) * (line(v, [(-.10, .010), (-.02, .012), (.018, .006), (.045, .012), (.078, .015)], .0017) + line(v, [(.018, .006), (.044, -.006), (.076, -.007)], .0016) + line(v, [(.000, -.010), (.040, -.020), (.072, -.026)], .0015)); ve = np.clip(ve, 0, 1)
    nm, al = nails(v); nail = 1 / (1 + np.exp(np.clip(nm / .00015, -40, 40))); flesh = 1 - nail; grain = noise(v, 1500., 1) * .6 + noise(v, 850., 2) * .5
    v2 = v + n * (flesh * (grain * .000030 - lines * .00042 - wrist * .00030 + ve * .00042 + noise(v, 160., 3) * .00012) + nail * noise(v * [1, .12, 1], 1700., 4) * .000012)[:, None]; m.vertices.foreach_set('co', v2.ravel()); m.update()
    # colour
    red = np.zeros(len(v)); 
    for i, k in enumerate(H.FINGERS + ('thumb',)):
        P, U = J[k]; R = H.TR if k == 'thumb' else H.RAD[i]
        for a, q in ((0, .55), (1, .75), (2, .45)): red += q * G(np.linalg.norm(v - P[a] - U[a] * R[a] * .9, axis=1), R[a] * .95) * back
        red += .65 * G(np.linalg.norm(v - P[3], axis=1), R[3] * 1.9) * flesh
    red = np.clip(red + pal * (.24 + .45 * G(v[:, 1] - .078, .012) + .35 * G(np.linalg.norm(v[:, 1:] - [.030, .028], axis=1), .016)) + fbm(v, 70., 5) * .28, 0, 1.3)[:, None]
    col = np.array(L['skin'])[None] * (1 + red * [.035, -.135, -.130]) * (1 + fbm(v, 130., 9) * .055)[:, None] * (1 + noise(v, 900., 12) * .022)[:, None]
    col *= 1 - ve[:, None] * [.075, .025, .010]; col *= 1 - np.clip(lines * .24 + wrist * .15, 0, 1)[:, None] * [.55, .95, 1.]
    d, F, _ = H.field(v + n * .0022); close = np.clip(1 - d / .0022, 0, 1)[:, None]; col *= 1 - close * [.30, .46, .50]     # where two fingers meet, and in the folds
    N = np.array(L['skin']) * [1.075, 1.03, 1.04]; tipc = np.clip((al - .80) / .08, 0, 1)[:, None]; moon = np.clip((-.62 - al) / .18, 0, 1)[:, None]; N = N * (1 - tipc) + np.array([.86, .80, .72]) * tipc; N = N * (1 - moon * .5) + np.array([.86, .74, .69]) * moon * .5; col = col * (1 - nail[:, None]) + N * nail[:, None]; col *= 1 - (G(nm - .0002, .00030) * .30 * back)[:, None] * [.6, 1, 1]
    if L['dirt'] > .2: col *= 1 - np.clip(fbm(v, 55., 31) * .5 + .05, 0, 1)[:, None] * .30
    at = m.attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(v))].ravel())
    lo = obj('lo', v, f); bpy.context.view_layer.objects.active = lo; lo.select_set(True); d = lo.modifiers.new('d', 'DECIMATE'); d.ratio = 7200 / len(f); bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=.012, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT'); lo.data.polygons.foreach_set('use_smooth', [True] * len(lo.data.polygons))
    # bake the fine model onto the light one
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 4; s.render.bake.use_selected_to_active = True; s.render.bake.cage_extrusion = .0012; s.render.bake.max_ray_distance = .003; s.render.bake.margin = 10; out = {}
    mh = bpy.data.materials.new('hi'); mh.use_nodes = True; t = mh.node_tree; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'c'; e = t.nodes.new('ShaderNodeEmission'); t.links.new(a.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs[0], t.nodes['Material Output'].inputs['Surface']); m.materials.append(mh)
    ml = bpy.data.materials.new('lo'); ml.use_nodes = True; lo.data.materials.append(ml)
    for k, ty in (('c', 'EMIT'), ('n', 'NORMAL')):
        im = bpy.data.images.new(k, 1024, 1024, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; q = ml.node_tree.nodes.new('ShaderNodeTexImage'); q.image = im; ml.node_tree.nodes.active = q; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo; bpy.ops.object.bake(type=ty); out[k] = np.array(im.pixels[:]).reshape(1024, 1024, 4)[..., :3]
    # corners with their own place in the picture become points of their own
    M = lo.data; V = np.empty(len(M.vertices) * 3); M.vertices.foreach_get('co', V); V = V.reshape(-1, 3); VN = np.empty(len(V) * 3); M.vertices.foreach_get('normal', VN); VN = VN.reshape(-1, 3); M.calc_loop_triangles(); lt = np.array([t.loops[:] for t in M.loop_triangles]); vi = np.empty(len(M.loops), int); M.loops.foreach_get('vertex_index', vi); uv = np.empty(len(M.loops) * 2); M.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    key, inv = np.unique(np.c_[vi, np.round(uv * 8192)].astype(int), axis=0, return_inverse=True); inv = inv.ravel(); first = np.zeros(len(key), int); first[inv] = np.arange(len(inv)); src = key[:, 0]
    return V[src], VN[src], uv[first], inv[lt], weights(V)[src], out
def grid(P, u0, u1, v0, v1, us=None):
    """rings of points -> mesh, closed round, with a seam in the picture"""
    n, g = P.shape[:2]; du = np.roll(P, -1, 1) - np.roll(P, 1, 1); dv = np.gradient(P, axis=0); N = unit(np.cross(dv, du) + 1e-12); Q = np.concatenate([P, P[:, :1]], 1); NN = np.concatenate([N, N[:, :1]], 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))]; l /= l[-1]; uv = np.stack([np.broadcast_to(u0 + (u1 - u0) * np.linspace(0, 1, g + 1), (n, g + 1)), np.broadcast_to((v0 + (v1 - v0) * l)[:, None], (n, g + 1))], -1)
    a = np.arange((n - 1) * (g + 1)).reshape(n - 1, g + 1)[:, :-1].ravel(); w = g + 1; return Q.reshape(-1, 3), NN.reshape(-1, 3), uv.reshape(-1, 2), np.r_[np.c_[a, a + w, a + w + 1], np.c_[a, a + w + 1, a + 1]], l
def limb(y, c, sleeve_w=None):
    W = np.zeros((len(y), len(BONES))); L = c['up'] + c['fore']; f = bend_w(y, c['fore']) if sleeve_w is None else sleeve_w; t = sm(-c['fore'] + .06, -.045, y); cap = sm(-L + .035, -L - .04, y); W[:, 0] = (1 - f) * (1 - cap); W[:, -1] = (1 - f) * cap; W[:, 1] = f * (1 - t); W[:, 2] = f * t; return W
def ring(y, rx, rz, g=72, f=lambda a, y: 0): a = np.arange(g) / g * 2 * np.pi; k = 1 + np.asarray(f(a, y)); return np.stack([np.cos(a) * rx * k, np.full(g, float(y)), np.sin(a) * rz * k], -1)
def cuffs(id):
    """lists of rings, each with the kind of cloth: 'c' cuff, 's' sleeve"""
    wave = lambda s, q: lambda a, y: q * (np.sin(a * 2 + s) + .6 * np.sin(a * 3 + s * 2 + y * 60) + .35 * np.sin(a * 5 - s + y * 110)); o = []
    if id == 'rationalist':
        w = wave(1.1, .012); lap = lambda a, y: w(a, y) + .050 * sm(3.62, 3.72, a) * sm(4.75, 4.45, a)      # one end lies over the other
        o.append([ring(y, x, z, 96, lap) for y, x, z in ((-.0650, .0325, .0380), (-.0652, .0358, .0414), (-.0638, .0368, .0425), (-.055, .0367, .0423), (-.045, .0360, .0416), (-.035, .0357, .0412), (-.025, .0355, .0409), (-.015, .0354, .0408), (-.008, .0354, .0408), (-.0045, .0353, .0407), (-.0030, .0347, .0400), (-.0032, .0336, .0389), (-.0060, .0332, .0384), (-.025, .0328, .0378), (-.045, .0320, .0370))])
    elif id == 'stranger':
        w = wave(2.3, .010); o.append([ring(y, x, z, 72, w) for y, x, z in ((-.0245, .0398, .0448), (-.0225, .0405, .0455), (-.0165, .0402, .0452), (-.0145, .0394, .0444), (-.0150, .0378, .0428), (-.030, .0368, .0418), (-.055, .0360, .0410))]); rib = lambda a, y: .016 * np.cos(a * 48) + w(a, y) * .5
        o.append([ring(y, x, z, 192, rib) for y, x, z in ((-.055, .0300, .0358), (-.040, .0300, .0358), (-.026, .0298, .0354), (-.014, .0292, .0344), (-.006, .0284, .0332), (-.0025, .0276, .0322), (-.0015, .0246, .0298), (-.0040, .0238, .0288), (-.022, .0236, .0286))])
    else:
        w = wave(4.0, .014); o.append([ring(y, x, z, 72, w) for y, x, z in ((-.0485, .0298, .0343), (-.0465, .0305, .0350), (-.0405, .0302, .0347), (-.0385, .0294, .0339), (-.0390, .0280, .0325), (-.052, .0268, .0312), (-.070, .0262, .0306))]); rib = lambda a, y: .020 * np.cos(a * 42) + w(a, y) * .5
        o.append([ring(y, x, z, 168, rib) for y, x, z in ((-.066, .0246, .0296), (-.050, .0252, .0302), (-.036, .0250, .0300), (-.022, .0246, .0293), (-.010, .0240, .0282), (-.004, .0232, .0272), (-.0015, .0207, .0251), (-.0020, .0198, .0240), (-.0055, .0194, .0235), (-.022, .0192, .0233))])
    return [np.array(k) for k in o]
def cloth(h, w, base, scale, seed, twill, fold=None, dirt=.1, knit=0):
    """a picture of cloth: colour and relief. scale: metres across and up"""
    V, U = np.meshgrid((np.arange(h) + .5) / h, (np.arange(w) + .5) / w, indexing='ij'); X, Y = U * scale[0], V * scale[1]; ph = U * 2 * np.pi; p = np.stack([np.cos(ph) * scale[0] / 6.283, Y, np.sin(ph) * scale[0] / 6.283], -1); n = round(scale[0] / twill); a = np.sin(2 * np.pi * (U * n + Y / twill)); b = np.sin(2 * np.pi * (U * n * 1.5 - Y / twill * 2.1)); q = p.reshape(-1, 3)
    H_ = (a * .6 + b * .4) * .000045 + noise(q, 700., seed).reshape(h, w) * .00005 + fbm(q, 120., seed + 3).reshape(h, w) * .00025
    if knit: H_ = H_ + .00016 * np.abs(np.sin(2 * np.pi * Y / .0032 + np.sin(ph * knit) * 1.1))
    big = fbm(q, 16., seed + 7).reshape(h, w); mid = fbm(q, 60., seed + 11).reshape(h, w); k = 1 + big * .13 + mid * .07 + a * .025 + noise(q, 500., seed + 5).reshape(h, w) * .03
    if fold is not None: k = k * (1 - np.clip(-fold, 0, 1) * .42 + np.clip(fold, 0, 1) * .10)
    c = np.array(base)[None, None] * k[..., None]; d = np.clip(fbm(q, 24., seed + 19).reshape(h, w) * 1.6 - .25, 0, 1)[..., None] * dirt * 2.2; return c * (1 - d) + np.array([.17, .14, .11]) * d, H_
def stitch(c, H_, at, scale, along=True):
    """a row of stitches at a height (or down the length), a little sunk"""
    h, w = H_.shape; V, U = np.meshgrid((np.arange(h) + .5) / h * scale[1], (np.arange(w) + .5) / w * scale[0], indexing='ij'); d, t = (V - at, U) if along else (U - at, V); g = G(d, .0011); H_ -= g * .00035; s = G(d, .00045) * (np.sin(t * 2 * np.pi / .0036) > -.3); H_ += s * .00030; c *= (1 - .22 * g + .30 * s)[..., None]
def relief(H_, scale):
    h, w = H_.shape; gx = (np.roll(H_, -1, 1) - np.roll(H_, 1, 1)) / (2 * scale[0] / w); gy = np.gradient(H_, scale[1] / h, axis=0); n = np.stack([-gx, -gy, np.ones_like(H_)], -1); return unit(n) * .5 + .5
def main(id, slv, tmp):
    bpy.ops.wm.read_factory_settings(use_empty=True); L, c = LOOK[id], SL[id]; hv, hn, huv, hf, hw, pic = hand(L, tmp); S = L['size'] * np.array([L['wide'], 1, L['wide']]); parts = []
    k = np.clip((-.040 - hv[:, 1]) / .035, 0, 1); hv = hv * np.c_[1 - .24 * k, np.ones(len(k)), 1 - .24 * k]      # under the sleeve the arm keeps clear of the cloth
    parts.append((hv * S, unit(hn / S), huv * [.5, 1], hf, hw)); A, B = np.zeros((1024, 2048, 3)), np.zeros((1024, 2048, 3)); A[:, :1024], B[:, :1024] = pic['c'], pic['n']
    # sleeve: 4 out of 5 of the height of the right half
    z = np.load(slv); P = z['bind']; soft = P.copy(); wrap = lambda q: np.concatenate([q[:1]] * 4 + [q] + [q[-1:]] * 4)
    for _ in range(14): e = np.concatenate([soft[:1], soft, soft[-1:]]); soft = (e[:-2] + e[2:] + np.roll(soft, 1, 1) + np.roll(soft, -1, 1) + soft * 2) / 6
    q, n, uv, f, l = grid(P, .5, 1, .22, 1); h = (((P - soft).reshape(-1, 3)) * n.reshape(P.shape[0], -1, 3)[:, :-1].reshape(-1, 3)).sum(1).reshape(P.shape[:2]) / .0045
    vv = np.interp(np.linspace(0, 1, 799), l, np.arange(len(l))); i = np.clip(vv.astype(int), 0, len(l) - 2); t = (vv - i)[:, None]; row = h[i] * (1 - t) + h[i + 1] * t; uu = (np.arange(1024) + .5) / 1024 * P.shape[1]; j = uu.astype(int); t = uu - j; fold = row[:, j % P.shape[1]] * (1 - t) + row[:, (j + 1) % P.shape[1]] * t
    sc = (2 * np.pi * .052, c['up'] + c['fore']); C, Hh = cloth(799, 1024, L['cloth'], sc, 3, {'rationalist': .0011, 'stranger': .0019, 'coward': .0015}[id], fold, L['dirt']); stitch(C, Hh, sc[0] * .77, sc, False); stitch(C, Hh, sc[0] * .775 + .004, sc, False) if id != 'rationalist' else None; A[225:, 1024:] = C; B[225:, 1024:] = relief(Hh, sc); parts.append((q, n, uv, f, limb(q[:, 1], c, np.c_[z['w'], z['w'][:, :1]].ravel())))
    # cuffs, one strip each below it
    cf = cuffs(id); strip = [(4, 218)] if len(cf) == 1 else [(4, 78), (86, 218)]
    for k, (R, (a, b)) in enumerate(zip(cf, strip)):
        q, n, uv, f, l = grid(R, .5, 1, a / 1024, b / 1024); w = limb(q[:, 1], c); w[:] = 0; w[:, 2] = 1; parts.append((q, n, uv, f, w)); knit = len(cf) == 2 and k == 1; ln = np.linalg.norm(np.diff(R, axis=0), axis=2).mean(1).sum(); sc = (2 * np.pi * np.abs(R[0, :, 2]).max(), ln); h = b - a + 6; C, Hh = cloth(h, 1024, L['cuff'] if knit or id == 'rationalist' else L['cloth'], sc, 40 + k, .0011 if not knit else .0026, None, L['dirt'], {'stranger': 48, 'coward': 42}[id] if knit else 0)
        if knit: g = np.cos((np.arange(1024) + .5) / 1024 * 2 * np.pi * {'stranger': 48, 'coward': 42}[id]); C *= (.80 + .22 * g)[None, :, None]
        else: [stitch(C, Hh, y, sc) for y in ((.0085, .0600) if id == 'rationalist' else (.0012,))]
        lo = a - 3; A[lo:lo + h, 1024:] = C; B[lo:lo + h, 1024:] = relief(Hh, sc)
    if id == 'rationalist':   # the button that closes the cuff
        an = 3.98; k = np.array([np.cos(an) * .0354, 0, np.sin(an) * .0408]) * 1.052; no = unit(np.array([np.cos(an) / .0354, 0, np.sin(an) / .0408])); up = np.array([0, 1., 0]); si = np.cross(up, no); pr = [(.0001, .0021), (.0036, .0021), (.0040, .0026), (.0050, .0025), (.0056, .0018), (.0056, -.001)]; a = np.arange(20) / 20 * 2 * np.pi; R = np.array([[k + up * -.030 + (si * np.cos(t) + up * np.sin(t)) * r + no * h for t in a] for r, h in pr]); q, n, uv, f, _ = grid(R, .985, .995, .985, .995); n = np.where(((n @ no) < -.2)[:, None], -n, n); A[1005:1022, 2014:2046] = (.80, .76, .66); B[1005:1022, 2014:2046] = (.5, .5, 1); w = np.zeros((len(q), len(BONES))); w[:, 2] = 1; parts.append((q, n, uv, f, w))
    o = 0; T = [[], [], [], [], []]
    for v, n, uv, f, w in parts: [T[k].append(x) for k, x in enumerate((v, n, uv, f + o, w))]; o += len(v)
    V, N, U, F, W = [np.concatenate(k) for k in T]; J = H.joints(); heads = np.array([[0, -c['up'] - c['fore'], 0], [0, -c['fore'], 0], [0, 0, 0], [0, 0, 0]] + [J[n][0][k] * S for n in ('thumb',) + H.FINGERS for k in range(3)] + [[0, -c['up'] - c['fore'], 0]])
    W = np.where(W < .004, 0, W); top = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top, 1); w4 /= w4.sum(1, keepdims=True); tri = V[F]; good = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) > 1e-12; F = F[good]
    flip = (np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])[good] * N[F].sum(1)).sum(1) < 0; F[flip] = F[flip][:, ::-1]
    np.savez(f'{tmp}/arm_{id}.npz', v=V, n=N, uv=U, f=F, j=top, w=w4, heads=heads, tips=np.array([J[n][0][3] * S for n in ('thumb',) + H.FINGERS]), backs=np.array([J[n][1] for n in ('thumb',) + H.FINGERS]), hand=len(parts[0][0]), size=S, flip=flip.mean())
    from PIL import Image; pics = {}
    B2 = B.copy(); B2[..., 2] = np.where(np.arange(2048)[None] < 1024, .47, .88)   # third channel: how rough it is
    nm, _ = (None, None)
    for k, a in (('c', A), ('n', B2)): Image.fromarray((np.clip(a, 0, 1)[::-1] * 255 + .5).astype('u1')).save(f'{tmp}/arm_{id}_{k}.png')
    print(id, 'arm', len(V), 'points', len(F), 'triangles; hand', len(hf), 'flipped', round(float(flip.mean()), 3))
if __name__ == '__main__': main(*sys.argv[1:4])
