# Змійка світла (Light snake)

Classic Snake on the same **24×10** outage-queue schedule as Tetris.

- Rows: hours `00–01` … `23–24`. Columns: queues `1.1, 1.2, … 5.2`. Corner: `Час/Гр.`
- Background blocks = **power off** (grey + crossed bolt).
- Food blocks = **power on** (dark cell + yellow bolt). Collecting one grows the snake and lights a new hour.
- Rules: move, grow, wall / self collision, score, best, pause, game over, win by filling the board.
- Speed: classic ramp — each extra tail cell makes the snake faster, down to a floor delay.
- Controls: board swipe, on-screen pad, keyboard arrows / WASD / P.
- UA/EN, ☰ Menu. No live outage data.
- Logic: `logic.mjs`. Test API: `window.__snake`. Unit checks: `node snake/logic-test.mjs`.
