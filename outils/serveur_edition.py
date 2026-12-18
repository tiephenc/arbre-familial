# Éditeur local de l'arbre : python serveur_edition.py  (ou double-clic sur editer.bat)
# Écoute seulement sur cet ordinateur (127.0.0.1). Chaque enregistrement garde d'abord
# une copie de famille.ged dans sauvegardes/.
import sys, os, json, re, io, base64, threading, subprocess, webbrowser, datetime
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get("ARBRE_DOSSIER") or os.path.dirname(HERE)  # ARBRE_DOSSIER : pour tester sur une copie
sys.path.insert(0, HERE)
import gedcom as G

GED = os.path.join(ROOT, "famille.ged")
PREUVES = os.path.join(ROOT, "preuves")
BACKUP = os.path.join(ROOT, "sauvegardes")
APERCU = os.path.join(ROOT, "apercu.html")
PORT = int(os.environ.get("ARBRE_PORT", "8766"))
LOCK = threading.Lock()
MAX_BODY = 60 * 1024 * 1024


class Refus(Exception):
    pass


# ---------------- Lecture pour l'éditeur ----------------
def snapshot():
    root = G.load(GED)
    people = [G.person_view(n) for n in G.records(root, "INDI")]
    for p in people:
        for k in ("birt", "deat"):
            if p[k]:
                p[k]["fr"] = G.fr_date(p[k]["date"])
        p["pct"] = G.pct_of(p["conf"])
    fams = [G.fam_view(n) for n in G.records(root, "FAM")]
    for f in fams:
        if f["marr"]:
            f["marr"]["fr"] = G.fr_date(f["marr"]["date"])
    return {"people": people, "fams": fams,
            "sources": [G.source_view(n) for n in G.records(root, "SOUR")],
            "media": [G.obje_view(n) for n in G.records(root, "OBJE")],
            "settings": G.settings(root)}


# ---------------- Aides d'écriture ----------------
def need(root, xref, tag):
    n = G.by_id(root, xref)
    if not n or n.tag != tag:
        raise Refus(f"Introuvable : {xref}")
    return n


def set_child(node, tag, val):
    """Crée, met à jour ou retire le sous-élément tag."""
    k = node.first(tag)
    if val:
        if k:
            k.val = val
        else:
            node.kids.append(G.Node(tag, val))
    elif k:
        node.kids.remove(k)


def set_event(node, tag, date_fr, place):
    date = G.ged_date(date_fr)
    ev = node.first(tag)
    if not date and not (place or "").strip():
        if ev and not [k for k in ev.kids if k.tag not in ("DATE", "PLAC")]:
            node.kids.remove(ev)
        elif ev:
            set_child(ev, "DATE", ""); set_child(ev, "PLAC", "")
        return
    if not ev:
        ev = G.Node(tag)
        node.kids.append(ev)
    set_child(ev, "DATE", date)
    set_child(ev, "PLAC", (place or "").strip())


ORDER = ["NAME", "SEX", "BIRT", "DEAT", "OCCU", "FAMC", "FAMS", "NOTE", "SOUR", "OBJE"]


def reorder(indi):
    known = [k for t in ORDER for k in indi.kids if k.tag == t]
    other = [k for k in indi.kids if k.tag not in ORDER]
    # la note de fiabilité en premier parmi les notes
    notes = [k for k in known if k.tag == "NOTE"]
    fiab = [k for k in notes if k.val.startswith("Fiabilité : ")]
    known = [k for k in known if k.tag != "NOTE"]
    i = next((j for j, k in enumerate(known) if k.tag in ("SOUR", "OBJE")), len(known))
    indi.kids = known[:i] + fiab + [k for k in notes if k not in fiab] + known[i:] + other


