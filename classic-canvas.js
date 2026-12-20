(() => {
  const { checkerMoves, moveChecker, dropFour } = BoardGameRules;
  const names = { p: 'Pawn', r: 'Rook', n: 'Knight', b: 'Bishop', q: 'Queen', k: 'King' };
  const square = i => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
  const index = key => (8 - Number(key[1])) * 8 + 'abcdefgh'.indexOf(key[0]);
  // Draw in a 100-unit square so the silhouettes are independent of OS emoji fonts.
  const paths = {
    p: 'M26 79 Q37 69 41 49 A17 17 0 1 1 59 49 Q63 69 74 79 Z',
    r: 'M20 79 L31 66 V39 L21 33 V15 H34 V25 H44 V15 H56 V25 H66 V15 H79 V33 L69 39 V66 L80 79 Z M31 40 H69 M31 66 H69',
    n: 'M21 79 Q23 62 51 44 L34 50 L24 60 L13 48 L34 23 L32 10 L46 18 Q84 12 80 79 Z M53 25 Q69 33 69 62',
    b: 'M20 79 Q38 69 38 56 Q15 42 50 11 Q85 42 62 56 Q62 70 80 79 Z M62 25 L46 43 M35 57 H65',
    q: 'M21 79 L31 65 L14 24 L37 45 L50 15 L63 45 L86 24 L69 65 L79 79 Z M31 64 H69 M28 56 H72',
    k: 'M20 79 L31 66 Q0 32 32 31 Q42 31 50 43 Q58 31 68 31 Q100 32 69 66 L80 79 Z M46 42 V22 H36 V14 H46 V5 H54 V14 H64 V22 H54 V42 Z M30 64 H70 M50 43 V63',
  };
  const shapes = new Map();
  function piece(ui, value, x, y, unit) {
    const { c, circle, box, rect, gradient } = ui;
    c.save(); c.translate(x, y); c.scale(unit / 100, unit / 100);
    if (typeof value === 'number') {
      const red = value > 0;
      circle(0, 4, 38, red ? '#761f23' : '#070c17');
      circle(0, 0, 38, gradient(rect(0, -38, 0, 76), red ? '#ff7969' : '#455679', red ? '#b42d2a' : '#11192d'), '#ffffff90');
      c.lineWidth = 3;
      circle(0, 0, 29, '#00000010', '#ffffff50');
      if (Math.abs(value) === 2) {
        c.fillStyle = '#ffe1a0'; c.fill(new Path2D('M-17 13 L-22 -12 L-9 -4 L0 -18 L9 -4 L22 -12 L17 13Z'));
      }
    } else {
      c.translate(-50, -50);
      const white = value.color === 'w';
      const fill = white ? '#fff9e7' : '#142039', stroke = white ? '#263453' : '#d5e5ff';
      if (!shapes.has(value.type)) shapes.set(value.type, new Path2D(paths[value.type]));
      c.lineWidth = 3.2; c.lineJoin = 'round'; c.lineCap = 'round';
      c.fillStyle = fill; c.strokeStyle = stroke;
      c.fill(shapes.get(value.type)); c.stroke(shapes.get(value.type));
      if (value.type === 'n') circle(38, 32, 3, stroke);
      if (value.type === 'q') for (const [a, b] of [[14, 24], [50, 15], [86, 24]]) circle(a, b, 5, fill, stroke);
      box(rect(16, 77, 68, 10), fill, stroke, 4);
    }
    c.restore();
  }

  function create(game) {
    const chess = game === 'chess', four = game === 'four';
    const sides = chess ? ['White', 'Black'] : four ? ['Gold', 'Coral'] : ['Red', 'Black'];
    let ctx, state, cells, moves, selected, promotion, last, motion, status, allowed, result, turn, position;
    function sync(next, ui) {
      ctx = next;
      const { online } = ctx;
      state = ctx.state;
      const before = cells;
      cells = chess ? state.board().flat() : four ? state.board.flat() : state.board.slice();
      const key = chess ? state.fen() : cells.join(',');
      const changed = position !== key;
      position = key;
      turn = chess ? Number(state.turn() === 'b') : four ? state.turn - 1 : Number(state.turn === -1);
      const side = sides[turn];
      const opponent = online?.room.players[2 - online.seat];
      const player = i => online ? ctx.seatDisplayName(i + 1) : sides[i];
      result = '';
      let hint = '';
      if (chess) {
        const move = online ? ctx.chessMeta.last : state.history({ verbose: true }).at(-1);
        last = move && { from: index(move.from), to: index(move.to) };
        if (state.isCheckmate()) result = player(1 - turn) + ' wins by checkmate';
        else if (state.isStalemate()) result = 'Draw · Stalemate';
        else if (state.isInsufficientMaterial()) result = 'Draw · Insufficient material';
        else if (online ? ctx.chessMeta.threefold : state.isThreefoldRepetition()) result = 'Draw · Threefold repetition';
        else if (state.isDrawByFiftyMoves()) result = 'Draw · Fifty-move rule';
        if (state.isCheck()) hint = ' · Check';
        moves = state.moves({ verbose: true }).map(m => ({ from: index(m.from), to: index(m.to), promotion: m.promotion }));
      } else {
        if (state.winner) result = player(four ? state.winner - 1 : Number(state.winner === -1)) + ' wins!';
        else if (state.draw) result = four ? 'Draw · Full board' : 'Draw · 80 quiet moves';
        if (four) last = state.last && { to: state.last[0] * 7 + state.last[1] };
        else {
          moves = checkerMoves(state);
          if (state.forced !== null) hint = ' · Continue jump';
          else if (moves.some(m => m.capture !== undefined)) hint = ' · Capture required';
          if (changed && before) {
            const to = cells.findIndex((v, i) => v && !before[i]);
            const from = before.findIndex((v, i) => v && !cells[i] && Math.sign(v) === Math.sign(cells[to]));
            last = from >= 0 && to >= 0 && checkerMoves({ board: before, turn: Math.sign(before[from]), forced: null })
              .some(m => m.from === from && m.to === to) ? { from, to } : null;
          }
        }
      }
      allowed = !result && (!online || (!online.connection && online.room.ready && online.seat === turn + 1));
      if (changed || !allowed) { selected = allowed && game === 'checkers' ? state.forced : null; promotion = null; }
      if (changed) {
        motion = before && last && !ui.reduced.matches ? { ...last, start: performance.now() } : null;
        if (before && last) GameSfx.play(result ? 'win' : 'tilePlace');
      }
      status = online?.connection ? 'Connection lost' : online && !online.room.ready ? 'Waiting for a second player…'
        : result || (promotion ? 'Promote your pawn' : (online ? (allowed ? 'Your turn' : player(turn) + '’s turn') + ' · ' + side : side + ' to move') + hint);
      if (opponent && !opponent.connected && !result) status += ' · Opponent offline';
    }
    function submit(from, to, promote) {
      const msg = four ? { col: to } : chess ? { from: square(from), to: square(to), promotion: promote } : { from, to };
      selected = promotion = null;
      if (ctx.online) ctx.sendOnline({ type: 'move', ...msg });
      else if (chess) state.move(msg);
      else if (four) dropFour(state, to);
      else moveChecker(state, from, to);
      ctx.rerender();
    }
    function play(from, to) {
      if (!allowed || promotion) return;
      const move = moves.find(m => m.from === from && m.to === to);
      if (move?.promotion) {
        promotion = { from, to };
        selected = from;
      } else if (move) return submit(from, to);
      else if (chess || state.forced === null) selected = to !== selected && moves.some(m => m.from === to) ? to : null;
      ctx.rerender();
    }
    function paint(ui, context, r, now) {
      const { c, box, circle, rect, text, hit, blue, gold, muted, ink } = ui;
      const compact = r.h < 440;
      const hud = compact ? 32 : 48;
      const footer = compact ? (promotion ? 50 : 0) : 50;
      const cols = four ? 7 : 8, rows = four ? 6 : 8;
      const u = Math.max(5, Math.min((r.w - 14) / cols, (r.h - hud - footer - 14) / rows, 118));
      const x = r.x + (r.w - u * cols) / 2, y = r.y + hud + (r.h - hud - footer - u * rows) / 2;
      const flipped = !four && ctx.online?.seat === 2;
      const center = i => {
        const n = flipped ? 63 - i : i;
        return { x: x + (n % cols + .5) * u, y: y + (Math.floor(n / cols) + .5) * u };
      };
      ui.status = status;
      const top = y - hud - 7;
      const bottom = y + u * rows + 7;
      text(status, r.x + r.w / 2 - (result ? 46 : 0), top + hud / 2, compact ? 14 : 17, result ? gold : blue, 'center', r.w - (result ? 100 : 0));
      if (result) ui.button(rect(r.x + r.w - 88, top, 88, hud - 3), 'Rematch', !ctx.online?.connection && ctx.restartGame, true);
      const frame = rect(x - 6, y - 6, cols * u + 12, rows * u + 12);
      box(frame, ui.gradient(frame, '#2b4469', '#14233d'), '#4b658b', 12);
      let q = 1;
      if (motion) {
        q = ui.clamp((now - motion.start) / (four ? 350 : 215), 0, 1);
        if (q < 1) ui.request(); else motion = null;
      }
      const drag = ui.drag?.button?.data;
      const lifting = drag != null && !four && moves.some(m => m.from === drag);
      const source = lifting ? drag : selected;
      const discs = ['#09121f', '#ffc654', '#fa7967'];
      cells.forEach((v, i) => {
        const p = center(i), row = Math.floor(i / cols), col = i % cols;
        const cell = rect(p.x - u / 2, p.y - u / 2, u, u);
        if (four) {
          const win = state.line.some(([a, b]) => a === row && b === col);
          c.lineWidth = win ? 4 : 2;
          circle(p.x, p.y, u * .397, discs[motion?.to === i ? 0 : v], win ? '#ffffff' : last?.to === i ? gold : '#415375');
          c.lineWidth = 1;
          if (last?.to === i && !motion) circle(p.x, p.y, u * .067, '#622f28');
          if (!row && !v && allowed) {
            const desc = state.board.map(a => a[col] ? sides[a[col] - 1] : 'empty').join(', ');
            hit(rect(cell.x, y, u, u * rows), 'Column ' + (col + 1) + ': ' + desc, () => submit(null, col), col);
          }
          return;
        }
        const dark = (row + col) % 2;
        const legal = moves.some(m => m.from === source && m.to === i);
        const recent = last?.to === i || last?.from === i;
        c.fillStyle = source === i ? '#e9be65' : recent ? (dark ? '#5f998a' : '#aedbba') : dark ? '#637fa2' : '#d6e3ef';
        c.fillRect(cell.x, cell.y, u + .5, u + .5);
        if (v && motion?.to !== i && !(lifting && drag === i)) piece(ui, v, p.x, p.y, u);
        if (legal) {
          c.lineWidth = u * .055;
          circle(p.x, p.y, u * (v ? .45 : .138), v ? '#0000' : '#134b5d99', '#194558');
          c.lineWidth = 1;
        }
        const coord = square(i), color = dark ? ink : '#425c77';
        if (col === (flipped ? 7 : 0)) text(coord[1], cell.x + 2, cell.y + u * .12, u * .15, color);
        if (row === (flipped ? 0 : 7)) text(coord[0], cell.x + u - 2, cell.y + u * .9, u * .15, color, 'right');
        if (allowed && !promotion && (chess || dark)) {
          const desc = !v ? 'empty' : chess ? (v.color === 'w' ? 'White ' : 'Black ') + names[v.type]
            : (v > 0 ? 'Red ' : 'Black ') + (Math.abs(v) === 2 ? 'king' : 'checker');
          hit(cell, coord + ', ' + desc + (legal ? ', legal move' : ''), () => play(selected, i), i);
        }
      });
      if (motion && !(lifting && drag === motion.to)) {
        const b = center(motion.to);
        if (four) {
          const fall = q < .8 ? (q / .8) ** 2 : 1 - .045 * Math.sin((q - .8) * 5 * Math.PI);
          c.save(); c.beginPath(); c.rect(x, y, u * cols, u * rows); c.clip();
          circle(b.x, y - u / 2 + (b.y - y + u / 2) * fall, u * .39, discs[cells[motion.to]]); c.restore();
        } else {
          const a = center(motion.from), t = q * q * (3 - 2 * q);
          piece(ui, cells[motion.to], a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(q * Math.PI) * u * .13, u);
        }
      }
      if (lifting) piece(ui, cells[drag], ui.drag.p.x, ui.drag.p.y, u * 1.08);
      if (promotion) {
        const w = Math.min(480, r.w);
        ui.row(rect(r.x + (r.w - w) / 2, bottom + 7, w, 40), ['q', 'r', 'b', 'n'].map(type =>
          [names[type], () => submit(promotion.from, promotion.to, type)]));
      } else if (!compact) {
        const line = ctx.online ? sides.map((s, i) => s + ' · ' + ctx.seatDisplayName(i + 1)).join('     /     ')
          : result ? 'Choose Rematch to play again' : four ? 'Select a column to drop a disc' : 'Drag a piece or tap a piece and its destination';
        text(line, r.x + r.w / 2, bottom + 24, 12, muted, 'center', r.w);
      }
    }
    function drop(from, to) {
      if (!four && from != null && to != null && moves.some(m => m.from === from && m.to === to)) play(from, to);
    }
    return { sync, paint, drop };
  }
  globalThis.ClassicCanvas = { create };
})();
