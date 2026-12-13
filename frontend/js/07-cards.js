/* ---------------------------- card rendering ------------------------------ */
function matchRingSVG(pct) {
  const r = 14,
    c = 2 * Math.PI * r;
  const offset = c - (c * pct) / 100;
  const color =
    pct > 75 ? "var(--success)" : pct > 45 ? "var(--warning)" : "var(--text-faint)";
  return `<svg viewBox="0 0 34 34" class="match-ring">
    <circle cx="17" cy="17" r="${r}" fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
    <circle cx="17" cy="17" r="${r}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${offset}" transform="rotate(-90 17 17)"/>
    <text x="17" y="20" text-anchor="middle" font-size="9" fill="#fff" font-family="var(--font-mono)">${Math.round(pct)}</text>
  </svg>`;
}
function movieCard(movie) {
  const el = document.createElement("div");
  el.className = "card";
  const isFav = state.favoriteIds.has(movie.id);
  const isWatchlisted = state.watchlistIds.has(movie.id);
  el.innerHTML = `
    <div class="card-poster">
      <img alt="${escapeHtml(movie.title)} poster">
      <div class="fallback-title">${escapeHtml(movie.title)}</div>
      ${movie.vote_average ? `<div class="card-badge">★ ${movie.vote_average}</div>` : ""}
      ${movie.match_score != null ? matchRingSVG(movie.match_score) : ""}
      <div class="card-quick">
        <button class="q-fav" title="Add to favorites">${isFav ? "<i class='fa-solid fa-video'></i>" : "<i class='fa-solid fa-heart'></i>"}</button>
        <button class="q-watch" title="Add to watchlist">${isWatchlisted ? "<i class='fa-solid fa-eye'></i>" : "<i class='fa-solid fa-plus'></i>"}</button>
      </div>
    </div>
    <div class="card-body">
      <div class="card-title">${escapeHtml(movie.title)}</div>
      <div class="card-genres">${(movie.genres || []).join(", ")}</div>
    </div>`;
  el.querySelector(".card-poster").addEventListener("click", () =>
    openMovieModal(movie.id),
  );
  el.querySelector(".card-body").addEventListener("click", () =>
    openMovieModal(movie.id),
  );
  el.querySelector(".q-fav").addEventListener("click", async (e) => {
  e.stopPropagation();

  await toggleFavorite(movie);

  const favButton = el.querySelector(".q-fav");
  const nowFav = state.favoriteIds.has(movie.id);

  favButton.innerHTML = nowFav
    ? "<i class='fa-solid fa-video'></i>"
    : "<i class='fa-solid fa-heart'></i>";

  favButton.title = nowFav
    ? "Remove from favorites"
    : "Add to favorites";
});

el.querySelector(".q-watch").addEventListener("click", async (e) => {
  e.stopPropagation();

  await addToWatchlist(movie);

  const watchButton = el.querySelector(".q-watch");
  const nowWatchlisted = state.watchlistIds.has(movie.id);

  watchButton.innerHTML = nowWatchlisted
    ? "<i class='fa-solid fa-eye'></i>"
    : "<i class='fa-solid fa-plus'></i>";

  watchButton.title = nowWatchlisted
    ? "Remove from watchlist"
    : "Add to watchlist";
});
  observeCardPoster(el, movie);
  return el;
}
/* ---------------------------- row rendering ------------------------------ */
function renderSkeletonCards(container, count = 6, append = false) {
  const cards = Array.from({ length: count }, () => {
    const card = document.createElement("div");
    card.className = "skeleton-card";
    card.setAttribute("aria-hidden", "true");
    card.innerHTML = `
      <div class="skeleton skeleton-poster"></div>
      <div class="skeleton-copy">
        <div class="skeleton skeleton-line"></div>
        <div class="skeleton skeleton-line short"></div>
      </div>`;
    return card;
  });
  if (!append) container.replaceChildren();
  container.append(...cards);
  return cards;
}
function renderSkeletonTiles(container, count = 8) {
  container.innerHTML = Array.from(
    { length: count },
    () => `
      <div class="tile skeleton-tile" aria-hidden="true">
        <div class="skeleton skeleton-line"></div>
        <div class="skeleton skeleton-line short"></div>
      </div>`,
  ).join("");
}
function renderSkeletonRow(container, { title, sub, count = 6 }) {
  const tpl = qs("#tpl-row").content.cloneNode(true);
  const section = tpl.querySelector(".section");
  const heading = tpl.querySelector(".section-title");
  const subtitle = tpl.querySelector(".section-sub");
  const seeAll = tpl.querySelector(".see-all");
  const row = tpl.querySelector(".row-scroll");

  if (title) {
    heading.innerHTML = title;
    subtitle.textContent = sub || "";
  } else {
    heading.classList.add("skeleton", "skeleton-heading");
    subtitle.classList.add("skeleton", "skeleton-subheading");
  }
  seeAll.remove();
  row.setAttribute("aria-hidden", "true");
  renderSkeletonCards(row, count);
  container.appendChild(tpl);
  return section;
}
function renderRow(container, { title, sub, items, seeAllHref }) {
  // Clone the row template
  const tpl = qs("#tpl-row").content.cloneNode(true);
  const section = tpl.querySelector(".section");

  // Render HTML (so Font Awesome icons work)
  tpl.querySelector(".section-title").innerHTML = title;

  // Subtitle
  tpl.querySelector(".section-sub").textContent = sub || "";

  // "See All" button
  const seeAll = tpl.querySelector(".see-all");
  if (seeAllHref) {
    seeAll.href = seeAllHref;
  } else {
    seeAll.remove();
  }

  // Add movie cards
  const row = tpl.querySelector(".row-scroll");
  items.forEach((movie) => {
    row.appendChild(movieCard(movie));
  });

  // Add the row to the page
  container.appendChild(tpl);
  return section;
}
function renderGrid(container, items) {
  container.innerHTML = "";
  items.forEach((m) => container.appendChild(movieCard(m)));
}
