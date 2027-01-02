(() => {
  const {
    MONOPOLY_MONEY,
    formatMonopolyMoney,
  } = MonopolyLocations;
  const fmt = formatMonopolyMoney;
  const cur = () => MONOPOLY_MONEY.symbol;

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

  function breakDownBills(cash) {
    let rem = Math.max(0, Math.floor(Number(cash) || 0));
    const sorted = [...MONOPOLY_MONEY.denominations].sort((a, b) => b.value - a.value);
    const stacks = [];
    for (const d of sorted) {
      if (d.value <= 0) continue;
      const count = Math.floor(rem / d.value);
      if (count > 0) {
        stacks.push({ ...d, count });
        rem -= count * d.value;
      }
    }
    return stacks;
  }

  const TOKEN_MAP = new Map(TYCOON_TOKENS.map((t) => [t.id, t]));
  const tokenIcon = (id, fallbackNum) => TOKEN_MAP.get(id)?.icon || String(fallbackNum);

  // Die-cut outlines and recessed details in a common 40-unit mould.
  const moulds = {
    cat: ['M3 3L14 9Q20 7 26 9L37 3V24C37 40 3 40 3 24Z', 'M9 18l8 3-5 3zM31 18l-8 3 5 3zM17 26h6l-3 4z'],
    dog: ['M10 6Q20 2 30 6L39 19L32 25L30 20V31Q20 40 10 31V20L8 25L1 19Z', 'M10 6L8 22M30 6L32 22M16 24H24L20 29Z'],
    dino: ['M2 19L14 25L19 9L24 4H36L38 15H26L25 21H30V25H24L28 35H20L17 30L14 35H7L10 29Z', 'M26 11H36'],
    rocket: ['M20 1Q31 10 30 21L37 32L26 29L25 34H15L14 29L3 32L10 21Q9 10 20 1Z', 'M16 16a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M14 27H26'],
    crown: ['M2 8L12 17L20 3L28 17L38 8L33 33H7Z', 'M7 27H33M20 16L23 20L20 24L17 20Z'],
    fox: ['M2 2L15 10H25L38 2L34 19L38 24L20 36L2 24L6 19Z', 'M6 19L16 24L20 31L24 24L34 19'],
    panda: ['M6 16C-5 4 11 -1 15 8H25C29 -1 45 4 34 16C44 43 -4 43 6 16Z', 'M10 24L15 18M30 24L25 18M17 27H23L20 30Z'],
    car: ['M2 27V18L9 16L15 8H27L32 17L38 20V28H34A5 5 0 0 1 24 28H16A5 5 0 0 1 6 28Z', 'M12 17L16 11H25L29 17ZM20 11V17M8 26H14M26 26H32'],
    dragon: ['M4 3L17 9L26 2L25 12L38 19L34 26L21 23L29 35H5L11 25L2 27L9 18L2 16L11 13Z', 'M18 14L24 17M26 21L35 23'],
    unicorn: ['M3 34L10 22L3 23L11 10L9 3L20 10L35 1L26 15L37 24L31 29L20 23L23 35Z', 'M11 10L16 16L9 29M21 16L24 18'],
    robot: ['M5 11H18V4H22V11H35V17H39V28H35V34H5V28H1V17H5Z', 'M11 18H16V22H11ZM24 18H29V22H24ZM13 28H27'],
    ghost: ['M5 35V18C5 -2 35 -2 35 18V35L28 30L20 36L12 30Z', 'M14 16V21M26 16V21'],
    shark: ['M2 13L11 20L18 16L14 5Q25 8 26 16L39 23L27 24L33 29H16L11 25L2 31L5 22Z', 'M20 20L18 25M24 20L22 25'],
    penguin: ['M10 34L7 28L2 31L7 16C9 -1 31 -1 33 16L38 31L33 28L30 34Z', 'M12 30Q20 6 28 30M17 15H23L20 19Z'],
    hat: ['M6 6Q20 1 34 6L30 26H38V32Q20 37 2 32V26H10Z', 'M10 21H30M10 26H30'],
    ufo: ['M2 22L10 17C12 2 28 2 30 17L38 22V27L28 30H12L2 27Z', 'M10 17H30M6 24H10M18 24H22M30 24H34'],
  };
  const metals = ['#1762af', '#c74c12', '#008361', '#8939aa'];
  const print = '#183437',
    paper = '#ffefcc';

  function miniature(ui, p, x, y, size, active = false) {
    const { c, gradient, circle } = ui;
    const id = p.token || TYCOON_TOKENS[p.id].id;
    const [outline, detail] = moulds[id];
    const shape = new Path2D(outline);
    c.save();
    c.translate(x - size / 2, y - size / 2);
    c.scale(size / 40, size / 40);
    c.lineJoin = c.lineCap = 'round';
    c.beginPath();
    c.ellipse(20, 35, 16, 3, 0, 0, Math.PI * 2);
    c.fillStyle = '#24160977';
    c.fill();
    c.save();
    c.shadowColor = active ? '#ffab00' : '#180d07a0';
    c.shadowBlur = size * 0.13;
    c.shadowOffsetY = size * 0.06;
    c.translate(0, 2);
    c.lineWidth = 2;
    c.strokeStyle = '#151927';
    c.stroke(shape);
    c.fillStyle = '#132238';
    c.fill(shape);
    c.restore();
    const enamel = gradient({ y: 3, h: 32 }, seats[p.id], '#101a36');
    enamel?.addColorStop(0.23, '#ffffff');
    enamel?.addColorStop(0.46, metals[p.id]);
    enamel?.addColorStop(0.78, metals[p.id]);
    c.fillStyle = enamel;
    c.fill(shape);
    // Bevel the casting inside the rim; keep specular light on the upper left.
    c.save();
    c.clip(shape);
    c.translate(1.5, 1.8);
    c.strokeStyle = '#ffffff99';
    c.lineWidth = 2;
    c.stroke(shape);
    c.translate(-3, -3.6);
    c.strokeStyle = '#08121e88';
    c.stroke(shape);
    c.restore();
    c.strokeStyle = active ? '#ffce55' : seats[p.id];
    c.lineWidth = active ? 2.2 : 1.3;
    c.stroke(shape);
    c.strokeStyle = '#0e192e';
    c.lineWidth = 2.5;
    c.stroke(new Path2D(detail));
    if (['dog', 'panda', 'dino'].includes(id)) {
      for (const xx of id === 'dino' ? [26] : [14, 26]) circle(xx, id === 'dino' ? 8 : 18, 2, '#141520');
    }
    c.restore();
  }

  function building(ui, x, y, w, hotel) {
    const { c, box, rect } = ui;
    c.save();
    c.translate(x - w / 2, y - w * 0.43);
    c.scale(w / 20, w / 20);
    c.shadowColor = '#261505aa';
    c.shadowBlur = w * 0.13;
    c.shadowOffsetY = w * 0.1;
    c.fillStyle = hotel ? '#791129' : '#044534';
    c.fill(new Path2D('M1 8L6 1H14L19 8V15L11 17H1Z'));
    c.shadowBlur = c.shadowOffsetY = 0;
    c.fillStyle = hotel ? '#eb3540' : '#13bd78';
    c.fill(new Path2D('M1 17V8L6 2L11 8V17Z'));
    c.fillStyle = hotel ? '#ae142b' : '#007c54';
    c.fill(new Path2D('M6 2L14 1L20 7L11 9Z'));
    c.lineWidth = 1.4;
    c.strokeStyle = hotel ? '#ffdb73' : '#acffcb';
    c.stroke(new Path2D('M0 9L6 2L12 9M6 2L14 1'));
    box(rect(4, 11, 3, 6), '#18232a', null, 0);
    for (const a of [12, 16]) box(rect(a, 10, 2, 3), '#ffef9b', null, 0);
    c.restore();
  }

  // 11x11 perimeter coordinates [row, col] rotated 90° clockwise:
  // GO is bottom-left [11, 1], moving UP left edge -> Jail [1, 1] -> RIGHT top edge ->
  // Free Parking [1, 11] -> DOWN right edge -> Go to Jail [11, 11] -> LEFT bottom edge -> GO.
  const GRID_POS = [
    [11, 1], [10, 1], [9, 1], [8, 1], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1],
    [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [1, 10], [1, 11],
    [2, 11], [3, 11], [4, 11], [5, 11], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11], [11, 11],
    [11, 10], [11, 9], [11, 8], [11, 7], [11, 6], [11, 5], [11, 4], [11, 3], [11, 2],
  ];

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
  const seats = ['#91c4ff', '#ffba69', '#96ebc0', '#e9a6ff'];

  function create() {
    let ctx, state, previous, ui, ticker, seconds, picker = 0, animation, autoPicked = false;
    let page = 0, screen = 'board', deed, offer, cashSide = 'offer';
    let viewport, pointer, zoom = 1, dx = 0, dy = 0;
    let camera = { zoom, dx, dy }, transition;
    let lastCash = [], cashDelta = null;
    const name = i => ctx.seatDisplayName(i + 1);
    const describe = str => str.replace(/Player (\d+)/g, (_, n) => name(Number(n) - 1));
    const mine = () => !ctx.online || (ctx.online.seat - 1 === state.turn && ctx.online.room.ready && !ctx.online.connection);
    const icon = p => tokenIcon(p.token, p.id + 1);
    function show(next) {
      pointer = null; screen = next; page = 0; ui.request();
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
    function fit() {
      dx = dy = 0;
      zoom = 1;
      transition = null;
    }
    function glide() {
      transition = ui.reduced.matches ? null : { ...camera, start: performance.now() };
      pointer = null;
    }
    function cameraAt(r, now) {
      const limit = ((zoom - 1) * r.w) / 2;
      dx = ui.clamp(dx, -limit, limit);
      dy = ui.clamp(dy, -limit, limit);
      if (!transition || now >= transition.start + 160) {
        transition = null;
        return (camera = { zoom, dx, dy });
      }
      const t = 1 - (1 - Math.max(0, now - transition.start) / 160) ** 3;
      const mix = (a, b) => a + (b - a) * t;
      ui.request();
      return (camera = { zoom: mix(transition.zoom, zoom), dx: mix(transition.dx, dx), dy: mix(transition.dy, dy) });
    }
    function sync(next, surface) {
      ctx = next; state = ctx.state; ui = surface;
      if (state.phase === 'lobby') {
        picker = 0; autoPicked = false; animation = previous = offer = null; fit(); show('board');
      }
      if (state.phase !== 'tokens') autoPicked = false;
      if (previous && state.rollSeq > previous.rollSeq && state.lastMove?.seq === state.rollSeq) {
        const move = state.lastMove;
        const landing = detectRollLandingSfx(previous, state);
        // lastMove stops at the dice landing; cards and jail resolve synchronously.
        const path = [move.from];
        function travel(to, direction = 1) {
          while (path.at(-1) !== to) path.push((path.at(-1) + direction + 40) % 40);
        }
        travel(move.to);
        const final = state.players[move.player].pos;
        const reverse = (move.to + 37) % 40;
        if (TYCOON_BOARD[move.to].type === 'chance' &&
            (final === reverse || state.lastCard?.deck === 'chest')) travel(reverse, -1);
        travel(final);
        show('board'); fit();
        if (ui.reduced.matches) {
          sfx('diceLand', { doubles: move.dice[0] === move.dice[1] });
          if (landing) sfx(landing.name, landing.opts);
        } else {
          animation = { move, path, landing, start: performance.now(), beat: -1, step: -1 };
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
        text('Monopoly', cx, y + h * .29, 30, ink, 'center', w, 850);
        text('2–4 players  ·  ' + fmt(MONOPOLY_MONEY.startingCash) + ' each  ·  No auctions', cx, y + h * .43, 13, muted, 'center', w - 14);
        if (online) {
          const names = joined.map(p => p.name).join('  ·  ');
          text(names, cx, y + h * .62, 15, blue, 'center', w - 24);
        } else row(rect(x + 18, y + h * .55, w - 36, 40), [2, 3, 4].map(n => [n + ' players', () => ctx.changePlayers(n), n === ctx.players]));
        ui.status = ready ? 'Start game' : host ? 'Waiting for players…' : 'Waiting for host…';
        button(rect(x + 18, y + h - 56, w - 36, 40), ui.status, ready && (() => send('hostStart')), ready);
        return;
      }
      const who = online ? online.seat - 1 : picker;
      const h = Math.min(540, r.h), y = r.y + (r.h - h) / 2;
      ui.status = name(who) + ' · Choose a token · ' + seconds + 's';
      text(ui.status, cx, y + 14, 16, blue, 'center', w);
      row(rect(x, y + 29, w, 40), state.players.map(p => [icon(p) + ' ' + name(p.id), !online && (() => { picker = p.id; }), p.id === who]));
      const cols = h < 300 && w > 480 ? 8 : 4;
      const tw = w / cols, th = (h - 72) / (16 / cols);
      TYCOON_TOKENS.forEach((t, i) => {
        const taken = state.players.find(p => p.token === t.id);
        const selected = taken?.id === who, enabled = connected && (!taken || selected);
        const tile = rect(x + (i % cols) * tw + 3, y + 72 + Math.floor(i / cols) * th, tw - 6, th - 5);
        box(tile, selected ? '#274472' : '#15223a', selected ? blue : '#334663');
        ui.c.save(); if (!enabled) ui.c.globalAlpha = .36;
        miniature(ui, { token: t.id, id: taken?.id ?? who }, tile.x + tile.w / 2,
          tile.y + tile.h * (th < 56 ? .5 : .39), Math.min(55, th * .57), selected);
        if (th >= 56) text(t.label, tile.x + tile.w / 2, tile.y + tile.h * .79, 12, muted, 'center', tile.w - 4);
        ui.c.restore();
        ui.hit(tile, t.label, enabled && (() => send('pickToken', { token: t.id })));
      });
    }

    function zoomAt(factor, p) {
      if (!viewport || !ui.contains(viewport, p)) return;
      const next = ui.clamp(zoom * factor, 1, 2.6);
      const ax = p.x - viewport.x - viewport.w / 2, ay = p.y - viewport.y - viewport.h / 2;
      dx = ax - (ax - dx) * next / zoom;
      dy = ay - (ay - dy) * next / zoom;
      zoom = next;
      glide();
    }

    function dice(cx, cy, unit, motion) {
      const { c, box, rect, circle, gradient } = ui;
      const rolling = motion && motion.beat < 6;
      (state.dice || [5, 3]).forEach((v, i) => {
        const value = rolling ? ((v + motion.beat + i) % 6) + 1 : v;
        c.save();
        c.translate(cx + (i ? 0.69 : -0.69) * unit, cy);
        c.rotate((i ? 1 : -1) * (0.14 + (rolling ? motion.elapsed * 0.018 : 0)));
        c.scale(unit / 50, unit / 50);
        c.shadowColor = '#040c0ac0';
        c.shadowBlur = unit * 0.18;
        c.shadowOffsetY = unit * 0.14;
        const base = rect(-25, -21, 50, 50);
        box(base, gradient(base, '#e5bc71', '#915522'), '#603710', 9);
        c.shadowBlur = c.shadowOffsetY = 0;
        const face = rect(-25, -26, 50, 50);
        box(face, gradient(face, '#ffffff', '#f3deb3'), '#fffada', 9);
        for (const pip of PIP_LAYOUTS[value]) {
          const x = ((pip % 3) - 1) * 14,
            y = (Math.floor(pip / 3) - 1) * 14 - 1;
          circle(x, y + 1, 4.5, '#fffbee');
          circle(x, y, 4.5, '#ae8551');
          circle(x, y + 0.4, 3.85, '#17272b');
        }
        c.restore();
      });
    }

    function animate(now) {
      if (!animation) return null;
      const a = animation,
        elapsed = Math.max(0, now - a.start);
      const beat = Math.min(6, Math.floor(elapsed / 58));
      if (a.beat !== beat) {
        a.beat = beat;
        if (beat < 6) sfx('diceTick', { step: beat });
        else sfx('diceLand', { doubles: a.move.dice[0] === a.move.dice[1] });
      }
      const count = a.path.length - 1;
      const travel = elapsed - 350;
      const duration = count ? Math.min(640, 380 + count * 24) : 0;
      const progress = duration ? ui.clamp(travel / duration, 0, 1) * count : 0;
      const step = Math.floor(progress);
      if (step > a.step) {
        a.step = step;
        if (step) sfx('hop', { step });
        if (step && !a.path[step]) sfx('passGo');
      }
      if (travel >= duration + 150) {
        animation = null;
        if (a.landing) sfx(a.landing.name, a.landing.opts);
        return null;
      }
      ui.request();
      return { ...a, elapsed, fraction: progress - step, ripple: (travel - duration) / 150 };
    }

    function infield(cx, cy, u, motion) {
      const { c, box, rect, text, gradient } = ui;
      c.save();
      c.translate(cx, cy);
      c.scale(u / 70, u / 70);
      const felt = rect(-312, -312, 624, 624);
      box(felt, gradient(felt, '#186461', '#082a32'), '#d5a865', 6);
      for (const d of [302, 297]) box(rect(-d, -d, d * 2, d * 2), 'transparent', '#edc48099', 3);
      for (let i = 0; i < 48; i++) {
        c.save();
        c.rotate((i * Math.PI) / 24);
        c.fillStyle = '#ffe69916';
        c.fillRect(0, 90, 1, 199);
        c.restore();
      }
      // Foil skyline, stepped towers and illuminated windows.
      for (let i = -9; i <= 9; i++) {
        const x = i * 25,
          h = [108, 56, 80, 40, 69, 32, 45, 30, 18, 9][Math.abs(i)];
        c.fillStyle = '#e7be76';
        c.fillRect(x - 10, -123 - h, 20, h);
        c.fillRect(x - 6, -129 - h, 12, 8);
        c.fillRect(x - 1, -146 - h, 2, 20);
        c.fillStyle = '#194947';
        c.fillRect(x + 3, -121 - h, 6, h - 2);
        for (let j = 6; j < h - 5; j += 8) c.fillRect(x - 7, -123 - j, 6, 4);
      }
      c.fillStyle = '#ffdc97';
      c.fillRect(-260, -124, 520, 2);
      text('W O R L D    C I T I E S', 0, -268, 15, '#ffdf96', 'center');
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = 'bold 69px Georgia,serif';
      c.shadowColor = '#031918';
      c.shadowOffsetY = 4;
      c.fillStyle = paper;
      c.fillText('MONOPOLY', 0, -62, 550);
      c.shadowOffsetY = 0;
      text('◆   Free Parking   ·   ' + fmt(state.pot) + '   ◆', 0, -6, 22, '#ffdc97', 'center');
      dice(0, 95, motion?.beat < 6 ? 90 : 72, motion);
      text(
        motion?.beat < 6 ? 'Rolling…' : state.dice ? 'Rolled ' + (state.dice[0] + state.dice[1]) : 'Ready to roll',
        0,
        173,
        22,
        paper,
        'center',
      );
      for (const side of [-1, 1]) {
        c.save();
        c.translate(side * 194, 122);
        c.rotate(side * 0.15);
        for (let j = 6; j >= 0; j -= 3) box(rect(-55, j - 73, 110, 146), paper, '#906730', 6);
        box(rect(-50, -68, 100, 136), side < 0 ? '#c96a2b' : '#285984', null, 4);
        box(rect(-45, -63, 90, 126), 'transparent', '#fed893', 2);
        text(side < 0 ? '?' : '◆', 0, -14, 58, paper, 'center');
        if (side < 0) text('CHANCE', 0, 41, 15, paper, 'center');
        else {
          text('COMMUNITY', 0, 34, 11, paper, 'center');
          text('CHEST', 0, 48, 13, paper, 'center');
        }
        c.restore();
      }
      text('Select a space to inspect', 0, 256, 21, '#c8dfd6', 'center');
      c.restore();
    }

    function map(r, motion, now) {
      const { c, box, rect, text, hit, clamp } = ui;
      viewport = r;
      const { zoom, dx, dy } = cameraAt(r, now);
      const limit = ((zoom - 1) * r.w) / 2;
      const u = (r.w * zoom) / 11;
      const ox = r.x + dx - limit,
        oy = r.y + dy - limit;
      function center(i) {
        const [row, col] = GRID_POS[i];
        return { x: ox + (col - 0.5) * u, y: oy + (row - 0.5) * u };
      }
      c.save();
      c.beginPath();
      c.rect(r.x, r.y, r.w, r.h);
      c.clip();
      box(r, '#513e2a');
      infield(ox + 5.5 * u, oy + 5.5 * u, u, motion);
      let preview;
      const players = state.players;
      TYCOON_BOARD.forEach((sp, i) => {
        const { x, y } = center(i);
        const tile = rect(x - u * 0.49, y - u * 0.49, 0.98 * u, 0.98 * u);
        const owner = state.owners[i],
          level = state.houses[i];
        const over = !motion && pointer && ui.contains(r, pointer) && ui.contains(tile, pointer);
        if (over) preview = i;
        const corner = i % 10 === 0;
        box(tile, ui.gradient(tile, over ? '#ffdb87' : '#fff8de', corner ? '#ebbc74' : '#eedbb7'), over ? '#ffd65e' : '#745631', u * 0.04);
        if (sp.group) {
          box(rect(x - 0.46 * u, y - 0.46 * u, 0.92 * u, 0.26 * u), groups[sp.group], '#0004', u * 0.03);
          const count = level === 5 ? 1 : level;
          for (let j = 0; j < count; j++)
            building(ui, x + (j - (count - 1) / 2) * u * 0.22, y - u * 0.33, u * (level === 5 ? 0.34 : 0.22), level === 5);
        }
        const occupied = players.filter(p => {
          if (p.bankrupt) return false;
          if (p.id !== motion?.move.player) return p.pos === i;
          if (motion.elapsed <= 350) return motion.move.from === i;
          return motion.ripple >= 0 && p.pos === i;
        });
        const label = sp.short && u < 67 ? sp.short : sp.name;
        const size = Math.min(0.18, 0.75 / (label.length * 0.63)) * u;
        if (!occupied.length || (occupied.length <= 2 && !sp.group)) {
          text(label, x, y + u * (sp.group ? (sp.icon ? -0.1 : -0.02) : -0.31), size, print, 'center', Infinity, 800);
          if (!occupied.length && sp.icon) {
            text(
              sp.icon,
              x,
              y + u * (sp.group ? 0.08 : sp.price ? -0.04 : 0.12),
              u * (sp.group ? 0.2 : sp.price ? 0.29 : 0.44),
              ['chance', 'tax', 'gotojail'].includes(sp.type) ? '#aa3525' : '#20597a',
              'center',
            );
          }
          if (!occupied.length && sp.price)
            text(
              state.mortgaged[i] ? 'MORT' : cur() + (owner === null ? sp.price : tycoonRent(state, i)),
              x,
              y + 0.24 * u,
              0.19 * u,
              print,
              'center',
            );
        }
        if (owner !== null) box(rect(x - 0.42 * u, y + 0.38 * u, 0.84 * u, 0.075 * u), metals[owner], null, 2);
        occupied.forEach((p, j) => {
          const rows = occupied.length > 2,
            band = !!sp.group;
          const tx = occupied.length === 1 || (j === 2 && occupied.length === 3) ? x : x + ((j % 2) - 0.5) * 0.46 * u;
          const ty = y + u * (band ? 0.09 : rows ? 0 : 0.11) + (rows ? (Math.floor(j / 2) - 0.5) * u * (band ? 0.3 : 0.44) : 0);
          miniature(ui, p, tx, ty, u * (rows ? (band ? 0.32 : 0.45) : occupied.length === 2 ? 0.49 : band ? 0.61 : 0.72), p.id === state.turn);
        });
        // Include the seams in the touch target.
        const x0 = Math.max(x - u / 2, r.x),
          y0 = Math.max(y - u / 2, r.y);
        const w = Math.min(x + u / 2, r.x + r.w) - x0,
          h = Math.min(y + u / 2, r.y + r.h) - y0;
        if (!motion && w > 0.01 && h > 0.01) hit(rect(x0, y0, w, h), 'Inspect ' + sp.name + ' · ' + i, () => openDeed(i));
      });
      if (motion) {
        const { path, step, fraction: f, ripple } = motion;
        const a = center(path[step]),
          b = center(path[step + 1] ?? path[step]);
        const x = a.x + (b.x - a.x) * f;
        const y = clamp(a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * u * 0.14, oy + 0.37 * u, oy + 10.63 * u);
        if (ripple > 0) {
          c.globalAlpha = 1 - ripple;
          c.beginPath();
          c.ellipse(x, y + 0.24 * u, u * 0.46 * ripple, u * 0.15 * ripple, 0, 0, Math.PI * 2);
          c.lineWidth = 2;
          c.strokeStyle = '#efa22d';
          c.stroke();
          c.globalAlpha = 1;
        }
        if (motion.elapsed > 350 && ripple < 0) miniature(ui, players[motion.move.player], x, y, u * 0.7, true);
      }
      if (preview !== undefined) {
        const w = Math.min(230, r.w - 14);
        const x = clamp(pointer.x - w / 2, r.x + 7, r.x + r.w - w - 7);
        const y = pointer.y > r.y + r.h / 2 ? pointer.y - 142 : pointer.y + 18;
        card(rect(x, y, w, 124), preview, true);
      }
      c.restore();
    }
    function openDeed(i) {
      deed = i;
      show('deed');
      sfx('uiTap');
    }

    function beginTrade() {
      const other = state.players.find(p => p.id !== state.turn && !p.bankrupt);
      if (!other) return;
      offer = { to: other.id, offerCash: 0, requestCash: 0, offerProps: [], requestProps: [] };
      cashSide = 'offer'; show('trade');
    }

    function bankersTray(r, cash) {
      const { c, box, rect, text } = ui;
      const stacks = breakDownBills(cash);
      if (!stacks.length) return;
      const gap = 6;
      const maxBills = Math.min(stacks.length, Math.max(1, Math.floor((r.w + gap) / 48)));
      const shown = stacks.slice(0, maxBills);
      const bw = Math.min(64, Math.floor((r.w - gap * (shown.length - 1)) / shown.length));
      const bh = r.h;
      let bx = r.x;
      for (const b of shown) {
        c.save();
        c.shadowColor = '#00000055';
        c.shadowBlur = 5;
        c.shadowOffsetY = 2;
        box(rect(bx, r.y, bw, bh), b.color, b.border, 4);
        c.restore();
        // Delicate engraved inner border
        box(rect(bx + 2.5, r.y + 2.5, bw - 5, bh - 5), 'transparent', b.border + 'aa', 2.5);
        // Oval center medallion
        c.save();
        c.beginPath();
        c.ellipse(bx + bw / 2, r.y + bh / 2, bw * 0.34, bh * 0.33, 0, 0, Math.PI * 2);
        c.fillStyle = '#ffffff88';
        c.fill();
        c.lineWidth = 0.9;
        c.strokeStyle = b.border;
        c.stroke();
        c.restore();
        // Corner denomination marks
        if (bw >= 48) {
          text(String(b.value), bx + 5, r.y + 7.5, 7, b.ink, 'left', 16, 700);
          text(String(b.value), bx + bw - 5, r.y + bh - 7, 7, b.ink, 'right', 16, 700);
        }
        // Center value
        text(cur() + b.value, bx + bw / 2, r.y + bh / 2 + 0.5, bw >= 52 ? 11 : 9.5, b.ink, 'center', bw * 0.64, 800);
        // Stack count badge
        if (b.count > 1) {
          const badge = '×' + b.count;
          const bdw = Math.max(18, badge.length * 6.5 + 6);
          box(rect(bx + bw - bdw + 2, r.y - 5, bdw, 14), '#0f1b2d', '#f5d07a', 7);
          text(badge, bx + bw - bdw / 2 + 2, r.y + 2.5, 9, '#fff5d6', 'center', bdw - 2, 800);
        }
        bx += bw + gap;
      }
    }

    function dashboard(r, motion, now) {
      const { box, rect, text, row, wrap, ink, blue, muted, gold, c } = ui;
      const p = state.players[state.turn], sp = TYCOON_BOARD[p.pos];
      const x = r.x + 10, w = r.w - 20;

      // Track cash changes for subtle floating delta badge
      if (lastCash.length === state.players.length) {
        const diff = p.cash - lastCash[p.id];
        if (diff !== 0) cashDelta = { player: p.id, diff, start: now || performance.now() };
      }
      lastCash = state.players.map((pl) => pl.cash);

      const title = state.winner !== null ? name(state.winner) + ' wins!' : motion ? name(motion.move.player) + ' is moving…'
        : mine() ? (ctx.online ? 'Your turn' : name(p.id) + '’s turn') : 'Waiting for ' + name(p.id);
      ui.status = title + ' · ' + sp.name + ' · ' + fmt(p.cash);
      box(r, '#111e32', '#304466', 13);
      text(title, x, r.y + 20, 16, blue, 'left', w - 90);
      box(rect(x+w-83,r.y+9,83,34),'#154839','#a9c48b',6);
      text(fmt(p.cash), x+w-42,r.y+26,16,paper,'center',78);
      // Floating cash-delta badge
      if (cashDelta && cashDelta.player === p.id) {
        const elapsed = (now || performance.now()) - cashDelta.start;
        if (elapsed < 1500) {
          const t = elapsed / 1500;
          const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
          const lift = t * 14;
          const pos = cashDelta.diff > 0;
          const label = (pos ? '+ ' : '− ') + fmt(Math.abs(cashDelta.diff));
          c.save();
          c.globalAlpha = Math.max(0, alpha);
          box(rect(x + w - 83, r.y - 12 - lift, 83, 20), pos ? '#14532d' : '#7f1d1d', pos ? '#86efac' : '#fca5a5', 10);
          text(label, x + w - 42, r.y - 2 - lift, 11, '#ffffff', 'center', 78, 800);
          c.restore();
          ui.request();
        } else {
          cashDelta = null;
        }
      }
      text(sp.name + (p.jail ? ' · In jail' : '') + (p.jailCards ? ' · Free pass ×' + p.jailCards : ''), x, r.y + 46, 14, ink, 'left', w-90);
      const actions = [];
      const command = (label, kind, primary = false, enabled = true) => actions.push([label, enabled && (() => send(kind)), primary]);
      if (state.winner !== null) actions.push(['Rematch', !ctx.online?.connection && ctx.restartGame, true]);
      else if (!motion && mine()) {
        if (state.trade) command('Withdraw trade', 'tradeDecline');
        else if (state.phase === 'roll') {
          command(p.jail ? 'Roll doubles' : 'Roll dice', 'roll', true);
          if (!p.jail) actions.push(['Trade', beginTrade]);
          if (p.jail) {
            command('Bail ' + fmt(MONOPOLY_MONEY.jailBail), 'bail', false, p.cash >= MONOPOLY_MONEY.jailBail);
            if (p.jailCards) command('Free pass', 'useJailCard');
          }
        } else if (state.phase === 'buy') {
          command('Buy ' + fmt(sp.price), 'buy', true, p.cash >= sp.price);
          command('Skip', 'skip');
        } else if (state.phase === 'manage') {
          command('End turn', 'end', true);
          actions.push(['Trade', beginTrade]);
        }
      }
      const bh = 44,
        buttons = r.y + r.h - bh - 12,
        actionY = buttons - bh - 8;
      if (actions.length) row(rect(x, actionY, w, bh), actions);
      row(rect(x, buttons, w, bh), [
        ['Players', () => show('players')],
        ['Properties', () => show('portfolio')],
        ['Log', () => show('log')],
      ]);
      let y = r.y + 66;
      if (actionY - y >= 48 && p.cash > 0) {
        bankersTray(rect(x, y + 2, w, 34), p.cash);
        y += 44;
      }
      const room = actionY - y - 8;
      if (room >= 98 && !motion && state.lastCard?.player === p.id && state.phase !== 'roll') {
        const h = Math.min(room, 136);
        const isChance = state.lastCard.deck === 'chance';
        const cardRect = rect(x, y, w, h);
        const { c, gradient } = ui;
        c.save();
        c.shadowColor = '#0008';
        c.shadowBlur = 14;
        c.shadowOffsetY = 6;
        box(
          cardRect,
          gradient(cardRect, isChance ? '#fff5df' : '#fdfbf0', isChance ? '#f6d294' : '#e6e8d5'),
          isChance ? '#c96a2b' : '#285984',
          9,
        );
        c.restore();
        box(rect(x + 5, y + 5, w - 10, h - 10), 'transparent', isChance ? '#d97a3688' : '#2b639188', 5);
        box(rect(x + 11, y + 11, w - 22, 26), isChance ? '#c96a2b' : '#285984', null, 4);
        text(isChance ? '✦   CHANCE   ✦' : '◆   COMMUNITY CHEST   ◆', x + w / 2, y + 24, 13, '#fff9eb', 'center', w - 30, 800);
        wrap(state.lastCard.text, rect(x + 18, y + 45, w - 36), 13.5, isChance ? '#4a2308' : '#133046', 4);
        y += h + 15;
      } else if (room >= 35) {
        y =
          wrap(
            motion ? 'Rolling  ·  ' + motion.move.dice.join(' + ') : describe(state.log[0]),
            rect(x, y, w),
            14,
            muted,
            Math.min(3, Math.floor(room / 19)),
          ) + 16;
      }
      if (actionY - y > 94) {
        const all = actionY - y > playersHeight();
        text(all ? 'PORTFOLIOS' : 'PORTFOLIO', x, y + 6, 12, gold);
        y += 25;
        for (const player of all ? state.players : [p]) {
          portfolio(player, rect(x, y, w, 62));
          y += 68;
        }
        if (actionY - y > 144 && sp.price && !motion) {
          card(rect(x, y + 5, w, 124), p.pos, true);
          y += 146;
        }
        if (actionY - y > 88 && state.log.length > 1 && !/Host started|All tokens locked/.test(state.log[1])) {
          text('RECENT ACTIVITY', x, y + 14, 12, gold);
          y += 36;
          for (const log of state.log.slice(1, 6)) {
            if (actionY - y < 44 || /Host started|All tokens locked/.test(log)) break;
            y = wrap(describe(log), rect(x, y, w), 13, muted, 2) + 7;
          }
        }
      }
      function playersHeight() {
        return 28 + 68 * state.players.length;
      }
    }
    function portfolio(player, r) {
      const { box, rect, text } = ui;
      const { x, y, w } = r;
      box(r, '#0a1626', state.turn === player.id ? seats[player.id] : '#34465b', 8);
      miniature(ui, player, x + 25, y + 30, 37);
      text(name(player.id), x + 52, y + 17, 14, seats[player.id], 'left', w - 136);
      text(player.bankrupt ? 'OUT' : '$' + player.cash, x + w - 10, y + 17, 14, paper, 'right');
      const held = new Map();
      state.owners.forEach((o, i) => {
        if (o !== player.id) return;
        const sp = TYCOON_BOARD[i],
          key = sp.group || sp.type;
        if (!held.has(key)) held.set(key, []);
        held.get(key).push(i);
      });
      if (!held.size) text(player.jail ? 'In jail' : 'No deeds', x + 52, y + 42, 12, ui.muted);
      const step = Math.min(13, (w - 72) / (held.size * 1.7 + state.owners.filter(o => o === player.id).length));
      let xx = x + 52;
      for (const [key, items] of held) {
        const set = groups[key] && tycoonHasMonopoly(state, player.id, key);
        for (const i of items) {
          box(rect(xx, y + 32, 16, 21), paper, set ? '#ffbf21' : '#493620', 2);
          box(rect(xx + 1, y + 33, 14, 7), groups[key] || '#748590', null, 1);
          if (state.mortgaged[i]) text('M', xx + 8, y + 47, 9, '#a52222', 'center');
          xx += step;
        }
        if (set) text('★', xx + 9, y + 42, 15, '#ffc13a', 'center');
        xx += 1.7 * step;
      }
    }
    function toolbar(r) {
      const { rect, row, box } = ui;
      const center = { x: viewport.x + viewport.w / 2, y: viewport.y + viewport.h / 2 };
      const zoomIn = () => {
        const [row, col] = GRID_POS[state.players[state.turn].pos];
        const x = center.x + dx + ((col - 6) * viewport.w * zoom) / 11;
        const y = center.y + dy + ((row - 6) * viewport.w * zoom) / 11;
        zoomAt(1.35, ui.contains(viewport, { x, y }) ? { x, y } : center);
      };
      const focus = () => {
        const [row, col] = GRID_POS[state.players[state.turn].pos];
        zoom = 2.3;
        dx = ((6 - col) * viewport.w * zoom) / 11;
        dy = ((6 - row) * viewport.w * zoom) / 11;
        glide();
      };
      box(r, '#0c1728', '#495c70', 12);
      row(rect(r.x + 5, r.y + 5, r.w - 10, 40), [
        ['−', () => zoomAt(1 / 1.35, center), false, 'Zoom out'],
        ['+', zoomIn, false, 'Zoom in'],
        [
          'Fit',
          () => {
            fit();
            glide();
          },
        ],
        ['Me', focus],
      ]);
    }

    function sheet(r, title, close = true) {
      const { rect, box, text, ink, button } = ui;
      const w = Math.min(650, r.w), h = Math.min(660, r.h);
      const x = r.x + (r.w - w) / 2, y = r.y + (r.h - h) / 2;
      box(rect(x, y, w, h), '#122039', '#3b5175', 15);
      text(title, x + 14, y + 25, 17, ink, 'left', w - (close ? 92 : 28));
      if (close) button(rect(x + w - 70, y + 8, 60, 40), 'Back', () => show('board'));
      return rect(x + 14, y + 54, w - 28, h - 67);
    }
    function pages(r, items, size, paintItem) {
      const count = Math.max(1, Math.floor((r.h - 40) / size));
      const max = Math.max(0, Math.ceil(items.length / count) - 1);
      page = ui.clamp(page, 0, max);
      items.slice(page * count, (page + 1) * count).forEach((item, i) => paintItem(item, ui.rect(r.x, r.y + i * size, r.w, size - 5)));
      if (max) ui.row(ui.rect(r.x, r.y + r.h - 40, r.w, 40), [
        ['Previous', page > 0 && (() => page--)], [(page + 1) + ' / ' + (max + 1), null],
        ['Next', page < max && (() => page++)],
      ]);
    }
    function activity(r) {
      const players = screen === 'players',
        deeds = screen === 'portfolio';
      ui.status = players ? 'Players' : deeds ? 'Properties' : 'Activity log';
      const body = sheet(r, ui.status);
      if (players) return pages(body, state.players, 70, portfolio);
      if (deeds) {
        // Full-size inspection targets even when the fitted tiles are under 40px.
        const list = TYCOON_BOARD.map((_, i) => i);
        return pages(body, list, 49, (i, a) => {
          const sp = TYCOON_BOARD[i],
            o = state.owners[i];
          const label = sp.price ? sp.name + '   ·   ' + (o === null ? '$' + sp.price : name(o)) : sp.name;
          ui.button(a, label, () => openDeed(i), o === state.turn);
        });
      }
      pages(body, state.log.map(describe), 64, (item, row) => ui.wrap(item, row, 13, ui.ink, 3));
    }
    function stock(r) {
      const { c, box, rect, gradient } = ui;
      c.save();
      c.shadowColor = '#0008';
      c.shadowBlur = 14;
      c.shadowOffsetY = 6;
      box(r, gradient(r, '#fffbea', '#eedbb5'), '#c6a568', 9);
      c.restore();
      for (const d of [5, 8]) box(rect(r.x + d, r.y + d, r.w - 2 * d, r.h - 2 * d), 'transparent', '#65543e', 3);
    }
    function card(r, i, small = false) {
      const { x, y, w, h } = r,
        cx = x + w / 2;
      const { box, rect, text, wrap, c } = ui;
      const sp = TYCOON_BOARD[i],
        owner = state.owners[i],
        level = state.houses[i];
      const extra = {
        go: 'Collect $200 when passing GO.',
        tax: 'Pay $' + sp.amount + ' into Free Parking.',
        parking: 'Parking pot: $' + state.pot,
        jail: 'Just visiting unless sent to jail.',
        gotojail: 'Go directly to jail.',
        chest: 'Draw a Community Chest card.',
        chance: 'Draw a Chance card.',
      };
      stock(r);
      const head = small ? 30 : 70;
      box(rect(x + 12, y + 12, w - 24, head), groups[sp.group] || '#e6bd7d', print, 2);
      if (!small) text(sp.price ? 'T I T L E   D E E D' : 'C I T Y   G U I D E', cx, y + 29, 12, print, 'center');
      text(sp.name, cx, y + (small ? 27 : 57), small ? 15 : 23, print, 'center', w - 32, 900);
      const top = y + head + 29;
      if (!sp.price) return wrap(extra[sp.type], rect(x + 18, top, w - 36), small ? 13 : 16, print);
      const font = small ? 12 : 15;
      const rent = owner === null ? (sp.rents?.[0] ?? (sp.type === 'rail' ? 25 : '4× roll')) : tycoonRent(state, i);
      text('Price $' + sp.price + '   ·   Rent ' + (typeof rent === 'number' ? '$' : '') + rent, cx, top, font, print, 'center');
      text(owner === null ? 'For sale' : 'Owner · ' + name(owner), cx, top + 21, font, print, 'center', w - 34);
      text(
        state.mortgaged[i] ? 'MORTGAGED' : level === 5 ? 'Hotel' : sp.group ? level + ' houses  ·  Clear' : 'Clear',
        cx,
        top + 42,
        font,
        state.mortgaged[i] ? '#a11e20' : '#156454',
        'center',
      );
      if (small) return;
      const rates = sp.rents || (sp.type === 'rail' ? [25, 50, 100, 200] : ['4× roll', '10× roll']);
      const stride = Math.min(34, (h - 217) / rates.length);
      rates.forEach((v, j) => {
        const yy = top + 67 + stride * (j + 0.5);
        const label = sp.rents
          ? ['Base rent', '1 house', '2 houses', '3 houses', '4 houses', 'Hotel'][j]
          : j + 1 + (sp.type === 'rail' ? (j ? ' hubs' : ' hub') : j ? ' utilities' : ' utility');
        if (j % 2 === 0) box(rect(x + 18, yy - stride / 2, w - 36, stride), '#68420910', null, 2);
        text(label, x + 28, yy, Math.min(15, stride * 0.76), print);
        text(typeof v === 'number' ? '$' + v : v, x + w - 28, yy, Math.min(15, stride * 0.76), print, 'right');
      });
      if (sp.houseCost)
        for (const hotel of [false, true]) {
          const bx = x + w * (hotel ? 0.73 : 0.27);
          box(rect(bx - w * 0.21, y + h - 45, w * 0.42, 28), hotel ? '#932d34' : '#17624e', null, 5);
          text((hotel ? 'Hotel' : 'House') + ' $' + sp.houseCost, bx, y + h - 31, 13, paper, 'center');
        }
      if (state.mortgaged[i]) {
        c.save();
        c.translate(cx, y + h * 0.64);
        c.rotate(-0.24);
        box(rect(-111, -23, 222, 46), '#fff3d9dd', '#b73227', 3);
        text('MORTGAGED', 0, 0, 27, '#b73227', 'center', 220, 900);
        c.restore();
      }
    }
    function inspect(r) {
      const { rect, row } = ui;
      const sp = TYCOON_BOARD[deed],
        owner = state.owners[deed],
        level = state.houses[deed];
      ui.status = sp.name;
      const w = Math.min(398, r.w - 10),
        h = Math.min(sp.price ? 463 : 190, r.h - 60);
      const x = r.x + (r.w - w) / 2,
        y = r.y + (r.h - h - 56) / 2;
      card(rect(x, y, w, h), deed);
      const buttons = [];
      if (!animation && mine() && state.phase === 'buy' && state.players[state.turn].pos === deed)
        buttons.push([
          'Buy $' + sp.price,
          () => {
            show('board');
            send('buy');
          },
          true,
        ]);
      if (!animation && owner === state.turn && mine() && !state.trade && ['manage', 'roll'].includes(state.phase)) {
        const levels = sp.group ? TYCOON_BOARD.flatMap((s, i) => (s.group === sp.group ? [state.houses[i]] : [])) : [];
        if (level < 5 && level === Math.min(...levels) && tycoonHasMonopoly(state, owner, sp.group))
          buttons.push([(level === 4 ? 'Hotel' : 'House') + ' $' + sp.houseCost, () => send('build', { space: deed }), true]);
        if (!levels.some(Boolean))
          buttons.push(
            state.mortgaged[deed]
              ? ['Redeem $' + redemptionCost(sp), () => send('unmortgage', { space: deed })]
              : ['Mortgage $' + Math.floor(sp.price / 2), () => send('mortgage', { space: deed })],
          );
      }
      buttons.push(['Back', () => show('board')]);
      row(rect(x, y + h + 12, w, 44), buttons);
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
      const foot = rect(x, y + h - 40, w, 40);
      if (screen === 'properties') {
        const eligible = state.owners.flatMap((owner, i) => owner === who && !state.houses[i] ? [i] : []);
        if (!eligible.length) wrap('No eligible properties.', b, 14, muted);
        pages({ ...b, h: h - 43 }, eligible, 45, (i, a) => {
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
      if (['log', 'players', 'portfolio'].includes(screen)) return activity(r);
      if (screen === 'deed') return inspect(r);
      if (screen !== 'board') return trade(r);
      const wide = r.w >= r.h + 246 || (r.h < 415 && r.w >= 440);
      const size = wide ? Math.min(r.h, r.w - 246) : Math.min(r.w, r.h - 251);
      const side = Math.max(80, size);
      const panelW = Math.min(394, r.w - side - 10);
      const x = r.x + (r.w - side - (wide ? panelW + 10 : 0)) / 2;
      const y = wide ? r.y + (r.h - side) / 2 : r.y;
      map(ui.rect(x, y, side, side), motion, now);
      const panel = wide ? ui.rect(x + side + 10, r.y, panelW, r.h) : ui.rect(r.x, y + side + 9, r.w, r.h - side - 9);
      toolbar(ui.rect(panel.x,panel.y,panel.w,50));
      dashboard(ui.rect(panel.x,panel.y+58,panel.w,panel.h-58), motion, now);
    }
    return {
      sync, paint, zoom: zoomAt,
      hover(p) {
        if (!pointer && (!p || !ui.contains(viewport,p))) return;
        pointer = p; ui.request();
      },
      pan(start, x, y) {
        if (viewport && ui.contains(viewport, start)) { transition = null; dx += x; dy += y; }
      },
      destroy: () => clearInterval(ticker),
    };
  }

  globalThis.TycoonUI = { create };
})();
