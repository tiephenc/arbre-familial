# Construit le site familial à partir de famille.ged et du dossier preuves/.
#
#   Site chiffré (à publier) :  python build_site.py ../famille.ged ../preuves ../index.html
#       le mot de passe est lu dans la variable d'environnement SITE_PASSWORD
#   Publication (demande le mot de passe) : python build_site.py ../famille.ged ../preuves ../index.html --demander
#   Aperçu en clair (jamais publié) :  python build_site.py ../famille.ged ../preuves ../apercu.html --apercu
#
# Tout le contenu (données, photos, actes, recherches) est chiffré en AES-256-GCM avec une clé
# dérivée du mot de passe (PBKDF2-SHA256, 600 000 itérations). Sans le mot de passe,
# le fichier publié ne contient que du texte chiffré illisible.
import sys, os, re, json, base64, io, unicodedata, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gedcom as G
from faits import faits
from lieux import commune, locate
from PIL import Image, ImageOps

ITER = 600_000
SITE_DIR = "nouveau" if "--nouveau" in sys.argv else "site"
try:  # transcriptions des actes (fichier de la recherche, en clair : jamais publié tel quel)
    from sources_docs import DOCS, BY_FILE as DOCS_BY_FILE
except ImportError:
    DOCS, DOCS_BY_FILE = [], {}


def prepare(path, kind):
    """Image affichée en grand : photos débruitées et éclaircies (photo_enh, si OpenCV est installé),
    documents contrastés et accentués. Aucune IA générative : rien n'est inventé, l'original fait foi."""
    if kind == "photo":
        try:
            from photo_enh import enhance_photo
            return enhance_photo(path, 1920)
        except Exception:
            im = ImageOps.exif_transpose(Image.open(path)).convert("RGB"); im.thumbnail((1920, 1920)); return im
    from PIL import ImageFilter
    im = ImageOps.autocontrast(ImageOps.exif_transpose(Image.open(path)).convert("RGB"), cutoff=1)
    w, h = im.size; k = 1920 / max(w, h)
    if k < 1: k = min(1, DOC_MAX / max(w, h))  # une page d'archives garde sa définition d'origine, jusqu'à DOC_MAX
    im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
    if k > 1.05:
        im = im.filter(ImageFilter.UnsharpMask(radius=max(1, k / 2), percent=110, threshold=3))
    return im


DOC_MAX = 2560  # plus grand côté d'un document publié, en pixels


def encode(im, size, q):
    im = im.copy(); im.thumbnail((size, size))
    b = io.BytesIO(); im.save(b, "WEBP", quality=q, method=6)
    return b.getvalue()


def type_acte(cap):
    """Sorte de document d'après sa légende, pour les filtres du site."""
    t = unicodedata.normalize("NFD", cap.lower()); t = "".join(c for c in t if not unicodedata.combining(c))
    for k, r in (("mariage", r"mariage|fiancailles|noce|\bbans\b|contrat"), ("naissance", r"naissance|baptem|\bne[es]? "), ("deces", r"deces|sepulture|inhum|\bmort"),
                 ("recensement", r"recensement|denombrement"), ("militaire", r"matricule|militaire|soldat|conscri|regiment")):
        if re.search(r, t): return k
    return "autre"


class Paquets:
    """Aperçu : les images en grand sont rangées à côté de la page, par paquets lus seulement au besoin
    (un fichier .js se charge même quand la page est ouverte par un double-clic)."""
    def __init__(self, dossier, taille=6_000_000):
        self.d, self.max, self.lot, self.n, self.poids = dossier, taille, [], 0, 0
        os.makedirs(dossier, exist_ok=True)
        for f in os.listdir(dossier):
            if re.fullmatch(r"p\d+\.js", f): os.remove(os.path.join(dossier, f))

    def __call__(self, raw):
        if self.poids > self.max: self.fin()
        self.lot.append(base64.b64encode(raw).decode()); self.poids += len(self.lot[-1])
        return f"p:{self.n}:{len(self.lot) - 1}"

    def fin(self):
        if self.lot:
            open(os.path.join(self.d, f"p{self.n}.js"), "w", encoding="ascii").write(f"window.__PAQUET({self.n},{json.dumps(self.lot)});")
            self.n += 1; self.lot = []; self.poids = 0


