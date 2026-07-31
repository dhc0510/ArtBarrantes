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

function updateQuantity(value) {
  const quantity = document.getElementById("quantity-value");
  if (quantity) quantity.textContent = value;
  updateWhatsAppLink();
}

function getSelectedProduct() {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("slug");
  const id = params.get("id") ? Number(params.get("id")) : null;
  const byQuery = ARTBARRANTES_PRODUCTS.find((product) => product.slug === slug || product.id === id);
  if (byQuery) return byQuery;

  try {
    const raw = localStorage.getItem("selectedProduct");
    const cached = raw ? JSON.parse(raw) : null;
    const byCache = ARTBARRANTES_PRODUCTS.find((product) => product.id === cached?.id || product.title === cached?.name);
    if (byCache) return byCache;
  } catch {
    return ARTBARRANTES_PRODUCTS[0];
  }

  return ARTBARRANTES_PRODUCTS[0];
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function setMeta(selector, value) {
  const el = document.head.querySelector(selector);
  if (!el) return;
  if (el.tagName === "LINK") {
    el.setAttribute("href", value);
  } else {
    el.setAttribute("content", value);
  }
}

function updateDocumentMetadata(product, price) {
  const siteUrl = "https://art-barrantes.vercel.app";
  const productUrl = `${siteUrl}/selectedProduct.html?slug=${encodeURIComponent(product.slug)}`;
  const imageUrl = `${siteUrl}/${product.main_image_url}`;
  const title = `${product.title} | Art.Barrantes`;
  const description = `${product.description} ${product.technique}, ${product.dimensions}. Precio: ${price}.`;

  document.title = title;
  setMeta('meta[name="description"]', description);
  setMeta('link[rel="canonical"]', productUrl);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[property="og:url"]', productUrl);
  setMeta('meta[property="og:image"]', imageUrl);
  setMeta('meta[property="og:image:secure_url"]', imageUrl);
  setMeta('meta[property="og:image:alt"]', product.title);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);
  setMeta('meta[name="twitter:image"]', imageUrl);
  setMeta('meta[name="twitter:image:alt"]', product.title);

  const structuredData = document.getElementById("productStructuredData");
  if (structuredData) {
    const artworkData = {
      "@context": "https://schema.org",
      "@type": "VisualArtwork",
      name: product.title,
      description,
      creator: {
        "@type": "Person",
        name: product.artist
      },
      artMedium: product.technique,
      artworkSurface: product.collection,
      width: product.dimensions,
      image: imageUrl,
      url: productUrl
    };

    if (product.price_amount != null && product.price_amount !== "") {
      artworkData.offers = {
        "@type": "Offer",
        price: product.price_amount,
        priceCurrency: product.price_currency,
        availability: "https://schema.org/InStock"
      };
    }

    structuredData.textContent = JSON.stringify(artworkData);
  }
}

function fillProduct(product) {
  const price = money(product.price_amount, product.price_currency);
  updateDocumentMetadata(product, price);
  setText("product-name", product.title);
  setText("product-category", product.category_name);
  setText("product-description", product.description);
  setText("product-artist", product.artist);
  setText("product-year", product.year);
  setText("product-technique", product.technique);
  setText("product-dimensions", product.dimensions);
  setText("product-collection", product.collection);
  setText("product-availability", product.availability);
  setText("product-price", price);

  const image = document.getElementById("product-image");
  const lightboxImage = document.getElementById("lightboxImage");
  if (image) {
    image.src = product.main_image_url;
    image.alt = product.title;
  }
  if (lightboxImage) {
    lightboxImage.src = product.main_image_url;
    lightboxImage.alt = `${product.title} ampliada`;
  }

  updateWhatsAppLink();
}

function updateWhatsAppLink() {
  const product = getSelectedProduct();
  const quantity = (document.getElementById("quantity-value")?.textContent || "1").trim();
  const price = money(product.price_amount, product.price_currency);
  const message = `Hola, estoy interesado(a) en la obra "${product.title}" (${product.category_name}) - Precio: ${price}.\nCantidad: ${quantity}`;
  const link = document.getElementById("whatsapp-link");
  if (link) link.href = `https://wa.me/50671114097?text=${encodeURIComponent(message)}`;
}

function createRelatedCard(product) {
  return `
    <article class="art-card is-visible">
      <a href="selectedProduct.html?slug=${encodeURIComponent(product.slug)}">
        <figure class="art-card__media">
          <img src="${esc(product.main_image_url)}" alt="${esc(product.title)}" loading="lazy" decoding="async">
          <figcaption class="art-card__overlay">
            <span>${esc(product.dimensions)}</span>
            <span>${esc(product.availability)}</span>
          </figcaption>
        </figure>
        <div class="art-card__meta">
          <h3>${esc(product.title)}</h3>
          <span>${esc(money(product.price_amount, product.price_currency))}</span>
          <p>${esc(product.style)} / ${esc(product.year)}</p>
        </div>
      </a>
    </article>`;
}

function renderRelated(currentProduct) {
  const grid = document.getElementById("relatedGrid");
  if (!grid) return;
  const related = ARTBARRANTES_PRODUCTS
    .filter((product) => product.id !== currentProduct.id)
    .slice(0, 3);
  grid.innerHTML = related.map(createRelatedCard).join("");
}

function setupLightbox() {
  const lightbox = document.getElementById("artworkLightbox");
  const open = document.querySelector("[data-lightbox-open]");
  const close = document.querySelector("[data-lightbox-close]");

  function setOpen(isOpen) {
    lightbox?.classList.toggle("is-open", isOpen);
    lightbox?.setAttribute("aria-hidden", String(!isOpen));
    document.body.classList.toggle("no-scroll", isOpen);
  }

  open?.addEventListener("click", () => setOpen(true));
  close?.addEventListener("click", () => setOpen(false));
  lightbox?.addEventListener("click", (event) => {
    if (event.target === lightbox) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const product = getSelectedProduct();
  fillProduct(product);
  renderRelated(product);
  setupLightbox();
});
