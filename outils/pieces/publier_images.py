"""Range les pièces rendues dans outils/nouveau/pieces : python publier_images.py <dossier des rendus .png + .json>"""
import json, os, sys
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "nouveau", "pieces"); os.makedirs(D, exist_ok=True); out = {}
for k in "rois lumieres revolution restauration empire2 republique guerres moderne internet".split():
    f = os.path.join(sys.argv[1], k + ".png")
    Image.open(f).convert("RGB").save(os.path.join(D, k + ".webp"), quality=80, method=6); out[k] = {"cadre": json.load(open(f + ".json"))["cadre"]}
im = Image.open(os.path.join(sys.argv[1], "rois.png")).convert("RGB")  # fond de la page du mot de passe
im.resize((1500, round(im.height * 1500 / im.width)), Image.LANCZOS).save(os.path.join(D, "entree.webp"), quality=62, method=6)
json.dump(out, open(os.path.join(D, "index.json"), "w"), indent=1); print({k: os.path.getsize(os.path.join(D, k + ".webp")) // 1024 for k in out})
