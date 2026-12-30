/* pm-no-autoscroll: evitar restauracion automatica de scroll al entrar/recargar */
(function(){
  try{if('scrollRestoration' in history)history.scrollRestoration='manual';}catch(e){}
  /* ScrollTrigger resetea scrollRestoration a "auto" en cada refresh: re-asegurar */
  setInterval(function(){
    try{if('scrollRestoration' in history&&history.scrollRestoration!=='manual')history.scrollRestoration='manual';}catch(e){}
  },1500);
  function isAnchorNav(){
    try{
      if(location.hash&&location.hash.length>1)return true;
      var v=sessionStorage.getItem('pm-h');
      if(v){var p=v.split('|'),ts=+p[1]||0;if(Date.now()-ts<60000)return true;}
    }catch(e){}
    return false;
  }
  if(isAnchorNav())return;
  try{window.scrollTo({top:0,left:0,behavior:"instant"});}catch(e){window.scrollTo(0,0);}
  var cancel=false;
  ['wheel','touchmove','keydown'].forEach(function(ev){
    window.addEventListener(ev,function(){cancel=true;clearInterval(iv);},{passive:true,once:true});
  });
  var t0=Date.now();
  var iv=setInterval(function(){
    if(cancel||isAnchorNav()){clearInterval(iv);return;}
    if(window.scrollY!==0){try{window.scrollTo({top:0,left:0,behavior:"instant"});}catch(e){window.scrollTo(0,0);}}
    if(Date.now()-t0>8000)clearInterval(iv);
  },100);
})();

/* Piramicasa — Content overrides
 * Aplica los cambios de texto que la clienta guarda desde el panel /admin
 * (Decap CMS -> content/overrides.json -> commit -> GitHub Pages).
 * Para cada item {original, es, en, pt, fr, de, ru, ar}:
 *   - en español: el texto "original" se sustituye por "es"
 *   - en otro idioma: si el item trae traducción, se sustituye la versión
 *     traducida actual (o el original si no la tenía); si no la trae,
 *     se conserva la traducción antigua.
 */
