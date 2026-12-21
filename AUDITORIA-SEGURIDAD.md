# Auditoría de seguridad — Piramicasa / vista-previa-web

**Fecha:** 2026-12-21  
**Auditor:** Devin — análisis pasivo y pruebas de bajo impacto  
**Estado:** INFORME PARA EL AGENTE DE CORRECCIONES

**Objetivos auditados**

- Producción: `https://www.piramicasa.com/`
- Vista previa: `https://rapzell.github.io/vista-previa-web/`
- Rama pública de producción: `rapzell/piramicasa@gh-pages`
- Rama pública de vista previa: `rapzell/vista-previa-web@main`
- Fuente local disponible: `Ditto Piramicasa` (`master`, commit `d863f89`)

> **Aviso:** este archivo describe vectores de ataque concretos. Como quedará público en GitHub Pages, conviene retirarlo o moverlo a un repositorio privado cuando termine la corrección. No contiene secretos completos. No se ejecutó crackeo, fuerza bruta ni explotación destructiva.

---

## 1. Resumen ejecutivo

La superficie crítica no es Apache ni Next.js: es el panel `/admin/`. El panel descifra en el navegador un token de GitHub capaz de escribir en `gh-pages`; cada push a esa rama ejecuta un despliegue SFTP que sincroniza producción. Por tanto, robo del token o XSS en el origen puede acabar en desfiguración persistente de `www.piramicasa.com`.

| Severidad | Nº | Hallazgos principales |
|---|---:|---|
| Crítico | 1 | H-01 token de escritura cifrado solo con contraseña y publicado |
| Alto | 4 | H-02 sin CSP; H-03 URLs `javascript:` en markdown; H-04 XSS confirmado en chat; H-05 SVG sin saneado |
| Medio | 6 | H-06 dependencias vulnerables; H-08 Google Fonts; A-01/A-02/A-03/A-05 |
| Bajo | 4 | H-07 HSTS/redirección; H-10 exposición del repo; H-11 salt/IV fijos; H-12 aislamiento ausente |
| Informativo | varios | H-09 security.txt; H-13/A-04 metadatos; controles positivos |

**Orden de corrección:** H-01 hoy; H-04/H-03/H-05/A-01/H-06/H-02 esta semana; endurecimiento y DNS durante el mes; migración del panel a backend/Worker en el trimestre.

---

## 2. Alcance y limitaciones

Reglas aplicadas: sin fuerza bruta, sin crackeo del vault, sin sqlmap/Nuclei agresivo y sin modificar contenido. La PoC XSS usó únicamente el marcador benigno `window.__pmAuditXss` y fue limpiada.

No verificado por seguridad/ética: contraseña real del panel, contenido y ámbito del PAT cifrado, subida real de SVG malicioso, caducidad/2FA del PAT y configuración interna del hosting.

---

## 3. Plan accionable

```yaml
correction_plan:
  P0_hoy:
    - H-01  # revocar/rotar PAT, contraseña nueva, vault regenerado
  P1_semana:
    - H-04  # escapar chat y migrar historial
    - H-03  # lista blanca de esquemas URL
    - H-05  # bloquear/sanear SVG en uploads
    - A-01  # SyntaxError de articulo.html en preview
    - H-06  # actualizar dependencias
    - H-02  # CSP Report-Only
  P2_mes:
    - H-02  # CSP enforce
    - H-07 H-08 H-09 H-12 A-02 A-03 A-05
  P3_trimestre:
    - H-01  # backend/Worker sin token en navegador
    - H-10  # gobernanza y exposición del repositorio
```

No editar el proyecto independiente `ARTEX`. No corregir solo artifacts publicados: identificar la fuente que regenera `gh-pages` y `vista-previa-web`.

---

## 4. Hallazgos

### H-01 — Crítico: token de GitHub descifrable en cliente y escritura directa sobre producción

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:H/AT:P/PR:N/UI:N/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N` — **9.1 Critical**  
**Estado:** confirmado por diseño; el token no fue descifrado.

**Evidencia**

`https://www.piramicasa.com/admin/` devuelve `200 OK`. `admin/index.html` publica:

