# Mis finanzas — cómo publicarla en tu iPhone

La app son 5 archivos y 2 carpetas. Tus datos NUNCA van en estos archivos: viven solo en el almacenamiento de Safari de tu iPhone.

## 1. Subir a GitHub Pages
1. En github.com crea un repositorio nuevo (por ejemplo `mis-finanzas`). Debe ser **público** (GitHub Pages gratis lo exige). Es seguro: solo contiene código, sin datos ni claves.
2. Sube todo el contenido de esta carpeta (`index.html`, `app.css`, `app.js`, `sw.js`, `manifest.webmanifest` y la carpeta `icons`) a la rama `main`. Con "Add file → Upload files" basta.
3. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root) → Save**.
4. Espera 1–2 minutos. Tu app quedará en `https://TU-USUARIO.github.io/mis-finanzas/`.

## 2. Instalar en el iPhone
1. Abre esa dirección en **Safari** (no en Chrome).
2. Botón Compartir → **Agregar a pantalla de inicio** → Agregar.
3. Abre siempre la app desde ese ícono. Así iOS protege mejor tus datos y funciona sin internet.

## 3. Importante
- No hay respaldo ni exportación: si borras los datos de Safari, eliminas la app o cambias de celular, el historial se pierde.
- Para actualizar la app, reemplaza los archivos en GitHub y vuelve a abrirla con internet una vez.
- La dirección es pública, pero la app abre vacía para cualquiera: solo ve los datos del propio navegador donde se usa.
