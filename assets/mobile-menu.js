!function(){"use strict";var e=!1,r=Date.now(),l=null;function t(){if(!e&&!(window.__next_f&&Date.now()-r<1400)){var _s=document.createElement("style");_s.textContent="@media (max-width:768px){.pm-header{display:none!important}.pm-mobile-bar{display:flex!important}}.pm-mobile-bar .pm-search-trigger,.pm-mobile-bar .pm-lang-switcher,.pm-mobile-bar #pm-lang-switcher,.pm-mobile-bar .pm-phone{display:none!important}";document.head.appendChild(_s);var t=document.querySelector(".pm-header");if(t&&(t.querySelector(".pm-nav")||t.querySelector(".pm-header-right")))if(document.querySelector(".pm-mobile-bar"))e=!0;else{e=!0;var n=t.querySelector(".pm-nav"),o=t.querySelector(".pm-header-right"),a=o?o.querySelector(".pm-phone"):null,i=o?o.querySelector(".pm-lang"):null,r=t.querySelector(".pm-logo"),s=t.querySelector(".pm-tagline");l=document.createElement("div");l.className="pm-mobile-bar";var m="",sealImg=t.querySelector(".pm-brand-seal"),sealHtml=sealImg?sealImg.outerHTML.replace("pm-brand-seal","pm-brand-seal pm-mobile-seal"):"";r&&(m='<div class="pm-mobile-brand"><a href="/vista-previa-web/" class="pm-mobile-logo notranslate" translate="no">'+sealHtml+r.innerHTML+"</a>"),s&&(m+='<div class="pm-mobile-tagline">'+s.textContent+"</div>"),m+="</div>",l.innerHTML=m+'<button class="pm-mobile-btn" aria-label="Abrir menu" aria-expanded="false"><span></span><span></span><span></span></button>',document.body.appendChild(l);var c=document.createElement("div");c.className="pm-mobile-overlay",document.body.appendChild(c);var d=document.createElement("div");d.className="pm-mobile-drawer";var p="";a&&(p+='<a href="'+(a.getAttribute("href")||"tel:")+'" class="pm-mobile-phone">'+a.textContent+"</a>"),n&&(p+='<div class="pm-mobile-section-label">Navegacion</div>',n.querySelectorAll(".pm-nav-item").forEach(function(e){var t=e.querySelector("a"),n=e.querySelector(".pm-dropdown"),o=e.classList.contains("pm-nav-egipto");if(n){var a=t?t.getAttribute("href"):"#",i=t?t.textContent.replace(/\s*▼\s*$/,"").trim():"";p+='<div class="pm-mobile-nav-item'+(o?" pm-mobile-egipto":"")+'">',p+='<a href="'+a+'" data-ts="1">'+i+' <span class="pm-mobile-arrow">▼</span></a>',p+='<div class="pm-mobile-submenu">',n.querySelectorAll("a").forEach(function(e){p+='<a href="'+e.getAttribute("href")+'">'+e.textContent+"</a>"}),p+="</div></div>"}else{var r=t?t.getAttribute("href"):"#",s=t?t.textContent.trim():"";p+='<div class="pm-mobile-nav-item'+(o?" pm-mobile-egipto":"")+'"><a href="'+r+'">'+s+"</a></div>"}})),i&&(p+='<div class="pm-mobile-section-label">Idioma</div><div class="pm-mobile-lang">',i.querySelectorAll("span, a").forEach(function(e){"A"===e.tagName?p+='<a href="'+e.getAttribute("href")+'"'+(e.getAttribute("target")?' target="'+e.getAttribute("target")+'"':"")+(e.getAttribute("rel")?' rel="'+e.getAttribute("rel")+'"':"")+">"+e.textContent+"</a>":p+="<span>"+e.textContent+"</span>"}),p+="</div>"),d.innerHTML=p,document.body.appendChild(d);var u=l.querySelector(".pm-mobile-btn");u.addEventListener("click",function(){u.classList.contains("pm-open")?v():(u.classList.add("pm-open"),c.classList.add("pm-open"),d.classList.add("pm-open"),u.setAttribute("aria-expanded","true"),document.body.style.overflow="hidden")}),c.addEventListener("click",v),d.querySelectorAll('[data-ts="1"]').forEach(function(e){e.addEventListener("click",function(t){t.preventDefault();var n=e.closest(".pm-mobile-nav-item"),o=n.querySelector(".pm-mobile-submenu");if(o){var a=o.classList.contains("pm-open");d.querySelectorAll(".pm-mobile-submenu.pm-open").forEach(function(e){e.classList.remove("pm-open")}),d.querySelectorAll(".pm-mobile-nav-item.pm-expanded").forEach(function(e){e.classList.remove("pm-expanded")}),a||(o.classList.add("pm-open"),n.classList.add("pm-expanded"))}})}),d.querySelectorAll('a:not([data-ts="1"])').forEach(function(e){e.addEventListener("click",function(){setTimeout(v,150)})}),document.addEventListener("keydown",function(e){"Escape"===e.key&&u.classList.contains("pm-open")&&v()}),window.addEventListener("resize",function(){window.innerWidth>768&&u.classList.contains("pm-open")&&v()})}}function updBar(){if(l)l.classList.toggle("pm-scrolled",window.scrollY>36)}window.addEventListener("scroll",updBar,{passive:!0}),updBar();function v(){u.classList.remove("pm-open"),c.classList.remove("pm-open"),d.classList.remove("pm-open"),u.setAttribute("aria-expanded","false"),document.body.style.overflow="",d.querySelectorAll(".pm-mobile-submenu.pm-open").forEach(function(e){e.classList.remove("pm-open")}),d.querySelectorAll(".pm-mobile-nav-item.pm-expanded").forEach(function(e){e.classList.remove("pm-expanded")})}}"loading"===document.readyState?document.addEventListener("DOMContentLoaded",function(){setTimeout(t,100),setTimeout(t,300),setTimeout(t,800),setTimeout(t,1500)}):(setTimeout(t,100),setTimeout(t,300),setTimeout(t,800),setTimeout(t,1500));var n=new MutationObserver(function(){!e&&document.querySelector(".pm-header")&&t()});document.body?n.observe(document.body,{childList:!0,subtree:!0}):document.addEventListener("DOMContentLoaded",function(){n.observe(document.body,{childList:!0,subtree:!0})})}();

