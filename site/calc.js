/* Moteur de calcul : aucune donnée personnelle, aucun accès réseau. */
(function (root) {
'use strict';
const R2 = x => Math.round(x * 100) / 100;
const num = v => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[\s\u202f\u00a0€%]/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };

/* Barèmes. Sources et réserves affichées dans l'onglet Impôts. */
const B = {
  tranches: [[11855, 0], [30230, .11], [86438, .30], [185919, .41], [Infinity, .45]],
  decote: { seul: 915, couple: 1513, taux: .4525 },
  demiPart: 1847, abattMin: 509, abattMax: 14555, seuilRecouvrement: 61,
  pfuIR: .128, ps: .186,
  pmss: { 2026: 4005, 2027: 4075 },
  /* SMIC mensuel moyen de l'année : 5 mois à 1 823,03, 6 à 1 867,02 et 1 à 1 897,35 en 2026 ; dernier montant connu ensuite. */
  smic: { 2026: 1851.22, 2027: 1897.35 },
  aide: { plafond: 6855, min: 454, max: 4439 },
  /* Avantage logement 2026 : [coefficient du plafond mensuel, 1 pièce, par pièce] */
  logement: [[.5, 79.7, 42.6], [.6, 93, 59.7], [.7, 106.2, 79.7], [.9, 119.4, 99.5], [1.1, 146.4, 126.1], [1.3, 172.6, 152.4], [1.5, 199.4, 185.7], [Infinity, 225.6, 212.3]]
};
const pmss = y => y <= 2026 ? B.pmss[2026] : B.pmss[2027];

/* Mois au format AAAA-MM */
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
const ymDiff = (a, b) => { const [y, m] = a.split('-').map(Number), [Y, M] = b.split('-').map(Number); return (Y - y) * 12 + M - m; };
const ymOf = d => String(d || '').slice(0, 7);

/* Cotisations salariales du privé, taux au 1er janvier 2026 */
function cotisations(base, y, cadre) {
  const P = pmss(y), t1 = Math.min(base, P), t2 = Math.max(0, Math.min(base, 8 * P) - P);
  const soc = t1 * (.069 + .0315 + .0086) + base * .004 + t2 * (.0864 + .0108) + (base > P ? (t1 + t2) * .0014 : 0) + (cadre ? Math.min(base, 4 * P) * .00024 : 0);
  const a = Math.min(base, 4 * P) * .9825 + Math.max(0, base - 4 * P);
  return { soc, csgDed: a * .068, csgNon: a * .029, total: soc + a * .097 };
}
function forfaitLogement(brutMensuel, pieces, y) {
  const r = brutMensuel / pmss(y), t = B.logement.find(l => r < l[0]);
  return pieces > 1 ? t[2] * pieces : t[1];
}

function brutMensuel(s, ym, growth = 0, now = ym) {
  let step = null;
  for (const e of s.income.steps) if (e.from && e.from.slice(0, 7) <= ym && (!step || e.from >= step.from)) step = e;
  if (!step) return 0;
  const from = step.from.slice(0, 7) > now ? step.from.slice(0, 7) : now, m = Math.max(0, ymDiff(from, ym));
  return num(step.gross) / 12 * Math.pow(1 + growth / 100, Math.floor(m / 12));
}
function primes(s, ym) {
  return s.income.bonuses.reduce((t, b) => { const d = ymOf(b.date); return t + (d && (d === ym || (b.yearly && d <= ym && d.slice(5) === ym.slice(5))) ? num(b.gross) : 0); }, 0);
}
const joursMois = ym => new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
const prorata = (from, ym) => from && ymOf(from) === ym && +from.slice(8, 10) > 1 ? (joursMois(ym) - +from.slice(8, 10) + 1) / joursMois(ym) : 1;
/* Fiche de paie simplifiée. avec=false : même brut, sans avantage logement. */
function paie(s, ym, opt = {}) {
  /* Étudiant ou sans salaire : le salaire saisi est gardé mais ignoré ; seul compte l'argent reçu chaque mois. */
  if (s.income.sans) return { G: 0, prime: 0, R: 0, F: 0, P: 0, L: 0, base: 0, cot: 0, autres: 0, net: num(s.income.recu), imposable: 0 };
  const y = +ym.slice(0, 4), h = s.housing, avec = opt.avec !== false;
  const G = brutMensuel(s, ym, opt.growth, opt.now), prime = opt.sansPrime ? 0 : primes(s, ym);
  const on = avec && G > 0 && h.on && (!h.from || ymOf(h.from) <= ym);
  const L = num(h.rent) * (num(h.co) || h.share === '' || h.share == null ? 1 : num(h.share) / 100);
  let R = 0, F = 0, P = 0;
  if (on) {
    const libre = h.value === '' || h.value == null, forf = b => forfaitLogement(b, num(h.rooms) || 1, y);
    if (h.mode === 'echange') {
      /* L'employeur paie les dépenses ; le brut baisse à coût employeur constant.
         Le forfait dépend du brut après baisse : on itère. */
      const tp = num(h.patron) / 100, D = (num(h.bail) + num(h.mrh)) * (1 + num(h.frais) / 100) + num(h.charges);
      F = libre ? forf(G) : num(h.value);
      for (let k = 0; k < 12; k++) { R = (D + F * tp) / (1 + tp); if (libre) F = forf(G - R); }
      R = (D + F * tp) / (1 + tp);
    } else {
      if (h.mode === 'brut') R = num(h.amount); else P = num(h.amount);
      F = libre ? Math.max(0, forf(G - R) - (h.mode === 'net' ? P : 0)) : num(h.value);
    }
  }
  /* Entrée en cours de mois : retenue et avantage au prorata des jours, jour d'entrée compris. */
  if (on && !opt.calc) { const q = prorata(h.from, ym); R *= q; F *= q; P *= q; }
  const base = Math.max(0, G + prime - R + F), c = cotisations(base, y, s.income.cadre);
  const autres = G > 0 ? num(s.income.other) : 0;
  let net = base - c.total - F - P - autres;
  const known = num(s.income.netKnown);
  /* Le net connu est celui d'aujourd'hui : l'écart avec l'estimation est reporté, pour que les augmentations et le logement restent visibles. */
  if (known && G > 0 && avec && !opt.calc) { const d = new Date(), auj = ymOf(s.income.steps.map(e => e.from).filter(Boolean).sort()[0]), m = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), e = paie(s, m < auj ? auj : m, { calc: true, sansPrime: true }); net += known - e.net; }
  return { G, prime, R, F, P, L, base, cot: c.total, autres, net: G || prime ? net : 0, imposable: base - c.soc - c.csgDed };
}

