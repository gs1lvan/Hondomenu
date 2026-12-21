# Hondo Menú

[Abre la aplicación en GitHub Pages](https://gs1lvan.github.io/Hondomenu/).

Menús individuales de cuatro familias para una estancia rural del 31 de diciembre a las 12:00 al 3 de enero a las 12:00.

## Uso

Cada familia entra escribiendo únicamente su palabra de acceso en un solo campo, sin indicar apellidos ni usuario. Se admiten mayúsculas, minúsculas y espacios al principio o al final. La sesión se recuerda en el dispositivo y se puede cerrar con «Salir».

Cada acceso abre exclusivamente el perfil y los menús de su familia. La comprobación se hace en el servidor. No existe un selector para saltar a otra familia ni se admiten los anteriores enlaces individuales. El menú hamburguesa de la esquina superior izquierda reúne «Menús», «Mi familia», «Ver platos para votar», «Lista de la compra», «Ver llegada» y «Ver tutorial». «Ver platos para votar» abre una comparativa de los menús de las cuatro familias por día y turno. Solo comparte platos; los datos personales, las notas del menú y las alergias del perfil siguen en el acceso de cada familia.

Cabecera a sangre, sin logotipo y con una acuarela distinta para cada día: las propuestas seleccionadas 1, 2, 5 y 6, inspiradas en mesas navideñas, casas rurales y paisajes invernales de la sierra de Madrid. La imagen conserva sus proporciones. En móvil la cabecera usa un encuadre más apaisado, aproximadamente 2:1, para mostrar más paisaje y mesa con menos recorte lateral. Los días aparecen justo debajo de la imagen en un selector compacto, con fechas abreviadas en una línea («31 dic», «1 ene», «2 ene», «3 ene»); número y mes usan el mismo cuerpo de letra pequeño. Cada control conserva una altura táctil mínima de 44 px y su etiqueta accesible con la fecha completa. Deslizar horizontalmente sobre la ilustración permite avanzar al día siguiente (izquierda) o volver al anterior (derecha), tanto en el menú como en Ver platos para votar; se detiene en el primer y último día y mantiene los cambios sin guardar. El cambio usa una fusión de 320 ms con un desplazamiento suave en la dirección elegida, como las fotografías de HondoPaseo; también se aplica al pulsar una fecha. Las fechas cambian de color suavemente y los controles permanecen fijos. Se respeta la preferencia del dispositivo de reducir el movimiento y se limpian las animaciones al navegar rápido. La familia está superpuesta en la esquina superior derecha. Se han retirado los botones «Salir» de la cabecera y del pie.

Al abrir la aplicación se muestra una llegada navideña ilustrada de aproximadamente un minuto y medio. Los cuatro coches siguen un camino y el último frena antes del cruce para dejar pasar a la tercera familia. Los adultos salen por delante y los hijos desde atrás; en el Golf de tres puertas pasan por la puerta delantera. El podenco sale del maletero poco después de aparcar y pasea alrededor de la zona mientras las personas bajan y entran. Olfatea, hace pis y sigue recorriendo el exterior hasta que todos han entrado; entonces llama a la puerta cerrada; le abren y vuelve a cerrarse cuando entra. Los peatones mantienen su espacio y la profundidad de coches, puertas, ruedas y personas se ordena según su posición en el suelo. Cada familia se dirige directamente a la entrada después de bajar del coche, sin esperar a las demás ni formar corrillo. La puerta se abre al acercarse los primeros y las personas entran según van llegando, manteniendo su espacio. Los árboles de los extremos tienen hojas y copos de nieve sobre las ramas, con un aspecto acogedor. La luz de la entrada queda detrás de las personas. Al reunirse la familia se ven siluetas y luces navideñas de colores a través de los ventanales.

Tras entrar el perro y cerrarse la puerta, la escena permanece cinco segundos; un fundido a negro de 900 ms da paso a la aplicación con una aparición suave de 850 ms. El botón de entrada permite pasar directamente al fundido. La preferencia de reducir el movimiento acorta las transiciones.

El paisaje se extiende por toda la pantalla, con cielo y suelo ilustrados alrededor de la escena central, sin franjas en móvil ni deformar o recortar la casa y los coches. Se adapta al cambiar el tamaño de la ventana o girar el móvil.

La escena ocupa toda la pantalla, sin eslóganes ni botón «Saltar». «Entrar en HondoMenú» permite acceder en cualquier momento. Se muestra una vez por pestaña y «Ver llegada» permite repetirla. Se respeta la preferencia del dispositivo de reducir el movimiento. En «Mi familia» está el enlace «Cerrar sesión», que invalida la sesión en el servidor y avisa si hay menús pendientes de guardar.

«Guardar todo» guarda de una vez los cambios pendientes de todos los días y turnos de la familia en D1 (Cloudflare), mediante la API compartida del sitio. Se puede pulsar desde cualquier menú. Si falla un guardado, se conservan los menús pendientes para volver a intentarlo; los ya confirmados no se vuelven a enviar. Los cambios pendientes se mantienen en memoria de la pestaña hasta que se guardan. GitHub Pages sirve la interfaz y utiliza la misma API y base de datos.

| Fecha | Desayuno | Comida | Cena |
| --- | --- | --- | --- |
| 31 de diciembre | No corresponde | Deshabilitada | Cena de fin de año |
| 1 de enero | Desayuno del 1 de enero | Comida de primero de año | Cena de primero de año |
| 2 de enero | Desayuno del 2 de enero | Comida del 2 de enero | Cena del 2 de enero |
| 3 de enero | Desayuno de despedida | No corresponde | No corresponde |

La comida del 31 de diciembre está deshabilitada: no se puede editar ni votar y queda fuera de la lista de la compra. Los menús anteriores de ese turno se conservan guardados.

Comidas y cenas: aperitivos, primero, segundo, postre y maridajes. Maridajes empieza vacío y permite añadir las bebidas para acompañar el menú; no aparece en los desayunos. Desayunos: una lista de platos. Cada apartado tiene una lista editable: un plato por fila, añadir con el botón o con Intro, editar el nombre y borrar con ×. Se ha retirado el control de tachado; las propuestas que ya estaban descartadas no se muestran ni recuperan su voto automáticamente, y se pueden volver a añadir como un plato nuevo. Los apartados vacíos muestran una indicación para añadir los platos preferidos; pulsarla abre una fila editable. Los campos vaciados expresamente permanecen vacíos al volver a entrar. Cada familia puede cambiar sus platos y guardar su versión. Las elecciones anteriores y los campos vaciados expresamente se conservan.

Si un apartado del menú está vacío y otra familia ha guardado platos activos para ese mismo día, turno y apartado, aparece «Añade los platos que más te gustan. Si no se te ocurre nada, que sepas que alguien ya ha pensado en algo. Puedes verlo en ver platos para votar». El enlace abre los platos del día y sitúa el foco en el apartado correspondiente. Se aplica también a desayunos y maridajes. Las sugerencias iniciales y los platos tachados no activan el aviso. La consulta se actualiza sin interrumpir la edición ni perder los cambios sin guardar.

«Ver otras propuestas», junto al título de cada apartado, despliega las ideas de las demás familias para ese mismo día, turno y apartado, aunque el menú propio ya tenga platos. Aparecen sin nombres de familias, sin duplicados y de mayor a menor número de apoyos, con sus iconos y corazones para votar o retirar el voto sin salir del menú. Si un plato también está en el menú guardado propio, conserva su apoyo automático. «Ocultar propuestas» pliega la lista y «Ver todos los platos para votar» abre la vista general del día. Los borradores, las notas y el apartado abierto se conservan al votar; la carga de propuestas permite reintentar si falla.

## Tutorial de uso

Al entrar en una familia se ofrece una guía después de la animación de llegada. Explica las fechas, los turnos, cómo añadir, editar y borrar platos, guardar el menú y apoyar platos en Ver platos para votar. Los ejemplos interactivos pertenecen solo a la guía: no crean borradores ni modifican los menús reales, ni envían votos al servidor.

La casilla «No volver a mostrar este tutorial» recuerda la elección en ese navegador para esa familia. Sin marcarla, la guía se ofrece al volver a entrar en otra sesión de la aplicación; no se repite al editar o guardar durante la sesión actual. «Ver tutorial», en el menú hamburguesa, permite repetirla cuando se quiera. El tutorial conserva los cambios pendientes y funciona con teclado y en móvil.

## Platos y votos

«Ver platos para votar» reúne los platos activos por apartado de mayor a menor número de apoyos, con desempate alfabético, sin nombres de familias ni duplicados. Cada plato tiene un botón compacto con corazón y número de apoyos en la misma fila, con etiqueta accesible y un área táctil de 44 px. La ayuda ocupa una línea breve. Cada propuesta activa, incluso anterior a este cambio, suma el apoyo de su familia. Las sugerencias iniciales intactas no suman votos por sí solas. Los votos manuales se combinan sin duplicados. Para retirar el apoyo automático hay que quitar el plato del menú con × y guardar. Los votos manuales se pueden retirar por separado cuando el plato ya no está en el menú propio. Un mismo plato, normalizado por mayúsculas, tildes y espacios, comparte contador cuando aparece en varias familias del mismo turno y apartado; cada familia cuenta una vez. «Alimentos del día» separa Desayuno, Aperitivos, Comida y Cena en el día elegido. Los aperitivos indican su turno al desplegarlos y se excluyen del resto de bloques. Las barras comparten escala y se ocultan los bloques vacíos. Cada plato con apoyo cuenta una vez por turno y apartado según su ingrediente principal. Las barras ordenadas por cantidad permiten consultar los platos. El catálogo incluye 44 categorías y «Sin clasificar». Cada familia puede corregir el ingrediente de sus propuestas al abrir una barra. La elección se comparte por nombre normalizado y no modifica los menús, los votos ni los ingredientes de la compra. Los platos tachados no admiten votos; al mover la última propuesta de un plato sus votos manuales pasan al nuevo turno sin duplicar familias. Se identifica por nombre normalizado y destino único, dando preferencia al mismo apartado. Si se quita y se guarda por separado, la misma familia puede recuperarlos en otro turno en su siguiente guardado de menú. Cambiar de texto no traslada votos a un plato distinto.

Las listas se guardan junto con los campos de texto anteriores, que se migran conservando los saltos de línea y los menús ya escritos. Las sesiones y la base de datos existentes se conservan.

## Cargas de prueba

Una carga opcional en el secreto de servidor `FAMILY_TEST_DATA` permite añadir platos de ejemplo al grupo ya configurado. Se aplica una sola vez después de un inicio de sesión válido, conserva los platos y las notas anteriores y marca cada ejemplo con el identificador de la carga. La configuración se retira al terminar. El modo `remove` permite retirar ejemplos identificados por su ID y su texto original, conservando los platos nuevos y los que una familia haya cambiado por otros. Al guardar se conservan los apartados vacíos y se retiran los votos a ejemplos que ya no están activos. No se incluyen valores de la carga ni credenciales en el repositorio.

## Credenciales y datos

Las palabras de acceso se verifican contra los resúmenes existentes del secreto de servidor `FAMILY_LOGIN_CONFIG`. No se incluyen en el código público ni en el frontend. Se usa PBKDF2/SHA-256, 100 000 iteraciones y una sal distinta por familia. La palabra se comprueba en el servidor para identificar una única familia; si coincide con varias, se rechaza. Los campos `username` de la configuración se conservan para los clientes anteriores durante la actualización. El servidor emite una sesión aleatoria vinculada a la familia; cerrar sesión la invalida en la base de datos.

La configuración privada identifica el grupo ya existente y sus cuatro familias. No se crean grupos nuevos al iniciar sesión y los menús anteriores se conservan.

`scripts/hash-family-logins.mjs` recibe por entrada estándar un JSON con `roomId` y cuatro elementos `users` (`familyId`, `name`, `username`, `password`). Produce la configuración privada con sales y resúmenes, sin las contraseñas. No se debe guardar su entrada o salida en archivos versionados.

## Desarrollo y publicación

La interfaz utiliza ahora una paleta crema, menta y melocotón, tipografía Nunito servida desde el propio sitio y cuatro cabeceras kawaii distintas. Los apartados y pestañas incorporan ilustraciones pintadas de alimentos, sol, luna y taza. Los botones, ayudas, estados vacíos y desplegables conservan sus acciones con un estilo más redondeado. Las imágenes se sirven en WebP; la licencia de Nunito se incluye en `public/fonts/OFL-Nunito.txt`. La pantalla de carga comparte este estilo: casita kawaii nevada sobre fondo crema y menta, copos suaves y tres puntos animados. Conserva los tres segundos mínimos y respeta la preferencia de reducir el movimiento. El icono de instalación, el acceso de iOS, los favicons y las rutas antiguas de iconos usan la casita kawaii; los nombres nuevos evitan reutilizar el icono anterior. La ilustración de carga se precarga desde el HTML.

Node.js 24, sin dependencias de paquetes.

```sh
npm test
npm run build
npm run validate
npm run build:pages
npm run dev
```

Interfaz HTML/CSS/JavaScript. API en un Cloudflare Worker y datos compartidos en D1 (`DB`). La previsualización usa SQLite local en `.data/preview.sqlite`, excluido de Git. Para probar el login localmente, se necesita una configuración de prueba en `FAMILY_LOGIN_CONFIG`; no se deben copiar usuarios reales al repositorio.

`scripts/build.mjs` reúne la interfaz, el modelo, la autenticación y la API en `dist/server/index.js`. Las migraciones de `drizzle/` se aplican antes del despliegue. Los secretos se aplican en el siguiente despliegue.

`scripts/build-pages.mjs` prepara `pages-dist/` con rutas relativas y archivos versionados para evitar cachés antiguas. `.github/workflows/pages.yml` comprueba y publica al actualizar `main`. El frontend de Pages llama a la API del Worker con CORS limitado a su origen y con una sesión de familia en cada petición.

Las pruebas cubren los cuatro accesos con una sola palabra, palabras incorrectas o ambiguas, mayúsculas y espacios, compatibilidad con clientes anteriores, cierre de sesión, aislamiento entre familias, permisos, conservación de menús, accesos antiguos y guardado simultáneo.

## Lista de la compra

La lista reúne los platos con más apoyos de todas las familias, organizada del 31 de diciembre al 3 de enero. Los productos se agrupan por día e indican los platos para los que se usan. Los platos tachados y sin votos quedan fuera. Cuando hay empate en un apartado, hay que elegir una opción para incorporarla a la compra.

Los ingredientes son orientativos, sin cantidades inventadas; las recetas desconocidas o incompletas se muestran en «Ingredientes por concretar». Se pueden marcar productos comprados. Las marcas y la selección de empates se recuerdan en este navegador para el grupo; no se comparten entre dispositivos. Los platos y votos proceden de la misma API de platos y votos y se actualizan automáticamente.

