// Funciones comunes: tarjetas, cabecera y "Mi selección" (guardada solo en el navegador).
const AB = (() => {
  const PHONE = "50671114097";
  const works = ARTBARRANTES_PRODUCTS.map((work) => {
    const [w, h] = ARTBARRANTES_IMAGES[work.slug];
    return { ...work, w, h, ratio: w / h };
  });
  const bySlug = (slug) => works.find((work) => work.slug === slug);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const price = (work) => (work.price_amount == null ? "Precio a consultar" : `US$${work.price_amount}`);
  const year = (work) => (/^\d+$/.test(work.year) ? work.year : "");
  const href = (work) => `selectedProduct.html?slug=${encodeURIComponent(work.slug)}`;
  const src = (work, size) => `imgs/obras/${work.slug}-${size}.webp`;
  const whatsapp = (text) => `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
  const label = (work) => `${work.title}${year(work) ? ` (${year(work)})` : ""}`;
  const icon = (path) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const ICONS = { save: icon("M6 3h12v18l-6-5-6 5z"), close: icon("M5 5l14 14M19 5L5 19") };

  const picture = (work, sizes, attrs = 'loading="lazy"') => {
    const widths = [480, 720, 960, 1600].filter((s, i, all) => i === 0 || all[i - 1] < work.w);
    const set = widths.map((s) => `${src(work, s)} ${Math.min(s, work.w)}w`).join(", ");
    return `<img src="${src(work, 960)}" srcset="${set}" sizes="${sizes}" width="${work.w}" height="${work.h}" alt="${esc(`${work.title}, ${work.technique.toLowerCase()} de ${work.artist}`)}" decoding="async" ${attrs}>`;
  };
  const card = (work, sizes, tag = "article", attrs) => `
    <${tag} class="work${work.ratio > 1.15 ? " wide" : ""}" style="--r:${work.ratio.toFixed(4)}">
      <a href="${href(work)}">
        <span class="work__img">${picture(work, sizes, attrs)}</span>
        <span class="work__cap"><h3>${esc(work.title)}</h3>
        <span>${esc([work.style, year(work)].filter(Boolean).join(", "))}<br><b>${price(work)}</b></span></span>
      </a>
      <button class="save" type="button" data-save="${work.slug}">${ICONS.save}</button>
    </${tag}>`;

  // Mi selección
  const KEY = "artbarrantes.seleccion";
  let saved = [];
  const load = () => {
    try { saved = JSON.parse(localStorage.getItem(KEY) || "[]").filter(bySlug); } catch { saved = []; }
  };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* sin almacenamiento */ } };
  const toggle = (slug) => {
    saved = saved.includes(slug) ? saved.filter((s) => s !== slug) : [...saved, slug];
    store();
    sync();
  };
  let drawer;
  function sync() {
    document.querySelectorAll("[data-save]").forEach((button) => {
      const on = saved.includes(button.dataset.save);
      button.setAttribute("aria-pressed", on);
      const text = button.querySelector("span");
      if (text) text.textContent = on ? "Guardada en mi selección" : "Guardar en mi selección";
      else button.setAttribute("aria-label", `${on ? "Quitar" : "Guardar"} ${label(bySlug(button.dataset.save))}`);
    });
    document.querySelectorAll("[data-count]").forEach((el) => { el.textContent = saved.length || ""; });
    if (!drawer) return;
    const list = saved.map(bySlug);
    drawer.querySelector("ul").innerHTML = list.map((work) => `
      <li><img src="${src(work, 480)}" alt="" width="${work.w}" height="${work.h}"><div><a href="${href(work)}">${esc(work.title)}</a><span>${esc([year(work), price(work)].filter(Boolean).join(", "))}</span></div>
      <button class="close" type="button" data-drop="${work.slug}" aria-label="Quitar ${esc(label(work))}">${ICONS.close}</button></li>`).join("");
    drawer.querySelector(".sel__none").hidden = list.length > 0;
    const send = drawer.querySelector("[data-send]");
    send.hidden = !list.length;
    send.href = whatsapp(`Hola, Lorena. Me interesan estas obras:\n${list.map((work) => `• ${label(work)}, ${work.dimensions}, ${price(work)}`).join("\n")}\n¿Están disponibles?`);
  }

  function setup() {
    document.querySelector("[data-anio]").textContent = new Date().getFullYear();
    drawer = document.createElement("dialog");
    drawer.className = "sel";
    drawer.setAttribute("aria-labelledby", "selTitle");
    drawer.innerHTML = `<header><h2 id="selTitle">Mi selección</h2><button class="close" type="button" data-close aria-label="Cerrar">${ICONS.close}</button></header>
      <div style="overflow:auto"><p class="sel__none">Todavía no ha guardado obras. Use el marcador que aparece sobre cada una y consúltelas todas en un solo mensaje.</p><ul></ul></div>
      <footer><a class="btn" data-send target="_blank" rel="noopener">Consultar por WhatsApp</a><a class="btn btn--line" href="selectedCategory.html">Ver la galería</a></footer>`;
    document.body.append(drawer);
    load();
    sync();
    window.addEventListener("storage", () => { load(); sync(); });
    window.addEventListener("pageshow", () => { load(); sync(); });

    const setMenu = (open) => {
      document.body.classList.toggle("menu-open", open);
      const burger = document.querySelector(".burger");
      burger.setAttribute("aria-expanded", open);
      burger.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
    };
    document.addEventListener("click", (event) => {
      const at = (selector) => event.target.closest(selector);
      if (at("[data-save]")) toggle(at("[data-save]").dataset.save);
      else if (at("[data-drop]")) { toggle(at("[data-drop]").dataset.drop); drawer.querySelector("[data-close]").focus(); }
      else if (at("[data-open-sel]")) { setMenu(false); drawer.showModal(); }
      else if (at("[data-close]") || event.target === drawer) event.target.closest("dialog").close();
      else if (at(".burger")) setMenu(!document.body.classList.contains("menu-open"));
      else if (at(".nav a")) setMenu(false);
      const work = at(".work a, .row a");
      if (work) work.querySelector("img").style.viewTransitionName = "obra";
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") setMenu(false); });
    window.matchMedia("(min-width: 861px)").addEventListener("change", () => setMenu(false));
    window.addEventListener("pageshow", () => document.querySelectorAll(".work img").forEach((img) => { img.style.viewTransitionName = ""; }));

    const head = document.querySelector(".head");
    let last = scrollY;
    const intro = document.querySelector(".opening");
    const onScroll = () => {
      head.classList.toggle("is-solid", scrollY > (intro ? intro.offsetHeight - 80 : 0));
      if (Math.abs(scrollY - last) < 6) return;
      head.classList.toggle("is-away", scrollY > last && scrollY > 200);
      last = scrollY;
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Descubre las imágenes de arriba abajo, como al levantar el papel de la plancha.
  function reveal(root = document) {
    const items = root.querySelectorAll(".work__img");
    if (!("IntersectionObserver" in window)) return;
    const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      seen.unobserve(entry.target);
    }), { rootMargin: "0px 0px -6% 0px" });
    items.forEach((item) => {
      // Lo que ya está en pantalla no espera.
      if (item.getBoundingClientRect().top < innerHeight) return;
      item.classList.add("rise");
      seen.observe(item.parentElement);
    });
  }

  return { works, bySlug, esc, price, year, href, src, whatsapp, label, picture, card, sync, setup, reveal };
})();
document.addEventListener("DOMContentLoaded", AB.setup);