/* Impôt sur le revenu */
const bareme = q => { let t = 0, bas = 0; for (const [h, r] of B.tranches) { if (q > bas) t += (Math.min(q, h) - bas) * r; bas = h; } return t; };
function impot(rni, couple, enfants = 0) {
  const base = couple ? 2 : 1, parts = base + (enfants <= 2 ? enfants * .5 : enfants - 1);
  rni = Math.max(0, rni);
  const brut = Math.max(bareme(rni / parts) * parts, bareme(rni / base) * base - (parts - base) * 2 * B.demiPart);
  const dec = Math.min(brut, Math.max(0, (couple ? B.decote.couple : B.decote.seul) - B.decote.taux * brut));
  let net = Math.round(brut - dec); if (net < B.seuilRecouvrement) net = 0;
  const q = rni / parts, tmi = B.tranches.find(t => q <= t[0])[1];
  return { brut, decote: dec, net, tmi, parts };
}
const abattre = (sal, reels) => reels > 0 ? { v: Math.min(sal, reels), type: 'réels' } : { v: Math.min(sal, Math.max(B.abattMin, Math.min(B.abattMax, sal * .1))), type: '10 %' };

function salaireAnnuel(s, y, opt) {
  const o = { net: 0, imposable: 0, brut: 0, prime: 0, mois: 0 };
  for (let m = 1; m <= 12; m++) { const p = paie(s, y + '-' + String(m).padStart(2, '0'), opt); o.net += p.net; o.imposable += p.imposable; o.brut += p.G + p.prime; o.prime += p.prime; if (p.G) o.mois++; }
  return o;
}
/* Repère informatif : impôt sans avantage logement, seul, avec une part et l'abattement de 10 %. */
function impotMax(s, y) {
  const r = impotAnnee(s, y), ov = num((s.tax.known || {})[y]);
  const seul = { ...s, tax: { ...s.tax, status: 'seul', firstYear: '', marriage: '', separate: false, partner: '', children: '0', real: '', partnerReal: '' } };
  const plus = salaireAnnuel(s, y, { avec: false }).imposable - r.sal.imposable; /* salaire imposable en plus sans le logement */
  const max = impotAnnee({ ...seul, housing: { ...s.housing, on: false }, tax: { ...seul.tax, known: ov ? { [y]: ov + plus } : {} } }, y);
  const actuel = r.joint ? r.total - r.ir.net + r.maPart : r.total, une = impotAnnee(seul, y).total;
  return { r, max, total: max.total, actuel, foyer: une - actuel, logement: max.total - une, ecart: max.total - actuel };
}
/* Revenus d'une année sans salaire : part exonérée, part imposable, aide des parents. */
function revenusSans(s, y) {
  const e = (s.tax.etu || {})[y] || {}, m = y <= 2026 ? B.smic[2026] : B.smic[2027], pj = e.jeune === false ? 0 : Math.round(3 * m), ps = Math.round(12 * m);
  const job = num(e.job), stage = num(e.stage), autre = num(e.autre), aide = Math.min(num(e.aide), B.aide.plafond), exoJob = Math.min(job, pj), exoStage = Math.min(stage, ps);
  return { job, stage, autre, aide, aideNette: aide - Math.min(aide, Math.max(B.aide.min, Math.min(B.aide.max, aide * .1))), exoJob, exoStage, pj, ps, salaires: job - exoJob + stage - exoStage + autre };
}
function impotAnnee(s, y, opt = {}) {
  const t = s.tax, sal = salaireAnnuel(s, y, opt), sans = s.income.sans ? revenusSans(s, y) : null, ov = sans ? 0 : num((t.known || {})[y]);
  const moi = sans ? sans.salaires : opt.avec !== false && ov ? ov : sal.imposable, pens = sans ? sans.aideNette : 0;
  const attached = t.firstYear && y < +t.firstYear;
  const my = t.marriage ? +t.marriage.slice(0, 4) : null, marie = t.status === 'marie' || (my && y >= my), anneeMariage = !!my && y === my && t.status !== 'marie';
  const cj = marie ? num(t.partner) : 0, enf = Math.max(0, Math.floor(num(t.children)));
  const cap = (t.capital || {})[y] || {}, div = num(cap.div), pv = num(cap.gain), int = num(cap.int), cr = Math.max(0, num(cap.crypto)) * (B.ps + B.pfuIR);
  const aMoi = abattre(moi, num(t.real)), aCj = abattre(cj, num(t.partnerReal));
  const seul = impot(moi - aMoi.v + pens, false, marie ? 0 : enf), seulCj = impot(cj - aCj.v, false, enf);
  const commun = impot(moi - aMoi.v + pens + cj - aCj.v, true, enf);
  const joint = marie && !(anneeMariage && t.separate);
  const ir = attached ? { ...seul, net: 0 } : joint ? commun : seul;
  const totalCap = div + pv + int, ps = totalCap * B.ps, pfu = totalCap * B.pfuIR;
  const rni = joint ? moi - aMoi.v + pens + cj - aCj.v : moi - aMoi.v + pens, e2 = joint || !marie ? enf : 0;
  const capBareme = Math.max(0, impot(rni + div * .6 + pv + int, joint, e2).net - ir.net);
  const brutMoi = moi + (sans ? sans.aide : 0), foyer = joint ? brutMoi + cj : brutMoi, taux = attached || !foyer ? 0 : ir.net / foyer;
  return { y, sal, moi, sans, cj, abatt: aMoi, abattCj: aCj, attached, marie, anneeMariage, joint, ir, seul, seulCj, commun, rni, taux, maPart: brutMoi * taux,
    cap: { crypto: cr, total: totalCap, ps, pfu, bareme: capBareme, mieux: capBareme < pfu ? 'bareme' : 'pfu' }, total: ir.net + (attached ? 0 : ps + Math.min(pfu, capBareme) + cr) };
}

