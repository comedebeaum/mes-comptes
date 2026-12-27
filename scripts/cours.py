"""Écrit site/prices.json : titres du catalogue public (p) et cryptomonnaies cotées en euros (c)."""
import datetime, json, os, time, urllib.request
from commun import PRIX, lire, meilleur
CRYPTO = os.environ.get("URL_CRYPTO", "https://api.kraken.com/0/public/Ticker?assetVersion=1")
MONNAIES = {"USD", "GBP", "CHF", "CAD", "AUD", "JPY", "EUR", "AED", "ARS", "MXN", "BRL", "PLN"}

def simple(url):
    q = urllib.request.Request(url, headers={"User-Agent": "cours", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(q, timeout=30) as r:
        return json.loads(r.read())

def publies():
    """Derniers cours en ligne, conservés quand une source n'est pas interrogée ou ne répond pas."""
    compte, _, depot = os.environ.get("GITHUB_REPOSITORY", "").partition("/")
    url = os.environ.get("URL_PUBLIE") or (f"https://{compte}.github.io/{depot}/prices.json" if depot else "")
    try:
        return simple(url) if url else {}
    except Exception:
        return {}

def titres():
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
        raise SystemExit(f"Seulement {len(p)} cours sur {len(cat)}.")
    # Un titre sans échange récent garde son dernier cours publié, avec sa date, pendant 15 jours.
    connus, limite = set(cat), time.time() - 15 * 86400
    gardes = {i: v for i, v in (avant.get("p") or {}).items() if i in connus and i not in p and v[1] > limite}
    print(f"{len(p)} cours sur {len(cat)} titres, {len(gardes)} conservés")
    return {**gardes, **p}

def cryptos():
    """Dernier échange, ramené entre les offres d'achat et de vente actuelles : un vieil échange ne fausse pas le cours."""
    r, c, t = simple(CRYPTO), {}, int(time.time())
    if r.get("error"):
        raise SystemExit("Le service des cryptomonnaies signale une erreur.")
    for paire, x in r["result"].items():
        code, _, devise = paire.partition("/")
        if devise != "EUR" or code in MONNAIES or not code.isalnum():
            continue
        achat, vente, v, o = (float(y) for y in (x["b"][0], x["a"][0], x["c"][0], x["o"]))
        if achat > 0 and vente >= achat:
            v = min(vente, max(achat, v))
        elif not x["t"][1]:
            continue
        if v > 0:
            c[code] = [v, t, o or None]
    if "BTC" not in c or "ETH" not in c:
        raise SystemExit("Réponse inattendue du service des cryptomonnaies.")
    print(len(c), "cryptomonnaies en euros")
    return c

avant, maintenant, reussi = publies(), datetime.datetime.now(datetime.timezone.utc), False
sortie = {k: avant[k] for k in ("updated", "p", "cu", "c") if k in avant}
# La nuit et le week-end, la bourse est fermée : seules les cryptomonnaies sont relues.
ouverte = maintenant.weekday() < 5 and 6 <= maintenant.hour <= 21
taches = [("cu", "c", cryptos)]
if ouverte or not avant.get("p") or os.environ.get("GITHUB_EVENT_NAME") != "schedule":
    taches.append(("updated", "p", titres))
for date, cle, lecture in taches:
    try:
        sortie[cle] = lecture()
        sortie[date] = int(time.time())
        reussi = True
    except (SystemExit, Exception) as e:
        print(f"::warning::{'Cryptomonnaies' if cle == 'c' else 'Titres'} : {type(e).__name__} {e}")
if not reussi:
    raise SystemExit("Aucun cours reçu : derniers cours conservés.")
json.dump(sortie, open("site/prices.json", "w"), separators=(",", ":"))
