"""Atelier 3D des pièces d'époque (Blender en module Python : pip install bpy).

Repères : x vers la droite, y vers le fond (mur du fond en y = 0, caméra en y négatif), z vers le haut, en mètres.
"""
import bpy, math, os, random
import numpy as np
from mathutils import Vector, Matrix

ASPECT, VUE_L = 2.25, 8.8                  # largeur du mur du fond visible
PORTE = dict(x=2.15, l=1.0, h=2.1)         # même place dans toutes les pièces
HAUT, DEMI, PROF = 2.75, 4.12, 5.2
TMP = os.environ.get("PIECES_TMP", "/tmp/rooms")


def srgb(h, a=1):
    h = h.lstrip("#")
    if len(h) == 3: h = "".join(x * 2 for x in h)
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (a,)


def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global S; S = bpy.context.scene; MATS.clear(); random.seed(4)


# ---------------------------------------------------------------- matières
MATS = {}


def mat(nom, couleur="#888888", rug=.6, metal=0, **k):
    """Matière simple. k : bruit, relief, coat, sheen, trans, emit, force, sss."""
    cle = (nom, couleur, rug, metal, tuple(sorted(k.items())))
    if cle in MATS: return MATS[cle]
    m = bpy.data.materials.new(nom); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links
    b = N["Principled BSDF"]; i = b.inputs
    i["Base Color"].default_value = srgb(couleur); i["Roughness"].default_value = rug; i["Metallic"].default_value = metal
    for a, n in (("coat", "Coat Weight"), ("sheen", "Sheen Weight"), ("trans", "Transmission Weight"), ("sss", "Subsurface Weight")):
        if a in k: i[n].default_value = k[a]
    if "emit" in k: i["Emission Color"].default_value = srgb(k["emit"]); i["Emission Strength"].default_value = k.get("force", 5)
    if k.get("bruit"):  # légère usure : la couleur varie
        tc, no, rp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB")
        no.inputs["Scale"].default_value = k.get("ech", 3); no.inputs["Detail"].default_value = 6
        c = srgb(couleur); v = k["bruit"]
        rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = .3, .72
        rp.color_ramp.elements[0].color = tuple(x * (1 - v) for x in c[:3]) + (1,); rp.color_ramp.elements[1].color = tuple(min(1, x * (1 + v * .5)) for x in c[:3]) + (1,)
        L.new(tc.outputs["Object"], no.inputs["Vector"]); L.new(no.outputs["Fac"], rp.inputs["Fac"]); L.new(rp.outputs["Color"], b.inputs["Base Color"])
    if k.get("relief"):
        tc, no, bu = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeBump")
        no.inputs["Scale"].default_value = k.get("grain", 14); no.inputs["Detail"].default_value = 5; bu.inputs["Strength"].default_value = k["relief"]; bu.inputs["Distance"].default_value = .02
        L.new(tc.outputs["Object"], no.inputs["Vector"]); L.new(no.outputs["Fac"], bu.inputs["Height"]); L.new(bu.outputs["Normal"], b.inputs["Normal"])
    MATS[cle] = m; return m


