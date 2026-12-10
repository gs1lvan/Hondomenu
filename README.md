# Hondo Menú

Menús individuales de cuatro familias para una estancia rural del 31 de diciembre a las 12:00 al 3 de enero a las 12:00.

[Abre la aplicación en GitHub Pages](https://gs1lvan.github.io/Hondomenu/). La interfaz es pública; cada menú requiere el enlace individual de su familia. La API y la base de datos siguen en el alojamiento del Worker.

## Pantallas

Cabecera a sangre, sin logotipo sobre la imagen y con una ilustración distinta para cada día, sin presentación inicial. Cada escena conserva su proporción original de 4:1, también en móvil. Los controles de familia y accesos aparecen bajo la cabecera. Pestañas de fecha y de desayuno, comida y cena. Cada familia parte de un menú inicial ya escrito, modifica directamente lo que quiera y guarda su versión. No hay propuestas, votaciones ni confirmaciones.

| Fecha | Desayuno | Comida | Cena |
| --- | --- | --- | --- |
| 31 de diciembre | No corresponde | Comida de recepción | Cena de fin de año |
| 1 de enero | Desayuno del 1 de enero | Comida de primero de año | Cena de primero de año |
| 2 de enero | Desayuno del 2 de enero | Comida del 2 de enero | Cena del 2 de enero |
| 3 de enero | Desayuno de despedida | No corresponde | No corresponde |

Comidas y cenas: aperitivos, primero, segundo y postre. Desayunos: un campo libre. Todos admiten notas opcionales. Se pueden escribir varios platos en cada apartado. Los menús iniciales están definidos en `DEFAULT_MENUS` dentro de `worker/model.js`. Se precargan en familias nuevas y turnos sin editar; las elecciones ya guardadas y los apartados vaciados expresamente se conservan.

## Acceso de las familias

La persona que crea el grupo rellena su propio menú y genera enlaces individuales para las otras tres familias desde «Accesos». No existe un selector para saltar a otra familia.

Cada token queda vinculado a una familia en el servidor. La API solo devuelve su perfil y sus menús; rechaza cambiar de familia aunque se manipule la petición. El creador puede gestionar los enlaces, pero su token tampoco permite editar los menús de otras familias. Quien tenga un enlace individual puede acceder a esa familia, por lo que debe compartirse únicamente con sus miembros.

«Mi acceso» permite guardar el enlace personal para usarlo en otro dispositivo. Los tokens se almacenan como hashes en el servidor. El navegador recuerda el acceso; los menús se guardan en la base de datos compartida.

Las estadísticas de coincidencias quedan para una fase posterior. Cada familia decide su menú de forma independiente.

## Actualización desde la primera versión

Se conserva el acceso del creador y se cierran los antiguos enlaces generales e invitados. El creador debe generar los nuevos enlaces individuales. Los textos anteriores se recuperan como elecciones de la familia que los había escrito. Los datos originales se conservan en almacenamiento para recuperación, pero no se incluyen en las respuestas privadas de cada familia.

## Desarrollo

Node.js 24, sin dependencias de paquetes.

```sh
npm test
npm run build
npm run validate
npm run dev
```

Interfaz HTML/CSS/JavaScript. API en Cloudflare Worker y datos en D1 (`DB`). La previsualización usa SQLite en `.data/preview.sqlite`, excluido de Git. Las cuatro escenas de cabecera se guardan en `public/dias-cabeceras.webp`; el día seleccionado determina qué escena se muestra. Se incluyen tanto en el Worker como en la publicación de Pages.

Las escrituras comprueban la versión del menú concreto. Familias distintas pueden guardar a la vez; dos dispositivos que cambien el mismo menú reciben un aviso para revisar antes de sobrescribir. Los borradores de texto se conservan al cambiar de pestaña dentro de la sesión, y se avisa al salir si quedan cambios sin guardar.

`scripts/build.mjs` genera el Worker en `dist/server/index.js` y copia el manifiesto y las migraciones. Las migraciones de `drizzle/` se aplican antes del despliegue. GitHub guarda el código; GitHub Pages por sí solo no ejecuta la API.

Las pruebas cubren calendario, guardado privado, suplantación de familia, concurrencia, conservación de textos y cierre de accesos antiguos. GitHub Actions ejecuta estas comprobaciones en cada cambio.

## Publicación en GitHub Pages

`npm run build:pages` genera `pages-dist/` con rutas relativas, aptas para `/Hondomenu/`. El flujo `.github/workflows/pages.yml` comprueba y publica automáticamente al actualizar `main`.

El frontend de Pages llama a la API del Worker mediante `public/config.js`, generado con el origen de la API. El Worker permite CORS exclusivamente desde el origen del frontend y exige el mismo token individual en cada petición. No se incluyen claves de familias en los archivos publicados.

Si ya creaste un grupo en la dirección anterior, «Mi acceso» proporciona un enlace a Pages que conserva ese acceso.
