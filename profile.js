// On-device player profile, preferences, stats, head-to-head records, and match history.
(() => {
  const STORAGE_KEY = 'bored-games:profile:v1';
  const HISTORY_LIMIT = 40;
  const AVATARS = ['🎲', '♟️', '👑', '🦊', '🐱', '🐶', '🚀', '🐉', '🦄', '🤖', '🎯', '🌟'];
  const GAME_META = {
    rummikub: { name: 'Rummikub' },
    tycoon: { name: 'City Tycoon' },
    chess: { name: 'Chess' },
    checkers: { name: 'Checkers' },
    four: { name: 'Four in a Row' },
    words: { name: 'Word Tiles' },
  };
  const GAME_KEYS = Object.keys(GAME_META);
  const VALID_OUTCOMES = new Set(['win', 'loss', 'draw']);

  const listeners = new Set();

  function emptyGameStats() {
    return { played: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };
  }

  function defaultProfile() {
    const stats = {};
    for (const key of GAME_KEYS) stats[key] = emptyGameStats();
    return {
      version: 1,
      name: '',
      avatar: AVATARS[0],
      favoriteToken: '',
      preferredPlayers: 2,
      stats,
      opponents: {},
      history: [],
    };
  }

  function cleanName(value, max = 24) {
    if (typeof value !== 'string') return '';
    return value.trim().replace(/\s+/g, ' ').slice(0, max);
  }

  function cleanInt(value, min = 0, max = 1_000_000) {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function sanitize(raw) {
    const base = defaultProfile();
    if (!raw || typeof raw !== 'object') return base;
    base.name = cleanName(raw.name, 24);
    if (typeof raw.avatar === 'string' && AVATARS.includes(raw.avatar)) base.avatar = raw.avatar;
    if (typeof raw.favoriteToken === 'string') base.favoriteToken = raw.favoriteToken.trim().slice(0, 24);
    base.preferredPlayers = cleanInt(raw.preferredPlayers ?? 2, 2, 4);

    if (raw.stats && typeof raw.stats === 'object') {
      for (const key of GAME_KEYS) {
        const s = raw.stats[key];
        if (!s || typeof s !== 'object') continue;
        base.stats[key] = {
          played: cleanInt(s.played),
          wins: cleanInt(s.wins),
          losses: cleanInt(s.losses),
          draws: cleanInt(s.draws),
          streak: cleanInt(s.streak),
          bestStreak: cleanInt(s.bestStreak),
        };
      }
    }

    if (raw.opponents && typeof raw.opponents === 'object') {
      for (const [k, entry] of Object.entries(raw.opponents)) {
        if (!entry || typeof entry !== 'object') continue;
        const name = cleanName(entry.name || k, 24);
        if (!name) continue;
        const key = name.toLowerCase();
        base.opponents[key] = {
          name,
          wins: cleanInt(entry.wins),
          losses: cleanInt(entry.losses),
          draws: cleanInt(entry.draws),
          lastPlayed: cleanInt(entry.lastPlayed, 0, Number.MAX_SAFE_INTEGER),
        };
      }
    }

    if (Array.isArray(raw.history)) {
      base.history = raw.history
        .filter((h) => h && typeof h === 'object' && GAME_META[h.game] && VALID_OUTCOMES.has(h.outcome))
        .slice(0, HISTORY_LIMIT)
        .map((h) => ({
          id: typeof h.id === 'string' ? h.id.slice(0, 40) : `${h.ts || 0}-${h.game}`,
          ts: cleanInt(h.ts, 0, Number.MAX_SAFE_INTEGER),
          game: h.game,
          mode: h.mode === 'online' ? 'online' : 'local',
          outcome: h.outcome,
          summary: cleanName(h.summary || '', 80),
          players: Array.isArray(h.players) ? h.players.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, 4) : [],
          opponents: Array.isArray(h.opponents) ? h.opponents.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, 3) : [],
        }));
    }

    return base;
  }

  function readStorage(storage) {
    try {
      const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!store) return defaultProfile();
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return defaultProfile();
      return sanitize(JSON.parse(raw));
    } catch {
      return defaultProfile();
    }
  }

  function writeStorage(profile, storage) {
    try {
      const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (store) store.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      /* ignore quota or private-mode storage errors */
    }
  }

  function clone(profile) {
    return JSON.parse(JSON.stringify(profile));
  }

  let current = readStorage();

  function emit() {
    const snap = clone(current);
    for (const fn of listeners) {
      try { fn(snap); } catch { /* ignore listener errors */ }
    }
  }

  function load() {
    return clone(current);
  }

  function reload(storage) {
    current = readStorage(storage);
    emit();
    return load();
  }

  function update(patch = {}, storage) {
    const next = clone(current);
    if ('name' in patch) next.name = cleanName(patch.name, 24);
    if ('avatar' in patch && AVATARS.includes(patch.avatar)) next.avatar = patch.avatar;
    if ('favoriteToken' in patch) next.favoriteToken = typeof patch.favoriteToken === 'string' ? patch.favoriteToken.trim().slice(0, 24) : '';
    if ('preferredPlayers' in patch) next.preferredPlayers = cleanInt(patch.preferredPlayers, 2, 4);
    current = sanitize(next);
    writeStorage(current, storage);
    emit();
    return load();
  }

  function rememberName(name, storage) {
    const cleaned = cleanName(name, 24);
    if (!cleaned || current.name) return load();
    return update({ name: cleaned }, storage);
  }

  function recordMatch({ game, mode = 'local', outcome, summary = '', players = [], opponents = [], now = Date.now() } = {}, storage) {
    if (!GAME_META[game] || !VALID_OUTCOMES.has(outcome)) return load();
    const next = clone(current);
    const stat = next.stats[game] || emptyGameStats();
    stat.played += 1;
    if (outcome === 'win') {
      stat.wins += 1;
      stat.streak += 1;
      if (stat.streak > stat.bestStreak) stat.bestStreak = stat.streak;
    } else if (outcome === 'loss') {
      stat.losses += 1;
      stat.streak = 0;
    } else {
      stat.draws += 1;
      stat.streak = 0;
    }
    next.stats[game] = stat;

    const cleanOpponents = Array.isArray(opponents)
      ? opponents.map((n) => cleanName(n, 24)).filter((n) => n && !/^Player \d+$/i.test(n))
      : [];

    if (mode === 'online' && cleanOpponents.length) {
      for (const oppName of cleanOpponents) {
        const key = oppName.toLowerCase();
        const rec = next.opponents[key] || { name: oppName, wins: 0, losses: 0, draws: 0, lastPlayed: 0 };
        rec.name = oppName;
        if (outcome === 'win') rec.wins += 1;
        else if (outcome === 'loss') rec.losses += 1;
        else rec.draws += 1;
        rec.lastPlayed = now;
        next.opponents[key] = rec;
      }
    }

    const entry = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      ts: now,
      game,
      mode: mode === 'online' ? 'online' : 'local',
      outcome,
      summary: cleanName(summary, 80),
      players: Array.isArray(players) ? players.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, 4) : [],
      opponents: cleanOpponents.slice(0, 3),
    };
    next.history.unshift(entry);
    if (next.history.length > HISTORY_LIMIT) next.history.length = HISTORY_LIMIT;

    current = sanitize(next);
    writeStorage(current, storage);
    emit();
    return load();
  }

  function clearStats(storage) {
    const next = defaultProfile();
    next.name = current.name;
    next.avatar = current.avatar;
    next.favoriteToken = current.favoriteToken;
    next.preferredPlayers = current.preferredPlayers;
    current = next;
    writeStorage(current, storage);
    emit();
    return load();
  }

  function resetAll(storage) {
    current = defaultProfile();
    writeStorage(current, storage);
    emit();
    return load();
  }

  function summary() {
    let played = 0;
    let wins = 0;
    let losses = 0;
    let draws = 0;
    let bestStreak = 0;
    let favoriteGame = null;
    let maxPlayed = 0;

    const byGame = GAME_KEYS.map((key) => {
      const s = current.stats[key] || emptyGameStats();
      played += s.played;
      wins += s.wins;
      losses += s.losses;
      draws += s.draws;
      if (s.bestStreak > bestStreak) bestStreak = s.bestStreak;
      if (s.played > maxPlayed) {
        maxPlayed = s.played;
        favoriteGame = key;
      }
      return { key, name: GAME_META[key].name, ...s };
    });

    // Overall current streak from most recent matches in history
    let currentStreak = 0;
    for (const item of current.history) {
      if (item.outcome === 'win') currentStreak += 1;
      else break;
    }

    const opponents = Object.values(current.opponents)
      .sort((a, b) => (b.wins + b.losses + b.draws) - (a.wins + a.losses + a.draws) || b.lastPlayed - a.lastPlayed);

    const winRate = played ? Math.round((wins / played) * 100) : 0;

    return {
      played,
      wins,
      losses,
      draws,
      winRate,
      currentStreak,
      bestStreak: Math.max(bestStreak, currentStreak),
      favoriteGame,
      byGame,
      opponents,
      history: clone(current).history,
    };
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  const api = {
    STORAGE_KEY,
    AVATARS,
    GAME_META,
    GAME_KEYS,
    load,
    reload,
    update,
    rememberName,
    recordMatch,
    clearStats,
    resetAll,
    summary,
    subscribe,
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.GameProfile = api;
})();
