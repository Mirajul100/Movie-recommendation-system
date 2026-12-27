## Architecture

```
Movie-Recomendation-System/
├── backend/            FastAPI app
│   ├── recommender.py   loads the 4 .pkl files, does the cosine-similarity math
│   ├── tmdb.py           server-side TMDB proxy (poster/backdrop/cast/trailer)
│   ├── auth.py           JWT auth (bcrypt password hashing)
│   ├── models.py/schemas.py/database.py   SQLite locally or PostgreSQL when configured
│   │                                       via SQLAlchemy (users, favorites, watchlist, etc.)
│   └── data/             your 4 pickle files
└── frontend/            Plain HTML/CSS/JS (no build step)
    ├── index.html
    ├── css/style.css     dark cinematic theme
    └── js/               ordered SPA modules, router, rendering, API calls
├── main.py          all routes

The backend serves the frontend directly, so **one process runs the whole
site**.

## Running it

Before starting, add `MOVIEBD_SECRET_KEY` to the ignored `.env` file. Generate
a value with `python -c "import secrets; print(secrets.token_urlsafe(32))"`.
Keep the same value between restarts; changing it invalidates existing login
tokens. The app will refuse to start if the key is missing or shorter than
32 bytes, or if it uses the old public development key. Locally, the app uses
`moviebd.db` unless `DATABASE_URL` is set. For hosting, set `DATABASE_URL` to
the PostgreSQL connection URL provided by your host; the app creates its tables
on startup. Use the `example.env` format as a guide, and keep the real URL
private.

```bash
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

Open `http://localhost:8000`. API docs (auto-generated) are at
`http://localhost:8000/docs`.

On Windows PowerShell, if Uvicorn reports `[WinError 10013]` while binding
to port 8000, first try another local-only port:

```powershell
python -m uvicorn main:app --host 127.0.0.1 --port 8001
```

If that works, port 8000 is likely already in use or reserved by Windows.
Use `Get-NetTCPConnection -LocalPort 8000 -State Listen` to check for a
listener. Do not stop a process you don't recognize. Binding to `127.0.0.1`
keeps this development server accessible only from your own computer; use
`0.0.0.0` only when you intentionally need access from other devices.

The first account you sign up with becomes an admin automatically (visible
under the profile menu → Admin Dashboard).

## What the ML model actually powers

Your pickle files contain **45,449 movies** with: title, genres, overview,
tagline, `vote_average`, `popularity`, and a combined `tags` field — that's
it. No release dates, runtime, cast, director, posters, or awards data.
So here's exactly how each feature is sourced:

| Feature | Source |
|---|---|
| Search, genre browse, Trending/Top Rated/Popular/Hidden Gems/Award-Worthy/Family | your local dataset, ranked with `vote_average`/`popularity` |
| "Similar movies", "Because you liked X", chatbot's "like Deadpool" | **your TF-IDF cosine-similarity model** — this is the real recommender |
| Mood-based rows | genre mapping onto your dataset (Comedy→Happy, Drama→Sad, etc.) |
| Posters, backdrops, runtime, release year, cast, director, trailer | **live TMDB lookups**, server-side, cached, using the key in your `.env` |
| Movie Match / Friend Match | built on the same TF-IDF similarity + rating/popularity blend |
| Streaming platform availability | Live, server-side Watchmode lookups, cached; requires a Watchmode API key |
| Box Office ranking, IMDb Top 250, real award data | **not implemented** — no data source was provided for these (TMDB's free tier doesn't reliably cover them either); I flagged instead of faking it |

## Features removed or simplified (and why)

- **Box Office / IMDb Top 250 / real award data** — not implemented. No
  reliable data source was available; I didn't want to fabricate numbers.
- **"Under 90 minutes" / "Long movies"** — since there's no runtime in your
  data, this filters a popular candidate pool by live TMDB runtime rather
  than the full 45k catalog. It's honestly a heuristic, not exhaustive.
- **"Weekend movies"** — heuristic (popularity-weighted), not a real signal.
- **AI chatbot** — rule-based keyword/mood/title matching over your model,
  not a hosted LLM. It's honest about that in the code comment; wiring in
  a real LLM (e.g. Claude via the API) is a straightforward next step if
  you want it upgraded.

## Known limitations to be aware of

- **TMDB key is used server-side only** (never sent to the browser) — check
  `backend/tmdb.py`. Calls are cached in memory for 6 hours to stay within
  TMDB's rate limits.
- The dataset appears to top out around 2017, so very recent releases
  won't be in it.
- JWT signing requires a strong `MOVIEBD_SECRET_KEY`; never use a public or
  committed key in a deployed environment.
- Hosted PostgreSQL starts with empty application tables; existing SQLite
  records are not copied automatically.

## Extending it

- Swap the rule-based chatbot for a real LLM call (pass the user's message
  + a shortlist of candidate titles from `recommend()` as context).
- Add a `/api/admin/movies` CRUD layer if you want to edit the catalog
  directly instead of relying on the trained model.
- Wire up real streaming-availability data via JustWatch's API if you have
  a key for it.

## Project Diagram
![alt text](image/diagram.png)