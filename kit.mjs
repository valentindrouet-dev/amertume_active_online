/* Le kit d'AAO (img/ui/kit-*.webp) : cadres, boutons, bulles, dessinés en SVG aux tailles et découpes attendues par refonte.css.
     node kit.mjs     redessine tout (Playwright, comme essai.mjs) */
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
let chromium;try{({chromium}=await import('playwright'))}catch(e){({chromium}=await import('/opt/node22/lib/node_modules/playwright/index.mjs'))}
const ICI=path.dirname(fileURLToPath(import.meta.url));
// Un rectangle aux quatre coins entaillés d'une marche (c), en retrait de i.
const entaille=(w,h,i,c)=>{const a=i,b=i+c,m=i+c*.42,W=w-i,H=h-i,Wb=W-c,Wm=W-c*.42,Hb=H-c,Hm=H-c*.42;
 return `M${b} ${a}H${Wb}L${Wm} ${m}L${W} ${b}V${Hb}L${Wm} ${Hm}L${Wb} ${H}H${b}L${m} ${Hm}L${a} ${Hb}V${b}L${m} ${m}Z`};
const deg=(id,a,b,c)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/>${c?`<stop offset=".5" stop-color="${c}"/>`:''}<stop offset="1" stop-color="${b}"/></linearGradient>`;
const svg=(w,h,d,defs='')=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${defs}</defs>${d}</svg>`;
const losange=(x,y,r,f='#f3d27a',s='#6b4a14')=>`<path d="M${x} ${y-r}L${x+r} ${y}L${x} ${y+r}L${x-r} ${y}Z" fill="${f}" stroke="${s}" stroke-width="1.2"/>`;
/* Une boîte : fond dégradé, liseré net, second filet à l'intérieur. */
const boite=(w,h,{haut,bas,bord,filet,c=12,e=3,i=2,fond=true,op=1})=>svg(w,h,
 (fond?`<path d="${entaille(w,h,i,c)}" fill="url(#f)" fill-opacity="${op}"/>`:'')
 +`<path d="${entaille(w,h,i+e/2,c)}" fill="none" stroke="${bord}" stroke-width="${e}" stroke-linejoin="round"/>`
 +(filet?`<path d="${entaille(w,h,i+e+4,c*.75)}" fill="none" stroke="${filet}" stroke-width="1.4"/>`:''),deg('f',haut,bas));
const K={};
const NUIT={haut:'#1d2c5e',bas:'#121d42',bord:'#c9b98f',filet:'#c9b98f55'},OR={haut:'#ffdf6b',bas:'#dba62c',bord:'#fff1b4',filet:'#8a62177a'};
K.bouton=boite(227,67,NUIT);
K['bouton-or']=boite(267,73,OR);K['bouton-on']=boite(267,73,{haut:'#e9cd7e',bas:'#c79d42',bord:'#fbe9b3',filet:'#7a581a7a'});
K['bouton-rouge']=boite(267,73,{haut:'#ff6a3c',bas:'#c62a14',bord:'#ffd39a',filet:'#ffe0b26e'});
K['bouton-vert']=boite(267,73,{haut:'#55dd5c',bas:'#1f9a3a',bord:'#d6ffb0',filet:'#eaffd86e'});
const PAN={haut:'#2c3c80',bas:'#2f5388',bord:'#9dc0ec',filet:'#9dc0ec4d'};
K.panneau=boite(522,236,{...PAN,c:18,e:3});
K.carte=boite(251,184,{haut:'#22336f',bas:'#28467c',bord:'#7f9fd2',c:11,e:2.4});
K['carte-contour']=boite(251,184,{haut:'#000',bas:'#000',bord:'#7f9fd2',c:11,e:2.4,fond:false});
K.contour=boite(303,124,{haut:'#000',bas:'#000',bord:'#8fb0dd',c:12,e:2.6,fond:false});
K.champ=boite(330,67,{haut:'#0f1a3d',bas:'#15244e',bord:'#6f8fc6',c:9,e:2.2});
K.carre=boite(73,74,{haut:'#1d2c5e',bas:'#121d42',bord:'#b9a77c',c:10,e:2.6});
{const p=(i)=>`M${i+20} ${i}H${167-i-20}L${167-i} 23.5L${167-i-20} ${47-i}H${i+20}L${i} 23.5Z`;
 K.pilule=svg(167,47,`<path d="${p(2)}" fill="url(#f)"/><path d="${p(3)}" fill="none" stroke="#c9b98f" stroke-width="2.4"/>`,deg('f','#24366f','#152350'));}
{const c=(x)=>`M4 66V18L10 10L18 4H180L188 10L194 18V66`;
 const o=(b,h,l)=>svg(198,66,`<path d="${c()}Z" fill="url(#f)"/><path d="${c()}" fill="none" stroke="${b}" stroke-width="3"/>`,deg('f',h,l));
 K.onglet=o('#9dc0ec','#2b3d7e','#1c2c60');K['onglet-on']=o('#fff1b4','#ffdf6b','#dba62c');}
