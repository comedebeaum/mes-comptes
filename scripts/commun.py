"""Accès à l'API de cours. La clé vient de la variable d'environnement SPARCERO_KEY."""
import gzip, json, os, time, urllib.request, urllib.error
PRIX = os.environ.get("URL_PRIX", "https://mifid.sparcero.com/api/1.0")
NOMS = os.environ.get("URL_NOMS", "https://mapper.sparcero.com/api/1.0")
# Places cotant en euros, par ordre de préférence
PLACES = ["XPAR", "XAMS", "XBRU", "XETR", "XMIL", "LSSI", "TGAT", "XMUN"]

def lire(url, corps=None, essais=4):
    cle = os.environ.get("SPARCERO_KEY", "").strip()
    if not cle:
        raise SystemExit("Secret SPARCERO_KEY absent.")
    h = {"Authorization": "Bearer " + cle, "Accept-Encoding": "gzip", "Content-Type": "application/json"}
    for n in range(essais):
        try:
            q = urllib.request.Request(url, json.dumps(corps).encode() if corps is not None else None, h)
            with urllib.request.urlopen(q, timeout=90) as r:
                b = r.read()
            while b[:2] == b"\x1f\x8b":
                b = gzip.decompress(b)
            return json.loads(b)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 502, 503, 504) or n == essais - 1:
                raise SystemExit(f"Erreur {e.code} du service de cours.")
            time.sleep(min(60, int(e.headers.get("Retry-After") or 5 * 2 ** n)))
        except (urllib.error.URLError, TimeoutError):
            if n == essais - 1:
                raise SystemExit("Service de cours injoignable.")
            time.sleep(5 * 2 ** n)

def meilleur(places):
    """Dernier cours en euros : la place préférée, sauf si une autre est plus fraîche de plus d'une heure."""
    c = [(m, places[m]["EUR"]) for m in PLACES if (places.get(m) or {}).get("EUR", {}).get("p")]
    if not c:
        return None
    frais = max(float(x["t"]) for _, x in c)
    return next(x for _, x in c if float(x["t"]) >= frais - 3600)
