"""Fabrique outils/site/js/34-fond-carte.js : contours de pays et fleuves (Natural Earth, domaine public).

Usage : python fond_carte.py <dossier avec ne_10m_admin_0_countries.geojson et ne_10m_rivers_lake_centerlines.geojson>
Les données sont simplifiées (Douglas-Peucker) et réduites à la zone Europe de l'Ouest / Maghreb.
"""
import json, os, sys, math

HERE = os.path.dirname(os.path.abspath(__file__))
BOX = (-12.0, 28.0, 17.0, 59.0)          # lon min, lat min, lon max, lat max
TOL = 0.012                              # ~1 km
RIVERS = {"Loire", "Seine", "Garonne", "Rhône", "Marne", "Thames", "Rhin", "Rhine"}


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1e-12
        m, mi = 0, -1
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - x1) - dx * (pts[i][1] - y1)) / L
            if d > m: m, mi = d, i
        if m > tol:
            keep[mi] = True; stack += [(a, mi), (mi, b)]
    return [p for p, k in zip(pts, keep) if k]


def inbox(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return not (max(xs) < BOX[0] or min(xs) > BOX[2] or max(ys) < BOX[1] or min(ys) > BOX[3])


def flat(pts):
    return [round(v, 2) for p in pts for v in p]


def main(d):
    out = {"pays": [], "fleuves": []}
    for f in json.load(open(os.path.join(d, "ne_10m_admin_0_countries.geojson"), encoding="utf-8"))["features"]:
        geo = f["geometry"]
        polys = geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]
        for poly in polys:
            ring = poly[0]
            if not inbox(ring):
                continue
            pts = [(x, y) for x, y in ring]; mid = len(pts) // 2      # anneau fermé : on simplifie deux moitiés
            r = dp(pts[:mid + 1], TOL)[:-1] + dp(pts[mid:], TOL)
            if len(r) > 3:
                out["pays"].append(flat(r))
    for f in json.load(open(os.path.join(d, "ne_10m_rivers_lake_centerlines.geojson"), encoding="utf-8"))["features"]:
        p = f["properties"]
        if (p.get("name_fr") or p.get("name")) not in RIVERS and p.get("name") not in RIVERS:
            continue
        geo = f["geometry"]
        lines = geo["coordinates"] if geo["type"] == "MultiLineString" else [geo["coordinates"]]
        for ln in lines:
            if inbox(ln):
                r = dp([(x, y) for x, y in ln], TOL)
                if len(r) > 1: out["fleuves"].append(flat(r))
    dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "site", "js", "34-fond-carte.js")
    js = "// Fond de carte : Natural Earth (domaine public), simplifié par outils/fond_carte.py. Paires lon,lat.\nconst FOND = " + json.dumps(out, separators=(",", ":")) + ";\n"
    open(dest, "w", encoding="utf-8", newline="\n").write(js)
    print(len(out["pays"]), "contours,", len(out["fleuves"]), "fleuves,", len(js) // 1024, "Ko")


if __name__ == "__main__":
    main(sys.argv[1])