(function(){
  'use strict';
  var URL = '/content/overrides.json';
  var SKIP = ['SCRIPT','STYLE','NOSCRIPT','CODE','PRE','TEXTAREA','INPUT'];
  var data = null;
  var mapCache = null;

  function lang(){
    var l = null;
    try { l = localStorage.getItem('pm_lang'); } catch(e){}
    if(!l) l = document.documentElement.getAttribute('lang') || 'es';
    return String(l).toLowerCase().slice(0,2);
  }

  function buildMap(){
    var L = lang();
    var dict = (window.PM_I18N && window.PM_I18N[L]) || {};
    var m = {};
    (data.items || []).forEach(function(it){
      if(!it || !it.original) return;
      var val = null;
      if(L === 'es'){
        val = it.es || null;
        if(val) m[it.original] = val;
      } else {
        // en otros idiomas solo aplicamos si el item trae traducción propia
        if(it[L]){
          val = it[L];
          m[dict[it.original] || it.original] = val;  // texto traducido actual -> nuevo
          m[it.original] = val;                        // por si no estaba traducido
        }
      }
    });
    return m;
  }

  var applying = false;
  function apply(){
    if(!data || applying) return;
    applying = true;
    try{
    if(!mapCache || mapCache.lang !== lang()) mapCache = {lang: lang(), m: buildMap()};
    var M = mapCache.m;
    var keys = Object.keys(M).sort(function(a,b){return b.length-a.length});
    if(!keys.length) return;
    var LETTER = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñÀ-öø-ÿА-яЁё]/;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function(node){
        var p = node.parentNode;
        if(!p || SKIP.indexOf(p.tagName) !== -1) return NodeFilter.FILTER_REJECT;
        if(p.closest && p.closest('#pm-consent,#pm-lang-menu,.pm-logo,.pm-mobile-logo,.pm-brand-link,.pm-brand-seal,[translate="no"],.notranslate,[data-pm-edit]')) return NodeFilter.FILTER_REJECT;
        if(!node.textContent.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var node;
    while(node = walker.nextNode()){
      var t = node.textContent;
      var trimmed = t.trim();
      if(M[trimmed]){ node.textContent = t.replace(trimmed, M[trimmed]); continue; }
      for(var i=0;i<keys.length;i++){
        var k = keys[i];
        if(k.length < 12 || M[k] === k) continue;
        if(t.indexOf(M[k]) !== -1) continue;   // el nodo ya contiene el reemplazo: no duplicar
        var idx = t.indexOf(k);
        if(idx === -1) continue;
        var before = idx>0 ? t.charAt(idx-1) : ' ';
        var after = idx+k.length < t.length ? t.charAt(idx+k.length) : ' ';
        if(!LETTER.test(before) && !LETTER.test(after)){
          node.textContent = t.substring(0, idx) + M[k] + t.substring(idx+k.length);
          break;
        }
      }
    }
    } finally { applying = false; }
  }

  var timer = null;
  function schedule(){
    if(timer) clearTimeout(timer);
    timer = setTimeout(apply, 120);
  }

  /* modo edición visual: si la clienta abrió la web desde el panel
   * (?pm_edit=1, flag en sessionStorage, o handoff localStorage
   * de un solo uso), cargar edit-mode.js */
  try {
    var editOn = sessionStorage.getItem('pm-edit') === '1' ||
      localStorage.getItem('pm-edit') === '1' ||
      (typeof URLSearchParams !== 'undefined' && new URLSearchParams(location.search).has('pm_edit'));
    var hand = null;
    try { hand = localStorage.getItem('pm-edit-handoff'); } catch(e1){}
    if (hand) {
      try { localStorage.removeItem('pm-edit-handoff'); } catch(e1){}
      try {
        var h = JSON.parse(hand);
        if (h && (h.t || h.p) && Date.now() - h.ts < 300000) {
          if (h.t) sessionStorage.setItem('pm-admin-token', h.t);
          if (h.p) sessionStorage.setItem('pm-admin-pw', h.p);
          sessionStorage.setItem('pm-edit', '1');
          editOn = true;
        }
      } catch(e1){}
    }
    if (editOn) {
      try { sessionStorage.setItem('pm-edit', '1'); } catch(e2){}
      try { localStorage.setItem('pm-edit', '1'); } catch(e2){}
      var es = document.createElement('script');
      es.src = '/assets/edit-mode.js?v=20261222e';
      es.defer = true;
      (document.body || document.documentElement).appendChild(es);
    }
  } catch(e){}

  fetch(URL, {cache:'no-store'})
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(j){
      data = j || {items:[]};
      if(document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded', apply);
      }
      apply();
      var deb;
      var obs = new MutationObserver(function(){
        if(applying) return;   // mutaciones propias de apply(): ignorar
        clearTimeout(deb); deb = setTimeout(schedule, 300);
      });
      obs.observe(document.documentElement, {childList:true, subtree:true});
      // re-apply when language changes (i18n reloads page, but keep safe)
      var orig = window.PM_setLang;
      window.PM_setLang = function(){ mapCache = null; if(orig) return orig.apply(this, arguments); };
    })
    .catch(function(){ /* sin overrides: nada que hacer */ });
})();

