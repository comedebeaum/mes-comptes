{
const { num, ymAdd, ymDiff, ymOf, KIND } = Calc;
const KEY = 'mes-comptes-v1', $ = (q, r = document) => r.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = '•••• €', eur = (v, d = 0) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(v) < .5 / 10 ** d ? 0 : v);
const E = (v, d) => `<span class="num">${eur(v, d)}</span>`;
const pct = (v, d = 1) => new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const sg = v => (v > 0 ? '+' : '') + eur(v), cls = v => v > .5 ? 'up' : v < -.5 ? 'down' : '';
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const now = () => today().slice(0, 7);
const moisTxt = (ym, o = { month: 'long', year: 'numeric' }) => ym ? new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 15).toLocaleDateString('fr-FR', o) : '';
const jour = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Données : uniquement dans ce navigateur ---------- */
const vide = () => ({ v: 1, theme: 'auto', discret: false, ignore: [], projets: [], projOk: false, ouverts: [], profil: {}, accounts: [], positions: [], loans: [], vehicles: [], budget: { mode: 'global', global: '', items: [] }, real: {}, income: { steps: [], bonuses: [], cadre: false, other: '', netKnown: '' }, housing: { on: false, mode: 'brut', amount: '', bail: '', charges: '', mrh: '', frais: '', patron: '50', plafond: '', value: '', rooms: '1', rent: '', share: '100', from: '', co: '', coBase: 'cout' }, tax: { status: 'seul', firstYear: '', marriage: '', separate: false, partner: '', children: '0', real: '', partnerReal: '', known: {}, capital: {} }, plan: { tout: true, reserve: 6, av: 20, immo: 20, rav: 2.6, rimmo: 3, pct: 20, invest: 50, rend: 5, infl: 2, growth: 0 }, history: [], backup: '' });
const merge = d => { const v = vide(), o = { ...v, ...d }; for (const k of ['budget', 'income', 'housing', 'tax', 'plan']) o[k] = { ...v[k], ...(d[k] || {}) }; return o; };
let S = vide(), stockage = true;
try { const r = localStorage.getItem(KEY); if (r) S = merge(JSON.parse(r)); } catch { stockage = false; }
let reelles = null; /* données réelles mises de côté pendant l'exemple */
let prices = null, catalogue = null, view = 'accueil', month = now(), sim = null, horizon = 60, taxYear = Math.max(2026, new Date().getFullYear());
const save = () => {
  if (S.accounts.length || S.vehicles.length) { const p = Calc.patrimoine(S, prices, now()), n = Math.round(p.net), b = Math.round(p.brut), h = S.history, d = today(); if (h.length && h[h.length - 1].d === d) Object.assign(h[h.length - 1], { n, b }); else h.push({ d, n, b }); if (h.length > 2000) h.splice(0, h.length - 2000); }
  if (reelles) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); stockage = true; } catch { stockage = false; toast("L'enregistrement a échoué : exporte une sauvegarde."); }
};
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2800); };
const theme = () => { if (S.theme === 'auto') { if (document.documentElement.dataset.mine) { delete document.documentElement.dataset.theme; delete document.documentElement.dataset.mine; } } else { document.documentElement.dataset.theme = S.theme; document.documentElement.dataset.mine = 1; } };

