(() => {
  const { nodes, regions } = TrekkingMap;
  const R = TrekkingRules;
  const { TREK, SOUVENIRS, JOURNEYS, TOURS, SET_POINTS } = R;
  const { PAWNS } = TrekkingCanvas;
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const sfx = name => GameSfx.play(name);
  const icons = {
    b: '<path d="M2 6q2 2 4 0t4 0 4 0 4 0m-16 4q2 2 4 0t4 0 4 0 4 0m-16 4q2 2 4 0t4 0 4 0 4 0"/>',
    g: '<path d="m2 16 7-12 6 9m-8-5 2 2 2-2m4 8v-6m-3 5 3-5 3 5M2 16h10"/>',
    p: '<path d="M3 4h14v3H3zM4 16h12v2H4zM7 7v9m3-9v9m3-9v9"/>',
    r: '<path d="M2 7h4l2-3h4l2 3h4v10H2z"/><circle cx="10" cy="12" r="3.1"/>',
    y: '<circle cx="10" cy="4" r="2"/><path d="M7 8h6l1 6h-3l2 4m-4-6-2 6m0-10-3 5m12-7v12"/>',
  };
  const glyph = color => `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[color]}</svg>`;
  const pip = (color, mark) => {
    const title = TREK[color].icon + (mark ? ` · ${mark}` : '');
    return `<span role="img" aria-label="${title}" title="${title}" class="trek-pip${mark ? ' marked' : ''}" style="--ink:${TREK[color].hex}">${glyph(color)}${mark ? `<i aria-hidden="true" class="${mark === 'Missing' ? 'missing' : ''}">${mark === 'Missing' ? '·' : '✓'}</i>` : ''}</span>`;
  };
  const trekFace = c => `<span class="trek-face" aria-hidden="true" style="--ink:${TREK[c.color].hex}"><span class="trek-corner">${c.value}</span><span class="trek-emblem">${glyph(c.color)}</span><span class="trek-corner opposite">${c.value}</span><span class="trek-ticket-type">${TREK[c.color].icon}</span></span>`;
  const cube = color => `<span class="trek-cube" aria-hidden="true" style="--cube:${SOUVENIRS[color].hex}"></span>`;
  const button = (label, act, { disabled = false, primary = false, data = '', aria = '', pressed } = {}) =>
    `<button type="button" class="button button-${primary ? 'primary' : 'outline'}" data-act="${act}"${data ? ' ' + data : ''}${aria ? ` aria-label="${esc(aria)}"` : ''}${pressed != null ? ` aria-pressed="${pressed}"` : ''}${disabled ? ' disabled' : ''}>${label}</button>`;
  const actionLabel = c => `${TREK[c.color].name} ${TREK[c.color].icon} ${c.value}`;
  const stepText = step => step.tour ? `Take a Tour for ${step.tour === 1 ? 'one fewer icon' : 'two fewer icons'}.`
    : step.token ? `Gain a ${step.token} VP token.` : step.blind ? `Draw ${step.blind} cards from the deck.`
      : step.swap ? 'Swap locations with another traveler.' : step.recolor ? 'Move a cube to a different suitcase row. It now counts as the new color.'
        : step.collect ? 'Take any one cube from your region.' : step.walk ? `Move up to ${step.walk} legs.`
          : ({ any: 'Move to any location.', empty: 'Move to any location with no cube.', airport: 'Move to any airport.', regional: 'Move to the airport in your region.' })[step.jump];

  // Original miniature travel-poster scenes. The scene family and colors vary by destination.
  const scenery = {
    peak: '<path fill="#364d62" d="M0 94 48 44l25 16 45-47 42 58 18-15 42 38v16H0z"/><path fill="#f4e4cd" d="m96 38 22-25 26 37-21-9-9 7-8-8zM40 51l8-7 17 13-13-1-9 3z"/>',
    geyser: '<path fill="#39636d" d="M0 88q34-18 62-10 27 8 57-2 54-17 101 10v24H0z"/><path fill="#f5ecd6" d="M88 89q30-24 21-40-11-18 2-32 14 8 7 20 6 11 12 18 12 15-18 34z"/>',
    canyon: '<path fill="#ab644d" d="M0 57h58l15 16h43l16-31h43l15 16h30v52H0z"/><path fill="#e5af79" d="M0 65h53l14 17h52l18-31h37l16 17h30v9h-31l-17-15h-27l-20 31H58L45 76H0z"/>',
    falls: '<path fill="#496456" d="M0 65h52l31-15h77l25 12h35v48H0z"/><path fill="#dbe8da" d="M83 51h77l-8 50h-9l2-43-14 1-6 42-13 1 1-42-13 1-10 39H77z"/>',
    cliff: '<path fill="#596459" d="M0 60h71l13 10h42l13 18h38l43 16v6H0z"/><path fill="#b4b784" d="M0 60h71l13 10h42l9 13H81L62 70H0z"/>',
    island: '<path fill="#557e70" d="M0 91q27-40 52-24 39 6 54-20 33-17 59 16 16 0 55 25v22H0z"/><path fill="#f2d49d" d="M0 96q44-11 81-6t70-5 69 6v19H0z"/><path fill="#629e9c" d="M0 104q35-17 77-7 37 8 76-3 34-10 67 6v10H0z"/>',
    pyramid: '<path fill="#b88150" d="m7 94 71-61 56 61zm95 0 43-48 57 48z"/><path fill="#f7d09a" d="M7 94 78 33 59 94zm95 0 43-48-9 48z"/>',
    town: '<path fill="#9b6454" d="M21 94V65l18-15 19 16V54h12V38h14v20h18v18h16V58l18-17 20 17v14h10V50h14v14h17v30z"/><path stroke="#edce97" stroke-width="4" d="M35 69v12m40-15v17m59-17v14m46-6v12"/>',
    obelisk: '<path fill="#cad0ba" d="M96 94 101 37l8-15 7 15 5 57zM76 94h65v6H76z"/><path fill="#526f60" d="M0 88h64l-8 22H0zm151 0h69v22h-60z"/>',
    statue: '<path fill="#5b726d" d="M15 93q25-19 48-9 30 8 51-5 33 7 49-4 29 1 57 18v17H0z"/><circle cx="110" cy="38" r="7" fill="#d9d6b6"/><path fill="#d9d6b6" d="m65 48 39 2h12l39-2v8l-35 7v26h-21V63l-34-7z"/>',
    tower: '<path stroke="#595364" stroke-width="5" fill="none" d="M70 96q32-31 38-76 9 47 41 76M99 47h20m-29 18h38M80 81h59m-52 3q20-23 44 0"/>',
    temple: '<path fill="#786756" d="M28 92h165v7H28zm11-8h141v7H39zm7-33 65-24 64 24v8H46zM53 61h10v22H53zm24 0h10v22H77zm26 0h10v22h-10zm26 0h10v22h-10zm26 0h10v22h-10z"/>',
    amphi: '<path fill="#af795b" d="M23 53q92-44 174 3l-7 39H28z"/><path d="M28 66q88-30 165 1M29 82q88-22 161-1" stroke="#edbd87" stroke-width="3" fill="none"/><path d="M48 60v34m25-41v40m24-47v47m26-47v47m24-43v43m24-37v37" stroke="#eed1a2" stroke-width="5"/>',
    savanna: '<path fill="#7f7652" d="M0 83q81-26 124 0 25 9 96-8v35H0z"/><path fill="#373f37" d="M55 88V62L37 50H20q40-27 81 0H79L60 62l6 26zm77 4v-9l8-14 25-2 12 8 9-5v19h-6v-8l-8 3v10h-6V84h-23l-5 9z"/>',
    wall: '<path fill="#597968" d="M0 97 64 40l34 24 53-43 69 78v11H0z"/><path stroke="#dab685" stroke-width="7" fill="none" d="m28 88 37-27 39 12 44-40 35 32"/><path fill="#bf9564" d="M58 52h14v15H58zm84-26h14v15h-14z"/>',
    sails: '<path fill="#697b88" d="M0 92h220v18H0z"/><path fill="#eee1d1" d="M27 89q23-35 45-31L61 89zm35 0q25-53 67-62l-27 62zm42 0q24-49 58-47l-14 47zm47 0q24-32 42-24l-8 24z"/>',
  };
  const landmarks = {
    fis: '<path fill="#315e70" d="M0 90q51-17 100-6 63 7 120-9v35H0z"/><path fill="#7d5163" d="M0 87q29-15 62-11l84 2 74-14v26H0z"/><path fill="#f3d7a4" d="M23 85V54l15-22 15 22v14h13V54l15-25 16 25v7h28V38l23-28 23 28v24h15V46l14-17 14 17v35z"/><path fill="#985371" d="m20 54 18-24 18 24zm44 0 17-27 18 27zm59-16 25-30 25 30zm61 8 16-18 16 18z"/><path d="M36 61v9m44-10v9m59-19v17m13-17v17m47-14v12M104 74v9m12-9v9m10-9v9" stroke="#84625e" stroke-width="4"/><path fill="#587963" d="M0 88h220v7H0z"/>',
    sag: '<path fill="#896282" d="M0 80l28-15 19 12h112l17-8 44 12v29H0z"/><path fill="#e7b57c" d="M42 94V75l21-16v-9l5-26 6 26v11l8 5V39l5-22 6 22v20l8-2V40l9-29 9 29v16l7 2V34l7-21 7 21v32l8-1V48l6-21 5 21v12l19 12v22z"/><path fill="#995e61" d="M72 93V76l13-11 14 11v17zm34 0V74l15-12 17 12v19zm39 0V80l8-10 11 10v13z"/><path fill="#2d756d" d="M0 96L24 83l18 6 16 12 96-2 29-15 37 5v21H0z"/>',
    syd: '<path fill="#429aac" d="M0 76q47-10 94 1t126-1v34H0z"/><path fill="#c08960" d="M14 88l42-8h124l22 11-19 11H25z"/><path fill="#fff2d5" d="M28 87q16-33 46-38L58 88zm31 0q18-46 65-66L104 88zm45 1q19-43 55-51l-15 51zm41 0q20-30 46-30l-11 30z"/><path fill="#bcb7be" d="m58 88 16-39 5 38zm46 0 20-67 9 66zm40 0 15-51 10 51zm36 0 11-30 4 30z"/><path d="M0 103h58m110 1h31m-113-5h51" stroke="#a7ded3" stroke-width="2"/>',
    ban: '<path fill="#4f6067" d="M0 89 35 51l21 19 38-50 30 24 19-8 34 43 43-21v52H0z"/><path fill="#f3e5cb" d="m70 51 24-31 30 24 19-8 24 31-24-14-15 9-32-26-15 17z"/><path fill="#408485" d="M0 89q34-10 74 0 32 8 68-1 36-10 78 0v22H0z"/><path fill="#e0ca94" d="M0 87q29-10 51-4l-27 8H0zm158-4q34-12 62-8v15z"/><path fill="#273f3a" d="m28 71-8 21h5v7h6v-7h6zm164-2-9 24h6v6h6v-6h6z"/>',
    fuj: '<path fill="#6c668c" d="M0 96Q64 83 111 28q37 49 109 67v15H0z"/><path fill="#f9e9d5" d="M74 61q23-17 37-33 9 14 38 38l-22-8-4 9-13-15-10 8-8-5z"/><path fill="#397d75" d="M0 95q40-9 75-4t72-1 73-7v27H0z"/><path fill="none" stroke="#483938" stroke-width="3" d="M0 78Q20 62 35 32m-17 28L9 38m14 11 19-4"/><path fill="#d17679" d="M3 38q1-9 8-6 6 2 3 9zm24-8q-3-9 5-12 9-2 9 8l-6 8zm10 17q1-9 9-9 8 3 3 8l-8 5z"/>',
    taj: '<path fill="#f4dfb6" d="M38 93V42h6v51zm143 0V42h6v51zM55 92V62h25v-5q0-12 30-32 30 20 30 32v5h25v30z"/><path fill="#8b6c61" d="M101 92V73q9-15 18 0v19zm-32-7V71h6v14zm76 0V71h6v14z"/><path fill="#59908a" d="M107 94h6l33 16H74z"/>',
  };
  function poster(n) {
    const seed = [...n.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const sky = ['#38a6b1', '#46b182', '#8860bb', '#e87049', '#dc81a6', '#419ed4'][n.region];
    return `<svg viewBox="0 0 220 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sky-${n.id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="#f4ce96"/></linearGradient></defs><rect width="220" height="110" fill="url(#sky-${n.id})"/><circle cx="${34 + seed % 150}" cy="29" r="${14 + seed % 10}" fill="#fff0b4"/><path d="M6 39h52m-30 4h48m99-14h51m-58 5h38" stroke="#fff5d4" opacity=".55" fill="none"/><path d="M0 76q40-24 75-11l48-13 36 19 61-19v58H0z" fill="#526b67" opacity=".45"/>${landmarks[n.id] || scenery[n.art]}<path d="M0 103q27-5 53 0t53-1 54 0 60-2v10H0z" fill="#253c41" opacity=".65"/><path d="M0 106h220M10 100h36m23 3h31m41-4h28m11 2h33" stroke="#ffe4ad" opacity=".26"/></svg>`;
  }

  function mount(root) {
    root.innerHTML = `<header class="trek-header">
      <div><p class="eyebrow">BORED GAMES · 2020 FIRST EDITION</p><h2>Trekking the World</h2></div>
      <div class="trek-tools"><span data-part="room"></span>${button('Rules', 'help')}${button('Sound', 'sound', { pressed: true })}${document.fullscreenEnabled ? button('⛶', 'fullscreen', { aria: 'Toggle fullscreen' }) : ''}${button('Exit', 'exit')}</div>
    </header><section class="trek-guide" aria-label="What you can do">
      <div class="trek-turn"><p class="eyebrow">WHAT YOU CAN DO</p><strong data-part="turn" role="status" tabindex="-1"></strong>
        <div class="trek-position" data-part="position" role="status" hidden>
          <button type="button" class="trek-self-ping" data-act="ping-self" title="Ping your pawn on the map"><span aria-hidden="true">◎</span> <span data-part="selfPosition"></span></button>
          <span data-part="otherPosition"></span>
        </div>
      </div>
      <div class="trek-guide-play"><ol class="trek-phases" data-part="phases" aria-label="Turn phases"></ol><p data-part="hint" role="status"></p></div>
      <div class="trek-guide-links" data-part="shortcuts"></div>
    </section>
    <p class="trek-notice" data-part="notice" role="status" hidden></p>
    <div class="trek-workspace">
      <section class="trek-tour-shelf" data-part="tours" aria-label="Tour deck and face-up destinations"></section>
      <aside class="trek-rail" aria-label="Souvenir awards and player scorecards">
        <p class="eyebrow">SOUVENIR AWARDS</p><div class="trek-awards" data-part="awards"></div>
        <p class="eyebrow">TRAVELERS</p><div class="trek-seats" data-part="seats"></div>
      </aside>
      <section class="trek-atlas" aria-label="World board">
        <div class="trek-maphead"><span>✦ &nbsp; WORLD BOARD</span><span>48 DESTINATIONS · 6 AIRPORTS</span></div>
        <div class="trek-board">
          <canvas width="${TrekkingMap.width}" height="${TrekkingMap.height}" aria-label="Fixed world map. Use the destination picker below the map to choose a stop by keyboard."></canvas>
          <section class="trek-log trek-inset" data-part="journeys" aria-label="Journey Log"></section>
          <section class="trek-notepad trek-inset trek-turn-pad" data-part="turnpad" aria-label="Player turn"></section>
          <section class="trek-notepad trek-inset trek-finish-pad" aria-label="End game triggers"><h3>End Game Triggers</h3><p>5th Region Bonus claimed<br><b>or</b> 5th Destination card collected</p></section>
        </div>
        <div class="trek-mapfoot"><div><p class="trek-mapkey" data-part="inspect"></p><p class="trek-activity" data-part="activity"></p></div><div data-part="routes"></div></div>
        <details class="trek-index"><summary>Destination index · 48 sights &amp; 6 airports</summary><div>${regions.map((r, i) => `<section><b>${r.name}</b><ul>${Object.values(nodes).filter(n => n.region === i).map(n => `<li>${n.airport ? '✈ ' : ''}${esc(n.name)}</li>`).join('')}</ul></section>`).join('')}</div></details>
      </section>
      <div class="trek-bottom">
        <section class="trek-passport" data-part="passport" aria-label="Suitcase and passport"></section>
        <section class="trek-market trek-panel" data-part="market" aria-label="Trek Card Display"></section>
        <section class="trek-panel trek-itinerary" data-part="hand" aria-label="Trek hand and turn controls"></section>
      </div>
    </div>
    <dialog class="trek-help" aria-labelledby="trek-help-title">
      <div class="dialog-heading"><h2 id="trek-help-title">Your field guide</h2><form method="dialog"><button class="icon-button" aria-label="Close rules">×</button></form></div>
      <ol>
        <li><b>Set up:</b> The traveler who most recently visited an airport goes first; then choose different starting airports in order. For your first game, use the starter Journeys: Exchange Rate and Catch Me If You Can. Each traveler receives three private Trek cards. Cube locations marked 3+ and 4+ are stocked only at that player count.</li>
        <li><b>Fly:</b> If you begin a turn at an airport, you may fly to another unoccupied airport for free, before moving.</li>
        <li><b>Move:</b> If you can move, you must. Select Trek cards totaling the exact number of legs. You cannot use a connection twice in a move, or enter or pass through an occupied stop. Each printed line, including a Pacific connection, is one leg. Take a cube only at your final stop.</li>
        <li><b>Choose one:</b> Draw TWO Trek cards from the face-up row or blind deck (no hand limit); take a Tour at your stop by spending matching icons; or pay two identical Trek icons to activate either shared Journey. Resolve its effects in order; each is optional.</li>
        <li><b>Tours:</b> Tours on the right give bonus tokens: 5 VP at the far right and 3 VP next to it. When the 5s run out, move the 3s to the far right. Slide cards right to fill the gap, and add a new Tour at the left.</li>
        <li><b>Suitcase:</b> Score only the rightmost completed set of all four cube colors. Each Most Souvenirs tile requires at least two cubes; a challenger must beat the holder, not tie. The last cube in a region earns a private 2–6 VP stamp.</li>
        <li><b>Finish:</b> A fifth Tour or the fifth claimed region ends the game when that traveler completes their current turn. Score Tour cards, VP tokens, stamps, your suitcase set and held Most Souvenirs tiles. Break ties by total cubes, then share the win.</li>
      </ol><p>Select a lit stop on the atlas or use the destination picker. The atlas always shows the whole map.</p>
    </dialog>`;
    const parts = Object.fromEntries([...root.querySelectorAll('[data-part]')].map(el => [el.dataset.part, el]));
    const help = root.querySelector('dialog');
    const events = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
    let ctx, revealed = 0, previous, selected = new Set(), pending = false;
    let inspectId = null, routeValue = '', reachable = new Map(), searchKey, routesCache;
    const atlas = TrekkingCanvas.mount(root.querySelector('canvas'), [...root.querySelectorAll('.trek-inset')], id => { inspectId = id; inspect(); }, chooseStop);
    const name = i => ctx.seatDisplayName(i + 1);
    const viewer = () => ctx.online ? ctx.online.seat - 1 : ctx.state.turn;
    const curtain = () => !ctx.online && !ctx.state.over && ctx.state.phase !== 'setup' && revealed !== ctx.state.turnNumber;
    const ready = () => !ctx.online || (!ctx.online.connection && ctx.online.room.ready);
    const viewingOwnTurn = () => !ctx.state.over && ctx.state.turn === viewer() && !curtain();
    const locationText = n => `At: ${n.name} (${regions[n.region].name})`;
    const mine = () => ready() && !curtain() && !pending && !ctx.state.over && ctx.state.turn === viewer();
    const hand = () => curtain() || ctx.state.phase === 'setup' || ctx.state.over ? [] : ctx.state.players[viewer()].hand;
    const chosen = () => hand().filter(c => selected.has(c.id));
    const phase = () => ctx.state.phase;
    const step = () => R.currentStep(ctx.state);
    const steps = () => chosen().reduce((sum, c) => sum + c.value, 0);
    const deckCount = () => ctx.state.deckCount ?? ctx.state.deck.length;
    const discardCount = () => ctx.state.discardCount ?? ctx.state.discard.length;
    const setText = (el, str) => { if (el.textContent !== str) el.textContent = str; };
    const canSelect = () => mine() && (phase() === 'move' || phase() === 'choose' || step()?.tour);
    const canDraw = () => mine() && ['choose', 'draw'].includes(phase());
    const guidedPhase = () => ({ fly: 1, move: 2, choose: 3, draw: 3, journey: 3 })[phase()];
    const roleOfStop = () => phase() === 'setup' ? 'Start' : phase() === 'fly' ? 'Fly' : step()?.swap ? 'Swap'
      : step()?.collect ? 'Collect' : 'Move';
    const pairHint = () => !mine() || phase() !== 'choose' ? 'Pay 2 matching Trek icons after moving' : R.journeyPayment(chosen()) ? 'Matching pair ready' : !R.canJourney(hand()) ? 'No matching pair in hand' : 'Select exactly 2 matching Trek icons';
    const matchingTour = () => ctx.state.tourMarket.includes(ctx.state.players[viewer()].at);
    const moveLabel = () => `Selected: ${steps()} ${steps() === 1 ? 'leg' : 'legs'} · ${reachable.size} reachable ${reachable.size === 1 ? 'stop' : 'stops'}`;

    function reachableStops() {
      if (!mine()) return new Map();
      const s = ctx.state, actor = viewer(), j = step();
      const stops = ids => new Map(ids.map(id => [id, null]));
      if (['setup', 'fly'].includes(s.phase)) return stops(R.openAirports(s, actor));
      if (j?.jump) return stops(R.jumpOptions(s, actor, j.jump));
      if (j?.swap) return stops(s.players.flatMap((p, i) => i !== actor ? [p.at] : []));
      if (j?.collect) return stops(Object.keys(s.souvenirs).filter(id => nodes[id].region === nodes[s.players[actor].at].region));
      const distance = j?.walk ?? (s.phase === 'move' ? steps() : 0);
      if (!distance) return new Map();
      const key = `${s.revision}:${actor}:${distance}:${Boolean(j?.walk)}`;
      if (searchKey !== key) { searchKey = key; routesCache = R.routesFrom(s, actor, distance, { upTo: Boolean(j?.walk) }); }
      return routesCache;
    }
    function inspect() {
      const s = ctx.state, site = nodes[inspectId || routeValue];
      if (!site) {
        setText(parts.inspect, reachable.size ? `${reachable.size} legal ${reachable.size === 1 ? 'stop' : 'stops'} · choose a lit stop or use the picker below` : 'Numbered marker: traveler · Colored cube: souvenir · ✈: airport');
        return;
      }
      const path = reachable.get(site.id), color = SOUVENIRS[s.souvenirs[site.id]];
      const pawns = s.players.flatMap((p, i) => p.at === site.id ? [name(i)] : []);
      setText(parts.inspect, path ? `${path.length - 1} ${path.length === 2 ? 'leg' : 'legs'}: ${path.map(id => nodes[id].name).join(' → ')}`
        : [site.name, color ? `${color.name} souvenir` : site.airport ? 'Airport' : site.cubesAt > s.players.length ? `${site.cubesAt}+ souvenir space` : 'No cube', ...pawns].join(' · '));
    }
    function activity() {
      const { last, finale } = ctx.state;
      if (!last) return ctx.state.phase === 'setup' ? 'Choose different starting airports.' : '';
      const prefix = finale ? `Final turn · ${finale.reason === 'regions' ? 'five regions stamped' : 'five Tours claimed'} · ` : '';
      if (last.region != null) return `${prefix}${name(last.player)} earned the ${regions[last.region].name} stamp.`;
      if (last.tour) return `${prefix}${name(last.player)} toured ${nodes[last.tour].name}.`;
      if (last.kind === 'draw') return `${prefix}${name(last.player)} drew a Trek card.`;
      if (last.kind === 'journey') return `${prefix}${name(last.player)} started ${JOURNEYS[last.journey].name}.`;
      if (last.at) return `${prefix}${name(last.player)} reached ${nodes[last.at].name}.`;
      return prefix ? prefix.slice(0, -3) : 'Fly if eligible, move if able, then choose one action.';
    }
    function status() {
      const s = ctx.state;
      if (!ready()) return !ctx.online.connection ? 'Waiting for travelers…' : ctx.online.connection === 'offline' ? 'Disconnected' : 'Reconnecting to the table…';
      if (s.over) return 'Expedition complete';
      if (pending) return 'Updating the table…';
      if (curtain()) return `Round ${s.round} · Pass to ${name(s.turn)}`;
      const titles = { setup: 'Choose an airport', fly: 'Optional flight', move: 'Plot your route', choose: 'Choose an action', draw: 'Draw one more Trek card', journey: JOURNEYS[s.journey?.id]?.name };
      return `${s.phase === 'setup' ? 'Departure' : `Round ${s.round}`} · ${name(s.turn)} · ${titles[s.phase]}`;
    }
    function guide() {
      const s = ctx.state, j = step(), current = guidedPhase();
      parts.phases.innerHTML = ['Fly <small>optional</small>', 'Move', 'Take 1 Action'].map((label, i) => `<li${current === i + 1 ? ' aria-current="step"' : ''}><b>${i + 1}</b> ${label}</li>`).join('') + '<li class="trek-no-discard" title="2020 first edition has no hand limit">No discard</li>';
      let hint, shortcuts = '';
      const jump = (label, target) => button(label, 'jump', { data: `data-id="${target}"` });
      if (curtain()) {
        hint = 'Pass the screen, then reveal your hand when you’re ready.';
        shortcuts = button('Reveal hand', 'reveal', { primary: true });
      } else if (s.over) {
        hint = 'Check the final scores and stamps below the atlas.';
        shortcuts = jump('Results ↓', 'hand');
      } else if (!ready()) {
        hint = s.players.some(p => !p.at) && !ctx.online.connection ? 'Share the room invite to bring in the other travelers.' : 'Play resumes when the table reconnects.';
      } else if (pending) hint = 'Waiting for the table to confirm your play.';
      else if (!mine()) hint = `Wait for ${name(s.turn)} to finish. Your cards are private.`;
      else switch (phase()) {
        case 'setup': hint = 'Choose any lit airport on the atlas, or use the list of open airports.'; shortcuts = jump('Airport list ↓', 'routes'); break;
        case 'fly': hint = 'Fly free to another lit airport, or skip to move from here.'; shortcuts = button('Skip flight', 'skip', { primary: true }); break;
        case 'move':
          hint = steps() ? reachable.size ? `${moveLabel()}. Choose a glowing stop or use the list.` : `${steps()} legs has no legal stop. Change your card selection.` : 'Select Trek cards in your hand, then choose a glowing stop. Use exactly the number of legs shown.';
          shortcuts = jump('Trek hand ↓', 'hand') + (reachable.size ? jump('Atlas ↑', 'atlas') : ''); break;
        case 'choose':
          hint = R.canPassAction(s) ? 'No action is available. End your turn to pass play.' : 'Choose one: draw 2 Trek cards, pay icons for a Tour at your stop, or pay a matching pair for a Journey.';
          if (s.last?.kind !== 'move' && s.last) hint = `No legal move from here. ${hint}`;
          shortcuts = R.canPassAction(s) ? button('End turn', 'end', { primary: true }) : jump('Draw ↓', 'market') + jump('Tours', 'tours') + jump('Journeys', 'journeys') + jump('Hand ↓', 'hand'); break;
        case 'draw': hint = 'Draw one more card from the display or the blind deck. This ends your turn.'; shortcuts = jump('Draw ↓', 'market'); break;
        case 'journey':
          hint = `Effect ${s.journey.step + 1} of ${JOURNEYS[s.journey.id].steps.length}: ${stepText(j)} ${j.tour ? matchingTour() ? 'Pay on the matching Tour card, or skip.' : 'No face-up Tour here. Skip this effect.' : (j.jump || j.walk || j.swap || j.collect) && !reachable.size ? 'No legal stops. Skip this effect.' : 'You may skip this effect.'}`;
          shortcuts = jump(j.tour ? 'Tour cards' : 'Effect controls ↓', j.tour ? 'tours' : 'hand') + button('Skip effect', 'skip'); break;
      }
      setText(parts.hint, hint);
      if (parts.shortcuts._markup !== shortcuts) { parts.shortcuts._markup = shortcuts; parts.shortcuts.innerHTML = shortcuts; }
    }
    function turnNotepad() {
      const current = guidedPhase();
      const shortcut = (label, target) => button(label, 'jump', { data: `data-id="${target}"` });
      const row = (phase, icon, title, target) => `<li${current === phase ? ' aria-current="step"' : ''}>${shortcut(`<span>${icon}</span> ${title}`, target)}</li>`;
      return `<h3>Player Turn</h3><ol>${row(1, '✈', 'Optional Flight', 'routes')}${row(2, '①', 'Move · required if able', 'hand')}
        <li${current === 3 ? ' aria-current="step"' : ''}><b>② Choose one</b><div>${[['Draw two', 'market'], ['Tour', 'tours'], ['Journey', 'journeys']].map(([label, target]) => shortcut(label, target)).join('<span> / </span>')}</div></li></ol>`;
    }
    function awards() {
      const s = ctx.state;
      const art = {
        Postcards: '<path fill="#f4c286" d="m8 25 29-13 11 25-29 13z"/><path fill="#fff2c8" d="m20 10 38 8-7 29-38-8z"/><path fill="#49766c" d="m18 36 15-15 7 12 8-5 4 14z"/><circle cx="46" cy="24" r="4" fill="#ed9959"/>',
        Crafts: '<path fill="#f7b55f" d="M21 14h26l-6 11c17 9 14 24-7 25-21-1-24-16-7-25z"/><path d="M18 34h32m-29 8 8-6 6 6 7-6 5 6" fill="none" stroke="#86422d" stroke-width="3"/>',
        Clothing: '<path fill="#fae6a7" d="m26 12-14 7-6 13 13 6 4-7v20h24V31l4 7 12-6-7-13-14-7c-1 9-15 9-16 0z"/><path fill="#e57852" d="M23 35h24v8H23z"/>',
        Figurines: '<path fill="#eec890" d="M24 19l-2-9 10 4 9-6 1 16c10 7 7 17 2 21l10 2v6H16v-6l9-2-2-14z"/><circle cx="33" cy="22" r="2.5" fill="#4b342a"/><path d="M43 37q18-2 12-15" fill="none" stroke="#eec890" stroke-width="4"/>',
      };
      return SOUVENIRS.map((type, c) => {
        const owner = s.majorities[c];
        return `<article class="trek-award" style="--award:${type.hex}"><div class="trek-award-art"><svg viewBox="0 0 68 58" aria-hidden="true">${art[type.name]}</svg></div><div><h3>Most ${type.name}</h3><span>${cube(c)} <b>${R.majorityVP(s, c)} VP</b></span><small>${owner == null ? 'Unclaimed' : esc(name(owner))}</small></div></article>`;
      }).join('');
    }
    function standings() {
      const { state: s, online } = ctx;
      return s.players.map((p, i) => {
        const entry = online?.room.players[i];
        const who = !online ? name(i) : !entry ? 'Open seat' : `${name(i)}${viewer() === i ? ' (you)' : ''}${entry.connected ? '' : ' · offline'}`;
        const score = s.scores?.[i]?.total ?? p.tokens + R.setsVP(s, p) + p.tours.reduce((sum, id) => sum + TOURS[id].vp, 0)
          + s.majorities.reduce((sum, owner, c) => sum + (owner === i ? R.majorityVP(s, c) : 0), 0);
        const active = i === s.turn && !s.over, site = nodes[p.at];
        return `<article class="trek-seat${active ? ' active' : ''}" style="--pawn:${PAWNS[i]}">
          <div class="trek-seat-name" title="${esc(who)}"><span class="trek-pawn">${i + 1}</span> ${esc(who)}</div>
          ${active && site ? `<div class="trek-seat-position">${esc(locationText(site))}</div>` : ''}
          <div><b>${score} VP</b>${!s.over && p.regions.length ? ` <span title="Hidden region VP">+ ${p.regions.length} ◆</span>` : ''}</div>
          <small>${p.tours.length} Tours · ${p.handCount ?? p.hand.length} Trek</small>
          <div class="trek-cubes">${p.suitcase.map((n, c) => `<span title="${SOUVENIRS[c].name}" aria-label="${n} ${SOUVENIRS[c].name}">${cube(c)}${n}</span>`).join('')}</div>
        </article>`;
      }).join('');
    }
    function passport() {
      const s = ctx.state, i = viewer(), p = s.players[i];
      const wins = SET_POINTS[s.players.length === 2 ? 0 : 1];
      const stamp = p.regions.map(r => !curtain() && s.regionTokens[r] != null ? `${regions[r].name} +${s.regionTokens[r]}` : `${regions[r].name} ◆`);
      return `<div class="trek-passport-title"><p class="eyebrow">PASSPORT / SUITCASE</p><h3>${esc(name(i))}</h3>
        <p>Fill each column with all four colors. Score the rightmost complete set.</p>
        <div class="trek-stamps">${stamp.map(value => `<span class="stamped">✦ ${value}</span>`).join('') || '<span>Awaiting first stamp</span>'}</div>
      </div><div class="trek-trays" aria-label="Souvenir rows and set points">
        ${p.suitcase.map((count, c) => `<div class="trek-tray" style="--cube:${SOUVENIRS[c].hex}"><b>${SOUVENIRS[c].name} <small>${count}</small></b>
          ${[1, 2, 3, 4].map(slot => `<span class="trek-slot" ${slot === 2 ? 'title="At least two for Most Souvenirs"' : ''}>${count >= slot ? cube(c) : slot === 2 ? '✦' : ''}</span>`).join('')}
          <span class="trek-overflow-cubes">${count > 4 ? `${cube(c)} +${count - 4}` : ''}</span></div>`).join('')}
        <div class="trek-tray gifts"><b>SET VP</b>${wins.slice(1).map(v => `<span>${v}</span>`).join('')}</div>
      </div>`;
    }
    function market() {
      const s = ctx.state, can = canDraw();
      return `<div class="trek-shelf-title"><p class="eyebrow">DEPARTURE DESK</p><h3>Trek Card Display</h3><small>${can ? `${s.phase === 'draw' ? '1 draw left' : 'Draw 2 as your action'}` : `Draw during your action · ${discardCount()} discarded`}</small></div>
        <div class="trek-hand trek-stock">${button(`<span class="trek-cardback" aria-hidden="true"><small>AIR MAIL</small><b>✈</b><span>${deckCount() || discardCount()}</span></span>`, 'blind', { aria: `Blind draw · ${deckCount() || discardCount()} cards${!deckCount() && discardCount() ? ' from reshuffled discards' : ''}`, disabled: !can || !R.blindAvailable(s) })}${s.market.map((c, i) => button(trekFace(c), 'draw', {
          data: `data-id="${c.id}" data-slot="${i}"`, aria: `Draw ${actionLabel(c)}`, disabled: !can,
        })).join('')}</div>`;
    }
    function picker() {
      if (!reachable.size) return '';
      if (!reachable.has(routeValue)) routeValue = '';
      return `<div class="trek-picker"><label for="trek-stop">${roleOfStop()} · ${reachable.size} stops</label><select id="trek-stop" aria-label="Legal stops">
        <option value="">Choose a stop…</option>${[...reachable.keys()].sort((a, b) => nodes[a].name.localeCompare(nodes[b].name)).map(id => {
          const route = reachable.get(id);
          return `<option value="${id}"${routeValue === id ? ' selected' : ''}>${nodes[id].name}${route ? ` (${route.length - 1})` : ''}</option>`;
        }).join('')}</select>${button(roleOfStop(), 'route', { primary: true, disabled: !routeValue })}</div>`;
    }
    function finalScores() {
      const { state: s } = ctx;
      return `<div class="trek-panel-top"><div><p class="eyebrow">FINAL STANDINGS</p><h3>${esc(s.winners.map(name).join(' & '))} ${s.winners.length === 1 ? 'wins' : 'share the win'}</h3></div>${button('Rematch', 'rematch', { primary: true, disabled: !ready() || pending })}</div>
        <div class="trek-results">${s.scores.map((score, i) => `<div><b>${esc(name(i))} · ${score.total} VP</b><small>Tours ${score.tours} · Tokens ${score.tokens} · Stamps ${score.regions} · Sets ${score.sets} · Most tiles ${score.majorities.reduce((a, b) => a + b, 0)}</small></div>`).join('')}</div>`;
    }
    function journeyControls(j) {
      if (!j || !mine()) return '';
      const p = ctx.state.players[viewer()];
      const left = deckCount() + discardCount();
      const controls = j.recolor ? `<label>From <select id="trek-from">${SOUVENIRS.map((v, i) => p.suitcase[i] ? `<option value="${i}">${v.name}</option>` : '').join('')}</select></label>
        <label>To <select id="trek-to">${SOUVENIRS.map((v, i) => `<option value="${i}">${v.name}</option>`).join('')}</select></label>${button('Change row', 'recolor', { disabled: !p.suitcase.some(Boolean) })}`
        : j.blind ? left ? button(`Draw ${Math.min(j.blind, left)} blind`, 'effect', { primary: true }) : '<small>No blind cards left.</small>'
          : j.token ? ctx.state.tokens[j.token] ? button(`Take ${j.token} VP`, 'effect', { primary: true }) : '<small>No matching VP tokens left.</small>' : '';
      return `<div class="trek-tools"><b>${stepText(j)}</b>${controls}${button('Skip this effect', 'skip')}</div>`;
    }
    function itinerary() {
      const { state: s, online } = ctx, j = step();
      const counts = !online && s.revision === 0 ? `<div class="trek-tools" aria-label="Local player count">${[2, 3, 4, 5].map(n => button(`${n} players`, 'players', {
        data: `data-id="${n}"`, pressed: s.players.length === n, disabled: s.players.length === n,
      })).join('')}</div>` : '';
      if (s.over) return finalScores();
      if (!ready()) return `<div class="trek-panel-top"><h3>${online.connection ? 'Connection interrupted' : 'Waiting for travelers'}</h3>${online.connection === 'offline' ? button('Retry connection', 'retry', { primary: true }) : ''}</div><p>${online.connection ? 'Play will resume after reconnecting.' : 'Share the invite to fill the remaining seats.'}</p>`;
      if (curtain()) return `<div class="trek-handoff trek-panel-top"><div><p class="eyebrow">PRIVATE HANDOFF</p><h3>Pass to ${esc(name(s.turn))}</h3><p>Your Trek cards stay hidden until you reveal them.</p></div>${button('Reveal my hand', 'reveal', { primary: true })}</div>`;
      if (phase() === 'setup') {
        const first = mine() && s.revision === 0 ? `<div class="trek-picker"><label for="trek-first">Most recently at an airport</label>
          <select id="trek-first">${s.players.map((_, i) => `<option value="${i}">${esc(name(i))}</option>`).join('')}</select>
          <label class="trek-starter"><input id="trek-starter" type="checkbox"> Starter Journeys</label>
          ${button('Apply setup', 'lead')}</div>` : '';
        return `<div class="trek-panel-top"><div><p class="eyebrow">CHECK-IN</p><h3>Choose a starting airport</h3></div>${counts}</div>${first}`;
      }
      const p = s.players[viewer()];
      const caption = !mine() ? 'Private · only you can see these cards' : phase() === 'move' ? steps() ? moveLabel() : 'Select cards for exact legs'
        : phase() === 'choose' || j?.tour ? `${chosen().length} selected · ${phase() === 'choose' && R.journeyPayment(chosen()) ? 'Matching pair' : 'Select icons to pay'}`
          : phase() === 'draw' ? 'Finish drawing above' : phase() === 'fly' ? 'Fly or skip before selecting cards' : 'Resolve your Journey';
      return `<div class="trek-panel-top"><div><p class="eyebrow">PRIVATE HAND · ${esc(nodes[p.at].name)}</p><h3>Your Trek cards <small>· ${hand().length}</small></h3></div>
        <div class="trek-tools"><output class="trek-selection">${caption}</output>${selected.size ? button('Clear', 'clear') : ''}</div></div>
        <div class="trek-handrow"><div class="trek-hand">${hand().map(c => button(trekFace(c), 'card', { data: `data-id="${c.id}"`, disabled: !canSelect(), pressed: selected.has(c.id), aria: actionLabel(c) })).join('') || '<small>No Trek cards in hand.</small>'}</div></div>${journeyControls(j)}`;
    }
    function tours() {
      const { state: s } = ctx, p = s.players[viewer()], discount = step()?.tour || 0;
      const priv = !curtain() && phase() !== 'setup' && !s.over;
      const deck = s.tourDeckCount ?? s.tourDeck.length;
      return `<div class="trek-shelf-heading"><h3>Tour Cards</h3><span>DESTINATIONS · FIRST EDITION</span></div>
        <div class="trek-tours"><div class="trek-tour-deck" aria-label="Tour deck: ${deck} cards"><span>AROUND<br>THE WORLD</span><b aria-hidden="true">✦</b><strong>TOUR DECK</strong><small>${deck} cards</small></div>${Array.from({ length: 4 - s.tourMarket.length }, () => '<div class="trek-tour-empty" aria-hidden="true">✦</div>').join('')}${s.tourMarket.map((id, index) => {
          const t = TOURS[id], n = nodes[id], bonus = R.tourSlotBonus(s, index);
          const here = mine() && p.at === id && (phase() === 'choose' || discount > 0);
          const cut = p.at === id ? discount : 0, cost = Math.max(0, t.cost.length - cut);
          const affordable = here && R.tourPayment(hand(), id, cut);
          const paid = here && R.tourPayment(chosen(), id, cut, true);
          const bag = hand().map(c => c.color), missing = [];
          const pips = t.cost.map(color => {
            const i = bag.indexOf(color);
            if (i >= 0) bag.splice(i, 1); else missing.push(color);
            return pip(color, priv ? i >= 0 ? 'In hand' : 'Missing' : '');
          }).join('');
          const needs = [...new Set(missing)].map(c => `${missing.filter(k => k === c).length} ${TREK[c].icon}`).join(', ');
          const reason = !priv ? 'Visit to take this Tour' : p.at !== id ? 'Move here to tour' : !here ? phase() === 'draw' ? 'Finish your draw action' : 'Available during a Tour action'
            : paid ? 'Ready to tour' : !affordable ? cut ? `Need ${missing.length - cut} more matching ${missing.length - cut === 1 ? 'icon' : 'icons'}` : `Need ${needs}` : `Select ${cost} matching ${cost === 1 ? 'icon' : 'icons'}`;
          return `<article class="trek-tour${affordable ? ' affordable' : ''}" style="--stamp:${regions[n.region].land}">
            <div class="trek-poster">${poster(n)}<h4>${esc(n.name)}</h4><span class="trek-region-badge" title="${regions[n.region].name}" role="img" aria-label="${regions[n.region].name}">${['✶', '❧', '♜', '▲', '☀', '≈'][n.region]}</span>
            ${bonus ? `<span class="trek-bonus" title="${s.tokens[bonus]} bonus tokens available" aria-label="${bonus} bonus VP">+${bonus}<small>VP</small></span>` : ''}</div>
            <div class="trek-tour-body"><div class="trek-tour-cost" aria-label="Tour cost">${pips}${cut ? `<small title="Journey discount">−${cut}</small>` : ''}<strong title="Tour points">${t.vp}<small>VP</small></strong></div>
            <small class="trek-tour-reason" id="tour-reason-${id}">${reason}</small></div>${button('Tour', 'tour', { data: `data-id="${id}" aria-describedby="tour-reason-${id}"`, disabled: !paid, primary: paid, aria: `Tour ${n.name}` })}</article>`;
        }).join('')}</div>`;
    }
    function journeys() {
      const { state: s } = ctx;
      const logText = effect => effect.recolor ? 'Move one cube to a new color.'
        : effect.swap ? 'Swap stops with a traveler.'
          : effect.collect ? 'Take a cube from this region.'
            : effect.tour ? `Tour for ${effect.tour === 1 ? 'one fewer icon' : 'two fewer icons'}.`
              : effect.jump === 'empty' ? 'Go to a stop without a cube.'
                : effect.jump === 'regional' ? 'Go to this region’s airport.' : stepText(effect);
      return `<h3>Journey Log <span>2 matching icons</span></h3><div class="trek-log-cards">${s.journeys.map(id => {
          const j = JOURNEYS[id], can = mine() && phase() === 'choose' && R.journeyPayment(chosen());
          return `<article class="trek-journey${s.journey?.id === id ? ' active' : ''}" data-face="${j.face}"><b><span>${j.face}</span> ${esc(j.name)}</b>
            <ol>${j.steps.map(effect => `<li title="${esc(stepText(effect))}">${logText(effect)}</li>`).join('')}</ol><div class="trek-journey-pay"><span aria-hidden="true">◯ ◯</span>${button('Take Journey', 'journey', { data: `data-id="${id}" aria-describedby="trek-pair-hint"`, primary: can, disabled: !can, aria: `Take Journey: ${j.name}` })}</div></article>`;
        }).join('')}</div><p class="trek-pair-hint" id="trek-pair-hint">${pairHint()}</p>`;
    }
    function recolorOptions(from, to) {
      const a = root.querySelector('#trek-from'), b = root.querySelector('#trek-to');
      if (!a || !b) return;
      if (from != null) a.value = from;
      for (const o of b.options) o.disabled = o.value === a.value;
      b.value = to != null && to !== a.value ? to : [...b.options].find(o => !o.disabled)?.value ?? '';
    }
    function paint({ focus } = {}) {
      const { state, online } = ctx, active = document.activeElement;
      const { act, id, slot } = active?.dataset ?? {};
      const selector = active?.id ? `#${active.id}` : act ? `[data-act="${act}"]${slot != null ? `[data-slot="${slot}"]` : id ? `[data-id="${id}"]` : ''}` : '';
      const restore = [parts.hand, parts.market, parts.tours, parts.journeys, parts.routes].some(el => el.contains(active));
      const from = root.querySelector('#trek-from')?.value, to = root.querySelector('#trek-to')?.value;
      reachable = reachableStops();
      if (routeValue && !reachable.has(routeValue)) { routeValue = ''; atlas.inspect(null); }
      setText(parts.turn, status()); setText(parts.activity, activity()); guide();
      const site = !state.over && nodes[state.players[state.turn].at];
      const own = viewingOwnTurn();
      const ping = parts.selfPosition.parentElement;
      parts.position.hidden = !site;
      ping.hidden = !own;
      parts.otherPosition.hidden = own;
      if (site) {
        const location = locationText(site);
        setText(own ? parts.selfPosition : parts.otherPosition, location);
        if (own) ping.setAttribute('aria-label', `${location}. Ping your pawn on the map.`);
      }
      parts.notice.hidden = !ctx.notice.textContent; setText(parts.notice, ctx.notice.textContent);
      if (online && parts.room.dataset.code !== online.code) {
        parts.room.dataset.code = online.code;
        parts.room.innerHTML = button('⧉ ' + esc(online.code), 'invite', { aria: 'Copy invite ' + online.code });
      }
      const sound = root.querySelector('[data-act="sound"]'), muted = GameSfx.isMuted();
      sound.setAttribute('aria-pressed', String(!muted)); setText(sound, muted ? 'Muted' : 'Sound');
      parts.awards.innerHTML = awards(); parts.seats.innerHTML = standings(); parts.market.innerHTML = market(); parts.passport.innerHTML = passport();
      parts.routes.innerHTML = picker();
      const pad = turnNotepad();
      if (parts.turnpad._markup !== pad) { parts.turnpad._markup = pad; parts.turnpad.innerHTML = pad; }
      parts.hand.innerHTML = itinerary(); parts.tours.innerHTML = tours(); parts.journeys.innerHTML = journeys();
      recolorOptions(from, to);
      atlas.update({ state, reachable, own, pulse: ['move', 'journey'].includes(phase()), origin: phase() === 'fly' ? state.players[viewer()].at : null }); inspect();
      if (focus || restore) {
        const target = focus ? root.querySelector(`[data-act="${focus}"]:not(:disabled)`) : selector && root.querySelector(selector + ':not(:disabled)');
        (target || (restore && root.querySelector('#trek-stop')) || parts.turn).focus({ preventScroll: true });
      }
    }
    function submit(action) {
      if (!mine()) return;
      ctx.notice.textContent = '';
      if (ctx.online) {
        pending = true;
        ctx.sendOnline({ type: 'move', revision: ctx.state.revision, ...action });
        if (pending) paint();
      } else {
        const error = R.trekkingAction(ctx.state, action);
        if (error) { ctx.notice.textContent = error; sfx('invalid'); paint(); }
        else ctx.rerender();
      }
    }
    function chooseStop(to) {
      if (!mine()) return;
      if (!reachable.has(to)) {
        const s = ctx.state;
        ctx.notice.textContent = phase() === 'move' && !steps() ? 'Select Trek cards before choosing a stop.'
          : ['setup', 'fly'].includes(phase()) ? 'Choose a lit, unoccupied airport.'
            : s.players.some((p, i) => i !== viewer() && p.at === to) ? `${nodes[to].name} is occupied.`
              : phase() === 'move' ? `${nodes[to].name} isn’t reachable in exactly ${steps()} ${steps() === 1 ? 'leg' : 'legs'}.`
                : reachable.size ? 'Choose one of the lit stops.' : 'No map move is available now. Check the turn guide.';
        setText(parts.notice, ctx.notice.textContent); parts.notice.hidden = false; sfx('invalid'); return;
      }
      const path = reachable.get(to);
      if (phase() === 'setup') return submit({ kind: 'start', to });
      if (phase() === 'fly') return submit({ kind: 'fly', to });
      if (phase() === 'move') return submit({ kind: 'move', cards: [...selected], to, path });
      const player = step()?.swap ? ctx.state.players.findIndex(p => p.at === to) : undefined;
      submit({ kind: 'effect', to, path, player });
    }
    on(root, 'click', async e => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const { act, id } = b.dataset;
      switch (act) {
        case 'exit': ctx.exitGame(); return;
        case 'fullscreen': ctx.toggleFullscreen(); return;
        case 'sound': GameSfx.toggleMute(); b.setAttribute('aria-pressed', String(!GameSfx.isMuted())); setText(b, GameSfx.isMuted() ? 'Muted' : 'Sound'); return;
        case 'help': help.showModal(); return;
        case 'ping-self':
          if (viewingOwnTurn()) atlas.pingSelf();
          return;
        case 'jump': {
          const section = id === 'atlas' ? root.querySelector('.trek-atlas') : parts[id];
          section.scrollIntoView({ block: 'start' });
          const target = section.querySelector('select, button:not(:disabled)') || section;
          if (target === section) section.tabIndex = -1;
          target.focus({ preventScroll: true }); return;
        }
        case 'invite': {
          let msg = 'Invite copied.';
          const { code } = ctx.online;
          try { await navigator.clipboard.writeText(`${location.origin}/?room=${code}`); }
          catch { msg = `Share room code ${code}.`; }
          if (!events.signal.aborted) { ctx.notice.textContent = msg; parts.notice.hidden = false; setText(parts.notice, msg); }
          return;
        }
        case 'retry': ctx.retry(); return;
        case 'players': ctx.changePlayers(Number(id)); return;
        case 'reveal':
          revealed = ctx.state.turnNumber; sfx('tileSwish'); paint({ focus: canSelect() ? 'card' : 'skip' }); return;
        case 'rematch': pending = Boolean(ctx.online); ctx.restartGame(); if (pending) paint(); return;
      }
      if (!mine()) return;
      ctx.notice.textContent = '';
      switch (act) {
        case 'card': if (canSelect()) { if (selected.has(id)) selected.delete(id); else selected.add(id); sfx('uiTap'); } break;
        case 'clear': selected.clear(); routeValue = ''; atlas.inspect(null); break;
        case 'route': return chooseStop(routeValue);
        case 'lead': return submit({ kind: 'lead', player: Number(root.querySelector('#trek-first').value), beginner: root.querySelector('#trek-starter').checked });
        case 'draw': return submit({ kind: 'draw', card: id });
        case 'blind': return submit({ kind: 'draw', card: 'blind' });
        case 'tour': return submit({ kind: phase() === 'journey' ? 'effect' : 'tour', cards: [...selected] });
        case 'journey': return submit({ kind: 'journey', journey: id, cards: [...selected] });
        case 'recolor': return submit({ kind: 'effect', from: Number(root.querySelector('#trek-from').value), to: Number(root.querySelector('#trek-to').value) });
        case 'effect': case 'skip': case 'end': return submit({ kind: act });
      }
      paint();
    });
    on(root, 'change', e => {
      if (e.target.id === 'trek-stop') {
        routeValue = e.target.value;
        root.querySelector('[data-act="route"]').disabled = !routeValue;
        atlas.inspect(routeValue || null);
      } else if (e.target.id === 'trek-from') recolorOptions();
    });
    function update(next) {
      ctx = next;
      const { state, online } = ctx, before = previous;
      if (!before || before.revision !== state.revision || online?.connection) {
        selected.clear(); routeValue = ''; pending = false;
        atlas.inspect(null);
        if (before && state.revision < before.revision) { revealed = 0; searchKey = null; }
        if (before && state.last && state.revision > before.revision) {
          const last = state.last;
          const effects = { draw: 'cardDraw', move: 'hop', fly: 'hop', start: 'tokenPick', journey: 'buy' };
          sfx(state.over ? 'win' : last.tour ? 'meldSuccess' : last.cube != null ? 'tilePlace' : effects[last.kind] || 'turnEnd');
        }
      }
      previous = { revision: state.revision, turn: state.turnNumber, phase: state.phase };
      const transition = before && before.phase !== state.phase;
      paint({ focus: curtain() && before?.turn !== state.turnNumber && before ? 'reveal' : transition && mine() && phase() === 'move' ? 'card' : null });
    }
    return {
      update,
      request() { pending = false; paint(); },
      destroy() { events.abort(); atlas.destroy(); if (help.open) help.close(); root.replaceChildren(); },
    };
  }
  globalThis.TrekkingUI = { mount };
})();
