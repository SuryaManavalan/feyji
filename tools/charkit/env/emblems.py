"""Emblems for cloth (flags, sails, banners): flat pictures drawn in code as index maps, painted onto a Patches sheet with
decal(). An index map holds a small int per pixel (0 = the ground, 1.. = parts); colours are chosen where it is painted,
so one emblem works in any palette.

    img = tiger_fish()                      # (H, W) uint8, see TIGER_FISH for what each index is
    k = decal(img, u, v)                    # u, v in 0..1 (v up) -> index per point (nearest), 0 outside

Shapes are built from tubes (circles swept along a polyline with a varying radius), polygons and ellipses, then
outlined by dilating the silhouette. Coordinates are in pixels of a W x H canvas, y down (PIL)."""
import os
import numpy as np

# drawn once with PIL (the charkit venv) and kept here, so Blender's Python, which has no PIL, reads the array
CACHE = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'assets', 'out', '_emblems')


def cached(fn):
    def get(*a, **k):
        path = os.path.join(CACHE, f"{fn.__name__}_{'_'.join(map(str, a + tuple(k.values()))) or 'default'}.npy")
        if os.path.exists(path):
            return np.load(path)
        img = fn(*a, **k)
        os.makedirs(CACHE, exist_ok=True)
        np.save(path, img)
        return img
    get.__name__ = fn.__name__
    return get

# what the indices of tiger_fish() are
TIGER_FISH = {'body': 1, 'dark': 2, 'outline': 3, 'light': 4, 'fish': 5}


def _layer(W, H):
    from PIL import Image, ImageDraw
    im = Image.new('L', (W, H), 0)
    return im, ImageDraw.Draw(im)


def tube(d, pts, fill=255, step=2.0):
    """Circles swept along [(x, y, r), ...] (linear in between)."""
    for (x0, y0, r0), (x1, y1, r1) in zip(pts[:-1], pts[1:]):
        n = max(1, int(np.hypot(x1 - x0, y1 - y0) / step))
        for t in np.linspace(0, 1, n + 1):
            x, y, r = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t
            d.ellipse((x - r, y - r, x + r, y + r), fill=fill)


def smooth(pts, n=8):
    """Catmull-Rom through [(x, y, r), ...]: a fair curve for tube()."""
    P = np.array(pts, float)
    P = np.vstack([P[0], P, P[-1]])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2])
    return [tuple(q) for q in out]