```html
window.PM_ADMIN_VAULT = {"v":1,"salt":"ffzROKPb...","iv":"5zXYy9...","ct":"3k4OZl..."}
```

En `assets/admin-app.js` de `gh-pages`:

- líneas 28-42: PBKDF2-SHA256 600.000 iteraciones + AES-GCM-256 en navegador;
- líneas 142-151: la contraseña descifra el token y se guarda en `sessionStorage`;
- líneas 160-168: el token se copia a `localStorage.pm-edit-handoff`;
- línea 169: logout no borra `pm-edit-handoff`.

En `assets/overrides.js`, líneas 100-111, cualquier carga consume el handoff y copia el token a `sessionStorage`. Si la pestaña nunca carga, no hay temporizador independiente que limpie el handoff persistente.

`.github/workflows/deploy-ssh.yml` confirma el impacto:

```yaml
on:
  push:
    branches: [gh-pages]
...
lftp ... mirror --reverse --delete ... ./ /html/
```

Es decir, escritura en `gh-pages` equivale operativamente a controlar producción.

**Impacto:** si la contraseña es débil/reutilizada/filtrada, el vault público permite ataque offline sin rate limiting real. El resultado es escritura en el repo y despliegue de HTML/JS arbitrario o borrado de contenido. No existe limitación servidor-side del panel; cualquier retardo del PBKDF2 ocurre solo en cliente y, en cualquier caso, no mitiga el crackeo offline.

**Corrección P0**

1. Revocar el PAT actual aunque no haya evidencia de compromiso.
2. Crear fine-grained PAT solo para `rapzell/piramicasa`, permiso `Contents: write` únicamente, caducidad máxima 90 días y rotación calendarizada.
3. Cambiar la contraseña por una frase de al menos 5 palabras aleatorias.
4. Regenerar vault con salt e IV nuevos.
5. En logout y en carga de `/admin/` limpiar `pm-admin-token`, `pm-admin-pw`, `pm-edit` y `pm-edit-handoff` de ambos almacenamientos.
6. Expirar el handoff con temporizador real:

```diff
 localStorage.setItem('pm-edit-handoff', JSON.stringify({t:TOKEN, ts:Date.now()}));
+setTimeout(function(){
+  try {
+    var h = JSON.parse(localStorage.getItem('pm-edit-handoff') || 'null');
+    if (h && h.t === TOKEN) localStorage.removeItem('pm-edit-handoff');
+  } catch(e) { try{ localStorage.removeItem('pm-edit-handoff'); }catch(e2){} }
+}, 5 * 60 * 1000);
```

```diff
-sessionStorage.removeItem(TOK_KEY);sessionStorage.removeItem('pm-edit');
+sessionStorage.removeItem(TOK_KEY);
+sessionStorage.removeItem(PW_KEY);
+sessionStorage.removeItem('pm-edit');
+localStorage.removeItem('pm-edit');
+localStorage.removeItem('pm-edit-handoff');
```

**Solución definitiva:** mover el PAT a un Worker/backend (`PM_ADMIN_API`) con WebAuthn/2FA, rate limiting, registros y validación server-side. El navegador no debe ver nunca el token.

**Verificación:** PAT antiguo devuelve 401; vault regenerado o eliminado; `pm-edit-handoff` no sobrevive logout ni 5 minutos.

---

### H-02 — Alto: ausencia total de Content-Security-Policy

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:P/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N` — **7.6 High**

**Evidencia**

```bash
curl -sSI https://www.piramicasa.com/ | grep -i content-security-policy
# sin resultados
curl -sSI https://rapzell.github.io/vista-previa-web/ | grep -i content-security-policy
# sin resultados
```

No hay CSP en HTML, SVG, JSON, `/admin/` ni errores.

**Impacto:** cualquier XSS tiene ejecución plena en el origen: lectura de almacenamiento de la pestaña, phishing interno, captura de contraseña y uso del token si está disponible.

**Corrección**

Fase 1, `.htaccess` en modo observación:

```apache
<IfModule mod_headers.c>
  Header always set Content-Security-Policy-Report-Only "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://i.ytimg.com https://*.tiktokcdn-eu.com; connect-src 'self' https://api.github.com https://www.google-analytics.com https://www.googletagmanager.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"
