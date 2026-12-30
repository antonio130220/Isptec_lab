"""Gera a capa (primeira página) de cada documento em public/thumbs/<id>.webp.

Uso: pip install pypdfium2 pillow && python scripts/gerar-capas.py
Os originais Office e HEIC não têm capa: o site mostra o desenho da disciplina.
"""
import json
from pathlib import Path

import pypdfium2 as pdfium
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent / "public"
WIDTH = 480

# Aulas em que a primeira página é igual em todas: usa-se outra com conteúdo.
COVER_PAGE = {
    "fis-003": 9, "fis-004": 2, "fis-005": 3, "fis-006": 2, "fis-007": 2,
    "fis-008": 9, "fis-009": 8, "fis-010": 4, "fis-011": 2,
}

# Zonas a tapar por terem dados pessoais: (x0, y0, x1, y1) em fracção da página.
REDACT = {
    "calc-031": [(0.26, 0.150, 0.54, 0.213), (0.75, 0.185, 0.94, 0.220)],
    "calc-035": [(0.43, 0.010, 0.54, 0.108)],
    "calc-037": [(0.28, 0.198, 0.48, 0.242)],
    "calc-041": [(0.33, 0.246, 0.55, 0.288)],
    "calc-042": [(0.32, 0.240, 0.56, 0.290)],
    "cnum-018": [(0.28, 0.000, 0.62, 0.056)],
    "cnum-022": [(0.60, 0.243, 0.76, 0.288)],
    "alga-009": [(0.20, 0.148, 0.62, 0.186), (0.65, 0.140, 0.94, 0.182)],
    "comp-001": [(0.21, 0.120, 0.66, 0.184)],
    "circ-009": [(0.26, 0.118, 0.56, 0.166), (0.78, 0.112, 0.98, 0.162), (0.34, 0.0, 0.56, 0.05)],
}


def first_page(path, doc_id):
    if path.suffix == ".pdf":
        pdf = pdfium.PdfDocument(path)
        page = pdf[COVER_PAGE.get(doc_id, 0)]
        return page.render(scale=2 * WIDTH / page.get_width()).to_pil().convert("RGB")
    if path.suffix in (".jpeg", ".jpg"):
        return ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    return None


(ROOT / "thumbs").mkdir(exist_ok=True)
for old in (ROOT / "thumbs").glob("*.webp"):
    old.unlink()
for item in json.loads((ROOT / "data/catalog_web.json").read_text())["items"]:
    image = first_page(ROOT / item["web_file"].lstrip("/"), item["id"])
    if image is None:
        continue
    image = image.resize((WIDTH, round(WIDTH * image.height / image.width)), Image.LANCZOS)
    for x0, y0, x1, y1 in REDACT.get(item["id"], []):
        box = (int(x0 * WIDTH), int(y0 * image.height), int(x1 * WIDTH), int(y1 * image.height))
        image.paste((205, 210, 216), box)
    image.save(ROOT / "thumbs" / f"{item['id']}.webp", quality=60, method=6)