def bois(clair="#8a5a32", fonce="#4d2e17", axe="x", rug=.45, coat=0, ech=1):
    """Bois veiné, le fil suit l'axe donné."""
    cle = ("bois", clair, fonce, axe, rug, coat, ech)
    if cle in MATS: return MATS[cle]
    m = bpy.data.materials.new("bois"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]
    tc, mp, n1, rp, bu, oi, ad = (N.new("ShaderNode" + t) for t in ("TexCoord", "Mapping", "TexNoise", "ValToRGB", "Bump", "ObjectInfo", "VectorMath"))
    s = [16 * ech] * 3; s["xyz".index(axe)] = 1.1 * ech; mp.inputs["Scale"].default_value = s
    n1.inputs["Scale"].default_value = 1.6; n1.inputs["Detail"].default_value = 8; n1.inputs["Roughness"].default_value = .62; n1.inputs["Distortion"].default_value = .5
    e = rp.color_ramp.elements; e[0].position, e[1].position = .32, .68; e[0].color, e[1].color = srgb(fonce), srgb(clair)
    L.new(tc.outputs["Object"], ad.inputs[0]); L.new(oi.outputs["Random"], ad.inputs[1]); L.new(ad.outputs[0], mp.inputs["Vector"]); L.new(mp.outputs[0], n1.inputs["Vector"])
    L.new(n1.outputs["Fac"], rp.inputs["Fac"]); L.new(rp.outputs["Color"], b.inputs["Base Color"]); L.new(n1.outputs["Fac"], bu.inputs["Height"])
    bu.inputs["Strength"].default_value = .18; bu.inputs["Distance"].default_value = .01; L.new(bu.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rug; b.inputs["Coat Weight"].default_value = coat; MATS[cle] = m; return m


def motif(nom, img, taille, rug=.7, relief=0, coat=0, plan="mur"):
    """Image répétée (tableau numpy uint8) couvrant taille = (l, h) mètres. plan : mur (x,z), cote (y,z), sol (x,y)."""
    m = bpy.data.materials.new(nom); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]
    h, l = img.shape[:2]; im = bpy.data.images.new(nom, l, h); px = np.ones((h, l, 4), np.float32); px[..., :3] = img[::-1, :, :3] / 255
    im.pixels.foreach_set(px.ravel()); im.pack()
    geo, sp, co, mp, t = (N.new("ShaderNode" + x) for x in ("NewGeometry", "SeparateXYZ", "CombineXYZ", "Mapping", "TexImage"))
    a = {"mur": (0, 2), "cote": (1, 2), "sol": (0, 1)}[plan]; L.new(geo.outputs["Position"], sp.inputs[0]); L.new(sp.outputs[a[0]], co.inputs[0]); L.new(sp.outputs[a[1]], co.inputs[1])
    mp.inputs["Scale"].default_value = (1 / taille[0], 1 / taille[1], 1); t.image = im
    L.new(co.outputs[0], mp.inputs["Vector"]); L.new(mp.outputs[0], t.inputs["Vector"]); L.new(t.outputs["Color"], b.inputs["Base Color"])
    if relief: bu = N.new("ShaderNodeBump"); bu.inputs["Strength"].default_value = relief; bu.inputs["Distance"].default_value = .01; L.new(t.outputs["Color"], bu.inputs["Height"]); L.new(bu.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rug; b.inputs["Coat Weight"].default_value = coat; return m


# ---------------------------------------------------------------- formes
def objet(nom, verts, faces, m, loc=(0, 0, 0), rot=(0, 0, 0), lisse=False, biseau=0, seg=2):
    me = bpy.data.meshes.new(nom); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(nom, me); S.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if m: me.materials.append(m)
    if lisse: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if biseau: b = o.modifiers.new("b", "BEVEL"); b.width = biseau; b.segments = seg; b.limit_method = "ANGLE"
    return o


def boite(l, p, h, loc, m, rot=(0, 0, 0), biseau=.006, seg=2):
    """Pavé posé : loc = centre de sa face du dessous."""
    x, y = l / 2, p / 2; v = [(sx * x, sy * y, z) for z in (0, h) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return objet("boite", v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, loc, rot, biseau > .03, min(biseau, l / 2.1, p / 2.1, h / 2.1), seg)


def tour(profil, loc, m, rot=(0, 0, 0), n=40, ech=(1, 1)):
    """Pièce tournée : profil = [(rayon, hauteur), …]."""
    v = [(r * math.cos(2 * math.pi * k / n) * ech[0], r * math.sin(2 * math.pi * k / n) * ech[1], z) for r, z in profil for k in range(n)]
    f = [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(len(profil) - 1) for k in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(profil) - 1) * n, len(profil) * n))]
    o = objet("tour", v, f, m, loc, rot, True); o.data.set_sharp_from_angle(angle=math.radians(48)); return o


def cyl(r, h, loc, m, rot=(0, 0, 0), n=28): return tour([(r, 0), (r, h)], loc, m, rot, n)


def boule(r, loc, m, ech=(1, 1, 1), n=28):
    k = n // 2; pr = [(max(1e-4, r * math.sin(math.pi * j / k)), -r * math.cos(math.pi * j / k) * ech[2]) for j in range(k + 1)]
    return tour(pr, loc, m, n=n, ech=ech[:2])


