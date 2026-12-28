/* ---------- v1.627 — Des sprites animés à la place des tokens ----------
   Une planche par adversaire, choisie dans sa fiche (Bestiaire). Le format : img/sprites/<nom>.webp, fond transparent, six images par
   rangée, quatre rangées — immobile, marche, attaque, bond —, tourné vers la droite. Les pieds et la taille se mesurent sur l'image :
   les rangées n'ont pas à être alignées entre elles. Un fichier de plus dans img/sprites se propose de lui-même (chargeDossiersLogos). */
'use strict';
const SPRITES=['loup'],SPRITE_COLS=6,SPRITE_RANGS=4,IMMOBILE=0,MARCHE=1,MORSURE=2,BOND=3;
const nomSprite=k=>{const t=String(k).replace(/[-_]+/g,' ');return t.charAt(0).toUpperCase()+t.slice(1)};
/* La mesure d'une planche, une fois : sous quelle ligne posent les pieds de chaque rangée, et l'échelle qui donne au corps immobile
   1,7 socle de large, 1,6 de haut au plus. « null » tant que l'image arrive, « false » si elle manque : le portrait reste. */
const spritesLus=new Map();
function planchePrete(k){if(!spritesLus.has(k)){spritesLus.set(k,null);const im=new Image();im.onerror=()=>spritesLus.set(k,false);
  im.onload=()=>{const l=Math.round(im.naturalWidth/SPRITE_COLS/2),h=Math.round(im.naturalHeight/SPRITE_RANGS/2),W=l*SPRITE_COLS,c=document.createElement('canvas');c.width=W;c.height=h*SPRITE_RANGS;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,W,c.height);const d=g.getImageData(0,0,W,c.height).data,pieds=[];let x0=l,x1=0,y0=h;
   for(let r=0;r<SPRITE_RANGS;r++){let bas=0;for(let y=0;y<h;y++)for(let x=0;x<W;x++)if(d[((r*h+y)*W+x)*4+3]>60){bas=y+1;if(r===IMMOBILE){x0=Math.min(x0,x%l);x1=Math.max(x1,x%l+1);y0=Math.min(y0,y)}}pieds.push(bas/h)}
   const ratio=h/l,large=Math.max(.1,(x1-x0)/l),haut=Math.max(.1,pieds[0]-y0/h),k1=Math.min(1.7/large,1.6/(haut*ratio));
   spritesLus.set(k,{src:im.src,l:k1,h:k1*ratio,pieds,leve:Math.max(0,haut*k1*ratio-.94)});render();montreSpriteEssai()};
  im.src=imgUrl('sprites/'+k+'.webp')}
 return spritesLus.get(k)||null}
// Ce que chacun fait, gardé d'un rendu à l'autre : les socles se refont, pas leur mouvement.
const spritesVus=new Map();
function spriteJoue(a,rang,cible){if(!a||!spriteDe(a))return;const s=spritesVus.get(a.id);if(!s)return;const t=performance.now();
 // Un coup porté dans l'élan d'une course est un bond.
 s.geste={rang:rang===MORSURE&&t-s.bouge<600?BOND:rang,t};if(cible&&Math.abs(cible.x-a.x)>.2)s.sens=Math.sign(cible.x-a.x)}
function poseSprite(e,p,rang,image,sens){const cle=rang+'|'+image+'|'+sens;if(e._pose===cle)return;e._pose=cle;
 e.style.backgroundPosition=image/(SPRITE_COLS-1)*100+'% '+rang/(SPRITE_RANGS-1)*100+'%';e.style.top='calc(var(--token)*'+(.94-p.pieds[rang]*p.h).toFixed(3)+')';e.style.scale=sens+' 1'}
function animeSprite(e,a,t){const p=e._planche;let s=spritesVus.get(a.id);if(!s)spritesVus.set(a.id,s={x:a.x,y:a.y,bouge:-1e9,sens:1,geste:null,decale:Math.random()*1000});
 const dx=a.x-s.x;if(Math.abs(dx)+Math.abs(a.y-s.y)>1e-4){s.bouge=t;if(Math.abs(dx)>1e-3)s.sens=Math.sign(dx);s.x=a.x;s.y=a.y}
 const g=s.geste,duree=g&&(g.rang===BOND?620:520);if(g&&t-g.t>=duree)s.geste=null;
 if(!alive(a)||calmeVfx())poseSprite(e,p,IMMOBILE,0,s.sens);
 else if(s.geste)poseSprite(e,p,g.rang,Math.floor((t-g.t)/duree*SPRITE_COLS),s.sens);
 else if(t-s.bouge<150)poseSprite(e,p,MARCHE,Math.floor(t/90)%SPRITE_COLS,s.sens);
 else poseSprite(e,p,IMMOBILE,Math.floor((t+s.decale)/170)%SPRITE_COLS,s.sens)}
function spriteEl(p){const e=document.createElement('span');e.className='sprite';e._planche=p;e.style.cssText='width:calc(var(--token)*'+p.l.toFixed(3)+');height:calc(var(--token)*'+p.h.toFixed(3)+');background-image:url("'+p.src+'")';return e}
// Le socle d'un adversaire qui a sa planche ; vrai s'il est habillé. Déguisé, il garde l'image de son déguisement.
function habilleSprite(t,a){const k=!a.hero&&!a.deguise&&spriteDe(a),p=k&&planchePrete(k);if(!p)return false;
 const e=spriteEl(p);e._acteur=a.id;t.classList.add('avec-sprite');t.dataset.leve=p.leve;t.append(e);animeSprite(e,a,performance.now());return true}
{const l=document.getElementsByClassName('sprite'),image=t=>{requestAnimationFrame(image);if(!l.length)return;const t1=performance.now();
  for(const e of l){if(e._acteur){const a=trActeur(e._acteur);if(a)animeSprite(e,a,t1)}
   // L'aperçu de la fiche : les quatre rangées, l'une après l'autre.
   else poseSprite(e,e._planche,Math.floor(t1/1300)%SPRITE_RANGS,Math.floor(t1/110)%SPRITE_COLS,1)}};requestAnimationFrame(image)}
{const f=attack;attack=function(o={}){const a=actors[selected];if(a&&spriteDe(a)&&(trQui===a||!refusAttaque(a,activeAttack(a))))spriteJoue(a,MORSURE,actors[o&&o.vises?o.vises[0]:ciblesDe(a)[0]]);return f(o)}}
/* ---------- La fiche : le choix et son aperçu ---------- */
const champSprite=a=>{const v=spriteDe(a),l=[...new Set([...SPRITES,...(v?[v]:[])])].sort((x,y)=>x.localeCompare(y,'fr'));
 return '<div class="sprite-choix">'+sel('Planche de sprites','sprite',v,[['','Aucune'],...l.map(k=>[k,nomSprite(k)])])+'<span class="sprite-essai" id="sprite-essai" aria-hidden="true"></span></div>'};
function montreSpriteEssai(){const b=$('sprite-essai');if(!b)return;const k=$('actor-form').elements.sprite.value,p=k&&planchePrete(k);b.replaceChildren(...(p?[spriteEl(p)]:[]))}
