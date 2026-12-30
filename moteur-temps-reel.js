/* =====================================================================
   MOTEUR TEMPS RÉEL pour Amertüme Online, v1.0 (28/12/2026)
   ---------------------------------------------------------------------
   Il gère UNIQUEMENT : l'horloge, l'attaque continue, les chargements,
   la recharge de chaque talent, les déplacements, les collisions, le contact,
   l'opportunité, les états qui bloquent, l'IA de base et la pause.

   Il ne contient NI dés, NI dégâts, NI talents, NI fiches, NI affichage :
   tout cela reste dans l'appli, appelé par le « pont » (voir pont-exemple.js).

   Aucune dépendance, aucun accès au DOM. Unités : mètres et secondes.
   Navigateur : window.MoteurTR ; Node : require("./moteur-temps-reel.js").
   ===================================================================== */
(function (racine, fabrique) {
  if (typeof module === "object" && module.exports) module.exports = fabrique(); else racine.MoteurTR = fabrique();
})(typeof self !== "undefined" ? self : this, function () {
"use strict";

/* ---------- Tous les réglages, au même endroit ---------- */
const REGLAGES = {
  tour: 6,                                  // durée d'un tour, horloge commune
  vitesse: 1,                               // vitesse générale du jeu
  entreTalents: 1,                          // délai minimum entre deux talents
  apresInterruption: 2,                     // un chargement coupé bloque les talents
  cadence: { contact: 1.5, distance: 2, lourde: 3 },   // AAO v1.631 : attaques de fiche ; une arme d'aventurier apporte sa cadence
  variabilite: .15,                         // chaque coup vient jusqu'à 15 % plus tôt ou plus tard
  facteurCadence: 1,                        // étire ou resserre toutes les cadences
  bonusSurAttaqueContinue: false,           // transmis à pont.attaque : l'appli décide quoi en faire
  chargement: { zone: 1, adversaire: 2, parCombat: 3 },
  diviseurMouvement: 3,                     // vitesse en m/s = Mouvement / 3
  contactEntree: .4, contactSortie: .7,     // écart bord à bord : 1,4 m et 1,7 m de centre à centre pour deux socles moyens
  jeu: .06,                                 // espace minimum entre deux tokens
  passage: .39,                             // AAO v1.667 : un socle plus grand se serre jusqu'à ce rayon, celui d'un socle moyen, pour passer une porte
  vitesseFonce: 13,                         // m/s pendant une Charge
  revueCible: 4,                            // un adversaire réévalue sa cible toutes les 4 s
  talentAuto: .5,                           // AAO v1.657 : deux fois par seconde, qui n'est pas mené à la main cherche un talent à jouer
  suite: { combat: 7, garde: 9, loin: 3, pres: 2, rappel: 9 },   // AAO v1.658, en mètres (cibleAuto) : jusqu'où du meneur il se bat, puis reste au combat ; quand il se remet à le suivre, où il s'arrête, d'où il rompt pour le rejoindre
  courroux: { depart: 2, max: 10 },         // réserve du MJ, +1 par tour
  // états gérés par le moteur ; duree en secondes, immunite = temps de protection ensuite
  etats: {
    etourdi:   { duree: 2, bloque: true, coupe: true, immunite: 6 },
    auSol:     { duree: 3, bloque: true, coupe: true, immunite: 6 },
    endormi:   { duree: 12, bloque: true, coupe: true },
    immobilise:{ duree: 4, fige: true },
    invisible: { duree: 3 },
    provoque:  { duree: 6 },
    garde:     { duree: 5 }                 // AAO v1.648
  },
  dureesReduites: ["élite", "solitaire", "boss"]   // ces types subissent les états deux fois moins longtemps
};
const copie = o => JSON.parse(JSON.stringify(o));
function fusion(a, b) { for (const k in b || {}) a[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? fusion(a[k] && typeof a[k] === "object" ? a[k] : {}, b[k]) : b[k]; return a; }

// AAO v1.627 : la Rapidité, en % : attaques et recharge des talents.
const hate = f => 1 + Math.max(0, f.rapidite || 0) / 100;
// cadence moyenne d'une arme, d'après sa catégorie ; arme.cadence (en secondes) l'emporte si elle existe
// AAO v1.672 : arme.part et arme.moins, ce que les améliorations de l'Attaque en laissent et en retirent ; jamais sous une demi-seconde.
function cadenceMoyenne(f, R = REGLAGES) {
  const a = f.arme || {}, C = R.cadence;
  let s = a.cadence || (a.distance ? C.distance : a.lourde ? C.lourde : C.contact);
  if (a.part < 1 || a.moins) s = Math.max(.5, s * (a.part || 1) - (a.moins || 0));
  return s * R.facteurCadence / hate(f);
}

/* ---------- Moteur ---------- */
function creer(pont, reglages) {
  const R = fusion(copie(REGLAGES), reglages), role = R.role || "mj";   // "mj" décide ; "joueur" ne fait qu'animer (voir photo)
  for (const f of ["fiche", "carte", "attaque", "talent", "joueTalent"]) if (typeof pont[f] !== "function") throw new Error("Pont incomplet : il manque " + f + "()");
  let U = [], t = 0, tourVu = 1, actif = false, pauseDe = null, contacts = new Set(), courroux = R.courroux.depart, F = new Map();
  const oreilles = {};
  const emet = (e, d) => { for (const f of oreilles[e] || []) f(d || {}); for (const f of oreilles["*"] || []) f({ evenement: e, ...d }); };
  const par = id => U.find(u => u.id === id) || null;
  // la fiche vient toujours de l'appli ; elle est relue une fois par image
  const fiche = u => { let f = F.get(u.id); if (!f) { f = pont.fiche(u.id) || { pv: 0 }; F.set(u.id, f); u.r = f.rayon || .5; u.camp = f.camp; } return f; };
  const vivant = u => !!u && fiche(u).pv > 0;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), ecart = (a, b) => dist(a, b) - a.r - b.r;
  const adverses = u => U.filter(o => o.camp !== u.camp && vivant(o));

  /* ----- Carte : grille de 0,25 m, distance au mur le plus proche ----- */
  const CS = .25; let NX = 0, NY = 0, CLEAR, OCC, G, P, V, carte;
  function rafraichirCarte() {
    carte = pont.carte(); NX = Math.ceil(carte.largeur / CS); NY = Math.ceil(carte.hauteur / CS); const N = NX * NY;
    CLEAR = new Float32Array(N); OCC = new Float32Array(N); G = new Float32Array(N); P = new Int32Array(N); V = new Uint8Array(N);
    const INF = 1e12, f = new Float64Array(N);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) f[j * NX + i] = i === 0 || j === 0 || i === NX - 1 || j === NY - 1 || carte.mur((i + .5) * CS, (j + .5) * CS) ? 0 : INF;
    const M = Math.max(NX, NY), v = new Int32Array(M), z = new Float64Array(M + 1), l = new Float64Array(M);
    const passe1 = (n, o, s) => { for (let q = 0; q < n; q++) l[q] = f[o + q * s]; let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let x; do { const p = v[k]; x = (l[q] + q * q - l[p] - p * p) / (2 * q - 2 * p); } while (x <= z[k] && --k >= 0); k++; v[k] = q; z[k] = x; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; f[o + q * s] = (q - p) * (q - p) + l[p]; } };
    for (let i = 0; i < NX; i++) passe1(NY, i, NX); for (let j = 0; j < NY; j++) passe1(NX, j * NX, 1);
    for (let k = 0; k < N; k++) CLEAR[k] = Math.max(0, Math.sqrt(f[k]) * CS - CS / 2);
  }
  const caseDe = (x, y) => Math.min(NY - 1, Math.max(0, Math.floor(y / CS))) * NX + Math.min(NX - 1, Math.max(0, Math.floor(x / CS)));
  const degage = (x, y) => x < 0 || y < 0 || x >= NX * CS || y >= NY * CS ? 0 : CLEAR[caseDe(x, y)];
  const vue = (a, b) => { if (pont.vue) return pont.vue(a, b); const n = Math.ceil(dist(a, b) / .15); for (let k = 1; k < n; k++) if (carte.mur(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)) return false; return true; };

  /* ----- Tokens solides : ni superposition, ni traversée ----- */
  // AAO v1.619 : pont.traverse(id, autre), facultatif : vrai si « id » passe sur « autre » et peut s'y arrêter (Nuée, Glissant).
  const place0 = (a, b) => pont.traverse && pont.traverse(a.id, b.id) ? -Infinity : a.r + b.r + R.jeu;
  // AAO v1.667 : quand ses alliés bouchent le seul passage, un combattant se faufile entre eux (« faufile ») ; il ne s'arrête jamais sur eux.
  const mini = (a, b) => a.faufile && a.camp === b.camp ? -Infinity : place0(a, b);
  const surUnAutre = e => U.some(u => u !== e && u.camp === e.camp && vivant(u) && dist(e, u) < place0(e, u) - .02);
  const gene = (e, x, y) => U.find(u => { if (u === e || !vivant(u)) return false; const d = Math.hypot(u.x - x, u.y - y); return d < mini(e, u) && d < dist(e, u) - 1e-9; }) || null;
  const murOK = (e, x, y) => { const c = degage(x, y); return c >= Math.min(e.r, R.passage) - .05 || c > degage(e.x, e.y); };
  // AAO v1.660 : une place ne se prend jamais derrière un mur. « carte.barre(a, b) », facultatif : un mur entre deux points.
  const barre = (a, x, y) => !!carte.barre && carte.barre(a, { x, y });
  // AAO v1.667 : ni un contact. Sinon deux combattants séparés par un coin de mur s'arrêtaient là, à se porter des coups que la table refuse.
  const touche = (a, b, m) => ecart(a, b) <= m && !barre(a, b.x, b.y);
  const passe = (e, x, y) => murOK(e, x, y) && !gene(e, x, y);
  // Un grand socle cherche d'abord large, puis en se serrant.
  const rayons = e => e.r > R.passage ? [e.r, R.passage] : [e.r];
  const seul = (e, x, y, sauf) => !U.some(u => u !== e && u !== sauf && vivant(u) && Math.hypot(u.x - x, u.y - y) < place0(e, u));
  const libre = (e, x, y, sauf) => degage(x, y) >= e.r - .05 && seul(e, x, y, sauf);
  function place(e, c, garde, atteinte) {    // une place libre au contact de c, la plus proche de e ; « atteinte » : parmi les cases du dernier tracé, même serrée
    const ok = (x, y) => (atteinte ? V[caseDe(x, y)] && degage(x, y) >= Math.min(e.r, R.passage) - .05 && seul(e, x, y, c) : libre(e, x, y, c)) && !barre(c, x, y) && !U.some(u => u !== e && u.camp === e.camp && u.but && u.but.type === "attaque" && u.siege && u.siege.id === c.id && Math.hypot(c.x + u.siege.dx - x, c.y + u.siege.dy - y) < place0(e, u) && Math.hypot(c.x + u.siege.dx - u.x, c.y + u.siege.dy - u.y) < Math.hypot(x - e.x, y - e.y));
    const S = e.siege; if (S && S.id === c.id) { const x = c.x + S.dx, y = c.y + S.dy; if (ok(x, y) && Math.hypot(x - e.x, y - e.y) < 3) return { x, y }; }
    const a0 = Math.atan2(e.y - c.y, e.x - c.x);
    for (let k = 0; k <= 10; k++) for (const s of k ? [1, -1] : [1]) for (const g of [.1, .32]) { const a = a0 + s * k * Math.PI / 10, L = e.r + c.r + g, x = c.x + Math.cos(a) * L, y = c.y + Math.sin(a) * L; if (ok(x, y)) { if (garde) e.siege = { id: c.id, dx: x - c.x, dy: y - c.y }; return { x, y }; } }
    return null;
  }
  const libreAutour = (e, x, y, atteinte) => { for (const mur of [true, false]) for (let L = 0; L < 8; L += .3) for (let k = 0; k < 12; k++) { const X = x + Math.cos(k * .5236) * L, Y = y + Math.sin(k * .5236) * L; if (libre(e, X, Y) && !(mur && barre({ x, y }, X, Y)) && (!atteinte || V[caseDe(X, Y)])) return { x: X, y: Y }; } return { x, y }; };

  /* ----- Chemins ----- */
  function chemin(e, but, faufile, c0) {
    e.attend = false; let c; for (const f of !faufile ? [false] : surUnAutre(e) || e.coince > .5 ? [true] : [false, true]) { e.faufile = f; for (const r of rayons(e)) { c = trace(e, but, r - .02, true); if (c.length) return c; } }
    // La cible bouche elle-même le passage : on la prend du côté où l'on est.
    if (c0) { const q = place(e, c0, true, true); if (q) { c = trace(e, q, rayons(e).pop() - .02, true); if (c.length) return c; } }
    e.faufile = false; e.attend = true; for (const m of [.95, .7, .5]) { c = trace(e, but, Math.min(e.r, R.passage) * m, false); if (c.length) return c; }
    // AAO v1.627 : une marche vers un point hors d'atteinte mène au plus près.
    e.attend = false; return but.type === "marche" ? trace(e, but, Math.min(e.r, R.passage) - .02, true, true) : []; }
  // Posé sur un allié, sans chemin : il s'en écarte, vers la place libre la plus proche, sinon la plus proche qu'il atteigne.
  function ecarte(e) { e.faufile = true; for (const v of [false, true]) { const c = trace(e, libreAutour(e, e.x, e.y, v), Math.min(e.r, R.passage) - .02, true); if (c.length) return c; } return []; }
  function trace(e, but, marge, dur, auPlusPres) {
    const OB = []; OCC.fill(0);
    for (const u of U) if (u !== e && vivant(u)) {
      const ferme = dur && (!u.bouge || e.coince > .25), L = mini(e, u); if (ferme) OB.push([u, L - .03]);
      for (let j = Math.max(0, Math.floor((u.y - L) / CS)); j <= Math.min(NY - 1, Math.floor((u.y + L) / CS)); j++) for (let i = Math.max(0, Math.floor((u.x - L) / CS)); i <= Math.min(NX - 1, Math.floor((u.x + L) / CS)); i++) if (Math.hypot((i + .5) * CS - u.x, (j + .5) * CS - u.y) < L - (ferme ? 0 : .08)) OCC[j * NX + i] = ferme ? 99 : Math.max(OCC[j * NX + i], 4);
    }
    const ok = c => CLEAR[c] >= marge && OCC[c] < 99;
    const proche = c => { if (ok(c)) return c; const ci = c % NX, cj = (c / NX) | 0; for (let L = 1; L < 24; L++) { let b = -1, bd = 1e9; for (let j = -L; j <= L; j++) for (let i = -L; i <= L; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== L) continue; const x = ci + i, y = cj + j; if (x < 0 || y < 0 || x >= NX || y >= NY) continue; const k = y * NX + x, d = i * i + j * j; if (d < bd && ok(k)) { bd = d; b = k; } } if (b >= 0) return b; } return c; };
    const S = proche(caseDe(e.x, e.y)); let B = proche(caseDe(but.x, but.y)); const bx = B % NX, by = (B / NX) | 0;
    V.fill(0); G.fill(1e9); G[S] = 0; P[S] = -1; const tas = [[0, S]];
    const met = n => { tas.push(n); let i = tas.length - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; const w = tas[p]; tas[p] = tas[i]; tas[i] = w; i = p; } };
    const sors = () => { const r = tas[0], d = tas.pop(); if (tas.length) { tas[0] = d; let i = 0; for (;;) { const l = 2 * i + 1; let m = i; if (l < tas.length && tas[l][0] < tas[m][0]) m = l; if (l + 1 < tas.length && tas[l + 1][0] < tas[m][0]) m = l + 1; if (m === i) break; const w = tas[m]; tas[m] = tas[i]; tas[i] = w; i = m; } } return r; };
    let trouve = false;
    while (tas.length) {
      const c = sors()[1]; if (c === B) { trouve = true; break; } if (V[c]) continue; V[c] = 1; const ci = c % NX, cj = (c / NX) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const x = ci + di, y = cj + dj; if (x < 0 || y < 0 || x >= NX || y >= NY) continue; const k = y * NX + x; if (V[k] || !ok(k)) continue; const g = G[c] + (di && dj ? 1.414 : 1) * (1 + OCC[k]); if (g < G[k]) { G[k] = g; P[k] = c; met([g + Math.hypot(x - bx, y - by), k]); } }
    }
    if (!trouve) { if (!auPlusPres) return []; let bd = 1e9; for (let c = 0; c < NX * NY; c++) if (V[c]) { const d = Math.hypot(c % NX + .5 - but.x / CS, ((c / NX) | 0) + .5 - but.y / CS); if (d < bd) { bd = d; B = c; } } }
    const pts = []; for (let c = B; c !== -1; c = P[c]) pts.push({ x: (c % NX + .5) * CS, y: (((c / NX) | 0) + .5) * CS }); pts.reverse();
    if (trouve && ok(caseDe(but.x, but.y))) pts[pts.length - 1] = { x: but.x, y: but.y };
    const seg = (a, b, u) => { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, k = L ? Math.max(0, Math.min(1, ((u.x - a.x) * dx + (u.y - a.y) * dy) / L)) : 0; return Math.hypot(a.x + dx * k - u.x, a.y + dy * k - u.y); };
    const droit = (a, b) => { for (const [u, L] of OB) { const s = seg(a, b, u); if (s < L && s < Math.hypot(a.x - u.x, a.y - u.y) - .01) return false; } const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .12); for (let k = 1; k <= n; k++) if (CLEAR[caseDe(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)] < marge) return false; return true; };
    const out = []; let a = { x: e.x, y: e.y }, i = pts.length > 1 && droit(a, pts[1]) ? 1 : 0;
    while (i < pts.length) { let j = pts.length - 1; while (j > i && !droit(a, pts[j])) j--; out.push(pts[j]); a = pts[j]; i = j + 1; }
    return out;
  }

  /* ----- Combattants ----- */
  function entre(id, x, y) {
    if (par(id)) sort(id);
    const u = { id, x, y, r: .5, camp: "", atk: 0, cible: null, ordre: null, but: null, path: [], pathT: 0, glisse: null, fonce: null, charge: null, attente: null, siege: null, etats: {}, immunites: {}, opp: {}, fois: {}, recharges: {}, entre: 0, bloqueT: 0, revue: 0, plein: 0, coince: 0, tenir: 0, mode: "poursuite", bouge: false, vx: 0, vy: 0, cote: 1, coteT: 0, attend: false, talT: 1e9 };
    F.delete(id); const f = fiche(u); U.push(u);
    u.mode = f.mode || (f.camp === "heros" && f.arme && f.arme.distance ? "auto" : "poursuite");
    u.talT = Math.random() * R.talentAuto;
    const p = libreAutour(u, x, y); u.x = p.x; u.y = p.y; u.atk = cadence(u) * .5; emet("entre", { id, x: u.x, y: u.y }); return { x: u.x, y: u.y };
  }
  function sort(id) { U = U.filter(u => u.id !== id); F.delete(id); for (const k of [...contacts]) if (k.split("|").includes(String(id))) contacts.delete(k); }
  // celle du prochain coup : son écart se tire à chaque coup porté
  const ecartCoup = () => 1 + (Math.random() * 2 - 1) * R.variabilite;
  const cadence = u => cadenceMoyenne(fiche(u), R) * (u.alea ||= ecartCoup());

  /* ----- Contact et opportunité ----- */
  const cle = (a, b) => a.camp === "heros" ? a.id + "|" + b.id : b.id + "|" + a.id;
  const auContact = (a, b) => contacts.has(cle(a, b));
  const autour = u => adverses(u).filter(o => auContact(u, o));
  const bloque = u => Object.keys(u.etats).some(k => R.etats[k] && R.etats[k].bloque);
  function opportunite(a, v) {
    if (bloque(a) || a.charge || !vivant(a) || !vivant(v) || v.etats.invisible || (a.opp[v.id] || -9) > t) return;
    if (pont.peutOpportunite && !pont.peutOpportunite(a.id, v.id)) return;      // Gel, Insaisissable, etc.
    a.opp[v.id] = t + R.tour; emet("opportunite", { id: a.id, cible: v.id }); frappe(a, v, "opportunite");
  }
  function frappe(a, c, genre) { emet("attaque", { id: a.id, cible: c.id, genre }); pont.attaque(a.id, c.id, { genre, bonus: genre !== "continue" && genre !== "opportunite" ? true : R.bonusSurAttaqueContinue }); F.delete(a.id); F.delete(c.id); if (!vivant(c)) tombe(c); if (!vivant(a)) tombe(a); }
  // AAO v1.660 : tué en pleine course, il ne court plus ; sinon l'affichage le ferait trembler sur place.
  function tombe(u) { if (u.mort) return; u.mort = true; Object.assign(u, { bouge: false, vx: 0, vy: 0, charge: null, but: null, path: [], glisse: null, fonce: null, cible: null, attente: null, etats: {} }); for (const k of [...contacts]) if (k.split("|").includes(String(u.id))) contacts.delete(k); emet("mort", { id: u.id }); }

  /* ----- États ----- */
  function etat(id, nom, secondes, details) {
    const u = par(id), d = R.etats[nom]; if (!u || !d || !vivant(u) || (u.immunites[nom] || 0) > t) return false;
    let s = secondes || d.duree; if (R.dureesReduites.includes(fiche(u).type)) s /= 2;
    u.etats[nom] = { reste: Math.max(s, u.etats[nom] ? u.etats[nom].reste : 0), ...details }; if (d.immunite) u.immunites[nom] = t + s + d.immunite;
    if (d.coupe) interrompt(id); if (nom === "invisible") for (const o of adverses(u)) if (o.cible === id) { o.cible = null; o.revue = 0; o.but = null; o.path = []; }
    emet("etat", { id, nom, secondes: s }); return true;
  }
  function leveEtat(id, nom) { const u = par(id); if (u && u.etats[nom]) { delete u.etats[nom]; emet("finEtat", { id, nom }); } }
  function interrompt(id) {
    const u = par(id); if (!u || !u.charge) return false; const c = u.charge; u.charge = null; u.bloqueT = R.apresInterruption;
    emet("interrompu", { id, talent: c.talent }); return true;
  }

  /* ----- Talents : chargement, recharge. L'effet reste dans l'appli ----- */
  // AAO v1.646 : plus de PA ni de PM ; chaque talent a son compteur, en secondes.
  const infos = (u, k) => { const a = pont.talent(u.id, k) || {}; return { type: a.type || "action", portee: a.portee || "contact", vise: a.vise || "adversaire", rayon: a.rayon || 0, recharge: a.recharge || 0, distance: a.distance || 0, fonce: !!a.fonce, bond: !!a.bond, chargement: a.chargement ?? (a.type === "action" || !a.type ? (a.parCombat ? R.chargement.parCombat : a.portee === "zone" ? R.chargement.zone : 0) : 0) }; };
  const reste = (u, k) => u.recharges[k] || 0;
  function relance(u, k, s) { if (s > 0) u.recharges[k] = s; else delete u.recharges[k]; }
  const vise = (u, id) => { u.but = { type: "attaque", id }; u.pathT = 0; };
  function tente(u) {                          // renvoie vrai quand le talent en attente est parti (ou n'a plus de sens)
    const o = u.attente;
    const a = infos(u, o.talent); if (u.charge || u.glisse || u.fonce || u.entre > 0 || u.bloqueT > 0 || bloque(u) || reste(u, o.talent) > 0) return false;
    let c = null;
    if (a.vise === "allie") {                                    // sans cible précise, l'appli choisit l'allié
      c = par(o.cible);
      // AAO v1.659 : un allié désigné hors de contact est d'abord rejoint.
      if (o.ordre && c && c !== u && c.camp === u.camp) {
        if (!vivant(c)) return true;
        if (ecart(u, c) > R.contactEntree - .04 || !vue(u, c)) { if (!(u.but && u.but.vers > t)) { const p = place(u, c); if (p) { u.but = { type: "marche", x: p.x, y: p.y, blo: 0, vers: t + .4 }; u.pathT = 0; } } return false; }
        if (u.but && u.but.vers) { u.but = null; u.path = []; }
      }
    }
    else if (a.portee === "contact" || a.portee === "distance") {
      c = par(o.cible) || par(u.cible); if (!vivant(c)) c = adverses(u).filter(x => vue(u, x)).sort((p, q) => dist(u, p) - dist(u, q))[0]; if (!c) return true;
      if (c.camp !== u.camp) u.cible = c.id;
      if ((a.fonce || a.bond) && !auContact(u, c)) { if ((a.distance && dist(u, c) > a.distance + c.r) || !vue(u, c)) { vise(u, c.id); return false; } const p = place(u, c); if (!p) return false; if (a.fonce) { const q = chemin(u, p); if (!q.length || u.attend) return false; } }
      else if (a.portee === "contact" && !a.fonce && !a.bond && c.camp !== u.camp && !auContact(u, c)) { if (!u.but || u.but.type !== "attaque" || u.but.id !== c.id) vise(u, c.id); return false; }
      else if (a.portee === "distance" && (!vue(u, c) || (a.distance && dist(u, c) > a.distance + c.r))) { vise(u, c.id); return false; }
    }
    if (a.portee === "zone" && o.x !== undefined && !vue(u, o)) { u.but = { type: "marche", x: o.x, y: o.y, blo: 0, jusquAVue: true }; u.pathT = 0; return false; }
    const but = { cible: c ? c.id : o.cible ?? null, x: o.x, y: o.y };
    if (a.chargement > 0) { u.charge = { talent: o.talent, t: 0, duree: a.chargement, rayon: a.rayon, ...but }; if (u.but && u.but.type === "marche") u.but = null; u.path = []; emet("chargement", { id: u.id, talent: o.talent, duree: a.chargement, rayon: a.rayon, ...but }); }
    else resout(u, o.talent, a, but);
    return true;
  }
  function resout(u, talent, a, but) {
    relance(u, talent, a.recharge); u.entre = R.entreTalents; const c = par(but.cible);
    if (a.portee === "distance" && c && c.camp !== u.camp && !a.bond) for (const o of autour(u)) opportunite(o, u); if (!vivant(u)) return;
    if (a.bond && c) teleporte(u.id, c.id);
    if (a.fonce && c && !auContact(u, c)) { vise(u, c.id); u.path = []; u.fonce = { t: 0, talent, but }; return; }   // l'effet part à l'arrivée
    lanceEffet(u, talent, but);
  }
  function lanceEffet(u, talent, but) { emet("talent", { id: u.id, talent, ...but }); pont.joueTalent(u.id, talent, { cible: but.cible, x: but.x, y: but.y, contacts: autour(u).map(o => o.id) }); F.clear(); for (const o of U) if (!vivant(o)) tombe(o); }

  /* ----- Mouvements forcés, à la disposition des talents ----- */
  function glisse(e, dx, dy, d, s, sansOpp) { const L = Math.hypot(dx, dy); if (!L || !d) return; e.glisse = { ux: dx / L, uy: dy / L, reste: d, v: d / s, sansOpp }; e.path = []; e.fonce = null; }
  function pousse(id, depuis, metres) { const e = par(id), o = typeof depuis === "object" ? depuis : par(depuis); if (!e || !o) return; interrompt(id); glisse(e, e.x - o.x, e.y - o.y, metres, .2, true); }
  function teleporte(id, cible) { const e = par(id), c = par(cible); if (!e || !c) return false; const p = place(e, c); if (!p) return false; emet("teleporte", { id, de: { x: e.x, y: e.y }, vers: p }); e.x = p.x; e.y = p.y; e.path = []; e.glisse = null; vise(e, cible); if (pont.position) pont.position(id, e.x, e.y); return true; }
  // saut ou vol : passe par-dessus tout et se pose à la place libre la plus proche du point
  function saute(id, x, y) { const e = par(id); if (!e) return null; const p = libreAutour(e, x, y); emet("teleporte", { id, de: { x: e.x, y: e.y }, vers: p }); e.x = p.x; e.y = p.y; e.path = []; e.glisse = null; if (e.but && e.but.type === "marche") e.but = null; if (pont.position) pont.position(id, e.x, e.y); return p; }
  function provoque(id, rayon, secondes) { const g = par(id); if (!g) return []; const L = adverses(g).filter(e => dist(e, g) <= rayon && vue(g, e)); for (const e of L) { etat(e.id, "provoque", secondes, { par: id }); e.cible = id; e.revue = R.revueCible; vise(e, id); } return L.map(e => e.id); }

  /* ----- Ordres (sérialisables : un joueur en ligne les envoie au MJ) ----- */
  function ordre(o) {
    const u = par(o.id); if (!u || !vivant(u)) return false;
    if (o.type === "marche") { if (u.charge) interrompt(u.id); u.attente = null; u.but = { type: "marche", x: o.x, y: o.y, blo: 0 }; u.pathT = 0; }
    else if (o.type === "attaque") { u.ordre = u.cible = o.cible; vise(u, o.cible); }
    else if (o.type === "talent") u.attente = { talent: o.talent, cible: o.cible ?? null, x: o.x, y: o.y, ordre: true };
    else if (o.type === "annule") u.attente = null;
    else if (o.type === "stop") { u.but = null; u.path = []; u.attente = null; u.tenir = 1.5; }
    else if (o.type === "mode") { u.mode = o.mode; if (o.mode === "manuel") u.but = null; }
    else return false;
    return true;
  }

  /* ----- Choix de cible ----- */
  /* AAO v1.658 — En Auto, un aventurier va au combat : qui le touche, sinon la cible du meneur (pont.meneur : l'aventurier en Manuel), sinon le plus proche
     en vue. Avec un meneur, il se bat près de lui, et le suit à distance quand il n'y a personne à combattre ou que le meneur s'éloigne. */
  function cibleAuto(u, dt) {
    if (u.but && u.but.type === "marche" && !u.but.suit) return;
    const S = R.suite, loin = (fiche(u).arme || {}).distance, id = pont.meneur && pont.meneur(u.id), m = id && id !== u.id ? par(id) : null, chef = vivant(m) ? m : null, d = chef ? dist(u, chef) : 0;
    let c = par(u.cible); if (!vivant(c) || c.etats.invisible) c = null;
    if (!(c && (u.ordre === c.id || u.etats.provoque))) {
      const touche = autour(u).filter(o => !o.etats.invisible); u.revue -= dt;
      if (d > S.rappel * (touche.length ? 1.4 : 1) || (u.but && u.but.rappel && d > S.loin)) c = null, u.revue = 0;
      else if (!c || u.revue <= 0 || u.plein > 1) {
        const n = o => dist(u, o) - (c === o ? 1 : 0) - (chef && chef.cible === o.id ? 3 : 0), L = joignables(u, touche.length && !loin ? touche : adverses(u).filter(o => !o.etats.invisible && (vue(u, o) || (chef && vue(chef, o))) && (!chef || (loin && vue(u, o)) || dist(o, chef) <= (o === c ? S.garde : S.combat)))).sort((a, b) => n(a) - n(b));
        u.revue = R.revueCible / 4; u.plein = 0; c = (loin ? null : L.find(o => auContact(u, o) || place(u, o))) || L[0] || null;
      }
      u.cible = c ? c.id : null;
    }
    if (c) { if (!(u.tenir > 0) && (!u.but || u.but.id !== c.id)) vise(u, c.id); return; }
    if (u.but && u.but.type === "attaque") { u.but = null; u.path = []; }
    if (!chef || u.tenir > 0) return;
    if (u.but) { if (d <= S.pres) { u.but = null; u.path = []; } else { u.but.x = chef.x; u.but.y = chef.y; } }
    // Un chemin fermé ne se cherche pas à chaque image.
    else if (d > S.loin && !(u.suitT > t)) { u.suitT = t + 1.5; u.but = { type: "marche", suit: true, rappel: d > S.rappel, x: chef.x, y: chef.y, blo: 0 }; u.pathT = 0; }
  }
  function cibleHeros(u, dt) {
    if (u.mode === "auto") return cibleAuto(u, dt);
    const loin = (fiche(u).arme || {}).distance; let c = par(u.cible); if (!vivant(c) || c.etats.invisible) { u.cible = c = null; if (u.but && u.but.type === "attaque") { u.but = null; u.path = []; } }
    if (!c && u.mode !== "manuel") {
      const L = adverses(u).filter(o => !o.etats.invisible), a = L.filter(o => loin ? vue(u, o) : auContact(u, o)), l = (a.length ? a : u.mode === "poursuite" ? L : []).sort((p, q) => dist(u, p) - dist(u, q)); c = (loin ? null : l.find(o => auContact(u, o) || place(u, o))) || l[0]; if (c) u.cible = c.id;
    }
    if (u.plein > 1 && u.ordre !== u.cible) { u.cible = null; u.but = null; u.plein = 0; }
    if (u.mode === "poursuite" && u.cible && !u.but && !(u.tenir > 0)) u.but = { type: "attaque", id: u.cible };
  }
  // AAO v1.667 : une cible qu'il n'arrive pas à joindre cède la place aux autres.
  const joignables = (u, L) => u.plein > 1 && L.length > 1 ? L.filter(o => o.id !== u.cible) : L;
  function iaAdversaire(u, dt) {
    const f = fiche(u), loin = (f.arme || {}).distance; u.revue -= dt; let c = par(u.cible); const force = u.etats.provoque && vivant(par(u.etats.provoque.par)) ? par(u.etats.provoque.par) : null;
    if (force && !force.etats.invisible) { c = force; u.cible = c.id; }
    else if (!vivant(c) || c.etats.invisible || u.revue <= 0 || u.plein > 1) {
      u.revue = R.revueCible; const L = joignables(u, adverses(u).filter(h => !h.etats.invisible)); if (!L.length) { u.cible = null; u.but = null; return; }
      const d = h => dist(u, h) - (h.id === u.cible ? 1 : 0), n = { "PV bas": h => fiche(h).pv, "PV haut": h => -fiche(h).pv, "DEF basse": h => fiche(h).def || 0 }[f.menace] || d;
      const choix = pont.choisitCible ? par(pont.choisitCible(u.id, L.map(h => h.id))) : null;
      L.sort((a, b) => n(a) - n(b) || d(a) - d(b)); c = choix || (loin ? null : L.find(h => auContact(u, h) || place(u, h))) || L[0]; u.cible = c.id; u.plein = 0;
    }
    if (!u.but || u.but.id !== u.cible) vise(u, u.cible);
  }
  /* AAO v1.657 — Aventurier en Auto, allié, adversaire : l'appli propose un talent prêt et utile ici et maintenant, et qui il vise ; un déplacement ordonné
     passe d'abord. L'Action d'un adversaire se charge à la vue de tous : elle s'interrompt. */
  function talentAuto(u, dt) {
    u.talT -= dt; if (u.talT > 0 || u.mode === "manuel" || !pont.choisitTalent || u.attente || u.charge || u.glisse || u.fonce || u.entre > 0 || u.bloqueT > 0 || bloque(u) || (u.but && u.but.type === "marche" && !u.but.suit)) return;
    u.talT = R.talentAuto; const k = pont.choisitTalent(u.id, u.cible); if (!k) return;
    const a = infos(u, k.talent), c = par(k.cible) || par(u.cible);
    if (u.camp !== "heros" && a.type === "action" && c) {
      const d = Math.max(a.chargement, R.chargement.adversaire); u.charge = { talent: k.talent, t: 0, duree: d, rayon: a.rayon, cible: c.id, x: c.x, y: c.y, adverse: true }; u.path = []; emet("chargement", { id: u.id, talent: k.talent, duree: d, rayon: a.rayon, cible: c.id, x: c.x, y: c.y });
    } else { u.attente = { talent: k.talent, cible: c ? c.id : null }; tente(u); u.attente = null; }
  }

  /* ----- Déplacement ----- */
  function pasVers(e, dx, dy, longe) {
    if (passe(e, e.x + dx, e.y + dy)) { e.x += dx; e.y += dy; return 2; }
    if (longe) {
      if (!(e.coteT > t)) { const u = gene(e, e.x + dx, e.y + dy); if (u) e.cote = dx * (u.y - e.y) - dy * (u.x - e.x) > 0 ? -1 : 1; }
      for (const a of [.35, .7, 1.05, 1.35]) { const c = Math.cos(a * e.cote), n = Math.sin(a * e.cote), x = dx * c - dy * n, y = dx * n + dy * c; if (passe(e, e.x + x, e.y + y)) { e.x += x; e.y += y; e.coteT = t + .5; return 1; } }
      if (!(e.coteT > t)) e.cote = -e.cote;
    }
    return 0;
  }
  function suit(e, v, dt) {
    let n = 0; while (v > 1e-6 && e.path.length && n++ < 60) { const p = e.path[0], d = Math.hypot(p.x - e.x, p.y - e.y); if (d < .02) { e.path.shift(); continue; } const m = Math.min(.05, v, d), k = pasVers(e, (p.x - e.x) / d * m, (p.y - e.y) / d * m, !e.attend); if (k === 2) { v -= m; if (d - m < .02) e.path.shift(); } else if (k === 1) { v -= m; e.coince += dt / 3; if (d < .35 && e.path.length > 1) e.path.shift(); } else { e.coince += dt; break; } }
  }
  let quota = 0;                             // chemins qu'une image peut encore chercher : les autres attendent la suivante, sans à-coup
  function deplace(e, dt) {
    const x0 = e.x, y0 = e.y, f = fiche(e), loin = (f.arme || {}).distance; e.bouge = false; e.vx = e.vy = 0; const fin = () => { e.vx = e.x - x0; e.vy = e.y - y0; if ((e.vx || e.vy) && pont.position) pont.position(e.id, e.x, e.y); };
    if (e.glisse) { e.faufile = false; const d = e.glisse; let m = Math.min(d.reste, d.v * dt); d.reste -= m; while (m > 1e-6) { const p = Math.min(.05, m); if (!pasVers(e, d.ux * p, d.uy * p, false)) { d.reste = 0; break; } m -= p; } fin(); if (d.reste <= 1e-6) e.glisse = null; return; }
    if (bloque(e) || e.etats.immobilise || e.charge || !e.but) { e.fonce = null; return; }
    const B = e.but; let dest = null, c = null;
    if (B.type === "marche") { const q = B.fin || B; if (Math.hypot(q.x - e.x, q.y - e.y) < .1 || (B.jusquAVue && vue(e, B))) { e.but = null; e.path = []; return; } dest = B; }
    else {
      c = par(B.id); if (!vivant(c)) { e.but = null; e.path = []; e.fonce = null; return; }
      let pres = !loin || !!e.fonce; if (!pres && e.attente) { const a = infos(e, e.attente.talent); pres = a.portee === "contact"; }
      if ((pres ? touche(e, c, R.contactEntree - .04) : vue(e, c)) && !surUnAutre(e)) { e.path = []; e.coince = e.plein = 0; e.faufile = false; if (e.fonce) { const k = e.fonce; e.fonce = null; contacts.add(cle(e, c)); lanceEffet(e, k.talent, k.but); } return; }
      if (e.fonce && (e.fonce.t += dt) > 1.5) { const k = e.fonce; e.fonce = null; relance(e, k.talent, 0); emet("fonceRate", { id: e.id, talent: k.talent }); }
      e.pathT -= dt; if (e.pathT <= 0 && quota-- > 0) { const p = pres ? place(e, c, true) : null; if (pres && !p) e.plein += .3; dest = p || { x: c.x, y: c.y }; e.path = chemin(e, dest, !pres || !!p, p && c); if (e.attend && p) e.plein += .3; e.pathT = (e.fonce ? .1 : e.attend ? .7 : .3) + Math.random() * .12; if (e.attend && pres && ecart(e, c) < 1.6) e.path = []; if (!e.path.length && surUnAutre(e)) e.path = ecarte(e); }
    }
    if (B.type === "marche") { e.pathT -= dt; if (e.pathT <= 0 && quota-- > 0) { e.path = chemin(e, dest, true); e.pathT = .3 + Math.random() * .12; B.fin = e.path[e.path.length - 1] || { x: e.x, y: e.y }; } }
    suit(e, (e.fonce ? R.vitesseFonce : Math.max(0, f.mouvement ?? 9) / R.diviseurMouvement) * dt, dt); fin(); e.bouge = Math.hypot(e.vx, e.vy) > 1e-4;
    if (e.bouge && e.coince > 0) e.coince = Math.max(0, e.coince - dt * .5); if (e.coince > .3 && e.pathT > .2) e.pathT = .2; if (e.coince > 1) { e.coince = .3; e.plein += .6; }
    if (B.type === "marche" && !e.bouge && (B.blo += dt) > 1) { e.but = null; e.path = []; }
  }
  const quitte = (a, b) => (a.glisse ? !a.glisse.sansOpp : a.bouge) && a.vx * (a.x - b.x) + a.vy * (a.y - b.y) > 0;

  /* ----- Une image ----- */
  function avance(dtReel) {
    if (!actif || pauseDe !== null || !(dtReel > 0)) return; let reste = Math.min(dtReel, .25) * R.vitesse;
    while (reste > 1e-9 && actif && pauseDe === null) { const dt = Math.min(1 / 60, reste); reste -= dt; pas(dt); }
  }
  function pas(dt) {
    t += dt; F.clear(); quota = 3; const n = Math.floor(t / R.tour) + 1;
    if (n !== tourVu) { tourVu = n; courroux = Math.min(R.courroux.max, courroux + 1); if (role === "mj" && pont.battement) { pont.battement(n); F.clear(); } emet("tour", { tour: n }); }
    for (const u of U) if (!vivant(u)) tombe(u); else if (u.mort) u.mort = false;       // réanimé par l'appli
    for (const u of U) {
      if (u.mort) continue;
      for (const k of ["entre", "bloqueT", "tenir"]) if (u[k] > 0) u[k] = Math.max(0, u[k] - dt);
      for (const k in u.etats) if ((u.etats[k].reste -= dt) <= 0) { delete u.etats[k]; if (pont.finEtat) pont.finEtat(u.id, k); emet("finEtat", { id: u.id, nom: k }); }
      const f = fiche(u); for (const k in u.recharges) relance(u, k, u.recharges[k] - dt * hate(f));
      if (u.charge) u.charge.t = Math.min(u.charge.duree, u.charge.t + dt);
      if (role === "joueur") { if (u.path.length && !u.charge && !bloque(u)) { u.bouge = true; suit(u, (f.mouvement ?? 9) / R.diviseurMouvement * dt, dt); if (pont.position) pont.position(u.id, u.x, u.y); } u.atk = Math.min(cadence(u), u.atk + dt); continue; }
      if (u.camp === "heros") { cibleHeros(u, dt); if (u.attente && tente(u)) u.attente = null; } else if (!bloque(u)) iaAdversaire(u, dt);
      talentAuto(u, dt);
      if (u.charge && u.charge.t >= u.charge.duree) {
        const c = u.charge, a = infos(u, c.talent), k = par(c.cible); u.charge = null;
        if (a.portee === "contact" && k && k.camp !== u.camp && !c.adverse && (!vivant(k) || !auContact(u, k))) emet("manque", { id: u.id, talent: c.talent }); else resout(u, c.talent, a, c);
      }
      if (!u.mort) deplace(u, dt);
    }
    if (role === "joueur") return;
    const H = U.filter(u => u.camp === "heros" && !u.mort), A = U.filter(u => u.camp !== "heros" && !u.mort);
    for (const h of H) for (const a of A) { const k = cle(h, a), y = contacts.has(k); if (!y && touche(h, a, R.contactEntree)) { contacts.add(k); emet("contact", { a: h.id, b: a.id }); } else if (y && !touche(h, a, R.contactSortie)) { contacts.delete(k); emet("finContact", { a: h.id, b: a.id }); if (quitte(h, a)) opportunite(a, h); else if (quitte(a, h)) opportunite(h, a); } }
    for (const u of U) {
      if (u.mort || bloque(u) || u.charge || u.fonce) continue; const f = fiche(u), W = f.arme; if (!W) continue; const c = cadence(u);
      if (W.distance && (u.bouge || u.glisse)) continue; u.atk = Math.min(c, u.atk + dt); if (u.atk < c) continue;
      // AAO v1.658 : l'attaque de l'arme part d'elle-même, en Manuel aussi : sur sa cible s'il l'atteint, sinon sur le plus proche de ceux qui le touchent.
      let k = par(u.cible); if (!(vivant(k) && (W.distance ? vue(u, k) : auContact(u, k))) && !u.etats.provoque) k = autour(u).filter(o => !o.etats.invisible).sort((a, b) => dist(u, a) - dist(u, b))[0] || k;
      if (!vivant(k) || k.etats.invisible || !(W.distance ? vue(u, k) : auContact(u, k))) continue;
      u.atk = 0; u.alea = ecartCoup(); if (W.distance) for (const o of autour(u)) opportunite(o, u); if (u.mort) continue; frappe(u, k, "continue");
    }
    const h = U.some(u => u.camp === "heros" && !u.mort), a = U.some(u => u.camp !== "heros" && !u.mort);
    if (!h || !a) { actif = false; emet("fin", { victoire: h, duree: t }); }
  }

  /* ----- Pour l'affichage et le réseau ----- */
  function lire(id) {
    const u = par(id); if (!u) return null; const f = fiche(u);
    return { id, x: u.x, y: u.y, recharges: { ...u.recharges }, cadence: cadence(u), cadenceProgres: u.atk / cadence(u), bloqueReste: u.bloqueT, chargement: u.charge && { talent: u.charge.talent, progres: u.charge.t / u.charge.duree, x: u.charge.x, y: u.charge.y, rayon: u.charge.rayon }, enAttente: u.attente && u.attente.talent, mode: u.mode, cible: u.cible, enMouvement: u.bouge, marche: !!u.but && u.but.type === "marche" && !u.but.suit, suit: !!u.but && !!u.but.suit, chemin: u.path.map(p => ({ ...p })), etats: Object.fromEntries(Object.entries(u.etats).map(([k, v]) => [k, v.reste])) };
  }
  const a2 = n => Math.round(n * 100) / 100;
  // une photo légère, à envoyer par le MJ ; les écrans des joueurs animent entre deux photos
  const photo = () => ({ t: a2(t), pause: pauseDe, actif, courroux, u: U.map(u => ({ id: u.id, x: a2(u.x), y: a2(u.y), k: a2(u.atk), v: a2(u.alea || 1), r: Object.fromEntries(Object.entries(u.recharges).map(([k, s]) => [k, a2(s)])), b: a2(u.bloqueT), c: u.cible, m: u.mode, p: u.path.slice(0, 6).map(p => [a2(p.x), a2(p.y)]), g: u.charge ? { ...u.charge, t: a2(u.charge.t) } : null, w: u.attente, e: Object.fromEntries(Object.entries(u.etats).map(([k, v]) => [k, a2(v.reste)])) })) });
  function restaure(p) {
    t = p.t; tourVu = Math.floor(t / R.tour) + 1; pauseDe = p.pause; actif = p.actif; courroux = p.courroux; for (const u of [...U]) if (!p.u.some(q => q.id === u.id)) sort(u.id);
    for (const q of p.u) { let u = par(q.id); if (!u) { entre(q.id, q.x, q.y); u = par(q.id); u.x = q.x; u.y = q.y; } const d = Math.hypot(u.x - q.x, u.y - q.y), k = role === "mj" || d > 1.5 ? 1 : .35; u.x += (q.x - u.x) * k; u.y += (q.y - u.y) * k; u.atk = q.k; u.alea = q.v || 1; u.recharges = { ...q.r }; u.bloqueT = q.b; u.cible = q.c; u.mode = q.m; u.path = q.p.map(([x, y]) => ({ x, y })); u.charge = q.g ? { ...q.g } : null; u.attente = q.w; u.delai = 0; u.etats = Object.fromEntries(Object.entries(q.e).map(([n, s]) => [n, { reste: s }])); }
  }

  rafraichirCarte();
  return {
    reglages: R, entre, sort, ordre, avance, lire, photo, restaure, rafraichirCarte,
    demarre() { t = 0; tourVu = 1; courroux = R.courroux.depart; pauseDe = null; actif = true; emet("debut"); }, arrete() { actif = false; },
    pause(qui) { if (pauseDe === null && actif) { pauseDe = qui ?? ""; emet("pause", { qui: pauseDe }); } }, reprend() { if (pauseDe !== null) { pauseDe = null; emet("reprise"); } },
    etat, leveEtat, interrompt, pousse, teleporte, saute, provoque,
    // « une fois par tour » pour les passifs : vrai si l'effet peut partir, et le verrouille pour 6 s
    uneFoisParTour(id, nom) { const u = par(id); if (!u || (u.fois[nom] || -9) > t) return false; u.fois[nom] = t + R.tour; return true; },
    // Le compteur d'un talent ou d'un geste, en secondes : le lire, le lancer (0 : l'effacer), faire avancer tous ceux d'un combattant.
    reste: (id, k) => { const u = par(id); return u ? reste(u, k) : 0; }, relance(id, k, s) { const u = par(id); if (u) relance(u, k, s); },
    avanceRecharges(id, s) { const u = par(id); if (u) for (const k in u.recharges) relance(u, k, u.recharges[k] - s); },
    reactionPrete: (id, k) => { const u = par(id); return !!u && !bloque(u) && !(reste(u, k) > 0); },
    declenche(id) { const u = par(id); if (!u || u.charge) return false; u.talT = 0; return true; },
    depenseCourroux(n) { if (courroux < n) return false; courroux -= n; return true; },
    auContact: (a, b) => { a = par(a); b = par(b); return !!a && !!b && auContact(a, b); }, contacts: id => { const u = par(id); return u ? autour(u).map(o => o.id) : []; }, distance: (a, b) => dist(par(a), par(b)), dansRayon: (x, y, r, camp) => U.filter(u => !u.mort && (!camp || u.camp === camp) && Math.hypot(u.x - x, u.y - y) <= r + u.r * .5).map(u => u.id), vue: (a, b) => vue(par(a), par(b)),
    sur(e, f) { (oreilles[e] ||= []).push(f); return () => { oreilles[e] = oreilles[e].filter(g => g !== f); }; },
    get temps() { return t; }, get tour() { return Math.floor(t / R.tour) + 1; }, get multiplicateurPhase() { return Math.min(3, Math.floor(t / R.tour) + 1); }, get courroux() { return courroux; }, get enPause() { return pauseDe !== null; }, get pauseDe() { return pauseDe; }, get actif() { return actif; }
  };
}

// transforme une liste de murs [{x1,y1,x2,y2}] (mètres) en fonction mur(x, y) utilisable par pont.carte()
function mursDepuisSegments(S, epaisseur = .3) { const e = Math.max(epaisseur, .3) / 2; return (x, y) => S.some(s => { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = dx * dx + dy * dy, k = L ? Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / L)) : 0; return Math.hypot(s.x1 + dx * k - x, s.y1 + dy * k - y) <= e; }); }

return { creer, REGLAGES, mursDepuisSegments, version: "1.0", cadenceMoyenne };
});