</IfModule>
```

Fase 2, cambiar a `Content-Security-Policy` en bloqueo y eliminar `'unsafe-inline'` de `script-src` moviendo scripts inline a archivos o usando hashes `sha256`. Valorar posteriormente Trusted Types; no activar `require-trusted-types-for 'script'` antes de corregir los `innerHTML` existentes.

GitHub Pages no permite cabeceras personalizadas; la vista previa no puede endurecerse igual que Apache. Una `<meta>` CSP es solo mitigación parcial.

---

### H-03 — Alto: markdown de artículos no valida esquemas de URL

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:L/AT:N/PR:H/UI:P/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N` — **8.4 High**  
**Estado:** confirmado por código; no se publicó artículo de prueba.

**Evidencia:** `articulo.html` de producción, líneas 111-116:

```js
return t
  .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,'<img src="$2" alt="$1">')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>')
```

El escape evita inyección de atributos, pero el esquema permanece. Ejemplo conceptual:

```md
[pulsa](javascript:window.__pmAuditMarkdown=1)
```

En `articulos.html`, líneas 469-472 y 522-533, `src`, `doc.file` e `iframe` también se escapan sin validar esquema.

**Corrección:** centralizar `safeUrl()` y usarla al pintar y al guardar en el panel.

```js
function safeUrl(u, opts){
  opts = opts || {};
  u = String(u || '').trim().replace(/[\x00-\x20]+/g, '');
  if (!u) return '';
  if (opts.image) {
    if (/^(https?:\/\/|\/|#)/i.test(u)) return u;
    if (/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(u)) return u;
    return '';
  }
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(u)) return u;
  return '';
}
```

```diff
-.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,'<img src="$2" alt="$1">')
-.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>')
+.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,function(m,alt,url){
+  url = safeUrl(url, {image:true});
+  return url ? '<img src="'+url+'" alt="'+alt+'">' : alt;
+})
+.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,function(m,text,url){
+  url = safeUrl(url);
+  return url ? '<a href="'+url+'" target="_blank" rel="noopener">'+text+'</a>' : text;
+})
```

Rechazar `javascript:`, `data:text/html`, `vbscript:`, caracteres de control y URLs protocol-relative si no son necesarias.

---

### H-04 — Alto: XSS confirmado en chat por `innerHTML`, persistente en sessionStorage

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:A/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N` — **8.5 High**  
**Estado:** confirmado en vivo en producción y por código en preview. Requiere que el usuario introduzca/pegue el payload; no se encontró prellenado por URL.

**Evidencia:** en `assets/chatbot.js`, función `u(e,a,o)`:

```js
n.innerHTML=e.replace(/\n/g,"<br>")
...
_hh.push({l:pmCbLang(),b:!!a,h:n.innerHTML})
sessionStorage.setItem("pm-chat-hist", JSON.stringify(_hh))
...
u(_hist[hi].h,_hist[hi].b)
```

El texto del usuario se inserta sin escapar, se guarda como HTML y se reejecuta al recargar.

**PoC benigna ejecutada**

```html
<img src=x onerror="window.__pmAuditXss=(window.__pmAuditXss||0)+1">
```

Resultado observado en `https://www.piramicasa.com/`:

```js
window.__pmAuditXss === 1
// tras recargar seguía ejecutándose desde pm-chat-hist
```

El marcador fue limpiado. Pasos reproducibles: abrir chat, pegar payload, leer `window.__pmAuditXss` en consola, recargar y repetir.

**Corrección mínima**

