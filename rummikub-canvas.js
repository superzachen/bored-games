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
    let drawOrigin = null;
    let dragSlot = null; // { setIndex, insertIndex, start }
    let liveDrop = null; // { kind, index, insertIndex }
    let dropGeom = null; // { baseLayout, viewport, tw, th, cols }
    let privateDrawAnim = null;

    function request() {
      if (!frame && !lifecycle.signal.aborted) frame = requestAnimationFrame(paint);
    }
    function cancel() {
      clearTimeout(gesture?.timer);
      gesture = pinch = dragSlot = liveDrop = null;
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
      if (next.privateDraw && model?.privateDraw?.id !== next.privateDraw.id) {
        privateDrawAnim = { id: next.privateDraw.id, start: performance.now(), from: drawOrigin ? { ...drawOrigin } : null };
      }
      if (next.fresh && (model?.fresh?.id !== next.fresh.id || model?.curtain) && !next.curtain) {
        revealFresh = true;
        motion = {
          id: next.fresh.id,
          start: performance.now(),
          draw: true,
          fromX: drawOrigin?.x ?? null,
          fromY: drawOrigin?.y ?? null,
        };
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
    function iconButton(r, kind, action, primary = false, enabled = true, name = kind) {
      c.save();
      if (!enabled) c.globalAlpha = .38;
      c.shadowColor = '#0008'; c.shadowBlur = 10; c.shadowOffsetY = 3;
      box(r, primary ? blue : '#16233ae8', primary ? '#c6e0ff' : '#3d557a', 10);
      c.shadowBlur = c.shadowOffsetY = 0;
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, s = Math.min(r.w, r.h) * .28;
      c.strokeStyle = primary ? '#09162c' : ink;
      c.fillStyle = primary ? '#09162c' : ink;
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      if (kind === 'check') {
        c.moveTo(cx - s * .9, cy + s * .05);
        c.lineTo(cx - s * .2, cy + s * .75);
        c.lineTo(cx + s * .95, cy - s * .7);
        c.stroke();
      } else if (kind === 'undo') {
        // Curved counter-clockwise arrow
        c.arc(cx + s * .08, cy + s * .08, s * .72, -Math.PI * .78, Math.PI * .68, false);
        c.stroke();
        c.beginPath();
        c.moveTo(cx - s * .85, cy - s * .42);
        c.lineTo(cx - s * .55, cy - s * .95);
        c.moveTo(cx - s * .85, cy - s * .42);
        c.lineTo(cx - s * .22, cy - s * .42);
        c.stroke();
      } else if (kind === 'trash') {
        // Crisp trash can silhouette
        c.moveTo(cx - s * .85, cy - s * .55);
        c.lineTo(cx + s * .85, cy - s * .55);
        c.moveTo(cx - s * .32, cy - s * .55);
        c.lineTo(cx - s * .24, cy - s * .9);
        c.lineTo(cx + s * .24, cy - s * .9);
        c.lineTo(cx + s * .32, cy - s * .55);
        c.moveTo(cx - s * .62, cy - s * .55);
        c.lineTo(cx - s * .5, cy + s * .85);
        c.lineTo(cx + s * .5, cy + s * .85);
        c.lineTo(cx + s * .62, cy - s * .55);
        c.moveTo(cx - s * .18, cy - s * .2);
        c.lineTo(cx - s * .14, cy + s * .52);
        c.moveTo(cx + s * .18, cy - s * .2);
        c.lineTo(cx + s * .14, cy + s * .52);
        c.stroke();
      }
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

    function paintTileFace(t, r, chosen, floating, fresh, backOnly = false) {
      const face = rect(-r.w / 2, -r.h / 2, r.w, r.h);
      box({ ...face, y: face.y + 3 }, backOnly ? '#0c1424' : '#978666', null, 6);
      c.shadowBlur = c.shadowOffsetY = 0;
      c.lineWidth = chosen || floating || fresh ? 3 : 1;
      if (backOnly) {
        box(face, gradient(face, '#22385c', '#121f36'), '#6f96cc', 6);
        c.strokeStyle = '#90bdff66';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(0, -r.h * .22);
        c.lineTo(r.w * .24, 0);
        c.lineTo(0, r.h * .22);
        c.lineTo(-r.w * .24, 0);
        c.closePath();
        c.stroke();
        return;
      }
      box(face, gradient(face, '#fffefa', '#ede0c7'), chosen || floating ? blue : fresh ? gold : '#d4c7b0', 6);
      const color = colors[t.color] || colors.black;
      if (!t.joker) {
        label(t.number, 0, -r.h * .08, r.w * .52, color, 'center', r.w, 850);
        box(rect(-2, r.h * .19, 4, 4), color, null, 2);
      } else {
        const kind = t.jokerKind || 'classic';
        if (kind === 'double') {
          label('2×', 0, -r.h * .08, r.w * .48, color, 'center', r.w, 900);
          label('DOUBLE', 0, r.h * .26, r.w * .165, color, 'center', r.w - 2, 800);
          box(rect(-r.w * .32, -r.h * .36, 4, 4), color, null, 2);
          box(rect(r.w * .32 - 4, -r.h * .36, 4, 4), color, null, 2);
        } else if (kind === 'color') {
          const sw = (r.w - 8) / 4;
          ['red', 'blue', 'amber', 'black'].forEach((ck, i) => {
            box(rect(-r.w / 2 + 4 + i * sw, -r.h / 2 + 3, sw + .5, 4), colors[ck], null, 1);
          });
          label('⇄', 0, -r.h * .04, r.w * .52, color, 'center', r.w, 850);
          label('COLOR', 0, r.h * .27, r.w * .17, color, 'center', r.w - 2, 800);
        } else if (kind === 'mirror') {
          const s = r.w * .24;
          c.save();
          c.strokeStyle = color;
          c.fillStyle = color;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(0, -r.h * .3);
          c.lineTo(0, r.h * .14);
          c.stroke();
          // Left & right mirrored triangles
          c.beginPath();
          c.moveTo(-s * .35, -r.h * .08);
          c.lineTo(-s * 1.35, -r.h * .24);
          c.lineTo(-s * 1.35, r.h * .08);
          c.closePath();
          c.fill();
          c.beginPath();
          c.moveTo(s * .35, -r.h * .08);
          c.lineTo(s * 1.35, -r.h * .24);
          c.lineTo(s * 1.35, r.h * .08);
          c.closePath();
          c.fill();
          c.restore();
          label('MIRROR', 0, r.h * .27, r.w * .165, color, 'center', r.w - 2, 800);
        } else {
          label('☺', 0, -r.h * .08, r.w * .52, color, 'center', r.w, 850);
          label('JOKER', 0, r.h * .24, r.w * .18, color, 'center', r.w, 750);
        }
      }
      if (fresh) {
        box(rect(-13, face.y - 6, 26, 11), gold, null, 4);
        label('NEW', 0, face.y, 8, '#28200e', 'center');
      }
    }

    function tile(t, r, floating = false, fresh = false) {
      c.save();
      c.translate(r.x + r.w / 2, r.y + r.h / 2);
      const chosen = model.selected === t.id && !floating;
      let backOnly = false;
      if (!floating && motion?.id === t.id && !reduced.matches) {
        const elapsed = performance.now() - motion.start;
        if (motion.draw) {
          const dur = 460;
          const p = clamp(elapsed / dur, 0, 1);
          if (p < 1) {
            const ease = 1 - (1 - p) ** 3;
            const fx = (motion.fromX ?? (r.x + r.w / 2)) - (r.x + r.w / 2);
            const fy = (motion.fromY ?? (r.y + r.h / 2 - 22)) - (r.y + r.h / 2);
            const arc = -Math.sin(p * Math.PI) * 26;
            c.translate(fx * (1 - ease), fy * (1 - ease) + arc);
            const flipPhase = clamp(p / 0.42, 0, 1);
            const flipCos = Math.cos(flipPhase * Math.PI);
            backOnly = flipPhase < 0.5;
            const scalePop = 1 + 0.22 * Math.sin(p * Math.PI);
            c.scale(Math.max(0.06, Math.abs(flipCos)) * scalePop, scalePop);
            c.shadowColor = '#000a'; c.shadowBlur = 16; c.shadowOffsetY = 6;
            request();
          }
        } else {
          const q = Math.max(0, 1 - elapsed / 225) ** 3;
          if (q > 0) {
            c.translate((motion.x - r.x - r.w / 2) * q, (motion.y - r.y - r.h / 2) * q);
            c.scale(1 + .18 * q, 1 + .18 * q);
            request();
          }
        }
      }
      if (floating) {
        const lift = reduced.matches ? 1 : clamp((performance.now() - gesture.lift) / 125, 0, 1);
        if (lift < 1) request();
        c.scale(1 + .18 * lift, 1 + .18 * lift);
        c.rotate(-.07 * lift);
        c.shadowColor = '#000c'; c.shadowBlur = 22; c.shadowOffsetY = 10;
      } else {
        if (gesture?.drag && gesture.hit.tile.id === t.id) c.globalAlpha = .2;
        if (chosen) c.translate(0, -4);
        c.rotate(((t.id * 17) % 7 - 3) * .006);
      }
      paintTileFace(t, r, chosen, floating, fresh && !backOnly, backOnly);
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
      label(x - left < 86 ? 'R' : 'Rummikub Twist', left, top + h / 2, small ? 14 : 21, ink, 'left', x - left, 800);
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

    function paintDrawButton(r) {
      const enabled = model.mine;
      const title = model.pool ? 'Draw' : 'Pass';
      drawOrigin = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
      c.save();
      if (!enabled) c.globalAlpha = .45;
      // Stacked face-down tile deck look
      if (model.pool) {
        box(rect(r.x + 3, r.y + 4, r.w - 6, r.h - 4), '#0c1526', '#2b3f61', 9);
      }
      const deck = rect(r.x, r.y, r.w, r.h - (model.pool ? 3 : 0));
      box(deck, gradient(deck, '#213557', '#132038'), enabled ? '#6d95cc' : '#344562', 9);
      // Subtle mini tile icon above the "Draw" label
      const iw = Math.min(20, r.w * .36), ih = Math.round(iw * 1.32);
      const iy = deck.y + deck.h * .36 - ih / 2;
      box(rect(deck.x + (deck.w - iw) / 2, iy, iw, ih), gradient(rect(0, iy, 0, ih), '#fffefa', '#dfd0b4'), '#b7a68a', 3);
      label(title, deck.x + deck.w / 2, deck.y + deck.h * .72, small || short ? 12 : 14, ink, 'center', deck.w - 6, 750);
      c.restore();
      if (enabled) controls.push({ ...r, name: title, action: () => model.act('draw') });
    }

    function rack() {
      const w = right - left;
      const rail = short ? 30 : 37;
      const drawW = short ? 54 : small ? 58 : 74;
      const rackW = Math.max(120, w - drawW - 7);
      const tw = short ? 29 : small ? 33 : 45;
      const th = Math.round(tw * 1.36);
      const cols = Math.max(1, Math.floor((rackW - 12) / (tw + 6)));
      const rows = Math.max(1, Math.ceil(model.rack.length / cols));
      const total = rows * (th + 10) + 13;
      const h = Math.min(total, Math.max(th + 22, height * (short ? .22 : .28)));
      const y = bottom - rail - h - 2;
      const steel = rect(left, y, rackW, h);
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
        const x = left + (rackW - n * (tw + 6)) / 2 + (i % cols) * (tw + 6) + 3;
        const r = rect(x, y + 12 + row * (th + 10) - shelf.scroll, tw, th);
        tile(t, r, false, model.fresh?.id === t.id);
        if (model.mine) controls.push({ ...r, pane: shelf, tile: t, name: 'Rack ' + model.tileName(t), action: () => model.act('select', t.id) });
      });
      endPane(shelf);

      // Convenient Draw button right next to the rack (no number next to it)
      paintDrawButton(rect(left + rackW + 7, y, drawW, h));

      const cy = y + h + rail / 2;
      const me = model.seats[model.viewer];
      const hasReturn = model.selected !== null && !model.rack.some(t => t.id === model.selected);
      const sortX = right - 85;
      const detail = model.fresh ? 'Drew ' + model.tileName(model.fresh) : model.meld;
      label(me.name + ' · ' + model.rack.length + ' tiles', left + 5, cy - 7, 12, ink, 'left', w - (hasReturn ? 170 : 98));
      label(detail, left + 5, cy + 7, 11, model.fresh ? gold : muted, 'left', w - 170);
      button(rect(sortX, y + h + 3, 85, rail - 6), model.sortMode === 'number' ? 'Sort color' : 'Sort 123', () => model.act('sort'), false, !model.connection);
      if (hasReturn && model.mine) button(rect(sortX - 75, y + h + 3, 69, rail - 6), 'Return', () => model.act('return', model.selected));
      return y - 7;
    }

    function dropPointOf(g) {
      return g ? { x: g.point.x, y: g.point.y - g.offset } : null;
    }

    function rectDist(r, p) {
      const dx = p.x < r.x ? r.x - p.x : p.x > r.x + r.w ? p.x - (r.x + r.w) : 0;
      const dy = p.y < r.y ? r.y - p.y : p.y > r.y + r.h ? p.y - (r.y + r.h) : 0;
      return Math.hypot(dx, dy);
    }

    function resolveDrop(dp) {
      if (!dp || !model?.mine || !dropGeom) return null;
      const { baseLayout, viewport, tw, th, cols } = dropGeom;
      const rackZone = zones?.find(z => z.kind === 'rack');
      const addZone = zones?.find(z => z.kind === 'add');
      if (rackZone && contains(rect(rackZone.x - 4, rackZone.y - 10, rackZone.w + 8, rackZone.h + 14), dp)) {
        return { kind: 'rack' };
      }
      if (addZone && contains(rect(addZone.x - 6, addZone.y - 6, addZone.w + 12, addZone.h + 12), dp)) {
        return { kind: 'add', index: -1 };
      }
      if (!contains(viewport, dp)) return null;
      const padX = Math.max(18, tw * .55);
      const padY = Math.max(16, th * .38);
      let bestSet = -1;
      let bestDist = Infinity;
      baseLayout.forEach((r, idx) => {
        const set = model.table[idx];
        if (!set || set.locked) return;
        const expanded = rect(r.x - padX, r.y - padY, r.w + padX * 2, r.h + padY * 2);
        if (!contains(expanded, dp)) return;
        const d = rectDist(r, dp);
        if (d < bestDist) {
          bestDist = d;
          bestSet = idx;
        }
      });
      if (bestSet >= 0) {
        const r = baseLayout[bestSet];
        const set = model.table[bestSet];
        const relRow = clamp(Math.floor((dp.y - (r.y + 7)) / (th + 9)), 0, Math.max(0, Math.ceil(set.tiles.length / cols) - 1));
        const rowStart = relRow * cols;
        const rowLen = Math.min(cols, set.tiles.length - rowStart);
        const relCol = clamp(Math.round((dp.x - (r.x + 7)) / (tw + 4)), 0, rowLen);
        return { kind: 'set', index: bestSet, insertIndex: rowStart + relCol };
      }
      return { kind: 'new', index: -1 };
    }

    // Reflow the table on zoom; dragged tiles magnetically open up sets with a wide drop slot.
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

      // First pass: base set positions (used to detect magnetic hover without layout jitter).
      let bx = 8, brow = 3, bline = 0;
      const baseLayout = model.table.map(set => {
        const sw = Math.min(cols, set.tiles.length) * (tw + 4) + 10;
        const sh = Math.ceil(set.tiles.length / cols) * (th + 9) + (set.result.valid ? 9 : 27);
        if (bx + sw > w - 6) { bx = 8; brow += bline + 9; bline = 0; }
        const r = rect(left + bx, viewport.y + brow - board.scroll, sw, sh);
        bx += sw + 10;
        bline = Math.max(bline, sh);
        return r;
      });

      dropGeom = { baseLayout, viewport, tw, th, cols };

      // Detect magnetic set hover & exact insertion slot while dragging a tile.
      const dp = gesture?.drag ? dropPointOf(gesture) : null;
      let activeSet = -1;
      let activeInsert = 0;
      let openFactor = 0;
      liveDrop = dp ? resolveDrop(dp) : null;

      if (liveDrop?.kind === 'set') {
        activeSet = liveDrop.index;
        activeInsert = liveDrop.insertIndex;
        if (!dragSlot || dragSlot.setIndex !== activeSet) {
          dragSlot = { setIndex: activeSet, insertIndex: activeInsert, start: performance.now() };
        } else {
          dragSlot.insertIndex = activeInsert;
        }
        openFactor = reduced.matches ? 1 : clamp((performance.now() - dragSlot.start) / 130, 0, 1);
        if (openFactor < 1) request();
      } else {
        dragSlot = null;
      }

      // Second pass: actual layout with the hovered set smoothly opened to reveal a wide drop slot.
      const extraGap = Math.round((tw + 12) * openFactor);
      let x = 8, row = 3, line = 0;
      const layout = model.table.map((set, idx) => {
        const isOpen = idx === activeSet && extraGap > 0;
        const count = set.tiles.length + (isOpen ? 1 : 0);
        const slotCols = Math.min(cols, count);
        const sw = isOpen
          ? Math.min(w - 16, Math.min(cols, set.tiles.length) * (tw + 4) + 10 + extraGap)
          : slotCols * (tw + 4) + 10;
        const sh = Math.ceil(Math.max(1, set.tiles.length) / cols) * (th + 9) + (set.result.valid ? 9 : 27);
        if (x + sw > w - 6 && x > 8) { x = 8; row += line + 9; line = 0; }
        const r = rect(left + x, viewport.y + row, sw, sh);
        x += sw + 10;
        line = Math.max(line, sh);
        return r;
      });

      const fabSpace = model.mine ? 50 : 10;
      if (followNew) board.scroll = row + line + fabSpace - viewport.h;
      followNew = false;
      beginPane(board, viewport, row + line + fabSpace);
      if (!layout.length) {
        const mid = viewport.y + viewport.h / 2;
        label(model.mine ? 'Drag tiles here' : 'Table is clear', left + w / 2, mid - 9, 15, muted, 'center');
        if (viewport.h > 50) label('Open with 30 points · 8 Twist Jokers in play', left + w / 2, mid + 13, 12, muted, 'center', w - 18);
      }
      layout.forEach((r, index) => {
        r.y -= board.scroll;
        const set = model.table[index];
        const isOpen = index === activeSet && extraGap > 0;
        zones.push({ ...r, kind: 'set', index, locked: set.locked });
        c.save();
        if (isOpen) {
          c.lineWidth = 2.5;
          box(r, '#1e3558', blue, 10);
        } else {
          box(r, set.result.valid ? '#172338' : '#382333', set.result.valid ? '#273850' : '#e68175');
        }
        c.restore();
        if (!set.result.valid) label(set.tiles.length < 3 ? set.tiles.length + ' / 3' : set.result.reason, r.x + 5, r.y + r.h - 10, 10, '#ffb4ab', 'left', r.w - 10);

        const openRow = isOpen ? Math.min(Math.floor(activeInsert / cols), Math.max(0, Math.ceil(set.tiles.length / cols) - 1)) : -1;
        const openCol = isOpen ? activeInsert - openRow * cols : -1;

        if (isOpen) {
          // Glowing dashed drop slot inside the opened set
          const slotX = r.x + 7 + openCol * (tw + 4);
          const slotY = r.y + 7 + openRow * (th + 9);
          const slotW = Math.max(12, extraGap - 6);
          c.save();
          c.setLineDash([5, 4]);
          c.lineWidth = 2;
          box(rect(slotX, slotY - 1, slotW, th + 2), '#90bdff2e', blue, 7);
          c.restore();
        }

        set.tiles.forEach((t, i) => {
          const tr = Math.floor(i / cols);
          const tc = i % cols;
          const shift = isOpen && tr === openRow && tc >= openCol ? extraGap : 0;
          const tileBox = rect(r.x + 7 + tc * (tw + 4) + shift, r.y + 7 + tr * (th + 9), tw, th);
          tile(t, tileBox);
          if (model.mine && !set.locked) controls.push({ ...tileBox, pane: board, tile: t, name: `Set ${index + 1} ${model.tileName(t)}`,
            action: () => model.selected !== null && model.selected !== t.id
              ? model.act('place', model.selected, index, i < set.tiles.length / 2 ? 'start' : 'end') : model.act('select', t.id) });
        });
      });
      endPane(board);
      zones.push({ ...viewport, kind: 'new' });

      // Table bottom-right icon buttons: Reset (trash), Undo (back arrow), Commit (checkmark)
      const btnSize = short ? 34 : 40;
      const gap = 8;
      const by = end - btnSize - 8;
      let bxRight = right - 8;
      const commitRect = rect(bxRight - btnSize, by, btnSize, btnSize);
      bxRight -= btnSize + gap;
      const undoRect = rect(bxRight - btnSize, by, btnSize, btnSize);
      bxRight -= btnSize + gap;
      const resetRect = rect(bxRight - btnSize, by, btnSize, btnSize);

      iconButton(resetRect, 'trash', () => model.act('reset'), false, model.changed && model.mine, 'Reset');
      iconButton(undoRect, 'undo', () => model.act('undo'), false, model.changed && model.mine, 'Undo');
      iconButton(commitRect, 'check', () => model.act('commit'), model.valid, model.mine, 'Commit');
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
      if (drawn) {
        const dest = rect(x - 25, mid - 103, 50, 70);
        c.save();
        c.translate(dest.x + dest.w / 2, dest.y + dest.h / 2);
        let backOnly = false;
        if (privateDrawAnim?.id === drawn.id && !reduced.matches) {
          const p = clamp((performance.now() - privateDrawAnim.start) / 440, 0, 1);
          if (p < 1) {
            const ease = 1 - (1 - p) ** 3;
            const fx = (privateDrawAnim.from?.x ?? (right - 40)) - (dest.x + dest.w / 2);
            const fy = (privateDrawAnim.from?.y ?? (bottom - 70)) - (dest.y + dest.h / 2);
            c.translate(fx * (1 - ease), fy * (1 - ease) - Math.sin(p * Math.PI) * 32);
            const flip = clamp(p / 0.45, 0, 1);
            backOnly = flip < 0.5;
            const pop = 1 + 0.18 * Math.sin(p * Math.PI);
            c.scale(Math.max(0.06, Math.abs(Math.cos(flip * Math.PI))) * pop, pop);
            request();
          }
        }
        paintTileFace(drawn, dest, false, false, !backOnly, backOnly);
        c.restore();
      }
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
      // Check in reverse order so floating table icon buttons win over tiles underneath them.
      for (let i = controls.length - 1; i >= 0; i--) {
        if (insideControl(controls[i], p)) return controls[i];
      }
      return undefined;
    }
    function paintDrag() {
      const { hit: source } = gesture;
      const dp = dropPointOf(gesture);
      if (liveDrop) {
        if (liveDrop.kind === 'rack' && shelf.box) {
          box(shelf.box, '#90bdff22', blue, 9);
        } else if (liveDrop.kind === 'add') {
          const z = zones.find(v => v.kind === 'add');
          if (z) box(z, '#90bdff28', blue, 8);
        } else if (liveDrop.kind === 'new' && board.box) {
          c.save();
          c.beginPath(); c.rect(board.box.x, board.box.y, board.box.w, board.box.h); c.clip();
          c.setLineDash([5, 4]);
          c.lineWidth = 2;
          box(rect(dp.x - source.w / 2 - 4, dp.y - source.h / 2 - 4, source.w + 8, source.h + 8), '#90bdff18', '#90bdffaa', 9);
          c.restore();
        }
        if (board.box && contains(board.box, dp) && board.max) {
          const delta = dp.y < board.box.y + 24 ? -6 : dp.y > board.box.y + board.box.h - 24 ? 6 : 0;
          scroll(board, delta);
        }
      }
      tile(source.tile, rect(dp.x - source.w / 2, dp.y - source.h / 2, source.w, source.h), true);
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
      if (touch && gesture.hit?.tile) gesture.timer = setTimeout(lift, 145);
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
      const drop = g?.drag ? resolveDrop({ x: p.x, y: p.y - g.offset }) : liveDrop;
      gesture = pinch = dragSlot = liveDrop = null;
      canvas.style.cursor = 'default';
      clearTimeout(g?.timer);
      request();
      if (!g || g.pan || !controls) return;
      if (!g.drag && g.hit) {
        if (insideControl(g.hit, p)) g.hit.action();
        return;
      }
      const id = g.drag ? g.hit.tile.id : model.selected;
      if (!model.mine || id == null || !drop) return;
      motion = { id, start: performance.now(), x: p.x, y: p.y - g.offset };
      if (drop.kind === 'rack') model.act('return', id);
      else if (drop.kind === 'set') model.act('place', id, drop.index, drop.insertIndex);
      else model.act('place', id, -1);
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
