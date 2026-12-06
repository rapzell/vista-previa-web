/* ==========================================================================
   PIRAMICASA — Fondo de geometría sagrada (pirámides y flores de la vida).
   Movimiento continuo sin saltos:
   - Las figuras se desvanecen suavemente al entrar y salir por los bordes,
     por lo que nunca se percibe el reinicio del ciclo.
   - Al redimensionar se reescalan las posiciones en vez de regenerar la escena.
   ========================================================================== */
(function () {
  'use strict';

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeParticle(w, h, fromBottom) {
    var size = rand(14, 34);
    return {
      x: rand(0, w),
      y: fromBottom ? h + rand(20, 120) : rand(0, h),
      vy: rand(-0.2, -0.06),
      drift: rand(-0.12, 0.12),
      size: size,
      opacity: rand(0.28, 0.56),
      pulse: rand(0, Math.PI * 2),
      kind: Math.random() > 0.5 ? 'pyramid' : 'flower'
    };
  }

  function initSection(section) {
    if (section.querySelector('.pm-sacred-canvas')) return;
    var canvas = document.createElement('canvas');
    canvas.className = 'pm-sacred-canvas';
    section.insertBefore(canvas, section.firstChild);

    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, particles = [], frame = 0, rafId = null, visible = true;

    function resize() {
      var ratio = window.devicePixelRatio || 1;
      var rect = section.getBoundingClientRect();
      var nW = rect.width, nH = rect.height;
      if (W > 0 && H > 0 && (nW !== W || nH !== H)) {
        /* reescala suave de posiciones — no regenera la escena */
        var fx = nW / W, fy = nH / H;
        particles.forEach(function (p) { p.x *= fx; p.y *= fy; });
      }
      W = nW; H = nH;
      canvas.width = W * ratio;
      canvas.height = H * ratio;
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      var target = Math.max(14, Math.min(34, Math.floor(W * H / 42000)));
      while (particles.length < target) particles.push(makeParticle(W, H, false));
      if (particles.length > target) particles.length = target;
    }

    function drawPyramid(x, y, size, rot, alpha) {
      var o = 0.95 * size, s = 0.58 * size;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, 0.64 * -o);
      ctx.lineTo(-s, 0.5 * o);
      ctx.lineTo(s, 0.5 * o);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(198, 156, 109, ' + alpha + ')';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0.64 * -o);
      ctx.lineTo(0, 0.5 * o);
      ctx.moveTo(-s, 0.5 * o);
      ctx.lineTo(s, 0.5 * o);
      ctx.strokeStyle = 'rgba(212, 184, 150, ' + 0.75 * alpha + ')';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }

    function drawFlower(x, y, size, rot, alpha) {
      var o = 0.46 * size;
      ctx.strokeStyle = 'rgba(198, 156, 109, ' + alpha + ')';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, o, 0, Math.PI * 2);
      ctx.stroke();
      for (var k = 0; k < 6; k++) {
        var a = k / 6 * Math.PI * 2 + rot;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * o, y + Math.sin(a) * o, o, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    /* fundido de entrada/salida en bordes: 0 en el borde, 1 a 90px de él */
    var FADE = 90;
    function edgeFade(y) {
      var dTop = y, dBottom = H - y;
      var d = Math.min(dTop, dBottom);
      if (d >= FADE) return 1;
      if (d <= 0) return 0;
      var t = d / FADE;
      return t * t * (3 - 2 * t); /* smoothstep */
    }

    function tick() {
      if (!visible) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.y += p.vy;
        p.x += Math.sin(0.009 * frame + i) * p.drift;
        p.pulse += 0.012;
        if (p.y < -140) {
          /* reaparece abajo fuera de vista — invisible por el fundido de bordes */
          var np = makeParticle(W, H, true);
          p.x = np.x; p.y = np.y; p.vy = np.vy; p.drift = np.drift;
          p.size = np.size; p.opacity = np.opacity; p.kind = np.kind;
          /* pulse se conserva para continuidad de ritmo */
        }
        var scale = 0.9 + 0.12 * Math.sin(p.pulse);
        var size = p.size * scale;
        var alpha = p.opacity * (0.9 + 0.15 * Math.sin(0.7 * p.pulse)) * edgeFade(p.y);
        if (alpha > 0.004) {
          if (p.kind === 'pyramid') drawPyramid(p.x, p.y, size, 0.15 * Math.sin(0.25 * p.pulse), alpha);
          else drawFlower(p.x, p.y, size, 0.15 * p.pulse, 0.9 * alpha);
        }
      }
      frame++;
      rafId = requestAnimationFrame(tick);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            if (!visible) { visible = true; tick(); }
          } else {
            visible = false;
            if (rafId) cancelAnimationFrame(rafId);
          }
        });
      }, { threshold: 0 }).observe(section);
    }

    resize();
    tick();
    window.addEventListener('resize', function () {
      clearTimeout(canvas._rt);
      canvas._rt = setTimeout(resize, 200);
    });
  }

  function scan() {
    document.querySelectorAll('.pm-sacred-bg, .pm-section-full.pm-section-dark, .pm-section.pm-section-dark').forEach(initSection);
  }

  function boot() {
    scan();
    var n = 0, iv = setInterval(function () { scan(); if (++n > 40) clearInterval(iv); }, 500);
    if ('MutationObserver' in window && document.body) {
      new MutationObserver(function () { scan(); }).observe(document.body, { childList: true, subtree: true });
    }
    window.addEventListener('load', scan);
    window.addEventListener('hashchange', scan);
    window.addEventListener('pageshow', scan);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
