/* ---------- v1.618 — Le combat en temps réel ----------
   Le pont entre la table et moteur-temps-reel.js (copié tel quel, sauf ce qui y porte « AAO » : pont.traverse, la Rapidité, la marche au plus près). Le moteur dit QUAND et QUI ; la table garde
   ses dés, sa DEF, ses états, ses talents et son journal. Le moteur compte en mètres et en secondes : la conversion est ici, et ici
   seulement. v1.646 : plus de PA ni de PM, donc plus de tour par tour ; chaque talent a son compteur, tenu par le moteur. */
'use strict';
const TR_CLE_BONUS='aao-temps-reel-bonus';
let trBonus=true;try{trBonus=localStorage.getItem(TR_CLE_BONUS)!=='0'}catch(e){}
/* « trM » : le moteur du combat en cours. « trQui » : le combattant pour qui la table joue un geste, déjà payé. « trDedans » : le moteur
   ou un de ses gestes tourne, l'affichage attend. « trAttend » : un talent payé qui attend un choix sur la carte. */
let trM=null,trDim=null,trCarteId=null,trMurs=null,trCarteCle='',trQui=null,trDedans=false,trSale=false,trAttend=null,trPaye=false,trPlein=false,trBattement=false,trBas=false,trGestes='',trQuitte=null;
const trIds=new Set(),trPos=new Map(),trPas=new Map(),trEtats=new Map(),trOrdres=new Map(),trChoix=new Map(),trElan=new Map(),trFiches=new Map(),trVues=new Map(),trInfos=new Map(),trVises=new Map(),trBalises=new Map(),trPayes=new Map();
const enTempsReel=()=>!!trM&&enCombat();
const trActeur=id=>actors.find(a=>a&&a.id===id)||null;
const trX=x=>x/100*trDim.l,trY=y=>y/100*trDim.h,trPx=x=>x/trDim.l*100,trPy=y=>y/trDim.h*100;
// Passifs à chaque attaque, critique ou blessure : les coups sont deux à trois fois plus nombreux, l'effet reste d'une fois par tour (6 s).
const trFois=(a,nom)=>!enTempsReel()||!a||!trM.lire(a.id)||trM.uneFoisParTour(a.id,nom);

/* ---------- Le geste d'un combattant ----------
   La table n'agit que par le combattant sélectionné : le temps du geste, c'est lui, puis chacun retrouve sa sélection. Les suites
   différées du geste (vol d'une flèche, second temps d'un talent) le retrouvent aussi. */
function trDans(fn){const av=trDedans;trDedans=true;try{return fn()}finally{trDedans=av}}
function trAvec(a,fn){const i=actors.indexOf(a);if(i<0)return;const st=window.setTimeout,sel=actors[selected]?actors[selected].id:null,marques=marked,qui=trQui,vrai=vraiChoisi;
 vraiChoisi=vrai||sel;selected=i;marked=new Set([a.id]);trQui=a;
 window.setTimeout=(f,d,...x)=>st(typeof f==='function'?()=>trAvec(a,()=>f(...x)):f,d);
 try{return trDans(fn)}
 finally{window.setTimeout=st;trQui=qui;vraiChoisi=vrai;const k=sel===null?-1:actors.findIndex(o=>o&&o.id===sel);selected=k<0?null:k;marked=marques;trSale=true}}

/* Qui un combattant vise : le camp d'en face, debout, pas invisible, un adversaire seulement s'il est révélé ; et, parmi eux, selon la
   « menace » de sa fiche (un aventurier n'en a pas : le plus proche). Un talent resté sans effet est boudé un temps (triaBoude). */
const triaBoude=new Map();
const triaSurTable=()=>typeof PAGES==='undefined'||!PAGES.some(x=>x!=='table'&&document.body.classList.contains('page-'+x));
// Une fenêtre ouverte devant la table la met en pause ; un panneau simplement posé à côté, non.
function triaFenetre(){try{return !!document.querySelector('dialog:modal')}catch(e){return !!document.querySelector('dialog[open]')}}
const triaDebout=a=>a&&!a.orbeStatique&&!a.horsCarte&&alive(a)&&!hasState(a,'Sommeil');
function triaProies(a){return actors.filter(o=>triaDebout(o)&&o!==a&&hostiles(o,a)&&(a.hero?!o.hero&&o.vu:campDe(o)==='troupe')&&!hasState(o,'Invisible'))}

function triaCible(a){const size=mapSize(),d=o=>Math.hypot((o.x-a.x)/100*size.width,(o.y-a.y)/100*size.height),l=triaProies(a);if(!l.length)return null;
 const niveau=o=>Math.max(1,Math.trunc(Number(o.level))||1),max=o=>Number(o.max)||0,hp=o=>Number(o.hp)||0;
 const cmp={pvLow:(x,y)=>hp(x)-hp(y),pvHigh:(x,y)=>hp(y)-hp(x),defLow:(x,y)=>defOf(x)-defOf(y),
  fort:(x,y)=>niveau(y)-niveau(x)||max(y)-max(x),faible:(x,y)=>niveau(x)-niveau(y)||max(x)-max(y)}[a.menace]||(()=>0);
 return actors.indexOf(l.slice().sort((x,y)=>cmp(x,y)||d(x)-d(y))[0])}

/* ---------- Le pont ---------- */
// L'attaque en main. Un combattant mené par le moteur prend celle que sa priorité préfère ; tenu au contact, il frappe au contact s'il le peut.
const trSorte=at=>(at.range||'contact')==='distance'?'distance':'contact';
const trPeutArme=(a,at)=>!(typeof refusTempsAttaque==='function'&&refusTempsAttaque(a,at));
function trArme(a){const l=attackChoices(a,items());if(!l.length||estMannequin(a))return null;if(a.hero)return activeAttack(a);
 const veut=trTouche(a.id)?'contact':prioriteDe(a)==='contact'||!l.some(at=>trSorte(at)==='distance')?'contact':'distance';
 let k=l.findIndex(at=>trSorte(at)===veut&&trPeutArme(a,at));if(k<0)k=l.findIndex(at=>trPeutArme(a,at));if(k<0)return null;a.activeAttack=k;return l[k]}
// Les contacts tenus à part, par les événements du moteur : sa fiche ne peut pas les lui demander.
const trContacts=new Set(),trTouche=id=>[...trContacts].some(k=>k.split('|').includes(id));
function trRef(a){const at=trArme(a),adverse=!duCoteTroupe(a),marche=trBalises.has(a.id);
 const tenu=adverse&&a.manuel===true&&!marche&&!trOrdres.has(a.id),fige=tenu||gelImmobile(a)||estMannequin(a)||(typeof tenuParPiege==='function'&&!!tenuParPiege(a));
 return {camp:adverse?'adversaire':'heros',pv:0,def:defOf(a),mouvement:fige?0:distanceMouvement(a,items()),
  // Un peu moins que le socle : sur la grille de 0,25 m du moteur, il passe ainsi une porte à sa taille. L'écart entre deux socles (réglage « jeu ») le rend.
  rayon:tokenOf(a)/tokenPx()/2-.11,type:a.hero?'':a.type==='alpha'?'élite':a.type||'standard',
  rapidite:rapiditeDe(a),
  // La vitesse de l'arme est celle de sa fiche (cadenceArme, combat.js) ; un adversaire frappe au rythme de son attaque : contact, distance, ou lourde au contact (un dé Lourd).
  arme:at&&!tenu&&{cadence:adverse?0:at.cadence,distance:!marche&&trSorte(at)==='distance',lourde:Number(at.dice&&at.dice.red)>0},
  nuee:porteEffet(talentsCodes(a),'nuee'),glissant:porteEffet(talentsCodes(a),'glissant'),
  mode:trMode(a)}}