/* ---------- Formulaires ---------- */
const dlg = $('#dlg');
/* Mode discret : masque les montants affichés en gros (totaux et chiffres principaux) avant leur affichage à l'écran. */
const GROS = '.hero, .tiles b, .tv, tr.tot td, .bil .v strong';
const cacher = el => { if (S.discret) el.querySelectorAll(GROS).forEach(x => { const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, t = n.data.replace(/[+\-−]?\d[\d\s]*(,\d+)?\s*€/g, CACHE); if (t !== n.data) n.data = t; } }); };
for (const el of [$('#main'), dlg]) new MutationObserver(() => cacher(el)).observe(el, { childList: true, subtree: true });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const ferme = `<button type="button" class="gear" data-close aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
function ouvre(html) { dlg.innerHTML = html; dlg.querySelectorAll('[data-close]').forEach(b => b.onclick = () => dlg.close()); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
/* champs : {k,l,t:text|num|int|date|select|check|list,o,h,s:visible(v),r:requis} */
function form(titre, champs, val, ok, suppr, intro = '') {
  const tous = champs; champs = champs.filter(c => c.t !== 'titre');
  const v = { ...val };
  ouvre(`<form novalidate><div class="top"><h2>${esc(titre)}</h2>${ferme}</div>${intro}${tous.map(c => {
    const id = 'f-' + c.k, x = v[c.k] ?? '', h = c.h ? `<small>${esc(c.h)}</small>` : '';
    if (c.t === 'titre') return `<h3 class="gt">${esc(c.l)}</h3>${c.h ? `<p class="sm mut">${esc(c.h)}</p>` : ''}`;
    if (c.t === 'check') return `<label class="c" data-f="${c.k}"><input type="checkbox" id="${id}" ${x ? 'checked' : ''}><span>${esc(c.l)}${h ? '<br>' + h : ''}</span></label>`;
    let i;
    if (c.t === 'select') i = `<select id="${id}">${Object.entries(c.o).map(([a, b]) => `<option value="${esc(a)}" ${String(x) === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
    else if (c.t === 'date') i = `<input type="date" id="${id}" value="${esc(x)}">`;
    else i = `<input type="text" id="${id}" value="${esc(x)}" autocomplete="off" ${c.t === 'num' || c.t === 'int' ? `inputmode="${c.neg ? 'text' : 'decimal'}"` : ''} ${c.t === 'list' ? `aria-controls="${id}-r"` : ''}>${c.t === 'list' ? `<div class="res" id="${id}-r" hidden></div>` : ''}`;
    return `<label class="f" data-f="${c.k}">${esc(c.l)}${i}${h}</label>`;
  }).join('')}<div class="err" role="alert"></div><div class="acts"><button class="pill main" style="flex:1">Enregistrer</button>${suppr ? '<button type="button" class="pill bad" data-del>Supprimer</button>' : ''}</div></form>`);
  const lire = () => { for (const c of champs) { const e = document.getElementById('f-' + c.k); v[c.k] = c.t === 'check' ? e.checked : e.value.trim(); } return v; };
  const montre = () => { lire(); for (const c of champs) if (c.s) dlg.querySelector(`[data-f="${c.k}"]`).hidden = !c.s(v); };
  montre();
  const F = vise.map(k => dlg.querySelector(`[data-f="${k}"]`)).filter(f => f && !f.hidden); vise = []; F.forEach(f => f.classList.add('todo-f')); if (F[0]) F[0].scrollIntoView({ block: 'center' });
  dlg.querySelector('form').addEventListener('input', e => {
    const c = champs.find(c => 'f-' + c.k === e.target.id); if (c && c.on) { lire(); const n = c.on(v) || {}; for (const k in n) document.getElementById('f-' + k).value = n[k]; } montre(); dlg.querySelectorAll('.todo-f').forEach(f => { const x = f.querySelector('input,select'); if (x) f.classList.toggle('ok', !!x.value.trim()); });
    if (c && c.t === 'list') { const q = plat(e.target.value), r = $('#' + e.target.id + '-r'), m = q ? c.o.filter(x => plat(x).includes(q) && x !== e.target.value).slice(0, 6) : []; r.hidden = !m.length; r.innerHTML = m.map(x => `<button type="button">${esc(x)}</button>`).join(''); r.querySelectorAll('button').forEach((b, i) => b.onclick = ev => { ev.preventDefault(); e.target.value = m[i]; r.hidden = true; }); }
  });
  dlg.querySelector('form').onsubmit = e => {
    e.preventDefault(); lire(); let err = '';
    for (const c of champs) { if (c.s && !c.s(v)) continue; if (c.r && !v[c.k]) { err = `Renseigne « ${c.l} ».`; break; }
      if ((c.t === 'num' || c.t === 'int') && v[c.k] !== '') { const z = v[c.k].replace(/[\s\u202f\u00a0€%]/g, '').replace(',', '.').replace('−', '-').replace(/^\+/, ''); if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(z) || (!c.neg && +z < 0)) { err = `« ${c.l} » doit être un nombre${c.neg ? '' : ' positif'}.`; break; } v[c.k] = z; } }
    err ||= ok(v) || ''; if (err) { $('.err', dlg).textContent = err; return; }
    dlg.close(); save(); render();
  };
  if (suppr) $('[data-del]', dlg).onclick = e => { const b = e.currentTarget; if (b.dataset.sur) { suppr(); dlg.close(); save(); render(); toast('Supprimé'); } else { b.dataset.sur = 1; b.textContent = 'Confirmer la suppression'; } };
}
const plat = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const typesOpt = Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, t[0]]));
const inv = v => KIND[v.type] === 'invest';
function fCompte(a, pre = {}, suite) {
  const neuf = !a;
  form(neuf ? 'Ajouter un compte' : 'Modifier le compte', [
    { k: 'type', l: 'Type', t: 'select', o: typesOpt, on: v => { const t = TYPES[v.type]; return { rate: t[1] ?? '', cap: t[2] ?? '', capEsp: '', share: v.type === 'commun' ? '50' : '100' }; } },
    { k: 'bank', l: 'Banque, courtier ou plateforme', t: 'list', o: [...new Set([...BANQUES, ...COURTIERS, ...PLATEFORMES])], r: 1, h: "Tape les premières lettres. Tu peux aussi saisir un nom qui n'est pas proposé." },
    { k: 'name', l: 'Nom du compte (facultatif)' },
    { k: 'balance', l: 'Solde en euros', t: 'num', neg: 1, h: 'Pour un PEA ou un compte-titres : uniquement les espèces, hors titres. Pour une assurance-vie sans lignes : la valeur totale. Pour des cryptomonnaies ajoutées une par une : laisse vide.' },
    { k: 'share', l: 'Ma part en %', t: 'num', h: 'Mets 50 pour un compte commun partagé à parts égales.' },
    { k: 'remun', l: 'Espèces rémunérées, avec des intérêts versés chaque mois', t: 'check', h: 'Pour un compte-titres, seules les espèces sont rémunérées, pas les titres.', s: Calc.remunerable },
    { k: 'rate', l: 'Taux annuel brut en %', t: 'num', s: v => KIND[v.type] === 'livret' || v.remun && Calc.remunerable(v) },
    { k: 'capEsp', l: 'Montant maximum rémunéré en euros (facultatif)', t: 'num', h: 'Laisse vide s’il n’y a pas de limite.', s: v => v.remun && Calc.remunerable(v) },
    { k: 'cap', l: 'Plafond en euros', t: 'num', s: v => KIND[v.type] === 'livret' },
    { k: 'open', l: "Date d'ouverture", t: 'date', s: inv, h: "Sert au calcul de l'impôt sur le PEA (avant ou après 5 ans)." },
    { k: 'paid', l: 'Total versé en euros', t: 'num', s: v => v.type === 'pea' || v.type === 'peapme' }
  ], a || { type: 'courant', share: '100', ...pre }, v => { if (num(v.share) > 100) return 'Ta part ne peut pas dépasser 100 %.'; if (v.remun && Calc.remunerable(v) && !num(v.rate)) return 'Saisis le taux annuel des espèces rémunérées.'; if (neuf) S.accounts.push({ ...v, id: uid() }); else Object.assign(a, v); if (suite) setTimeout(suite); },
  neuf ? null : () => { S.accounts = S.accounts.filter(x => x !== a); S.positions = S.positions.filter(p => p.account !== a.id); }, !neuf && S.positions.some(p => p.account === a.id) ? '<p class="sm mut">Supprimer ce compte supprime aussi ses titres.</p>' : '');
}
function fSoldes() {
  form('Mettre à jour les soldes', S.accounts.map(a => ({ k: a.id, l: `${nomCompte(a)} · ${a.bank}`, t: 'num', neg: 1 })), Object.fromEntries(S.accounts.map(a => [a.id, a.balance])), v => { for (const a of S.accounts) a.balance = v[a.id]; });
}
const nomCompte = a => a.name || TYPES[a.type]?.[0] || 'Compte';
const prix = v => v && Math.abs(v) < 1 ? v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumSignificantDigits: 4 }) : eur(v, 2);
function fTitre(p, pre = {}) {
  const neuf = !p, cr = (p || pre).crypto;
  const cs = S.accounts.filter(a => p && p.account === a.id || (cr ? a.type === 'crypto' : inv(a) && (!pre.isin || a.type !== 'crypto')));
  if (!cs.length) { toast(cr ? "Indique d'abord où tu détiens tes cryptomonnaies." : "Ajoute d'abord un PEA ou un compte-titres."); return fCompte(null, { type: cr ? 'crypto' : 'pea' }, () => fTitre(null, pre)); }
  /* Prix d'achat, plus-value en euros et plus-value en % : en saisir un suffit, les autres s'en déduisent au cours actuel. Seul le prix d'achat est enregistré. */
  const cle = cr ? 'total' : 'pru', x = t => num(String(t ?? '').replace('−', '-')), aff = (n, d) => String(+n.toFixed(d)).replace('.', ','), affPrix = n => aff(n, n < 1 ? 8 : 4); let src = null;
  const cote = v => Calc.cours({ isin: (v.isin || '').toUpperCase().replace(/\s/g, ''), crypto: cr, manual: v.manual, forceManual: v.forceManual }, prices).v;
  const lie = k => v => {
    if (k) src = k; const q = num(v.qty), c = cote(v), val = q * c, seul = !c && q && x(v.pv) && x(v.pvp) ? x(v.pv) / x(v.pvp) * 100 : 0;
    if (src !== 'pv' && src !== 'pvp') { const co = cr ? num(v.total) : num(v.pru) * q; return val && co ? { pv: aff(val - co, 2), pvp: aff((val / co - 1) * 100, 2) } : {}; }
    if (!v[src]) return {};
    const co = seul || (src === 'pv' ? val && val - x(v.pv) : x(v.pvp) > -100 ? (val || (cr ? 0 : c)) / (1 + x(v.pvp) / 100) : 0), o = { [cle]: co > 0 ? cr ? aff(co, 2) : affPrix(co / (seul || val ? q : 1)) : '' };
    if (co > 0 && val) o[src === 'pv' ? 'pvp' : 'pv'] = src === 'pv' ? aff((val / co - 1) * 100, 2) : aff(val - co, 2);
    return o;
  };
  const ici = p || pre, dep = lie()({ ...ici }), cx = cote(ici);
  form(neuf ? `Ajouter ${cr ? 'une cryptomonnaie' : 'un titre'}` : `Modifier ${cr ? 'la cryptomonnaie' : 'le titre'}`, [
    { k: 'name', l: 'Nom', r: 1 }, ...(cr ? [] : [{ k: 'isin', l: 'Code ISIN', on: lie(), h: '12 caractères, par exemple sur ton avis d’opéré. Il permet de retrouver le cours automatiquement.' }]),
    { k: 'account', l: 'Compte', t: 'select', o: Object.fromEntries(cs.map(a => [a.id, `${nomCompte(a)} · ${a.bank}`])) },
    { k: 'qty', l: cr ? `Quantité en ${cr}` : 'Quantité', t: 'num', r: 1, on: lie(), h: cr ? 'Avec toutes les décimales affichées par ta plateforme.' : '' },
    cr ? { k: 'total', l: 'Montant total payé en euros, frais compris', t: 'num', on: lie('total'), h: 'Tu ne le connais pas ? Saisis plutôt ta plus ou moins-value ci-dessous.' } : { k: 'pru', l: "Prix d'achat moyen par titre (PRU) en euros", t: 'num', on: lie('pru'), h: 'Tu ne le connais pas ? Saisis plutôt ta plus ou moins-value ci-dessous.' },
    { k: 'pv', l: 'Ou plus ou moins-value en euros', t: 'num', neg: 1, on: lie('pv'), h: 'Pour toute la ligne, comme chez ton courtier. Mets un « - » devant une perte.' },
    { k: 'pvp', l: 'Ou plus ou moins-value en %', t: 'num', neg: 1, on: lie('pvp'), h: cx ? `Calculée au cours de ${prix(cx)}. En saisir une suffit : le prix d’achat se remplit seul.` : 'Sans cours automatique, saisis aussi le cours actuel ci-dessous, ou la plus-value en euros et en %.' },
    { k: 'manual', l: 'Cours saisi à la main en euros (facultatif)', t: 'num', on: lie(), h: 'Utilisé quand le cours automatique est absent.' },
    { k: 'forceManual', l: 'Toujours utiliser mon cours saisi', t: 'check', on: lie() }
  ], { ...(p || { ...pre, account: cs[0].id }), ...dep }, v => {
    if (!num(v[cle]) && (v.pv !== '' || v.pvp !== '')) return x(v.pvp) <= -100 && v.pvp !== '' ? 'Une perte ne peut pas atteindre 100 %.' : cote(v) ? 'Cette plus-value ne correspond pas à la valeur de la ligne : vérifie la quantité et le montant.' : 'Le cours actuel manque : saisis-le, ou indique la plus-value en euros et en %.';
    delete v.pv; delete v.pvp;
    if (cr) { if (!num(v.qty)) return 'Saisis une quantité supérieure à zéro.'; v.pru = num(v.total) ? String(num(v.total) / num(v.qty)) : ''; }
    else { v.isin = v.isin.toUpperCase().replace(/\s/g, ''); if (v.isin && !Calc.isinValide(v.isin)) return 'Ce code ISIN est invalide : vérifie les 12 caractères.'; }
    v.manualDate = v.manual ? (p && p.manual === v.manual ? p.manualDate : today()) : ''; if (neuf) S.positions.push({ ...v, id: uid() }); else Object.assign(p, v);
  }, neuf ? null : () => { S.positions = S.positions.filter(x => x !== p); });
}
const ETAT = { restaurer: 'À restaurer', moyen: 'État moyen', bon: 'Bon état', excellent: 'Excellent état' }, GENRE = { moto: 'Moto', voiture: 'Voiture', autre: 'Autre' };
const kms = x => num(x).toLocaleString('fr-FR') + ' km', sousV = v => [v.year, v.version, num(v.km) ? kms(v.km) : ''].filter(Boolean).map(esc).join(' · ');
const pt = x => (num(x) > 0 ? '+' : '') + num(x).toLocaleString('fr-FR') + ' %';
function fVehicule(v) {
  const neuf = !v;
  form(neuf ? 'Ajouter un véhicule' : 'Modifier le véhicule', [
    { k: 'type', l: 'Type', t: 'select', o: GENRE }, { k: 'name', l: 'Marque et modèle', r: 1 }, { k: 'version', l: 'Version (facultatif)', h: 'Exemples : démarrage au kick, 2 portes, boîte manuelle.' }, { k: 'year', l: 'Année du modèle', t: 'int' },
    { k: 'km', l: 'Kilométrage actuel', t: 'int' },
    { k: 'body', l: 'État de la carrosserie ou des plastiques', t: 'select', o: ETAT }, { k: 'meca', l: 'État de la mécanique', t: 'select', o: ETAT }, { k: 'cycle', l: 'État de la partie cycle', t: 'select', o: ETAT, h: 'Châssis, suspensions, freins et roues. Les trois états comptent autant dans la valeur.' },
    { k: 'price', l: "Prix d'achat en euros", t: 'num' }, { k: 'buy', l: "Date d'achat", t: 'date' }, { k: 'works', l: 'Restauration et améliorations payées en euros', t: 'num', h: 'Ajoutées au prix d’achat pour calculer la plus-value.' },
    { k: 'ins', l: 'Assurance en euros', t: 'num' }, { k: 'insPer', l: "Montant de l'assurance", t: 'select', o: { mois: 'Par mois', an: 'Par an' } },
    { k: 'kmMois', l: 'Kilomètres parcourus par mois', t: 'num', h: 'Une moyenne sur l’année.' }, { k: 'conso', l: 'Consommation en litres aux 100 km', t: 'num' }, { k: 'litre', l: 'Prix du litre de carburant en euros', t: 'num' },
    { k: 'maint', l: 'Entretien et réparations par an en euros', t: 'num' }, { k: 'other', l: 'Autres frais par an en euros', t: 'num', h: 'Garage, contrôle technique, péages.' },
    { k: 'inBudget', l: 'Ajouter ces frais à mon budget', t: 'check', h: 'Ne les saisis pas une seconde fois dans tes dépenses.' },
    { k: 'c1', l: 'Valeur à restaurer en euros', t: 'num' }, { k: 'c2', l: 'Valeur en état moyen en euros', t: 'num' }, { k: 'c3', l: 'Valeur en bon état en euros', t: 'num' }, { k: 'c4', l: 'Valeur en excellent état en euros', t: 'num' },
    { k: 'manual', l: 'Ma propre estimation en euros (facultatif)', t: 'num', h: 'Remplace le calcul selon l’état.' },
    { k: 'trendLow', l: 'Évolution par an, scénario prudent en %', t: 'num', neg: 1 }, { k: 'trend', l: 'Évolution par an, scénario central en %', t: 'num', neg: 1, h: 'Exemple : -4 si le véhicule perd 4 % par an.' }, { k: 'trendHigh', l: 'Évolution par an, scénario favorable en %', t: 'num', neg: 1 },
    { k: 'share', l: 'Ma part en %', t: 'num' }, { k: 'collection', l: 'Véhicule de collection', t: 'check' }, { k: 'count', l: 'Compter sa valeur dans mon patrimoine', t: 'check' }
  ], v || { type: 'moto', body: 'bon', meca: 'bon', cycle: 'bon', insPer: 'mois', share: '100', count: true, inBudget: true }, x => {
    if (num(x.share) > 100) return 'Ta part ne peut pas dépasser 100 %.'; if (x.year && !/^(18|19|20)\d\d$/.test(x.year)) return "Saisis l'année sur 4 chiffres.";
    if (['trendLow', 'trend', 'trendHigh'].some(k => num(x[k]) < -90 || num(x[k]) > 50)) return "L'évolution doit être comprise entre -90 et 50 % par an.";
    if (neuf) S.vehicles.push({ ...x, id: uid(), asOf: today() }); else Object.assign(v, x);
  }, neuf ? null : () => { S.vehicles = S.vehicles.filter(x => x !== v); });
}
let vh = 60;
function vVehicule(v) {
  const c = Calc.cote(v), k = Calc.investi(v), g = c - k, tl = S.accounts.filter(a => KIND[a.type] === 'livret').map(a => num(a.rate)), tx = tl.length ? Math.max(...tl) : 1.7, r = Calc.garder(v, vh, tx), fr = Calc.fraisAn(v), lo = Calc.garder(v, vh, tx, 'trendLow'), hi = Calc.garder(v, vh, tx, 'trendHigh'), an = vh / 12, H = [[12, '1 an'], [36, '3 ans'], [60, '5 ans'], [120, '10 ans']];
  const l = (n, x, cl = '') => `<tr class="${cl}"><td>${n}</td><td>${x}</td></tr>`, ma = v.buy ? ymDiff(ymOf(v.buy), now()) / 12 : 0;
  ouvre(`<div class="in"><div class="top"><div><h2>${esc(v.name)}</h2><span class="mut sm">${sousV(v)}</span></div>${ferme}</div>
  ${c ? `<div class="hero" style="font-size:44px">${eur(c)}</div>${k ? `<p><span class="${cls(g)}">${sg(Math.round(g))}</span> <span class="mut">(${g > 0 ? '+' : ''}${pct(g / k)}) par rapport aux ${eur(k)} investis</span></p>` : '<p class="mut">Saisis le prix d’achat pour voir la plus-value.</p>'}
  <div class="scroll" style="margin-top:12px"><table>${k ? l("Prix d'achat" + (v.buy ? ', ' + jour(v.buy) : ''), eur(num(v.price))) : ''}${num(v.works) ? l('Restauration et améliorations', eur(num(v.works))) : ''}${k && ma >= 1 ? l('Évolution moyenne depuis l’achat', (x => (x > 0 ? '+' : '') + pct(x) + ' par an')(Math.pow(c / k, 1 / ma) - 1)) : ''}${l('État', `Carrosserie : ${ETAT[v.body].toLowerCase()}<br>Mécanique : ${ETAT[v.meca].toLowerCase()}<br>Partie cycle : ${ETAT[v.cycle].toLowerCase()}`)}${l('Estimation', num(v.manual) ? 'la tienne' : 'au ' + jour(v.asOf))}</table></div>
  <h3 style="margin-top:26px">Valeur possible dans les prochaines années</h3><div class="seg">${H.map(([m, t]) => `<button data-h="${m}" aria-pressed="${m === vh}">${t}</button>`).join('')}</div><div class="chart" id="vc" data-l="Valeur estimée du véhicule selon trois scénarios"></div>
  <div class="scroll"><table><tr><th>Dans ${an} an${an > 1 ? 's' : ''}</th><th>Prudent</th><th>Central</th><th>Favorable</th></tr><tr><td>Par an</td><td>${pt(v.trendLow)}</td><td>${pt(v.trend)}</td><td>${pt(v.trendHigh)}</td></tr><tr class="tot"><td>Valeur</td><td>${eur(lo.val)}</td><td>${eur(r.val)}</td><td>${eur(hi.val)}</td></tr></table></div>
  <h3 style="margin-top:26px">Ce qu’il te coûte</h3>${fr.total ? `<div class="scroll"><table><tr><th></th><th>Par mois</th><th>Par an</th></tr>${[['Assurance', fr.assurance], [`Carburant${num(v.kmMois) ? ', ' + kms(num(v.kmMois) * 12) + ' par an' : ''}`, fr.essence], ['Entretien et réparations', fr.entretien], ['Autres frais', fr.autres], ['Total', fr.total]].filter((x, i) => x[1] || i === 4).map((x, i, a) => `<tr class="${i === a.length - 1 ? 'tot' : ''}"><td>${x[0]}</td><td>${eur(x[1] / 12)}</td><td>${eur(x[1])}</td></tr>`).join('')}</table></div>${num(v.km) && num(v.kmMois) ? `<p class="sm mut" style="margin-top:8px">Il aurait environ ${kms(num(v.km) + num(v.kmMois) * vh)} dans ${an} an${an > 1 ? 's' : ''}.</p>` : ''}` : '<p class="mut">Ajoute l’assurance, le carburant et l’entretien avec « Modifier ».</p>'}
  ${num(v.kmMois) && !fr.essence ? '<p class="mut">Le carburant n’est pas compté : ajoute la consommation et le prix du litre.</p>' : ''}
  <div class="box"><h3>Garder ou vendre ?</h3><div class="scroll"><table>${l('Garder : valeur centrale', eur(r.val))}${l(`Vendre : argent et frais évités, placés à ${tx.toLocaleString('fr-FR')} %`, eur(r.place))}${l(r.ecart >= 0 ? 'Avantage à garder' : 'Coût de le garder', eur(Math.abs(r.ecart)), 'tot')}</table></div><p class="sm mut" style="margin-top:8px">${r.ecart >= 0 ? 'Dans le scénario central, le garder serait plus rentable.' : 'Dans le scénario central, le vendre serait plus rentable. C’est aussi le prix du plaisir de l’utiliser.'}${fr.total ? '' : ' Ajoute tes frais annuels pour un résultat réaliste.'}</p></div>
  ${v.collection ? `<div class="note">${c > 5000 ? `Vendu ce prix, un véhicule de collection peut être soumis à une taxe d’environ ${eur(c * .065)} (6,5 % du prix), ou, au choix, à l’impôt sur la plus-value.` : 'Un véhicule de collection vendu 5 000 € ou moins n’est pas taxé.'} <a href="https://www.economie.gouv.fr/particuliers/vente-objet-precieux-fiscalite-taxe" target="_blank" rel="noreferrer">Règles officielles</a></div>` : ''}` : '<p>Aucune valeur pour cet état. Touche « Modifier » pour saisir ton estimation.</p>'}
  ${v.source ? `<p class="sm mut" style="margin-top:14px">${esc(v.source)}</p>` : ''}<p class="sm mut" style="margin-top:8px">Ces valeurs sont des estimations, et l’avenir n’est qu’une hypothèse.</p>
  <div class="acts"><button class="pill main wide" id="ve">Modifier</button></div></div>`);
  $('#ve').onclick = () => { vise = champsVides('vehicule:' + v.id); fVehicule(v); }; dlg.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const y = dlg.scrollTop; vh = +b.dataset.h; vVehicule(v); dlg.scrollTop = y; });
  if (c) { const n = vh <= 36 ? vh : vh / 12, p = vh / n, ix = [...Array(n + 1).keys()], s = k => ix.map(i => Calc.cotePrevue(v, i * p, k)); courbe($('#vc'), [{ n: 'Prudent', c: 'var(--mut)', dash: 1, pts: s('trendLow') }, { n: 'Favorable', c: 'var(--mut)', dash: 1, pts: s('trendHigh') }, { n: 'Central', c: 'var(--s1)', pts: s('trend') }], ix.map(i => { const m = ymAdd(now(), i * p); return { s: moisTxt(m, { month: 'short', year: 'numeric' }), l: moisTxt(m) }; }), 210); }
}
/* Fiche : modèles et estimations préparés à part. Ne touche à aucune autre donnée. */
const EXTRA = ['version', 'conso', 'litre'], COTES = ['c1', 'c2', 'c3', 'c4', 'trendLow', 'trend', 'trendHigh', 'source', 'asOf'];
function lisFiche(t) {
  const f = JSON.parse(t); if (f.app !== 'mes-comptes-fiche' || !Array.isArray(f.vehicles || []) || (f.vehicles || []).length > 100 || !f.vehicles && !f.housing) throw 0; let n = 0, m = 0;
  for (const x of f.vehicles || []) {
    const o = {}; for (const k of ['ref', 'type', 'name', 'year', ...EXTRA, ...COTES]) o[k] = typeof x[k] === 'string' || typeof x[k] === 'number' ? String(x[k]).slice(0, 600) : ''; if (!o.name) continue; if (!GENRE[o.type]) o.type = 'autre'; if (!/^\d{4}-\d\d-\d\d$/.test(o.asOf)) o.asOf = today();
    const a = o.ref && S.vehicles.find(v => v.ref === o.ref); if (a) { for (const k of COTES) a[k] = o[k]; m++; } else { S.vehicles.push({ ...o, id: uid(), body: 'bon', meca: 'bon', cycle: 'bon', km: '', price: '', buy: '', works: '', ins: '', insPer: 'mois', kmMois: '', maint: '', other: '', manual: '', share: '100', collection: x.collection === true, count: true, inBudget: true }); n++; }
  }
  return [n, m, f.housing && typeof f.housing === 'object' ? f.housing : null];
}
function fiche() {
  ouvre(`<form><div class="top"><h2>Importer une fiche</h2>${ferme}</div><p>Une fiche ajoute des véhicules ou prépare tes réponses pour ton logement. Ce que tu as déjà saisi ne change pas sans ton accord.</p><label class="f">Fichier<br><input type="file" id="fi" style="margin-top:10px"></label><div class="err" role="alert"></div><div class="acts"><button class="pill main wide">Importer</button></div></form>`);
  $('form', dlg).onsubmit = async e => { e.preventDefault(); const f = $('#fi').files[0]; if (!f) return $('.err', dlg).textContent = 'Choisis un fichier.'; try { const [n, m, h] = lisFiche(await f.text()); dlg.close(); save(); render(); if (h) setTimeout(() => fFicheLogement(h)); if (n || m) toast(`${n} ajouté${n > 1 ? 's' : ''}, ${m} mis à jour`); } catch { $('.err', dlg).textContent = 'Ce fichier n’est pas une fiche valide.'; } };
}
function fPret(l) {
  const neuf = !l;
  form(neuf ? 'Ajouter un emprunt' : "Modifier l'emprunt", [
    { k: 'type', l: 'Type', t: 'select', o: PRETS }, { k: 'name', l: 'Nom (facultatif)' }, { k: 'amount', l: 'Montant emprunté en euros', t: 'num', r: 1 },
    { k: 'start', l: 'Date de la première échéance', t: 'date', r: 1, h: 'Passée ou future.' }, { k: 'months', l: 'Durée totale en mois', t: 'int', r: 1, h: '20 ans = 240 mois. Différé compris.' },
    { k: 'rate', l: 'Taux annuel hors assurance en %', t: 'num' }, { k: 'ins', l: "Taux annuel de l'assurance en %", t: 'num', h: 'Calculé sur le montant emprunté. Laisse vide si tu ne le connais pas et saisis ta mensualité.' },
    { k: 'mens', l: 'Mensualité réelle en euros (facultatif)', t: 'num', h: `Celle de ton relevé ou de ton tableau d’amortissement, pour le prêt entier. Elle remplace le calcul de l’application${l && Calc.echeancier(l).theo ? `, qui donne ${eur(Calc.echeancier(l).theo, 2)}` : ''}.` },
    { k: 'mensAss', l: 'Assurance du prêt comprise dans cette mensualité ?', t: 'select', o: { oui: 'Oui', non: 'Non, elle est prélevée à part' }, s: v => num(v.mens) > 0, h: 'Si elle est à part, saisis son taux ci-dessus pour la compter en plus. Si elle est comprise et que tu ne connais pas son taux, laisse-le vide.' },
    { k: 'defer', l: 'Différé en mois', t: 'int' }, { k: 'deferType', l: 'Type de différé', t: 'select', o: { partiel: 'Partiel : intérêts payés chaque mois', total: 'Total : intérêts ajoutés au capital' }, s: v => num(v.defer) > 0 },
    { k: 'share', l: 'Ma part en %', t: 'num' }, { k: 'asset', l: 'Valeur du bien financé en euros (facultatif)', t: 'num', h: "Compte dans ton patrimoine à partir de la première échéance. L'écart avec l'emprunt est traité comme ton apport." },
    { k: 'cashIn', l: "L'argent est versé sur mon compte courant", t: 'check', h: 'Pris en compte dans les prévisions si l’emprunt est futur.', s: v => !num(v.asset) }
  ], l || { type: 'immo', share: '100', deferType: 'partiel', start: today() }, v => { if (num(v.months) < 1 || num(v.months) > 600 || num(v.months) % 1) return 'La durée doit être un nombre entier entre 1 et 600 mois.'; if (num(v.defer) >= num(v.months)) return 'Le différé doit être plus court que la durée totale.'; if (Calc.echeancier(v).ignoree) return 'Cette mensualité ne suffit pas à payer les intérêts : vérifie le montant, le taux et la mensualité.'; if (neuf) S.loans.push({ ...v, id: uid() }); else Object.assign(l, v); }, neuf ? null : () => { S.loans = S.loans.filter(x => x !== l); });
}
function fPoste(p) {
  const neuf = !p;
  form(neuf ? 'Ajouter une dépense' : 'Modifier la dépense', [
    { k: 'name', l: 'Nom', r: 1 }, { k: 'cat', l: 'Catégorie', t: 'select', o: Object.fromEntries(CATS.map(c => [c, c])) }, { k: 'amount', l: 'Montant total en euros', t: 'num', r: 1 }, { k: 'freq', l: 'Fréquence', t: 'select', o: { mois: 'Tous les mois', trimestre: 'Tous les trimestres', semestre: 'Tous les six mois', an: 'Tous les ans' } },
    { k: 'share', l: 'Ma part en %', t: 'num' }, { k: 'start', l: 'Début (facultatif)', t: 'date' }, { k: 'end', l: 'Fin (facultatif)', t: 'date' }
  ], p || { cat: 'Courses', freq: 'mois', share: '100' }, v => { if (v.start && v.end && v.end < v.start) return 'La fin doit être après le début.'; if (neuf) S.budget.items.push({ ...v, id: uid() }); else Object.assign(p, v); }, neuf ? null : () => { S.budget.items = S.budget.items.filter(x => x !== p); });
}
/* Nombre saisi librement : texte normalisé, '' si vide, null si illisible. */
const nb = t => { const z = String(t).replace(/[\s\u202f\u00a0€%]/g, '').replace(',', '.'); return z === '' ? '' : /^\d*\.?\d+$|^\d+\.$/.test(z) ? z : null; };
const FQ = { mois: 'par mois', trimestre: 'par trimestre', semestre: 'par semestre', an: 'par an' };
const estLoyer = i => plat(i.name).trim() === 'loyer';
function guide() {
  const loge = S.housing.on, vus = new Set(), fv = Calc.fraisVehicules(S); let pas = 0, paye = loge ? 'employeur' : S.budget.items.some(estLoyer) ? 'moi' : '';
  const etapes = GUIDE.map(([titre, cat, l]) => ({ titre, cat, l: l.map(([name, c, freq]) => { const x = S.budget.items.find(i => !vus.has(i) && Calc.posteActif(i, month) && plat(i.name).trim() === plat(name)); if (x) vus.add(x); return { x, name, cat: c, amount: x?.amount ?? '', freq: x?.freq || freq, share: x?.share || '100' }; }) }));
  for (const x of S.budget.items) if (!vus.has(x) && Calc.posteActif(x, month)) (etapes.find(e => e.l.some(r => r.cat === x.cat)) || etapes[4]).l.push({ x, name: x.name, cat: x.cat, amount: x.amount, freq: x.freq, share: x.share || '100', libre: 1 });
  const cache = (e, r) => e === etapes[0] && r.name === 'Loyer' && !r.libre && paye !== 'moi';
  const total = () => etapes.reduce((t, e) => t + e.l.reduce((u, r) => u + (cache(e, r) ? 0 : Calc.posteMois({ ...r, amount: nb(r.amount) || 0, share: nb(r.share) ?? 100 })), 0), fv);
  const lire = () => { const e = etapes[pas]; if (!e) return ''; let err = ''; e.l.forEach((r, i) => { const f = dlg.querySelector(`[data-r="${i}"]`); if (!f) return; for (const k of ['name', 'amount', 'freq', 'share']) { const c = f.querySelector(`[data-k="${k}"]`); if (c) r[k] = c.value.trim(); } if (nb(r.amount) === null) err ||= `Le montant de « ${r.name || 'la dépense ajoutée'} » n'est pas un nombre.`; else if (nb(r.share) === null || num(nb(r.share)) > 100) err ||= `Ta part pour « ${r.name} » doit être comprise entre 0 et 100 %.`; else if (r.libre && num(nb(r.amount)) && !r.name) err ||= 'Donne un nom à la dépense ajoutée.'; }); return err; };
  /* Chaque étape est enregistrée : fermer la fenêtre ne fait rien perdre. */
  const garde = e => { for (const r of e.l) { const a = nb(r.amount), ok = num(a) > 0 && !cache(e, r); if (ok) { const v = { name: r.name, cat: r.cat, amount: a, freq: r.freq, share: nb(r.share) === '' ? '100' : nb(r.share) }; if (r.x) Object.assign(r.x, v); else S.budget.items.push(r.x = { ...v, start: '', end: '', id: uid() }); } else if (r.x) { S.budget.items = S.budget.items.filter(i => i !== r.x); r.x = null; } } save(); };
  const champ = (r, i) => `<div class="gd" data-r="${i}">${r.libre ? `<input data-k="name" value="${esc(r.name)}" placeholder="Nom de la dépense" aria-label="Nom de la dépense">` : `<strong>${esc(r.name)}</strong>`}<div><input data-k="amount" inputmode="decimal" value="${esc(String(r.amount).replace('.', ','))}" placeholder="0 €" aria-label="Montant en euros, ${esc(r.name)}"><select data-k="freq" aria-label="Fréquence, ${esc(r.name)}">${Object.entries(FQ).map(([k, l]) => `<option value="${k}" ${k === r.freq ? 'selected' : ''}>${l}</option>`).join('')}</select><label><input data-k="share" inputmode="decimal" value="${esc(String(r.share).replace('.', ','))}" aria-label="Ma part en %, ${esc(r.name)}"> %</label></div></div>`;
  const montre = () => {
    const fin = pas === etapes.length, e = etapes[pas];
    const cats = {}; if (fin) { for (const t of etapes) for (const r of t.l) { const m = cache(t, r) ? 0 : Calc.posteMois({ ...r, amount: nb(r.amount) || 0, share: nb(r.share) === '' ? 100 : nb(r.share) }); if (m) cats[r.cat] = (cats[r.cat] || 0) + m; } if (fv) cats['Véhicules'] = (cats['Véhicules'] || 0) + fv; }
    ouvre(`<form novalidate><div class="top"><div><h2>${fin ? 'Ton budget du mois' : e.titre}</h2><span class="mut sm">${fin ? 'Récapitulatif' : `Étape ${pas + 1} sur ${etapes.length}`}</span></div>${ferme}</div>
    ${fin ? `<div class="scroll"><table>${Object.entries(cats).map(([c, m]) => `<tr><td>${c}</td><td>${eur(m, 2)}</td></tr>`).join('')}<tr class="tot"><td>Total par mois</td><td>${eur(total(), 2)}</td></tr></table></div><p class="sm mut" style="margin-top:12px">Ces montants sont repris automatiquement chaque mois. Les dépenses trimestrielles ou annuelles sont réparties sur chaque mois.</p>${S.budget.mode === 'global' && num(S.budget.global) ? `<div class="note">Ce détail remplace ton budget global de ${eur(num(S.budget.global))}. Tu peux revenir au budget global à tout moment.</div>` : ''}${paye === 'employeur' ? `<div class="note">${loge ? 'Ton loyer est déjà déduit de ton salaire : il n’est pas dans ce total.' : 'Dernière étape ensuite : le loyer déduit de ton salaire brut.'}</div>` : ''}`
    : `<p class="mut">${pas ? 'Montant, fréquence, puis ta part en %.' : 'Indique le montant total, la fréquence, puis ta part : 50 % si vous partagez à deux.'} Laisse vide ce qui ne te concerne pas.</p>${!pas ? (loge ? '<div class="note">Ton loyer est déjà déduit de ton salaire brut ou net. Il n’est donc pas demandé ici, et il est retiré de tes dépenses s’il y figurait.</div>' : `<label class="f">Qui paie ton loyer ?<select id="g-l"><option value="">Je n’ai pas de loyer</option><option value="employeur" ${paye === 'employeur' ? 'selected' : ''}>Mon employeur, il est déduit de mon salaire</option><option value="moi" ${paye === 'moi' ? 'selected' : ''}>Moi, sur mon compte</option></select></label>`) : ''}${pas === 2 && fv ? `<div class="note">Les frais de tes véhicules sont déjà comptés : ${eur(fv)} par mois.</div>` : ''}
    ${e.l.map((r, i) => cache(e, r) ? '' : champ(r, i)).join('')}<div class="acts"><button type="button" class="pill" id="g-p">Ajouter une autre dépense</button></div><p style="margin-top:16px">Total : <strong id="g-t">${eur(total(), 2)}</strong> par mois</p>`}
    <div class="err" role="alert"></div><div class="acts">${pas ? '<button type="button" class="pill" id="g-r">Retour</button>' : ''}<button class="pill main" style="flex:1">${fin ? 'Terminer' : 'Suivant'}</button></div></form>`);
    const f = $('form', dlg);
    f.oninput = ev => { if (ev.target.id === 'g-l') { lire(); paye = ev.target.value; montre(); return; } lire(); if (!fin) $('#g-t').textContent = eur(total(), 2); };
    f.onsubmit = ev => { ev.preventDefault(); if (fin) { S.budget.mode = 'cat'; save(); dlg.close(); render(1); toast('Budget enregistré'); if (paye === 'employeur' && !loge) setTimeout(fLogement); return; } const err = lire(); if (err) { $('.err', dlg).textContent = err; return; } garde(e); pas++; montre(); };
    if ($('#g-r')) $('#g-r').onclick = () => { lire(); pas--; montre(); };
    if ($('#g-p')) $('#g-p').onclick = () => { lire(); e.l.push({ name: '', cat: e.cat, amount: '', freq: 'mois', share: '100', libre: 1 }); const y = dlg.scrollTop; montre(); dlg.scrollTop = y + 90; dlg.querySelector('.gd:last-of-type [data-k=name]')?.focus(); };
  };
  montre(); dlg.addEventListener('close', () => render(), { once: true });
}
function fReel() {
  const cat = S.budget.mode === 'cat', deja = S.real[month], prevu = {};
  if (cat) { for (const i of S.budget.items) if (Calc.posteActif(i, month)) prevu[i.cat] = (prevu[i.cat] || 0) + Calc.posteMois(i); const fv = Calc.fraisVehicules(S); if (fv) prevu['Véhicules'] = (prevu['Véhicules'] || 0) + fv; }
  const cur = deja || Object.fromEntries(FIXES.filter(c => prevu[c]).map(c => [c, String(Calc.R2(prevu[c]))]));
  form('Dépenses réelles', cat ? CATS.map(c => ({ k: c, l: c, t: 'num', h: prevu[c] ? `Prévu : ${eur(prevu[c], 2)}` : '' })) : [{ k: 'total', l: 'Total dépensé en euros', t: 'num' }], cur, v => { const o = {}; for (const k in v) if (v[k] !== '') o[k] = v[k]; if (Object.keys(o).length) S.real[month] = o; else delete S.real[month]; }, null, `<p class="mut">${esc(moisTxt(month))}. Hors mensualités d'emprunt${cat ? '' : ' et hors épargne'}.${cat && !deja && Object.keys(cur).length ? ' Les dépenses fixes sont déjà remplies avec les montants prévus : corrige celles qui ont changé.' : ''}</p>`);
}
/* « 30.000 » ou « 30,000 » saisi pour un salaire annuel : trente mille. */
const milliers = t => { const z = String(t).trim(); return /^\d{1,3}[.,]\d{3}$/.test(z) ? z.replace(/[.,]/, '') : t; };
function fSalaire(e) {
  const neuf = !e;
  form(neuf ? 'Ajouter un salaire' : 'Modifier le salaire', [{ k: 'gross', l: 'Brut annuel hors primes, en euros', t: 'num', r: 1, h: 'Pour une année complète. Exemple : 30000.' }, { k: 'from', l: 'Applicable à partir du', t: 'date', r: 1, h: "Ajoute une ligne à chaque augmentation, passée ou future. Pour ton premier salaire, indique ta date d'embauche." }], e || { from: today().slice(0, 4) + '-01-01' }, v => { v.gross = milliers(v.gross); if (num(v.gross) < 1000) return 'Saisis le brut annuel en entier : 30000, et non 30.'; if (neuf) S.income.steps.push({ ...v, id: uid() }); else Object.assign(e, v); }, neuf ? null : () => { S.income.steps = S.income.steps.filter(x => x !== e); });
}
function fPrime(b) {
  const neuf = !b;
  form(neuf ? 'Ajouter une prime' : 'Modifier la prime', [{ k: 'name', l: 'Nom', r: 1 }, { k: 'gross', l: 'Montant brut en euros', t: 'num', r: 1 }, { k: 'date', l: 'Date de versement', t: 'date', r: 1 }, { k: 'yearly', l: 'Versée chaque année au même mois', t: 'check' }], b || { date: today() }, v => { if (neuf) S.income.bonuses.push({ ...v, id: uid() }); else Object.assign(b, v); }, neuf ? null : () => { S.income.bonuses = S.income.bonuses.filter(x => x !== b); });
}
const fPaie = () => form('Fiche de paie', [{ k: 'cadre', l: 'Je suis cadre', t: 'check' }, { k: 'other', l: 'Autres retenues par mois en euros', t: 'num', h: 'Mutuelle, titres-restaurant, prévoyance.' }, { k: 'netKnown', l: 'Mon net mensuel avant impôt, hors prime (facultatif)', t: 'num', h: "Remplace l'estimation du net si tu connais le chiffre exact. L'impôt reste calculé sur l'estimation." }], S.income, v => { Object.assign(S.income, v); });
/* Tableau de carrière : une ligne par année, un salaire à côté. Une année vide garde le salaire précédent. */
function carriere() {
  const an = +today().slice(0, 4), st = S.income.steps.slice().sort((a, b) => a.from < b.from ? -1 : 1), mois = st.length > 1 ? st[st.length - 1].from.slice(5, 7) : '01', R = [];
  const deb = Math.min(an, st.length ? +st[0].from.slice(0, 4) : an); let fin = Math.max(an + 10, st.length ? +st[st.length - 1].from.slice(0, 4) : 0);
  const ajoute = (a, b) => { for (let y = a; y <= b; y++) { const l = st.filter(e => +e.from.slice(0, 4) === y); if (l.length) for (const e of l) R.push({ y, e, gross: e.gross, m: e.from.slice(5, 7) }); else R.push({ y, gross: '', m: mois }); } };
  ajoute(deb, fin);
  const MO = [...Array(12).keys()].map(i => [String(i + 1).padStart(2, '0'), new Date(2026, i, 1).toLocaleDateString('fr-FR', { month: 'short' })]);
  const lire = () => R.forEach((r, i) => { const f = dlg.querySelector(`[data-r="${i}"]`); r.gross = $('input', f).value.trim(); r.m = $('select', f).value; });
  const evol = () => { let av = 0; R.forEach((r, i) => { const v = num(nb(milliers(r.gross))), e = dlg.querySelector(`[data-r="${i}"] small`), x = $('input', dlg.querySelector(`[data-r="${i}"]`)); x.placeholder = av ? Math.round(av).toLocaleString('fr-FR') : 'Brut annuel'; e.textContent = v && av ? (v >= av ? '+' : '') + pct(v / av - 1) : ''; e.className = v && av ? cls(v - av) : ''; if (v) av = v; }); };
  const montre = () => {
    ouvre(`<form novalidate><div class="top"><h2>Mon évolution de salaire</h2>${ferme}</div><p class="mut">Pour chaque année, saisis ton salaire brut annuel hors primes et le mois où il commence. Laisse vide si le salaire ne change pas.</p>
    <div class="ca ch sm mut"><span>Année</span><span>Brut par an</span><span>À partir de</span></div>${R.map((r, i) => `<div class="ca" data-r="${i}"><strong>${r.y}<small></small></strong><input inputmode="decimal" value="${esc(String(r.gross).replace('.', ','))}" aria-label="Salaire brut annuel en ${r.y}"><select aria-label="Mois de début en ${r.y}">${MO.map(([k, l]) => `<option value="${k}" ${k === r.m ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}
    <div class="acts"><button type="button" class="pill" id="c-p">Ajouter 5 années</button></div><div class="err" role="alert"></div><div class="acts"><button class="pill main wide">Enregistrer</button></div></form>`);
    evol(); const f = $('form', dlg); f.oninput = () => { lire(); evol(); };
    $('#c-p').onclick = () => { lire(); ajoute(fin + 1, fin += 5); const y = dlg.scrollTop; montre(); dlg.scrollTop = y; };
    f.onsubmit = e => {
      e.preventDefault(); lire(); const er = t => { $('.err', dlg).textContent = t; };
      for (const r of R) { const g = nb(milliers(r.gross)); if (g === null) return er(`Le salaire de ${r.y} n'est pas un nombre.`); if (num(g) && num(g) < 1000) return er(`Le salaire de ${r.y} semble trop bas. Saisis le montant complet, par exemple 30 000 et non 30.`); }
      if (!R.some(r => num(nb(milliers(r.gross))))) return er('Saisis au moins un salaire.');
      S.income.steps = R.filter(r => num(nb(milliers(r.gross)))).map(r => ({ ...(r.e || { id: uid() }), gross: nb(milliers(r.gross)), from: r.e && r.e.from.slice(5, 7) === r.m ? r.e.from : `${r.y}-${r.m}-01` }));
      dlg.close(); save(); render(); toast('Évolution enregistrée');
    };
  };
  montre();
}
const PARTAGE = [{ k: 'co', l: 'Part payée par la personne qui vit avec moi, en %', t: 'num', h: 'Mets 50 pour un partage à parts égales. Vide ou 0 : pas de partage.' }, { k: 'coBase', l: 'Cette part est calculée sur', t: 'select', o: { cout: 'Le coût réel, une fois l’avantage déduit', loyer: 'Le loyer demandé par le propriétaire' } }];
const fPartage = () => form('Partager le loyer', PARTAGE, { co: S.housing.co || '50', coBase: S.housing.coBase || 'cout' }, v => { if (num(v.co) > 100) return 'La part ne peut pas dépasser 100 %.'; Object.assign(S.housing, v); }, null, '<p class="mut">La retenue reste entière sur ton salaire. La part de l’autre personne est ajoutée à ce qu’il te reste chaque mois.</p>');
const calcLogement = hm => Calc.logement(S, hm);
const fLogement = () => form('Avantage logement', [
  { k: 'on', l: 'Mon employeur me loge', t: 'check' }, { k: 'from', l: 'Depuis le', t: 'date', s: v => v.on },
  { k: 'mode', l: 'Comment le logement est-il payé ?', t: 'select', o: { echange: 'Loyer payé par l’employeur contre une baisse du brut', brut: 'Montant fixe retiré de mon salaire brut', net: 'Montant fixe retiré de mon salaire net', gratuit: 'Rien n’est retiré' }, s: v => v.on },
  { k: 'amount', l: 'Montant retiré chaque mois en euros', t: 'num', s: v => v.on && (v.mode === 'brut' || v.mode === 'net') },
  { k: 'bail', l: 'Loyer payé au propriétaire, par mois en euros', t: 'num', s: v => v.on && v.mode === 'echange', h: 'Hors provisions pour charges.' },
  { k: 'charges', l: 'Provisions pour charges, par mois en euros', t: 'num', s: v => v.on && v.mode === 'echange' },
  { k: 'mrh', l: 'Assurance habitation, par mois en euros', t: 'num', s: v => v.on && v.mode === 'echange' },
  { k: 'frais', l: 'Frais de service en %', t: 'num', s: v => v.on && v.mode === 'echange', h: "Appliqués au loyer et à l'assurance." },
  { k: 'patron', l: 'Taux forfaitaire de cotisations patronales en %', t: 'num', s: v => v.on && v.mode === 'echange', h: 'Taux utilisé par ton employeur dans son simulateur.' },
  { k: 'value', l: 'Avantage en nature sur ma fiche de paie, par mois en euros', t: 'num', s: v => v.on, h: "Laisse vide pour utiliser le forfait officiel 2026. Mets 0 si aucune ligne « avantage en nature » n'apparaît." },
  { k: 'rooms', l: 'Nombre de pièces principales', t: 'int', s: v => v.on && v.value === '', h: 'Séjour et chambres, sans cuisine ni salle de bains.' },
  { k: 'plafond', l: 'Baisse maximale autorisée, en % du brut (facultatif)', t: 'num', s: v => v.on && (v.mode === 'brut' || v.mode === 'echange') },
  { k: 'rent', l: 'Loyer mensuel sans cet avantage, en euros', t: 'num', s: v => v.on, h: 'Loyer, charges et assurance du même logement loué par toi. Laisse vide si c’est le même loyer que ci-dessus.' },
  { k: 'share', l: 'Ma part de ce loyer en %', t: 'num', s: v => v.on && !num(v.co), h: 'Laisse 100 pour comparer le coût total du logement dans les deux cas.' },
  ...PARTAGE.map(c => ({ ...c, s: v => v.on && (c.k === 'co' || num(v.co) > 0) }))
], S.housing.on ? S.housing : { ...S.housing, on: true, mode: S.housing.amount ? S.housing.mode : 'echange' }, v => { if (v.on && num(v.co) > 100) return 'La part ne peut pas dépasser 100 %.'; if (v.on && num(v.share) > 100) return 'Ta part ne peut pas dépasser 100 %.'; if (v.mode === 'gratuit' || v.mode === 'echange') v.amount = ''; if (v.on && v.mode === 'echange' && !num(v.rent)) v.rent = String(Calc.R2(num(v.bail) + num(v.charges) + num(v.mrh)) || ''); Object.assign(S.housing, v); });
/* Fiche logement : les réponses sont préremplies, rien n'est enregistré avant la validation. Une valeur déjà saisie passe avant celle de la fiche. */
function fFicheLogement(f) {
  const h = S.housing, sal = S.income.steps.length, txt = (o, k) => ['string', 'number'].includes(typeof o?.[k]) ? String(o[k]).slice(0, 300) : '', K = ['from', 'bail', 'charges', 'mrh', 'frais', 'rooms', 'rent', 'co'], val = { gross: txt(f, 'gross'), salFrom: txt(f, 'salFrom') || today().slice(0, 4) + '-01-01', cadre: !!(S.income.cadre || f.cadre && !sal) };
  for (const k of K) val[k] = h.on && h[k] ? h[k] : txt(f, k);
  const ch = {}; for (const [k, l] of Object.entries(f.fraisChoix || {})) ch[k] = String(l).slice(0, 120); if (!(val.frais in ch)) ch[val.frais] = val.frais ? val.frais + ' %' : 'Je ne sais pas encore';
  const a = (k, t) => [t, txt(f.notes, k), h.on && h[k] && txt(f, k) && h[k] !== txt(f, k) ? `La fiche propose : ${txt(f, k)}.` : ''].filter(Boolean).join(' ');
  form('Mon logement', [
    ...(sal ? [] : [{ k: 'gross', l: 'Ton salaire brut par an, hors primes, en euros', t: 'num', r: 1, h: a('gross', '') }, { k: 'salFrom', l: 'Depuis quand as-tu ce salaire ?', t: 'date', r: 1, h: a('salFrom', '') }]),
    ...(f.cadre ? [{ k: 'cadre', l: 'Je suis cadre', t: 'check' }] : []),
    { k: 'from', l: 'Date d’entrée dans le logement', t: 'date', h: a('from', 'Laisse vide si tu y habites déjà.') },
    { k: 'bail', l: 'Loyer demandé par le propriétaire, par mois en euros', t: 'num', r: 1, h: a('bail', '') },
    { k: 'charges', l: 'Charges payées en plus de ce loyer, par mois en euros', t: 'num', h: a('charges', '') },
    { k: 'mrh', l: 'Assurance habitation, par mois en euros', t: 'num', h: a('mrh', '') },
    { k: 'frais', l: 'Qui a trouvé le logement ?', t: 'select', o: ch, h: a('frais', 'Cela fixe les frais de service.') },
    { k: 'rooms', l: 'Nombre de pièces, sans la cuisine ni la salle de bains', t: 'int', r: 1, h: a('rooms', '') },
    { k: 'rent', l: 'Ce que tu paierais sans ton employeur, par mois en euros', t: 'num', h: a('rent', 'Laisse vide pour reprendre le loyer, les charges et l’assurance ci-dessus.') },
    { ...PARTAGE[0], h: a('co', PARTAGE[0].h) }
  ], val, v => {
    if (!num(v.rooms)) return 'Indique au moins une pièce.'; if (num(v.co) > 100) return 'La part ne peut pas dépasser 100 %.';
    if (f.cadre) S.income.cadre = v.cadre;
    if (!sal) S.income.steps.push({ id: uid(), gross: v.gross, from: v.salFrom });
    const x = { on: true, mode: 'echange', amount: '' }; for (const k of K) x[k] = v[k];
    for (const k of ['patron', 'plafond', 'coBase']) x[k] = h.on && h[k] ? h[k] : txt(f, k) || h[k];
    x.rent ||= String(Calc.R2(num(v.bail) + num(v.charges) + num(v.mrh))); Object.assign(h, x); view = 'budget'; month = now(); toast('Logement enregistré');
  }, null, `<p class="mut">${h.on ? 'Tes réponses déjà saisies sont conservées. La fiche complète seulement ce qui manque.' : 'Tout est prérempli. Vérifie chaque réponse, corrige si besoin, puis enregistre.'}</p>`);
}
const fImpot = () => form('Situation fiscale', [
  { k: 'firstYear', l: 'Première année de revenus déclarée seul', t: 'int', h: 'Exemple : 2026 si tu déclares seul en 2027. Avant, tu es considéré comme rattaché à tes parents.' },
  { k: 'status', l: 'Situation actuelle', t: 'select', o: { seul: 'Célibataire', marie: 'Marié ou pacsé' } }, { k: 'marriage', l: 'Date de mariage prévue', t: 'date', s: v => v.status !== 'marie' },
  { k: 'partner', l: 'Revenu annuel net imposable du conjoint, en euros', t: 'num', s: v => v.status === 'marie' || v.marriage, h: 'Une gratification de stage est exonérée jusqu’au SMIC annuel (21 622 € pour 2025) : saisis seulement la part imposable.' },
  { k: 'children', l: 'Enfants à charge', t: 'int' }, { k: 'real', l: 'Mes frais réels par an en euros', t: 'num', h: "Laisse vide pour l'abattement automatique de 10 %." }, { k: 'partnerReal', l: 'Frais réels du conjoint par an en euros', t: 'num', s: v => v.status === 'marie' || v.marriage }
], S.tax, v => { if (v.firstYear && !/^20\d\d$/.test(v.firstYear)) return "Saisis l'année sur 4 chiffres."; Object.assign(S.tax, v); });
function fRevenus(y) {
  const c = S.tax.capital[y] || {};
  form('Revenus ' + y, [{ k: 'known', l: 'Salaire net imposable exact en euros (facultatif)', t: 'num', h: 'Cumul annuel indiqué sur ta fiche de paie de décembre.' }, { k: 'div', l: 'Dividendes du compte-titres en euros', t: 'num' }, { k: 'gain', l: 'Plus-values réalisées sur compte-titres en euros', t: 'num', h: 'Nettes des moins-values. Uniquement les titres vendus.' }, { k: 'crypto', l: 'Plus-values réalisées sur cryptomonnaies en euros', t: 'num', h: 'Nettes des pertes de l’année. Laisse vide si tes ventes de l’année ne dépassent pas 305 €.' }, { k: 'int', l: 'Intérêts imposables en euros', t: 'num', h: 'Pas le Livret A, le LDDS, le LEP ni le Livret Jeune.' + (i => i ? ` Tes comptes rémunérés rapportent environ ${eur(i * 12)} bruts sur 12 mois au solde actuel.` : '')(Calc.interets(S).brut) }], { ...c, known: S.tax.known[y] }, v => { S.tax.known[y] = v.known; delete v.known; S.tax.capital[y] = v; });
}

/* ---------- Graphique ---------- */
function courbe(el, series, labels, h = 250, xs = null) {
  if (!el) return; const W = el.clientWidth || 340; h = innerWidth >= 900 ? 310 : h;
  const all = series.flatMap(s => s.pts), lo = Math.min(0, ...all), hi = Math.max(1, ...all), pas = (() => { const r = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(r)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= r); })();
  const y0 = Math.floor(lo / pas) * pas, y1 = Math.ceil(hi / pas) * pas, L = 50, T = 12, Bm = 26, n = labels.length, fr = i => n < 2 ? .5 : xs ? (xs[i] - xs[0]) / (xs[n - 1] - xs[0]) : i / (n - 1), X = i => L + (W - L - 8) * fr(i), Y = v => T + (h - T - Bm) * (1 - (v - y0) / (y1 - y0));
  const k = v => S.discret ? '•••' : Math.abs(v) >= 1e6 ? (v / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' M€' : Math.abs(v) >= 1e4 ? (v / 1e3).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' k€' : v.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' €';
  let g = ''; for (let v = y0; v <= y1 + pas / 2; v += pas) g += `<line x1="${L}" x2="${W - 4}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${k(v)}</text>`;
  const ix = n < 2 ? [0] : xs ? [0, n - 1] : [0, Math.round((n - 1) / 2), n - 1];
  g += [...new Set(ix)].map(i => `<text x="${X(i)}" y="${h - 5}" text-anchor="${n < 2 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(labels[i].s)}</text>`).join('');
  g += series.map(s => `<polyline fill="none" stroke="${s.c}" stroke-width="2" ${s.dash ? 'stroke-dasharray="5 5"' : ''} stroke-linejoin="round" points="${s.pts.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/>`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${h}" style="height:${h}px" role="img" aria-label="${esc(el.dataset.l)}">${g}<g class="cur"></g></svg><div class="tip" hidden></div>`;
  const tip = $('.tip', el), cur = $('.cur', el);
  const bouge = e => { const r = el.getBoundingClientRect(), z = (e.clientX - r.left - L) / (W - L - 8); let i = 0; for (let j = 1; j < n; j++) if (Math.abs(fr(j) - z) < Math.abs(fr(i) - z)) i = j; cur.innerHTML = `<line x1="${X(i)}" x2="${X(i)}" y1="${T}" y2="${h - Bm}" stroke="var(--mut)"/>` + series.map(s => `<circle cx="${X(i)}" cy="${Y(s.pts[i])}" r="5" fill="${s.c}" stroke="var(--bg)" stroke-width="2"/>`).join(''); tip.hidden = false; tip.innerHTML = `<b>${esc(labels[i].l)}</b>` + series.map(s => `<div>${series.length > 1 ? esc(s.n) + ' : ' : ''}${S.discret ? CACHE : eur(s.pts[i])}</div>`).join(''); const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - w, X(i) - w / 2)) + 'px'; };
  el.onpointermove = el.onpointerdown = bouge; el.onpointerleave = () => { tip.hidden = true; cur.innerHTML = ''; };
}

/* ---------- Vues ---------- */
const IC = { accueil: '<path d="M4 19V9m5 10V5m5 14v-7m5 7V8"/>', placements: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>', budget: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 11h18"/>', previsions: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', impots: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', projets: '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>' };
const NOM = { accueil: 'Patrimoine', placements: 'Bourse', impots: 'Impôts', budget: 'Budget', projets: 'Projets', previsions: 'Bilan' }; /* Ordre des onglets, et ordre dans lequel ils se débloquent. */
const engr = `<button class="gear" data-a="reglages" aria-label="Réglages et sauvegarde"><svg viewBox="0 0 24 24"><path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/></svg></button>`;
const tete = t => `${reelles ? '<div class="ex"><span>Données fictives</span><button data-a="finEx">Quitter l’exemple</button></div>' : ''}<div class="top"><h1>${t}</h1><div class="tb"><button class="gear" data-a="oeil" aria-pressed="${!!S.discret}" aria-label="${S.discret ? 'Afficher les gros montants' : 'Masquer les gros montants'}"><svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>${S.discret ? '<path d="M4 4l16 16"/>' : ''}</svg></button>${engr}</div></div>`;
const ini = s => esc(String(s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase());
const ligne = (a, av, t, st, v, sv = '', c = '') => `<button class="row" data-a="${a}"><span class="av" aria-hidden="true">${av}</span><span class="t"><strong>${esc(t)}</strong><span>${st}</span></span><span class="v"><strong class="num">${v}</strong><span class="${c}">${sv}</span></span></button>`;
/* Menus déroulants : l'état choisi est gardé pendant la visite, tout est replié à l'ouverture. */
const plis = new Map();
const PI = { maison: '<path d="M4 11l8-7 8 7v9H4z"/>', moins: '<path d="M4 7h16l-1.5 12h-13zM9 7V5h6v2"/>', pret: '<path d="M4 9l8-5 8 5M5 20h14M7 10v7m5-7v7m5-7v7"/>', pige: '<path d="M5 12l4 4L19 6"/>', calcul: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 13h.01M15 13h.01M9 17h.01M15 17h.01"/>', euro: '<path d="M17 6.5A7 7 0 1 0 17 17.5M4 10.5h9M4 13.5h9"/>', cadeau: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-6 0-5-5 0 0 5-5 6 0 0 0"/>', reglage: '<path d="M5 7h14M5 12h14M5 17h14M9 5v4m6 1v4m-4 1v4"/>', duo: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', roue: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>', liste: '<path d="M4 7h16M4 12h16M4 17h10"/>' };
const pli = (id, t, st, v, corps, ic = '', c = 'var(--ac)', o = false) => `<details class="pli" data-p="${esc(id)}" style="--c:${c}" ${(plis.has(id) ? plis.get(id) : o) ? 'open' : ''}><summary><span class="pi" aria-hidden="true"><svg viewBox="0 0 24 24">${ic}</svg></span><span class="pt"><strong>${t}</strong>${st ? `<small>${st}</small>` : ''}</span>${v ? `<b class="tv num">${v}</b>` : ''}</summary><div class="co">${corps}</div></details>`;
/* Informations absentes : v onglet, id clé stable, a action qui permet de compléter, n élément, t ce qui manque, k champs à entourer. */
let vise = [];
function manques() {
  if (reelles) return [];
  const o = [], M = (v, id, a, n, t, k = []) => { if (!S.ignore.includes(id)) o.push({ v, id, a, n, t, k }); };
  for (const p of S.positions) {
    if (!num(p.pru)) M('placements', 'pru:' + p.id, 'titre:' + p.id, p.name, p.crypto ? 'Montant payé ou plus-value' : 'Prix d’achat ou plus-value', [p.crypto ? 'total' : 'pru']);
    const c = Calc.cours(p, prices); if (prices && !c.auto && !num(p.manual)) M('placements', 'cours:' + p.id, 'titre:' + p.id, p.name, 'Cours actuel', ['manual']);
  }
  for (const a of S.accounts) {
    const n = nomCompte(a) + ' · ' + a.bank, k = 'compte:' + a.id;
    if (['cto', 'pea', 'peapme', 'crypto'].includes(a.type)) { if (!S.positions.some(p => p.account === a.id)) M('placements', 'titres:' + a.id, 'detail:' + a.id, n, a.type === 'crypto' ? 'Cryptomonnaies et montant payé' : 'Titres et prix d’achat'); }
    else if (a.balance === '' || a.balance == null) M(inv(a) ? 'placements' : 'accueil', 'solde:' + a.id, k, n, inv(a) ? 'Valeur' : 'Solde', ['balance']);
    if (['pea', 'peapme'].includes(a.type)) { const m = [['open', 'date d’ouverture'], ['paid', 'total versé']].filter(x => !a[x[0]]); if (m.length) M('placements', 'pea:' + a.id + ':' + m.map(x => x[0]), k, n, maj(m.map(x => x[1]).join(' et ')), m.map(x => x[0])); }
    if (KIND[a.type] === 'livret' && !num(a.rate)) M('accueil', 'taux:' + a.id, k, n, 'Taux', ['rate']);
  }
  for (const v of S.vehicles) { const m = [['price', 'prix d’achat'], ['km', 'kilométrage'], ['ins', 'assurance'], ['kmMois', 'kilomètres par mois'], ['conso', 'consommation']].filter(([k]) => (v[k] === '' || v[k] == null) && (k !== 'conso' || num(v.kmMois))); if (!Calc.cote(v)) m.unshift(['manual', 'valeur']); if (m.length) M('accueil', 'veh:' + v.id + ':' + m.map(x => x[0]), 'vehicule:' + v.id, v.name, maj(m.map(x => x[1]).join(', ')), m.map(x => x[0])); }
  const sal = !S.income.steps.length, dep = S.budget.mode === 'cat' ? !S.budget.items.length : !num(S.budget.global) && !S.budget.items.length;
  if (sal) M('impots', 'salaire', 'salaire+', 'Ton salaire', 'Brut par an', ['gross']); if (dep) M('budget', 'depenses', 'guide', 'Tes dépenses', 'Montants du mois');
  if (S.budget.mode === 'cat') for (const i of S.budget.items) if (!num(i.amount)) M('budget', 'poste:' + i.id, 'poste:' + i.id, i.name, 'Montant', ['amount']);
  for (const l of S.loans) if (l.rate === '' || l.rate == null) M('budget', 'pret:' + l.id, 'pret:' + l.id, l.name || PRETS[l.type], 'Taux', ['rate']);
  if (S.housing.on && !num(S.housing.rent)) M('impots', 'loyer', 'logement', 'Ton logement', 'Loyer sans avantage', ['rent']);
  if (!S.profil.horizon) M('projets', 'guide', 'guideProjets', 'Tes projets', 'Répondre au guide');
  if (S.plan.tout && num(S.plan.reserve) && !S.accounts.some(a => KIND[a.type] === 'livret')) M('previsions', 'livret', 'livret+', 'Ta réserve', 'Livret où la placer');
  if (!S.tax.firstYear) M('impots', 'annee', 'situation', 'Ta situation fiscale', 'Première année déclarée seul', ['firstYear']);
  if ((S.tax.marriage || S.tax.status === 'marie') && S.tax.partner === '') M('impots', 'conjoint', 'situation', 'Ton conjoint', 'Revenu imposable par an', ['partner']);
  return o;
}
const maj = t => t[0].toUpperCase() + t.slice(1);
const champsVides = a => manques().filter(m => m.a === a).flatMap(m => m.k);
const rangManque = m => `<div class="row"><button class="t" data-a="todo:${esc(m.id)}"><strong>${esc(m.n)}</strong><span>${esc(m.t)}</span></button><button class="pill" data-a="ignorer:${esc(m.id)}" aria-label="Ignorer : ${esc(m.n)}, ${esc(m.t)}">Ignorer</button></div>`;
/* Entoure ce qui manque dans l'onglet affiché. */
function entoure() {
  const T = manques(), L = T.filter(m => m.v === view), M = $('#main'), voir = d => { for (; d; d = d.parentElement.closest('details.pli')) { d.classList.add('a-voir'); if (view === 'placements' && !plis.has(d.dataset.p)) d.open = true; } };
  document.querySelectorAll('#nav [data-v]').forEach(b => { if (ouvert(b.dataset.v) && T.some(m => m.v === b.dataset.v)) b.insertAdjacentHTML('beforeend', '<i class="dot"></i><span class="sr">, à compléter</span>'); });
  for (const m of L) for (const x of M.querySelectorAll(`[data-a="${CSS.escape(m.a)}"]`)) { if (x.classList.contains('row')) $('.t', x).insertAdjacentHTML('beforeend', `<span class="todo" data-a="todo:${esc(m.id)}">+ ${m.k.length > 2 ? m.k.length + ' informations' : esc(m.t)}</span>`); else x.classList.add('todo-b'); voir(x.closest('details.pli')); }
  M.querySelectorAll('.puces .todo').forEach(x => voir(x.closest('details.pli')));
  if (L.length && ouvert(view)) $('.carte', M)?.insertAdjacentHTML('afterend', `<div class="manque">${pli('todo-' + view, L.length > 1 ? L.length + ' informations à compléter' : '1 information à compléter', '', '', L.map(rangManque).join(''), PI.info, 'var(--todo)')}</div>`);
}
const puces = id => { const l = manques().filter(m => m.v === view && (m.a === 'compte:' + id || m.a === 'detail:' + id)); return l.length ? `<div class="puces">${l.map(m => `<button class="todo" data-a="todo:${esc(m.id)}">+ ${esc(m.t)}</button>`).join('')}</div>` : ''; };
const POCHES = [['cash', 'Comptes courants', 'var(--s1)'], ['livret', 'Livrets', 'var(--s2)'], ['invest', 'Placements', 'var(--s3)'], ['vehicule', 'Véhicules', 'var(--s4)'], ['autre', 'Autres biens', 'var(--s5)']];
/* Impôt nul : dit pourquoi, avec le bouton qui permet de corriger si une saisie est en cause. */
function pourquoiZero(r, y) {
  if (r.total > 0 || reelles) return '';
  const st = S.income.steps.slice().sort((a, b) => a.from < b.from ? -1 : 1), bouton = (a, t) => `<button class="pill main" data-a="${a}">${t}</button>`, n = r.sal.mois, connu = num(S.tax.known[y]);
  const utile = st.filter(e => e.from && e.from.slice(0, 4) <= String(y)), e = utile[utile.length - 1], g = e ? num(e.gross) : 0, mod = e ? bouton('salaire:' + e.id, 'Corriger mon salaire') : '';
  const suiv = Calc.impotAnnee(S, y + 1).total, voir = suiv > 0 ? `<button class="pill" data-a="an:${y + 1}">Voir ${y + 1} : ${eur(suiv)}</button>` : '';
  let t, b = '';
  if (!st.length) { t = 'Ton salaire n’est pas encore saisi.'; b = bouton('salaire+', 'Ajouter mon salaire'); }
  else if (r.attached) { t = `Tu as indiqué que ta première année déclarée seul est ${esc(S.tax.firstYear)}. Pour ${y}, l’application te compte donc avec tes parents : l’impôt figure sur leur déclaration. Si tu déclares seul tes revenus ${y} en ${y + 1}, saisis ${y}.`; b = bouton('situation', 'Corriger l’année'); }
  else if (connu) { t = `Tu as saisi ${eur(connu)} comme salaire net imposable exact pour ${y}. Ce montant remplace le calcul et ne donne pas d’impôt.`; b = bouton('revenus', 'Corriger ce montant'); }
  else if (!n) t = `Ton premier salaire commence le ${jour(st[0].from)} : rien n’est gagné en ${y}.`, b = bouton('salaire:' + st[0].id, 'Corriger la date');
  else if (g < 1000) { t = `Ton salaire est enregistré à ${eur(g)} brut par an. Il manque sans doute les milliers : saisis par exemple 30000, et non 30.`; b = mod; }
  else if (g < 10000) { t = `Ton salaire est enregistré à ${eur(g)} brut par an. Si c’est un montant par mois, saisis plutôt ${eur(g * 12)}.`; b = mod; }
  else if (n < 12) { t = `Ce 0 € est normal si tu as commencé à travailler en ${y}. Ton salaire compte ${n} mois, à partir du ${jour(utile[0].from)}. Ton revenu imposable de l’année est donc de ${eur(r.moi)}, trop bas pour être imposé. Si tu travaillais déjà avant, corrige la date.`; b = bouton('salaire:' + utile[0].id, 'Corriger la date'); }
  else t = `Avec ${eur(r.moi)} de revenu imposable, tu n’atteins pas le seuil à partir duquel l’impôt est dû.`;
  return `<div class="note" id="zero"><strong>Pourquoi 0 € ?</strong> ${t}<div class="acts">${b}${voir}</div></div>`;
}
/* Le maximum à payer : seul, une part, sans avantage logement. Simple repère, rien d'autre ne l'utilise. */
function pliMax(m, y) {
  const l = (n, v, c = '') => `<tr class="${c}"><td>${n}</td><td>${v}</td></tr>`, net = v => Math.abs(v) >= 1, n = m.r.sal.mois, T = m.r.attached ? 'Rattachement à tes parents' : m.r.joint ? 'Déclaration commune' : 'Parts en plus ou frais réels';
  const phrase = !net(m.ecart) ? 'C’est déjà ce que tu paies : rien ne réduit ton impôt cette année-là.' : m.ecart > 0 ? `Tu paies <strong>${eur(m.ecart)} de moins</strong> que ce maximum.` : `Sans logement et seul, tu paierais en fait ${eur(-m.ecart)} de moins : ta situation actuelle augmente ton impôt.`;
  return pli('i-max', 'Impôt maximum', 'Sans avantage logement, une seule part', eur(m.total), `<p>${phrase}</p><div class="scroll" style="margin-top:14px"><table>${l(m.r.joint ? 'Ta part de l’impôt du couple' : 'Ton impôt estimé', eur(m.actuel))}${net(m.foyer) ? l(T, sg(m.foyer)) : ''}${net(m.logement) ? l('Avantage logement', sg(m.logement)) : ''}${l('Impôt maximum', eur(m.total), 'tot')}</table></div>
    <p class="sm mut" style="margin-top:8px">Pour information : ce montant ne change ni ton budget ni ton bilan. Il est calculé avec ${n < 12 ? `${n} mois de salaire en ${y}` : `ton salaire et tes primes de ${y}`}, une seule part et l’abattement de 10 %, appliqué à tous les salariés.</p>`, PI.calcul);
}
/* Budget d'un mois : ce qui rentre, ce qui sort, ce qui reste. */
const moisBudget = m => { const p = Calc.paie(S, m), net = p.net - p.imposable * Calc.impotAnnee(S, +m.slice(0, 4)).taux, dep = Calc.budgetMois(S, m), recu = Calc.participation(S, m), pay = S.loans.reduce((t, l) => t + Calc.etatPret(l, m).pay * Calc.part(l), 0); return { net, dep, recu, pay, reste: net + recu - dep - pay }; };
/* Résumé global : une ligne par catégorie, chacune ouvre son onglet. */
function vBilan() {
  const m = now(), y = +m.slice(0, 4), p = Calc.patrimoine(S, prices, m), b = moisBudget(m), im0 = Calc.impotAnnee(S, y), im1 = im0.total ? null : Calc.impotAnnee(S, y + 1), im = im1?.total ? im1 : im0, cs = S.accounts.filter(inv), val = cs.reduce((t, a) => t + Calc.valeurCompte(S, a, prices) * Calc.part(a), 0);
  let gain = 0, conn = 0; for (const x of S.positions) { const a = S.accounts.find(a => a.id === x.account), k = num(x.qty) * num(x.pru) * (a ? Calc.part(a) : 1); if (k) { conn += k; gain += num(x.qty) * Calc.cours(x, prices).v * (a ? Calc.part(a) : 1) - k; } }
  const B = Calc.baseProjets(S, prices, m), cap = Calc.capacite(B), L = S.projets.map(x => ({ x, r: Calc.projet(x, B) })).filter(o => o.r.judicieux).sort((u, v) => u.r.judicieux.k - v.r.judicieux.k)[0], besoin = B.reserve * B.N[1].charges, tenus = B.N[1].charges > 0 ? B.N[1].dispo / B.N[1].charges : 0;
  const rang = (a, ic, c, t, st, v) => `<button class="row" ${a} style="--c:${c}"><span class="pi" aria-hidden="true"><svg viewBox="0 0 24 24">${ic}</svg></span><span class="t"><strong>${t}</strong><span>${st}</span></span><span class="v"><strong class="num">${v}</strong></span></button>`;
  const pts = [];
  if (S.income.steps.length && b.reste < 0) pts.push(['warn', `Ce mois-ci, tes sorties dépassent tes revenus de ${eur(-b.reste)}.`]);
  if (besoin > 0) pts.push(cap.manque > .5 ? ['warn', `Ton épargne couvre ${tenus.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mois de charges, pour ${B.reserve} voulus.`] : ['', `Ta réserve de ${B.reserve} mois de charges est couverte par ton épargne.`]);
  const reste = manques().length; if (reste) pts.push(['warn', `Il reste ${reste} information${reste > 1 ? 's' : ''} à compléter : ce bilan est partiel.`]);
  return `<div class="carte bil"><p class="mut">Patrimoine net aujourd’hui</p><div class="hero">${eur(p.net)}</div>
  ${rang('data-v="accueil"', IC.accueil, 'var(--s1)', 'Patrimoine', p.dettes ? 'Avant emprunts' : 'Tout ce que tu possèdes', eur(p.brut))}
  ${rang('data-v="placements"', IC.placements, 'var(--s3)', 'Bourse', conn ? `<span class="${cls(gain)}" style="display:inline">${gain > 0 ? '+' : ''}${pct(gain / conn)}</span> sur tes titres` : 'Tes placements', eur(val))}
  ${rang('data-v="impots"', IC.impots, 'var(--s5)', 'Impôts', im === im0 ? `Estimation sur tes revenus ${y}` : `Estimation sur tes revenus ${y + 1}. Rien à payer sur ${y}`, S.income.steps.length ? eur(im.total) : '–')}
  ${rang('data-v="budget"', IC.budget, 'var(--s2)', 'Budget', 'Reste pour épargner ce mois-ci', S.income.steps.length ? eur(b.reste) : '–')}
  ${p.dettes ? rang('data-a="ouvre:budget/b-prets"', PI.pret, 'var(--s2)', 'Emprunts', b.pay ? eur(b.pay) + ' par mois' : 'Restant dû', eur(-p.dettes)) : ''}
  ${rang('data-v="projets"', IC.projets, 'light-dark(#0e9bb8,#22b4d2)', 'Projets', L ? esc(L.x.name || PROJETS[L.x.type]) : S.projets.length ? 'Rien de judicieux pour l’instant' : 'Aucun projet', L ? (L.r.judicieux.k === 1 ? 'Maintenant' : maj(moisTxt(L.r.judicieux.ym, { month: 'short', year: 'numeric' }))) : '–')}</div>
  ${pts.map(([c, t]) => `<div class="note ${c}">${t}</div>`).join('')}`;
}
const V = {
  projets: () => vProjets(),
  accueil() {
    const p = Calc.patrimoine(S, prices, now());
    if (!S.accounts.length && !S.loans.length && !S.vehicles.length) return tete('Patrimoine') + `<div class="hero">0 €</div><p style="max-width:46ch">Ajoute tes comptes pour voir l'ensemble de ton argent au même endroit. Tout reste sur cet appareil.</p><div class="acts"><button class="pill main" data-a="compte+">Ajouter un compte</button><button class="pill" data-a="exemple">Voir un exemple</button><button class="pill" data-a="importer">Importer une sauvegarde</button></div>`;
    const h = S.history, ref = h.filter(x => x.d.slice(0, 7) < now()).pop() || h.find(x => x.d < today()), d = ref ? p.net - ref.n : 0, db = ref ? p.brut - brutH(ref) : 0, pos = POCHES.filter(k => p[k[0]] > 0), tot = pos.reduce((t, k) => t + p[k[0]], 0);
    const vieux = (S.accounts.length || S.vehicles.length) && !reelles && (!S.backup || (Date.now() - Date.parse(S.backup)) / 864e5 > 30);
    const lc = a => { const v = Calc.valeurCompte(S, a, prices), q = Calc.part(a), sur = KIND[a.type] === 'livret' && num(a.cap) && v > num(a.cap); return ligne('compte:' + a.id, ini(a.bank), nomCompte(a), esc(a.bank), eur(v * q, 2), Calc.remunere(a) ? `+${eur(Calc.interets(S, a).net, 2)} nets par mois` : q < 1 ? `Ma part, sur ${eur(v)}` : sur ? 'Au-dessus du plafond' : KIND[a.type] === 'livret' && num(a.rate) ? esc(String(a.rate).replace('.', ',')) + ' %' : ''); };
    const lv = v => { const c = Calc.cote(v), k = Calc.investi(v), g = c - k; return ligne('vehicule:' + v.id, ini(v.name), v.name, sousV(v), c ? eur(c * Calc.part(v)) : 'À estimer', c && k ? sg(Math.round(g * Calc.part(v))) : '', c && k ? cls(g) : ''); };
    const IP = { cash: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 11h18"/>', livret: PI.euro, invest: IC.placements, vehicule: PI.roue, autre: PI.maison };
    return tete('Patrimoine') + `<div class="two"><div><div class="carte"><p class="mut">Patrimoine net</p><div class="hero">${eur(p.net)}</div>${ref ? `<p class="${cls(d)}">${sg(Math.round(d))} <span class="mut">depuis le ${jour(ref.d)}</span></p>` : '<p class="mut">Ce que tu possèdes, emprunts déduits</p>'}
    ${p.dettes ? `<div class="tiles"><div><b>${eur(p.brut)}</b><span>Patrimoine brut</span></div><div><b>${eur(-p.dettes)}</b><span>Emprunts restants</span></div></div>` : ''}
    ${tot ? `<div class="bar">${pos.map(k => `<i style="flex:${p[k[0]]};background:${k[2]}"></i>`).join('')}</div>` : ''}</div></div>
    <div class="plis">${POCHES.map(([k, n, c]) => { const l = S.accounts.filter(a => (KIND[a.type] || 'autre') === k).sort((a, b) => a.bank.localeCompare(b.bank)), biens = k === 'autre' && p.autre > l.reduce((t, a) => t + Calc.valeurCompte(S, a, prices) * Calc.part(a), 0) + .5, nb = k === 'vehicule' ? S.vehicles.length : l.length; if (!nb && !biens && k !== 'vehicule') return ''; const un = k === 'vehicule' ? 'véhicule' : 'compte';
      return pli('p-' + k, n, [nb ? `${nb} ${un}${nb > 1 ? 's' : ''}` : '', tot && p[k] > 0 ? pct(p[k] / tot, 0) : ''].filter(Boolean).join(' · ') || 'Suivre une moto ou une voiture', nb || biens ? eur(p[k]) : '', (k === 'vehicule' ? S.vehicles.map(lv).join('') + '<div class="acts"><button class="pill" data-a="vehicule+">Ajouter</button><button class="pill" data-a="fiche">Importer une fiche</button></div>' : l.map(lc).join('')) + (biens ? '<p class="sm mut" style="margin-top:8px">Comprend les biens achetés avec tes emprunts en cours.</p>' : '') + (k === 'cash' || k === 'invest' ? (i => i.brut ? `<p class="sm mut" style="margin-top:12px">Espèces rémunérées : environ ${eur(i.brut, 2)} d’intérêts bruts par mois, soit ${eur(i.net, 2)} après 31,4 % d’impôt et de prélèvements sociaux.</p>` : '')(l.reduce((t, a) => { const x = Calc.interets(S, a); return { brut: t.brut + x.brut, net: t.net + x.net }; }, { brut: 0, net: 0 })) : ''), IP[k], c); }).join('')}
    ${pli('evol', 'Évolution', 'Courbes du net et du brut', '', `${h.length > 1 ? `<div class="chart" id="ch" data-l="Évolution du patrimoine net et du patrimoine brut"></div>${legNB(h.every(x => x.n === brutH(x)))}${ref ? `<p class="sm mut" style="margin-top:8px">Patrimoine brut : <span class="${cls(db)}">${sg(Math.round(db))}</span> depuis le ${jour(ref.d)}.</p>` : ''}` : `<p>Les courbes du passé commencent aujourd’hui, avec un point par jour où tu ouvres l’application.</p><div class="acts"><button class="pill" data-v="previsions">Voir l’évolution prévue</button></div>`}`, IC.accueil)}
    <div class="acts"><button class="pill main" data-a="compte+">Ajouter un compte</button>${S.accounts.length ? '<button class="pill" data-a="soldes">Mettre à jour les soldes</button>' : ''}</div>
    ${vieux ? '<div class="note">Tes données ne sont que sur cet appareil. Fais une sauvegarde pour ne pas les perdre.<div class="acts"><button class="pill" data-a="exporter">Sauvegarder</button></div></div>' : ''}</div></div>`;
  },
  placements() {
    const cs = S.accounts.filter(inv); let val = 0, cout = 0, jourV = 0, sansJ = 0;
    const L = S.positions.map(p => { const c = Calc.cours(p, prices), a = S.accounts.find(a => a.id === p.account), q = a ? Calc.part(a) : 1, v = num(p.qty) * c.v * q, k = num(p.qty) * num(p.pru) * q; val += v; if (num(p.pru)) cout += v - k; if (c.prev) jourV += num(p.qty) * (c.v - c.prev) * q; else sansJ++; return { p, c, v, k, a }; });
    const esp = cs.reduce((t, a) => t + num(a.balance) * Calc.part(a), 0), maj = prices && prices.updated ? new Date(prices.updated * 1000) : null;
    return tete('Bourse') + `<div class="carte"><p class="mut">Total de tes placements</p><div class="hero">${eur(val + esp)}</div><p>${L.length ? `<span class="${cls(cout)}">${sg(Math.round(cout))}</span> <span class="mut">de plus ou moins-value latente</span>` : '<span class="mut">Titres et espèces de tes placements</span>'}</p>
    ${L.some(l => l.c.prev) ? `<p><span class="${cls(jourV)}">${sg(Math.round(jourV))}</span> <span class="mut">depuis la clôture précédente${L.some(l => l.p.crypto && l.c.prev) ? ' (minuit UTC pour les cryptomonnaies)' : ''}${sansJ ? ', titres suivis automatiquement' : ''}</span></p>` : ''}</div>
    <section class="court"><label class="f" for="q">Rechercher une action, un ETF, une cryptomonnaie ou un courtier<input id="q" type="search" autocomplete="off" placeholder="Nom, code ISIN, bitcoin…" enterkeyhint="search"></label><div class="res" id="qr" hidden></div></section>
    ${maj ? `<p class="sm mut" style="margin-top:12px">Cours reçus le ${maj.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, avec au moins 15 min de décalage. Market data by Sparcero.</p>` : '<div class="note warn">Les cours automatiques ne sont pas encore activés. En attendant, tu peux ajouter un titre et saisir son cours.</div>'}
    ${prices?.c && L.some(l => l.p.crypto) ? `<p class="sm mut" style="margin-top:6px">Cryptomonnaies : cours reçus le ${new Date(prices.cu * 1000).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Source : Kraken.</p>` : ''}
    <div class="plis">${cs.map(a => { const l = L.filter(x => x.p.account === a.id); return pli('b-' + a.id, esc(nomCompte(a)), esc(a.bank) + (l.length ? ` · ${l.length} ligne${l.length > 1 ? 's' : ''}` : ''), eur(Calc.valeurCompte(S, a, prices) * Calc.part(a)), `${puces(a.id)}${l.sort((x, y) => y.v - x.v).map(x => { const g = num(x.p.pru) ? x.c.v / num(x.p.pru) - 1 : null, age = x.c.t ? Date.now() - x.c.t : 0; return ligne('titre:' + x.p.id, ini(x.p.name), x.p.name, `${esc(String(x.p.qty).replace('.', ','))} × ${prix(x.c.v)}${x.c.auto ? (age > 864e5 ? ' · cours du ' + new Date(x.c.t).toLocaleDateString('fr-FR') : '') : x.c.defaut ? ' · prix d’achat, cours absent' : ' · saisi le ' + jour(x.p.manualDate)}`, eur(x.v, 2), g == null ? '' : (g > 0 ? '+' : '') + pct(g, 2), cls(g == null ? 0 : g * 100)); }).join('')}${num(a.balance) ? `<div class="row"><span class="av" aria-hidden="true">€</span><span class="t">${l.length ? 'Espèces' : 'Valeur saisie'}</span><strong class="num">${eur(num(a.balance) * Calc.part(a), 2)}</strong></div>` : ''}${!l.length && !num(a.balance) ? '<p class="empty">Aucun titre. Utilise la recherche ci-dessus.</p>' : ''}<div class="acts"><button class="pill" data-a="compte:${a.id}">Modifier ce compte</button></div>`, IC.placements, 'var(--ac)', cs.length === 1); }).join('') || '<section><p>Ajoute un PEA, un compte-titres ou un autre placement pour commencer.</p><div class="acts"><button class="pill main" data-a="invest+">Ajouter un placement</button></div></section>'}</div>`;
  },
  budget() {
    const y = +month.slice(0, 4), p = Calc.paie(S, month), t = Calc.impotAnnee(S, y), net = p.net - p.imposable * t.taux, dep = Calc.budgetMois(S, month);
    const pr = S.loans.map(l => ({ l, e: Calc.echeancier(l) })).map(o => ({ ...o, st: Calc.etatPret(o.l, month, o.e) })), pay = pr.reduce((s, o) => s + o.st.pay * Calc.part(o.l), 0);
    const real = S.real[month], cat = S.budget.mode === 'cat', fv = Calc.fraisVehicules(S), recu = Calc.participation(S, month), rTot = real ? Object.entries(real).filter(([k]) => cat ? k !== 'total' : true).reduce((s, [, v]) => s + num(v), 0) : null, reste = net + recu - dep - pay;
    const act = S.budget.items.filter(i => Calc.posteActif(i, month)), autres = S.budget.items.filter(i => !Calc.posteActif(i, month));
    const lp = i => ligne('poste:' + i.id, ini(i.cat), i.name, esc({ mois: 'par mois', trimestre: 'par trimestre', semestre: 'tous les six mois', an: 'par an' }[i.freq]) + (num(i.share) && num(i.share) < 100 ? ` · ma part ${esc(i.share)} %` : ''), eur(Calc.posteMois(i), 2), i.freq !== 'mois' ? 'en moyenne par mois' : '');
    const h = S.housing, double = h.on && cat && act.find(estLoyer); let hm = month, sLoge = ''; if (h.on && h.from && ymOf(h.from) > hm) hm = ymOf(h.from);
    if (!h.on) sLoge = pli('b-loyer', 'Mon loyer', 'S’il est déduit de ton salaire', '', '<p class="mut">Ton employeur paie ton loyer en échange d’une baisse de ton salaire brut ? Renseigne-le ici : il sera déduit de ton salaire, et non ajouté à tes dépenses.</p><div class="acts"><button class="pill" data-a="logement">Loyer déduit de mon salaire</button><button class="pill" data-a="fiche">Importer une fiche</button></div>', PI.maison);
    else { const c = S.income.steps.length ? calcLogement(hm) : null, pm = c ? Calc.participation({ ...S, housing: { ...h, from: '' } }, hm, {}, c) : 0, T = (n, v, k = '') => `<tr class="${k}"><td>${n}</td><td>${v}</td></tr>`;
      sLoge = pli('b-loyer', 'Mon loyer', 'Déjà déduit de ton net', c && c.A.G ? eur(c.cout - pm) : '', `${c && c.A.G ? `<div class="scroll"><table>${c.N.L ? T('Loyer si tu le payais toi-même', eur(c.N.L)) : ''}${c.A.R ? T('Baisse de ton salaire brut', eur(-c.A.R)) : ''}${T('Ce qu’il te coûte vraiment, en net après impôt', eur(c.cout))}${pm ? T(`Part de la personne qui vit avec toi (${esc(String(h.co).replace('.', ','))} %${h.coBase === 'loyer' ? ' du loyer' : ''})`, eur(-pm)) + T('Ce qui reste à ta charge', eur(c.cout - pm), 'tot') : ''}${c.N.L ? T(c.d >= 0 ? 'Gain grâce à ce dispositif' + (pm ? ', pour vous deux' : '') : 'Perte avec ce dispositif' + (pm ? ', pour vous deux' : ''), `<span class="${cls(c.d)}">${sg(Math.round(c.d))}</span>`, 'tot') : ''}</table></div><p class="sm mut" style="margin-top:8px">Par mois${hm !== month ? `, à partir de ${moisTxt(hm)}` : ''}. Déjà déduit de ton net${hm !== month ? ' à cette date' : ''}, donc absent des dépenses prévues.${Calc.prorata(h.from, hm) < 1 ? ` Ces montants valent pour un mois complet. En ${moisTxt(hm)}, seuls ${Math.round(Calc.prorata(h.from, hm) * Calc.joursMois(hm))} jours sur ${Calc.joursMois(hm)} sont comptés.` : ''}</p><div class="acts"><button class="pill" data-a="logement">Modifier</button><button class="pill" data-a="partage">${num(h.co) ? 'Modifier le partage' : 'Partager le loyer'}</button><button class="pill" data-v="impots">Voir le calcul complet</button><button class="pill" data-a="fiche">Importer une fiche</button></div>` : '<p class="mut">Ajoute ton salaire pour voir l’effet du loyer déduit de ton brut.</p><div class="acts"><button class="pill" data-a="logement">Modifier</button></div>'}${double ? `<div class="note warn">Ton loyer est aussi dans tes dépenses : il est compté deux fois.<div class="acts"><button class="pill main" data-a="loyerDouble:${double.id}">Le retirer des dépenses</button></div></div>` : ''}`, PI.maison); }
    return tete('Budget') + `<div class="head"><button class="gear" data-a="mois:-1" aria-label="Mois précédent"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${moisTxt(month)}</h2><button class="gear" data-a="mois:1" aria-label="Mois suivant"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
    <div class="two"><div><div class="carte"><p class="mut">Reste pour épargner</p><div class="hero ${reste < 0 ? 'down' : ''}">${eur(reste)}</div>${net > 0 ? `<p class="mut">soit ${pct(reste / (net + recu), 0)} de ${recu ? 'ce que tu reçois' : 'ton net après impôt'}</p>` : ''}${recu ? `<p class="mut">Compte aussi ${eur(recu)} reçus pour le partage du loyer</p>` : ''}
    <div class="tiles"><div><b>${eur(net)}</b><span>Net après impôt estimé</span></div><div><b>${eur(dep + pay)}</b><span>${pay ? 'Dépenses et emprunts' : 'Dépenses prévues'}</span></div></div></div>
    ${month === now() && cat && S.budget.items.length && !S.real[ymAdd(month, -1)] && S.history.some(h => h.d.slice(0, 7) < month) ? `<div class="note">Fais le point sur ${moisTxt(ymAdd(month, -1))} : les dépenses fixes sont déjà remplies.<div class="acts"><button class="pill main" data-a="point">Faire le point</button></div></div>` : ''}
</div><div class="plis">${pli('b-dep', 'Dépenses prévues', cat ? `${act.length} dépense${act.length > 1 ? 's' : ''} ce mois-ci` : 'Budget global', eur(dep), `<div class="seg"><button data-a="bmode:global" aria-pressed="${!cat}">Budget global</button><button data-a="bmode:cat" aria-pressed="${cat}">Par catégorie</button></div>
    <div class="acts" style="margin:0 0 12px"><button class="pill main" data-a="guide">${S.budget.items.length ? 'Revoir mes dépenses' : 'Commencer la saisie guidée'}</button>${cat ? '<button class="pill" data-a="poste+">Ajouter</button>' : ''}</div>${fv ? `<p class="sm mut">Dont ${eur(fv)} pour tes véhicules.</p>` : ''}
    ${cat ? CATS.map(c => { const l = act.filter(i => i.cat === c), r = real ? num(real[c]) : 0, vs = c === 'Véhicules' ? S.vehicles.filter(v => v.inBudget !== false && Calc.fraisAn(v).total) : [], pv = l.reduce((s, i) => s + Calc.posteMois(i), 0) + (vs.length ? fv : 0); return l.length || r || vs.length ? `<details class="sous" data-p="c-${esc(c)}" ${plis.get('c-' + c) ? 'open' : ''}><summary><span>${c}</span><span class="num">${real ? eur(r) + ' sur ' : ''}${eur(pv)}</span></summary>${real ? `<div class="meter"><i class="${r > pv ? 'over' : ''}" style="width:${Math.min(100, pv ? r / pv * 100 : 100)}%"></i></div>` : ''}${l.map(lp).join('')}${vs.map(v => ligne('vehicule:' + v.id, ini(v.name), v.name, 'Assurance, carburant, entretien', eur(Calc.fraisAn(v).total / 12 * Calc.part(v), 2), 'en moyenne par mois')).join('')}</details>` : ''; }).join('') || '<p class="empty">Ajoute ton loyer, tes courses, tes abonnements…</p>' : S.discret ? `<p class="mut" style="margin-top:16px">Montant mensuel : ${CACHE}</p>` : `<label class="f" for="bg">Montant mensuel en euros<input id="bg" inputmode="decimal" value="${esc(S.budget.global)}"></label>`}
    ${cat && autres.length ? `<details class="sous" data-p="c-inactives" ${plis.get('c-inactives') ? 'open' : ''}><summary><span>Dépenses inactives ce mois-ci</span></summary>${autres.map(lp).join('')}</details>` : ''}`, PI.moins)}
    ${pli('b-reel', 'Dépenses réelles', rTot == null ? 'Pas encore saisies' : rTot > dep ? 'Au-dessus du budget' : 'Dans le budget', rTot == null ? '' : eur(rTot), `${rTot != null ? `<div class="meter"><i class="${rTot > dep ? 'over' : ''}" style="width:${Math.min(100, dep ? rTot / dep * 100 : 100)}%"></i></div><p class="sm mut" style="margin-top:6px">${rTot > dep ? eur(rTot - dep) + ' au-dessus du budget' : eur(dep - rTot) + ' sous le budget'}</p>` : '<p class="mut">Saisis ce que tu as vraiment dépensé pour le comparer à tes prévisions.</p>'}<div class="acts"><button class="pill" data-a="reel">${real ? 'Modifier les dépenses réelles' : 'Saisir les dépenses réelles'}</button></div>`, PI.pige)}
    ${sLoge}
    ${pli('b-prets', 'Emprunts', pr.length ? `${pr.length} emprunt${pr.length > 1 ? 's' : ''}` : 'Aucun emprunt', pay ? eur(pay) : '', `${pr.map(({ l, e, st }) => { const q = Calc.part(l), T = {}; for (const r of e.rows) { const a = T[r.ym.slice(0, 4)] ??= { pay: 0, int: 0, crd: 0 }; a.pay += r.pay * q; a.int += r.int * q; a.crd = r.crd * q; } return `<div style="margin-bottom:12px">${ligne('pret:' + l.id, ini(PRETS[l.type]), l.name || PRETS[l.type], st.etat === 'en cours' ? 'Jusqu’en ' + moisTxt(e.fin) : st.etat === 'à venir' ? 'Débute en ' + moisTxt(ymOf(l.start)) : 'Terminé en ' + moisTxt(e.fin), eur(st.etat === 'à venir' ? num(l.amount) * q : st.crd * q), st.etat === 'à venir' ? 'à emprunter' : 'restant dû')}${e.solde ? `<div class="note warn">Avec cette mensualité, il resterait ${eur(e.solde * q)} à payer à la dernière échéance. Vérifie le montant, le taux et la durée.</div>` : e.sup ? `<p class="sm mut">Mensualité de ta banque : ${eur(e.sup * q, 2)} de plus que le calcul sans assurance, comptés comme assurance et frais.</p>` : ''}<details style="margin:0"><summary>${eur(e.mens * q, 2)} par mois · coût total ${eur(e.cout * q)}</summary><div class="scroll"><table><tr><th>Année</th><th>Payé</th><th>dont intérêts</th><th>Restant dû</th></tr>${Object.entries(T).map(([a, r]) => `<tr><td>${a}</td><td>${eur(r.pay)}</td><td>${eur(r.int)}</td><td>${eur(r.crd)}</td></tr>`).join('')}</table></div></details></div>`; }).join('')}<div class="acts"><button class="pill" data-a="pret+">Ajouter un emprunt</button></div>`, PI.pret)}</div></div>`;
  },
  previsions() {
    const f = sim || S.plan, H = [[6, '6 mois'], [12, '1 an'], [36, '3 ans'], [60, '5 ans'], [120, '10 ans'], [240, '20 ans'], [360, '30 ans']];
    const s = (k, l, a, b, st, u = '%') => `<div class="sl"><div><label for="s-${k}">${l}</label><span class="val"><input id="n-${k}" inputmode="decimal" value="${esc(String(f[k]).replace('.', ','))}" aria-label="${l}, valeur exacte"> ${u}</span></div><input type="range" id="s-${k}" data-s="${k}" min="${a}" max="${b}" step="${st}" value="${esc(f[k])}"></div>`;
    return tete('Prévisions et bilan') + vBilan() + `<section><h2>Prévisions</h2></section><div class="two"><div><div id="pv" class="carte"></div><div class="seg" aria-label="Durée">${H.map(([m, l]) => `<button data-a="hor:${m}" aria-pressed="${m === horizon}">${l}</button>`).join('')}</div><div class="chart" id="ch" data-l="Patrimoine net et patrimoine brut prévus"></div><div id="al"></div></div>
    <div class="plis">${pli('v-strat', 'Ma stratégie', f.tout ? 'Tout placer au-delà de la réserve' : 'Taux d’épargne', '', `<div class="seg"><button data-a="strat:1" aria-pressed="${!!f.tout}">Tout placer</button><button data-a="strat:" aria-pressed="${!f.tout}">Taux d’épargne</button></div>${f.tout ? `<p class="sm mut" style="margin-top:12px">Ta réserve reste sur tes livrets, tes comptes courants finissent chaque mois à 0 €, et tout le reste est placé.</p>${s('reserve', 'Réserve, en mois de charges', 0, 24, 1, 'mois')}<p class="sm" style="margin-top:20px"><strong>Répartition de ce qui est placé</strong></p><p class="sm mut">Bourse : <strong id="pb"></strong> (le reste)</p>${s('av', 'Assurance vie', 0, 100, 5)}${s('immo', 'Immobilier', 0, 100, 5)}<p class="sm" style="margin-top:20px"><strong>Hypothèses par an</strong></p>${s('rend', 'Rendement de la bourse', -5, 12, .5)}${s('rav', 'Rendement de l’assurance vie', 0, 8, .1)}${s('rimmo', 'Rendement de l’immobilier', -5, 10, .5)}` : `${s('pct', 'Part du salaire net épargnée', 0, 80, 1)}${s('invest', 'Part de cette épargne investie en bourse', 0, 100, 5)}${s('rend', 'Rendement annuel de la bourse', -5, 12, .5)}`}${s('growth', S.income.steps.length > 1 ? 'Hausse annuelle du salaire après ton tableau' : 'Hausse annuelle du salaire', 0, 10, .5)}<div class="acts"><button class="pill" data-a="carriere">Mon salaire année par année</button></div>${s('infl', 'Hausse annuelle des dépenses', 0, 8, .5)}
    <div class="acts"><button class="pill main" data-a="planOk" ${sim ? '' : 'disabled'}>Garder ce réglage</button><button class="pill" data-a="planNon" ${sim ? '' : 'disabled'}>Revenir à mon plan</button></div>`, PI.reglage)}<div id="pl"></div><div id="pt"></div></div></div>`;
  },
  impots() {
    const y = taxYear, r = Calc.impotAnnee(S, y), ref = y + '-' + (y === +now().slice(0, 4) ? now().slice(5) : '12'), has = S.income.steps.length;
    const st = S.income.steps.slice().sort((a, b) => a.from < b.from ? -1 : 1), po = S.positions, h = S.housing;
    let hm = ref; if (h.on && h.from && ymOf(h.from) > hm) hm = ymOf(h.from);
    let log = '';
    if (h.on && has) {
      const { A, N, iA, iN, fA, fN, d } = calcLogement(hm);
      const l = (n, a, b, c = '') => `<tr class="${c}"><td>${n}</td><td>${eur(a)}</td><td>${eur(b)}</td></tr>`;
      log = A.G ? `<div class="hero ${cls(d)}" style="font-size:36px">${sg(Math.round(d))}</div><p>par mois avec l'avantage, soit <strong>${sg(Math.round(d * 12))} par an</strong>.</p><div class="scroll"><table><tr><th>Par mois, hors primes</th><th>Avec</th><th>Sans</th></tr>${l('Salaire brut', A.G, N.G)}${A.R ? l('Baisse du brut pour le logement', -A.R, 0) : ''}${l('Avantage en nature ajouté', A.F, 0)}${l('Cotisations', -A.cot, -N.cot)}${l('Avantage en nature repris', -A.F, 0)}${A.P ? l('Logement retiré du net', -A.P, 0) : ''}${A.autres ? l('Autres retenues', -A.autres, -N.autres) : ''}${l('Impôt sur le revenu', -iA, -iN)}${l('Loyer payé par toi', 0, -N.L)}${l('Il te reste', fA, fN, 'tot')}</table></div>${num(h.plafond) && A.R > A.G * num(h.plafond) / 100 + .5 ? `<div class="note warn">La baisse du brut (${eur(A.R)}) dépasse le plafond de ${esc(h.plafond)} % (${eur(A.G * num(h.plafond) / 100)}). Vérifie les montants.</div>` : ''}${!num(h.rent) ? '<div class="note warn">Indique le loyer sans avantage pour que la comparaison ait un sens.</div>' : ''}<p class="sm mut" style="margin-top:10px">Calcul pour ${moisTxt(hm)}. Moins de cotisations signifie aussi un peu moins de droits à la retraite et au chômage. À comparer avec les lignes de ta fiche de paie.${num(h.co) ? ' Ce tableau ne compte pas la part payée par la personne qui vit avec toi : elle figure dans Budget.' : ''}</p>` : '<p class="mut">Aucun salaire à cette date.</p>';
    }
    const env = S.accounts.filter(a => ['pea', 'peapme', 'cto'].includes(a.type)).map(a => { const v = Calc.valeurCompte(S, a, prices), pru = po.filter(p => p.account === a.id).reduce((t, p) => t + num(p.qty) * (num(p.pru) || Calc.cours(p, prices).v), 0), g = Math.max(0, (a.type !== 'cto' && num(a.paid) ? v - num(a.paid) : v - num(a.balance) - pru)) * Calc.part(a), ok = a.type !== 'cto' && a.open && (Date.now() - Date.parse(a.open)) / 31557600000 >= 5; return { a, g, t: ok ? Calc.B.ps : Calc.B.ps + Calc.B.pfuIR, ok }; });
    const l = (n, v, c = '') => `<tr class="${c}"><td>${n}</td><td>${v}</td></tr>`, reg = S.tax.capital[y] || {}, kr = Calc.ventesCrypto(S, prices);
    const ans = []; for (let a = 2026; a <= Math.max(new Date().getFullYear() + 3, 2029); a++) ans.push(a);
    return tete('Impôts') + `<div class="seg" aria-label="Année des revenus" style="margin-top:0">${ans.map(a => `<button data-a="an:${a}" aria-pressed="${a === y}">Revenus ${a}</button>`).join('')}</div><div class="two"><div>
    <div class="carte"><p class="mut">Impôt estimé</p><div class="hero">${eur(r.total)}</div><p class="mut">Sur tes revenus ${y}, déclarés en ${y + 1}${r.joint ? ', pour le couple' : ''}</p></div>
    ${pourquoiZero(r, y)}</div><div class="plis">${has ? pliMax(Calc.impotMax(S, y), y) : ''}${pli('i-calc', 'Calcul de l’impôt', 'Ma situation et mes revenus', '', `<div class="scroll" style="margin-top:14px"><table>${l('Ton salaire net imposable', eur(r.moi))}${l(`${r.abatt.type === '10 %' ? 'Abattement de 10 %' : 'Frais réels'}`, eur(-r.abatt.v))}${r.joint ? l('Revenu imposable du conjoint, après abattement', eur(r.cj - r.abattCj.v)) : ''}${l('Revenu soumis au barème', eur(r.rni))}${l('Parts fiscales', String(r.ir.parts).replace('.', ','))}${l('Tranche la plus haute atteinte', pct(r.ir.tmi, 0))}${r.ir.decote ? l('Décote', eur(-r.ir.decote)) : ''}${l('Impôt sur les salaires', eur(r.ir.net), 'tot')}${l('Taux moyen sur le net imposable', pct(r.taux))}${r.cap.total ? l('Prélèvements sociaux sur placements (18,6 %)', eur(r.cap.ps)) + l(`Impôt sur placements, ${r.cap.mieux === 'pfu' ? 'taux fixe de 12,8 %' : 'option barème'}`, eur(Math.min(r.cap.pfu, r.cap.bareme))) : ''}${r.cap.crypto ? l('Impôt et prélèvements sur cryptomonnaies (31,4 %)', eur(r.cap.crypto)) : ''}</table></div>
    ${Calc.interets(S).brut && !num(reg.int) ? `<div class="note">Les intérêts de tes comptes rémunérés ne sont pas dans ce total. Saisis le montant reçu en ${y} dans « Revenus ${y} ».</div>` : ''}
    <div class="acts"><button class="pill" data-a="situation">Ma situation</button><button class="pill" data-a="revenus">Revenus ${y}</button></div>`, PI.calcul)}
    ${r.marie ? pli('i-mariage', r.anneeMariage ? 'Année du mariage' : 'Effet du mariage', r.anneeMariage ? 'Déclaration commune ou séparée ?' : '', '', `<div class="scroll"><table>${l('Déclaration commune', eur(r.commun.net))}${l('Deux déclarations séparées', `${eur(r.seul.net)} + ${eur(r.seulCj.net)} = ${eur(r.seul.net + r.seulCj.net)}`)}${l('Écart avec la déclaration commune', sg(r.commun.net - r.seul.net - r.seulCj.net), 'tot')}</table></div>${r.anneeMariage ? `<label class="c"><input type="checkbox" id="sepa" ${S.tax.separate ? 'checked' : ''}><span>Choisir deux déclarations séparées pour ${y}</span></label>` : ''}${!num(S.tax.partner) ? '<p class="sm mut">Calculé avec un revenu nul pour le conjoint. Modifie-le dans « Ma situation ».</p>' : ''}`, PI.duo) : ''}
    ${env.length || kr.valeur ? pli('i-vente', 'Si tu vendais tout', 'Impôt sur tes gains', eur(env.reduce((t, e) => t + e.g * e.t, 0) + (kr.valeur ? kr.impot : 0)), `${env.map(e => `<div class="row"><span class="t"><strong>${esc(nomCompte(e.a))}</strong><span>${e.a.type === 'cto' ? 'Compte-titres' : e.ok ? 'PEA de plus de 5 ans' : e.a.open ? 'PEA de moins de 5 ans' : 'Date d’ouverture à renseigner'} · ${pct(e.t)} du gain</span></span><span class="v"><strong class="num">${eur(e.g * e.t)}</strong><span>sur ${eur(e.g)} de gain</span></span></div>`).join('')}${kr.valeur ? `<div class="row"><span class="t"><strong>Cryptomonnaies</strong><span>${kr.exo ? 'Ventes de 305 € ou moins : pas d’impôt' : 'Toutes plateformes · 31,4 % du gain'}</span></span><span class="v"><strong class="num">${eur(kr.impot)}</strong><span>sur ${eur(kr.gain)} de gain</span></span></div><p class="sm mut" style="margin-top:8px">${kr.sansPrix ? 'Le montant payé manque pour certaines cryptomonnaies : leur gain est compté à zéro. ' : ''}Échanger une cryptomonnaie contre une autre n’est pas imposé tout de suite. Un compte sur une plateforme étrangère doit être déclaré. <a href="https://www.impots.gouv.fr/particulier/questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques" style="color:inherit" target="_blank" rel="noreferrer">Règles officielles</a></p>` : ''}`, IC.placements) : ''}
    ${pli('i-salaire', 'Salaire', st.length > 1 ? 'Évolution année par année' : 'Brut et net', '', `${st.length > 1 ? `<div class="scroll"><table><tr><th>À partir de</th><th>Brut par an</th><th>Net par mois</th></tr>${st.map((e, i) => { const a = +e.from.slice(0, 4), m = st[i + 1] && st[i + 1].from.slice(0, 4) === String(a) ? ymOf(e.from) : a + '-12', q = Calc.paie(S, m, { sansPrime: true }), g = i ? num(e.gross) / num(st[i - 1].gross) - 1 : 0; return `<tr><td>${moisTxt(ymOf(e.from), { month: 'short', year: 'numeric' })}</td><td>${eur(num(e.gross))}${i ? `<br><span class="sm ${cls(g)}">${g > 0 ? '+' : ''}${pct(g)}</span>` : ''}</td><td>${eur(q.net - q.imposable * Calc.impotAnnee(S, a).taux)}</td></tr>`; }).join('')}</table></div><p class="sm mut" style="margin-top:8px">Net estimé après impôt, hors primes${h.on ? ', logement déduit' : ''}.</p>` : ''}
    <div class="acts" style="margin-bottom:12px"><button class="pill main" data-a="carriere">${st.length > 1 ? 'Modifier mon évolution' : 'Remplir mon évolution par année'}</button></div>${st.length > 1 ? '<details><summary>Modifier une date précise</summary>' : ''}${st.map(e => ligne('salaire:' + e.id, '€', eur(num(e.gross)) + ' brut par an', 'À partir du ' + jour(e.from), eur(num(e.gross) / 12), 'brut par mois')).join('') || '<p class="empty">Ajoute ton salaire brut annuel.</p>'}${st.length > 1 ? '</details>' : ''}
    ${has ? (() => { const p = Calc.paie(S, ref, { sansPrime: true }); return `<div class="tiles" style="margin-bottom:8px"><div><b>${eur(p.net)}</b><span>Net avant impôt</span></div><div><b>${eur(p.net - p.imposable * r.taux)}</b><span>Net après impôt</span></div></div><p class="sm mut">Estimation pour ${moisTxt(ref)}, hors primes.</p>`; })() : ''}
    <div class="acts"><button class="pill" data-a="salaire+">Ajouter une date</button><button class="pill" data-a="paie">Statut et retenues</button></div>`, PI.euro)}
    ${pli('i-primes', 'Primes', S.income.bonuses.length ? `${S.income.bonuses.length} prime${S.income.bonuses.length > 1 ? 's' : ''}` : 'Aucune prime', '', `${S.income.bonuses.map(b => ligne('prime:' + b.id, ini(b.name), b.name, b.yearly ? 'Chaque année en ' + moisTxt(ymOf(b.date), { month: 'long' }) : jour(b.date), eur(num(b.gross)), 'brut')).join('') || ''}<div class="acts"><button class="pill" data-a="prime+">Ajouter une prime</button></div>`, PI.cadeau)}
    ${pli('i-loge', 'Avantage logement', h.on ? 'Comparaison avec et sans' : 'Logement fourni par l’employeur', '', `${h.on ? log || '<p class="mut">Ajoute ton salaire pour calculer le gain.</p>' : '<p class="empty">Compare ton salaire avec et sans logement fourni par l’employeur.</p>'}<div class="acts"><button class="pill" data-a="logement">${h.on ? 'Modifier' : 'Ajouter'}</button></div>`, PI.maison)}
    ${pli('i-bareme', 'Barèmes et limites', 'Sources du calcul', '', `<p class="sm">Barème 2027 sur les revenus 2026 : 0 % jusqu'à 11 855 €, 11 % jusqu'à 30 230 €, 30 % jusqu'à 86 438 €, 41 % jusqu'à 185 919 €, puis 45 %. Loi adoptée le 18 décembre 2026, dont la promulgation restait à vérifier le 27 décembre 2026. Il est repris tel quel pour les années suivantes. Les cotisations utilisent les taux de janvier 2026 et le plafond de la Sécurité sociale 2027 (4 075 € par mois). Le revenu du conjoint est supposé identique chaque année. Ce calcul est une estimation et ne remplace pas le simulateur officiel.</p><p class="sm" style="margin-top:8px">Sources : <a href="https://www.datesetdroits.fr/impots-budget/bareme-impot-2027/" rel="noreferrer" target="_blank">barème 2027</a>, <a href="https://www.toutsurmesfinances.com/impots/bareme-de-l-impot-sur-le-revenu.html" rel="noreferrer" target="_blank">abattement de 10 %</a>, <a href="https://www.cleiss.fr/docs/cotisations/france.html" rel="noreferrer" target="_blank">cotisations</a>, <a href="https://www.legisocial.fr/reperes-sociaux/avantage-en-nature-logement-2026.html" rel="noreferrer" target="_blank">avantage logement</a>, <a href="https://www.lesclesdelabanque.com/particulier/fiscalite-pea/" rel="noreferrer" target="_blank">PEA</a>, <a href="https://www.impots.gouv.fr/particulier/declarer-lannee-du-mariage" rel="noreferrer" target="_blank">année du mariage</a>.</p>`, PI.info)}</div></div>`;
  }
};
/* Avant la version 6, seul le net était enregistré : le brut est retrouvé avec le capital restant dû du mois. */
const brutH = x => x.b ?? x.n + Math.round(Calc.patrimoine(S, null, x.d.slice(0, 7)).dettes);
const legNB = (egal, plan) => `<div class="legend"><span><i class="key" style="background:var(--s1)"></i>Net</span><span><i class="key" style="background:var(--s2)"></i>Brut</span>${plan ? '<span>Trait plein : test. Pointillés : mon plan.</span>' : ''}</div>${egal ? '<p class="sm mut" style="margin-top:6px">Sans emprunt, le net et le brut sont identiques : les deux courbes se superposent.</p>' : ''}`;
function dessine() {
  if (!ouvert(view)) return;
  if (view === 'accueil' && S.history.length > 1) courbe($('#ch'), [{ n: 'Brut', c: 'var(--s2)', pts: S.history.map(brutH) }, { n: 'Net', c: 'var(--s1)', pts: S.history.map(h => h.n) }], S.history.map(h => ({ s: jour(h.d), l: jour(h.d) })), 250, S.history.map(h => Date.parse(h.d)));
  if (view === 'projets') courbesProjets();
  if (view !== 'previsions') return;
  const f = sim || S.plan, r = Calc.projeter(S, prices, now(), horizon, f), base = sim ? Calc.projeter(S, prices, now(), horizon, S.plan) : null, fin = r.pts[r.pts.length - 1], dbt = r.pts[0], m1 = r.pts[1], long = horizon <= 36;
  $('#pv').innerHTML = `<p class="mut">Patrimoine net en ${moisTxt(fin.ym)}</p><div class="hero">${eur(fin.net)}</div><p><span class="${cls(fin.net - dbt.net)}">${sg(Math.round(fin.net - dbt.net))}</span> <span class="mut">par rapport à aujourd'hui</span>${base ? `<br><span class="${cls(fin.net - base.pts[base.pts.length - 1].net)}">${sg(Math.round(fin.net - base.pts[base.pts.length - 1].net))}</span> <span class="mut">par rapport à ton plan</span>` : ''}</p>${fin.dettes > .5 ? `<div class="tiles"><div><b>${eur(fin.brut)}</b><span>Patrimoine brut</span></div><div><b>${eur(-fin.dettes)}</b><span>Emprunts restants</span></div></div>` : ''}`;
  const lab = r.pts.map(p => ({ s: moisTxt(p.ym, long ? { month: 'short', year: 'numeric' } : { year: 'numeric' }), l: moisTxt(p.ym) }));
  courbe($('#ch'), [...(base ? [{ n: 'Brut, mon plan', c: 'var(--s2)', dash: 1, pts: base.pts.map(p => p.brut) }, { n: 'Net, mon plan', c: 'var(--s1)', dash: 1, pts: base.pts.map(p => p.net) }] : []), { n: base ? 'Brut, test' : 'Brut', c: 'var(--s2)', pts: r.pts.map(p => p.brut) }, { n: base ? 'Net, test' : 'Net', c: 'var(--s1)', pts: r.pts.map(p => p.net) }], lab);
  const al = [];
  if (f.tout) {
    $('#pb').textContent = pct(Math.max(0, 100 - num(f.av) - num(f.immo)) / 100, 0);
    if (r.entamee) al.push(`En ${moisTxt(r.entamee)}, tes dépenses dépassent tes revenus : la réserve est entamée, puis reconstituée dès que possible.`);
  }
  if (r.courtMois) al.push(`Pendant ${r.courtMois} mois, ton revenu ne suffirait pas à épargner autant après tes dépenses et emprunts. L’épargne est alors limitée à l’argent disponible.`);
  if (r.decouvert) al.push(`Tes comptes courants passeraient sous zéro en ${moisTxt(r.decouvert)}.`);
  if (r.plein) al.push(`Tes livrets atteindraient leur plafond en ${moisTxt(r.plein)}. ${f.tout ? 'Le reste de la réserve voulue est placé.' : 'Le surplus reste sur tes comptes courants.'}`);
  $('#al').innerHTML = legNB(r.pts.every(p => Math.abs(p.net - p.brut) < 1), !!base) + al.map(a => `<div class="note warn">${a}</div>`).join('');
  $('#pl').innerHTML = pli('v-rep', 'Où sera ton argent', f.tout ? 'Réserve, livrets et placements' : 'Livrets et placements', '', `${f.tout ? `<div class="tiles"><div><b>${eur(m1.cible)}</b><span>Réserve visée : ${String(num(f.reserve)).replace('.', ',')} mois de charges</span></div><div><b>${r.pleine ? moisTxt(r.pleine, { month: 'short', year: 'numeric' }) : num(f.reserve) && m1.cible ? 'Pas atteinte' : '–'}</b><span>Réserve complète</span></div><div><b>${eur(fin.cash)}</b><span>Comptes courants à la fin</span></div><div><b>${eur(fin.liv)}</b><span>Livrets à la fin</span></div><div><b>${eur(m1.reste)}</b><span>Disponible à placer le mois prochain</span></div><div><b>${eur(fin.inv)}</b><span>Placements à la fin</span></div></div><div class="scroll" style="margin-top:14px"><table><tr><th>Placements</th><th>Aujourd’hui</th><th>À la fin</th></tr>${[['Bourse', 'bourse'], ['Assurance vie', 'av'], ['Immobilier', 'immo']].map(([n, k]) => `<tr><td>${n}</td><td>${eur(dbt[k])}</td><td>${eur(fin[k])}</td></tr>`).join('')}</table></div>` : `<div class="tiles"><div><b>${eur(m1.ep)}</b><span>Épargné le mois prochain</span></div><div><b>${eur(r.epargne)}</b><span>Épargné au total</span></div><div><b>${eur(fin.inv)}</b><span>Placements à la fin</span></div><div><b>${eur(fin.liv + fin.cash)}</b><span>Livrets et comptes à la fin</span></div></div>`}`, IC.placements);
  const rows = r.pts.filter((p, i) => i && (horizon <= 12 || i === r.pts.length - 1 || p.ym.endsWith('-12')));
  $('#pt').innerHTML = pli('v-detail', `Détail ${horizon <= 12 ? 'par mois' : 'par année'}`, '', '', `<div class="scroll"><table><tr><th>Fin de</th><th>Comptes</th><th>Livrets</th>${f.tout ? '<th>Bourse</th><th>Assurance vie</th><th>Immobilier</th>' : '<th>Placements</th>'}<th>Biens</th><th>Brut</th><th>Emprunts</th><th>Net</th></tr>${rows.map(p => `<tr><td>${moisTxt(p.ym, { month: 'short', year: 'numeric' })}</td><td>${eur(p.cash)}</td><td>${eur(p.liv)}</td>${f.tout ? `<td>${eur(p.bourse)}</td><td>${eur(p.av)}</td><td>${eur(p.immo)}</td>` : `<td>${eur(p.inv)}</td>`}<td>${eur(p.autre)}</td><td>${eur(p.brut)}</td><td>${eur(-p.dettes)}</td><td>${eur(p.net)}</td></tr>`).join('')}</table></div>`, PI.liste) + pli('v-calc', 'Comment c’est calculé', 'Un rendement n’est jamais garanti', '', `<p class="sm mut">Projection en euros courants, sans l'impôt sur les gains. Le taux actuel des livrets (${r.txLivret.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %) est supposé constant.${r.interetsNets ? ` Les espèces rémunérées ajoutent ${eur(r.interetsNets)} d’intérêts après impôt, à taux et solde de départ constants.` : ''} Un rendement en bourse ou dans l’immobilier n'est jamais garanti.${f.tout ? ' Les charges de la réserve comprennent tes dépenses prévues, tes emprunts et le coût du logement retenu sur ton salaire. Dès le premier mois, l’argent au-delà de la réserve est supposé placé. « Immobilier » désigne ici une épargne investie sans crédit, par exemple en parts de SCPI ; un achat à crédit se saisit dans Budget > Emprunts.' : ''}${S.vehicles.length ? ' Tes véhicules suivent leur scénario central.' : ''}</p>`, PI.info);
}
function render(haut) {
  theme(); document.title = 'Mes comptes'; debloque();
  $('#nav').innerHTML = '<b>Mes comptes</b>' + Object.keys(NOM).map(k => `<button data-v="${k}" ${k === view ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${NOM[k]}${!ouvert(k) ? '<i class="cad" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></i><span class="sr">, verrouillé</span>' : ''}</button>`).join('');
  $('#main').dataset.view = document.body.dataset.view = view; $('#main').innerHTML = ouvert(view) ? V[view]() : vVerrou(); entoure(); dessine(); if (haut) scrollTo(0, 0);
  document.querySelectorAll('.seg').forEach(g => { const b = g.querySelector('[aria-pressed=true]'); if (b) g.scrollLeft = b.offsetLeft - g.offsetLeft - (g.clientWidth - b.offsetWidth) / 2; });
}

/* ---------- Recherche ---------- */
async function charge(f) { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw 0; return r.json(); }
async function cherche(q) {
  const b = $('#qr'), t = plat(q.trim()); if (!t) { b.hidden = true; return; }
  if (!catalogue) { try { catalogue = await charge('catalogue.json'); } catch { catalogue = []; } if ($('#q')?.value !== q) return; }
  const isin = q.trim().toUpperCase().replace(/\s/g, ''), mots = t.split(/\s+/), res = [];
  for (const c of catalogue) { const n = plat(c[1]).replace(/^am (?!undi)/, 'amundi ').replace(/^ishare /, 'ishares '), tk = plat(c[2] || ''); let sc = 0; if (c[0] === isin) sc = 9; else if (tk === t) sc = 8; else if (n.startsWith(t)) sc = 6; else if (mots.every(m => n.includes(m))) sc = 4; else if (t.length > 3 && c[0].startsWith(isin)) sc = 3; if (sc) res.push([sc, c]); }
  res.sort((a, b) => b[0] - a[0] || a[1][1].length - b[1][1].length);
  const T = res.slice(0, 8).map(r => r[1]), br = COURTIERS.filter(x => plat(x).includes(t)).slice(0, 4), ok = Calc.isinValide(isin), pf = PLATEFORMES.filter(x => plat(x).includes(t)).slice(0, 4);
  const K = [...new Set([...Object.keys(CRYPTOS), ...Object.keys(prices?.c || {})])].map(c => { const n = plat(CRYPTOS[c] || c), k = plat(c); return [k === t ? 9 : n.startsWith(t) ? 7 : k.startsWith(t) ? 5 : t.length > 2 && mots.every(m => n.includes(m)) ? 4 : 0, c]; }).filter(x => x[0] && !/^LUNA/.test(x[1])).sort((a, b) => b[0] - a[0] || !!CRYPTOS[b[1]] - !!CRYPTOS[a[1]]).slice(0, 5).map(x => x[1]);
  b.hidden = false;
  b.innerHTML = (K.length ? '<h3>Cryptomonnaies</h3>' + K.map(c => `<button data-c="${esc(c)}">${esc(CRYPTOS[c] || c)}<span>${esc(c)}${prices?.c?.[c] ? ' · ' + prix(prices.c[c][0]) : ' · cours à saisir'}</span></button>`).join('') : '') + (T.length ? '<h3>Actions et ETF</h3>' + T.map((c, i) => `<button data-t="${i}">${esc(c[1])}<span>${esc([c[2], c[0], c[3]].filter(Boolean).join(' · '))}</span></button>`).join('') : '') + (br.length ? '<h3>Courtiers</h3>' + br.map((x, i) => `<button data-b="${i}">${esc(x)}<span>Ajouter un compte chez ce courtier</span></button>`).join('') : '') + (pf.length ? '<h3>Plateformes de cryptomonnaies</h3>' + pf.map((x, i) => `<button data-p="${i}">${esc(x)}<span>Ajouter un compte sur cette plateforme</span></button>`).join('') : '') + `<h3>Saisie manuelle</h3><button data-m>Ajouter « ${esc(q.trim())} »<span>${ok ? 'Code ISIN valide' : 'Tu saisiras le nom, le code et le cours'}</span></button>`;
  b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.c) return fTitre(null, { crypto: x.dataset.c, name: CRYPTOS[x.dataset.c] || x.dataset.c }); if (x.dataset.p) return fCompte(null, { type: 'crypto', bank: pf[x.dataset.p] }); if (x.dataset.t) { const c = T[x.dataset.t]; fTitre(null, { name: c[1], isin: c[0] }); } else if (x.dataset.b) fCompte(null, { type: 'cto', bank: br[x.dataset.b] }); else fTitre(null, ok ? { isin } : { name: q.trim() }); };
}

/* ---------- Sauvegarde chiffrée ---------- */
const b64 = u => { let s = ''; for (const x of new Uint8Array(u)) s += String.fromCharCode(x); return btoa(s); }, u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const cle = async (mdp, sel, it) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: it }, await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function chiffre(o, mdp) { const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), it = 600000; return JSON.stringify({ app: 'mes-comptes', v: 1, it, sel: b64(sel), iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cle(mdp, sel, it), new TextEncoder().encode(JSON.stringify(o)))) }); }
async function dechiffre(t, mdp) { const f = JSON.parse(t); if (f.app !== 'mes-comptes') throw 0; return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8(f.iv) }, await cle(mdp, u8(f.sel), f.it), u8(f.data)))); }
function exporter() {
  ouvre(`<form><div class="top"><h2>Sauvegarder</h2>${ferme}</div><p>Le fichier est illisible sans ce mot de passe. Il ne peut pas être récupéré si tu l'oublies.</p><label class="f">Mot de passe (10 caractères minimum)<input type="password" id="m1" autocomplete="new-password"></label><label class="f">Confirmer<input type="password" id="m2" autocomplete="new-password"></label><div class="err" role="alert"></div><div class="acts"><button class="pill main wide">Créer la sauvegarde</button></div></form>`);
  $('form', dlg).onsubmit = async e => {
    e.preventDefault(); const er = $('.err', dlg), m = $('#m1').value; if (m.length < 10) return er.textContent = 'Le mot de passe est trop court.'; if (m !== $('#m2').value) return er.textContent = 'Les deux mots de passe sont différents.';
    er.textContent = 'Chiffrement…'; const nom = `sauvegarde-comptes-${today()}.json`; let fichier;
    try { fichier = new File([await chiffre(S, m)], nom, { type: 'application/json' }); } catch { return er.textContent = 'Le chiffrement a échoué dans ce navigateur.'; }
    ouvre(`<div class="in"><div class="top"><h2>Sauvegarde prête</h2>${ferme}</div><p>Enregistre-la dans Fichiers, puis importe-la sur un autre appareil si besoin.</p><div class="acts"><button class="pill main wide" id="go">Enregistrer le fichier</button></div><div class="err" role="alert"></div></div>`);
    $('#go').onclick = async () => { try { if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [fichier] })) await navigator.share({ files: [fichier] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(fichier); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); } S.backup = new Date().toISOString(); save(); dlg.close(); render(); toast('Vérifie que le fichier est bien enregistré'); } catch (x) { if (x.name !== 'AbortError') $('.err', dlg).textContent = "L'enregistrement n'est pas possible dans cet aperçu."; } };
  };
}
function importer() {
  ouvre(`<form><div class="top"><h2>Importer une sauvegarde</h2>${ferme}</div>${S.accounts.length ? '<div class="note warn">Les données de cet appareil seront remplacées.</div>' : ''}<label class="f">Fichier<br><input type="file" id="fi" accept=".json,application/json" style="margin-top:10px"></label><label class="f">Mot de passe<input type="password" id="m1" autocomplete="current-password"></label><div class="err" role="alert"></div><div class="acts"><button class="pill main wide">Importer</button></div></form>`);
  $('form', dlg).onsubmit = async e => { e.preventDefault(); const er = $('.err', dlg), f = $('#fi').files[0]; if (!f) return er.textContent = 'Choisis un fichier.'; er.textContent = 'Lecture…'; try { const d = await dechiffre(await f.text(), $('#m1').value); if (!Array.isArray(d.accounts)) throw 0; reelles = null; S = merge(d); sim = null; save(); dlg.close(); render(1); toast('Sauvegarde importée'); } catch { er.textContent = 'Mot de passe incorrect ou fichier illisible.'; } };
}
function reglages() {
  ouvre(`<div class="in"><div class="top"><h2>Réglages</h2>${ferme}</div><p class="mut sm">Apparence</p><div class="seg" style="margin-top:4px">${[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, l]) => `<button data-th="${k}" aria-pressed="${S.theme === k}">${l}</button>`).join('')}</div><div class="note">${stockage ? 'Tes données sont enregistrées dans ce navigateur, sur cet appareil. Elles ne sont envoyées nulle part.' : 'Ce navigateur bloque l’enregistrement : tes données seront perdues à la fermeture.'}</div>${VERSION ? `<p class="sm mut">Version ${VERSION}</p>` : ''}${S.ignore.length && !reelles ? `<div class="acts"><button class="pill" id="x4">Réafficher les informations ignorées (${S.ignore.length})</button></div>` : ''}<div class="acts">${reelles ? '' : '<button class="pill" id="x1">Sauvegarder</button>'}<button class="pill" id="x2">Importer</button>${reelles ? '' : '<button class="pill bad" id="x3">Tout effacer</button>'}</div></div>`);
  dlg.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { S.theme = b.dataset.th; save(); render(); reglages(); });
  if ($('#x4')) $('#x4').onclick = () => { S.ignore = []; save(); render(); reglages(); };
  $('#x2').onclick = importer; if (reelles) return; $('#x1').onclick = exporter;
  $('#x3').onclick = e => { const b = e.currentTarget; if (b.dataset.sur) { try { localStorage.removeItem(KEY); } catch { } S = vide(); sim = null; dlg.close(); view = 'accueil'; render(1); } else { b.dataset.sur = 1; b.textContent = 'Confirmer : tout effacer'; } };
}

