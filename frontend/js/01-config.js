/* ==========================================================================
   MovieBD Front-End
   ========================================================================= */

const API = "";

const state = {
  token: localStorage.getItem("mf_token") || null,
  user: JSON.parse(localStorage.getItem("mf_user") || "null"),
  genres: [],
  favoriteIds: new Set(),
  watchlistIds: new Set(),
};

/* ----------------------------- Mood Icons ----------------------------- */

const MOOD_ICONS = {
  happy: '<i class="fa-regular fa-face-smile"></i>',
  sad: '<i class="fa-regular fa-face-sad-tear"></i>',
  excited: '<i class="fa-regular fa-face-grin-stars"></i>',
  romantic: '<i class="fa-regular fa-heart"></i>',
  relaxing: '<i class="fa-solid fa-leaf"></i>',
  inspirational: '<i class="fa-regular fa-lightbulb"></i>',
};

/* ----------------------------- Mood Descriptions ----------------------------- */

const MOOD_DESC = {
  happy: "Comedies & feel-good family fun",
  sad: "Dramas worth a good cry",
  excited: "Action, Adventure & Thrillers",
  romantic: "Love stories, front and center",
  relaxing: "Easy, low-stakes watching",
  inspirational: "Stories that inspire and motivate",
};

/* ----------------------------- Featured Collections ----------------------------- */

const COLLECTIONS = [
  "Harry Potter",
  "Marvel",
  "Fast & Furious",
  "Mission: Impossible",
  "Batman",
  "Star Wars",
  "James Bond",
];