/* v1.652 — Auto ou Manuel, au choix de chacun (« manuel », gardé sur lui). v1.658 : en Auto, un aventurier suit le meneur, à distance, et se bat
   près de lui (cibleAuto, moteur-temps-reel.js) ; sans meneur, il va à l'adversaire en vue, comme un PNJ allié. Un adversaire suit sa Menace : son Manuel le tient sur place (« tenu », plus haut). */
function trMode(a){const adverse=!duCoteTroupe(a);return adverse&&!a.hero?undefined:a.manuel===true?'manuel':a.hero&&!adverse?'auto':'poursuite'}
// Le meneur : l'aventurier en Manuel qu'on tient, sinon le dernier qu'on a tenu, sinon le premier.
let trMene=null;
function trMeneur(){const bon=a=>!!a&&a.hero===true&&a.manuel===true&&alive(a)&&!a.horsCarte&&duCoteTroupe(a),a=[actors[selected],trActeur(trMene)].find(bon)||actors.find(bon);trMene=a?a.id:null;return trMene}
function trFiche(id){if(trEstBalise(id))return {camp:'heros',pv:1,def:0,mouvement:0,rayon:-.45,arme:null,mode:'manuel'};
 const a=trActeur(id);if(!a)return null;let f=trFiches.get(id);const t=performance.now();if(!f||t-f.t>250){f={t,v:trRef(a)};trFiches.set(id,f)}
 f.v.pv=alive(a)?a.hp:0;return f.v}
/* La carte du moteur : murs, terrain impraticable, pièges connus et combattants neutres, sur une grille de 0,25 m. */
function trNeutres(){return actors.filter(a=>a&&!a.orbeStatique&&!a.horsCarte&&!a.hidden&&alive(a)&&campDe(a)==='neutre'&&!trApte(a))}
function trPieges(){const m=currentMap();return (m&&m.pieges||[]).filter(p=>piegeArme(p)&&piegeConnu(p)&&p.contact!==false)}
function trCarte(){const l=trDim.l,h=trDim.h,NX=Math.ceil(l*4),NY=Math.ceil(h*4),c=document.createElement('canvas');c.width=NX;c.height=NY;const g=c.getContext('2d',{willReadFrequently:true}),m=currentMap();
 g.lineWidth=.35;const trace=l=>{g.beginPath();l.forEach(r=>{r.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](trX(x)*4,trY(y)*4));g.closePath()});g.fill('evenodd');g.stroke()};
 walls().forEach(s=>trace(s.contours||[s]));if(m)impraticableDe(m).forEach(p=>trace(p.anneaux));trPieges().forEach(p=>trace([polyPiege(p)]));
 trNeutres().forEach(a=>{g.beginPath();g.arc(trX(a.x)*4,trY(a.y)*4,tokenOf(a)/tokenPx()*2,0,7);g.fill()});
 const d=g.getImageData(0,0,NX,NY).data,plein=new Uint8Array(NX*NY).map((_,k)=>d[k*4+3]>100?1:0),k=(x,y)=>x<0||y<0||x>=NX||y>=NY?-1:Math.floor(y)*NX+Math.floor(x);
 // v1.660 : un mur plus fin qu'une case, à cheval sur deux, n'en remplissait aucune, et on le traversait. À chaque rangée qu'il croise, une case est à lui.
 walls().forEach(s=>(s.contours||[s]).forEach(r=>r.forEach((p,i)=>{const q=r[(i+1)%r.length],a=[trX(p[0])*4,trY(p[1])*4],b=[trX(q[0])*4,trY(q[1])*4],v=Math.abs(b[1]-a[1])>=Math.abs(b[0]-a[0])?1:0;
  if(a[v]===b[v])return;const [o,f]=a[v]<b[v]?[a,b]:[b,a];
  for(let n=Math.ceil(o[v]-.5);n+.5<f[v];n++){const w=o[1-v]+(n+.5-o[v])/(f[v]-o[v])*(f[1-v]-o[1-v]),c=e=>v?k(w+e,n+.5):k(n+.5,w+e);if(!plein[c(-.5)]&&!plein[c(.5)])plein[c(0)]=1}})));
 return {largeur:l,hauteur:h,mur:(x,y)=>plein[k(x*4,y*4)]>0,barre:(a,b)=>wallsBetween({x:trPx(a.x),y:trPy(a.y)},{x:trPx(b.x),y:trPy(b.y)},trMurs)}}
const trCleCarte=()=>JSON.stringify([trNeutres().map(a=>[a.x,a.y]),trPieges().map(p=>p.id),(currentMap()||{}).impraticable?.length]);
function trVue(a,b){const A=trActeur(a.id),B=trActeur(b.id);if(!A||!B)return !wallsBetween({x:trPx(a.x),y:trPy(a.y)},{x:trPx(b.x),y:trPy(b.y)},walls());
 const k=a.id+'|'+b.id,t=performance.now(),v=trVues.get(k);if(v&&t-v.t<200)return v.v;const j=actors.indexOf(B);
 const r=reachTo(A,B,j,'contact').ok||(!blinded(A)&&reachTo(A,B,j,'distance').ok);trVues.set(k,{t,v:r});return r}
const TR_CONTACT=['boutoir','attaqueempoisonnee','lameempoisonnee','agrippe','clemolette','poigne','morsure','griffes','larcin','gageur','charge'],TR_DISTANCE=['pistoletrivet','traitarcanique','forcertrame','lancerdagues','orbes','deluge','attisement','provocation'],
 TR_ZONE={hurlement:5,souffledrakeide:4,trembleterre:0,bouffeevapeur:1};
const trPorteeDe=(a,c)=>TR_CONTACT.includes(c.cle)?'contact':TR_DISTANCE.includes(c.cle)?'distance':c.cle in TR_ZONE?'zone':c.attaque?trSorte(activeAttack(a)):'soi';
/* v1.657 — En Auto, un aventurier joue ses talents comme un adversaire les siens : tout ce qui se joue à la main et qui est prêt (« trAutos » : le dernier
   choisi pour lui). « trUtile » dit qui un talent vise à cet instant, ou rien s'il ne servirait pas ; « c » : l'adversaire du moment, en vue.
   v1.658 — « trRang » dit lequel d'abord : soigner ; protéger ; rejoindre l'adversaire ; se renforcer ou l'affaiblir ; puis frapper, le plus de dégâts en
   tête — ceux qui comptent, par adversaire touché. Une zone attend deux adversaires s'il y en a plusieurs ; un talent compté (par combat, par repos), un
   adversaire d'élite ou plus, ou trois en face. */
const trAutos=new Map(),trAutonome=a=>enTempsReel()&&!!a&&trIds.has(a.id)&&a.manuel!==true;
const TR_INUTILES=['eclatvivant','deguisement','mimetisme','remodelage','grimoirearcanique'],TR_SAUTS=['bondferoce','ascension','voldraconique','passagetellurique'],TR_RIPOSTES=['vengeance','repli'],TR_REJOINT=['revanche','traction','bondissement'],TR_SOINS=['secondsouffle','devoreur','stimulant','mainsecourable'];
const trProies=a=>triaProies(a).filter(o=>trIds.has(o.id)&&trM.vue(a.id,o.id)),trEnZone=(a,l,cle)=>l.filter(o=>trM.auContact(a.id,o.id)||trM.distance(a.id,o.id)<=TR_ZONE[cle]+.5).length;
function trRang(a,b,c){const cle=b.code.cle;if(TR_SOINS.includes(cle))return 5000;if(cle==='gardien'||cle==='provocation')return 4000;if(cle==='charge'||TR_SAUTS.includes(cle))return 3000;
 const s=b.des&&degatsPoignee(b.des,b.bonus);if(!s)return 2000;
 return Math.min(s.moyenne,c?c.hp:1e9)*Math.max(1,cle in TR_ZONE?trEnZone(a,trProies(a),cle):b.cibles().length)}