def save_person(root, d):
    first = (d.get("first") or "").strip()
    last = (d.get("last") or "").strip().upper()
    if not first and not last:
        raise Refus("Il faut au moins un prénom ou un nom.")
    pid = d.get("id")
    if pid:
        indi = need(root, pid, "INDI")
    else:
        pid = G.new_id(root, "I", 1001)
        indi = G.Node("INDI", xref=pid)
        G.insert_record(root, indi)
    set_child(indi, "NAME", f"{first} /{last}/")
    set_child(indi, "SEX", d.get("sex") if d.get("sex") in ("M", "F") else "U")
    set_event(indi, "BIRT", (d.get("birth") or {}).get("date"), (d.get("birth") or {}).get("place"))
    set_event(indi, "DEAT", (d.get("death") or {}).get("date"), (d.get("death") or {}).get("place"))
    set_child(indi, "OCCU", (d.get("occu") or "").strip())
    indi.kids = [k for k in indi.kids if k.tag != "NOTE"]
    conf = (d.get("conf") or "").strip()
    if conf:
        indi.kids.append(G.Node("NOTE", "Fiabilité : " + conf))
    for t in d.get("notes") or []:
        t = t.strip()
        if t:
            n = G.Node("NOTE"); n.set_text(t); indi.kids.append(n)
    srcs = [s for s in (d.get("src") or []) if G.by_id(root, s)]
    indi.kids = [k for k in indi.kids if k.tag != "SOUR"] + [G.Node("SOUR", f"@{s}@") for s in dict.fromkeys(srcs)]
    reorder(indi)
    return pid


def unlink_fam_member(root, fam, pid):
    fam.kids = [k for k in fam.kids if not (k.tag in ("HUSB", "WIFE", "CHIL") and G.ref(k.val) == pid)]


def cleanup_fams(root):
    """Supprime les familles vides (moins de deux membres) et les liens qui pointaient vers elles."""
    gone = set()
    for f in list(G.records(root, "FAM")):
        mem = [k for k in f.kids if k.tag in ("HUSB", "WIFE", "CHIL")]
        kids = [k for k in mem if k.tag == "CHIL"]
        if len(mem) < 2 or (not kids and len(mem) < 2):
            gone.add(f.xref); root.kids.remove(f)
    if gone:
        for i in G.records(root, "INDI"):
            i.kids = [k for k in i.kids if not (k.tag in ("FAMC", "FAMS") and G.ref(k.val) in gone)]


def find_fam(root, h, w):
    for f in G.records(root, "FAM"):
        if (G.ref(f.get("HUSB")) or None) == (h or None) and (G.ref(f.get("WIFE")) or None) == (w or None):
            return f
    return None


def new_fam(root, h, w):
    f = G.Node("FAM", xref=G.new_id(root, "F", 1001))
    if h:
        f.kids.append(G.Node("HUSB", f"@{h}@")); add_link(need(root, h, "INDI"), "FAMS", f.xref)
    if w:
        f.kids.append(G.Node("WIFE", f"@{w}@")); add_link(need(root, w, "INDI"), "FAMS", f.xref)
    G.insert_record(root, f)
    return f


def add_link(indi, tag, fid):
    if not any(k.tag == tag and G.ref(k.val) == fid for k in indi.kids):
        indi.kids.append(G.Node(tag, f"@{fid}@")); reorder(indi)


def set_parents(root, pid, fa, mo):
    child = need(root, pid, "INDI")
    if fa: need(root, fa, "INDI")
    if mo: need(root, mo, "INDI")
    if pid in (fa, mo):
        raise Refus("Une personne ne peut pas être son propre parent.")
    for k in [k for k in child.kids if k.tag == "FAMC"]:
        f = G.by_id(root, G.ref(k.val))
        if f: f.kids = [c for c in f.kids if not (c.tag == "CHIL" and G.ref(c.val) == pid)]
        child.kids.remove(k)
    if fa or mo:
        f = find_fam(root, fa, mo) or new_fam(root, fa, mo)
        f.kids.append(G.Node("CHIL", f"@{pid}@"))
        add_link(child, "FAMC", f.xref)
    cleanup_fams(root)


