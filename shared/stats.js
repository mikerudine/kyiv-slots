/**
 * Local lifetime stats for One Day in Kyiv.
 * No accounts / leaderboards — device-only localStorage totals.
 *
 * API:
 *   KyivStats.add(gameId, { metric: delta, ... })
 *   KyivStats.get() / KyivStats.getGame(gameId)
 *   KyivStats.lines(lang) → [{ id, value, text, empty? }]
 *   KyivStats.hasAny()
 *   KyivStats.reset()
 */
(function (global) {
  var KEY = 'kyiv-lifetime-stats';
  var VERSION = 1;

  /** Ordered display rows: fun lifetime copy, not competitive ranks. */
  var LINES = [
    {
      id: 'dogwalk.meters',
      game: 'dogwalk',
      metric: 'meters',
      ua: function (n) {
        var km = n / 1000;
        var s = km >= 10 ? String(Math.round(km)) : km.toFixed(1).replace(/\.0$/, '');
        return 'пробіг з собачкою ' + s + ' км';
      },
      en: function (n) {
        var km = n / 1000;
        var s = km >= 10 ? String(Math.round(km)) : km.toFixed(1).replace(/\.0$/, '');
        return 'walked the dog for ' + s + ' km';
      },
    },
    {
      id: 'laundry.socks',
      game: 'laundry',
      metric: 'socks',
      ua: function (n) { return 'постирав ' + fmt(n) + ' ' + pluralUa(n, 'шкарпетку', 'шкарпетки', 'шкарпеток'); },
      en: function (n) { return 'washed ' + fmt(n) + ' sock' + (n === 1 ? '' : 's'); },
    },
    {
      id: 'dishwasher.dishes',
      game: 'dishwasher',
      metric: 'dishes',
      ua: function (n) { return 'розставив ' + fmt(n) + ' ' + pluralUa(n, 'одиницю посуду', 'одиниці посуду', 'одиниць посуду'); },
      en: function (n) { return 'packed ' + fmt(n) + ' dish' + (n === 1 ? '' : 'es'); },
    },
    {
      id: 'merge.kw',
      game: 'merge',
      metric: 'kw',
      ua: function (n) { return 'накопичив ' + fmt(n) + ' кВт'; },
      en: function (n) { return 'stacked ' + fmt(n) + ' kW'; },
    },
    {
      id: 'scooter.meters',
      game: 'scooter',
      metric: 'meters',
      ua: function (n) {
        var km = n / 1000;
        var s = km >= 10 ? String(Math.round(km)) : km.toFixed(1).replace(/\.0$/, '');
        return 'проїхав на самокаті ' + s + ' км';
      },
      en: function (n) {
        var km = n / 1000;
        var s = km >= 10 ? String(Math.round(km)) : km.toFixed(1).replace(/\.0$/, '');
        return 'scootered ' + s + ' km';
      },
    },
    {
      id: 'commute.arrivals',
      game: 'commute',
      metric: 'arrivals',
      ua: function (n) { return 'доїхав до Осокорок ' + fmt(n) + ' ' + pluralUa(n, 'раз', 'рази', 'разів'); },
      en: function (n) { return 'reached Osokorky ' + fmt(n) + ' time' + (n === 1 ? '' : 's'); },
    },
    {
      id: 'tetris.lines',
      game: 'tetris',
      metric: 'lines',
      ua: function (n) { return 'прибрав ' + fmt(n) + ' ' + pluralUa(n, 'лінію', 'лінії', 'ліній') + ' відключень'; },
      en: function (n) { return 'cleared ' + fmt(n) + ' outage line' + (n === 1 ? '' : 's'); },
    },
    {
      id: 'minesweeper.wins',
      game: 'minesweeper',
      metric: 'wins',
      ua: function (n) { return 'розмінував графік ' + fmt(n) + ' ' + pluralUa(n, 'раз', 'рази', 'разів'); },
      en: function (n) { return 'cleared the schedule ' + fmt(n) + ' time' + (n === 1 ? '' : 's'); },
    },
    {
      id: 'coloring.coverage',
      game: 'coloring',
      metric: 'coverage',
      ua: function (n) { return 'розфарбував ' + fmt(n) + '% території тривог'; },
      en: function (n) { return 'painted ' + fmt(n) + '% of the alert map'; },
    },
    {
      id: 'dice.hits',
      game: 'dice',
      metric: 'hits',
      ua: function (n) { return 'вгадав години світла ' + fmt(n) + ' ' + pluralUa(n, 'раз', 'рази', 'разів'); },
      en: function (n) { return 'nailed the power hours ' + fmt(n) + ' time' + (n === 1 ? '' : 's'); },
    },
    {
      id: 'metro.escapes',
      game: 'metro',
      metric: 'escapes',
      ua: function (n) { return 'встиг до дверей метро ' + fmt(n) + ' ' + pluralUa(n, 'раз', 'рази', 'разів'); },
      en: function (n) { return 'made the metro doors ' + fmt(n) + ' time' + (n === 1 ? '' : 's'); },
    },
    {
      id: 'metro.trips',
      game: 'metro',
      metric: 'trips',
      ua: function (n) { return 'доїхав кінцевої метро ' + fmt(n) + ' ' + pluralUa(n, 'раз', 'рази', 'разів'); },
      en: function (n) { return 'finished a metro trip ' + fmt(n) + ' time' + (n === 1 ? '' : 's'); },
    },
    {
      id: 'snake.lights',
      game: 'snake',
      metric: 'lights',
      ua: function (n) { return 'зібрав ' + fmt(n) + ' ' + pluralUa(n, 'годину', 'години', 'годин') + ' світла змійкою'; },
      en: function (n) { return 'collected ' + fmt(n) + ' powered hour' + (n === 1 ? '' : 's') + ' with the snake'; },
    },
    {
      id: 'dispatch.nights',
      game: 'dispatch',
      metric: 'nights',
      ua: function (n) { return 'пережив ' + fmt(n) + ' ' + pluralUa(n, 'ніч', 'ночі', 'ночей') + ' у диспетчерській'; },
      en: function (n) { return 'survived ' + fmt(n) + ' night' + (n === 1 ? '' : 's') + ' on the dispatch desk'; },
    },
  ];

  function fmt(n) {
    n = Math.max(0, Math.round(Number(n) || 0));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  }

  function pluralUa(n, one, few, many) {
    var abs = Math.abs(Math.round(n)) % 100;
    var d = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (d === 1) return one;
    if (d >= 2 && d <= 4) return few;
    return many;
  }

  function emptyStore() {
    return { v: VERSION, games: {} };
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return emptyStore();
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return emptyStore();
      if (!data.games || typeof data.games !== 'object') data.games = {};
      data.v = VERSION;
      return data;
    } catch (e) {
      return emptyStore();
    }
  }

  function write(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function add(gameId, deltas) {
    if (!gameId || !deltas || typeof deltas !== 'object') return read();
    var data = read();
    var g = data.games[gameId] || (data.games[gameId] = {});
    Object.keys(deltas).forEach(function (k) {
      var d = Number(deltas[k]);
      if (!Number.isFinite(d) || d === 0) return;
      var prev = Number(g[k]) || 0;
      g[k] = prev + d;
    });
    write(data);
    return data;
  }

  function getGame(gameId) {
    var data = read();
    return (data.games && data.games[gameId]) || {};
  }

  function metricValue(data, game, metric) {
    var g = data.games && data.games[game];
    return Math.max(0, Math.round(Number(g && g[metric]) || 0));
  }

  function lines(lang) {
    var L = lang === 'en' ? 'en' : 'ua';
    var data = read();
    return LINES.map(function (row) {
      var value = metricValue(data, row.game, row.metric);
      return {
        id: row.id,
        game: row.game,
        metric: row.metric,
        value: value,
        empty: value <= 0,
        text: (row[L] || row.ua)(value),
      };
    });
  }

  function hasAny() {
    var data = read();
    var games = data.games || {};
    return Object.keys(games).some(function (id) {
      var g = games[id];
      return g && Object.keys(g).some(function (k) { return (Number(g[k]) || 0) > 0; });
    });
  }

  function reset() {
    write(emptyStore());
  }

  global.KyivStats = {
    KEY: KEY,
    LINES: LINES,
    add: add,
    get: read,
    getGame: getGame,
    lines: lines,
    hasAny: hasAny,
    reset: reset,
  };
})(typeof window !== 'undefined' ? window : globalThis);
