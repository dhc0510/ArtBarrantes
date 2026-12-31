document.addEventListener("DOMContentLoaded", () => {
  const { works, bySlug, esc, price, year, href, src, whatsapp, label, picture, card } = AB;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const work = bySlug(params.get("slug")) || works.find((w) => w.id === Number(params.get("id"))) || works[0];
  const site = "https://www.artbarrantes.com/";

  document.title = `${work.title} | Art.Barrantes`;
  const meta = (selector, value, attr = "content") => document.head.querySelector(selector)?.setAttribute(attr, value);
  const summary = `${work.title}, ${work.technique.toLowerCase()} de ${work.artist}. ${work.dimensions}. ${price(work)}.`;
  ['meta[name="description"]', 'meta[property="og:description"]'].forEach((s) => meta(s, summary));
  meta('meta[property="og:title"]', document.title);
  meta('meta[property="og:url"]', site + href(work));
  meta('meta[property="og:image"]', site + work.main_image_url);
  meta('link[rel="canonical"]', site + href(work), "href");
  const data = { "@context": "https://schema.org", "@type": "VisualArtwork", name: work.title, creator: { "@type": "Person", name: work.artist }, artMedium: work.technique, size: work.dimensions, image: site + work.main_image_url, url: site + href(work) };
  if (work.price_amount != null) data.offers = { "@type": "Offer", price: work.price_amount, priceCurrency: work.price_currency, availability: "https://schema.org/InStock" };
  $("data").textContent = JSON.stringify(data);

  $("title").textContent = work.title;
  $("price").textContent = price(work);
  $("facts").innerHTML = [["Técnica", work.technique], ["Medidas", work.dimensions], ["Año", year(work)], ["Serie", work.collection], ["Artista", work.artist], ["Estado", work.availability === "Consultar" ? "A consultar" : work.availability]]
    .filter(([, value]) => value).map(([key, value]) => `<div><dt>${key}</dt><dd>${esc(value)}</dd></div>`).join("");
  $("ask").href = whatsapp(`Hola, Lorena. Me interesa la obra "${label(work)}", ${work.dimensions}, ${price(work)}. ¿Está disponible?`);
  $("save").dataset.save = work.slug;
  $("zoomOpen").style.setProperty("--r", work.ratio);
  $("zoomOpen").innerHTML = picture(work, "(max-width: 860px) 90vw, 55vw", 'fetchpriority="high"');

  // La obra a escala: el lado mayor de la imagen equivale a la medida mayor. El banco mide 150 cm.
  const long = Math.max(...work.dimensions.match(/\d+/g).map(Number));
  const h = work.ratio > 1 ? long / work.ratio : long;
  const w = h * work.ratio;
  // Se dibuja al abrirla: su foto no compite con la principal.
  const drawRoom = () => { $("room").innerHTML = `<svg viewBox="0 0 230 200" role="img" aria-label="${esc(work.title)} a escala sobre un banco de 150 cm">
    
    <rect x="${115 - w / 2 + 1.2}" y="${82 - h / 2 + 2}" width="${w}" height="${h}" fill="#0002"/>
    <image href="${src(work, 960)}" x="${115 - w / 2}" y="${82 - h / 2}" width="${w}" height="${h}"/>
    <ellipse cx="115" cy="186" rx="80" ry="4" fill="#0002"/>
    <rect x="40" y="140" width="150" height="7" fill="#1c1a19"/><rect x="50" y="147" width="5" height="39" fill="#1c1a19"/><rect x="175" y="147" width="5" height="39" fill="#1c1a19"/>
  </svg><p>Banco de 150 cm como referencia. Tamaño aproximado.</p>`; };
  const view = (wall) => {
    if (wall && !$("room").innerHTML) drawRoom();
    $("zoomOpen").hidden = wall; $("room").hidden = !wall;
    $("tabWork").setAttribute("aria-pressed", !wall); $("tabWall").setAttribute("aria-pressed", wall);
  };
  $("tabWork").onclick = () => view(false);
  $("tabWall").onclick = () => view(true);

  // Ampliación: el primer toque abre, el segundo acerca al punto elegido.
  const zoom = $("zoom"), pan = zoom.querySelector(".zoom__pan"), big = pan.querySelector("img");
  $("zoomOpen").onclick = () => {
    big.src = src(work, 1600);
    big.alt = `${work.title}, ampliada`;
    pan.classList.remove("is-in");
    zoom.showModal();
  };
  big.onclick = (event) => {
    const box = big.getBoundingClientRect();
    const fx = (event.clientX - box.left) / box.width, fy = (event.clientY - box.top) / box.height;
    pan.style.setProperty("--w", `${Math.max(box.width * 2.4, big.naturalWidth)}px`);
    if (!pan.classList.toggle("is-in")) return;
    pan.scrollTo(fx * pan.scrollWidth - pan.clientWidth / 2, fy * pan.scrollHeight - pan.clientHeight / 2);
  };
  pan.addEventListener("click", (event) => { if (event.target === pan) zoom.close(); });

  const at = works.indexOf(work);
  const prev = works[(at - 1 + works.length) % works.length], next = works[(at + 1) % works.length];
  $("prev").href = href(prev); $("prev").setAttribute("aria-label", `Obra anterior: ${label(prev)}`);
  $("next").href = href(next); $("next").setAttribute("aria-label", `Obra siguiente: ${label(next)}`);
  $("share").onclick = async (event) => {
    const button = event.currentTarget;
    try {
      if (navigator.share) await navigator.share({ title: document.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); button.textContent = "Enlace copiado"; }
    } catch { /* cancelado */ }
  };

  const same = works.filter((w) => w !== work && w.style === work.style);
  const start = same.findIndex((w) => w.id > work.id);
  const related = [...same.slice(Math.max(start, 0)), ...same.slice(0, Math.max(start, 0))].slice(0, 4);
  $("related").innerHTML = related.map((w) => card(w, "(max-width: 860px) 50vw, 25vw")).join("");
  $("relatedTitle").textContent = { "Edición limitada": "Más de la edición limitada", "Cromoxilografía": "Más obras a color" }[work.style] || "Más xilografías";
  AB.sync();
  AB.reveal();
});
