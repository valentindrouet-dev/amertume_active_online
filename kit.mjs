/* Le kit d'AAO (img/ui/kit-*.webp) : cadres, champs, bulles, montés aux tailles et découpes attendues par refonte.css à partir des
   ornements de l'habillage (img/ui/ao/*.svg). Les boutons n'y sont pas : refonte.css prend ces SVG tels quels.
     node kit.mjs     redessine tout (Playwright, comme essai.mjs) */
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
let chromium;try{({chromium}=await import('playwright'))}catch(e){({chromium}=await import('/opt/node22/lib/node_modules/playwright/index.mjs'))}
const ICI=path.dirname(fileURLToPath(import.meta.url));
const deg=(id,a,b,c)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/>${c?`<stop offset=".5" stop-color="${c}"/>`:''}<stop offset="1" stop-color="${b}"/></linearGradient>`;
const svg=(w,h,d,defs='')=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${defs}</defs>${d}</svg>`;
const losange=(x,y,r,f='#f3d27a',s='#6b4a14')=>`<path d="M${x} ${y-r}L${x+r} ${y}L${x} ${y+r}L${x-r} ${y}Z" fill="${f}" stroke="${s}" stroke-width="1.2"/>`;
/* Un ornement de img/ui/ao/ en neuf zones : coins de s unités, posés sur b px ; t le retouche avant. */
const neuf=(nom,w,h,b,s,op=1,t=x=>x)=>{const f=t(fs.readFileSync(path.join(ICI,'img/ui/ao',nom+'.svg'),'utf8')),[,W,H]=f.match(/width="(\d+)" height="(\d+)"/).map(Number),d=f.replace(/^.*?<svg[^>]*>|<\/svg>\s*$/gs,'');
 const X=[[0,s,0,b],[s,W-2*s,b,w-2*b],[W-s,s,w-b,b]],Y=[[0,s,0,b],[s,H-2*s,b,h-2*b],[H-s,s,h-b,b]];
 return `<g opacity="${op}">`+Y.flatMap(y=>X.map(x=>`<svg x="${x[2]}" y="${y[2]}" width="${x[3]}" height="${y[3]}" viewBox="${x[0]} ${y[0]} ${x[1]} ${y[1]}" preserveAspectRatio="none">${d}</svg>`)).join('')+'</g>'};
const entier=(nom,s)=>{const f=fs.readFileSync(path.join(ICI,'img/ui/ao',nom+'.svg'),'utf8');return f.replace(/<svg ([^>]*?)width="\d+" height="\d+"/,`<svg $1width="${s}" height="${s}"`)};
const diag=(...c)=>`<linearGradient id="f" x1="0" y1=".1" x2="1" y2=".9">${c.map((x,i)=>`<stop offset="${i/(c.length-1)}" stop-color="${x}"/>`).join('')}</linearGradient>`;
/* Une surface : fond en biais, en retrait de i, et le cadre d'argent aux coins de b px. */
const surface=(w,h,b,i,op,c,plus='',defs='')=>svg(w,h,(c?`<rect x="${i}" y="${i}" width="${w-2*i}" height="${h-2*i}" rx="${b*.4}" fill="url(#f)"/>`+plus:'')+neuf('cadre-argent',w,h,b,38,op),(c?diag(...c):'')+defs);
const K={};
K.panneau=surface(522,236,60,12,.81,['#121f49b5','#2b477b8a','#101934b5']);
K['panneau-plein']=surface(522,236,60,12,1,['#35365f','#293b6a','#24385e'],'<rect x="12" y="12" width="498" height="212" rx="24" fill="url(#g)"/>','<radialGradient id="g" cx=".94" cy=".12" r=".65"><stop offset="0" stop-color="#447a9f" stop-opacity=".74"/><stop offset="1" stop-color="#447a9f" stop-opacity="0"/></radialGradient>');
K.fenetre=surface(522,236,60,12,1,['#1b2550f0','#263e70e6','#15204af0']);
K.carte=surface(251,184,30,4,.6,['#172651a8','#20345e64','#142547a8']);
K['carte-contour']=surface(251,184,30,4,.6);
K.contour=surface(303,124,33,4,.4);
K.champ=svg(330,67,'<rect x="1" y="1" width="328" height="65" rx="9" fill="url(#f)" stroke="#b4d7ff" stroke-opacity=".5" stroke-width="2"/>',diag('#060d23b8','#0d193c9e'));
const BRONZE=['#fff2bf','#a87c48'];
{const p=(i)=>`M${i+20} ${i}H${167-i-20}L${167-i} 23.5L${167-i-20} ${47-i}H${i+20}L${i} 23.5Z`;
 K.pilule=svg(167,47,`<path d="${p(2)}" fill="url(#f)"/><path d="${p(3)}" fill="none" stroke="url(#b)" stroke-width="2.2"/>`,deg('f','#1d2638','#0c1120')+deg('b',...BRONZE));}
{const c=(x)=>`M4 66V18L10 10L18 4H180L188 10L194 18V66`;
 const o=(b,h,l)=>svg(198,66,`<path d="${c()}Z" fill="url(#f)"/><path d="${c()}" fill="none" stroke="${b}" stroke-width="2.4"/>`,deg('f',h,l));
 K.onglet=o('#93b6e6','#1b2f63','#2b477b');K['onglet-on']=o('#fff6da','#fdf0c4','#ebc678');}
