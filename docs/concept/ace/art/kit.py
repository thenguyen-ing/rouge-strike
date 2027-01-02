# Tools for the pictures on the cards: cuts the two pictures of the user (src/) into a man and his parts, changes his kit, paints grounds and things round him.
# Everything is premultiplied-free RGBA in floats 0..1.  python3 make.py writes out/*.webp
import numpy as np, cv2, cairo, math
from PIL import Image
W, H, S = 448, 475, 2            # a card picture, and how much larger it is painted
rng = np.random.default_rng(7)
load = lambda p: np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255
def poly(shape, pts, soft=0.8):
    m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 255, cv2.LINE_AA); return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), soft) if soft else m.astype(np.float32) / 255
def over(base, top):
    a = top[..., 3:4]; out = base.copy(); A = a + base[..., 3:4] * (1 - a); out[..., :3] = np.where(A > 1e-4, (top[..., :3] * a + base[..., :3] * base[..., 3:4] * (1 - a)) / np.maximum(A, 1e-4), 0); out[..., 3:4] = A; return out
def warp(im, M, size):           # with the alpha multiplied in, so that no dark rim comes along
    p = im.copy(); p[..., :3] *= p[..., 3:4]; f = cv2.warpPerspective if M.shape[0] == 3 else cv2.warpAffine; q = f(p, M.astype(np.float32), size, flags=cv2.INTER_CUBIC).clip(0, 1); q[..., :3] = np.where(q[..., 3:4] > 1e-3, q[..., :3] / np.maximum(q[..., 3:4], 1e-3), 0).clip(0, 1); return q
def limb(im, a, b, A, B, wide=1.0):  # the part that runs from a to b now runs from A to B
    a, b, A, B = map(lambda q: np.array(q, float), (a, b, A, B)); u, v = b - a, B - A; L, l = np.hypot(*v), np.hypot(*u); R = lambda d, n: np.array([[d[0] / n, -d[1] / n], [d[1] / n, d[0] / n]]); K = R(v, L) @ np.diag([L / l, wide]) @ R(u, l).T; return np.hstack([K, (A - K @ a)[:, None]])
def cut(im, m): q = im.copy(); q[..., 3] *= m; return q
def outline(im, w, c=(0.05, 0.05, 0.09)):
    a = cv2.dilate(im[..., 3], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * w + 1,) * 2)); a = cv2.GaussianBlur(a, (0, 0), 0.7); q = np.zeros_like(im); q[..., :3] = c; q[..., 3] = a; return over(q, im)
def glow(im, c, r, k=1.0): q = np.zeros_like(im); q[..., :3] = c; q[..., 3] = (cv2.GaussianBlur(cv2.dilate(im[..., 3], np.ones((int(r / 2) | 1,) * 2)), (0, 0), r) * k).clip(0, 1); return q
hexc = lambda s: tuple(int(s[i:i + 2], 16) / 255 for i in (1, 3, 5))

# ---- the kit: light grey (Basic) or charcoal (Special). `keep` = what is no cloth (head, hands, ball) ----
def dress(im, light, keep):
    rgb = im[..., :3]; hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV); L = rgb @ np.array([0.3, 0.55, 0.15], np.float32); warm = ((rgb[..., 0] - rgb[..., 2] - 0.13) / 0.1).clip(0, 1) * ((L - 0.24) / 0.12).clip(0, 1)
    k = (1 - keep) * (1 - cv2.GaussianBlur(warm, (0, 0), 1)); g = np.interp(L, [0, 0.035, 0.07, 0.12, 0.2, 0.32, 0.6], [0.05, 0.1, 0.42, 0.66, 0.82, 0.93, 1.0]) if light else np.interp(L, [0, 0.04, 0.12, 0.25, 0.5], [0.02, 0.06, 0.19, 0.34, 0.6])
    tint = np.array([0.95, 0.965, 1.0] if light else [1.0, 0.96, 0.9], np.float32); c = g[..., None] * tint; out = im.copy(); out[..., :3] = rgb * (1 - k[..., None]) + c * k[..., None]; return out.astype(np.float32)