function trAdverse(a,cible){const tireur=!!trFiche(a.id).arme?.distance,l=trProies(a).sort((x,y)=>trM.distance(a.id,x.id)-trM.distance(a.id,y.id));
 return l.find(o=>o.id===cible&&(tireur||trM.auContact(a.id,o.id)))||l[0]||null}
function trUtile(a,b,c){const cle=b.code.cle,type=b.talent.type,tireur=!!trFiche(a.id).arme?.distance,blesse=(o,p)=>o.hp<=o.max*p;
 if(TR_INUTILES.includes(cle)||type!=='mait'&&!TYPES_LIMITES.includes(type))return null;
 if(type==='reac')return TR_RIPOSTES.includes(cle)||!tireur&&TR_REJOINT.includes(cle)?c||a:null;
 if(cle==='secondsouffle'||cle==='devoreur')return blesse(a,.6)?a:null;
 if(cle==='stimulant')return actors.find(o=>o!==a&&alive(o)&&duCoteTroupe(o)&&memeCamp(o,a)&&blesse(o,.7)&&allieAuContact(a,o))||null;
 if(cle==='mainsecourable'){const o=actors[cibleMainSecourable(a)];return blesse(o,.5)?o:null}
 if(cle==='provocation')return trProies(a).find(o=>!trM.auContact(a.id,o.id))||null;
 if(!c)return null;const face=trProies(a),fort=!c.hero&&['alpha','solitaire','boss'].includes(c.type);
 if(a.hero&&limiteTalent(b.talent)&&!fort&&face.length<3)return null;
 if(a.hero&&cle in TR_ZONE&&!fort&&face.length>1&&trEnZone(a,face,cle)<2)return null;
 const d=trM.distance(a.id,c.id),touche=trM.auContact(a.id,c.id),portee=trPorteeDe(a,b.code);
 if(cle==='charge'||TR_SAUTS.includes(cle))return !tireur&&!touche&&d<=distanceMouvement(a,items())?c:null;
 if(cle==='muraille'||cle==='bouffeevapeur'||portee==='contact')return touche?c:null;
 if(cle==='malefice')return a.hp>12&&!maleficeSur(a,c)?c:null;
 if(cle==='diagnostic')return analyseComplete(c)?null:c;
 return portee==='distance'||cle==='traitfielon'||cle==='orbestatique'||d<=(TR_ZONE[cle]||7)+.5?c:null}
// Où il clique : au contact de sa cible pour un saut, à côté de lui pour une invocation, en travers d'elle pour un mur, sur elle sinon.
function trPoints(a,c,cle){if(!c)return [];if(cle==='invocation'||TR_SAUTS.includes(cle)){const q=placeAuContact(a,cle==='invocation'?a:c);return q?[q]:[]}
 if(cle!=='murelem')return [{x:c.x,y:c.y,qui:c}];
 const dx=trX(c.x)-trX(a.x),dy=trY(c.y)-trY(a.y),m=Math.min(4,a.hero?valeurCompetence(a,skillNames.indexOf('Mysticisme')):4)/2/(Math.hypot(dx,dy)||1);
 return [1,-1].map(s=>({x:trPx(trX(c.x)-dy*m*s),y:trPy(trY(c.y)+dx*m*s)}))}
const trBt=boutonsTalents;
function trBoutons(a){const av=trPlein,sel=selected;trPlein=true;selected=actors.indexOf(a);try{return trBt(a)}finally{trPlein=av;selected=sel}}
function trTalent(id,k){const cle=id+'|'+k,t=performance.now(),v=trInfos.get(cle);if(v&&t-v.t<1000)return v.v;
 const a=trActeur(id),b=a&&trBoutons(a).find(x=>x.talent.id===k);let r={type:'libre',portee:'soi'};
 if(b){const c=b.code,ch=c.cle==='charge',portee=trPorteeDe(a,c);
  r={type:{act:'action',mvt:'mouvement',abon:'bonus',reac:'reaction'}[b.talent.type]||'libre',portee,rayon:TR_ZONE[c.cle]||0,
   vise:TALENTS_ALLIE.includes(c.cle)?'allie':'adversaire',fonce:ch,distance:ch?distanceMouvement(a,items()):0,parCombat:limiteTalent(b.talent)==='combat',recharge:b.recharge};
  if(/\bt-abon\b/.test(b.classe))r.type='bonus'}
 trInfos.set(cle,{t,v:r});return r}
const trPont={fiche:trFiche,carte:trCarte,vue:trVue,talent:trTalent,meneur:trMeneur,
 attaque(id,cible,{genre,bonus}){const a=trActeur(id),b=trActeur(cible);if(!a||!b)return;
  if(genre==='opportunite'){spriteJoue(a,BOND,b);trDans(()=>{if(trM.auContact(id,cible))trOT(b,[a],'tir');else{trQuitte=[a,b];try{trDO(b,[a])}finally{trQuitte=null}}});return}
  trAvec(a,()=>{const j=actors.indexOf(b),at=trArme(a);if(!at)return;
   attack({vises:completeCibles(a,[j],trSorte(at)),horsCadence:true,tourbillon:true,libre:true,sansBonus:!bonus});trRepond()})},
 joueTalent(id,k,{cible}){const a=trActeur(id);if(!a)return;const b=trBoutons(a).find(x=>x.talent.id===k),auto=trAutos.get(id)===k,vus=[a.target,a.targets];trAutos.delete(id);trInfos.delete(id+'|'+k);
  // Un talent choisi par l'Auto qui n'a pas pu partir n'est pas retenté tout de suite.
  const rend=()=>{trPayes.delete(id+'|'+k);trM.relance(id,k,0);if(auto)triaBoude.set(id+'|'+k,Date.now()+5000)};trPayes.set(id+'|'+k,trM.temps);
  if(!b||!b.peut){rend();if(b&&!auto)floatNumber(a,b.titre,'nul');return}
  const j=actors.findIndex(o=>o&&o.id===cible);if(j>=0&&hostiles(actors[j],a))poseCibles(a,[j]);
  /* Charge : son élan compte les mètres courus. Le moteur l'a déjà menée au contact ; la table refait la course depuis le départ. */
  const de=trElan.get(id);trElan.delete(id);if(b.code.cle==='charge'&&de&&talentsCodes(a).some(t=>['chargeelan','chargerepoussedist'].includes(t.code.cle))){a.x=de.x;a.y=de.y}
  if(j>=0&&hostiles(actors[j],a))spriteJoue(a,BOND,actors[j]);
  // Un allié à soigner est désigné le temps du geste.
  else if(auto&&j>=0&&actors[j]!==a){a.target=j;a.targets=[j]}
  trPaye=false;viseAuto=auto?trPoints(a,actors[j],b.code.cle):null;if(!auto&&j>=0&&TALENTS_ALLIE.includes(b.code.cle))allieVise=cible;
  try{trAvec(a,()=>{b.agir();if(auto&&b.code.cle==='bouffeevapeur')[...document.querySelectorAll('.choix-intervention')].pop()?.querySelector('button').click();trRepond()})}
  finally{viseAuto=allieVise=null;if(auto&&j>=0&&!hostiles(actors[j],a))[a.target,a.targets]=vus}
  if(!auto&&(gesteAttend()||fermeFormesMur||choixCourse)){selected=actors.indexOf(a);markOnly(selected);trAttend={id,rend,paye:trPaye}}
  else if(!trPaye)rend();
  trChoix.delete(id);
  // Muraille tient Immobilisé jusqu'à la fin du tour : ici, 6 s.
  if(a.murailleImmo!==undefined){delete a.murailleImmo;trM.etat(id,'immobilise',6);trEtats.get(id)?.add('Immobilisé')}},
 // Début et fin de tour, toutes les 6 s : la même suite d'effets que « Tour suivant ».
 battement(){trDans(()=>{trBattement=true;try{tourSuivant()}finally{trBattement=false}})},
 position(id,x,y){const a=trActeur(id);if(!a||trEnMain(a))return;const d={x:a.x,y:a.y};a.x=trPx(x);a.y=trPy(y);trElanVu.set(id,{x:a.x-d.x,y:a.y-d.y});trPos.set(id,{x:a.x,y:a.y});trBouge.add(id)},
 // Nuée passe sur tout le monde ; on passe sur un adversaire Glissant (soclesOccupes).
 traverse(id,autre){const a=trFiche(id),b=trFiche(autre);return !!a&&!!b&&(!!a.nuee||!!b.glissant&&a.camp!==b.camp)},
 peutOpportunite:(id,cible)=>!trEstBalise(cible)&&!trEstBalise(id)&&!estMannequin(trActeur(id))&&peutFrapperOpportunite(trActeur(id)),
 finEtat(id,nom){const a=trActeur(id),s=trEtats.get(id);if(a&&s)trDans(()=>TR_ETATS.forEach(([e,n])=>{if(n===nom&&s.delete(e)&&hasState(a,e))setState(a,e,false)}))},
 /* Le Focus de la fiche. Une cible qu'il n'atteint pas (sa place est prise) cède à la suivante. */
 choisitCible(id,ids){const bal=trBalises.get(id);if(bal)return bal;const o=trOrdres.get(id);if(o&&ids.includes(o))return o;trOrdres.delete(id);
  const a=trActeur(id),k=a?triaCible(a):null,c=k===null?null:actors[k].id,v=trVises.get(id),n=v&&v.c===c&&!trM.auContact(id,c)?v.n+1:0;trVises.set(id,{c,n});
  const autres=ids.filter(x=>x!==c&&!trEstBalise(x)).sort((x,y)=>trM.distance(id,x)-trM.distance(id,y));
  return (c===null||!ids.includes(c)||n>2&&!trFiche(id).arme?.distance)&&autres.length?autres[0]:c},
/* Pour qui n'est pas mené à la main : le premier de ses talents (trRang) parmi ceux qui servent maintenant, et qui il vise. Celui que le MJ force passe devant. */
 choisitTalent(id,cible){const a=trActeur(id);if(!a)return null;if(trChoix.has(id))return {talent:trChoix.get(id),cible};if(!trAutonome(a)||trBalises.has(id)||estMannequin(a))return null;
  const t=Date.now(),c=trAdverse(a,cible),l=trBoutons(a).filter(b=>b.peut&&!(trM.reste(id,b.talent.id)>0)&&!((triaBoude.get(id+'|'+b.talent.id)||0)>t)).map(b=>[b.talent.id,trUtile(a,b,c),b]).filter(x=>x[1]);
  if(!l.length)return null;const [talent,o]=l.map(x=>[...x,trRang(a,x[2],c)]).sort((x,y)=>y[3]-x[3])[0];trAutos.set(id,talent);trElan.set(id,{x:a.x,y:a.y});return {talent,cible:o.id}}};
