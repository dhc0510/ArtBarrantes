// Entrada: el avión rojo cruza la pantalla y va tallando "Memorias de la niñez". Después la obra queda en calma,
// con el cielo y el agua en movimiento. WebGL2 sin librerías. Las capas salen de herramientas/preparar-entrada.cjs.
(() => {
  const root = document.querySelector(".opening");
  if (!root) return;
  const canvas = root.querySelector("canvas");
  const copy = root.querySelector(".opening__copy");
  const plain = () => root.classList.add("is-plain");
  const gl = !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return plain();

  // u, v: fracción de la lámina. Las medidas del avión, fracción de su alto.
  const SCENE = { ratio: 0.6665, focus: [0.5, 0.3] };
  const PLANE = { at: [0.654, 0.145], size: [0.316, 0.219], nose: Math.atan2(-0.13, -0.23) };

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  const VERT = `#version 300 es
    in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FRAG = `#version 300 es
    precision highp float;
    uniform sampler2D tex, guide, inkMask;
    uniform vec4 place;            // esquina de la lámina en px, alto en px, proporción
    uniform vec2 res, sway;
    uniform float time;
    out vec4 o;
    const vec3 INK = vec3(.055,.051,.047), PAPER = vec3(.985,.982,.972);

    void main(){
      vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
      vec2 size = vec2(place.w, 1.), uv = (p - place.xy) / place.z / size;
      vec3 g = texture(guide, uv).rgb;
      uv -= sway * (g.b - .25) / size;
      // El cielo gira alrededor de la luna y el agua corre.
      vec2 m = (uv - vec2(.516, .182)) * size;
      vec2 flow = vec2(-m.y, m.x) / max(length(m), .05) * g.r * .052 + vec2(-1., .06) * g.g * .045;
      float a = fract(time * .16), b = fract(a + .5);
      vec3 c = mix(texture(tex, uv - flow * (a - .5)).rgb, texture(tex, uv - flow * (b - .5)).rgb, abs(2. * a - 1.));
      float w = clamp(510. / place.z, .05, .24);
      vec3 col = mix(INK, PAPER, smoothstep(.46 - w, .46 + w, dot(c, vec3(.3, .55, .15))));
      vec2 edge = min(uv, 1. - uv);
      o = vec4(mix(INK, col, step(0., min(edge.x, edge.y)) * texture(inkMask, p / res).r), 1.);
    }`;
  const SPRITE_VERT = `#version 300 es
    in vec2 a; uniform vec2 res, at; uniform vec4 m; out vec2 uv;
    void main(){ uv = a * .5 + .5; vec2 p = at + vec2(m.x * a.x + m.z * a.y, m.y * a.x + m.w * a.y);
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.); }`;
  const SPRITE_FRAG = `#version 300 es
    precision highp float; in vec2 uv; uniform sampler2D tex, inkMask; uniform vec2 res; uniform float alpha, shade, masked; out vec4 o;
    void main(){ vec4 c = texture(tex, uv); float k = c.a * alpha;
      if (masked > .5) k *= texture(inkMask, vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res).r;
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
    const w = root.clientWidth, h = root.clientHeight;
    if (!force && w === W && Math.abs(h - H) < 90) return;
    W = w; H = h;
    dpr = Math.min(devicePixelRatio || 1, W < 900 ? 2 : 1.5) * quality;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const wide = matchMedia("(min-width: 861px), (orientation: landscape)").matches;
    const top = 60, text = copy.offsetTop;
    area = wide ? { wide, x: W * 0.4, y: top, w: W * 0.6, h: H - top } : { wide, x: 0, y: top, w: W, h: Math.max(150, text - top + 26) };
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

  const FLIGHT = 3.1;
  let tex, guide, plane, startAt = 0, last = 0, time = 0, frame = 0, visible = true, slow = 0, checked = 0;
  const pointer = [0, 0], sway = [0, 0];

  // Entra volando una sola vez y se queda flotando sobre las manos del niño.
  function drawPlane(f, age) {
    const base = PLANE.size[0] * f.size, u = 1 - (1 - Math.min(1, age / FLIGHT)) ** 1.7;
    const [a, b, c] = [0, 0.012, 0.05].map((step) => spline(flight, Math.min(1, u + step)));
    const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const flying = age < FLIGHT ? 1 - smooth(0.8, 1, u) : 0, calm = smooth(FLIGHT - 0.6, FLIGHT + 1.2, age);
    const bank = flying && Math.sin(Math.atan2(c[1] - a[1], c[0] - a[0]) - heading) * 1.2;
    const [rx, ry] = toScreen(f, PLANE.at), settle = smooth(0.9, 1, u);
    const x = mix(a[0], rx, settle) + Math.sin(age * 1.3) * base * 0.03 * calm;
    const y = mix(a[1], ry, settle) + Math.sin(age * 1.9) * base * 0.05 * calm;
    const turn = Math.atan2(Math.sin(heading - PLANE.nose), Math.cos(heading - PLANE.nose));
    const rot = (flying ? turn * flying : 0) + Math.sin(age * 1.6) * 0.045;
    const w = base * a[2], h = w * (PLANE.size[1] / PLANE.size[0]);
    const squash = 1 - Math.min(0.6, Math.abs(bank) * 0.6), lift = (a[2] - 0.8) * base * 0.16;
    drawSprite(plane, x + lift, y + lift * 1.5, w, h, { rot, squash, alpha: 0.2, shade: 1, masked: 1 });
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
    for (let n = 0; n < 2; n++) sway[n] += ((pointer[n] * 0.02 + (n ? Math.sin(time * 0.43) * 0.007 : Math.sin(time * 0.6) * 0.017)) - sway[n]) * 0.06;
    const f = framing(1.05 + 0.035 * Math.sin(time * 0.32 - 1.2) + 0.5 * (1 - smooth(0, 4.2, age)) ** 2);

    gl.disable(gl.BLEND);
    gl.useProgram(main.p);
    [tex, guide].forEach((t, n) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, inkTex);
    gl.uniform1i(main.at.tex, 0); gl.uniform1i(main.at.guide, 1); gl.uniform1i(main.at.inkMask, 4);
    gl.uniform4f(main.at.place, f.x * dpr, f.y * dpr, f.size * dpr, SCENE.ratio);
    gl.uniform2f(main.at.res, canvas.width, canvas.height);
    gl.uniform2f(main.at.sway, sway[0], sway[1]);
    gl.uniform1f(main.at.time, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.useProgram(sprite.p);
    gl.uniform2f(sprite.at.res, canvas.width, canvas.height);
    gl.uniform1i(sprite.at.tex, 5); gl.uniform1i(sprite.at.inkMask, 4);
    drawPlane(f, age);
  }

  const play = () => { if (visible && !document.hidden && startAt && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); } };
  const pause = () => { cancelAnimationFrame(frame); frame = 0; };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) play(); else pause(); }).observe(root);
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : play()));
  new ResizeObserver(() => { if (startAt) layout(); }).observe(root);
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { pointer[0] = (e.clientX / innerWidth) * 2 - 1; pointer[1] = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
  canvas.addEventListener("webglcontextlost", () => { pause(); startAt = 0; plain(); });

  Promise.all([load("nino"), load("nino-guia"), load("avion"), document.fonts?.ready]).then((loaded) => {
    [tex, guide, plane] = loaded;
    layout(true);
    startAt = performance.now();
    root.classList.add("is-open");
    play();
  }).catch(plain);
})();
