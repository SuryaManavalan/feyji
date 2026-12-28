"""Draws the painted frame of the bag and the shop (src/ui/Shop.js) -> public/ui/panel.png (nine slices, corner 40 px) and leaf.png (tiles).
usage: .venv/bin/python tools/ui/panel.py"""
import os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'ui')
rng = np.random.default_rng(4)
noise = lambda h, w, s, k=1: np.asarray(Image.fromarray(rng.uniform(0, 255, (max(2, h // s), max(2, w // (s * k)))).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255
C = lambda *c: np.array(c, float)
RED, RED_D, GOLD, GOLD_L, GOLD_D, INK, WOOD, WOOD_D = C(122, 30, 24), C(70, 15, 16), C(206, 146, 52), C(255, 219, 132), C(120, 70, 22), C(24, 14, 10), C(58, 38, 25), C(36, 23, 16)
N, B = 128, 40
im = np.zeros((N, N, 4))
y, x = np.mgrid[0:N, 0:N] + 0.0
d = np.minimum.reduce([x, y, N - 1 - x, N - 1 - y])                         # from the edge
put = lambda m, c: im.__setitem__((np.broadcast_to(m, (N, N)), slice(0, 3)), np.broadcast_to(c, (N, N, 3))[np.broadcast_to(m, (N, N))])
im[..., 3] = 255
g = noise(N, N, 4)[..., None]
im[..., :3] = WOOD * (0.82 + 0.36 * g)
along = np.where(np.minimum(y, N - 1 - y) < np.minimum(x, N - 1 - x), x, y)
put(d < 24, (RED * (0.75 + 0.5 * g)))
put((d >= 20) & (d < 24), GOLD * (0.8 + 0.4 * g)); put(d == 24, INK); put((d >= 20) & (d < 21), GOLD_L)
put(d < 6, GOLD * (0.75 + 0.45 * g)); put(d < 2, INK); put(d == 2, GOLD_L); put(d == 6, INK); put(d == 5, GOLD_D)
# a running row of lotus petals along the red, 8 px each, so the slices repeat without a seam
u = np.abs((along % 16) - 7.5) / 7.5; t = (d - 7) / 12
pet = (t > 0.05) & (t < 0.95) & (u < np.sqrt(np.clip(1 - t, 0, 1)) * 0.95)
put(pet, GOLD * (0.85 + 0.3 * g)); put(pet & (u < np.sqrt(np.clip(1 - t, 0, 1)) * 0.62), RED_D); put(pet & (u < 0.12) & (t < 0.6), GOLD_L)
# corners: a square boss with an eight-petalled lotus
for cx, cy in ((15.5, 15.5), (N - 16.5, 15.5), (15.5, N - 16.5), (N - 16.5, N - 16.5)):
    q, r, a = np.maximum(np.abs(x - cx), np.abs(y - cy)), np.hypot(x - cx, y - cy), np.arctan2(y - cy, x - cx)
    put(q < 15, GOLD * (0.7 + 0.45 * g)); put((q >= 14) & (q < 15), INK); put((q >= 13) & (q < 14), GOLD_L); put(q < 11, RED_D * (0.8 + 0.4 * g))
    put(r < 5.5 + 4.6 * np.abs(np.cos(a * 4)), GOLD); put(r < 3.6 + 3.0 * np.abs(np.cos(a * 4)), RED); put(r < 3.4, GOLD_L); put(r < 1.8, RED_D)
chip = (noise(N, N, 5) > 0.72) & (d < 24)                                        # worn: wood shows through
put(chip, WOOD_D * (0.8 + 0.6 * g))
out = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), 'RGBA')
out.convert('RGB').quantize(40).convert('RGB').save(os.path.join(OUT, 'panel.png'))
W, H = 192, 96                                                               # palm leaf: fibres along x, tiles
f = np.fft.irfft2(np.fft.rfft2(rng.normal(size=(H, W))) * np.exp(-((np.fft.fftfreq(H)[:, None] * 2.2) ** 2 + (np.fft.rfftfreq(W)[None] * 26) ** 2)), s=(H, W))
f = (f - f.min()) / np.ptp(f)
leaf = C(203, 170, 112) * (0.78 + 0.34 * f[..., None])
leaf[(f > 0.80)] = C(150, 112, 62); leaf[f < 0.2] = C(226, 199, 144)
Image.fromarray(np.clip(leaf, 0, 255).astype(np.uint8)).quantize(16).convert('RGB').save(os.path.join(OUT, 'leaf.png'))
