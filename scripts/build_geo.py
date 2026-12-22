"""Builds the Mukuru map used on the public site from open data.

Usage: python3 scripts/build_geo.py <folder of .osm files>
The .osm files come from https://api.openstreetmap.org/api/0.6/map?bbox=... for the box below,
cut into pieces of fewer than 50,000 nodes. Map data (c) OpenStreetMap contributors, ODbL.

Writes lib/geo/mukuru.json, public/geo/roofs.webp and public/geo/near-river.json.
"""
import glob, json, math, re, sys
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw

W, S, E, N = 36.8475, -1.3285, 36.8965, -1.2975
WIDTH = 1600
KX = 111_320 * math.cos(math.radians(-1.313)); KY = 110_574   # metres per degree here
M = (E - W) * KX / WIDTH                                       # metres per map unit
HEIGHT = round((N - S) * KY / M)
xy = lambda p: ((p[0] - W) * KX / M, (N - p[1]) * KY / M)

nodes, ways = {}, {}
for f in glob.glob(sys.argv[1] + "/m*.osm"):
    try: root = ET.parse(f).getroot()
    except ET.ParseError: continue
    for n in root.iter("node"): nodes[n.get("id")] = (float(n.get("lon")), float(n.get("lat")))
    for w in root.iter("way"):
        ways[w.get("id")] = ({t.get("k"): t.get("v") for t in w.iter("tag")}, [n.get("ref") for n in w.iter("nd")])
line = lambda refs: [xy(nodes[r]) for r in refs if r in nodes]

def simplify(p, tol):
    if len(p) < 3: return p
    (x1, y1), (x2, y2) = p[0], p[-1]; L = math.hypot(x2 - x1, y2 - y1)
    d = [abs((x2-x1)*(y1-y)-(x1-x)*(y2-y1))/L if L else math.hypot(x-x1, y-y1) for x, y in p]
    i = max(range(len(p)), key=lambda k: d[k])
    return simplify(p[:i+1], tol)[:-1] + simplify(p[i:], tol) if d[i] > tol else [p[0], p[-1]]
def path(p, tol=.8, close=False):
    q = simplify(p[:-1], tol) if close else simplify(p, tol)
    return "M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in q) + ("Z" if close else "")
def seg(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]; L = dx*dx + dy*dy
    t = max(0, min(1, ((p[0]-a[0])*dx + (p[1]-a[1])*dy)/L)) if L else 0
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy)
def inside(p, poly):
    r = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2-x1)*(p[1]-y1)/(y2-y1) + x1: r = not r
    return r

river, streams, rail, roads, roofs = [], [], [], [], []
for tags, refs in ways.values():
    p = line(refs)
    if len(p) < 2: continue
    if tags.get("waterway") == "river": river.append(p)
    elif tags.get("waterway") == "stream": streams.append(p)
    elif tags.get("railway") == "rail": rail.append(p)
    elif tags.get("highway") in ("trunk", "primary", "secondary"): roads.append(p)
    elif "building" in tags:
        cx, cy = sum(x for x, _ in p)/len(p), sum(y for _, y in p)/len(p)
        if 0 <= cx <= WIDTH and 0 <= cy <= HEIGHT: roofs.append((cx, cy, p))

sql = open("supabase/migrations/20260902000100_real_pilot_area_boundaries.sql").read()
wards = []
for block in re.findall(r"set boundary = ST_GeogFromText\('POLYGON\(\((.*?)\)\)'.*?where id = '[\d-]+(\d)'", sql, re.S):
    ring = [tuple(map(float, c.split())) for c in block[0].split(",")]
    slug = {"1": "mukuru-kwa-reuben", "2": "mukuru-kwa-njenga", "3": "viwandani"}.get(block[1])
    if slug: wards.append((slug, ring))

segs = [(a, b) for r in river for a, b in zip(r, r[1:])]
near, band = [], {15: 0, 30: 0, 60: 0, 100: 0}
for cx, cy, p in roofs:
    d = min(min(seg(q, a, b) for a, b in segs) for q in p[:-1] or p) * M if min(seg((cx, cy), a, b) for a, b in segs) * M < 200 else 999
    for k in band: band[k] += d <= k
    if d <= 100: near.append((d, p))
near.sort(key=lambda r: r[0])

K = 2
img = Image.new("L", (WIDTH*K, HEIGHT*K), 0); draw = ImageDraw.Draw(img)
for _, _, p in roofs: draw.polygon([(x*K, y*K) for x, y in p], fill=255)
rgba = Image.new("RGBA", img.size, (255, 255, 255, 0)); rgba.putalpha(img)
rgba.save("public/geo/roofs.webp", quality=1, alpha_quality=45, method=6)

json.dump([[math.ceil(d)] + [round(v*2) for q in (p[:-1] if len(p) > 6 or p[0] == p[-1] else p)[:8] for v in q] for d, p in near],
          open("public/geo/near-river.json", "w"), separators=(",", ":"))
json.dump({
    "width": WIDTH, "height": HEIGHT, "metresPerUnit": round(M, 4), "box": [W, S, E, N],
    "buildings": len(roofs), "nearRiver": band,
    "river": [path(p, .5) for p in river], "streams": [path(p) for p in streams],
    "rail": "".join(path(p, 1) for p in rail), "roads": "".join(path(p, 1) for p in roads),
    "wards": [{"slug": s, "path": path([xy(q) for q in r], 1, True),
               "buildings": sum(inside((cx, cy), [xy(q) for q in r]) for cx, cy, _ in roofs)} for s, r in wards
              if any(W < q[0] < E and S < q[1] < N for q in r)],
}, open("lib/geo/mukuru.json", "w"), separators=(",", ":"))
json.dump({s: [[round(x, 6), round(y, 6)] for x, y in (lambda q: q + [q[0]])(simplify(r[:-1], .00002))] for s, r in wards},
          open("lib/geo/ward-boundaries.json", "w"), separators=(",", ":"))
