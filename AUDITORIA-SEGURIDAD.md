# Auditoría de seguridad — tercera revisión Piramicasa

**Fecha:** 22 de diciembre de 2026  
**Ámbito:** `www.piramicasa.com`, `rapzell.github.io/vista-previa-web`, `rapzell/piramicasa@gh-pages` (`ca340c5`) y `rapzell/vista-previa-web@main` (`de48594`).  
**Método:** pruebas no destructivas; sin crackeo, fuerza bruta, subida de archivos ni borrado/modificación de contenido. La prueba XSS usó solo el marcador benigno `window.__pmAuditXss4` y se limpió el almacenamiento de sesión.

> Documento publicado temporalmente para el agente de remediación. Contiene detalles accionables; retirarlo del acceso público al terminar.

---

## Resumen ejecutivo

Las últimas reparaciones corrigen correctamente varios problemas importantes:

- `Cache-Control: no-cache, must-revalidate` ya aparece en HTML.
- La CSP ya está en modo **enforcing**, no `Report-Only`.
- El chatbot ya no ejecuta el payload probado; el input queda escapado y el renderer usa nodos/texto seguro para las respuestas.
- Google Fonts ya no se cargan desde Google en la home: las fuentes están autohospedadas y `font-src` quedó limitado a `'self'`.
- DMARC y CAA ya existen.
- No se detectaron secretos en claro, sourcemaps ni backups expuestos.

Aun así, **siguen existiendo vulnerabilidades/riesgos relevantes**:

1. **Crítico:** el vault del panel sigue público y el token de GitHub sigue dependiendo de una contraseña descifrable offline.
2. **Alto residual:** la CSP enforce sigue permitiendo `'unsafe-inline'` en `script-src`; si aparece cualquier XSS, seguirá ejecutándose.
3. **Medio:** `master` sigue con `next@15.5.19` y sin sincronizar las correcciones; la rama fuente no es una fuente de verdad segura.
4. **Bajo:** HSTS sigue sin `includeSubDomains`/`preload` y HTTP sigue devolviendo 302; falta DNSSEC y SPF sigue en `~all`.

---

## 1. Crítico abierto — R-01: token de GitHub protegido solo por contraseña en el navegador

**Severidad:** crítica.  
**Ubicación:** `/admin/`, `admin/index.html`, `assets/admin-app.js`, cadena `gh-pages` → SFTP producción.

Estado verificado:

```js
window.PM_ADMIN_API = '';
window.PM_ADMIN_VAULT = {"v":1,"salt":"...","iv":"...","ct":"..."}
```

`PM_ADMIN_API` sigue vacío, por tanto el modo actual continúa siendo descifrado directo en el navegador. El vault es público para cualquier visitante. Quien obtenga la contraseña del panel puede derivar la clave offline y recuperar el token. Como el workflow despliega `gh-pages` por SFTP a producción, escribir en `gh-pages` equivale a controlar la web.

No se pudo verificar sin usar credenciales si el token antiguo está revocado ni si el actual tiene scope mínimo y caducidad corta. Esto debe confirmarse manualmente en GitHub.

### Corrección necesaria

- Confirmar que todos los tokens anteriores están revocados.
- Mantener el token actual como fine-grained, solo este repo, `Contents: write`, caducidad ≤90 días.
- Migrar el panel a una arquitectura con backend/Cloudflare Worker/proxy OAuth: el token nunca debe existir ni cifrado ni descifrado en el navegador.
- Mientras tanto: contraseña de 5+ palabras, 2FA en GitHub, cerrar sesión tras editar y monitorizar commits/deploys.

---

## 2. Alto residual — R-02: CSP enforce, pero con `'unsafe-inline'`

Cabecera actual observada:

```text
Content-Security-Policy:
default-src 'self';
script-src 'self' 'unsafe-inline' https://www.googletagmanager.com;
style-src 'self' 'unsafe-inline';
font-src 'self';
img-src 'self' data: blob: https://i.ytimg.com https://*.tiktokcdn-eu.com;
connect-src 'self' https://api.github.com https://www.google-analytics.com https://www.googletagmanager.com;
frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com;
object-src 'none'; base-uri 'none'; form-action 'self';
frame-ancestors 'none'; upgrade-insecure-requests
```

Mejora importante: ya no es `Report-Only` y ya limita orígenes externos. Sin embargo, `'unsafe-inline'` en `script-src` permite handlers y scripts inline. Por tanto, si aparece cualquier XSS en el futuro, la CSP no impedirá la ejecución; solo limitará parte de la exfiltración/carga externa.

### Corrección necesaria

- Externalizar los scripts inline o usar hashes/nonces.
- Objetivo final: `script-src 'self' https://www.googletagmanager.com` sin `'unsafe-inline'`.
- Después valorar quitar también `'unsafe-inline'` de `style-src`.
- Mantener `object-src 'none'`, `base-uri 'none'`, `form-action 'self'` y `frame-ancestors 'none'`.