def image_pretes(args):
    """Image et vignette encodées (une par processus). Résultat gardé dans outils/.cache_images si le fichier n'a pas changé."""
    import hashlib
    path, kind = args
    st = os.stat(path); d = os.path.join(os.environ.get("ARBRE_CACHE") or os.path.join(HERE, ".cache_images")); os.makedirs(d, exist_ok=True)
    c = os.path.join(d, hashlib.sha256(f"v3|{os.path.basename(path)}|{st.st_size}|{kind}".encode()).hexdigest()[:24])
    if not (os.path.exists(c + ".g") and os.path.exists(c + ".p")):
        im = prepare(path, kind)
        gros, petit = (encode(im, 1920, 86), encode(im, 900, 72)) if kind == "photo" else (encode(im, DOC_MAX, 74), encode(im, 680, 66))
        open(c + ".g", "wb").write(gros); open(c + ".p", "wb").write(petit)
    return open(c + ".g", "rb").read(), open(c + ".p", "rb").read()


def data_uri(raw):
    return "data:image/webp;base64," + base64.b64encode(raw).decode()


def font_face(fam, style, weight, fn):
    b = base64.b64encode(open(os.path.join(HERE, "vendor", "fonts", fn), "rb").read()).decode()
    return (f"@font-face{{font-family:'{fam}';font-style:{style};font-weight:{weight};font-display:swap;"
            f"src:url(data:font/woff2;base64,{b}) format('woff2');}}")


def three_as_object():
    """three.module.min.js -> « const THREE = (...)(); » utilisable dans un script classique."""
    src = open(os.path.join(HERE, "vendor", "three.module.min.js"), encoding="utf-8").read()
    i = src.rindex("export{")
    body, exp = src[:i], src[i + len("export{"):src.rindex("}")]
    pairs = []
    for item in exp.split(","):
        item = item.strip()
        local, name = item.split(" as ") if " as " in item else (item, item)
        pairs.append(f"{name.strip()}:{local.strip()}")
    return "const THREE=(function(){\"use strict\";\n" + body + "\nreturn{" + ",".join(pairs) + "};})();"


def sans_cotes(t):
    """Retire les numéros de source internes (S104) et les pastilles de fiabilité."""
    t = re.sub(r"\s*\((?:S\d+(?:, | et )?)+\)", "", t)
    t = re.sub(r",? S\d+(?=\))", "", t)
    return re.sub(r"\s{2,}", " ", re.sub(r"[✅🟡🔴]\s*", "", t)).strip()


def illustrations(store=None):
    """Tableaux et gravures d'époque (libres de droits), décrits dans site/illustrations/index.json."""
    d = os.path.join(HERE, SITE_DIR, "illustrations")
    idx = os.path.join(d, "index.json")
    if not os.path.exists(idx):
        return {}
    out = json.load(open(idx, encoding="utf-8"))
    for v in out.values():
        raw = open(os.path.join(d, v.pop("f")), "rb").read()
        v["w"], v["h"] = Image.open(io.BytesIO(raw)).size
        v["src"] = store(raw) if store and not isinstance(store, Paquets) else data_uri(raw)
    return out


def pieces(store=None):
    """Les pièces d'époque (images de synthèse faites par outils/pieces, sans rien de la famille)."""
    d = os.path.join(HERE, SITE_DIR, "pieces"); idx = os.path.join(d, "index.json")
    if not os.path.exists(idx):
        return {}
    out = json.load(open(idx, encoding="utf-8"))
    for k, v in out.items():
        raw = open(os.path.join(d, k + ".webp"), "rb").read()
        v["src"] = store(raw) if store and not isinstance(store, Paquets) else data_uri(raw)
    return out


def musiques(store=None):
    """Une musique libre de droits par époque : nouveau/musiques/index.json donne le titre, les auteurs, la licence et la source."""
    d = os.path.join(HERE, SITE_DIR, "musiques"); idx = os.path.join(d, "index.json")
    if not os.path.exists(idx):
        return {}
    out = json.load(open(idx, encoding="utf-8"))
    for v in out.values():
        if "f" not in v:  # lue directement chez Wikimedia Commons quand on appuie sur le bouton
            continue
        raw = open(os.path.join(d, v.pop("f")), "rb").read()
        v["src"] = store(raw) if store else "data:audio/mpeg;base64," + base64.b64encode(raw).decode()
    return out