K.case=svg(44,45,neuf('bouton-verre',44,45,12,12));
K['case-on']=svg(45,45,neuf('bouton-or',45,45,12,12)+'<path d="M12 23L20 31L34 14" fill="none" stroke="#462d15" stroke-width="5" stroke-linejoin="round"/>');
const rond=(s,f,b,x='')=>svg(s,s,`<circle cx="${s/2}" cy="${s/2}" r="${s/2-3}" fill="url(#f)" stroke="${b}" stroke-width="3"/>`+x,deg('f',...f));
K.radio=rond(43,['#0f1a3d','#15244e'],'#d8b57c');K['radio-on']=rond(43,['#0f1a3d','#15244e'],'#fff2bf',losange(21.5,21.5,11,'#f6cb73','none'));
K.fleche=svg(24,22,'<path d="M2 5H22L12 18Z" fill="#f6cb73"/>');K.losange=svg(20,20,losange(10,10,8.5,'#f6cb73'));
K['mj-rond']=svg(62,62,'<circle cx="31" cy="31" r="25" fill="url(#f)"/>'+entier('anneau-talent',62),deg('f','#25324e','#0a1326'));
K['mj-pilule']=svg(166,62,`<path d="M24 3H142L163 31L142 59H24L3 31Z" fill="url(#f)" stroke="url(#b)" stroke-width="3"/>`,deg('f','#1d2638','#0c1120')+deg('b',...BRONZE));
K['mj-barre']=svg(1952,80,neuf('bouton-nuit',1952,80,24,12));
K['xp-fond']=svg(100,36,'<rect width="100" height="36" fill="url(#f)"/>',deg('f','#080f28','#16234c'));
/* Supports des talents et des objets : un creux sombre bordé de la teinte, qui l'éclaire par le bas (v : la force de cette lueur). */
const support=(w,h,[a,b,l],e,v)=>{const r=w*.09;return svg(w,h,`<rect x="${e/2}" y="${e/2}" width="${w-e}" height="${h-e}" rx="${r}" fill="url(#f)"/><rect x="${e/2}" y="${e/2}" width="${w-e}" height="${h-e}" rx="${r}" fill="url(#g)"/>`
 +`<rect x="${e*1.6}" y="${e*1.6}" width="${w-e*3.2}" height="${h-e*3.2}" rx="${r*.75}" fill="none" stroke="#08172d" stroke-opacity=".8" stroke-width="${e*.9}"/><rect x="${e/2}" y="${e/2}" width="${w-e}" height="${h-e}" rx="${r}" fill="none" stroke="url(#l)" stroke-width="${e}"/>`,
 deg('f','#0d182f','#121d37')+deg('l',l,a)+`<radialGradient id="g" cx=".5" cy="1.05" r="1.05"><stop offset="0" stop-color="${a}" stop-opacity="${v}"/><stop offset=".55" stop-color="${b}" stop-opacity="${v*.8}"/><stop offset="1" stop-color="${b}" stop-opacity="${v*.35}"/></radialGradient>`)};
