# Paints the cards that were wrong (limbs missing) or looked like a Shoot (Dribble). python3 make.py [name ...] -> out/*.webp, 448 x 475
import sys
from kit import *
GOLD = [hexc('#f6c64a'), hexc('#d79a14'), hexc('#ffe9a8'), hexc('#b97a08')]; GOLDN = [hexc('#ffd15c'), hexc('#ffb52e'), hexc('#fff3c4'), hexc('#ffe28a')]
ORANGE = [hexc('#f28a1a'), hexc('#f6a848'), hexc('#ffd9a0'), hexc('#d9660a')]; BLUE = [hexc('#2f86ea'), hexc('#6fb2f7'), hexc('#bfe1ff'), hexc('#1f5fc4')]; PURP = [hexc('#9a4bea'), hexc('#7c35d0'), hexc('#dcb8ff'), hexc('#5b2aa0')]
GOLDS = [(((-20, 60), (60, 330), (210, 420), (470, 395)), 46), (((470, 30), (420, 170), (330, 250), (200, 262)), 30), (((-10, 250), (70, 410), (230, 470), (460, 452)), 24)]
man, BALL = mystery(); KEEP = poly(man.shape, HEAD); KEEPB = cut(man, 1)
# ---- the man on the cards: two pictures of the user. Cut along a line drawn by hand, the last pixels found by grabCut ----
def trace(name, line, holes=(), band=5):
    im = load(f'src/{name}.webp'); a = poly(im.shape, line, 0); hard = (a > 0.5).astype(np.uint8); k = np.ones((3, 3), np.uint8); g = np.full(hard.shape, cv2.GC_BGD, np.uint8); g[cv2.dilate(hard, k, iterations=band) > 0] = cv2.GC_PR_BGD; g[hard > 0] = cv2.GC_PR_FGD; g[cv2.erode(hard, k, iterations=band + 1) > 0] = cv2.GC_FGD
    cv2.grabCut((im[..., 2::-1] * 255).astype(np.uint8), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); m = ((g == 1) | (g == 3)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); m = np.maximum(m, cv2.erode(hard, k, iterations=3)); n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + st[1:, 4].argmax()).astype(np.float32)
    for h in holes: m *= 1 - poly(im.shape, h, 0)
    im[..., 3] = cv2.GaussianBlur(m, (0, 0), 0.9); return im