;/* selector de idiomas movil: icono con desplegable (7 idiomas) */
(function(){
var SUPPORTED=['es','en','pt','fr','de','ru','ar'];
var FLAGS={es:'\uD83C\uDDEA\uD83C\uDDF8',en:'\uD83C\uDDEC\uD83C\uDDE7',pt:'\uD83C\uDDF5\uD83C\uDDF9',fr:'\uD83C\uDDEB\uD83C\uDDF7',de:'\uD83C\uDDE9\uD83C\uDDEA',ru:'\uD83C\uDDF7\uD83C\uDDFA',ar:'\uD83C\uDDF8\uD83C\uDDE6'};
var NAMES={es:'Espa\u00f1ol',en:'English',pt:'Portugu\u00eas',fr:'Fran\u00e7ais',de:'Deutsch',ru:'\u0420\u0443\u0441\u0441\u043a\u0438\u0439',ar:'\u0627\u0644\u0639\u0631\u0628\u064a\u0629'};
function curLang(){
if(window.PM_lang)return window.PM_lang;
var l=null;try{l=localStorage.getItem('pm_lang')}catch(e){}
if(!l)l=document.documentElement.getAttribute('lang')||'es';
return String(l).toLowerCase().slice(0,2);
}
function inj(){
var bar=document.querySelector('.pm-mobile-bar');
if(!bar||bar.querySelector('.pm-mbl-langsw'))return;
var cur=curLang();
var wrap=document.createElement('div');
wrap.className='pm-mbl-langsw';
wrap.style.cssText='position:relative;display:inline-flex;align-items:center;margin-left:auto;margin-right:6px;';
var btn=document.createElement('button');
btn.type='button';
btn.setAttribute('aria-label','Seleccionar idioma');
btn.setAttribute('aria-expanded','false');
btn.style.cssText='background:rgba(31,42,40,.6);border:1.5px solid #8a5f1a;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:1.05rem;line-height:1;color:#f6f1e7;display:flex;align-items:center;gap:3px;';
btn.innerHTML=(FLAGS[cur]||'\uD83C\uDF10')+' <span style="font-size:.65rem">\u25bc</span>';
var menu=document.createElement('div');
menu.setAttribute('role','menu');
menu.style.cssText='position:absolute;top:100%;right:0;margin-top:6px;background:#1f2a28;border:1.5px solid #8a5f1a;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.45);display:none;min-width:150px;z-index:99999;padding:4px 0;';
SUPPORTED.forEach(function(code){
var it=document.createElement('button');
it.type='button';
it.setAttribute('role','menuitem');
it.style.cssText='display:flex;align-items:center;gap:8px;width:100%;padding:8px 14px;background:none;border:none;color:'+(code===cur?'#c9a227':'#f6f1e7')+';cursor:pointer;font-size:.88rem;text-align:left;'+(code===cur?'font-weight:700;':'');
it.innerHTML=FLAGS[code]+' '+NAMES[code];
it.addEventListener('click',function(){
menu.style.display='none';
if(window.PM_setLang){window.PM_setLang(code);}
else{try{localStorage.setItem('pm_lang',code)}catch(e){}location.reload();}
});
menu.appendChild(it);
});
btn.addEventListener('click',function(e){
e.stopPropagation();
var open=menu.style.display==='block';
menu.style.display=open?'none':'block';
btn.setAttribute('aria-expanded',String(!open));
});
document.addEventListener('click',function(e){
if(!wrap.contains(e.target)){menu.style.display='none';btn.setAttribute('aria-expanded','false');}
});
wrap.appendChild(btn);
wrap.appendChild(menu);
var burger=bar.querySelector('.pm-burger,.pm-menu-btn,button');
bar.insertBefore(wrap,burger||null);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(inj,400)});
else setTimeout(inj,400);
})();
