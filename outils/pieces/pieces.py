"""Les neuf pièces d'époque. Usage : python pieces.py <pièce> <sortie.png> [largeur] [échantillons]
Les coordonnées de la porte et du cadre sont écrites à côté (<sortie>.json)."""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import motifs as M
import atelier as A
from atelier import *

ILL = os.path.join(HERE, "..", "nouveau", "illustrations")
ill = lambda n: os.path.join(ILL, n + ".webp")
OR = lambda: mat("or", "#c9973f", .32, .9, bruit=.25, ech=8)
LAITON = lambda: mat("laiton", "#c79a4a", .25, 1)
FER = lambda: mat("fer", "#2b2826", .55, .85, relief=.25)
FONTE = lambda: mat("fonte", "#1c1b1a", .5, .6, relief=.15)
CUIVRE = lambda: mat("cuivre", "#c4683a", .24, 1, bruit=.2)
BLANC = lambda: mat("porcelaine", "#ece8dd", .2, coat=.6)
VERRE = lambda: mat("verre", "#ffffff", .03, trans=1)


# ---------------------------------------------------------------- mobilier commun
def table(l, p, h, m, pied=.07, e=.045, tournes=False):
    boite(l, p, e, (0, 0, h - e), m, biseau=.012); boite(l - .16, p - .14, .1, (0, 0, h - e - .1), m)
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = (sx * (l / 2 - .11), sy * (p / 2 - .1), 0)
            if tournes: tour([(.02, 0), (.034, .03), (.022, .08), (.03, .2), (.042, .42), (.026, .5), (.04, .54), (.04, h - e)], q, m)
            else: boite(pied, pied, h - e, q, m)


def chaise(m, assise, h=.45, dos=.5, echelons=3, paille=True):
    for sx in (-1, 1):
        cyl(.019, h, (sx * .19, -.18, 0), m); cyl(.02, h + dos, (sx * .18, .18, 0), m, (-4, 0, 0)); tube([(sx * .19, -.18, .2), (sx * .18, .18, .2)], .011, m, courbe=False)
    for k in range(echelons): boite(.34, .018, .06, (0, .19 + .035 * (k + 1) * .6, h + .12 + k * (dos - .14) / max(1, echelons - .4)), m, (-4, 0, 0), .008)
    tube([(-.19, -.18, .26), (.19, -.18, .26)], .011, m, courbe=False); coussin(.43, .42, .055, (0, 0, h - .02), assise)


def fauteuil(m, tissu, capiton=False, pieds=.14):
    """Fauteuil enveloppant, dos vers +y."""
    boite(.78, .72, .16, (0, 0, pieds), tissu, biseau=.05, seg=4); coussin(.6, .64, .2, (0, -.06, pieds + .13), tissu)
    coussin(.78, .82, .2, (0, .4, .68), tissu, (80, 0, 0), (4, 5) if capiton else None)
    for s in (-1, 1):
        boite(.13, .68, .3, (s * .37, 0, pieds + .02), tissu, biseau=.05, seg=4); tour([(.075, -.36), (.085, -.33), (.085, .3), (.07, .33)], (s * .38, 0, pieds + .36), tissu, (90, 0, 0)); boule(.03, (s * .38, -.35, pieds + .36), m, (1, .5, 1), 14)
        tour([(.012, 0), (.026, .05), (.018, .09), (.034, pieds + .02)], (s * .29, -.28, 0), m); cyl(.02, pieds + .05, (s * .29, .28, 0), m)


def bergere(m, tissu):
    """Fauteuil cabriolet à bois apparent."""
    for s in (-1, 1):
        tube([(s * .27, -.24, .4), (s * .3, -.29, .27), (s * .26, -.26, .1), (s * .29, -.3, .01)], .024, m); tube([(s * .24, .25, .4), (s * .25, .3, .01)], .024, m)
        tube([(s * .3, -.2, .4), (s * .33, -.17, .6), (s * .34, 0, .66), (s * .29, .27, .7)], .021, m)
    tube([(-.27, -.25, .4), (0, -.29, .36), (.27, -.25, .4), (.29, 0, .41), (.24, .26, .41), (-.24, .26, .41), (-.29, 0, .41)], .03, m, ferme=True)
    tube([(-.25, .26, .45), (-.3, .32, .72), (-.21, .37, .98), (0, .38, 1.04), (.21, .37, .98), (.3, .32, .72), (.25, .26, .45), (0, .27, .47)], .026, m, ferme=True)
    coussin(.56, .54, .13, (0, 0, .4), tissu); coussin(.52, .54, .09, (0, .38, .74), tissu, (78, 0, 0))


def cheminee_marbre(x, m, foyer=True, l=1.5, h=1.12):
    noir = mat("suie", "#15110e", .95); boite(l - .36, .04, h - .2, (x, -.025, 0), noir, biseau=0)
    for s in (-1, 1): boite(.2, .26, h - .24, (x + s * (l / 2 - .1), -.13, 0), m, biseau=.012); boite(.12, .03, h - .4, (x + s * (l / 2 - .1), -.265, .16), m, biseau=.012); boite(.24, .3, .12, (x + s * (l / 2 - .1), -.15, 0), m, biseau=.01)
    boite(l + .02, .28, .24, (x, -.14, h - .24), m, biseau=.012); boite(l + .16, .38, .055, (x, -.19, h), m, biseau=.02); boite(l + .2, .55, .04, (x, -.27, 0), m)
    tour([(.09, 0), (.1, .02), (.03, .035)], (x, -.265, h - .11), m, (90, 0, 0))
    if foyer: feu(x, -.12, .05, .8)


def feu(x, y, z, k=1):
    b = mat("buche", "#2d1c12", .95, relief=.6); br = mat("braise", "#381006", .9, emit="#ff4a12", force=9)
    for dx, a, r in ((-.02, 6, .05), (.04, -9, .045), (0, 14, .04)): cyl(r * k, .6 * k, (x - .3 * k + dx, y - .04 + abs(dx), z + r * k + (.07 * k if a == 14 else 0)), b, (0, 90, a))
    for t in range(14): boule(.024 * k, (x + (t / 13 - .5) * .52 * k, y - .07 * math.sin(t * 2.3), z + .02), br, n=8)
    f = matiere_feu()
    for t, (dx, dy, h, r) in enumerate(((-.2, 0, .2, .05), (-.12, -.03, .34, .07), (-.03, .02, .46, .085), (.06, -.04, .4, .075), (.14, .01, .3, .065), (.22, -.02, .19, .045), (.0, -.09, .24, .06), (-.16, -.08, .17, .045), (.12, -.09, .2, .05))):
        v, m, q = [], 16, 18
        for j in range(q + 1):
            s = j / q; rr = r * (math.sin(math.pi * min(1, .1 + s * .9)) ** .8 * (1 - s * .55) + .002); ox = .05 * s * math.sin(s * 5 + t * 1.9); oy = .03 * s * math.cos(s * 4 + t)
            for i in range(m): a = 2 * math.pi * i / m; v.append((rr * math.cos(a) + ox - dx * .35 * s, rr * .7 * math.sin(a) + oy, s * h))
        objet("flamme", [tuple(c * k for c in w) for w in v], [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(q) for i in range(m)], f, (x + dx * k, y + dy * k, z + .05 * k), lisse=True)
    lampe((x, y - .28, z + .3), 46 * k, "#ff7a2c", .12)


def horloge_parquet(m, cadran):
    boite(.44, .27, .42, (0, 0, 0), m, biseau=.012); boite(.3, .2, 1.02, (0, 0, .42), m); boite(.44, .27, .48, (0, 0, 1.44), m, biseau=.012); boite(.5, .3, .05, (0, 0, 1.92), m); boite(.2, .02, .74, (0, -.105, .56), mat("vitre", "#20170f", .08, coat=1)); tour([(.06, 0), (.06, .012)], (0, -.12, .78), LAITON(), (90, 0, 0)); boite(.012, .01, .45, (0, -.12, .8), LAITON())
    pendule((0, -.137, 1.67), .16, cadran)


def pendule(c, r, blanc, cadre=None):
    x, y, z = c; tour([(r, 0), (r, .012)], c, blanc, (90, 0, 0)); anneau(r + .008, .014, (x, y - .008, z), cadre or LAITON(), (90, 0, 0)); n = mat("aiguille", "#15110f", .4)
    for k in range(12): a = k * math.pi / 6; boite(r * .05, .004, r * .16, (x + math.sin(a) * r * .84, y - .016, z + math.cos(a) * r * .84), n, (0, math.degrees(a), 0), 0)
    for a, l in ((55, .5), (-62, .74)): boite(r * .06, .004, r * l, (x, y - .02, z), n, (0, a, 0), 0)


def lampe_petrole(loc, w=16, globe="#fff0cf", pied=None):
    x, y, z = loc; p = pied or LAITON(); tour([(.075, 0), (.08, .015), (.03, .04), (.02, .12), (.03, .15), (.085, .19), (.09, .23), (.05, .27), (.035, .3)], loc, p)
    boule(.1, (x, y, z + .39), mat("globe", globe, .4, emit="#ffcf8a", force=6)); tour([(.028, 0), (.024, .12), (.028, .16)], (x, y, z + .47), mat("tube", "#fff", .05, trans=1)); lampe((x, y - .13, z + .42), w, "#ffb866", .1)


def pile_livres(loc, n, couleurs, angle=0):
    z = loc[2]
    for k in range(n): h = .03 + .012 * ((k * 7) % 3); boite(.24 - .02 * (k % 3), .17, h, (loc[0], loc[1], z), mat("livre", couleurs[k % len(couleurs)], .6), (0, 0, angle + 9 * ((k * 5) % 4) - 12), .006); z += h


