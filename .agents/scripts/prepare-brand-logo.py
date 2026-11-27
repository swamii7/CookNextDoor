"""Export the supplied logo PDF as small transparent web assets."""
from pathlib import Path
import pymupdf
from PIL import Image

root = Path("artifacts/cooknextdoor/public")
doc = pymupdf.open("attached_assets/LOGO_FINAL_1793362853169.pdf")
pix = doc[0].get_pixmap(matrix=pymupdf.Matrix(2, 2))
image = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)

def export(box, name, size):
    crop = image.crop(tuple(int(v * 2) for v in box)).convert("RGBA")
    # Unmatte white edges, avoiding a white halo on coloured navigation surfaces.
    pixels = []
    for r, g, b, _ in crop.get_flattened_data():
        alpha = max(0, min(255, round((255 - min(r, g, b)) * 255 / 230)))
        if alpha < 8:
            pixels.append((0, 0, 0, 0))
        else:
            rgb = [max(0, min(255, round(255 + (c - 255) * 255 / alpha))) for c in (r, g, b)]
            pixels.append((*rgb, alpha))
    crop.putdata(pixels)
    crop.thumbnail(size, Image.Resampling.LANCZOS)
    crop.save(root / name, optimize=True)
    return crop

export((458, 158, 998, 630), "brand-logo.png", (540, 472))
mark = export((505, 158, 938, 545), "brand-mark.png", (256, 256))
icon = Image.new("RGBA", (256, 256), (255, 255, 255, 255))
icon.alpha_composite(mark, ((256 - mark.width)//2, (256 - mark.height)//2))
icon.resize((64,64), Image.Resampling.LANCZOS).save(root / "brand-favicon.png")
icon.resize((180,180), Image.Resampling.LANCZOS).save(root / "apple-touch-icon.png")

# Native launcher icons need opaque backgrounds and generous safe-area padding.
native = Path("artifacts/cooknextdoor-mobile/assets/images")
native.mkdir(parents=True, exist_ok=True)
native_icon = Image.new("RGBA", (1024, 1024), (250, 246, 236, 255))
native_mark = image.crop((1010, 316, 1876, 1090)).convert("RGBA")
native_mark.putdata([(r, g, b, 0 if min(r, g, b) > 242 else 255)
                     for r, g, b, _ in native_mark.get_flattened_data()])
native_mark.thumbnail((650, 650), Image.Resampling.LANCZOS)
native_icon.alpha_composite(native_mark, ((1024-native_mark.width)//2, (1024-native_mark.height)//2))
native_icon.convert("RGB").save(native / "icon.png", optimize=True)