def tube(pts, r, m, loc=(0, 0, 0), rot=(0, 0, 0), ferme=False, courbe=True):
    cu = bpy.data.curves.new("tube", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True; cu.resolution_u = 8
    if courbe:
        sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
        for b, p in zip(sp.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = "AUTO"
    else:
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for b, p in zip(sp.points, pts): b.co = (*p, 1)
    sp.use_cyclic_u = ferme; o = bpy.data.objects.new("tube", cu); S.collection.objects.link(o); cu.materials.append(m); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; return o


def anneau(R, r, loc, m, rot=(0, 0, 0)): return tube([(R * math.cos(a), R * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 13)[:-1]], r, m, loc, rot, True)


def coussin(l, p, h, loc, m, rot=(0, 0, 0), capiton=None):
    """Volume rembourré ; capiton = (nx, ny) creuse des boutons sur le dessus."""
    nx, ny = 40, 28; v, f = [], []; e = .32
    def g(u): return (1 - abs(u) ** 5) ** e
    for s in (1, -1):
        for j in range(ny + 1):
            for i in range(nx + 1):
                a, b = 2 * i / nx - 1, 2 * j / ny - 1; z = h / 2 + s * h / 2 * g(a) * g(b)
                if capiton and s == 1:
                    cu, cv = capiton; q = 1e9
                    for w in range(cv):
                        for t in range(cu + 1): bx = (2 * (t + (.5 if w % 2 else 0)) / cu - 1); by = 2 * (w + .5) / cv - 1; q = min(q, ((a - bx) * l / 2) ** 2 + ((b - by) * p / 2) ** 2)
                    z -= .035 * math.exp(-q / .0016)
                v.append((a * l / 2, b * p / 2, z))
    w = nx + 1; d = w * (ny + 1)
    for s in (0, 1):
        for j in range(ny):
            for i in range(nx): q = [s * d + j * w + i, s * d + j * w + i + 1, s * d + (j + 1) * w + i + 1, s * d + (j + 1) * w + i]; f.append(tuple(q if not s else q[::-1]))
    return objet("coussin", v, f, m, loc, rot, True)


def groupe(objs, loc=(0, 0, 0), rotz=0, ech=1):
    M = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rotz), 4, "Z") @ Matrix.Scale(ech, 4)
    bpy.context.view_layer.update()
    for o in objs: o.matrix_world = M @ o.matrix_world


class Lot:
    """with Lot((x, y, z), angle): … place d'un coup tout ce qui est créé dedans."""
    def __init__(s, loc=(0, 0, 0), rotz=0, ech=1): s.a = (loc, rotz, ech)
    def __enter__(s): s.avant = set(S.collection.objects)
    def __exit__(s, *e): groupe([o for o in S.collection.objects if o not in s.avant], *s.a)


def rideau(l, h, loc, m, plis=9, amp=.055, rot=(0, 0, 0), serre=None):
    """Tissu plissé ; serre = hauteur (0 à 1) où une embrasse le resserre."""
    n, k = plis * 10, 24; v = []
    for j in range(k + 1):
        t = j / k; w = 1
        if serre is not None: w = 1 - .55 * math.exp(-((t - serre) / .16) ** 2) - (.18 if t < serre else 0) * (1 - t / serre)
        for i in range(n + 1): u = i / n; v.append(((u - .5) * l * w - (1 - w) * l * .3, amp * math.sin(u * plis * 2 * math.pi + math.sin(t * 3) * .5) * (.6 + .4 * (1 - t)), t * h))
    o = objet("rideau", v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)], m, loc, rot, True)
    o.modifiers.new("e", "SOLIDIFY").thickness = .008; return o


# ---------------------------------------------------------------- lumières
def lampe(loc, w, coul="#ffb266", r=.05):
    l = bpy.data.lights.new("l", "POINT"); l.energy = w; l.color = srgb(coul)[:3]; l.shadow_soft_size = r; o = bpy.data.objects.new("l", l); o.location = loc; S.collection.objects.link(o); o.visible_camera = o.visible_glossy = False; return o


def panneau(loc, vers, w, coul, l, h):
    a = bpy.data.lights.new("a", "AREA"); a.shape = "RECTANGLE"; a.size, a.size_y, a.energy, a.color = l, h, w, srgb(coul)[:3]
    o = bpy.data.objects.new("a", a); o.location = loc; o.rotation_euler = (Vector(vers) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o); o.visible_camera = False; return o


def soleil(vers, w, coul="#fff0d0", ang=2):
    a = bpy.data.lights.new("s", "SUN"); a.energy, a.color, a.angle = w, srgb(coul)[:3], math.radians(ang); o = bpy.data.objects.new("s", a); o.rotation_euler = Vector(vers).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o)


