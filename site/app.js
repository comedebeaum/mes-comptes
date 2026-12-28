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
const vide = () => ({ v: 1, theme: 'auto', discret: false, ignore: [], accounts: [], positions: [], loans: [], vehicles: [], budget: { mode: 'global', global: '', items: [] }, real: {}, income: { steps: [], bonuses: [], cadre: false, other: '', netKnown: '' }, housing: { on: false, mode: 'brut', amount: '', bail: '', charges: '', mrh: '', frais: '', patron: '50', plafond: '', value: '', rooms: '1', rent: '', share: '100', from: '', co: '', coBase: 'cout' }, tax: { status: 'seul', firstYear: '', marriage: '', separate: false, partner: '', children: '0', real: '', partnerReal: '', known: {}, capital: {} }, plan: { tout: true, reserve: 6, av: 20, immo: 20, rav: 2.6, rimmo: 3, pct: 20, invest: 50, rend: 5, infl: 2, growth: 0 }, history: [], backup: '' });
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
const GROS = '.hero, .tiles b, .tv, tr.tot td';
const cacher = el => { if (S.discret) el.querySelectorAll(GROS).forEach(x => { const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, t = n.data.replace(/[+\-−]?\d[\d\s]*(,\d+)?\s*€/g, CACHE); if (t !== n.data) n.data = t; } }); };
for (const el of [$('#main'), dlg]) new MutationObserver(() => cacher(el)).observe(el, { childList: true, subtree: true });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const ferme = `<button type="button" class="gear" data-close aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
function ouvre(html) { dlg.innerHTML = html; dlg.querySelectorAll('[data-close]').forEach(b => b.onclick = () => dlg.close()); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
/* champs : {k,l,t:text|num|int|date|select|check|list,o,h,s:visible(v),r:requis} */
function form(titre, champs, val, ok, suppr, intro = '') {
  const v = { ...val };
  ouvre(`<form novalidate><div class="top"><h2>${esc(titre)}</h2>${ferme}</div>${intro}${champs.map(c => {
    const id = 'f-' + c.k, x = v[c.k] ?? '', h = c.h ? `<small>${esc(c.h)}</small>` : '';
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
    const c = champs.find(c => 'f-' + c.k === e.target.id); if (c && c.on) { lire(); const n = c.on(v) || {}; for (const k in n) document.getElementById('f-' + k).value = n[k]; } montre(); e.target.closest('.todo-f')?.classList.toggle('ok', !!e.target.value.trim());
    if (c && c.t === 'list') { const q = plat(e.target.value), r = $('#' + e.target.id + '-r'), m = q ? c.o.filter(x => plat(x).includes(q) && x !== e.target.value).slice(0, 6) : []; r.hidden = !m.length; r.innerHTML = m.map(x => `<button type="button">${esc(x)}</button>`).join(''); r.querySelectorAll('button').forEach((b, i) => b.onclick = ev => { ev.preventDefault(); e.target.value = m[i]; r.hidden = true; }); }
  });
  dlg.querySelector('form').onsubmit = e => {
    e.preventDefault(); lire(); let err = '';
    for (const c of champs) { if (c.s && !c.s(v)) continue; if (c.r && !v[c.k]) { err = `Renseigne « ${c.l} ».`; break; }
      if ((c.t === 'num' || c.t === 'int') && v[c.k] !== '') { const z = v[c.k].replace(/[\s\u202f\u00a0€%]/g, '').replace(',', '.'); if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(z) || (!c.neg && +z < 0)) { err = `« ${c.l} » doit être un nombre${c.neg ? '' : ' positif'}.`; break; } v[c.k] = z; } }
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
  form(neuf ? `Ajouter ${cr ? 'une cryptomonnaie' : 'un titre'}` : `Modifier ${cr ? 'la cryptomonnaie' : 'le titre'}`, [
    { k: 'name', l: 'Nom', r: 1 }, ...(cr ? [] : [{ k: 'isin', l: 'Code ISIN', h: '12 caractères, par exemple sur ton avis d’opéré. Il permet de retrouver le cours automatiquement.' }]),
    { k: 'account', l: 'Compte', t: 'select', o: Object.fromEntries(cs.map(a => [a.id, `${nomCompte(a)} · ${a.bank}`])) },
    { k: 'qty', l: cr ? `Quantité en ${cr}` : 'Quantité', t: 'num', r: 1, h: cr ? 'Avec toutes les décimales affichées par ta plateforme.' : '' },
    cr ? { k: 'total', l: 'Montant total payé en euros, frais compris', t: 'num', h: 'Pour la quantité ci-dessus. Sert à calculer le gain.' } : { k: 'pru', l: "Prix d'achat moyen par titre (PRU) en euros", t: 'num' },
    { k: 'manual', l: 'Cours saisi à la main en euros (facultatif)', t: 'num', h: 'Utilisé quand le cours automatique est absent.' },
    { k: 'forceManual', l: 'Toujours utiliser mon cours saisi', t: 'check' }
  ], p || { ...pre, account: cs[0].id }, v => {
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
    { k: 'rate', l: 'Taux annuel hors assurance en %', t: 'num' }, { k: 'ins', l: "Taux annuel de l'assurance en %", t: 'num', h: 'Calculé sur le montant emprunté.' },
    { k: 'defer', l: 'Différé en mois', t: 'int' }, { k: 'deferType', l: 'Type de différé', t: 'select', o: { partiel: 'Partiel : intérêts payés chaque mois', total: 'Total : intérêts ajoutés au capital' }, s: v => num(v.defer) > 0 },
    { k: 'share', l: 'Ma part en %', t: 'num' }, { k: 'asset', l: 'Valeur du bien financé en euros (facultatif)', t: 'num', h: "Compte dans ton patrimoine à partir de la première échéance. L'écart avec l'emprunt est traité comme ton apport." },
    { k: 'cashIn', l: "L'argent est versé sur mon compte courant", t: 'check', h: 'Pris en compte dans les prévisions si l’emprunt est futur.', s: v => !num(v.asset) }
  ], l || { type: 'immo', share: '100', deferType: 'partiel', start: today() }, v => { if (num(v.months) < 1 || num(v.months) > 600 || num(v.months) % 1) return 'La durée doit être un nombre entier entre 1 et 600 mois.'; if (num(v.defer) >= num(v.months)) return 'Le différé doit être plus court que la durée totale.'; if (neuf) S.loans.push({ ...v, id: uid() }); else Object.assign(l, v); }, neuf ? null : () => { S.loans = S.loans.filter(x => x !== l); });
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
function fSalaire(e) {
  const neuf = !e;
  form(neuf ? 'Ajouter un salaire' : 'Modifier le salaire', [{ k: 'gross', l: 'Brut annuel hors primes, en euros', t: 'num', r: 1 }, { k: 'from', l: 'Applicable à partir du', t: 'date', r: 1, h: "Ajoute une ligne à chaque augmentation, passée ou future. Pour ton premier salaire, indique ta date d'embauche." }], e || { from: today().slice(0, 4) + '-01-01' }, v => { if (neuf) S.income.steps.push({ ...v, id: uid() }); else Object.assign(e, v); }, neuf ? null : () => { S.income.steps = S.income.steps.filter(x => x !== e); });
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
  const evol = () => { let av = 0; R.forEach((r, i) => { const v = num(nb(r.gross)), e = dlg.querySelector(`[data-r="${i}"] small`), x = $('input', dlg.querySelector(`[data-r="${i}"]`)); x.placeholder = av ? Math.round(av).toLocaleString('fr-FR') : 'Brut annuel'; e.textContent = v && av ? (v >= av ? '+' : '') + pct(v / av - 1) : ''; e.className = v && av ? cls(v - av) : ''; if (v) av = v; }); };
  const montre = () => {
    ouvre(`<form novalidate><div class="top"><h2>Mon évolution de salaire</h2>${ferme}</div><p class="mut">Pour chaque année, saisis ton salaire brut annuel hors primes et le mois où il commence. Laisse vide si le salaire ne change pas.</p>
    <div class="ca ch sm mut"><span>Année</span><span>Brut par an</span><span>À partir de</span></div>${R.map((r, i) => `<div class="ca" data-r="${i}"><strong>${r.y}<small></small></strong><input inputmode="decimal" value="${esc(String(r.gross).replace('.', ','))}" aria-label="Salaire brut annuel en ${r.y}"><select aria-label="Mois de début en ${r.y}">${MO.map(([k, l]) => `<option value="${k}" ${k === r.m ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}
    <div class="acts"><button type="button" class="pill" id="c-p">Ajouter 5 années</button></div><div class="err" role="alert"></div><div class="acts"><button class="pill main wide">Enregistrer</button></div></form>`);
    evol(); const f = $('form', dlg); f.oninput = () => { lire(); evol(); };
    $('#c-p').onclick = () => { lire(); ajoute(fin + 1, fin += 5); const y = dlg.scrollTop; montre(); dlg.scrollTop = y; };
    f.onsubmit = e => {
      e.preventDefault(); lire(); const er = t => { $('.err', dlg).textContent = t; };
      for (const r of R) { const g = nb(r.gross); if (g === null) return er(`Le salaire de ${r.y} n'est pas un nombre.`); if (num(g) && num(g) < 1000) return er(`Le salaire de ${r.y} semble trop bas. Saisis le montant complet, par exemple 30 000 et non 30.`); }
      if (!R.some(r => num(nb(r.gross)))) return er('Saisis au moins un salaire.');
      S.income.steps = R.filter(r => num(nb(r.gross))).map(r => ({ ...(r.e || { id: uid() }), gross: nb(r.gross), from: r.e && r.e.from.slice(5, 7) === r.m ? r.e.from : `${r.y}-${r.m}-01` }));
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
const IC = { accueil: '<path d="M4 19V9m5 10V5m5 14v-7m5 7V8"/>', placements: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>', budget: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 11h18"/>', previsions: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', impots: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>' };
const NOM = { accueil: 'Patrimoine', placements: 'Bourse', budget: 'Budget', previsions: 'Prévisions', impots: 'Impôts' };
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
    if (!num(p.pru)) M('placements', 'pru:' + p.id, 'titre:' + p.id, p.name, p.crypto ? 'Montant payé' : 'Prix d’achat', [p.crypto ? 'total' : 'pru']);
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
  for (const v of ['budget', 'previsions', 'impots']) { if (sal) M(v, 'salaire', 'salaire+', 'Ton salaire', 'Brut par an', ['gross']); if (dep && v !== 'impots') M(v, 'depenses', 'guide', 'Tes dépenses', 'Montants du mois'); }
  if (S.budget.mode === 'cat') for (const i of S.budget.items) if (!num(i.amount)) M('budget', 'poste:' + i.id, 'poste:' + i.id, i.name, 'Montant', ['amount']);
  for (const l of S.loans) if (l.rate === '' || l.rate == null) M('budget', 'pret:' + l.id, 'pret:' + l.id, l.name || PRETS[l.type], 'Taux', ['rate']);
  if (S.housing.on && !num(S.housing.rent)) for (const v of ['budget', 'impots']) M(v, 'loyer', 'logement', 'Ton logement', 'Loyer sans avantage', ['rent']);
  if (S.plan.tout && num(S.plan.reserve) && !S.accounts.some(a => KIND[a.type] === 'livret')) M('previsions', 'livret', 'livret+', 'Ta réserve', 'Livret où la placer');
  if (!S.tax.firstYear) M('impots', 'annee', 'situation', 'Ta situation fiscale', 'Première année déclarée seul', ['firstYear']);
  if ((S.tax.marriage || S.tax.status === 'marie') && S.tax.partner === '') M('impots', 'conjoint', 'situation', 'Ton conjoint', 'Revenu imposable par an', ['partner']);
  return o;
}
const maj = t => t[0].toUpperCase() + t.slice(1);
const champsVides = a => manques().filter(m => m.a === a).flatMap(m => m.k);
/* Entoure ce qui manque dans l'onglet affiché. */
function entoure() {
  const T = manques(), L = T.filter(m => m.v === view), M = $('#main'), voir = d => { for (; d; d = d.parentElement.closest('details.pli')) { d.classList.add('a-voir'); if (view === 'placements' && !plis.has(d.dataset.p)) d.open = true; } };
  document.querySelectorAll('#nav [data-v]').forEach(b => { if (T.some(m => m.v === b.dataset.v)) b.insertAdjacentHTML('beforeend', '<i class="dot"></i><span class="sr">, à compléter</span>'); });
  for (const m of L) for (const x of M.querySelectorAll(`[data-a="${CSS.escape(m.a)}"]`)) { if (x.classList.contains('row')) $('.t', x).insertAdjacentHTML('beforeend', `<span class="todo" data-a="todo:${esc(m.id)}">+ ${m.k.length > 2 ? m.k.length + ' informations' : esc(m.t)}</span>`); else x.classList.add('todo-b'); voir(x.closest('details.pli')); }
  M.querySelectorAll('.puces .todo').forEach(x => voir(x.closest('details.pli')));
  if (L.length) $('.carte', M)?.insertAdjacentHTML('afterend', `<div class="manque">${pli('todo-' + view, L.length > 1 ? L.length + ' informations à compléter' : '1 information à compléter', '', '', L.map(m => `<div class="row"><button class="t" data-a="todo:${esc(m.id)}"><strong>${esc(m.n)}</strong><span>${esc(m.t)}</span></button><button class="pill" data-a="ignorer:${esc(m.id)}" aria-label="Ignorer : ${esc(m.n)}, ${esc(m.t)}">Ignorer</button></div>`).join(''), PI.info, 'var(--todo)')}</div>`);
}
const puces = id => { const l = manques().filter(m => m.v === view && (m.a === 'compte:' + id || m.a === 'detail:' + id)); return l.length ? `<div class="puces">${l.map(m => `<button class="todo" data-a="todo:${esc(m.id)}">+ ${esc(m.t)}</button>`).join('')}</div>` : ''; };
const POCHES = [['cash', 'Comptes courants', 'var(--s1)'], ['livret', 'Livrets', 'var(--s2)'], ['invest', 'Placements', 'var(--s3)'], ['vehicule', 'Véhicules', 'var(--s4)'], ['autre', 'Autres biens', 'var(--s5)']];
const V = {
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
    ${pli('b-prets', 'Emprunts', pr.length ? `${pr.length} emprunt${pr.length > 1 ? 's' : ''}` : 'Aucun emprunt', pay ? eur(pay) : '', `${pr.map(({ l, e, st }) => { const q = Calc.part(l), T = {}; for (const r of e.rows) { const a = T[r.ym.slice(0, 4)] ??= { pay: 0, int: 0, crd: 0 }; a.pay += r.pay * q; a.int += r.int * q; a.crd = r.crd * q; } return `<div style="margin-bottom:12px">${ligne('pret:' + l.id, ini(PRETS[l.type]), l.name || PRETS[l.type], st.etat === 'en cours' ? 'Jusqu’en ' + moisTxt(e.fin) : st.etat === 'à venir' ? 'Débute en ' + moisTxt(ymOf(l.start)) : 'Terminé en ' + moisTxt(e.fin), eur(st.etat === 'à venir' ? num(l.amount) * q : st.crd * q), st.etat === 'à venir' ? 'à emprunter' : 'restant dû')}<details style="margin:0"><summary>${eur(e.mens * q, 2)} par mois · coût total ${eur(e.cout * q)}</summary><div class="scroll"><table><tr><th>Année</th><th>Payé</th><th>dont intérêts</th><th>Restant dû</th></tr>${Object.entries(T).map(([a, r]) => `<tr><td>${a}</td><td>${eur(r.pay)}</td><td>${eur(r.int)}</td><td>${eur(r.crd)}</td></tr>`).join('')}</table></div></details></div>`; }).join('')}<div class="acts"><button class="pill" data-a="pret+">Ajouter un emprunt</button></div>`, PI.pret)}</div></div>`;
  },
  previsions() {
    const f = sim || S.plan, H = [[6, '6 mois'], [12, '1 an'], [36, '3 ans'], [60, '5 ans'], [120, '10 ans'], [240, '20 ans'], [360, '30 ans']];
    const s = (k, l, a, b, st, u = '%') => `<div class="sl"><div><label for="s-${k}">${l}</label><span class="val"><input id="n-${k}" inputmode="decimal" value="${esc(String(f[k]).replace('.', ','))}" aria-label="${l}, valeur exacte"> ${u}</span></div><input type="range" id="s-${k}" data-s="${k}" min="${a}" max="${b}" step="${st}" value="${esc(f[k])}"></div>`;
    return tete('Prévisions') + `<div class="two"><div><div id="pv" class="carte"></div><div class="seg" aria-label="Durée">${H.map(([m, l]) => `<button data-a="hor:${m}" aria-pressed="${m === horizon}">${l}</button>`).join('')}</div><div class="chart" id="ch" data-l="Patrimoine net et patrimoine brut prévus"></div><div id="al"></div></div>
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
    ${r.attached ? '<div class="note">Cette année-là, tu es rattaché à tes parents : tes revenus figurent sur leur déclaration.</div>' : ''}</div><div class="plis">${pli('i-calc', 'Calcul de l’impôt', 'Ma situation et mes revenus', '', `<div class="scroll" style="margin-top:14px"><table>${l('Ton salaire net imposable', eur(r.moi))}${l(`${r.abatt.type === '10 %' ? 'Abattement de 10 %' : 'Frais réels'}`, eur(-r.abatt.v))}${r.joint ? l('Revenu imposable du conjoint, après abattement', eur(r.cj - r.abattCj.v)) : ''}${l('Revenu soumis au barème', eur(r.rni))}${l('Parts fiscales', String(r.ir.parts).replace('.', ','))}${l('Tranche la plus haute atteinte', pct(r.ir.tmi, 0))}${r.ir.decote ? l('Décote', eur(-r.ir.decote)) : ''}${l('Impôt sur les salaires', eur(r.ir.net), 'tot')}${l('Taux moyen sur le net imposable', pct(r.taux))}${r.cap.total ? l('Prélèvements sociaux sur placements (18,6 %)', eur(r.cap.ps)) + l(`Impôt sur placements, ${r.cap.mieux === 'pfu' ? 'taux fixe de 12,8 %' : 'option barème'}`, eur(Math.min(r.cap.pfu, r.cap.bareme))) : ''}${r.cap.crypto ? l('Impôt et prélèvements sur cryptomonnaies (31,4 %)', eur(r.cap.crypto)) : ''}</table></div>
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
  if (view === 'accueil' && S.history.length > 1) courbe($('#ch'), [{ n: 'Brut', c: 'var(--s2)', pts: S.history.map(brutH) }, { n: 'Net', c: 'var(--s1)', pts: S.history.map(h => h.n) }], S.history.map(h => ({ s: jour(h.d), l: jour(h.d) })), 250, S.history.map(h => Date.parse(h.d)));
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
  theme(); document.title = 'Mes comptes';
  $('#nav').innerHTML = '<b>Mes comptes</b>' + Object.keys(NOM).map(k => `<button data-v="${k}" ${k === view ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${NOM[k]}</button>`).join('');
  $('#main').dataset.view = document.body.dataset.view = view; $('#main').innerHTML = V[view](); entoure(); dessine(); if (haut) scrollTo(0, 0);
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
    tax: { firstYear: '2025' }, history: [-5, -4, -3, -2, -1].map((n, i) => ({ d: d(n).slice(0, 8) + '05', n: [4050, 4700, 5180, 5990, 6500][i], b: [14100, 14550, 14830, 15440, 15760][i] })) });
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
$('#main').addEventListener('toggle', e => { if (e.target.open && e.target.querySelector('#ch')) dessine(); }, true);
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
