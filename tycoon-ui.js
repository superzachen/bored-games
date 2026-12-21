(() => {
  const {
    TYCOON_TOKENS,
    TYCOON_BOARD,
    tycoonHasMonopoly,
    tycoonRent,
    redemptionCost,
    startTokenSelect,
    pickToken,
    finalizeTokens,
    tycoonAction,
  } = TycoonRules;

  const TOKEN_MAP = new Map(TYCOON_TOKENS.map((t) => [t.id, t]));
  const tokenIcon = (id, fallbackNum) => TOKEN_MAP.get(id)?.icon || String(fallbackNum);

  const CITY_ART = {
    Cairo: '🔺',
    Lima: '⛰️',
    Bangkok: '🛕',
    Athens: '🏛️',
    Lisbon: '🚋',
    Dublin: '☘️',
    Prague: '🏰',
    Madrid: '💃',
    Seoul: '🏯',
    Toronto: '🍁',
    Berlin: '🌉',
    Rome: '🏟️',
    Sydney: '⛵',
    Dubai: '🏙️',
    Paris: '🗼',
    Singapore: '🌴',
    Zurich: '🏔️',
    London: '🎡',
    'New York': '🗽',
    'Hong Kong': '🌃',
    Tokyo: '⛩️',
    Monaco: '🛥️',
  };

  // 11x11 perimeter coordinates [row, col] rotated 90° clockwise:
  // GO is bottom-left [11, 1], moving UP left edge -> Jail [1, 1] -> RIGHT top edge ->
  // Free Parking [1, 11] -> DOWN right edge -> Go to Jail [11, 11] -> LEFT bottom edge -> GO.
  const GRID_POS = [
    [11, 1], [10, 1], [9, 1], [8, 1], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1],
    [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [1, 10], [1, 11],
    [2, 11], [3, 11], [4, 11], [5, 11], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11], [11, 11],
    [11, 10], [11, 9], [11, 8], [11, 7], [11, 6], [11, 5], [11, 4], [11, 3], [11, 2],
  ];

  function spaceWatermark(space) {
    if (space.type === 'prop') return CITY_ART[space.name] || '🏙️';
    if (space.type === 'go') return '🏁';
    if (space.type === 'jail') return '🔒';
    if (space.type === 'parking') return '🅿️';
    if (space.type === 'gotojail') return '🚨';
    if (space.type === 'chest') return '🎁';
    if (space.type === 'chance') return '❓';
    if (space.type === 'rail') return '✈️';
    if (space.type === 'tax') return '💸';
    if (space.type === 'util') return space.name.includes('Solar') ? '⚡' : '💧';
    return '';
  }

  const PIP_LAYOUTS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  function sfx(name, opts) {
    globalThis.GameSfx?.play(name, opts);
  }

  function takeSnapshot(state) {
    return {
      phase: state.phase,
      turn: state.turn,
      rollSeq: state.rollSeq,
      pot: state.pot,
      winner: state.winner,
      owners: [...state.owners],
      houses: [...state.houses],
      mortgaged: [...state.mortgaged],
      players: state.players.map((p) => ({
        cash: p.cash,
        pos: p.pos,
        jail: p.jail,
        bankrupt: p.bankrupt,
        token: p.token,
      })),
      trade: Boolean(state.trade),
      lastCardKey: state.lastCard ? `${state.lastCard.deck}:${state.lastCard.player}:${state.lastCard.text}` : null,
    };
  }

  function detectRollLandingSfx(prev, state) {
    if (!prev || !state.lastMove) return null;
    if (state.winner !== null && prev.winner === null) return { name: 'win' };
    if (state.players.some((p, i) => p.bankrupt && !prev.players[i]?.bankrupt)) return { name: 'bankrupt' };

    const moverId = state.lastMove.player;
    const prevMover = prev.players[moverId];
    const nowMover = state.players[moverId];
    if (prevMover && nowMover && !prevMover.jail && nowMover.jail) return { name: 'jail' };

    const cardKey = state.lastCard ? `${state.lastCard.deck}:${state.lastCard.player}:${state.lastCard.text}` : null;
    if (cardKey && cardKey !== prev.lastCardKey) {
      return { name: 'cardDraw', opts: { deck: state.lastCard.deck } };
    }
    if (prev.pot > 0 && state.pot === 0 && state.lastMove.to === 20) return { name: 'jackpot' };
    if (state.pot > prev.pot) return { name: 'tax' };
    if (prevMover?.jail && nowMover && !nowMover.jail && state.lastMove.to !== state.lastMove.from) {
      return { name: 'bailOut' };
    }
    const someoneGotPaid = state.players.some((p, i) => i !== moverId && prev.players[i] && p.cash > prev.players[i].cash);
    if (someoneGotPaid && prevMover && nowMover && nowMover.cash < prevMover.cash) {
      return { name: 'rentPay' };
    }
    return null;
  }

  function playImmediateSfx(prev, state) {
    if (!prev) return;
    if (prev.phase === 'tokens' && state.phase === 'roll') {
      sfx('gameStart');
      return;
    }
    if (state.phase === 'tokens' && state.players.some((p, i) => p.token && p.token !== prev.players[i]?.token)) {
      sfx('tokenPick');
      return;
    }
    if (state.winner !== null && prev.winner === null) {
      sfx('win');
      return;
    }
    if (state.players.some((p, i) => p.bankrupt && !prev.players[i]?.bankrupt)) {
      sfx('bankrupt');
      return;
    }
    if (!prev.trade && state.trade) {
      sfx('tradeOffer');
      return;
    }
    if (prev.trade && !state.trade) {
      const ownersChanged = state.owners.some((o, i) => o !== prev.owners[i]);
      const cashChanged = state.players.some((p, i) => prev.players[i] && p.cash !== prev.players[i].cash);
      sfx(ownersChanged || cashChanged ? 'tradeAccept' : 'tradeDecline');
      return;
    }
    if (state.owners.some((o, i) => o !== null && prev.owners[i] === null)) {
      sfx('buy');
      return;
    }
    const builtIdx = state.houses.findIndex((h, i) => h > prev.houses[i]);
    if (builtIdx !== -1) {
      sfx('build', { hotel: state.houses[builtIdx] === 5 });
      return;
    }
    if (state.mortgaged.some((m, i) => m && !prev.mortgaged[i])) {
      sfx('mortgage', { unmortgage: false });
      return;
    }
    if (state.mortgaged.some((m, i) => !m && prev.mortgaged[i])) {
      sfx('mortgage', { unmortgage: true });
      return;
    }
    if (state.players.some((p, i) => prev.players[i]?.jail > 0 && p.jail === 0)) {
      sfx('bailOut');
      return;
    }
    if ((prev.phase === 'manage' || prev.phase === 'buy') && state.phase === 'roll' && prev.turn !== state.turn) {
      sfx('turnEnd');
    }
  }

  const groups = { brown: '#ce8656', sky: '#8fdafa', pink: '#fc92c4', orange: '#ffa653', red: '#ff6965', yellow: '#ffda5a', green: '#6ad9a2', blue: '#749dff' };
  const shortNames = {
    Community: 'Chest', 'Income Tax': 'Tax', 'Luxury Tax': 'Tax', 'JFK Hub': 'JFK', 'Solar Grid': 'Solar',
    Heathrow: 'LHR', 'Free Parking': 'Park', 'Water Works': 'Water', 'New York': 'NYC',
    'Hong Kong': 'HK', 'Go to Jail': '→ Jail', Singapore: 'SG', Bangkok: 'BKK',
  };
  const seats = ['#91c4ff', '#ffba69', '#96ebc0', '#e9a6ff'];

  function create() {
    let ctx, state, previous, ui, ticker, seconds, picker = 0, animation, autoPicked = false;
    let page = 0, screen = 'board', deed, offer, cashSide = 'offer';
    let viewport, activeCenter, zoom = 1, dx = 0, dy = 0;
    const name = i => ctx.seatDisplayName(i + 1);
    const describe = str => str.replace(/Player (\d+)/g, (_, n) => name(Number(n) - 1));
    const mine = () => !ctx.online || (ctx.online.seat - 1 === state.turn && ctx.online.room.ready && !ctx.online.connection);
    const icon = p => tokenIcon(p.token, p.id + 1);
    function show(next) {
      screen = next; page = 0; ui.request();
    }
    function tick() {
      const left = Math.max(0, Math.ceil((state.tokenDeadline - Date.now()) / 1000));
      if (seconds !== left) {
        seconds = left;
        if (left && left <= 5) sfx('countdownTick', { urgent: left <= 3 });
        ui.request();
      }
      if (!left && !ctx.online && finalizeTokens(state)) ctx.rerender();
    }
    function fit() { dx = dy = 0; zoom = 1; }
    function sync(next, surface) {
      ctx = next; state = ctx.state; ui = surface;
      if (state.phase === 'lobby') {
        picker = 0; autoPicked = false; animation = previous = offer = null; fit(); show('board');
      }
      if (state.phase !== 'tokens') autoPicked = false;
      if (previous && state.rollSeq > previous.rollSeq && state.lastMove?.seq === state.rollSeq) {
        const move = state.lastMove;
        const landing = detectRollLandingSfx(previous, state);
        const count = (move.to - move.from + 40) % 40;
        show('board'); fit();
        if (ui.reduced.matches) {
          sfx('diceLand', { doubles: move.dice[0] === move.dice[1] });
          if (landing) sfx(landing.name, landing.opts);
        } else {
          animation = { move, count, landing, start: performance.now(), beat: -1, step: -1 };
        }
      } else if (previous) playImmediateSfx(previous, state);
      if (previous && (previous.turn !== state.turn || previous.trade !== Boolean(state.trade))) show('board');
      if (state.trade && (!ctx.online || state.trade.to === ctx.online.seat - 1)) show('response');
      previous = takeSnapshot(state);
      clearInterval(ticker);
      if (state.phase === 'tokens') {
        if (!autoPicked) {
          autoPicked = true;
          const fav = globalThis.GameProfile?.load().favoriteToken;
          const who = ctx.online ? ctx.online.seat - 1 : 0;
          if (fav && state.players[who] && !state.players[who].token && !state.players.some(p => p.token === fav)) {
            if (ctx.online) {
              if (!ctx.online.connection) ctx.sendOnline({ type: 'move', kind: 'pickToken', token: fav });
            } else if (!pickToken(state, 0, fav)) {
              const nextIdx = state.players.findIndex(p => !p.token);
              if (nextIdx >= 0) picker = nextIdx;
            }
          }
        }
        ticker = setInterval(tick, 200);
        tick();
      }
    }

    function send(kind, data = {}) {
      if (ctx.online?.connection) return;
      if (ctx.online) {
        ctx.sendOnline({ type: 'move', kind, ...data });
        return;
      }
      let error;
      if (kind === 'hostStart') error = startTokenSelect(state, ctx.players);
      else if (kind === 'pickToken') {
        error = pickToken(state, picker, data.token);
        const next = state.players.findIndex(p => !p.token);
        if (!error && next >= 0) picker = next;
      } else {
        const actor = kind === 'tradeAccept' || kind === 'tradeDecline' ? state.trade.to : state.turn;
        error = tycoonAction(state, { kind, ...data }, Math.random, actor);
      }
      ctx.notice.textContent = error || '';
      if (error) sfx('invalid');
      ctx.rerender();
    }
    function setup(r) {
      const { box, button, row, rect, text, muted, ink, blue, gold } = ui;
      const online = ctx.online;
      const w = Math.min(650, r.w), x = r.x + (r.w - w) / 2, cx = x + w / 2;
      const connected = !online?.connection;
      if (state.phase === 'lobby') {
        const joined = online?.room.players.filter(Boolean) || [];
        const host = !online || online.seat === 1;
        const ready = connected && host && (!online || joined.length >= 2);
        const h = Math.min(330, r.h), y = r.y + (r.h - h) / 2;
        box(rect(x, y, w, h), '#121f35', '#354b69', 18);
        text('WORLD CITIES', cx, y + h * .14, 13, gold, 'center');
        text('City Tycoon', cx, y + h * .29, 30, ink, 'center', w, 850);
        text('2–4 players  ·  $1,500 each  ·  No auctions', cx, y + h * .43, 13, muted, 'center', w - 14);
        if (online) {
          const names = joined.map(p => p.name).join('  ·  ');
          text(names, cx, y + h * .62, 15, blue, 'center', w - 24);
        } else row(rect(x + 18, y + h * .55, w - 36, 38), [2, 3, 4].map(n => [n + ' players', () => ctx.changePlayers(n), n === ctx.players]));
        ui.status = ready ? 'Start game' : host ? 'Waiting for players…' : 'Waiting for host…';
        button(rect(x + 18, y + h - 56, w - 36, 40), ui.status, ready && (() => send('hostStart')), ready);
        return;
      }
      const who = online ? online.seat - 1 : picker;
      const h = Math.min(540, r.h), y = r.y + (r.h - h) / 2;
      ui.status = name(who) + ' · Choose a token · ' + seconds + 's';
      text(ui.status, cx, y + 14, 16, blue, 'center', w);
      row(rect(x, y + 33, w, 32), state.players.map(p => [icon(p) + ' ' + name(p.id), !online && (() => { picker = p.id; }), p.id === who]));
      const cols = h < 300 && w > 480 ? 8 : 4;
      const tw = w / cols, th = (h - 72) / (16 / cols);
      TYCOON_TOKENS.forEach((t, i) => {
        const taken = state.players.find(p => p.token === t.id);
        const selected = taken?.id === who, enabled = connected && (!taken || selected);
        const tile = rect(x + (i % cols) * tw + 3, y + 72 + Math.floor(i / cols) * th, tw - 6, th - 5);
        box(tile, selected ? '#274472' : '#15223a', selected ? blue : '#334663');
        ui.c.save(); if (!enabled) ui.c.globalAlpha = .36;
        text(t.icon, tile.x + tile.w / 2, tile.y + tile.h * (th < 56 ? .5 : .39), Math.min(37, th * .42), ink, 'center');
        if (th >= 56) text(t.label, tile.x + tile.w / 2, tile.y + tile.h * .79, 12, muted, 'center', tile.w - 4);
        ui.c.restore();
        ui.hit(tile, t.label, enabled && (() => send('pickToken', { token: t.id })));
      });
    }

    function zoomAt(factor, p) {
      if (!viewport || !ui.contains(viewport, p)) return;
      const next = ui.clamp(zoom * factor, 1, 4);
      const ax = p.x - viewport.x - viewport.w / 2, ay = p.y - viewport.y - viewport.h / 2;
      dx = ax - (ax - dx) * next / zoom;
      dy = ay - (ay - dy) * next / zoom;
      zoom = next;
    }

    function dice(cx, cy, unit, values, rolling) {
      const { c, box, rect, circle, text, ink } = ui;
      box(rect(cx - unit * 1.6, cy - unit, unit * 3.2, unit * 2), '#0a1326f5', '#5e83b6', 15);
      values.forEach((value, i) => {
        c.save();
        c.translate(cx + (i ? .62 : -.62) * unit, cy - unit * .14);
        if (rolling) c.rotate((i ? -1 : 1) * rolling * .014);
        box(rect(-unit / 2, -unit / 2, unit, unit), ink, null, unit * .16);
        for (const pip of PIP_LAYOUTS[value]) circle((pip % 3 - 1) * unit * .3, (Math.floor(pip / 3) - 1) * unit * .3, unit * .077, '#10203a');
        c.restore();
      });
      text(rolling ? 'Rolling…' : 'Rolled ' + (values[0] + values[1]), cx, cy + unit * .68, unit * .22, ink, 'center');
    }

    function animate(now) {
      if (!animation) return null;
      const a = animation, elapsed = now - a.start;
      const beat = Math.min(6, Math.floor(elapsed / 115));
      if (a.beat !== beat) {
        a.beat = beat;
        if (beat < 6) sfx('diceTick', { step: beat });
        else sfx('diceLand', { doubles: a.move.dice[0] === a.move.dice[1] });
      }
      const progress = Math.max(0, (elapsed - 1260) / 220);
      const step = Math.floor(progress);
      if (step > a.step) {
        a.step = step;
        if (step && step <= a.count) {
          sfx('hop', { step });
          if ((a.move.from + step) % 40 === 0) sfx('passGo');
        }
      }
      if (elapsed >= 1260 && step >= a.count) {
        animation = null;
        if (a.landing) sfx(a.landing.name, a.landing.opts);
        return null;
      }
      ui.request();
      return { elapsed, beat, step, fraction: progress - step, move: a.move };
    }

    function map(r, motion) {
      const { c, box, circle, rect, text, hit, ink, gold, muted, blue, clamp } = ui;
      viewport = r;
      const limit = (zoom - 1) * r.w / 2;
      dx = clamp(dx, -limit, limit); dy = clamp(dy, -limit, limit);
      const u = r.w * zoom / 11;
      const ox = r.x + dx - limit, oy = r.y + dy - limit;
      function center(i) {
        const [row, col] = GRID_POS[i % 40];
        return { x: ox + (col - .5) * u, y: oy + (row - .5) * u };
      }
      c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
      box(r, '#0c1729');
      const cx = ox + 5.5 * u, cy = oy + 5.5 * u;
      const infield = rect(ox + 1.1 * u, oy + 1.1 * u, 8.8 * u, 8.8 * u);
      box(infield, ui.gradient(infield, '#1c3557', '#101c30'), '#375278', 16);
      for (let i = 1; i < 5; i++) {
        c.beginPath(); c.ellipse(cx, cy, u * 3.2, u * .65 * i, -.42, 0, 2 * Math.PI);
        c.strokeStyle = '#8cb7ff20'; c.stroke();
      }
      text('W O R L D   C I T I E S', cx, cy - u * 2.7, u * .29, gold, 'center');
      text('CITY TYCOON', cx, cy - u * 1.85, u * .87, ink, 'center', 8 * u, 900);
      text('Free Parking  ·  $' + state.pot, cx, cy - u, u * .36, blue, 'center');
      const players = state.players;
      players.forEach((p, i) => {
        const x = cx + (i % 2 ? 2 : -2) * u, y = cy + (.45 + Math.floor(i / 2) * 1.7) * u;
        box(rect(x - 1.87 * u, y - .7 * u, 3.74 * u, 1.4 * u), '#0c182cdd', p.id === state.turn ? seats[i] : '#344962', u * .18);
        text(icon(p) + ' ' + name(i), x, y - .24 * u, .35 * u, seats[i], 'center', 3.48 * u);
        text(p.bankrupt ? 'OUT' : '$' + p.cash + (p.jail ? ' · Jail' : ''), x, y + .24 * u, .39 * u, ink, 'center');
      });
      text(state.dice ? 'Dice  ·  ' + state.dice.join(' + ') : 'Select a space to inspect', cx, cy + u * 3.52, .32 * u, muted, 'center');

      TYCOON_BOARD.forEach((sp, i) => {
        const { x, y } = center(i);
        if (state.players[state.turn].pos === i) activeCenter = { x, y };
        const tile = rect(x - u * .48, y - u * .48, .96 * u, .96 * u);
        const owner = state.owners[i];
        const active = motion ? (motion.move.from + motion.step) % 40 === i : state.players[state.turn].pos === i;
        box(tile, active ? '#254368' : i === 0 ? '#1a463e' : '#18263d', active ? gold : '#36445a', .09 * u);
        if (sp.group) box(rect(x - .425 * u, y - .435 * u, .85 * u, .115 * u), groups[sp.group], null, u * .035);
        const art = spaceWatermark(sp);
        c.save(); c.globalAlpha = sp.price ? .21 : .9;
        text(art, x, y + u * .14, u * .44, ink, 'center'); c.restore();
        const price = state.mortgaged[i] ? 'MORT' : owner === null ? '$' + sp.price : '$' + tycoonRent(state, i);
        const nameSize = Math.min(.25 * u, Math.max(8, u * .155));
        const label = u < 52 ? (shortNames[sp.name] || sp.name) : sp.name;
        text(label, x, y - u * (sp.price ? .14 : .28), nameSize, ink, 'center', u * .94, 790);
        if (sp.price) text(price, x, y + u * .16, Math.min(.23 * u, Math.max(8, .18 * u)), muted, 'center');
        if (owner !== null) {
          box(rect(x - .4 * u, y + .325 * u, .8 * u, .085 * u), seats[owner], null, 3);
          for (let j = 0; j < state.houses[i]; j++) circle(x + (j - 2) * u * .14, y + .32 * u, .06 * u, gold);
        }
        const x0 = Math.max(tile.x, r.x), y0 = Math.max(tile.y, r.y);
        const w = Math.min(tile.x + tile.w, r.x + r.w) - x0, h = Math.min(tile.y + tile.h, r.y + r.h) - y0;
        if (!motion && w > 0 && h > 0) hit(rect(x0, y0, w, h), 'Inspect ' + sp.name + ' · ' + i, () => { deed = i; show('deed'); sfx('uiTap'); });
      });
      for (const p of players) {
        if (p.bankrupt && motion?.move.player !== p.id) continue;
        const moving = motion?.move.player === p.id;
        const others = players.filter(q => !q.bankrupt && q.pos === p.pos);
        let { x, y } = center(p.pos);
        if (moving) {
          const idx = motion.move.from + motion.step;
          const a = center(idx), b = center(idx + 1), f = motion.fraction;
          x = a.x + (b.x - a.x) * f;
          y = a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * u * .42;
        } else if (others.length > 1) {
          const slot = others.indexOf(p);
          x += (slot % 2 - .5) * .43 * u;
          y += (Math.floor(slot / 2) - .5) * .43 * u;
        } else y += .14 * u;
        const size = u * (moving ? .32 : others.length > 1 ? .2 : .25);
        circle(x, y, size, '#10182a', seats[p.id]); text(icon(p), x, y, size * 1.42, ink, 'center');
      }
      if (motion && motion.elapsed < 1260) {
        const rolling = motion.beat < 6;
        const values = motion.move.dice.map((v, i) => rolling ? (v + motion.beat * (i + 1)) % 6 + 1 : v);
        dice(r.x + r.w / 2, r.y + r.h / 2, r.w * .17, values, rolling ? motion.elapsed : 0);
      }
      c.restore();
    }
    function beginTrade() {
      const other = state.players.find(p => p.id !== state.turn && !p.bankrupt);
      if (!other) return;
      offer = { to: other.id, offerCash: 0, requestCash: 0, offerProps: [], requestProps: [] };
      cashSide = 'offer'; show('trade');
    }

    function dashboard(r, motion) {
      const { box, rect, text, row, wrap, ink, blue, muted, gold } = ui;
      const p = state.players[state.turn], sp = TYCOON_BOARD[p.pos];
      const x = r.x + 10, w = r.w - 20;
      const compact = r.h < 250;
      const title = state.winner !== null ? name(state.winner) + ' wins!' : motion ? name(motion.move.player) + ' is moving…'
        : mine() ? (ctx.online ? 'Your turn' : name(p.id) + '’s turn') : 'Waiting for ' + name(p.id);
      ui.status = title + ' · ' + sp.name + ' · $' + p.cash;
      box(r, '#111e32', '#304466', 13);
      text(title, x, r.y + 20, 17, blue, 'left', w - 82);
      text('$' + p.cash, x + w, r.y + 20, 16, gold, 'right');
      text(icon(p) + ' ' + sp.name + (p.jail ? ' · In jail' : '') + (p.jailCards ? ' · Free pass ×' + p.jailCards : ''), x, r.y + 46, 14, ink, 'left', w);
      const actions = [];
      const command = (label, kind, primary = false, enabled = true) => actions.push([label, enabled && (() => send(kind)), primary]);
      if (state.winner !== null) actions.push(['Rematch', !ctx.online?.connection && ctx.restartGame, true]);
      else if (!motion && mine()) {
        if (state.trade) command('Withdraw trade', 'tradeDecline');
        else if (state.phase === 'roll') {
          command(p.jail ? 'Roll doubles' : 'Roll dice', 'roll', true);
          if (!p.jail) actions.push(['Trade', beginTrade]);
          if (p.jail) {
            command('Bail $50', 'bail', false, p.cash >= 50);
            if (p.jailCards) command('Free pass', 'useJailCard');
          }
        } else if (state.phase === 'buy') {
          command('Buy $' + sp.price, 'buy', true, p.cash >= sp.price);
          command('Skip', 'skip');
        } else if (state.phase === 'manage') {
          command('End turn', 'end', true);
          actions.push(['Trade', beginTrade]);
        }
      }
      const bh = compact ? 34 : 42;
      const buttons = r.y + r.h - bh - 9;
      const actionY = buttons - bh - 7;
      if (actions.length) row(rect(x, actionY, w, bh), actions);
      const available = (actions.length ? actionY : buttons) - r.y - 65;
      let y = r.y + 64;
      if (available >= 16) {
        const message = motion ? (motion.elapsed < 690 ? 'Rolling…' : 'Rolled ' + motion.move.dice.join(' + '))
          : state.lastCard && state.lastCard.player === p.id && state.phase !== 'roll' ? state.lastCard.text : describe(state.log[0]);
        y = wrap(message, rect(x, y, w, available), 12, state.lastCard ? gold : muted, Math.min(3, Math.floor(available / 17))) + 9;
      }
      if (actionY - y > 44 * state.players.length + 18) {
        text('PORTFOLIOS', x, y + 7, 11, muted); y += 24;
        for (const player of state.players) {
          text(icon(player) + ' ' + name(player.id), x, y + 7, 13, seats[player.id], 'left', w - 84);
          text(player.bankrupt ? 'OUT' : '$' + player.cash, x + w, y + 7, 13, ink, 'right');
          const props = TYCOON_BOARD.filter((_, i) => state.owners[i] === player.id);
          props.forEach((s, j) => box(rect(x + j * Math.min(15, w / props.length), y + 21, Math.min(12, w / props.length - 1), 6), groups[s.group] || muted, null, 2));
          y += 42;
        }
        for (const log of state.log.slice(1)) {
          if (log.startsWith('Host started the match!') || log.startsWith('All tokens locked in')) break;
          if (actionY - y < 42) break;
          y = wrap(describe(log), rect(x, y, w), 12, muted, 2) + 6;
        }
      }
      const center = { x: viewport.x + viewport.w / 2, y: viewport.y + viewport.h / 2 };
      row(rect(x, buttons, w, bh), [
        ['−', () => zoomAt(.75, center), false, 'Zoom out'],
        ['Fit', fit], ['+', () => zoomAt(1.4, ui.contains(viewport, activeCenter) ? activeCenter : center), false, 'Zoom in'],
        ['Activity', !motion && (() => show('log'))],
      ]);
    }

    function sheet(r, title, close = true) {
      const { rect, box, text, ink, button } = ui;
      const w = Math.min(650, r.w), h = Math.min(660, r.h);
      const x = r.x + (r.w - w) / 2, y = r.y + (r.h - h) / 2;
      box(rect(x, y, w, h), '#122039', '#3b5175', 15);
      text(title, x + 14, y + 25, 17, ink, 'left', w - (close ? 92 : 28));
      if (close) button(rect(x + w - 70, y + 8, 60, 34), 'Back', () => show('board'));
      return rect(x + 14, y + 54, w - 28, h - 67);
    }
    function pages(r, items, size, paintItem) {
      const count = Math.max(1, Math.floor((r.h - 40) / size));
      const max = Math.max(0, Math.ceil(items.length / count) - 1);
      page = ui.clamp(page, 0, max);
      items.slice(page * count, (page + 1) * count).forEach((item, i) => paintItem(item, ui.rect(r.x, r.y + i * size, r.w, size - 5)));
      if (max) ui.row(ui.rect(r.x, r.y + r.h - 35, r.w, 35), [
        ['Previous', page > 0 && (() => page--)], [(page + 1) + ' / ' + (max + 1), null],
        ['Next', page < max && (() => page++)],
      ]);
    }
    function activity(r) {
      ui.status = 'Players and activity';
      const body = sheet(r, ui.status);
      const info = state.players.map(p => icon(p) + ' ' + name(p.id) + ' · ' + (p.bankrupt ? 'Bankrupt' : '$' + p.cash + ' · ' + state.owners.filter(o => o === p.id).length + ' properties' + (p.jail ? ' · Jail' : '')));
      pages(body, info.concat(state.log.map(describe)), 56, (item, row) => ui.wrap(item, row, 13, ui.ink, 3));
    }
    function inspect(r) {
      const { text, row, rect, gold, muted, wrap } = ui;
      const sp = TYCOON_BOARD[deed], owner = state.owners[deed], level = state.houses[deed];
      ui.status = sp.name;
      const body = sheet(r, spaceWatermark(sp) + ' ' + sp.name);
      const { x, y, w, h } = body;
      if (!sp.price) {
        const extra = { go: 'Collect $200 when passing GO.', tax: 'Pay $' + sp.amount + ' into Free Parking.', parking: 'Parking pot: $' + state.pot,
          jail: 'Just visiting unless sent to jail.', gotojail: 'Go directly to jail.', chest: 'Draw a Community Chest card.', chance: 'Draw a Chance card.' };
        wrap(extra[sp.type], body, 16);
        return;
      }
      text(owner === null ? 'For sale · $' + sp.price : 'Owner · ' + name(owner), x, y + 10, 16, gold, 'left', w);
      text(state.mortgaged[deed] ? 'Mortgaged' : 'Rent $' + tycoonRent(state, deed) + (level ? level === 5 ? ' · Hotel' : ' · Houses: ' + level : ''), x, y + 37, 14);
      const facts = sp.rents ? 'Rent: ' + sp.rents.map((price, i) => (i === 0 ? 'Base' : i === 5 ? 'Hotel' : i + 'H') + ' $' + price).join(' · ') + ' · Build $' + sp.houseCost
        : sp.type === 'rail' ? 'Hubs: 1 $25 · 2 $50 · 3 $100 · 4 $200' : 'Rent is 4× the roll, or 10× if both utilities are owned.';
      wrap(facts, rect(x, y + 58, w), 13, muted, 4);
      if (owner === state.turn && mine() && ['manage', 'roll'].includes(state.phase)) {
        const buttons = [];
        if (level < 5 && sp.group && tycoonHasMonopoly(state, owner, sp.group)) {
          buttons.push([(level === 4 ? 'Hotel' : 'House') + ' $' + sp.houseCost, () => send('build', { space: deed }), true]);
        }
        buttons.push(state.mortgaged[deed] ? ['Redeem $' + redemptionCost(sp), () => send('unmortgage', { space: deed })]
          : ['Mortgage $' + Math.floor(sp.price / 2), () => send('mortgage', { space: deed })]);
        row(rect(x, y + h - 40, w, 40), buttons);
      }
    }

    function trade(r) {
      const { rect, text, row, button, ink, muted, gold, wrap } = ui;
      if (screen === 'response') {
        const t = state.trade;
        const describeDeed = i => TYCOON_BOARD[i].name + (state.mortgaged[i] ? ' · mortgaged' : '');
        ui.status = 'Trade from ' + name(t.from) + ' to ' + name(t.to);
        const b = sheet(r, ui.status, false);
        const details = ['Offers $' + t.offerCash, ...t.offerProps.map(i => '+ ' + describeDeed(i)),
          'Requests $' + t.requestCash, ...t.requestProps.map(i => '− ' + describeDeed(i))];
        pages({ ...b, h: b.h - 46 }, details, 28, (item, a) => text(item, a.x, a.y + 12, 14, ink, 'left', a.w));
        row(rect(b.x, b.y + b.h - 40, b.w, 40), [['Accept', !ctx.online?.connection && (() => send('tradeAccept')), true], ['Decline', !ctx.online?.connection && (() => send('tradeDecline'))]]);
        return;
      }
      const giving = cashSide === 'offer';
      const who = giving ? state.turn : offer.to;
      const cash = cashSide + 'Cash', props = offer[cashSide + 'Props'];
      ui.status = 'Trade with ' + name(offer.to);
      const b = sheet(r, ui.status);
      const { x, y, w, h } = b;
      const foot = rect(x, y + h - 36, w, 36);
      if (screen === 'properties') {
        const eligible = state.owners.flatMap((owner, i) => owner === who && !state.houses[i] ? [i] : []);
        if (!eligible.length) wrap('No eligible properties.', b, 14, muted);
        pages({ ...b, h: h - 43 }, eligible, 41, (i, a) => {
          const chosen = props.includes(i);
          button(a, (chosen ? '✓ ' : '') + TYCOON_BOARD[i].name + (state.mortgaged[i] ? ' · mortgaged' : ''), () => {
            if (chosen) props.splice(props.indexOf(i), 1);
            else props.push(i);
          }, chosen);
        });
        button(foot, 'Done', () => show('trade'), true);
        return;
      }
      const others = state.players.filter(p => !p.bankrupt && p.id !== state.turn);
      const step = Math.min(56, (h - 40) / 4);
      row(rect(x, y, w, step - 5), others.map(p => [name(p.id), () => {
        if (p.id !== offer.to) { offer.to = p.id; offer.requestProps = []; offer.requestCash = 0; }
      }, p.id === offer.to]));
      row(rect(x, y + step, w, step - 5), ['offer', 'request'].map(side => [
        (side === 'offer' ? 'Give' : 'Ask') + ' $' + offer[side + 'Cash'] + ' · ' + offer[side + 'Props'].length + (offer[side + 'Props'].length === 1 ? ' deed' : ' deeds'),
        () => { cashSide = side; }, side === cashSide,
      ]));
      row(rect(x, y + step * 2, w, step - 5), [-100, -10, -1, 1, 10, 100].map(n => [(n > 0 ? '+' : '') + n,
        () => { offer[cash] = ui.clamp(offer[cash] + n, 0, state.players[who].cash); }]));
      button(rect(x, y + step * 3, w, step - 5), giving ? 'Choose properties to give' : 'Choose properties to request', () => show('properties'));
      if (h - step * 4 > 88) wrap(name(who) + ' · $' + state.players[who].cash + ' available · ' + props.map(i => TYCOON_BOARD[i].name).join(', '), rect(x, y + step * 4 + 4, w), 13, gold);
      const valid = offer.offerCash || offer.requestCash || offer.offerProps.length || offer.requestProps.length;
      button(foot, 'Send offer', valid && (() => { show('board'); send('tradePropose', offer); }), true);
    }

    function paint(surface, context, r, now) {
      viewport = null;
      if (state.phase === 'lobby' || state.phase === 'tokens') return setup(r);
      const motion = animate(now);
      if (screen === 'log') return activity(r);
      if (screen === 'deed') return inspect(r);
      if (screen !== 'board') return trade(r);
      const wide = r.w >= r.h + 246 || (r.h < 415 && r.w >= 440);
      const size = wide ? Math.min(r.h, r.w - 246) : Math.min(r.w, r.h - 179);
      const side = Math.max(80, size);
      const panelW = Math.min(394, r.w - side - 10);
      const x = r.x + (r.w - side - (wide ? panelW + 10 : 0)) / 2;
      const y = wide ? r.y + (r.h - side) / 2 : r.y;
      map(ui.rect(x, y, side, side), motion);
      const panel = wide ? ui.rect(x + side + 10, r.y, panelW, r.h) : ui.rect(r.x, y + side + 9, r.w, r.h - side - 9);
      dashboard(panel, motion);
    }
    return {
      sync, paint, zoom: zoomAt,
      pan(start, x, y) {
        if (viewport && ui.contains(viewport, start)) { dx += x; dy += y; }
      },
      destroy: () => clearInterval(ticker),
    };
  }

  globalThis.TycoonUI = { create };
})();
