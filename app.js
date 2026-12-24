const games = [
  {
    name: 'Chess',
    tagline: 'Full ruleset with castling, en passant & promotion.',
    categories: ['Strategy', 'Classics'],
    players: '2',
    time: '15–60m',
    accent: '#94a3b8',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 42h28M13 38h22l-2-6c-1-7-3-16-11-18l-4-4 1 6-6 9 4 3 6-3-2 6-6 4z"/><circle cx="20" cy="18" r="1.4" fill="currentColor" stroke="none"/></g>`,
  },
  {
    name: 'Checkers',
    tagline: 'Mandatory captures, multi-jumps & crowned kings.',
    categories: ['Classics', 'Strategy'],
    players: '2',
    time: '10–25m',
    accent: '#f87171',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6"><ellipse cx="20" cy="28" rx="11" ry="6.5"/><ellipse cx="20" cy="24" rx="11" ry="6.5" fill="#10131c"/><ellipse cx="20" cy="24" rx="6.5" ry="3.5"/><ellipse cx="30" cy="34" rx="10" ry="6" fill="#10131c"/><ellipse cx="30" cy="30" rx="10" ry="6" fill="#10131c"/></g>`,
  },
  {
    name: 'Four in a Row',
    tagline: 'Drop discs and line up four in any direction.',
    categories: ['Strategy'],
    players: '2',
    time: '5–10m',
    accent: '#60a5fa',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="7" y="10" width="34" height="28" rx="4"/><circle cx="15" cy="19" r="3"/><circle cx="24" cy="19" r="3"/><circle cx="33" cy="19" r="3" fill="currentColor"/><circle cx="15" cy="29" r="3" fill="currentColor"/><circle cx="24" cy="29" r="3" fill="currentColor"/><circle cx="33" cy="29" r="3"/></g>`,
  },
  {
    name: 'Word Tiles',
    tagline: 'Build words from a shared rack over four rounds.',
    categories: ['Party'],
    players: '2–4',
    time: '20–45m',
    accent: '#c084fc',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6" font-family="system-ui,sans-serif" font-weight="800" font-size="13" text-anchor="middle"><rect x="7" y="13" width="18" height="22" rx="3.5"/><text x="16" y="29" fill="currentColor" stroke="none">W</text><rect x="23" y="17" width="18" height="22" rx="3.5" fill="#10131c"/><text x="32" y="33" fill="currentColor" stroke="none">T</text></g>`,
  },
  {
    name: 'City Tycoon',
    tagline: 'Roll dice, build color monopolies & trade properties.',
    categories: ['Strategy', 'Party', 'Classics'],
    players: '2–4',
    time: '15–30m',
    accent: '#34d399',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M9 36V20l10-9 10 9v16z"/><rect x="16" y="26" width="6" height="10"/><rect x="29" y="16" width="12" height="20" rx="2" fill="#10131c"/><path d="M33 21h4M33 26h4M33 31h4"/></g>`,
  },
  {
    name: 'Rummikub',
    tagline: 'With a Twist: 112 tiles, 8 special jokers (Double, Color, Mirror).',
    categories: ['Strategy', 'Classics', 'Party'],
    players: '2–4',
    time: '20–40m',
    accent: '#fbbf24',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6" font-family="system-ui,sans-serif" font-weight="800" font-size="12" text-anchor="middle"><rect x="6" y="12" width="16" height="24" rx="3" transform="rotate(-7 14 24)"/><text x="14" y="28" fill="currentColor" stroke="none" transform="rotate(-7 14 24)">10</text><rect x="22" y="11" width="17" height="25" rx="3" fill="#10131c" transform="rotate(6 30 23)"/><text x="30" y="28" fill="currentColor" stroke="none" transform="rotate(6 30 23)">11</text></g>`,
  },
  {
    name: 'Trekking the World',
    tagline: 'Fly, trek & tour 48 destinations on the original world map.',
    categories: ['Strategy'],
    players: '2–5',
    time: '30–60m',
    accent: '#e8bc80',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="24" cy="24" r="16"/><ellipse cx="24" cy="24" rx="8" ry="16"/><path d="M8 24h32M12 15h24M12 33h24"/><path d="m16 31 5-9 11-5-5 10z" fill="#e8bc80" stroke="#10131c"/></g>`,
  },
  {
    name: 'Namiji',
    tagline: 'Sail coastal Japan: fish 3×4 racks, panoramas, crustacean traps & Sacred Rocks.',
    categories: ['Strategy'],
    players: '2–5',
    time: '30–45m',
    accent: '#38bdf8',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 34c4-4 8-4 12 0s8 4 12 0 6-3 8-1"/><path d="M12 29h24l-3 5H15z"/><path d="M23 29V12"/><path d="M23 13c7 3 9 9 8 15h-8z" fill="currentColor" fill-opacity=".18"/><circle cx="35" cy="14" r="3.2" fill="#f87171" stroke="none"/></g>`,
  },
];

