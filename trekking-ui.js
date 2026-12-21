(() => {
  const { nodes, regions } = TrekkingMap;
  const R = TrekkingRules;
  const { COLORS, JOURNEYS, TOURS, HAND_LIMIT, REGION_VP } = R;
  const { PAWNS } = TrekkingCanvas;
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const sfx = name => GameSfx.play(name);
  const sprite = (color, value = '') => {
    const c = COLORS[color];
    return `<span class="trek-chip" role="img" style="--chip:${c.hex}" title="${c.name}" aria-label="${c.name}${value === '' ? '' : ' ' + value}">${c.symbol}${value === '' ? '' : ' ' + value}</span>`;
  };
  const button = (text, action, { disabled = false, primary = false, data = '', label = '', pressed } = {}) =>
    `<button type="button" class="button button-${primary ? 'primary' : 'outline'}" data-act="${action}" ${data}` +
    `${label ? ` aria-label="${esc(label)}"` : ''}${pressed != null ? ` aria-pressed="${pressed}"` : ''}${disabled ? ' disabled' : ''}>${text}</button>`;
  const finaleText = { tours: 'five Tours claimed', regions: 'five regions cleared', deck: 'Tour deck exhausted' };

  function mount(root) {
    root.innerHTML = `
      <header class="trek-header">
        <div><span class="eyebrow">BORED GAMES · THE ATLAS</span><h2>Trekking the World</h2></div>
        <div class="trek-tools">
          <span data-part="room"></span>
          ${button('Rules', 'help')}${button('Sound', 'sound', { pressed: true })}
          ${document.fullscreenEnabled ? button('⛶', 'fullscreen', { label: 'Toggle fullscreen' }) : ''}
          ${button('Exit', 'exit')}
        </div>
      </header>
      <div class="trek-hud">
        <div class="trek-turn"><strong data-part="turn" role="status" tabindex="-1"></strong><span data-part="activity"></span></div>
        <div class="trek-seats" data-part="seats" aria-label="Player standings"></div>
      </div>
      <p class="trek-notice" data-part="notice" role="status" hidden></p>
      <div class="trek-workspace">
        <section class="trek-atlas" aria-label="Atlas and route planner">
          <div class="trek-maptools">
            <span>WORLD ATLAS <small>· dashed lines connect airports</small></span>
            <div class="trek-tools">${button('−', 'out', { label: 'Zoom out' })}${button('+', 'in', { label: 'Zoom in' })}${button('Fit', 'fit', { label: 'Fit atlas to window' })}</div>
          </div>
          <canvas tabindex="0" aria-label="World map. Arrow keys pan, plus and minus zoom, zero fits. Use the route picker below the map to move by keyboard."></canvas>
          <div class="trek-mapkey" data-part="inspect"></div>
          <div class="trek-route" data-part="route" hidden></div>
        </section>
        <aside class="trek-desk" aria-label="Cards and itinerary" data-part="desk"></aside>
      </div>
      <dialog class="trek-help" aria-labelledby="trek-help-title">
        <div class="dialog-heading"><h2 id="trek-help-title">Your field guide</h2><form method="dialog"><button class="icon-button" aria-label="Close rules">×</button></form></div>
        <ol>
          <li><b>Start.</b> Each traveler begins at a different airport with three Trek cards and an empty suitcase.</li>
          <li><b>Draw.</b> Take one from the five-card display or draw blind. Trek discards are shuffled back in as needed.</li>
          <li><b>Move.</b> Select Trek cards whose numbers add up to the exact number of legs. Airports are regular stops; dashed routes cost one leg each. You may pass a pawn but cannot land on it or visit any stop twice on one move. Only your landing stop gives you a cube. Take the last cube in a region for ${REGION_VP} VP.</li>
          <li><b>Tour.</b> Stand at a face-up Tour and pay its color cost, ignoring Trek numbers. Your lowest-value matching cards are spent first. Some Tours also draw a blind card.</li>
          <li><b>Journey.</b> Each face-up Journey can be taken once per player. Its card explains what it does.</li>
          <li><b>Finish a turn.</b> Take up to two actions in any order; repeats are allowed. Press End turn and select any cards above the ${HAND_LIMIT}-card limit to discard.</li>
          <li><b>Final round.</b> A fifth Tour, fifth completed region, or empty Tour draw deck ends the game after the last seat finishes this round.</li>
          <li><b>Scoring.</b> Add Tour, region and Journey VP. Each souvenir color pays 5 VP for first and 3 for second (only first pays in two-player games). A tie splits the points for the places it uses, rounded down; zero cubes never place. Break ties by number of Tours, then total cubes. If still tied, share the win.</li>
        </ol>
        <p>Drag or pinch the atlas, use the zoom buttons, or use arrow keys and +/− when the map is focused. The route picker lists the same destinations the map highlights.</p>
      </dialog>`;
    const parts = Object.fromEntries([...root.querySelectorAll('[data-part]')].map(el => [el.dataset.part, el]));
    const help = root.querySelector('dialog');
    const controller = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: controller.signal });
    let ctx, shownTurn = null, previous, selected = new Set(), mode = null, pending = false;
    let inspectId = null, routes = new Map(), routeValue = '';
    const map = TrekkingCanvas.mount(root.querySelector('canvas'), id => { inspectId = id; showInspection(); }, move);
    const name = i => ctx.seatDisplayName(i + 1);
    const viewer = () => ctx.online ? ctx.online.seat - 1 : ctx.state.turn;
    const curtain = () => !ctx.online && !ctx.state.over && shownTurn !== ctx.state.turnNumber;
    const ready = () => !ctx.online || (!ctx.online.connection && ctx.online.room.ready);
    const mine = () => !ctx.state.over && ready() && !curtain() && !pending && ctx.state.turn === viewer();
    const hasAction = () => mine() && ctx.state.actions > 0;
    const hand = () => curtain() || ctx.state.over ? [] : ctx.state.players[viewer()].hand;
    const steps = () => mode === 'express' ? 2 : hand().reduce((sum, c) => sum + (selected.has(c.id) ? c.value : 0), 0);
    const deckCount = state => state.deckCount ?? state.deck.length;
    const discardCount = state => state.discardCount ?? state.discard.length;
    const tourCount = state => state.tourDeckCount ?? state.tourDeck.length;
    const setText = (el, str) => { if (el.textContent !== str) el.textContent = str; };

    function showInspection() {
      const { state } = ctx;
      const n = nodes[inspectId];
      if (n) {
        const color = COLORS[state.souvenirs[n.id]];
        const players = state.players.flatMap((p, i) => p.at === n.id ? [name(i)] : []);
        const path = routes.get(n.id);
        setText(parts.inspect, path ? `${path.length - 1} legs: ${path.map(id => nodes[id].name).join(' → ')}`
          : [n.name, color ? `${color.name} souvenir` : n.airport ? 'Airport hub' : 'No souvenir',
            state.tourMarket.includes(n.id) ? 'Tour on display' : '', ...players].filter(Boolean).join(' · '));
      } else setText(parts.inspect, 'Gold ring: face-up Tour · Green ring: legal stop · Numbered marker: trekker');
    }

    function activity() {
      const { state } = ctx;
      const e = state.last;
      if (!e) return 'Pick up Trek cards, then chart your route.';
      if (e.kind === 'end') return `${name(e.player)} ended their turn.`;
      if (e.kind === 'draw') return `${name(e.player)} drew a Trek card.`;
      if (e.kind === 'tour') return `${name(e.player)} toured ${nodes[e.at].name} (+${TOURS[e.at].vp} VP).`;
      const suffix = e.region == null ? (e.cube == null ? '' : ` · ${COLORS[e.cube].name} souvenir`)
        : ` · Completed ${regions[e.region].name} (+${REGION_VP} VP)`;
      if (e.at) return `${name(e.player)} reached ${nodes[e.at].name}${suffix}.`;
      return `${name(e.player)} took ${JOURNEYS[e.journey].name}.`;
    }

    function showSeats() {
      const { state, online } = ctx;
      parts.seats.innerHTML = state.players.map((p, i) => {
        const entry = online?.room.players[i];
        const who = !online ? name(i) : !entry ? 'Open seat' : `${name(i)}${viewer() === i ? ' (you)' : ''}${entry.connected ? '' : ' · offline'}`;
        const score = state.scores?.[i]?.total ?? p.regions.length * REGION_VP + p.tours.reduce((sum, id) => sum + TOURS[id].vp, 0);
        const handCount = p.handCount ?? p.hand.length;
        return `<div class="trek-seat${i === state.turn && !state.over ? ' active' : ''}" style="--pawn:${PAWNS[i]}">
          <div class="trek-seat-name" title="${esc(who)}"><span class="trek-pawn">${i + 1}</span> ${esc(who)}</div>
          <span>${score} VP · ${p.tours.length} Tours · ${handCount} Trek</span>
          <div class="trek-cubes" aria-label="Suitcase">${p.suitcase.map((n, j) => sprite(j, n)).join('')}</div></div>`;
      }).join('');
    }

    function finalScores() {
      const { state } = ctx;
      return `<section class="trek-panel trek-results"><p class="eyebrow">FINAL STANDINGS</p><h3>${esc(state.winners.map(name).join(' & '))} ${state.winners.length === 1 ? 'wins' : 'share the win'}</h3>
        ${state.scores.map((s, i) => `<div class="trek-result"><b>${esc(name(i))} · ${s.total} VP</b><small>Tours ${s.tours} · Regions ${s.regions} · Journeys ${s.journeys}</small>
          <small>Souvenir majority VP</small><div class="trek-cubes" aria-label="Souvenir majority points">${s.majorities.map((n, j) => sprite(j, n)).join('')}</div></div>`).join('')}
        ${button('Rematch', 'rematch', { primary: true, disabled: !ready() || pending })}</section>`;
    }

    function itinerary() {
      const { state, online } = ctx;
      const canChoose = !online && state.revision === 0;
      const counts = canChoose ? `<div class="trek-tools" aria-label="Local player count">${[2, 3, 4].map(n => button(`${n} players`, 'players', {
        data: `data-count="${n}"`, pressed: state.players.length === n, disabled: state.players.length === n,
      })).join('')}</div>` : '';
      if (curtain()) return `<section class="trek-panel trek-curtain"><p class="eyebrow">PRIVATE HANDOFF</p><h3>Pass to ${esc(name(state.turn))}</h3>
        <p>Trek cards stay hidden until the next traveler is ready.</p>${button('Reveal my hand', 'reveal', { primary: true })}${counts}</section>`;
      if (!ready()) return `<section class="trek-panel"><h3>${online.connection ? 'Connection lost' : 'Waiting for travelers'}</h3>
        <p>${online.connection ? 'Actions will be available once you reconnect.' : `Share room code ${esc(online.code)} to fill the remaining seats.`}</p>
        ${online.connection === 'offline' ? button('Retry connection', 'retry', { primary: true }) : ''}</section>`;
      const cards = hand();
      const excess = Math.max(0, cards.length - HAND_LIMIT);
      const discardMode = mode === 'discard' || state.actions === 0;
      const canSelect = hasAction() || (mine() && Boolean(excess));
      const photo = nodes[state.players[viewer()].at];
      const choose = cards.map(c => button(sprite(c.color, c.value), 'card', {
        data: `data-id="${c.id}"`, disabled: !canSelect, pressed: selected.has(c.id),
        label: `${COLORS[c.color].name} ${c.value} Trek card`,
      })).join('');
      const tip = !hasAction() && !mine() ? 'Only you can see your hand.'
        : discardMode ? excess ? `Select ${excess} to discard · ${selected.size} selected` : 'All actions spent. End your turn.'
          : mode === 'express' ? 'Express Route · choose a stop exactly 2 legs away.'
            : selected.size ? `${steps()} legs · ${routes.size ? `${routes.size} reachable stops` : 'no reachable stop'}` : 'Select Trek cards to plot a route.';
      return `<section class="trek-panel"><div class="trek-panel-top"><div><p class="eyebrow">YOUR ITINERARY</p><h3>${esc(photo.name)}</h3></div>
        ${button(excess && !discardMode ? 'Discard & end' : state.actions > 0 && !discardMode ? 'End early' : 'End turn', 'end', {
          primary: discardMode, disabled: !mine() || (discardMode && excess !== selected.size),
        })}</div>
        <p class="trek-caption" role="status">${tip}</p>
        <div class="trek-hand" aria-label="Your Trek cards">${choose || '<small>No Trek cards in hand.</small>'}</div>
        ${mode || selected.size ? button('Clear selection', 'clear', { disabled: !mine() }) : ''}${counts}</section>`;
    }

    function market() {
      const { state } = ctx;
      const can = hasAction();
      return `<section class="trek-panel"><div class="trek-panel-top"><div><p class="eyebrow">T R E K</p><h3>Card display</h3></div>
        ${button(`Blind draw · ${deckCount(state)}`, 'blind', { disabled: !can || deckCount(state) + discardCount(state) === 0 })}</div>
        <div class="trek-hand" aria-label="Face-up Trek cards">${state.market.map((c, i) => button(sprite(c.color, c.value), 'draw', {
        data: `data-id="${c.id}" data-slot="${i}"`, label: `Draw ${COLORS[c.color].name} ${c.value}`, disabled: !can,
      })).join('')}</div><small>${discardCount(state)} in discard</small></section>`;
    }

    function tours() {
      const { state } = ctx;
      const here = state.players[state.turn].at;
      return `<section class="trek-panel"><div class="trek-panel-top"><div><p class="eyebrow">D E S T I N A T I O N S</p><h3>Tour cards</h3></div><small>${tourCount(state)} in deck</small></div>
        <div class="trek-tours">${state.tourMarket.map(id => {
          const t = TOURS[id], n = nodes[id];
          const affordable = hasAction() && here === id && Boolean(R.tourPayment(hand(), id));
          return `<article class="trek-tour${affordable ? ' affordable' : ''}">
            <small>${regions[n.region].name} · ${t.vp} VP</small><b>${n.name}</b><div class="trek-cubes" aria-label="Trek color cost">${t.cost.map(color => sprite(color)).join('')}</div>
            ${t.bonus ? '<small>+1 blind Trek card</small>' : ''}
            ${hasAction() && here === id ? `<small>${affordable ? 'Ready to tour' : 'Need matching Trek colors'}</small>` : ''}
            <div class="trek-tools">${button('Locate', 'locate', { data: `data-id="${id}"`, label: `Locate ${n.name}` })}
            ${button('Tour', 'tour', { data: `data-id="${id}"`, label: `Tour ${n.name}`, primary: affordable, disabled: !affordable })}</div></article>`;
        }).join('')}</div></section>`;
    }

    function journeys() {
      const { state } = ctx;
      const p = state.players[viewer()];
      const options = (values, prefix) => COLORS.map((c, i) => values[i] ? `<option value="${i}">${c.name} (${values[i]})</option>` : '').join('');
      return `<section class="trek-panel"><p class="eyebrow">F I E L D W O R K</p><h3>Journeys</h3>
        ${state.journeys.map(id => {
          const j = JOURNEYS[id], can = hasAction() && R.journeyAvailable(state, viewer(), id);
          return `<div class="trek-journey"><b>${j.name}</b><p>${j.text}</p>${id === 'exchange' && mode === id && can
            ? `<div class="trek-tools"><label>Give <select id="trek-give">${options(p.suitcase)}</select></label><label>Take <select id="trek-take"></select></label>
              ${button('Trade', 'trade', { primary: true })}</div>`
            : button(mode === id ? 'Choose a stop on the map' : !curtain() && p.journeys.includes(id) ? 'Used' : 'Take Journey', 'journey', {
              data: `data-id="${id}"`, label: `Take Journey: ${j.name}`, disabled: !can || mode === id, primary: can,
            })}</div>`;
        }).join('')}</section>`;
    }

    function showRoute() {
      parts.route.hidden = routes.size === 0;
      if (!routes.has(routeValue)) routeValue = '';
      parts.route.innerHTML = routes.size ? `<label for="trek-stop">${steps()} legs</label>
        <select id="trek-stop" aria-label="Reachable stops"><option value="">Choose a reachable stop…</option>
        ${[...routes.keys()].sort((a, b) => nodes[a].name.localeCompare(nodes[b].name)).map(id => `<option value="${id}"${routeValue === id ? ' selected' : ''}>${nodes[id].name}</option>`).join('')}</select>
        ${button('Move', 'route', { primary: true, disabled: !routeValue })}` : '';
    }

    function fillTrade(give, take) {
      const select = root.querySelector('#trek-take');
      if (!select) return;
      const from = root.querySelector('#trek-give');
      if (give != null) from.value = give;
      select.innerHTML = COLORS.map((c, i) => String(i) !== from.value && ctx.state.reserve[i]
        ? `<option value="${i}">${c.name} (${ctx.state.reserve[i]})</option>` : '').join('');
      if (take && [...select.options].some(o => o.value === take)) select.value = take;
      root.querySelector('[data-act="trade"]').disabled = select.value === '';
    }

    function paint({ focus } = {}) {
      const { state, online } = ctx;
      const active = document.activeElement;
      const focusId = active?.id;
      const { act, id, slot } = active?.dataset ?? {};
      const restore = root.contains(active) && (parts.desk.contains(active) || parts.route.contains(active));
      const oldGive = root.querySelector('#trek-give')?.value, oldTake = root.querySelector('#trek-take')?.value;
      routes = hasAction() && mode !== 'discard' && mode !== 'exchange' ? R.routesFrom(state, viewer(), steps()) : new Map();
      const status = online?.connection === 'offline' ? 'Disconnected'
        : online?.connection ? 'Reconnecting to the table…' : 'Waiting for players…';
      setText(parts.turn, !ready() ? status : state.over ? 'Expedition complete'
        : `Round ${state.round} · ${name(state.turn)} · ${state.actions} ${state.actions === 1 ? 'action' : 'actions'}`);
      setText(parts.activity, `${state.finale ? `Final round (${finaleText[state.finale.reason]}) · ` : ''}${activity()}`);
      parts.notice.hidden = !ctx.notice.textContent;
      setText(parts.notice, ctx.notice.textContent);
      showSeats();
      if (online && parts.room.dataset.code !== online.code) {
        parts.room.dataset.code = online.code;
        parts.room.innerHTML = button('⧉ ' + esc(online.code), 'invite', { label: 'Copy invite ' + online.code });
      }
      const sound = root.querySelector('[data-act="sound"]'), muted = GameSfx.isMuted();
      sound.setAttribute('aria-pressed', String(!muted));
      setText(sound, muted ? 'Muted' : 'Sound');
      parts.desk.innerHTML = state.over ? finalScores() : itinerary() + market() + tours() + journeys();
      fillTrade(oldGive, oldTake);
      showRoute();
      map.update({ state, reachable: routes });
      showInspection();
      if (focus || restore) {
        // Keep Tab order stable as affordability and card faces update.
        const selector = focus ? `[data-act="${focus}"]` : focusId ? `#${focusId}`
          : act ? `[data-act="${act}"]${slot != null ? `[data-slot="${slot}"]` : id ? `[data-id="${id}"]` : ''}` : '';
        const target = selector && root.querySelector(selector + ':not(:disabled)');
        (target || root.querySelector('[data-act="end"]:not(:disabled)') || parts.turn).focus({ preventScroll: true });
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
        ctx.notice.textContent = error || '';
        if (error) { sfx('invalid'); paint(); }
        else ctx.rerender();
      }
    }

    function move(to) {
      if (routes.has(to) && hasAction()) submit(mode === 'express' ? { kind: 'journey', journey: 'express', to }
        : { kind: 'move', cards: [...selected], to });
    }

    function clearSelection() {
      selected.clear(); mode = null; routeValue = '';
    }

    on(root, 'click', async event => {
      const b = event.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const { act, id, count } = b.dataset;
      switch (act) {
        case 'exit': ctx.exitGame(); return;
        case 'fullscreen': ctx.toggleFullscreen(); return;
        case 'sound': GameSfx.toggleMute(); b.setAttribute('aria-pressed', String(!GameSfx.isMuted())); setText(b, GameSfx.isMuted() ? 'Muted' : 'Sound'); return;
        case 'help': help.showModal(); return;
        case 'fit': map.fit(); return;
        case 'in': map.zoom(1.35); return;
        case 'out': map.zoom(1 / 1.35); return;
        case 'invite': {
          const code = ctx.online.code;
          let msg = 'Invite copied.';
          try { await navigator.clipboard.writeText(`${location.origin}/?room=${code}`); }
          catch { msg = `Share room code ${code}.`; }
          if (!controller.signal.aborted) { ctx.notice.textContent = msg; parts.notice.hidden = false; setText(parts.notice, msg); }
          return;
        }
        case 'retry': ctx.retry(); return;
        case 'locate': map.locate(id); return;
        case 'players': ctx.changePlayers(Number(count)); return;
        case 'reveal': shownTurn = ctx.state.turnNumber; sfx('tileSwish'); paint({ focus: 'card' }); return;
        case 'rematch':
          pending = Boolean(ctx.online);
          ctx.restartGame();
          if (pending) paint();
          return;
      }
      if (!mine()) return;
      ctx.notice.textContent = '';
      switch (act) {
        case 'card':
          if (mode === 'express' || mode === 'exchange') clearSelection();
          if (selected.has(id)) selected.delete(id); else selected.add(id);
          sfx('uiTap'); break;
        case 'clear': clearSelection(); break;
        case 'draw': return submit({ kind: 'draw', card: id });
        case 'blind': return submit({ kind: 'draw', card: 'blind' });
        case 'tour': return submit({ kind: 'tour', tour: id });
        case 'route': return move(routeValue);
        case 'journey':
          if (id === 'express' || id === 'exchange') { clearSelection(); mode = id; break; }
          return submit({ kind: 'journey', journey: id });
        case 'trade': return submit({ kind: 'journey', journey: 'exchange', from: Number(root.querySelector('#trek-give').value), to: Number(root.querySelector('#trek-take').value) });
        case 'end': {
          const excess = Math.max(0, hand().length - HAND_LIMIT);
          if (excess && mode !== 'discard' && ctx.state.actions > 0) { clearSelection(); mode = 'discard'; break; }
          return submit({ kind: 'end', cards: excess ? [...selected] : [] });
        }
      }
      paint();
    });
    on(root, 'change', e => {
      if (e.target.id === 'trek-stop') {
        routeValue = e.target.value;
        root.querySelector('[data-act="route"]').disabled = !routeValue;
        map.inspect(routeValue || null);
      } else if (e.target.id === 'trek-give') fillTrade();
    });

    function update(next) {
      ctx = next;
      const { state } = ctx;
      const before = previous;
      if (!before || before.revision !== state.revision || before.turn !== state.turnNumber || ctx.online?.connection) {
        clearSelection(); pending = false;
        if (before && state.last && state.revision > before.revision) {
          const sounds = { draw: 'cardDraw', move: state.last.cube == null ? 'hop' : 'tilePlace', tour: 'meldSuccess', journey: 'buy', end: 'turnEnd' };
          sfx(state.over ? 'win' : sounds[state.last.kind]);
        }
        if (before && state.revision < before.revision) map.fit();
      }
      previous = { revision: state.revision, turn: state.turnNumber };
      paint({ focus: curtain() && before?.turn !== state.turnNumber && before ? 'reveal' : null });
      if (curtain() && before && before.turn !== state.turnNumber) parts.desk.scrollTop = 0;
    }
    return {
      update,
      request() { pending = false; paint(); },
      destroy() { controller.abort(); map.destroy(); if (help.open) help.close(); root.replaceChildren(); },
    };
  }
  globalThis.TrekkingUI = { mount };
})();
