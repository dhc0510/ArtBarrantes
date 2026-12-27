document.addEventListener("DOMContentLoaded", () => {
  const { works, bySlug, card, reveal } = AB;
  const $ = (selector) => document.querySelector(selector);
  const fill = (selector, list, sizes) => { $(selector).innerHTML = list.map((work) => card(work, sizes)).join(""); };

  fill("#rowA", ["mi-nina-interior", "sonidos-del-mar", "la-madre"].map(bySlug), "(max-width: 860px) 60vw, 34vw");
  fill("#rowB", ["pidiendo-un-deseo", "el-beso", "jugando-sola", "anastasia"].map(bySlug), "(max-width: 860px) 60vw, 28vw");
  fill("#limited", works.filter((work) => work.style === "Edición limitada"), "480px");
  fill("#color", ["autorretrato", "fusionados", "ancestrales", "dualidad", "don-quijote"].map(bySlug), "(max-width: 860px) 50vw, 22vw");
  AB.sync();
  reveal();

  const track = $("#limited");
  const [prev, next] = document.querySelectorAll(".arrows button");
  const arrows = () => {
    prev.disabled = track.scrollLeft < 8;
    next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 8;
  };
  prev.onclick = () => track.scrollBy({ left: -track.clientWidth * 0.7, behavior: "smooth" });
  next.onclick = () => track.scrollBy({ left: track.clientWidth * 0.7, behavior: "smooth" });
  track.addEventListener("scroll", arrows, { passive: true });
  addEventListener("resize", arrows);
  arrows();

  const hero = $(".hero .carve");
  hero.dataset.edge = matchMedia("(max-width: 860px)").matches ? "bottom" : "left";
  createCarving(hero, { focus: [0.62, 0.2], ragged: 0.3 });

  // Taller: el visitante talla con el cursor o el dedo.
  const box = $("#studio");
  const img = box.querySelector("img");
  const note = $("#studioNote");
  const pieces = ["danzarina", "autorretrato", "la-sonadora", "ancestrales", "la-viajera"].map(bySlug);
  let index = 0, name = false;
  const show = () => {
    note.innerHTML = name ? `<a href="${AB.href(pieces[index])}">${AB.esc(pieces[index].title)}</a>` : "Pase el cursor o el dedo sobre la tinta.";
  };
  const carving = createCarving(box, { auto: false, tease: 0.4, focus: [0.55, 0.45], onCarve: () => { if (!name) { name = true; show(); } } });
  const setPiece = () => {
    img.src = AB.src(pieces[index], 960);
    img.alt = `${pieces[index].title}, obra cubierta de tinta para descubrir`;
    name = false;
    show();
  };
  $("#studioAll").onclick = () => { carving.revealAll(); name = true; show(); };
  $("#studioNext").onclick = () => { carving.reset(); index = (index + 1) % pieces.length; setPiece(); };
  setPiece();
});