HAIR = [(401, 265), (392, 262), (396, 245), (390, 232), (376, 240), (372, 228), (366, 216), (378, 208), (380, 200), (364, 180), (378, 186), (392, 178), (380, 152), (400, 160), (420, 152), (415, 136), (440, 150), (462, 148), (480, 150), (500, 138), (508, 155), (505, 180), (515, 185), (532, 200), (520, 210), (531, 228), (518, 232), (512, 258), (500, 262), (490, 270), (482, 290), (466, 307)]
BLOCKER = [(70, 470), (74, 465), (95, 478), (118, 488), (127, 486), (160, 455), (200, 415), (228, 388), (219, 381), (222, 376), (262, 350), (280, 330), (320, 311), (350, 304), (385, 290), (398, 287)] + HAIR + [(500, 318), (530, 326), (545, 350), (558, 362), (580, 385), (597, 402), (596, 412), (610, 428), (650, 438), (690, 455), (718, 470), (735, 462), (750, 455), (767, 447), (771, 453), (765, 475), (768, 483), (790, 487), (812, 492), (812, 498), (795, 500), (775, 500), (795, 512), (809, 523), (805, 528), (785, 520), (770, 513), (780, 525), (792, 545), (785, 547), (765, 525), (755, 515), (758, 535), (764, 552), (757, 555), (745, 535), (735, 520), (715, 505), (705, 500), (660, 485), (600, 462), (572, 455), (556, 480), (540, 500), (535, 530), (545, 550), (548, 562), (558, 575), (562, 590), (578, 602), (588, 610), (625, 635), (655, 660), (672, 676), (690, 705), (708, 730), (710, 745), (704, 775), (702, 790), (697, 810), (693, 830), (685, 870), (668, 905), (660, 918), (662, 935), (680, 942), (692, 955), (705, 970), (728, 990), (731, 1008), (715, 1022), (690, 1020), (655, 1005), (630, 988), (612, 985), (597, 975), (593, 962), (597, 940), (608, 922), (622, 900), (620, 840), (613, 820), (620, 785), (632, 765), (620, 755), (590, 748), (570, 760), (560, 755), (530, 730), (500, 705), (465, 699), (440, 712), (415, 745), (397, 773), (372, 776), (350, 780), (330, 800), (306, 830), (290, 850), (280, 875), (245, 905), (205, 940), (195, 970), (185, 990), (178, 1020), (168, 1045), (165, 1070), (140, 1085), (108, 1082), (88, 1065), (82, 1045), (95, 1015), (115, 985), (130, 965), (150, 940), (165, 900), (185, 850), (205, 810), (222, 793), (250, 778), (265, 755), (283, 735), (275, 715), (285, 690), (310, 650), (325, 628), (332, 612), (335, 600), (340, 570), (345, 560), (345, 535), (352, 520), (355, 500), (345, 480), (330, 450), (313, 418), (290, 425), (270, 446), (258, 440), (245, 445), (220, 462), (190, 485), (165, 505), (130, 522), (125, 540), (110, 550), (112, 565), (118, 580), (110, 586), (98, 572), (92, 560), (86, 575), (84, 590), (78, 590), (75, 570), (72, 555), (62, 572), (55, 578), (47, 574), (55, 550), (68, 525), (40, 535), (28, 542), (28, 533), (45, 518), (75, 500), (88, 490), (75, 480)]
NECK = HAIR + [(462, 316), (447, 336), (425, 326), (407, 308), (394, 291)]
RAW = trace('block', BLOCKER, band=4); RAW[..., 3] = np.maximum(RAW[..., 3], poly(RAW.shape, [(506 + 67 * math.cos(i / 9), 430 + 67 * math.sin(i / 9)) for i in range(57)], 0.8)); KEEPR = np.maximum(poly(RAW.shape, NECK), poly(RAW.shape, [(506 + 69 * math.cos(i / 9), 430 + 69 * math.sin(i / 9)) for i in range(57)]))
def tidy(im): # the sky between his hair goes, and the ring of light that crosses his arms
    rgb = im[..., :3]; L = rgb @ np.array([0.3, 0.55, 0.15], np.float32); sky = cv2.dilate(((rgb[..., 2] - rgb[..., 0] > 0.05) & (L > 0.1)).astype(np.uint8), np.ones((3, 3))) * (np.arange(1152)[:, None] < 272); sky[:, 395:470] *= (np.arange(1152)[:, None] < 200); im[..., 3] *= 1 - cv2.GaussianBlur(sky.astype(np.float32), (0, 0), 0.7) * (np.arange(864)[None] > 360) * (np.arange(864)[None] < 536)
    for p in ([(120, 478), (165, 450), (226, 392), (258, 438), (190, 490), (130, 526)], [(594, 414), (612, 430), (660, 440), (716, 470), (702, 500), (640, 482), (584, 458)]):
        k = (cv2.GaussianBlur(((rgb[..., 0] - rgb[..., 2] < 0.22) & (L > 0.3)).astype(np.float32), (0, 0), 1.2) * poly(im.shape, p, 1.5))[..., None]; rgb = rgb * (1 - k) + np.minimum(L, 0.76)[..., None] * np.array([1.24, 0.95, 0.76]) * k
    for p in ([(20, 500), (125, 540), (125, 600), (20, 600)], [(705, 440), (820, 440), (820, 560), (705, 515)]): # and what shows between his fingers
        gap = ((rgb[..., 2] > rgb[..., 0] + 0.01) & (poly(im.shape, p, 0) > 0.5)).astype(np.uint8); gap = cv2.morphologyEx(gap, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); im[..., 3] *= 1 - cv2.GaussianBlur(gap.astype(np.float32), (0, 0), 0.7)
    im[..., :3] = rgb; return im.astype(np.float32)
