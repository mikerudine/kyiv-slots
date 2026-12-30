# Диспетчерська (Dispatch desk)

Night dispatcher puzzle for *One Day in Kyiv*.

- The first two nights are smaller districts: 2–4 plants, 2–4 distributors, 4–6 buildings. Later nights use 4–6 plants, 4–6 distributors, and 8–12 buildings. The next district is generated in the background while the current one is played. An alert never leaves a single distributor. A plant gives 2, 4, 5, or 6.
- Buildings are a private house (needs 2), a five-story block (needs 4), or a tower (needs 10), standing in two staggered rows.
- A distributor splits its power equally among its houses. Each building shows received power divided by its own need. 1 is 50% for a private house and 10% for a tower.
- Cables are tangled on purpose. Tap a node to light its lines.
- Drag a house or plant onto another live distributor.
- Each distributor shows incoming power against its limit. While two distributors are live, one box cannot take all the power and cannot feed every house. A rejected cable is an overload.
- Press «Почали». The screen goes dark for two seconds with «Тривога», then a plant or distributor fails.
- «Здаюсь» shows a wiring that balances the district, then the same button becomes «Далі».
- Goal: every house lit, and the percent shares meet within 10 points. Houses are never hit.
- After the night, the next district starts. Later nights do not add extra rules.
- UA/EN, ☰ Menu. Logic: `logic.mjs`. Test API: `window.__dispatch`. Unit checks: `node dispatch/logic-test.mjs`.