```diff
-n.innerHTML=e.replace(/\n/g,"<br>");
+if(a){
+  // solo respuestas internas controladas del bot
+  n.innerHTML = e.replace(/\n/g,"<br>");
+} else {
+  n.textContent = e;
+}
```

Además el historial debe serializar datos, no HTML:

```js
_hh.push({l:pmCbLang(), b:!!a, t:e, a:o ? {a:o.a,q:o.q,extra:o.extra||null} : null});
// restaurar:
u(_hist[hi].t, _hist[hi].b, _hist[hi].a || null);
```

Recomendado: cambiar clave a `pm-chat-hist-v2`, validar `o.a` con `safeUrl()` y no reutilizar historiales contaminados.

**Verificación:** el payload aparece como texto literal y `window.__pmAuditXss` es `undefined` antes y después de recargar.

---

### H-05 — Alto: SVG subido al mismo origen sin saneado ni sandbox

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:L/AT:N/PR:H/UI:P/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N` — **8.4 High**  
**Estado:** confirmado por diseño; no se subió archivo de prueba.

`assets/admin-app.js`, líneas 117-126, acepta `svg` y lo escribe en `assets/uploads/` sin inspeccionar contenido. El workflow valida solo JSON, no SVG. Un SVG se sirve como:

```http
Content-Type: image/svg+xml
# sin CSP, sandbox ni Content-Disposition
```

**Corrección preferida: prohibir SVG.**

```diff
-if (!/\.(png|jpe?g|webp|gif|svg)$/.test(safe)) return Promise.reject(...)
+if (!/\.(png|jpe?g|webp|gif)$/.test(safe)) return Promise.reject(...)
```

Si es imprescindible, sanear con DOMPurify perfil SVG y añadir `assets/uploads/.htaccess`:

```apache
<IfModule mod_headers.c>
  <FilesMatch "\.svg$">
    Header always set Content-Security-Policy "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"
    Header always set Content-Disposition "attachment"
    Header always set X-Content-Type-Options "nosniff"
  </FilesMatch>
</IfModule>
```

No aplicar `attachment` a PNG/JPEG/WebP usados inline.

---

### H-06 — Medio: dependencias vulnerables y Next.js desactualizado

**CVSS contextualizado:** `CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:N/VI:N/VA:L/SC:N/SI:N/SA:N` — **6.3 Medium**

`package.json` usa `next 15.5.19`, `react 19.2.7`, `react-dom 19.2.7`. `npm audit --omit=dev` reporta **1 critical, 4 high, 1 moderate**:

- `next`: múltiples avisos, incluidos RCE en Windows, RCE en optimización AVIF/SVG, SSRF, cache poisoning, DoS y exposición de cookies;
- `postcss`: alta;
- `sharp`: alta por libvips/libheif/librsvg;
- `source-map-js`: alta;
- `semver`: moderada.

La exportación estática reduce vectores server-side en producción, pero la cadena de build sigue expuesta y la guía exige parchear.

**Corrección**

```bash
npm install next@15.5.31 react@19.2.x react-dom@19.2.x
npm audit fix
npm audit --omit=dev
```

Añadir Dependabot/Renovate y hacer fallar CI con vulnerabilidades high/critical. Mantener `ignoreBuildErrors` desactivado.

---

### A-01 — Medio operativo, prioritario en preview: `articulo.html` tiene JavaScript inválido

Confirmado en vivo solo en `https://rapzell.github.io/vista-previa-web/articulo.html`, línea 108:

```js
.replace(/"/vista-previa-web/g,'&quot;')
```

Esto produce `SyntaxError: Unknown regular expression flags` y todo el visor deja de ejecutarse. Producción no tiene este defecto concreto.

Corrección inmediata del artifact:

```diff
-.replace(/"/vista-previa-web/g,'&quot;')
+.replace(/"/g,'&quot;')
```

Corrección real: arreglar el script/generador que reescribe base paths sin entender regex/JS. Añadir check CI de sintaxis antes de publicar.

