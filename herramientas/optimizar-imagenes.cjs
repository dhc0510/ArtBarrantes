// Genera las versiones web de cada obra (imgs/obras) y obras-imagenes.js.
// Uso: node herramientas/optimizar-imagenes.cjs [ruta-al-modulo-sharp]
const fs = require("fs");
const path = require("path");
const sharp = require(process.argv[2] || "sharp");
const root = path.join(__dirname, "..");
const out = path.join(root, "imgs/obras");

// Recortes del fondo de la foto, en fracciones [izq, arriba, der, abajo]. No tocan la obra.
const crops = {
  "compania-mistica": [0, 0.137, 1, 0.982],
  "don-quijote": [0.132, 0.014, 0.872, 0.978],
  "memorias-de-la-ninez-2018": [0.092, 0, 0.945, 1]
};
// Fotos más completas de la misma obra que ya estaban en el proyecto.
const better = {
  "pidiendo-un-deseo": "imgs/Batman.jpg",
  "sonidos-del-mar": "imgs/mainBackgroundImg2.jpg"
};

(async () => {
  const { ARTBARRANTES_PRODUCTS: works } = new Function(
    fs.readFileSync(path.join(root, "artworks-data.js"), "utf8") + ";return { ARTBARRANTES_PRODUCTS };")();
  const sizes = {};
  for (const { slug, main_image_url } of works) {
    const src = path.join(root, better[slug] || main_image_url);
    const meta = await sharp(src).metadata();
    const [l, t, r, b] = crops[slug] || [0, 0, 1, 1];
    const box = {
      left: Math.round(l * meta.width), top: Math.round(t * meta.height),
      width: Math.floor((r - l) * meta.width), height: Math.floor((b - t) * meta.height)
    };
    sizes[slug] = [box.width, box.height];
    for (const w of [480, 720, 960, 1600]) {
      await sharp(src).extract(box).resize({ width: w, withoutEnlargement: true })
        .webp({ quality: { 480: 76, 720: 64 }[w] || 80 }).toFile(path.join(out, `${slug}-${w}.webp`));
    }
  }
  fs.writeFileSync(path.join(root, "obras-imagenes.js"),
    `// Generado por herramientas/optimizar-imagenes.cjs: ancho y alto de cada obra.\nconst ARTBARRANTES_IMAGES = ${JSON.stringify(sizes, null, 2)};\n`);

  // Isotipo del logo, ícono y portada para compartir.
  const face = await sharp(path.join(root, "imgs/logo_art_barrantes.png")).extract({ left: 280, top: 180, width: 420, height: 685 }).linear(1.25, 0)
    .flatten({ background: "#fff" }).toBuffer();
  await sharp(face).resize({ height: 240 }).webp({ quality: 90 }).toFile(path.join(root, "imgs/marca.webp"));
  await sharp(face).resize(180, 180, { fit: "contain", background: "#fff" }).png({ palette: true }).toFile(path.join(root, "imgs/icono.png"));
  const hero = await sharp(path.join(root, "imgs/catalog/memorias-de-la-ninez-2017.jpg")).resize(560, 630, { fit: "cover", position: "top" }).toBuffer();
  const text = Buffer.from(`<svg width="640" height="630" xmlns="http://www.w3.org/2000/svg"><g fill="#fff" font-family="Georgia,serif"><text x="64" y="270" font-size="92" font-weight="700">Memorias</text><text x="64" y="366" font-size="92" font-weight="700">de la niñez</text><text x="64" y="440" font-size="30">Xilografías de Lorena Barrantes</text></g><rect x="64" y="500" width="72" height="10" fill="#d9331c"/></svg>`);
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#0e0d0c" } })
    .composite([{ input: hero, left: 640, top: 0 }, { input: text, left: 0, top: 0 }]).jpeg({ quality: 86 }).toFile(path.join(root, "imgs/compartir.jpg"));
})();