/* Comparaison avec et sans logement payé par l'employeur, hors primes, pour un mois complet. cout : baisse réelle du net après impôt. */
function logement(s, hm, opt = {}) {
  const h = s.housing, o = { ...opt, sansPrime: true, calc: true }, A = paie(s, hm, o), N = paie(s, hm, { ...o, avec: false }), y = +hm.slice(0, 4), s1 = { ...s, housing: { ...h, from: '' }, tax: { ...s.tax, known: {} } }, iA = A.imposable * impotAnnee(s1, y, opt).taux, iN = N.imposable * impotAnnee(s1, y, { ...opt, avec: false }).taux, fA = A.net - iA, fN = N.net - iN - N.L;
  return { A, N, iA, iN, fA, fN, d: fA - fN, cout: fN + N.L - fA };
}
/* Part du logement remboursée par la personne qui partage le logement : sur le coût réel, avantage déduit, ou sur le loyer du propriétaire. */
function participation(s, ym, opt = {}, c = null) {
  if (s.income.sans) return 0;
  const h = s.housing, p = Math.min(100, num(h.co)) / 100;
  if (!h.on || !p || h.from && ymOf(h.from) > ym) return 0;
  const loyer = h.mode === 'echange' ? num(h.bail) + num(h.charges) + num(h.mrh) : num(h.rent);
  return Math.max(0, h.coBase === 'loyer' ? loyer : (c || logement(s, ym, opt)).cout) * p * prorata(h.from, ym);
}

/* Emprunts */
function echeancier(l) {
  const K = num(l.amount), n = Math.round(num(l.months)), i = num(l.rate) / 1200, d = Math.min(Math.max(0, Math.round(num(l.defer))), Math.max(0, n - 1));
  const ass = K * num(l.ins) / 1200, start = ymOf(l.start), rows = [];
  if (!K || !n || !start) return { rows, mens: 0, ass: 0, cout: 0, fin: '' };
  let crd = K;
  for (let k = 0; k < d; k++) { const it = crd * i; if (l.deferType === 'total') { crd += it; rows.push({ ym: ymAdd(start, k), int: it, cap: -it, pay: ass, crd }); } else rows.push({ ym: ymAdd(start, k), int: it, cap: 0, pay: it + ass, crd }); }
  const N = n - d, m = i ? crd * i / (1 - Math.pow(1 + i, -N)) : crd / N;
  /* Mensualité réelle de la banque. Assurance non renseignée : l'excédent sur le calcul est compté comme assurance et frais.
     Sinon, elle rembourse plus ou moins vite et la dernière échéance solde le prêt. Trop faible pour payer les intérêts : ignorée. */
  const hors = l.mensAss === 'non', M = num(l.mens) && num(l.mens) + (hors ? ass : 0), vide = !hors && (l.ins === '' || l.ins == null), sup = M && vide && M > m ? M - m : 0, a = sup || ass, reel = M && !sup && M - ass > crd * i + .005 ? M - ass : m;
  for (let k = 0; k < N && crd > .005; k++) { const it = crd * i, c = k === N - 1 ? crd : Math.min(crd, reel - it); crd = Math.max(0, crd - c); if (crd <= .005) crd = 0; rows.push({ ym: ymAdd(start, d + k), int: it, cap: c, pay: it + c + a, crd }); }
  const der = rows[rows.length - 1].pay;
  return { rows, theo: m + ass, sup, ignoree: !!M && !sup && reel === m && Math.abs(M - ass - m) > .005, solde: der > (reel + a) * 1.5 ? der : 0, mens: reel + a, ass: a, cout: rows.reduce((t, r) => t + r.pay, 0) - K, fin: rows[rows.length - 1].ym };
}
/* Situation d'un emprunt à la fin du mois ym : 0 avant le début */
function etatPret(l, ym, e = echeancier(l)) {
  if (!e.rows.length) return { crd: 0, pay: 0, etat: 'incomplet' };
  const k = ymDiff(e.rows[0].ym, ym);
  if (k < 0) return { crd: 0, pay: 0, etat: 'à venir' };
  if (k >= e.rows.length) return { crd: 0, pay: 0, etat: 'terminé' };
  return { crd: e.rows[k].crd, pay: e.rows[k].pay, etat: 'en cours' };
}

/* Budget */
const FREQ = { mois: 1, trimestre: 1 / 3, semestre: 1 / 6, an: 1 / 12 };
const posteActif = (p, ym) => (!p.start || ymOf(p.start) <= ym) && (!p.end || ymOf(p.end) >= ym);
const posteMois = p => num(p.amount) * (FREQ[p.freq] || 1) * (p.share === '' || p.share == null ? 1 : num(p.share) / 100);
const budgetMois = (s, ym) => fraisVehicules(s) + depensesMois(s, ym);
const depensesMois = (s, ym) => s.budget.mode === 'global' ? num(s.budget.global) : s.budget.items.filter(p => posteActif(p, ym)).reduce((t, p) => t + posteMois(p), 0);

