# Mis finanzas, versión 3.0

Tus movimientos viven en el almacenamiento del iPhone, no en estos archivos. Actualizar solo cambia el código.

## Para no perder datos
- Abre la app siempre desde el mismo ícono y no lo borres.
- No cambies el nombre del repositorio ni el usuario de GitHub: con otra dirección, el iPhone la trata como otra app vacía.
- En Ajustes, "Guardar respaldo" crea un archivo con todo. Guárdalo en Archivos o iCloud Drive.
- La app guarda además una copia interna por día de uso (las 7 más recientes) y una copia fija de lo que había antes de la versión 3. Se recuperan en Ajustes, "Restaurar". Estas copias se pierden si borras la app; el archivo no.

## Al publicar un cambio
Sube el número de versión en tres lugares: `VERSION` en `sw.js`, `APP_VERSION` en `app.js` y los `?v=` de `index.html`. Sin eso, el iPhone seguirá mostrando la versión anterior.
