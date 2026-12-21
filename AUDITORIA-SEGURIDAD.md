# Re-auditoría de seguridad — Piramicasa

**Fecha:** 21 de diciembre de 2026  
**Alcance:** `www.piramicasa.com`, `rapzell.github.io/vista-previa-web`, `rapzell/piramicasa@gh-pages`, `rapzell/vista-previa-web@main` y estado de `master`.  
**Método:** re-auditoría no destructiva. Sin crackeo, fuerza bruta, subida de archivos ni modificación/borrado de contenido. Las pruebas XSS usaron solo marcadores benignos `window.__pmAudit...` y después se limpió `sessionStorage`.

> **Aviso:** contiene detalles accionables. Se publica temporalmente a petición del propietario para que otro agente aplique correcciones; debe retirarse del acceso público al terminar la remediación.

---

## 1. Resumen ejecutivo

Las correcciones son reales y mejoran mucho la seguridad: el XSS del chatbot está corregido en la versión actual, el markdown valida URLs, el visor de la vista previa ya no está roto, el chunk legacy `/acceso` y `netlify.toml` fueron eliminados, se publicó `security.txt`, se añadió HSTS de dos años, COOP/CORP y una CSP en modo observación. No encontré secretos en claro, sourcemaps ni backups accesibles.

La web **todavía no está blindada**. Persisten tres riesgos principales:

1. **Crítico residual:** el panel sigue descifrando en el navegador un token de GitHub protegido solo por una contraseña. La rotación mitiga, pero no elimina la arquitectura de riesgo.
2. **Alto residual:** la CSP sigue siendo `Report-Only` y contiene `'unsafe-inline'`; actualmente no bloquea XSS.
3. **Nuevo problema P0:** los HTML no tienen `Cache-Control` y los JS se cachean 7 días. En una prueba real, un navegador recurrente cargó la versión vulnerable antigua desde caché y el XSS anterior siguió ejecutándose. Con una URL nueva se cargó la versión corregida y el payload quedó inerte.

Además, `master` sigue con `next@15.5.19`; los parches están solo en `gh-pages`, manteniendo la divergencia entre fuente y producción.

---

## 2. Estado de hallazgos anteriores

| ID | Estado | Resumen |
|---|---|---|
| H-01 Vault/token panel | **Parcial, sigue abierto / crítico** | Vault rotado, pero sigue público y descifrable offline si se obtiene la contraseña. No se pudo verificar revocación/scope real del token. |
| H-02 CSP | **Parcial, sigue abierto / alto** | Hay CSP, pero es `Report-Only`, sin endpoint de reportes y con `'unsafe-inline'`. |
| H-03 Markdown URLs | **Corregido** | `safeUrl()` bloquea `javascript:`, `data:text/html`, esquemas relativos de protocolo y controla `data:image/*`. |
| H-04 XSS chatbot | **Corregido en versión actual; residual por caché** | `chatbot.js?v=20261221s` escapa input del usuario. Versiones antiguas cacheadas aún son vulnerables. |
| H-05 SVG uploads | **Mitigado/cerrado en flujo del panel** | SVG rechazado; `assets/uploads` está vacío. Validación solo cliente, no frontera frente a escritura directa del repo. |
| H-06 Dependencias | **Abierto / medio** | `master` sigue en `next@15.5.19`; parches no sincronizados con el repositorio fuente. |
| H-07 HSTS/redirección | **Parcial / bajo** | `max-age=63072000`, pero sin `includeSubDomains`/`preload`; HTTP directo devolvió 302. |
| H-08 Google Fonts | **Abierto / bajo-medio privacidad** | Home y panel siguen cargando Google Fonts remotas. |
| H-09 security.txt | **Cerrado** | `/.well-known/security.txt` devuelve 200 con contacto, expiración y canonical. |
| H-10 Repo/preview público | **Abierto / estructural** | Repo público; GitHub Pages no permite cabeceras personalizadas. |
| H-11 Salt/IV | **Mitigado** | Nuevos salt/IV tras rotación; siguen fijos por versión del vault. |
| H-12 COOP/CORP/COEP | **Parcial** | COOP/CORP presentes; COEP ausente. |
| H-13 Metadatos/sourcemaps | **Cerrado en lo probado** | Sin `.map`, backups ni secretos en claro. |
| A-01 Preview `articulo.html` roto | **Corregido** | La regex ya no está corrupta. |
| A-02 Chunk `/acceso` | **Cerrado** | Devuelve 404 y `piramicasa2026` ya no aparece. |
| A-04 `netlify.toml` | **Cerrado** | Devuelve 404 y no está en producción. |

