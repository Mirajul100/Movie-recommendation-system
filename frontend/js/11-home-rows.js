/* ---------------------------- home rows ------------------------------------ */
async function loadHomeRows() {
  const container = qs("#rows-container");
  container.innerHTML = "";

  const sections = [
    {
      key: "new-releases",
      title: '<i class="fa-solid fa-clapperboard"></i> New Releases',
      sub: "Fresh from the theaters",
      href: "#/browse?sort=release_date",
    },  
    {
      key: "trending",
      title: '<i class="fa-solid fa-fire"></i> Trending Now',
      sub: "What everyone is watching",
      href: "#/browse?sort=popularity",
    },
    {
      key: "top-rated",
      title: '<i class="fa-solid fa-star"></i> Top Rated',
      sub: "Highest audience scores",
      href: "#/browse?sort=rating",
    },
    {
      key: "popular",
      title: '<i class="fa-solid fa-chart-line"></i> Popular This Week',
      sub: "A blend of buzz and quality",
    },
    {
      key: "hidden-gems",
      title: '<i class="fa-solid fa-gem"></i> Hidden Gems',
      sub: "Great movies, under the radar",
    },
    {
      key: "award-winners",
      title: '<i class="fa-solid fa-trophy"></i> Acclaimed & Award-Worthy',
      sub: "Critically loved",
    },
    {
      key: "family-friendly",
      title: '<i class="fa-solid fa-children"></i> Family Friendly',
      sub: "Safe for movie night with the kids",
    },
  ];

  const placeholders = sections.map((s) =>
    renderSkeletonRow(container, { title: s.title, sub: s.sub }),
  );

  for (const [index, s] of sections.entries()) {
    try {
      const items = await api(`/api/${s.key}?limit=18`);
      const fragment = document.createDocumentFragment();
      const row = renderRow(fragment, {
        title: s.title,
        sub: s.sub,
        items,
        seeAllHref: s.href,
      });
      placeholders[index].replaceWith(row);
    } catch (e) {
      placeholders[index].remove();
      console.error(s.key, e);
    }
  }
}

/* ------------------------ personal rows ------------------------------------ */

async function loadPersonalRows() {
  if (!state.user) return;

  const cwHolder = qs("#continue-watching-section");
  cwHolder.classList.remove("hide");
  const cwPlaceholder = renderSkeletonRow(cwHolder, {
    title: '<i class="fa-solid fa-play"></i> Continue Watching',
    sub: "Pick up where you left off",
  });
  try {
    const cw = await api("/api/history/continue-watching", {
      auth: true,
    });

    if (cw.length) {
      const items = cw.map((h) => ({
        id: h.movie_id,
        title: h.movie_title,
        genres: [],
        vote_average: null,
      }));

      const fragment = document.createDocumentFragment();
      const row = renderRow(fragment, {
        title: '<i class="fa-solid fa-play"></i> Continue Watching',
        sub: "Pick up where you left off",
        items,
      });
      cwPlaceholder.replaceWith(row);
    } else {
      cwPlaceholder.remove();
      cwHolder.classList.add("hide");
    }
  } catch (e) {
    cwPlaceholder.remove();
    cwHolder.classList.add("hide");
    console.error(e);
  }

  const recommendedHolder = qs("#recommended-for-you-section");
  recommendedHolder.classList.remove("hide");
  const recommendedPlaceholder = renderSkeletonRow(recommendedHolder, {
    title:
      '<i class="fa-solid fa-wand-magic-sparkles"></i> Recommended For You',
    sub: "Finding your next favorite",
  });
  try {
    const rec = await api("/api/recommended-for-you", {
      auth: true,
    });

    const fragment = document.createDocumentFragment();
    const row = renderRow(fragment, {
      title: '<i class="fa-solid fa-wand-magic-sparkles"></i> Recommended For You',
      sub: rec.basis,
      items: rec.results,
    });
    recommendedPlaceholder.replaceWith(row);
  } catch (e) {
    recommendedPlaceholder.remove();
    recommendedHolder.classList.add("hide");
    console.error(e);
  }
}