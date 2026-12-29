import { createGame } from './logic.mjs';

self.onmessage = (event) => {
  const { id, seed, level } = event.data || {};
  const state = createGame(seed, level);
  self.postMessage({ id, state });
};
