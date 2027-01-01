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
  const trekFace = c => `<span class="trek-face" aria-hidden="true" style="--ink:${TREK[c.color].hex};--wash:url('${art('trek-' + c.color)}')"><span class="trek-corner">${c.value}</span><span class="trek-emblem">${glyph(c.color)}</span><span class="trek-corner opposite">${c.value}</span><span class="trek-ticket-type">${TREK[c.color].icon}</span></span>`;
  const cube = color => `<span class="trek-cube" aria-hidden="true" style="--cube:${SOUVENIRS[color].hex}"></span>`;
  const button = (label, act, { disabled = false, primary = false, data = '', aria = '', pressed } = {}) =>
    `<button type="button" class="button button-${primary ? 'primary' : 'outline'}" data-act="${act}"${data ? ' ' + data : ''}${aria ? ` aria-label="${esc(aria)}"` : ''}${pressed != null ? ` aria-pressed="${pressed}"` : ''}${disabled ? ' disabled' : ''}>${label}</button>`;
  const actionLabel = c => `${TREK[c.color].name} ${TREK[c.color].icon} ${c.value}`;
  const stepText = step => step.tour ? `Take a Tour for ${step.tour === 1 ? 'one fewer icon' : 'two fewer icons'}.`
    : step.token ? `Gain a ${step.token} VP token.` : step.blind ? `Draw ${step.blind} cards from the deck.`
      : step.swap ? 'Swap locations with another traveler.' : step.recolor ? 'Move a cube to a different suitcase row. It now counts as the new color.'
        : step.collect ? 'Take any one cube from your region.' : step.walk ? `Move up to ${step.walk} legs.`
          : ({ any: 'Move to any location.', empty: 'Move to any location with no cube.', airport: 'Move to any airport.', regional: 'Move to the airport in your region.' })[step.jump];

  const art = name => `/assets/trekking/${name}.webp`;
  const poster = n => `<img src="${art('tour-' + n.id)}" alt="">`;

  function mount(root) {
    root.innerHTML = `<header class="trek-header">
      <h2>Trekking the World</h2>
      <div class="trek-turn"><strong data-part="turn" role="status" tabindex="-1"></strong>
        <div class="trek-position" data-part="position" role="status" hidden>
          <button type="button" class="trek-self-ping" data-act="ping-self" title="Ping your pawn on the map"><span aria-hidden="true">◎</span> <span data-part="selfPosition"></span></button>
          <span data-part="otherPosition"></span>
        </div>
      </div>
      <div class="trek-tools"><span data-part="room" hidden></span>${button('Rules', 'help')}${button('Sound', 'sound', { pressed: true })}${document.fullscreenEnabled ? button('⛶', 'fullscreen', { aria: 'Toggle fullscreen' }) : ''}${button('Exit', 'exit')}</div>
    </header>
    <section class="trek-tour-shelf" data-part="tours" aria-label="Tour deck and face-up destinations"></section>
    <aside class="trek-rail" aria-label="Souvenir awards and player scorecards">
      <details class="trek-collection" open><summary class="eyebrow">SOUVENIR AWARDS</summary><div class="trek-awards" data-part="awards"></div></details>
      <p class="eyebrow">TRAVELERS</p><div class="trek-seats" data-part="seats"></div>
    </aside>
    <section class="trek-atlas" aria-label="World board">
      <div class="trek-maphead"><span>✦ &nbsp; WORLD BOARD</span><span>48 DESTINATIONS · 6 AIRPORTS</span></div>
      <div class="trek-board"><canvas width="${TrekkingMap.width}" height="${TrekkingMap.height}" aria-label="Drag your traveler to a lit stop. Use the destination picker to choose a stop by keyboard."></canvas>
        <div class="trek-camera" role="group" aria-label="Map view">
          ${button('−','out',{aria:'Zoom out'})}${button('+','in',{aria:'Zoom in'})}${button('Fit','fit')}${button('Me','locate')}
        </div></div>
    </section>
    <aside class="trek-sideboard" aria-label="Turn controls and field notes">
      <section class="trek-guide" aria-label="What you can do">
        <p class="eyebrow">WHAT YOU CAN DO</p><ol class="trek-phases" data-part="phases" aria-label="Turn phases"></ol>
        <p data-part="hint" role="status"></p><div class="trek-guide-links" data-part="shortcuts"></div>
        <p class="trek-notice" data-part="notice" role="status" hidden></p>
      </section>
      <section class="trek-mapfoot" aria-label="Destination picker and route preview">
        <div class="trek-map-tools"><strong>✥ Traveler’s Compass</strong>${button('Index', 'index', { aria: 'Open destination index' })}</div>
        <p class="trek-mapkey" data-part="inspect"></p><p class="trek-activity" data-part="activity"></p><div data-part="routes"></div>
      </section>
      <section class="trek-log trek-inset" data-part="journeys" aria-label="Journey Log"></section>
    </aside>
    <details class="trek-notepad trek-inset trek-finish-pad"><summary>End Game Triggers</summary><p>5th Region Bonus claimed <b>or</b> 5th Destination card collected</p></details>
    <div class="trek-bottom">
      <section class="trek-passport" data-part="passport" aria-label="Suitcase and passport"></section>
      <section class="trek-market trek-panel" data-part="market" aria-label="Trek Card Display"></section>
      <section class="trek-panel trek-itinerary" data-part="hand" aria-label="Trek hand and turn controls"></section>
    </div>
    <dialog class="trek-index" aria-labelledby="trek-index-title">
      <div class="dialog-heading"><h2 id="trek-index-title">Destination index</h2><form method="dialog"><button class="icon-button" aria-label="Close destination index">×</button></form></div>
      <div class="trek-index-regions">${regions.map((r, i) => `<section><b>${r.name}</b><ul>${Object.values(nodes).filter(n => n.region === i).map(n => `<li>${n.airport ? '✈ ' : ''}${esc(n.name)}</li>`).join('')}</ul></section>`).join('')}</div>
    </dialog>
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
      </ol><p>Select a lit stop on the atlas or use the destination picker. Drag your traveler to a lit stop. Wheel or pinch to zoom, then drag the chart to pan.</p>
    </dialog>`;
    const parts = Object.fromEntries([...root.querySelectorAll('[data-part]')].map(el => [el.dataset.part, el]));
    if (matchMedia('(max-width: 680px)').matches) root.querySelector('.trek-collection').open = false;
    const help = root.querySelector('.trek-help'), index = root.querySelector('.trek-index');
    const events = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
    let ctx, revealed = 0, previous, selected = new Set(), pending = false;
    let inspectId = null, routeValue = '', reachable = new Map(), searchKey, routesCache;
    const atlas = TrekkingCanvas.mount(root.querySelector('canvas'), id => { inspectId = id; inspect(); }, chooseStop);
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
    function describe(id, itinerary = false) {
      const s = ctx.state, route = reachable.get(id), cube = SOUVENIRS[s.souvenirs[id]];
      const distance = route ? `${route.length-1} leg${route.length===2?'':'s'}` : phase()==='fly' ? 'Free flight' : roleOfStop();
      const legs = itinerary && route ? distance + ': ' + route.map(stop=>nodes[stop].name).join(' → ') : distance;
      return [legs, cube?.name, s.tourMarket.includes(id) ? `Tour · ${TOURS[id].vp} VP` : nodes[id].airport ? 'Airport' : null].filter(Boolean).join(' · ');
    }
    function inspect() {
      const s = ctx.state, site = nodes[inspectId || routeValue];
      if (!site) {
        setText(parts.inspect, reachable.size ? `${reachable.size} legal ${reachable.size === 1 ? 'stop' : 'stops'} highlighted` : 'Pawn · souvenir cube · ✈ airport');
        return;
      }
      const path = reachable.get(site.id), color = SOUVENIRS[s.souvenirs[site.id]];
      const pawns = s.players.flatMap((p, i) => p.at === site.id ? [name(i)] : []);
      setText(parts.inspect, reachable.has(site.id)
        ? path ? describe(site.id, true)
          : `${site.name} · ${describe(site.id)}`
        : [site.name, color ? `${color.name} souvenir` : site.airport ? 'Airport' : site.cubesAt > s.players.length ? `${site.cubesAt}+ souvenir space` : 'No cube', ...pawns].join(' · '));
    }
    function activity() {
      const { last, finale } = ctx.state;
      if (!last) return '';
      const prefix = finale ? `Final turn · ${finale.reason === 'regions' ? 'five regions stamped' : 'five Tours claimed'} · ` : '';
      if (last.region != null) return `${prefix}${name(last.player)} earned the ${regions[last.region].name} stamp.`;
      if (last.tour) return `${prefix}${name(last.player)} toured ${nodes[last.tour].name}.`;
      if (last.kind === 'draw') return `${prefix}${name(last.player)} drew a Trek card.`;
      if (last.kind === 'journey') return `${prefix}${name(last.player)} started ${JOURNEYS[last.journey].name}.`;
      if (last.at) return `${prefix}${name(last.player)} reached ${nodes[last.at].name}.`;
      return prefix ? prefix.slice(0, -3) : '';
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
          hint = steps() ? reachable.size ? `${moveLabel()}. Drag your traveler or tap a lit stop.` : `${steps()} legs has no legal stop. Change your card selection.` : 'Select Trek cards in your hand, then choose a glowing stop. Use exactly the number of legs shown.';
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
    function awards() {
      const s = ctx.state;
      return SOUVENIRS.map((type, c) => {
        const owner = s.majorities[c];
        return `<article class="trek-award" style="--award:${type.hex}"><div class="trek-award-art"><img src="${art('award-' + type.name.toLowerCase())}" alt=""></div><div><h3>Most ${type.name}</h3><span>${cube(c)} <b>${R.majorityVP(s, c)} VP</b></span><small>${owner == null ? 'Unclaimed' : esc(name(owner))}</small></div></article>`;
      }).join('');
    }
    function publicVP(s,p,i) {
      return s.scores?.[i]?.total ?? p.tokens + R.setsVP(s,p) + p.tours.reduce((sum,id)=>sum+TOURS[id].vp,0)
        + s.majorities.reduce((sum,owner,c)=>sum+(owner===i ? R.majorityVP(s,c) : 0),0);
    }
    function standings() {
      const { state: s, online } = ctx;
      return s.players.map((p, i) => {
        const entry = online?.room.players[i];
        const who = !online ? name(i) : !entry ? 'Open seat' : `${name(i)}${viewer() === i ? ' (you)' : ''}${entry.connected ? '' : ' · offline'}`;
        const score = publicVP(s,p,i);
        const active = i === s.turn && !s.over, site = nodes[p.at];
        return `<article class="trek-seat${active ? ' active' : ''}" style="--pawn:${PAWNS[i]}">
          <div class="trek-seat-name" title="${esc(who)}"><span class="trek-pawn">${i + 1}</span> ${esc(who)}</div>
          ${active && site ? `<div class="trek-seat-position">${esc(locationText(site))}</div>` : ''}
          <div class="trek-seat-score"><b>${score} VP</b>${!s.over && p.regions.length ? ` <span title="Hidden region VP">+ ${p.regions.length} ◆</span>` : ''}</div>
          <small>${p.tours.length} Tours · ${p.handCount ?? p.hand.length} Trek ${(curtain() || i!==viewer()) ? `<span class="trek-hidden" aria-hidden="true">${'<i></i>'.repeat(Math.min(5,p.handCount ?? p.hand.length))}</span>` : ''}</small>
          <div class="trek-cubes">${p.suitcase.map((n, c) => `<span title="${SOUVENIRS[c].name}" aria-label="${n} ${SOUVENIRS[c].name}">${cube(c)}${n}</span>`).join('')}</div>
        </article>`;
      }).join('');
    }
    function passport() {
      const s = ctx.state, i = viewer(), p = s.players[i];
      const wins = SET_POINTS[s.players.length === 2 ? 0 : 1];
      const stamp = p.regions.map(r => !curtain() && s.regionTokens[r] != null ? `${regions[r].name} +${s.regionTokens[r]}` : `${regions[r].name} ◆`);
      return `<div class="trek-passport-title"><span class="trek-seal">${publicVP(s,p,i)} VP</span><h3>${esc(name(i))}</h3><b>${p.tours.length} Tours</b>
        <p>Fill each column with all four colors. Score the rightmost complete set.</p>
        <div class="trek-stamps">${stamp.map(value => `<span class="stamped">✦ ${value}</span>`).join('') || ''}</div>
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
        <div class="trek-hand trek-stock">${button(`<span class="trek-cardback" aria-hidden="true"><small>AIR MAIL</small><b>✈</b><span class="trek-air-count">${deckCount() || discardCount()}</span></span>`, 'blind', { aria: `Blind draw · ${deckCount() || discardCount()} cards${!deckCount() && discardCount() ? ' from reshuffled discards' : ''}`, disabled: !can || !R.blindAvailable(s) })}${s.market.map((c, i) => button(trekFace(c), 'draw', {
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
      return `<div class="trek-tools trek-journey-controls"><b>${stepText(j)}</b>${controls}${button('Skip this effect', 'skip')}</div>`;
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
      const handOffset = parts.hand.querySelector('.trek-handrow .trek-hand')?.scrollLeft;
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
        if (own) {
          const label = `${location}. Ping your pawn on the map.`;
          ping.setAttribute('aria-label', label); ping.title = label;
        } else parts.otherPosition.title = location;
      }
      parts.notice.hidden = !ctx.notice.textContent; setText(parts.notice, ctx.notice.textContent);
      parts.room.hidden = !online;
      if (online && parts.room.dataset.code !== online.code) {
        parts.room.dataset.code = online.code;
        parts.room.innerHTML = button('⧉ ' + esc(online.code), 'invite', { aria: 'Copy invite ' + online.code });
      }
      const sound = root.querySelector('[data-act="sound"]'), muted = GameSfx.isMuted();
      sound.setAttribute('aria-pressed', String(!muted)); setText(sound, muted ? 'Muted' : 'Sound');
      parts.awards.innerHTML = awards(); parts.seats.innerHTML = standings(); parts.market.innerHTML = market(); parts.passport.innerHTML = passport();
      parts.routes.innerHTML = picker();
      parts.hand.innerHTML = itinerary(); parts.tours.innerHTML = tours(); parts.journeys.innerHTML = journeys();
      const handStrip = parts.hand.querySelector('.trek-handrow .trek-hand');
      if (handStrip && handOffset != null) handStrip.scrollLeft = handOffset;
      recolorOptions(from, to);
      root.querySelector('[data-act="locate"]').disabled = !site;
      atlas.update({ state, reachable, own, describe, collect:step()?.collect, pulse: ['move', 'journey'].includes(phase()), origin: phase() === 'fly' || step()?.jump || step()?.swap ? state.players[viewer()].at : null }); inspect();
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
        case 'in': case 'out': case 'fit': case 'locate': atlas.control(act); return;
        case 'exit': ctx.exitGame(); return;
        case 'fullscreen': ctx.toggleFullscreen(); return;
        case 'sound': GameSfx.toggleMute(); b.setAttribute('aria-pressed', String(!GameSfx.isMuted())); setText(b, GameSfx.isMuted() ? 'Muted' : 'Sound'); return;
        case 'help': help.showModal(); return;
        case 'index': index.showModal(); return;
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
      destroy() { events.abort(); atlas.destroy(); if (help.open) help.close(); if (index.open) index.close(); root.replaceChildren(); },
    };
  }
  globalThis.TrekkingUI = { mount };
})();
