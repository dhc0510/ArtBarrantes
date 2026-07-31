let galleryRows = [];

function money(value, currency = "USD") {
  if (value == null || value === "") return "Consultar";
  const amount = Number(value);
  const formatted = Number.isNaN(amount) ? value : amount.toFixed(0);
  return currency === "CRC" ? `CRC ${formatted}` : `$${formatted}`;
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeText(value) {
  return String(value ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function productHref(product) {
  return `selectedProduct.html?slug=${encodeURIComponent(product.slug)}`;
}

function setProduct(product) {
  localStorage.setItem("selectedProduct", JSON.stringify(product));
}

function uniqueValues(key) {
  return [...new Set(ARTBARRANTES_PRODUCTS.map((product) => product[key]).filter(Boolean))].sort();
}

function sortablePrice(product, fallback) {
  return product.price_amount == null || product.price_amount === "" ? fallback : Number(product.price_amount);
}

function fillSelect(selectId, key) {
  const select = document.getElementById(selectId);
  if (!select) return;
  uniqueValues(key).forEach((value) => {
    select.insertAdjacentHTML("beforeend", `<option value="${esc(value)}">${esc(value)}</option>`);
  });
}

function getFilterState() {
  return {
    query: document.getElementById("gallerySearch")?.value || "",
    sort: document.getElementById("gallerySort")?.value || "curated",
    technique: document.getElementById("techniqueFilter")?.value || "",
    style: document.getElementById("styleFilter")?.value || "",
    orientation: document.getElementById("orientationFilter")?.value || "",
    availability: document.getElementById("availabilityFilter")?.value || ""
  };
}

function createArtworkCard(product, index = 0) {
  const price = money(product.price_amount, product.price_currency);
  return `
    <li class="art-card" style="transition-delay:${Math.min(index * 45, 220)}ms">
      <a href="${productHref(product)}"
         data-id="${product.id}"
         data-title="${esc(product.title)}"
         data-img="${esc(product.main_image_url)}"
         data-price="${esc(price)}"
         data-cat="${esc(product.category_name)}"
         data-desc="${esc(product.description)}">
        <figure class="art-card__media">
          <img src="${esc(product.main_image_url)}" alt="${esc(product.title)}" loading="lazy" decoding="async">
          <figcaption class="art-card__overlay">
            <span>${esc(product.dimensions)}</span>
            <span>${esc(product.orientation)}</span>
          </figcaption>
        </figure>
        <div class="art-card__meta">
          <h3>${esc(product.title)}</h3>
          <span>${esc(price)}</span>
          <p>${esc(product.style)} / ${esc(product.technique)} / ${esc(product.availability)}</p>
        </div>
      </a>
    </li>`;
}

function revealCards() {
  const cards = document.querySelectorAll(".art-card");
  if (!("IntersectionObserver" in window)) {
    cards.forEach((card) => card.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  cards.forEach((card) => observer.observe(card));
}

function renderActiveFilters(state) {
  const holder = document.getElementById("activeFilters");
  if (!holder) return;
  const labels = [
    state.query ? `Busqueda: ${state.query}` : "",
    state.technique ? `Tecnica: ${state.technique}` : "",
    state.style ? `Estilo: ${state.style}` : "",
    state.orientation ? `Orientacion: ${state.orientation}` : "",
    state.availability ? `Estado: ${state.availability}` : ""
  ].filter(Boolean);

  holder.innerHTML = labels.map((label) => `<span class="filter-chip">${esc(label)}</span>`).join("");
}

function applyGalleryControls() {
  const state = getFilterState();
  const query = normalizeText(state.query);

  let rows = galleryRows.filter((product) => {
    const searchable = normalizeText(`${product.title} ${product.artist} ${product.category_name} ${product.description} ${product.technique} ${product.style} ${product.collection}`);
    return (!query || searchable.includes(query)) &&
      (!state.technique || product.technique === state.technique) &&
      (!state.style || product.style === state.style) &&
      (!state.orientation || product.orientation === state.orientation) &&
      (!state.availability || product.availability === state.availability);
  });

  rows = [...rows].sort((a, b) => {
    if (state.sort === "az") return a.title.localeCompare(b.title, "es");
    if (state.sort === "priceHigh") return sortablePrice(b, -Infinity) - sortablePrice(a, -Infinity);
    if (state.sort === "priceLow") return sortablePrice(a, Infinity) - sortablePrice(b, Infinity);
    return Number(a.id) - Number(b.id);
  });

  const count = document.getElementById("galleryCount");
  if (count) count.textContent = rows.length === 1 ? "1 obra encontrada" : `${rows.length} obras encontradas`;

  const grid = document.getElementById("catProducts");
  if (!grid) return;
  grid.innerHTML = rows.length
    ? rows.map(createArtworkCard).join("")
    : '<li class="empty-state">No encontramos obras con esos filtros. Ajusta la busqueda o limpia los filtros para volver al recorrido completo.</li>';

  renderActiveFilters(state);
  revealCards();
}

function clearFilters() {
  ["gallerySearch", "gallerySort", "techniqueFilter", "styleFilter", "orientationFilter", "availabilityFilter"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = id === "gallerySort" ? "curated" : "";
  });
  applyGalleryControls();
}

function setupFilterDrawer() {
  const panel = document.getElementById("filterPanel");
  const openButton = document.querySelector("[data-filter-toggle]");
  const closeButton = document.querySelector("[data-filter-close]");

  function setOpen(open) {
    panel?.classList.toggle("is-open", open);
    document.body.classList.toggle("no-scroll", open);
  }

  openButton?.addEventListener("click", () => setOpen(true));
  closeButton?.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}

function initGallery() {
  galleryRows = ARTBARRANTES_PRODUCTS;
  fillSelect("techniqueFilter", "technique");
  fillSelect("styleFilter", "style");
  fillSelect("orientationFilter", "orientation");
  fillSelect("availabilityFilter", "availability");

  ["gallerySearch", "gallerySort", "techniqueFilter", "styleFilter", "orientationFilter", "availabilityFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", applyGalleryControls);
    document.getElementById(id)?.addEventListener("change", applyGalleryControls);
  });

  document.getElementById("clearFilters")?.addEventListener("click", clearFilters);
  document.getElementById("catProducts")?.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-id]");
    if (!link) return;
    setProduct({
      id: Number(link.dataset.id) || null,
      name: link.dataset.title,
      image: link.dataset.img,
      price: link.dataset.price,
      category: link.dataset.cat,
      description: link.dataset.desc || ""
    });
  });

  setupFilterDrawer();
  applyGalleryControls();
}

document.addEventListener("DOMContentLoaded", initGallery);