/* pm-hash-scroll v4 */
(function(){
var cur=null,lastHash="";
function offY(){var h=document.querySelector(".pm-header")||document.querySelector("header");return ((h&&h.offsetHeight)||80)+14}
function fixUrl(id){
  try{
    if(location.hash==="#"+id)return;
    history.replaceState(history.state,"",location.pathname+location.search+"#"+id);
  }catch(e){}
}
function np(p){return (p||"").replace(/\/index\.html$/i,"").replace(/\/+$/,"")||"/"}
function watch(id,path){
  if(!id)return;
  if(cur){cur.stop=true;cur=null}
  var w={stop:false};cur=w;
  var stable=0,n=0,urlDone=false,tabDone=false;
  w.selfAt=0;
  var onScroll=function(){if(Date.now()-(w.selfAt||0)>750)cancel()};
  function cancel(){w.stop=true;window.removeEventListener("scroll",onScroll)}
  window.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("wheel",cancel,{once:true,passive:true});
  window.addEventListener("touchmove",cancel,{once:true,passive:true});
  window.addEventListener("pointerdown",cancel,{once:true,passive:true});
  window.addEventListener("keydown",cancel,{once:true});
  var t=setInterval(function(){
    if(w.stop||++n>60){clearInterval(t);if(cur===w)cur=null;return}
    if(path&&np(location.pathname)!==np(path)){w.stop=true;clearInterval(t);if(cur===w)cur=null;return}
    var el=document.getElementById(id);
    if(!el)return;
    if(!urlDone){urlDone=true;fixUrl(id)}
    if(id==="productos"&&!tabDone){
      try{
        var v=sessionStorage.getItem("pm-tab");
        if(v){
          sessionStorage.removeItem("pm-tab");
          var p=v.split("|"),n=+p[0],ts=+p[1]||0;
          if(Date.now()-ts<60000){
            var btns=el.querySelectorAll(".pm-tabs .pm-tab, .pm-tabs button");
            if(btns&&btns[n]){btns[n].click();tabDone=true}
          }else tabDone=true;
        }else tabDone=true;
      }catch(e){tabDone=true}
    }
    var anchor=el.querySelector(".pm-label")||el.querySelector("h1,h2")||el;
    var ty=0;
    try{var m=getComputedStyle(anchor).transform;if(m&&m!=="none")ty=(new DOMMatrixReadOnly(m)).m42||0}catch(e){}
    var d=anchor.getBoundingClientRect().top-ty-offY();
    if(Math.abs(d)>24){
      stable=0;
      w.selfAt=Date.now();
      try{window.scrollTo({top:anchor.getBoundingClientRect().top-ty+window.scrollY-offY(),behavior:"smooth"})}
      catch(e){el.scrollIntoView();w.selfAt=Date.now()}
    }
    else if(++stable>=4&&n>=20){clearInterval(t);if(cur===w)cur=null}
  },300);
}
function pendingFlag(){
  var r=null;
  try{
    var v=sessionStorage.getItem("pm-h");
    if(v){
      sessionStorage.removeItem("pm-h");
      var p=v.split("|"),ts=+p[1]||0;
      if(Date.now()-ts<60000)r={id:p[0],path:p[2]||""};
    }
  }catch(e){}
  return r;
}
function checkHash(){
  var h="";try{h=decodeURIComponent(location.hash||"")}catch(e){}
  if(h.length<2){
    var pf=pendingFlag();
    if(pf&&pf.id&&pf.id!==lastHash&&(!pf.path||np(location.pathname)===np(pf.path))){
      lastHash="#"+pf.id;watch(pf.id,pf.path)
    }
    return;
  }
  if(h===lastHash)return;
  lastHash=h;watch(h.slice(1));
}
window.addEventListener("hashchange",checkHash);
window.addEventListener("popstate",function(){lastHash="";setTimeout(checkHash,80);setTimeout(checkHash,600)});
window.addEventListener("load",function(){setTimeout(checkHash,150)});
document.addEventListener("click",function(e){
  var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;
  if(!a)return;
  var h="";
  try{h=a.hash||""}catch(_){}
  if(!h){var g=a.getAttribute("href")||"";var i=g.indexOf("#");if(i>-1)h=g.slice(i)}
  if(h.length<2)return;
  var id="";try{id=decodeURIComponent(h.slice(1))}catch(_){id=h.slice(1)}
  if(!id)return;
  lastHash="#"+id;
  var tp="";
  try{tp=new URL(a.getAttribute("href"),location.href).pathname||location.pathname}catch(_){tp=location.pathname}
  try{sessionStorage.setItem("pm-h",id+"|"+Date.now()+"|"+tp)}catch(_){}
  if(id==="productos"){
    try{
      var nm=(a.textContent||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").trim();
      var mt={"camas piramidales":0,"piramides menores":1,"casas y bungalows":2,"piramide jardin":3,"piramide faraday":2,"piramascota":4};
      if(mt[nm]!=null)sessionStorage.setItem("pm-tab",mt[nm]+"|"+Date.now());
    }catch(_){}
  }
  setTimeout(function(){watch(id,tp)},120);
  setTimeout(function(){watch(id,tp)},700);
},true);
setInterval(checkHash,400);
if(location.hash)setTimeout(checkHash,200);
})();

/* pm-st-refresh: recalcular triggers de scroll cuando el layout se asienta */
(function(){
  var last=0;
  function kick(){
    var n=Date.now();if(n-last<400)return;last=n;
    try{window.dispatchEvent(new Event("resize"))}catch(e){}
  }
  window.addEventListener("load",function(){
    [300,900,2000,4000,7000].forEach(function(m){setTimeout(kick,m)});
  });
  document.addEventListener("load",function(e){
    if(e.target&&e.target.tagName&&/^(IMG|IFRAME|VIDEO)$/.test(e.target.tagName))kick();
  },true);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){setTimeout(kick,60)});
  if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener("loadingdone",kick);
})();