---

## 3. Hallazgos abiertos y nuevos

### R-01 — Crítico residual: el panel sigue entregando el vault a cualquier visitante

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:H/AT:P/PR:N/UI:N/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N` = **9.1 crítico**

`window.PM_ADMIN_VAULT` sigue presente; `PM_ADMIN_API` sigue vacío, así que continúa el modo directo de descifrado en navegador. La cadena de despliegue sigue siendo `gh-pages` → GitHub Actions → SFTP mirror a `/html/`, por lo que escritura en `gh-pages` equivale a control de producción.

No pude confirmar sin credenciales si el token anterior fue revocado ni si el actual es realmente fine-grained con solo `Contents: write` y caducidad corta. El antiguo ciphertext permanece en la historia git; por eso revocar el token anterior es indispensable.

**Acciones:** verificar revocación/scope/caducidad en GitHub, usar contraseña de 5+ palabras, 2FA en GitHub, y migrar a un backend/Cloudflare Worker/proxy OAuth para que ningún token de escritura exista en el navegador.

### R-02 — Alto residual: CSP no protege todavía

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:P/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N` = **7.6 alto**

Cabecera actual: `Content-Security-Policy-Report-Only` con `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com` y sin `report-uri`/`report-to`.

Problemas:

- `Report-Only` no bloquea.
- `'unsafe-inline'` anula gran parte de la protección anti-XSS incluso si se activa enforce.
- No hay telemetría centralizada; mirar la consola del propio navegador no sustituye una fase de observación real.

**Plan:** inventariar scripts inline, externalizarlos o usar hashes, probar en staging y activar CSP enforce sin `'unsafe-inline'` en `script-src`. Mantener `object-src 'none'`, `base-uri 'none'`, `form-action 'self'` y `frame-ancestors 'none'`.

### R-03 — Nuevo P0: caché obsoleto mantiene activo el XSS antiguo

**Evidencia reproducida**

1. El navegador de prueba cargó inicialmente `overrides.js?v=20261104c` y `chatbot.js?v=20261116a` con `transferSize: 0` (desde caché).
2. El payload benigno `<img src=x onerror="window.__pmAuditXss2=...">` ejecutó: `__pmAuditXss2 = 1` y quedó HTML crudo en `pm-chat-hist` antiguo.
3. Al abrir una URL nueva se cargó `chatbot.js?v=20261221s`; el payload quedó como texto (`&lt;img...&gt;`), `__pmAuditXss3 = 0` y tras recargar no ejecutó.
4. Producción sirve HTML sin `Cache-Control`/`Expires`; el JS lleva `Cache-Control: max-age=604800`.

**Conclusión:** la corrección es correcta, pero su propagación no es fiable. Visitantes recurrentes pueden seguir usando HTML/JS vulnerables durante días por caché heurística.

**Parche `.htaccess`:**

```apache
<IfModule mod_headers.c>
  <FilesMatch "\.html?$">
    Header always set Cache-Control "no-cache, must-revalidate"
  </FilesMatch>
</IfModule>
```

Ideal: assets con hash de contenido y `immutable`; mientras se usen query strings, el HTML debe revalidarse siempre.

### R-04 — Latente: las respuestas del bot siguen usando `innerHTML`

**Severidad actual media/latente; alta si se conecta a datos dinámicos.**

El input del usuario ya usa `textContent`, pero las respuestas del bot siguen haciendo aproximadamente:

```js
bubble.innerHTML = text.replace(/\n/g, '<br>')
```