const T={action:['#58a8f2','#1f5fb4','#bfe0ff'],autre:['#5d73ad','#2c3d74','#d3dff5'],bonus:['#3fd0b4','#128070','#c0fff0'],maitrise:['#f7ca4b','#b87e16','#fff0b8'],mouvement:['#c98a58','#7d4a28','#f6d8bb'],
 passif:['#9aa5bd','#566079','#e6ebf5'],reaction:['#b184ee','#6a3fb0','#e8d6ff'],savoir:['#4a8fe0','#1c4c9a','#bcd9ff'],soin:['#4ed873','#168a42','#ccffd8']};
for(const k in T)K['btn-'+k]=support(158,160,T[k],5,.95);
const O={bleu:['#4b93dc','#1b4d94','#bcdcff'],gris:['#8d99b3','#4b556d','#dfe5f0'],orange:['#f0a03f','#a7560f','#ffe1b0'],vert:['#63bd58','#24702e','#d2ffc4'],violet:['#a273dd','#5b329c','#e6d2ff']};
for(const k in O)K['objet-'+k]=support(437,439,O[k],13,.6);
/* Bulles (v1.655) : une plaque unie aux coins échancrés, un seul filet à la teinte, cerné de nuit. La pointe prolonge le filet du bas (6 unités du bord).
   Dessinées au double : découpe de 68. */
const mel=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const plaque=(i,r)=>{const d=522-i,b=150-i;return `M${i+r} ${i}H${d-r}A${r} ${r} 0 0 0 ${d} ${i+r}V${b-r}A${r} ${r} 0 0 0 ${d-r} ${b}H${i+r}A${r} ${r} 0 0 0 ${i} ${b-r}V${i+r}A${r} ${r} 0 0 0 ${i+r} ${i}Z`};
const double=(w,h,d,defs)=>svg(w*2,h*2,`<g transform="scale(2)">${d}</g>`,defs);
const B={'':['#2b3c7c','#1d2d63','#c9b98f'],'-action':['#1f4578','#173259','#6db5fa'],'-bonus':['#175650','#123e40','#4fdcc0'],'-commun':['#3b4766','#2a344f','#aab6cf'],'-epique':['#6a421b','#472b14','#f6a94b'],'-inhabituel':['#2a5a34','#1d4028','#79cf6d'],
 '-maitrise':['#625019','#443712','#f7ca4b'],'-mouvement':['#5d422f','#422e22','#dd9f6e'],'-mystique':['#4a3278','#332354','#b98cf0'],'-passif':['#434d66','#2f374c','#b4bfd4'],'-rare':['#1f467d','#17315a','#64aaf2'],'-reaction':['#4a3278','#332354','#bb92f5'],'-ressource':['#544533','#3b3126','#d9b98a'],'-savoir':['#1f417c','#172e5b','#6aa6f0']};