def matiere_feu():
    """Flamme : jaune au pied, orangée à la pointe, bords transparents."""
    if "feu" in MATS: return MATS["feu"]
    m = bpy.data.materials.new("feu"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N["Principled BSDF"])
    tc, sp, rp, em, tr, mx, lw, cr, no, ma = (N.new("ShaderNode" + t) for t in ("TexCoord", "SeparateXYZ", "ValToRGB", "Emission", "BsdfTransparent", "MixShader", "LayerWeight", "ValToRGB", "TexNoise", "Math"))
    L.new(tc.outputs["Generated"], sp.inputs[0]); L.new(sp.outputs[2], rp.inputs[0]); e = rp.color_ramp.elements
    e[0].color, e[1].color = srgb("#ffca5a"), srgb("#e2330a"); x = e.new(.45); x.color = srgb("#ff8a1e")
    L.new(rp.outputs[0], em.inputs[0]); em.inputs[1].default_value = 2.6
    lw.inputs[0].default_value = .5; L.new(lw.outputs["Facing"], ma.inputs[0]); ma.operation = "MULTIPLY_ADD"; ma.inputs[1].default_value = 1; ma.inputs[2].default_value = 0
    c = cr.color_ramp.elements; c[0].position, c[1].position = .12, .78; c[0].color, c[1].color = (.12, .12, .12, 1), (1, 1, 1, 1); L.new(ma.outputs[0], cr.inputs[0])
    L.new(cr.outputs[0], mx.inputs[0]); L.new(em.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs[0]); N.remove(no); MATS["feu"] = m; return m


FLAMME = lambda: mat("flamme", "#ffb347", emit="#ff9a35", force=28)
def bougie(loc, h=.16, w=5, r=.013, lum=True):
    x, y, z = loc; cyl(r, h, loc, mat("cire", "#efe3c4", .5, sss=.2)); tour([(.001, 0), (.008, .012), (.006, .03), (.001, .05)], (x, y, z + h + .004), FLAMME(), n=12)
    if lum: lampe((x, y - .02, z + h + .05), w, "#ff9c45", .03)


# ---------------------------------------------------------------- pièce
def piece(mur, sol, plafond, plinthe=None, corniche=None, cote=None, fenetre=None, soubassement=None):
    """Murs, sol, plafond. fenetre = (y, l, z, h) : ouverture dans le mur de gauche. soubassement = (matière, hauteur, matière du liseré)."""
    P, D, H = PROF, DEMI, HAUT; px, pl, ph = PORTE["x"], PORTE["l"] / 2, PORTE["h"]
    boite(px - pl + D, .2, H, ((px - pl - D) / 2, .1, 0), mur, biseau=0); boite(D - px - pl, .2, H, ((px + pl + D) / 2, .1, 0), mur, biseau=0); boite(2 * pl, .2, H - ph, (px, .1, ph), mur, biseau=0)
    c = cote or mur; boite(.2, P, H, (D + .1, -P / 2, 0), c, biseau=0)
    if fenetre:
        y, l, z, h = fenetre; a, b = y - l / 2, y + l / 2
        boite(.25, -b + .2, H, (-D - .125, (b + .2) / 2, 0), c, biseau=0) if b < 0 else None
        boite(.25, a + P, H, (-D - .125, (a - P) / 2, 0), c, biseau=0); boite(.25, l, z, (-D - .125, y, 0), c, biseau=0); boite(.25, l, H - z - h, (-D - .125, y, z + h), c, biseau=0)
    else: boite(.2, P, H, (-D - .1, -P / 2, 0), c, biseau=0)
    boite(2 * D + .4, P + .4, .1, (0, -P / 2, -.1), sol, biseau=0); boite(2 * D + .4, P + .4, .1, (0, -P / 2, H), plafond, biseau=0)
    def bande(m, z, h, e, b=.006):
        boite(px - pl - .12 + D, e, h, ((px - pl - .12 - D) / 2, -e / 2, z), m, biseau=b); boite(D - px - pl - .12, e, h, ((px + pl + .12 + D) / 2, -e / 2, z), m, biseau=b)
        boite(e, P, h, (D - e / 2, -P / 2, z), m, biseau=b)
        if not fenetre or fenetre[2] >= z + h: boite(e, P, h, (-D + e / 2, -P / 2, z), m, biseau=b)
    if soubassement: ms, hs, ml = soubassement; bande(ms, 0, hs, .02, 0); bande(ml, hs, .05, .045)
    if plinthe: bande(plinthe, 0, .13, .032 if not soubassement else .04)
    if corniche:
        for k, (e, h) in enumerate(((.05, .15), (.1, .09), (.15, .04))): boite(2 * D, e, h, (0, -e / 2, H - h), corniche); boite(e, P, h, (D - e / 2, -P / 2, H - h), corniche); boite(e, P, h, (-D + e / 2, -P / 2, H - h), corniche)


