# Посудомойка · Dishwasher

Packing puzzle for **One Day in Kyiv**: random section maze inside the rack, free table of 2–3 dishes, 3:00 timer.

## Play

Open [`index.html`](./index.html) or pick **Посудомойка** in the menu.

- **Queue** (2–3): new dishes — place into the rack, or park onto staging
- **Staging / Викладка** (2): from queue *or* rack — deadlock buffer
- **Levels**: win → next level (less time, denser maze, higher target) up to brutal settings
- `⟳ 90°` rotates the selection (queue, staging, or placed)
- Double-tap queue piece / empty staging slot to park; double-tap rack piece to pull out
- Maze always keeps ≥1 legal empty-board slot per dish type; higher levels carve fewer large bays

## Files

| File | Role |
|---|---|
| `logic.mjs` | Maze, dishes, placement, scoring |
| `game.js` | Canvas UI, HUD, i18n |
| `index.html` | Shell |

## Acceptance (from Asana GDD)

- Maze section generation — recursive division + light wall sprinkle
- Dish types / slot sizes — 8 rectangle types, rotate swaps w×h
- Scoring — `items×10 + densityBonus − moveWaste`; win at ≥12 items
- Relocate without limit — yes (table cap 3)