/* Intervention, Pas de Côté, Bouclier de Feu : le combat n'attend pas de réponse. Le porteur en Auto réagit si sa
   réaction est rechargée ; en Manuel, il laisse passer. */
function trRepond(){const iv=interventionAttente;if(!iv||typeof iv.fini!=='function'||!trM)return;const l=trM.lire(iv.g),a=trActeur(iv.g),t=a&&talentDe(a,iv.cle||'intervention');
 iv.fini(!!l&&l.mode!=='manuel'&&(!t||trM.reactionPrete(iv.g,t.id)))}
// Les réactions qui ouvrent une fenêtre « Activer / Laisser » (Acharnement, Chanceux, Peau de Cristal…) : en Auto, il active.
function trActive(){document.querySelectorAll('.choix-intervention').forEach(d=>{const l=[...d.querySelectorAll('button')],nom=d.querySelector('.choix-debut-qui')?.textContent;
 if(l.length===2&&l[1].textContent==='Laisser'&&actors.some(a=>trAutonome(a)&&nomNum(a)===nom))l[0].click()})}

/* ---------- Les états qui bloquent, confiés au moteur ---------- */
const TR_ETATS=[['Au sol','auSol'],['Sommeil','endormi'],['Surpris','etourdi',6],['Immobilisé','immobilise'],['Entravé','immobilise',1e6],['Invisible','invisible'],['Gardé','garde']];
function trSuitEtats(a){let s=trEtats.get(a.id);if(!s)trEtats.set(a.id,s=new Set());if(!alive(a)){s.clear();return}
 TR_ETATS.forEach(([e,n,duree])=>{const a1=hasState(a,e);
  if(a1&&!s.has(e)){if(trM.etat(a.id,n,(a.etatsPassifs||[]).includes?.(e)||(n==='immobilise'&&enracinePassif(a))?1e6:duree))s.add(e);else{setState(a,e,false);floatNumber(a,'Résiste','nul')}}
  else if(!a1&&s.delete(e)&&!TR_ETATS.some(([f,m])=>m===n&&s.has(f)))trM.leveEtat(a.id,n)})}

/* ---------- Mise en place, entrées et sorties ---------- */
const trEstBalise=id=>String(id).startsWith('tr-balise|');
// v1.670 : neutre, un Mannequin est l'adversaire d'un combat ouvert à la main ; dès qu'un vrai adversaire s'y montre, il n'est plus qu'un décor.
const trApte=a=>!!a&&!!a.id&&!a.horsCarte&&!a.orbeStatique&&(campDe(a)==='troupe'||(campDe(a)==='adverse'||estMannequin(a)&&!combatEngage&&!adversairesDebout())&&a.vu&&!a.hidden);
// Un combat sans personne à combattre : le moteur attend, et la troupe se déplace comme hors combat.
const trPersonne=()=>!trM&&!actors.some(a=>trApte(a)&&alive(a)&&!duCoteTroupe(a));
// « trElanVu » : le dernier pas de 1/60 s de chacun, pour le montrer entre deux pas.
const trBouge=new Set(),trElanVu=new Map(),trEnMain=a=>!!window.socleEnMain&&(a.id===window.socleEnMain||marked.size>1&&isMarked(a));
function trEntre(a){trFiches.delete(a.id);trPos.set(a.id,{x:a.x,y:a.y});const p=trM.entre(a.id,trX(a.x),trY(a.y));trIds.add(a.id);trPont.position(a.id,p.x,p.y);trPas.set(a.id,{x:a.x,y:a.y});
 trSuitEtats(a)}
function trSort(id){trM.sort(id);trIds.delete(id);[trPos,trPas,trEtats,trFiches].forEach(m=>m.delete(id));[...trContacts].forEach(k=>{if(k.split('|').includes(id))trContacts.delete(k)});trOteBalise(id)}
function trOteBalise(id){const b=trBalises.get(id);if(b){trM.sort(b);trBalises.delete(id)}}
// Avant la v1.635, le combat multipliait les PV des adversaires (« pvTR ») : une partie gardée de ce temps retrouve les siens.
function trRendPV(){let n=0;actors.forEach(a=>{if(a&&a.pvTR){a.max=Math.max(1,Math.round(a.max/a.pvTR));a.hp=Math.min(a.max,Math.ceil(a.hp/a.pvTR));delete a.pvTR;n++}});if(n){render();scheduleSave()}}
function trArrete(){trM=null;trQui=trAttend=null;if(placementEnCours&&!gesteAttend())renonceGeste();trDedans=false;[trIds,trPayes,trPos,trPas,trEtats,trOrdres,trChoix,trElan,trFiches,trVues,trInfos,trVises,trBalises,trContacts,trBouge,trElanVu].forEach(m=>m.clear());
 document.querySelectorAll('.tr-charge,.tr-zone').forEach(e=>e.remove());trMontre()}