def set_union(root, a, b, marr):
    A, B = need(root, a, "INDI"), need(root, b, "INDI")
    if a == b:
        raise Refus("Choisis deux personnes différentes.")
    h, w = (a, b) if A.get("SEX") != "F" else (b, a)
    if B.get("SEX") == "M" and A.get("SEX") != "M":
        h, w = b, a
    f = find_fam(root, h, w) or find_fam(root, w, h) or new_fam(root, h, w)
    set_event(f, "MARR", (marr or {}).get("date"), (marr or {}).get("place"))
    # MARR avant les enfants
    f.kids = [k for k in f.kids if k.tag in ("HUSB", "WIFE")] + [k for k in f.kids if k.tag == "CHIL"] + [k for k in f.kids if k.tag not in ("HUSB", "WIFE", "CHIL")]
    return f.xref


def remove_union(root, fid):
    f = need(root, fid, "FAM")
    if f.all("CHIL"):
        raise Refus("Ce couple a des enfants : retire d'abord les enfants (ou change leurs parents).")
    root.kids.remove(f)
    for i in G.records(root, "INDI"):
        i.kids = [k for k in i.kids if not (k.tag == "FAMS" and G.ref(k.val) == fid)]


def delete_person(root, pid):
    indi = need(root, pid, "INDI")
    root.kids.remove(indi)
    for f in G.records(root, "FAM"):
        unlink_fam_member(root, f, pid)
    cleanup_fams(root)


def save_source(root, d):
    title = (d.get("title") or "").strip()
    if not title:
        raise Refus("Une source a besoin d'un titre.")
    sid = d.get("id")
    if sid:
        s = need(root, sid, "SOUR")
    else:
        sid = G.new_id(root, "S", 1001); s = G.Node("SOUR", xref=sid); G.insert_record(root, s)
    set_child(s, "TITL", title)
    url = (d.get("url") or "").strip()
    if url and not re.match(r"^https?://", url):
        raise Refus("Le lien doit commencer par https://")
    set_child(s, "PUBL", url)
    note = (d.get("note") or "").strip()
    s.kids = [k for k in s.kids if k.tag != "NOTE"]
    if note:
        n = G.Node("NOTE"); n.set_text(note); s.kids.append(n)
    return sid


SAFE = re.compile(r"[^A-Za-z0-9_.-]+")


def safe_name(name, ext):
    import unicodedata
    base = os.path.splitext(os.path.basename(name or "image"))[0]
    base = unicodedata.normalize("NFKD", base).encode("ascii", "ignore").decode()
    base = SAFE.sub("_", base).strip("._")[:80] or "image"
    fn = f"{base}.{ext}"
    i = 2
    while os.path.exists(os.path.join(PREUVES, fn)):
        fn = f"{base}_{i}.{ext}"; i += 1
    return fn


def store_image(b64, filename):
    from PIL import Image, ImageOps
    try:
        raw = base64.b64decode(b64.split(",", 1)[-1], validate=False)
        im = Image.open(io.BytesIO(raw)); im.verify()
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    except Exception:
        raise Refus("Ce fichier n'est pas une image lisible (JPEG, PNG, WEBP…).")
    im.thumbnail((2600, 2600))
    os.makedirs(PREUVES, exist_ok=True)
    fn = safe_name(filename, "jpg")
    im.save(os.path.join(PREUVES, fn), "JPEG", quality=88, optimize=True)
    return fn