const icon = (name) => `<svg aria-hidden="true"><use href="#icon-${name}"/></svg>`;
const search = document.querySelector('#game-search');
const filters = [...document.querySelectorAll('[data-filter]')];
const gameGrid = document.querySelector('#game-grid');
const empty = document.querySelector('#game-empty');
const status = document.querySelector('#game-status');
let category = 'All games';

function showGames() {
  const query = search.value.trim().toLowerCase();
  const matches = games.filter((game) => (
    (category === 'All games' || game.categories.includes(category)) &&
    `${game.name} ${game.tagline} ${game.categories.join(' ')}`.toLowerCase().includes(query)
  ));
  // Card markup comes only from the static game catalog, never the search input.
  gameGrid.innerHTML = matches.map((game) => {
    const idx = games.indexOf(game);
    const num = String(idx + 1).padStart(2, '0');
    return `
      <article class="game-card" style="--card-accent:${game.accent}">
        <div class="game-card-top">
          <div class="game-emblem">
            <svg viewBox="0 0 48 48" aria-hidden="true">${game.emblem}</svg>
          </div>
          <span class="game-index">${num}</span>
        </div>
        <div class="game-info">
          <div class="game-head">
            <h3>${game.name}</h3>
            <span class="game-category">${game.categories[0]}</span>
          </div>
          <p class="game-tagline">${game.tagline}</p>
          <div class="game-card-foot">
            <div class="game-meta">
              <span>${icon('people')}${game.players}</span>
              <span>${icon('clock')}${game.time}</span>
            </div>
            <button type="button" class="button button-outline game-launch" data-game="${idx}" aria-label="Play ${game.name}">Play <span aria-hidden="true">→</span></button>
          </div>
        </div>
      </article>`;
  }).join('');
  empty.hidden = matches.length > 0;
  status.textContent = `${matches.length} matching ${matches.length === 1 ? 'game' : 'games'}`;
}

search.addEventListener('input', showGames);
for (const filter of filters) {
  filter.addEventListener('click', () => {
    category = filter.dataset.filter;
    for (const button of filters) button.setAttribute('aria-pressed', String(button === filter));
    showGames();
  });
}
showGames();

// Featured Rummikub button in Bento Hero triggers the Rummikub card launcher
document.querySelector('#hero-play-featured')?.addEventListener('click', () => {
  const rummikubBtn = gameGrid.querySelector('[data-game="5"]');
  if (rummikubBtn) {
    rummikubBtn.click();
  } else {
    category = 'All games';
    search.value = '';
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === 'All games'));
    showGames();
    gameGrid.querySelector('[data-game="5"]')?.click();
  }
});

// Inline Room Code Join form in Bento Hero
const inlineJoinForm = document.querySelector('#inline-join-form');
const inlineFeedback = document.querySelector('#inline-join-feedback');
inlineJoinForm?.addEventListener('input', () => {
  if (inlineFeedback) inlineFeedback.textContent = '';
});
inlineJoinForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const multiplayer = globalThis.BoardGameMultiplayer;
  if (!multiplayer?.isAvailable()) {
    inlineFeedback.textContent = 'Start the server with "npm start" to join online rooms.';
    return;
  }
  const submitBtn = document.querySelector('#inline-join-submit');
  const data = new FormData(inlineJoinForm);
  const code = String(data.get('code') || '').trim().toUpperCase();
  const playerName = String(data.get('playerName') || '').trim();
  if (playerName) globalThis.GameProfile?.rememberName(playerName);
  submitBtn.disabled = true;
  inlineFeedback.textContent = 'Joining room…';
  try {
    await multiplayer.joinRoom({ code, playerName });
    inlineFeedback.textContent = '';
  } catch (error) {
    inlineFeedback.textContent = error.message || 'Could not join that room.';
  } finally {
    submitBtn.disabled = false;
  }
});