/* Comptes et placements */
const KIND = { courant: 'cash', commun: 'cash', livretA: 'livret', ldds: 'livret', jeune: 'livret', lep: 'livret', cel: 'livret', pel: 'livret', livret: 'livret', pea: 'invest', peapme: 'invest', cto: 'invest', av: 'invest', per: 'invest', pee: 'invest', crypto: 'invest', autre: 'autre' };
const part = a => a.share === '' || a.share == null ? 1 : num(a.share) / 100;
function cours(p, prices) {
  const q = p.crypto ? prices?.c?.[p.crypto] : prices?.p?.[p.isin];
  if (q && !p.forceManual) return { v: q[0], t: q[1] * 1000, prev: q[2] || null, auto: true };
  return { v: num(p.manual) || num(p.pru), t: p.manualDate ? Date.parse(p.manualDate + 'T12:00') : null, prev: null, auto: false, defaut: !num(p.manual) };
}
function valeurCompte(s, a, prices) {
  let v = num(a.balance);
  if (KIND[a.type] === 'invest') for (const p of s.positions) if (p.account === a.id) v += num(p.qty) * cours(p, prices).v;
  return v;
}
/* Espèces rémunérées : intérêts versés chaque mois, taxés à 12,8 % + prélèvements sociaux. */
const remunerable = a => ['courant', 'commun', 'cto'].includes(a.type), remunere = a => !!a.remun && remunerable(a) && num(a.rate) > 0;
const brutMois = (a, solde) => Math.min(Math.max(0, solde), num(a.capEsp) || Infinity) * num(a.rate) / 1200;
function interets(s, a) {
  const brut = (a ? [a] : s.accounts).filter(remunere).reduce((t, x) => t + brutMois(x, num(x.balance)) * part(x), 0);
  return { brut, net: brut * (1 - B.pfuIR - B.ps) };
}
function patrimoine(s, prices, ym) {
  const o = { cash: 0, livret: 0, invest: 0, vehicule: vehicules(s), autre: 0, dettes: 0 };
  for (const a of s.accounts) o[KIND[a.type] || 'autre'] += valeurCompte(s, a, prices) * part(a);
  for (const l of s.loans) { const e = etatPret(l, ym); o.dettes += e.crd * part(l); if (num(l.asset) && ymOf(l.start) <= ym) o.autre += num(l.asset) * part(l); }
  o.actifs = o.cash + o.livret + o.invest + o.vehicule + o.autre; o.net = o.actifs - o.dettes; o.brut = o.actifs; return o;
}
/* Véhicules : estimation selon l'état, évolution en % par an saisie par l'utilisateur */
const ETATS = { restaurer: 'c1', moyen: 'c2', bon: 'c3', excellent: 'c4' };
/* Une valeur absente est remplacée par celle de l'état connu le plus proche. */
const coteEtat = (v, e) => { const i = +ETATS[e]?.[1] || 3; for (const d of [0, 1, -1, 2, -2, 3, -3]) { const x = num(v['c' + (i + d)]); if (x) return x; } return 0; };
/* Carrosserie, mécanique et partie cycle comptent chacune pour un tiers. */
const cote = v => num(v.manual) || (coteEtat(v, v.body) + coteEtat(v, v.meca) + coteEtat(v, v.cycle)) / 3;
/* Énergie d'un véhicule : aucune pour un vélo classique, sinon carburant ou électricité. */
const LEGERS = ['velo', 'velec', 'trott'], energie = v => v.type === 'velo' ? 'sans' : v.type === 'velec' || v.type === 'trott' || v.energie === 'elec' ? 'elec' : 'carburant';
/* Recharge : prix d'un plein de batterie, autonomie théorique et coût aux 100 km. */
const recharge = v => ({ plein: num(v.batt) * num(v.prixKwh), autonomie: num(v.kwh) ? num(v.batt) / num(v.kwh) * 100 : 0, cent: num(v.kwh) * num(v.prixKwh) });
function fraisAn(v) {
  const en = energie(v), cent = en === 'elec' ? recharge(v).cent : en === 'sans' ? 0 : num(v.conso) * num(v.litre);
  const o = { assurance: num(v.ins) * (v.insPer === 'an' ? 1 : 12), essence: num(v.kmMois) * 12 / 100 * cent, entretien: num(v.maint), autres: num(v.other) };
  o.total = o.assurance + o.essence + o.entretien + o.autres; return o;
}
const fraisVehicules = s => (s.vehicles || []).reduce((t, v) => t + (v.inBudget === false ? 0 : fraisAn(v).total / 12 * part(v)), 0);
const investi = v => num(v.price) + num(v.works);
const cotePrevue = (v, mois, k = 'trend') => cote(v) * Math.pow(1 + Math.max(-99, num(v[k])) / 100, mois / 12);
/* Vendre maintenant et placer l'argent, ou garder : situation dans n mois */
function garder(v, mois, taux, k = 'trend') {
  const val = cotePrevue(v, mois, k), fm = fraisAn(v).total / 12, frais = fm * mois, r = Math.pow(1 + taux / 100, 1 / 12) - 1;
  let place = cote(v); for (let i = 0; i < mois; i++) place = place * (1 + r) + fm;
  return { val, frais, place, ecart: val - place };
}
/* Vente de toutes les cryptomonnaies : le gain se calcule sur l'ensemble du portefeuille, sans impôt jusqu'à 305 € de ventes par an. */
function ventesCrypto(s, prices) {
  let valeur = 0, cout = 0, sansPrix = 0;
  for (const p of s.positions) { const a = s.accounts.find(a => a.id === p.account); if (!p.crypto || !a) continue; const v = num(p.qty) * cours(p, prices).v * part(a); valeur += v; if (num(p.pru)) cout += num(p.qty) * num(p.pru) * part(a); else { cout += v; sansPrix++; } }
  const gain = Math.max(0, valeur - cout), exo = valeur <= 305; return { valeur, gain, exo, sansPrix, impot: exo ? 0 : gain * (B.ps + B.pfuIR) };
}
const vehicules = s => (s.vehicles || []).reduce((t, v) => t + (v.count === false ? 0 : cote(v) * part(v)), 0);
function isinValide(x) {
  x = String(x || '').toUpperCase(); if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x)) return false;
  const d = [...x].map(c => parseInt(c, 36)).join(''); let t = 0;
  for (let i = d.length - 1, dbl = false; i >= 0; i--, dbl = !dbl) { let n = +d[i]; if (dbl) { n *= 2; if (n > 9) n -= 9; } t += n; }
  return t % 10 === 0;
}