---

### A-02 — Medio: autenticación legacy con contraseña literal en chunk público

**CVSS:** `CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N` — **6.3 Medium**

`src/app/acceso/page.tsx` línea 13 compara con una contraseña literal. Aunque `/acceso` devuelve 404, el chunk compilado sigue público:

```text
/_next/static/chunks/app/acceso/page-d0dea687d52d4de1.js -> 200
```

No reproduce el literal aquí por higiene de secretos; es visible en el archivo citado. Si se reutiliza en panel/hosting/correo o existen variantes, rotarlas. Eliminar ruta/componente/chunk en próximos exports. Jamás usar contraseñas en cliente.

---

### H-07 — Bajo: HSTS incompleto y primer redirect HTTP 302

**CVSS:** `CVSS:4.0/AV:A/AC:H/AT:P/PR:N/UI:A/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N` — **2.0 Low**

Actual:

```http
Strict-Transport-Security: max-age=31536000
```

Faltan `includeSubDomains` y `preload`. Además:

```http
http://www.piramicasa.com/ -> 302 Found
```

El `.htaccess` contiene `R=301`; probablemente el primer salto 302 ocurre en configuración del hosting antes de `.htaccess`.

Tras verificar todos los subdominios HTTPS:

```apache
Header always set Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
```

Corregir el vhost/panel de hosting a 301 incondicional antes de solicitar preload.

---

### H-08 — Medio/Bajo: Google Fonts remotas

**CVSS orientativo:** `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:P/VC:L/VI:N/VA:N/SC:N/SI:N/SA:N` — **5.3 Medium**

Producción home y `/admin/` cargan `fonts.googleapis.com`/`fonts.gstatic.com`. En `gh-pages` hay 19 HTML con referencias; en preview, 52. Impacto: privacidad/IP a Google, dependencia externa y CSP menos estricta.

Autohospedar variantes necesarias en `.woff2` con `@font-face` propio y eliminar ambos dominios de la CSP. En el fuente local existe `public/assets/cloned/fonts/`; seleccionar solo lo necesario.

---

### A-03 — Medio: DNS/correo insuficientemente endurecidos

**CVSS orientativo:** `CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:L/VI:L/VA:N/SC:N/SI:N/SA:N` — **6.3 Medium**

Confirmado:

```text
piramicasa.com MX   10 mx.buzondecorreo.com.
piramicasa.com TXT  "v=spf1 include:_spf.buzondecorreo.com ~all"
_dmarc.piramicasa.com TXT -> NXDOMAIN
piramicasa.com CAA -> sin registro
piramicasa.com DS  -> sin registro
```

Corrección:

```dns
_dmarc.piramicasa.com. 3600 IN TXT "v=DMARC1; p=none; rua=mailto:piramicasa@protonmail.com; fo=1; adkim=s; aspf=s"
piramicasa.com. 3600 IN CAA 0 issue "sectigo.com"
```

Tras monitorizar DMARC subir a `p=quarantine` y luego `p=reject`. Endurecer SPF a `-all` solo tras confirmar remitentes legítimos. Activar DNSSEC si el proveedor lo permite.

---

### H-09 — Informativo: falta `security.txt`

`https://www.piramicasa.com/.well-known/security.txt` devuelve 404. Crear:

```text
Contact: mailto:piramicasa@protonmail.com
Expires: 2027-12-31T23:59:59.000Z
Preferred-Languages: es, en
Canonical: https://www.piramicasa.com/.well-known/security.txt
```

---

### H-10 — Bajo: repositorio/rama públicos con material operativo

`gh-pages` público contiene `_fix-*.py`, `_audit-*.py`, `_dump-videos.py`, workflow y comentarios operativos. No se despliegan por exclusiones de `lftp`, pero cualquiera puede leerlos. No se encontraron PAT ni secretos en claro con patrones habituales. Mover scripts operativos a repositorio privado, proteger `gh-pages` y mantener permisos mínimos.