def livres_debout(x, y, z, l, couleurs, hh=.24):
    k = 0; a = x
    while a < x + l - .03: e = .022 + .016 * ((k * 5) % 4) / 3; h = hh - .05 * ((k * 3) % 5) / 4; boite(e, .15, h, (a + e / 2, y, z), mat("dos", couleurs[(k * 5 + k // 3 + k // 7) % len(couleurs)], .55), biseau=.004); a += e + .003; k += 1


def plante(loc, m_pot, n=11, h=.9, large=.075, vert="#2f5a32"):
    x, y, z = loc; tour([(.1, 0), (.13, .02), (.17, .24), (.185, .25), (.18, .28), (.15, .28)], loc, m_pot); cyl(.15, .01, (x, y, z + .25), mat("terreau", "#2a1b12", .95)); f = mat("feuille", vert, .45, bruit=.35, ech=5, sss=.05)
    for k in range(n):
        a = k * 2.4; r = .22 + .26 * ((k * 7) % 5) / 4; hh = h * (.6 + .4 * ((k * 3) % 5) / 4); v = []
        for j in range(13):
            t = j / 12; rr = r * t ** 1.6 * 1.5; zz = hh * (t * 1.35 - .5 * t ** 2.6); w = large * math.sin(math.pi * min(1, .06 + t * .94)) ** .7
            for s in (-1, 0, 1): v.append((x + rr * math.cos(a) - s * w * math.sin(a), y + rr * math.sin(a) + s * w * math.cos(a), z + .26 + zz + abs(s) * w * .35))
        objet("feuille", v, [(j * 3 + i, j * 3 + i + 1, j * 3 + i + 4, j * 3 + i + 3) for j in range(12) for i in (0, 1)], f, lisse=True)


def tapis_sol(l, p, loc, img, rot=0, frange=None):
    v = [(-l / 2, -p / 2, .012), (l / 2, -p / 2, .012), (l / 2, p / 2, .012), (-l / 2, p / 2, .012)]; m = bpy.data.materials.new("tapis"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; t = N.new("ShaderNodeTexImage"); h, w = img.shape[:2]
    im = bpy.data.images.new("tapis", w, h); px = np.ones((h, w, 4), np.float32); px[..., :3] = img[::-1, :, :3] / 255; im.pixels.foreach_set(px.ravel()); im.pack(); t.image = im; L.new(t.outputs[0], N["Principled BSDF"].inputs["Base Color"]); N["Principled BSDF"].inputs["Roughness"].default_value = .95; N["Principled BSDF"].inputs["Sheen Weight"].default_value = .3
    boite(l, p, .01, (loc[0], loc[1], 0), mat("dessous", "#4a3222", .9), (0, 0, rot), 0); o = objet("tapis", v, [(0, 1, 2, 3)], m, (loc[0], loc[1], 0), (0, 0, rot)); uv = o.data.uv_layers.new(); [setattr(uv.data[i], "uv", c) for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
    if frange:
        with Lot((loc[0], loc[1], 0), rot):
            for s in (-1, 1): [boite(.05, .012, .006, (s * (l / 2 + .022), -p / 2 + .02 + k * (p - .04) / 44, .003), frange, (0, 0, (k * 37) % 13 - 6), 0) for k in range(45)]


def cruche(loc, m, k=1): x, y, z = loc; tour([(.05 * k, 0), (.085 * k, .05 * k), (.09 * k, .11 * k), (.05 * k, .18 * k), (.042 * k, .21 * k), (.055 * k, .235 * k), (.046 * k, .235 * k), (.036 * k, .2 * k)], loc, m); tube([(x + .045 * k, y, z + .215 * k), (x + .11 * k, y, z + .19 * k), (x + .085 * k, y, z + .09 * k)], .009 * k, m)
def bol(loc, m, r=.075): tour([(r * .5, 0), (r * .8, .02), (r, .06), (r * .93, .06), (r * .7, .025), (.004, .015)], loc, m)
def assiette(loc, m, r=.115): tour([(r * .6, 0), (r, .018), (r * .97, .022), (r * .6, .007), (.004, .006)], loc, m)
def bouteille(loc, m, k=1): tour([(.036 * k, 0), (.038 * k, .16 * k), (.03 * k, .2 * k), (.013 * k, .235 * k), (.013 * k, .29 * k)], loc, m)


# ---------------------------------------------------------------- 1. avant 1715 : la salle commune
def rois():
    ch = motif("chaux", M.bruit(np.full((512, 512, 3), M.rgb("#c9b48f"), "uint8"), 9, 9), (2, 2), .95); mur = mat("chaux2", "#c2ad88", .95, bruit=.22, ech=1.6, relief=.55, grain=7)
    f = (-1.75, .72, 1.0, .85); piece(mur, motif("dalles", M.dalles("#7d6c56"), (2.1, 2.1), .8, .9, plan="sol"), bois("#5a3d25", "#33210f", "x", .8), fenetre=f)
    ch1 = bois("#6b4627", "#3a2412", "y", .75); [boite(.2, PROF, .2, (x, -PROF / 2, HAUT - .2), ch1, biseau=.02) for x in (-3.3, -2.0, -.7, .6, 1.9, 3.2)]
    b = bois("#7b5230", "#43290f", "x", .7); bz = bois("#7b5230", "#43290f", "z", .7); porte(bois("#6d4425", "#39220f", "z", .7), bz, FER(), "planches")
    croisee(f, bz, "#8fb4d8", 60, 2, 2)
    # cheminée de pierre
    pi = mat("pierre", "#9d8d74", .9, bruit=.3, ech=4, relief=.7, grain=9); no = mat("suie", "#171210", .98); X = -2.35
    boite(1.4, .03, 1.5, (X, -.02, 0), no, biseau=0)
    for s in (-1, 1):
        for k in range(5): boite(.27 + .03 * (k % 2), .6, .285, (X + s * .83, -.3, k * .29), pi, biseau=.025)
    boite(2.15, .68, .24, (X, -.34, 1.45), bois("#5a3a20", "#2d1a0c", "x", .8), biseau=.03)
    o = objet("hotte", [(-1, -.62, 0), (1, -.62, 0), (1, 0, 0), (-1, 0, 0), (-.72, -.3, 1.1), (.72, -.3, 1.1), (.72, 0, 1.1), (-.72, 0, 1.1)], [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 6, 7)], mur, (X, 0, 1.69)); boite(2.2, .95, .06, (X, -.45, 0), pi, biseau=.02)
    feu(X, -.3, .06, 1.25); tube([(X, -.3, 1.5), (X, -.3, .92)], .008, FER(), courbe=False); tour([(.03, 0), (.14, .04), (.175, .14), (.15, .24), (.165, .26), (.15, .26), (.13, .22)], (X, -.3, .6), FONTE()); tube([(X - .15, -.3, .84), (X, -.3, .97), (X + .15, -.3, .84)], .007, FER())
    te, et = mat("terre", "#9c5a34", .6, bruit=.25), mat("etain", "#a9a9a4", .3, .9)
    cruche((X - .75, -.35, 1.69), te, .9); [tour([(.13, 0), (.14, .01), (.09, .02)], (X - .35 + k * .33, -.1, 1.85), et, (80, 0, 0)) for k in range(3)]; bougie((X + .68, -.35, 1.69), .14, 4); 
    # table, pain, bancs
    with Lot((-.35, -1.95, 0), 4):
        table(1.75, .75, .74, b, .09, .06); boite(1.6, .27, .05, (0, -.72, .42), b, biseau=.015); [boite(.06, .24, .42, (s * .62, -.72, 0), b) for s in (-1, 1)]
        pa = mat("pain", "#a8672e", .85, bruit=.5, ech=9, relief=.7, grain=20); boule(.17, (-.35, .02, .82), pa, (1.15, 1, .62)); boule(.13, (-.06, .15, .8), pa, (1, 1, .6)); cruche((.33, .12, .74), te, 1.15); bol((.1, -.18, .74), te); bol((-.62, -.15, .74), te); bougie((.6, .02, .77), .12, 9); tour([(.06, 0), (.065, .015), (.02, .03)], (.6, .02, .74), et)
        boite(.2, .035, .012, (-.15, -.2, .74), mat("lame", "#8f8f8c", .3, .9), (0, 0, 25), .002)
    with Lot((3.4, -.42, 0), -3):  # coffre
        boite(1.05, .5, .55, (0, 0, .06), b, biseau=.012); boite(1.12, .56, .06, (0, 0, .61), b, biseau=.015); [boite(.05, .57, .012, (s * .35, 0, .67), FER()) for s in (-1, 1)]; [boite(.05, .012, .56, (s * .35, -.255, .08), FER()) for s in (-1, 1)]; boite(.1, .02, .12, (0, -.26, .45), FER())
    cruche((3.25, -.4, .68), te, 1.2); [boite(.035, .035, 1.5, (3.95, -.5 - k * .01, 0), bz, (0, -4, 0)) for k in range(1)]; pl = mat("paille", "#c9a34f", .9); [tube([(3.95 + math.cos(t) * .02, -.5, .42), (3.95 + math.cos(t * 2.4) * .1, -.5 + math.sin(t * 2.4) * .1, .02)], .006, pl, courbe=False) for t in range(26)]
    with Lot((1.0, -.55, 0), 195): chaise(bz, pl)
    # ail et herbes à la poutre
    for x, y, m in ((-.78, -.7, 9), (-.6, -.7, 7)):
        tube([(x, y, 2.58), (x, y, 2.42 - m * .05)], .009, pl, courbe=False)
        for k in range(m): boule(.036, (x + .03 * math.cos(k * 2.2), y + .03 * math.sin(k * 2.2), 2.42 - k * .052), mat("ail", "#e3d6bd", .6, bruit=.2, ech=20), (1, 1, .82), n=14)
    tableau(ill("lenain"), .98, .69, 1.62, bois("#4a2e18", "#24140a", "x", .5), .08); return dict(expo=.75, ambiance=("#9fb0c8", .28), jour=("#ffdcb4", 120))


# ---------------------------------------------------------------- 2. 1715-1788 : le salon à boiseries
def lumieres():
    v = mat("boiserie", "#a9bba9", .45); cl = mat("moulure", "#e9e4d2", .4); f = (-1.7, 1.25, .35, 1.95)
    piece(v, motif("tomettes", M.hexagones("#a65233"), (1.25, 1.25), .4, .5, .15, "sol"), mat("plafond", "#e9e6dc", .9), cl, cl, fenetre=f); porte(mat("vantail", "#bccab8", .4), cl, LAITON()); croisee(f, cl, "#dfeeff", 170, 2, 4, 2.2)
    for x, l in ((-3.72, .62), (-.95, .62), (.2, 1.4), (3.45, 1.05)):
        for z, h in ((.24, .62), (1.02, 1.42)):
            for s in (-1, 1): boite(.03, .022, h, (x + s * l / 2, -.011, z), cl, biseau=.009)
            for zz in (z, z + h - .03): boite(l, .022, .03, (x, -.011, zz), cl, biseau=.009)
    X = -2.35; mb = mat("marbre", "#b98d7d", .22, bruit=.45, ech=3.2, coat=.4); cheminee_marbre(X, mb)
    boite(1.12, .05, 1.28, (X, -.025, 1.24), OR(), biseau=.02); boite(.98, .02, 1.14, (X, -.055, 1.31), mat("miroir", "#e8ecea", .03, 1), biseau=0); [boule(.04, (X + t * .09, -.06, 2.54 + .03 * math.cos(t * .6)), OR(), (1, .5, 1), 14) for t in range(-3, 4)]
    for s in (-1, 1):
        x = X + s * .56; tour([(.06, 0), (.065, .012), (.02, .03), (.015, .12), (.028, .15), (.014, .17)], (x, -.2, 1.175), OR()); [tube([(x, -.2, 1.33), (x + t * .05, -.2, 1.32), (x + t * .09, -.2, 1.38)], .007, OR()) for t in (-1, 1)]; [bougie((x + t * .09, -.2, 1.385 + (t == 0) * .0), .12, 3, .011) for t in (-1, 1)]; bougie((x, -.2, 1.34), .16, 3, .011)
    boite(.24, .12, .08, (X, -.2, 1.175), OR(), biseau=.02); boule(.1, (X, -.2, 1.34), OR(), (1, .5, 1.05)); pendule((X, -.262, 1.345), .062, BLANC())
    so = mat("soie", "#c56f6b", .55, sheen=.6, bruit=.12, ech=30); nb = bois("#a97a4c", "#71471f", "z", .4)
    with Lot((-1.15, -1.0, 0), 215 - 180 + 5): bergere(nb, so)
    with Lot((-3.35, -1.15, 0), -48 + 360): bergere(nb, so)
    with Lot((.2, -.32, 0)):  # commode galbée
        w = bois("#8f4f28", "#4a220d", "x", .25, .6); n = 24
        for r in range(2):
            vv = []; z0, z1 = .2 + r * .31, .5 + r * .31
            for z in (z0, (z0 + z1) / 2, z1):
                for i in range(n + 1): u = i / n * 2 - 1; vv.append((u * .66, -.2 - .1 * math.cos(u * 1.5) - .03 * math.sin((z - .2) * 5), z))
            objet("t", vv, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(2) for i in range(n)], w, lisse=True)
            for s in (-1, 1): tube([(s * .33 - .06, -.3, z0 + .17), (s * .33, -.33, z0 + .13), (s * .33 + .06, -.3, z0 + .17)], .008, OR())
        boite(1.3, .46, .64, (0, .05, .19), w); [tube([(s * .62, -.2, .3), (s * .67, -.26, .16), (s * .63, -.24, 0)], .025, w) for s in (-1, 1)]; objet("m", [(-.71, -.26, 0), (-.4, -.33, 0), (0, -.36, 0), (.4, -.33, 0), (.71, -.26, 0), (.71, .3, 0), (-.71, .3, 0)] + [(-.71, -.26, .035), (-.4, -.33, .035), (0, -.36, .035), (.4, -.33, .035), (.71, -.26, .035), (.71, .3, .035), (-.71, .3, .035)], [tuple(range(7))[::-1], tuple(range(7, 14))] + [(i, (i + 1) % 7, (i + 1) % 7 + 7, i + 7) for i in range(7)], mb, (0, 0, .83), biseau=.012)
        vase = mat("faience", "#dfe5ec", .15, coat=.8, bruit=.0); tour([(.05, 0), (.09, .06), (.1, .14), (.05, .22), (.06, .26), (.05, .26)], (-.4, -.05, .865), vase); [(tube([(-.4, -.05, 1.1), (-.4 + .1 * math.cos(k * 1.3), -.05 + .08 * math.sin(k * 1.3), 1.25 + .04 * (k % 3))], .004, mat("tige", "#3f6b3a")), boule(.034, (-.4 + .1 * math.cos(k * 1.3), -.05 + .08 * math.sin(k * 1.3), 1.27 + .04 * (k % 3)), mat("rose%d" % (k % 3), ("#d98a8e", "#efe0cc", "#b94c57")[k % 3], .7), n=12)) for k in range(9)]; pile_livres((.42, -.03, .865), 3, ["#6a3320", "#3e4b34", "#7b5a2b"])
    ta = mat("taffetas", "#b9544f", .5, sheen=.7)
    for y in (-.98, -2.45): rideau(.5, 2.35, (-DEMI + .16, y, .02), ta, 6, .05, (0, 0, 90), .42)
    boite(.14, 1.95, .16, (-DEMI + .12, -1.7, 2.36), ta, biseau=.03)
    # lustre
    cx, cy, cz = -.75, -1.55, 2.12; tube([(cx, cy, HAUT), (cx, cy, cz)], .008, OR(), courbe=False); tour([(.01, -.16), (.04, -.12), (.02, -.06), (.05, 0), (.02, .06), (.035, .14), (.01, .2)], (cx, cy, cz), OR())
    for k in range(8): a = k * math.pi / 4; ex, ey = cx + .36 * math.cos(a), cy + .36 * math.sin(a); tube([(cx, cy, cz), (cx + .2 * math.cos(a), cy + .2 * math.sin(a), cz - .1), (ex, ey, cz + .0)], .008, OR()); tour([(.004, 0), (.03, .012), (.028, .016)], (ex, ey, cz), OR(), n=16); bougie((ex, ey, cz + .015), .1, 2.5, .011, k % 2 == 0); [boule(.012, (ex + .0, ey, cz - .02 - t * .026), VERRE(), n=10) for t in range(3)]
    with Lot((3.5, -.5, 0)):  # guéridon et clavecin réduit à une harpe de livres
        tour([(.17, 0), (.02, .05), (.022, .35), (.04, .42), (.018, .6), (.26, .66), (.27, .69), (.02, .69)], (0, 0, 0), bois("#8f4f28", "#4a220d", "x", .25, .6)); BL = BLANC(); tour([(.03, 0), (.07, .03), (.075, .08), (.04, .13), (.02, .14)], (0, 0, .69), BL); tube([(.07, 0, .73), (.12, 0, .78), (.13, 0, .8)], .01, BL); [bol((s * .15, -.08, .69), BL, .042) for s in (-1, 1)]
    with Lot((3.45, -1.25, 0), 200 - 180): pass
    tapis_sol(2.7, 1.5, (-1.3, -2.1), M.tapis("#c9b894", "#7f8f86", "#b5665a"), 0)
    tableau(ill("greuze"), 1.02, .78, 1.72, OR(), .1); return dict(expo=.15, ambiance=("#cfdcea", .3), jour=("#fff0dc", 50))


# ---------------------------------------------------------------- 3. 1789-1814 : la mairie
def revolution():
    mur = mat("gris", "#8796a6", .85, bruit=.12, ech=2, relief=.15); bl = mat("filet", "#dcdad0", .5); f = (-1.8, 1.05, .85, 1.45); ac = lambda a="x": bois("#7a4a26", "#3e200d", a, .35, .3)
    piece(mur, motif("dalles", M.carreaux("#8d8c86", "#77766f", "#4d4b46", 3), (1.7, 1.7), .55, .5, .1, "sol"), mat("plafond", "#d8d5ca", .9), None, bl, fenetre=f, soubassement=(mat("lambris", "#4a5c74", .5), .9, bl)); porte(mat("bleu", "#36507a", .4, coat=.2), bl, LAITON()); croisee(f, bl, "#dbe7f3", 130, 2, 3, 1.8)
    rg = ["#7a2f24", "#c7b48a", "#5a4226", "#8a6a3c", "#3f4a3a", "#d3c5a0"]
    with Lot((-2.45, -.2, 0)):  # rayonnages de registres
        boite(1.9, .34, .04, (0, 0, 0), ac()); [boite(.05, .36, 2.15, (s * .95, 0, 0), ac("z")) for s in (-1, 0, 1)]; boite(2.05, .42, .07, (0, 0, 2.15), ac(), biseau=.02)
        for k in range(5):
            boite(1.9, .34, .03, (0, 0, .06 + k * .42), ac())
            for s in (-1, 0):
                x0 = s * .95 + .04
                if (k + s) % 3 == 0: livres_debout(x0, -.04, .09 + k * .42, .5, rg, .33); pile_livres((x0 + .68, -.03, .09 + k * .42), 4, rg)
                else: livres_debout(x0, -.04, .09 + k * .42, .84, rg, .34)
    with Lot((-.75, -1.75, 0), 6):  # bureau du greffier
        dv = mat("cuir", "#2f5140", .45); table(1.75, .85, .76, ac(), .08, .05); boite(1.5, .62, .006, (0, 0, .76), dv); [boite(.4, .02, .12, (x, -.37, .59), ac(), biseau=.008) for x in (-.5, 0, .5)]; [boule(.014, (x, -.39, .65), LAITON(), n=12) for x in (-.5, 0, .5)]
        pp = mat("papier", "#e9ddbf", .8, bruit=.08, ech=12); en = mat("encre", "#3b2a1c", .8)
        for s in (-1, 1): coussin(.27, .38, .05, (s * .135, .0, .765), pp); [boite(.19 - .03 * (k % 3), .006, .001, (s * .135, .12 - k * .027, .8145), en, biseau=0) for k in range(9)]
        tour([(.04, 0), (.045, .03), (.02, .05), (.018, .05)], (.42, .12, .766), mat("encrier", "#1a1a1c", .15, coat=1)); o = tube([(.42, .12, .8), (.46, .15, .95), (.55, .18, 1.07)], .004, pp); [objet("plume", [(.43 + .012 * t, .13 + .006 * t, .86 + t * .022) if e == 0 else (.40 + .017 * t + e * .035, .13 + .006 * t, .9 + t * .022) for t in range(9) for e in (0, 1)], [(2 * t, 2 * t + 1, 2 * t + 3, 2 * t + 2) for t in range(8)], pp)]
        tour([(.07, 0), (.075, .012), (.02, .03), (.016, .1), (.022, .12)], (-.55, .15, .766), LAITON()); bougie((-.55, .15, .885), .15, 14); pile_livres((.62, -.05, .766), 4, rg, 15); boite(.3, .22, .002, (-.6, -.17, .766), pp, (0, 0, 14)); tour([(.03, 0), (.03, .008)], (-.52, -.22, .768), mat("cire rouge", "#8e1f1a", .35))
    with Lot((-.6, -1.05, 0), 6): chaise(ac("z"), mat("cuir2", "#5b2f1c", .5), dos=.55)
    pt = FONTE()  # poêle de fonte, à droite de la porte
    with Lot((3.5, -.55, 0)):
        [cyl(.02, .16, (sx * .17, sy * .17, 0), pt) for sx in (-1, 1) for sy in (-1, 1)]; tour([(.25, .14), (.27, .17), (.24, .2), (.24, .75), (.27, .78), (.27, .82), (.1, .9), (.075, .92)], (0, 0, 0), pt); cyl(.07, 1.35, (0, 0, .9), pt); tube([(0, 0, 2.2), (0, .1, 2.33), (0, .5, 2.35)], .07, pt); boite(.24, .03, .18, (0, -.235, .32), pt, biseau=.012); boite(.18, .02, .05, (0, -.252, .4), mat("braise", "#300", emit="#ff5a1a", force=14)); lampe((0, -.45, .4), 9, "#ff6a28", .08); boite(.8, .8, .02, (0, 0, 0), mat("tole", "#4a4540", .5, .6))
    # drapeau et faisceau
    with Lot((1.18, -.17, 0)):
        cyl(.016, 2.2, (0, 0, 0), ac("z"), (0, -3, 0)); tour([(.02, 0), (.03, .03), (.003, .15)], (-.115, 0, 2.2), LAITON())
        for k, c in enumerate(("#1f3f86", "#e8e3d6", "#a82a2a")): rideau(.17, 1.05, (.02 + k * .13, -.05 - .01 * k, 1.08 - k * .05), mat("drap" + c, c, .75, sheen=.3), 2, .03)
    co = [("#a82a2a", .1), ("#e8e3d6", .068), ("#1f3f86", .036)]; [tour([(r, 0), (r, .012 + .01 * k)], (.2, -.03, 2.42), mat("co" + c, c, .7), (90, 0, 0)) for k, (c, r) in enumerate(co)]
    with Lot((2.95, -1.35, 0), 0): pass
    tableau(ill("machecoul"), 1.0, .7, 1.73, bois("#2b1c14", "#120a06", "x", .3, .5), .08); return dict(expo=.4, ambiance=("#d8dde2", .4), jour=("#fff0dc", 110))


# ---------------------------------------------------------------- 4. 1815-1847 : le petit salon
def restauration():
    pp = motif("raye", M.rayures("#d8bd6c", "#c9a549", "#f0e2b4"), (.62, .62), .75); bl = mat("ivoire", "#ece4cf", .45); f = (-1.75, 1.15, .5, 1.75); ac = lambda a="x": bois("#8c4a22", "#4b1f0b", a, .22, .7)
    piece(pp, motif("parquet", M.parquet("#9a6536"), (1.7, 1.2), .35, .3, .25, "sol"), mat("plafond", "#ece8dd", .9), bl, bl, cote=motif("rayec", M.rayures("#d8bd6c", "#c9a549", "#f0e2b4"), (.62, .62), .75, plan="cote"), fenetre=f); porte(mat("vantail", "#efe7d2", .4), bl, LAITON()); croisee(f, bl, "#e6eefa", 150, 2, 4, 2)
    ve = mat("velours", "#3f6a55", .75, sheen=1, bruit=.12, ech=14)
    with Lot((-2.35, -.62, 0)):  # méridienne à crosses
        coussin(1.95, .72, .2, (0, 0, .3), ve); boite(1.98, .7, .08, (0, 0, .25), ac(), biseau=.02); coussin(1.9, .56, .14, (0, .38, .68), ve, (80, 0, 0))
        for s in (-1, 1): tube([(s * .92, -.32, .3), (s * 1.0, -.32, .5), (s * 1.12, -.32, .72), (s * 1.24, -.32, .7), (s * 1.2, -.32, .6)], .026, ac()); boite(.12, .66, .34, (s * 1.0, 0, .3), ve, (0, s * 10, 0), biseau=.05, seg=4); tour([(.02, -.34), (.09, -.33), (.09, .33), (.02, .34)], (s * 1.08, 0, .66), ve, (90, 0, 0)); tour([(.02, -.3), (.085, -.28), (.09, 0), (.085, .28), (.02, .3)], (s * .86, 0, .57), mat("traversin", "#c9a549", .6, sheen=.6), (90, 0, 0)); [tour([(.02, 0), (.045, .06), (.03, .2), (.05, .26)], (s * .85, y, 0), ac()) for y in (-.28, .28)]
        tube([(-.98, .43, .84), (-.5, .45, .96), (0, .46, 1.0), (.5, .45, .96), (.98, .43, .84)], .032, ac())
    with Lot((-.75, -1.7, 0)):  # guéridon, lampe, ouvrage
        w = ac(); tour([(.03, .16), (.07, .2), (.05, .3), (.035, .5), (.06, .64), (.08, .68)], (0, 0, 0), w); tour([(.5, 0), (.52, .015), (.52, .035), (.5, .045)], (0, 0, .68), w, n=64); [tube([(0, 0, .22), (.2 * math.cos(a), .2 * math.sin(a), .16), (.36 * math.cos(a), .36 * math.sin(a), .02)], .032, w) for a in (.5, 2.6, 4.7)]
        lampe_petrole((.02, .1, .725), 20); pile_livres((-.3, -.05, .725), 3, ["#7a2f24", "#34506b", "#8a6a3c"], 20); assiette((.28, -.14, .725), BLANC(), .08); bol((.28, -.14, .732), BLANC(), .045); boite(.2, .14, .012, (-.05, -.28, .725), mat("lettre", "#efe6cd", .8), (0, 0, -18), .002)
    with Lot((.25, -.24, 0)):  # secrétaire à abattant (bas, sous le tableau)
        boite(1.05, .42, .95, (0, 0, .06), ac("x"), biseau=.012); boite(1.12, .47, .035, (0, 0, 1.01), mat("marbre gris", "#8b8a88", .2, bruit=.4, ech=5, coat=.5), biseau=.01); [boite(.97, .02, .26, (0, -.215, .1 + k * .3), ac("x"), biseau=.012) for k in range(3)]; [tour([(.018, 0), (.03, .012), (.012, .03)], (s * .3, -.225, .24 + k * .3), LAITON(), (90, 0, 0)) for s in (-1, 1) for k in range(3)]
        for s in (-1, 1): tour([(.045, 0), (.05, .012), (.016, .03), (.013, .14), (.026, .16)], (s * .42, 0, 1.045), LAITON()); bougie((s * .42, 0, 1.2), .13, 3)
    ta = mat("tenture", "#a8473a", .65, sheen=.7)
    for y in (-.98, -2.5): rideau(.55, 2.3, (-DEMI + .16, y, .02), ta, 6, .05, (0, 0, 90), .42)
    tube([(-DEMI + .15, -.7, 2.36), (-DEMI + .15, -2.8, 2.36)], .022, LAITON(), courbe=False)
    with Lot((3.55, -.2, 0), -4): horloge_parquet(ac("z"), BLANC())
    with Lot((3.05, -1.15, 0), 160): chaise(ac("z"), ve, dos=.48, echelons=2)
    # rouet près de la fenêtre
    with Lot((-3.45, -2.15, 0), 25):
        r = bois("#a5713e", "#6a401b", "x", .5); anneau(.29, .022, (0, 0, .62), r, (90, 0, 0)); [tube([(0, 0, .62), (.28 * math.cos(a), 0, .62 + .28 * math.sin(a))], .009, r, courbe=False) for a in np.linspace(0, 5.76, 12)]; boite(.8, .12, .05, (.16, 0, .26), r, (0, -8, 0)); [cyl(.016, .32, (x, y, 0), r) for x, y in ((-.15, -.05), (-.15, .05), (.48, 0))]; [cyl(.014, .4, (0, s * .06, .26), r) for s in (-1, 1)]; cyl(.012, .75, (.48, 0, .3), r); boule(.075, (.48, 0, 1.02), mat("filasse", "#e4d6b4", .95, relief=.8), (1, 1, 1.7))
    tapis_sol(2.6, 1.45, (-.85, -1.85), M.tapis("#7d2f2a", "#2f4a45", "#d3b06a"), 0, mat("frange", "#d9cba6", .9))
    tableau(ill("nantes"), 1.12, .74, 1.86, OR(), .1); return dict(expo=.2, ambiance=("#d8dfe8", .32), jour=("#fff0dc", 70))


# ---------------------------------------------------------------- 5. 1848-1869 : le salon Napoléon III
def empire2():
    d1 = M.damas("#6d1f2a", "#8d3440"); pp = motif("damas", d1, (.8, .8), .6); no = lambda a="x": bois("#4a2715", "#1e0d06", a, .18, .9); f = (-1.75, 1.1, .4, 1.9)
    piece(pp, motif("hongrie", M.point_hongrie("#8a5630"), (1.6, 1.6), .3, .3, .35, "sol"), mat("plafond", "#d9cdb8", .9), no(), OR(), cote=motif("damasc", d1, (.8, .8), .6, plan="cote"), fenetre=f); porte(no("z"), OR(), LAITON()); croisee(f, no("z"), "#a9bcdc", 55, 2, 4)
    X = -2.35; mb = mat("marbre blanc", "#ddd8d0", .16, bruit=.22, ech=3, coat=.6); cheminee_marbre(X, mb); boite(1.2, .06, 1.35, (X, -.03, 1.2), OR(), biseau=.025); boite(1.02, .02, 1.17, (X, -.066, 1.29), mat("miroir", "#e8ecea", .03, 1), biseau=0); tour([(.02, 0), (.13, .02), (.16, .07), (.06, .1)], (X, -.06, 2.5), OR(), (90, 0, 0))
    boite(.3, .15, .05, (X, -.2, 1.175), OR(), biseau=.015); boite(.2, .11, .22, (X, -.2, 1.225), OR(), biseau=.03); boule(.045, (X, -.2, 1.49), OR()); pendule((X, -.262, 1.345), .07, BLANC())
    for s in (-1, 1): x = X + s * .52; tour([(.05, 0), (.055, .015), (.02, .04), (.05, .14), (.055, .2), (.025, .26), (.03, .29)], (x, -.2, 1.175), mat("bleu sevres", "#1f3472", .15, coat=1)); [(tube([(x, -.2, 1.46), (x + t * .05, -.2, 1.48), (x + t * .08, -.2, 1.53)], .006, OR()), bougie((x + t * .08, -.2, 1.535), .1, 2.6, .01)) for t in (-1, 1)]
    ve = mat("velours vert", "#2c5a48", .8, sheen=1, bruit=.1, ech=14); vr = mat("velours or", "#b07a2a", .8, sheen=1, bruit=.1, ech=14)
    with Lot((-3.3, -1.45, 0), 312): fauteuil(no("z"), ve, True)
    with Lot((-1.2, -1.15, 0), 32): fauteuil(no("z"), ve, True)
    with Lot((-2.2, -1.95, 0)): coussin(.62, .62, .26, (0, 0, .14), vr, capiton=(4, 4)); fr = mat("frange", "#c99a44", .8, sheen=.6); [cyl(.006, .12, (.27 * math.cos(a), .27 * math.sin(a), .07), fr, n=6) for a in np.linspace(0, 6.28, 70)]; cyl(.25, .1, (0, 0, .08), no())
    with Lot((.25, -.32, 0)):  # piano droit
        n = no(); boite(1.5, .3, 1.14, (0, .06, 0), n, biseau=.012); boite(1.56, .4, .035, (0, .04, 1.14), n, biseau=.012); boite(1.5, .3, .1, (0, -.2, .6), n, biseau=.012); boite(1.36, .15, .015, (0, -.26, .7), mat("ivoire t", "#f1ead6", .25, coat=.5), biseau=.002); k = mat("ebene", "#0e0c0b", .2, coat=1)
        [boite(.012, .09, .016, (-.66 + t * .0272, -.235, .712), k, biseau=.002) for t in range(49) if t % 7 not in (2, 6)]; [boite(.002, .15, .002, (-.68 + t * .0272, -.26, .7145), k, biseau=0) for t in range(51)]
        for s in (-1, 1): tour([(.03, 0), (.045, .05), (.03, .12), (.05, .42), (.035, .52), (.05, .6)], (s * .68, -.27, 0), n); tube([(s * .5, -.1, .95), (s * .5, -.22, .93), (s * .5, -.22, .98)], .009, LAITON()); bougie((s * .5, -.22, .985), .12, 4)
        boite(.5, .02, .3, (0, -.115, .74), n, (-10, 0, 0)); [boite(.2, .004, .27, (s * .105, -.14, .76), mat("partition", "#efe6cd", .8), (-10, 0, 0), 0) for s in (-1, 1)]; [boite(.16, .001, .0025, (s * .105, -.146 + .0018 * r, .8 + r * .022), k, (-10, 0, 0), 0) for s in (-1, 1) for r in range(9)]
    with Lot((.25, -1.05, 0)): cyl(.03, .3, (0, 0, .1), no()); [tube([(0, 0, .16), (.2 * math.cos(a), .2 * math.sin(a), .02)], .022, no()) for a in (.6, 2.7, 4.8)]; coussin(.38, .38, .11, (0, 0, .42), ve, capiton=(3, 3))
    pl = mat("rideau grenat", "#5e1a2a", .75, sheen=1)
    for y in (-.95, -2.55): rideau(.7, 2.4, (-DEMI + .18, y, .01), pl, 7, .06, (0, 0, 90), .4)
    boite(.18, 2.3, .28, (-DEMI + .14, -1.75, 2.3), pl, biseau=.05); [cyl(.007, .07, (-DEMI + .23, -.64 - k * .032, 2.24), OR(), n=6) for k in range(70)]
    plante((3.45, -.55, .0), mat("cache-pot", "#234a7a", .15, coat=1, bruit=.3, ech=9), 15, 1.35, .07)
    with Lot((3.1, -1.35, 0)): tour([(.2, 0), (.03, .05), (.025, .5), (.05, .55), (.24, .6), (.24, .63)], (0, 0, 0), no()); lampe_petrole((0, 0, .63), 17, "#ffe3c0", mat("rouge lampe", "#7c1f24", .15, coat=1)); 
    tapis_sol(3.3, 1.9, (-1.7, -1.95), M.tapis("#22364a", "#7a2a28", "#c9a25a"), 0, mat("frange t", "#d8c79a", .9))
    tube([(-.4, -1.7, HAUT), (-.4, -1.7, 2.3)], .008, OR(), courbe=False); tour([(.01, -.1), (.06, -.05), (.03, 0), (.06, .06), (.02, .14)], (-.4, -1.7, 2.2), OR())
    for k in range(6): a = k * math.pi / 3; ex, ey = -.4 + .34 * math.cos(a), -1.7 + .34 * math.sin(a); tube([(-.4, -1.7, 2.2), (-.4 + .2 * math.cos(a), -1.7 + .2 * math.sin(a), 2.1), (ex, ey, 2.2)], .009, OR()); boule(.06, (ex, ey, 2.27), mat("globe l", "#fff1d8", .4, emit="#ffd296", force=5)); lampe((ex, ey, 2.13), 4, "#ffb866", .06) if k % 2 else None
    tableau(ill("glaneuses"), 1.02, .765, 1.86, OR(), .12); return dict(expo=.6, ambiance=("#b4a8a8", .28), jour=("#ffdfba", 130))


# ---------------------------------------------------------------- 6. 1870-1913 : la cuisine
def republique():
    d1 = M.fleurettes("#8fae98", "#4f7a5e", "#ece6d2"); bl = mat("creme", "#e8e1cd", .45); f = (-1.75, 1.1, .85, 1.35); ch = lambda a="x": bois("#9a6a3b", "#5f3a1b", a, .4, .2)
    piece(motif("fleur", d1, (.5, .5), .75), motif("damier", M.carreaux("#e2dccb", "#44584e", "#2f3a35", 6, var=8, j=4), (1.8, 1.8), .22, .15, .4, "sol"), mat("plafond", "#ebe7db", .9), None, bl, cote=motif("fleurc", d1, (.5, .5), .75, plan="cote"), fenetre=f, soubassement=(motif("faience", M.carreaux("#ece7da", None, "#b9b3a2", 8, var=5, j=5), (1.2, 1.2), .15, .2, .7), .95, ch())); porte(mat("vert porte", "#3d6b55", .35, coat=.3), bl, LAITON()); croisee(f, bl, "#e4efff", 150, 2, 2, 2.4)
    ft, ni = FONTE(), mat("nickel", "#c9c6bf", .18, 1)
    with Lot((-2.55, -.42, 0)):  # cuisinière
        boite(1.25, .68, .62, (0, 0, .16), ft, biseau=.012); boite(1.33, .76, .05, (0, 0, .78), ft, biseau=.012); [tour([(.022, 0), (.03, .05), (.045, .12), (.03, .17)], (sx * .53, sy * .26, 0), ft) for sx in (-1, 1) for sy in (-1, 1)]
        for x, l, z, h in ((-.36, .4, .28, .42), (.22, .6, .28, .3), (.22, .6, .62, .1)): boite(l, .025, h, (x, -.35, z), ft, biseau=.012); tube([(x - l * .3, -.37, z + h - .05), (x - l * .3, -.4, z + h - .05), (x + l * .3, -.4, z + h - .05), (x + l * .3, -.37, z + h - .05)], .009, LAITON(), courbe=False)
        tube([(-.64, -.42, .76), (.64, -.42, .76)], .014, LAITON(), courbe=False); boite(.2, .02, .06, (-.36, -.366, .36), mat("braise", "#300", emit="#ff5a1a", force=16)); lampe((-.36, -.62, .38), 8, "#ff6a28"); cyl(.075, 1.9, (.42, .2, .8), ft); [anneau(.08, .009, (.42, .2, z), LAITON()) for z in (1.0, 1.6)]
        [tour([(r, 0), (r, .008)], (x, -.05, .83), ft) for x, r in ((-.38, .14), (0, .11))]; tour([(.1, 0), (.115, .02), (.115, .13), (.1, .15), (.03, .165), (.015, .19)], (-.38, -.05, .84), mat("emaille", "#2f5f8f", .2, coat=1)); tube([(-.47, -.05, .97), (-.38, -.05, 1.1), (-.29, -.05, .97)], .008, ft); tube([(-.27, -.05, .9), (-.2, -.05, .95), (-.17, -.05, 1.0)], .014, mat("emaille", "#2f5f8f", .2, coat=1)); tour([(.11, 0), (.12, .01), (.12, .14), (.112, .14), (.11, .02), (.005, .015)], (0, -.05, .84), CUIVRE())
    boite(1.35, .16, .035, (-2.75, -.08, 1.72), ch(), biseau=.01)
    for k, r in enumerate((.13, .115, .1, .088, .075)): x = -3.3 + k * .24; tour([(r * .96, 0), (r, .01), (r, r * .75), (r * .95, r * .75), (r * .93, .015), (.004, .012)], (x, -.06, 1.5 - r * .2), CUIVRE(), (90, 0, 0)); boite(.018, .01, .2, (x, -.05, 1.5 + r * .55), CUIVRE(), biseau=.004)
    fa = mat("boites", "#efe9da", .2, coat=.7); [(tour([(r, 0), (r, h), (r * .9, h + .012), (.012, h + .02), (.014, h + .035)], (-3.25 + k * .22, -.085, 1.755), fa), boite(r * 1.1, .004, .03, (-3.25 + k * .22, -.087 - r, 1.755 + h * .45), mat("etiquette", "#2f5f8f", .4), biseau=0)) for k, (r, h) in enumerate(((.08, .17), (.072, .15), (.064, .13), (.057, .115), (.05, .1)))]
    with Lot((-.7, -1.85, 0), -3):  # table, toile cirée
        table(1.6, .85, .75, ch(), tournes=True); v = M.carreaux("#ece5d3", "#b9443c", "#d8a79b", 8, var=3, j=0); c = motif("vichy", v, (.42, .42), .35, coat=.5, plan="sol"); boite(1.5, .8, .008, (0, 0, .752), c, biseau=.003); [boite(1.5, .006, .13, (0, s * .43, .625), motif("vichy2", v, (.42, .42), .35, coat=.5), biseau=0) for s in (-1, 1)]; [boite(1.5, .1, .008, (0, s * .39, .752), c, biseau=.003) for s in (-1, 1)]
        B = BLANC(); [(assiette((x, y, .762), B), bol((x, y, .77), B, .062)) for x, y in ((-.5, -.2), (.42, -.2), (.5, .2))]; cruche((.0, .15, .762), mat("gres", "#8a9aa8", .35, bruit=.3, ech=9), 1.1); boule(.14, (-.25, .08, .82), mat("pain", "#a8672e", .85, bruit=.5, ech=9, relief=.7, grain=20), (1.7, .7, .55)); bouteille((.24, .2, .762), mat("verre vert", "#2c4a2a", .08, trans=.6)); tour([(.025, 0), (.03, .09), (.027, .09), (.022, .01)], (.12, -.18, .762), VERRE()); [boule(.036, (-.05 + .055 * (k % 3), -.12 - .05 * (k // 3), .8), mat("pomme%d" % (k % 2), ("#a8322a", "#b98a2c")[k % 2], .3, coat=.4), n=16) for k in range(5)]
    pa = mat("paille", "#c9a34f", .9, relief=.5, grain=30)
    with Lot((-1.45, -1.1, 0), 20): chaise(ch("z"), pa)
    with Lot((.05, -1.05, 0), -14): chaise(ch("z"), pa)
    with Lot((3.38, -.3, 0)):  # vaisselier
        boite(1.15, .5, .85, (0, 0, .05), ch(), biseau=.012); boite(1.22, .55, .04, (0, 0, .9), ch(), biseau=.012); [(boite(.48, .025, .52, (s * .27, -.25, .12), ch("z"), biseau=.02), boite(.48, .025, .14, (s * .27, -.25, .69), ch(), biseau=.012), boule(.017, (s * .27, -.28, .76), LAITON(), n=12), boule(.015, (s * .07, -.28, .42), LAITON(), n=12)) for s in (-1, 1)]
        [boite(.04, .28, 1.12, (s * .56, .1, .94), ch("z")) for s in (-1, 1)]; boite(1.24, .34, .06, (0, .08, 2.06), ch(), biseau=.02); [boite(1.1, .26, .025, (0, .1, z), ch()) for z in (1.3, 1.68)]; B = BLANC()
        [tour([(.075, 0), (.13, .015), (.126, .02), (.075, .008), (.004, .008)], (-.38 + k * .255, .16, z + .15), B if (k + r) % 2 else mat("faience b", "#b9cbdc", .2, coat=.7), (82, 0, 0)) for r, z in enumerate((.95, 1.33, 1.71)) for k in range(4)]; [bol((-.3 + k * .3, -.06, .945), B, .06) for k in (0, 2)]; cruche((0, -.05, .945), mat("gres", "#8a9aa8", .35, bruit=.3, ech=9))
    with Lot((.2, 0, 0)): pendule((1.02, -.03, 1.95), .15, BLANC(), ch("z")); boite(.95, .4, .82, (0, -.2, 0), ch(), biseau=.012); boite(1.02, .44, .035, (0, -.21, .82), mat("marbre gris", "#8b8a88", .2, bruit=.4, ech=5, coat=.5), biseau=.01); [boite(.42, .02, .6, (s * .23, -.405, .12), ch("z"), biseau=.02) for s in (-1, 1)]; [boule(.015, (s * .05, -.43, .45), LAITON(), n=12) for s in (-1, 1)]; tour([(.12, 0), (.17, .1), (.18, .1), (.175, .115), (.16, .1), (.11, .01)], (-.2, -.2, .855), BLANC()); cruche((-.2, -.2, .87), BLANC(), 1.1); lampe_petrole((.27, -.2, .855), 5)
    x, y, z = -.7, -1.85, 1.78  # suspension
    tube([(x, y, HAUT), (x, y, z + .2)], .008, LAITON(), courbe=False); tour([(.045, .2), (.09, .17), (.3, .03), (.305, .0), (.295, .0), (.085, .16)], (x, y, z), mat("opaline", "#e9efe6", .25, coat=.8, trans=.25)); tour([(.03, -.03), (.09, .02), (.09, .07), (.04, .11)], (x, y, z), LAITON()); boule(.05, (x, y, z - .02), mat("manchon", "#fff", emit="#ffd9a0", force=14)); lampe((x, y, z - .1), 30, "#ffc27a", .08)
    dl = mat("dentelle", "#f3efe4", .8, sss=.1); [rideau(.6, .62, (-DEMI + .06, y, .92), dl, 7, .025, (0, 0, 90)) for y in (-1.5, -2.02)]
    tableau(ill("moissonneurs"), .98, .735, 1.72, ch(), .09); return dict(expo=.15, ambiance=("#dbe5f0", .34), jour=("#fff2e0", 60))


# ---------------------------------------------------------------- 7. 1914-1945 : la salle à manger et la TSF
def guerres():
    d1 = M.deco("#c4ad83", "#a98d5f", "#8a4f35"); ch = lambda a="x": bois("#7a4a28", "#43230f", a, .22, .7); f = (-1.75, 1.15, .75, 1.5); mo = mat("moulure", "#6b5138", .5)
    piece(motif("deco", d1, (.46, .46), .75), motif("parquet", M.parquet("#7d5230"), (1.7, 1.2), .4, .3, .15, "sol"), mat("plafond", "#ddd5c4", .9), ch(), mat("corniche", "#d9cfb8", .6), cote=motif("decoc", d1, (.46, .46), .75, plan="cote"), fenetre=f); porte(ch("z"), ch("z"), LAITON(), "vitre"); croisee(f, mat("blanc sale", "#d8d0be", .5), "#5d7396", 26, 2, 3)
    with Lot((-2.75, -.36, 0)):  # buffet arts déco et poste de TSF
        n = 14; w = bois("#96602f", "#5a3112", "x", .18, 1); k = mat("noir laque", "#15110f", .15, coat=1)
        boite(1.7, .5, .08, (0, 0, 0), k, biseau=.01); boite(1.6, .5, .8, (0, 0, .08), w, biseau=.05, seg=5); boite(1.72, .56, .045, (0, 0, .88), k, biseau=.015); [boite(.5, .02, .7, (s * .53, -.25, .13), bois("#b07a42", "#6d3f19", "z", .18, 1), biseau=.012) for s in (-1, 0, 1)]; [tour([(.045, 0), (.045, .02)], (s * .3, -.26, .5), ni, (90, 0, 0)) for s in (-1, 1) for ni in (mat("chrome", "#d5d3cd", .1, 1),)]
        v = []; m = 24; r = .3  # poste « cathédrale »
        prof = [(-.24, 0), (-.24, .26)] + [(-.24 * math.cos(math.pi * t / 14), .26 + .2 * math.sin(math.pi * t / 14)) for t in range(1, 14)] + [(.24, .26), (.24, 0)]; q = len(prof)
        objet("tsf", [(x - .35, y, z) for y in (-.16, .12) for x, z in prof], [tuple(range(q)), tuple(range(q, 2 * q))[::-1]] + [(i, i + q, (i + 1) % q + q, (i + 1) % q) for i in range(q)], w, (0, 0, .925), biseau=.012)
        tour([(.13, 0), (.13, .008)], (-.35, -.163, 1.2), mat("toile hp", "#b99a5e", .95, relief=.6, grain=80), (90, 0, 0)); [boite(.014, .012, .27 - abs(t) * .05, (-.35 + t * .05, -.172, 1.075 + abs(t) * .025), w, biseau=.004) for t in (-2, -1, 0, 1, 2)]; boite(.17, .008, .055, (-.35, -.166, .99), mat("cadran", "#ffe7b0", .3, emit="#ffc766", force=7)); [tour([(.02, 0), (.018, .025)], (-.35 + t * .14, -.165, .965), k, (90, 0, 0)) for t in (-1, 1)]; lampe((-.35, -.32, 1.02), 1.2, "#ffc060", .04)
        tour([(.05, 0), (.08, .1), (.05, .2), (.065, .25), (.055, .25)], (.45, 0, .925), mat("vase", "#3f6f74", .12, coat=1)); [(tube([(.45, 0, 1.16), (.45 + .11 * math.cos(t * 1.3), .07 * math.sin(t * 1.3), 1.36 + .04 * (t % 3))], .004, mat("tige", "#4d6b3a")), boule(.03, (.45 + .11 * math.cos(t * 1.3), .07 * math.sin(t * 1.3), 1.38 + .04 * (t % 3)), mat("mimosa", "#d9a92e", .8, relief=.8, grain=60), n=12)) for t in range(11)]; boite(.14, .02, .19, (.12, .05, .925), LAITON(), (-10, 0, 0)); boite(.11, .005, .155, (.12, .037, .943), mat("photo", "#a89878", .5), (-10, 0, 0), 0)
    with Lot((-.75, -1.75, 0)):  # table ronde
        w = ch(); tour([(.3, 0), (.32, .05), (.08, .1), (.07, .55), (.14, .68)], (0, 0, 0), w); tour([(.6, 0), (.61, .02), (.6, .045)], (0, 0, .7), w, n=72); de = mat("napperon", "#ece5d2", .85, relief=.6, grain=70); objet("nap", [(0, 0, 0)] + [((.33 + .02 * math.cos(24 * a)) * math.cos(a), (.33 + .02 * math.cos(24 * a)) * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 145)[:-1]], [(0, i + 1, (i + 1) % 144 + 1) for i in range(144)], de, (0, 0, .748)); B = BLANC()
        tour([(.05, 0), (.075, .05), (.07, .13), (.045, .17), (.05, .18), (.012, .2)], (-.05, .05, .75), mat("cafetiere", "#7a9a8a", .2, coat=1)); tube([(.02, .05, .81), (.07, .05, .87), (.085, .05, .91)], .012, mat("cafetiere", "#7a9a8a", .2, coat=1)); [(assiette((x, y, .748), B, .07), bol((x, y, .753), B, .04)) for x, y in ((-.32, -.25), (.33, -.2))]
        pj = mat("journal", "#d8ceb4", .9); boite(.34, .24, .006, (.12, -.33, .748), pj, (0, 0, 14), .002); [boite(.05, .19 - .02 * (t % 2), .0008, (.0 + t * .06, -.34 + t * .012, .7545), mat("encre j", "#4a443a", .9), (0, 0, 14), 0) for t in range(5)]
    cu = mat("cuir brun", "#6a3a20", .45)
    with Lot((-1.55, -1.25, 0), 48): chaise(ch("z"), cu, dos=.42, echelons=2)
    with Lot((.05, -1.25, 0), -42): chaise(ch("z"), cu, dos=.42, echelons=2)
    x, y, z = -.75, -1.75, 2.12; tube([(x, y, HAUT), (x, y, z)], .01, LAITON(), courbe=False); [tube([(x + .24 * math.cos(a), y + .24 * math.sin(a), z), (x, y, z + .3)], .004, LAITON(), courbe=False) for a in (.4, 2.5, 4.6)]; tour([(.03, -.12), (.16, -.09), (.25, -.02), (.26, .01), (.24, .01), (.15, -.07), (.01, -.1)], (x, y, z), mat("pate de verre", "#ffdca8", .4, emit="#ffc27c", force=5)); lampe((x, y, z - .2), 34, "#ffb870", .14); lampe((x, y, z + .2), 12, "#ffb870", .14)
    # valise, manteau, casque, vélo
    with Lot((3.55, -.3, 0), 2): cr = mat("valise", "#7a5330", .6, bruit=.25); boite(.72, .24, .44, (0, 0, .0), cr, biseau=.03, seg=3); boite(.56, .22, .16, (.0, 0, .45), mat("valise2", "#4a3423", .6, bruit=.25), biseau=.025, seg=3); [boite(.04, .25, .45, (s * .2, 0, 0), mat("sangle", "#3a2415", .5), biseau=.006) for s in (-1, 1)]; tube([(-.07, -.13, .3), (-.05, -.17, .32), (.05, -.17, .32), (.07, -.13, .3)], .01, mat("sangle", "#3a2415", .5)); boite(.12, .004, .07, (.1, -.123, .15), pj, (0, 0, 0), 0)
    kk = mat("casque", "#4b5548", .5, .3, bruit=.2); boule(.15, (3.55, -.3, .66), kk, (1, 1.15, .72)); tour([(.15, 0), (.2, -.012), (.2, -.006), (.14, .015)], (3.55, -.3, .65), kk, ech=(1, 1.15)); boite(.03, .2, .04, (3.55, -.3, .76), kk, biseau=.012)
    boite(.9, .03, .1, (3.5, -.015, 1.72), ch()); [tube([(3.18 + t * .32, -.03, 1.77), (3.18 + t * .32, -.1, 1.75), (3.18 + t * .32, -.12, 1.82)], .01, LAITON()) for t in range(3)]; dr = mat("capote", "#5b6470", .95, sheen=.3); rideau(.42, 1.0, (3.22, -.13, .78), dr, 4, .05); coussin(.44, .16, .16, (3.22, -.12, 1.68), dr); cb = mat("beret", "#1f2430", .9, sheen=.4); boule(.13, (3.82, -.1, 1.8), cb, (1, .7, .35)); rideau(.16, .62, (3.52, -.1, 1.14), mat("echarpe", "#8a3b30", .95, sheen=.5), 2, .03)
    with Lot((-3.55, -2.3, 0), 74):  # bicyclette contre le mur de la fenêtre
        n = mat("email noir", "#17181a", .2, coat=1); c = mat("chrome", "#d5d3cd", .12, 1); g = mat("pneu", "#1b1a19", .85)
        for x0 in (-.5, .52): anneau(.32, .017, (x0, 0, .34), g, (90, 0, 0)); anneau(.3, .008, (x0, 0, .34), c, (90, 0, 0)); [tube([(x0, 0, .34), (x0 + .3 * math.cos(a), 0, .34 + .3 * math.sin(a))], .0016, c, courbe=False) for a in np.linspace(0, 6.1, 22)]
        for a, b in (((-.5, .34), (-.06, .32)), ((-.06, .32), (-.2, .86)), ((-.5, .34), (-.17, .76)), ((-.17, .76), (.36, .78)), ((-.06, .32), (.37, .7)), ((.33, .92), (.4, .62)), ((.4, .62), (.52, .34))): tube([(a[0], 0, a[1]), (b[0], 0, b[1])], .015, n, courbe=False)
        coussin(.25, .14, .06, (-.22, 0, .87), cu); tube([(.24, -.25, .97), (.36, -.2, .98), (.34, 0, .94), (.36, .2, .98), (.24, .25, .97)], .012, c); anneau(.09, .008, (-.06, .02, .32), c, (90, 0, 0)); [boite(.012, .02, .17, (-.06, s * .05, .32 if s > 0 else .15), c) for s in (-1, 1)]
    ro = mat("rideau noir", "#3b3a3f", .9, sheen=.3); [rideau(.55, 2.0, (-DEMI + .15, yy, .45), ro, 6, .05, (0, 0, 90)) for yy in (-.95, -2.55)]; tube([(-DEMI + .14, -.6, 2.46), (-DEMI + .14, -2.9, 2.46)], .016, LAITON(), courbe=False)
    with Lot((.2, -.18, 0)): boite(1.15, .3, .035, (0, 0, .92), ch(), biseau=.012); [boite(.04, .28, .92, (s * .52, 0, 0), ch("z")) for s in (-1, 1)]; boite(1.06, .28, .03, (0, 0, .4), ch()); livres_debout(-.48, 0, .43, .95, ["#5a2a20", "#2f3f4a", "#7a6236", "#3f4a34", "#8a7a5a"], .27); livres_debout(-.48, 0, .05, .6, ["#7a6236", "#5a2a20", "#3f4a34"], .28); pendule((-.32, -.05, 1.075), .085, BLANC(), ch("z")); boite(.28, .1, .04, (-.32, 0, .955), ch(), biseau=.01); tour([(.06, 0), (.05, .02), (.012, .04), (.012, .2)], (.36, 0, .955), LAITON()); tour([(.13, 0), (.08, .14), (.076, .14), (.126, 0)], (.36, 0, 1.12), mat("abat-jour", "#e8c58c", .8, emit="#ffbe70", force=2.2)); lampe((.36, -.02, 1.17), 5, "#ffb768", .04)
    tapis_sol(2.5, 1.6, (-.75, -1.85), M.tapis("#6b5a42", "#8a4632", "#c0a26a"), 0)
    tableau(None, 1.02, .68, 1.78, ch(), .07); return dict(expo=.55, ambiance=("#b8b4b0", .3), jour=("#ffe2bd", 120))


# ---------------------------------------------------------------- 8. depuis 1946 : le séjour des années 1970
def moderne():
    d1 = M.seventies("#f0d9a6", "#d9772c", "#8a3f1c", "#e8a93c"); te = lambda a="x": bois("#a8683a", "#6d3a1a", a, .35, .3); f = (-1.75, 1.7, .7, 1.55); bl = mat("blanc", "#f2eee4", .4)
    piece(motif("annees70", d1, (.92, .92), .7), motif("lino", M.parquet("#b9824d", n=10), (1.6, 1.1), .35, .15, .3, "sol"), mat("plafond", "#f1ede2", .9), bl, None, cote=mat("uni", "#e9cf98", .8), fenetre=f); porte(mat("porte blanche", "#efe9da", .35, coat=.2), bl, mat("alu", "#c4c4c0", .25, 1), "plate"); croisee(f, bl, "#e8f3ff", 190, 2, 1, 2.6)
    or_ = mat("orange", "#c9541c", .85, sheen=.6, bruit=.08, ech=20); br = mat("brun", "#5b3018", .85, sheen=.6); mt = mat("moutarde", "#d49a26", .85, sheen=.6); al = mat("chrome", "#dcdcda", .1, 1)
    with Lot((-2.35, -.68, 0)):  # canapé
        boite(2.15, .86, .1, (0, 0, .1), te(), biseau=.02); [cyl(.02, .1, (sx * .95, sy * .34, 0), te()) for sx in (-1, 1) for sy in (-1, 1)]
        for k in (-1, 0, 1): coussin(.66, .72, .22, (k * .66, -.05, .2), or_); coussin(.66, .56, .2, (k * .66, .36, .56), or_, (76, 0, 0))
        [coussin(.8, .46, .16, (s * 1.05, 0, .2), or_, (90, 0, 90)) for s in (-1, 1)]; coussin(.4, .4, .15, (-.72, .06, .42), mt, (62, 0, 12)); coussin(.4, .4, .15, (.62, .06, .42), br, (62, 0, -14))
    with Lot((-1.35, -1.95, 0)):  # table basse
        tour([(.02, 0), (.2, .01), (.21, .03), (.04, .07), (.035, .3), (.1, .36)], (0, 0, 0), bl); tour([(.5, 0), (.52, .012), (.5, .03)], (0, 0, .36), mat("formica", "#f0ebdf", .2, coat=.6), n=72); tour([(.09, 0), (.12, .035), (.115, .04), (.08, .01)], (-.16, .08, .39), mat("cendrier", "#c9541c", .12, coat=1)); boite(.3, .22, .012, (.18, -.1, .39), mat("magazine", "#2f7f86", .3), (0, 0, 18), .002); boite(.28, .2, .01, (.2, -.09, .402), mat("magazine2", "#d9b13a", .3), (0, 0, 2), .002); tour([(.035, 0), (.035, .09), (.031, .09), (.03, .01)], (-.05, -.24, .39), mat("tasse", "#7a3a1c", .25, coat=.8))
    with Lot((.25, -.3, 0)):  # enfilade, téléviseur, électrophone
        boite(1.72, .46, .5, (0, 0, .2), te(), biseau=.01); [tube([(sx * .72, sy * .14, .2), (sx * .78, sy * .18, 0)], .016, te(), courbe=False) for sx in (-1, 1) for sy in (-1, 1)]; [boite(.55, .015, .42, (k * .57, -.235, .24), te(), biseau=.004) for k in (-1, 0, 1)]; [boite(.16, .02, .012, (k * .57, -.25, .6), al) for k in (-1, 0, 1)]
        boite(.62, .4, .46, (-.42, 0, .71), mat("coque tv", "#e9e3d4", .25, coat=.6), biseau=.07, seg=6); e = coussin(.44, .36, .05, (-.48, -.195, .94), mat("ecran", "#6f8f92", .1, coat=1, emit="#7fb0b8", force=.7), (90, 0, 0)); e.location.z = .94; [tour([(.022, 0), (.02, .02)], (-.18, -.2, .85 + t * .07), al, (90, 0, 0)) for t in range(3)]; [tube([(-.42, .05, 1.17), (-.42 + s * .2, .05, 1.42)], .004, al, courbe=False) for s in (-1, 1)]; lampe((-.48, -.45, .94), 1.5, "#9fd0e0", .12)
        boite(.46, .36, .1, (.45, 0, .7), mat("tourne", "#c9541c", .3, coat=.6), biseau=.02); tour([(.15, 0), (.15, .008)], (.4, 0, .803), mat("vinyle", "#0d0d0e", .22, coat=.7), n=72); tour([(.05, 0), (.05, .002)], (.4, 0, .812), mat("macaron", "#d9b13a", .5)); tube([(.61, .1, .84), (.6, -.05, .84), (.5, -.1, .82)], .006, al)
    with Lot((-3.55, -2.15, 0), 0): plante((0, 0, 0), bl, 12, 1.15, .11, "#2f6a35")
    with Lot((3.35, -.75, 0), -22):  # fauteuil coque
        n = 26; q = 18; v = []; fc = []
        for j in range(q + 1):
            for i in range(n + 1): a = math.radians(-205 + 230 * i / n + 0); a = math.radians(-25 + 230 * i / n); t = j / q; r = .4 * math.sin(math.pi * (.08 + .52 * t)); dos = .5 + .5 * math.sin(a); v.append((r * math.cos(a) * 1.02, r * math.sin(a), .32 + .62 * (t ** 1.7) * (.45 + .55 * dos)))
        o = objet("coque", v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(q) for i in range(n)], bl, lisse=True); o.modifiers.new("e", "SOLIDIFY").thickness = .025; coussin(.62, .58, .17, (0, -.05, .34), or_); coussin(.5, .46, .14, (0, .2, .46), or_, (68, 0, 0)); tour([(.26, 0), (.27, .012), (.03, .04), (.03, .33)], (0, 0, 0), al)
    # lampadaire arc
    tour([(.17, 0), (.17, .05), (.02, .06)], (-3.72, -.4, 0), bl); tube([(-3.72, -.4, .05), (-3.72, -.42, 1.4), (-3.45, -.6, 2.05), (-2.9, -.9, 2.3), (-2.35, -1.2, 2.1)], .014, al); tour([(.03, .16), (.12, .13), (.2, .03), (.205, 0), (.195, 0), (.11, .12)], (-2.33, -1.21, 1.93), mat("abat orange", "#d9601e", .2, coat=1)); boule(.06, (-2.33, -1.21, 1.95), mat("ampoule", "#fff", emit="#ffdca8", force=14)); lampe((-2.33, -1.21, 1.86), 24, "#ffc88a", .08)
    x, y, z = -.35, -1.9, 2.18; tube([(x, y, HAUT), (x, y, z + .2)], .005, bl, courbe=False); [tour([(r, a), (r + .03, a - .035), (r + .028, a - .037), (r - .003, a - .003)], (x, y, z), mat("suspension", "#e2742a", .2, coat=1)) for r, a in ((.05, .2), (.1, .16), (.15, .11), (.2, .05), (.16, -.02))]; boule(.055, (x, y, z + .02), mat("ampoule", "#fff", emit="#ffdca8", force=14)); lampe((x, y, z - .1), 18, "#ffc88a", .1)
    px = 420; yy, xx = np.mgrid[-1:1:px * 1j, -1:1:px * 1j]; r = np.hypot(xx, yy); tp = np.zeros((px, px, 3), "uint8") + np.array(M.rgb("#efe2c4"), "uint8")
    for a, c in ((.96, "#7a3a1c"), (.78, "#d9772c"), (.6, "#e8a93c"), (.42, "#7a3a1c"), (.24, "#efe2c4")): tp[np.maximum(abs(xx), abs(yy)) * .35 + r * .65 < a] = M.rgb(c)
    tapis_sol(2.5, 1.55, (-1.35, -2.0), M.bruit(tp, 14))
    vo = mat("voilage", "#e9a24a", .85, sheen=.3, sss=.1); [rideau(.7, 2.35, (-DEMI + .14, yv, .08), vo, 7, .055, (0, 0, 90)) for yv in (-.7, -2.85)]; tube([(-DEMI + .13, -.3, 2.47), (-DEMI + .13, -3.3, 2.47)], .014, al, courbe=False)
    tableau(None, .56, .84, 1.93, bl, .05, x=.72); return dict(expo=.0, ambiance=("#e6ecf4", .35), jour=("#fff6ea", 40))


# ---------------------------------------------------------------- depuis 1995
def image_ecran(genre, px=640):
    """Images d'écran dessinées ici : un bureau d'ordinateur et un jeu de plateforme (aucune marque)."""
    from PIL import Image, ImageDraw, ImageFilter
    h = px * 3 // 4 if genre == "bureau" else px * 9 // 16; k = px / 640
    t = np.linspace(0, 1, h)[:, None, None]; a = (np.array(M.rgb("#2f7fd6")) * (1 - t) + np.array(M.rgb("#cfe8fb")) * t).repeat(px, 1).astype("uint8"); im = Image.fromarray(a); d = ImageDraw.Draw(im); r = lambda *v: [int(x * k) for x in v]
    nu = Image.new("L", im.size); dn = ImageDraw.Draw(nu); [dn.ellipse(r(x, y, x + l, y + l * .3), fill=210) for x, y, l in ((40, 70, 150), (110, 50, 120), (380, 95, 170), (470, 70, 120))]; im.paste("#ffffff", (0, 0), nu.filter(ImageFilter.GaussianBlur(9 * k)))
    if genre == "bureau":
        d.ellipse(r(-220, 300, 520, 800), fill="#5fae3a"); d.ellipse(r(200, 330, 980, 860), fill="#4b9a2f")
        for j, c in enumerate(("#f3d36b", "#e8eef4", "#7fb7e8", "#d8644a")): d.rounded_rectangle(r(24, 24 + j * 74, 62, 62 + j * 74), r(6)[0], fill=c); d.rectangle(r(20, 70 + j * 74, 66, 76 + j * 74), fill="#ffffff")
        d.rounded_rectangle(r(170, 90, 560, 370), r(8)[0], fill="#f4f6f8", outline="#1f55b5", width=r(4)[0]); d.rectangle(r(172, 92, 558, 120), fill="#2a66cf"); [d.rectangle(r(530 - j * 24, 98, 546 - j * 24, 114), fill=c) for j, c in enumerate(("#d9482b", "#9fc0f0", "#9fc0f0"))]
        d.rectangle(r(186, 130, 544, 150), fill="#ffffff", outline="#9aa7b5"); d.rectangle(r(186, 164, 300, 262), fill="#e58a3a"); [d.rectangle(r(316, 168 + j * 20, 540 - (j * 37) % 70, 176 + j * 20), fill="#8b97a5") for j in range(5)]; [d.rectangle(r(186, 284 + j * 20, 530 - (j * 53) % 120, 292 + j * 20), fill="#a9b4c0") for j in range(4)]
        d.rectangle(r(0, 450, 640, 480), fill="#2458c4"); d.rounded_rectangle(r(-10, 450, 90, 480), r(12)[0], fill="#3f9b3a"); d.rectangle(r(540, 450, 640, 480), fill="#1a8fe0")
    else:
        d.ellipse(r(-60, 200, 260, 460), fill="#4aa34a"); d.ellipse(r(260, 220, 640, 520), fill="#3d8f46"); d.rectangle(r(0, 300, 640, 360), fill="#b5672c"); d.rectangle(r(0, 292, 640, 306), fill="#6ccf4a")
        for x, y, n in ((90, 220, 3), (330, 170, 4), (520, 230, 2)): [d.rectangle(r(x + j * 32, y, x + j * 32 + 30, y + 28), fill="#e0a13a", outline="#7a4a12", width=r(3)[0]) for j in range(n)]
        [d.ellipse(r(x, y, x + 20, y + 24), fill="#ffd83a", outline="#b98512", width=r(2)[0]) for x, y in ((345, 130), (377, 130), (409, 130), (441, 130), (200, 262))]; d.ellipse(r(230, 236, 262, 268), fill="#e2453a"); d.rounded_rectangle(r(232, 262, 262, 294), r(6)[0], fill="#3559d8")
    return np.asarray(im)


def ecran(genre, l, h, loc, rot=(0, 0, 0), force=1.1):
    img = image_ecran(genre); m = bpy.data.materials.new("ecran"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; t = N.new("ShaderNodeTexImage"); hh, w = img.shape[:2]; im = bpy.data.images.new("ecran", w, hh); px = np.ones((hh, w, 4), np.float32); px[..., :3] = img[::-1, :, :3] / 255
    im.pixels.foreach_set(px.ravel()); im.pack(); t.image = im; b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (.01, .01, .01, 1); b.inputs["Roughness"].default_value = .12; L.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = force
    o = objet("ecran", [(-l / 2, 0, 0), (l / 2, 0, 0), (l / 2, 0, h), (-l / 2, 0, h)], [(0, 1, 2, 3)], m, loc, rot); uv = o.data.uv_layers.new(); [setattr(uv.data[i], "uv", c) for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]


def internet():
    f = (-1.75, 1.7, .7, 1.55); bl = mat("blanc", "#f1efe9", .4); bou = lambda a="x": bois("#d9b483", "#b98a55", a, .38, .25); gr = mat("gris", "#c9c8c0", .42, bruit=.05); no = mat("noir", "#17181b", .35, coat=.4); al = mat("alu", "#c9cdd2", .28, 1); ver = mat("anis", "#a4c13a", .85, sheen=.5); tu = mat("turquoise", "#1f8f98", .85, sheen=.5); ora = mat("orange vif", "#e8742a", .5)
    piece(mat("mur bleu", "#a9c8d6", .88, relief=.05, grain=60), motif("stratifie", M.parquet("#d3ab78", n=7), (1.7, 1.2), .32, .1, .25, "sol"), mat("plafond", "#f3f2ee", .9), bl, None, cote=mat("mur clair", "#eef0ea", .88), fenetre=f); croisee(f, bl, "#dcecf8", 150, 2, 1); porte(mat("porte bouleau", "#e3c79a", .38, coat=.25), bl, al, "panneaux")
    with Lot((-2.55, -.48, 0)):  # le coin de l'ordinateur
        boite(1.75, .78, .035, (0, 0, .73), bou(), biseau=.006); [boite(.035, .72, .73, (s * .84, 0, 0), bou("z")) for s in (-1, 1)]; boite(1.66, .02, .35, (0, .34, .36), bou()); boite(.62, .34, .02, (-.05, -.33, .64), bou()); boite(1.75, .26, .03, (0, .24, 1.3), bou()); [boite(.03, .26, .55, (s * .86, .24, .765), bou("z")) for s in (-1, 1)]
        boite(.5, .44, .43, (-.08, .02, .86), gr, biseau=.035, seg=4); boite(.36, .3, .3, (-.08, .3, .92), gr, biseau=.06, seg=4); boite(.24, .24, .06, (-.08, .02, .8), gr, biseau=.02); tour([(.16, 0), (.17, .015), (.1, .035)], (-.08, .02, .765), gr); boite(.41, .02, .32, (-.08, -.205, .925), no, biseau=.012); ecran("bureau", .385, .295, (-.08, -.218, .938), force=1.25); lampe((-.08, -.45, 1.05), 1.6, "#9fc8ff", .12); boite(.02, .01, .01, (.13, -.203, .885), mat("voyant", "#4fd06a", emit="#4fff7a", force=6), biseau=0)
        boite(.46, .16, .022, (-.08, -.4, .665), gr, (4, 0, 0), .006); [boite(.026, .024, .01, (-.29 + i * .031, -.345 - j * .03, .69 - j * .002), mat("touches", "#e6e4db", .5), (4, 0, 0), .003) for i in range(14) for j in range(4)]; boule(.032, (.24, -.4, .672), gr, (1, 1.5, .7)); tube([(.24, -.36, .68), (.25, -.2, .77), (.2, 0, .77)], .003, gr)
        boite(.2, .46, .46, (.6, .02, .03), gr, biseau=.012); [boite(.155, .01, .042, (.6, -.212, .4 - j * .06), mat("lecteurs", "#dedcd3", .45), biseau=.002) for j in range(3)]; tour([(.014, 0), (.014, .008)], (.6, -.21, .19), mat("marche", "#4f8fd0", emit="#5fa8ff", force=2.5), (90, 0, 0)); [boite(.15, .004, .006, (.6, -.212, .08 + j * .014), no, biseau=0) for j in range(4)]
        for s in (-.5, .36): boite(.1, .12, .2, (s, .0, .765), gr, biseau=.02); [tour([(r, 0), (r, .006)], (s, -.058, z), no, (90, 0, 0)) for r, z in ((.034, .82), (.018, .9))]
        boite(.17, .13, .03, (.66, .05, .765), no, biseau=.008); [boule(.0045, (.61 + j * .02, -.017, .782), mat("diode", "#50e070", emit="#50ff80", force=9), n=8) for j in range(5)]; tube([(.72, .1, .78), (.8, .2, .8), (.82, .3, .5), (.82, .33, .1)], .004, mat("cable", "#d9d6cc", .5))  # le modem
        for j in range(12): tour([(.06, 0), (.06, .0025)], (.66, -.22, .766 + j * .0028), mat("cd", ("#dfe6ee", "#bcd6f0", "#e9d9ef")[j % 3], .12, .9), n=40)
        livres_debout(-.8, .2, 1.33, .62, ("#2f6fb0", "#e0a030", "#b8402f", "#3d8f62", "#6b4a8a"), .24); [boite(.125, .14, .011, (-.02, .2, 1.33 + j * .0125), mat("boitier", ("#20242b", "#c33b2f", "#2f6fb0", "#e6e6e6", "#e0a030", "#2e8f75")[j % 6], .2, coat=.5), (0, 0, (j * 7) % 9 - 4), .002) for j in range(13)]
        x, y, z = .28, .2, 1.33; tour([(.05, 0), (.052, .01), (.032, .09), (.034, .1)], (x, y, z), al); tour([(.033, .1), (.046, .16), (.026, .34), (.026, .35)], (x, y, z), mat("lave", "#ff6a3a", .1, emit="#ff5a2a", force=1.7)); tour([(.028, .35), (.02, .41), (.001, .415)], (x, y, z), al); lampe((x, y - .14, z + .22), 1.8, "#ff7a45", .06); boite(.2, .02, .16, (.6, .2, 1.33), al, (-12, 0, 0), .004)
    with Lot((-2.5, -1.45, 0), 158):  # chaise de bureau
        [tube([(0, 0, .1), (.27 * math.cos(a), .27 * math.sin(a), .06)], .02, no, courbe=False) for a in np.arange(5) * 2 * math.pi / 5]; [boule(.03, (.28 * math.cos(a), .28 * math.sin(a), .03), no, n=12) for a in np.arange(5) * 2 * math.pi / 5]; cyl(.024, .34, (0, 0, .08), al); coussin(.48, .46, .09, (0, 0, .42), tu); tube([(0, .2, .44), (0, .3, .5), (0, .28, .7)], .018, no); coussin(.42, .4, .08, (0, .27, .62), tu, (84, 0, 0))
    with Lot((.28, -.32, 0)):  # meuble de télévision, écran plat, console
        boite(1.7, .44, .035, (0, 0, .42), bou()); boite(1.7, .44, .03, (0, 0, .06), bou()); boite(1.62, .4, .02, (0, 0, .24), bou()); [boite(.035, .42, .4, (s, 0, .03), bou("z")) for s in (-.83, -.28, .28, .83)]
        boite(1.12, .07, .66, (0, .02, .56), al, biseau=.02); boite(1.06, .01, .6, (0, -.017, .59), no, biseau=.004); ecran("jeu", 1.0, .5625, (0, -.026, .61), force=1.15); tour([(.24, 0), (.24, .012), (.05, .025), (.05, .1)], (0, .02, .457), al, ech=(1, .6)); lampe((0, -.45, .9), 2.6, "#a9d4ff", .3)
        boite(.3, .27, .06, (0, -.03, .26), no, biseau=.012); boite(.42, .3, .06, (-.56, -.02, .26), al, biseau=.006); boite(.42, .3, .07, (-.56, -.02, .09), no, biseau=.006); [boite(.014, .14, .19, (.33 + j * .0165, -.08, .09), mat("jeux", ("#1d6fb8", "#20242b", "#3c9a4f", "#c33b2f", "#e6e6e6")[(j * 3) % 5], .25, coat=.5), biseau=.001) for j in range(28)]; [boite(.014, .14, .19 - .02 * (j % 2), (.33 + j * .0165, -.08, .262), mat("films", ("#6b2f2f", "#20242b", "#2f4f6b", "#e0a030")[(j * 5) % 4], .25, coat=.5), biseau=.001) for j in range(19)]
    with Lot((.05, -1.95, .015), 24): coussin(.15, .1, .04, (0, 0, 0), gr); [tour([(.02, 0), (.026, .02), (.028, .03)], (s * .035, -.01, .035), no) for s in (-1, 1)]; [boule(.032, (s * .075, -.04, .02), gr, (1, 1.4, .6)) for s in (-1, 1)]; tube([(0, .05, .02), (.1, .5, .008), (-.2, .9, .008), (0, 1.4, .1)], .005, no)
    px = 420; tp = np.zeros((px, px, 3), "uint8") + np.array(M.rgb("#e9e6da"), "uint8"); yy, xx = np.mgrid[0:px, 0:px]
    for cx, cy, r, c in ((110, 130, 88, "#a4c13a"), (110, 130, 52, "#e9e6da"), (285, 105, 60, "#e8742a"), (300, 285, 104, "#1f8f98"), (300, 285, 62, "#e9e6da"), (300, 285, 30, "#e8742a"), (120, 310, 66, "#1f8f98"), (120, 310, 30, "#a4c13a")): tp[np.hypot((xx - cx), (yy - cy)) < r] = M.rgb(c)
    tapis_sol(2.5, 1.55, (-.45, -2.05), M.bruit(tp, 14))
    pf = [(.0001, 0), (.36, .01), (.46, .08), (.47, .2), (.4, .36), (.24, .5), (.1, .58), (.03, .6), (.0001, .6)]; tour(pf, (-1.15, -1.9, .015), ver, n=48, ech=(1, .95)); tube([(-1.2, -1.9, .61), (-1.15, -1.9, .655), (-1.1, -1.9, .61)], .012, ver)  # pouf poire
    tour([(.25, 0), (.27, .02), (.27, .26), (.25, .28)], (.95, -2.15, .015), ora); boite(.047, .1, .018, (.9, -2.2, .297), mat("mobile", "#3a4a6a", .3, coat=.6), (0, 0, 25), .008); boite(.034, .03, .002, (.908, -2.184, .3155), mat("mobile ecran", "#b9d98a", .2, emit="#b9e07a", force=1.3), (0, 0, 25), 0); boite(.19, .13, .012, (1.04, -2.1, .297), mat("revue", "#d8447a", .3), (0, 0, -18), .002)
    with Lot((3.62, -.42, 0), -10):  # étagère à cases
        w, n = .38, 5; [boite(.03, .36, n * w + .03, (s * w / 2 * 1, 0, 0), bl) for s in (-1, 1)]; [boite(w, .36, .03, (0, 0, k * w), bl) for k in range(n + 1)]; livres_debout(-.16, 0, .03 + 2 * w, .31, ("#e0a030", "#2f6fb0", "#b8402f", "#3d8f62"), .27); livres_debout(-.16, 0, .03 + 3 * w, .2, ("#6b4a8a", "#2e8f75", "#c33b2f"), .25); boite(.3, .3, .3, (0, -.01, .04), ora, biseau=.02); boite(.3, .3, .3, (0, -.01, .04 + w), tu, biseau=.02); boule(.09, (.02, 0, .12 + 4 * w), mat("globe", "#3f86c4", .25, coat=.8)); plante((0, 0, n * w + .03), bl, 9, .42, .05, "#4a8a3a")
    with Lot((3.12, -1.35, 0), 62):  # trottinette pliante
        boite(.52, .1, .02, (0, 0, .075), al, biseau=.006); boite(.4, .085, .003, (0, 0, .0955), no, biseau=0); [tour([(.012, -.012), (.05, -.012), (.052, 0), (.05, .012), (.012, .012)], (x, 0, .052), mat("roue", "#3aa0d8", .25, coat=.6), (90, 0, 0)) for x in (-.3, .33)]; tube([(.33, 0, .06), (.27, 0, .3), (.2, 0, .82)], .016, al, courbe=False); tube([(.2, -.17, .82), (.2, .17, .82)], .012, al, courbe=False); [tube([(.2, s * .1, .82), (.2, s * .18, .82)], .019, no, courbe=False) for s in (-1, 1)]; tube([(-.34, 0, .11), (-.26, 0, .12), (-.22, 0, .09)], .012, al)
    x, y, z = -1.0, -1.75, 2.02; pa = mat("papier", "#fbf4e2", .9, emit="#ffe2b0", force=1.5); tour([(.0001 if k in (0, 28) else .27 * math.sin(math.pi * k / 28) * (1 - .035 * (k % 2)), .27 - .27 * math.cos(math.pi * k / 28)) for k in range(29)], (x, y, z - .02), pa, n=60); tube([(x, y, HAUT), (x, y, z + .5)], .005, bl, courbe=False); lampe((x, y - .1, z - .12), 26, "#ffdcae", .22)
    vo = mat("rideau uni", "#f4f1e6", .85, sheen=.2, sss=.15); [rideau(.6, 2.35, (-DEMI + .14, yv, .08), vo, 7, .05, (0, 0, 90)) for yv in (-.62, -2.9)]; tube([(-DEMI + .13, -.3, 2.47), (-DEMI + .13, -3.3, 2.47)], .014, al, courbe=False)
    tableau(None, 1.02, .68, 1.93, bl, .04, x=.28); return dict(expo=-.05, ambiance=("#e6eef6", .3), jour=("#fff8ee", 42))


if __name__ == "__main__":
    nom, out = sys.argv[1:3]; larg = int(sys.argv[3]) if len(sys.argv) > 3 else 900; ech = int(sys.argv[4]) if len(sys.argv) > 4 else 24
    vider(); S = A.S; k = globals()[nom](); r = rendre(out, larg, ech, **k); json.dump(r, open(out + ".json", "w")); print(nom, r)