for(const k in B){const [a,b,l]=B[k],clair=mel(l,'#ffffff',.45),nuit=mel(b,'#050a1c',.55),bas=mel(b,'#070d22',.25);
 // Le dégradé se joue dans les bords : au centre, qu'une petite bulle écrase, il ferait une bande.
 K['bulle'+k]=double(522,150,`<path d="${plaque(6,13)}" fill="${nuit}" stroke="${nuit}" stroke-width="8"/><path d="${plaque(6,13)}" fill="url(#f)" stroke="url(#m)" stroke-width="3.6"/>`,
  `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mel(a,l,.25)}"/><stop offset=".24" stop-color="${mel(a,b,.35)}"/><stop offset=".76" stop-color="${b}"/><stop offset="1" stop-color="${bas}"/></linearGradient>`+deg('m',clair,l));
 const v='M0 8H20Q28 8 32 16L40 34L48 16Q52 8 60 8H80';
 K['bulle-pointe'+k]=double(80,46,`<path d="${v}" fill="none" stroke="${nuit}" stroke-width="8"/><path d="${v}V4H0Z" fill="${bas}"/><path d="${v}" fill="none" stroke="${l}" stroke-width="3.6" stroke-linejoin="round"/>`)}

/* La manette de la Table : les anneaux de l'habillage. Le dedans reste libre, teinté par refonte.css. */
K.manette=entier('anneau-talent',200);K['manette-or']=entier('anneau-medaillon',240);K.portrait=entier('anneau-portrait-allie',240);
K['manette-gros']=svg(320,320,'<circle cx="160" cy="160" r="128" fill="url(#f)"/>'+entier('anneau-ultime',320),'<radialGradient id="f"><stop offset="0" stop-color="#2f4d7f"/><stop offset=".7" stop-color="#1a2c55"/><stop offset="1" stop-color="#0a1127"/></radialGradient>');

