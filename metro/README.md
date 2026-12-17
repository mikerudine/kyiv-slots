# Вагон метро · Metro car

Rush Hour / Unblock Me for **One Day in Kyiv**: top-down Kyiv metro carriage. Slide passengers along their axis only; yellow **Я** must exit through the doors on the right before the station timer hits zero.

## Play

Open [`index.html`](./index.html) or pick **Вагон метро** in the menu.

- Drag people, bags, strollers, bikes along the aisle or seats
- Pieces only move forward–back on their axis (classic Unblock Me)
- Doors move each station (right / left / bottom) — get **Я** fully out that side
- **Blackout:** lights die, everyone but you reshuffles — only if the new layout is still solvable (otherwise just a flicker)
- Three stations: Осокорки → Позняки → Хрещатик

## Files

| File | Role |
|---|---|
| `logic.mjs` | Board, levels, slide limits, win/lose |
| `draw.mjs` | Comic car shell, doors, silhouettes |
| `game.js` | Pointer UI, timer, i18n |
| `index.html` | Shell |

## Art bar

Hand-drawn comic silhouettes + car chrome (not scooter-style naked `fillRect` world). Menu tile: `menu/assets/comic/metro.webp`.

Headless: `node logic-test.mjs`.
