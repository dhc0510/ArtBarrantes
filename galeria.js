// Galería: buscador, orden y panel de filtros. Sigue el patrón del catálogo de e-commerce generator
// (panel lateral, filtros en la dirección) con las características propias de una obra gráfica.
document.addEventListener("DOMContentLoaded", () => {
  const { works, card, esc } = AB;
  const $ = (id) => document.getElementById(id);
  const plain = (text) => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const slug = (text) => plain(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const limited = (work) => /edici[oó]n limitada/i.test(work.technique);

  // La ficha anota las medidas en cualquier orden: la forma de la imagen dice cuál es el ancho.
  const items = works.map((work, index) => {
    const [a, b] = work.dimensions.match(/\d+(?:[.,]\d+)?/g).map((n) => Number(n.replace(",", ".")));
    const [short, long] = [Math.min(a, b), Math.max(a, b)];
    const [w, h] = work.ratio > 1 ? [long, short] : [short, long];
    const text = plain([work.title, work.technique, AB.year(work), work.orientation, `${a}x${b} ${b}x${a}`].join(" "));
    return { work, index, short, long, w, h, text };
  });

  const PRICES = [["Hasta US$150", 0, 150], ["De US$151 a US$250", 151, 250], ["Más de US$250", 251, Infinity]];
  const FACETS = [
    { key: "tecnica", title: "Técnica", of: ({ work }) => work.technique.replace(/\s*\(.*\)/, "") },
    { key: "edicion", title: "Edición", of: ({ work }) => (limited(work) ? "Edición limitada" : "") },
    { key: "tamano", title: "Tamaño", of: ({ short, long }) => `${short} x ${long} cm`, sort: (a, b) => a.short * a.long - b.short * b.long, look: "size" },
    { key: "formato", title: "Formato", of: ({ work }) => work.orientation },
    { key: "precio", title: "Precio", of: ({ work: { price_amount: p } }) => (p == null ? "Precio a consultar" : PRICES.find(([, , max]) => p <= max)[0]), sort: (a, b) => (a.work.price_amount ?? Infinity) - (b.work.price_amount ?? Infinity) },
    { key: "anio", title: "Año", of: ({ work }) => AB.year(work) || "Sin fecha", sort: (a, b) => (Number(b.work.year) || 0) - (Number(a.work.year) || 0), look: "pills" },
    { key: "disponibilidad", title: "Disponibilidad", of: ({ work }) => (work.availability === "Consultar" ? "A consultar" : work.availability) }
  ];
  FACETS.forEach((facet) => {
    const seen = new Map();
    (facet.sort ? [...items].sort(facet.sort) : items).forEach((item) => {
      const label = facet.of(item);
      if (label && !seen.has(slug(label))) seen.set(slug(label), { id: slug(label), label, sample: item });
    });
    facet.options = [...seen.values()];
    facet.has = (item) => slug(facet.of(item));
  });

  const sorters = {
    recientes: (a, b) => (Number(b.work.year) || 0) - (Number(a.work.year) || 0),
    az: (a, b) => a.work.title.localeCompare(b.work.title, "es"),
    menor: (a, b) => (a.work.price_amount ?? Infinity) - (b.work.price_amount ?? Infinity),
    mayor: (a, b) => (b.work.price_amount ?? -Infinity) - (a.work.price_amount ?? -Infinity),
    grandes: (a, b) => b.w * b.h - a.w * a.h,
    pequenas: (a, b) => a.w * a.h - b.w * b.h
  };

  /* Estado: se lee de la dirección, así un enlace con filtros se puede compartir. */
  const state = { buscar: "", orden: "", ancho: "", alto: "" };
  const cm = (value) => (/^\d{1,3}$/.test(value || "") && Number(value) > 0 ? String(Number(value)) : "");
  function read() {
    const params = new URLSearchParams(location.search);
    FACETS.forEach(({ key, options }) => {
      const asked = (params.get(key) || "").split(",").map(slug);
      state[key] = new Set(options.map((o) => o.id).filter((id) => asked.includes(id)));
    });
    if (slug(params.get("tecnica") || "") === "edicion-limitada") state.edicion.add("edicion-limitada");
    state.buscar = params.get("buscar") || "";
    state.orden = sorters[params.get("orden")] ? params.get("orden") : "";
    state.ancho = cm(params.get("ancho"));
    state.alto = cm(params.get("alto"));
  }
  function write() {
    const params = new URLSearchParams();
    FACETS.forEach(({ key }) => { if (state[key].size) params.set(key, [...state[key]].join(",")); });
    ["ancho", "alto", "buscar", "orden"].forEach((key) => { if (state[key].trim()) params.set(key, state[key].trim()); });
    const query = params.toString().replace(/%2C/g, ",");
    try { history.replaceState(null, "", query ? `?${query}` : location.pathname); } catch { /* abierto como archivo */ }
  }

  const fits = (item) => (!state.ancho || item.w <= state.ancho) && (!state.alto || item.h <= state.alto);
  // "skip" deja fuera un grupo: así cada opción muestra cuántas obras daría.
  function find(skip) {
    const words = plain(state.buscar).replace(/(\d)\s*[x×]\s*(\d)/g, "$1x$2").split(/\s+/).filter((word) => word && word !== "cm");
    return items.filter((item) => fits(item) && words.every((word) => item.text.includes(word)) &&
      FACETS.every((facet) => facet === skip || !state[facet.key].size || state[facet.key].has(facet.has(item))));
  }
  const total = (n) => (n === 1 ? "1 obra" : `${n} obras`);

  /* Panel */
  const panel = $("filtros");
  const glyph = ({ sample: { short, long } }) => `<i class="glyph" style="width:${short * 0.75}px;height:${long * 0.75}px"></i>`;
  $("grupos").innerHTML = FACETS.map((facet) => `
    <fieldset class="facet${facet.look ? ` facet--${facet.look}` : ""}"><legend>${facet.title}</legend><div>
      ${facet.options.map((o) => `<label class="opt"><input type="checkbox" name="${facet.key}" value="${o.id}">${facet.look === "size" ? glyph(o) : ""}<span>${esc(o.label)}</span><small></small></label>`).join("")}
    </div></fieldset>`).join("");
  const boxes = [...panel.querySelectorAll("input[type=checkbox]")];

  const chips = () => [
    ...FACETS.flatMap(({ key, options }) => options.filter((o) => state[key].has(o.id)).map((o) => [key, o.id, o.label])),
    ...(state.ancho ? [["ancho", "", `Hasta ${state.ancho} cm de ancho`]] : []),
    ...(state.alto ? [["alto", "", `Hasta ${state.alto} cm de alto`]] : [])
  ];

  function render(first) {
    const list = find();
    if (sorters[state.orden]) list.sort((a, b) => sorters[state.orden](a, b) || a.index - b.index);
    $("hang").innerHTML = list.map(({ work }, i) => card(work, "(max-width: 640px) 46vw, (max-width: 1100px) 30vw, 22vw", "li", i < 2 ? 'fetchpriority="high"' : undefined)).join("");
    $("count").innerHTML = list.length === items.length ? total(list.length) : `${list.length} de ${items.length}<span> obras</span>`;
    $("empty").hidden = list.length > 0;

    const active = chips();
    $("activos").innerHTML = active.map(([key, id, label]) => `<button type="button" data-key="${key}" data-id="${id}" aria-label="Quitar filtro: ${esc(label)}">${esc(label)} <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>`).join("") +
      (active.length ? `<button type="button" class="clear" data-clear>Quitar todos</button>` : "");
    $("activos").hidden = !active.length;
    $("cuantos").textContent = active.length || "";
    $("abrirFiltros").setAttribute("aria-label", active.length ? `Filtrar, ${active.length} activos` : "Filtrar");
    $("ver").textContent = list.length ? `Ver ${total(list.length)}` : "Ninguna obra coincide";
    $("limpiar").disabled = !active.length;

    FACETS.forEach((facet) => {
      const pool = find(facet);
      boxes.filter((box) => box.name === facet.key).forEach((box) => {
        const n = pool.filter((item) => facet.has(item) === box.value).length;
        box.checked = state[facet.key].has(box.value);
        box.disabled = !n && !box.checked;
        box.parentElement.querySelector("small").textContent = n;
      });
    });
    ["buscar", "orden", "ancho", "alto"].forEach((id) => { if ($(id).value !== state[id]) $(id).value = state[id]; });
    AB.sync();
    if (first) AB.reveal(); else write();
  }
  // Al cambiar la lista desde más abajo, vuelve a la primera obra.
  function toTop() {
    const y = $("galeria").getBoundingClientRect().top + scrollY - document.querySelector(".head").offsetHeight - $("barra").offsetHeight;
    if (scrollY > y) scrollTo({ top: y, behavior: "instant" });
  }
  function clear(all) {
    FACETS.forEach(({ key }) => state[key].clear());
    state.ancho = state.alto = "";
    if (all) state.buscar = "";
    render();
  }

  panel.addEventListener("input", ({ target }) => {
    if (target.type === "checkbox") state[target.name][target.checked ? "add" : "delete"](target.value);
    else {
      const digits = target.value.replace(/\D/g, "").slice(0, 3);
      target.value = digits;
      state[target.id] = cm(digits);
      if (digits && !state[target.id]) return;
    }
    render();
  });
  $("abrirFiltros").addEventListener("click", () => panel.showModal());
  $("limpiar").addEventListener("click", () => { clear(); panel.querySelector("[data-close]").focus(); });
  $("ver").addEventListener("click", () => panel.close());
  panel.addEventListener("click", (event) => { if (event.target === panel) panel.close(); });
  panel.addEventListener("submit", (event) => { event.preventDefault(); panel.close(); });
  panel.addEventListener("close", toTop);
  $("activos").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { key, id } = button.dataset;
    if (!key) clear();
    else { if (id) state[key].delete(id); else state[key] = ""; render(); }
    toTop();
    ($("activos").querySelector("button") || $("abrirFiltros")).focus({ preventScroll: true });
  });
  $("buscar").addEventListener("input", () => { state.buscar = $("buscar").value; render(); });
  $("buscador").addEventListener("submit", (event) => { event.preventDefault(); $("buscar").blur(); });
  $("orden").addEventListener("input", () => { state.orden = $("orden").value; render(); toTop(); });
  $("reset").addEventListener("click", () => { clear(true); $("abrirFiltros").focus({ preventScroll: true }); });
  addEventListener("popstate", () => { read(); render(true); });

  read();
  render(true);
});
