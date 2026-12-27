// Talla: una capa de tinta que se retira con golpes de gubia y deja ver la obra.
function createCarving(box, { focus = [0.5, 0.4], ragged = 0, auto = true, tease = 0, onCarve } = {}) {
  const canvas = box.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, frame = 0, plan = [], done = 0, hand = [];

  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Un corte: entra fino, se ensancha y sale en punta.
  function cut({ x, y, angle, length, width, bend }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-length / 2, 0);
    ctx.bezierCurveTo(-length / 4, -width, length / 4, -width * 0.8 + bend, length / 2, bend);
    ctx.bezierCurveTo(length / 4, width * 0.8 + bend, -length / 4, width, -length / 2, 0);
    ctx.fill();
    ctx.restore();
  }

  function makePlan() {
    const rnd = random(17);
    const step = Math.max(20, Math.min(W, H) / 26);
    const fx = focus[0] * W, fy = focus[1] * H;
    plan = [];
    for (let gy = -step; gy < H + step; gy += step) {
      for (let gx = -step; gx < W + step; gx += step) {
        const x = gx + (rnd() - 0.5) * step, y = gy + (rnd() - 0.5) * step;
        // Cerca del borde los cortes escasean y queda la tinta sin tallar.
        const edge = ragged ? Math.min(1, box.dataset.edge === "bottom" ? (H - y) / (H * ragged) : x / (W * ragged)) : 1;
        if (rnd() > edge * 1.35) continue;
        const solid = edge > 0.75;
        plan.push({
          x, y, angle: Math.atan2(y - fy, x - fx) + Math.PI / 2 + (rnd() - 0.5) * 0.35,
          length: step * (solid ? 3.6 : 2.2 + rnd() * 1.8), width: step * (solid ? 1.6 : 0.16 + edge * 0.45),
          bend: (rnd() - 0.5) * step * 0.4, order: Math.hypot(x - fx, y - fy) + rnd() * step * 6
        });
      }
    }
    plan.sort((a, b) => a.order - b.order);
  }

  function run(instant) {
    cancelAnimationFrame(frame);
    const start = performance.now(), from = done;
    const tick = (now) => {
      const t = instant ? 1 : Math.min(1, (now - start) / 2600);
      const target = Math.round(from + (plan.length - from) * (1 - (1 - t) ** 2));
      while (done < target) cut(plan[done++]);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    if (instant) tick(0); else frame = requestAnimationFrame(tick);
  }

  // Unos cortes finos que dejan intuir la obra sin contarla.
  function preview() {
    if (tease) plan.slice(0, plan.length * tease).forEach((c, i) => { if (i % 3 === 0) cut({ ...c, width: c.width * 0.4 }); });
  }

  function ink() {
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#0e0d0c";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000";
  }

  function layout() {
    const w = box.clientWidth, h = box.clientHeight;
    // La barra del navegador móvil cambia un poco el alto: no hace falta rehacer nada.
    if (!w || !h || (w === W && Math.abs(h - H) < 120)) return;
    const first = !W, finished = done > 0;
    if (!first) hand = hand.map((c) => ({ ...c, x: c.x * w / W, y: c.y * h / H }));
    W = w; H = h;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    ink();
    makePlan();
    done = 0;
    if (auto || finished) run(!first || calm);
    else preview();
    hand.forEach(cut);
    box.classList.add("is-ready");
  }

  let last = null;
  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    if (last && event.timeStamp - last.time < 200) {
      const distance = Math.hypot(x - last.x, y - last.y);
      if (distance < 9) return;
      const width = Math.max(11, Math.min(W, H) / 32);
      const c = { x: (x + last.x) / 2, y: (y + last.y) / 2, angle: Math.atan2(y - last.y, x - last.x), length: distance + width * 3, width, bend: 0 };
      cut(c);
      hand.push(c);
      onCarve?.();
    }
    last = { x, y, time: event.timeStamp };
  });
  canvas.addEventListener("pointerleave", () => { last = null; });

  new ResizeObserver(layout).observe(box);
  layout();
  return {
    revealAll: () => run(calm),
    reset: () => { cancelAnimationFrame(frame); hand = []; done = 0; ink(); preview(); }
  };
}
