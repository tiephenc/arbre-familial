# Lecture et écriture de famille.ged, partagées par build_site.py et serveur_edition.py.
# Le fichier est lu comme un arbre de lignes (niveau, @xref@, balise, valeur) : tout ce que
# ce module ne connaît pas est conservé tel quel à l'écriture.
import re, os, shutil, datetime

LINE = re.compile(r"^(\d+) (?:@([^@]+)@ )?(\w+)(?: (.*))?$")


class Node:
    __slots__ = ("tag", "val", "xref", "kids")

    def __init__(self, tag, val="", xref=None, kids=None):
        self.tag, self.val, self.xref, self.kids = tag, val or "", xref, kids or []

    def first(self, tag):
        return next((k for k in self.kids if k.tag == tag), None)

    def all(self, tag):
        return [k for k in self.kids if k.tag == tag]

    def get(self, *path):
        n = self
        for t in path:
            n = n.first(t) if n else None
        return n.val if n else ""

    def text(self):
        """Valeur avec ses lignes CONT/CONC."""
        s = self.val
        for k in self.kids:
            if k.tag == "CONT": s += "\n" + k.val
            elif k.tag == "CONC": s += k.val
        return s

    def set_text(self, s):
        lines = (s or "").replace("\r", "").split("\n")
        self.val = lines[0]
        self.kids = [k for k in self.kids if k.tag not in ("CONT", "CONC")] + [Node("CONT", l) for l in lines[1:]]


def parse(text):
    root = Node("ROOT")
    stack = [(-1, root)]
    for raw in text.replace("﻿", "").splitlines():
        if not raw.strip():
            continue
        m = LINE.match(raw.rstrip("\r"))
        if not m:
            continue
        lvl = int(m.group(1))
        n = Node(m.group(3), m.group(4) or "", m.group(2))
        while stack[-1][0] >= lvl:
            stack.pop()
        stack[-1][1].kids.append(n)
        stack.append((lvl, n))
    return root


def dump(root):
    out = []
    def w(n, lvl):
        head = f"{lvl} " + (f"@{n.xref}@ " if n.xref else "") + n.tag + (f" {n.val}" if n.val else "")
        out.append(head)
        for k in n.kids:
            w(k, lvl + 1)
    for n in root.kids:
        w(n, 0)
    return "\n".join(out) + "\n"


def load(path):
    with open(path, encoding="utf-8") as f:
        return parse(f.read())


def save(root, path, backup_dir=None):
    """Écrit le fichier ; garde d'abord une copie horodatée de l'ancien."""
    if backup_dir and os.path.exists(path):
        os.makedirs(backup_dir, exist_ok=True)
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        shutil.copy2(path, os.path.join(backup_dir, f"famille-{stamp}.ged"))
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        f.write(dump(root))
    os.replace(tmp, path)


def records(root, tag):
    return [n for n in root.kids if n.tag == tag and n.xref]


def by_id(root, xref):
    return next((n for n in root.kids if n.xref == xref), None)


def new_id(root, prefix, start=1):
    """Prochain numéro libre ; l'éditeur commence à 1001 pour ne jamais croiser les numéros de la recherche."""
    nums = [int(n.xref[len(prefix):]) for n in root.kids if n.xref and n.xref.startswith(prefix) and n.xref[len(prefix):].isdigit()]
    return f"{prefix}{max([x for x in nums if x >= start], default=start - 1) + 1}"


def insert_record(root, node):
    """Range le nouvel enregistrement après le dernier de même type (avant TRLR)."""
    idx = None
    for i, n in enumerate(root.kids):
        if n.tag == node.tag and n.xref:
            idx = i
    if idx is None:
        idx = next((i for i, n in enumerate(root.kids) if n.tag == "TRLR"), len(root.kids)) - 1
    root.kids.insert(idx + 1, node)


def ref(x):
    return x.strip("@") if x else ""


# ---------- Dates : GEDCOM <-> français ----------
MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
PREFIX = {"ABT": "vers", "BEF": "avant", "AFT": "après", "EST": "vers", "CAL": "vers"}


def fr_date(d):
    if not d:
        return ""
    parts = d.split()
    pre = ""
    if parts and parts[0] in PREFIX:
        pre = PREFIX[parts[0]] + " "
        parts = parts[1:]
    if parts and parts[0] == "BET":  # BET x AND y
        s = " ".join(parts[1:]).split(" AND ")
        return "entre " + fr_date(s[0]) + " et " + fr_date(s[1] if len(s) > 1 else "")
    words = [MOIS[MONTHS.index(p)] if p in MONTHS else p for p in parts]
    if len(words) == 3 and words[0] == "1":
        words[0] = "1er"
    return pre + " ".join(words)