y hay interpolación de títulos en respuestas (`split('{t}').join(_tl)`). Actualmente `PM_CB_ARTICLES` está hardcodeado, así que no hay vía no privilegiada demostrada. Aun así, cualquier futura integración con JSON/API/CMS reintroducirá XSS.

**Corrección:** construir nodos con `textContent`, `document.createTextNode` y `<br>` explícitos. Si se necesita negrita, crear elementos `<strong>` con texto, nunca concatenar HTML.

### R-05 — Dependencias y repositorio fuente desactualizados/divergentes

**CVSS 4.0:** `CVSS:4.0/AV:N/AC:L/AT:P/PR:N/UI:N/VC:N/VI:N/VA:L/SC:N/SI:N/SA:N` = **6.3 medio**

`origin/master` sigue en `d863f89` y `package.json` declara `next: 15.5.19`. Los commits de seguridad `ddd4008` y `fba7ed7` solo están en `gh-pages`. El artefacto estático atenúa parte del riesgo de Next, pero la fuente de verdad sigue vulnerable y divergente.

**Acciones:** sincronizar correcciones a `master`, actualizar Next al menos a `15.5.31` o línea compatible posterior, ejecutar `npm audit --omit=dev` en CI y añadir Dependabot/Renovate.

### R-06 — Sesión del panel sigue siendo sensible a XSS

Mejoras verificadas: logout limpia token/contraseña/handoff, el handoff caduca a 5 minutos y se valida antes de activar edición. Persisten contraseña/PAT en `sessionStorage` y handoff temporal en `localStorage`, sin 2FA ni rate limiting. Esto es consecuencia de R-01/R-02; no se resuelve cambiando de storage, sino eliminando el token del navegador y activando CSP real.

### R-07 — Workflow anti-XSS débil

`deploy-ssh.yml` usa una lista negra regex sobre solo `content/overrides.json` y `content/articles.json`. No cubre todos los event handlers ni otros assets/JSON, y quien tenga el token puede modificar el workflow. Sirve como control accidental, no como frontera de seguridad. La protección real deben ser renderers seguros, CSP enforce y privilegio mínimo del token.

### R-08 — DNS/correo sigue sin endurecer

**CVSS 4.0 orientativo:** **6.3 medio** para suplantación/entrega condicional.

Estado:

```text
TXT  v=spf1 include:_spf.buzondecorreo.com ~all
DMARC  NXDOMAIN
CAA  sin registros
DS/DNSSEC  sin registros
MX 10 mx.buzondecorreo.com.
```

Recomendaciones:

1. DMARC inicial: `v=DMARC1; p=none; rua=mailto:piramicasa@protonmail.com; fo=1; adkim=s; aspf=s`; tras monitorizar, pasar a `quarantine`/`reject`.
2. CAA para el emisor real. El certificado actual es Sectigo DV; ejemplo: `CAA 0 issue "sectigo.com"`, confirmando antes cómo renueva el hosting.
3. Valorar DNSSEC y endurecer SPF a `-all` solo tras verificar todos los emisores legítimos.

### R-09 — HSTS/redirección incompletos

`Strict-Transport-Security: max-age=63072000` es una mejora, pero faltan `includeSubDomains`/`preload`. HTTP directo devolvió 302 aunque `.htaccess` contiene reglas 301; probablemente hay redirección en VirtualHost. No activar `includeSubDomains` hasta inventariar subdominios (`ftp`, `panel`, `webmail`, etc.) y confirmar HTTPS válido en todos.

### R-10 — Google Fonts sigue remota

Home y `/admin/` siguen usando `fonts.googleapis.com`/`fonts.gstatic.com`. Riesgo de privacidad/cadena de suministro bajo-medio. Recomendación: autohospedar en `/assets/fonts/`, usar `font-display: swap` y quitar Google Fonts de CSP.

### R-11 — Vista previa sin cabeceras personalizadas

