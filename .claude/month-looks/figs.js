/* ONE NUMBER A FIGURE, NEVER TWICE (owner, 2026-12-16: "we have two figure 1-1s ... let's make sure we don't
 * have those ever happen again"; "I want to be able to look at old screenshots like this and say figure 24
 * and know what figure 24 was supposed to be"). Every screen on a sheet takes the next number of one run
 * that goes on from sheet to sheet; .claude/FIGURES.md is the register of them all.
 *
 * A sheet calls numberFigures(start) once its pages are drawn. A caption (.cap) or a part (.part) is a
 * figure; `data-fig="key"` names one so the words can point at it as {{fig:key}}, which is printed as its
 * number. Nothing else carries a number: a crop of a figure says which figure it is cut from. */
function numberFigures(start) {
  let n = start - 1;
  const out = [];
  document.querySelectorAll(".page").forEach((pg, pi) => {
    const title = [pg.querySelector(".ph .n")?.textContent, pg.querySelector(".ph h1")?.textContent].filter(Boolean).join(" · ");
    pg.querySelectorAll(".cap, .part").forEach((el) => {
      n++;
      let cap;
      if (el.classList.contains("part")) {
        cap = el.querySelector(".t")?.textContent.trim() ?? "";
        const k = el.querySelector(".k");
        if (k) k.innerHTML = `<span class="figno">Fig. ${n}</span>`;
      } else {
        cap = el.textContent.trim();
        el.innerHTML = `<span class="figno">Fig. ${n}</span>${el.innerHTML}`;
      }
      out.push({ n, page: pi + 1, title, cap, key: el.dataset.fig || "" });
    });
  });
  const byKey = Object.fromEntries(out.filter((f) => f.key).map((f) => [f.key, f.n]));
  document.querySelectorAll(".page").forEach((pg) => {
    pg.innerHTML = pg.innerHTML.replace(/\{\{fig:([\w.-]+)\}\}/g, (_, k) => (byKey[k] ? `Fig.&nbsp;${byKey[k]}` : "Fig.&nbsp;?"));
  });
  window.FIGS = out;
  return out;
}