# ---- the mystery player in parts ----
def mystery():
    im = load('src/mystery.webp'); a = im[..., 3]; a = ((a - 0.62) / 0.2).clip(0, 1); im[..., 3] = a; im[990:1080, 700:790, 3] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.5).astype(np.uint8)); im[..., 3] *= cv2.dilate(np.isin(lab, [i for i in range(1, n) if st[i, 4] > 3000]).astype(np.uint8), np.ones((3, 3))).astype(np.float32)
    ball = np.zeros(a.shape, np.float32); cv2.circle(ball, (490, 1039), 62, 1, -1, cv2.LINE_AA); ball[:, 551:] = 0
    B = cut(im, ball); man = cut(im, 1 - cv2.dilate(ball, np.ones((3, 3)))); return man, B[970:1108, 420:560]
ARM = [[(316, 276), (346, 288), (343, 330), (347, 402), (347, 432), (341, 480), (326, 520), (308, 560), (316, 640), (300, 680), (255, 640), (262, 560), (280, 440), (292, 390), (302, 330)], [(536, 262), (505, 290), (517, 325), (524, 372), (531, 402), (549, 430), (551, 470), (553, 568), (530, 600), (522, 642), (535, 682), (600, 640), (606, 470), (606, 380), (580, 300), (560, 266)]]
HEAD = [(330, 30), (530, 30), (520, 185), (480, 196), (468, 219), (445, 232), (425, 238), (405, 231), (396, 212), (375, 190), (330, 190)]
def parts(man):
    s = man.shape; arms = [poly(s, p) for p in ARM]; head = poly(s, HEAD); rest = (1 - arms[0].clip(0, 1)) * (1 - arms[1]) * (1 - head); y = np.arange(s[0])[:, None]
    shirt = poly(s, [(300, 215), (560, 215), (545, 400), (530, 470), (535, 568), (515, 571), (470, 584), (400, 584), (328, 568), (338, 470), (340, 300), (300, 300)], 0.6) * (1 - arms[0] * (y > 300)) * (1 - arms[1] * (y > 300)) * (1 - head)
    short = (1 - shirt) * rest * (y > 560) * (y < 770); q = man.copy(); hole = ((y > 575) & (y < 690) & (np.arange(s[1]) < 575) & (np.arange(s[1]) > 513) & ((arms[1] > 0.05) | (man[..., 0] > man[..., 2] + 0.02))).astype(np.uint8) * 255
    edge = poly(s, [(515, 560), (531, 565), (556, 720), (500, 760)], 0.8); rgb = cv2.inpaint((q[..., :3] * 255).astype(np.uint8), cv2.dilate(hole, np.ones((7, 7))), 7, cv2.INPAINT_TELEA).astype(np.float32) / 255; Q = q.copy(); m = (cv2.dilate(hole, np.ones((7, 7))) > 0); Q[m, :3] = rgb[m]; Q[..., 3] = np.maximum(short * man[..., 3], edge * (y > 575) * (y < 700))
    legs = [cut(man, (y > 735) * (np.arange(s[1]) < 425)), cut(man, (y > 735) * (np.arange(s[1]) >= 425))]
    slim = poly(s, [(380, 215), (480, 215), (548, 256), (553, 276), (545, 305), (526, 372), (530, 405), (530, 470), (545, 600), (320, 600), (338, 470), (346, 400), (340, 340), (322, 308), (318, 284), (330, 262)], 0.6)
    return dict(slim=cut(man, shirt * slim), armL=cut(man, arms[0]), armR=cut(man, arms[1]), head=cut(man, head), shirt=cut(man, shirt), shorts=Q, legL=legs[0], legR=legs[1])

