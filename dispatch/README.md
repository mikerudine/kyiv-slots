# Диспетчерська (Dispatch desk)

Night dispatcher puzzle for *One Day in Kyiv*.

- Each night is a random district: 2–4 plants, 2–4 distributors, 4–6 buildings.
- Buildings are a private house (norm 2), a five-story block (norm 4), or a tower (norm 6), standing on one street line.
- A distributor splits its power in proportion to those norms. Each building shows the share of its norm as a percent.
- Cables are tangled on purpose. Tap a node to light its lines.
- Drag a house or plant onto another live distributor.
- Each distributor shows incoming power against its limit. While two distributors are live, one box cannot take all the power and cannot feed every house. A rejected cable is an overload.
- Press «Почали». The screen goes dark for two seconds with «Тривога», then a plant or distributor fails.
- Goal: every house lit, and the percent shares meet within 10 points. Houses are never hit.
- After the night, the next district starts. Later nights do not add extra rules.
- UA/EN, ☰ Menu. Logic: `logic.mjs`. Test API: `window.__dispatch`. Unit checks: `node dispatch/logic-test.mjs`.
