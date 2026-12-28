"""Bold signs for the banners of the side goals: a swallow (race), a bell (bells), piled stones (carry), a drum with beaters (waves), a flame (guard).
Index maps for emblems.decal: 0 the cloth, 1 the sign, 2 its second colour, 3 the outline that keeps it readable from afar."""
import numpy as np
from .emblems import cached, _layer, tube, smooth

N = 256


def _done(main, second=None, line=6):
    from PIL import ImageFilter
    a = np.asarray(main) > 0
    b = np.zeros_like(a) if second is None else np.asarray(second) > 0
    from PIL import Image
    fat = np.asarray(Image.fromarray(((a | b) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * line + 1))) > 0
    out = np.zeros(a.shape, np.uint8)
    out[fat] = 3; out[a] = 1; out[b] = 2
    return out


@cached
def swallow():
    m, d = _layer(N, N); s, e = _layer(N, N)
    tube(d, smooth([(92, 168, 5), (118, 146, 15), (150, 116, 19), (178, 90, 15), (194, 76, 13)]))                       # tail to head, climbing to the right
    d.polygon([(200, 66), (226, 62), (204, 84)], fill=255)
    wing = lambda P: d.polygon([(int(x), int(y)) for x, y, _ in smooth([(*p, 1) for p in P], 10)], fill=255)
    wing([(160, 118), (140, 74), (94, 34), (34, 20), (70, 54), (92, 92), (126, 140), (160, 118)])
    wing([(164, 112), (196, 138), (214, 178), (210, 232), (190, 198), (164, 170), (134, 140), (164, 112)])
    d.polygon([(100, 176), (110, 142), (24, 190), (72, 180), (50, 236)], fill=255)                                        # the forked tail
    e.ellipse((190, 68, 200, 78), fill=255); tube(e, smooth([(132, 146, 3), (156, 124, 7), (178, 104, 3)]))
    return _done(m, s)


@cached
def bell():
    m, d = _layer(N, N); s, e = _layer(N, N)
    prof = smooth([(0, 40, 1), (20, 46, 1), (38, 64, 1), (44, 100, 1), (52, 140, 1), (70, 176, 1)], 8)
    d.polygon([(128 + x, y) for x, y, _ in prof] + [(128 - x, y) for x, y, _ in prof[::-1]], fill=255)
    d.rounded_rectangle((50, 174, 206, 192), 6, fill=255)
    d.ellipse((108, 10, 148, 50), fill=255); d.ellipse((119, 21, 137, 39), fill=0)
    d.ellipse((110, 196, 146, 230), fill=255)
    e.rectangle((86, 92, 170, 102), fill=255); e.rectangle((76, 146, 180, 156), fill=255)
    for i in range(5):
        x = 90 + i * 19; e.polygon([(x - 8, 140), (x + 8, 140), (x, 112)], fill=255)
    for k, r in enumerate((104, 122)):
        for a0 in (-28, 152):
            d.arc((128 - r, 128 - r, 128 + r, 128 + r), a0, a0 + 56, fill=255, width=9)
    return _done(m, s, 5)


@cached
def stones():
    m, d = _layer(N, N); s, e = _layer(N, N)
    for x, y, w, h in ((128, 206, 104, 34), (120, 148, 80, 28), (134, 100, 58, 24), (126, 60, 36, 20), (130, 28, 16, 12)):
        d.rounded_rectangle((x - w, y - h + 4, x + w, y + h - 4), int(h * 0.8), fill=255)
    for y in (232, 176, 124, 79, 42):                                                                                     # the gaps between them
        d.rectangle((0, y - 3, 255, y + 2), fill=0)
    tube(e, [(62, 192, 5), (88, 224, 5)]); tube(e, [(88, 192, 5), (62, 224, 5)]); tube(e, [(150, 206, 5), (206, 206, 5)])
    tube(e, smooth([(82, 148, 4), (110, 140, 4), (140, 154, 4), (166, 146, 4)])); e.ellipse((122, 90, 146, 110), fill=255)
    return _done(m, s)


@cached
def drum():
    m, d = _layer(N, N); s, e = _layer(N, N)
    for sx in (-1, 1):                                                                                                    # crossed beaters behind it
        tube(d, [(128 - sx * 104, 232, 8), (128 + sx * 86, 42, 8)]); d.ellipse((128 + sx * 90 - 24, 14, 128 + sx * 90 + 24, 62), fill=255)
    d.ellipse((46, 56, 210, 220), fill=255)
    e.ellipse((60, 70, 196, 206), fill=255); e.ellipse((74, 84, 182, 192), fill=0)
    for a in np.arange(0, 360, 30):
        x, y = 128 + 75 * np.cos(np.radians(a)), 138 + 75 * np.sin(np.radians(a)); e.ellipse((x - 5, y - 5, x + 5, y + 5), fill=0)
    e.ellipse((104, 114, 152, 162), fill=255)
    for a in np.arange(0, 360, 45):
        x, y = 128 + 38 * np.cos(np.radians(a)), 138 + 38 * np.sin(np.radians(a)); e.ellipse((x - 6, y - 6, x + 6, y + 6), fill=255)
    return _done(m, s)


@cached
def flame():
    m, d = _layer(N, N); s, e = _layer(N, N)
    fill = lambda D, P: D.polygon([(int(x), int(y)) for x, y, _ in smooth([(*p, 1) for p in P + P[:1]], 10)], fill=255)
    fill(d, [(128, 240), (66, 218), (44, 160), (66, 108), (60, 66), (92, 92), (112, 58), (120, 10), (152, 52), (158, 92), (184, 70), (190, 112), (212, 158), (190, 216)])
    fill(e, [(128, 232), (92, 212), (88, 172), (108, 146), (124, 104), (146, 142), (168, 172), (162, 212)])
    fill(d, [(128, 0), (127, 0), (128, 1)])
    return _done(m, s)


SIGNS = {'race': swallow, 'bells': bell, 'carry': stones, 'waves': drum, 'guard': flame}