# ---- grounds ----
def surf(w=W * S, h=H * S): s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h); c = cairo.Context(s); c.scale(S, S); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND); return s, c
def arr(s): b = np.ndarray((s.get_height(), s.get_width(), 4), np.uint8, s.get_data()).astype(np.float32) / 255; a = b[..., 3:4]; return np.dstack([np.where(a > 0, b[..., 2::-1] / np.maximum(a, 1e-3), 0).clip(0, 1), a]).astype(np.float32)
def sweep(c, P, w, cols, seed=0, hairs=44):  # a stroke of the brush along a cubic, thin at both ends, with the hairs of the brush
    r = np.random.default_rng(seed); t = np.linspace(0, 1, 60)[:, None]; P = [np.array(p, float) for p in P]; B = (1 - t) ** 3 * P[0] + 3 * (1 - t) ** 2 * t * P[1] + 3 * (1 - t) * t * t * P[2] + t ** 3 * P[3]; d = np.gradient(B, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1) / np.hypot(*d.T)[:, None]; e = (np.sin(np.pi * t ** 0.8) ** 0.8)
    def band(o, k, a, col, A):
        L, R = B + n * (o + k) * e, B + n * (o - k) * e; L, R = L[a[0]:a[1]], R[a[0]:a[1]]; c.move_to(*L[0]); [c.line_to(*p) for p in L]; [c.line_to(*p) for p in R[::-1]]; c.close_path(); c.set_source_rgba(*col, A); c.fill()
    band(0, w * 0.5, (0, 60), cols[1], 0.16); band(w * 0.12, w * 0.24, (6, 56), cols[0], 0.3)
    for i in range(hairs): o = (r.random() - 0.5) * w * 1.25; s = int(r.random() * 22); band(o, w * (0.006 + r.random() ** 2 * 0.05), (s, 60 - int(r.random() * 20)), cols[int(r.random() * len(cols))], 0.35 + r.random() * 0.6)
def bits(c, n, cols, seed, edge=False, zone=(0, 0, W, H)):
    r = np.random.default_rng(seed)
    for _ in range(n):
        x, y, a, l = zone[0] + r.random() * (zone[2] - zone[0]), zone[1] + r.random() * (zone[3] - zone[1]), r.random() * 3.1, 2 + r.random() * 5; c.save(); c.translate(x, y); c.rotate(a); c.move_to(-l, 0); c.line_to(0, -l * 0.28); c.line_to(l, 0); c.line_to(0, l * 0.28); c.close_path(); c.set_source_rgb(*cols[int(r.random() * len(cols))]); c.fill_preserve() if edge else c.fill()
        if edge: c.set_source_rgba(0.1, 0.08, 0.1, 0.7); c.set_line_width(0.6); c.stroke()
        c.restore()
def day(pale, cols, sweeps, seed=1, grass=False):
    y, x = np.mgrid[0:H * S, 0:W * S].astype(np.float32); k = np.clip(np.hypot(x / (W * S) - 0.62, (y / (H * S) - 0.2) * 1.05) * 1.25, 0, 1)[..., None] ** 1.3; base = np.array([1, 1, 1]) * (1 - k) + np.array(pale) * k; r = np.random.default_rng(seed); wash = cv2.GaussianBlur(cv2.resize(r.random((12, 11)).astype(np.float32), (W * S, H * S), interpolation=cv2.INTER_CUBIC), (0, 0), 12); base = base - ((wash - 0.5).clip(0) * 0.12)[..., None] * (1 - np.array(cols[1]))
    im = np.dstack([base, np.ones(base.shape[:2])]).astype(np.float32)
    if grass: im = over(im, turf(True))
    s, c = surf(); [sweep(c, P, w, cols, seed + i) for i, (P, w) in enumerate(sweeps)]; bits(c, 26, cols, seed, True); return over(im, arr(s))
def turf(light):
    d = cv2.cvtColor(load('src/dribble.webp')[..., :3], cv2.COLOR_RGB2RGBA); g = cv2.resize(d[735:868, 450:560], (W * S, 190), interpolation=cv2.INTER_CUBIC); g = cv2.GaussianBlur(g, (0, 0), 5); r = np.random.default_rng(3); q = np.zeros((H * S, W * S, 4), np.float32); q[-190:, :, :3] = np.array([0.36, 0.6, 0.27]) if light else np.array([0.13, 0.27, 0.13]); q[-190:, :, 3] = np.linspace(0, 1, 190)[:, None].clip(0, 0.45) / 0.45 * (0.95)
    s, c = surf()
    for _ in range(1500): x, yy = r.random() * W, H - 76 * r.random() ** 1.2; l = 3 + 6 * (yy - H + 80) / 80; c.move_to(x, yy); c.line_to(x + r.normal() * 2.5, yy - l); k = r.random(); c.set_source_rgba(*((0.2 + 0.3 * k, 0.48 + 0.25 * k, 0.18 + 0.1 * k) if light else (0.1 + 0.2 * k, 0.24 + 0.26 * k, 0.1 + 0.1 * k)), 0.75 * min(1, (yy - H + 80) / 30)); c.set_line_width(0.9); c.stroke()
    return over(q, arr(s))
