"""The foliage sprite atlas, drawn in code: every leaf is a pair of flat-shaded halves with a midrib, then the sheet
is reduced to hard-edged, palette-limited texels to match the baked assets. All plants share it.

Add a sprite: write a painter fn(pen) and register it in SPRITES with its cell size. Painters work in unit cell
coordinates: x in -0.5..0.5, y from 0 (attachment) to 1 (tip)."""
import os, sys
import numpy as np

RES, SS = 1024, 3                 # atlas size, supersampling while drawing


class Pen:
    """PIL drawing in unit cell coordinates, with leaf-shaped brushes."""

    def __init__(self, draw, x, y, w, h, seed):
        self.d, self.o, self.s = draw, (x, y), (w, h)
        self.asp = h / w                               # unit y is this many times longer than unit x
        self.rng = np.random.default_rng(seed)

    def px(self, p):
        p = np.atleast_2d(p)
        return [((self.o[0] + (0.5 + x) * self.s[0]) * SS, (self.o[1] + (1 - y) * self.s[1]) * SS) for x, y in p]

    def poly(self, pts, col):
        self.d.polygon(self.px(pts), fill=tuple(int(255 * min(1, max(0, c))) for c in col) + (255,))

    def line(self, pts, col, w):
        self.d.line(self.px(pts), fill=tuple(int(255 * min(1, max(0, c))) for c in col) + (255,),
                    width=max(1, int(w * self.s[0] * SS)), joint='curve')

    def leaf(self, base, ang, length, width, col, bend=0.0, peak=0.42, rib=True, tear=0, contrast=0.22, n=12):
        """Leaf from base at angle ang (deg from up, + right). length and width in cell widths."""
        t = np.linspace(0, 1, n)
        a = np.radians(ang) + bend * t
        step = length / (n - 1)
        x = base[0] + np.concatenate([[0], np.cumsum(np.sin(a[:-1]) * step)])
        y = base[1] + np.concatenate([[0], np.cumsum(np.cos(a[:-1]) * step)]) / self.asp
        w = width / 2 * np.where(t < peak, np.sin(np.clip(t / peak, 0, 1) * np.pi / 2) ** 0.8,
                                 np.cos(np.clip((t - peak) / (1 - peak), 0, 1) * np.pi / 2) ** 0.9)
        nx, ny = np.cos(a), -np.sin(a) / self.asp
        c = np.asarray(col)
        for s, k in ((-1, 1 + contrast * 0.5), (1, 1 - contrast)):
            edge = np.stack([x + s * nx * w, y + s * ny * w], 1)
            self.poly(np.concatenate([np.stack([x, y], 1), edge[::-1]]), c * k)
        for i in range(tear):                          # splits running in from the edge (banana)
            j = int(self.rng.integers(2, n - 2)); s = self.rng.choice((-1, 1))
            p = np.array([x[j], y[j]])
            q = p + np.array([s * nx[j] * w[j] * 1.1, s * ny[j] * w[j] * 1.1 + 0.02])
            self.d.polygon(self.px([p + (q - p) * 0.25, q + [0, 0.008], q - [0, 0.008]]), fill=(0, 0, 0, 0))
        if rib:
            self.line(np.stack([x, y], 1)[:-1], c * 1.35 + 0.04, max(width * 0.07, 0.012))
        return np.stack([x, y], 1)


def vary(rng, col, v=0.12, warm=0.05):
    k = 1 + rng.uniform(-v, v)
    w = rng.uniform(-warm, warm)
    return np.asarray(col) * k + np.array([w, w * 0.4, -w * 0.4])


G = dict(deep=(0.13, 0.27, 0.10), mid=(0.23, 0.42, 0.13), lit=(0.38, 0.56, 0.17), lime=(0.56, 0.68, 0.24),
         blue=(0.14, 0.33, 0.20), dry=(0.62, 0.48, 0.25), brown=(0.40, 0.27, 0.15), stem=(0.30, 0.33, 0.13))


def pinnate(col, tip, n=26, length=0.52, width=0.075, droop=0.5, ang=58, start=0.10):
    """Feather frond (palms, ferns)."""
    def f(p):
        for i in range(n):
            t = i / (n - 1)
            y = start + (0.89 - start) * t
            L = length * (np.sin(np.pi * (0.16 + 0.80 * t)) ** 0.7)
            c = np.asarray(col) * (1 - t) + np.asarray(tip) * t
            for s in (-1, 1):
                p.leaf((0, y - 0.01 * s), s * (ang - 38 * t + p.rng.uniform(-5, 5)), L * p.rng.uniform(0.85, 1.05), width,
                       vary(p.rng, c), bend=s * droop * p.rng.uniform(0.5, 1.2), rib=False, n=7)
        p.line([(0, 0), (0, 0.90)], np.asarray(tip) * 1.15, 0.035)
    return f


