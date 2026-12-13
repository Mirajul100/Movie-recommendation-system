# Architecture Diagram

MovieBD is a browser-based movie discovery application backed by a FastAPI service. The service serves the frontend, ranks a local movie dataset, persists account activity in SQLite, and enriches movie details through external APIs.

## Application Architecture

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    subgraph Client["Client Layer"]
        Browser["Browser SPA"]
    end
    subgraph App["Application Layer"]
        Api["FastAPI routes"]
        Static["Static file mount"]
        Middleware["CORS and GZip"]
        Auth["JWT authentication"]
        Recommender["TF-IDF recommender"]
        Cache["In-process TTL cache"]
        TmdbAdapter["TMDB integration"]
        WatchAdapter["Watchmode integration"]
    end
    subgraph Data["Data Layer"]
        SQLiteStore[("SQLite user data")]
        ModelFiles[("Movie dataset and TF-IDF files")]
    end
    subgraph External["External Services"]
        TmdbApi["TMDB metadata API"]
        WatchmodeApi["Watchmode provider API"]
    end

    Browser -->|"API requests"| Api
    Static -->|"serves HTML CSS and JavaScript"| Browser
    Middleware -.->|"wraps API requests"| Api
    Api -->|"checks protected requests"| Auth
    Auth -->|"loads user record"| SQLiteStore
    Api -->|"search and ranking"| Recommender
    Recommender -->|"loads model files"| ModelFiles
    Api -->|"reads and writes account data"| SQLiteStore
    Api -->|"caches list results"| Cache
    Api -->|"requests movie metadata"| TmdbAdapter
    TmdbAdapter -->|"uses cache"| Cache
    TmdbAdapter -->|"HTTPS requests"| TmdbApi
    Api -->|"requests availability"| WatchAdapter
    WatchAdapter -->|"uses cache"| Cache
    WatchAdapter -->|"HTTPS requests"| WatchmodeApi
```

### Technology Stack Summary

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Presentation | HTML, CSS, vanilla JavaScript | No build step | Hash-routed movie discovery SPA |
| API | Python, FastAPI, Uvicorn | FastAPI 0.115.0, Uvicorn 0.30.6 | HTTP API and static frontend hosting |
| Recommendation | pandas, scikit-learn, SciPy | 2.2.2, 1.6.1, 1.13.1 | Local movie ranking and TF-IDF similarity |
| Persistence | SQLAlchemy and SQLite | SQLAlchemy 2.0.35, SQLite not pinned | Account and user activity storage |
| Integrations | httpx, TMDB, Watchmode | httpx 0.27.2, API versions not pinned | Movie metadata and availability lookups |
| Authentication | python-jose and bcrypt | 3.3.0 and 4.0.1 | JWT tokens and password hashing |

### Data Storage & External Services

SQLite stores users, favorites, watchlists, history, ratings, reviews, and search logs. The local pickle artifacts contain the movie dataset and TF-IDF model data. TMDB supplies movie metadata, while Watchmode supplies provider availability; both integrations use the process-local TTL cache.

### Key Architectural Decisions

- One FastAPI application serves both the static frontend and the JSON API.
- Recommendations use the local TF-IDF model; external APIs enrich fields absent from the dataset.
- SQLite and in-process caches keep the demo self-contained, but cache entries are not shared across worker processes.

## Component Relationships

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart LR
    subgraph cPresentation["Presentation"]
        cSpa["Browser SPA"]
        cRouter["Hash router"]
        cFetch["Fetch API helper"]
    end
    subgraph cApplication["Application"]
        cRoutes["FastAPI route handlers"]
        cAuth["JWT auth dependency"]
        cRecommender["Recommender module"]
        cTmdb["TMDB adapter"]
        cWatchmode["Watchmode adapter"]
        cCache["TTL caches"]
    end
    subgraph cData["Data Access"]
        cOrm["SQLAlchemy models and sessions"]
        cSqlite[("SQLite user data")]
        cModelFiles[("Pickle and TF-IDF files")]
    end
    subgraph cInfrastructure["Infrastructure"]
        cMiddleware["Static files CORS and GZip"]
    end

    cSpa -->|"routes views"| cRouter
    cRouter -->|"fetches data"| cFetch
    cFetch -->|"JSON requests"| cRoutes
    cRoutes -->|"checks protected calls"| cAuth
    cAuth -->|"loads user"| cOrm
    cRoutes -->|"persists account data"| cOrm
    cOrm -->|"queries and writes"| cSqlite
    cRoutes -->|"search and recommend"| cRecommender
    cRecommender -->|"uses model files"| cModelFiles
    cRoutes -->|"caches list results"| cCache
    cRoutes -->|"enriches movies"| cTmdb
    cTmdb -->|"caches metadata"| cCache
    cRoutes -->|"checks availability"| cWatchmode
    cWatchmode -->|"caches availability"| cCache
    cMiddleware -.->|"wraps API requests"| cRoutes
    cMiddleware -->|"serves frontend assets"| cSpa
```

### Component Inventory

| Component | Layer | Type | Responsibility |
|---|---|---|---|
| Browser SPA | Presentation | HTML and JavaScript UI | Renders discovery, search, movie, and account views |
| Hash router | Presentation | Client-side router | Selects views and reads URL filters |
| Fetch API helper | Presentation | HTTP client | Sends JSON requests and attaches bearer tokens |
| FastAPI routes | Application | API handlers | Exposes discovery, account, personalization, and admin endpoints |
| JWT auth dependency | Application | Security component | Validates tokens and loads the signed-in user |
| Recommender module | Application | Domain logic | Searches the catalog and ranks similar movies |
| TMDB adapter | Application | External API adapter | Enriches movies with images and details |
| Watchmode adapter | Application | External API adapter | Looks up legal provider availability |
| TTL caches | Infrastructure | In-process cache | Caches listings and external API results |
| SQLAlchemy models and sessions | Data Access | ORM | Maps user data to SQLite records |
| SQLite | Data Access | Relational database | Persists accounts, lists, ratings, and reviews |
| Static files and middleware | Infrastructure | ASGI middleware and static host | Serves frontend assets and handles CORS and compression |