def night(cols, sweeps, seed=1, grass=True, sky=((0.03, 0.05, 0.11), (0.12, 0.19, 0.3))):
    y = np.linspace(0, 1, H * S)[:, None, None]; b = np.array(sky[0]) * (1 - y) + np.array(sky[1]) * y; im = np.dstack([np.broadcast_to(b, (H * S, W * S, 3)), np.ones((H * S, W * S))]).astype(np.float32).copy(); r = np.random.default_rng(seed)
    s, c = surf() # the stands, and people on them out of focus
    for sd in (0, 1): c.save(); c.translate(W * sd, 0); c.scale(-1 if sd else 1, 1); c.move_to(0, 120); c.line_to(250, 200); c.line_to(250, 400); c.line_to(0, 400); c.set_source_rgb(0.06, 0.09, 0.16); c.fill(); c.move_to(0, 96); c.line_to(250, 190); c.line_to(250, 204); c.line_to(0, 126); c.set_source_rgb(0.15, 0.2, 0.3); c.fill(); c.restore()
    for _ in range(2600): x, yy = r.random() * W, 150 + r.random() * 220; c.arc(x, yy, 1.6, 0, 7); k = r.random(); c.set_source_rgba(0.25 + 0.4 * k, 0.24 + 0.2 * k, 0.3, 0.3 if yy > 205 - abs(x - W / 2) * 0.33 else 0); c.fill()
    q = arr(s); q = cv2.GaussianBlur(np.dstack([q[..., :3] * q[..., 3:], q[..., 3]]), (0, 0), 3.2); q[..., :3] /= np.maximum(q[..., 3:], 1e-3); im = over(im, q)
    for sd in (0, 1):
        for i in range(9): x = (8 + i * 15) * S; x = W * S - x if sd else x; yy = (112 + i * 7.2) * S; g = np.exp(-(((np.arange(W * S) - x) ** 2)[None] + ((np.arange(H * S) - yy) ** 2)[:, None]) / 170.0) + 0.3 * np.exp(-(((np.arange(W * S) - x) ** 2)[None] + ((np.arange(H * S) - yy) ** 2)[:, None]) / 2600.0); im[..., :3] = 1 - (1 - im[..., :3]) * (1 - (g[..., None] * np.array([0.75, 0.88, 1.0])).clip(0, 1))
    if grass: im = over(im, turf(False))
    s, c = surf(); [sweep(c, P, w, cols, seed + i) for i, (P, w) in enumerate(sweeps)]; L = arr(s); im = over(im, glow(L, cols[1], 12, 0.5)); im = over(im, L); s, c = surf(); bits(c, 34, cols, seed); return over(im, arr(s))
def shadow(im, x, y, w, h, a=0.4): q = np.zeros_like(im); Y, X = np.mgrid[0:im.shape[0], 0:im.shape[1]]; q[..., 3] = (np.exp(-(((X / S - x) / w) ** 2 + ((Y / S - y) / h) ** 2) * 1.6) * a); return over(im, q)
def onto(im, fig, s, dx, dy, rot=0, c=(432, 600)):  # a figure in its own places -> the card: point c of it comes to dx, dy, s = card units for one of its pixels
    M = cv2.getRotationMatrix2D((0, 0), rot, s * S); M[:, 2] = np.array([dx, dy]) * S - M[:, :2] @ np.array(c); return warp(fig, M, (W * S, H * S))
def save(im, name, dir='out'):
    q = cv2.resize(im[..., :3].clip(0, 1), (W, H), interpolation=cv2.INTER_AREA); b = cv2.GaussianBlur(q, (0, 0), 1); q = (q + (q - b) * 0.35).clip(0, 1); Image.fromarray((q * 255).round().astype(np.uint8)).save(f'{dir}/{name}.webp', quality=86, method=6)