def _norm(s):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def ged_date(s):
    """« 2 février 1902 », « 02/02/1902 », « vers 1872 », « mars 1947 », « avant 1900 » -> GEDCOM."""
    s = (s or "").strip()
    if not s:
        return ""
    if re.fullmatch(r"(ABT|BEF|AFT|EST|CAL|BET)?\s*(\d{1,2} )?([A-Z]{3} )?\d{3,4}( AND .*)?", s):
        return s  # déjà au format GEDCOM
    t = _norm(s).replace("1er", "1").replace(",", " ")
    pre = ""
    for k, v in (("vers", "ABT"), ("environ", "ABT"), ("avant", "BEF"), ("apres", "AFT"), ("circa", "ABT"), ("v.", "ABT")):
        if t.startswith(k):
            pre, t = v + " ", t[len(k):].strip()
            break
    m = re.fullmatch(r"(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})", t)
    if m:
        return f"{pre}{int(m.group(1))} {MONTHS[int(m.group(2)) - 1]} {m.group(3)}"
    m = re.fullmatch(r"(\d{1,2})[/.-](\d{4})", t)
    if m:
        return f"{pre}{MONTHS[int(m.group(1)) - 1]} {m.group(2)}"
    mois = [_norm(x) for x in MOIS]
    out = []
    for w in t.split():
        if w.isdigit():
            out.append(str(int(w)) if len(w) <= 2 else w)
        else:
            hit = next((i for i, x in enumerate(mois) if x.startswith(w.rstrip(".")) and len(w.rstrip(".")) >= 3), None)
            if hit is None:
                raise ValueError(f"Date non comprise : « {s} ». Exemples : 2 février 1902, vers 1872, mars 1947.")
            out.append(MONTHS[hit])
    if not out or not out[-1].isdigit() or len(out[-1]) < 3:
        raise ValueError(f"Il manque l'année dans « {s} ».")
    return pre + " ".join(out)


def year_of(d):
    m = re.search(r"(\d{4})", d or "")
    return int(m.group(1)) if m else None


# ---------- Fiabilité ----------
def pct_of(conf):
    """Probabilité fondée uniquement sur des documents. None = aucun document trouvé."""
    m = re.search(r"🟡\s*(\d+)\s*%", conf or "")
    if m:
        return int(m.group(1))
    if (conf or "").startswith("✅"):
        return 100
    return None


def conf_text(conf):
    t = re.sub(r"^[✅🟡🔴]\s*", "", conf or "")
    t = t.replace("🟡 ", "probable à ").replace("dates probable à d'après", "dates probables d'après").replace("dates probable à arbres", "dates probables d'après des arbres")
    t = re.sub(r"^\d+\s*%\s*:?\s*", "", t)
    return t[:1].upper() + t[1:]


# ---------- Vue simplifiée d'une personne ----------
def person_view(indi):
    name = indi.first("NAME")
    first, last = "", ""
    if name:
        m = re.match(r"(.*?) ?/(.*)/", name.val)
        if m:
            first, last = m.group(1).strip(), m.group(2).strip()
        else:
            first = name.val.strip()
    conf, notes = "", []
    for n in indi.all("NOTE"):
        t = n.text()
        if t.startswith("Fiabilité : "):
            conf = t[len("Fiabilité : "):]
        else:
            notes.append(t)
    def ev(tag):
        e = indi.first(tag)
        return {"date": e.get("DATE"), "place": e.get("PLAC"), "src": ref(e.get("SOUR"))} if e else None
    objs = []
    for o in indi.all("OBJE"):
        objs.append({"id": ref(o.val), "prim": o.get("_PRIM") == "Y", "crop": o.get("_CROP")})
    return {
        "id": indi.xref, "first": first, "last": last, "sex": indi.get("SEX") or "U",
        "birt": ev("BIRT"), "deat": ev("DEAT"), "occu": indi.get("OCCU"),
        "conf": conf, "notes": notes,
        "src": [ref(s.val) for s in indi.all("SOUR")],
        "famc": [ref(f.val) for f in indi.all("FAMC")],
        "fams": [ref(f.val) for f in indi.all("FAMS")],
        "obje": objs,
        "metier": indi.get("_METIER"), "epoque": indi.get("_EPOQUE"), "classe": indi.get("_CLASSE"),
    }


# Notes étiquetées par la recherche : « Contexte historique (…) : texte », « Anecdote (…) : texte »…
ETIQUETTES = [("anec", re.compile(r"^Anecdotes?(?: \([^)]*\))? : ")),
              ("job", re.compile(r"^Métier(?: \([^)]*\))? : ")), ("fame", re.compile(r"^Personnage connu : "))]


def split_note(t):
    """(étiquette, texte sans l'étiquette) ; étiquette « note » pour une note ordinaire."""
    if t.startswith("Contexte historique (") and ") : " in t:
        return "ctx", t.split(") : ", 1)[1]
    for k, rx in ETIQUETTES:
        m = rx.match(t)
        if m:
            return k, t[m.end():]
    return "note", t


def fam_view(fam):
    m = fam.first("MARR")
    return {"id": fam.xref, "h": ref(fam.get("HUSB")), "w": ref(fam.get("WIFE")),
            "ch": [ref(c.val) for c in fam.all("CHIL")],
            "marr": {"date": m.get("DATE"), "place": m.get("PLAC"), "src": ref(m.get("SOUR"))} if m else None}


def obje_view(o):
    f = o.first("FILE")
    return {"id": o.xref, "file": f.val if f else "", "kind": (f.get("FORM", "TYPE") if f else "") or "document",
            "cap": (f.get("TITL") if f else "") or o.get("TITL"), "accueil": o.get("_ACCUEIL") == "Y",
            "attente": o.get("_ATTENTE") == "Y", "lieu": o.get("_LIEU")}  # _ATTENTE : autorisation de diffusion pas encore reçue


def source_view(s):
    return {"id": s.xref, "title": s.get("TITL"), "url": s.get("PUBL"), "note": s.first("NOTE").text() if s.first("NOTE") else ""}


def settings(root):
    head = root.first("HEAD")
    return {"root": ref(head.get("_ROOT")) if head else "", "title": head.get("_TITRE") if head else "",
            "blasons": head.get("_BLASONS") if head else "",
            "email": head.get("_EMAIL") if head else ""}  # adresse qui reçoit les souvenirs de la famille
