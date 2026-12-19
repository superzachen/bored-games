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
    tagline: '106 tiles, 30-pt meld, runs, groups & wooden rack.',
    categories: ['Strategy', 'Classics', 'Party'],
    players: '2–4',
    time: '20–40m',
    accent: '#fbbf24',
    emblem: `<g fill="none" stroke="currentColor" stroke-width="1.6" font-family="system-ui,sans-serif" font-weight="800" font-size="12" text-anchor="middle"><rect x="6" y="12" width="16" height="24" rx="3" transform="rotate(-7 14 24)"/><text x="14" y="28" fill="currentColor" stroke="none" transform="rotate(-7 14 24)">10</text><rect x="22" y="11" width="17" height="25" rx="3" fill="#10131c" transform="rotate(6 30 23)"/><text x="30" y="28" fill="currentColor" stroke="none" transform="rotate(6 30 23)">11</text></g>`,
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

for (const button of document.querySelectorAll('[data-room]')) {
  button.addEventListener('click', () => {
    roomAction = button.dataset.room;
    const joining = roomAction === 'join';
    document.querySelector('#room-title').textContent = joining ? 'Join with a code' : 'Create a private room';
    document.querySelector('#room-description').textContent = joining
      ? 'Enter the 6-character code from your friend to join their table.'
      : 'Pick a game, start a live table, and share the room code or invite link.';
    document.querySelector('#room-submit').textContent = joining ? 'Join room' : 'Create room';
    fields.innerHTML = joining
      ? `<label for="room-code">Room code</label><input id="room-code" name="code" type="text" required pattern="[A-Za-z0-9]{6}" title="Enter 6 letters or numbers" placeholder="ABC123" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" autofocus><label for="player-name">Your name (optional)</label><input id="player-name" name="playerName" type="text" maxlength="24" placeholder="Player 2">`
      : `<label for="room-game">Game</label><select id="room-game" name="game" autofocus><option value="rummikub">Rummikub (2–4 players)</option><option value="tycoon">City Tycoon (2–4 players)</option><option value="four">Four in a Row (2 players)</option><option value="chess">Chess (2 players)</option><option value="checkers">Checkers (2 players)</option><option value="words">Word Tiles (2–4 players)</option></select><div id="room-players-wrap"><label for="room-players">Players</label><select id="room-players" name="maxPlayers"><option value="2">2 players</option><option value="3">3 players</option><option value="4">4 players</option></select></div><label for="room-name">Room name (optional)</label><input id="room-name" name="name" type="text" maxlength="40" placeholder="Friday game night"><label for="player-name">Your name (optional)</label><input id="player-name" name="playerName" type="text" maxlength="24" placeholder="Player 1">`;
    if (!joining) {
      const gameSelect = fields.querySelector('#room-game');
      const playersWrap = fields.querySelector('#room-players-wrap');
      const syncPlayers = () => {
        playersWrap.hidden = !['words', 'tycoon', 'rummikub'].includes(gameSelect.value);
      };
      gameSelect.addEventListener('change', syncPlayers);
      syncPlayers();
    }
    feedback.textContent = '';
    dialog.showModal();
  });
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
  submitButton.disabled = true;
  feedback.textContent = roomAction === 'join' ? 'Joining room…' : 'Creating room…';
  try {
    if (roomAction === 'join') {
      const code = String(data.get('code') || '').trim().toUpperCase();
      await multiplayer.joinRoom({ code, playerName });
    } else {
      const game = String(data.get('game') || 'rummikub');
      const maxPlayers = ['words', 'tycoon', 'rummikub'].includes(game) ? Number(data.get('maxPlayers') || 2) : 2;
      const name = String(data.get('name') || '').trim();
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
