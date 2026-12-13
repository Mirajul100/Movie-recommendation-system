/* ---------------------------- where to watch ----------------------------
 * Renders legal streaming/rent/buy availability for a movie, sourced from
 * the backend's /api/watch-providers/{id} endpoint (Watchmode). Every
 * badge deep-links to the provider's own site/app -- this module never
 * plays or serves video itself.
 * ------------------------------------------------------------------------ */

const WATCH_GROUP_ICONS = {
  Stream: "fa-solid fa-tv",
  Free: "fa-solid fa-gift",
  Rent: "fa-regular fa-clock",
  Buy: "fa-solid fa-cart-shopping",
};

// Order groups so "already-included" options (Stream/Free) lead, since
// that's what most users are hoping for, before paid Rent/Buy options.
const WATCH_GROUP_ORDER = ["Stream", "Free", "Rent", "Buy"];

function formatWatchPrice(price) {
  if (price === null || price === undefined) return "";
  const n = Number(price);
  return Number.isFinite(n) ? `$${n.toFixed(2)}` : "";
}

function renderWatchBadges(providers) {
  const groups = WATCH_GROUP_ORDER.filter(
    (label) => (providers[label] || []).length,
  );

  if (!groups.length) {
    return `<div class="watch-providers-empty">Not currently available to stream, rent, or buy online.</div>`;
  }

  return groups
    .map((label) => {
      const rows = providers[label];
      const badges = rows
        .map((r) => {
          const price = formatWatchPrice(r.price);
          return `
          <a class="watch-badge" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(r.provider)}">
            <i class="${WATCH_GROUP_ICONS[label] || "fa-solid fa-play"}"></i>
            ${escapeHtml(r.provider)}
            ${price ? `<span class="watch-badge-price">${price}</span>` : ""}
          </a>`;
        })
        .join("");
      return `
        <div class="watch-group" data-type="${label}">
          <div class="watch-group-label">${label}</div>
          <div class="watch-badges">${badges}</div>
        </div>`;
    })
    .join("");
}

/**
 * Fetches and fills in the "Where to Watch" section for a movie detail
 * modal. `container` should be an element already present in the DOM
 * (e.g. `#dm-watch-providers`) so this can render progressively instead of
 * blocking the rest of the modal on a third-party API call.
 */
async function loadWatchProviders(movieId, container) {
  if (!container) return;
  container.innerHTML = `<div class="watch-providers-skeleton"></div>`;
  try {
    const data = await api(`/api/watch-providers/${movieId}`);
    container.innerHTML = renderWatchBadges(data.providers || {});
  } catch (err) {
    container.innerHTML = `<div class="watch-providers-empty">Couldn't load watch options right now.</div>`;
  }
}