def porte(leaf, cadre, laiton, style="panneaux"):
    """Porte fermée dans l'ouverture commune ; le battant est ensuite découpé dans l'image."""
    x, l, h = PORTE["x"], PORTE["l"], PORTE["h"]
    for s in (-1, 1): boite(.12, .1, h, (x + s * (l / 2 + .06), -.04, 0), cadre)
    boite(l + .26, .115, .12, (x, -.045, h), cadre); boite(l + .32, .14, .04, (x, -.05, h + .12), cadre)
    if style == "planches":
        n = 5
        for k in range(n): boite(l / n - .006, .05, h - .01, (x - l / 2 + (k + .5) * l / n, .03, .005), leaf, biseau=.008)
        fer = mat("fer", "#2b2826", .55, .9, relief=.3)
        for z in (.35, 1.65): boite(l * .82, .015, .06, (x - l * .07, -.004, z), fer); [boule(.013, (x - l * .42 + t * .19, -.012, z + .03), fer, n=10) for t in range(5)]
        anneau(.05, .009, (x + l * .36, -.03, 1.02), fer, (90, 0, 0))
    else:
        boite(l - .006, .04, h - .006, (x, .035, .003), leaf, biseau=0)
        L = dict(panneaux=[(.12, .62, 2), (.86, 1.12, 2)], vitre=[(.12, .72, 2), (.98, .98, 2)], plate=[])[style]
        for z, hh, n in L:
            for k in range(n):
                w = (l - .2 - .08 * (n - 1)) / n; cx = x - l / 2 + .1 + w / 2 + k * (w + .08); v = style == "vitre" and z > .9
                for dx, dz, a, b in ((-w / 2, 0, .035, hh), (w / 2, 0, .035, hh)): boite(a, .03, b, (cx + dx * .97, .008, z), leaf, biseau=.009)
                for dz in (0, hh - .035): boite(w, .03, .035, (cx, .008, z + dz), leaf, biseau=.009)
                if v: boite(w - .05, .01, hh - .05, (cx, .012, z + .025), mat("depoli", "#cfd8d2", .25, emit="#f3e3b8", force=.35), biseau=0)
                else: boite(w - .13, .02, hh - .13, (cx, .014, z + .065), leaf, biseau=.016)
        if style == "plate": anneau(.17, .02, (x, .012, 1.5), leaf, (90, 0, 0)); tour([(.16, 0), (.16, .01)], (x, .012, 1.5), mat("hublot", "#e9d6a0", .3, emit="#ffd890", force=.6), (90, 0, 0))
        boite(.05, .012, .2, (x + l * .41, .01, .95), laiton); tour([(.012, 0), (.012, .04), (.03, .05), (.032, .07), (.018, .085)], (x + l * .41, .005, 1.05), laiton, (90, 0, 0))


