# Диспетчерська (Dispatch desk)

Night dispatcher puzzle for *One Day in Kyiv*.

- Top: 6 houses. Middle: 3 distributors. Bottom: 4 plants.
- Cables are tangled on purpose. Tap a node to light its lines.
- Drag a house or plant onto another live distributor.
- Goal after each alert: every house lit, brightness spread ≤ 1.
- Wave 1 hits plants (one off, one at half). Wave 2 takes a distributor down. Wave 3 halves another plant. Houses are never hit.
- UA/EN, ☰ Menu. Logic: `logic.mjs`. Test API: `window.__dispatch`. Unit checks: `node dispatch/logic-test.mjs`.