/* ---------- Projets d’achat ---------- */
/* Onglet Projets : débloqué quand les informations des autres onglets sont complètes. */
const PROJETS = { rp: 'Résidence principale', rs: 'Résidence secondaire', loc: 'Logement à louer', voiture: 'Voiture', moto: 'Moto', fin: 'Placement financier' };
const SUPPORTS = { etf: 'Fonds indiciel (ETF) monde', actions: 'Actions choisies une par une', scpi: 'Parts de SCPI', av: 'Assurance vie, fonds en euros', livret: 'Livret' };
const DUREES = { 15: '15 ans', 20: '20 ans', 25: '25 ans' };
/* Un logement à louer est un investissement qui verse une rente, pas un objectif d'achat. */
const INVEST = ['loc', 'fin'], groupe = inv => Object.fromEntries(Object.entries(PROJETS).filter(([k]) => INVEST.includes(k) === inv));
const IPJ = () => ({ rp: PI.maison, rs: '<path d="M3 19h18M6 19c0-6 2-10 6-13 4 3 6 7 6 13"/>', loc: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v4"/>', voiture: '<path d="M4 16v-4l2-5h12l2 5v4zM4 12h16"/><circle cx="7.500" cy="17" r="1.500"/><circle cx="16.500" cy="17" r="1.500"/>', moto: '<circle cx="6" cy="16" r="3.500"/><circle cx="18" cy="16" r="3.500"/><path d="M6 16l4-6h5l3 6M13 7h3"/>', fin: IC.placements });
const AVIS = {
  livret: ['Livrets', 'L’argent reste disponible et ne peut pas baisser. Son rendement est faible : à réserver à ta réserve et aux projets proches.'],
  av: ['Assurance vie, fonds en euros', 'Peu de risque et un rendement régulier. Convient pour un projet dans 3 à 8 ans.'],
  etf: ['Bourse, fonds indiciel monde dans un PEA', 'Le meilleur rendement passé sur la durée, avec de fortes baisses possibles. À garder au moins 8 ans.'],
  scpi: ['Parts de SCPI', 'De l’immobilier sans gestion et des revenus réguliers. Les frais d’entrée imposent de garder 10 ans environ.'],
  loc: ['Logement à louer', 'Le crédit te permet d’investir plus que ton épargne, en échange de temps et de risques de loyers impayés.'],
  rp: ['Résidence principale', 'Intéressante si tu restes assez longtemps pour amortir les frais d’achat.']
};
/* Cadenas : un onglet s'ouvre quand le précédent est complet, puis le reste. Les données déjà saisies ne sont jamais touchées. */
const ORDRE = Object.keys(NOM);
const complet = v => !manques().some(m => m.v === v) && (v !== 'accueil' || S.accounts.length > 0) && (v !== 'placements' || !S.positions.length || !!prices);
const ouvert = v => !!reelles || v === ORDRE[0] || S.projOk || S.ouverts.includes(v);
function debloque() {
  if (reelles || S.projOk) return; const neufs = [];
  for (let i = 1; i < ORDRE.length; i++) { const v = ORDRE[i]; if (ouvert(v)) continue; if (!ORDRE.slice(0, i).every(complet)) break; S.ouverts = [...S.ouverts, v]; neufs.push(NOM[v]); }
  if (neufs.length) { save(); setTimeout(() => toast(neufs.length > 1 ? `Onglets débloqués : ${neufs.join(', ')}` : `Onglet ${neufs[0]} débloqué`)); }
}
function vVerrou() {
  const e = ORDRE.find(v => !complet(v)) || ORDRE[0], n = ORDRE.indexOf(e), l = manques().filter(m => m.v === e);
  return tete(NOM[view]) + `<div class="carte"><p class="mut">Onglet verrouillé</p><div class="hero" style="font-size:32px">Termine d’abord ${NOM[e]}</div><div class="pas" aria-hidden="true">${ORDRE.map((v, i) => `<i class="${i < n ? 'on' : i === n ? 'ici' : ''}"></i>`).join('')}</div><p class="mut">Étape ${n + 1} sur ${ORDRE.length}. Les onglets se débloquent dans l’ordre, de gauche à droite. Tes données déjà saisies sont conservées.</p><div class="acts"><button class="pill main" data-v="${e}">Ouvrir ${NOM[e]}</button></div></div>
  <div class="plis">${l.length ? pli('verrou', 'Ce qu’il reste à remplir', `${l.length} information${l.length > 1 ? 's' : ''} dans ${NOM[e]}`, '', l.map(rangManque).join(''), PI.info, 'var(--todo)', true) : e === ORDRE[0] ? '<div class="acts"><button class="pill main" data-a="compte+">Ajouter un compte</button></div>' : e === 'placements' ? '<p class="mut">Les cours de bourse n’ont pas pu être chargés. Vérifie ta connexion, puis rouvre l’application.</p>' : ''}</div>`;
}
let pjBase = null;
const loyerActuel = () => { if (S.housing.on && S.income.steps.length) { const h = S.housing, m = h.from && ymOf(h.from) > now() ? ymOf(h.from) : now(), c = calcLogement(m); return Math.max(0, c.cout - Calc.participation({ ...S, housing: { ...h, from: '' } }, m, {}, c)); } return S.budget.items.filter(i => estLoyer(i) && Calc.posteActif(i, now())).reduce((t, i) => t + Calc.posteMois(i), 0); };
/* Rente nette d'un logement loué : ce qui reste chaque mois, crédit, charges et impôts payés. */
function vRente(R, p) {
  const moins = R.pendant < 0, fini = num(p.garde) >= R.ans;
  return `<h3>Ta rente chaque mois</h3><div class="tiles"><div><b class="${cls(R.pendant)}">${sg(Math.round(R.pendant))}</b><span>Pendant le crédit, ${R.ans} ans</span></div><div><b class="${cls(R.apres)}">${sg(Math.round(R.apres))}</b><span>Une fois le crédit remboursé</span></div></div>
    <p class="sm" style="margin:10px 0 12px">${R.apres <= 0 ? 'Charges et impôts dépassent le loyer : à ce prix, ce logement ne donnerait pas de rente.' : moins ? `Le loyer ne paie pas tout au début : tu ajouterais ${eur(-R.pendant)} par mois. Pour qu’il paie tout dès le départ, il faudrait un apport d’environ ${eur(R.seul)}${R.quand ? `, que tu pourrais avoir ${R.quand.k === 1 ? 'dès maintenant' : 'en ' + moisTxt(R.quand.ym)}` : ', hors de portée dans les 20 prochaines années'}.` : 'Le loyer paie le crédit, les charges et les impôts dès le premier mois.'}${R.apres > 0 && !fini ? ` Tu prévois de le garder ${esc(p.garde)} ans : le crédit ne serait pas fini, donc tu ne toucherais pas la rente complète.` : ''} <span class="mut">Montants au moment de l’achat, charges et impôts déduits.</span></p>`;
}
function vProjets() {
  const b = pjBase = Calc.baseProjets(S, prices, now()), cap = Calc.capacite(b, 25, !S.projets.some(p => p.type === 'rs' || p.type === 'loc')), L = S.projets.map(p => ({ p, r: Calc.projet(p, b) })), quand = e => e ? (e.k === 1 ? 'Maintenant' : maj(moisTxt(e.ym, { month: 'short', year: 'numeric' }))) : '';
  L.sort((x, y) => (x.r.judicieux?.k ?? 999) - (y.r.judicieux?.k ?? 999)); const un = L.find(x => x.r.judicieux);
  const T = (n, v, c = '') => `<tr class="${c}"><td>${n}</td><td>${v}</td></tr>`;
  const bloc = ({ p, r }) => {
    const immo = Calc.IMMO.includes(p.type), fin = p.type === 'fin', e = r.judicieux || r.solide || r.possible || r.auj, d = e.d, a = r.auj, m = [], inv = INVEST.includes(p.type), R = p.type === 'loc' ? Calc.rente(p, b, e.k, e !== r.possible) : null, acte = inv ? 'Investissement' : 'Achat';
    if (!r.judicieux) {
      if (!r.seuilOk) m.push(fin ? `Ce placement se garde au moins ${Calc.PJ.mini[p.support]} ans, et tu prévois ${esc(p.garde)} ans.` : !immo ? 'Neuf, il perdrait 20 à 25 % de sa valeur la première année et 40 à 50 % en trois ans. À modèle égal, vise plutôt une occasion de 3 ans environ.' : `Sur ${esc(p.garde)} ans, ${p.type === 'rp' ? 'acheter te laisserait moins d’argent que garder ton logement actuel et placer la différence' : 'ce logement te rapporterait moins que la bourse'}.${r.seuil ? ` Il faudrait le garder au moins ${r.seuil / 12} ans.` : ' Cela reste vrai même en le gardant 30 ans.'}`);
      if (!r.solide) { const z = Calc.projet({ ...p, price: p.price }, b).auj; if (!z.epargne) m.push('Ton épargne, réserve gardée, ne suffit pas dans les 20 prochaines années.'); if (!z.dette) m.push(`Le crédit dépasserait 35 % de tes revenus (${pct(z.effort, 0)} aujourd’hui).`); if (!z.budget) m.push('Il ne te resterait rien à la fin du mois.'); if (!z.poids) m.push('Son coût complet dépasserait 15 % de ton salaire net.'); }
    } else if (r.judicieux.k > 1) { if (!a.epargne) m.push(`Il te manque aujourd’hui ${eur(Math.max(0, (fin ? num(p.price) : a.d.apport) - a.libre))} d’épargne, une fois ta réserve mise de côté.`); if (!a.dette) m.push(`Aujourd’hui, tes crédits atteindraient ${pct(a.effort, 0)} de tes revenus, pour 35 % au maximum.`); if (!a.budget) m.push('Aujourd’hui, ton budget mensuel serait négatif.'); if (!a.poids) m.push('Aujourd’hui, son coût complet dépasserait 15 % de ton salaire net.'); }
    if (p.date) { const w = ymOf(p.date); m.push(!r.possible || w < r.possible.ym ? 'La date que tu souhaites est trop tôt.' : r.judicieux && w >= r.judicieux.ym ? 'La date que tu souhaites convient.' : 'À la date que tu souhaites, l’achat est possible, mais pas encore judicieux.'); }
    const st = r.judicieux ? (p.type === 'rs' || Calc.ROUES.includes(p.type) ? 'Raisonnable pour ton budget' : 'Judicieux') : r.possible ? 'Possible, mais peu judicieux' : 'Hors de portée pour l’instant';
    return pli('j-' + p.id, esc(p.name || PROJETS[p.type]), R && r.possible ? (R.apres > 0 ? `Rente de ${eur(R.apres)} par mois après le crédit` : 'Pas de rente à ce prix') : st, r.judicieux ? quand(r.judicieux) : R && r.possible ? quand(r.possible) : '', `<div class="etapes"><div class="${r.possible ? 'on' : ''}"><b>${r.possible ? quand(r.possible) : 'Pas avant 20 ans'}</b><span>${acte} possible</span></div><div class="${r.judicieux ? 'on' : ''}"><b>${r.judicieux ? quand(r.judicieux) : 'Non'}</b><span>${acte} judicieux</span></div></div>${R ? vRente(R, p) : ''}
    ${m.length ? `<div class="note${r.judicieux ? '' : ' warn'}">${m.join(' ')}</div>` : ''}
    ${fin ? `<div class="scroll"><table>${T('Support', SUPPORTS[p.support])}${T('Versé au total', eur(r.c.verse))}${T(`Valeur dans ${esc(p.garde)} ans, après impôt`, eur(r.c.final), 'tot')}${T('Gain', sg(Math.round(r.c.gain)))}${p.support === 'livret' ? '' : T('Avec 3 points de rendement en moins', eur(r.c.bas))}</table></div>`
    : `<div class="scroll"><table>${T('Prix' + (num(p.share) && num(p.share) < 100 ? ', ta part' : ''), eur(d.prix))}${d.frais ? T('Frais de notaire', eur(d.frais)) : ''}${T(d.credit > 0 ? 'Apport à prévoir' : 'À payer comptant', eur(d.apport))}${d.credit > 0 ? T('Crédit', eur(d.credit)) + T(`Mensualité${immo ? ', assurance comprise' : ''}`, eur(d.mens)) + T('Crédits par rapport à tes revenus', pct(e.effort, 0)) : ''}${T(immo ? 'Charges par mois' : 'Frais par mois', eur(d.charges))}${p.type === 'rp' ? T('Loyer évité par mois', eur(d.loyer)) : p.type === 'loc' ? T('Loyer reçu par mois, un mois vide par an', eur(R.recu)) + T('Impôt sur les loyers par mois', eur(R.impot)) : ''}${immo ? '' : T(`Coût complet par mois, sur ${esc(p.garde)} ans`, eur(e.usure))}${T('Il te resterait par mois', eur(e.solde), 'tot')}</table></div>`}
    ${fin && p.support === 'etf' ? '' : `<h3 style="margin-top:22px">Comparé à la bourse</h3><p class="sm mut">${fin ? 'Mêmes versements placés en bourse' : 'Même argent placé en bourse, aux mêmes dates'} (${String(b.rend).replace('.', ',')} % par an).</p><div class="chart pch" data-pj="${p.id}" data-l="Valeur de ton achat comparée à un placement en bourse"></div><div class="legend"><span><i class="key" style="background:var(--s1)"></i>Ton projet</span><span><i class="key" style="background:var(--s2)"></i>Bourse</span></div><p style="margin-top:8px">Après ${esc(p.garde)} ans : <strong class="${cls(r.c.ecart)}">${sg(Math.round(r.c.ecart))}</strong> ${r.c.ecart >= 0 ? 'en faveur de ton projet' : 'par rapport à la bourse'}.${immo && r.seuil && p.type !== 'rs' ? ` Il dépasse la bourse à partir de ${r.seuil / 12} an${r.seuil > 12 ? 's' : ''} de détention.` : ''}${p.type === 'rs' ? ' C’est un achat de plaisir : ce calcul ne compte pas les vacances que tu ne paierais plus.' : immo || fin ? '' : ' Un véhicule sert à se déplacer ou à se faire plaisir : c’est son coût, pas un placement.'}</p>`}
    ${p.type === 'rp' && S.housing.on ? '<div class="note">Ton logement par l’employeur te coûte peu : il rend l’achat difficile à rentabiliser. S’il devait s’arrêter, modifie le projet et saisis le loyer que tu paierais ailleurs.</div>' : ''}${p.type === 'voiture' || p.type === 'moto' ? (p.etat === 'recent' ? '<div class="note">Bon moment pour l’acheter : autour de 3 ans, la plus forte baisse de valeur est déjà passée.</div>' : '') : ''}
    <div class="acts"><button class="pill" data-a="projet:${p.id}">Modifier</button></div>`, IPJ()[p.type]);
  };
  const pr = S.profil, co = pr.horizon ? Calc.conseils(pr) : [];
  return tete('Projets') + `<div class="two"><div><div class="carte">${un ? `<p class="mut">${INVEST.includes(un.p.type) ? 'Prochain investissement judicieux' : 'Prochain achat judicieux'}</p><div class="hero" style="font-size:36px">${quand(un.r.judicieux)}</div><p class="mut">${esc(un.p.name || PROJETS[un.p.type])}</p>` : `<p class="mut">Tes objectifs et investissements</p><div class="hero" style="font-size:32px">${L.length ? 'Rien de judicieux pour l’instant' : 'Prépare la suite'}</div><p class="mut">${L.length ? 'Ouvre un projet pour voir ce qui bloque.' : 'Réponds à quelques questions : l’application calcule quand acheter ou investir, et si cela vaut le coup.'}</p>`}<div class="acts"><button class="pill main" data-a="guideProjets">${pr.horizon ? 'Refaire le guide' : 'Commencer le guide'}</button></div></div></div>
  <div class="plis">${pr.horizon || L.length ? [[false, 'Mes objectifs', 'Ce que tu veux acheter pour toi.', 'projet+', 'Ajouter un objectif'], [true, 'Mes investissements', 'Ce qui fait travailler ton argent.', 'projetInv+', 'Ajouter un investissement']].map(([v, t, h, a, bt]) => { const X = L.filter(x => INVEST.includes(x.p.type) === v); return `<div class="gr"><h2>${t}</h2>${X.length ? '' : `<p class="sm mut">${h}</p>`}</div>${X.map(bloc).join('')}<div class="acts"><button class="pill" data-a="${a}">${bt}</button></div>`; }).join('') + '<div class="gr"><h2>Pour décider</h2></div>' : ''}
  ${pli('j-cap', 'Ce que tu peux acheter', 'Aujourd’hui, à toi seul', eur(cap.emprunt + cap.libre), `<div class="tiles"><div><b>${eur(cap.emprunt)}</b><span>Emprunt maximal sur 25 ans</span></div><div><b>${eur(cap.libre)}</b><span>Épargne disponible</span></div></div><p class="sm mut" style="margin-top:12px">${eur(cap.mens)} par mois au maximum, soit 35 % de ton net avant impôt, crédits en cours déduits. ${cap.manque > .5 ? `Ta réserve de ${b.reserve} mois n’est pas encore complète : il manque ${eur(cap.manque)}.` : `Ta réserve de ${b.reserve} mois est laissée de côté.`} Les frais d’achat sont à payer dans ce total. Ta banque peut décider autrement.</p>`, PI.calcul)}
  ${L.length > 1 ? pli('j-comp', 'Comparer mes projets', 'Du plus au moins rentable', '', `<div class="scroll"><table><tr><th>Projet</th><th>Quand</th><th>Écart</th></tr>${L.slice().sort((x, y) => y.r.c.ecart - x.r.c.ecart).map(({ p, r }) => `<tr><td>${esc(p.name || PROJETS[p.type])}<br><span class="sm mut">sur ${esc(p.garde)} ans</span></td><td>${r.judicieux ? quand(r.judicieux) : 'Non'}</td><td class="${cls(r.c.ecart)}">${sg(Math.round(r.c.ecart))}</td></tr>`).join('')}</table></div><p class="sm mut" style="margin-top:10px">L’écart compare chaque projet à la même somme placée en bourse. Chaque projet est calculé comme s’il était le seul. En réaliser un repousse les autres : une fois acheté, saisis son crédit dans Budget et mets tes soldes à jour.</p>`, PI.liste) : ''}
  ${co.length ? pli('j-prof', 'Les placements adaptés', 'Selon tes réponses au guide', '', co.slice(0, 3).map((x, i) => `<div class="row"><span class="av" aria-hidden="true">${i + 1}</span><span class="t"><strong>${AVIS[x.k][0]}</strong><span>${AVIS[x.k][1]}</span></span></div>`).join('') + `<p class="sm mut" style="margin-top:10px">Le moins adapté à tes réponses : ${AVIS[co[co.length - 1].k][0].toLowerCase()}. Ce classement suit seulement tes réponses, pas tes chiffres : en cas de désaccord, fie-toi au calcul du projet. Il ne remplace pas un conseiller et ne désigne aucun titre à acheter.</p>`, IC.placements) : ''}
  ${pli('j-marche', 'Est-ce le bon moment ?', 'Repères au 28 décembre 2026', '', `<div class="scroll"><table>${T('Crédit immobilier sur 25 ans', '3,88 %')}${T('Crédit immobilier sur 20 ans', '3,78 %')}${T('Prix des logements anciens sur un an', '-1,2 %')}${T('Prêt personnel de plus de 6 000 €', '6,42 %')}</table></div><p class="sm" style="margin-top:12px"><strong>Immobilier.</strong> Les prix baissent légèrement, ce qui laisse de la place pour négocier. Les taux ont monté : une autre source donnait 3,25 % sur 25 ans en janvier. Personne ne peut prévoir la suite : ta situation compte plus que le moment.</p><p class="sm" style="margin-top:8px"><strong>Premier achat.</strong> À partir du 1er avril 2027, le prêt à taux zéro doit s’ouvrir aux moins de 35 ans pour un logement ancien avec travaux, partout en France et sous conditions de revenus. La loi attendait encore la décision du Conseil constitutionnel. Il n’est pas compté dans les calculs.</p><p class="sm" style="margin-top:8px"><strong>Frais de notaire.</strong> La hausse votée par de nombreux départements s’applique jusqu’au 31 mars 2028, sauf pour un premier achat en résidence principale.</p><p class="sm mut" style="margin-top:10px">Sources : <a href="https://www.cafpi.fr/credit-immobilier/barometre-taux/actualites-taux/analyse-taux-credit-immobilier-decembre-2026" target="_blank" rel="noreferrer">taux Cafpi</a>, <a href="https://www.moneyvox.fr/credit/actualites/107195/credit-immobilier-les-nouveaux-taux-sur-15-20-et-25-ans-selon-votre-apport-personnel" target="_blank" rel="noreferrer">taux de janvier</a>, <a href="https://insee.fr/fr/statistiques/9177960" target="_blank" rel="noreferrer">prix Insee</a>, <a href="https://www.banque-france.fr/fr/publications-et-statistiques/statistiques/taux-dusure-2026-q4" target="_blank" rel="noreferrer">Banque de France</a>, <a href="https://www.jechange.fr/credit/news/ptz-2027-moins-35-ans-ancien-travaux-grandes-villes-1er-avril" target="_blank" rel="noreferrer">prêt à taux zéro</a>, <a href="https://www.legifiscal.fr/reperes-fiscaux/droits-mutation-titre-onereux-dmto-taux.html" target="_blank" rel="noreferrer">droits de mutation</a>.</p>`, IC.previsions)}
  ${pli('j-calc', 'Comment c’est calculé', 'Règles et hypothèses', '', `<p class="sm"><strong>Possible</strong> : tu peux payer l’apport en gardant 3 mois de charges, tes crédits restent sous 35 % de tes revenus et ton budget mensuel reste positif.</p><p class="sm" style="margin-top:8px"><strong>Judicieux</strong> : en plus, tu gardes ta réserve entière (${b.reserve} mois) et ton apport est plus solide : frais et 10 % du prix pour un logement, 20 % pour un véhicule à crédit. Un logement où tu habites ou que tu loues doit faire mieux que la bourse sur la durée prévue. Un véhicule doit coûter moins de 15 % de ton net, tout compris, et ne pas être neuf. Un placement doit être gardé assez longtemps.</p><p class="sm" style="margin-top:8px"><strong>Rente</strong> : loyer reçu 11 mois sur 12, moins les charges, l’impôt et les prélèvements sociaux au régime micro, puis moins la mensualité tant que le crédit court.</p><p class="sm" style="margin-top:8px"><strong>Hypothèses modifiables</strong> : hausse des prix de l’immobilier de 1 % par an, taux du crédit et durée dans chaque projet ; rendements, inflation et réserve dans Prévisions.</p><p class="sm" style="margin-top:8px"><strong>Hypothèses fixes</strong> : frais de notaire de 8 % dans l’ancien et 3 % dans le neuf, assurance du crédit de 0,3 %, frais de revente de 5 %, un mois sans locataire par an, 70 % des loyers comptés par la banque, charges de 1,2 % du prix par an si tu ne les connais pas, frais d’entrée de SCPI de 10 %. Les règles de 15 % pour un véhicule et de 1,2 % de charges sont des choix prudents, pas des normes officielles.</p><p class="sm" style="margin-top:8px"><strong>Non compté</strong> : l’impôt dû si tu vends des placements pour payer l’apport, le prêt à taux zéro, les travaux et une hausse des taux. La baisse de valeur d’une moto suit celle d’une voiture, faute de source propre aux motos.</p><p class="sm mut" style="margin-top:10px">Sources : <a href="https://cafpi.fr/credit-immobilier/actualites/hcsf-2026-pas-d-assouplissement-des-regles-du-credit-immobilier-ce-que-cela-change-pour-votre-projet" target="_blank" rel="noreferrer">règle des 35 %</a>, <a href="https://www.meilleurtaux.com/credit-immobilier/calcul-taux-endettement" target="_blank" rel="noreferrer">loyers à 70 %</a>, <a href="https://www.laforet.com/blog/achat/combien-apport-acheter-bien-immobilier-2026" target="_blank" rel="noreferrer">apport</a>, <a href="https://www.pap.fr/calcul-frais-notaire" target="_blank" rel="noreferrer">frais de notaire</a>, <a href="https://www.investissement-locatif.com/lmnp-2026.html" target="_blank" rel="noreferrer">location meublée</a>, <a href="https://www.capcar.fr/blog/calculer-decote-voiture" target="_blank" rel="noreferrer">baisse de valeur des voitures</a>, <a href="https://www.lafinancepourtous.com/decryptages/marches-financiers/produits-financiers/actions-2/la-performance-des-actions/les-actions-sont-elles-le-placement-le-plus-rentable-a-long-terme/" target="_blank" rel="noreferrer">rendements passés</a>.</p>`, PI.info)}</div></div>`;
}
function courbesProjets() {
  document.querySelectorAll('.pch').forEach(el => { const p = S.projets.find(x => x.id === el.dataset.pj); if (!p || !el.clientWidth || !pjBase) return; const r = Calc.projet(p, pjBase), d = ymAdd(now(), p.type === 'fin' ? 0 : r.ref.k); courbe(el, [{ n: 'Bourse', c: 'var(--s2)', pts: r.c.pts.map(x => x.bourse) }, { n: 'Ton projet', c: 'var(--s1)', pts: r.c.pts.map(x => x.achat) }], r.c.pts.map(x => { const m = ymAdd(d, x.t); return { s: m.slice(0, 4), l: moisTxt(m) }; }), 210); });
}
/* Guide : profil, choix des projets, puis une fiche courte par projet. */
function guideProjets() {
  form('Tes objectifs', [
    { k: 'but', l: 'Que veux-tu surtout faire de ton argent ?', t: 'select', o: { grandir: 'Le faire grandir', loger: 'Me loger', revenus: 'Recevoir des revenus réguliers', plaisir: 'Me faire plaisir' } },
    { k: 'horizon', l: 'Quand auras-tu besoin de la plus grande partie ?', t: 'select', o: { court: 'Dans moins de 3 ans', moyen: 'Dans 3 à 8 ans', long: 'Dans 8 à 15 ans', tres: 'Dans plus de 15 ans' } },
    { k: 'risque', l: 'Si tes placements perdaient 20 % en un an, que ferais-tu ?', t: 'select', o: { faible: 'Je vendrais pour ne pas perdre plus', moyen: 'J’attendrais que ça remonte', fort: 'J’en achèterais davantage' } },
    { k: 'temps', l: 'Combien de temps veux-tu y consacrer ?', t: 'select', o: { peu: 'Le moins possible', moyen: 'Quelques heures par mois', fort: 'Beaucoup, cela m’intéresse' } },
    { k: 'mobil', l: 'Combien de temps penses-tu rester dans la même ville ?', t: 'select', o: { court: 'Moins de 4 ans', moyen: '4 à 8 ans', long: 'Plus de 8 ans' } }
  ], { but: 'grandir', horizon: 'long', risque: 'moyen', temps: 'peu', mobil: 'moyen', ...S.profil }, v => { S.profil = { ...v }; setTimeout(choixProjets); }, null, '<p class="mut">Étape 1 sur 3. Il n’y a pas de mauvaise réponse.</p>');
}
function choixProjets() {
  const champ = ([k, l]) => ({ k, l, t: 'check', h: { rp: 'Le logement où tu habiterais.', rs: 'Une maison de vacances.', loc: 'Pour recevoir une rente tous les mois.', fin: 'Bourse, SCPI, assurance vie ou livret.' }[k] });
  form('Tes projets', [{ t: 'titre', l: 'Mes objectifs', h: 'Ce que tu veux acheter pour toi.' }, ...Object.entries(groupe(false)).map(champ), { t: 'titre', l: 'Mes investissements', h: 'Ce qui fait travailler ton argent.' }, ...Object.entries(groupe(true)).map(champ)], Object.fromEntries(S.projets.map(p => [p.type, true])), v => { const T = Object.keys(PROJETS).filter(k => v[k] && !S.projets.some(p => p.type === k)); if (!T.length && !S.projets.length) return 'Choisis au moins un projet.'; const suite = () => { const t = T.shift(); if (t) fProjet(null, t, suite); }; setTimeout(suite); }, null, '<p class="mut">Étape 2 sur 3. Coche ce qui te fait envie, même pour plus tard. Tes projets déjà créés sont conservés.</p>');
}
function fProjet(p, type, suite) {
  const neuf = !p; type = p?.type || type; const immo = Calc.IMMO.includes(type), roues = Calc.ROUES.includes(type), b = Calc.baseProjets(S, prices, now(), 12), cap = Calc.capacite(b, 25, type === 'rp'), deux = type === 'rp' && num(S.housing.co), P = Calc.PJ;
  const pre = { name: PROJETS[type], share: deux ? String(100 - num(S.housing.co)) : '100', date: '', ...(immo ? { etat: 'ancien', duree: '25', taux: String(P.taux[25]), evo: String(P.evo), garde: type === 'rp' ? { court: '3', moyen: '6', long: '12' }[S.profil.mobil] || '10' : type === 'loc' ? '30' : '20', charges: '', loyer: type === 'rp' ? String(Math.round(loyerActuel())) : '', meuble: 'meuble' } : roues ? { etat: 'recent', finance: 'comptant', duree: '4', taux: String(P.conso), garde: '5', charges: '' } : { support: { court: 'livret', moyen: 'av' }[S.profil.horizon] || 'etf', price: '0', mensuel: '', garde: { court: '2', moyen: '5', long: '12', tres: '20' }[S.profil.horizon] || '10' }) };
  form(neuf ? PROJETS[type] : 'Modifier le projet', [
    { k: 'name', l: 'Nom du projet', r: 1 },
    ...(immo ? [
      { k: 'price', l: 'Prix total en euros, hors frais', t: 'num', r: 1, h: `Regarde trois annonces qui te plaisent et saisis un prix moyen. Repère : tu pourrais emprunter environ ${eur(cap.emprunt)} à toi seul.` },
      { k: 'share', l: 'Ta part en %', t: 'num', h: 'Mets 50 si vous achetez à deux à parts égales. Seule ta part est calculée.' },
      { k: 'etat', l: 'Logement', t: 'select', o: { ancien: 'Ancien', neuf: 'Neuf' } },
      ...(type === 'rp' ? [{ k: 'loyer', l: 'Loyer que tu n’aurais plus à payer par mois, en euros', t: 'num', h: 'Prérempli avec ce que ton logement actuel te coûte vraiment.' }] : type === 'loc' ? [{ k: 'loyer', l: 'Loyer que tu recevrais par mois, en euros', t: 'num', r: 1, h: 'Loyer total hors charges, pour un logement semblable dans le même quartier.' }, { k: 'meuble', l: 'Location', t: 'select', o: { meuble: 'Meublée', vide: 'Vide' } }] : []),
      { k: 'charges', l: 'Charges totales par an en euros (facultatif)', t: 'num', h: 'Taxe foncière, copropriété, assurance et entretien. Laisse vide pour une estimation à 1,2 % du prix.' },
      { k: 'garde', l: 'Années pendant lesquelles tu le garderais', t: 'num', r: 1 },
      { k: 'duree', l: 'Durée du crédit', t: 'select', o: DUREES, on: v => ({ taux: String(P.taux[v.duree]) }) }, { k: 'taux', l: 'Taux du crédit hors assurance en %', t: 'num', h: 'Moyenne de décembre 2026.' },
      { k: 'evo', l: 'Évolution des prix par an en %', t: 'num', neg: 1, h: 'Hypothèse prudente : 1 %.' }
    ] : roues ? [
      { k: 'price', l: 'Prix en euros', t: 'num', r: 1, h: 'Regarde trois annonces et saisis un prix moyen.' },
      { k: 'etat', l: 'Âge du véhicule', t: 'select', o: { neuf: 'Neuf', recent: 'Occasion de 2 à 7 ans', ancien: 'Occasion de 8 ans ou plus', collection: 'Collection' } },
      { k: 'charges', l: 'Assurance, carburant et entretien par mois, en euros', t: 'num', r: 1 },
      { k: 'garde', l: 'Années pendant lesquelles tu le garderais', t: 'num', r: 1 },
      { k: 'finance', l: 'Paiement', t: 'select', o: { comptant: 'Comptant', credit: 'À crédit' } },
      { k: 'duree', l: 'Durée du crédit en années', t: 'num', s: v => v.finance === 'credit' }, { k: 'taux', l: 'Taux du crédit en %', t: 'num', s: v => v.finance === 'credit', h: 'Moyenne des prêts personnels de plus de 6 000 €. En dessous de ce montant, les taux sont plus élevés.' },
      { k: 'share', l: 'Ta part du prix en %', t: 'num' }
    ] : [
      { k: 'support', l: 'Placement', t: 'select', o: SUPPORTS }, { k: 'price', l: 'Somme placée au départ, en euros', t: 'num' }, { k: 'mensuel', l: 'Somme ajoutée chaque mois, en euros', t: 'num' }, { k: 'garde', l: 'Années avant d’en avoir besoin', t: 'num', r: 1 }
    ]),
    { k: 'date', l: 'Date souhaitée (facultatif)', t: 'date' }
  ], p || pre, v => {
    if (!fin(v) && !num(v.price)) return 'Saisis un prix supérieur à zéro.'; if (type === 'fin' && !num(v.price) && !num(v.mensuel)) return 'Saisis une somme de départ ou une somme par mois.';
    if (num(v.garde) < 1 || num(v.garde) > 40) return 'La durée doit être comprise entre 1 et 40 ans.'; if ('share' in v && (num(v.share) > 100 || v.share !== '' && !num(v.share))) return 'Ta part doit être comprise entre 1 et 100 %.'; if (roues && v.finance === 'credit' && (num(v.duree) <= 0 || num(v.duree) > 10)) return 'La durée du crédit doit être comprise entre 1 et 10 ans.';
    if (neuf) S.projets.push({ ...v, type, id: uid() }); else Object.assign(p, v); if (suite) setTimeout(suite);
  }, neuf ? null : () => { S.projets = S.projets.filter(x => x !== p); }, neuf && suite ? '<p class="mut">Étape 3 sur 3. Les champs sont préremplis quand c’est possible.</p>' : '');
}
const fin = v => 'support' in v;
const ajouteProjet = inv => form(inv ? 'Ajouter un investissement' : 'Ajouter un objectif', [{ k: 'type', l: inv ? 'Type d’investissement' : 'Type d’achat', t: 'select', o: groupe(inv) }], { type: inv ? 'loc' : 'rp' }, v => { setTimeout(() => fProjet(null, v.type)); });

/* ---------- Exemple fictif ---------- */
function exemple() {
  reelles = S; const d = n => { const x = ymAdd(now(), n); return x + '-05'; }, y = +now().slice(0, 4);
  S = merge({ theme: S.theme, discret: S.discret, accounts: [{ id: 'a', type: 'courant', bank: 'Banque Exemple', name: '', balance: '1840', share: '100' }, { id: 'b', type: 'livretA', bank: 'Banque Exemple', balance: '6200', rate: '1.7', cap: '22950', share: '100' }, { id: 'c', type: 'commun', bank: 'Banque Fictive', balance: '900', share: '50' }, { id: 'd', type: 'pea', bank: 'Courtier Exemple', balance: '150', share: '100', open: '2023-04-03', paid: '4000' }],
    positions: [{ id: 'p', account: 'd', name: 'ETF Exemple Monde', isin: '', qty: '40', pru: '92', manual: '108.5', manualDate: today() }, { id: 'q', account: 'd', name: 'Société Exemple', isin: '', qty: '5', pru: '64', manual: '59.2', manualDate: today() }],
    loans: [{ id: 'l', type: 'etudiant', amount: '12000', start: d(-14), months: '60', rate: '1.2', ins: '0.2', share: '100' }],
    budget: { mode: 'cat', global: '1500', items: [{ id: '1', name: 'Loyer', cat: 'Loyer', amount: '690', freq: 'mois', share: '100' }, { id: '2', name: 'Courses', cat: 'Courses', amount: '260', freq: 'mois', share: '100' }, { id: '3', name: 'Téléphone et internet', cat: 'Abonnements', amount: '38', freq: 'mois', share: '100' }, { id: '4', name: 'Assurance', cat: 'Assurances', amount: '180', freq: 'an', share: '100' }, { id: '5', name: 'Sorties', cat: 'Restaurants et sorties', amount: '170', freq: 'mois', share: '100' }] },
    real: { [now()]: { Loyer: '690', Courses: '291', Abonnements: '38', 'Restaurants et sorties': '124' } },
    income: { steps: [{ id: 's', gross: '32000', from: y - 1 + '-01-01' }], bonuses: [{ id: 'z', name: 'Prime annuelle', gross: '1200', date: y + '-06-15', yearly: true }], cadre: false, other: '40', netKnown: '' },
    vehicles: [{ id: 'v', type: 'moto', name: 'Moto Exemple 500', year: '1990', version: '', km: '38000', body: 'bon', meca: 'bon', cycle: 'moyen', price: '1900', buy: y - 4 + '-05-10', works: '350', ins: '14', insPer: 'mois', kmMois: '120', conso: '5.5', litre: '1.8', maint: '110', other: '', inBudget: true, c1: '900', c2: '1800', c3: '2600', c4: '3700', trendLow: '-3', trend: '1', trendHigh: '4', share: '100', count: true, collection: true, asOf: today() }],
    tax: { firstYear: '2025' }, profil: { but: 'loger', horizon: 'long', risque: 'moyen', temps: 'peu', mobil: 'long' }, projets: [{ id: 'j1', type: 'rp', name: 'Appartement Exemple', price: '160000', share: '100', etat: 'ancien', duree: '25', taux: '3.88', evo: '1', garde: '15', charges: '', loyer: '690', date: '' }, { id: 'j2', type: 'voiture', name: 'Voiture Exemple', price: '9000', share: '100', etat: 'recent', finance: 'comptant', duree: '4', taux: '6.42', garde: '5', charges: '120', date: '' }], history: [-5, -4, -3, -2, -1].map((n, i) => ({ d: d(n).slice(0, 8) + '05', n: [4050, 4700, 5180, 5990, 6500][i], b: [14100, 14550, 14830, 15440, 15760][i] })) });
  sim = null; save(); render(1);
}

/* ---------- Actions ---------- */
const trouve = (l, id) => l.find(x => x.id === id);
const A = {
  todo(id) { const m = manques().find(x => x.id === id); if (!m) return; const [k, ...z] = m.a.split(':'); vise = m.k; if (k === 'vehicule') return fVehicule(trouve(S.vehicles, z[0])); A[k](z.length ? z.join(':') : undefined); },
  ignorer(id) { S.ignore = [...S.ignore, id]; save(); render(); toast('Ignoré. Tu peux le réafficher dans Réglages.'); },
  detail(id) {
    const a = trouve(S.accounts, id);
    ouvre(`<div class="in"><div class="top"><h2>${esc(nomCompte(a))}</h2>${ferme}</div><p>${num(a.balance) ? `Tu as saisi ${eur(num(a.balance))}, sans indiquer les titres achetés.` : 'Aucun titre n’est encore saisi.'} Pour voir ton gain, ajoute chaque titre avec sa quantité et son prix d’achat.</p>${num(a.balance) ? '<div class="note warn">Après avoir ajouté tes titres, ne laisse dans « Solde » que les espèces. Sinon, tes titres seraient comptés deux fois.</div>' : ''}<div class="acts"><button class="pill main wide" id="d1">Ajouter mes titres</button><button class="pill wide" id="d2">Modifier le solde</button>${num(a.balance) ? '<button class="pill wide" id="d3">Il n’y a que des espèces</button>' : ''}</div></div>`);
    $('#d1').onclick = () => { dlg.close(); view = 'placements'; render(1); $('#q').focus(); }; $('#d2').onclick = () => fCompte(a); if ($('#d3')) $('#d3').onclick = () => { dlg.close(); A.ignorer('titres:' + id); };
  },
  ouvre(x) { const [v, id] = x.split('/'); plis.set(id, true); view = v; render(1); document.querySelector(`[data-p="${id}"]`)?.scrollIntoView({ block: 'start' }); },
  guideProjets, 'projet+': () => ajouteProjet(false), 'projetInv+': () => ajouteProjet(true), projet: id => fProjet(trouve(S.projets, id)),
  oeil() { S.discret = !S.discret; save(); render(); toast(S.discret ? 'Gros montants masqués' : 'Montants affichés'); },
  guide, point() { month = ymAdd(month, -1); render(1); fReel(); }, loyerDouble: id => { S.budget.items = S.budget.items.filter(i => i.id !== id); save(); render(); toast('Loyer retiré des dépenses'); },
  reglages, exporter, importer, exemple, soldes: fSoldes, reel: fReel, paie: fPaie, carriere, logement: fLogement, partage: fPartage, situation: fImpot, revenus: () => fRevenus(taxYear),
  'vehicule+': () => fVehicule(), vehicule: id => vVehicule(trouve(S.vehicles, id)), fiche,
  finEx() { S = reelles; reelles = null; sim = null; render(1); }, 'compte+': () => fCompte(), 'livret+': () => fCompte(null, { type: 'livretA', rate: TYPES.livretA[1], cap: TYPES.livretA[2] }), 'invest+': () => fCompte(null, { type: 'pea' }), 'poste+': () => fPoste(), 'pret+': () => fPret(), 'salaire+': () => fSalaire(), 'prime+': () => fPrime(),
  compte: id => fCompte(trouve(S.accounts, id)), titre: id => fTitre(trouve(S.positions, id)), poste: id => fPoste(trouve(S.budget.items, id)), pret: id => fPret(trouve(S.loans, id)), salaire: id => fSalaire(trouve(S.income.steps, id)), prime: id => fPrime(trouve(S.income.bonuses, id)),
  mois: n => { month = ymAdd(month, +n); render(); }, bmode: m => { S.budget.mode = m; save(); render(); }, hor: m => { horizon = +m; render(); }, an: a => { taxYear = +a; render(); },
  strat(m) { sim = { ...(sim || S.plan), tout: !!m }; render(); },
  planOk() { S.plan = sim; sim = null; save(); render(); toast('Plan enregistré'); }, planNon() { sim = null; render(); }
};
document.addEventListener('click', e => {
  const z = e.target.closest('summary')?.parentElement; if (z?.dataset.p) plis.set(z.dataset.p, !z.open);
  const n = e.target.closest('[data-v]'); if (n) { view = n.dataset.v; render(1); return; }
  const a = e.target.closest('[data-a]'); if (!a) return; const i = a.dataset.a.indexOf(':'), k = i < 0 ? a.dataset.a : a.dataset.a.slice(0, i); vise = champsVides(a.dataset.a); A[k]?.(i < 0 ? undefined : a.dataset.a.slice(i + 1));
});
const regle = (k, v) => { sim = { ...(sim || S.plan), [k]: v }; const o = { av: 'immo', immo: 'av' }[k]; if (o && num(sim.av) + num(sim.immo) > 100) { sim[k] = Math.min(100, Math.max(0, v)); sim[o] = 100 - sim[k]; for (const p of ['#n-', '#s-']) $(p + o).value = sim[o]; } document.querySelectorAll('[data-a^=plan]').forEach(b => b.disabled = false); dessine(); };
$('#main').addEventListener('toggle', e => { if (e.target.open && e.target.querySelector('.chart')) dessine(); }, true);
$('#main').addEventListener('input', e => {
  const t = e.target; if (t.id === 'q') cherche(t.value);
  if (t.dataset.s) { $('#n-' + t.dataset.s).value = t.value.replace('.', ','); regle(t.dataset.s, +t.value); }
  else if (t.id.startsWith('n-')) { const k = t.id.slice(2), v = Math.max(-50, Math.min(100, num(t.value))); $('#s-' + k).value = v; regle(k, v); }
});
$('#main').addEventListener('change', e => { const t = e.target; if (t.id === 'bg') { S.budget.global = String(num(t.value) || ''); save(); render(); } if (t.id === 'sepa') { S.tax.separate = t.checked; save(); render(); } });
let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw) { lw = innerWidth; dessine(); } });

/* Une nouvelle version en ligne est chargée d'elle-même, sauf pendant une saisie. Les données restent dans localStorage. */
const VERSION = document.currentScript?.src.match(/v=(\d+)/)?.[1] || '';
async function majVersion() {
  if (!VERSION || !/^http/.test(location.protocol)) return;
  try {
    const v = (await (await fetch('index.html', { cache: 'no-store' })).text()).match(/app\.js\?v=(\d+)/)?.[1];
    if (!v || +v <= +VERSION || dlg.open || /^(INPUT|SELECT)$/.test(document.activeElement?.tagName) || sessionStorage.getItem('maj') === v) return;
    sessionStorage.setItem('maj', v); location.reload();
  } catch { }
}
async function majCours() { try { const p = await charge('prices.json'); if (p && p.p) { const neuf = !prices || p.updated !== prices.updated; prices = p; if (neuf) { save(); if (!dlg.open && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) render(); } } } catch { } }
render(); majCours(); setInterval(() => { if (!document.hidden) majCours(); }, 3e5);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { majCours(); majVersion(); } });
majVersion();
try { navigator.storage?.persist?.().catch(() => { }); } catch { }
try { if (location.protocol === 'https:') navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).catch(() => { }); } catch { }
}
