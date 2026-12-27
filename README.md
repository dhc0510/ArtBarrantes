# Art.Barrantes

Página estática de la obra gráfica de Lorena Barrantes Elizondo. No usa servidor, base de datos ni compra en línea: las consultas salen por WhatsApp.

- `artworks-data.js`: título, medidas, precio, año y estado de cada obra. Es el único archivo que se edita para cambiar el catálogo.
- `index.html`, `selectedCategory.html` (galería) y `selectedProduct.html` (ficha). Conservan los nombres de la versión anterior para no romper enlaces.
- `estilos.css`, `sitio.js` (común), `entrada.js` (entrada animada: el avión talla la primera obra y al bajar se viaja por cinco grabados), `talla.js` (efecto de tallado), `inicio.js`, `galeria.js`, `obra.js`.

## Verla en la compu

Abrir `index.html` con doble clic, o `node herramientas/servidor-local.cjs` y entrar a http://localhost:4180.

## Agregar una obra

1. Guardar la foto en `imgs/catalog/`.
2. Agregarla en `artworks-data.js`.
3. Ejecutar `node herramientas/optimizar-imagenes.cjs`. Necesita el paquete `sharp`, que también se puede indicar como ruta al final del comando.

## Entrada animada

`entrada.js` usa WebGL del propio navegador, sin librerías ni servidor. Si no está disponible, si se abre con doble clic o si la persona pidió menos movimiento, se muestra la obra quieta. Las capas de `imgs/entrada/` se regeneran con `node herramientas/preparar-entrada.cjs [ruta de sharp]`. La versión anterior quedó en la etiqueta `propuesta-1`.

## Filtros de la galería

Salen solos de `artworks-data.js`: técnica, edición, tamaño, formato, precio, año y disponibilidad. Una obra nueva aparece en ellos sin tocar código. Los rangos de precio están en `PRICES`, en `galeria.js`. El ancho y el alto se deducen de la medida y de la forma de la foto.
