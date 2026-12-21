"""Stage pixel: pixel-art versions of the baked maps -> out/<name>/tex/px_*.png."""
import os
import bpy
import shade, pixel
from .common import CH, TEX


def stage_pixel():
    """Pixel-art versions of the baked maps (tex/px_*.png), per Character.style['pixel']."""
    px = CH.style.get('pixel')
    if not px:
        return
    def load(nm, non_color):
        im = bpy.data.images.load(os.path.join(TEX, f"{nm}.png"), check_existing=False)
        im.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        return im, shade.image_np(im)
    res = px.get('res', 512)
    for nm, fn in (('color', lambda a: pixel.pixelate_color(a, **px)),
                   ('rm', lambda a: pixel.pixelate_data(a, res)),
                   ('normal', lambda a: pixel.pixelate_data(a, res, normal=True))):
        im, a = load(nm, nm != 'color')
        out = shade.new_image(f"px_{nm}", res, non_color=(nm != 'color'))
        shade.np_image(out, fn(a))
        out.filepath_raw = os.path.join(TEX, f"px_{nm}.png")
        out.file_format = 'PNG'
        out.save()
    print(f"PIXEL {res}px, {px.get('colors')} colours")
