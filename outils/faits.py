"""Ne garde, dans une note de recherche, que les faits établis par les documents.

Le fichier famille.ged et l'éditeur gardent les notes complètes ; seul le site
publié passe par ce filtre. On retire :
  - les lignes de fiabilité (déjà affichées en pourcentage) ;
  - les notes de travail (consulté le, lu le, envoyé par, à vérifier…) ;
  - les phrases et parenthèses qui expriment un doute, une hypothèse,
    un témoignage ou une source non vérifiée (arbre Geneanet, index…).
"""
import re

# phrase entière retirée si elle contient l'un de ces indices
DOUTE = [
    r"\[\?\]", r"\(\?\)", r"\?\s*$", r"peut-être", r"sans doute", r"probabl", r"semble", r"laisse penser",
    r"à vérifier", r"non vérifi", r"non prouv", r"non établi", r"non confirm", r"pas encore", r"incertain",
    r"hypoth", r"piste", r"supposé", r"présum", r"pourrait", r"aurait", r"serait",
    r"témoign", r"tradition orale", r"souvenir", r"disait", r"dit-on", r"on dit", r"racont",
    r"geneanet", r"un arbre", r"arbres? en ligne", r"index", r"filae", r"myheritage", r"familysearch",
    r"contradict", r"diverg", r"discordan", r"au lieu d", r"et non ", r"erreur", r"mal lisible", r"illisible",
    r"graphie", r"lecture du", r"nom lu", r"\blu(e|s|es)? (ou|comme|probablement)", r"ou bien", r"possible",
    r"consulté", r"transmis", r"envoyé", r"photographi(é|ée|és|es) par", r"confirmé par", r"recherche",
    r"introuvable", r"pas trouvé", r"non trouvé", r"absent des tables", r"n'est pas dans", r"manque",
    r"fiabilité", r"reste(nt)? à", r"à lire", r"à confirmer", r"non vus?\b", r"pas vus?\b", r"preuves/", r"captures?\b",
    r"candidat", r"pas prouvé", r"\b\d{1,4} ou \d{1,4}\b", r"orthographe", r"collent", r"matchid", r"du fichier",
]
RX = re.compile("|".join(DOUTE), re.I)
# notes de pure méthode, retirées en entier
METHODE = re.compile(r"^\s*(fiabilité|consulté|lu le|transmis|photographies?|témoignage|source|note de recherche|à faire)", re.I)


def _sans_parentheses_douteuses(p):
    def keep(m):
        return "" if RX.search(m.group(0)) else m.group(0)
    for _ in range(2):
        p = re.sub(r"\s*\([^()]*\)", keep, p)
        p = re.sub(r"\s*\[[^\[\]]*\]", keep, p)
    p = re.sub(r"\(\?\)|\[\?\]", "", p)
    return re.sub(r"\s{2,}", " ", p).strip()


def _filtre_phrase(ph):
    # une phrase se compose de propositions séparées par « ; » : on retire celles qui doutent
    props = [c.strip() for c in re.split(r"\s*;\s*", ph) if c.strip()]
    props = [c for c in props if not RX.search(c) and not METHODE.match(c)]
    if not props:
        return ""
    t = " ; ".join(props).rstrip(" ;,:")
    return t[0].upper() + t[1:]


def faits(note):
    """Renvoie la note réduite aux faits établis ('' s'il ne reste rien)."""
    t = re.sub(r"[✅🟡🔴]\s*", "", note or "")
    t = re.sub(r"INSEE id \w+\.?\s*", "", t).strip()
    if not t or METHODE.match(t):
        return ""
    out = []
    for line in t.split("\n"):
        line = _sans_parentheses_douteuses(line)
        phrases = re.split(r"(?<=[.!])\s+(?=[A-ZÉÈÀÂÎÔÛÇ«])", line)
        kept = [k for k in (_filtre_phrase(p.strip().rstrip(".")) for p in phrases) if k]
        if kept:
            out.append(". ".join(kept) + ".")
    return "\n".join(out).strip()


if __name__ == "__main__":
    import sys
    for line in open(sys.argv[1], encoding="utf-8"):
        line = line.rstrip("\n").replace(" / ", "\n")
        if not line:
            continue
        f = faits(line)
        if f != line:
            print("AVANT :", line[:300].replace("\n", " / "))
            print("APRÈS :", (f or "∅")[:300].replace("\n", " / "))
            print()