/* Fenêtres de la Table : le bord à 13-16 px, un losange d'or en haut à gauche et au milieu des côtés. */
{const w=700,h=1027;K.fenetre=svg(w,h,`<g transform="translate(14 14)"><path d="${entaille(w-28,h-28,2,22)}" fill="url(#f)"/><path d="${entaille(w-28,h-28,3.5,22)}" fill="none" stroke="#9dc0ec" stroke-width="3"/><path d="${entaille(w-28,h-28,10,17)}" fill="none" stroke="#9dc0ec4d" stroke-width="1.4"/></g>`
  +`<path d="M52 17.5H94M17.5 52V110" stroke="#f3d27a" stroke-width="3"/>`+losange(31,31,14)+losange(31,31,6,'#fff3c4','none'),deg('f','#2c3c80','#2f5388'));}
const coche='M12 23L20 31L34 14';
K.case=boite(44,45,{haut:'#0f1a3d',bas:'#15244e',bord:'#c9b98f',c:7,e:3});
K['case-on']=boite(45,45,{haut:'#ffdf6b',bas:'#dba62c',bord:'#fff1b4',c:7,e:3}).replace('</svg>',`<path d="${coche}" fill="none" stroke="#3a2a10" stroke-width="5" stroke-linejoin="round"/></svg>`);
const rond=(s,f,b,x='')=>svg(s,s,`<circle cx="${s/2}" cy="${s/2}" r="${s/2-3}" fill="url(#f)" stroke="${b}" stroke-width="3"/>`+x,deg('f',...f));
K.radio=rond(43,['#0f1a3d','#15244e'],'#c9b98f');K['radio-on']=rond(43,['#0f1a3d','#15244e'],'#fff1b4',losange(21.5,21.5,11,'#ffd95e','none'));
K.fleche=svg(24,22,'<path d="M2 5H22L12 18Z" fill="#f3d27a"/>');K.losange=svg(20,20,losange(10,10,8.5));
K['mj-rond']=rond(62,['#24366f','#111b3d'],'#c9b98f');
K['mj-pilule']=svg(166,62,`<path d="M24 3H142L163 31L142 59H24L3 31Z" fill="url(#f)" stroke="#c9b98f" stroke-width="3"/>`,deg('f','#24366f','#111b3d'));
K['mj-barre']=boite(1952,80,{haut:'#1a2857',bas:'#0f1a3d',bord:'#c9b98f',filet:'#c9b98f4d',c:18,e:3});
K['xp-fond']=svg(100,36,'<rect width="100" height="36" fill="url(#f)"/>',deg('f','#080f28','#16234c'));
/* Supports des talents et des objets : la teinte du genre, assombrie vers le bas, liseré clair. */
const support=(w,h,[a,b,l],c,e)=>boite(w,h,{haut:a,bas:b,bord:l,filet:'#ffffff3d',c,e});
const T={action:['#58a8f2','#1f5fb4','#bfe0ff'],autre:['#5d73ad','#2c3d74','#d3dff5'],bonus:['#3fd0b4','#128070','#c0fff0'],maitrise:['#f7ca4b','#b87e16','#fff0b8'],mouvement:['#c98a58','#7d4a28','#f6d8bb'],
 passif:['#9aa5bd','#566079','#e6ebf5'],reaction:['#b184ee','#6a3fb0','#e8d6ff'],savoir:['#4a8fe0','#1c4c9a','#bcd9ff'],soin:['#4ed873','#168a42','#ccffd8']};