### H-11 — Bajo: salt e IV fijos del vault

El vault usa un único salt/IV publicado. No es catastrófico para un único blob, pero cada rotación debe regenerarlos y nunca reutilizarlos.

### H-12 — Bajo: faltan COOP/CORP/COEP

Añadir inicialmente:

```apache
Header always set Cross-Origin-Opener-Policy "same-origin"
Header always set Cross-Origin-Resource-Policy "same-origin"
```

Introducir COEP primero en Report-Only porque puede romper YouTube/TikTok/recursos externos.

---

### A-04 — Bajo/Informativo: metadatos y artefactos accesibles

Público en producción:

```text
/netlify.toml                -> 200
/acceso.txt                  -> 200
/index.txt                   -> 200
/index2-menu.html.txt        -> 200
/googleca9fa42bae06e862.html -> 200
```

Los `.txt` parecen payloads RSC/artefactos del export de Next; no secretos, pero exponen estructura/chunks/build IDs. `netlify.toml` no debería desplegarse si Netlify ya no se usa. El archivo `google...html` es verificación legítima. No bloquear `.txt` indiscriminadamente sin comprobar si Next los necesita en navegación cliente.

Controles positivos: `.git`, `.env`, backups y workflows no accesibles; sin `.map`; sin listados; `TRACE` 403; `PUT/DELETE` 405; `Server` sin versión.

### A-05 — Riesgo operativo medio: divergencia entre master, preview y producción

Hay al menos tres realidades divergentes: fuente local/master, artifact `gh-pages` y artifact `vista-previa-web`. Producción tiene `articulo.html` correcto y preview lo tiene roto; `chatbot.js` difiere en tamaño/contenido; coexisten restos de Netlify y despliegue SFTP manual. Una corrección puede perderse o reintroducirse.

Definir una única fuente de verdad:

```text
fuente -> build/test -> preview -> aprobación -> producción
```

Añadir CI con parseo/sintaxis, pruebas XSS de regresión y comparación de hashes de archivos críticos (`chatbot.js`, `articulo.html`, `overrides.js`, `admin-app.js`).

---

## 5. Comprobaciones positivas

- TLS 1.0/1.1 rechazados; TLS 1.2/1.3 activos.
- Certificado Sectigo válido hasta 2027-03-21, SAN correcto.
- `https://piramicasa.com` redirige 301 a `www`.
- `/admin/` tiene `X-Robots-Tag: noindex, nofollow, noarchive` y `Cache-Control: no-store`.
- `assets/uploads/` devuelve 403 al listado.
- No hay `.map` ni secretos en claro detectados.
- GA4 se inyecta desde `consent.js` solo tras aceptación; rechazo existe al mismo nivel. GTM está declarado pero actualmente no se carga.
- `subdominios` descubiertos: `webmail` y `panel` redirigen a servicios del proveedor; `ftp` es alias de la web. No se probó autenticación.

---

## 6. Checklist por archivo

### `assets/chatbot.js` / fuente equivalente
- [ ] usuario con `textContent`, nunca `innerHTML`
- [ ] historial serializa datos, no HTML
- [ ] migrar a `pm-chat-hist-v2`
- [ ] validar URLs de acciones
- [ ] repetir PoC H-04

### `articulo.html` / generador
- [ ] `safeUrl()` en enlaces, imágenes, PDFs e iframes
- [ ] corregir regex rota en preview
- [ ] check de sintaxis en CI
- [ ] `javascript:` queda inerte

### `assets/admin-app.js`
- [ ] SVG bloqueado o saneado
- [ ] validación de esquemas al guardar
- [ ] limpieza completa de logout/handoff
- [ ] expiración de sesión del panel

### `admin/index.html` y `assets/overrides.js`
- [ ] vault rotado/regenerado o eliminado en favor de backend
- [ ] handoff consumido solo en modo edición y expirado de verdad
- [ ] Google Fonts autohospedadas en panel