/* Projection mensuelle. f : {pct, invest (part investie %), rend, infl, growth} */
function projeter(s, prices, now, mois, f) {
  const p0 = patrimoine(s, prices, now), livs = s.accounts.filter(a => KIND[a.type] === 'livret');
  const cap = livs.length && livs.every(a => num(a.cap)) ? livs.reduce((t, a) => t + num(a.cap) * part(a), 0) : Infinity;
  const tot = livs.reduce((t, a) => t + num(a.balance) * part(a), 0);
  const tx = !livs.length ? 0 : tot > 0 ? livs.reduce((t, a) => t + num(a.balance) * part(a) * num(a.rate), 0) / tot : Math.max(...livs.map(a => num(a.rate)));
  let cash = p0.cash, liv = p0.livret, inv = p0.invest, autre = p0.autre;
  const prets = s.loans.map(l => ({ l, e: echeancier(l), q: part(l) })), opt = { growth: num(f.growth), now }, taux = {}, loge = {};
  const ri = Math.pow(1 + num(f.rend) / 100, 1 / 12) - 1, pts = [{ ym: now, cash, liv, inv, autre: autre + p0.vehicule, dettes: p0.dettes, net: p0.net, brut: p0.brut }];
  const vs = (s.vehicles || []).filter(v => v.count !== false);
  /* Le solde rémunéré est supposé stable, et les intérêts nets y restent. Les espèces d'un compte-titres suivent leur taux, pas celui de la bourse. */
  const rem = s.accounts.filter(remunere).map(a => ({ a, b: Math.max(0, num(a.balance)), q: part(a) })), rc = rem.filter(x => x.a.type !== 'cto'), rt = rem.filter(x => x.a.type === 'cto');
  const verse = (l, k = 1) => l.reduce((t, x) => { const i = brutMois(x.a, x.b * k) * (1 - B.pfuIR - B.ps); x.b += i; return t + i * x.q; }, 0), somme = l => l.reduce((t, x) => t + x.b * x.q, 0);
  let interetsNets = 0;
  /* Stratégie « tout placer » : une réserve sur les livrets, rien sur les comptes courants, le reste réparti entre bourse, assurance vie et immobilier. */
  const tout = !!f.tout, pAv = Math.min(100, Math.max(0, num(f.av))) / 100, pIm = Math.min(1 - pAv, Math.max(0, num(f.immo)) / 100), mens = r => Math.pow(1 + num(r) / 100, 1 / 12) - 1;
  let av = tout ? s.accounts.filter(a => a.type === 'av').reduce((t, a) => t + valeurCompte(s, a, prices) * part(a), 0) : 0, immo = 0, bourse = inv - av, pleine = null, entamee = null, cible0 = 0;
  if (tout) Object.assign(pts[0], { bourse, av, immo, cible: 0 });
  let epargne = 0, plein = null, decouvert = null, courtMois = 0;
  for (let k = 1; k <= mois; k++) {
    const ym = ymAdd(now, k), y = +ym.slice(0, 4);
    taux[y] ??= impotAnnee(s, y, opt).taux;
    const p = paie(s, ym, opt), net = p.net - p.imposable * taux[y], loc = s.housing.on && !s.income.sans && (tout || num(s.housing.co)) && (!s.housing.from || ymOf(s.housing.from) <= ym) ? loge[y] ??= logement(s, ym, opt) : null, recu = loc ? participation(s, ym, opt, loc) : 0;
    const dep = budgetMois(s, ym) * Math.pow(1 + num(f.infl) / 100, k / 12);
    let pay = 0, dettes = 0, apport = 0;
    for (const { l, e, q } of prets) { const st = etatPret(l, ym, e); pay += st.pay * q; dettes += st.crd * q; if (e.rows.length && e.rows[0].ym === ym) { if (num(l.asset)) { autre += num(l.asset) * q; const x = Math.max(0, num(l.asset) - num(l.amount)) * q; cash -= x; apport += x; } else if (l.cashIn) cash += num(l.amount) * q; } }
    const vise = tout ? 0 : Math.max(0, net * num(f.pct) / 100), reste = net + recu - dep - pay;
    if (tout) {
      bourse *= 1 + ri; av *= 1 + mens(f.rav); immo *= 1 + mens(f.rimmo); liv *= 1 + tx / 1200;
      /* Charges d'un mois : dépenses, emprunts et logement retenu sur le salaire, moins la part remboursée. */
      const charges = dep + pay + Math.max(0, loc ? loc.cout - participation(s, ym, opt, loc) / prorata(s.housing.from, ym) : 0), voulu = num(f.reserve) * charges, cible = Math.min(cap, voulu);
      if (voulu > cap + 1) plein ??= ym;
      const flux = cash + reste; cash = 0; if (k === 1) cible0 = cible;
      if (flux >= 0) {
        const dispo = flux + liv; liv = Math.min(dispo, cible); const x = dispo - liv; av += x * pAv; immo += x * pIm; bourse += x * (1 - pAv - pIm);
      } else {
        /* Un apport est pris sur les placements ; un mois déficitaire, sur la réserve d'abord. */
        let b = -flux; const prend = (v, m) => { const x = Math.min(Math.max(0, v), m); b -= x; return v - x; };
        const place = m => { const b0 = b; av = prend(av, m); bourse = prend(bourse, m - (b0 - b)); immo = prend(immo, m - (b0 - b)); };
        place(Math.min(b, apport)); if (b > .005) { liv = prend(liv, b); entamee ??= ym; } if (b > .005) place(b); cash = b > .005 ? -b : 0;
      }
      if (!pleine && liv >= cible - .5 && cible > 0) pleine = ym;
      inv = bourse + av + immo; epargne += Math.max(0, reste);
      if (cash < 0 && !decouvert) decouvert = ym;
      const biens = autre + vs.reduce((t, v) => t + cotePrevue(v, k) * part(v), 0);
      pts.push({ ym, cash, liv, inv, bourse, av, immo, cible, charges, autre: biens, dettes, net: cash + liv + inv + biens - dettes, brut: cash + liv + inv + biens, revenu: net + recu, dep, pay, ep: Math.max(0, reste), reste });
      continue;
    }
    if (vise > reste + .5) courtMois++;
    /* On n'épargne jamais de l'argent qui n'existe pas. */
    const ep = Math.min(vise, Math.max(0, reste + Math.max(0, cash)));
    const esp = somme(rt), sc = somme(rc), it = verse(rt), ic = verse(rc, sc > 0 ? Math.min(1, Math.max(0, cash) / sc) : 0);
    interetsNets += it + ic;
    inv = (inv - esp) * (1 + ri) + esp + it + ep * num(f.invest) / 100;
    let vl = ep * (1 - num(f.invest) / 100), surplus = 0;
    if (liv + vl > cap) { surplus = Math.min(vl, Math.max(0, liv + vl - cap)); vl -= surplus; plein ??= ym; }
    liv = liv * (1 + tx / 1200) + vl;
    cash += reste - ep + surplus + ic; epargne += ep;
    if (cash < 0 && !decouvert) decouvert = ym;
    const biens = autre + vs.reduce((t, v) => t + cotePrevue(v, k) * part(v), 0);
    pts.push({ ym, cash, liv, inv, charges: dep + pay, autre: biens, dettes, net: cash + liv + inv + biens - dettes, brut: cash + liv + inv + biens, revenu: net + recu, dep, pay, ep, reste });
  }
  return { pts, pleine, entamee, cible0, capLivrets: cap, sansLivret: !livs.length, epargne, plein, decouvert, courtMois, interetsNets, txLivret: tx };
}

/* ---------- Projets d'achat ----------
   Repères relevés le 28/12/2026 ; tout ce qui est modifiable l'est dans la fiche du projet. */