def build_data(ged_path, preuves, store=None):
    """store(raw) -> chemin du fichier chiffré ; sans store (aperçu), les images restent dans la page."""
    root = G.load(ged_path)
    st = G.settings(root)
    people, fams, sources, media = {}, {}, {}, []
    obje = {o.xref: G.obje_view(o) for o in G.records(root, "OBJE")}
    used, ctx_index = {}, {}
    for indi in G.records(root, "INDI"):
        v = G.person_view(indi)
        def ev(e):
            return {"date": G.fr_date(e["date"]), "place": e["place"].replace(", France", ""), "y": G.year_of(e["date"]), "ll": locate(e["place"]), "c": (commune(e["place"]) or [0, 0, ""])[2]} if e else None
        d = {"id": v["id"], "first": v["first"], "last": v["last"], "sex": v["sex"],
             "conf": G.conf_text(v["conf"]), "pct": G.pct_of(v["conf"]),
             "famc": v["famc"], "fams": v["fams"], "occu": v["occu"],
             "birth": ev(v["birt"]), "death": ev(v["deat"]),
             "metier": v["metier"], "epoque": v["epoque"], "classe": v["classe"],
             "notes": [], "anec": [], "job": [], "fame": [], "ctx": [],
             "src": sorted(set(v["src"]), key=lambda s: int(s[1:]) if s[1:].isdigit() else 0),
             "photo": None}
        for t in v["notes"]:
            k, t = G.split_note(t)
            if k == "ctx":  # texte commun à beaucoup de fiches : gardé une seule fois
                t = sans_cotes(t)
                if t not in ctx_index:
                    ctx_index[t] = len(ctx_index)
                d["ctx"].append(ctx_index[t])
            elif k == "note":
                n = faits(t)
                if n: d["notes"].append(n)
            else:
                d[k].append(sans_cotes(t))
        for o in v["obje"]:
            used.setdefault(o["id"], []).append(v["id"])
            if o["prim"] and o["id"] in obje and not d["photo"]:
                crop = [float(x) for x in (o["crop"] or "").split()] or None
                d["photo"] = {"m": o["id"], "crop": crop}
        people[v["id"]] = d
    for f in G.records(root, "FAM"):
        v = G.fam_view(f)
        if v["marr"]:
            v["marr"] = {"date": G.fr_date(v["marr"]["date"]), "place": v["marr"]["place"].replace(", France", ""), "src": v["marr"]["src"], "ll": locate(v["marr"]["place"]), "c": (commune(v["marr"]["place"]) or [0, 0, ""])[2], "y": G.year_of(v["marr"]["date"])}
        fams[v["id"]] = v
    for s in G.records(root, "SOUR"):
        v = G.source_view(s)
        sources[v["id"]] = {"title": v["title"], "url": v["url"], "note": faits(v["note"])}
    hero, attente = None, 0
    publie = store is not None and not isinstance(store, Paquets)
    todo = []
    for mid, o in obje.items():
        p = os.path.join(preuves, o["file"])
        if not os.path.exists(p):
            print(f"  ! image introuvable, ignorée : {o['file']}"); continue
        if o["attente"] and publie:  # autorisation de diffusion pas encore reçue
            attente += 1; continue
        todo.append((mid, o, p, "photo" if o["kind"] in ("photo", "carte") else "document"))
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor() as ex:
        images = list(ex.map(image_pretes, [(p, k) for _, _, p, k in todo], chunksize=4))
    for (mid, o, p, kind), (full, th) in zip(todo, images):
        w, h = Image.open(io.BytesIO(full)).size
        m = re.search(r"\b(1[5-9]\d\d|20\d\d)\b", o["cap"]) or re.match(r"(\d{4})", os.path.basename(o["file"]))
        doc = DOCS_BY_FILE.get(o["file"])
        media.append({"id": mid, "src": store(full) if store else data_uri(full), "th": store(th) if publie and o["kind"] != "photo" else data_uri(th), "w": w, "h": h,
                      "kind": o["kind"] if o["kind"] in ("photo", "carte") else "document", "type": type_acte(o["cap"]),
                      "cap": o["cap"], "who": [x for x in used.get(mid, []) if x in people], "ll": locate(o["lieu"]) if o["lieu"] else None,
                      "year": int(m.group(1)) if m else None, "doc": doc["id"] if doc else None})
        if o["accueil"] and not hero:
            hero = mid
    if attente:
        print(f"  {attente} images en attente d'autorisation : gardées hors du site publié.")
    if not hero:
        hero = next((m["id"] for m in media if m["kind"] == "photo"), None)
    pistes_path = os.path.join(os.path.dirname(os.path.abspath(ged_path)), "pistes.md")
    pistes = open(pistes_path, encoding="utf-8").read() if os.path.exists(pistes_path) else ""
    root_id = st["root"] if st["root"] in people else next(iter(people), None)
    used_docs = {m["doc"] for m in media if m["doc"]}
    docs = {d["id"]: {"t": d["titre"], "ref": d["ref"], "lien": d["lien"], "nature": d.get("nature", ""), "tr": d["tr"]}
            for d in DOCS if d["id"] in used_docs}
    return {"root": root_id, "title": st["title"] or "Notre famille", "email": st["email"], "blasons": st.get("blasons") or "", "people": people, "fams": fams,
            "sources": sources, "media": media, "hero": hero, "pistes": pistes, "docs": docs, "ctx": list(ctx_index), "illus": illustrations(store), "pieces": pieces(store), "musiques": musiques(store),
            "built": datetime.date.today().strftime("%d/%m/%Y")}