`/admin/` en preview devuelve 404 y el visor corrupto está corregido. GitHub Pages solo aplica HSTS de plataforma; no permite CSP/XFO/COOP/CORP personalizados y devuelve `Access-Control-Allow-Origin: *` (bajo impacto para estáticos sin credenciales). No usar la preview para validar cabeceras ni probar secretos.

### R-12 — Otros sinks HTML auditados

Revisé `site-search.js`, `social-carousel.js`, `i18n.js`, `consent.js`, `mobile-menu.js`, `edit-mode.js`, `articulos.html` y `articulo.html`.

- `site-search.js` concatena resultados, pero el índice es estático y el input del usuario solo filtra.
- `social-carousel.js` usa principalmente propiedades DOM; `social-videos.json` es estático, aunque no valida estrictamente esquemas.
- `i18n.js` usa `innerHTML` en claves `data-i18n-html`; hoy las traducciones son estáticas, pero sería XSS si se cargan desde contenido editable.
- `articulos.html` ahora aplica `safeUrl` a imágenes y PDFs.
- No encontré `target="_blank"` sin `noopener` en HTML/JS propio.

---

## 4. Evidencias adicionales

### Archivos sensibles en producción

```text
.git/HEAD 404                 .env 404
backup.zip/out.zip 404        AUDITORIA-SEGURIDAD.md 404
chunk /acceso legacy 404      netlify.toml 404
.github/workflows/deploy-ssh.yml 404
_cms-setup/LEEME.md 404       assets/uploads/ 403
content/ 403                  package.json 404
```

`content/articles.json` y `content/overrides.json` son públicos por diseño y actualmente están vacíos (`{"items":[]}`).

### Métodos HTTP

`TRACE 403`, `PUT 405`, `DELETE 405`, `OPTIONS 200`. TRACE está correctamente bloqueado; OPTIONS 200 no mostró impacto aquí.

### TLS/certificado

TLS 1.2/1.3; certificado Sectigo DV para `piramicasa.com` y `www.piramicasa.com`, válido hasta el 21/03/2027. No se repitió testssl completo porque no había cambios relevantes.

### Secretos/sourcemaps

No se encontraron PATs, claves típicas, `piramicasa2026` ni archivos `.map` en los árboles actuales.

---

## 5. Checklist de cierre

### Cerrado o sustancialmente corregido

- [x] XSS del chatbot en versión actual.
- [x] Validación de esquemas en artículos.
- [x] Visor de preview reparado.
- [x] SVG rechazado en el flujo del panel.
- [x] `security.txt` publicado.
- [x] Chunk `/acceso` legacy eliminado.
- [x] `netlify.toml` eliminado.
- [x] Sin sourcemaps ni secretos en claro detectados.
- [x] TRACE bloqueado.
- [x] Informe anterior retirado del acceso público.

### Pendiente antes de considerar la web blindada

- [ ] Confirmar revocación real del PAT anterior.
- [ ] Eliminar/encapsular el vault en backend/Worker.
- [ ] `Cache-Control: no-cache` para HTML.
- [ ] Renderer seguro del chatbot sin `innerHTML`.
- [ ] CSP enforce y eliminación progresiva de `'unsafe-inline'`.
- [ ] Actualizar dependencias y sincronizar `master` con `gh-pages`.
- [ ] DMARC/CAA y valoración DNSSEC.
- [ ] HSTS completo tras inventario de subdominios.
- [ ] Autohospedar fuentes.
- [ ] Revisar COEP si no rompe integraciones.
- [ ] Mejorar workflow anti-XSS o tratarlo solo como control auxiliar.

---

## 6. Recomendación final

La web está mejor que antes, pero no debe considerarse blindada. El riesgo principal sigue siendo **token cliente + CSP no efectiva**, y la corrección del chatbot queda invalidada para algunos usuarios recurrentes por la caché actual.

No apliqué cambios ni hice push porque cualquier push a `gh-pages` despliega producción inmediatamente. El siguiente paso seguro es preparar y revisar un parche local con: `Cache-Control` para HTML, renderer seguro del chatbot, CSP enforce probada, endurecimiento de `.htaccess` y sincronización/actualización del repositorio fuente.