const PJ = {
  taux: { 15: 3.59, 20: 3.78, 25: 3.88 }, conso: 6.42, ass: .3, effort: .35, dureeMax: 25,
  frais: { ancien: .08, neuf: .03 }, apport: .1, revente: .05, evo: 1, chargesImmo: .012, vacance: 1 / 12, partVehicule: .15,
  /* Valeur restante d'un véhicule neuf : milieu des fourchettes publiées. Ensuite, baisse annuelle constante. */
  neuf: [1, .775, .66, .55, .47, .4], pente: { neuf: .06, recent: .15, ancien: .05, collection: 0 },
  mini: { etf: 8, actions: 8, scpi: 10, av: 3, livret: 0 }
};
const IMMO = ['rp', 'rs', 'loc'], ROUES = ['voiture', 'moto'];
const mensualite = (K, taux, n) => { const i = taux / 1200; return K <= 0 || !n ? 0 : i ? K * i / (1 - Math.pow(1 + i, -n)) : K / n; };
const restantDu = (K, taux, n, t) => { if (t >= n) return 0; const i = taux / 1200, m = mensualite(K, taux, n); return i ? K * Math.pow(1 + i, t) - m * (Math.pow(1 + i, t) - 1) / i : K - m * t; };
const valeurRoues = (prix, etat, mois) => { const a = mois / 12; if (etat !== 'neuf') return prix * Math.pow(1 - (PJ.pente[etat] ?? .05), a); const T = PJ.neuf, j = Math.floor(a); return prix * (a >= T.length - 1 ? T[T.length - 1] * Math.pow(1 - PJ.pente.neuf, a - T.length + 1) : T[j] + (T[j + 1] - T[j]) * (a - j)); };
/* Valeur d'un véhicule selon l'évolution choisie : baisse avec l'âge, stable, ou hausse en % par an. */
const valeurProjet = (p, prix, mois) => p.tend === 'stable' ? prix : p.tend === 'hausse' ? prix * Math.pow(1 + num(p.evoV) / 100, mois / 12) : valeurRoues(prix, p.etat, mois);
/* Collection vendue plus de 5 000 € : taxe de 6,5 % du prix, sans objet si la vente ne laisse aucun gain. */
const taxeRoues = (p, achat, vente) => p.etat === 'collection' && vente > 5000 && vente > achat ? Math.min(vente * .065, vente - achat) : 0;
/* Bilan d'un véhicule de l'achat à la revente. */
function revente(p, b, k, fort = true) {
  const d = devis(p, b, k, fort), n = Math.max(12, Math.round(num(p.garde) * 12)), valeur = valeurProjet(p, d.prix, n), taxe = taxeRoues(p, d.prix, valeur), interets = d.credit > 0 ? d.mens * d.n - d.credit : 0;
  let frais = 0; for (let t = 1; t <= n; t++) frais += d.charges * Math.pow(1 + b.infl / 100, t / 12);
  return { valeur, taxe, interets, frais, gain: valeur - taxe - d.prix, net: valeur - taxe - d.prix - frais - interets };
}
/* Impôt sur la plus-value d'un logement qui n'est pas la résidence principale : 19 % et 17,2 %, abattements selon la durée. */
const impotPV = (achat, vente, ans) => { const g = vente - achat * (1.075 + (ans > 5 ? .15 : 0)); if (g <= 0) return 0; const a = Math.floor(ans), ir = a >= 22 ? 1 : a < 6 ? 0 : (a - 5) * .06, ps = a >= 30 ? 1 : a < 6 ? 0 : a < 22 ? (a - 5) * .0165 : .28 + (a - 22) * .09; return g * (.19 * (1 - ir) + .172 * (1 - ps)); };
/* Base commune à tous les projets : 20 ans de prévisions selon la stratégie de l'utilisateur. */
function baseProjets(s, prices, now, mois = 240) {
  const f = s.plan, r = projeter(s, prices, now, mois + 12, f), opt = { growth: num(f.growth), now, sansPrime: true }, sans = { ...s, housing: { ...s.housing, on: false } }, tmi = {}, N = [], cum = [0];
  for (let k = 1; k < r.pts.length; k++) cum[k] = cum[k - 1] + r.pts[k].reste;
  for (let k = 1; k <= mois; k++) { const x = r.pts[k], ym = x.ym, y = +ym.slice(0, 4), m = Math.min(12, r.pts.length - k); N[k] = { ym, dispo: Math.max(0, x.cash + x.liv + x.inv), charges: x.charges, pay: x.pay, reste: (cum[k + m - 1] - cum[k - 1]) / m, net: paie(s, ym, opt).net, netSans: paie(sans, ym, opt).net, tmi: tmi[y] ??= impotAnnee(s, y, { growth: num(f.growth), now }).ir.tmi }; }
  return { N, mois, reserve: num(f.reserve) || 6, rend: num(f.rend), rav: num(f.rav), rimmo: num(f.rimmo), infl: num(f.infl), livret: r.txLivret, loyer: num(s.budget.mode === 'cat' ? s.budget.items.filter(i => i.name.trim().toLowerCase() === 'loyer').reduce((t, i) => t + posteMois(i), 0) : 0) };
}
/* Montants d'un projet acheté dans k mois. fort : apport qui rend le dossier solide. */
function devis(p, b, k, fort) {
  const q = p.share === '' || p.share == null ? 1 : num(p.share) / 100, immo = IMMO.includes(p.type), roues = ROUES.includes(p.type), evo = immo ? num(p.evo ?? PJ.evo) : roues ? b.infl : 0;
  const prix = num(p.price) * q * Math.pow(1 + evo / 100, k / 12), frais = immo ? prix * PJ.frais[p.etat === 'neuf' ? 'neuf' : 'ancien'] : 0, credit = immo || roues && p.finance === 'credit';
  const apport = !credit ? prix : immo ? (fort ? frais + prix * PJ.apport : Math.max(frais, prix * PJ.apport)) : fort ? prix * .2 : 0;
  const K = Math.max(0, prix + frais - apport), n = Math.round(num(p.duree) * 12), taux = num(p.taux), ass = immo ? K * PJ.ass / 1200 : 0, mens = mensualite(K, taux, n) + ass;
  const meubles = immo ? num(p.meubles) * q * Math.pow(1 + b.infl / 100, k / 12) : 0; /* payés comptant, hors crédit */
  const g = Math.pow(1 + evo / 100, k / 12), charges = immo ? (num(p.charges) ? num(p.charges) * q / 12 * Math.pow(1 + b.infl / 100, k / 12) : prix * PJ.chargesImmo / 12) : num(p.charges) * Math.pow(1 + b.infl / 100, k / 12);
  const loyer = p.type === 'rp' ? num(p.loyer) * g : p.type === 'loc' ? num(p.loyer) * q * g : 0;
  return { prix, frais, meubles, apport: apport + meubles, credit: K, n, taux, ass, mens, charges, loyer };
}
/* Loyers imposés au régime micro : meublé 50 % d'abattement et 18,6 % de prélèvements ; vide 30 % et 17,2 %. */
const impotLoyer = (p, l, tmi) => p.type !== 'loc' ? 0 : l * (p.meuble === 'vide' ? .7 * (tmi + .172) : .5 * (tmi + .186));
/* Achat comparé à un placement en bourse des mêmes sommes, aux mêmes dates. */
function compare(p, b, k, mois, fort = true) {
  const d = devis(p, b, k, fort), immo = IMMO.includes(p.type), evo = immo ? num(p.evo ?? PJ.evo) : 0, ri = Math.pow(1 + b.rend / 100, 1 / 12) - 1, tmi = b.N[Math.min(b.mois, Math.max(1, k))].tmi;
  let B = d.apport, verse = d.apport, sorti = d.apport; const pts = [], tax = (v, w) => v - Math.max(0, v - w) * .186;
  for (let t = 0; t <= mois; t++) {
    if (t) { const g = Math.pow(1 + evo / 100, t / 12), c = Math.pow(1 + b.infl / 100, t / 12), l = d.loyer * g, recu = p.type === 'loc' ? l * (1 - PJ.vacance) : l, m = (t <= d.n && d.credit > 0 ? d.mens : 0) + d.charges * c - recu + impotLoyer(p, recu, tmi); B = B * (1 + ri) + m; verse += m; sorti += m; }
    if (t % 12 === 0 || t === mois) { const v = immo ? d.prix * Math.pow(1 + evo / 100, t / 12) : valeurProjet(p, d.prix, t), net = immo ? v * (1 - PJ.revente) : v - taxeRoues(p, d.prix, v), a = net - (d.credit > 0 ? restantDu(d.credit, d.taux, d.n, t) : 0) - (immo && p.type !== 'rp' ? impotPV(d.prix, net, t / 12) : 0); pts.push({ t, achat: a, bourse: tax(B, verse), sorti }); }
  }
  const f = pts[pts.length - 1]; return { pts, ecart: f.achat - f.bourse, cout: f.sorti - f.achat, seuil: pts.find(x => x.t && x.achat >= x.bourse)?.t ?? null };
}
/* Placement financier : valeur nette d'impôt au bout de la durée prévue, comparée à la bourse. */
function financier(p, b) {
  const n = Math.max(1, Math.round(num(p.garde) * 12)), tmi = b.N[1].tmi, R = { etf: b.rend, actions: b.rend, scpi: b.rimmo * (1 - tmi - .172), av: b.rav, livret: b.livret }[p.support] || 0, fr = p.support === 'scpi' ? .1 : 0, tx = { etf: .186, actions: .186, av: .172 }[p.support] || 0;
  const simule = (r, fr, tx) => { const i = Math.pow(1 + r / 100, 1 / 12) - 1, pts = []; let v = num(p.price) * (1 - fr), w = num(p.price); for (let t = 0; t <= n; t++) { if (t) { v = v * (1 + i) + num(p.mensuel) * (1 - fr); w += num(p.mensuel); } if (t % 12 === 0 || t === n) pts.push({ t, v: v - Math.max(0, v - w) * tx, w }); } return pts; };
  const A = simule(R, fr, tx), B = simule(b.rend, 0, .186), z = A.length - 1;
  return { taux: R, pts: A.map((x, i) => ({ t: x.t, achat: x.v, bourse: B[i].v })), ecart: A[z].v - B[z].v, final: A[z].v, verse: A[z].w, gain: A[z].v - A[z].w, bas: simule(R - 3, fr, tx)[z].v };
}
/* Rente d'un logement loué, par mois et aux montants du moment de l'achat : pendant puis après le crédit.
   seul : apport à partir duquel le loyer paie tout dès le premier mois, et première date où cette épargne existe. */
