"""Contact sheet of a kit's review renders: python3 tools/blender/sheet_grid.py <kit> [columns]"""
import json, os, sys
from PIL import Image, ImageDraw
kit, cols = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 5
root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
meta = json.load(open(f"{root}/public/models/env/{kit}.json"))["models"]
T, H = 320, 20
rows = -(-len(meta) // cols)
sheet = Image.new("RGB", (cols * T, rows * (T + H)), (34, 34, 36))
d = ImageDraw.Draw(sheet)
for i, (nm, m) in enumerate(meta.items()):
    x, y = i % cols * T, i // cols * (T + H)
    sheet.paste(Image.open(f"{root}/assets/out/{kit}/review/{nm}.png").convert("RGB").resize((T, T), Image.LANCZOS), (x, y + H))
    d.text((x + 6, y + 4), f"{nm}   {m['max'][1]:.2f} m tall   {m['tris']} tris", fill=(235, 230, 215))
out = f"{root}/assets/out/{kit}/review/_sheet.png"
sheet.save(out)
print(out, sheet.size)