/* === pm-logo-rays v2: resplandor volumetrico que nace de las letras doradas del logo (WebGL2) === */
(function(){
function pmLogoRaysInit(){
  try{
    var hero=document.querySelector('.pm-hero');
    var label=hero&&hero.querySelector('.pm-hero-label');
    if(!label||label.dataset.logoRaysDone)return;
    label.dataset.logoRaysDone='1';
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;

    var cv=document.createElement('canvas');
    var gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});
    if(!gl)return;
    cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
    if(getComputedStyle(hero).position==='static')hero.style.position='relative';
    var dpr=Math.min(devicePixelRatio||1,1.5);

    /* caja exacta del logo a partir del computado del ::before (todo resuelto en px) */
    function medirCaja(){
      var cs=getComputedStyle(label,'::before');
      var w=parseFloat(cs.width),h=parseFloat(cs.height),bot=parseFloat(cs.bottom);
      if(!w||!h||!isFinite(bot))return null;
      var labR=label.getBoundingClientRect();
      var heroR=hero.getBoundingClientRect();
      var cxm=(labR.left+labR.right)/2;
      var bottomY=labR.bottom-bot;
      return {x:cxm-w/2-heroR.left, y:bottomY-h-heroR.top, w:w, h:h,
              W:Math.round(heroR.width), H:Math.round(heroR.height)};
    }

    var img=new Image();
    var imgOk=false;
    img.onload=function(){imgOk=true;arranque();};
    img.onerror=function(){};
    img.src='/assets/piramicasa-brand-static.svg?v=2';

    function arranque(){
      try{
        var c0=medirCaja();
        if(!c0||c0.W<10||c0.H<10)return;
        cv.width=c0.W*dpr;cv.height=c0.H*dpr;
        hero.appendChild(cv);

        /* mascara: el svg dibujado en su posicion exacta dentro del hero */
        var tc=document.createElement('canvas');
        var tex=gl.createTexture();
        function rebuildMask(){
          var c=medirCaja();
          if(!c)return null;
          if(Math.round(c.W*dpr)!==cv.width||Math.round(c.H*dpr)!==cv.height){
            cv.width=Math.round(c.W*dpr);cv.height=Math.round(c.H*dpr);
            gl.viewport(0,0,cv.width,cv.height);
            gl.uniform2f(gl.getUniformLocation(prog,'uRes'),cv.width,cv.height);
          }
          tc.width=cv.width;tc.height=cv.height;
          var tx=tc.getContext('2d');
          tx.scale(dpr,dpr);
          tx.drawImage(img,c.x,c.y,c.w,c.h);
          gl.bindTexture(gl.TEXTURE_2D,tex);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tc);
          return c;
        }

        var vs='#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0,1);}';
        var fs='#version 300 es\nprecision highp float;in vec2 uv;out vec4 o;\n'
          +'uniform sampler2D uTex;uniform vec2 uRes,uC;uniform vec4 uB;\n'
          +'uniform float uWipe,uRay;\n'
          +'float ign(vec2 px){return fract(52.9829189*fract(dot(px,vec2(0.06711056,0.00583715))));}\n'
          +'float actT(vec2 c){\n'
          +'  float nx=(c.x-uB.x)/max(uB.y-uB.x,0.001);\n'
          +'  float f=mix(-0.30,1.30,uWipe);\n'
          +'  return 1.0-smoothstep(f-0.22,f+0.04,nx);\n'
          +'}\n'
          +'float mask(vec2 c){return texture(uTex,c).a*actT(c);}\n'
          +'void main(){\n'
          +'  vec2 delta=uv-uC;\n'
          +'  vec2 d=delta/110.0;\n'
          +'  vec2 sc=uv-d*ign(gl_FragCoord.xy);\n'
          +'  float dec=1.0,rays=0.0;\n'
          +'  for(int i=0;i<110;i++){\n'
          +'    sc-=d;\n'
          +'    rays+=mask(clamp(sc,0.0,1.0))*dec;\n'
          +'    dec*=0.928;\n'
          +'  }\n'
          +'  rays/=110.0;\n'
          +'  vec3 col=vec3(1.0,0.93,0.72);\n'
          +'  float selfL=texture(uTex,uv).a*actT(uv);\n'
          +'  float L=rays*1.15*uRay+selfL*1.35*uRay;\n'
          +'  L=min(L,1.0);\n'
          +'  o=vec4(col*L,L);\n'
          +'}';
        function sh(t,src){var x=gl.createShader(t);gl.shaderSource(x,src);gl.compileShader(x);return x;}
        var prog=gl.createProgram();
        gl.attachShader(prog,sh(gl.VERTEX_SHADER,vs));
        gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,fs));
        gl.linkProgram(prog);
        if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){cv.remove();return;}
        gl.useProgram(prog);
        var buf=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
        var loc=gl.getAttribLocation(prog,'p');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);

        /* medir y montar la mascara en cada ciclo: la entrada/rotaciones nunca desalinean */
        var c=rebuildMask();
        if(!c){cv.remove();return;}
        function aplicarGeom(cc){
          var cx=(cc.x+cc.w/2)/cc.W,cy=(cc.y+cc.h/2)/cc.H;
          gl.uniform2f(gl.getUniformLocation(prog,'uC'),cx,1.0-cy);
          gl.uniform4f(gl.getUniformLocation(prog,'uB'),cc.x/cc.W,(cc.x+cc.w)/cc.W,1.0-(cc.y+cc.h)/cc.H,1.0-cc.y/cc.H);
        }
        gl.viewport(0,0,cv.width,cv.height);
        gl.uniform2f(gl.getUniformLocation(prog,'uRes'),cv.width,cv.height);
        aplicarGeom(c);
        gl.clearColor(0,0,0,0);

        /* ciclo: barrido de 2.6s cada 7s */
        var DUR=2600,CICLO=7000,start=performance.now();
        function ss(a,b,x){var t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
        var cleared=false,cicloActual=-1,ultimaMed=null;
        function loop(now){
          if(!document.body.contains(cv))return;
          var tc2=now-start;
          var numCiclo=Math.floor(tc2/CICLO);
          var enCiclo=tc2%CICLO;
          if(tc2>=DUR){
            gl.clear(gl.COLOR_BUFFER_BIT);
            setTimeout(function(){if(cv.parentNode)cv.parentNode.removeChild(cv);},200);
            return;
          }
          /* re-medir cada frame del barrido: scroll/entrada/resize nunca desalinean */
          var cmed=medirCaja();
          if(cmed&&(!ultimaMed||Math.abs(cmed.x-ultimaMed.x)>0.5||Math.abs(cmed.y-ultimaMed.y)>0.5||Math.abs(cmed.w-ultimaMed.w)>0.5||Math.abs(cmed.h-ultimaMed.h)>0.5||cmed.W!==ultimaMed.W||cmed.H!==ultimaMed.H)){
            ultimaMed=cmed;
            var nc=rebuildMask();
            if(nc)aplicarGeom(nc);
          }
          cleared=false;
          var t=enCiclo/DUR;
          var wipe=ss(0,0.62,t);
          var ray=ss(0.02,0.20,t)*(1.0-ss(0.62,0.97,t));
          gl.uniform1f(gl.getUniformLocation(prog,'uWipe'),wipe);
          gl.uniform1f(gl.getUniformLocation(prog,'uRay'),ray);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLES,0,6);
          requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
      }catch(e){}
    }
  }catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(pmLogoRaysInit,300)});
