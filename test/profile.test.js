const test = require('node:test');
const assert = require('node:assert/strict');
const GameProfile = require('../profile.js');

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    dump: () => Object.fromEntries(map),
  };
}

test('profile loads defaults, recovers from corrupt storage, and updates preferences', () => {
  const store = memoryStorage({ [GameProfile.STORAGE_KEY]: '{not-valid-json' });
  const fresh = GameProfile.reload(store);
  assert.equal(fresh.name, '');
  assert.equal(fresh.avatar, GameProfile.AVATARS[0]);
  assert.equal(fresh.preferredPlayers, 2);

  const updated = GameProfile.update({
    name: '  Zach   Chen  ',
    avatar: '🚀',
    favoriteToken: 'rocket',
    preferredPlayers: 4,
  }, store);
  assert.equal(updated.name, 'Zach Chen');
  assert.equal(updated.avatar, '🚀');
  assert.equal(updated.favoriteToken, 'rocket');
  assert.equal(updated.preferredPlayers, 4);

  // Persisted to storage and survives reload
  const reloaded = GameProfile.reload(store);
  assert.equal(reloaded.name, 'Zach Chen');
  assert.equal(reloaded.avatar, '🚀');
  assert.equal(reloaded.favoriteToken, 'rocket');
  assert.equal(reloaded.preferredPlayers, 4);
});

test('rememberName captures first-time name without overwriting an existing profile name', () => {
  const store = memoryStorage();
  GameProfile.reload(store);

  GameProfile.rememberName('Maya', store);
  assert.equal(GameProfile.load().name, 'Maya');

  GameProfile.rememberName('OtherName', store);
  assert.equal(GameProfile.load().name, 'Maya');
});

test('recordMatch tracks per-game records, streaks, head-to-head opponents, and history cap', () => {
  const store = memoryStorage();
  GameProfile.reload(store);

  GameProfile.recordMatch({
    game: 'rummikub',
    mode: 'online',
    outcome: 'win',
    summary: '+34 pts',
    players: ['Zach', 'Alex'],
    opponents: ['Alex'],
    now: 1000,
  }, store);

  GameProfile.recordMatch({
    game: 'rummikub',
    mode: 'online',
    outcome: 'win',
    summary: '+18 pts',
    players: ['Zach', 'alex'],
    opponents: ['alex', 'Player 3'],
    now: 2000,
  }, store);

  GameProfile.recordMatch({
    game: 'chess',
    mode: 'online',
    outcome: 'loss',
    summary: 'Alex won by checkmate',
    players: ['Zach', 'Alex'],
    opponents: ['Alex'],
    now: 3000,
  }, store);

  GameProfile.recordMatch({
    game: 'four',
    mode: 'local',
    outcome: 'draw',
    summary: 'Draw · Full board',
    players: ['Zach', 'Player 2'],
    opponents: ['ShouldBeIgnoredInLocal'],
    now: 4000,
  }, store);

  const s = GameProfile.summary();
  assert.equal(s.played, 4);
  assert.equal(s.wins, 2);
  assert.equal(s.losses, 1);
  assert.equal(s.draws, 1);
  assert.equal(s.winRate, 50);
  assert.equal(s.bestStreak, 2);
  assert.equal(s.currentStreak, 0);
  assert.equal(s.favoriteGame, 'rummikub');

  // Head-to-head merges 'Alex' and 'alex', ignores 'Player 3' and local matches
  assert.equal(s.opponents.length, 1);
  assert.equal(s.opponents[0].name, 'Alex');
  assert.equal(s.opponents[0].wins, 2);
  assert.equal(s.opponents[0].losses, 1);
  assert.equal(s.opponents[0].draws, 0);

  // History cap (40 entries)
  for (let i = 0; i < 45; i++) {
    GameProfile.recordMatch({ game: 'checkers', mode: 'local', outcome: 'win', now: 5000 + i }, store);
  }
  assert.equal(GameProfile.summary().history.length, 40);
});

test('clearStats keeps identity and notifies subscribers', () => {
  const store = memoryStorage();
  GameProfile.reload(store);
  let calls = 0;
  const unsub = GameProfile.subscribe(() => { calls += 1; });

  GameProfile.update({ name: 'Zach', avatar: '👑', favoriteToken: 'crown', preferredPlayers: 3 }, store);
  GameProfile.recordMatch({ game: 'tycoon', mode: 'local', outcome: 'win', now: 9000 }, store);
  assert.equal(GameProfile.summary().played, 1);

  GameProfile.clearStats(store);
  const after = GameProfile.load();
  assert.equal(after.name, 'Zach');
  assert.equal(after.avatar, '👑');
  assert.equal(after.favoriteToken, 'crown');
  assert.equal(after.preferredPlayers, 3);
  assert.equal(GameProfile.summary().played, 0);
  assert.equal(GameProfile.summary().history.length, 0);
  assert.equal(calls, 3);

  unsub();
  GameProfile.update({ name: 'New' }, store);
  assert.equal(calls, 3);
});
