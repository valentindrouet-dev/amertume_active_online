/* ---------- v1.627 — Des sprites animés à la place des tokens ----------
   Une planche par adversaire, choisie dans sa fiche (Bestiaire). Le format : img/sprites/<nom>.webp, fond transparent, cases carrées,
   tourné vers la droite, une rangée par mouvement — immobile, marche, attaque, bond, mort — et autant d'images qu'on veut par rangée
   (12 conseillées). La première image de la seconde moitié d'une attaque ou d'un bond est celle de l'impact. Les pieds et la taille se
   mesurent sur l'image. Les premières planches, de six images et sans rangée de mort, marchent encore. */
'use strict';
const SPRITES=['loup'],IMMOBILE=0,MARCHE=1,MORSURE=2,BOND=3,MORT=4;
// Le coup se voit 90 ms après son lancer (élan du socle) ; l'animal prend son élan avant, et une foulée vaut une longueur de corps.
const SPRITE_COUP=90,SPRITE_ELAN=260,SPRITE_RETOUR=420,SPRITE_FOULEE=1.7,SPRITE_SOUFFLE=2400,SPRITE_CHUTE=900;
const nomSprite=k=>{const t=String(k).replace(/[-_]+/g,' ');return t.charAt(0).toUpperCase()+t.slice(1)};
/* La mesure d'une planche, une fois : sous quelle ligne posent les pieds de chaque rangée, et l'échelle qui donne au corps immobile
   1,7 socle de large, 1,6 de haut au plus. « null » tant que l'image arrive, « false » si elle manque : le portrait reste. */
const spritesLus=new Map();
// Cinq rangées si les cases y sont carrées, quatre sinon.
const grilleSprite=(w,h)=>{const rangs=Number.isInteger(w*5/h)?5:4;return {rangs,cols:Math.max(1,Math.round(w*rangs/h))}};
function planchePrete(k){if(!spritesLus.has(k)){spritesLus.set(k,null);const im=new Image();im.onerror=()=>spritesLus.set(k,false);
  im.onload=()=>{const {rangs,cols}=grilleSprite(im.naturalWidth,im.naturalHeight),l=Math.round(im.naturalWidth/cols/2),h=Math.round(im.naturalHeight/rangs/2),W=l*cols,c=document.createElement('canvas');c.width=W;c.height=h*rangs;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,W,c.height);const d=g.getImageData(0,0,W,c.height).data,pieds=[];let x0=l,x1=0,y0=h;
   for(let r=0;r<rangs;r++){let bas=0;for(let y=0;y<h;y++)for(let x=0;x<W;x++)if(d[((r*h+y)*W+x)*4+3]>60){bas=y+1;if(r===IMMOBILE){x0=Math.min(x0,x%l);x1=Math.max(x1,x%l+1);y0=Math.min(y0,y)}}pieds.push(bas/h)}
   const ratio=h/l,large=Math.max(.1,(x1-x0)/l),haut=Math.max(.1,pieds[0]-y0/h),k1=Math.min(1.7/large,1.6/(haut*ratio));
   spritesLus.set(k,{src:im.src,rangs,cols,l:k1,h:k1*ratio,pieds,leve:Math.max(0,haut*k1*ratio-.94)});render();montreSpriteEssai()};
  im.src=imgUrl('sprites/'+k+'.webp')}
 return spritesLus.get(k)||null}
// Ce que chacun fait, gardé d'un rendu à l'autre : les socles se refont, pas leur mouvement.
const spritesVus=new Map();
const versSprite=(s,dx)=>{if(Math.abs(dx)>.2){s.sens=Math.sign(dx);s.cap=.3*s.sens}};
// Le coup part : sa morsure, déjà lancée en vue de lui, continue ; sinon elle part ici, vite. Dans l'élan d'une course, c'est un bond.
function spriteJoue(a,rang,cible){if(!a||!spriteDe(a))return;const s=spritesVus.get(a.id);if(!s)return;const t=performance.now(),g=s.geste;
 if(cible)versSprite(s,cible.x-a.x);
 if(g&&!g.parti&&rang===MORSURE){g.parti=true;g.impact=t+SPRITE_COUP;return}
 s.geste={rang:rang===MORSURE&&t-s.bouge<600?BOND:rang,t,impact:t+SPRITE_COUP,parti:true}}
function poseSprite(e,p,rang,image,sens,sy=1,flou=''){const cle=rang+'|'+image+'|'+sens+'|'+sy.toFixed(4)+flou;if(e._pose===cle)return;e._pose=cle;
 e.style.backgroundPosition=image/Math.max(1,p.cols-1)*100+'% '+rang/(p.rangs-1)*100+'%';e.style.top='calc(var(--token)*'+(.94-p.pieds[rang]*p.h).toFixed(3)+')';
 e.style.transformOrigin='50% '+(p.pieds[rang]*100).toFixed(1)+'%';e.style.scale=sens+' '+sy;e.style.filter=flou}
// Les images d'un geste : la première moitié jusqu'à l'impact, la seconde après. « -1 » : fini.
function imageGeste(g,t,cols){const m=cols>>1;if(t<g.impact)return Math.min(m-1,Math.floor((t-g.t)/Math.max(1,g.impact-g.t)*m));
 const k=m+Math.floor((t-g.impact)/SPRITE_RETOUR*(cols-m));return k<cols?k:-1}