/* Le cadavre d'un adversaire, vu de dessus : crâne, cage, os longs, sur une flaque sombre. */
{const os=(id,sc)=>`<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".055 .11" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" result="s"/>
 <feGaussianBlur in="s" stdDeviation="${sc}" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="a"/>
 <feDiffuseLighting in="a" surfaceScale="${sc*2.1}" diffuseConstant="1.12" lighting-color="#fff3da" result="l"><feDistantLight azimuth="235" elevation="50"/></feDiffuseLighting>
 <feComposite in="s" in2="l" operator="arithmetic" k1="1.12" k2=".06" k3="0" k4="0" result="c"/><feComposite in="c" in2="s" operator="in" result="d"/>
 <feColorMatrix in="n" type="matrix" values="0 0 0 0 .22 0 0 0 0 .1 0 0 0 0 .04 0 0 0 1.7 -.72" result="g"/><feComposite in="g" in2="s" operator="in" result="t"/>
 <feMorphology in="s" operator="dilate" radius=".9" result="m"/><feFlood flood-color="#1c0d08"/><feComposite in2="m" operator="in" result="o"/>
 <feMerge><feMergeNode in="o"/><feMergeNode in="d"/><feMergeNode in="t"/></feMerge></filter>`;
const OS='#d9c59c',R=(d,w,c=OS)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// os long : une tige et deux têtes doubles
const long=(x,y,l,a,w=7)=>`<g transform="translate(${x} ${y}) rotate(${a})">${R(`M0 0H${l}`,w)}<g fill="${OS}"><circle cx="-2" cy="${-w*.52}" r="${w*.74}"/><circle cx="-2" cy="${w*.52}" r="${w*.7}"/><circle cx="${l+2}" cy="${-w*.5}" r="${w*.68}"/><circle cx="${l+2}" cy="${w*.55}" r="${w*.76}"/></g></g>`;
// Cage vue de dessus : une colonne, et de part et d'autre des côtes en arc, ouvertes au bout.
const cotes=[0,1,2,3,4].map(i=>{const x=112+i*19,h=[34,42,43,37,27][i],y=134-i*1.2;return [-1,1].map(s=>R(`M${x} ${y+s*3}C${x-7} ${y+s*h*.62} ${x+1} ${y+s*h*1.02} ${x+13} ${y+s*h}`,6.2)).join('')}).join('');
const vert=Array.from({length:11},(_,i)=>`<rect x="${98+i*10.6}" y="${128-i*.65}" width="8.2" height="12" rx="3" fill="${OS}"/>`).join('');
const crane=`<g transform="translate(74 118) rotate(-24)"><g filter="url(#k)"><path d="M-31 -4C-32 -27 -14 -37 5 -36C25 -35 36 -20 34 -2C33 8 28 12 27 19L25 29C24 34 18 35 14 34L-9 35C-16 35 -18 31 -18 26L-19 17C-27 14 -31 7 -31 -4Z" fill="#dfcda6"/></g>
 <g fill="#160a08"><path d="M-20 1C-20 -8 -7 -10 -3 -4C0 2 -4 11 -12 11C-18 11 -20 7 -20 1Z"/><path d="M10 -3C15 -10 28 -8 27 1C27 8 23 11 17 10C10 9 7 2 10 -3Z"/><path d="M2 8L-2 18C0 20 2 18 3 17C5 19 7 19 8 17Z"/></g>
 <g stroke="#2a150c" stroke-width="1.5" stroke-linecap="round"><path d="M-14 26V34M-8 25V35M-2 25V35M4 25V35M10 25V35M16 25V34M-17 25C-6 23 8 23 24 24" fill="none"/><path d="M8 -35C5 -28 11 -25 7 -18C5 -14 9 -12 8 -9M7 -18L1 -15" fill="none" stroke-width="1.2" opacity=".75"/></g></g>`;
 K.cadavre=svg(256,256,`<g transform="scale(1.2075) translate(-22 -28)"><g filter="url(#sg)" fill="url(#r)" opacity=".93"><path d="M38 140C30 104 70 84 112 86C152 70 214 88 220 128C232 164 190 186 150 180C112 200 48 184 38 140Z"/><circle cx="224" cy="94" r="7"/><circle cx="40" cy="190" r="6"/><circle cx="196" cy="204" r="8"/><circle cx="64" cy="70" r="5"/></g>
 <g filter="url(#o)" opacity=".6" transform="translate(4 7)"><ellipse cx="78" cy="124" rx="38" ry="34"/><ellipse cx="156" cy="136" rx="56" ry="34"/></g>
 <g filter="url(#f)">${long(148,194,60,-12,8)}${long(184,72,38,40,7)}</g><g filter="url(#f)">${cotes}${vert}</g><g filter="url(#f)">${long(66,184,50,20,7.4)}</g>${crane}</g>`,`${os('f',2.1)}${os('k',6.5)}
 <filter id="sg" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="4" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="38" xChannelSelector="R" yChannelSelector="G" result="s"/><feGaussianBlur in="s" stdDeviation="3" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="a"/>
  <feSpecularLighting in="a" surfaceScale="4" specularConstant=".5" specularExponent="22" lighting-color="#ffb3a0" result="l"><feDistantLight azimuth="235" elevation="42"/></feSpecularLighting><feComposite in="l" in2="s" operator="in" result="h"/><feMerge><feMergeNode in="s"/><feMergeNode in="h"/></feMerge></filter>
 <filter id="o" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
 <radialGradient id="r" cx=".48" cy=".5" r=".55"><stop offset="0" stop-color="#5d1310"/><stop offset=".7" stop-color="#3d0b0a"/><stop offset="1" stop-color="#2a0707"/></radialGradient>`)}

const n=await chromium.launch(),p=await n.newPage();
const seul=process.argv.slice(2);
for(const k in K){if(seul.length&&!seul.includes(k))continue;
 const u=await p.evaluate(s=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);ok(c.toDataURL('image/webp',.92))};i.onerror=ko;i.src='data:image/svg+xml,'+encodeURIComponent(s)}),K[k]);
 fs.writeFileSync(path.join(ICI,'img/ui/kit-'+k+'.webp'),Buffer.from(u.split(',')[1],'base64'))}
await n.close();console.log(Object.keys(K).length+' images du kit');