---

## 3. Verificación del chatbot y la caché

### Caché

HTML actual:

```text
Cache-Control: no-cache, must-revalidate
```

Assets JS:

```text
Cache-Control: max-age=604800
```

Esto es correcto siempre que cada cambio lleve bump de versión. En la versión actual la home referencia `chatbot.js?v=20261222r`, `overrides.js?v=20261222r` y `site-search.js?v=20261222r`.

### XSS en vivo

Payload probado:

```html
<img src=x onerror="window.__pmAuditXss4=(window.__pmAuditXss4||0)+1">
```

Resultado en `www.piramicasa.com`:

- `window.__pmAuditXss4 = 0`
- HTML del mensaje de usuario: `&lt;img src=x onerror=...&gt;`
- No ejecutó ni inicialmente ni como HTML activo.
- `sessionStorage` fue limpiado después.

**Estado:** H-04/R-04 cerrados en producción actual.

---

## 4. Medio — R-05: repositorio fuente y dependencias siguen desactualizados

`origin/master` sigue en `d863f89` y declara:

```json
"next": "15.5.19",
"react": "19.2.7",
"react-dom": "19.2.7"
```

Las correcciones de seguridad se han aplicado en `gh-pages`, no en `master`. Esto mantiene una divergencia peligrosa: cualquier rebuild desde `master` puede reintroducir código/configuración antigua y dependencias vulnerables.

### Corrección necesaria

- Sincronizar las correcciones a `master` o declarar otra rama fuente de verdad.
- Actualizar Next al menos a `15.5.31` o una línea compatible posterior.
- Ejecutar `npm audit --omit=dev` en CI y añadir Dependabot/Renovate.
- Evitar ediciones de seguridad solo sobre el artefacto exportado.

---

## 5. Riesgos menores restantes

### HSTS/redirección

- Actual: `Strict-Transport-Security: max-age=63072000`.
- HTTP directo sigue devolviendo `302` en lugar de 301.
- Faltan `includeSubDomains` y `preload`.

No activar `includeSubDomains` hasta verificar HTTPS en todos los subdominios. Después:

```text
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
```

### DNS/correo

Mejoras verificadas:

```text
_dmarc.piramicasa.com TXT "v=DMARC1; p=quarantine"
piramicasa.com CAA 0 issue "sectigo.com"
piramicasa.com CAA 0 issue "letsencrypt.org"
```

Pendiente:

- SPF sigue en `~all`; valorar `-all` tras confirmar emisores legítimos.
- No hay DS/DNSSEC.
- DMARC no incluye `rua`, por lo que no habrá reportes de alineamiento. Añadir por ejemplo:
  `v=DMARC1; p=quarantine; rua=mailto:piramicasa@protonmail.com; fo=1; adkim=s; aspf=s`

### Otros sinks

Se revisaron los nuevos assets migrados (`site-search.js`, `hero-gallery.js`, `social-carousel.js`, `i18n.js`, `mobile-menu.js`, `consent.js`). No apareció una vía directa no privilegiada de XSS:

- `site-search.js` usa `innerHTML`, pero sobre un índice estático; el input del usuario solo filtra.
- `hero-gallery.js` usa HTML estático para UI.
- No se detectaron `postMessage`, `eval`, `new Function` ni `document.write` en assets propios.
- `articulo.html` sigue aplicando `safeUrl` a enlaces e imágenes.
- Los JSON de contenido actuales no contienen `javascript:`, `<script`, handlers ni `data:text/html`.

Son riesgo latente bajo si en el futuro esos datos pasan a ser dinámicos/editables.

---

## 6. Comprobaciones limpias

- `.git/HEAD` 404
- `.env` 404
- `AUDITORIA-SEGURIDAD.md` 404 antes de esta publicación
- `netlify.toml` 404
- `assets/uploads/` 403
- `/.well-known/security.txt` 200
- `TRACE` 403; `PUT`/`DELETE` 405
- sin `.map` ni secretos en claro detectados
- Google Fonts remotas ya no observadas en la home
- `/admin/` sigue con `noindex,nofollow`

---

## 7. Prioridad final para remediación

### P0 — imprescindible

1. Eliminar la necesidad de vault/token en navegador mediante backend/Worker/proxy.
2. Confirmar revocación y scope mínimo del token actual/anterior.
3. Retirar este informe del acceso público cuando el agente lo haya consumido.

### P1 — alta prioridad

4. Quitar `unsafe-inline` de `script-src` tras externalizar/hash de scripts inline.
5. Sincronizar `master` y actualizar dependencias.
6. Añadir `rua` a DMARC.

### P2 — endurecimiento

7. DNSSEC, SPF `-all` si procede, HSTS completo tras inventario de subdominios.
8. Revisar COEP si no rompe integraciones.
9. Endurecer `site-search`/`i18n`/`social-carousel` contra futuros datos dinámicos usando construcción DOM segura.
