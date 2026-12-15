# Política de Páginas Web Públicas Editables (HTML / CSS / JS Planos)

> **Alcance:** Aplica a **todas las páginas web públicas y de documentación del proyecto** alojadas en `docs/` para GitHub Pages (landing page, especificación `.mka`, guías, páginas multimedia o futuras secciones informativas). No aplica a la aplicación de escritorio React + Tauri ubicada en `src/`.

---

## 1. Regla Principal

**Toda página web pública del proyecto DEBE entregarse como HTML plano directamente editable a mano (`docs/*.html` + `docs/site.css` + `docs/site.js` en Vanilla JS)**, sin requerir Node.js, Vite, React, bundlers ni pasos de compilación para modificar textos, enlaces o incrustar contenido multimedia.

---

## 2. Motivo de la Política

El mantenedor edita las páginas web manualmente para incorporar nuevos bloques, imágenes, audio, video y documentación. Un flujo compilado (`site/` → Vite → `docs/site-assets/`) impide editar directamente los archivos finales en `docs/` y añade complejidad innecesaria en la navegación y mantenimiento web.

---

## 3. Reglas Operativas Obligatorias

1. **Edición directa en `docs/`:**
   - Página principal: `docs/index.html`
   - Páginas derivadas: `docs/mka-format.html` y cualquier nueva página `docs/<nombre>.html`
   - Estilos y scripts compartidos: `docs/site.css` y `docs/site.js`
   - Recursos multimedia locales: `docs/media/` (imágenes, audio, video referenciados con rutas relativas `./media/...`).
2. **Prohibido introducir bundlers para el sitio público:**
   - No crear carpetas fuente paralelas (`site/`, `website/`) que requieran `npm run build` para actualizar `docs/index.html`.
   - No sobrescribir ni tocar el `index.html` de la raíz del repositorio (ese archivo pertenece exclusivamente a Vite + Tauri v2 para la aplicación de escritorio).
3. **Bilingüismo nativo (ES / EN):**
   - Toda página pública debe incluir soporte bilingüe (`ES` / `EN`) mediante atributos `data-i18n="es"` / `data-i18n="en"` sincronizados con `vozzbook-site-lang` en `localStorage` y parámetro `?lang=es|en`.
4. **Compatibilidad GitHub Pages:**
   - Mantener `docs/.nojekyll` y usar exclusivamente rutas relativas (`./site.css`, `./site.js`, `./mka-format.html`, `./media/...`) para que funcione tanto al abrir el HTML localmente como bajo subrutas de GitHub Pages (`https://<usuario>.github.io/<repo>/`).
5. **Preservación de diseño:**
   - Conservar la estética editorial limpia de VozzBook (`Fraunces` + `Plus Jakarta Sans` + `JetBrains Mono`, neutros cálidos `#F7F7F5` / `#181816`, acento `#1D4ED8`, modo claro/oscuro, sin gradientes neón ni *AI slop*).