for(const k in T)K['btn-'+k]=support(158,160,T[k],18,5);
const O={bleu:['#4b93dc','#1b4d94','#bcdcff'],gris:['#8d99b3','#4b556d','#dfe5f0'],orange:['#f0a03f','#a7560f','#ffe1b0'],vert:['#63bd58','#24702e','#d2ffc4'],violet:['#a273dd','#5b329c','#e6d2ff']};
for(const k in O)K['objet-'+k]=support(437,439,O[k],48,13);
/* Bulles : fond nuit nuancé de la teinte, liseré plein ; la pointe reprend le fond du bas. */
const B={'':['#2b3c7c','#1d2d63','#c9b98f'],'-action':['#1f4578','#173259','#6db5fa'],'-bonus':['#175650','#123e40','#4fdcc0'],'-commun':['#3b4766','#2a344f','#aab6cf'],'-epique':['#6a421b','#472b14','#f6a94b'],'-inhabituel':['#2a5a34','#1d4028','#79cf6d'],
 '-maitrise':['#625019','#443712','#f7ca4b'],'-mouvement':['#5d422f','#422e22','#dd9f6e'],'-mystique':['#4a3278','#332354','#b98cf0'],'-passif':['#434d66','#2f374c','#b4bfd4'],'-rare':['#1f467d','#17315a','#64aaf2'],'-reaction':['#4a3278','#332354','#bb92f5'],'-ressource':['#544533','#3b3126','#d9b98a'],'-savoir':['#1f417c','#172e5b','#6aa6f0']};
for(const k in B){const [a,b,l]=B[k];K['bulle'+k]=boite(522,150,{haut:a,bas:b,bord:l,filet:l+'40',c:15,e:4});
 K['bulle-pointe'+k]=svg(80,46,`<path d="M0 0H80V8H62L40 38L18 8H0Z" fill="${b}"/><path d="M0 8H18L40 38L62 8H80" fill="none" stroke="${l}" stroke-width="4"/>`);}

/* La manette de la Table : l'anneau d'un talent, le grand disque de l'Attaque, l'anneau à pointes du quatrième talent. Le dedans reste libre, teinté par refonte.css. */
{const anneau=(s,r,e,cl,x='')=>svg(s,s,x+`<circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="#0b1230" stroke-opacity=".75" stroke-width="${e+7}"/><circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="url(#f)" stroke-width="${e}"/><circle cx="${s/2}" cy="${s/2}" r="${r-e/2-3}" fill="none" stroke="#fff6e2" stroke-opacity=".35" stroke-width="1.6"/>`,`<linearGradient id="f" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${cl[0]}"/><stop offset=".5" stop-color="${cl[1]}"/><stop offset="1" stop-color="${cl[2]}"/></linearGradient>`);
 const CREME=['#fffaf0','#d9c9a4','#8f7c58'],OR3=['#fff3c0','#f0b545','#a5631c'];
 const pointes=(s,r,k,f)=>[0,90,180,270].map(a=>`<path transform="rotate(${a} ${s/2} ${s/2})" d="M${s/2} ${s/2-r-k}L${s/2+k} ${s/2-r+4}H${s/2-k}Z" fill="${f}" stroke="#0b1230" stroke-width="2"/>`).join('');
 const cadre=(s,m,l,c)=>[0,90,180,270].map(a=>`<path transform="rotate(${a} ${s/2} ${s/2})" d="M${m} ${m+l}V${m}H${m+l}M${m+9} ${m+l-8}V${m+9}H${m+l-8}" fill="none" stroke="${c}" stroke-width="3"/>`).join('');
 K.manette=anneau(200,86,10,CREME,pointes(200,88,9,'#e9dcb9'));
 K['manette-or']=anneau(240,96,13,OR3,cadre(240,17,44,'#e9dcb9')+pointes(240,97,17,'#f6cf74'));
 K['manette-gros']=svg(320,320,'<circle cx="160" cy="160" r="152" fill="#0b1636" fill-opacity=".55" stroke="#e9dcb9" stroke-opacity=".55" stroke-width="3"/><circle cx="160" cy="160" r="132" fill="url(#f)" stroke="#e9dcb9" stroke-width="5"/><circle cx="160" cy="160" r="122" fill="none" stroke="#e9dcb9" stroke-opacity=".3" stroke-width="2"/>'+[45,135,225,315].map(a=>`<path transform="rotate(${a} 160 160)" d="M160 2L170 12L160 22L150 12Z" fill="#f3d27a" stroke="#0b1230" stroke-width="2"/>`).join(''),
  '<radialGradient id="f" cx=".5" cy=".38" r=".62"><stop offset="0" stop-color="#3f7a86"/><stop offset=".65" stop-color="#1c4560"/><stop offset="1" stop-color="#10264a"/></radialGradient>');}

const n=await chromium.launch(),p=await n.newPage();
const seul=process.argv.slice(2);
for(const k in K){if(seul.length&&!seul.includes(k))continue;
 const u=await p.evaluate(s=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);ok(c.toDataURL('image/webp',.92))};i.onerror=ko;i.src='data:image/svg+xml,'+encodeURIComponent(s)}),K[k]);
 fs.writeFileSync(path.join(ICI,'img/ui/kit-'+k+'.webp'),Buffer.from(u.split(',')[1],'base64'))}
await n.close();console.log(Object.keys(K).length+' images du kit');
