"""Stitch view renders into one contact sheet: python3 sheet.py out.png a.png b.png ..."""
import sys
from PIL import Image, ImageDraw

out, paths = sys.argv[1], sys.argv[2:]
ims = [Image.open(p).convert("RGB") for p in paths]
h = max(i.height for i in ims)
sheet = Image.new("RGB", (sum(i.width for i in ims), h + 22), (40, 40, 40))
d = ImageDraw.Draw(sheet)
x = 0
for p, im in zip(paths, ims):
    sheet.paste(im, (x, 22))
    d.text((x + 6, 5), p.rsplit("/", 1)[-1].rsplit(".", 1)[0], fill=(230, 230, 230))
    x += im.width
sheet.save(out)
print("sheet", out, sheet.size)
