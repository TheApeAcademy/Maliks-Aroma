"""
Print every product's paper label into one atlas texture, blender/textures/labels.png, so all
bottle labels share a single material. Rerun after changing the catalogue (needs Pillow):

    python3 blender/tools/make_labels.py

Cell i of the atlas (row-major, COLS x ROWS) is the label of the i-th product in catalogue.json.
Labels carry the demo product's name, "Eau de Parfum" and its size; no brand mark, since the
collection is invented for the pitch.
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
COLS, ROWS, CELL = 8, 5, 256


def main():
    cat = json.loads((ROOT / "blender/config/catalogue.json").read_text())
    pal = cat["palette"]
    font = str(ROOT / "blender/fonts/Cinzel.ttf")
    atlas = Image.new("RGB", (COLS * CELL, ROWS * CELL), (240, 233, 218))
    for i, p in enumerate(cat["products"]):
        b = p["bottle"]
        lc = b["label_color"]
        bg = tuple(pal["labels"].get(lc) or pal["caps"][lc]["color"])
        lum = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]
        ink = (34, 26, 22) if lum > 140 else (214, 176, 112)
        cell = Image.new("RGB", (CELL, CELL), bg)
        d = ImageDraw.Draw(cell)
        d.rectangle((10, 10, CELL - 11, CELL - 11), outline=ink, width=2)
        d.rectangle((17, 17, CELL - 18, CELL - 18), outline=ink, width=1)
        words = p["name"].upper().split()
        lines, cur = [], ""
        for w in words:  # wrap to two lines at most
            if cur and len(cur) + len(w) > 11:
                lines.append(cur)
                cur = w
            else:
                cur = f"{cur} {w}".strip()
        lines.append(cur)
        size = 34
        while size > 14 and max(d.textlength(x, font=ImageFont.truetype(font, size)) for x in lines) > CELL - 52:
            size -= 1
        f_name = ImageFont.truetype(font, size)
        f_small = ImageFont.truetype(font, 15)
        y = 128 - (len(lines) * (size + 6)) // 2 - 10
        for ln in lines:
            d.text((CELL // 2, y), ln, font=f_name, fill=ink, anchor="mt")
            y += size + 6
        d.line((CELL // 2 - 30, y + 8, CELL // 2 + 30, y + 8), fill=ink, width=1)
        d.text((CELL // 2, y + 20), "EAU DE PARFUM", font=f_small, fill=ink, anchor="mt")
        d.text((CELL // 2, CELL - 40), f"{p['size_ml']} ML", font=f_small, fill=ink, anchor="mt")
        atlas.paste(cell, ((i % COLS) * CELL, (i // COLS) * CELL))
    out = ROOT / "blender/textures/labels.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(out)
    print(out, len(cat["products"]), "labels")


if __name__ == "__main__":
    main()
