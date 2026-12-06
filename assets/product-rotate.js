/* ==========================================================================
   PIRAMICASA — Rotación automática de imágenes de producto con crossfade.
   - Rota las imágenes de las tarjetas con círculos de color cada 4,2 s.
   - Transición suave por fundido cruzado.
   - Si el usuario pulsa un círculo, la rotación se detiene en esa tarjeta.
   - Sin saltos: la capa de fundido replica el object-fit de la imagen base
     y solo se retira cuando la nueva imagen está decodificada y pintada.
   ========================================================================== */
(function () {
  'use strict';
  var INTERVAL = 4200;

  function crossfade(container, img, src, alt) {
    if (!src) return;
    if (img.getAttribute('src') === src || img.dataset.pending === src) return;
    img.dataset.pending = src;
    var fit = img.style.objectFit || 'cover';
    var layer = new Image();
    layer.src = src;
    layer.alt = alt || img.alt || '';
    layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:' + fit + ';opacity:0;transition:opacity 1s ease;pointer-events:none';
    layer.onload = function () {
      requestAnimationFrame(function () { layer.style.opacity = '1'; });
    };
    container.appendChild(layer);
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      img.src = src;
      if (alt) img.alt = alt;
      img.dataset.pending = '';
      /* retira la capa solo cuando la imagen base ya esta decodificada,
         para que el relevo sea visualmente perfecto */
      var removed = false;
      function drop() {
        if (removed) return;
        removed = true;
        if (layer.parentNode) layer.parentNode.removeChild(layer);
      }
      function whenReady() {
        if (img.complete && img.naturalWidth > 0) {
          requestAnimationFrame(function () { requestAnimationFrame(drop); });
        } else {
          setTimeout(drop, 120);
        }
      }
      if (img.decode) {
        try {
          img.decode().then(function () {
            requestAnimationFrame(function () { requestAnimationFrame(drop); });
          }).catch(function () { setTimeout(drop, 120); });
        } catch (e) { whenReady(); }
      } else {
        whenReady();
      }
      /* red de seguridad: nunca dejar la capa mas de 1,2 s */
      setTimeout(drop, 1200);
    }
    layer.addEventListener('transitionend', finish, { once: true });
    setTimeout(finish, 1900);
  }

  function init() {
    var rows = document.querySelectorAll('.pm-color-swatches');
    if (!rows.length) return false;
    [].forEach.call(rows, function (row, rowIndex) {
      if (row.dataset.rotInit) return;
      row.dataset.rotInit = '1';
      var wrap = row.parentElement;
      var container = wrap && wrap.querySelector('.pm-product-image');
      var img = container && container.querySelector('img');
      var btns = [].slice.call(row.querySelectorAll('.pm-swatch[data-src]'));
      if (!container || !img || btns.length < 2) return;
      if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

      var idx = btns.findIndex(function (b) { return b.classList.contains('is-active'); });
      if (idx < 0) idx = 0;
      var stopped = false;

      function setActive(b) {
        btns.forEach(function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
      }

      /* Click del usuario: detener rotación y transicionar suavemente */
      row.addEventListener('click', function (ev) {
        if (!ev.isTrusted) return;
        var b = ev.target.closest ? ev.target.closest('.pm-swatch') : null;
        if (!b) return;
        ev.stopPropagation();
        ev.preventDefault();
        stopped = true;
        clearInterval(timer);
        idx = btns.indexOf(b);
        setActive(b);
        crossfade(container, img, b.getAttribute('data-src'), b.title);
      }, true);

      var timer = null;
      function tick() {
        if (stopped) return;
        var r = container.getBoundingClientRect();
        if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) return;
        idx = (idx + 1) % btns.length;
        setActive(btns[idx]);
        crossfade(container, img, btns[idx].getAttribute('data-src'), btns[idx].title);
      }
      /* inicio escalonado por tarjeta para que no roten a la vez */
      setTimeout(function () {
        if (!stopped) timer = setInterval(tick, INTERVAL);
      }, INTERVAL + rowIndex * 1300);
    });
    return true;
  }

  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var tries = 0;
  var boot = setInterval(function () {
    tries++;
    var rows = document.querySelectorAll('.pm-color-swatches').length;
    if (rows) { init(); clearInterval(boot); }
    else if (tries > 40) clearInterval(boot);
  }, 500);
  /* por si el catálogo se hidrata tarde o hay pestañas renderizadas después */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  window.addEventListener('load', init);
})();