TABLEAU = {}
def tableau(image, l, h, z, cadre, large=.09, x=.2, y=0, ext=""):
    """Cadre au mur. image None : cadre vide, la photo de famille est posée par le site (jamais dans l'image publiée)."""
    e = [(0, .02), (.35, .06), (.7, .04), (1, .015)]
    for k in range(len(e) - 1):
        a, b = e[k][0] * large, e[k + 1][0] * large; d = max(e[k][1], e[k + 1][1]); L, H = l + 2 * (large - a), h + 2 * (large - a); w = b - a + .002
        for s in (-1, 1): boite(w, d, H - 2 * w, (x + s * (L / 2 - w / 2), y - d / 2, z - H / 2 + w), cadre, biseau=.003); boite(L, d, w, (x, y - d / 2, z + s * (H / 2 - w / 2) - w / 2), cadre, biseau=.005)
    if image:
        m = bpy.data.materials.new("toile"); m.use_nodes = True; N, Lk = m.node_tree.nodes, m.node_tree.links; t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(image)
        b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = .55; Lk.new(t.outputs["Color"], b.inputs["Base Color"]); Lk.new(t.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = .25
    else: m = mat("vide", "#cfc8b8", .8)
    o = objet("toile", [(-l / 2, 0, -h / 2), (l / 2, 0, -h / 2), (l / 2, 0, h / 2), (-l / 2, 0, h / 2)], [(0, 1, 2, 3)], m, (x, y - .014, z)); uv = o.data.uv_layers.new(); [setattr(uv.data[i], "uv", c) for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
    if not ext: TABLEAU.update(x=x, z=z, l=l, h=h, y=y - .014, vide=image is None)


def croisee(f, cadre, ciel, w, nx=2, nz=3, soleil_=0):
    """Fenêtre du mur de gauche : petit bois, ciel lumineux, lumière du jour."""
    y, l, z, h = f; X = -DEMI
    for k in range(nx + 1): boite(.05, .05, h, (X - .12, y - l / 2 + k * l / nx, z), cadre)
    for k in range(nz + 1): boite(.05, l, .05, (X - .12, y, z + k * h / nz - .025), cadre)
    for s in (-1, 1): boite(.05, .1, h + .2, (X + .02, y + s * (l / 2 + .05), z - .1), cadre)
    for zz in (z - .1, z + h): boite(.06, l + .2, .1, (X + .02, y, zz), cadre)
    boite(.02, l + 1.5, h + 1.5, (X - .9, y, z - .7), mat("ciel", ciel, emit=ciel, force=2.2), biseau=0)
    panneau((X - .3, y, z + h / 2), (0, y - .6, .6), w, ciel, h, l)
    if soleil_: soleil((1, .18, -.62), soleil_)


def eclat(f, force):
    """Halo doux autour des flammes et des lampes, comme dans l'œil."""
    from PIL import Image, ImageFilter, ImageChops
    im = Image.open(f).convert("RGB"); l, h = im.size; q = im.resize((l // 4, h // 4), Image.BILINEAR)
    lum = q.convert("L").point(lambda v: max(0, v - 190) * 255 // 65); q = ImageChops.multiply(q, lum.convert("RGB")); out = im
    for r, k in ((.004, .5), (.014, .45), (.04, .4)): b = q.filter(ImageFilter.GaussianBlur(r * l)).point(lambda v, k=k: min(255, int(v * k * force * 4))); out = ImageChops.screen(out, b.resize((l, h), Image.BICUBIC))
    out.save(f)


def rendre(sortie, largeur=900, ech=24, expo=0, ambiance=("#8090a8", .12), jour=("#ffe9cf", 60), halo=.35):
    if jour[1]: panneau((.4, -5.6, 2.6), (.3, 0, .9), jour[1], jour[0], 5, 1.2)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); S.collection.objects.link(o); S.camera = o; d = 6.2
    o.location = (0, -d, 1.45); o.rotation_euler = (math.pi / 2, 0, 0); c.sensor_width = 36; c.lens = 36 * d / VUE_L; c.shift_y = -.55 / VUE_L; c.clip_start = .05
    w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = srgb(ambiance[0]); w.node_tree.nodes["Background"].inputs[1].default_value = ambiance[1]
    S.render.engine = "CYCLES"; y = S.cycles; y.device = "CPU"; y.samples = ech; y.use_denoising = True; y.denoiser = "OPENIMAGEDENOISE"; y.max_bounces = 7; y.sample_clamp_indirect = 4; y.use_adaptive_sampling = True; y.adaptive_threshold = .03
    y.caustics_reflective = y.caustics_refractive = False
    S.render.resolution_x, S.render.resolution_y = largeur, round(largeur / ASPECT); S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = expo
    S.render.image_settings.file_format = "PNG"; S.render.filepath = sortie; bpy.ops.render.render(write_still=True)
    eclat(sortie, halo)
    def proj(x, y, z): k = d / (d + y); return ((x * k + VUE_L / 2) / VUE_L, 1 - ((z - 1.45) * k + .55 + VUE_L / ASPECT / 2) * ASPECT / VUE_L)
    def rect(x, z0, l, h, y): a, b = proj(x - l / 2, y, z0 + h), proj(x + l / 2, y, z0); return [round(v, 5) for v in (a[0], a[1], b[0] - a[0], b[1] - a[1])]
    t = TABLEAU
    return {"porte": rect(PORTE["x"], 0, PORTE["l"], PORTE["h"], .0), "cadre": rect(t["x"], t["z"] - t["h"] / 2, t["l"], t["h"], t["y"]) if t.get("vide") else None}
