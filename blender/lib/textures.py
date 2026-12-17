"""
Procedural, tileable material textures for the boutique, generated with numpy (no downloads, no
licences to track). Each texture is a colour map plus an optional normal map; both tile seamlessly
because every noise field is built in the frequency domain (an FFT field wraps at its edges).

    python3 blender/lib/textures.py build/textures      # writes every texture as PNG

The Blender builds call `ensure(name, out_dir)`, which generates a texture on first use.
"""

import sys
from pathlib import Path

import numpy as np

try:
    from PIL import Image
except ImportError:  # the Blender venv has no PIL: fall back to Blender's own image writer
    Image = None


# --------------------------------------------------------------------------- noise


def field(n, beta, seed, stretch=(1.0, 1.0), lo=1.0):
    """Tileable fractal noise in [-1, 1]: white noise shaped by 1/f^beta. `stretch` > 1 on an axis
    makes features longer along that axis (travertine bands, brushed metal, wood grain)."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(n) * n
    fx, fy = np.meshgrid(f * stretch[0], f * stretch[1])
    k = np.sqrt(fx ** 2 + fy ** 2)
    k[0, 0] = 1.0
    amp = 1.0 / np.maximum(k, lo) ** beta
    amp[0, 0] = 0.0
    spec = amp * np.exp(2j * np.pi * rng.random((n, n)))
    out = np.real(np.fft.ifft2(spec))
    out -= out.mean()
    return out / (np.abs(out).max() + 1e-9)


def warp(img, dx, dy, amount):
    """Domain warp with wrap-around, so the result still tiles."""
    n = img.shape[0]
    yy, xx = np.mgrid[0:n, 0:n]
    xs = (xx + dx * amount * n).astype(int) % n
    ys = (yy + dy * amount * n).astype(int) % n
    return img[ys, xs]


def q(a, p):
    """Rescale so the top (1 - p) of the values map to (0, 1]: thresholds by share of area, not by value."""
    t = np.quantile(a, p)
    return np.clip((a - t) / (a.max() - t + 1e-9), 0, 1)


def mix(c0, c1, t):
    t = np.clip(t, 0, 1)[..., None]
    return np.asarray(c0, float) * (1 - t) + np.asarray(c1, float) * t


def normal_from_height(h, strength):
    gy, gx = np.gradient(np.pad(h, 1, mode="wrap"))
    gx, gy = gx[1:-1, 1:-1] * strength, gy[1:-1, 1:-1] * strength
    nz = np.ones_like(h)
    norm = np.sqrt(gx ** 2 + gy ** 2 + nz ** 2)
    nm = np.stack([-gx / norm, gy / norm, nz / norm], -1)  # OpenGL convention (glTF)
    return (nm * 0.5 + 0.5) * 255


# --------------------------------------------------------------------------- materials


def travertine(n, seed=1, floor=False):
    """Roman travertine: pale stone with soft level bedding, fine darker streaks and small elongated pits."""
    base = field(n, 1.8, seed, stretch=(6.0, 1.0))
    fine = field(n, 0.9, seed + 2, stretch=(12.0, 1.0), lo=16)
    layers = field(n, 1.1, seed + 1, stretch=(24.0, 1.0), lo=4)
    t = 0.55 + 0.3 * base + 0.15 * fine
    light, dark = ((238, 226, 206), (210, 192, 164)) if floor else ((236, 222, 200), (206, 186, 156))
    col = mix(dark, light, t)
    streak = q(np.abs(layers), 0.9) ** 0.8
    col = mix(col, (176, 150, 116), streak * 0.45)
    pits = field(n, 0.5, seed + 3, stretch=(4.0, 1.0), lo=60)
    pit = q(pits, 0.97 if floor else 0.95) ** 0.5
    col = mix(col, (150, 124, 92), pit * (0.4 if floor else 0.7))
    height = -pit * 1.0 + fine * 0.15
    return col, normal_from_height(height, 1.0 if floor else 3.0)


def rosso_marble(n, seed=11):
    """Rosso Levanto style: deep burgundy, darker clouds, and a crisp network of fine white veins."""
    cloud = field(n, 2.0, seed)
    wx, wy = field(n, 2.2, seed + 1), field(n, 2.2, seed + 2)
    col = mix((52, 13, 15), (92, 26, 28), 0.5 + 0.6 * cloud)
    veins = np.zeros((n, n))
    for k, (w, s_, amt) in enumerate(((0.010, 0.05, 1.0), (0.007, 0.035, 0.8), (0.005, 0.025, 0.6))):
        f = warp(field(n, 2.1, seed + 10 + k), wx, wy, s_)
        veins = np.maximum(veins, np.clip(1 - np.abs(f) / w, 0, 1) ** 2 * amt)
    halo = np.clip(1 - np.abs(warp(field(n, 2.1, seed + 10), wx, wy, 0.05)) / 0.05, 0, 1) ** 2 * 0.3
    col = mix(col, (128, 66, 62), halo)
    col = mix(col, (226, 206, 196), veins)
    return col, None


def pine(n, seed=21):
    """Pale pine: flowing grain along V that swirls round soft figure, darker late-wood lines."""
    wander = field(n, 2.6, seed, stretch=(1.0, 2.5))
    swirl = field(n, 2.2, seed + 3)
    fine = field(n, 1.0, seed + 1, stretch=(1.0, 20.0), lo=20)
    u = np.linspace(0, 1, n, endpoint=False)[None, :].repeat(n, 0)
    phase = (u * 16 + wander * 2.2 + swirl * 1.2) * 2 * np.pi
    rings = (0.5 + 0.5 * np.sin(phase)) ** 4
    # Pale, creamy pine as in the stand photo: low saturation, soft late-wood lines.
    col = mix((238, 204, 160), (224, 182, 134), 0.5 + 0.5 * field(n, 1.8, seed + 2, stretch=(1.0, 4.0)))
    col = mix(col, (188, 132, 86), rings * 0.55 + np.clip(fine, 0, 1) * 0.12)
    height = -rings * 0.3 + fine * 0.1
    return col, normal_from_height(height, 1.5)


def speckled_stone(n, seed=31):
    """The vase: grey-beige stoneware with dark and light speckle and a coarse, pitted surface."""
    cloud = field(n, 1.6, seed)
    col = mix((152, 140, 124), (200, 190, 174), 0.5 + 0.5 * cloud)
    sp = field(n, 0.2, seed + 1, lo=80)
    col = mix(col, (84, 74, 64), q(sp, 0.9) ** 0.4)
    col = mix(col, (232, 224, 210), q(-sp, 0.92) ** 0.5 * 0.8)
    rough = field(n, 0.9, seed + 2, lo=20)
    return col, normal_from_height(rough + q(sp, 0.9) * 0.6, 5.0)


def brushed_bronze(n, seed=41):
    """Bronze with fine brushing along U and soft patina variation."""
    brush = field(n, 0.8, seed, stretch=(40.0, 1.0), lo=4)
    cloud = field(n, 1.8, seed + 1)
    col = mix((150, 104, 62), (196, 146, 92), 0.5 + 0.3 * cloud + 0.2 * brush)
    return col, normal_from_height(brush * 0.4, 1.0)


def lacquer_flutes(n, seed=51):
    """Burgundy lacquer: almost uniform, a faint depth variation so large panels are not flat colour."""
    cloud = field(n, 2.0, seed)
    return mix((50, 9, 14), (68, 14, 19), 0.5 + 0.5 * cloud), None


TEXTURES = {
    "travertine": (lambda n: travertine(n, 1), 1024),
    "travertine_floor": (lambda n: travertine(n, 5, floor=True), 1024),
    "rosso_marble": (rosso_marble, 1024),
    "pine": (pine, 1024),
    "speckled_stone": (speckled_stone, 512),
    "brushed_bronze": (brushed_bronze, 512),
    "lacquer": (lacquer_flutes, 256),
}


def _save(arr, path):
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    if Image is not None:
        Image.fromarray(arr).save(path)
        return
    import bpy

    h, w, _ = arr.shape
    img = bpy.data.images.new(path.stem, w, h, alpha=False)
    rgba = np.concatenate([arr[::-1].astype(np.float32) / 255.0, np.ones((h, w, 1), np.float32)], -1)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def ensure(name, out_dir):
    """Paths of (colour, normal or None) for a texture, generating them if missing."""
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    col_p, nrm_p = out_dir / f"{name}.png", out_dir / f"{name}_normal.png"
    gen, n = TEXTURES[name]
    if not col_p.exists():
        col, nrm = gen(n)
        _save(col, col_p)
        if nrm is not None:
            _save(nrm, nrm_p)
    return col_p, (nrm_p if nrm_p.exists() else None)


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "build/textures")
    for name in TEXTURES:
        print(name, *ensure(name, out))
