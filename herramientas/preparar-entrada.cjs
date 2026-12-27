// Prepara las capas de la entrada animada (imgs/entrada). Uso: node herramientas/preparar-entrada.cjs [ruta-al-modulo-sharp]
// Cada obra se recorta a su mancha impresa. Lo rojo que vuela sale aparte y su lugar queda en papel o en tinta.
const path = require("path");
const sharp = require(process.argv[2] || "sharp");
const root = path.join(__dirname, "..");
const out = (name) => path.join(root, "imgs/entrada", name);
const H = 1500;

// rect: mancha impresa en fracciones de la foto. Las máscaras usan píxeles de la foto a 1000 de alto (gw es su ancho).
// Canal R: corriente principal. G: corriente secundaria. B: figura cercana, que se mueve con más profundidad.
const scenes = {
  nino: { file: "imgs/catalog/memorias-de-la-ninez-2017.jpg", rect: [0.012, 0.042, 0.966, 0.992], gw: 664,
    mask: `<rect width="664" height="668" fill="#f00"/><rect x="392" y="668" width="272" height="332" fill="#0f0"/><path d="M160 860H390V1000H160Z" fill="#0f0"/>
      <path fill="#00f" d="M335 180 392 188 388 230 356 256 350 325 392 312 386 246 462 240 460 300 424 345 404 405 362 462 370 560 352 655 392 750 388 840 300 850 105 835 112 745 200 752 206 700 232 655 220 580 252 505 236 440 220 372 236 322 292 300 318 250Z"/>` },
  gatos: { file: "imgs/catalog/compania-mistica.jpg", rect: [0.052, 0.247, 0.925, 0.828], gw: 561,
    mask: `<rect width="561" height="1000" fill="#f00"/><circle cx="163" cy="335" r="56" fill="#000"/><path fill="#00f" d="M108 380 225 375 300 395 392 440 395 545 450 640 445 850H110L125 720 105 590 118 480Z"/>` },
  pelota: { file: "imgs/mainBackgroundImg2.jpg", rect: [0.004, 0.004, 0.99, 0.975], gw: 1280,
    mask: `<path d="M0 0H480L330 190 200 260 130 400 130 560 220 620 0 620Z" fill="#f00"/><path d="M905 0H1280V1000H1010L1085 780 1060 600 950 500Z" fill="#0f0"/>
      <path fill="#00f" d="M500 180 640 60 850 60 930 200 890 480 1050 590 1070 780 960 1000H280L210 640 380 730 520 700 620 540 600 420 490 380Z"/>` },
  sol: { file: "imgs/catalog/anastasia.jpg", rect: [0.108, 0.078, 0.885, 0.915], gw: 816,
    mask: `<rect width="816" height="840" fill="#f00"/><circle cx="414" cy="240" r="84" fill="#000"/>
      <path fill="#00f" d="M330 300 480 290 480 420 440 480 560 440 580 520 545 640 600 620 740 540 680 640 640 800 740 930H80L170 830 110 700 70 560 130 620 215 540 230 450 290 440 330 360 340 400 300 500 380 560 365 400Z"/>` },
  manzanas: { file: "imgs/catalog/dualidad.jpg", rect: [0.086, 0.045, 0.905, 0.878], gw: 771,
    mask: `<path fill="#00f" d="M360 385 460 385 470 540 550 560 570 700 480 800 510 890H300L295 600 330 540Z"/>` }
};

(async () => {
  const raw = async (img) => { const { data, info } = await img.raw().toBuffer({ resolveWithObject: true }); return { data, ...info }; };
  const inside = (points, x, y) => {
    let hit = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i], [xj, yj] = points[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const sizes = {};
  for (const [name, { file, rect: [l, t, r, b], gw, mask }] of Object.entries(scenes)) {
    const src = sharp(path.join(root, file)).removeAlpha().toColourspace("srgb");
    const { width: W, height: HH } = await sharp(path.join(root, file)).metadata();
    const img = await raw(src);
    const at = (x, y) => (y * W + x) * 3;
    const cutout = async (box, keep, target) => {
      const [x0, y0, x1, y1] = box.map((v, i) => Math.round(i % 2 ? (v / 1000) * HH : (v / gw) * W));
      const w = x1 - x0, h = y1 - y0, data = Buffer.alloc(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = at(x0 + x, y0 + y), o = (y * w + x) * 4;
        const rgb = [img.data[i], img.data[i + 1], img.data[i + 2]];
        rgb.forEach((v, c) => { data[o + c] = v; });
        data[o + 3] = Math.round(255 * keep(rgb, ((x0 + x) / W) * gw, ((y0 + y) / HH) * 1000));
      }
      await sharp(data, { raw: { width: w, height: h, channels: 4 } }).resize({ width: 512 }).webp({ quality: 88, alphaQuality: 90 }).toFile(out(target));
    };
    const paint = (test, color) => {
      for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
        const i = at(x, y);
        if (test((x / W) * gw, (y / HH) * 1000, img.data[i], img.data[i + 1], img.data[i + 2])) color.forEach((v, c) => { img.data[i + c] = v; });
      }
    };
    if (name === "nino") {
      const body = [[280, 84], [345, 104], [524, 150], [520, 168], [470, 185], [462, 208], [428, 216], [412, 212], [340, 118]];
      const hull = [[268, 74], [540, 140], [580, 185], [560, 200], [500, 200], [556, 245], [530, 288], [500, 275], [440, 232], [405, 225], [388, 200], [330, 122]];
      await cutout([272, 76, 572, 284], ([R, G, B], x, y) => Math.max(inside(body, x, y) ? 1 : 0, inside(hull, x, y) ? Math.min(1, Math.max(0, (R - B - 40) / 50)) : 0), "avion.webp");
      paint((x, y, R, G, B) => inside(hull, x, y) || (y < 330 && R - B > 22), [250, 250, 252]);
    }
    if (name === "manzanas") {
      const apples = [[352, 88, 456, 206], [198, 398, 286, 482], [510, 384, 598, 464]];
      for (const [i, box] of apples.entries()) {
        await cutout(box, ([R, G, B]) => Math.min(1, Math.max(0, (Math.max(R, G, B) - 45) / 70)), `manzana-${i + 1}.webp`);
        paint((x, y) => x > box[0] && x < box[2] && y > box[1] && y < box[3], [14, 10, 10]);
      }
    }
    const box = { left: Math.round(l * W), top: Math.round(t * HH), width: Math.round((r - l) * W), height: Math.round((b - t) * HH) };
    await sharp(img.data, { raw: { width: W, height: HH, channels: 3 } }).extract(box).resize({ height: H }).webp({ quality: 78 }).toFile(out(`${name}.webp`));
    const mw = Math.round((160 * box.width) / box.height) * 2;
    await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${mw}" height="320" preserveAspectRatio="none" viewBox="${l * gw} ${t * 1000} ${(r - l) * gw} ${(b - t) * 1000}"><rect width="3000" height="3000"/>${mask}</svg>`))
      .blur(3).removeAlpha().webp({ quality: 90 }).toFile(out(`${name}-guia.webp`));
    sizes[name] = +(box.width / box.height).toFixed(4);
  }
  console.log(sizes);
})();