def build_app(data):
    site = os.path.join(HERE, SITE_DIR)
    app = open(os.path.join(site, "app.html"), encoding="utf-8").read()
    css = open(os.path.join(site, "style.css"), encoding="utf-8").read()
    fonts = "".join([font_face("Instrument Serif", "normal", 400, "instrument-serif.woff2"),
                     font_face("Instrument Serif", "italic", 400, "instrument-serif-italic.woff2"),
                     font_face("Inter", "normal", "400 600", "inter.woff2")])
    if SITE_DIR == "nouveau":
        fonts = "".join([font_face("Atkinson", "normal", "200 800", "atkinson-next.woff2"), font_face("Young Serif", "normal", 400, "young-serif.woff2")])
    js_dir = os.path.join(site, "js")
    js_parts = [open(os.path.join(js_dir, f), encoding="utf-8").read() for f in sorted(os.listdir(js_dir)) if f.endswith(".js")]
    data_json = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    # Un seul bloc (() => { ... })() : la page du mot de passe a déjà déclaré des constantes
    # globales ; tout garder dans cette fonction évite les conflits de noms.
    js = "(() => {\n\"use strict\";\n" + ("" if SITE_DIR == "nouveau" else three_as_object()) + "\nconst D = " + data_json + ";\n" + "\n".join(js_parts) + "\n})();"
    js = js.replace("</script", "<\\/script")
    # str.replace n'interprète rien dans le texte inséré
    # Typographie française : espace insécable à l'intérieur des guillemets
    js = js.replace("« ", "«\u00a0").replace(" »", "\u00a0»")
    app = app.replace("« ", "«\u00a0").replace(" »", "\u00a0»")
    return app.replace("/*__FONTS__*/", fonts).replace("/*__CSS__*/", css).replace("/*__JS__*/", js)


def derive_key(password):
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    from cryptography.hazmat.primitives import hashes
    pw = unicodedata.normalize("NFC", password.strip()).lower().encode("utf-8")
    # Sel conservé d'une publication à l'autre : « rester connecté » survit aux mises à jour.
    # (Le sel n'est pas secret ; seul le vecteur d'initialisation doit changer, il est tiré au hasard.)
    sel_path = os.path.join(HERE, ".sel")
    if os.path.exists(sel_path):
        salt = base64.b64decode(open(sel_path).read().strip())
    else:
        salt = os.urandom(16)
        open(sel_path, "w").write(base64.b64encode(salt).decode())
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(pw), salt


def enveloppe():
    """Publier sans connaître le mot de passe : le site est chiffré avec une clé tirée au hasard, et cette clé est elle-même
    chiffrée par le mot de passe de la famille (page outils/choisir-mot-de-passe.html, sur l'ordinateur de Tiéphen).
    SITE_CLE : fichier local, jamais publié, {"cle": base64, "code": "s.i.w.n"}."""
    e = json.load(open(os.environ["SITE_CLE"], encoding="utf-8"))
    s, i, w, n = e["code"].strip().split(".")
    if len(base64.b64decode(s)) != 16 or len(base64.b64decode(i)) != 12 or len(base64.b64decode(w)) != 48:
        sys.exit("Code de publication incomplet : rien n'a été publié.")
    return base64.b64decode(e["cle"]), base64.b64decode(s), {"i": i, "c": w, "n": int(n)}