def link_media(root, mid, who, portrait, crop):
    who = [w for w in dict.fromkeys(who or []) if G.by_id(root, w)]
    if portrait and portrait not in who:
        who.append(portrait)
    for indi in G.records(root, "INDI"):
        links = [k for k in indi.kids if k.tag == "OBJE" and G.ref(k.val) == mid]
        if indi.xref in who:
            if not links:
                link = G.Node("OBJE", f"@{mid}@"); indi.kids.append(link)
            else:
                link = links[0]
            link.kids = [k for k in link.kids if k.tag not in ("_PRIM", "_CROP")]
            if indi.xref == portrait:
                for other in indi.all("OBJE"):
                    other.kids = [k for k in other.kids if k.tag not in ("_PRIM", "_CROP")]
                link.kids.append(G.Node("_PRIM", "Y"))
                if crop:
                    link.kids.append(G.Node("_CROP", " ".join(f"{float(c):.3f}" for c in crop[:3])))
            reorder(indi)
        else:
            for k in links:
                indi.kids.remove(k)


def save_media(root, d):
    mid = d.get("id")
    kind = "photo" if d.get("kind") == "photo" else "document"
    cap = (d.get("cap") or "").strip()
    if mid:
        o = need(root, mid, "OBJE")
        f = o.first("FILE")
    else:
        if not d.get("data"):
            raise Refus("Choisis d'abord une image.")
        fn = store_image(d["data"], d.get("filename"))
        mid = G.new_id(root, "M")
        f = G.Node("FILE", fn, kids=[G.Node("FORM", "jpg", kids=[G.Node("TYPE", kind)])])
        o = G.Node("OBJE", xref=mid, kids=[f]); G.insert_record(root, o)
        add_lisezmoi(fn, d, root, cap)
    form = f.first("FORM") or G.Node("FORM", "jpg")
    if form not in f.kids: f.kids.insert(0, form)
    set_child(form, "TYPE", kind)
    set_child(f, "TITL", cap)
    if d.get("accueil"):
        for other in G.records(root, "OBJE"):
            set_child(other, "_ACCUEIL", "")
        o.kids.append(G.Node("_ACCUEIL", "Y"))
    else:
        set_child(o, "_ACCUEIL", "")
    link_media(root, mid, d.get("who"), d.get("portrait"), d.get("crop"))
    return mid


def delete_media(root, mid):
    o = need(root, mid, "OBJE")
    root.kids.remove(o)
    for indi in G.records(root, "INDI"):
        indi.kids = [k for k in indi.kids if not (k.tag == "OBJE" and G.ref(k.val) == mid)]


def add_lisezmoi(fn, d, root, cap):
    path = os.path.join(PREUVES, "LISEZMOI.md")
    names = []
    for w in d.get("who") or []:
        n = G.by_id(root, w)
        if n:
            v = G.person_view(n); names.append(f"{v['first']} {v['last']}".strip())
    line = f"| {fn} | {', '.join(names) or '—'} | {cap or '—'} (ajouté le {datetime.date.today():%d/%m/%Y}) |\n"
    try:
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(line)
    except OSError:
        pass


def save_settings(root, d):
    head = root.first("HEAD")
    r = d.get("root")
    if r:
        need(root, r, "INDI")
    set_child(head, "_ROOT", f"@{r}@" if r else "")
    set_child(head, "_TITRE", (d.get("title") or "").strip())


ACTIONS = {
    "/api/personne": lambda root, d: {"id": save_person(root, d)},
    "/api/personne/supprimer": lambda root, d: delete_person(root, d.get("id")),
    "/api/parents": lambda root, d: set_parents(root, d.get("id"), d.get("father") or None, d.get("mother") or None),
    "/api/union": lambda root, d: {"id": set_union(root, d.get("a"), d.get("b"), d.get("marr"))},
    "/api/union/supprimer": lambda root, d: remove_union(root, d.get("id")),
    "/api/source": lambda root, d: {"id": save_source(root, d)},
    "/api/media": lambda root, d: {"id": save_media(root, d)},
    "/api/media/supprimer": lambda root, d: delete_media(root, d.get("id")),
    "/api/reglages": lambda root, d: save_settings(root, d),
}