function animeSprite(e,a,t,size=mapSize()){const p=e._planche,mort=!alive(a);let s=spritesVus.get(a.id);
 if(!s)spritesVus.set(a.id,s={x:a.x,y:a.y,t,bouge:-1e9,sens:1,cap:.3,v:0,pas:0,geste:null,mort:mort?-1e9:0,decale:Math.random()*SPRITE_SOUFFLE});
 const dt=t-s.t;if(dt>=1){const u=tokenPx(),d=metres(s,a,size,u),k=tokenOf(a)/u||1,dx=(a.x-s.x)/100*size.width/u;s.t=t;s.x=a.x;s.y=a.y;
  // Un saut de place n'est pas une foulée. La vitesse se lisse, et l'on ne se retourne qu'après un vrai pas de l'autre côté : une bousculade ne fait plus trembler.
  if(d<2){s.pas+=d/k;s.v+=(d/dt*1000-s.v)*(1-Math.exp(-dt/60));s.cap=Math.max(-.3,Math.min(.3,s.cap+dx));if(Math.abs(s.cap)>=.25)s.sens=Math.sign(s.cap)}
  if(s.v>.4)s.bouge=t}
 if(mort){s.geste=null;if(!s.mort)s.mort=t;const q=calmeVfx()?1:Math.min(1,(t-s.mort)/SPRITE_CHUTE);
  if(p.rangs>MORT)poseSprite(e,p,MORT,Math.min(p.cols-1,Math.floor(q*p.cols)),s.sens);
  // shortcut: une planche sans rangée de mort montre l'animal ramassé, qui s'affaisse et se grise ; une planche à cinq rangées l'évite.
  else poseSprite(e,p,BOND,1,s.sens,1-.35*q,'grayscale('+q.toFixed(2)+') brightness('+(1-.35*q).toFixed(2)+')');return}
 s.mort=0;if(calmeVfx())return poseSprite(e,p,IMMOBILE,0,s.sens);
 if(!s.geste&&trM&&!trM.enPause){const l=trM.lire(a.id),reste=l&&l.cible?(1-l.cadenceProgres)*l.cadence*1000:0;
  if(reste>0&&reste+SPRITE_COUP<=SPRITE_ELAN&&s.v<.4&&trM.auContact(a.id,l.cible)){s.geste={rang:MORSURE,t,impact:t+reste+SPRITE_COUP,parti:false};const c=trActeur(l.cible);if(c)versSprite(s,c.x-a.x)}}
 // Un élan que le coup n'a pas suivi s'abandonne.
 if(s.geste&&!s.geste.parti&&t>s.geste.impact+60)s.geste=null;
 const i=s.geste?imageGeste(s.geste,t,p.cols):-1;if(i<0)s.geste=null;
 if(i>=0)poseSprite(e,p,s.geste.rang,i,s.sens);
 else if(s.v>.4)poseSprite(e,p,MARCHE,Math.floor(s.pas/SPRITE_FOULEE*p.cols)%p.cols,s.sens);
 // Les premières planches ont été redessinées image par image : au repos leur fourrure scintille. Une seule image, qui respire.
 else if(p.cols<8)poseSprite(e,p,IMMOBILE,0,s.sens,Math.round((1+.012*Math.sin((t+s.decale)/SPRITE_SOUFFLE*2*Math.PI))*2000)/2000);
 else poseSprite(e,p,IMMOBILE,Math.floor((t+s.decale)/SPRITE_SOUFFLE*p.cols)%p.cols,s.sens)}
function spriteEl(p){const e=document.createElement('span');e.className='sprite';e._planche=p;e.style.cssText='width:calc(var(--token)*'+p.l.toFixed(3)+');height:calc(var(--token)*'+p.h.toFixed(3)+');background-image:url("'+p.src+'");background-size:'+p.cols*100+'% '+p.rangs*100+'%';return e}
// Le socle d'un adversaire qui a sa planche ; vrai s'il est habillé. Déguisé, il garde l'image de son déguisement. Le même élément sert à chaque rendu : refait, il clignotait.
const spritesEls=new Map();
function habilleSprite(t,a){const k=!a.hero&&!a.deguise&&spriteDe(a),p=k&&planchePrete(k);if(!p)return false;
 let e=spritesEls.get(a.id);if(!e||e._planche!==p){e=spriteEl(p);e._acteur=a.id;spritesEls.set(a.id,e)}
 t.classList.add('avec-sprite');t.dataset.leve=p.leve;t.append(e);animeSprite(e,a,performance.now());return true}
{const l=document.getElementsByClassName('sprite'),image=t=>{requestAnimationFrame(image);if(!l.length)return;const t1=performance.now(),size=mapSize();
  for(const e of l){const p=e._planche;if(e._acteur){const a=trActeur(e._acteur);if(a)animeSprite(e,a,t1,size)}
   // L'aperçu de la fiche : les rangées, l'une après l'autre.
   else poseSprite(e,p,Math.floor(t1/1500)%p.rangs,Math.floor(t1%1500/1500*p.cols*(Math.floor(t1/1500)%p.rangs===MARCHE?2:1))%p.cols,1)}};requestAnimationFrame(image)}
{const f=attack;attack=function(o={}){const a=actors[selected];if(a&&spriteDe(a)&&(trQui===a||!refusAttaque(a,activeAttack(a))))spriteJoue(a,MORSURE,actors[o&&o.vises?o.vises[0]:ciblesDe(a)[0]]);return f(o)}}
/* ---------- La fiche : le choix et son aperçu ---------- */
const champSprite=a=>{const v=spriteDe(a),l=[...new Set([...SPRITES,...(v?[v]:[])])].sort((x,y)=>x.localeCompare(y,'fr'));
 return '<div class="sprite-choix">'+sel('Planche de sprites','sprite',v,[['','Aucune'],...l.map(k=>[k,nomSprite(k)])])+'<span class="sprite-essai" id="sprite-essai" aria-hidden="true"></span></div>'};
function montreSpriteEssai(){const b=$('sprite-essai');if(!b)return;const k=$('actor-form').elements.sprite.value,p=k&&planchePrete(k);b.replaceChildren(...(p?[spriteEl(p)]:[]))}
