// Entrada: los grabados cobran vida y se pasa de uno a otro a través de sus círculos
// (luna, luna, pelota, sol, manzana). WebGL2 sin librerías. Las capas salen de herramientas/preparar-entrada.cjs.
(() => {
  const root = document.querySelector(".journey");
  if (!root) return;
  const stage = root.querySelector(".journey__stage");
  const canvas = stage.querySelector("canvas");
  const captions = [...root.querySelectorAll(".journey__copy")];
  const plain = () => { root.classList.add("is-plain"); document.documentElement.classList.add("no-journey"); };
  const gl = !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return plain();

  // u, v: fracción de la lámina. r y medidas: fracción de su alto.
  const SCENES = [
    { name: "nino", ratio: 0.6665, disc: [0.682, 0.129, 0.05], focus: [0.5, 0.3] },
    { name: "gatos", ratio: 0.8458, disc: [0.273, 0.151, 0.0775], focus: [0.5, 0.46] },
    { name: "pelota", ratio: 1.2991, disc: [0.2954, 0.4748, 0.25], focus: [0.4, 0.48] },
    { name: "sol", ratio: 0.7581, disc: [0.514, 0.1935, 0.081], focus: [0.5, 0.4], fill: [0.8, 0.27, 0.13] },
    { name: "manzanas", ratio: 0.7583, disc: [0.5395, 0.1224, 0.045], focus: [0.53, 0.42], fill: [0.85, 0.16, 0.13] }
  ];
  const PLANE = { at: [0.654, 0.145], size: [0.316, 0.219], nose: Math.atan2(-0.13, -0.23) };
  const APPLES = [{ size: [0.125, 0.1417], angle: -90 }, { size: [0.1056, 0.0964], angle: 30, file: 3 }, { size: [0.1056, 0.1008], angle: 150, file: 2 }];

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Tinta que queda sin tallar. R: marco inicial. G: marco de las demás obras. En pleno viaje se abre toda la pantalla.
  const OPEN = `
    uniform sampler2D inkMask; uniform vec4 lens; uniform float later;
    float cell(float n){ return fract(sin(n * 91.7) * 4375.5); }
    float opened(vec2 p, vec2 res){
      vec2 m = texture(inkMask, p / res).rg;
      vec2 d = p - lens.xy; float a = (atan(d.y, d.x) / 6.28318 + .5) * 64.;
      float tip = 1. - abs(fract(a) - .5) * 2.;
      float reach = lens.z * (.74 + .34 * cell(floor(a)) * tip + .1 * tip);
      return max(max(m.r, m.g * later), smoothstep(reach + lens.w, reach - lens.w, length(d)) * step(1., lens.z));
    }`;
  const VERT = `#version 300 es
    in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FRAG = `#version 300 es
    precision highp float;
    uniform sampler2D texA, guideA, texB, guideB;${OPEN}
    uniform vec4 placeA, placeB;   // centro del círculo en px, alto de la lámina en px, proporción
    uniform vec2 discA, discB, res, sway;
    uniform ivec2 kind;
    uniform vec3 portal;           // centro y radio del círculo en px
    uniform vec4 fill;
    uniform float time, blend, warp, dpr, blink;
    out vec4 o;
    const vec3 INK = vec3(.055,.051,.047), PAPER = vec3(.985,.982,.972);

    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

    // Distancia del eje de la pelota a su borde, que es una elipse.
    const vec2 HUB = vec2(.0537, .0052), RAD = vec2(.25, .273);
    float rim(vec2 d){ vec2 e = d / RAD, h = HUB / RAD; float a = dot(e,e), b = dot(e,h), c = dot(h,h) - 1.; return (-b + sqrt(b*b - a*c)) / a; }

    vec3 scene(sampler2D tex, sampler2D guide, vec4 place, vec2 disc, int k, vec2 p){
      vec2 size = vec2(place.w, 1.);
      vec2 q = (p - place.xy) / place.z;
      vec2 uv = disc + q / size;
      if (uv.x < -.03 || uv.y < -.03 || uv.x > 1.03 || uv.y > 1.03) return INK;
      vec3 g = texture(guide, uv).rgb;
      uv -= sway * (g.b - .25) / size;
      vec2 flow = vec2(0.);
      float amount = 0., speed = .16;
      if (k == 0) {        // el cielo gira alrededor de la luna y el agua corre
        vec2 m = (uv - vec2(.516, .182)) * size;
        flow = vec2(-m.y, m.x) / max(length(m), .05) * g.r * .052 + vec2(-1., .06) * g.g * .045;
        amount = max(g.r, g.g);
      } else if (k == 2) { // la pelota gira y lanza líneas
        vec2 rel = (uv - disc) * size - HUB;
        float len = length(rel); vec2 d = rel / max(len, 1e-4);
        float rho = len / rim(d);
        if (rho < 1.) {
          float a = -time * .55; vec2 e = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
          uv = disc + (HUB + e * rho * rim(e)) / size;
        }
        flow = d * g.r * .05 + vec2(.12, 1.) * g.g * .05;
        amount = max(g.r, g.g); speed = .22;
      } else if (k == 3) { // cae la lluvia y late el sol
        float r = length(q) / .081;
        uv = disc + q * (1. - .06 * sin(time * 1.7) * smoothstep(1.7, .9, r)) / size;
        flow = vec2(0., .075) * g.r; amount = g.r; speed = .3;
      }
      vec3 c;
      if (amount > .01) {
        float a = fract(time * speed), b = fract(a + .5);
        c = mix(texture(tex, uv - flow * (a - .5)).rgb, texture(tex, uv - flow * (b - .5)).rgb, abs(2. * a - 1.));
      } else c = texture(tex, uv).rgb;
      float lum = dot(c, vec3(.3, .55, .15));
      if (k == 1) {        // titilan las estrellas y el gato negro parpadea
        lum *= mix(1., smoothstep(.25, .62, noise(uv * 46. + vec2(time * .9, -time * .6))) * 1.7, g.r);
        vec2 e1 = (uv - vec2(.436, .663)) * size, e2 = (uv - vec2(.553, .659)) * size;
        float lid = min(length(e1 / vec2(.036, .026)), length(e2 / vec2(.036, .026)));
        float y = min(abs(e1.y), abs(e2.y));
        if (lid < 1. && y > .024 * (1. - blink)) lum = 0.;
      }
      float w = clamp(.34 * 1500. * dpr / (place.z * dpr), .05, .24);
      float t = smoothstep(.46 - w, .46 + w, lum);
      vec3 col = mix(INK, PAPER, t);
      float red = clamp((c.r - max(c.g, c.b)) * 3.2 - .28, 0., 1.);
      col = mix(col, clamp((c - .5) * 1.12 + .52, 0., 1.), red);
      vec2 edge = min(uv, 1. - uv);
      return mix(INK, col, step(0., min(edge.x, edge.y)));
    }

    void main(){
      vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
      vec3 col = scene(texA, guideA, placeA, discA, kind.x, p);
      vec2 d = p - portal.xy;
      float dist = length(d), ang = atan(d.y, d.x);
      float rough = portal.z * (1. + (noise(vec2(ang * 9., time * .3)) - .5) * .03);
      if (dist < rough) {
        if (blend > 0.) {
          float n = noise(vec2(ang * 7., log(dist + 1.) * 5.)) * .8 + noise(p * .03) * .2;
          col = mix(col, scene(texB, guideB, placeB, discB, kind.y, p), smoothstep(n - .06, n + .06, blend * 1.2 - .08));
        }
        col = mix(col, fill.rgb * (.86 + .2 * noise(d / portal.z * vec2(60., 14.))), fill.a);
      }
      if (warp > .01) {      // golpes de gubia que pasan a toda velocidad
        float a = (ang / 6.28318 + .5) * 90., id = floor(a), h = hash(vec2(id, 3.));
        float z = log(dist / res.y + .02) * (1.1 + h) - log(placeA.z) * (1.1 + h) + h * 17.;
        float f = fract(z), taper = smoothstep(0., .5, f) * smoothstep(1., .55, f);
        float cut = step(abs(fract(a) - .5), .42 * taper * warp) * step(hash(vec2(id, floor(z))), .34 * warp);
        cut *= smoothstep(.05, .3, dist / res.y);
        float dark = step(.5, dot(col, vec3(.4, .4, .2)));
        col = mix(col, mix(PAPER, INK, dark), cut);
      }
      o = vec4(mix(INK, col, opened(p, res)), 1.);
    }`;
  const SPRITE_VERT = `#version 300 es
    in vec2 a; uniform vec2 res, at; uniform vec4 m; out vec2 uv;
    void main(){ uv = a * .5 + .5; vec2 p = at + vec2(m.x * a.x + m.z * a.y, m.y * a.x + m.w * a.y);
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.); }`;
  const SPRITE_FRAG = `#version 300 es
    precision highp float; in vec2 uv; uniform sampler2D tex; uniform vec2 res;${OPEN} uniform float alpha, shade, masked; out vec4 o;
    void main(){ vec4 c = texture(tex, uv); float k = c.a * alpha;
      if (masked > .5) k *= opened(vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), res);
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
    gl.linkProgram(p);
    const at = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(p, i);
      at[name] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  };
  let main, sprite;
  try { main = program(VERT, FRAG); sprite = program(SPRITE_VERT, SPRITE_FRAG); } catch (error) { console.warn(error); return plain(); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const texture = (source, premultiply = false) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
      .forEach(([key, value]) => gl.texParameteri(gl.TEXTURE_2D, key, value));
    return t;
  };
  const load = async (name) => {
    const img = new Image();
    img.src = `imgs/entrada/${name}.webp`;
    await img.decode();
    return texture(img);
  };
  const loadScene = async (scene) => { [scene.tex, scene.guide] = await Promise.all([load(scene.name), load(`${scene.name}-guia`)]); };

  /* Marco de tinta: se abre a golpes de gubia detrás del avión y deja lugar al texto. */
  const ink = document.createElement("canvas");
  const ictx = ink.getContext("2d");
  let W = 0, H = 0, dpr = 1, quality = 1, area, areaLate, cuts = [], cutDone = 0, inkTex, flight = [];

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

  function drawCut({ color, x, y, angle, length, width, bend }) {
    ictx.save();
    ictx.fillStyle = color;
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

  function planCuts(area, late) {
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
      const color = late ? "#0f0" : "#fff";
      if (late) when = 1;
      if (solid && !late) for (let n = 0; n < 2; n++) cuts.push({ color, x: x + (rnd() - 0.5) * step, y: y + (rnd() - 0.5) * step, when: when - 0.13 + rnd() * 0.12, angle: angle + (rnd() - 0.5) * 0.3, length: step * (3 + rnd() * 3), width: step * (0.18 + rnd() * 0.2), bend: 0 });
      cuts.push({ color, x, y, when: when + 0.05 + rnd() * 0.09, angle: angle + (rnd() - 0.5) * 0.5, length: step * (solid ? 4.2 : 2.4 + rnd() * 2.4), width: step * (solid ? 1.75 : 0.16 + Math.max(edge, 0) * 0.6), bend: (rnd() - 0.5) * step * 0.5 });
    }
  }

  function layout(force) {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!force && w === W && Math.abs(h - H) < 90) return;
    W = w; H = h;
    dpr = Math.min(devicePixelRatio || 1, W < 900 ? 2 : 1.5) * quality;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const wide = matchMedia("(min-width: 861px), (orientation: landscape)").matches;
    const top = 60, [text, textLate] = [captions.slice(0, 1), captions.slice(1)].map((list) => Math.min(...list.map((c) => c.offsetTop)));
    area = wide ? { wide, x: W * 0.4, y: top, w: W * 0.6, h: H - top } : { wide, x: 0, y: top, w: W, h: Math.max(150, text - top + 26) };
    areaLate = wide ? area : { ...area, h: Math.max(area.h, textLate - top + 30) };
    const at = (u, v, s) => [area.x + u * area.w, area.y + v * area.h, s];
    const rest = framing(SCENES[0], 1), [rx, ry] = toScreen(SCENES[0], rest, PLANE.at);
    flight = [at(-0.55, 1.3, 3.4), at(0.35, 0.86, 3), at(1.02, 0.5, 2.4), at(0.72, 0.04, 1.8), at(0.16, 0.14, 1.35), at(0.12, 0.6, 1.5), at(0.55, 0.74, 1.4), at(0.92, 0.5, 1.15), [rx, ry, 1]];
    cuts = [];
    planCuts(area);
    if (!wide) planCuts(areaLate, true);
    cuts.sort((a, b) => a.when - b.when);
    ink.width = Math.min(1100, Math.round(W * 1.6)); ink.height = Math.round((ink.width * H) / W);
    ictx.scale(ink.width / W, ink.width / W);
    ictx.fillStyle = "#000"; ictx.fillRect(0, 0, W, H);
    ictx.globalCompositeOperation = "lighten";
    if (!inkTex) inkTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, inkTex);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    const n = cutDone; cutDone = 0;
    if (n) openInk(9); else uploadInk();
  }
  function openInk(t) {
    const from = cutDone;
    while (cutDone < cuts.length && cuts[cutDone].when <= t) drawCut(cuts[cutDone++]);
    if (cutDone !== from) uploadInk();
  }

  // Encuadre de una lámina dentro del área tallada.
  function framing(scene, zoom) {
    const box = scene === SCENES[0] ? area : areaLate;
    const size = Math.max(box.h, box.w / scene.ratio) * zoom, w = size * scene.ratio;
    const x = clamp(box.w / 2 - scene.focus[0] * w, box.w - w, 0), y = clamp(box.h / 2 - scene.focus[1] * size, box.h - size, 0);
    return { size, cx: box.x + x + scene.disc[0] * w, cy: box.y + y + scene.disc[1] * size, r: scene.disc[2] * size };
  }
  const toScreen = (scene, f, [u, v]) => [f.cx + (u - scene.disc[0]) * f.size * scene.ratio, f.cy + (v - scene.disc[1]) * f.size];

  function bindScene(slot, scene, place) {
    const s = slot ? "B" : "A";
    gl.activeTexture(gl.TEXTURE0 + slot * 2); gl.bindTexture(gl.TEXTURE_2D, scene.tex);
    gl.activeTexture(gl.TEXTURE1 + slot * 2); gl.bindTexture(gl.TEXTURE_2D, scene.guide);
    gl.uniform4f(main.at[`place${s}`], place.cx * dpr, place.cy * dpr, place.size * dpr, scene.ratio);
    gl.uniform2f(main.at[`disc${s}`], scene.disc[0], scene.disc[1]);
  }
  function drawSprite(tex, x, y, w, h, { rot = 0, squash = 1, alpha = 1, shade = 0, masked = 0 } = {}) {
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
    gl.uniform1f(sprite.at.alpha, alpha); gl.uniform1f(sprite.at.shade, shade); gl.uniform1f(sprite.at.masked, masked);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  const LOOP = [PLANE.at, [0.34, 0.03], [0.06, 0.2], [0.2, 0.46], [0.62, 0.5], [0.95, 0.3], [0.86, 0.12], PLANE.at].map((p, i) => [...p, [1, 1.15, 1.3, 1.6, 1.9, 1.5, 1.15, 1][i]]);
  const FLIGHT = 3.1, LOOP_EVERY = 10, LOOP_TIME = 4;
  let plane, apples, startAt = 0, last = 0, time = 0, P = 0, orbit = 0, frame = 0, visible = true, slow = 0, checked = 0, jump = true;
  const pointer = [0, 0], sway = [0, 0];

  function drawPlane(f, t, age) {
    const scene = SCENES[0], base = PLANE.size[0] * f.size;
    let x, y, scale, heading = null, weight = 0, bank = 0;
    if (age < FLIGHT) {
      const u = 1 - (1 - age / FLIGHT) ** 1.7, a = spline(flight, u), b = spline(flight, Math.min(1, u + 0.012)), c = spline(flight, Math.min(1, u + 0.05));
      [x, y, scale] = a;
      heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
      bank = Math.sin(Math.atan2(c[1] - a[1], c[0] - a[0]) - heading) * 1.2;
      weight = 1 - smooth(0.8, 1, u);
      scale *= mix(1, 1, u);
    } else {
      const idle = (age - FLIGHT) % LOOP_EVERY, u = clamp((idle - (LOOP_EVERY - LOOP_TIME)) / LOOP_TIME);
      const e = u * u * (3 - 2 * u), a = spline(LOOP, e), b = spline(LOOP, Math.min(1, e + 0.01));
      [x, y] = toScreen(scene, f, a);
      scale = a[2];
      const n = toScreen(scene, f, b);
      heading = Math.atan2(n[1] - y, n[0] - x);
      weight = smooth(0, 0.1, u) * (1 - smooth(0.86, 1, u));
      bank = Math.sin(u * Math.PI * 2) * 0.7;
      const calm = 1 - weight;
      x += Math.sin(age * 1.3) * base * 0.03 * calm;
      y += Math.sin(age * 1.9) * base * 0.05 * calm;
    }
    const turn = Math.atan2(Math.sin(heading - PLANE.nose), Math.cos(heading - PLANE.nose));
    const rot = turn * weight + Math.sin(age * 1.6) * 0.045;
    const gone = smooth(0, 0.62, t);
    if (gone >= 1) return;
    const end = [f.cx, f.cy];
    x = mix(x, end[0], gone); y = mix(y, end[1], gone);
    const k = scale * (1 - gone) ** 1.4, w = base * k, h = w * (PLANE.size[1] / PLANE.size[0]);
    const squash = 1 - Math.min(0.6, Math.abs(bank) * 0.6), lift = (scale - 0.8) * base * 0.16;
    drawSprite(plane, x + lift, y + lift * 1.5, w, h, { rot, squash, alpha: 0.2 * (1 - gone), shade: 1, masked: 1 });
    drawSprite(plane, x, y, w, h, { rot, squash });
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    // Si el equipo no llega a tiempo, baja la resolución y no la fluidez.
    if (now - last < 200 && time > 3.5 && checked < 90) {
      slow += now - last; checked++;
      if (checked === 45 && slow / 45 > (quality < 1 ? 37 : 24) && quality > 0.5) { quality *= 0.75; slow = checked = 0; layout(true); }
    }
    last = now; time += dt;
    const age = (now - startAt) / 1000;
    if (cutDone < cuts.length) openInk((age / FLIGHT) * 1.05);

    const rect = root.getBoundingClientRect(), span = rect.height - stage.clientHeight;
    const goal = clamp(-rect.top / Math.max(span, 1)) * (SCENES.length - 1);
    // Con tope de velocidad: un salto por el menú no convierte el recorrido en destellos.
    P += clamp((goal - P) * (1 - Math.exp(-dt * 9)), -dt * 2.4, dt * 2.4);
    if (jump) { P = goal; jump = false; }
    if (Math.abs(goal - P) < 0.0005) P = goal;
    let i = Math.min(SCENES.length - 2, Math.floor(P));
    let t = clamp((P - i - 0.16) / 0.72);
    t = t * t * (3 - 2 * t);
    if (!SCENES[i + 1].tex) t = 0;
    if (!SCENES[i].tex) { i = 0; t = 0; }

    captions.forEach((el, n) => {
      const v = n === i ? 1 - smooth(0.02, 0.3, t) : n === i + 1 ? smooth(0.72, 0.98, t) : 0;
      if (el.v !== v) { el.v = v; el.style.setProperty("--v", v.toFixed(3)); el.style.visibility = v > 0.01 ? "visible" : "hidden"; }
    });

    for (let n = 0; n < 2; n++) sway[n] += ((pointer[n] * 0.02 + (n ? Math.sin(time * 0.43) * 0.007 : Math.sin(time * 0.6) * 0.017)) - sway[n]) * 0.06;
    const breathe = 1.05 + 0.035 * Math.sin(time * 0.32 - 1.2) + 0.5 * (1 - smooth(0, 4.2, age)) ** 2;
    const A = SCENES[i], B = SCENES[i + 1], from = framing(A, breathe), to = framing(B, breathe);
    const big = Math.hypot(W, H) * 0.56, mx = mix(area.x + area.w / 2, W / 2, 0.6), my = area.wide ? H / 2 : H * 0.44;
    const travel = (f, u) => { const r = f.r * (big / f.r) ** u; return { r, size: (f.size * r) / f.r, cx: mix(f.cx, mx, u), cy: mix(f.cy, my, u) }; };
    const first = t < 0.5, u = first ? smooth(0, 1, t * 2) : smooth(0, 1, 2 - t * 2);
    const place = travel(first ? from : to, u), scene = first ? A : B;
    const other = { ...place, size: (to.size * place.r) / to.r };
    const blend = first ? smooth(0.35, 0.96, t * 2) : 0;

    gl.disable(gl.BLEND);
    gl.useProgram(main.p);
    bindScene(0, scene, place); bindScene(1, B.tex ? B : A, other);
    ["texA", "guideA", "texB", "guideB", "inkMask"].forEach((name, n) => gl.uniform1i(main.at[name], n));
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, inkTex);
    gl.uniform2i(main.at.kind, SCENES.indexOf(scene), i + 1);
    gl.uniform3f(main.at.portal, place.cx * dpr, place.cy * dpr, place.r * dpr);
    const color = B.fill || [0, 0, 0];
    const flood = B.fill ? (first ? smooth(0.5, 0.95, t * 2) : smooth(0.35, 0.8, u)) : 0;
    gl.uniform4f(main.at.fill, ...color, flood);
    gl.uniform2f(main.at.res, canvas.width, canvas.height);
    gl.uniform2f(main.at.sway, sway[0], sway[1]);
    gl.uniform1f(main.at.time, time); gl.uniform1f(main.at.blend, blend); gl.uniform1f(main.at.dpr, dpr);
    gl.uniform1f(main.at.warp, Math.sin(Math.PI * t) ** 2);
    const wink = time % 4.3;
    gl.uniform1f(main.at.blink, wink < 0.26 ? Math.sin((wink / 0.26) * Math.PI) : 0);
    const lens = Math.hypot(W, H) * 1.05 * smooth(0.14, 0.44, t) * (1 - smooth(0.56, 0.88, t));
    const later = i > 0 ? 1 : smooth(0.4, 0.6, t);
    const openUniforms = ({ at }) => { gl.uniform4f(at.lens, place.cx * dpr, place.cy * dpr, lens * dpr, 1.2 * dpr); gl.uniform1f(at.later, later); };
    openUniforms(main);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const hasPlane = i === 0 && first, hasApples = !first && i === SCENES.length - 2 && apples;
    if (hasPlane || hasApples) {
      gl.enable(gl.BLEND);
      gl.useProgram(sprite.p);
      gl.uniform2f(sprite.at.res, canvas.width, canvas.height);
      gl.uniform1i(sprite.at.tex, 5); gl.uniform1i(sprite.at.inkMask, 4); openUniforms(sprite);
      if (hasPlane) drawPlane(place, t * 2, age);
      if (hasApples) {
        const third = (Math.PI * 2) / 3;
        if (t > 0.97) orbit += dt * 0.7; else orbit += (Math.round(orbit / third) * third - orbit) * 0.2;
        APPLES.forEach((apple, n) => {
          const a = (apple.angle * Math.PI) / 180 + orbit;
          const [x, y] = toScreen(B, place, [0.5395 + 0.285 * Math.cos(a), 0.351 + 0.228 * Math.sin(a)]);
          drawSprite(apples[n], x, y, apple.size[0] * place.size, apple.size[1] * place.size, { rot: Math.sin(a * 2 + n) * 0.25, masked: 1, alpha: 1 - flood });
        });
      }
    }
  }

  const play = () => { if (visible && !document.hidden && startAt && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); } };
  const pause = () => { cancelAnimationFrame(frame); frame = 0; };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) { jump = true; play(); } else pause(); }).observe(stage);
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : play()));
  new ResizeObserver(() => { if (startAt) layout(); }).observe(stage);
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { pointer[0] = (e.clientX / innerWidth) * 2 - 1; pointer[1] = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
  canvas.addEventListener("webglcontextlost", () => { pause(); startAt = 0; plain(); });

  Promise.all([loadScene(SCENES[0]), load("avion").then((t) => { plane = t; }), document.fonts?.ready]).then(async () => {
    layout(true);
    startAt = performance.now();
    root.classList.add("is-open");
    play();
    for (const scene of SCENES.slice(1)) await loadScene(scene);
    apples = await Promise.all(APPLES.map((a, n) => load(`manzana-${a.file || n + 1}`)));
    root.dataset.ready = "true";
  }).catch(plain);
})();
