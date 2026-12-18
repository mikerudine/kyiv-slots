/**
 * Real Kyiv Metro graph (M1 / M2 / M3) — stations, terminals, transfers, routes.
 */

/** @typedef {{ id: string, ua: string, en: string, line: 'm1'|'m2'|'m3' }} Station */

/** @type {Record<'m1'|'m2'|'m3', { ua: string, en: string, color: string }>} */
export const LINES = {
  m1: { ua: 'Святошинсько-Броварська', en: 'Sviatoshynsko-Brovarska', color: '#e53935' },
  m2: { ua: 'Оболонсько-Теремківська', en: 'Obolonsko-Teremkivska', color: '#1e88e5' },
  m3: { ua: 'Сирецько-Печерська', en: 'Syretsko-Pecherska', color: '#43a047' },
};

/** Ordered stations per line (terminal → terminal). */
const M1 = [
  ['akademmistechko', 'Академмістечко', 'Akademmistechko'],
  ['zhytomyrska', 'Житомирська', 'Zhytomyrska'],
  ['sviatoshyn', 'Святошин', 'Sviatoshyn'],
  ['nyvky', 'Нивки', 'Nyvky'],
  ['beresteiska', 'Берестейська', 'Beresteiska'],
  ['shuliavska', 'Шулявська', 'Shuliavska'],
  ['politekhnichnyi', 'Політехнічний інститут', 'Politekhnichnyi Instytut'],
  ['vokzalna', 'Вокзальна', 'Vokzalna'],
  ['universytet', 'Університет', 'Universytet'],
  ['teatralna', 'Театральна', 'Teatralna'],
  ['khreshchatyk', 'Хрещатик', 'Khreshchatyk'],
  ['arsenalka', 'Арсенальна', 'Arsenalna'],
  ['dnipro', 'Дніпро', 'Dnipro'],
  ['hidropark', 'Гідропарк', 'Hidropark'],
  ['livoberezhna', 'Лівобережна', 'Livoberezhna'],
  ['darnytsia', 'Дарниця', 'Darnytsia'],
  ['chernihivska', 'Чернігівська', 'Chernihivska'],
  ['lisova', 'Лісова', 'Lisova'],
];

const M2 = [
  ['heroiv_dnipra', 'Героїв Дніпра', 'Heroiv Dnipra'],
  ['minska', 'Мінська', 'Minska'],
  ['obolon', 'Оболонь', 'Obolon'],
  ['pochaina', 'Почайна', 'Pochaina'],
  ['tarasa_shevchenka', 'Тараса Шевченка', 'Tarasa Shevchenka'],
  ['kontraktova', 'Контрактова площа', 'Kontraktova Ploshcha'],
  ['poshtova', 'Поштова площа', 'Poshtova Ploshcha'],
  ['maidan', 'Майдан Незалежності', 'Maidan Nezalezhnosti'],
  ['ploshcha_uh', 'Площа Українських Героїв', 'Ploshcha Ukrainskykh Heroiv'],
  ['olimpiiska', 'Олімпійська', 'Olimpiiska'],
  ['palats_ukraina', 'Палац «Україна»', 'Palats Ukraina'],
  ['lybidska', 'Либідська', 'Lybidska'],
  ['demiivska', 'Деміївська', 'Demiivska'],
  ['holosiivska', 'Голосіївська', 'Holosiivska'],
  ['vasylkivska', 'Васильківська', 'Vasylkivska'],
  ['vystavkovyi', 'Виставковий центр', 'Vystavkovyi Tsentr'],
  ['ipodrom', 'Іподром', 'Ipodrom'],
  ['teremky', 'Теремки', 'Teremky'],
];

const M3 = [
  ['syrets', 'Сирець', 'Syrets'],
  ['dorogozhychi', 'Дорогожичі', 'Dorogozhychi'],
  ['lukianivska', 'Лук\'янівська', 'Lukianivska'],
  ['zoloti_vorota', 'Золоті ворота', 'Zoloti Vorota'],
  ['palats_sportu', 'Палац спорту', 'Palats Sportu'],
  ['klovska', 'Кловська', 'Klovska'],
  ['pecherska', 'Печерська', 'Pecherska'],
  ['zvirynetska', 'Звіринецька', 'Zvirynetska'],
  ['vydubychi', 'Видубичі', 'Vydubychi'],
  ['slavutych', 'Славутич', 'Slavutych'],
  ['osokorky', 'Осокорки', 'Osokorky'],
  ['pozniaky', 'Позняки', 'Pozniaky'],
  ['kharkivska', 'Харківська', 'Kharkivska'],
  ['vyrlytsia', 'Вирлиця', 'Vyrlytsia'],
  ['boryspilska', 'Бориспільська', 'Boryspilska'],
  ['chervonyi_khutir', 'Червоний хутір', 'Chervonyi Khutir'],
];

/** @type {Map<string, Station>} */
export const STATIONS = new Map();

/** @type {Map<string, string[]>} adjacency */
const EDGES = new Map();

function addLine(line, rows) {
  /** @type {string[]} */
  const ids = [];
  for (const [id, ua, en] of rows) {
    STATIONS.set(id, { id, ua, en, line });
    ids.push(id);
    if (!EDGES.has(id)) EDGES.set(id, []);
  }
  for (let i = 0; i < ids.length - 1; i++) {
    EDGES.get(ids[i]).push(ids[i + 1]);
    EDGES.get(ids[i + 1]).push(ids[i]);
  }
  return ids;
}

addLine('m1', M1);
addLine('m2', M2);
addLine('m3', M3);

/** Cross-platform transfers (walking links). */
export const TRANSFERS = [
  ['khreshchatyk', 'maidan'],
  ['teatralna', 'zoloti_vorota'],
  ['ploshcha_uh', 'palats_sportu'],
];

