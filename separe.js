/* Amertume Active Online et Amertume Online sont servis par la même adresse (valentindrouet-dev.github.io) : le navigateur leur
   donne le même stockage. Tout ce qu'AAO range sur l'appareil porte donc « aao » ; rien d'« amertume- » n'est jamais écrit d'ici.
   À la première ouverture, les réglages et les notes d'Amertume Online sont recopiés, sans y toucher ; la partie, elle, est
   recopiée par copiePartieAO (editor.js). Ni table en ligne, ni brouillard de table, ni rapports d'erreurs. */
'use strict';
try{if(!localStorage.getItem('aao-copie')){
 const PAS=['amertume-table','amertume-table-siege','amertume-brouillard','amertume-erreurs','amertume-session-marque','amertume-images-menage','amertume-tirage-depart'];
 for(const k of Object.keys(localStorage)){if(!/^amertume[-:]/.test(k)||PAS.includes(k))continue;
  const n='aao'+k.slice(8);try{if(localStorage.getItem(n)===null)localStorage.setItem(n,localStorage.getItem(k))}catch(e){}}
 localStorage.setItem('aao-copie','1')}}catch(e){}
