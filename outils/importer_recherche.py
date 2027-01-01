# Importe un nouveau dossier de recherche (le zip « arbre-familial-dev » préparé dans une conversation)
# sans rien perdre de ce qui a été fait dans l'éditeur.
#
#   python importer_recherche.py <dossier ou zip de recherche> [<zip des sources HD>]
#
# Ce que fait l'import :
#  - régénère l'arbre de recherche avec son build_gedcom.py (sinon prend son famille.ged) ;
#  - les personnes, familles et sources de la recherche remplacent celles de famille.ged
#    (la recherche fait foi), mais on garde : les photos liées, portraits et recadrages,
#    les notes ajoutées à la main, la racine et le titre du site, et les personnes,
#    familles et sources créées dans l'éditeur (numéros à partir de 1001) ;
#  - ajoute les images de la liste MEDIA de son build_site.py (légendes mises à jour) ;
#  - copie les nouveaux fichiers de preuves/ (dont hd/ et dossiers/), pistes.md et les
#    transcriptions (sources_docs.py).
# famille.ged est sauvegardé dans sauvegardes/ avant l'écriture.
import sys, os, ast, shutil, subprocess, tempfile, zipfile, re

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gedcom as G

ROOT = os.path.dirname(HERE)
GED = os.path.join(ROOT, "famille.ged")
PREUVES = os.path.join(ROOT, "preuves")
EDITEUR_MIN = 1001  # numéros réservés à l'éditeur


def unzip(path):
    d = tempfile.mkdtemp(prefix="arbre-import-")
    with zipfile.ZipFile(path) as z:
        for m in z.namelist():  # refuse les chemins qui sortent du dossier
            if m.startswith("/") or ".." in m.replace("\\", "/").split("/"):
                sys.exit(f"Zip refusé : chemin suspect « {m} ».")
        z.extractall(d)
    return d


def find_root(d):
    for cur, dirs, files in os.walk(d):
        if "famille.ged" in files or ("outils" in dirs and os.path.exists(os.path.join(cur, "outils", "build_gedcom.py"))):
            return cur
    sys.exit("Ce dossier ne contient ni famille.ged ni outils/build_gedcom.py.")


def media_list(build_site):
    """Lit la liste MEDIA du build_site.py de la recherche sans l'exécuter."""
    if not os.path.exists(build_site):
        return []
    tree, out = ast.parse(open(build_site, encoding="utf-8").read()), []
    for node in tree.body:
        nom = getattr(node.targets[0], "id", "") if isinstance(node, ast.Assign) else ""
        if nom == "MEDIA" or re.fullmatch(r"MEDIA_\w*EN_ATTENTE", nom):  # en attente : visible dans l'aperçu, jamais publié
            out += [(*m[:4], nom != "MEDIA") for m in ast.literal_eval(node.value)]
    return out


def num(x):
    m = re.search(r"(\d+)$", x or "")
    return int(m.group(1)) if m else 0


