# Auditoría de seguridad — cuarta revisión Piramicasa

**Fecha:** 23 de diciembre de 2026  
**Ámbito:** `www.piramicasa.com`, `rapzell.github.io/vista-previa-web`, `rapzell/piramicasa@gh-pages` (`49fe2c4`) y `rapzell/vista-previa-web@main` (`20fcee1`).  
**Método:** revisión no destructiva; sin crackeo, fuerza bruta, subida de archivos ni modificación de contenido.

> Documento publicado temporalmente para el agente de remediación. Contiene detalles accionables; retirarlo del acceso público al terminar.

---

## Resumen ejecutivo

Se han aplicado mejoras reales: resultados de búsqueda con DOM seguro, limpieza de URLs, caché HTML correcto, CSP enforce, chatbot corregido, fuentes autohospedadas, DMARC/CAA y eliminación del informe anterior. No aparecieron secretos en claro, `eval`, `new Function`, `document.write` ni listeners `postMessage` en assets propios.

Sin embargo, **las correcciones críticas pendientes no se han aplicado**. La web sigue sin poder considerarse blindada por tres motivos:

1. **Crítico sin cambios:** el vault del panel sigue público y `PM_ADMIN_API` sigue vacío.
2. **Alto residual sin cambios:** CSP enforce sigue permitiendo `'unsafe-inline'` en `script-src`.
3. **Medio sin cambios:** `master` sigue en `next@15.5.19` y no está sincronizado con `gh-pages`.

Además, durante las pruebas el servidor empezó a devolver **429** incluso para rutas normales después de varias peticiones. Esto es positivo como mitigación de abuso, pero impidió completar la verificación en vivo de las nuevas reglas de redirección limpia. Hay que revisar esas reglas en staging o desde otra ventana/IP antes de darlas por cerradas.

---

## 1. Crítico abierto — vault/token del panel sin cambios

**Severidad:** crítica.

Evidencia actual en producción:

```js
window.PM_ADMIN_API = '';
window.PM_ADMIN_VAULT = {"v":1,"salt":"F/wmlOm44n0oNlcfFCJMqg==","iv":"Ej+XxwCAbkrx/hfH","ct":"t7VA1..."}
```

El vault es el mismo tipo de blob público descifrable offline si se obtiene la contraseña. La cadena de despliegue sigue siendo `gh-pages` → GitHub Actions → SFTP mirror a producción, por lo que el token sigue siendo control indirecto de la web.

No hay evidencia de rotación nueva respecto a la revisión anterior: salt/IV/ciphertext observados son los mismos. Tampoco puede verificarse desde fuera si el token viejo fue revocado o si el actual tiene scope mínimo.

### Corrección obligatoria

1. Confirmar en GitHub que todos los PAT antiguos están revocados.
2. Rotar el token actual si no se hizo después de estas auditorías.
3. Mantenerlo fine-grained, solo este repo, `Contents: write`, caducidad ≤90 días.
4. Eliminar la arquitectura de vault cliente: usar backend/Cloudflare Worker/proxy OAuth para que ningún token de escritura esté en el navegador.
5. Mientras no exista backend: contraseña de 5+ palabras, 2FA en GitHub, cerrar sesión tras editar y monitorizar commits/deploys.

---

## 2. Alto residual — CSP enforce pero con `'unsafe-inline'`

Cabecera actual:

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

La CSP ya está activa, lo cual es una mejora real. Pero `script-src` incluye `'unsafe-inline'`; por tanto, si aparece cualquier XSS, los handlers/scripts inline seguirán ejecutándose. La CSP actual limita orígenes externos, pero no impide el escenario más importante: robo del token/contraseña del panel mediante inyección inline.

### Corrección obligatoria

- Externalizar los scripts inline o usar hashes/nonces.
- Objetivo final: `script-src 'self' https://www.googletagmanager.com` sin `'unsafe-inline'`.
- Mantener `object-src 'none'`, `base-uri 'none'`, `form-action 'self'` y `frame-ancestors 'none'`.
- Revisar en paralelo si se puede eliminar `'unsafe-inline'` de `style-src` sin romper diseño.