RAW = tidy(RAW)
for p in ([(292, 708), (340, 701), (376, 742), (350, 776), (306, 824), (256, 783), (276, 746)], [(592, 738), (622, 696), (660, 679), (690, 706), (706, 740), (698, 782), (660, 785), (634, 767)], [(20, 460), (120, 484), (228, 392), (256, 436), (190, 488), (130, 524), (120, 600), (20, 600)], [(598, 416), (650, 440), (718, 470), (775, 440), (820, 490), (815, 560), (740, 560), (700, 500), (588, 456)]): KEEPR = np.maximum(KEEPR, poly(RAW.shape, p, 1.2)) # all of this is skin
SKIN = lambda L: np.stack([np.interp(L, [0, 0.03, 0.07, 0.13, 0.22, 0.4], v) for v in ([0.06, 0.25, 0.72, 0.9, 0.97, 1], [0.05, 0.15, 0.47, 0.66, 0.78, 0.9], [0.06, 0.12, 0.34, 0.5, 0.62, 0.78])], -1)
def bare(q): # short sleeves: what was cloth below the cuff is an arm
    L = man[..., :3] @ np.array([0.3, 0.55, 0.15], np.float32); y, x = np.mgrid[0:man.shape[0], 0:man.shape[1]]; w = man[..., 0] > man[..., 2] + 0.06; m = (((x < 348) & (y > 398 + (x - 300) * 0.12)) | ((x > 530) & (y > 403 - (x - 530) * 0.26))) & (y < 592) & ((x < 346) | (x > 547)) & ~w; m = cv2.GaussianBlur((m * poly(man.shape, ARM[0]) + m * poly(man.shape, ARM[1])).astype(np.float32).clip(0, 1), (0, 0), 0.8)[..., None]
    o = q.copy(); o[..., :3] = q[..., :3] * (1 - m) + SKIN(L) * m; return o.astype(np.float32)
def suit(light): # the parts of a man in this kit; his head is the one of the cards, not the one of the mystery player
    P = parts(bare(dress(man, light, KEEP))); h = cut(RAW, poly(RAW.shape, NECK)); P['head'] = warp(h, np.array([[1, 0, -20.], [0, 1, -56]]), (864, 1152)); return P
SIZE = (1100, 1300)  # room round the figure: everything below is in its own pixels, moved by (120, 100)
def at(dx, dy, sx=1, sy=1, c=(0, 0)): return np.array([[sx, 0, c[0] - sx * c[0] + dx + 120], [0, sy, c[1] - sy * c[1] + dy + 100.]])
def quad(a, b): return cv2.getPerspectiveTransform(np.float32(a), np.float32([(x + 120, y + 100) for x, y in b]))
def put(L): # layers from back to front, each with a line of ink round it
    q = np.zeros((SIZE[1], SIZE[0], 4), np.float32)
    for im, M in L: q = over(q, outline(warp(im, M, SIZE), 2))
    return q
def caught(light): # the blocker without ball and light: another shirt, and his clean arm on both sides
    B = dress(RAW, light, KEEPR); y = np.arange(1152)[:, None]; arm = cut(B, poly(B.shape, [(20, 380), (200, 350), (300, 300), (345, 298), (362, 300), (352, 350), (338, 410), (316, 419), (290, 440), (200, 520), (130, 620), (20, 620)])); low = cut(B, (y > 575).astype(np.float32) * np.ones(B.shape[:2], np.float32)); P = suit(light); P['slim'][..., :3] = (P['slim'][..., :3] * (1.13 if light else 1.15)).clip(0, 1); shirt = cv2.getPerspectiveTransform(np.float32([(318, 262), (553, 262), (535, 583), (325, 583)]), np.float32([(452, 402), (674, 402), (682, 712), (456, 712)]))
    return put([(low, at(0, 0)), (P['slim'], shirt), (arm, at(0, 0)), (arm, np.array([[-1, 0, 872 + 120.], [0, 1, 104]])), (P['head'], at(20, 58))])
def chain(c, P, size, night): # links along a line, one flat, one on its edge
    P = np.array(P, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; n = max(2, int(d[-1] / (size * 1.25)))
    for k in (1, 0):
        for i in range(k, n, 2):
            t = (i + 0.5) * d[-1] / n; x, y = np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1]); x2, y2 = np.interp(t + 2, d, P[:, 0]), np.interp(t + 2, d, P[:, 1]); x1, y1 = np.interp(t - 2, d, P[:, 0]), np.interp(t - 2, d, P[:, 1]); a = math.atan2(y2 - y1, x2 - x1)
            c.save(); c.translate(x, y); c.rotate(a); w, h = size * 0.92, size * (0.5 if k == 0 else 0.16)
            def ring(): c.save(); c.scale(w, h); c.arc(0, 0, 1, 0, 7); c.restore()
            for q, col in ((size * 0.44, (0.05, 0.05, 0.09)), (size * 0.27, (0.62, 0.5, 0.2) if night else (0.5, 0.54, 0.66)), (size * 0.15, (1, 0.86, 0.45) if night else (0.8, 0.84, 0.93))): c.set_line_width(q); c.set_source_rgb(*col); ring(); c.stroke()
            c.set_line_width(size * 0.06); c.set_source_rgba(1, 1, 1, 0.9); c.save(); c.scale(w, h); c.arc(0, 0, 1, 3.6, 5.2); c.restore(); c.stroke(); c.restore()
