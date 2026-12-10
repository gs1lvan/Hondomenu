# Hondo Menú

Aplicación colaborativa para organizar los menús de cuatro familias en una casa rural. Llegada el 31 de diciembre a las 12:00 y salida el 3 de enero a las 12:00.

## Experiencia

Cuatro pestañas por fecha, con desayuno, comida y cena dentro de cada día. Los turnos fuera de la estancia aparecen como «No corresponde». Se crean nueve menús vacíos: tres desayunos, tres comidas y tres cenas.

| Fecha | Desayuno | Comida | Cena |
| --- | --- | --- | --- |
| 31 de diciembre | No corresponde | Comida de recepción | Cena de fin de año |
| 1 de enero | Desayuno del 1 de enero | Comida de primero de año | Cena de primero de año |
| 2 de enero | Desayuno del 2 de enero | Comida del 2 de enero | Cena del 2 de enero |
| 3 de enero | Desayuno de despedida | No corresponde | No corresponde |

- Comidas y cenas con aperitivos, primero, segundo y postre. Los desayunos admiten una lista libre.
- Cada familia propone, comenta y marca «Nos apetece» una vez por plato.
- La persona que crea el grupo coordina: elige platos y confirma el menú. Un cambio en un plato elegido vuelve a dejarlo pendiente.
- Familias con nombre, adultos, niños y preferencias alimentarias editables.
- Reparto de responsables, raciones, preparación, ingredientes y estado de compra/preparación.
- Vistas «Por días», «Menú acordado» imprimible y «Lo que nos toca».
- Invitaciones mediante enlace y selección de familia. El enlace da acceso al grupo; no verifica la identidad personal. Para grupos de confianza.
- Enlace separado para recuperar la coordinación en otro dispositivo. No se debe compartir como invitación general.

## Persistencia y colaboración

Interfaz HTML/CSS/JavaScript sin dependencias. API en un Cloudflare Worker y datos compartidos en D1 mediante el binding `DB`. Los cambios se consultan cada seis segundos y al volver a la pestaña. Escrituras con control de revisión: si dos familias cambian a la vez, se conserva la primera escritura y se pide revisar la segunda, sin sobrescribirla silenciosamente.

Los datos de menús se guardan en la base de datos. El navegador solo recuerda los enlaces y la familia elegida. Los tokens y claves se generan aleatoriamente y se almacenan como hashes en el servidor. No hay credenciales en este repositorio.

GitHub conserva el código, no los datos de las familias. GitHub Pages por sí solo no ejecuta la API ni mantiene los datos compartidos. El alojamiento configurado está en `.openai/hosting.json`; su audiencia determina quién puede abrirlo. Cada grupo exige, además, su enlace de acceso.

## Desarrollo y comprobaciones

Se requiere Node.js 24. No hay paquetes que instalar.

```sh
npm test
npm run build
npm run validate
npm run dev
```

La previsualización usa SQLite local en `.data/preview.sqlite`, excluido de Git. No contiene ni modifica datos de producción. `scripts/sqlite-adapter.mjs` implementa el contrato D1 para pruebas y desarrollo; producción utiliza D1.

`scripts/build.mjs` reúne la interfaz, el modelo y la API en `dist/server/index.js` y copia el manifiesto y las migraciones a `dist/`. Las migraciones SQL de `drizzle/` se aplican antes del despliegue. No se crea el esquema al atender peticiones.

## Estructura

- `public/`: interfaz, estilos e icono.
- `worker/model.js`: calendario y reglas de colaboración.
- `worker/api.js`: grupos, sesiones y guardado transaccional.
- `drizzle/`: migraciones de esquema.
- `tests/`: pruebas de calendario, permisos, preferencias y concurrencia.
- `scripts/`: construcción, validación y previsualización.

Los menús arrancan vacíos: los platos los deciden las familias.
