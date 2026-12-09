# G0545: REVERSE CONTROLS

A neon 2D HTML5 Canvas & JavaScript pixel-art platformer where your horizontal movement controls periodically invert. Adapt to polarity flips, survive hazards, activate checkpoints, and conquer all five sectors.

## Project Structure

- `index.html` — Game viewport, HUD, and all 8 UI screens (Main Menu, Level Selection, Instructions, Settings, Pause, Level Complete, Game Over, Final Victory).
- `style.css` — Neon purple/blue/cyan styling, responsive 16:9 desktop layout, HUD chips, and inversion overlay animations.
- `game.js` — Complete game engine (`AudioManager`, `ParticleSystem`, `Platform`, `Hazard`, `Player`, `LevelManager`, `Game`), physics, collision detection, and 5 handcrafted levels.
- `assets/logo.svg` — Vector game emblem & favicon.
- `README.md` — Project documentation and running instructions.

## Controls

- **Move Left / Right**: `A` / `D` or `←` / `→` *(automatically flips when Control Mode is `REVERSED`)*
- **Jump**: `W`, `↑`, or `Space` *(never reversed)*
- **Pause / Resume**: `P` or `Esc`
- **Quick Restart**: `R`

## Five Playable Levels

1. **Level 1 – Control Academy** *(Tutorial, 10s flip interval, 5 lives)*
   Wide, stable platforms and simple jumps designed to teach normal and reversed movement with minimal hazards.
2. **Level 2 – Hazard Crossing** *(Easy, 8s flip interval, 4 lives)*
   Introduces narrower platforms, ground spikes, patrolling cyber drones, horizontal moving platforms, and a mid-level checkpoint.
3. **Level 3 – Flipping Heights** *(Medium, 7s flip interval, 4 lives)*
   Vertical climbing across elevated platforms, vertical/horizontal moving lifts, disappearing platforms, timed laser beams, and two checkpoints.
4. **Level 4 – Chaos Arena** *(Hard, 6s flip interval, 3 lives)*
   Complex multi-path arena featuring rotating energy blades, falling blocks, timed danger zones, falling/disappearing platforms, and two checkpoints.
5. **Level 5 – Reverse Master** *(Master, 5s flip interval, 3 lives)*
   Final precision challenge combining rapid 5-second inversions, lasers, rotators, patrolling drones, falling blocks, and moving/falling platforms leading to the final victory gate.

## Running Locally

Start any static HTTP server in the project folder and open the URL in a modern desktop browser:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000` in your browser.