def curve(a, m, b, n=40): t = np.linspace(0, 1, n)[:, None]; a, m, b = map(np.array, (a, m, b)); return (1 - t) ** 2 * a + 2 * (1 - t) * t * m + t * t * b
def stage(light, sweeps=GOLDS, grass=None): return day(hexc('#f8e3a8'), GOLD, sweeps, 4) if light else night(GOLDN, sweeps, 4)
def lit(im, fig, light, c=(1, 0.72, 0.2), r=14, k=0.95): return over(im if light else over(im, glow(fig, c, r, k)), fig)

def restrict(light):
    im = shadow(stage(light), 224, 470, 190, 14, 0.4); F = caught(light); k = 0.49; g = lambda x, y: ((x - 436) * k + 224, (y - 600) * k + 256); f = onto(im, F, k, 224, 256, 0, (556, 700)); im = lit(im, f, light); L, R = g(140, 490), g(733, 490); s, c = surf()
    body, d = surf(); chain(d, curve(g(290, 420), g(400, 530), g(600, 530)), 15, not light); chain(d, curve(g(290, 545), g(470, 545), g(600, 410)), 15, not light); wrap = arr(body); m = cut(F, poly(F.shape, [(445, 400), (668, 400), (690, 740), (440, 740)])); wrap[..., 3] *= cv2.GaussianBlur(cv2.dilate(onto(im, m, k, 224, 256, 0, (556, 700))[..., 3], np.ones((7, 7))), (0, 0), 1)
    chain(c, curve((-14, 30), (22, 120), L), 15, not light); chain(c, curve((462, 30), (426, 120), R), 15, not light)
    for p, e in ((L, 1), (R, -1)): chain(c, [(p[0] - 8, p[1] - 13 * e), (p[0] + 8, p[1] + 13 * e)], 9, not light)
    for x, y, X, Y in ((-14, 456, 100, 900), (462, 440, 662, 880)): chain(c, curve((x, y), (g(X, Y)[0], g(X, Y)[1] + 24), g(X + (90 if X < 400 else -30), Y)), 13, not light) # and round the shins
    q = over(wrap, arr(s)); return over(im if light else over(im, glow(q, (1, 0.7, 0.2), 9, 0.55)), q)
def bust(im, light, k, x, y, rot=0): P = suit(light); return onto(im, put([(cut(dress(man, light, KEEP), 1 - KEEP), at(0, 0)), (P['head'], at(0, 0))]), k, x, y, rot, (545, 290))
def confuse():
    im = night(PURP, [(((-20, 420), (80, 300), (60, 180), (150, 90)), 20), (((470, 440), (390, 330), (420, 200), (330, 110)), 20)], 9, False, ((0.03, 0.01, 0.06), (0.1, 0.04, 0.17))); f = bust(im, False, 1.1, 224, 300, 5); im = over(over(im, glow(f, (0.55, 0.2, 0.95), 16, 1)), f); s, c = surf()
    for i, (rx, ry, w) in enumerate(((118, 30, 13), (84, 20, 9), (140, 38, 5))): # a ring of dizziness over his head
        c.save(); c.translate(224, 92); c.rotate(-0.1 + i * 0.07)
        for q, col in ((w + 5, (0.35, 0.1, 0.65, 0.8)), (w, (0.66, 0.36, 1, 0.95)), (w * 0.35, (0.95, 0.85, 1, 1))): c.save(); c.scale(rx, ry); c.arc(0, 0, 1, 0.5 + i * 0.9, 5.9 + i * 0.9); c.restore(); c.set_line_width(q); c.set_source_rgba(*col); c.stroke()
        c.restore()
    q = arr(s); return over(over(im, glow(q, (0.6, 0.25, 1), 10, 0.6)), q)
