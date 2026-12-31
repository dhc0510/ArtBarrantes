# Art.Barrantes

Página estática de la obra gráfica de Lorena Barrantes Elizondo. No usa servidor, base de datos ni compra en línea: las consultas salen por WhatsApp.

- `artworks-data.js`: título, medidas, precio, año y estado de cada obra. Es el único archivo que se edita para cambiar el catálogo.
- `index.html`, `selectedCategory.html` (galería) y `selectedProduct.html` (ficha). Conservan los nombres de la versión anterior para no romper enlaces.
- `estilos.css`, `sitio.js` (común), `entrada.js` (entrada: el avión rojo talla la primera obra y al bajar se abre una sala 3D), `talla.js` (efecto de tallado), `inicio.js`, `galeria.js`, `obra.js`.

## Verla en la compu

Abrir `index.html` con doble clic, o `node herramientas/servidor-local.cjs` y entrar a http://localhost:4180.

## Agregar una obra

1. Guardar la foto en `imgs/catalog/`.
2. Agregarla en `artworks-data.js`.
3. Ejecutar `node herramientas/optimizar-imagenes.cjs`. Necesita el paquete `sharp`, que también se puede indicar como ruta al final del comando.

## Entrada animada

`entrada.js` usa WebGL del propio navegador, sin librerías ni servidor. Si el equipo no tiene tarjeta gráfica, si WebGL no está disponible, si se abre con doble clic o si la persona pidió menos movimiento, se muestra la obra quieta. Las capas de `imgs/entrada/` se regeneran con `node herramientas/preparar-entrada.cjs [ruta de sharp]`. Versiones anteriores: etiquetas `propuesta-1` y `entrada-con-recorrido`.

La sala usa las medidas de `artworks-data.js`. Las obras que cuelgan y su lugar en la pared están en `HANG`, en `entrada.js`: una para pantallas altas y otra para anchas.

## Filtros de la galería

Salen solos de `artworks-data.js`: técnica, edición, tamaño, formato, precio, año y disponibilidad. Una obra nueva aparece en ellos sin tocar código. Los rangos de precio están en `PRICES`, en `galeria.js`. El ancho y el alto se deducen de la medida y de la forma de la foto.

## Publicar

Unir un cambio en `main` lo publica en https://www.artbarrantes.com; otras ramas no publican nada. GitHub revisa los archivos y el servidor pone la versión en línea, la comprueba y vuelve a la anterior si algo falla. `https://www.artbarrantes.com/version.txt` dice qué versión está en línea. Se frena un cambio que quite una página o le pida a Google que no muestre la portada.
