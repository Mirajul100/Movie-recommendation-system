/* ---------------------------- my list view ---------------------------- */
async function renderMyList() {
  if (!state.user) {
    openAuth();
    return;
  }
  const favorites = qs("#mylist-favorites");
  const watchlist = qs("#mylist-watchlist");
  const placeholders = [
    ...renderSkeletonCards(favorites, 8),
    ...renderSkeletonCards(watchlist, 8),
  ];
  try {
    const [favs, wl] = await Promise.all([
      api("/api/favorites", { auth: true }),
      api("/api/watchlist", { auth: true }),
    ]);
    const toMovies = async (list) =>
      Promise.all(
        list.map((x) =>
          api(`/api/movie/${x.movie_id}`).catch(() => ({
            id: x.movie_id,
            title: x.movie_title,
            genres: [],
          })),
        ),
      );
    renderGrid(favorites, await toMovies(favs));
    renderGrid(watchlist, await toMovies(wl));
  } catch (e) {
    placeholders.forEach((card) => card.remove());
    throw e;
  }
}