function trMesure(){const size=mapSize(),u=tokenPx();trDim={l:size.width/u,h:size.height/u};trCarteId=currentMapId;trMurs=walls();trCarteCle=trCleCarte()}
function trDemarre(){trExplo=null;trParcouru.clear();trMesure();
 triaBoude.clear();trM=MoteurTR.creer(trPont,{jeu:.28,contactEntree:.62,contactSortie:.92,bonusSurAttaqueContinue:trBonus});
 const m=trM;m.sur('contact',({a,b})=>{trContacts.add(a+'|'+b);trContact(a,b)});m.sur('finContact',({a,b})=>trContacts.delete(a+'|'+b));m.sur('mort',({id})=>[...trContacts].forEach(k=>{if(k.split('|').includes(id))trContacts.delete(k)}));
 m.sur('pause',trMontre);m.sur('reprise',trMontre);
 actors.filter(a=>trApte(a)&&alive(a)).forEach(trEntre);m.demarre();
 trPrevus.forEach((c,id)=>{const a=trActeur(id);if(c.q){if(trIds.has(id))trVa(a,trEcarte(c.q,c.k));return}const b=trActeur(c);if(trIds.has(id)&&trIds.has(c)&&hostiles(a,b)&&ciblesDe(a).includes(actors.indexOf(b)))trVise(a,b)});trPrevus.clear();
 trSale=true;trMontre()}
// Toutes les 300 ms : le moteur suit le combat, la carte et les combattants de la table.
function trVeille(){const page=!loading&&mapSize().width>0;
 if(trM&&(!enCombat()||!trM.actif||page&&trCarteId!==currentMapId))trArrete();
 if(!trM&&!loading)trRendPV();
 if(!enCombat()){if(!trM)actors.forEach(a=>{if(a&&!a.hero&&a.manuel)delete a.manuel});document.body.classList.remove('temps-reel');if(!$('tr-bandeau').hidden)trMontre();return}
 document.body.classList.add('temps-reel');if(!page)return;
 if(!trM){const l=actors.filter(a=>trApte(a)&&alive(a));if(!tokensLocked&&l.some(duCoteTroupe)&&l.some(a=>!duCoteTroupe(a)))trDemarre();else trMontre();return}
 trActive();const cle=trCleCarte();if(walls()!==trMurs||cle!==trCarteCle){trMurs=walls();trCarteCle=cle;trVues.clear();trM.rafraichirCarte()}
 actors.forEach(a=>{if(trApte(a)&&!trIds.has(a.id)&&alive(a))trEntre(a)});[...trIds].forEach(id=>{if(!trApte(trActeur(id)))trSort(id)});
 trIds.forEach(id=>{const a=trActeur(id),m=a&&trMode(a);if(m&&trM.lire(id)?.mode!==m){trFiches.delete(id);trM.ordre({type:'mode',id,mode:m})}});
}

/* ---------- Les pas : ce que la table règle d'ordinaire quand on lâche un socle ---------- */
function trPasse(id,M){const a=trActeur(id),d=trPas.get(id);if(!a||!d)return;const m=metres(d,a,mapSize(),tokenPx()),bouge=M.lire(id)?.enMouvement;if(!bouge)glissade(a);if(m<.05||bouge&&m<1)return;
 trPas.set(id,{x:a.x,y:a.y});compteDistance(a,d);reveleEnBougeant(a);bruitDePas(a,[d,{x:a.x,y:a.y}]);passeMurs(a,[d,{x:a.x,y:a.y}]);
 const h=alive(a)&&piegeAuPassage(a,d);if(h&&!h.bloque){a.x=h.x;a.y=h.y;M.ordre({type:'stop',id});declenchePiege(h.p,a,h.contact)}
 if(!bouge&&alive(a)){if(typeof quetesAuContact==='function')quetesAuContact(a);if(M.uneFoisParTour(id,'arrivee'))afterMove(a)}
 if(!bouge)trSale=true}
// Arriver au contact : Dévorant, Épines et Coupure, chacun une fois par tour.
function trContact(h,b){[[h,b],[b,h]].forEach(([i,j])=>{const a=trActeur(i),o=trActeur(j);if(!a||!o||!alive(a)||!alive(o)||!trM.lire(i)?.enMouvement)return;
 if(trM.uneFoisParTour(i,'contact|'+j))contactsNouveaux(a,[o]);
 if(talentDe(a,'lamevent')&&a.coupureTour!==round){a.contactsDepart={tour:round,ids:contactsDe(a).filter(x=>x!==o).map(x=>x.id)};a.lameventPret=round;trAvec(a,()=>afterMove(a))}})}
// Un socle que la table a déplacé (bond, poussée, main du MJ) rejoint la place libre la plus proche ; son chargement est coupé.
function trRecale(){trIds.forEach(id=>{const a=trActeur(id),p=trPos.get(id);if(!a||!p||trEnMain(a)||Math.abs(a.x-p.x)+Math.abs(a.y-p.y)<1e-6)return;trM.interrompt(id);trM.saute(id,trX(a.x),trY(a.y));trPas.set(id,{x:a.x,y:a.y})})}

/* ---------- La boucle ---------- */
const trRetenu=()=>loading||!triaSurTable()||triaFenetre()||gesteAttend()||!!fermeFormesMur||!!choixCourse;
let trAvant=0,trReste=0,trT300=0,trT100=0,trRendu=0,trGeste=0;
// Des pas entiers de 1/60 s : sur un reste infime, le moteur croirait à l'arrêt celui qui marche.
function trPasEntiers(dt){trReste=Math.min(.25,trReste+dt);const n=Math.round(trReste*60);trReste-=n/60;return n}
function trImage(ts){requestAnimationFrame(trImage);const dt=(ts-trAvant)/1000;trAvant=ts;if(trExplo)tente(()=>trExploPas(dt),'marche');
 trTemps(ts,dt);
 // Même sans moteur, sinon le coup qui met la troupe à terre l'éteint avant d'être dessiné.
 if(trSale&&!trBas&&!champsOuverts&&ts-trRendu>250){trSale=false;render();trRendu=performance.now();trHabille();if(trBouge.size&&(trM||trExplo))figeCadre(()=>trPose(trM||trExplo))}
 if(trButs.size)trSuitButs(trM||trExplo)}
let trCombatVu=null;
function trTemps(ts,dt){
 // Le combat fini, plus un coup : le suivant le relancerait.
 if(trM&&!enCombat())trVeille();
 // Un combat neuf part sans attendre la veille suivante.
 if(!trM&&enCombat()&&trCombatVu!==numeroCombat){trCombatVu=numeroCombat;trT300=-1e9}
 if(ts-trT300>300){trT300=ts;tente(trVeille,'temps réel, veille');tente(ramasseButins,'ramasseButins');tente(porteRejointe,'porteRejointe')}if(!trM)return;
 if(trAttend&&!gesteAttend()&&!fermeFormesMur&&!choixCourse){const x=trAttend;trAttend=null;if(!x.paye)x.rend()}
 if(!trRetenu()&&trM.actif)tente(()=>trDans(()=>{
  trIds.forEach(id=>{const l=trM.lire(id);if(l&&l.enAttente&&trTalent(id,l.enAttente).fonce){const a=trActeur(id);trElan.set(id,{x:a.x,y:a.y})}});
  const n=trPasEntiers(dt);if(n)trM.avance(n/60);if(interventionAttente)trRepond();
  [...trBouge].forEach(id=>trPasse(id,trM));trRecale();
  trBalises.forEach((b,id)=>{if(trM.auContact(id,b)||!trIds.has(id))trOteBalise(id)})}),'temps réel');
 if(!trM)return;if(trBouge.size)figeCadre(()=>trPose(trM));trRosaces();
 if(ts-trT100>100){trT100=ts;trDans(()=>trIds.forEach(id=>{const a=trActeur(id);if(a)trSuitEtats(a)}));trHabille()}}
