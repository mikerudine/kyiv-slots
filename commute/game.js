/* One Day in Kyiv — "Дорога на Осокорки": turn-based commute vs. the city */
(function () {
  'use strict';
  // ---------- data ----------
  const N = {
    obolon: [30, 18, 'Оболонь', 'Obolon'], pochaina: [38, 27, 'Почайна', 'Pochaina'], petrivka: [47, 20, 'Петрівка (ринок)', 'Petrivka market'],
    troie: [88, 16, 'Троєщина', 'Troieshchyna'], podil: [38, 40, 'Поділ', 'Podil'], kontr: [45, 44, 'Контрактова', 'Kontraktova'],
    poshtova: [52, 49, 'Поштова', 'Poshtova'], khresh: [44, 56, 'Хрещатик', 'Khreshchatyk'], arsenal: [53, 60, 'Арсенальна', 'Arsenalna'],
    hydro: [65, 58, 'Гідропарк', 'Hydropark'], livob: [79, 57, 'Лівобережна', 'Livoberezhna'], lybid: [40, 76, 'Либідська', 'Lybidska'],
    druzhby: [51, 70, 'Дружби народів', 'Druzhby Narodiv'], holos: [31, 92, 'Голосіїв', 'Holosiiv'], vydub: [55, 85, 'Видубичі', 'Vydubychi'],
    darn: [87, 67, 'Дарниця', 'Darnytsia'], pozn: [81, 92, 'Позняки', 'Pozniaky'], khark: [95, 99, 'Харківська', 'Kharkivska'],
    osok: [77, 110, 'Осокорки', 'Osokorky'],
    taras: [41, 33, 'Тараса Шевченка', 'Tarasa Shevchenka'], dnipro: [58, 53, 'Дніпро (набережна)', 'Dnipro (embankment)'], navod: [57, 66, 'Наводницька', 'Navodnytska'],
    karav: [22, 72, 'Караваєві Дачі', 'Karavaievi Dachi'], svyat: [10, 46, 'Святошин', 'Sviatoshyn'], vokzal: [30, 64, 'Старовокзальна', 'Starovokzalna'], borsch: [8, 66, 'Борщагівка', 'Borshchahivka'],
    lismas: [101, 27, 'Лісовий масив', 'Lisovyi masyv'], lisova: [99, 41, 'Лісова', 'Lisova'], chern: [90, 46, 'Чернігівська', 'Chernihivska'],
    rusan: [75, 47, 'Русанівка', 'Rusanivka'], berez: [76, 77, 'Березняки', 'Bereznyaky'], vyrl: [97, 108, 'Вирлиця', 'Vyrlytsia'], borys: [106, 114, 'Бориспільська', 'Boryspilska'],
  };
  const LEFT = new Set(['troie', 'livob', 'darn', 'pozn', 'khark', 'osok', 'lismas', 'lisova', 'chern', 'rusan', 'berez', 'vyrl', 'borys']);
  const E = [
    ['obolon', 'pochaina', 'metro bus marsh'], ['obolon', 'petrivka', 'bus marsh tram'], ['pochaina', 'petrivka', 'bus tram'],
    ['pochaina', 'podil', 'metro tram bus'], ['petrivka', 'podil', 'tram bus'], ['petrivka', 'troie', 'bus marsh train', 'pivn'],
    ['podil', 'kontr', 'tram bus'], ['kontr', 'poshtova', 'metro tram bus'], ['poshtova', 'khresh', 'metro bus trolley'],
    ['podil', 'khresh', 'trolley bus'], ['khresh', 'arsenal', 'metro trolley'], ['dnipro', 'hydro', 'metro bus', 'metro'], ['arsenal', 'dnipro', 'metro bus'],
    ['hydro', 'livob', 'metro bus'], ['khresh', 'lybid', 'metro trolley bus'], ['lybid', 'holos', 'metro trolley'],
    ['lybid', 'druzhby', 'trolley bus'], ['druzhby', 'vydub', 'metro bus'], ['navod', 'livob', 'bus marsh trolley', 'paton'], ['druzhby', 'navod', 'bus trolley'],
    ['holos', 'vydub', 'bus marsh'], ['vydub', 'pozn', 'metro bus marsh', 'pivd'], ['vydub', 'darn', 'train marsh', 'darnb'],
    ['livob', 'darn', 'metro tram bus'], ['darn', 'pozn', 'bus marsh'], ['troie', 'livob', 'stram marsh bus'],
    ['troie', 'darn', 'bus marsh train'], ['pozn', 'osok', 'metro bus marsh'], ['khark', 'osok', 'bus marsh'],
    ['pozn', 'khark', 'metro bus'], ['darn', 'khark', 'bus tram'],
    ['troie', 'lismas', 'bus marsh'], ['lismas', 'lisova', 'bus tram'], ['lisova', 'chern', 'metro bus'], ['chern', 'darn', 'metro bus'],
    ['troie', 'chern', 'marsh tram'], ['livob', 'rusan', 'bus marsh'], ['rusan', 'darn', 'bus'], ['livob', 'berez', 'bus trolley'],
    ['berez', 'pozn', 'bus marsh'], ['darn', 'berez', 'marsh'], ['khark', 'vyrl', 'metro bus'], ['vyrl', 'borys', 'metro bus'],
    ['borys', 'osok', 'marsh bus'],
    // city ring train (Kyiv city express): Zenit/Petrivka – Troieshchyna – Darnytsia – Vydubychi – Karavaievi Dachi – Sviatoshyn – Zenit
    // riverside links so you can actually reach the bridge heads
    ['pochaina', 'taras', 'metro bus'], ['taras', 'kontr', 'metro tram'], ['taras', 'petrivka', 'bus marsh'], ['kontr', 'petrivka', 'tram bus'],
    ['kontr', 'khresh', 'bus'], ['poshtova', 'dnipro', 'bus marsh'], ['navod', 'arsenal', 'bus trolley'], ['dnipro', 'navod', 'bus marsh'],
    ['navod', 'vydub', 'bus marsh'], ['obolon', 'taras', 'marsh'],
    ['hydro', 'rusan', 'bus'], ['hydro', 'berez', 'bus'], ['holos', 'karav', 'bus'], ['lismas', 'chern', 'bus marsh'], ['lisova', 'darn', 'bus marsh'],
    ['rusan', 'berez', 'bus'], ['borys', 'khark', 'bus'],
    ['vydub', 'karav', 'train'], ['karav', 'svyat', 'train'], ['svyat', 'petrivka', 'train'],
    // right-bank speed tram: Starovokzalna – Borshchahivka
    ['vokzal', 'borsch', 'stram'],
    // links for the new west-side stops
    ['vokzal', 'khresh', 'metro bus'], ['vokzal', 'lybid', 'bus trolley'], ['vokzal', 'karav', 'tram bus'],
    ['karav', 'lybid', 'bus'], ['svyat', 'khresh', 'metro bus'], ['svyat', 'borsch', 'bus marsh'], ['borsch', 'karav', 'marsh'], ['svyat', 'obolon', 'bus marsh'], ['vyrl', 'osok', 'marsh'],
  ].map(([a, b, m, br], i) => ({ id: i, a, b, modes: m.split(' '), bridge: br || null }));
  const BR = { pivn: ['Північний міст', 'Pivnichnyi bridge'], metro: ['міст Метро', 'Metro bridge'], paton: ['міст Патона', 'Paton bridge'], pivd: ['Південний міст', 'Pivdennyi bridge'], darnb: ['Дарницький міст', 'Darnytskyi bridge'] };
  // what each bridge normally lets across
  const BRIDGE_BASE = { pivn: ['bus', 'marsh', 'taxi', 'scooter', 'train'], metro: ['metro', 'walk', 'bus'], paton: ['bus', 'marsh', 'trolley', 'taxi', 'scooter'], pivd: ['taxi', 'marsh', 'bus', 'metro'], darnb: ['train', 'marsh', 'taxi'] };
  const BR_ORDER = ['pivn', 'metro', 'paton', 'pivd', 'darnb'];
  const MODE = {
    metro: { e: '🚇', ua: 'метро', en: 'metro', spd: 0.55, cost: 8 }, bus: { e: '🚌', ua: 'автобус', en: 'bus', spd: 1.3, cost: 8 },
    marsh: { e: '🚐', ua: 'маршрутка', en: 'marshrutka', spd: 1.0, cost: 15 }, tram: { e: '🚋', ua: 'трамвай', en: 'tram', spd: 1.2, cost: 8 },
    trolley: { e: '🚎', ua: 'тролейбус', en: 'trolleybus', spd: 1.3, cost: 8 }, stram: { e: '🚊', ua: 'швидкісний трамвай', en: 'speed tram', spd: 0.75, cost: 8 }, train: { e: '🚆', ua: 'електричка', en: 'city train', spd: 0.6, cost: 10 },
    scooter: { e: '🛴', ua: 'самокат', en: 'e-scooter', spd: 0.9, cost: 35 }, walk: { e: "🚶", ua: "пішки", en: "walk", spd: 1.95, cost: 0 },
    wait: { e: '⏳', ua: 'чекати', en: 'wait', spd: 0, cost: 0 },
    taxi: { e: '🚕', ua: 'таксі', en: 'taxi', spd: 0.7, cost: 0 },
  };
  const TAXI_K = 11;
  const START = 17 * 60, CURFEW = 24 * 60, MONEY0 = 500, GOAL = 'osok', HOME = 'obolon';
  const dist = (a, b) => Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]);
  const other = (e, n) => (e.a === n ? e.b : e.a);
  const edgesOf = (n) => E.filter((e) => e.a === n || e.b === n);

  // ---------- core (pure, rng injectable) ----------
  function newGame(rng) {
    const gg = { rng: rng || Math.random, alert: 0, phone: 0, nextMetro: 0, bridges: {}, at: HOME, t: START, money: MONEY0, last: -1, trail: [HOME], log: [], over: false, won: false, opts: [], turns: 0 };
    for (const k of BR_ORDER) gg.bridges[k] = { closed: false, allow: BRIDGE_BASE[k].slice() };
    tickBridges(gg, true);
    return gg;
  }
  // the city keeps flipping air alerts and bridge rules every turn
  function tickBridges(g, first) {
    const ev = [];
    if (g.alert > 0) { g.alert--; if (!g.alert) ev.push(['Відбій тривоги.', 'All clear.']); }
    else if (!first && g.rng() < 0.22) { g.alert = 1 + ((g.rng() * 3) | 0); ev.push(['🚨 Повітряна тривога! Мости перекривають.', '🚨 Air alert! Bridges are being closed.']); }
    for (const k of BR_ORDER) {
      const b = g.bridges[k], was = b.closed;
      if (b.closed) { if (g.rng() < (g.alert ? 0.2 : 0.45)) b.closed = false; }
      else if (g.rng() < (g.alert ? 0.5 : 0.25)) b.closed = true;
      if (k === 'metro' && g.alert) b.closed = true;
      b.allow = BRIDGE_BASE[k].filter(() => true);
      if (g.rng() < 0.35 && b.allow.length > 1) b.allow.splice((g.rng() * b.allow.length) | 0, 1);
      if (!first && was !== b.closed) ev.push(b.closed ? [`⛔ ${BR[k][0]} закрито.`, `⛔ ${BR[k][1]} closed.`] : [`✅ ${BR[k][0]} знову відкрито.`, `✅ ${BR[k][1]} reopened.`]);
    }
    return ev;
  }
  // once on the left bank the city never sends you back across the river
  const okEdge = (g, e) => e.id !== g.last && !(LEFT.has(g.at) && !LEFT.has(other(e, g.at)));
  const canCross = (g, e, m) => !e.bridge || (!g.bridges[e.bridge].closed && g.bridges[e.bridge].allow.includes(m));
  const R = (g, a, b) => a + g.rng() * (b - a);
  const RI = (g, a, b) => Math.round(R(g, a, b));
  // how promising a stop looks for a given mode: on the left bank — distance to goal;
  // on the right bank — distance to the nearest bridge head that is open for that mode
  function promise(g, k, mode) {
    if (LEFT.has(k)) return dist(k, GOAL);
    let best = 999;
    for (const e of E) {
      if (!e.bridge || !canCross(g, e, mode)) continue;
      const head = LEFT.has(e.a) ? e.b : e.a;
      best = Math.min(best, dist(k, head));
    }
    return 150 + (best === 999 ? dist(k, GOAL) : best);
  }
  // walk: nearest stop that looks useful; taxi: toward an open bridge / goal. Both try to differ from other offers.
  function targetFor(g, mode, avoid) {
    const c = edgesOf(g.at).filter((e) => okEdge(g, e) && canCross(g, e, mode));
    if (!c.length) return null;
    const here = promise(g, g.at, mode);
    const score = (e) => { const k = other(e, g.at); let s = promise(g, k, mode); if (mode === 'walk') s += dist(g.at, k) * 0.8; if (avoid.includes(k)) s += 60; if (promise(g, k, mode) > here + 5) s += 30; return s; };
    return c.sort((x, y) => score(x) - score(y))[0];
  }
  const walkTarget = (g) => targetFor(g, 'walk', []);
  // price = distance × rate × surge, clamped to 300–750 UAH (long bridge hops used to cost 2000+)
  function taxiPrice(g, e) { const s = 1.3 + g.rng() * 1.4; e._surge = s; return Math.max(300, Math.min(750, Math.round(dist(g.at, other(e, g.at)) * TAXI_K * s))); }
  function offer(g) {
    // the city offers exactly two transport options, preferring ones that lead away or are slow
    const here = dist(g.at, GOAL), cands = [];
    for (const e of edgesOf(g.at)) {
      if (!okEdge(g, e)) continue;
      const to = other(e, g.at), gain = here - dist(to, GOAL);
      for (const m of e.modes.concat(g.rng() < 0.25 && !g.phone ? ['scooter'] : [])) {
        if (!canCross(g, e, m)) continue;
        if (m === 'train' && g.rng() < 0.4) continue; // ring train only runs now and then
        if (m === 'metro' && g.turns < g.nextMetro) continue; // metro shows up every 3-4 turns — maybe you'll get lucky
        cands.push({ e, m, to, w: Math.exp(-gain / 40) * (MODE[m].spd > 1 ? 1.4 : 1) });
      }
    }
    const pick = [];
    // at a bridge head with the bridge open for something, the city offers a crossing more often than not
    const cross = cands.filter((c) => c.e.bridge);
    if (cross.length && g.rng() < 0.6) { const c = cross[(g.rng() * cross.length) | 0]; pick.push(c); cands.splice(cands.indexOf(c), 1); }
    while (pick.length < 2 && cands.length) {
      let s = cands.reduce((a, c) => a + c.w, 0), x = g.rng() * s, i = 0;
      for (; i < cands.length - 1; i++) { x -= cands[i].w; if (x <= 0) break; }
      const c = cands.splice(i, 1)[0];
      if (pick.some((p) => p.e.id === c.e.id && p.m === c.m)) continue;
      // prefer a different destination for the second offer, if one exists at all
      if (pick.length === 1 && c.to === pick[0].to && cands.some((x) => x.to !== pick[0].to)) continue;
      pick.push(c);
    }
    if (pick.some((x) => x.m === 'metro')) g.nextMetro = g.turns + 3 + ((g.rng() * 2) | 0);
    const used = pick.map((p) => p.to);
    const wt = targetFor(g, 'walk', used);
    const tt = targetFor(g, 'taxi', wt ? used.concat(other(wt, g.at)) : used);
    const opts = pick.map((p) => ({ kind: p.m, e: p.e, to: p.to }));
    if (wt) {
      opts.push({ kind: 'walk', e: wt, to: other(wt, g.at) });
    }
    if (tt && !g.phone) opts.push({ kind: 'taxi', e: tt, to: other(tt, g.at), price: taxiPrice(g, tt) });
    if (opts.length < 2) opts.push({ kind: 'wait', e: null, to: g.at });
    g.opts = opts;
    return opts;
  }
  // msg: [ua, en]
  // a neighbour that takes you away from the goal (never back across from the left bank)
  function awayEdge(g, exclId, mode) {
    const c = edgesOf(g.at).filter((e) => okEdge(g, e) && e.id !== exclId && canCross(g, e, mode));
    const prev = g.trail[g.trail.length - 2];
    return c.find((e) => other(e, g.at) === prev && dist(prev, GOAL) > dist(g.at, GOAL)) ||
      c.sort((x, y) => dist(other(y, g.at), GOAL) - dist(other(x, g.at), GOAL))[0];
  }
  const walkMin = (d, k) => Math.round(d * k * MODE.walk.spd);
  function choose(g, idx) {
    const o = g.opts[idx]; if (!o || g.over) return null;
    const ev = [], m = MODE[o.kind];
    let to = o.to, edge = o.e, wait = 0, move = true, cost = o.kind === 'taxi' ? o.price : m.cost;
    const d = dist(g.at, o.to);
    let ride = d * m.spd;
    if (cost > g.money) { ev.push(['Не вистачає грошей. Стоїш і думаєш 5 хв.', 'Not enough money. You stand there thinking for 5 min.']); g.t += 5; return finish(g, ev); }
    const r = g.rng();
    if (o.kind === 'wait') { g.t += 20; ev.push(['Чекаєш 20 хв, поки щось відкриють.', 'You wait 20 min for something to open.']); return finish(g, ev); }
    switch (o.kind) {
      case 'metro':
        if (r < (g.alert ? 0.6 : 0.1)) { const w = RI(g, 10, 35); wait += w; ev.push([`Повітряна тривога — метро стоїть ${w} хв.`, `Air alert — metro halted for ${w} min.`]); }
        else if (r < 0.32) { const w = RI(g, 15, 35); wait += w; ev.push([`Застряг у тунелі на ${w} хв. Світла нема.`, `Stuck in the tunnel for ${w} min. Lights out.`]); }
        else if (r < 0.52) { move = false; wait += 12; cost = 0; ev.push(['Станцію закрито. Виходиш нагору.', 'Station closed. Back up to the street.']); }
        else if (r < 0.6) { move = false; wait += 15; cost = 0; ev.push(['Вхід у метро закрили через натовп. Постояв 15 хв і пішов.', 'Metro entrance shut — too many people. Stood 15 min, gave up.']); }
        else if (r < 0.7) {
          const a = awayEdge(g, o.e.id, 'metro');
          if (a) { edge = a; to = other(a, g.at); ride = dist(g.at, to) * m.spd; wait += 8; ev.push([`На пересадці сів не в той бік. Задумався і доїхав до: ${N[to][2]}. Ну, буває.`, `Took the wrong direction at the transfer. Zoned out and rode to ${N[to][3]}. Happens.`]); }
          else { wait += 6; ev.push(['Мало не сів не в той бік. Вчасно вискочив.', 'Almost took the wrong direction. Jumped out just in time.']); }
        }
        else { const w = RI(g, 3, 9); wait += w; ev.push([`Тиснява, пропустив два потяги (+${w} хв).`, `Packed, missed two trains (+${w} min).`]); }
        break;
      case 'bus':
        g.busRides = (g.busRides || 0) + 1;
        {
          // wrong-way bus: ~17% per ride, never twice in a row (after one, the next bus is guaranteed right)
          const away = g.busWasWrong ? null : edgesOf(g.at).filter((e) => okEdge(g, e) && e.id !== o.e.id && canCross(g, e, 'bus')).sort((x, y) => dist(other(y, g.at), GOAL) - dist(other(x, g.at), GOAL))[0];
          const wrong = !!away && g.rng() < 0.17;
          if (wrong && g.busWasWrong) g.busBack2 = (g.busBack2 || 0) + 1;
          g.busWasWrong = wrong;
          if (wrong) {
            wait += RI(g, 10, 18); g.busWrong = (g.busWrong || 0) + 1; edge = away; to = other(away, g.at); ride = dist(g.at, to) * m.spd;
            ev.push([`Автобус прийшов за 15 хв… але їде не туди. Вийшов: ${N[to][2]}.`, `Bus came in 15 min… going the wrong way. Off at ${N[to][3]}.`]);
          }
          else if (r < 0.14) { wait += RI(g, 10, 18); ev.push(['Автобус прийшов за 15 хв, повний.', 'Bus came in 15 min, packed.']); }
          else if (r < 0.5) { const w = RI(g, 10, 35); wait += w; ev.push([`Автобус ходить раз на годину. Чекав ${w} хв.`, `Bus runs once an hour. Waited ${w} min.`]); }
          else if (r < 0.6) { wait += 25; ev.push(['Вулицю перекрили під кортеж. Автобус їде в об\'їзд через пів міста (+25 хв).', 'Street closed for a motorcade. The bus detours through half the city (+25 min).']); }
          else { const w = RI(g, 5, 15); wait += w; ev.push([`Пробка, +${w} хв.`, `Traffic jam, +${w} min.`]); }
        }
        break;
      case 'marsh': {
        const q = Math.round(Math.pow(g.rng(), 2.6) * 120); wait += q; ev.push([`Черга на маршрутку: ${q} хв.`, `Marshrutka queue: ${q} min.`]);
        if (r < 0.2) { wait += 15; ev.push(['«Місць нема!» — чекаєш наступну.', '"No seats!" — waiting for the next one.']); }
        else if (r < 0.34) { wait += 25; ev.push(['Злива. Маршрутки набиті як банка шпротів, пропустив дві (+25 хв).', 'Downpour. Marshrutkas packed like sprat tins, let two go by (+25 min).']); }
        break;
      }
      case 'tram': case 'trolley': case 'stram':
        if (r < 0.3) { move = false; cost = 0; const w = RI(g, 10, 25); wait += w; ev.push([`Знеструмлення — ${m.ua} стоїть. Втратив ${w} хв.`, `Power cut — the ${m.en} is dead. Lost ${w} min.`]); }
        else if (r < 0.42) { wait += 12; ev.push(['«Київ Цифровий» завис — квиток не купується. Перезапуск, ще перезапуск… +12 хв.', '"Kyiv Digital" app froze — can\'t buy a ticket. Restart, restart again… +12 min.']); }
        else { const w = RI(g, 5, 20); wait += w; ev.push([`Чекав ${w} хв на зупинці.`, `Waited ${w} min at the stop.`]); }
        break;
      case 'train': { const w = RI(g, 25, 80); wait += w; ev.push([`Електричка рідко ходить: чекав ${w} хв, але їде швидко.`, `City train is rare: waited ${w} min, but it's fast.`]); break; }
      case 'scooter':
        if (r < 0.35) { const w = 5 + walkMin(d, 0.8); move = true; ride = 0; wait += w; ev.push([`Самокат сів через 5 хвилин. Далі пішки до розвилки (${w} хв), гроші не повернули.`, `Scooter died after 5 minutes. Walked the rest to the next fork (${w} min); no refund.`]); }
        else ev.push(['Самокат їде! Холодно, але швидко.', 'Scooter works! Cold but quick.']);
        break;
      case 'walk':
        if (g.alert && g.rng() < 0.4) {
          // GPS jamming during an alert: navigator thinks you're in Peru, you wander off to a random wrong stop
          const pool = Object.keys(N).filter((k) => k !== g.at && k !== o.to && k !== GOAL && LEFT.has(g.at) === LEFT.has(k) && dist(k, g.at) < 40);
          const lost = pool[(g.rng() * pool.length) | 0];
          if (lost) {
            to = lost; edge = { id: -1, bridge: null }; ride = 0; wait += RI(g, 25, 45);
            ev.push([`📡 РЕБ! Навігатор каже, що ти в Перу 🇵🇪. Йдучи за ним, заблукав і вийшов на: ${N[lost][2]}. Лам не бачив.`, `📡 GPS jamming! The navigator says you're in Peru 🇵🇪. Following it, you got lost and came out at ${N[lost][3]}. No llamas seen.`]);
            break;
          }
        }
        if (r < 0.35) { ride *= 1.25; ev.push(['Почався дощ. Йдеш повільніше.', 'It started raining. Walking slower.']); }
        else if (r < 0.5) { wait += 20; ev.push(['Зрізав через будмайданчик — а там глухий паркан. Назад (+20 хв).', 'Took a shortcut through a construction site — dead-end fence. Back you go (+20 min).']); }
        else ev.push(['Йдеш пішки. Довго.', 'Walking. It takes forever.']);
        break;
      case 'taxi':
        if (r < 0.25) { move = false; cost = 0; wait += 12; ev.push(['Таксі скасувало замовлення.', 'The taxi cancelled the ride.']); }
        else if (o.to === GOAL && g.at !== 'pozn' && r < 0.45) { to = 'pozn'; edge = { id: -1, bridge: null }; ride = dist(g.at, 'pozn') * m.spd; ev.push([`Таксист: «Осокорки? Це де взагалі?» Висадив на Позняках за ${o.price} грн.`, `Driver: "Osokorky? Where's that even?" Dropped you at Pozniaky for ${o.price} UAH.`]); }
        else ev.push([`Таксі з націнкою ×${(o.e._surge || 1).toFixed(1)}: ${o.price} грн.`, `Taxi with markup ×${(o.e._surge || 1).toFixed(1)}: ${o.price} UAH.`]);
        break;
    }
    if (move && o.kind === 'marsh' && g.rng() < 0.35) {
      // driver didn't hear "stop at the stop!" — you end up one stop past (same bank rule applies)
      const past = edgesOf(to).map((e) => other(e, to)).filter((k) => k !== g.at && LEFT.has(k) === LEFT.has(to));
      const k = past[(g.rng() * past.length) | 0];
      if (k) { ride += dist(to, k) * m.spd; ev.push([`«Зупиніть на зупинці!» — водій не почув. Проїхав ${N[to][2]}, вийшов аж на: ${N[k][2]}.`, `"Stop at the stop!" — the driver didn't hear. Missed ${N[to][3]}, got off at ${N[k][3]}.`]); to = k; edge = { id: -1, bridge: null }; }
    }
    if (move && ['bus', 'trolley', 'marsh'].includes(o.kind) && g.rng() < 0.07) { const w = walkMin(d, 0.6); ride *= 0.4; wait += w; ev.push([`ДТП на маршруті! Всіх висадили. Далі пішки до розвилки (${w} хв).`, `Road accident on the route! Everyone off. Walking on to the next fork (${w} min).`]); }
    if (g.alert && move && ['bus', 'trolley', 'marsh', 'tram', 'taxi'].includes(o.kind) && g.rng() < 0.25) {
      if (g.rng() < 0.5) ev.push(['Тривога. Водій за законом сам вирішує — вирішив їхати далі. Пощастило.', 'Air alert. By law the driver decides — he keeps going. Lucky.']);
      else { const w = 15 + walkMin(d, 0.5); ride *= 0.5; wait += w; ev.push([`Тривога. Водій висадив усіх біля укриття. 15 хв перечекав, далі біжиш сам на свій страх і ризик (${w} хв).`, `Air alert. The driver dropped everyone at a shelter. Waited 15 min, then ran on at your own risk (${w} min).`]); }
    }
    if (g.rng() < 0.05) { wait += 20; ev.push(['Зустрів знайомого. «Та я на хвилинку!» — 20 хв пролетіли.', 'Ran into an old friend. "Just a minute!" — 20 minutes gone.']); }
    if (g.rng() < 0.04) { const f = Math.min(50, Math.max(0, g.money - cost)); g.money -= f; wait += 30; ev.push([`📵 Телефон сів. 30 хв у кав'ярні на зарядці, капучино ${f} грн.`, `📵 Phone died. 30 min charging in a coffee shop, cappuccino ${f} UAH.`]); }
    if (move && edge && edge.bridge && o.kind !== 'metro' && o.kind !== 'walk' && o.kind !== 'train') {
      if (g.rng() < 0.15) { const w = RI(g, 20, 45); wait += w; ev.push([`${BR[edge.bridge][0]} стоїть у заторі: +${w} хв.`, `${BR[edge.bridge][1]} is jammed: +${w} min.`]); }
    }
    if (g.alert && g.rng() < 0.3 && o.kind !== 'metro') { const w = RI(g, 15, 40); wait += w; ev.push([`Повітряна тривога, все зупинилось на ${w} хв.`, `Air alert, everything stopped for ${w} min.`]); }
    g.t += Math.round(wait + (move ? ride : 0));
    g.money -= cost;
    if (move) { g.trail.push(to); g.at = to; g.last = edge.id; }
    return finish(g, ev);
  }
  function finish(g, ev) {
    g.turns++;
    if (g.phone > 0) g.phone--;
    if (!g.over) ev.push(...tickBridges(g));
    for (const x of ev) g.log.unshift({ t: g.t, m: x });
    if (g.at === GOAL && g.t <= CURFEW) { g.over = true; g.won = true; }
    else if (g.t >= CURFEW) { g.over = true; g.won = false; g.t = Math.min(g.t, CURFEW + 120); }
    if (!g.over) offer(g);
    return ev;
  }

  // ---------- bots (for tests/balance) ----------
  function botPick(g, smart) {
    const o = g.opts;
    if (!smart) { const ok = o.map((x, i) => i).filter((i) => o[i].kind !== 'taxi' || o[i].price <= g.money); return ok[(g.rng() * ok.length) | 0]; }
    const here = dist(g.at, GOAL);
    let best = 0, bs = -1e9;
    o.forEach((x, i) => {
      if (x.kind === 'taxi' && x.price > g.money) return;
      const gain = here - dist(x.to, GOAL) + (x.kind === 'wait' ? 0.01 : 0), exp = { wait: 20, metro: 25, bus: 35, marsh: 50, tram: 20, stram: 15, trolley: 20, train: 50, scooter: 15, walk: 0, taxi: 5 }[x.kind] + dist(g.at, x.to) * MODE[x.kind].spd;
      let s = gain / exp; if (x.kind === 'taxi') s *= (CURFEW - g.t < 120 ? 1.5 : 0.4);
      if (s > bs) { bs = s; best = i; }
    });
    return best;
  }
  function simulate(n, smart) {
    let win = 0, tsum = 0, back = 0, br = 0, bw = 0, bb = 0;
    for (let i = 0; i < n; i++) {
      const g = newGame(); offer(g); let k = 0;
      while (!g.over && k++ < 300) { const was = g.at; choose(g, botPick(g, smart)); if (LEFT.has(was) && !LEFT.has(g.at)) back++; }
      br += g.busRides || 0; bw += g.busWrong || 0; bb += g.busBack2 || 0;
      if (g.won) { win++; tsum += g.t - START; }
    }
    return { n, arrived: win, rate: win / n, avgMin: win ? Math.round(tsum / win) : null, crossedBack: back, busRides: br, busWrongPct: br ? Math.round(1000 * bw / br) / 10 : null, wrongTwiceInRow: bb };
  }

  // ---------- UI ----------
  const T = {
    ua: { title: 'Дорога на Осокорки', pause: 'Пауза', resume: 'Далі', menu: '☰ Меню', goal: 'Оболонь → Осокорки до 00:00', at: 'Ти тут:', money: 'грн',
      startT: 'Дорога на Осокорки', startB: 'Ти на Оболоні, 17:00, у кишені 500 грн. Треба на Осокорки до комендантської. Місто буде проти.', go: 'Поїхали', again: 'Ще раз',
      win: 'Доїхав! 🎉', winB: (m, mo) => `Дорога зайняла ${Math.floor(m / 60)} год ${m % 60} хв. Лишилось ${mo} грн.`, lose: 'Комендантська 🌙', loseB: (p) => `Північ застала тебе тут: ${p}. Ночуєш у друзів.`,
      full: '📜 Читати всю подорож', min: 'хв', walkL: 'дуже довго', taxiL: (p) => `${p} грн, з націнкою`, to: '→', noMoney: 'не вистачає', },
    en: { title: 'Road to Osokorky', pause: 'Pause', resume: 'Resume', menu: '☰ Menu', goal: 'Obolon → Osokorky by 00:00', at: 'You are at:', money: 'UAH',
      startT: 'Road to Osokorky', startB: "You're in Obolon, 17:00, 500 UAH in your pocket. Get to Osokorky before curfew. The city will fight you.", go: "Let's go", again: 'Play again',
      win: 'You made it! 🎉', winB: (m, mo) => `The trip took ${Math.floor(m / 60)} h ${m % 60} min. ${mo} UAH left.`, lose: 'Curfew 🌙', loseB: (p) => `Midnight caught you at ${p}. Sleeping at a friend's.`,
      full: '📜 Read the whole trip', min: 'min', walkL: 'very long', taxiL: (p) => `${p} UAH, with markup`, to: '→', noMoney: "can't afford", },
  };
  if (typeof document === 'undefined') return;
  let lang = localStorage.getItem('commute-lang') || 'ua';
  const $ = (id) => document.getElementById(id);
  const cv = $('map'), ctx = cv.getContext('2d');
  const MW = 120, MH = 124, SCALE = 3;
  cv.width = MW * SCALE; cv.height = MH * SCALE;
  let g = newGame(), paused = false, anim = null, started = false;
  const RIVER = [[72, 0], [68, 18], [62, 38], [60, 52], [61, 68], [66, 88], [70, 104], [73, 124]];
  const MODE_COL = {
    metro: '#38bdf8', bus: '#a78bfa', marsh: '#fb923c', tram: '#f472b6', trolley: '#c084fc',
    stram: '#e879f9', train: '#94a3b8', scooter: '#4ade80', walk: '#e2e8f0', taxi: '#facc15', wait: '#64748b',
  };
  function strokePoly(pts, w, col, alpha) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.restore();
  }
  function strokeEdge(a, b, w, col, alpha) {
    strokePoly([[N[a][0], N[a][1]], [N[b][0], N[b][1]]], w, col, alpha);
  }
  function nodeXY(k) { return [N[k][0], N[k][1]]; }
  const nm = (k) => N[k][lang === 'ua' ? 2 : 3];
  function shortName(k) {
    const full = nm(k);
    return full.length > 11 ? full.slice(0, 10) + '…' : full;
  }
  function labelAt(x, y, text, opts) {
    const o = opts || {};
    ctx.save();
    ctx.font = `${o.bold ? '700' : '600'} ${o.size || 3.2}px ui-sans-serif,system-ui,sans-serif`;
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = 'middle';
    const pad = 1.2;
    const tw = ctx.measureText(text).width;
    const ax = o.align === 'right' ? x - tw - pad * 2 : o.align === 'center' ? x - tw / 2 - pad : x;
    const ay = y - (o.size || 3.2) / 2 - pad * 0.4;
    ctx.fillStyle = o.bg || 'rgba(15,23,42,.82)';
    ctx.fillRect(ax, ay, tw + pad * 2, (o.size || 3.2) + pad * 1.1);
    ctx.fillStyle = o.col || '#f8fafc';
    ctx.fillText(text, o.align === 'right' ? x - pad : o.align === 'center' ? x : x + pad, y);
    ctx.restore();
  }
  function draw(now) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, MW, MH);
    ctx.fillStyle = '#151b2e';
    ctx.fillRect(0, 0, MW, MH);

    // Dnipro band
    ctx.save();
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(RIVER[0][0], RIVER[0][1]);
    for (let i = 1; i < RIVER.length; i++) ctx.lineTo(RIVER[i][0], RIVER[i][1]);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2563a8';
    ctx.stroke();
    ctx.restore();

    const active = [];
    if (started && !g.over) {
      for (const o of g.opts) {
        if (o.kind === 'wait' || !o.to) continue;
        active.push(o);
      }
    }
    const activeTo = new Set(active.map((o) => o.to));
    const activeEdge = new Set(active.map((o) => (o.e && o.e.id != null ? o.e.id : -1)).filter((id) => id >= 0));

    // base network
    for (const e of E) {
      const closed = e.bridge && g.bridges[e.bridge].closed;
      const isActive = activeEdge.has(e.id);
      if (isActive) continue; // drawn later on top
      strokeEdge(e.a, e.b, e.bridge ? 1.35 : 0.9, closed ? '#7f1d1d' : e.bridge ? '#92703a' : '#3a4560', closed ? 0.85 : 0.55);
    }

    // trail taken
    for (let i = 0; i < g.trail.length - 1; i++) {
      strokeEdge(g.trail[i], g.trail[i + 1], 1.5, '#ca8a04', 0.55);
    }

    // active directions for this turn (glow + solid)
    const pulse = 0.55 + 0.45 * Math.sin(now / 280);
    for (const o of active) {
      const col = MODE_COL[o.kind] || '#fde047';
      const from = g.at, to = o.to;
      // if offer uses a graph edge, prefer that; else straight to destination
      if (o.e && o.e.id >= 0 && (o.e.a === from || o.e.b === from)) {
        strokeEdge(o.e.a, o.e.b, 3.2, col, 0.22 * pulse);
        strokeEdge(o.e.a, o.e.b, 1.7, col, 0.95);
      } else {
        strokeEdge(from, to, 3.2, col, 0.22 * pulse);
        strokeEdge(from, to, 1.7, col, 0.95);
      }
      // arrow tip near destination
      const A = nodeXY(from), B = nodeXY(to);
      const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const tipX = B[0] - ux * 3.2, tipY = B[1] - uy * 3.2;
      ctx.save();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(B[0] - ux * 1.1, B[1] - uy * 1.1);
      ctx.lineTo(tipX - uy * 1.6, tipY + ux * 1.6);
      ctx.lineTo(tipX + uy * 1.6, tipY - ux * 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // nodes
    for (const k in N) {
      const [x, y] = N[k];
      const isGoal = k === GOAL, isHome = k === HOME, isHere = k === g.at, isAct = activeTo.has(k);
      const r = isGoal || isHome || isHere || isAct ? 2.1 : 1.25;
      ctx.beginPath();
      ctx.fillStyle = isGoal ? '#4ade80' : isHome ? '#f472b6' : isAct ? '#f8fafc' : '#8b9bb8';
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (isAct) {
        ctx.beginPath();
        ctx.strokeStyle = '#fde047';
        ctx.globalAlpha = 0.35 + 0.45 * pulse;
        ctx.lineWidth = 1.1;
        ctx.arc(x, y, 3.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // player
    let px = N[g.at][0], py = N[g.at][1];
    if (anim) {
      const u = Math.min(1, (now - anim.t0) / 900), e = u * u * (3 - 2 * u);
      px = anim.x0 + (N[g.at][0] - anim.x0) * e;
      py = anim.y0 + (N[g.at][1] - anim.y0) * e;
      if (u >= 1) anim = null;
    }
    ctx.beginPath();
    ctx.fillStyle = `rgba(253,224,71,${0.2 + 0.25 * pulse})`;
    ctx.arc(px, py, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = '#fde047';
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = '#0b1020';
    ctx.arc(px, py, 1, 0, Math.PI * 2);
    ctx.fill();

    // labels: home/goal always; active destinations; current if different
    labelAt(N[HOME][0] + 3.2, N[HOME][1] - 2.2, shortName(HOME), { size: 3, col: '#fda4af', bg: 'rgba(15,23,42,.75)' });
    labelAt(N[GOAL][0] + 3.2, N[GOAL][1] + 0.4, shortName(GOAL), { size: 3, col: '#86efac', bg: 'rgba(15,23,42,.75)' });
    if (g.at !== HOME && g.at !== GOAL) {
      labelAt(px + 3.4, py - 3.2, lang === 'ua' ? 'ти тут' : 'you', { size: 2.8, col: '#fde047' });
    }
    // active destination labels with mode emoji
    const placed = new Set([HOME, GOAL]);
    for (const o of active) {
      if (placed.has(o.to)) continue;
      placed.add(o.to);
      const [x, y] = nodeXY(o.to);
      const tag = (MODE[o.kind] ? MODE[o.kind].e + ' ' : '') + shortName(o.to);
      const left = x > 70;
      labelAt(left ? x - 3.2 : x + 3.2, y + (o.to === g.at ? 4 : 0), tag, {
        size: 2.9,
        col: MODE_COL[o.kind] || '#f8fafc',
        align: left ? 'right' : 'left',
        bg: 'rgba(15,23,42,.88)',
        bold: true,
      });
    }

    // tiny legend
    ctx.save();
    ctx.font = '600 2.6px ui-sans-serif,system-ui,sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(lang === 'ua' ? 'жовте кільце = куди можна зараз' : 'ring = available now', 2.5, MH - 5);
    ctx.restore();

    requestAnimationFrame(draw);
  }
  const hhmm = (t) => String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  function render() {
    const L = T[lang];
    document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
    $('lang').textContent = lang.toUpperCase();
    document.title = L.title + ' · One Day in Kyiv';
    if (typeof setGameNavLang === 'function') setGameNavLang(lang);
    $('pauseBtn').textContent = paused ? '▶' : '⏸';
    $('clock').textContent = '🕔 ' + hhmm(Math.min(g.t, CURFEW)); $('money').textContent = '💸 ' + g.money + ' ' + L.money;
    $('clock').className = CURFEW - g.t < 90 ? 'late' : '';
    $('where').textContent = L.at + ' ' + nm(g.at) + ' · ' + L.goal;
    $('bridges').innerHTML = (g.alert ? `<div class="al">${lang === 'ua' ? '🚨 ТРИВОГА' : '🚨 AIR ALERT'}</div>` : '') + BR_ORDER.map((k) => {
      const b = g.bridges[k];
      return `<div class="${b.closed ? 'cl' : ''}"><b>${BR[k][lang === 'ua' ? 0 : 1]}</b> ${b.closed ? '⛔' : b.allow.map((x) => MODE[x].e).join('')}</div>`;
    }).join('');
    const box = $('opts'); box.innerHTML = '';
    if (!g.over && started) g.opts.forEach((o, i) => {
      const m = MODE[o.kind], b = document.createElement('button');
      const sub = o.kind === 'wait' ? '20 ' + L.min : o.kind === 'walk' ? L.walkL : o.kind === 'taxi' ? (o.price > g.money ? L.noMoney + ' · ' : '') + L.taxiL(o.price) : m.cost + ' ' + L.money;
      b.innerHTML = o.kind === 'wait' ? `<b>${m.e} ${m[lang]}</b>` : `<b>${m.e} ${m[lang]}</b> ${L.to} ${nm(o.to)}${o.e && o.e.bridge ? `<i class="br">🌉 ${lang === 'ua' ? 'через' : 'via'} ${BR[o.e.bridge][lang === 'ua' ? 0 : 1]}</i>` : ''}<small>${sub}</small>`;
      b.className = 'opt' + (o.kind === 'walk' || o.kind === 'taxi' ? ' alw' : '');
      if (o.kind === 'taxi' && o.price > g.money) b.classList.add('poor');
      b.disabled = paused || !!anim;
      b.onclick = () => act(i);
      box.appendChild(b);
    });
    const lg = $('log');
    lg.innerHTML = logHtml();
    if (logStick) lg.scrollTop = lg.scrollHeight;
  }
  // full trip, chronological (log is stored newest-first)
  // follow newest entries unless the player scrolled up to read
  let logStick = true;
  $('log').addEventListener('scroll', () => { const l = $('log'); logStick = l.scrollTop + l.clientHeight >= l.scrollHeight - 12; }, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(() => { if (logStick) $('log').scrollTop = $('log').scrollHeight; }).observe($('log'));
  function logHtml() {
    return g.log.slice().reverse().map((x) => `<div><span>${hhmm(Math.min(x.t, CURFEW))}</span> ${x.m[lang === 'ua' ? 0 : 1]}</div>`).join('');
  }
  function openFull() {
    $('fullTitle').textContent = T[lang].full; $('fullClose').textContent = '✕';
    const f = $('fullLog'); f.innerHTML = logHtml(); $('full').classList.remove('hidden'); f.scrollTop = 0;
  }
  function act(i) {
    if (paused || anim || g.over) return;
    const from = N[g.at]; choose(g, i);
    anim = { t0: performance.now(), x0: from[0], y0: from[1] };
    render(); setTimeout(render, 950);
    if (g.over) setTimeout(showEnd, 1100);
  }
  function overlay(t, b, btn) {
    $('fullBtn').classList.toggle('hidden', !(started && g.over));
    $('fullBtn').textContent = T[lang].full;
    $('oTitle').textContent = t;
    $('oBody').textContent = b;
    $('oBtn').textContent = btn;
    $('overlay').classList.remove('hidden');
    if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(started && g.over);
    if (typeof setGameNavToMenuVisible === 'function') setGameNavToMenuVisible(started && g.over);
  }
  let commuteHoldAck = false;
  function revealEnd() {
    commuteHoldAck = true;
    const L = T[lang];
    g.won ? overlay(L.win, L.winB(g.t - START, g.money), L.again) : overlay(L.lose, L.loseB(nm(g.at)), L.again);
  }
  function showEnd() {
    if (!g.statsLogged && window.KyivStats) {
      g.statsLogged = true;
      const deltas = { runs: 1 };
      if (g.won) {
        deltas.arrivals = 1;
        deltas.minutes = Math.max(0, (g.t - START) | 0);
      }
      KyivStats.add('commute', deltas);
    }
    commuteHoldAck = false;
    $('overlay').classList.add('hidden');
    if (typeof setZsuDonateVisible === 'function') setZsuDonateVisible(false);
    if (window.KyivResultHold) KyivResultHold.show({ lang, onNext: revealEnd });
    else revealEnd();
  }
  $('fullBtn').onclick = openFull; $('fullClose').onclick = () => $('full').classList.add('hidden');
  $('oBtn').onclick = () => { commuteHoldAck = false; if (window.KyivResultHold) KyivResultHold.hide(); $('overlay').classList.add('hidden'); g = newGame(); offer(g); started = true; logStick = true; paused = false; render(); };
  $('lang').onclick = () => { lang = lang === 'ua' ? 'en' : 'ua'; localStorage.setItem('commute-lang', lang); if (window.KyivResultHold) KyivResultHold.setLang(lang); render(); if (!$('overlay').classList.contains('hidden')) { if (!started) overlay(T[lang].startT, T[lang].startB, T[lang].go); else if (g.over) revealEnd(); } };
  $('pauseBtn').onclick = () => { if (!started || g.over) return; paused = !paused; $('pause').classList.toggle('hidden', !paused); $('pauseTxt').textContent = T[lang].pause; render(); };
  $('pause').onclick = () => $('pauseBtn').onclick();
  function checkGraph(rolls) {
    const out = {};
    for (const k in N) {
      if (k === GOAL) continue;
      const nb = new Set(edgesOf(k).map((e) => other(e, k)));
      let conv = 0, dsum = 0;
      for (let i = 0; i < rolls; i++) {
        const g = newGame(); g.at = k; g.turns = (Math.random() * 10) | 0; g.nextMetro = (Math.random() * 8) | 0;
        const es = edgesOf(k).filter((e) => !LEFT.has(k) || LEFT.has(other(e, k)));
        g.last = Math.random() < 0.7 && es.length ? es[(Math.random() * es.length) | 0].id : -1;
        for (let j = 0; j < 3; j++) tickBridges(g);
        const d = new Set(offer(g).filter((o) => o.kind !== 'wait').map((o) => o.to));
        dsum += d.size; if (d.size <= 1) conv++;
      }
      out[k] = { neighbours: nb.size, avgDistinct: +(dsum / rolls).toFixed(2), convergePct: Math.round((conv / rolls) * 100) };
    }
    return out;
  }
  function checkBridges(rolls) {
    const out = {};
    for (const e of E) {
      if (!e.bridge) continue;
      const head = LEFT.has(e.a) ? e.b : e.a;
      let cross = 0, taxiOver = 0, maxPrice = 0;
      for (let i = 0; i < rolls; i++) {
        const g = newGame(); g.at = head; g.last = -1; g.turns = (Math.random() * 10) | 0; g.nextMetro = (Math.random() * 8) | 0;
        g.bridges[e.bridge] = { closed: false, allow: BRIDGE_BASE[e.bridge].slice() };
        const o = offer(g);
        if (o.some((x) => x.kind !== 'walk' && x.kind !== 'taxi' && x.e && x.e.bridge === e.bridge)) cross++;
        const tx = o.find((x) => x.kind === 'taxi'); if (tx) { if (tx.e.bridge) taxiOver++; maxPrice = Math.max(maxPrice, tx.price); }
      }
      out[BR[e.bridge][1] + ' @' + head] = { cityOffersCrossingPct: Math.round(cross / rolls * 100), taxiCrossesPct: Math.round(taxiOver / rolls * 100), maxTaxi: maxPrice };
    }
    return out;
  }
  window.__commute = { simulate, checkGraph, checkBridges, getState: () => ({ at: g.at, t: g.t, money: g.money, over: g.over, won: g.won, opts: g.opts.map((o) => o.kind + '>' + o.to), started, anim: !!anim }), act, openFull, logCount: () => g.log.length, start: () => $('oBtn').click() };
  offer(g); render(); overlay(T[lang].startT, T[lang].startB, T[lang].go);
  requestAnimationFrame(draw);
})();
