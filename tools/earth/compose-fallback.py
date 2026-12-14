"""Turn black- and white-background captures of the WebGL Earth into RGBA
fallback images (public/assets/earth-cap-<theme>-<width>.webp).

The captures come from the live renderer (see README): the hero with only
the Earth canvas visible, once over black and once over white, cropped to
the bottom 0.36 x k x width. Alpha = 1 - (white - black); colour = black / alpha.

Run with:  python -I tools/earth/compose-fallback.py <captures folder> public/assets
"""
import sys
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
KS = {"2400": 1.24, "1600": 1.5, "1200": 1.95}
for tag, k in KS.items():
    for theme in ("night", "day"):
        b = np.asarray(Image.open(f"{SRC}/cap-{theme}-{tag}-b.png").convert("RGB"), dtype=np.float32) / 255
        w = np.asarray(Image.open(f"{SRC}/cap-{theme}-{tag}-w.png").convert("RGB"), dtype=np.float32) / 255
        a = np.clip(1 - (w - b).mean(axis=2), 0, 1)
        rgb = np.where(a[..., None] > 1e-3, b / np.maximum(a[..., None], 1e-3), 0)
        h = a.shape[0]
        ramp = np.clip(np.arange(h) / (h * 0.12), 0, 1) ** 2      # soften the top edge
        a = a * ramp[:, None]
        img = np.dstack([np.clip(rgb, 0, 1), a])
        out = Image.fromarray((img * 255 + 0.5).astype(np.uint8), "RGBA")
        width = int(tag)
        out = out.resize((width, round(width * 0.36 * k)), Image.LANCZOS)
        out.save(f"{OUT}/earth-cap-{theme}-{tag}.webp", "WEBP", quality=84, alpha_quality=90, method=6)
        print("wrote", f"earth-cap-{theme}-{tag}.webp", out.size)
