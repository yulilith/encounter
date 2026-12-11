"""Turns photographs of plants into the "plates" the garden prints its photographed plants from.

Everything about each plant (its source photograph and credit, the part of the photograph used, and where each flower
is, and "gamma": above 1 prints a bright plant more finely) is in src/places/photo-plants.json, which the garden reads too. All positions there are in the photograph's own
pixels after it is scaled so that its longer side is 1400.

For each plant this writes src/places/<name>.png:
  blue  = how light the plant is at that point (the print makes its lines thicker there)
  green = which flower the point belongs to (20 x its number, counted from 1; 0 = stem and leaves)
  alpha = where the plant is (the dark background is cut away)

Run:  python3 scripts/photo-plates.py   (needs Pillow)
"""
import json, sys, warnings
from PIL import Image, ImageFilter, ImageChops
warnings.simplefilter("ignore")

LONG = 1400
ramp = lambda v, lo, hi: min(1.0, max(0.0, (v - lo) / (hi - lo)))

for name, p in json.load(open("src/places/photo-plants.json")).items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue   # python3 scripts/photo-plates.py foxglove = only that one
    im = Image.open(p["source"]).convert("RGB")
    im.thumbnail((LONG, LONG), Image.LANCZOS)
    x0, y0, x1, y1 = p["box"]
    im = im.crop((x0, y0, x1, y1))
    w, h = im.size
    tone, mask = [], []
    for r, g, b in im.getdata():
        lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
        if p["cut"] == "pink":     # the orchid: a purple glow behind it has to go too, so it is cut out by colour
            m = max(ramp((r - 0.9 * b) / 255, 0.02, 0.09) * ramp(r / 255, 0.3, 0.5), ramp((g - max(r, b)) / 255, 0.03, 0.11))
            tone.append(0.45 * lum + 0.55 * g / 255)   # green tells a petal's pale edge and veins from its deep pink
        elif isinstance(p["cut"], dict) and "dull" in p["cut"]:   # a plant in front of a lawn: whatever is less vividly green than the grass, or darker than it
            sat = (max(r, g, b) - min(r, g, b)) / max(1, max(r, g, b))
            m = max(1 - ramp(sat, *p["cut"]["dull"]), 1 - ramp(g / 255, *p["cut"]["dark"]))
            tone.append(lum)
        elif isinstance(p["cut"], dict):   # a dark tree against a pale wall: whatever is darker than the wall
            m = 1 - ramp(lum, p["cut"]["under"][0], p["cut"]["under"][1])
            tone.append(lum)
        else:                      # a plant on black: whatever is lit
            m = ramp(max(r, g, b) / 255, p["cut"][0], p["cut"][1])
            if "green" in p: m = max(m, ramp((g - r) / 255, *p["green"]))   # leaves in shadow are as dark as the background but greener: keep them, so stems and leaves are whole
            tone.append(lum)
        mask.append(int(255 * m))
    inside = sorted(t for t, m in zip(tone, mask) if m > 128)
    lo, hi = inside[int(len(inside) * 0.03)], inside[int(len(inside) * 0.985)]
    T = Image.new("L", (w, h)); T.putdata([int(255 * ramp(t, lo, hi) ** p["gamma"]) for t in tone])
    T = T.filter(ImageFilter.UnsharpMask(radius=14, percent=90, threshold=0)).filter(ImageFilter.UnsharpMask(radius=3, percent=70, threshold=0))
    T = T.point(lambda v: int(255 * p["floor"] + (1 - p["floor"]) * v))   # the darkest part still prints: as a hair line, or (a high "floor") nearly solid, which keeps fine twigs
    if "shade" in p:   # leaves in deep shadow are blacker than the dark background: inside this box they are kept, as a flat mid tone, so stems and leaves read as whole shapes
        sx0, sy0, sx1, sy1 = p["shade"]["box"]; under = p["shade"]["under"] * 255
        Lb = im.convert("L").filter(ImageFilter.GaussianBlur(3))
        S = Lb.point(lambda v: int(255 * ramp(under - v, 0, under * 0.22)))
        keep = Image.new("L", (w, h), 0); keep.paste(255, (sx0, sy0, sx1, sy1)); keep = keep.filter(ImageFilter.GaussianBlur(14))
        S = ImageChops.multiply(S, keep).filter(ImageFilter.MedianFilter(7))
        T = Image.composite(Image.new("L", (w, h), int(255 * p["shade"]["tone"])), T, S)
        mask = [max(a, b) for a, b in zip(mask, S.getdata())]
    M = Image.new("L", (w, h)); M.putdata(mask)
    M = M.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.2))   # no stray specks, no hard cut
    # Which flower each point belongs to: the nearest one (measured in that flower's own size) that reaches it.
    best = [1.0] * (w * h); who = [0] * (w * h)
    for n, (fx, fy, rx, ry, *_rest) in enumerate(p["flowers"]):
        fx -= x0; fy -= y0
        for y in range(max(0, int(fy - ry)), min(h, int(fy + ry) + 1)):
            dy = ((y - fy) / ry) ** 2
            if dy >= 1: continue
            for x in range(max(0, int(fx - rx)), min(w, int(fx + rx) + 1)):
                d = dy + ((x - fx) / rx) ** 2
                if d < best[y * w + x]: best[y * w + x] = d; who[y * w + x] = n + 1
    if "only" in p:   # a busy background: keep only what is inside a flower's reach or one of these boxes (the trunk)
        near = [0] * (w * h)
        for (fx, fy, rx, ry, *_rest) in p["flowers"]:
            fx -= x0; fy -= y0; rx *= 1.12; ry *= 1.12
            for y in range(max(0, int(fy - ry)), min(h, int(fy + ry) + 1)):
                span = rx * max(0.0, 1 - ((y - fy) / ry) ** 2) ** 0.5
                for x in range(max(0, int(fx - span)), min(w, int(fx + span) + 1)): near[y * w + x] = 255
        for (bx0, by0, bx1, by1) in p["only"]:
            for y in range(max(0, by0 - y0), min(h, by1 - y0)):
                for x in range(max(0, bx0 - x0), min(w, bx1 - x0)): near[y * w + x] = 255
        N = Image.new("L", (w, h)); N.putdata(near)
        M = Image.composite(M, Image.new("L", (w, h), 0), N.filter(ImageFilter.GaussianBlur(3)))
    W = Image.new("L", (w, h)); W.putdata([20 * n for n in who])
    Image.merge("RGBA", (Image.new("L", (w, h), 0), W, T, M)).save(f"src/places/{name}.png", optimize=True)
    print(name, w, h, len(p["flowers"]), "flowers")