def encrypt(html, key, salt, env=None):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    iv = os.urandom(12)
    ct = AESGCM(key).encrypt(iv, html.encode("utf-8"), None)
    payload = {"s": base64.b64encode(salt).decode(), "i": base64.b64encode(iv).decode(), "n": ITER,
               "c": base64.b64encode(ct).decode()}
    if env:
        payload.update(n=env["n"], w={"i": env["i"], "c": env["c"]})
    f = os.path.join(HERE, SITE_DIR, "lock.html")
    if os.path.exists(f):  # page du mot de passe du nouveau site : mêmes polices, une pièce vide en fond (aucune donnée de la famille)
        fond = base64.b64encode(open(os.path.join(HERE, SITE_DIR, "pieces", "entree.webp"), "rb").read()).decode()
        lock = (open(f, encoding="utf-8").read().replace("/*__FONTS__*/", font_face("Atkinson", "normal", "200 800", "atkinson-next.woff2") + font_face("Young Serif", "normal", 400, "young-serif.woff2"))
                .replace("/*__FOND__*/", "data:image/webp;base64," + fond))
    else:
        lock = open(os.path.join(HERE, "site_lock.html"), encoding="utf-8").read()
    return lock.replace("/*__PAYLOAD__*/null", json.dumps(payload))


def media_store(out_dir, key):
    """Chaque image est chiffrée dans son propre fichier m/<nom>.bin (vecteur d'init. + texte chiffré),
    chargée seulement quand on la regarde. Le nom dépend de la clé et du contenu : une image inchangée
    garde son fichier d'une publication à l'autre (rien à renvoyer sur GitHub)."""
    import hashlib
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    d = os.path.join(out_dir, "m"); os.makedirs(d, exist_ok=True)
    used = set()
    def store(raw):
        name = hashlib.sha256(key + raw).hexdigest()[:24] + ".bin"
        used.add(name)
        path = os.path.join(d, name)
        if not os.path.exists(path):
            iv = os.urandom(12)
            open(path, "wb").write(iv + AESGCM(key).encrypt(iv, raw, None))
        return "m/" + name
    def clean():
        for f in os.listdir(d):
            if f.endswith(".bin") and f not in used:
                os.remove(os.path.join(d, f))
    return store, clean


def bump_sw(out_dir):
    sw = os.path.join(out_dir, "sw.js")
    if os.path.exists(sw):
        t = open(sw, encoding="utf-8").read()
        v = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        t = re.sub(r"const VERSION = '[^']*';", f"const VERSION = '{v}';", t)
        open(sw, "w", encoding="utf-8", newline="\n").write(t)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 3:
        sys.exit("Usage : python build_site.py famille.ged preuves sortie.html [--apercu]")
    ged, preuves, out = args
    apercu = "--apercu" in sys.argv
    out_dir = os.path.dirname(os.path.abspath(out))
    os.makedirs(out_dir, exist_ok=True)
    if apercu:
        paquets = Paquets(os.path.splitext(out)[0] + "-images")
        data = build_data(ged, preuves, paquets); paquets.fin()
        data["paquets"] = os.path.basename(paquets.d)
        open(out, "w", encoding="utf-8", newline="\n").write(build_app(data))
        print(f"APERÇU EN CLAIR (ne pas publier) : {len(data['people'])} personnes, {len(data['media'])} images -> {out}")
        return
    env = None
    if os.environ.get("SITE_CLE"):
        key, salt, env = enveloppe()
    else:
        password = os.environ.get("SITE_PASSWORD", "")
        if not password.strip() and "--demander" in sys.argv:
            import getpass
            password = getpass.getpass("Mot de passe de la famille (rien ne s'affiche, c'est normal) : ")
            if password != getpass.getpass("Retape-le pour vérifier : "):
                sys.exit("Les deux mots de passe sont différents : rien n'a été publié.")
        if len(password.strip()) < 6:
            sys.exit("Mot de passe absent ou trop court (6 caractères au moins) : rien n'a été publié.")
        key, salt = derive_key(password)
    store, clean = media_store(out_dir, key)
    data = build_data(ged, preuves, store)
    open(out, "w", encoding="utf-8", newline="\n").write(encrypt(build_app(data), key, salt, env))
    clean()
    bump_sw(out_dir)
    print(f"{len(data['people'])} personnes, {len(data['media'])} images (chiffrées dans m/), page {os.path.getsize(out) // 1024} Ko -> {out}")


if __name__ == "__main__":
    main()