def cluster(cols, n=60, size=(0.20, 0.30), slim=0.5, spread=0.36, twigs=True):
    """A spray of broad leaves filling the cell: canopy cards. Dark leaves behind, bright ones in front."""
    def f(p):
        if twigs:
            for a in np.linspace(-70, 70, 6):
                r = np.radians(a)
                p.line([(0, 0.12), (np.sin(r) * 0.33, 0.45 + np.cos(r) * 0.33)], G['brown'], 0.014)
        for i in range(n):
            t = i / n
            a, r = p.rng.uniform(0, 2 * np.pi), spread * np.sqrt(p.rng.uniform(0, 1)) * (1.05 - 0.25 * t)
            x, y = np.cos(a) * r, 0.50 + np.sin(a) * r
            c = cols[min(int(t * len(cols)), len(cols) - 1)]
            out = np.degrees(np.arctan2(x, y - 0.35)) + p.rng.uniform(-45, 45)
            L = p.rng.uniform(*size) * (1.1 - 0.3 * t)
            r = np.radians(out)
            p.leaf((x - np.sin(r) * L * 0.4, y - np.cos(r) * L * 0.4), out, L, L * slim, vary(p.rng, c), n=8,
                   bend=p.rng.uniform(-0.4, 0.4))
    return f


def broad(col, w=0.86, lobes=True):
    """Elephant-ear (taro) leaf with drooping back lobes and strong veins."""
    def f(p):
        c = np.asarray(col)
        for s, k in ((-1, 1.10), (1, 0.82)):
            pts = [(0, 0.24), (s * 0.05, 0.10), (s * 0.20, 0.03), (s * 0.36, 0.10), (s * w / 2, 0.30), (s * 0.40, 0.50),
                   (s * 0.27, 0.72), (s * 0.11, 0.90), (0, 0.99)]
            p.poly(pts, c * k)
        for s in (-1, 1):
            for y0, y1, x1 in ((0.24, 0.10, 0.27), (0.27, 0.33, 0.39), (0.40, 0.53, 0.35), (0.55, 0.70, 0.25), (0.70, 0.83, 0.14)):
                p.line([(0, y0), (s * x1, y1)], c * 1.45 + 0.03, 0.016)
        p.line([(0, 0.0), (0, 0.97)], c * 1.6 + 0.05, 0.03)
    return f


def banana(p):
    c = np.asarray(G['lit']) * 0.95
    p.leaf((0, 0.02), 0, 0.96 * p.asp, 0.90, c, peak=0.40, tear=26, contrast=0.20, n=30)
    for y in np.linspace(0.08, 0.92, 26):
        for s in (-1, 1):
            w = 0.40 * np.sin(np.pi * min(0.98, y + 0.04)) ** 0.6
            p.d.line(p.px([(0, y), (s * w * 0.8, y + 0.035)]), fill=tuple(int(255 * k) for k in c * 0.72) + (255,), width=SS)
    p.line([(0, 0), (0, 0.95)], G['lime'], 0.07)


def fan(p):
    n = 17
    for i in range(n):
        a = -108 + 216 * i / (n - 1)
        c = np.asarray(G['mid']) * 0.7 + np.asarray(G['lit']) * 0.3
        p.leaf((0, 0.42), a, 0.52 * p.rng.uniform(0.92, 1.04), 0.13, vary(p.rng, c, 0.10), peak=0.65, rib=True, n=8)
    p.line([(0, 0), (0, 0.43)], G['stem'], 0.03)


def vine(col, tip, leaves=30, size=0.52):
    """Hanging strand, attachment at y = 1 (cards hang it from the top)."""
    def f(p):
        y = np.linspace(0, 1, 24)
        x = 0.07 * np.sin(y * 9) + 0.03 * np.sin(y * 23)
        p.line(np.stack([x, y], 1), G['brown'], 0.06)
        for i in range(leaves):
            t = p.rng.uniform(0.03, 0.97)
            s = p.rng.choice((-1, 1))
            c = np.asarray(tip) * (1 - t) + np.asarray(col) * t
            p.leaf((np.interp(t, y, x), t), s * p.rng.uniform(95, 160), size * p.rng.uniform(0.6, 1.0), size * 0.55,
                   vary(p.rng, c), n=7)
    return f


def roots(p):
    for i in range(9):
        x0, L = p.rng.uniform(-0.38, 0.38), p.rng.uniform(0.55, 1.0)
        y = np.linspace(1, 1 - L, 16)
        x = x0 + 0.05 * np.sin(y * p.rng.uniform(8, 16) + i)
        p.line(np.stack([x, y], 1), vary(p.rng, (0.40, 0.31, 0.21)), p.rng.uniform(0.04, 0.09))