const navLinks = document.querySelectorAll('.nav-link');
function updateNav() {
  const section = location.hash === '#rooms' ? '#rooms' : '#games';
  for (const link of navLinks) {
    if (link.hash === section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', updateNav);
updateNav();

const dialog = document.querySelector('#room-dialog');
const fields = document.querySelector('#room-fields');
const feedback = document.querySelector('#room-feedback');
const roomForm = document.querySelector('#room-form');
let roomAction;

function openRoomModal(action, prefill = {}) {
  roomAction = action;
  const joining = roomAction === 'join';
  document.querySelector('#room-title').textContent = joining ? 'Join with a code' : 'Create a private room';
  document.querySelector('#room-description').textContent = joining
    ? 'Enter the 6-character code from your friend to join their table.'
    : 'Pick a game, start a live table, and share the room code or invite link.';
  document.querySelector('#room-submit').textContent = joining ? 'Join room' : 'Create room';
  fields.innerHTML = joining
    ? `<label for="room-code">Room code</label><input id="room-code" name="code" type="text" required pattern="[A-Za-z0-9]{6}" title="Enter 6 letters or numbers" placeholder="ABC123" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" autofocus><label for="player-name">Your name (optional)</label><input id="player-name" name="playerName" type="text" maxlength="24" placeholder="Player 2">`
    : `<label for="room-game">Game</label><select id="room-game" name="game" autofocus><option value="rummikub">Rummikub (2–4 players)</option><option value="tycoon">City Tycoon (2–4 players)</option><option value="trekking">Trekking the World (2–5 players)</option><option value="namiji">Namiji (2–5 players)</option><option value="four">Four in a Row (2 players)</option><option value="chess">Chess (2 players)</option><option value="checkers">Checkers (2 players)</option><option value="words">Word Tiles (2–4 players)</option></select><div id="room-players-wrap"><label for="room-players">Players</label><select id="room-players" name="maxPlayers"><option value="2">2 players</option><option value="3">3 players</option><option value="4">4 players</option><option value="5" hidden disabled>5 players</option></select></div><label for="room-name">Room name (optional)</label><input id="room-name" name="name" type="text" maxlength="40" placeholder="Friday game night"><label for="player-name">Your name (optional)</label><input id="player-name" name="playerName" type="text" maxlength="24" placeholder="Player 1"><label class="room-preset-check"><input type="checkbox" name="savePreset" value="1"> Save as quick room preset</label>`;
  if (!joining) {
    const gameSelect = fields.querySelector('#room-game');
    const playersWrap = fields.querySelector('#room-players-wrap');
    if (prefill.game) gameSelect.value = prefill.game;
    const syncPlayers = () => {
      playersWrap.hidden = !['words', 'tycoon', 'rummikub', 'trekking', 'namiji'].includes(gameSelect.value);
      const playerSelect = fields.querySelector('#room-players');
      const five = playerSelect.querySelector('[value="5"]');
      five.hidden = five.disabled = !['trekking', 'namiji'].includes(gameSelect.value);
      if (five.disabled && playerSelect.value === '5') playerSelect.value = '4';
    };
    gameSelect.addEventListener('change', syncPlayers);
    syncPlayers();
    const roomNameField = fields.querySelector('#room-name');
    if (roomNameField && prefill.name) roomNameField.value = prefill.name;
  }
  const savedName = globalThis.GameProfile?.load().name || '';
  const nameField = fields.querySelector('#player-name');
  if (nameField && savedName) nameField.value = savedName;
  const savedPlayers = prefill.maxPlayers || globalThis.GameProfile?.load().preferredPlayers;
  const playersField = fields.querySelector('#room-players');
  if (playersField && savedPlayers) {
    const option = playersField.querySelector(`[value="${Number(savedPlayers)}"]`);
    if (option && !option.disabled) playersField.value = option.value;
  }
  feedback.textContent = '';
  dialog.showModal();
}

for (const button of document.querySelectorAll('[data-room]')) {
  button.addEventListener('click', () => openRoomModal(button.dataset.room));
}

roomForm.addEventListener('input', () => { feedback.textContent = ''; });
roomForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const multiplayer = globalThis.BoardGameMultiplayer;
  if (!multiplayer?.isAvailable()) {
    feedback.textContent = 'Start the server with "npm start" and open http://localhost:3000 to play online rooms.';
    return;
  }
  const submitButton = document.querySelector('#room-submit');
  const data = new FormData(roomForm);
  const playerName = String(data.get('playerName') || '').trim();
  if (playerName) globalThis.GameProfile?.rememberName(playerName);
  submitButton.disabled = true;
  feedback.textContent = roomAction === 'join' ? 'Joining room…' : 'Creating room…';
  try {
    if (roomAction === 'join') {
      const code = String(data.get('code') || '').trim().toUpperCase();
      await multiplayer.joinRoom({ code, playerName });
    } else {
      const game = String(data.get('game') || 'rummikub');
      const maxPlayers = ['words', 'tycoon', 'rummikub', 'trekking', 'namiji'].includes(game) ? Number(data.get('maxPlayers') || 2) : 2;
      const name = String(data.get('name') || '').trim();
      if (data.get('savePreset')) {
        globalThis.GameProfile?.savePreset({ game, maxPlayers, roomName: name });
      }
      await multiplayer.createRoom({ game, maxPlayers, name, playerName });
    }
    dialog.close();
  } catch (error) {
    feedback.textContent = error.message || 'Could not connect to the multiplayer server.';
  } finally {
    submitButton.disabled = false;
  }
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Offline play unavailable', error));
  });
}

