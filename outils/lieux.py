"""Coordonnées approximatives (latitude, longitude) des communes de l'arbre, pour la carte.

On cherche, dans l'ordre, le premier nom contenu dans le texte du lieu : les plus précis d'abord
(arrondissements, hameaux), puis les communes. Un lieu inconnu n'apparaît simplement pas sur la carte.
"""
import json, os, re, unicodedata

L = [
    ("paris 20", 48.864, 2.399), ("paris 19", 48.887, 2.382), ("paris 14", 48.833, 2.326), ("paris 10", 48.876, 2.360),
    ("paris 11", 48.859, 2.380), ("paris 7", 48.856, 2.312), ("paris 6", 48.850, 2.333), ("pantin", 48.894, 2.409),
    ("paris", 48.857, 2.352), ("la chevroliere", 47.100, -1.608), ("saint-aignan", 47.152, -1.641),
    ("conde-sur-l'escaut", 50.455, 3.588), ("la garnache", 46.896, -1.830), ("saint-hilaire-de-chaleons", 47.110, -1.810),
    ("heric", 47.430, -1.680), ("nantes", 47.218, -1.554), ("sallertaine", 46.880, -1.960), ("arthon-en-retz", 47.117, -1.935),
    ("chemere", 47.129, -1.754), ("liancourt", 49.330, 2.465), ("mansourah", 34.870, -1.350), ("tlemcen", 34.883, -1.315),
    ("pont-saint-martin", 47.130, -1.578), ("saint-mars-de-coutais", 47.100, -1.730), ("saint-jean-de-boiseau", 47.183, -1.717),
    ("lambeth", 51.496, -0.116), ("wandsworth", 51.457, -0.191), ("londres", 51.507, -0.128), ("brains", 47.185, -1.722),
    ("beauvoir-sur-mer", 46.912, -2.041), ("soullans", 46.794, -1.900), ("saint-mande", 48.839, 2.419),
    ("saint-jean-du-bois", 47.850, -0.060), ("saint-herblain", 47.212, -1.649), ("ris-orangis", 48.650, 2.417),
    ("redon", 47.650, -2.083), ("quilly", 47.435, -1.916), ("ollioules", 43.183, 5.850), ("nice", 43.710, 7.262),
    ("meaux", 48.960, 2.879), ("mamoudzou", -12.781, 45.228), ("machecoul", 46.993, -1.823), ("limeil-brevannes", 48.743, 2.490),
    ("hanovre", 52.376, 9.732), ("ginchy", 50.017, 2.800), ("creteil", 48.790, 2.456), ("crecy-la-chapelle", 48.850, 2.917),
    ("clisson", 47.087, -1.280), ("chateauneuf", 46.983, -1.917), ("bouguenais", 47.183, -1.617), ("bouaye", 47.150, -1.683),
    ("bolton", 53.577, -2.428), ("bois-de-cene", 46.950, -1.967), ("berlin", 52.520, 13.405), ("balagny-sur-therain", 49.240, 2.300),
    ("aix-en-provence", 43.530, 5.447),
    ("apremont, oise", 49.226, 2.513), ("creil", 49.258, 2.483), ("sainte-pazanne", 47.104, -1.810), ("le port, la reunion", -20.935, 55.292),
    ("sixt-sur-aff", 47.775, -2.078), ("saint-philbert-de-grand", 47.036, -1.641),
]


def _n(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def _coords():
    """Toutes les communes de l'arbre (lieux_coords.json : fichier privé de la recherche, copié par l'import)."""
    p = os.path.join(os.environ.get("ARBRE_LIEUX") or os.path.dirname(os.path.abspath(__file__)), "lieux_coords.json")
    if not os.path.exists(p):
        return {}
    return {_n(k): (v[0], v[1], k, v[2] if len(v) > 2 else "") for k, v in json.load(open(p, encoding="utf-8")).items()}


COORDS = _coords()


def commune(place):
    """(latitude, longitude, commune, département ou pays), ou None. « Domélien, Royaucourt, Oise » donne Royaucourt."""
    parts = [_n(p).strip() for p in re.split(r"[,(]", place or "")]
    for p in parts:
        for q in (p, re.sub(r"\s*\).*| \d+e?r?( arrondissement)?$", "", p)):
            if q in COORDS:
                return COORDS[q]
    t = _n(place or "")
    for k, la, lo in L:
        if k in t and "," in place:
            return (la, lo, place.split(",")[0].strip(" ?"), "")
    return None


def locate(place):
    c = commune(place)
    if c:
        return [c[0], c[1]]
    t = _n(place or "")
    for k, la, lo in L:
        if k in t:
            return [la, lo]
    return None
