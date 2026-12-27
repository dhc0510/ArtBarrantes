document.addEventListener("DOMContentLoaded", () => {
  const { works, card } = AB;
  const $ = (id) => document.getElementById(id);
  const plain = (text) => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const styles = [...new Set(works.map((work) => work.style))];
  const params = new URLSearchParams(location.search);
  const state = {
    tecnica: styles.find((s) => plain(s) === plain(params.get("tecnica") || "")) || "",
    formato: params.get("formato") || "", orden: params.get("orden") || "", buscar: params.get("buscar") || ""
  };
  $("chips").innerHTML = ["", ...styles].map((s) =>
    `<button type="button" data-style="${s}">${s || "Todas"} <small>${s ? works.filter((w) => w.style === s).length : works.length}</small></button>`).join("");
  [...new Set(works.map((work) => work.orientation))].forEach((o) => $("formato").add(new Option(o, o)));
  ["formato", "orden", "buscar"].forEach((id) => {
    $(id).value = state[id];
    if (id !== "buscar" && $(id).selectedIndex < 0) $(id).value = state[id] = "";
    $(id).addEventListener("input", () => { state[id] = $(id).value; render(); });
  });

  const sorters = {
    recientes: (a, b) => (Number(b.year) || 0) - (Number(a.year) || 0),
    az: (a, b) => a.title.localeCompare(b.title, "es"),
    menor: (a, b) => (a.price_amount ?? Infinity) - (b.price_amount ?? Infinity),
    mayor: (a, b) => (b.price_amount ?? -Infinity) - (a.price_amount ?? -Infinity)
  };

  function render(first) {
    const query = plain(state.buscar).trim();
    const list = works.filter((work) => (!state.tecnica || work.style === state.tecnica) &&
      (!state.formato || work.orientation === state.formato) &&
      (!query || plain(`${work.title} ${work.technique} ${work.year} ${work.dimensions}`).includes(query)));
    if (sorters[state.orden]) list.sort(sorters[state.orden]);
    document.querySelectorAll("[data-style]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.style === state.tecnica));
    $("count").textContent = list.length === 1 ? "1 obra" : `${list.length} obras`;
    $("hang").innerHTML = list.map((work) => card(work, "(max-width: 640px) 46vw, (max-width: 1100px) 30vw, 22vw", "li")).join("");
    $("empty").hidden = list.length > 0;
    AB.sync();
    if (first) return AB.reveal();
    const next = new URLSearchParams(Object.entries(state).filter(([, value]) => value));
    try { history.replaceState(null, "", next.size ? `?${next}` : location.pathname); } catch { /* abierto como archivo */ }
  }

  $("chips").addEventListener("click", (event) => {
    const button = event.target.closest("[data-style]");
    if (button) { state.tecnica = button.dataset.style; render(); }
  });
  $("reset").addEventListener("click", () => {
    Object.keys(state).forEach((key) => { state[key] = ""; if ($(key)) $(key).value = ""; });
    render();
  });
  render(true);
});
