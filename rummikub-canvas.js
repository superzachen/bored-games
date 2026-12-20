// All visible game UI is painted in CSS pixels. The same geometry drives input.
(() => {
  const ink = '#f2f6ff', muted = '#a5b5d0', blue = '#90bdff', gold = '#ffd589';
  const colors = { red: '#be352b', blue: '#155cbb', amber: '#b65b00', black: '#172034' };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const rect = (x, y, w, h) => ({ x, y, w, h });
  const contains = (r, p) => r && p && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
  const pane = () => ({ scroll: 0, max: 0, box: null });

  function create(canvas) {
    const c = canvas.getContext('2d');
    const lifecycle = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: lifecycle.signal });
    const board = pane(), shelf = pane();
    const pointers = new Map();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let model, frame, controls, zones, gesture, pinch, zoom = 1, focus = -1;
    let width, height, left, top, right, bottom, small, short, motion, toastTimer;
    let revealFresh = false, followNew = false;

    function request() {
      if (!frame && !lifecycle.signal.aborted) frame = requestAnimationFrame(paint);
    }
    function cancel() {
      clearTimeout(gesture?.timer);
      gesture = pinch = null;
      canvas.style.cursor = 'default';
      pointers.clear();
    }
    function update(next) {
      if (model?.turnKey !== next.turnKey || next.over !== model?.over ||
          model?.connection !== next.connection || model?.privateDraw !== next.privateDraw || model?.curtain !== next.curtain) {
        cancel();
        focus = -1;
        shelf.scroll = 0;
        if (next.over || next.turnKey === '1:0') board.scroll = 0;
      }
      if (next.fresh && (model?.fresh?.id !== next.fresh.id || model?.curtain) && !next.curtain) {
        revealFresh = true;
        motion = { id: next.fresh.id, start: performance.now(), draw: true };
      }
      if (model && next.table.length > model.table.length) followNew = true;
      model = next;
      // Don't dispatch stale controls before the next frame.
      controls = null;
      request();
    }
    function say(message) {
      clearTimeout(toastTimer);
      model.notice.textContent = message;
      toastTimer = setTimeout(() => {
        if (model.notice.textContent === message) model.notice.textContent = '';
        request();
      }, 2500);
      request();
    }
    async function invite() {
      const code = model.code;
      try {
        await navigator.clipboard.writeText(location.origin + '/?room=' + code);
        say('Invite link copied');
      } catch { say('Share this room code: ' + code); }
    }

    function box(r, fill, edge, radius = 9) {
      c.beginPath();
      c.roundRect(r.x, r.y, r.w, r.h, radius);
      c.fillStyle = fill;
      c.fill();
      if (edge) {
        c.strokeStyle = edge;
        c.stroke();
      }
    }
    function gradient(r, a, b) {
      const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      return g;
    }
    function label(value, x, y, size, color = ink, align = 'left', max = width, weight = 650) {
      if (max < 4) return;
      c.font = `${weight} ${size}px system-ui, sans-serif`;
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = 'middle';
      let str = String(value);
      if (c.measureText(str).width > max) {
        while (str.length && c.measureText(str + '…').width > max) str = str.slice(0, -1);
        str += '…';
      }
      c.fillText(str, x, y);
    }
    function button(r, title, action, primary = false, enabled = true, name = title) {
      c.save();
      if (!enabled) c.globalAlpha = .45;
      box(r, primary ? blue : '#1a263d', primary ? '#b0d3ff' : '#344562', 8);
      label(title, r.x + r.w / 2, r.y + r.h / 2, small || short ? 12 : 14, primary ? '#09162c' : ink, 'center', r.w - 6);
      c.restore();
      if (enabled) controls.push({ ...r, name, action });
    }
    function beginPane(p, r, contentHeight) {
      p.box = r;
      p.max = Math.max(0, contentHeight - r.h);
      p.scroll = clamp(p.scroll, 0, p.max);
      c.save();
      c.beginPath();
      c.rect(r.x, r.y, r.w, r.h);
      c.clip();
    }
    function endPane(p) {
      c.restore();
      if (!p.max) return;
      const r = p.box;
      const h = Math.max(12, r.h * r.h / (p.max + r.h));
      box(rect(r.x + r.w - 4, r.y + (r.h - h) * p.scroll / p.max, 3, h), '#89a8d9aa', null, 2);
    }
    function tile(t, r, floating = false, fresh = false) {
      c.save();
      c.translate(r.x + r.w / 2, r.y + r.h / 2);
      const chosen = model.selected === t.id && !floating;
      if (!floating && motion?.id === t.id && !reduced.matches) {
        const q = Math.max(0, 1 - (performance.now() - motion.start) / 225) ** 3;
        if (q > 0) {
          c.translate(motion.draw ? 0 : (motion.x - r.x - r.w / 2) * q, motion.draw ? -15 * q : (motion.y - r.y - r.h / 2) * q);
          c.scale(1 + .18 * q, 1 + .18 * q);
          request();
        }
      }
      if (floating) {
        const lift = reduced.matches ? 1 : clamp((performance.now() - gesture.lift) / 125, 0, 1);
        if (lift < 1) request();
        c.scale(1 + .18 * lift, 1 + .18 * lift);
        c.rotate(-.09 * lift);
        c.shadowColor = '#000c'; c.shadowBlur = 22; c.shadowOffsetY = 10;
      } else {
        if (gesture?.drag && gesture.hit.tile.id === t.id) c.globalAlpha = .23;
        if (chosen) c.translate(0, -4);
        c.rotate(((t.id * 17) % 7 - 3) * .006);
      }
      const face = rect(-r.w / 2, -r.h / 2, r.w, r.h);
      box({ ...face, y: face.y + 3 }, '#978666', null, 6);
      c.shadowBlur = c.shadowOffsetY = 0;
      c.lineWidth = chosen || floating || fresh ? 3 : 1;
      box(face, gradient(face, '#fffefa', '#ede0c7'), chosen || floating ? blue : fresh ? gold : '#d4c7b0', 6);
      const color = colors[t.color];
      label(t.joker ? '☺' : t.number, 0, -r.h * .08, r.w * .52, color, 'center', r.w, 850);
      if (t.joker) label('JOKER', 0, r.h * .24, r.w * .18, color, 'center', r.w);
      else box(rect(-2, r.h * .19, 4, 4), color, null, 2);
      if (fresh) {
        box(rect(-13, face.y - 6, 26, 11), gold, null, 4);
        label('NEW', 0, face.y, 8, '#28200e', 'center');
      }
      c.restore();
    }

    function header() {
      const h = short ? 29 : 36;
      let x = right;
      function tool(title, w, fn) {
        x -= w;
        button(rect(x, top, w, h), title, fn, false, Boolean(fn));
        x -= 6;
      }
      tool('Exit', 46, model.exit);
      const tight = width < 405;
      if (document.fullscreenEnabled) tool(tight ? '⛶' : document.fullscreenElement ? 'Restore' : 'Full', tight ? 35 : 60, model.fullscreen);
      tool(tight ? (GameSfx.isMuted() ? '🔇' : '🔊') : GameSfx.isMuted() ? 'Unmute' : 'Sound',
        tight ? 37 : 62, () => { GameSfx.toggleMute(); request(); });
      if (model.connection === 'offline') tool('Retry', 72, () => model.act('retry'));
      else if (model.connection) tool('Offline', 72, null);
      else if (model.code) tool('⧉ ' + model.code, 94, invite);
      else if (model.canChoose) tool(model.seats.length + ' players', 78, () => model.act('players', model.seats.length === 4 ? 2 : model.seats.length + 1));
      label(x - left < 86 ? 'R' : 'Rummikub', left, top + h / 2, small ? 15 : 22, ink, 'left', x - left, 800);
      return top + h + 6;
    }
    function opponents(y) {
      const others = model.seats.filter((_, i) => i !== model.viewer);
      const w = Math.min(275, (right - left + 6) / others.length - 6);
      const h = short ? 26 : small ? 43 : 56;
      others.forEach((seat, i) => {
        const x = (left + right - others.length * (w + 6)) / 2 + i * (w + 6) + 3;
        box(rect(x, y, w, h), seat.active ? '#203658' : '#141e31', seat.active ? blue : '#283955');
        const info = seat.waiting ? 'Open seat' : seat.offline ? 'Offline' : `${seat.count} tiles${seat.melded ? ' · ✓' : ''}`;
        if (short) label(seat.name + ' · ' + info, x + w / 2, y + h / 2, 11, ink, 'center', w - 10);
        else {
          label(seat.waiting ? 'Waiting…' : seat.name, x + 10, y + h * .32, small ? 12 : 14, ink, 'left', w - 18);
          label(info, x + 10, y + h * .72, 11, seat.active ? blue : muted, 'left', w - 18);
          if (w > 180 && !seat.waiting) {
            for (let j = 0; j < Math.min(seat.count, 9); j++) box(rect(x + w - 17 - j * 8, y + 26, 6, 14), '#ccbfa8', null, 2);
          }
        }
      });
      return y + h + 6;
    }
    function rack() {
      const w = right - left;
      const footer = short ? 34 : 42;
      const rail = short ? 32 : 39;
      const tw = short ? 29 : small ? 33 : 45;
      const th = Math.round(tw * 1.36);
      const cols = Math.max(1, Math.floor((w - 12) / (tw + 6)));
      const rows = Math.max(1, Math.ceil(model.rack.length / cols));
      const total = rows * (th + 10) + 13;
      const h = Math.min(total, Math.max(th + 20, height * (short ? .19 : .265)));
      const y = bottom - footer - rail - h - 6;
      const steel = rect(left, y, w, h);
      box(steel, gradient(steel, '#151e2e', '#44536c'), '#647b9d');
      zones.push({ ...steel, kind: 'rack' });
      if (revealFresh) {
        const i = model.rack.findIndex(t => t.id === model.fresh?.id);
        if (i >= 0) shelf.scroll = Math.floor(i / cols) * (th + 10);
        revealFresh = false;
      }
      beginPane(shelf, steel, total);
      model.rack.forEach((t, i) => {
        const row = Math.floor(i / cols);
        const n = Math.min(cols, model.rack.length - row * cols);
        const x = left + (w - n * (tw + 6)) / 2 + (i % cols) * (tw + 6) + 3;
        const r = rect(x, y + 12 + row * (th + 10) - shelf.scroll, tw, th);
        tile(t, r, false, model.fresh?.id === t.id);
        if (model.mine) controls.push({ ...r, pane: shelf, tile: t, name: 'Rack ' + model.tileName(t), action: () => model.act('select', t.id) });
      });
      endPane(shelf);
      const cy = y + h + rail / 2;
      const me = model.seats[model.viewer];
      const hasReturn = model.selected !== null && !model.rack.some(t => t.id === model.selected);
      const sortX = right - 85;
      const detail = model.fresh ? 'Drew ' + model.tileName(model.fresh) : model.meld;
      label(me.name + ' · ' + model.rack.length + ' tiles', left + 5, cy - 7, 12, ink, 'left', w - (hasReturn ? 170 : 98));
      label(detail, left + 5, cy + 7, 11, model.fresh ? gold : muted, 'left', w - 170);
      button(rect(sortX, y + h + 3, 85, rail - 6), model.sortMode === 'number' ? 'Sort color' : 'Sort 123', () => model.act('sort'), false, !model.connection);
      if (hasReturn && model.mine) button(rect(sortX - 75, y + h + 3, 69, rail - 6), 'Return', () => model.act('return', model.selected));
      const bw = (w - 18) / 4;
      const actions = [['Commit', 'commit', model.mine], [model.pool ? 'Draw ' + model.pool : 'Pass', 'draw', model.mine], ['Undo', 'undo', model.changed], ['Reset', 'reset', model.changed]];
      actions.forEach(([title, key, enabled], i) => button(rect(left + i * (bw + 6), bottom - footer, bw, footer), title, () => model.act(key), key === 'commit' && model.valid, enabled && model.mine));
      return y - 7;
    }

    // Reflow the table on zoom; long runs wrap within one outlined group.
    function table(y, end) {
      const w = right - left;
      const hud = short ? 32 : 42;
      const felt = c.createRadialGradient(left + w / 2, (y + end) / 2, 0, left + w / 2, (y + end) / 2, Math.max(w, end - y) * .65);
      felt.addColorStop(0, '#1c304c');
      felt.addColorStop(1, '#0c1424');
      box(rect(left, y, w, end - y), felt, '#30425e', 12);
      label(model.status, left + 10, y + hud / 2, small ? 12 : 14, blue, 'left', w - 167);
      if (w > 570) label(model.last, left + 195, y + hud / 2, 12, muted, 'left', w - 375);
      label('Pool ' + model.pool, right - 11, y + hud / 2, 12, muted, 'right');
      if (model.mine) {
        const add = rect(right - 159, y + 3, 82, hud - 6);
        button(add, '+ New set', () => model.act('place', model.selected, -1));
        zones.push({ ...add, kind: 'add' });
      }
      const viewport = rect(left, y + hud, w, Math.max(1, end - y - hud));
      const tw = Math.round((short ? 27 : small ? 31 : 40) * zoom);
      const th = Math.round(tw * 1.36);
      const cols = Math.max(1, Math.floor((w - 28) / (tw + 4)));
      let x = 8, row = 3, line = 0;
      const layout = model.table.map(set => {
        const sw = Math.min(cols, set.tiles.length) * (tw + 4) + 10;
        const sh = Math.ceil(set.tiles.length / cols) * (th + 9) + (set.result.valid ? 9 : 27);
        if (x + sw > w - 6) { x = 8; row += line + 9; line = 0; }
        const r = rect(left + x, viewport.y + row, sw, sh);
        x += sw + 10;
        line = Math.max(line, sh);
        return r;
      });
      if (followNew) board.scroll = row + line + 10 - viewport.h;
      followNew = false;
      beginPane(board, viewport, row + line + 10);
      if (!layout.length) {
        const mid = viewport.y + viewport.h / 2;
        label(model.mine ? 'Drag tiles here' : 'Table is clear', left + w / 2, mid - 9, 15, muted, 'center');
        if (viewport.h > 50) label('Open with 30 points in runs or groups', left + w / 2, mid + 13, 12, muted, 'center', w - 18);
      }
      layout.forEach((r, index) => {
        r.y -= board.scroll;
        const set = model.table[index];
        zones.push({ ...r, kind: 'set', index, locked: set.locked });
        box(r, set.result.valid ? '#172338' : '#382333', set.result.valid ? '#273850' : '#e68175');
        if (!set.result.valid) label(set.tiles.length < 3 ? set.tiles.length + ' / 3' : set.result.reason, r.x + 5, r.y + r.h - 10, 10, '#ffb4ab', 'left', r.w - 10);
        set.tiles.forEach((t, i) => {
          const tileBox = rect(r.x + 7 + i % cols * (tw + 4), r.y + 7 + Math.floor(i / cols) * (th + 9), tw, th);
          tile(t, tileBox);
          if (model.mine && !set.locked) controls.push({ ...tileBox, pane: board, tile: t, name: `Set ${index + 1} ${model.tileName(t)}`,
            action: () => model.selected !== null && model.selected !== t.id
              ? model.act('place', model.selected, index, i < set.tiles.length / 2 ? 'start' : 'end') : model.act('select', t.id) });
        });
      });
      endPane(board);
      zones.push({ ...viewport, kind: 'new' });
    }

    function scores(y) {
      const w = right - left;
      label('Final scores', left, y + 20, 20);
      button(rect(right - 110, y, 110, 38), 'Rematch', () => model.act('rematch'), true, !model.connection);
      const cols = Math.max(1, Math.floor((w - 24) / 33));
      const heights = model.seats.map(s => 51 + 47 * Math.ceil(s.tiles.length / cols));
      beginPane(board, rect(left, y + 48, w, bottom - y - 48), heights.reduce((a, b) => a + b, 0));
      y += 48 - board.scroll;
      model.seats.forEach((s, i) => {
        box(rect(left, y, w, heights[i] - 6), '#172338', s.winner ? gold : '#2a3950');
        label((s.winner ? 'Winner · ' : '') + s.name, left + 10, y + 20, 14, s.winner ? gold : ink, 'left', w - 155);
        label(`${s.score} pts · ${s.penalty} left`, right - 9, y + 20, 12, muted, 'right');
        s.tiles.forEach((t, j) => tile(t, rect(left + 10 + j % cols * 33, y + 38 + Math.floor(j / cols) * 47, 28, 38)));
        y += heights[i];
      });
      endPane(board);
    }
    function privacy(y) {
      const x = (left + right) / 2, mid = (y + bottom) / 2;
      const drawn = model.privateDraw;
      if (drawn) tile(drawn, rect(x - 25, mid - 103, 50, 70));
      label(drawn ? 'You drew ' + model.tileName(drawn) : 'Pass to ' + model.seats[model.viewer].name, x, mid, 19, ink, 'center');
      // Separate the handoff controls so a double-tap cannot reveal the next rack.
      button(rect(x - 100, drawn ? mid + 24 : mid - 72, 200, 44), drawn ? 'Hide & pass' : 'Reveal rack', () => model.act(drawn ? 'pass-device' : 'reveal'), true);
    }

    function paint() {
      frame = null;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 3);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#090e19'; c.fillRect(0, 0, w, h);
      const css = getComputedStyle(canvas);
      const inset = key => parseFloat(css.getPropertyValue('--' + key)) || 0;
      const pad = w < 550 ? 7 : 14;
      left = Math.max(pad + inset('left'), (w - 1440) / 2);
      right = Math.min(w - pad - inset('right'), left + 1440);
      top = inset('top') + 5; bottom = h - inset('bottom') - 5;
      width = right - left; height = bottom - top;
      short = height < 490; small = width < 550;
      controls = []; zones = []; board.box = shelf.box = null;
      const y = header();
      if (model.over) scores(y);
      else if (model.curtain) privacy(y);
      else {
        const end = rack();
        table(end - y < 135 ? y : opponents(y), end);
      }
      if (gesture?.drag) paintDrag();
      if (model.notice.textContent) {
        const msg = model.notice.textContent;
        const lines = [''];
        c.font = '650 13px system-ui';
        for (const word of msg.split(' ')) {
          if (c.measureText(lines.at(-1) + word).width > width - 36) lines.push('');
          lines[lines.length - 1] += word + ' ';
        }
        box(rect(left + 4, y, width - 8, 16 + lines.length * 18), '#332a21', gold);
        lines.forEach((line, i) => label(line, left + 14, y + 17 + i * 18, 13, gold));
      }
      const focused = controls[focus];
      if (focused) {
        c.strokeStyle = gold; c.lineWidth = 2;
        c.strokeRect(focused.x, focused.y, focused.w, focused.h); c.lineWidth = 1;
      }
      const summary = model.over ? 'Final scores: ' + model.seats.map(s => s.name + ' ' + s.score).join(', ')
        : model.curtain ? 'Pass device' : model.status + '. ' + model.last;
      const text = [summary, model.notice.textContent, focused?.name].filter(Boolean).join('. ');
      if (canvas.nextElementSibling.textContent !== text) canvas.nextElementSibling.textContent = text;
    }

    function insideControl(r, p) {
      if (!r.tile) return contains(r, p);
      const pad = r.pane === shelf ? 3 : 2;
      return contains(r.pane.box, p) && contains(rect(r.x - pad, r.y - 4, r.w + 2 * pad, r.h + 8), p);
    }
    function hit(p) {
      return controls.find(r => insideControl(r, p));
    }
    function target(p) {
      return zones.find(r => contains(r, p) && (r.kind === 'rack' || r.kind === 'add' || contains(board.box, p)));
    }
    function paintDrag() {
      const { point, hit: source, offset } = gesture;
      const dest = target(point);
      if (dest) {
        c.save();
        const clip = dest.kind === 'rack' ? shelf.box : dest.kind === 'add' ? dest : board.box;
        c.beginPath(); c.rect(clip.x, clip.y, clip.w, clip.h); c.clip();
        box(dest, '#90bdff1c', dest.locked ? '#e68175' : blue);
        if (dest.kind === 'set') {
          const x = point.x < dest.x + dest.w / 2 ? dest.x : dest.x + dest.w;
          box(rect(x - 2, dest.y, 4, dest.h), blue);
        }
        c.restore();
        if (clip === board.box && board.max) {
          const delta = point.y < clip.y + 20 ? -5 : point.y > clip.y + clip.h - 20 ? 5 : 0;
          scroll(board, delta);
        }
      }
      tile(source.tile, rect(point.x - source.w / 2, point.y - offset - source.h / 2, source.w, source.h), true);
    }
    function scroll(p, delta) {
      const next = clamp(p.scroll + delta, 0, p.max);
      if (p.scroll !== next) { p.scroll = next; request(); }
    }
    function scale(value, y) {
      const next = clamp(value, .68, 1.65);
      const anchor = y - board.box.y;
      board.scroll = (board.scroll + anchor) * next / zoom - anchor;
      zoom = next;
      request();
    }
    function pointOf(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    function lift() {
      if (!gesture?.hit?.tile) return;
      gesture.drag = true;
      gesture.lift = performance.now();
      GameSfx.play('tileClick');
      canvas.style.cursor = 'grabbing';
      request();
    }
    on(canvas, 'pointerdown', e => {
      if (e.button !== 0 || !controls) return;
      focus = -1;
      const p = pointOf(e);
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, p);
      if (pointers.size > 1) {
        clearTimeout(gesture?.timer);
        gesture = null;
        const [a, b] = pointers.values();
        if (contains(board.box, a) && contains(board.box, b) && !model.over) pinch = { zoom, span: distance(a, b) || 1 };
        request();
        return;
      }
      const pane = [shelf, board].find(v => contains(v.box, p));
      const touch = e.pointerType === 'touch';
      gesture = { start: p, point: p, hit: hit(p), pane, offset: touch ? 42 : 0 };
      if (touch && gesture.hit?.tile) gesture.timer = setTimeout(lift, 165);
    });
    on(canvas, 'pointermove', e => {
      const p = pointOf(e);
      if (!pointers.has(e.pointerId)) {
        if (controls && !gesture) canvas.style.cursor = hit(p)?.tile ? 'grab' : hit(p) ? 'pointer' : 'default';
        return;
      }
      pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2 && board.box) {
        const [a, b] = pointers.values();
        scale(pinch.zoom * distance(a, b) / pinch.span, (a.y + b.y) / 2);
        return;
      }
      if (!gesture) return;
      const g = gesture;
      if (!g.drag && !g.pan && distance(p, g.start) > 6) {
        clearTimeout(g.timer);
        if (g.hit?.tile && (!g.offset || !g.pane.max)) lift();
        else g.pan = true;
      }
      if (g.pan && g.pane) scroll(g.pane, g.point.y - p.y);
      g.point = p;
      if (g.drag) request();
    });
    on(canvas, 'pointerup', e => {
      if (!pointers.delete(e.pointerId)) return;
      const g = gesture, p = pointOf(e);
      gesture = pinch = null;
      canvas.style.cursor = 'default';
      clearTimeout(g?.timer);
      request();
      if (!g || g.pan || !controls) return;
      if (!g.drag && g.hit) {
        if (insideControl(g.hit, p)) g.hit.action();
        return;
      }
      const id = g.drag ? g.hit.tile.id : model.selected;
      const dest = target(p);
      if (!model.mine || id == null || !dest) return;
      motion = { id, start: performance.now(), x: p.x, y: p.y - g.offset };
      if (dest.kind === 'rack') model.act('return', id);
      else model.act('place', id, dest.index ?? -1, p.x < dest.x + dest.w / 2 ? 'start' : 'end');
    });
    on(canvas, 'pointercancel', () => { cancel(); request(); });
    on(window, 'blur', () => { cancel(); request(); });
    on(canvas, 'contextmenu', e => e.preventDefault());
    on(canvas, 'wheel', e => {
      const p = pointOf(e);
      const region = [board, shelf].find(v => contains(v.box, p));
      if (!region) return;
      e.preventDefault();
      if (e.ctrlKey && region === board && !model.over) scale(zoom * Math.exp(-e.deltaY / 400), p.y);
      else scroll(region, e.deltaY * (e.deltaMode === 1 ? 20 : 1));
    });
    on(canvas.parentElement, 'keydown', e => {
      if (!controls?.length || gesture) return;
      if (e.key === 'Tab' || e.key.startsWith('Arrow')) {
        const dir = e.shiftKey || ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1;
        focus = (focus + dir + controls.length) % controls.length;
        const r = controls[focus];
        if (r.pane) scroll(r.pane, r.y + r.h / 2 - r.pane.box.y - r.pane.box.h / 2);
        request();
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (!e.repeat) controls[focus]?.action();
      } else return;
      e.preventDefault();
    });
    const observer = new ResizeObserver(request);
    observer.observe(canvas);
    on(window, 'resize', request);
    on(document, 'fullscreenchange', request);
    function destroy() {
      cancel();
      lifecycle.abort();
      observer.disconnect();
      clearTimeout(toastTimer);
      cancelAnimationFrame(frame);
      c.clearRect(0, 0, canvas.width, canvas.height);
    }
    return { update, request, destroy };
  }
  globalThis.RummikubCanvas = { create };
})();