def ink(rgb, c, lo, hi): # c = what the colour of the light is, as (r, g, b) weights; how much of it there is becomes brush strokes
    e = ((rgb @ np.array(c, np.float32) - lo) / (hi - lo)).clip(0, 1); return e
def crop(d, y): return cv2.resize(d[y:y + 916], (W * S, H * S), interpolation=cv2.INTER_AREA)
def clean(d, x, y, a, b): m = np.zeros(d.shape[:2], np.uint8); cv2.ellipse(m, (x, y), (a, b), 0, 0, 360, 255, -1); d[..., :3] = cv2.inpaint((d[..., :3] * 255).astype(np.uint8), m, 5, cv2.INPAINT_TELEA) / 255.0; return d
def strokes(im, d, y, e, cols): # from light to full colour, as strong as the light is
    e = crop(e.astype(np.float32), y)[..., None]; col = np.where(e < 0.5, np.array(cols[2]) * (1 - e * 2) + np.array(cols[1]) * e * 2, np.array(cols[1]) * (2 - e * 2) + np.array(cols[0]) * (e * 2 - 1)); q = np.dstack([col, (e[..., 0] * 1.5).clip(0, 1)]).astype(np.float32); return over(im, q)
# ---- pictures of the user, both classes as they are ----
def unstar(d): # the star the tool has left near the lower right corner is white laid over the picture (shape and strength measured): taken off again
    h, w = d.shape[:2]; y, x = np.mgrid[0:280, 0:280] / 4.0 - 34.875; m = (((np.abs(x) / 26) ** 0.68 + (np.abs(y) / 26) ** 0.68) < 1).astype(np.float32).reshape(70, 4, 70, 4).mean((1, 3)); k = cv2.GaussianBlur(m, (0, 0), 0.5)[..., None] * 0.285; p = np.s_[h - 155:h - 85, w - 155:w - 85, :3]; d[p] = ((d[p] - k) / (1 - k)).clip(0, 1); return d
def given(name, top): # the height that fits the card, from `top` down; where he needs more room both sides are stretched a little
    d = load(f'src/{name}.webp')
    if name.endswith('special'): d = unstar(d)
    if name.startswith('exhaust'): L, M, R = d[:, :60], d[:, 60:-60], d[:, -60:]; d = np.hstack([cv2.resize(q, (75, d.shape[0]), interpolation=cv2.INTER_CUBIC) if q is not M else q for q in (L, M, R)])
    n = round(d.shape[1] * H / W); return cv2.resize(d[top:top + n], (W * S, H * S), interpolation=cv2.INTER_CUBIC)
