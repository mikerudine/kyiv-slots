# Тетріс відключень (Outage Tetris)

Ordinary Tetris for *One Day in Kyiv*, themed as an outage-queue schedule.

- Board: **24×10** — hour rows `00–01` … `23–24` × queues `1.1, 1.2, … 5.2`. Header corner: `Час/Гр.`
- No weekday / half-day labels — columns are outage queues only.
- Pieces: standard seven tetrominoes. **Active** = yellow lightning; **settled** = grey cell with white crossed lightning.
- Dark navy/charcoal schedule aesthetic, subtle grey grid, light labels.
- Rules: move, rotate (wall kicks), soft/hard drop, full-row clear, score, next preview, pause, game over, replay.
- Prelude: **Power Dice** is mandatory (`dice-phase.js`). Guess miss → `startLevel = min(15, 1 + diff)`; you can re-roll before playing. No Tetris without dice.
- Pace: gravity ~900 ms at level 1, −70 ms per level (floor 120 ms). Level = `startLevel + floor(lines/10)`.
- Controls: board swipe / tap + keyboard arrows / WASD / Space / P. Legend + control hint live on the start overlay; play HUD is a compact right column (score / lines / level / next / pause).
- UA/EN, ☰ Menu. Board fills remaining viewport height with all 24 rows visible. No TikTok chrome, flashes, or shake.
- Test API: `window.__tetris` (`state`, `reset`, `move`, `rotate`, `hardDrop`, `pause`, `setLang`, `QUEUES`, …).
