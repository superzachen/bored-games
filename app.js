const games = [
  { name: 'Chess', categories: ['Strategy', 'Classics'], players: '2', time: '15–60 min', bg: '#303d2b', ink: '#d2f992', art: `<g transform="translate(110 63) rotate(-18)"><rect x="-47" y="-43" width="93" height="85" rx="8" fill="#1f2b20" stroke="currentColor" stroke-opacity=".45"/><path d="M-39-35h20v20h-20zm40 0h20v20H1zm-20 20H1V5h-20zm40 0h20V5H21zM-39 5h20v20h-20zM1 5h20v20H1zm-20 20H1v10h-20zm40 0h20v10H21z" fill="currentColor" opacity=".2"/></g><path d="M134 102h52l4-8-8-6c-1-16-4-43-27-48l-13-10 2 13-18 25 8 7 19-8-5 13-11 10z" fill="currentColor" stroke="#253521" stroke-width="3" stroke-linejoin="round"/><circle cx="149" cy="53" r="3" fill="#253521"/><path d="M139 90h43" stroke="#253521" stroke-width="3"/>` },
  { name: 'Checkers', categories: ['Classics', 'Strategy'], players: '2', time: '10–25 min', bg: '#492d32', ink: '#ffab9b', art: `<g transform="translate(133 64) rotate(-14)"><rect x="-51" y="-37" width="102" height="74" rx="6" fill="#2e2125" stroke="currentColor" stroke-opacity=".65"/><path d="M-42-29h21v19h-21zm42 0h21v19H0zm-21 19H0V9h-21zm42 0h21V9H21zM-42 9h21v20h-21zM0 9h21v20H0z" fill="currentColor" opacity=".32"/></g><g stroke="#55272d" stroke-width="2"><ellipse cx="105" cy="72" rx="25" ry="14" fill="#bf605a"/><ellipse cx="105" cy="66" rx="25" ry="14" fill="currentColor"/><ellipse cx="105" cy="66" rx="16" ry="8" fill="none"/><ellipse cx="164" cy="87" rx="26" ry="14" fill="#bc5b56"/><ellipse cx="164" cy="80" rx="26" ry="14" fill="currentColor"/><ellipse cx="164" cy="80" rx="17" ry="8" fill="none"/></g>` },
  { name: 'Four in a Row', categories: ['Strategy'], players: '2', time: '5–10 min', bg: '#293653', ink: '#9ebeff', art: `<g transform="translate(130 65) rotate(9)"><rect x="-53" y="-40" width="106" height="80" rx="9" fill="currentColor" stroke="#222f4b" stroke-width="3"/><g fill="#334876"><circle cx="-35" cy="-24" r="8"/><circle cx="-12" cy="-24" r="8"/><circle cx="12" cy="-24" r="8"/><circle cx="35" cy="-24" r="8"/><circle cx="-35" cy="0" r="8"/><circle cx="-12" cy="0" r="8"/><circle cx="12" cy="0" r="8"/><circle cx="35" cy="0" r="8"/><circle cx="-35" cy="24" r="8"/><circle cx="-12" cy="24" r="8"/><circle cx="12" cy="24" r="8"/><circle cx="35" cy="24" r="8"/></g><g fill="#fbd57e"><circle cx="-35" cy="24" r="6.5"/><circle cx="-12" cy="0" r="6.5"/><circle cx="12" cy="-24" r="6.5"/></g><g fill="#ffa396"><circle cx="12" cy="24" r="6.5"/><circle cx="35" cy="24" r="6.5"/><circle cx="12" cy="0" r="6.5"/></g></g>` },
  { name: 'Word Tiles', categories: ['Party'], players: '2–4', time: '20–45 min', bg: '#413050', ink: '#ddbbfc', art: `<g stroke="#342840" stroke-width="2.5" font-family="system-ui,sans-serif" font-weight="850" font-size="26" text-anchor="middle"><g transform="translate(93 64) rotate(-18)"><rect x="-22" y="-22" width="44" height="50" rx="6" fill="#8063a7"/><rect x="-22" y="-22" width="44" height="44" rx="6" fill="currentColor"/><text y="9" fill="#392849" stroke="none">P</text></g><g transform="translate(135 52) rotate(8)"><rect x="-22" y="-22" width="44" height="50" rx="6" fill="#8063a7"/><rect x="-22" y="-22" width="44" height="44" rx="6" fill="currentColor"/><text y="9" fill="#392849" stroke="none">L</text></g><g transform="translate(172 77) rotate(19)"><rect x="-22" y="-22" width="44" height="50" rx="6" fill="#8063a7"/><rect x="-22" y="-22" width="44" height="44" rx="6" fill="currentColor"/><text y="9" fill="#392849" stroke="none">A</text></g></g>` },
  { name: 'City Tycoon', categories: ['Strategy', 'Party', 'Classics'], players: '2–4', time: '15–30 min', bg: '#223b37', ink: '#8ef0c4', art: `<g transform="translate(112 66) rotate(-12)" stroke="#162825" stroke-width="2.5"><rect x="-34" y="-42" width="68" height="84" rx="7" fill="#f1f7ed"/><rect x="-28" y="-36" width="56" height="18" rx="3" fill="currentColor"/><path d="M-24-4h48M-24 10h34M-24 24h42" stroke="#2d4741" stroke-width="3" stroke-linecap="round"/></g><g transform="translate(168 74) rotate(10)" stroke="#162825" stroke-width="2.5" stroke-linejoin="round"><path d="M-24 4 0-18 24 4v26h-48z" fill="#ffd378"/><rect x="-7" y="12" width="14" height="18" fill="#2d4741"/></g>` },
  { name: 'Rummikub', categories: ['Strategy', 'Classics', 'Party'], players: '2–4', time: '20–40 min', bg: '#3e2e23', ink: '#ffd98e', art: `<g stroke="#291d15" stroke-width="2.5" font-family="system-ui,sans-serif" font-weight="900" font-size="25" text-anchor="middle"><g transform="translate(76 68) rotate(-14)"><rect x="-21" y="-30" width="42" height="60" rx="7" fill="#d7cbb6"/><rect x="-21" y="-30" width="42" height="54" rx="7" fill="#f8f3e8"/><text y="4" fill="#d93829" stroke="none">10</text><circle cy="15" r="2.5" fill="#d93829" stroke="none"/></g><g transform="translate(128 58) rotate(2)"><rect x="-21" y="-30" width="42" height="60" rx="7" fill="#d7cbb6"/><rect x="-21" y="-30" width="42" height="54" rx="7" fill="#f8f3e8"/><text y="4" fill="#1d68c4" stroke="none">11</text><circle cy="15" r="2.5" fill="#1d68c4" stroke="none"/></g><g transform="translate(180 71) rotate(14)"><rect x="-21" y="-30" width="42" height="60" rx="7" fill="#d7cbb6"/><rect x="-21" y="-30" width="42" height="54" rx="7" fill="#f8f3e8"/><text y="4" fill="#d4820a" stroke="none">12</text><circle cy="15" r="2.5" fill="#d4820a" stroke="none"/></g></g>` },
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
    `${game.name} ${game.categories.join(' ')}`.toLowerCase().includes(query)
  ));
  // Card markup comes only from the static game catalog, never the search input.
  gameGrid.innerHTML = matches.map((game) => `
    <article class="game-card">
      <div class="game-art" style="--art-bg:${game.bg};--art-ink:${game.ink}">
        <svg viewBox="0 0 260 130" aria-hidden="true">${game.art}</svg>
        <span class="badge">Online &amp; local</span>
      </div>
      <div class="game-info">
        <h3>${game.name}</h3><p class="game-category">${game.categories[0]}</p>
        <div class="game-meta"><span>${icon('people')}${game.players} players</span><span>${icon('clock')}${game.time}</span></div>
        <button type="button" class="button button-primary game-launch" data-game="${games.indexOf(game)}" aria-label="Play ${game.name}">Play now <span aria-hidden="true">→</span></button>
      </div>
    </article>`).join('');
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
      : `<label for="room-game">Game</label><select id="room-game" name="game" autofocus><option value="four">Four in a Row (2 players)</option><option value="chess">Chess (2 players)</option><option value="checkers">Checkers (2 players)</option><option value="words">Word Tiles (2–4 players)</option><option value="tycoon">City Tycoon (2–4 players)</option><option value="rummikub">Rummikub (2–4 players)</option></select><div id="room-players-wrap" hidden><label for="room-players">Players</label><select id="room-players" name="maxPlayers"><option value="2">2 players</option><option value="3">3 players</option><option value="4">4 players</option></select></div><label for="room-name">Room name (optional)</label><input id="room-name" name="name" type="text" maxlength="40" placeholder="Friday game night"><label for="player-name">Your name (optional)</label><input id="player-name" name="playerName" type="text" maxlength="24" placeholder="Player 1">`;
    if (!joining) {
      const gameSelect = fields.querySelector('#room-game');
      const playersWrap = fields.querySelector('#room-players-wrap');
      gameSelect.addEventListener('change', () => {
        playersWrap.hidden = !['words', 'tycoon', 'rummikub'].includes(gameSelect.value);
      });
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
      const game = String(data.get('game') || 'four');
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