### `.htaccess`
- [ ] CSP Report-Only y después enforce
- [ ] HSTS completo tras validar subdominios
- [ ] COOP/CORP y decisión documentada sobre COEP
- [ ] mantener bloqueos `.git`, `.env`, `.py`, backups, `.github`

### `assets/uploads/.htaccess`
- [ ] si SVG sigue permitido: sandbox/attachment solo para SVG

### `.github/workflows/deploy-ssh.yml`
- [ ] validar también SVG/archivos, no solo JSON
- [ ] checks de sintaxis/URLs antes del mirror
- [ ] revisar uso de `--delete` y protección de archivos críticos

### `package.json` / `package-lock.json`
- [ ] `next@15.5.31` o superior de línea
- [ ] React última `19.2.x`
- [ ] `npm audit --omit=dev` limpio
- [ ] Dependabot/Renovate

---

## 7. Pruebas de regresión obligatorias

```bash
curl -sSI https://www.piramicasa.com/ | grep -i 'content-security-policy'
curl -sSI https://www.piramicasa.com/.well-known/security.txt
curl -sSI https://www.piramicasa.com/ | grep -i strict-transport-security
curl -sSI http://www.piramicasa.com/ | sed -n '1,5p'

for p in .git/HEAD .env netlify.toml .github/workflows/deploy-ssh.yml; do
  printf '%s -> ' "$p"
  curl -s -o /dev/null -w '%{http_code}\n' "https://www.piramicasa.com/$p"
done

for m in TRACE PUT DELETE OPTIONS; do
  printf '%s -> ' "$m"
  curl -s -o /dev/null -w '%{http_code}\n' -X "$m" https://www.piramicasa.com/
done

npm audit --omit=dev
```

Manual:

- [ ] payload del chat no ejecuta ni persiste
- [ ] `javascript:` en markdown queda inerte
- [ ] SVG malicioso no puede subirse o no ejecuta
- [ ] logout borra todo token/handoff
- [ ] handoff expira aunque no se abra la pestaña
- [ ] enlaces HTTPS legítimos siguen funcionando
- [ ] preview `articulo.html` no tiene errores de sintaxis
- [ ] CSP enforce no rompe chat, idiomas, consentimiento, videos ni panel

---

## 8. Matriz final

| ID | Severidad | Estado | Cierre exigido |
|---|---|---|---|
| H-01 | Crítico 9.1 | Confirmado diseño | PAT revocado/rotado + vault regenerado o backend |
| H-02 | Alto 7.6 | Confirmado | CSP enforce y telemetría limpia |
| H-03 | Alto 8.4 | Confirmado código | `javascript:` inerte |
| H-04 | Alto 8.5 | Confirmado en vivo | PoC no ejecuta ni persiste |
| H-05 | Alto 8.4 | Confirmado diseño | SVG bloqueado o saneado+sandbox |
| H-06 | Medio 6.3 | Confirmado | audit limpio |
| H-07 | Bajo 2.0 | Confirmado | HSTS completo + 301 |
| H-08 | Medio 5.3 | Confirmado | fuentes autohospedadas |
| H-09 | Informativo | Confirmado | security.txt |
| H-10 | Bajo | Confirmado | exposición mínima repo/rama |
| H-11 | Bajo | Confirmado | salt/IV rotados |
| H-12 | Bajo | Confirmado | COOP/CORP; COEP evaluada |
| H-13/A-04 | Informativo/Bajo | Parcial | metadatos reducidos/justificados |
| A-01 | Medio operativo | Confirmado preview | sin SyntaxError |
| A-02 | Medio 6.3 | Confirmado | auth legacy eliminada/rotada |
| A-03 | Medio 6.3 | Confirmado DNS | DMARC/CAA y plan SPF/DNSSEC |
| A-05 | Riesgo operativo | Confirmado | pipeline única con checks |

**Criterio de cierre:** ningún crítico/alto se cierra sin corrección desplegada y repetición documentada de la PoC. No cerrar por “riesgo aceptado” sin aprobación expresa del propietario.
