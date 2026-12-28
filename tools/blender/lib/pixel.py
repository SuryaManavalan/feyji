"""Pixel-art texture stage (numpy only, runs inside Blender or plain Python).

Turns smooth baked atlases into chunky low-res texels with a limited palette, the way stylised
low-poly games with pixel textures do it: box-downscale (bake margin keeps islands from bleeding),
contrast/saturation push, then k-means palette quantisation with no dithering, so shading falls into
flat blocks. Normal/rm maps are only downscaled (quantising them would band the lighting badly)."""
import numpy as np


def downscale(img, res):
    h, w = img.shape[:2]
    f = h // res
    if f <= 1:
        return img.copy()
    return img[:res * f, :res * f].reshape(res, f, res, f, -1).mean((1, 3))


def to_srgb(x):
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.clip(x, 0, None), 1 / 2.4) - 0.055)


def to_lin(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def push(rgb, contrast=1.1, saturation=1.15):
    """Contrast around mid-grey and saturation around luma (sRGB values)."""
    luma = rgb @ np.array([0.299, 0.587, 0.114])
    rgb = luma[..., None] + (rgb - luma[..., None]) * saturation
    rgb = 0.5 + (rgb - 0.5) * contrast
    return np.clip(rgb, 0, 1)


def kmeans_palette(px, k=64, iters=12, seed=0, sample=60000):
    """Palette of k colours for pixels px (N,3) (sRGB). k-means++-ish init, Lloyd iterations on a sample."""
    rng = np.random.default_rng(seed)
    s = px[rng.choice(len(px), min(sample, len(px)), replace=False)]
    C = [s[rng.integers(len(s))]]
    d2 = ((s - C[0]) ** 2).sum(1)
    for _ in range(1, k):
        C.append(s[rng.choice(len(s), p=d2 / d2.sum())] if d2.sum() > 0 else s[rng.integers(len(s))])
        d2 = np.minimum(d2, ((s - C[-1]) ** 2).sum(1))
    C = np.array(C)
    for _ in range(iters):
        lab = nearest(s, C)
        for j in range(k):
            m = lab == j
            if m.any():
                C[j] = s[m].mean(0)
    return C


def nearest(px, C, chunk=65536):
    out = np.empty(len(px), np.int32)
    for i in range(0, len(px), chunk):
        p = px[i:i + chunk]
        out[i:i + chunk] = np.argmin(((p[:, None, :] - C[None]) ** 2).sum(2), 1)
    return out


def pixelate_color(img, res=512, colors=64, contrast=1.1, saturation=1.15, sharpen=0.0, linear=False, lift=1.0, **_):
    """img: (H, W, 4) RGBA atlas (Blender pixel order; 8-bit images hold sRGB values, linear=False).
    Returns (res, res, 4) in the same encoding."""
    small = downscale(img, res)
    rgb = to_srgb(np.clip(small[..., :3], 0, 1)) if linear else np.clip(small[..., :3], 0, 1)
    if sharpen:
        blur = (np.roll(rgb, 1, 0) + np.roll(rgb, -1, 0) + np.roll(rgb, 1, 1) + np.roll(rgb, -1, 1)) / 4
        rgb = np.clip(rgb + sharpen * (rgb - blur), 0, 1)
    if lift != 1.0:                                      # brighter middle tones, black and white stay
        rgb = rgb ** (1 / lift)
    rgb = push(rgb, contrast, saturation)
    if colors:
        flat = rgb.reshape(-1, 3)
        used = flat[flat.sum(1) > 0.015]                 # ignore empty atlas background
        C = kmeans_palette(used if len(used) > colors else flat, colors)
        rgb = C[nearest(flat, C)].reshape(rgb.shape)
    out = small.copy()
    out[..., :3] = to_lin(rgb) if linear else rgb
    out[..., 3] = 1.0
    return out


def pixelate_data(img, res=512, normal=False, **_):
    small = downscale(img, res)
    if normal:
        n = small[..., :3] * 2 - 1
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
        small[..., :3] = n * 0.5 + 0.5
    small[..., 3] = 1.0
    return small