function rente(p, b, k, fort = true) {
  const d = devis(p, b, k, fort), recu = d.loyer * (1 - PJ.vacance), impot = impotLoyer(p, recu, b.N[k].tmi), apres = recu - d.charges - impot, mens = d.credit > 0 ? d.mens : 0;
  const un = d.credit > 0 ? d.mens / d.credit : mensualite(1, d.taux, d.n) + PJ.ass / 1200, seul = j => { const e = devis(p, b, j, fort), l = e.loyer * (1 - PJ.vacance), n = l - e.charges - impotLoyer(p, l, b.N[j].tmi); return n > 0 ? Math.max(e.apport, e.prix + e.frais - n / un) : null; };
  let quand = null; for (let j = 1; j <= b.mois && !quand; j++) { const a = seul(j), x = b.N[j]; if (a !== null && x.dispo - b.reserve * x.charges >= a) quand = { k: j, ym: x.ym }; }
  return { recu, impot, charges: d.charges, mens, apres, pendant: apres - mens, seul: seul(k), quand, ans: d.n / 12 };
}
/* Situation si le projet est réalisé dans k mois. */
function etatProjet(p, b, k, fort) {
  const immo = IMMO.includes(p.type), fin = p.type === 'fin', n = Math.max(12, Math.round(num(p.garde) * 12));
  const x = b.N[k], mois = fort ? b.reserve : Math.min(3, b.reserve), libre = x.dispo - mois * x.charges;
  if (fin) return { k, ym: x.ym, epargne: p.support === 'livret' ? x.dispo >= num(p.price) : libre >= num(p.price) - .5 && libre >= 0, budget: x.reste >= num(p.mensuel), dette: true, poids: true, libre };
  const d = devis(p, b, k, fort), rev = (p.type === 'rp' ? x.netSans : x.net) + (p.type === 'loc' ? .7 * d.loyer : 0), autresLoyers = p.type === 'rs' || p.type === 'loc' ? b.loyer : 0, dette = d.credit > 0 ? (x.pay + d.mens + autresLoyers) / Math.max(1, rev) : 0, recu = p.type === 'loc' ? d.loyer * (1 - PJ.vacance) : d.loyer, solde = x.reste - (d.credit > 0 ? d.mens : 0) - d.charges + recu - impotLoyer(p, recu, x.tmi);
  const usure = immo ? 0 : (d.prix - valeurProjet(p, d.prix, n) + taxeRoues(p, d.prix, valeurProjet(p, d.prix, n))) / n + d.charges + (d.credit > 0 ? (d.mens * d.n - d.credit) / d.n : 0);
  return { k, ym: x.ym, d, libre, epargne: libre >= d.apport - .5, budget: solde >= 0, dette: dette <= PJ.effort, effort: dette, solde, usure, poids: !fort || immo || usure <= PJ.partVehicule * x.net };
}
const tenable = e => e.epargne && e.budget && e.dette && e.poids;
/* Première date où l'achat est possible, puis première date où il est judicieux. */
function projet(p, b) {
  const immo = IMMO.includes(p.type), fin = p.type === 'fin', n = Math.max(12, Math.round(num(p.garde) * 12)), etat = (k, fort) => etatProjet(p, b, k, fort);
  const cherche = fort => { for (let k = 1; k <= b.mois; k++) { const e = etat(k, fort); if (tenable(e)) return e; } return null; };
  const possible = cherche(false), solide = cherche(true), ref = solide || possible || etat(1, true), c = fin ? financier(p, b) : compare(p, b, ref.k, n, ref !== possible || !!solide);
  const seuilOk = fin ? num(p.garde) >= (PJ.mini[p.support] ?? 0) : p.type === 'rp' || p.type === 'loc' ? c.ecart >= 0 : immo || p.etat !== 'neuf' || p.tend === 'stable' || p.tend === 'hausse';
  /* Durée à partir de laquelle l'achat dépasse la bourse, cherchée jusqu'à 30 ans. */
  const seuil = immo ? compare(p, b, ref.k, 360, true).seuil : null;
  return { possible, solide, judicieux: solide && seuilOk ? solide : null, seuilOk, auj: etat(1, true), min: etat(1, false), ref, c, seuil, n };
}
/* Capacité actuelle : 35 % du net avant impôt, moins les crédits en cours. */
/* Appartement à louer calculé sans rien demander : trois logements types aux prix moyens d'une ville.
   Prix et loyers hors charges au m² : milieu des fourchettes publiées en 2026, arrondis. Charges : copropriété non récupérable et taxe foncière. */