// Local Player Profile & Stats UI
(() => {
  const profileApi = globalThis.GameProfile;
  if (!profileApi) return;

  const esc = (text) => String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const trigger = document.querySelector('#profile-trigger');
  const openStatsBtn = document.querySelector('#bento-open-stats');
  const profileDialog = document.querySelector('#profile-dialog');
  const profileCharm = document.querySelector('#profile-charm');
  const profileForm = document.querySelector('#profile-form');
  const nameInput = document.querySelector('#profile-name');
  const avatarGrid = document.querySelector('#profile-avatar-grid');
  const tokenSelect = document.querySelector('#profile-token');
  const playersSelect = document.querySelector('#profile-players');
  const soundToggle = document.querySelector('#profile-sound-toggle');
  const profileFeedback = document.querySelector('#profile-feedback');
  const statsContainer = document.querySelector('#profile-stats-content');
  const inlineNameInput = document.querySelector('#inline-player-name');
  const bentoEyebrow = document.querySelector('#bento-stats-eyebrow');
  const bentoStatRow = document.querySelector('#bento-stat-row');
  const resumeBar = document.querySelector('#resume-bar');
  const socialDashboard = document.querySelector('#social-dashboard');
  const tabs = [...document.querySelectorAll('[data-profile-tab]')];
  const panels = {
    profile: document.querySelector('#panel-profile'),
    stats: document.querySelector('#panel-stats'),
  };

  let selectedAvatar = profileApi.AVATARS[0];
  let lastAutoFilledName = '';
  let confirmClearStats = false;

  function formatWhen(ts) {
    if (!ts) return '';
    const diff = Date.now() - ts;
    if (diff < 60_000) return 'Just now';
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
    try {
      return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  }

  function populateTokenOptions() {
    if (!tokenSelect) return;
    const tokens = globalThis.TycoonRules?.TYCOON_TOKENS || [];
    tokenSelect.innerHTML = `<option value="">No preference (pick each match)</option>` +
      tokens.map((t) => `<option value="${esc(t.id)}">${esc(t.icon)} ${esc(t.label)}</option>`).join('');
  }

  function renderAvatarGrid() {
    if (!avatarGrid) return;
    avatarGrid.innerHTML = profileApi.AVATARS.map((emoji) => `
      <button type="button" class="avatar-choice${emoji === selectedAvatar ? ' is-selected' : ''}" role="radio" aria-checked="${emoji === selectedAvatar}" data-avatar="${esc(emoji)}" aria-label="Avatar ${esc(emoji)}">${esc(emoji)}</button>
    `).join('');
  }

  function syncSoundToggle() {
    if (!soundToggle || !globalThis.GameSfx) return;
    const muted = GameSfx.isMuted();
    soundToggle.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
    soundToggle.setAttribute('aria-pressed', String(!muted));
  }

  function renderChrome(profile) {
    const stats = profileApi.summary();
    if (trigger) {
      const avatarEl = trigger.querySelector('.profile-pill-avatar');
      const nameEl = trigger.querySelector('.profile-pill-name');
      if (avatarEl) avatarEl.textContent = profile.avatar;
      if (nameEl) nameEl.textContent = profile.name || 'Profile';
    }
    if (inlineNameInput) {
      if (!inlineNameInput.value || inlineNameInput.value === lastAutoFilledName) {
        inlineNameInput.value = profile.name || '';
        lastAutoFilledName = profile.name || '';
      }
    }
    if (bentoEyebrow && bentoStatRow) {
      if (stats.played > 0) {
        const who = profile.name ? `${profile.avatar} ${profile.name}` : `${profile.avatar} YOUR RECORD`;
        bentoEyebrow.textContent = who.toUpperCase();
        bentoStatRow.innerHTML = `
          <div class="stat-item"><strong>${stats.played}</strong><span>${stats.played === 1 ? 'Match played' : 'Matches played'}</span></div>
          <div class="stat-item"><strong>${stats.wins}</strong><span>${stats.winRate}% win rate</span></div>
          <div class="stat-item"><strong>${stats.bestStreak}</strong><span>Best streak</span></div>`;
      } else {
        bentoEyebrow.textContent = profile.name ? `WELCOME, ${profile.name.toUpperCase()}` : 'THE LOUNGE';
        bentoStatRow.innerHTML = `
          <div class="stat-item"><strong>8</strong><span>Games</span></div>
          <div class="stat-item"><strong>2–5</strong><span>Players live</span></div>
          <div class="stat-item"><strong>0s</strong><span>Account setup</span></div>`;
      }
    }
  }

  function renderStatsPanel() {
    if (!statsContainer) return;
    const s = profileApi.summary();
    const gameRows = s.byGame.map((g) => `
      <div class="pstat-game-row">
        <span class="pstat-game-name">${esc(g.name)}</span>
        <span class="pstat-game-record">
          <strong class="pstat-w">${g.wins}W</strong>
          <span class="pstat-l">${g.losses}L</span>
          ${g.draws ? `<span class="pstat-d">${g.draws}D</span>` : ''}
        </span>
      </div>`).join('');

    const h2hHtml = s.opponents.length
      ? `<div class="pstat-section">
          <h3>Head-to-Head (Online)</h3>
          <div class="pstat-list">${s.opponents.slice(0, 6).map((opp) => `
            <div class="pstat-h2h-row">
              <span>${esc(opp.name)}</span>
              <span class="pstat-game-record"><strong class="pstat-w">${opp.wins}W</strong> <span class="pstat-l">${opp.losses}L</span>${opp.draws ? ` <span class="pstat-d">${opp.draws}D</span>` : ''}</span>
            </div>`).join('')}
          </div>
        </div>`
      : '';

    const historyHtml = s.history.length
      ? `<div class="pstat-section">
          <h3>Recent Matches</h3>
          <ul class="pstat-history">${s.history.slice(0, 12).map((item) => `
            <li class="pstat-history-item">
              <div class="pstat-history-main">
                <span class="pstat-badge pstat-badge-${item.outcome}">${item.outcome === 'win' ? 'Win' : item.outcome === 'loss' ? 'Loss' : 'Draw'}</span>
                <strong>${esc(profileApi.GAME_META[item.game]?.name || item.game)}</strong>
                <span class="pstat-mode">${item.mode === 'online' ? 'Online' : 'Local'}</span>
              </div>
              <div class="pstat-history-sub">
                <span>${esc(item.summary || item.players.join(' vs '))}</span>
                <span>${esc(formatWhen(item.ts))}</span>
              </div>
            </li>`).join('')}
          </ul>
        </div>`
      : `<p class="pstat-empty">Finish any local or online match to start tracking your record and match history.</p>`;

    statsContainer.innerHTML = `
      <div class="pstat-kpis">
        <div class="pstat-kpi"><strong>${s.played}</strong><span>Played</span></div>
        <div class="pstat-kpi"><strong>${s.wins}</strong><span>Wins</span></div>
        <div class="pstat-kpi"><strong>${s.winRate}%</strong><span>Win rate</span></div>
        <div class="pstat-kpi"><strong>${s.bestStreak}</strong><span>Best streak</span></div>
      </div>
      <div class="pstat-section">
        <h3>By Game</h3>
        <div class="pstat-games">${gameRows}</div>
      </div>
      ${h2hHtml}
      ${historyHtml}
      ${s.played > 0 ? `<div class="pstat-footer"><button type="button" class="button button-outline pstat-reset" id="profile-clear-stats">${confirmClearStats ? 'Tap again to confirm reset' : 'Reset stats & history'}</button></div>` : ''}
    `;
  }

  function switchTab(tabName) {
    confirmClearStats = false;
    for (const tab of tabs) {
      const active = tab.dataset.profileTab === tabName;
      tab.setAttribute('aria-selected', String(active));
    }
    for (const [key, panel] of Object.entries(panels)) {
      if (panel) panel.hidden = key !== tabName;
    }
    if (tabName === 'stats') renderStatsPanel();
  }

  function syncCharm(nameValue) {
    const active = String(nameValue || '').trim() === 'zachary';
    if (profileCharm) profileCharm.hidden = !active;
    profileDialog?.classList.toggle('has-charm', active);
  }

  function openProfileDialog(initialTab = 'profile') {
    if (!profileDialog) return;
    const p = profileApi.load();
    selectedAvatar = p.avatar;
    if (nameInput) nameInput.value = p.name;
    syncCharm(p.name);
    populateTokenOptions();
    if (tokenSelect) tokenSelect.value = p.favoriteToken || '';
    if (playersSelect) playersSelect.value = String(p.preferredPlayers || 2);
    if (profileFeedback) profileFeedback.textContent = '';
    renderAvatarGrid();
    syncSoundToggle();
    switchTab(initialTab);
    if (!profileDialog.open) profileDialog.showModal();
  }

  trigger?.addEventListener('click', () => openProfileDialog('profile'));
  openStatsBtn?.addEventListener('click', () => openProfileDialog('stats'));
  for (const tab of tabs) {
    tab.addEventListener('click', () => switchTab(tab.dataset.profileTab));
  }

  avatarGrid?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-avatar]');
    if (!btn) return;
    selectedAvatar = btn.dataset.avatar;
    renderAvatarGrid();
  });

  soundToggle?.addEventListener('click', () => {
    globalThis.GameSfx?.toggleMute();
    syncSoundToggle();
  });

  nameInput?.addEventListener('input', () => syncCharm(nameInput.value));

  profileForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const saved = profileApi.update({
      name: nameInput?.value || '',
      avatar: selectedAvatar,
      favoriteToken: tokenSelect?.value || '',
      preferredPlayers: Number(playersSelect?.value || 2),
    });
    syncCharm(saved.name);
    if (profileFeedback) {
      profileFeedback.textContent = 'Saved!';
      setTimeout(() => { if (profileFeedback.textContent === 'Saved!') profileFeedback.textContent = ''; }, 1800);
    }
  });

  statsContainer?.addEventListener('click', (event) => {
    const resetBtn = event.target.closest('#profile-clear-stats');
    if (!resetBtn) return;
    if (!confirmClearStats) {
      confirmClearStats = true;
      renderStatsPanel();
      return;
    }
    confirmClearStats = false;
    profileApi.clearStats();
    renderStatsPanel();
  });

  function renderSocial(profile) {
    const s = profileApi.summary();
    const rooms = s.activeRooms || [];
    const presets = s.presets || [];
    const opponents = s.opponents || [];

    if (resumeBar) {
      if (rooms.length) {
        const top = rooms[0];
        const gameName = profileApi.GAME_META[top.game]?.name || top.game;
        const playersText = top.players.length ? top.players.join(', ') : `Seat ${top.seat}`;
        resumeBar.hidden = false;
        resumeBar.innerHTML = `
          <div class="resume-bar-info">
            <span class="resume-dot" aria-hidden="true"></span>
            <div>
              <strong>Active table · ${esc(gameName)}${top.roomName && top.roomName !== gameName ? ` (${esc(top.roomName)})` : ''}</strong>
              <span>Code <code>${esc(top.code)}</code> · ${esc(playersText)} · ${top.ready ? 'In progress' : 'Waiting for players'}</span>
            </div>
          </div>
          <div class="resume-bar-actions">
            <button type="button" class="button button-primary resume-btn" data-rejoin-room="${esc(top.code)}">Rejoin table →</button>
            <button type="button" class="icon-button resume-dismiss" data-dismiss-room="${esc(top.code)}" aria-label="Dismiss active room ${esc(top.code)}">×</button>
          </div>`;
      } else {
        resumeBar.hidden = true;
        resumeBar.innerHTML = '';
      }
    }

    if (!socialDashboard) return;
    const cards = [];

    if (rooms.length) {
      cards.push(`
        <article class="social-card">
          <div class="social-card-head">
            <div><p class="eyebrow social-eyebrow">LIVE TABLES</p><h3>Active rooms</h3></div>
            <span class="social-count">${rooms.length}</span>
          </div>
          <ul class="social-list">
            ${rooms.map((r) => {
              const gName = profileApi.GAME_META[r.game]?.name || r.game;
              const roster = r.players.length ? r.players.join(' · ') : `Seat ${r.seat}`;
              return `<li class="social-row">
                <div class="social-row-main">
                  <div class="social-row-title"><strong>${esc(gName)}</strong><code class="social-code">${esc(r.code)}</code></div>
                  <span class="social-row-sub">${esc(roster)} · ${r.ready ? 'Live' : 'Waiting'}</span>
                </div>
                <div class="social-row-actions">
                  <button type="button" class="button button-primary social-btn" data-rejoin-room="${esc(r.code)}">Rejoin</button>
                  <button type="button" class="button button-outline social-btn" data-copy-room="${esc(r.code)}" aria-label="Copy invite link for ${esc(r.code)}">Invite</button>
                  <button type="button" class="icon-button social-x" data-dismiss-room="${esc(r.code)}" aria-label="Remove room ${esc(r.code)}">×</button>
                </div>
              </li>`;
            }).join('')}
          </ul>
          <p class="social-feedback" id="social-rooms-feedback" role="status"></p>
        </article>`);
    }

    if (presets.length) {
      cards.push(`
        <article class="social-card">
          <div class="social-card-head">
            <div><p class="eyebrow social-eyebrow">ONE-TAP HOST</p><h3>Room presets</h3></div>
            <span class="social-count">${presets.length}</span>
          </div>
          <ul class="social-list">
            ${presets.map((p) => {
              const gName = profileApi.GAME_META[p.game]?.name || p.game;
              return `<li class="social-row">
                <div class="social-row-main">
                  <div class="social-row-title"><strong>${esc(p.label)}</strong></div>
                  <span class="social-row-sub">${esc(gName)} · ${p.maxPlayers} players</span>
                </div>
                <div class="social-row-actions">
                  <button type="button" class="button button-outline social-btn" data-launch-preset="${esc(p.id)}">Host →</button>
                  <button type="button" class="icon-button social-x" data-remove-preset="${esc(p.id)}" aria-label="Remove preset ${esc(p.label)}">×</button>
                </div>
              </li>`;
            }).join('')}
          </ul>
          <p class="social-feedback" id="social-presets-feedback" role="status"></p>
        </article>`);
    }

    if (opponents.length) {
      cards.push(`
        <article class="social-card">
          <div class="social-card-head">
            <div><p class="eyebrow social-eyebrow">PLAYERS YOU’VE MET</p><h3>Friends &amp; recent opponents</h3></div>
            <span class="social-count">${opponents.length}</span>
          </div>
          <ul class="social-list">
            ${opponents.slice(0, 8).map((opp) => {
              const lastGameName = opp.lastGame ? (profileApi.GAME_META[opp.lastGame]?.name || opp.lastGame) : '';
              return `<li class="social-row">
                <div class="social-row-main">
                  <div class="social-row-title">
                    <button type="button" class="star-btn${opp.favorite ? ' is-fav' : ''}" data-star-opponent="${esc(opp.name)}" aria-pressed="${opp.favorite}" aria-label="${opp.favorite ? 'Unpin' : 'Pin'} ${esc(opp.name)}">${opp.favorite ? '★' : '☆'}</button>
                    <strong>${esc(opp.name)}</strong>
                    <span class="pstat-game-record"><strong class="pstat-w">${opp.wins}W</strong> <span class="pstat-l">${opp.losses}L</span>${opp.draws ? ` <span class="pstat-d">${opp.draws}D</span>` : ''}</span>
                  </div>
                  <span class="social-row-sub">${lastGameName ? `Last: ${esc(lastGameName)} · ` : ''}${esc(formatWhen(opp.lastPlayed))}</span>
                </div>
                <div class="social-row-actions">
                  <button type="button" class="button button-outline social-btn" data-rematch-opponent="${esc(opp.name)}" data-rematch-game="${esc(opp.lastGame || 'rummikub')}">Play again →</button>
                </div>
              </li>`;
            }).join('')}
          </ul>
        </article>`);
    }

    if (cards.length) {
      socialDashboard.hidden = false;
      socialDashboard.innerHTML = cards.join('');
    } else {
      socialDashboard.hidden = true;
      socialDashboard.innerHTML = '';
    }
  }

  async function refreshActiveRooms() {
    const rooms = profileApi.load().activeRooms || [];
    if (!rooms.length) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') {
      profileApi.pruneActiveRooms({});
      return;
    }
    try {
      const codes = rooms.map((r) => r.code).join(',');
      const res = await fetch(`/api/rooms/status?codes=${encodeURIComponent(codes)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.rooms) profileApi.pruneActiveRooms(data.rooms);
    } catch {
      /* offline or transient error: keep local rooms until TTL */
    }
  }

  async function handleSocialClick(event) {
    const rejoinBtn = event.target.closest('[data-rejoin-room]');
    if (rejoinBtn) {
      const code = rejoinBtn.dataset.rejoinRoom;
      const mp = globalThis.BoardGameMultiplayer;
      if (!mp?.isAvailable()) return;
      rejoinBtn.disabled = true;
      try {
        await mp.joinRoom({ code, playerName: profileApi.load().name || '' });
      } catch (err) {
        const fb = document.querySelector('#social-rooms-feedback');
        if (fb) fb.textContent = err.message || 'Could not rejoin that room.';
        refreshActiveRooms();
      } finally {
        rejoinBtn.disabled = false;
      }
      return;
    }

    const copyBtn = event.target.closest('[data-copy-room]');
    if (copyBtn) {
      const code = copyBtn.dataset.copyRoom;
      const inviteUrl = `${location.origin}/?room=${code}`;
      try {
        await navigator.clipboard.writeText(inviteUrl);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = 'Invite'; }, 1600);
      } catch {
        const fb = document.querySelector('#social-rooms-feedback');
        if (fb) fb.textContent = `Invite link: ${inviteUrl}`;
      }
      return;
    }

    const dismissBtn = event.target.closest('[data-dismiss-room]');
    if (dismissBtn) {
      profileApi.removeActiveRoom(dismissBtn.dataset.dismissRoom);
      return;
    }

    const launchBtn = event.target.closest('[data-launch-preset]');
    if (launchBtn) {
      const preset = (profileApi.load().presets || []).find((p) => p.id === launchBtn.dataset.launchPreset);
      const mp = globalThis.BoardGameMultiplayer;
      if (!preset || !mp?.isAvailable()) return;
      launchBtn.disabled = true;
      try {
        await mp.createRoom({
          game: preset.game,
          maxPlayers: preset.maxPlayers,
          name: preset.roomName || preset.label,
          playerName: profileApi.load().name || '',
        });
      } catch (err) {
        const fb = document.querySelector('#social-presets-feedback');
        if (fb) fb.textContent = err.message || 'Could not create room.';
      } finally {
        launchBtn.disabled = false;
      }
      return;
    }

    const removePresetBtn = event.target.closest('[data-remove-preset]');
    if (removePresetBtn) {
      profileApi.removePreset(removePresetBtn.dataset.removePreset);
      return;
    }

    const starBtn = event.target.closest('[data-star-opponent]');
    if (starBtn) {
      profileApi.toggleFavoriteOpponent(starBtn.dataset.starOpponent);
      return;
    }

    const rematchBtn = event.target.closest('[data-rematch-opponent]');
    if (rematchBtn) {
      const opp = rematchBtn.dataset.rematchOpponent;
      const game = rematchBtn.dataset.rematchGame || 'rummikub';
      const myName = profileApi.load().name;
      openRoomModal('create', {
        game,
        name: myName ? `${myName} vs ${opp}` : `Rematch with ${opp}`,
      });
    }
  }

  resumeBar?.addEventListener('click', handleSocialClick);
  socialDashboard?.addEventListener('click', handleSocialClick);
  window.addEventListener('bored-games:surface-closed', refreshActiveRooms);

  profileApi.subscribe((updated) => {
    renderChrome(updated);
    renderSocial(updated);
    if (profileDialog?.open && panels.stats && !panels.stats.hidden) {
      renderStatsPanel();
    }
  });

  const initial = profileApi.load();
  renderChrome(initial);
  renderSocial(initial);
  refreshActiveRooms();
})();