def grass(cols, n=46, w=0.045, seedheads=False):
    def f(p):
        for i in range(n):
            t = i / n
            x = p.rng.uniform(-0.34, 0.34) * (1 - 0.2 * t)
            L = p.rng.uniform(0.45, 0.93) * (1.05 - 0.45 * t) * p.asp
            c = vary(p.rng, cols[min(int(t * len(cols)), len(cols) - 1)])
            pts = p.leaf((x, 0), x * 60 + p.rng.uniform(-12, 12), L, w, c, bend=p.rng.uniform(-0.7, 0.7), peak=0.2, rib=False, n=9)
            if seedheads and i % 6 == 0:
                p.leaf(pts[-3], np.degrees(np.arctan2(pts[-1][0] - pts[-3][0], pts[-1][1] - pts[-3][1])), 0.2, 0.06, G['dry'], rib=False)
    return f


def creeper(p):
    """Seen from above: ground cover, radiating from the centre."""
    for i in range(210):
        a, r = p.rng.uniform(0, 2 * np.pi), 0.42 * np.sqrt(p.rng.uniform(0, 1))
        c = [G['deep'], G['mid'], G['lit']][min(2, i // 75)]
        p.leaf((np.cos(a) * r, 0.5 + np.sin(a) * r), p.rng.uniform(0, 360), 0.15, 0.11, vary(p.rng, c), n=7, rib=i > 90)


def litter(p):
    """Fallen leaves on the ground."""
    for i in range(60):
        a, r = p.rng.uniform(0, 2 * np.pi), 0.42 * np.sqrt(p.rng.uniform(0, 1))
        c = [G['brown'], (0.50, 0.30, 0.14), G['dry'], (0.45, 0.38, 0.16)][i % 4]
        p.leaf((np.cos(a) * r, 0.5 + np.sin(a) * r), p.rng.uniform(0, 360), 0.16, 0.075, vary(p.rng, c), n=7)


def heliconia(p):
    """Hanging-claw flower spike: red bracts edged with yellow."""
    p.line([(0, 0), (0, 0.95)], G['stem'], 0.09)
    for i in range(7):
        s, y = (-1) ** i, 0.30 + i * 0.092
        L = 0.50 * (1.05 - i * 0.09)
        p.leaf((0, y), s * 62, L, 0.24, (0.95, 0.72, 0.20), bend=-s * 0.5, rib=False, n=9)
        p.leaf((0, y + 0.008), s * 60, L * 0.86, 0.17, (0.80, 0.16, 0.10), bend=-s * 0.5, rib=False, n=9)


def orchid(p):
    p.line([(0, 0), (0.04, 0.5), (0.16, 0.95)], G['stem'], 0.05)
    for i in range(6):
        t = 0.38 + i * 0.105
        x, y = 0.04 + 0.13 * max(0, t - 0.5) * 2 + (-1) ** i * 0.17, t
        for a in range(0, 360, 72):
            p.leaf((x, y), a + i * 20, 0.17, 0.12, vary(p.rng, (0.86, 0.50, 0.72), 0.08), rib=False, n=6)
        p.leaf((x, y - 0.012), 180, 0.08, 0.07, (0.95, 0.80, 0.30), rib=False, n=5)


def thatch(p):
    """Shingle of dried palm leaf: attachment at y = 1, ragged hem at the bottom."""
    for i in range(110):
        t = i / 110
        x = p.rng.uniform(-0.5, 0.5)
        c = vary(p.rng, [G['brown'], (0.52, 0.38, 0.20), G['dry'], (0.72, 0.58, 0.33)][min(3, int(t * 4))])
        p.leaf((x, 1.0), 180 + p.rng.uniform(-7, 7), p.asp * p.rng.uniform(0.72, 0.99), 0.075, c, peak=0.3, rib=False, n=6)


#            name            cell (w, h)  painter
SPRITES = {
    'palm':        ((160, 384), pinnate(G['mid'], G['lit'], n=30)),
    'palm_dead':   ((160, 384), pinnate(G['brown'], G['dry'], n=24, droop=1.0, ang=40)),
    'banana':      ((128, 384), banana),
    'fern':        ((128, 384), pinnate(G['mid'], G['lime'], n=34, width=0.085, droop=0.2, ang=74, length=0.50, start=0.05)),
    'vine':        ((96, 384), vine(G['deep'], G['lit'])),
    'roots':       ((96, 384), roots),
    'heliconia':   ((96, 256), heliconia),
    'orchid':      ((96, 256), orchid),
    'canopy_deep': ((256, 256), cluster([G['deep'], G['deep'], G['mid'], G['mid'], G['lit']])),
    'canopy_lit':  ((256, 256), cluster([G['deep'], G['mid'], G['lit'], G['lit'], G['lime']], n=70, size=(0.17, 0.25))),
    'canopy_fine': ((256, 256), cluster([G['deep'], G['blue'], G['mid'], G['lit']], n=130, size=(0.10, 0.17), slim=0.55)),
    'fan':         ((256, 256), fan),
    'taro':        ((160, 256), broad(G['mid'])),
    'taro_lit':    ((160, 256), broad((0.36, 0.55, 0.20))),
    'bamboo':      ((256, 256), cluster([G['deep'], G['mid'], G['lit'], G['lime']], n=95, size=(0.20, 0.32), slim=0.17)),
    'grass':       ((192, 128), grass([G['deep'], G['mid'], G['lit'], G['lime']])),
    'reed':        ((160, 256), grass([G['mid'], G['lit'], G['dry']], n=34, w=0.05, seedheads=True)),
    'creeper':     ((256, 256), creeper),
    'litter':      ((128, 128), litter),
    'thatch':      ((256, 128), thatch),
}


def _layout(sprites, size, nm_atlas):
    """Shelf-pack the cells (tallest first). Returns {name: (x, y, w, h, atlas)} in atlas pixels."""
    out, x, y, row = {}, 0, 0, 0
    for nm, ((w, h), _) in sorted(sprites.items(), key=lambda kv: (-kv[1][0][1], kv[0])):
        if x + w > size[0]:
            x, y, row = 0, y + row, 0
        out[nm] = (x, y, w, h, nm_atlas)
        x, row = x + w, max(row, h)
    assert y + row <= size[1], f"foliage atlas {nm_atlas} is full: needs {y + row}px of {size[1]}"
    return out


from .leafart_flora import FLORA                                          # painters there use the brushes above

# atlas name -> (sprites, (width, height), colours: shared by the sheet, or per cell when negative). A kit's leaves all come from one atlas
# (Kit.leaf_atlas); adding a sprite to an atlas moves its cells, so every kit that uses that atlas must be exported again
ATLASES = {'foliage': (SPRITES, (RES, RES), 56), 'flora': (FLORA, (2048, 1152), -14)}
CELLS = {k: c for nm, (sprites, size, _) in ATLASES.items() for k, c in _layout(sprites, size, nm).items()}


def uv(name, x, y):
    """Cell coordinates (x in 0..1 across, y in 0..1 up from the attachment) -> atlas UV (V up)."""
    cx, cy, w, h, atlas = CELLS[name]
    W, H = ATLASES[atlas][1]
    pad = 1.0
    return np.stack([(cx + pad + np.asarray(x, float) * (w - 2 * pad)) / W,
                     1 - (cy + pad + (1 - np.asarray(y, float)) * (h - 2 * pad)) / H], -1)


def draw(path, atlas='foliage'):
    from PIL import Image, ImageDraw
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "blender", "lib"))
    from pixel import kmeans_palette, nearest
    sprites, (W, H), colors = ATLASES[atlas]
    big = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    cells = {k: c for k, c in CELLS.items() if c[4] == atlas}
    for i, (nm, (x, y, w, h, _)) in enumerate(cells.items()):
        cell = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))         # painted alone, so nothing spills over
        sprites[nm][1](Pen(ImageDraw.Draw(cell), 0, 0, w, h, seed=100 + i))
        big.paste(cell, (x * SS, y * SS))
    a = np.asarray(big, np.float32).reshape(H, SS, W, SS, 4) / 255
    al = a[..., 3:].sum((1, 3))
    rgb = ((a[..., :3] * a[..., 3:]).sum((1, 3)) / np.maximum(al, 1e-9)).astype(np.float64)
    solid = al[..., 0] / SS ** 2 > 0.45
    for x, y, w, h in ([(0, 0, W, H)] if colors > 0 else [c[:4] for c in cells.values()]):
        R, S = rgb[y:y + h, x:x + w], solid[y:y + h, x:x + w]
        C = kmeans_palette(R[S], abs(colors))
        R[S] = C[nearest(R[S], C)]
    fill, m = rgb.copy(), solid.copy()                                    # bleed colour outward so mips don't darken edges
    fill[~m] = 0
    for _ in range(24):
        acc, cnt = np.zeros_like(fill), np.zeros(m.shape)
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            r = np.roll(m, s, ax)
            acc += np.roll(fill, s, ax) * r[..., None]; cnt += r
        new = ~m & (cnt > 0)
        fill[new] = acc[new] / cnt[new][:, None]
        m |= new
    fill[~m] = rgb[solid].mean(0)
    out = np.concatenate([fill, solid[..., None]], -1)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), "RGBA").save(path)
    print(f"FOLIAGE atlas {path}: {len(cells)} sprites")


if __name__ == "__main__":
    draw(*sys.argv[1:])
