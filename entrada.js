// Entrada: el avión rojo cruza la pantalla y va tallando "Memorias de la niñez". Al bajar, la cámara se aleja y
// se descubre que esa obra cuelga en una sala, junto a otras, cada una con su forma y su medida.
// El recorrido depende solo de cuánto se ha bajado: avanza, retrocede y sigue al resto de la página sin retener nada.
// WebGL2 sin librerías. Las capas de la entrada salen de herramientas/preparar-entrada.cjs.
(() => {
  const root = document.querySelector(".opening");
  if (!root) return;
  const stage = root.querySelector(".opening__stage");
  const canvas = stage.querySelector("canvas");
  const copy = root.querySelector(".opening__copy");
  const note = root.querySelector(".opening__room");
  const spots = root.querySelector(".opening__spots");
  const plain = () => root.classList.add("is-plain");
  const gl = !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    canvas.getContext("webgl2", { alpha: false, antialias: true, depth: true, powerPreference: "high-performance" });
  if (!gl) return plain();

  // u, v: fracción de la lámina. Las medidas del avión, fracción de su alto.
  const SCENE = { ratio: 0.6665, focus: [0.5, 0.3] };
  // Sala, en centímetros. El centro de "Memorias de la niñez" es el origen y la pared está en z = 0.
  const TALL = 64, THICK = 4;
  const HANG = {
    alta: { floor: -120, box: [-62, 63, -94, 77], works: {
      "sonidos-del-mar": [0, 56], fusionados: [-40, 62.5], "memorias-de-la-ninez-2018": [43.5, 65],
      dualidad: [-44.9, 22], intentando: [46.6, 26], "el-beso": [-45.1, -26], "compania-mistica": [43, -22],
      ancestrales: [-43.5, -74], anastasia: [0, -61], "pidiendo-un-deseo": [45.5, -70]
    } },
    ancha: { floor: -74, box: [-112, 122, -50, 44], works: {
      dualidad: [-45.9, 20], "memorias-de-la-ninez-2018": [-45.5, -20], intentando: [47.4, 22], fusionados: [42.2, -19.5],
      "compania-mistica": [-83.6, 22], "el-beso": [-86, -27], "sonidos-del-mar": [93.4, 17], ancestrales: [87.3, -28],
      anastasia: [-127, 6], "pidiendo-un-deseo": [138.3, 8], "don-quijote": [-165.6, 4], "las-viajeras": [173, 4],
      "la-viajera": [-201.5, 2], "mi-nina-interior": [207.5, 2]
    } }
  };
  const MAX = 16;
  const PLANE = { at: [0.654, 0.145], size: [0.316, 0.219], nose: Math.atan2(-0.13, -0.23) };

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Una sola caja sirve para la pared, el piso y cada lienzo.
  const VERT = `#version 300 es
    in vec3 a, n; uniform mat4 view; uniform vec3 at, size; uniform float mirror, floorY;
    out vec3 pos, nor; out vec2 uv;
    void main(){ uv = vec2(a.x + .5, .5 - a.y); pos = at + a * size; nor = n;
      vec3 p = pos; if (mirror > .5) p.y = 2. * floorY - p.y; gl_Position = view * vec4(p, 1.); }`;
  const HEAD = `#version 300 es
    precision highp float;
    in vec3 pos, nor; in vec2 uv; out vec4 o;
    uniform float mirror, floorY;
    const vec3 INK = vec3(.055,.051,.047), PAPER = vec3(.985,.982,.972);
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  `;
  const WALL_FRAG = HEAD + `
    uniform vec4 works[${MAX}]; uniform float lit[${MAX}]; uniform int count; uniform float zone;
    float soft(vec2 d, vec2 h, float b){ vec2 q = smoothstep(-b, b, h - abs(d)); return q.x * q.y; }
    void main(){
      float light = 0., shadow = 0.;
      for (int i = 0; i < count; i++) {
        vec4 w = works[i]; vec2 d = pos.xy - w.xy;
        vec2 e = (d - vec2(0., 5.)) / (w.zw * .5 + vec2(17., 21.));
        light += lit[i] * exp(-dot(e, e) * 1.15);
        // La luz viene de arriba: sombra corta y definida, más una larga y difusa.
        shadow = max(shadow, lit[i] * max(soft(d + vec2(0., 1.6), w.zw * .5 + .4, 2.2) * .82, soft(d + vec2(0., 7.), w.zw * .5 + 1., 10.) * .6));
      }
      light = 1. - exp(-light * 1.5);
      float grain = noise(pos.xy * 1.9) * .5 + noise(pos.xy * .23) * .5;
      vec3 c;
      if (zone > .5) {               // piso pulido: deja ver el reflejo
        float near = exp(-pos.z / 95.);
        float glow = 0.;
        for (int i = 0; i < count; i++) { float d = (pos.x - works[i].x) / (works[i].z * .5 + 34.); glow += lit[i] * exp(-d * d); }
        glow = 1. - exp(-glow * .8);
        c = INK + vec3(.20, .085, .06) * glow * near * (.85 + .3 * grain);
        o = vec4(c, mix(1., mix(.92, .5, near), glow)); return;
      }
      c = INK + vec3(.66, .095, .05) * light * (.93 + .14 * grain) * (1. - shadow);
      float base = pos.y - floorY;   // zócalo
      if (base < 9.) c = mix(INK, c, .34) + vec3(.10, .03, .02) * light * smoothstep(.9, 0., abs(base - 8.6));
      o = vec4(c, 1.);
    }`;
  const WORK_FRAG = HEAD + `
    uniform sampler2D tex; uniform float on, ready, dim;
    void main(){
      vec3 c;
      if (nor.z > .5) c = texture(tex, uv).rgb * mix(1.03, .87, uv.y) * ready;
      else c = vec3(.90, .875, .83) * (nor.y > .5 ? .98 : nor.y < -.5 ? .2 : .52) * mix(1., .72, uv.y);
      o = vec4(mix(INK, c, mix(dim, 1., on)), 1.);
    }`;
  const FRAG = HEAD + `
    uniform sampler2D tex, guide, inkMask;
    uniform vec4 glue;             // centro y tamaño actuales de la obra en px, y tamaño inicial
    uniform vec2 res, sway, start;
    uniform float time, open, shown;
    void main(){
      if (nor.z < .5) { o = vec4(mix(INK, vec3(.90, .875, .83) * (nor.y > .5 ? .98 : nor.y < -.5 ? .2 : .52), shown), 1.); return; }
      vec2 size = vec2(.6665, 1.), t = uv;
      vec3 g = texture(guide, t).rgb;
      t -= sway * (g.b - .25) / size;
      // El cielo gira alrededor de la luna y el agua corre.
      vec2 m = (t - vec2(.516, .182)) * size;
      vec2 flow = vec2(-m.y, m.x) / max(length(m), .05) * g.r * .052 + vec2(-1., .06) * g.g * .045;
      float a = fract(time * .16), b = fract(a + .5);
      vec3 c = mix(texture(tex, t - flow * (a - .5)).rgb, texture(tex, t - flow * (b - .5)).rgb, abs(2. * a - 1.));
      float w = clamp(510. / glue.z, .05, .3);
      vec3 col = mix(INK, PAPER, smoothstep(.46 - w, .46 + w, dot(c, vec3(.3, .55, .15))));
      col *= mix(1., mix(1.03, .87, uv.y), shown);
      vec2 p = (vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - glue.xy) * glue.w / glue.z + start;
      float n = noise(uv * vec2(9., 34.)) * .7 + noise(uv * vec2(40., 90.)) * .3;
      float k = mirror > .5 ? shown : max(texture(inkMask, p / res).r, smoothstep(n - .07, n + .07, open * 1.16 - .08));
      o = vec4(mix(INK, col, k), 1.);
    }`;
  const SPRITE_VERT = `#version 300 es
    in vec2 a; uniform vec2 res, at; uniform vec4 m; out vec2 uv;
    void main(){ uv = a * .5 + .5; vec2 p = at + vec2(m.x * a.x + m.z * a.y, m.y * a.x + m.w * a.y);
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.); }`;
  const SPRITE_FRAG = `#version 300 es
    precision highp float; in vec2 uv; uniform sampler2D tex, inkMask; uniform vec2 res; uniform float alpha, shade, masked, open; out vec4 o;
    void main(){ vec4 c = texture(tex, uv); float k = c.a * alpha;
      if (masked > .5) k *= texture(inkMask, vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res).r * (1. - open) + open * k;
      o = vec4(mix(clamp((c.rgb - .5) * 1.12 + .53, 0., 1.), vec3(.05), shade) * k, k); }`;

  const program = (vert, frag) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(([type, source]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, "a");
    gl.bindAttribLocation(p, 1, "n");
    gl.linkProgram(p);
    const at = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(p, i);
      at[name.replace("[0]", "")] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  };
  let main, wall, canvasP, sprite;
  try { main = program(VERT, FRAG); wall = program(VERT, WALL_FRAG); canvasP = program(VERT, WORK_FRAG); sprite = program(SPRITE_VERT, SPRITE_FRAG); } catch (error) { console.warn(error); return plain(); }
  const buffer = (data, sizes) => {
    const vao = gl.createVertexArray(), stride = sizes.reduce((a, b) => a + b) * 4;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    sizes.reduce((offset, size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset); return offset + size * 4; }, 0);
    return vao;
  };
  const flat = buffer([-1, -1, 1, -1, -1, 1, 1, 1], [2]);
  // Caja de lado 1: primero el frente, luego los cuatro cantos.
  const cube = buffer([[0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].flatMap(([x, y, z]) => {
    const u = z ? [1, 0, 0] : x ? [0, 0, -x] : [1, 0, 0], v = z || x ? [0, 1, 0] : [0, 0, -y];
    return [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]].flatMap(([p, q]) => [...[0, 1, 2].map((i) => ([x, y, z][i] + u[i] * p + v[i] * q) / 2), x, y, z]);
  }), [3, 3]);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const texture = (source) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
      .forEach(([key, value]) => gl.texParameteri(gl.TEXTURE_2D, key, value));
    return t;
  };
  const load = async (path) => {
    const img = new Image();
    img.src = `imgs/${path}.webp`;
    await img.decode();
    return texture(img);
  };

  /* Marco de tinta: se abre a golpes de gubia detrás del avión y deja lugar al texto. */
  const ink = document.createElement("canvas");
  const ictx = ink.getContext("2d");
  let W = 0, H = 0, dpr = 1, quality = 1, area, cuts = [], cutDone = 0, inkTex, flight = [];

  const spline = (points, t) => {
    const f = clamp(t, 0, 0.99999) * (points.length - 1), i = Math.floor(f), u = f - i;
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[clamp(i + k, 0, points.length - 1)]);
    return b.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3));
  };
  const randomizer = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function drawCut({ x, y, angle, length, width, bend }) {
    ictx.save();
    ictx.translate(x, y);
    ictx.rotate(angle);
    ictx.beginPath();
    ictx.moveTo(-length / 2, 0);
    ictx.bezierCurveTo(-length / 4, -width, length / 4, -width * 0.8 + bend, length / 2, bend);
    ictx.bezierCurveTo(length / 4, width * 0.8 + bend, -length / 4, width, -length / 2, 0);
    ictx.fill();
    ictx.restore();
  }
  const uploadInk = () => {
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, inkTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
  };

  function planCuts() {
    cuts = [];
    const rnd = randomizer(23);
    const short = Math.min(area.w, area.h), step = Math.max(20, short / 22);
    const fade = short * (area.wide ? 0.34 : 0.24);
    const trail = Array.from({ length: 60 }, (_, i) => [...spline(flight, i / 59), i / 59]);
    for (let gy = area.y - step; gy < H + step; gy += step) for (let gx = area.x - step; gx < W + step; gx += step) {
      const x = gx + (rnd() - 0.5) * step, y = gy + (rnd() - 0.5) * step;
      const side = area.wide ? x - area.x : area.y + area.h - y;
      const edge = Math.min(side / fade, (y - area.y) / (step * 1.5) + 0.35);
      if (edge < 0.02 || rnd() > edge * 1.5) continue;
      const solid = edge > 0.72;
      let when = 9, angle = 0;
      for (let i = 0; i < trail.length; i++) {
        const [tx, ty, , t] = trail[i], w = t * 0.86 + Math.hypot(x - tx, y - ty) / (short * 2.1);
        if (w < when) { when = w; const n = trail[Math.min(i + 1, 59)], b = trail[Math.max(i - 1, 0)]; angle = Math.atan2(n[1] - b[1], n[0] - b[0]); }
      }
      if (!solid) angle = area.wide ? 1.15 + (rnd() - 0.5) * 0.35 : -0.12 + (rnd() - 0.5) * 0.4;
      if (solid) for (let n = 0; n < 2; n++) cuts.push({ x: x + (rnd() - 0.5) * step, y: y + (rnd() - 0.5) * step, when: when - 0.13 + rnd() * 0.12, angle: angle + (rnd() - 0.5) * 0.3, length: step * (3 + rnd() * 3), width: step * (0.18 + rnd() * 0.2), bend: 0 });
      cuts.push({ x, y, when: when + 0.05 + rnd() * 0.09, angle: angle + (rnd() - 0.5) * 0.5, length: step * (solid ? 4.2 : 2.4 + rnd() * 2.4), width: step * (solid ? 1.75 : 0.16 + Math.max(edge, 0) * 0.6), bend: (rnd() - 0.5) * step * 0.5 });
    }
  }

  function layout(force) {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!force && w === W && Math.abs(h - H) < 90) return;
    W = w; H = h;
    dpr = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(6.5e6 / (W * H))) * quality;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const wide = matchMedia("(min-width: 861px), (orientation: landscape)").matches;
    const top = 60, text = copy.offsetTop;
    area = wide ? { wide, x: W * 0.4, y: top, w: W * 0.6, h: H - top } : { wide, x: 0, y: top, w: W, h: Math.max(60, text - top + (H < 420 ? -16 : 26)) };
    const at = (u, v, s) => [area.x + u * area.w, area.y + v * area.h, s];
    const rest = framing(1), [rx, ry] = toScreen(rest, PLANE.at);
    flight = [at(-0.55, 1.3, 3.4), at(0.35, 0.86, 3), at(1.02, 0.5, 2.4), at(0.72, 0.04, 1.8), at(0.16, 0.14, 1.35), at(0.12, 0.6, 1.5), at(0.55, 0.74, 1.4), at(0.92, 0.5, 1.15), [rx, ry, 1]];
    planCuts();
    cuts.sort((a, b) => a.when - b.when);
    ink.width = Math.min(1100, Math.round(W * 1.6)); ink.height = Math.round((ink.width * H) / W);
    ictx.scale(ink.width / W, ink.width / W);
    ictx.fillStyle = "#000"; ictx.fillRect(0, 0, W, H);
    ictx.fillStyle = "#fff";
    if (!inkTex) inkTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, inkTex);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    hangWorks();
    const n = cutDone; cutDone = 0;
    if (n) openInk(9); else uploadInk();
  }
  function openInk(t) {
    const from = cutDone;
    while (cutDone < cuts.length && cuts[cutDone].when <= t) drawCut(cuts[cutDone++]);
    if (cutDone !== from) uploadInk();
  }

  // Encuadre de una lámina dentro del área tallada.
  function framing(zoom) {
    const size = Math.max(area.h, area.w / SCENE.ratio) * zoom, w = size * SCENE.ratio;
    return { size, x: area.x + clamp(area.w / 2 - SCENE.focus[0] * w, area.w - w, 0), y: area.y + clamp(area.h / 2 - SCENE.focus[1] * size, area.h - size, 0) };
  }
  const toScreen = (f, [u, v]) => [f.x + u * f.size * SCENE.ratio, f.y + v * f.size];

  /* Sala */
  const cache = new Map();
  let hang, room = [], F = 1, end, full = false;
  // Enlace invisible que acompaña a cada obra colgada.
  const linkTo = (work) => {
    const link = document.createElement("a");
    link.href = AB.href(work);
    link.innerHTML = `<span>${AB.esc(work.title)}<small>${AB.esc(work.dimensions)}</small></span>`;
    // Al apoyar el dedo la obra se adelanta; si el gesto resulta ser un desplazamiento, vuelve a su lugar.
    link.addEventListener("pointerdown", () => link.classList.add("is-pressed"));
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) link.addEventListener(type, () => link.classList.remove("is-pressed"));
    return link;
  };
  const first = { x: 0, y: 0, w: TALL * SCENE.ratio, h: TALL, link: linkTo(AB.bySlug("memorias-de-la-ninez-2017")), far: 0, lift: 0 };
  let arrived = 0;
  function hangWorks() {
    const name = W / H < 0.85 ? "alta" : "ancha";
    F = (W < H ? 1.2 : 1.12) * H;
    if (hang !== HANG[name]) {
      hang = HANG[name];
      room = Object.entries(hang.works).map(([slug, [x, y]]) => {
        const work = AB.bySlug(slug), long = Math.max(...work.dimensions.match(/\d+/g).map(Number));
        const [w, h] = work.ratio > 1 ? [long, long / work.ratio] : [long * work.ratio, long];
        return { work, x, y, w, h, link: linkTo(work), far: Math.hypot(x, y), lift: 0 };
      });
      const most = Math.max(...room.map((item) => item.far));
      room.forEach((item) => { item.from = 0.08 + 0.36 * (item.far / most); });
      spots.replaceChildren(first.link, ...room.map((item) => item.link));
      if (full) hangTextures();
    }
    // Encuadre final: las obras quedan centradas sobre el texto, en cualquier pantalla.
    const box = [...hang.box], side = Math.max(14, W * 0.035), top = Math.min(64, H * 0.08);
    const bottom = note.offsetTop - 14;
    if (hang === HANG.ancha) { // en pantallas menos anchas muestra menos obras y más cerca
      const half = clamp(((box[3] - box[2]) * (W - side * 2)) / (bottom - top) / 0.76, 138, 234) / 2;
      box[0] = 5 - half; box[1] = 5 + half;
    }
    const k = Math.min((W - side * 2) / (box[1] - box[0]), (bottom - top) / (box[3] - box[2])) * 0.96;
    end = { d: F / k, x: (box[0] + box[1]) / 2, y: (box[2] + box[3]) / 2 + ((top + bottom) / 2 - H / 2) / k };
  }
  async function hangTextures() {
    full = true;
    const size = Math.max(W, H) * dpr > 1900 ? 960 : 480;
    for (const { work } of room) if (!cache.has(work.slug)) {
      cache.set(work.slug, { ready: 0 });
      try { cache.get(work.slug).tex = await load(`obras/${work.slug}-${size}`); } catch { /* la obra queda en tinta */ }
    }
  }
  let eye, basis, view;
  function look(s, f, turn, tilt) {
    const k0 = f.size / TALL, d0 = F / k0;
    const cx = (W / 2 - f.x - (f.size * SCENE.ratio) / 2) / k0, cy = (f.y + f.size / 2 - H / 2) / k0;
    const d = d0 * (end.d / d0) ** s, m = clamp((d - d0) / (end.d - d0));
    const C = [mix(cx, end.x, m), mix(cy, end.y, m), THICK];
    const dir = [Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)];
    eye = C.map((v, i) => v + dir[i] * d);
    const right = [Math.cos(turn), 0, -Math.sin(turn)];
    const up = [dir[1] * right[2], dir[2] * right[0] - dir[0] * right[2], -dir[1] * right[0]];
    basis = { right, up, front: dir.map((v) => -v), d };
    const dot = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
    const near = 3, far = 4000, a = (2 * F) / W, b = (2 * F) / H, q = (far + near) / (far - near), w = (2 * far * near) / (far - near);
    const g = basis.front;
    view = [right[0] * a, up[0] * b, g[0] * q, g[0], right[1] * a, up[1] * b, g[1] * q, g[1], right[2] * a, up[2] * b, g[2] * q, g[2],
      dot(right) * a, dot(up) * b, dot(g) * q - w, dot(g)];
  }
  // Punto de la sala en pantalla, con su escala en píxeles por centímetro.
  function project(x, y, z) {
    const v = [x - eye[0], y - eye[1], z - eye[2]], dot = (a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
    const k = F / Math.max(1, dot(basis.front));
    return [W / 2 + dot(basis.right) * k, H / 2 - dot(basis.up) * k, k];
  }
  function box(p, x, y, z, w, h, t, count = 30) {
    gl.uniform3f(p.at.at, x, y, z); gl.uniform3f(p.at.size, w, h, t);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  const setView = (p, mirror) => {
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.at.view, false, view);
    gl.uniform1f(p.at.mirror, mirror); gl.uniform1f(p.at.floorY, hang.floor);
  };

  function drawSprite(tex, x, y, w, h, { rot = 0, squash = 1, alpha = 1, shade = 0, masked = 0, open = 0 } = {}) {
    if (alpha <= 0.003 || w < 1) return;
    const c = Math.cos(rot), s = Math.sin(rot), a = (w / 2) * dpr, b = (h / 2) * dpr;
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(sprite.at.at, x * dpr, y * dpr);
    // El alabeo comprime el avión a lo ancho de su eje.
    const n = PLANE.nose, k = 1 - squash, nx = Math.cos(n + Math.PI / 2), ny = Math.sin(n + Math.PI / 2);
    const bank = (vx, vy) => { const d = (vx * nx + vy * ny) * k; return [vx - d * nx, vy - d * ny]; };
    const turn = ([vx, vy]) => [vx * c - vy * s, vx * s + vy * c];
    const X = turn(bank(a, 0)), Y = turn(bank(0, b));
    gl.uniform4f(sprite.at.m, X[0], X[1], Y[0], Y[1]);
    gl.uniform1f(sprite.at.alpha, alpha); gl.uniform1f(sprite.at.shade, shade); gl.uniform1f(sprite.at.masked, masked); gl.uniform1f(sprite.at.open, open);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  const FLIGHT = 3.1;
  // Vuelta del avión por la sala: cuánto se aparta de su lugar (en partes de la pantalla) y cuánto se acerca a la cámara.
  const TOUR = [[0, 0, 0], [0.1, 0.1, 0.18], [-0.24, 0.2, 0.36], [-0.3, -0.14, 0.4], [0.06, -0.26, 0.22], [0, 0, 0]];
  let tex, guide, plane, s = 0, goal = 0, startAt = 0, last = 0, time = 0, frame = 0, visible = true, slow = 0, checked = 0;
  const pointer = [0, 0], sway = [0, 0];

  // Entra volando y queda sobre las manos del niño. Al alejarse la cámara da una vuelta por la sala y regresa.
  function drawPlane(age) {
    const u = 1 - (1 - Math.min(1, age / FLIGHT)) ** 1.7;
    const home = [(PLANE.at[0] - 0.5) * TALL * SCENE.ratio, (0.5 - PLANE.at[1]) * TALL];
    const hands = project(home[0], home[1], THICK + 0.5);
    const spot = (v) => { const [x, y, near] = spline(TOUR, v); return [hands[0] + x * W, hands[1] + y * H, hands[2] / (1 - near)]; };
    const inRoom = Math.max(smooth(0.9, 1, u), smooth(0, 0.08, s));
    const [a, b, c] = [0, 0.012, 0.05].map((step) => spline(flight, Math.min(1, u + step)));
    const here = spot(s), base = PLANE.size[0] * TALL * here[2], scale = mix(a[2], 1, inRoom);
    let heading = Math.atan2(b[1] - a[1], b[0] - a[0]), turnBy = age < FLIGHT ? (1 - smooth(0.8, 1, u)) * (1 - inRoom) : 0;
    let bank = turnBy && Math.sin(Math.atan2(c[1] - a[1], c[0] - a[0]) - heading) * 1.2;
    const calm = smooth(FLIGHT - 0.6, FLIGHT + 1.2, age), tour = smooth(0.02, 0.16, s) * (1 - smooth(0.84, 1, s)) * inRoom;
    if (tour > turnBy) {
      const next = spot(Math.min(1, s + 0.02));
      heading = Math.atan2(next[1] - here[1], next[0] - here[0]); turnBy = tour; bank = Math.sin(s * Math.PI * 3) * 0.32 * tour;
    }
    const x = mix(a[0], here[0], inRoom) + Math.sin(age * 1.3) * base * 0.03 * calm;
    const y = mix(a[1], here[1], inRoom) + Math.sin(age * 1.9) * base * 0.05 * calm;
    const turn = Math.atan2(Math.sin(heading - PLANE.nose), Math.cos(heading - PLANE.nose));
    const rot = turn * turnBy + Math.sin(age * 1.6) * 0.045;
    const w = base * scale, h = w * (PLANE.size[1] / PLANE.size[0]);
    const squash = 1 - Math.min(0.6, Math.abs(bank) * 0.6), lift = Math.max(0.2, scale - 0.8) * base * 0.16;
    drawSprite(plane, x + lift, y + lift * 1.5, w, h, { rot, squash, alpha: 0.2 * (1 - tour), shade: 1, masked: 1, open: smooth(0.04, 0.3, s) });
    drawSprite(plane, x, y, w, h, { rot, squash });
  }

  function placeLinks() {
    const on = s > 0.86, open = s > 0.34;
    if (note.inert === on) { note.classList.toggle("is-on", on); spots.classList.toggle("is-on", on); note.inert = !on; arrived = on ? time : 0; }
    if (copy.inert !== s > 0.1) copy.inert = s > 0.1;
    if (spots.hidden === open) spots.hidden = !open;
    if (!open) return;
    [first, ...room].forEach((item) => {
      const { link, x, y, w, h } = item;
      const at = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => project(x + (i * w) / 2, y + (j * h) / 2, THICK));
      const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), l = Math.min(...xs), t = Math.min(...ys), r = Math.max(...xs), b = Math.max(...ys);
      // Solo se puede tocar lo que asoma lo suficiente.
      const seen = r - Math.max(0, l) > (r - l) * 0.25 && W - l > (r - l) * 0.25 && t < H;
      link.hidden = !seen;
      const place = [l, t, r, b];
      if (seen && !item.place?.every((v, n) => Math.abs(v - place[n]) < 0.7)) { item.place = place; link.style.cssText = `transform:translate(${l.toFixed(1)}px,${t.toFixed(1)}px);width:${(r - l).toFixed(1)}px;height:${(b - t).toFixed(1)}px`; }
    });
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    // Si el equipo no llega a tiempo, baja la resolución y no la fluidez.
    if (now - last < 200 && time > 3.5) {
      slow += now - last; checked++;
      if (checked === 45) { if (slow / 45 > (quality < 1 ? 37 : 24) && quality > 0.5) { quality *= 0.8; layout(true); } slow = checked = 0; }
    }
    last = now; time += dt;
    const age = (now - startAt) / 1000;
    if (cutDone < cuts.length) openInk((age / FLIGHT) * 1.05);

    goal = clamp(-root.getBoundingClientRect().top / H);
    s = Math.abs(goal - s) < 0.0004 ? goal : s + (goal - s) * (1 - Math.exp(-dt * 13));
    const calm = 1 - smooth(0, 0.3, s), e = 1 - (1 - s) ** 1.6;
    copy.style.opacity = (1 - smooth(0.01, 0.17, s)).toFixed(3);
    copy.style.transform = `translateY(${(-s * 90).toFixed(1)}px)`;

    for (let n = 0; n < 2; n++) sway[n] += ((pointer[n] * 0.02 + (n ? Math.sin(time * 0.43) * 0.007 : Math.sin(time * 0.6) * 0.017)) - sway[n]) * 0.06;
    const f = framing(1.05 + 0.035 * Math.sin(time * 0.32 - 1.2) + 0.5 * (1 - smooth(0, 4.2, age)) ** 2);
    const swing = Math.sin(Math.PI * Math.min(1, e * 1.02)) * (W < H ? 0.62 : 0.72);
    look(e, f, swing + smooth(0.3, 1, s) * (0.07 * Math.sin(time * 0.35) + sway[0] * 5.5), smooth(0.3, 1, s) * (0.02 - sway[1] * 2) + swing * 0.1);
    const print = project(0, 0, THICK), shown = smooth(0.06, 0.4, s);
    room.forEach((item) => {
      const t = cache.get(item.work.slug);
      if (t?.tex && t.ready < 1) t.ready = Math.min(1, t.ready + dt * 3);
      item.on = smooth(item.from, item.from + 0.3, s);
    });
    [first, ...room].forEach((item) => {
      // Al llegar, las obras se asoman una tras otra desde el centro: invitan a tocarlas.
      const wave = arrived ? Math.sin(Math.PI * clamp((time - arrived - 0.25 - item.far * 0.007) / 0.7)) : 0;
      const target = s > 0.34 && item.link.matches(".is-pressed, :hover, :focus-visible") ? 1 : wave;
      item.lift += (target - item.lift) * (1 - Math.exp(-dt * 12));
    });

    gl.bindVertexArray(cube);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.055, 0.051, 0.047, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const floorSeen = s > 0.05;
    for (const mirror of floorSeen ? [1, 0] : [0]) {
      if (floorSeen) {
        setView(wall, mirror);
        gl.uniform4fv(wall.at.works, [0, 0, TALL * SCENE.ratio, TALL, ...room.flatMap(({ x, y, w, h }) => [x, y, w, h])]);
        gl.uniform1fv(wall.at.lit, [shown * (1 + first.lift * 0.5), ...room.map(({ on, lift }) => on * (1 + lift * 0.5))]);
        gl.uniform1i(wall.at.count, room.length + 1);
        if (!mirror) {
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform1f(wall.at.zone, 1);
          box(wall, 0, hang.floor - 0.5, 750, 4000, 1, 1500);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
        }
        gl.uniform1f(wall.at.zone, 0);
        box(wall, 0, hang.floor + 400, -0.5, 4000, 800, 1, 6);
        setView(canvasP, mirror);
        gl.uniform1i(canvasP.at.tex, 0); gl.activeTexture(gl.TEXTURE0);
        for (const item of room) {
          const t = cache.get(item.work.slug);
          if (shown <= 0) continue;
          gl.bindTexture(gl.TEXTURE_2D, t?.tex || tex);
          gl.uniform1f(canvasP.at.on, item.on); gl.uniform1f(canvasP.at.dim, shown * 0.22); gl.uniform1f(canvasP.at.ready, t?.tex ? t.ready : 0);
          box(canvasP, item.x, item.y, THICK / 2 + item.lift * 3.5, item.w, item.h, THICK);
        }
      }
      setView(main, mirror);
      [tex, guide].forEach((t, n) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, inkTex);
      gl.uniform1i(main.at.tex, 0); gl.uniform1i(main.at.guide, 1); gl.uniform1i(main.at.inkMask, 4);
      gl.uniform4f(main.at.glue, print[0] * dpr, print[1] * dpr, TALL * print[2] * dpr, f.size * dpr);
      gl.uniform2f(main.at.start, (f.x + (f.size * SCENE.ratio) / 2) * dpr, (f.y + f.size / 2) * dpr);
      gl.uniform2f(main.at.res, canvas.width, canvas.height);
      gl.uniform2f(main.at.sway, sway[0] * calm, sway[1] * calm);
      gl.uniform1f(main.at.time, time); gl.uniform1f(main.at.open, smooth(0.04, 0.3, s)); gl.uniform1f(main.at.shown, shown);
      box(main, 0, 0, THICK / 2 + first.lift * 3.5, TALL * SCENE.ratio, TALL, THICK, s > 0 ? 30 : 6);
    }

    gl.bindVertexArray(flat);
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(sprite.p);
    gl.uniform2f(sprite.at.res, canvas.width, canvas.height);
    gl.uniform1i(sprite.at.tex, 5); gl.uniform1i(sprite.at.inkMask, 4);
    drawPlane(age);
    placeLinks();
  }

  const play = () => { if (visible && !document.hidden && startAt && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); } };
  const pause = () => { cancelAnimationFrame(frame); frame = 0; };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) { last = 0; play(); } else pause(); }).observe(root);
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : play()));
  new ResizeObserver(() => { if (startAt) layout(); }).observe(stage);
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { pointer[0] = (e.clientX / innerWidth) * 2 - 1; pointer[1] = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
  canvas.addEventListener("webglcontextlost", () => { pause(); startAt = 0; plain(); });

  Promise.all([load("entrada/nino"), load("entrada/nino-guia"), load("entrada/avion"), document.fonts?.ready]).then((loaded) => {
    [tex, guide, plane] = loaded;
    layout(true);
    startAt = performance.now();
    root.classList.add("is-open");
    play();
    hangTextures();
  }).catch(plain);
})();