let trEls=new Map();
const trEl=id=>{let e=trEls.get(id);if(!e||!e.isConnected){e=document.querySelector('#map-view .token[data-id="'+CSS.escape(id)+'"]');if(e)trEls.set(id,e)}return e};
function trPose(M){const t=performance.now();trBouge.forEach(id=>{const a=trActeur(id),e=a&&trEl(id);const va=M.lire(id)?.enMouvement;
  if(e){const v=va&&trElanVu.get(id),k=trReste*60;if(v)poseFine(e,a,a.x+v.x*k,a.y+v.y*k);else poseFine(e,a);suitLaJauge(e)}if(!va)trBouge.delete(id)});
 updateRing();updateSight();if(t-trGeste>200){trGeste=t;vueEnGeste();visibilitesEnGeste();renderHalos();renderNuit()}}

/* ---------- L'affichage ---------- */
const trPart=(e,k,v)=>{v=v.toFixed(2);if(e._tr!==v){e._tr=v;e.style.setProperty(k,v)}};
function trHabille(){if(!trM)return;const zones=[];
 trIds.forEach(id=>{const a=trActeur(id),l=trM.lire(id),i=actors.indexOf(a);if(!a||!l)return;
  const e=trEl(id);if(e&&alive(a)){let g=e.querySelector('.tr-charge');if(l.chargement&&!g)e.append(g=Object.assign(document.createElement('span'),{className:'tr-charge'}));else if(!l.chargement&&g){g.remove();g=null}if(g)trPart(g,'--p',l.chargement.progres)}
  if(l.chargement&&l.chargement.rayon)zones.push([a,l.chargement.rayon]);
  if(i===selected)document.querySelectorAll('#attack-choices [data-talent]').forEach(b=>b.classList.toggle('tr-attend',l.enAttente===b.dataset.talent||!!l.chargement&&l.chargement.talent===b.dataset.talent||trChoix.get(id)===b.dataset.talent))});
 trRosaces();
 const v=$('map-view'),d=[...v.querySelectorAll('.tr-zone')];zones.forEach(([a,r],k)=>{const z=d[k]||v.appendChild(Object.assign(document.createElement('span'),{className:'tr-zone'}));z.style.cssText='left:'+a.x+'%;top:'+a.y+'%;width:'+2*r*tokenPx()+'px;height:'+2*r*tokenPx()+'px'});d.slice(zones.length).forEach(z=>z.remove());
 const a=actors[selected],l=a&&trM.lire(a.id),m=$('tr-mode');m.disabled=!l||!trChoisit(selected);m.textContent=a&&a.manuel?'Manuel':'Auto';$('tr-courroux').textContent=trM.courroux+' / '+trM.reglages.courroux.max;
 // Un geste rechargé rend son bouton.
 const g=l?Object.keys(l.recharges).filter(k=>k.startsWith('geste:')).join():'';if(g!==trGestes){trGestes=g;trSale=true}}
/* v1.622 — La rosace d'un bouton : celle de l'attaque suit la cadence de l'arme ; celle d'un talent ou d'un geste, son propre compteur. */
// Les secondes entre deux coups, en moyenne : celles de l'arme en main, Rapidité comprise. 0 sans attaque.
function trCadence(a){const f=a?trFiche(a.id):null;return f&&f.arme?MoteurTR.cadenceMoyenne(f):0}
const trPret=(reste,recharge)=>recharge>0?Math.min(1,1-reste/recharge):1;
function trRosaces(){const a=actors[selected],l=a&&trM&&trM.lire(a.id);if(!l)return;document.querySelectorAll('#attack-choices>.choix-attaque').forEach(b=>{const k=b.dataset.talent;if(b.dataset.objet)return;
 const p=k?trPret(l.recharges[k]||0,trTalent(a.id,k).recharge):b.classList.contains('on')&&trFiche(a.id).arme?l.cadenceProgres:1;b.classList.toggle('tr-recharge',p<.995);if(p<.995)trPart(b,'--p',p)})}
// Le mode d'un aventurier est à qui le mène : quand un joueur le tient, le MJ n'y touche pas.
function trChoisit(i){const a=actors[i];return !!a&&controlled(i)&&!(enLigne&&a.hero&&a.joueur&&!aMoi(a))}
{const ta=document.querySelector('.turn-actions'),d=document.createElement('div');d.id='tr-commandes';d.innerHTML='<button type="button" class="full" id="tr-pause">Pause</button><button type="button" class="full" id="tr-mode" disabled>Auto</button><div class="tr-reserve"><span>Courroux</span> <strong id="tr-courroux"></strong></div>';ta.after(d);
 const b=document.createElement('div');b.id='tr-bandeau';b.hidden=true;b.setAttribute('role','status');b.textContent='COMBAT EN PAUSE';document.querySelector('.map-panel').append(b);
 $('tr-pause').onclick=()=>trBasculePause();$('tr-mode').onclick=()=>trChangeMode()}
/* v1.622 — Le rond posé au sol où l'on a cliqué : il s'en va quand le dernier de ceux qu'il appelle y est, renonce ou reçoit un autre ordre. */
const trButs=new Map();
function trPoseBut(l,q){if(!l.length)return;const e=document.createElement('div');e.className='but-marche';e.setAttribute('aria-hidden','true');e.style.left=q.x+'%';e.style.top=q.y+'%';e.style.setProperty('--token',tokenPx()+'px');$('map-view').append(e);
 l.forEach(a=>{trOteBut(a.id);trButs.set(a.id,{e,vu:performance.now()})})}
function trOteBut(id){const d=trButs.get(id);if(!d)return;trButs.delete(id);if(![...trButs.values()].some(o=>o.e===d.e))d.e.remove()}
function trSuitButs(M){const t=performance.now();trButs.forEach((d,id)=>{if(!M&&enCombat()&&trPrevus.get(id)?.q)return;
 const l=M&&M.lire(id);if(!l||!alive(trActeur(id))){if(trPrevus.get(id)?.q)trPrevus.delete(id);return trOteBut(id)}if(l.marche)return;
 // Un adversaire suit sa balise ; tenu sur place (à terre, étourdi, pause), son ordre tient aussi.
 if(l.enMouvement||M.enPause||l.bloqueReste>0||l.etats.auSol||l.etats.immobilise)d.vu=t;
 if(!trBalises.has(id)||t-d.vu>2500){trOteBut(id);trOteBalise(id)}})}
// Toute la troupe au coma : plus rien ne bouge, et le bandeau le dit, jusqu'à la fin du combat ou un soin.
function trMontre(){const p=!!trM&&trM.enPause,ko=!trM&&troupeATerre();$('tr-bandeau').hidden=!p&&!ko;$('tr-bandeau').textContent=ko?'TROUPE À TERRE':'COMBAT EN PAUSE';$('tr-pause').textContent=p?'Reprendre':'Pause';$('tr-pause').disabled=!trM;if(!trM)$('tr-mode').disabled=true}

/* ---------- Les commandes ---------- */
function trBasculePause(){if(!trM)return;if(trM.enPause)trM.reprend();else trM.pause()}
function trChangeMode(i=selected){const a=actors[i];if(!trChoisit(i))return;a.manuel=!a.manuel;trFiches.delete(a.id);
 if(!duCoteTroupe(a)){trOteBalise(a.id);trOrdres.delete(a.id)}if(trM)trVeille();trHabille();render();scheduleSave()}
