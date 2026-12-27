"""Écrit site/catalogue.json : actions et ETF négociés en euros. Aucune liste personnelle."""
import json, time
from commun import NOMS, PRIX, lire, meilleur
GARDE = ("common stock", "ordinary", "etp", "etf", "depositary", "adr", "gdr", "reit", "preference", "preferred", "fund", "unit")
tous = [i for i, v in lire(PRIX + "/files/last-prices.json.gz").items() if meilleur(v)]
print(len(tous), "codes négociés en euros")
def genre(r):
    return " ".join(str(r.get(k) or "") for k in ("security_type", "security_type2", "securityType", "securityType2")).strip()
out, types = [], 0
for i in range(0, len(tous), 200):
    for isin, e in (lire(NOMS + "/isin?isins=" + ",".join(tous[i:i + 200])).get("data") or {}).items():
        r = (e or {}).get("resolved") or {}
        g = genre(r)
        types += bool(g)
        if r.get("name") and any(k in g.lower() for k in GARDE):
            etf = any(k in g.lower() for k in ("etp", "etf", "fund"))
            out.append([isin, r["name"], r.get("ticker") or "", "ETF ou fonds" if etf else "Action"])
    time.sleep(.2)
if not types:
    raise SystemExit("Le service n'indique plus le type des titres : filtre à revoir.")
if len(out) < 200:
    raise SystemExit(f"Catalogue trop court ({len(out)}) : ancien catalogue conservé.")
out.sort(key=lambda c: c[1])
with open("site/catalogue.json", "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in out) + "\n]\n")
print(len(out), "titres au catalogue")