def merge(cur, base, media, prev):
    out = G.Node("ROOT")
    # en-tête : celui de famille.ged (racine, titre)
    out.kids.append(cur.kids[0] if cur.kids and cur.kids[0].tag == "HEAD" else base.kids[0])
    base_ids = {n.xref for n in base.kids if n.xref}
    cur_by = {n.xref: n for n in cur.kids if n.xref}
    kept_notes = 0
    for n in base.kids:
        if not n.xref:
            continue
        if n.tag == "INDI" and n.xref in cur_by:
            old = cur_by[n.xref]
            # liens vers les images (avec portrait / recadrage)
            have = {k.val for k in n.all("OBJE")}
            n.kids += [k for k in old.all("OBJE") if k.val not in have]
            # notes ajoutées à la main : ni dans la nouvelle recherche, ni dans la précédente
            texts = {k.text().strip() for k in n.all("NOTE")}
            pn = prev.get(n.xref)
            before = {k.text().strip() for k in pn.all("NOTE")} if pn is not None else set()
            for k in old.all("NOTE"):
                t = k.text().strip()
                if t and t not in texts and t not in before and not t.startswith("Fiabilité : "):
                    pos = max((i for i, c in enumerate(n.kids) if c.tag == "NOTE" and not c.val.startswith("Fiabilité")), default=len(n.kids) - 1)
                    n.kids.insert(pos + 1, k); kept_notes += 1
        out.kids.append(n)
    # ce qui a été créé dans l'éditeur, et les images
    extra = [n for n in cur.kids if n.xref and n.xref not in base_ids and (n.tag == "OBJE" or num(n.xref) >= EDITEUR_MIN)]
    for n in extra:
        G.insert_record(out, n)
    by = {n.xref: n for n in out.kids if n.xref}
    for n in extra:  # liens familiaux des personnes ajoutées vers des familles de la recherche
        if n.tag != "INDI":
            continue
        for k in n.all("FAMC"):
            f = by.get(G.ref(k.val))
            if f is not None and k.val not in {c.val for c in f.all("CHIL")}:
                f.kids.append(G.Node("CHIL", k.val.replace(G.ref(k.val), n.xref)))
        for k in n.all("FAMS"):
            f = by.get(G.ref(k.val))
            if f is not None and not any(G.ref(c.val) == n.xref for c in f.all("HUSB") + f.all("WIFE")):
                f.kids.append(G.Node("WIFE" if n.get("SEX") == "F" else "HUSB", f"@{n.xref}@"))
    # images de la recherche
    files = {o.get("FILE"): o for o in G.records(out, "OBJE")}
    added = 0
    for fn, who, kind, cap, attente in media:
        o = files.get(fn)
        if o is None:
            o = G.Node("OBJE", xref=G.new_id(out, "M"))
            f = G.Node("FILE", fn, kids=[G.Node("FORM", os.path.splitext(fn)[1][1:].lower(), kids=[G.Node("TYPE", "photo" if kind == "photo" else "document")]),
                                         G.Node("TITL", cap)])
            o.kids.append(f); G.insert_record(out, o); files[fn] = o; added += 1
        else:
            f = o.first("FILE"); t = f.first("TITL")
            if t is None: f.kids.append(G.Node("TITL", cap))
            else: t.val = cap
        o.kids = [k for k in o.kids if k.tag != "_ATTENTE"] + ([G.Node("_ATTENTE", "Y")] if attente or "_RaddO" in fn else [])
        for pid in who:
            p = by.get(pid)
            if p is not None and p.tag == "INDI" and not any(G.ref(k.val) == o.xref for k in p.all("OBJE")):
                p.kids.append(G.Node("OBJE", f"@{o.xref}@"))
    out.kids = [k for k in out.kids if k.tag != "TRLR"] + [G.Node("TRLR")]
    return out, added, kept_notes, len([n for n in extra if n.tag != "OBJE"])


def copy_tree(src, dst):
    n = 0
    for cur, _, files in os.walk(src):
        rel = os.path.relpath(cur, src)
        os.makedirs(os.path.join(dst, rel), exist_ok=True)
        for f in files:
            a, b = os.path.join(cur, f), os.path.join(dst, rel, f)
            if f == "LISEZMOI.md" and rel == ".":
                continue
            if not os.path.exists(b) or os.path.getsize(a) != os.path.getsize(b) or f.endswith(".md"):
                shutil.copy2(a, b); n += 1
    return n