const trMenes=()=>{const l=(marked.size?markedIndexes():[selected]).filter(i=>actors[i]&&controlled(i)&&alive(actors[i])&&trIds.has(actors[i].id));return l.map(i=>actors[i])};
// Un groupe se répartit autour du point, en spirale.
const trEcarte=(q,k)=>{const r=k?1.15*Math.sqrt(k):0;return {x:trX(q.x)+Math.cos(k*2.4)*r,y:trY(q.y)+Math.sin(k*2.4)*r}};
function trMarche(q){const l=trMenes();trPoseBut(l,q);l.forEach((a,k)=>trVa(a,trEcarte(q,k)))}
function trVa(a,{x,y}){if(duCoteTroupe(a)){trM.ordre({type:'marche',id:a.id,x,y});return}
  /* Le moteur ne connaît à un adversaire que des cibles : il va vers une balise invisible. Arrivé, il reprend le combat, sauf en Manuel. */
  trOteBalise(a.id);trOrdres.delete(a.id);const b='tr-balise|'+a.id;trBalises.set(a.id,b);trFiches.delete(a.id);trM.entre(b,x,y);trM.ordre({type:'attaque',id:a.id,cible:b})}
function trAttaque(b){const l=trMenes().filter(a=>hostiles(a,b));if(!l.length||!alive(b)||!trIds.has(b.id))return false;const j=actors.indexOf(b);
 l.forEach(a=>{poseCibles(a,[j]);trVise(a,b)});render();return true}
function trVise(a,b){trOteBut(a.id);if(!duCoteTroupe(a)){trOteBalise(a.id);trOrdres.set(a.id,b.id);trFiches.delete(a.id)}trM.ordre({type:'attaque',id:a.id,cible:b.id})}
addEventListener('pointerdown',()=>{trBas=true},true);['pointerup','pointercancel','blur'].forEach(n=>addEventListener(n,()=>{trBas=false},true));
// Une cible ou un point désignés avant que le moteur ne parte (la pause, le cadenas) valent ordre dès qu'il part.
const trPrevus=new Map();
{const st=setTarget;setTarget=function(i){const b=actors[i],a=actors[selected];if(enTempsReel()&&b&&trAttaque(b))return;if(!trM&&a&&b)trPrevus.set(a.id,b.id);return st(i)}}
/* v1.621 — Un clic sur le sol : le combattant sélectionné y marche, à sa vitesse, ou au plus près si rien n'y mène. Hors combat, le même moteur
   le mène seul : ni coup, ni adversaire (une balise en tient lieu : sans elle, il se croit vainqueur et s'arrête), et chacun se laisse traverser, comme à la main.
   v1.658 : derrière un aventurier en Manuel, ceux en Auto suivent à distance (« trSuite » : quand chacun a bougé pour la dernière fois), sans se marcher dessus. */
let trExplo=null,trChef=null;const trParcouru=new Map(),trSuite=new Map();
const trPontExplo={fiche(id){const f=trFiche(id);return f&&{...f,camp:trEstBalise(id)?'adversaire':'heros',arme:null,mode:trSuite.has(id)?'auto':'manuel'}},carte:trCarte,vue:trVue,talent:()=>({}),attaque(){},joueTalent(){},
 meneur:()=>trChef,traverse:(id,autre)=>!(trSuite.has(id)&&trSuite.has(autre)),
 peutOpportunite:()=>false,position(id,x,y){const a=trActeur(id);if(!a||trEnMain(a))return;const d={x:a.x,y:a.y};a.x=trPx(x);a.y=trPy(y);trParcouru.set(id,(trParcouru.get(id)||0)+metres(d,a,mapSize(),tokenPx()));trElanVu.set(id,{x:a.x-d.x,y:a.y-d.y});trBouge.add(id)}};
function clicSol(q){if(trRetenu())return;if(enTempsReel()){trMarche(q);return}
 const attend=enCombat()&&!trPersonne(),l=(marked.size?markedIndexes():[selected]).filter(i=>actors[i]&&(attend?controlled(i):canMove(i))&&alive(actors[i])&&!actors[i].horsCarte).map(i=>actors[i]);
 if(l.length&&attend){trPoseBut(l,q);l.forEach((a,k)=>trPrevus.set(a.id,{q,k}));return}
 if(!l.length||typeof enPaysage==='function'&&enPaysage())return;
 trMesure();if(trExplo)trExplo.rafraichirCarte();else{trExplo=MoteurTR.creer(trPontExplo);trExplo.entre('tr-balise|',0,0);trExplo.etat('tr-balise|','invisible',1e9);trExplo.demarre()}
 const entre=a=>{trFiches.delete(a.id);trExplo.sort(a.id);trExplo.entre(a.id,trX(a.x),trY(a.y));trPas.set(a.id,{x:a.x,y:a.y});trParcouru.set(a.id,0)},chef=l.find(a=>a.hero&&a.manuel);
 trPoseBut(l,q);l.forEach((a,k)=>{trSuite.delete(a.id);entre(a);trExplo.ordre({type:'marche',id:a.id,...trEcarte(q,k)})});
 // v1.661 : suit qui est en Auto, et non qui l'on tient : un joueur ne tient que le sien, et le reste de la troupe s'arrêtait à la fin du combat.
 if(chef){trChef=chef.id;actors.forEach(a=>{if(a&&a.hero&&!a.manuel&&!a.horsCarte&&alive(a)&&memeCamp(a,chef)&&!hasState(a,'Au sol')&&!l.includes(a)&&!trButs.has(a.id)&&!trEnMain(a)&&!trSuite.has(a.id)){trSuite.set(a.id,performance.now());entre(a)}})}}
function trExploFin(id){const a=trActeur(id);trExplo.sort(id);trParcouru.delete(id);trSuite.delete(id);if(a&&!trEnMain(a)){settleActor(a);trSale=true;scheduleSave()}}
function trExploPas(dt){if(loading||enCombat()&&!trPersonne()||trCarteId!==currentMapId){trExplo=null;trBouge.clear();trPas.clear();trParcouru.clear();trSuite.clear();return}
 if(trRetenu())return;if(walls()!==trMurs){trMesure();trExplo.rafraichirCarte()}
 const n=trPasEntiers(dt);if(n)trExplo.avance(n/60);[...trBouge].forEach(id=>trPasse(id,trExplo));if(trBouge.size)figeCadre(()=>trPose(trExplo));
 // Le meneur arrivé attend, pour eux, ceux qui le suivent encore ; qui n'avance plus depuis une seconde s'arrête là.
 const t=performance.now(),va=id=>trParcouru.has(id)&&trExplo.lire(id).marche,suit=id=>{if(trExplo.lire(id).enMouvement)trSuite.set(id,t);return trExplo.lire(id).suit&&t-trSuite.get(id)<1000},suivi=[...trSuite.keys()].some(suit);
 [...trParcouru].forEach(([id,m])=>{const a=trActeur(id),borne=!!a&&mouvementBorne(a)&&m>=distanceMouvement(a,items());
  if(!a||!alive(a)||trEnMain(a)||(trSuite.has(id)?borne||!suit(id)&&!va(trChef):borne||!va(id))&&!(id===trChef&&suivi))trExploFin(id);else if(borne)trExplo.ordre({type:'stop',id})});
 if(typeof pousserBientot==='function')pousserBientot();if(!trParcouru.size)trExplo=null}
