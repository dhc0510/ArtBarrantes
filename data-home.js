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

function productHref(product) {
  return `selectedProduct.html?slug=${encodeURIComponent(product.slug)}`;
}

function setProduct(product) {
  localStorage.setItem("selectedProduct", JSON.stringify(product));
}

function createArtworkCard(product, index = 0) {
  const price = money(product.price_amount, product.price_currency);
  return `
    <article class="art-card" style="transition-delay:${Math.min(index * 55, 260)}ms">
      <a href="${productHref(product)}"
         data-id="${product.id}"
         data-title="${esc(product.title)}"
         data-img="${esc(product.main_image_url)}"
         data-price="${esc(price)}"
         data-cat="${esc(product.category_name)}"
         data-desc="${esc(product.description)}">
        <figure class="art-card__media">
          <img src="${esc(product.main_image_url)}" alt="${esc(product.title)}" loading="${index < 2 ? "eager" : "lazy"}" decoding="async">
          <figcaption class="art-card__overlay">
            <span>${esc(product.dimensions)}</span>
            <span>${esc(product.availability)}</span>
          </figcaption>
        </figure>
        <div class="art-card__meta">
          <h3>${esc(product.title)}</h3>
          <span>${esc(price)}</span>
          <p>${esc(product.artist)} / ${esc(product.technique)} / ${esc(product.year)}</p>
        </div>
      </a>
    </article>`;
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
  }, { threshold: 0.12 });

  cards.forEach((card) => observer.observe(card));
}

function renderFeaturedGrid() {
  const grid = document.getElementById("featuredGrid");
  if (!grid) return;
  const products = ARTBARRANTES_PRODUCTS.filter((product) => product.featured).slice(0, 12);
  grid.innerHTML = products.map(createArtworkCard).join("");

  grid.addEventListener("click", (event) => {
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

  revealCards();
}

document.addEventListener("DOMContentLoaded", renderFeaturedGrid);
