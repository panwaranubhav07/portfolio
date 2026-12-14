"""Build the hero's web textures from the approved public sources.

Run with:  python -I tools/earth/prepare-assets.py tools/sources public/assets

Inputs (downloaded into tools/sources/, which git ignores):
  bluemarble-200406.jpg  NASA Blue Marble: Next Generation, June 2004,
                         topography and bathymetry, 5400 x 2700.
                         https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/
  blackmarble-2016.jpg   NASA Black Marble 2016, colour, 0.1 degree, 3600 x 1800.
                         https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/
  eso0932a-large.jpg     ESO/S. Brunier, The Milky Way panorama, 6000 x 3000, CC BY 4.0.
                         https://www.eso.org/public/images/eso0932a/

Outputs (public/assets/):
  earth-day-4096.webp, earth-day-2048.webp  Blue Marble, resized (same projection).
  earth-lights-2048.webp                    City lights isolated from Black Marble
                                            (moonlit ground and ice removed), greyscale.
  earth-clouds-2048.webp                    Original procedural cloud cover (seeded).
  sky-galaxy-2400.webp, sky-galaxy-1280.webp
                                            ESO panorama rotated 18 degrees, cropped,
                                            levels deepened and tinted slightly cool.
Both Earth maps are equirectangular from -180 to 180 degrees longitude, so they
line up without any offset.
"""
import sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]


def save(img, name, quality):
    img.save(f"{OUT}/{name}", "WEBP", quality=quality, method=6)
    print("wrote", name, img.size)


# --- Earth surface ---------------------------------------------------------
day = Image.open(f"{SRC}/bluemarble-200406.jpg").convert("RGB")
save(day.resize((4096, 2048), Image.LANCZOS), "earth-day-4096.webp", 84)
save(day.resize((2048, 1024), Image.LANCZOS), "earth-day-2048.webp", 84)

# --- City lights -----------------------------------------------------------
# Black Marble shows lights in warm white and moonlit land/ice in blue-violet.
# Keep the part of each pixel that is warmer than its blue channel.
night = np.asarray(Image.open(f"{SRC}/blackmarble-2016.jpg").convert("RGB"), dtype=np.float32) / 255
r, g, b = night[..., 0], night[..., 1], night[..., 2]
warm = np.clip(np.maximum(r, g) - b * 0.92 - 0.035, 0, 1)
lights = np.clip(warm / np.percentile(warm[warm > 0], 99.7), 0, 1) ** 0.85
lights_img = Image.fromarray((lights * 255).astype(np.uint8), "L").resize((2048, 1024), Image.LANCZOS)
save(lights_img, "earth-lights-2048.webp", 88)

# --- Clouds (original, seeded) ---------------------------------------------
rng = np.random.default_rng(20261213)
H, W = 1024, 2048


def fbm(beta, stretch=1.0):
    """Periodic 1/f^beta noise, normalised to 0..1; stretch > 1 elongates east-west."""
    noise = rng.standard_normal((H, W))
    ky = np.fft.fftfreq(H)[:, None]
    kx = np.fft.fftfreq(W)[None, :] * stretch
    k = np.sqrt(kx * kx + ky * ky)
    k[0, 0] = 1
    field = np.real(np.fft.ifft2(np.fft.fft2(noise) / k ** (beta / 2)))
    field -= field.min()
    return field / field.max()


def sample(field, x, y):
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    x1 = (x0 + 1) % W; x0 %= W
    y0 = np.clip(y0, 0, H - 1); y1 = np.clip(y0 + 1, 0, H - 1)
    top = field[y0, x0] * (1 - fx) + field[y0, x1] * fx
    bottom = field[y1, x0] * (1 - fx) + field[y1, x1] * fx
    return top * (1 - fy) + bottom * fy


base = 0.55 * fbm(2.5, 2.2) + 0.45 * fbm(2.0, 3.0)
warp_x, warp_y = fbm(2.6), fbm(2.6)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
warped = sample(base, xx + (warp_x - 0.5) * 140, yy + (warp_y - 0.5) * 60)
detail = fbm(1.7, 1.4)
field = warped * 0.9 + detail * 0.1

lat = 90 - (yy + 0.5) / H * 180
belt = (0.55 * np.exp(-(lat / 7) ** 2)                          # tropical convergence
        + 0.62 * np.exp(-((np.abs(lat) - 52) / 13) ** 2)        # mid-latitude storm tracks
        + 0.40 * np.exp(-((np.abs(lat) - 78) / 10) ** 2)
        + 0.12)
belt -= 0.18 * np.exp(-((np.abs(lat) - 24) / 8) ** 2)           # clear subtropics
threshold = np.quantile(field, 0.6) - (belt - 0.4) * 0.2
cover = np.clip((field - threshold) / 0.11, 0, 1)
cover = cover * cover * (3 - 2 * cover)
cover = np.clip(cover * (0.82 + 0.25 * detail), 0, 1)
from PIL import ImageFilter
save(Image.fromarray((cover * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.8)), "earth-clouds-2048.webp", 92)

# --- Milky Way -------------------------------------------------------------
sky = Image.open(f"{SRC}/eso0932a-large.jpg").convert("RGB")
sky = sky.rotate(18, resample=Image.BICUBIC, center=(3000, 1500))
cw, ch = 3200, 1800
left, top = int(3000 - 0.28 * cw), int(1500 - 0.72 * ch)
crop = np.asarray(sky.crop((left, top, left + cw, top + ch)), dtype=np.float32) / 255
lum = crop.mean(axis=2)
black, white = np.percentile(lum, 35), np.percentile(lum, 99.85)
crop = np.clip((crop - black) / (white - black), 0, 1) ** 1.18
crop *= np.array([0.9, 0.96, 1.1], dtype=np.float32)
crop = np.clip(crop, 0, 1)
galaxy = Image.fromarray((crop * 255).astype(np.uint8), "RGB")
save(galaxy.resize((2400, 1350), Image.LANCZOS), "sky-galaxy-2400.webp", 70)
save(galaxy.resize((1280, 720), Image.LANCZOS), "sky-galaxy-1280.webp", 74)
