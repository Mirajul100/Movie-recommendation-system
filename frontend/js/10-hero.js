/* ---------------------------- hero ----------------------------------------- */
async function loadHero() {
  const hero = qs("#hero");
  try {
    const movie = await api("/api/new-releases?limit=1").then((r) => r[0]);
    const enriched = (await enrichTitles([movie.title]))[movie.title];
    Object.assign(movie, enriched);
    if (movie.backdrop_url)
      qs("#hero-bg").style.backgroundImage = `url('${movie.backdrop_url}')`;
    else
      qs("#hero-bg").style.background = "var(--surface-strong)";
    qs("#hero-title").textContent = movie.title;
    qs("#hero-overview").textContent = movie.overview || movie.tagline || "";
    qs("#hero-meta").innerHTML = `
    <span class="rating-pill">★ ${movie.vote_average}</span>
    ${movie.release_date ? `<span>${movie.release_date.slice(0, 4)}</span>` : ""}
    <span>${(movie.genres || []).join(" · ")}</span>`;
    qs("#hero-more-info").onclick = () => openMovieModal(movie.id);
    qs("#hero-watchlist").onclick = () => addToWatchlist(movie);
    qs("#hero-similar").onclick = async () => {
      const container = qs("#rows-container");
      const placeholder = renderSkeletonRow(container, {
        title: "Similar movies",
        sub: `Finding movies related to ${movie.title}`,
      });
      try {
        const recs = await api(`/api/recommend/${movie.id}?limit=12`);
        renderExplainRow(recs, `Related to ${movie.title}`, placeholder);
      } catch (e) {
        placeholder.remove();
        throw e;
      }
    };
  } finally {
    hero.classList.remove("is-loading");
    hero.classList.add("is-loaded");
    hero.setAttribute("aria-busy", "false");
  }
}
function renderExplainRow(items, basis, placeholder) {
  const container = qs("#rows-container");
  const fragment = document.createDocumentFragment();
  const row = renderRow(fragment, {
    title: "Similar movies",
    sub: basis,
    items,
  });
  if (placeholder) placeholder.replaceWith(row);
  else container.prepend(row);
  row.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}
