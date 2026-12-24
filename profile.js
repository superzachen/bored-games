// On-device player profile, preferences, stats, head-to-head records, and match history.
(() => {
  const STORAGE_KEY = 'bored-games:profile:v1';
  const HISTORY_LIMIT = 40;
  const ACTIVE_ROOMS_LIMIT = 6;
  const PRESETS_LIMIT = 6;
  const ROOM_TTL_MS = 35 * 60 * 1000;
  const AVATARS = ['🎲', '♟️', '👑', '🦊', '🐱', '🐶', '🚀', '🐉', '🦄', '🤖', '🎯', '🌟'];
  const GAME_META = {
    rummikub: { name: 'Rummikub' },
    tycoon: { name: 'City Tycoon' },
    trekking: { name: 'Trekking the World' },
    namiji: { name: 'Namiji' },
    chess: { name: 'Chess' },
    checkers: { name: 'Checkers' },
    four: { name: 'Four in a Row' },
    words: { name: 'Word Tiles' },
  };
  const GAME_KEYS = Object.keys(GAME_META);
  const seatLimit = game => (game === 'trekking' || game === 'namiji') ? 5 : 4;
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
      activeRooms: [],
      presets: [],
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
          lastGame: GAME_META[entry.lastGame] ? entry.lastGame : '',
          favorite: Boolean(entry.favorite),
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
          players: Array.isArray(h.players) ? h.players.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, seatLimit(h.game)) : [],
          opponents: Array.isArray(h.opponents) ? h.opponents.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, seatLimit(h.game) - 1) : [],
        }));
    }

    if (Array.isArray(raw.activeRooms)) {
      const seen = new Set();
      base.activeRooms = raw.activeRooms
        .filter((r) => r && typeof r === 'object' && typeof r.code === 'string' && /^[A-Z0-9]{6}$/.test(r.code.trim().toUpperCase()) && GAME_META[r.game])
        .map((r) => {
          const code = r.code.trim().toUpperCase();
          return {
            code,
            token: typeof r.token === 'string' ? r.token.slice(0, 64) : '',
            game: r.game,
            roomName: cleanName(r.roomName || GAME_META[r.game].name, 40),
            seat: cleanInt(r.seat || 1, 1, seatLimit(r.game)),
            players: Array.isArray(r.players) ? r.players.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, seatLimit(r.game)) : [],
            maxPlayers: cleanInt(r.maxPlayers || 2, 2, seatLimit(r.game)),
            ready: Boolean(r.ready),
            updatedAt: cleanInt(r.updatedAt, 0, Number.MAX_SAFE_INTEGER),
          };
        })
        .filter((r) => {
          if (seen.has(r.code)) return false;
          seen.add(r.code);
          return true;
        })
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, ACTIVE_ROOMS_LIMIT);
    }

    if (Array.isArray(raw.presets)) {
      base.presets = raw.presets
        .filter((p) => p && typeof p === 'object' && GAME_META[p.game])
        .slice(0, PRESETS_LIMIT)
        .map((p) => ({
          id: typeof p.id === 'string' && p.id ? p.id.slice(0, 40) : `${p.game}-${cleanInt(p.maxPlayers || 2, 2, seatLimit(p.game))}-${cleanName(p.label || '', 24)}`,
          label: cleanName(p.label || p.roomName || GAME_META[p.game].name, 32),
          game: p.game,
          maxPlayers: cleanInt(p.maxPlayers || 2, 2, seatLimit(p.game)),
          roomName: cleanName(p.roomName || '', 40),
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
        const rec = next.opponents[key] || { name: oppName, wins: 0, losses: 0, draws: 0, lastPlayed: 0, lastGame: '', favorite: false };
        rec.name = oppName;
        if (outcome === 'win') rec.wins += 1;
        else if (outcome === 'loss') rec.losses += 1;
        else rec.draws += 1;
        rec.lastPlayed = now;
        rec.lastGame = game;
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
      players: Array.isArray(players) ? players.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, seatLimit(game)) : [],
      opponents: cleanOpponents.slice(0, seatLimit(game) - 1),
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
    next.activeRooms = clone(current).activeRooms;
    next.presets = clone(current).presets;
    current = next;
    writeStorage(current, storage);
    emit();
    return load();
  }

  function saveActiveRoom(roomInfo = {}, storage) {
    const code = typeof roomInfo.code === 'string' ? roomInfo.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{6}$/.test(code) || !GAME_META[roomInfo.game]) return load();
    const next = clone(current);
    const existing = next.activeRooms.find((r) => r.code === code);
    const entry = {
      code,
      token: typeof roomInfo.token === 'string' && roomInfo.token ? roomInfo.token : (existing?.token || ''),
      game: roomInfo.game,
      roomName: cleanName(roomInfo.roomName || existing?.roomName || GAME_META[roomInfo.game].name, 40),
      seat: cleanInt(roomInfo.seat || existing?.seat || 1, 1, seatLimit(roomInfo.game)),
      players: Array.isArray(roomInfo.players) ? roomInfo.players.map((p) => cleanName(p, 24)).filter(Boolean).slice(0, seatLimit(roomInfo.game)) : (existing?.players || []),
      maxPlayers: cleanInt(roomInfo.maxPlayers || existing?.maxPlayers || 2, 2, seatLimit(roomInfo.game)),
      ready: Boolean(roomInfo.ready),
      updatedAt: cleanInt(roomInfo.now || Date.now(), 0, Number.MAX_SAFE_INTEGER),
    };
    next.activeRooms = [entry, ...next.activeRooms.filter((r) => r.code !== code)].slice(0, ACTIVE_ROOMS_LIMIT);
    current = sanitize(next);
    writeStorage(current, storage);
    emit();
    return load();
  }

  function removeActiveRoom(code, storage) {
    const cleanCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
    if (!cleanCode) return load();
    const next = clone(current);
    const filtered = next.activeRooms.filter((r) => r.code !== cleanCode);
    if (filtered.length === next.activeRooms.length) return load();
    next.activeRooms = filtered;
    current = sanitize(next);
    writeStorage(current, storage);
    emit();
    return load();
  }

  function pruneActiveRooms(liveMap = {}, now = Date.now(), storage) {
    const next = clone(current);
    let changed = false;
    const kept = [];
    for (const room of next.activeRooms) {
      const status = liveMap[room.code];
      if (status && status.exists === false) {
        changed = true;
        continue;
      }
      if (status && status.exists) {
        const players = Array.isArray(status.players) ? status.players : room.players;
        const ready = Boolean(status.ready);
        const roomName = cleanName(status.name || room.roomName, 40);
        const updatedAt = cleanInt(status.updatedAt || room.updatedAt, 0, Number.MAX_SAFE_INTEGER);
        if (JSON.stringify(players) !== JSON.stringify(room.players) || ready !== room.ready || roomName !== room.roomName) {
          changed = true;
        }
        kept.push({ ...room, players, ready, roomName, updatedAt });
        continue;
      }
      if (now - room.updatedAt > ROOM_TTL_MS) {
        changed = true;
        continue;
      }
      kept.push(room);
    }
    if (!changed) return load();
    next.activeRooms = kept;
    current = sanitize(next);
    writeStorage(current, storage);
    emit();
    return load();
  }

  function getRoomToken(code) {
    const cleanCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
    if (!cleanCode) return '';
    return current.activeRooms.find((r) => r.code === cleanCode)?.token || '';
  }

  function toggleFavoriteOpponent(name, storage) {
    const key = cleanName(name, 24).toLowerCase();
    if (!key || !current.opponents[key]) return load();
    const next = clone(current);
    next.opponents[key].favorite = !next.opponents[key].favorite;
    current = sanitize(next);
    writeStorage(current, storage);
    emit();
    return load();
  }

  function savePreset({ label, game, maxPlayers = 2, roomName = '' } = {}, storage) {
    if (!GAME_META[game]) return load();
    const next = clone(current);
    const cleanLabel = cleanName(label || roomName || `${GAME_META[game].name} (${maxPlayers}p)`, 32);
    const cleanRoomName = cleanName(roomName, 40);
    const count = cleanInt(maxPlayers, 2, seatLimit(game));
    const id = `${game}-${count}-${cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`;
    const entry = { id, label: cleanLabel, game, maxPlayers: count, roomName: cleanRoomName };
    next.presets = [entry, ...next.presets.filter((p) => p.id !== id)].slice(0, PRESETS_LIMIT);
    current = sanitize(next);
    writeStorage(current, storage);
    emit();
    return load();
  }

  function removePreset(id, storage) {
    if (typeof id !== 'string' || !id) return load();
    const next = clone(current);
    const filtered = next.presets.filter((p) => p.id !== id);
    if (filtered.length === next.presets.length) return load();
    next.presets = filtered;
    current = sanitize(next);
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
      .sort((a, b) => Number(b.favorite) - Number(a.favorite)
        || (b.wins + b.losses + b.draws) - (a.wins + a.losses + a.draws)
        || b.lastPlayed - a.lastPlayed);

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
      activeRooms: clone(current).activeRooms,
      presets: clone(current).presets,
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
    saveActiveRoom,
    removeActiveRoom,
    pruneActiveRooms,
    getRoomToken,
    toggleFavoriteOpponent,
    savePreset,
    removePreset,
    summary,
    subscribe,
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.GameProfile = api;
})();