for (const [a, b] of TRANSFERS) {
  EDGES.get(a).push(b);
  EDGES.get(b).push(a);
}

/** Line terminals (end of each branch). */
export const TERMINALS = [
  'akademmistechko',
  'lisova',
  'heroiv_dnipra',
  'teremky',
  'syrets',
  'chervonyi_khutir',
];

/**
 * Fortune-wheel order (6 wedges). Opposite seats are +3 mod 6 —
 * same-line terminals are never opposite, so two facing arrows
 * always pick different lines.
 */
export const WHEEL_ORDER = [
  'akademmistechko', // m1
  'lisova', // m1 (adjacent OK)
  'heroiv_dnipra', // m2
  'syrets', // m3  ↔ opposite akademmistechko
  'teremky', // m2  ↔ opposite lisova
  'chervonyi_khutir', // m3  ↔ opposite heroiv_dnipra
];

export function stationName(id, lang = 'ua') {
  const s = STATIONS.get(id);
  if (!s) return id;
  return lang === 'en' ? s.en : s.ua;
}

export function isTransferHub(id) {
  return TRANSFERS.some(([a, b]) => a === id || b === id);
}

/**
 * BFS shortest path (station hops). Transfers count as one hop.
 * @returns {string[]|null}
 */
export function shortestPath(fromId, toId) {
  if (!STATIONS.has(fromId) || !STATIONS.has(toId)) return null;
  if (fromId === toId) return [fromId];
  const prev = new Map([[fromId, null]]);
  const q = [fromId];
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi];
    for (const nb of EDGES.get(cur) || []) {
      if (prev.has(nb)) continue;
      prev.set(nb, cur);
      if (nb === toId) {
        const path = [toId];
        let p = cur;
        while (p) {
          path.push(p);
          p = prev.get(p);
        }
        path.reverse();
        return path;
      }
      q.push(nb);
    }
  }
  return null;
}

/**
 * Pick two different terminals and a real route between them.
 * Prefer different lines; never returns origin === dest.
 */
export function pickRandomTrip(rng = Math.random) {
  /** @type {{ originId: string, destId: string, path: string[] }|null} */
  let best = null;
  for (let t = 0; t < 48; t++) {
    const a = TERMINALS[(rng() * TERMINALS.length) | 0];
    let b = TERMINALS[(rng() * TERMINALS.length) | 0];
    if (a === b) continue;
    const path = shortestPath(a, b);
    if (!path || path.length < 4) continue;
    if (path[0] !== a || path[path.length - 1] !== b) continue;
    if (path[0] === path[path.length - 1]) continue;
    const differentLine = STATIONS.get(a).line !== STATIONS.get(b).line;
    const candidate = { originId: a, destId: b, path };
    if (differentLine) return candidate;
    if (!best) best = candidate;
  }
  if (best && best.originId !== best.destId) return best;

  // Deterministic fallback: first pair of distinct terminals with a path
  for (let i = 0; i < TERMINALS.length; i++) {
    for (let j = 0; j < TERMINALS.length; j++) {
      if (i === j) continue;
      const a = TERMINALS[i];
      const b = TERMINALS[j];
      const path = shortestPath(a, b);
      if (path && path.length >= 4 && path[0] === a && path[path.length - 1] === b) {
        return { originId: a, destId: b, path };
      }
    }
  }
  throw new Error('no distinct terminal trip');
}

/**
 * Compress a long metro path into playable stops (still real stations).
 * Keeps origin, destination, transfer hubs; fills to targetCount.
 */
export function compressPath(fullPath, targetCount = 6) {
  if (fullPath.length <= targetCount) return fullPath.slice();
  const keep = new Set([fullPath[0], fullPath[fullPath.length - 1]]);
  for (const id of fullPath) {
    if (isTransferHub(id)) keep.add(id);
  }
  /** @type {string[]} */
  const must = fullPath.filter((id) => keep.has(id));
  // Dedupe consecutive
  const anchors = [];
  for (const id of must) {
    if (anchors[anchors.length - 1] !== id) anchors.push(id);
  }
  if (anchors.length >= targetCount) {
    // Too many hubs — keep first, last, and evenly spaced anchors
    const out = [anchors[0]];
    for (let i = 1; i < targetCount - 1; i++) {
      const idx = Math.round((i * (anchors.length - 1)) / (targetCount - 1));
      const id = anchors[idx];
      if (out[out.length - 1] !== id) out.push(id);
    }
    if (out[out.length - 1] !== anchors[anchors.length - 1]) {
      out.push(anchors[anchors.length - 1]);
    }
    return out;
  }
  // Insert evenly spaced intermediates from fullPath
  const out = [fullPath[0]];
  const need = targetCount - anchors.length;
  const slots = [];
  for (let i = 1; i < fullPath.length - 1; i++) {
    if (!keep.has(fullPath[i])) slots.push(i);
  }
  const picked = new Set();
  for (let n = 0; n < need && slots.length; n++) {
    const idx = Math.round(((n + 1) * (slots.length - 1)) / (need + 1));
    picked.add(slots[Math.max(0, Math.min(slots.length - 1, idx))]);
  }
  for (let i = 1; i < fullPath.length; i++) {
    const id = fullPath[i];
    if (keep.has(id) || picked.has(i)) {
      if (out[out.length - 1] !== id) out.push(id);
    }
  }
  if (out[out.length - 1] !== fullPath[fullPath.length - 1]) {
    out.push(fullPath[fullPath.length - 1]);
  }
  return out;
}

export function neighbors(id) {
  return (EDGES.get(id) || []).slice();
}
