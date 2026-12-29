# Змійка світла (Light snake)

Classic Snake on the same **24×10** outage-queue schedule as Tetris.

- Rows: hours `00–01` … `23–24`. Columns: queues `1.1, 1.2, … 5.2`. Corner: `Час/Гр.`
- Background blocks = **power off** (grey + crossed bolt).
- Food blocks = **power on** (dark cell + yellow bolt). Collecting one grows the snake and lights a new hour.
- Rules: move, grow, wall / self collision, score, best, pause, game over, win by filling the board.
- Lives: start with 3. A wall or self hit costs one life. The snake stays where it crashed and keeps its tail; turn to continue. The last life ends the run.
- Speed: rises every 3 extra tail cells, down to a floor delay.
- Pickups: D from the DTEK logo adds a life; switch ON speeds up for 10 seconds; switch OFF slows down for 10 seconds.
- Controls: board swipe, on-screen pad, keyboard arrows / WASD / P.
- UA/EN, ☰ Menu. No live outage data.
- Logic: `logic.mjs`. Test API: `window.__snake`. Unit checks: `node snake/logic-test.mjs`.