def build_apercu():
    r = subprocess.run([sys.executable, os.path.join(HERE, "build_site.py"), GED, PREUVES, APERCU, "--apercu"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUTF8": "1"})
    if r.returncode:
        raise Refus("La fabrication de l'aperçu a échoué : " + (r.stderr or r.stdout)[-600:])
    return r.stdout.strip()


class H(BaseHTTPRequestHandler):
    server_version = "Arbre"

    def log_message(self, fmt, *a):
        pass

    def _host_ok(self):
        return self.headers.get("Host", "") in (f"127.0.0.1:{PORT}", f"localhost:{PORT}")

    def _send(self, code, body, ctype="application/json; charset=utf-8", extra=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        elif isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self._host_ok():
            return self._send(403, {"erreur": "Accès refusé"})
        path = unquote(urlparse(self.path).path)
        if path in ("/", "/index.html"):
            return self._file(os.path.join(HERE, "editeur.html"), "text/html; charset=utf-8",
                              {"Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'"})
        if path == "/favicon.ico":
            return self._file(os.path.join(HERE, "..", "favicon.ico"), "image/x-icon")
        if path == "/apercu":
            if not os.path.exists(APERCU):
                return self._send(404, "Aperçu pas encore fabriqué", "text/plain; charset=utf-8")
            return self._file(APERCU, "text/html; charset=utf-8")
        if path == "/api/arbre":
            with LOCK:
                return self._send(200, snapshot())
        if path.startswith("/preuves/"):
            fn = os.path.basename(path[len("/preuves/"):])
            full = os.path.join(PREUVES, fn)
            if fn and os.path.isfile(full) and os.path.dirname(os.path.abspath(full)) == os.path.abspath(PREUVES):
                ext = fn.rsplit(".", 1)[-1].lower()
                ct = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp", "gif": "image/gif"}.get(ext)
                if ct:
                    return self._file(full, ct)
        return self._send(404, {"erreur": "Introuvable"})

    def _file(self, full, ctype, extra=None):
        with open(full, "rb") as fh:
            self._send(200, fh.read(), ctype, extra)

    def do_POST(self):
        # Protection : seulement depuis la page de l'éditeur (en-tête personnalisé + hôte local)
        if not self._host_ok() or self.headers.get("X-Arbre") != "1" or "application/json" not in self.headers.get("Content-Type", ""):
            return self._send(403, {"erreur": "Accès refusé"})
        n = int(self.headers.get("Content-Length", "0") or 0)
        if n > MAX_BODY:
            return self._send(413, {"erreur": "Fichier trop gros (60 Mo au plus)."})
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return self._send(400, {"erreur": "Requête illisible"})
        path = urlparse(self.path).path
        try:
            with LOCK:
                if path == "/api/apercu":
                    return self._send(200, {"ok": True, "message": build_apercu()})
                fn = ACTIONS.get(path)
                if not fn:
                    return self._send(404, {"erreur": "Action inconnue"})
                root = G.load(GED)
                res = fn(root, data) or {}
                G.save(root, GED, backup_dir=BACKUP)
                prune_backups()
                return self._send(200, {"ok": True, **res})
        except (Refus, ValueError) as e:
            return self._send(400, {"erreur": str(e)})
        except Exception as e:  # erreur imprévue : on ne touche pas au fichier
            return self._send(500, {"erreur": f"Erreur inattendue : {e}"})


def prune_backups(keep=200):
    try:
        files = sorted(f for f in os.listdir(BACKUP) if f.startswith("famille-") and f.endswith(".ged"))
        for f in files[:-keep]:
            os.remove(os.path.join(BACKUP, f))
    except OSError:
        pass


def main():
    if not os.path.exists(GED):
        sys.exit(f"famille.ged introuvable : {GED}")
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    url = f"http://127.0.0.1:{PORT}/"
    print(f"Éditeur ouvert sur {url}  (ferme cette fenêtre pour l'arrêter)")
    if "--sans-navigateur" not in sys.argv:
        threading.Timer(.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
