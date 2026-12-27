"""Écrit site/prices.json pour tous les titres du catalogue public."""
import json, time
from commun import PRIX, lire, meilleur
cat = [c[0] for c in json.load(open("site/catalogue.json", encoding="utf-8"))]
if not cat:
    raise SystemExit("Catalogue vide : lance d'abord la tâche Catalogue.")
p = {}
for i in range(0, len(cat), 500):
    for isin, places in lire(PRIX + "/cgi/last-prices-pc/", {"isins": cat[i:i + 500]}).items():
        x = meilleur(places)
        if x:
            p[isin] = [float(x["p"]), int(float(x["t"])), float(x["pcp"]) if x.get("pcp") else None]
    time.sleep(.3)
if len(p) < len(cat) * .2:
    raise SystemExit(f"Seulement {len(p)} cours sur {len(cat)} : publication annulée.")
json.dump({"updated": int(time.time()), "p": p}, open("site/prices.json", "w"), separators=(",", ":"))
print(f"{len(p)} cours sur {len(cat)} titres")
