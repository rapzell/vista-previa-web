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
  var URL = '/vista-previa-web/content/overrides.json';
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
        if (h && h.t && Date.now() - h.ts < 300000) {
          sessionStorage.setItem('pm-admin-token', h.t);
          sessionStorage.setItem('pm-edit', '1');
          editOn = true;
        }
      } catch(e1){}
    }
    if (editOn) {
      try { sessionStorage.setItem('pm-edit', '1'); } catch(e2){}
      try { localStorage.setItem('pm-edit', '1'); } catch(e2){}
      var es = document.createElement('script');
      es.src = '/vista-previa-web/assets/edit-mode.js?v=20261222e';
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

/* === pm-hero-rays v1: rayos de luz volumetricos que nacen de las letras (WebGL2) === */
(function(){
function pmRaysInit(){
  try{
    var hero=document.querySelector('.pm-hero');
    var h1=hero&&hero.querySelector('h1');
    if(!h1||h1.dataset.raysDone)return;
    /* no medir hasta que la animacion de entrada termine (transform estable) */
    var tr=getComputedStyle(h1).transform;
    var estable=(tr==='none'||tr==='matrix(1, 0, 0, 1, 0, 0)');
    var re=parseInt(h1.dataset.raysRetries||'0',10);
    if(!estable&&re<24){
      h1.dataset.raysRetries=String(re+1);
      setTimeout(pmRaysInit,120);
      return;
    }
    h1.dataset.raysDone='1';
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    var cv=document.createElement('canvas');
    var gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});
    if(!gl)return;

    /* --- medir posiciones reales de cada fragmento de texto del h1 --- */
    function medir(){
      var segs=[];
      var walker=document.createTreeWalker(h1,NodeFilter.SHOW_TEXT);
      var heroR=hero.getBoundingClientRect();
      var n;
      while(n=walker.nextNode()){
        if(!n.textContent.trim())continue;
        var st=getComputedStyle(n.parentElement);
        var font=st.fontStyle+' '+st.fontWeight+' '+st.fontSize+' '+st.fontFamily;
        var fs=parseFloat(st.fontSize);
        /* sonda inline-block: su borde inferior queda exactamente en la linea base */
        var blOff=fs*0.8;
        try{
          var probe=document.createElement('span');
          probe.style.cssText='display:inline-block;width:0;height:0';
          var rs=document.createRange();rs.selectNode(n);
          rs.insertNode(probe);
          var pr=probe.getBoundingClientRect();
          var r0=document.createRange();r0.selectNode(n);
          var rr0=r0.getClientRects()[0];
          if(rr0)blOff=pr.bottom-rr0.top;
          if(probe.parentNode)probe.parentNode.removeChild(probe);
          if(n.parentNode)n.parentNode.normalize();
        }catch(e){}
        for(var i=0;i<n.textContent.length;i++){
          var ch=n.textContent[i];
          if(!ch.trim())continue;
          var rng=document.createRange();
          try{rng.setStart(n,i);rng.setEnd(n,i+1);}catch(e){continue}
          var r=rng.getBoundingClientRect();
          if(r.width<0.5)continue;
          segs.push({x:r.left-heroR.left,y:r.top-heroR.top,w:r.width,h:r.height,
            ch:ch,font:font,bl:blOff,fs:fs});
        }
      }
      return{segs:segs,heroR:heroR};
    }

    var m=medir();
    if(!m.segs.length)return;
    var W=Math.round(m.heroR.width),H=Math.round(m.heroR.height);
    if(W<10||H<10)return;
    var dpr=Math.min(devicePixelRatio||1,1.5);

    /* --- canvas mascara con el texto en su posicion exacta --- */
    var tc=document.createElement('canvas');
    tc.width=W*dpr;tc.height=H*dpr;
    var tx=tc.getContext('2d');
    tx.scale(dpr,dpr);
    tx.fillStyle='#fff';
    tx.shadowColor='rgba(255,255,255,0.9)';
    tx.shadowBlur=4.5;
    var minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;
    m.segs.forEach(function(s){
      tx.font=s.font;
      tx.textBaseline='alphabetic';
      var by=s.y+s.bl+s.fs*0.09;
      tx.fillText(s.ch,s.x,by);
      tx.fillText(s.ch,s.x,by);
      tx.fillText(s.ch,s.x,by);
      minX=Math.min(minX,s.x);minY=Math.min(minY,s.y);
      maxX=Math.max(maxX,s.x+s.w);maxY=Math.max(maxY,s.y+s.h);
    });
    /* centro del texto en uv y bounding box */
    var cx=((minX+maxX)/2)/W,cy=((minY+maxY)/2)/H;
    var bx0=minX/W,bx1=maxX/W,by0=minY/H,by1=maxY/H;

    cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3';
    cv.width=W*dpr;cv.height=H*dpr;
    if(getComputedStyle(hero).position==='static')hero.style.position='relative';
    hero.appendChild(cv);

    var tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tc);

    var vs='#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0,1);}';
    var fs='#version 300 es\nprecision highp float;in vec2 uv;out vec4 o;\n'
      +'uniform sampler2D uTex;uniform vec2 uRes,uC;uniform vec4 uB;\n'
      +'uniform float uWipe,uRay;\n'
      +'float ign(vec2 px){return fract(52.9829189*fract(dot(px,vec2(0.06711056,0.00583715))));}\n'
      +'float mask(vec2 c){\n'
      +'  float nx=(c.x-uB.x)/max(uB.y-uB.x,0.001);\n'
      +'  float ny=(c.y-uB.z)/max(uB.w-uB.z,0.001);\n'
      +'  float diag=(nx+(1.0-ny))*0.5;\n'
      +'  float f=mix(-0.35,1.35,uWipe);\n'
      +'  float act=1.0-smoothstep(f-0.30,f+0.05,diag);\n'
      +'  return texture(uTex,c).a*act;\n'
      +'}\n'
      +'void main(){\n'
      +'  float asp=uRes.x/uRes.y;\n'
      +'  vec2 delta=uv-uC;\n'
      +'  vec2 d=delta/96.0;\n'
      +'  vec2 sc=uv-d*ign(gl_FragCoord.xy);\n'
      +'  float dec=1.0,rays=0.0;\n'
      +'  for(int i=0;i<96;i++){\n'
      +'    sc-=d;\n'
      +'    rays+=mask(clamp(sc,0.0,1.0))*dec;\n'
      +'    dec*=0.938;\n'
      +'  }\n'
      +'  rays/=96.0;\n'
      +'  vec3 col=vec3(1.0,0.957,0.839);\n'
      +'  float L=rays*3.1*uRay;\n'
      +'  L=min(L,1.0);\n'
      +'  o=vec4(col*L,L);\n'
      +'}';
    function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);return x;}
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
    gl.viewport(0,0,cv.width,cv.height);
    gl.uniform2f(gl.getUniformLocation(prog,'uRes'),cv.width,cv.height);
    gl.uniform2f(gl.getUniformLocation(prog,'uC'),cx,1.0-cy);
    gl.uniform4f(gl.getUniformLocation(prog,'uB'),bx0,bx1,1.0-by1,1.0-by0);
    gl.clearColor(0,0,0,0);

    var DUR=2500,start=performance.now();
    function ss(a,b,x){var t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
    var fin=false;
    function loop(now){
      if(fin)return;
      if(!document.body.contains(cv))return;
      var t=(now-start)/DUR;
      if(t>=1){
        gl.clear(gl.COLOR_BUFFER_BIT);
        fin=true;
        setTimeout(function(){if(cv.parentNode)cv.parentNode.removeChild(cv);},150);
        return;
      }
      if(t<0){requestAnimationFrame(loop);return;}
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
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(pmRaysInit,400)});
else setTimeout(pmRaysInit,400);
var pmRaysTries=0;var pmRaysIv=setInterval(function(){
  pmRaysTries++;
  if(!document.querySelector('.pm-hero h1[data-rays-done]'))pmRaysInit();
  if(pmRaysTries>5||document.querySelector('.pm-hero h1[data-rays-done]'))clearInterval(pmRaysIv);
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