---

## 3. Medio abierto — `master` sigue vulnerable y divergente

`origin/master` continúa en `d863f89` y declara:

```json
"next": "15.5.19",
"react": "19.2.7",
"react-dom": "19.2.7"
```

Las correcciones existen solo en el artefacto `gh-pages`. Esto significa que una reconstrucción desde `master` puede reintroducir dependencias vulnerables o perder correcciones de seguridad.

### Corrección obligatoria

- Sincronizar las correcciones a `master` o declarar otra rama fuente de verdad.
- Actualizar Next al menos a `15.5.31` o línea compatible posterior.
- Ejecutar `npm audit --omit=dev` en CI.
- Añadir Dependabot/Renovate.

---

## 4. Correcciones verificadas como cerradas o mejoradas

- Chatbot: renderer actual seguro; la prueba anterior ya no ejecuta.
- Caché: HTML sirve `Cache-Control: no-cache, must-revalidate`.
- Assets JS/CSS: cacheados 7 días con bumps de versión; estrategia aceptable si se mantiene el bump sistemático.
- Fuentes: Google Fonts ya no se observa en producción; `font-src 'self'`.
- `site-search.js`: resultados ahora se construyen con `createElement`/`textContent`; ya no concatena títulos/URLs en HTML.
- DMARC existe: `v=DMARC1; p=quarantine`.
- CAA existe para `sectigo.com` y `letsencrypt.org`.
- No se detectaron secretos en claro ni `piramicasa2026`.
- No se detectaron `eval`, `new Function`, `document.write` ni `postMessage` en assets propios.
- El informe anterior había sido retirado correctamente antes de esta publicación.

---

## 5. Punto pendiente de verificación — nuevas redirecciones limpias

El nuevo `.htaccess` redirige `.html` a URLs limpias usando:

```apache
RewriteCond %{THE_REQUEST} \s/+(.*?)\.html[\s?] [NC]
RewriteRule ^ /%1 [R=301,L]
```

No se pudo completar la prueba en vivo porque el servidor comenzó a responder 429. No afirmo que exista open redirect, pero este tipo de reescritura debe probarse expresamente con:

```text
//evil.example/x.html
/%2f%2fevil.example/x.html
/%5c%5cevil.example/x.html
/articulo.html?a=test
/index.html
/es/index.htm.html
```

Condición de cierre:

- ninguna variante debe producir `Location: //evil.example/...` ni salir del origen;
- query strings deben conservarse correctamente;
- no debe haber bucles de redirección;
- `.html` legacy debe responder 301 una única vez a la URL limpia;
- rutas sensibles deben seguir 404/403.

---

## 6. Riesgos menores restantes

- HSTS: `max-age=63072000`, pero sin `includeSubDomains`/`preload`.
- HTTP directo seguía mostrando 302 en la revisión anterior; confirmar tras la expiración del 429.
- SPF sigue `~all`; valorar `-all` tras validar emisores.
- DMARC no incluye `rua`; sin ello no hay reportes de alineamiento.
- Falta DNSSEC/DS.
- COEP sigue ausente; opcional si rompe integraciones.
- La vista previa en GitHub Pages no puede reproducir cabeceras personalizadas y no debe usarse para probar secretos.

---

## 7. Prioridad final

### P0 — imprescindible

1. Eliminar vault/token del navegador mediante backend/Worker/proxy OAuth.
2. Rotar/revocar tokens y confirmar scope mínimo.
3. Quitar `'unsafe-inline'` de `script-src` tras externalizar/hash de scripts.
4. Retirar este informe del acceso público cuando el agente lo haya consumido.

### P1

5. Sincronizar `master`, actualizar Next/React y activar auditoría de dependencias en CI.
6. Probar las nuevas redirecciones limpias contra open redirect/bucles una vez desaparezca el 429.
7. Añadir `rua` a DMARC.

### P2

8. DNSSEC, SPF `-all` si procede, HSTS completo tras inventario de subdominios.
9. Valorar COEP.
10. Mantener el patrón DOM seguro aplicado a `site-search` en cualquier futuro contenido dinámico.