# ---- Dribble: the picture of the user ----
RUNNER = [(145, 262), (150, 249), (174, 236), (230, 235), (276, 221), (312, 218), (355, 234), (408, 258), (404, 240), (412, 226), (404, 226), (430, 218), (412, 200), (452, 208), (454, 176), (482, 192), (512, 180), (536, 198), (546, 218), (556, 240), (576, 246), (560, 262), (566, 292), (548, 316), (584, 344), (606, 372), (640, 423), (636, 437), (662, 480), (657, 500), (610, 507), (565, 497), (526, 488), (513, 505), (518, 530), (517, 560), (508, 570), (511, 600), (503, 640), (496, 682), (481, 731), (460, 742), (433, 776), (422, 798), (408, 811), (400, 826), (332, 862), (334, 872), (326, 886), (357, 884), (400, 894), (430, 918), (450, 955), (452, 990), (440, 1030), (414, 1060), (380, 1074), (340, 1074), (300, 1058), (270, 1062), (222, 1069), (195, 1032), (191, 985), (196, 950), (220, 905), (242, 880), (279, 745), (314, 710), (345, 688), (320, 664), (322, 610), (316, 580), (321, 540), (331, 517), (334, 500), (364, 455), (369, 430), (374, 380), (369, 340), (349, 316), (321, 303), (316, 282), (299, 266), (250, 262), (206, 265), (167, 300), (160, 291)]
def runner(): return trace('dribble', RUNNER, [[(536, 458), (551, 438), (569, 455)]])
def dribble(light):
    d = load('src/dribble.webp')
    if not light: return crop(clean(d, 748, 1030, 34, 40), 180) # his picture as it is, without the mark of the tool in the corner
    R = runner(); ball = np.zeros(R.shape[:2], np.float32); cv2.circle(ball, (357, 979), 97, 1, -1); head = poly(R.shape, [(395, 165), (585, 165), (585, 300), (545, 320), (520, 350), (480, 372), (440, 330), (425, 300), (395, 270)]); F = R.copy(); rgb = R[..., :3]; L = rgb @ np.array([0.3, 0.55, 0.15], np.float32); sat = rgb.max(-1) - rgb.min(-1); skin = ((sat - 0.17) / 0.1).clip(0, 1) * ((L - 0.22) / 0.12).clip(0, 1); k = (1 - ball) * (1 - head) * (1 - cv2.GaussianBlur(skin, (0, 0), 0.8)); g = np.interp(L, [0, 0.07, 0.14, 0.22, 0.32, 0.45, 1], [0.05, 0.12, 0.5, 0.76, 0.9, 0.97, 1]); F[..., :3] = rgb * (1 - k[..., None]) + g[..., None] * np.array([0.95, 0.965, 1]) * k[..., None]; F = F.astype(np.float32)
    rgb = d[..., :3]; y = np.arange(1152)[:, None]; e = ink(rgb, (1.0, 0.25, -1.2), 0.3, 0.62); im = strokes(day(hexc('#ffe3c2'), ORANGE, [(((470, 60), (400, 200), (330, 250), (210, 270)), 22)], 8), d, 180, e, ORANGE)
    for dx, a in ((150, 0.3), (-130, 0.22)): # where he was a moment ago
        q = warp(F, np.array([[0.92, 0, dx + 34.], [0, 0.92, 40]]), (864, 1152)); q[..., :3] = q[..., :3] * 0.5 + np.array([1, 0.76, 0.5]) * 0.5; q[..., 3] *= a * np.linspace(1.2, 0, 1152)[:, None].clip(0, 1); im = over(im, crop(q.astype(np.float32), 180))
    return over(shadow(im, 150, 452, 120, 12, 0.35), crop(F, 180))
def poach(): # the picture of before without the rest of another background behind the card
    im = load('../../../../assets/cards/poach_basic.webp'); m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [np.array([(400, 216), (448, 205), (448, 326), (382, 326)])], 255); k = (m / 255.0)[..., None]; im[..., :3] = im[..., :3] * (1 - k) + np.array([0.99, 0.965, 0.9]) * k; return im
ALL = {'poach_basic': poach, 'exhaust_basic': lambda: given('exhaust_basic', 92), 'exhaust_special': lambda: given('exhaust_special', 92), 'restrict_basic': lambda: restrict(True), 'restrict_special': lambda: restrict(False), 'foresee_basic': lambda: given('foresee_basic', 40), 'foresee_special': lambda: given('foresee_special', 40), 'confuse_basic': confuse, 'block_basic': lambda: given('block_basic', 42), 'block_special': lambda: given('block_special', 42), 'dribble_basic': lambda: dribble(True), 'dribble_special': lambda: dribble(False)}
def figure(): # the mystery player himself, with the light round him, for portraits
    im = load('src/mystery.webp'); im[985:1085, 690:800, 3] = 0; X = np.arange(864)[None]; ball = np.hypot(X - 490, np.arange(1152)[:, None] - 1039) < 64; im[ball & (X < 551), 3] = 0; im[..., 3] = np.where(im[..., 3] < 0.05, 0, im[..., 3]); warm = ((im[..., 0] - im[..., 2] - 0.05) / 0.08).clip(0, 1)[..., None]; im[..., :3] = im[..., :3] * (1 - warm) + (im[..., :3].mean(-1, keepdims=True) * np.array([0.2, 0.21, 0.32]) + 0.015) * warm; q = cv2.resize(np.dstack([im[..., :3] * im[..., 3:], im[..., 3]]), (648, 864), interpolation=cv2.INTER_AREA); q[..., :3] /= np.maximum(q[..., 3:], 1e-3); Image.fromarray((q.clip(0, 1) * 255).round().astype(np.uint8)).save('out/mystery.webp', quality=88, method=6)
if __name__ == '__main__':
    if len(sys.argv) < 2 or 'mystery' in sys.argv: figure(); sys.argv = [a for a in sys.argv if a != 'mystery'] if len(sys.argv) != 2 else sys.argv[:1] + ['poach_basic']
    for n in sys.argv[1:] or ALL: save(ALL[n](), n)