else setTimeout(pmLogoRaysInit,300);
var pmLogoRaysTries=0;var pmLogoRaysIv=setInterval(function(){
  pmLogoRaysTries++;
  if(!document.querySelector('.pm-hero-label[data-logo-rays-done]'))pmLogoRaysInit();
  if(pmLogoRaysTries>5||document.querySelector('.pm-hero-label[data-logo-rays-done]'))clearInterval(pmLogoRaysIv);
},1000);
})();

;window.pmGoTab=function(k){setTimeout(function(){var ts=document.querySelectorAll(".pm-tab");for(var i=0;i<ts.length;i++){if(ts[i].textContent.toLowerCase().indexOf(k.toLowerCase())>=0){ts[i].click();break}}},450)};

/* enlaces a #productos: activar pestaña correcta segun el texto del enlace */
document.addEventListener('click', function(ev){
  var a = ev.target && ev.target.closest ? ev.target.closest('a[href="#productos"]') : null;
  if(!a) return;
  var txt = (a.textContent || '').trim().toLowerCase().replace(/\s+/g,' ');
  if(!txt || txt.length < 4) return;
  setTimeout(function(){
    var tabs = document.querySelectorAll('.pm-tab');
    var mejor = null;
    for(var i = 0; i < tabs.length; i++){
      var tt = tabs[i].textContent.trim().toLowerCase().replace(/\s+/g,' ');
      if(txt === tt){ mejor = tabs[i]; break }
      if(!mejor && (txt.indexOf(tt) >= 0 || tt.indexOf(txt) >= 0)) mejor = tabs[i];
    }
    if(mejor) mejor.click();
  }, 480);
}, true);