def merge_lisezmoi(src_md, dst_md):
    """Prend l'index de la recherche et garde les lignes ajoutées par l'éditeur."""
    if not os.path.exists(src_md):
        return
    new = open(src_md, encoding="utf-8").read()
    if os.path.exists(dst_md):
        for line in open(dst_md, encoding="utf-8").read().splitlines():
            m = re.match(r"\| (\S+\.(?:jpg|jpeg|png|webp)) \|", line)
            if m and m.group(1) not in new:
                new = new.rstrip("\n") + "\n" + line + "\n"
    new = new.replace("Ne pas décrire les circonstances du décès dans les notes.",
                      "Les circonstances du décès ne sont décrites que d'après ce qu'atteste l'acte : rien d'autre, aucune supposition.")
    open(dst_md, "w", encoding="utf-8").write(new)


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage : python importer_recherche.py <dossier ou zip de recherche> [<zip des sources HD>]")
    src = sys.argv[1]
    src = find_root(unzip(src) if src.lower().endswith(".zip") else src)
    print(f"Recherche lue dans : {src}")
    base_path = os.path.join(tempfile.mkdtemp(prefix="arbre-ged-"), "recherche.ged")
    bg = os.path.join(src, "outils", "build_gedcom.py")
    if os.path.exists(bg):
        r = subprocess.run([sys.executable, bg, base_path], cwd=os.path.dirname(bg), capture_output=True, text=True,
                           encoding="utf-8", errors="replace", env={**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUTF8": "1"})
        print("build_gedcom.py :", (r.stdout or r.stderr).strip())
        if r.returncode:
            sys.exit("build_gedcom.py a échoué : rien n'a été modifié.")
    else:
        shutil.copy(os.path.join(src, "famille.ged"), base_path)
    base = G.load(base_path)
    media = media_list(os.path.join(src, "outils", "build_site.py"))
    cur = G.load(GED) if os.path.exists(GED) else G.Node("ROOT", kids=[base.kids[0]])
    prev_path = os.path.join(HERE, "recherche", "derniere_recherche.ged")
    prev = {n.xref: n for n in G.records(G.load(prev_path), "INDI")} if os.path.exists(prev_path) else {}
    before = len(G.records(cur, "INDI"))
    out, added, notes, kept = merge(cur, base, media, prev)
    # preuves, transcriptions, pistes
    n = 0
    if os.path.isdir(os.path.join(src, "preuves")):
        lis = os.path.join(src, "preuves", "LISEZMOI.md")
        n += copy_tree(os.path.join(src, "preuves"), PREUVES)
        merge_lisezmoi(lis, os.path.join(PREUVES, "LISEZMOI.md"))
    if len(sys.argv) > 2:  # zip des sources HD (hd/, dossiers/, SOURCES.md)
        hd = unzip(sys.argv[2]) if sys.argv[2].lower().endswith(".zip") else sys.argv[2]
        n += copy_tree(hd, PREUVES)
    for f, dst in (("pistes.md", ROOT), (os.path.join("outils", "sources_docs.py"), HERE), (os.path.join("outils", "lieux_coords.json"), HERE)):
        if os.path.exists(os.path.join(src, f)):
            shutil.copy2(os.path.join(src, f), os.path.join(dst, os.path.basename(f)))
    # sources_docs.py lit parfois des fichiers voisins (branche_….py) : sans eux il ne se charge pas
    outils = os.path.join(src, "outils")
    for f in os.listdir(outils) if os.path.isdir(outils) else []:
        if re.fullmatch(r"branches?_\w+\.py", f):
            shutil.copy2(os.path.join(outils, f), os.path.join(HERE, f))
    os.makedirs(os.path.join(HERE, "recherche"), exist_ok=True)
    for f in ("build_gedcom.py", "make_dossiers.py", "ameliorer_images.py"):
        if os.path.exists(os.path.join(src, "outils", f)):
            shutil.copy2(os.path.join(src, "outils", f), os.path.join(HERE, "recherche", f))
    G.save(out, GED, os.path.join(ROOT, "sauvegardes"))
    shutil.copy(base_path, prev_path)  # pour reconnaître, la prochaine fois, les notes ajoutées à la main
    after = len(G.records(out, "INDI"))
    print(f"Import terminé : {before} -> {after} personnes, {len(G.records(out, 'FAM'))} familles, "
          f"{len(G.records(out, 'OBJE'))} images ({added} nouvelles), {n} fichiers de preuves copiés, "
          f"{notes} notes ajoutées à la main conservées, {kept} fiches de l'éditeur conservées.")


if __name__ == "__main__":
    main()
