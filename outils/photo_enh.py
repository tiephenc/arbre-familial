import sys, cv2, numpy as np
from PIL import Image, ImageFilter
def enhance_photo(path, target=1920):
    bgr = cv2.imread(path, cv2.IMREAD_COLOR)
    bgr = cv2.fastNlMeansDenoisingColored(bgr, None, 2, 2, 5, 15)
    h, w = bgr.shape[:2]
    while max(h, w) * 2 <= target:
        bgr = cv2.resize(bgr, (w*2, h*2), interpolation=cv2.INTER_LANCZOS4)
        h, w = bgr.shape[:2]
    k = target / max(h, w)
    bgr = cv2.resize(bgr, (round(w*k), round(h*k)), interpolation=cv2.INTER_LANCZOS4)
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB); L, A, B = cv2.split(lab)
    L = cv2.createCLAHE(clipLimit=1.15, tileGridSize=(8, 8)).apply(L)
    bgr = cv2.cvtColor(cv2.merge((L, A, B)), cv2.COLOR_LAB2BGR)
    im = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    return im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=70, threshold=2))
if __name__ == "__main__":
    for p in sys.argv[1:]:
        im = enhance_photo(p); n = p.rsplit('/',1)[1].rsplit('.',1)[0]
        im.save(f"/tmp/sr/out/{n}_new.webp", "WEBP", quality=90, method=6)
        old = Image.open(p).convert("RGB"); w,h = old.size; k=1920/max(w,h)
        old.resize((round(w*k),round(h*k)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=k/2,percent=80,threshold=3)).save(f"/tmp/sr/out/{n}_old.jpg", quality=78)
        # côte à côte, recadré sur les visages (tiers supérieur)
        a = Image.open(f"/tmp/sr/out/{n}_old.jpg"); b = im
        box = (0, 0, a.width, a.height//2); c = Image.new("RGB", (a.width*2+20, a.height//2), "white")
        c.paste(a.crop(box), (0,0)); c.paste(b.crop(box), (a.width+20,0)); c.thumbnail((1600,1600)); c.save(f"/tmp/sr/out/{n}_cmp.jpg", quality=85)
        print(n, im.size)