let trEspace=false;
addEventListener('keydown',e=>{if(!enTempsReel()||e.ctrlKey||e.metaKey||e.altKey||trRetenu()&&!trM.enPause||e.target.closest?.('input,textarea,select,[contenteditable=""],[contenteditable="true"]')||document.querySelector('dialog[open]'))return;
 const k=e.key.toLowerCase(),fait=()=>{e.preventDefault();e.stopImmediatePropagation()};
 if(k===' '){trEspace=true;fait();if(!e.repeat)trBasculePause()}
 else if(k==='x'){fait();trChangeMode()}
 else if(k==='s'){fait();trMenes().forEach(a=>{trOteBalise(a.id);trOrdres.delete(a.id);trM.ordre({type:'stop',id:a.id})})}},{capture:true});
// Le bouton qui a le focus ne se déclenche pas au relâchement de l'espace.
addEventListener('keyup',e=>{if(trEspace&&e.key===' '){trEspace=false;e.preventDefault();e.stopImmediatePropagation()}},{capture:true});
// L'onglet caché met en pause ; il reprend seul au retour, sauf si la pause venait de la main.
document.addEventListener('visibilitychange',()=>{if(!trM)return;if(document.hidden)trM.pause('cache');else if(trM.pauseDe==='cache')trM.reprend()});

/* ---------- Ce que la table fait autrement tant que le moteur tourne ---------- */
{const r=render;render=function(...x){if(trDedans&&trM){trSale=true;return}return r(...x)}}
{const s=scheduleSave;scheduleSave=function(...x){if(!enTempsReel())return s(...x);const t=performance.now();if(t-(s.t||0)<3000)return;s.t=t;return s(...x)}}
{const r=rouleEnRelief;rouleEnRelief=function(...x){if(!enTempsReel())return r(...x)}}
{const g=gelDebut;gelDebut=a=>enTempsReel()?false:g(a)}
{const c=canMove;canMove=i=>enTempsReel()&&view!=='mj'?false:c(i)}
{const p=pasClavier;pasClavier=function(...x){if(!enTempsReel())return p(...x)}}
// La cible d'un combattant (vignette, flèche) est celle que le moteur lui donne.
{const f=focusDe;// Un allié désigné passe devant : c'est lui que les talents viseront.
focusDe=a=>{const l=trM&&a&&trM.lire(a.id),c=l&&l.cible&&trActeur(l.cible),v=a&&actors[ciblesDe(a)[0]];return c&&!(v&&!hostiles(v,a))?{c,auto:!(a.targets||[]).includes(actors.indexOf(c))}:f(a)}}
{const an=annonceFlottante;annonceFlottante=function(...x){if(trBattement&&/^Tour \d+$/.test(x[0])){separateurTour($('journal'));return}return an(...x)}}
{const f=refusAttaque;refusAttaque=function(a,at){if(!enTempsReel()||trQui)return f(a,at);return !a||!alive(a)?f(a,at):typeof refusTempsAttaque==='function'?refusTempsAttaque(a,at||activeAttack(a))||'':''}}
// Vie : une fois par tour, et non à chaque coup.
{const f=vieApresAction;vieApresAction=a=>{if(hasState(a,'Vie')&&trFois(a,'vie'))f(a)}}
{const f=enrage;enrage=a=>{if(trFois(a,'enrage'))f(a)}}
{const f=implosion;implosion=a=>{if(porteEffet(talentsCodes(a),'implosion')&&trFois(a,'implosion'))f(a)}}
{const f=detresse;detresse=(b,s)=>{if(trFois(b,'detresse'))f(b,s)}}
{const f=gagneRage;gagneRage=(a,n)=>trQui===a&&talentEnCours||trFois(a,'rage')?f(a,n):0}
// Les opportunités : le moteur seul dit quand ; la table garde ses filtres (Insaisissable, couverture, Éthéré) et ses dégâts.
const trDO=degatsOpportunite,trOT=opportuniteAuTir;degatsOpportunite=function(...x){if(!enTempsReel())return trDO(...x)};opportuniteAuTir=function(...x){if(!enTempsReel())return trOT(...x)};
{const c=contactsDe;contactsDe=function(a){const l=c(a);return trQuitte&&trQuitte.includes(a)?l.filter(o=>!trQuitte.includes(o)):l}}
// L'Attaque du bouton : un ordre, sur la cible désignée ou la plus proche.
{const at=attack;attack=function(o={}){const a=actors[selected];if(trQui&&!enCombat())return;if(!enTempsReel()||trQui||o.horsCadence||o.talentCtx||talentEnCours||!a||!trIds.has(a.id))return at(o);
 const j=(o.vises||ciblesDe(a)).find(k=>actors[k]&&hostiles(actors[k],a)),b=j!==undefined?actors[j]:actors.filter(x=>trIds.has(x.id)&&alive(x)&&hostiles(x,a)&&!hasState(x,'Invisible')).sort((x,y)=>trM.distance(a.id,x.id)-trM.distance(a.id,y.id))[0];if(b)trAttaque(b)}}
/* Les compteurs : ceux du moteur. Le talent qu'il vient de lancer a déjà le sien ; une réaction ou un geste de la table lance le sien
   ici. Pour les boutons (« trPlein »), tout est prêt : un talent en recharge s'arme d'un clic, et part dès que son compteur retombe. */
resteRecharge=(a,cle)=>trM&&a&&!trPlein?trM.reste(a.id,cle):0;
lanceRecharge=(a,cle,s)=>{if(!trM||!a)return;trPaye=true;if(trAttend&&trAttend.id===a.id)trAttend.paye=true;if(!s||!(trM.temps-trPayes.get(a.id+'|'+cle)<3))trM.relance(a.id,cle,s)};
{const g=gagneRecharge;gagneRecharge=(a,s,...x)=>{if(trM&&a)trM.avanceRecharges(a.id,s);g(a,s,...x)}}
/* Un talent devient un ordre : il part dès que sa recharge et sa portée le permettent. Un second clic y renonce. Un
   adversaire forcé par le MJ coûte 2 Courroux. */
boutonsTalents=function(a){if(!enTempsReel()||trPlein||trQui||!a||!trIds.has(a.id))return trBt(a);
 return trBoutons(a).map(b=>{if(!b.peut&&alive(a)&&(['contact','distance'].includes(trPorteeDe(a,b.code))||/^Aucun allié/.test(b.titre))&&/port[ée]e|contact|en vue|cible|charger/i.test(b.titre))b.peut=true;
  const k=b.talent.id;b.agir=()=>{if(!b.peut||!trM)return;
   if(duCoteTroupe(a)){const l=trM.lire(a.id),j=ciblesDe(a).find(x=>hostiles(actors[x],a));trM.ordre(l.enAttente===k?{type:'annule',id:a.id}:{type:'talent',id:a.id,talent:k,cible:allieVise||(j===undefined?null:actors[j].id)});trHabille();return}
   if(trChoix.has(a.id))return;if(trM.courroux<2){floatNumber(a,'Courroux','nul',true);return}if(trM.declenche(a.id)){trM.depenseCourroux(2);trChoix.set(a.id,k);trHabille()}};return b})};

/* ---------- Les réglages du MJ ---------- */
{const cv=$('bloc-combat-v2')||$('bloc-perf');if(cv){const r=document.createElement('div');r.className='reglage';r.id='bloc-tr-bonus';r.innerHTML='<div><strong>Bonus de Dégâts sur l’attaque continue</strong></div><button></button>';cv.after(r);const b=r.querySelector('button');
 b.onclick=()=>{if(view!=='mj')return;trBonus=!trBonus;if(trM)trM.reglages.bonusSurAttaqueContinue=trBonus;try{localStorage.setItem(TR_CLE_BONUS,trBonus?'1':'0')}catch(e){}renderSettings()};
 const s=renderSettings;renderSettings=function(...x){const y=s.apply(this,x);r.hidden=view!=='mj';b.textContent=trBonus?'Désactiver':'Activer';b.classList.toggle('primary',trBonus);return y}}}
trMontre();requestAnimationFrame(trImage);
