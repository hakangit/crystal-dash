# Crystal Dash 3D

A browser 3D platformer. Dash a glowing crystal fox across floating islands,
collect gems, blast through boost rings, and dive into golden portals.

Background **Trek-inspired skyships** (original silhouettes — cruiser, raider,
freighter, runabout, scout) drift on distant flybys with cyan warp trails.
Decorative only; they never collide with platforms.

Built with plain HTML/CSS/JS + [Three.js](https://threejs.org/) (CDN, no build
step). An optional Python backend saves high scores per player.

## Play

Two ways:

- **With saving (recommended):** double-click **`start-game.cmd`**. It starts a
  small local server and opens the game at <http://localhost:8000>. Progress is
  saved per player. The first launch sets up a Python virtual environment
  automatically.
- **Without saving:** open `index.html` in a browser (needs internet once for
  Three.js). Everything plays; high scores stay in local storage only.

### Controls

| Input | Action |
|-------|--------|
| **W A S D** / arrows | Move (camera-relative) |
| **Space** or **left click** | Jump (coyote + buffer) |
| **Shift** / **F** / **right click** | Dash |
| **Mouse** (click game to lock) | Look / steer |
| Hold **left click** | Soft auto-run toward cursor |

Easier feel: higher jump, stronger air control, bigger collect hitboxes.

## Project layout

```
index.html        markup + HUD overlays
styles.css        neon UI chrome
js/
  levels.js       level blueprints (pure data)
  logic.js        scoring, collisions (unit-tested)
  input.js        keyboard
  audio.js        Web Audio synth SFX + pad
  save.js         FastAPI progress client
  ui.js           title / HUD / overlays
  scene3d.js      Three.js renderer + camera juice (FOV/shake)
  atmos.js        aurora, moon, satellites, godrays
  skyships.js     Trek-inspired background ships + warp trails
  fx.js           particle bursts (gems, dash, land)
  player.js       crystal fox mesh + idle/run/jump/dash anims
  world.js        platforms, gems, rings, portal motion
  game.js         state machine
  main.js         boot
backend/
  app.py          FastAPI (serves game + API)
  db.py           SQLite data layer
  test_app.py     API tests
  test_smoke.py   asset + JS syntax + logic tests
  requirements.txt
start-game.cmd    one-click launcher
```

## Levels

1. **Twilight Steps** — learn the jumps  
2. **Aurora Spire** — climb the spiral  
3. **Void Garden** — long gaps, full gem hunt  

## Backend API

On Windows, the launcher stores progress in
`%LOCALAPPDATA%\CrystalDash3D\progress.db`, where SQLite can safely create its
transaction files. An existing `backend\progress.db` is copied there
automatically the first time the updated launcher runs.

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/api/health` | liveness |
| GET | `/api/profiles` | list players + best scores |
| POST | `/api/profiles` | create/get a player |
| GET | `/api/profiles/{id}/save` | load save |
| PUT | `/api/profiles/{id}/save` | save progress |

### Run the tests

```
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python -m pytest -q
```