@cached
def tiger_fish(W=640, H=400, outline=7):
    """The Chola tiger (puli) rampant, facing right, two forepaws raised with claws out; from the waist down a fish
    with scales, curling down and back up into a forked tail. After the seated tigers of Chola coins and seals, drawn
    with the hybrid's fish half like the sea-creatures (makara) of temple toranas."""
    from PIL import Image, ImageFilter, ImageChops
    fish, df = _layer(W, H)
    body, db = _layer(W, H)
    dark, dd = _layer(W, H)
    light, dl = _layer(W, H)
    # --- the fish half: from the waist, down and round to the left, up into the tail
    spine = smooth([(345, 215, 66), (285, 268, 60), (205, 300, 50), (128, 286, 39), (80, 238, 27), (70, 186, 17), (78, 150, 11)])
    tube(df, spine)
    df.polygon([(80, 160), (20, 70), (62, 96), (96, 40), (104, 122), (96, 162)], fill=255)          # the forked tail fin
    df.polygon([(220, 254), (196, 200), (250, 226), (262, 252)], fill=255)                          # dorsal fin
    df.polygon([(240, 330), (212, 372), (262, 346)], fill=255)                                      # a ventral fin
    # --- the tiger half: chest, shoulder, head, raised forelegs
    db.ellipse((300, 120, 430, 260), fill=255)                                                       # chest
    db.ellipse((330, 95, 420, 175), fill=255)                                                        # shoulder
    db.ellipse((395, 48, 515, 158), fill=255)                                                        # head
    db.ellipse((470, 95, 545, 150), fill=255)                                                        # muzzle
    db.polygon([(405, 70), (398, 22), (440, 52)], fill=255); db.polygon([(452, 50), (478, 14), (492, 58)], fill=255)   # ears
    tube(db, smooth([(395, 150, 30), (455, 160, 26), (520, 172, 22), (556, 176, 20)]))               # the upper foreleg
    tube(db, smooth([(380, 210, 30), (440, 236, 26), (500, 254, 22), (536, 256, 20)]))               # the lower foreleg
    db.ellipse((540, 156, 586, 198), fill=255); db.ellipse((520, 236, 566, 278), fill=255)          # paws
    tube(db, smooth([(330, 120, 14), (296, 84, 12), (300, 46, 10), (334, 30, 9), (352, 46, 8)]))     # the tiger's tail, curled over its back
    # --- claws, fangs, eye (light)
    for px, py in ((584, 168), (586, 182), (580, 195), (564, 248), (566, 262), (560, 275)):
        dl.polygon([(px - 4, py - 5), (px + 16, py + 2), (px - 4, py + 6)], fill=255)
    dl.polygon([(500, 140), (508, 166), (516, 140)], fill=255); dl.polygon([(524, 140), (530, 160), (536, 140)], fill=255)
    dl.ellipse((462, 78, 488, 96), fill=255)
    dl.ellipse((470, 120, 545, 140), fill=255)                                                       # the open mouth's lips
    # --- dark: stripes, the eye's pupil, mouth, nose, the scales
    dd.ellipse((470, 80, 484, 94), fill=255); dd.ellipse((532, 98, 548, 112), fill=255)
    dd.polygon([(488, 128), (545, 126), (540, 136), (492, 134)], fill=255)
    for x0, y0, x1, y1, w in ((415, 60, 440, 92, 7), (432, 52, 452, 84, 6), (420, 112, 452, 104, 6), (420, 128, 448, 128, 5),
                              (350, 112, 376, 150, 9), (372, 108, 398, 146, 8), (322, 138, 350, 180, 10), (318, 182, 352, 214, 9),
                              (360, 168, 384, 214, 9), (395, 182, 410, 226, 8), (430, 150, 438, 174, 7), (468, 158, 474, 184, 7),
                              (504, 166, 508, 190, 6), (432, 226, 440, 250, 7), (468, 238, 474, 262, 7), (300, 64, 318, 70, 5), (318, 40, 330, 50, 4)):
        tube(dd, [(x0, y0, w), ((x0 + x1) / 2 + 4, (y0 + y1) / 2, w * 0.8), (x1, y1, w * 0.3)], step=1.0)
    scales, ds = _layer(W, H)
    for j, y in enumerate(range(170, 400, 20)):                                                      # overlapping scale arcs
        for x in range(0 + (j % 2) * 13, 360, 26):
            ds.arc((x - 14, y - 14, x + 14, y + 14), 20, 160, fill=255, width=3)
    fins, dfi = _layer(W, H)
    for a, b in (((80, 158), (30, 76)), ((88, 156), (62, 98)), ((92, 156), (96, 50)), ((97, 158), (102, 118)), ((210, 236), (200, 206)), ((232, 240), (226, 214))):
        dfi.line([a, b], fill=255, width=3)
    fish_only = ImageChops.subtract(fish, body)
    dark = ImageChops.lighter(dark, ImageChops.multiply(ImageChops.multiply(scales, fish_only), Image.eval(fish_only, lambda v: 255 if v else 0)))
    dark = ImageChops.lighter(dark, ImageChops.multiply(fins, fish))
    silhouette = ImageChops.lighter(fish, body)
    rim = silhouette.filter(ImageFilter.MaxFilter(outline * 2 + 1))
    out = np.zeros((H, W), np.uint8)
    A = lambda im: np.array(im) > 127
    out[A(rim)] = TIGER_FISH['outline']
    out[A(fish)] = TIGER_FISH['fish']
    out[A(body)] = TIGER_FISH['body']
    seam = A(body.filter(ImageFilter.MaxFilter(7))) & ~A(body) & A(fish)                              # where the fur meets the scales
    out[seam] = TIGER_FISH['outline']
    out[A(light)] = TIGER_FISH['light']
    out[A(dark) & (A(silhouette))] = TIGER_FISH['dark']
    return out


def decal(img, u, v, fit=(0.0, 0.0, 1.0, 1.0)):
    """Index of img at u, v (0..1, v up) inside the box fit = (u0, v0, u1, v1); 0 outside it."""
    u0, v0, u1, v1 = fit
    s, t = (np.asarray(u) - u0) / (u1 - u0), (np.asarray(v) - v0) / (v1 - v0)
    inside = (s >= 0) & (s < 1) & (t >= 0) & (t < 1)
    H, W = img.shape
    i = np.clip(((1 - t) * H).astype(int), 0, H - 1)
    j = np.clip((s * W).astype(int), 0, W - 1)
    return np.where(inside, img[i, j], 0)