const REFLOC = { ville: 'Clermont-Ferrand', p1: 2400, p2: 2250, p3: 2130, l1: 15, l2: 12, l3: 10, charges: 34, meubles: 2750 };
const TAILLES = [['Studio', 25], ['Deux-pièces', 40], ['Trois-pièces', 65]];
const refLoc = x => Object.fromEntries(Object.entries(REFLOC).map(([k, v]) => [k, k === 'ville' ? (x?.[k] || v) : num(x?.[k]) || v]));
const bienLoc = (R, i, prix) => { const s = prix ? prix / R['p' + (i + 1)] : TAILLES[i][1]; return { type: 'loc', nom: TAILLES[i][0], surface: s, price: s * R['p' + (i + 1)], loyer: s * R['l' + (i + 1)], charges: s * R.charges, meubles: R.meubles, share: '100', etat: 'ancien', duree: '25', taux: PJ.taux[25], evo: PJ.evo, garde: '30', meuble: 'meuble' }; };
/* Prix maximal d'un logement loué qui reste solide dans k mois, frais et meubles compris dans le calcul. */
function budgetLoc(b, k, R) { let lo = 0, hi = 1e6; for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2; if (tenable(etatProjet(bienLoc(R, 1, m), b, k, true))) lo = m; else hi = m; } return lo < 1000 ? 0 : lo; }
function locatif(b, ref) {
  const R = refLoc(ref), biens = TAILLES.map((_, i) => { const p = bienLoc(R, i), r = projet(p, b), e = r.solide || r.auj; return { p, r, e, rente: rente(p, b, e.k, true) }; });
  /* Le premier à portée ; à date égale, celui qui rapporte le plus face à la bourse. */
  const choix = biens.filter(x => x.r.solide).sort((x, y) => x.r.solide.k - y.r.solide.k || y.r.c.ecart - x.r.c.ecart)[0] || null;
  return { R, biens, choix, budgets: [1, 12, 36, 60].map(k => ({ k, max: budgetLoc(b, k, R) })) };
}
function capacite(b, duree = 25, rp = false) { const x = b.N[1], m = Math.max(0, (rp ? x.netSans : x.net) * PJ.effort - x.pay), i = PJ.taux[duree] / 1200, n = duree * 12, u = (i / (1 - Math.pow(1 + i, -n))) + PJ.ass / 1200, K = m / u, libre = Math.max(0, x.dispo - b.reserve * x.charges); return { mens: m, emprunt: K, libre, manque: Math.max(0, b.reserve * x.charges - x.dispo) }; }
/* Classement des familles de placements selon les réponses au guide : barème simple et visible. */
function conseils(pr) {
  const h = { court: 0, moyen: 1, long: 2, tres: 3 }[pr.horizon] ?? 1, q = { faible: 0, moyen: 1, fort: 2 }[pr.risque] ?? 1, t = { peu: 0, moyen: 1, fort: 2 }[pr.temps] ?? 1, m = { court: 0, moyen: 1, long: 2 }[pr.mobil] ?? 1, but = k => pr.but === k;
  return [['livret', [5, 2, 0, -1][h] + [2, 0, -1][q]], ['av', [2, 4, 2, 1][h] + [2, 1, 0][q]], ['etf', [-3, 1, 4, 5][h] + [-2, 1, 2][q] + (but('grandir') ? 1 : 0)], ['scpi', [-3, 0, 2, 3][h] + (but('revenus') ? 2 : 0) + [1, 0, 0][t]], ['loc', [-4, -1, 3, 4][h] + [-3, 0, 2][t] + (but('revenus') ? 2 : 0)], ['rp', [-4, 0, 3][m] + (but('loger') ? 4 : 0)]].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
}
root.Calc = { PJ, IMMO, ROUES, mensualite, restantDu, valeurRoues, impotPV, baseProjets, devis, compare, financier, projet, capacite, rente, conseils, logement, participation, joursMois, prorata, B, KIND, FREQ, num, R2, ymAdd, ymDiff, ymOf, pmss, cotisations, forfaitLogement, brutMensuel, paie, impot, bareme, salaireAnnuel, LEGERS, energie, recharge, revente, valeurProjet, etatProjet, locatif, refLoc, REFLOC, TAILLES, revenusSans, impotMax, impotAnnee, echeancier, etatPret, posteActif, posteMois, budgetMois, part, cours, valeurCompte, patrimoine, ventesCrypto, interets, remunerable, remunere, cote, investi, fraisAn, fraisVehicules, cotePrevue, garder, isinValide, projeter };
if (typeof module !== 'undefined') module.exports = root.Calc;
})(typeof window !== 'undefined' ? window : globalThis);
