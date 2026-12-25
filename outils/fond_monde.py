"""Fabrique outils/nouveau/js/39-fond.js : le monde entier, détaillé là où la famille a vécu.

Usage : python fond_monde.py <dossier avec ne_10m_admin_0_countries.geojson, ne_50m_admin_0_countries.geojson
        (Natural Earth, domaine public) et departements.geojson (IGN / france-geojson, licence ouverte)>
Coordonnées entières au 1/200 de degré, écrites en différences, pour un petit fichier.
"""
import json, os, re, sys
from fond_carte import dp, HERE

FIN = {"FRA", "GBR", "IRL", "BEL", "NLD", "LUX", "DEU", "CHE", "ESP", "PRT", "ITA", "MAR", "DZA", "TUN", "COM", "MDG", "DNK", "AND", "MCO"}
K = 200


def aire(r): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:]))) / 2


def anneaux(g):
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    return [r for p in polys for r in p]


def boucle(r, tol):
    """Simplifie un contour fermé : en deux moitiés, pour que ses extrémités ne se confondent pas."""
    m = max(range(len(r)), key=lambda i: (r[i][0] - r[0][0]) ** 2 + (r[i][1] - r[0][1]) ** 2)
    return dp(r[:m + 1], tol)[:-1] + dp(r[m:], tol)


def code(r):
    out, px, py = [], 0, 0
    for x, y in r:
        a, b = round(x * K), round(y * K)
        if out and a == px and b == py: continue
        out += [a - px, b - py]; px, py = a, b
    return out


def main():
    d = sys.argv[1]; pays, deps = [], []
    for f, fin in (("ne_10m_admin_0_countries", True), ("ne_50m_admin_0_countries", False)):
        for x in json.load(open(os.path.join(d, f + ".geojson"), encoding="utf-8"))["features"]:
            c = x["properties"]["ADM0_A3"]
            if (c in FIN) != fin or c == "ATA": continue
            rs = []
            for r in anneaux(x["geometry"]):
                if aire(r) < (.004 if fin else .25): continue
                s = boucle([tuple(p) for p in r], .014 if fin else .11)
                if len(s) > 3: rs.append(code(s))
            if rs: pays.append([x["properties"].get("NAME_FR") or x["properties"]["NAME"], rs])
    for x in json.load(open(os.path.join(d, "departements.geojson"), encoding="utf-8"))["features"]:
        for r in anneaux(x["geometry"]):
            s = boucle([tuple(p) for p in r], .012)
            if len(s) > 3 and aire(r) > .002: deps.append(code(s))
    ancien = open(os.path.join(HERE, "site", "js", "34-fond-carte.js"), encoding="utf-8").read()
    fl = [code(list(zip(a[::2], a[1::2]))) for a in json.loads(re.search(r"const FOND = (\{.*\});", ancien, re.S).group(1))["fleuves"]]
    t = "// Fond de carte : Natural Earth (domaine public) et départements IGN, simplifiés par outils/fond_monde.py.\nconst FOND = " + json.dumps({"k": K, "pays": pays, "deps": deps, "fleuves": fl}, ensure_ascii=False, separators=(",", ":")) + ";\n"
    out = os.path.join(HERE, "nouveau", "js", "39-fond.js"); open(out, "w", encoding="utf-8", newline="\n").write(t); print(len(pays), "pays,", len(deps), "départements,", len(t) // 1024, "Ko")


if __name__ == "__main__":
    main()
