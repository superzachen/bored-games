// Atlas surface. The adjacent HTML route buttons provide the same moves by keyboard.
(() => {
  const { width: W, height: H, nodes, edges, regions, islands } = TrekkingMap;
  const { COLORS } = TrekkingRules;
  const PAWNS = ['#df5343', '#4d8bdd', '#31936d', '#9967ce'];
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const coast = outline => new Path2D('M' + outline.replaceAll(' ', ' L') + ' Z');

  function mount(canvas, onInspect, onChoose) {
    const c = canvas.getContext('2d');
    const land = regions.map(region => coast(region.outline));
    const isles = islands.map(([outline, i]) => [coast(outline), regions[i].land]);
    const events = new AbortController();
    const on = (el, type, fn, opts) => el.addEventListener(type, fn, { signal: events.signal, ...opts });
    const fingers = new Map();
    let w = 0, h = 0, scale = 1, x = 0, y = 0, frame, model, preview, press;
    const base = () => Math.max(.01, Math.min((w - 14) / W, (h - 14) / H));
    function request() { if (!frame) frame = requestAnimationFrame(paint); }
    function fit() {
      scale = base(); x = (w - W * scale) / 2; y = (h - H * scale) / 2;
      request();
    }
    function bound() {
      const limit = (pos, dim, span) => span <= dim
        ? clamp(pos, (dim - span) / 2 - 24, (dim - span) / 2 + 24)
        : clamp(pos, dim - span - 28, 28);
      x = limit(x, w, W * scale); y = limit(y, h, H * scale);
    }
    function zoom(factor, p = { x: w / 2, y: h / 2 }) {
      const next = clamp(scale * factor, base(), Math.max(2, base() * 4));
      x = p.x - (p.x - x) * next / scale;
      y = p.y - (p.y - y) * next / scale;
      scale = next; bound(); request();
    }
    function line(points, color, weight, dash = []) {
      c.beginPath();
      points.forEach((n, i) => i ? c.lineTo(n.x, n.y) : c.moveTo(n.x, n.y));
      c.strokeStyle = color; c.lineWidth = weight; c.setLineDash(dash); c.stroke(); c.setLineDash([]);
    }
    function disk(x, y, r, fill, stroke, weight = 1) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = fill; c.fill();
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(); }
    }
    function label(text, x, y, font, color, align = 'center') {
      c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(text, x, y);
    }
    function paint() {
      frame = null;
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!cw || !ch || !model) return;
      if (cw !== w || ch !== h) { w = cw; h = ch; fit(); }
      const dpr = Math.min(3, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const water = c.createLinearGradient(0, 0, w, h);
      water.addColorStop(0, '#d4e3d4'); water.addColorStop(.53, '#96bdbe'); water.addColorStop(1, '#6c9ca9');
      c.fillStyle = water; c.fillRect(0, 0, w, h);
      c.translate(x, y); c.scale(scale, scale);
      c.lineJoin = c.lineCap = 'round';
      for (let j = 20; j < H; j += 40) line([{ x: 0, y: j }, { x: W, y: j }], '#294e5b29', 1);
      for (let j = 20; j < W; j += 40) line([{ x: j, y: 0 }, { x: j, y: H }], '#294e5b29', 1);
      c.strokeStyle = '#2b4a5266'; c.lineWidth = 1; c.strokeRect(1, 1, W - 2, H - 2);
      for (const [path, fill] of [...isles, ...land.map((path, i) => [path, regions[i].land])]) {
        c.fillStyle = '#31546033'; c.save(); c.translate(3, 5); c.fill(path); c.restore();
        c.fillStyle = fill; c.fill(path); c.strokeStyle = '#766748'; c.lineWidth = 1.35; c.stroke(path);
      }
      const { state, reachable } = model;
      for (const [i, r] of regions.entries()) {
        label(r.name.toUpperCase(), r.x, r.y, 'bold 15px Georgia, serif', '#483e27');
        if (state.regionOwners[i] !== null) label('✦ REGION COMPLETE', r.x, r.y + 17, 'bold 10px system-ui', '#473e27');
      }
      label('A T L A N T I C', 424, 287, 'italic 13px Georgia, serif', '#345964');
      label('I N D I A N  O C E A N', 774, 489, 'italic 13px Georgia, serif', '#345964');
      label('P A C I F I C', 96, 450, 'italic 13px Georgia, serif', '#345964');
      const cx = 111, cy = 557;
      disk(cx, cy, 37, '#eaf2dd36', '#35586188');
      for (let i = 0; i < 4; i++) {
        c.save(); c.translate(cx, cy); c.rotate(i * Math.PI / 2);
        c.beginPath(); c.moveTo(0, -33); c.lineTo(6, -2); c.lineTo(0, 3); c.lineTo(-6, -2); c.closePath();
        c.fillStyle = i === 0 ? '#994b38' : '#345864'; c.fill(); c.restore();
      }
      label('N', cx, cy - 47, 'bold 14px Georgia, serif', '#345864');
      for (const edge of edges) {
        const [a, b] = edge.map(id => nodes[id]);
        const air = a.region !== b.region;
        line([a, b], air ? '#2d5b6c' : '#796851', air ? 2.6 : 3, air ? [8, 6] : []);
      }
      const path = reachable.get(preview);
      if (state.lastMove && !path) line(state.lastMove.map(id => nodes[id]), '#466887', 3, [4, 5]);
      if (path) {
        line(path.map(id => nodes[id]), '#fff3c4', 9);
        line(path.map(id => nodes[id]), '#276363', 5);
      }
      const active = state.players[state.turn]?.at;
      const radius = Math.max(9, Math.min(16, 4.9 / scale));
      for (const n of Object.values(nodes)) {
        const { id, x, y } = n;
        const hasTour = state.tourMarket.includes(id), legal = reachable.has(id);
        if (hasTour) disk(x, y, radius + 5, '#ffe4a1', '#805726', 1.5);
        if (legal || preview === id) disk(x, y, radius + 8, '#daffe07d', '#174b4b', 2.5);
        disk(x, y, radius, n.airport ? '#214c62' : '#fcf0d0', id === active && !state.over ? '#fffdf5' : '#63553f', 1.5);
        if (n.airport) label('✈', x, y + .5, `bold ${radius * 1.6}px system-ui`, '#fff5d5');
        else if (Object.hasOwn(state.souvenirs, id)) {
          const color = COLORS[state.souvenirs[id]];
          c.fillStyle = '#49372350'; c.fillRect(x - 5, y - 5, 12, 12);
          c.fillStyle = color.hex; c.fillRect(x - 6, y - 7, 12, 12);
          label(color.symbol, x, y - 1, 'bold 8px system-ui', '#1c2532');
        } else disk(x, y, 2, '#8a7357');
        if (scale >= .53) {
          c.font = 'bold 12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.strokeStyle = '#faf1d4'; c.lineWidth = 3;
          const ly = y + n.align * (radius + 10);
          c.strokeText(n.label, x, ly); c.fillStyle = '#2c2d25'; c.fillText(n.label, x, ly);
        }
      }
      state.players.forEach((p, i) => {
        const n = nodes[p.at], px = n.x + radius * .9, py = n.y - radius * .8;
        const pawn = Math.max(8, 5 / scale);
        disk(px + 1.5, py + 2, pawn, '#291e2770');
        disk(px, py, pawn, PAWNS[i], state.turn === i && !state.over ? '#fff5b6' : '#fff', 1.8);
        label(i + 1, px, py + .5, `bold ${pawn * 1.35}px system-ui`, '#fff');
      });
    }
    function point(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    function hit(p) {
      let id = null, best = 23;
      for (const node of Object.values(nodes)) {
        const d = distance(p, { x: x + node.x * scale, y: y + node.y * scale });
        if (d < best) { id = node.id; best = d; }
      }
      return id;
    }
    function inspect(id) {
      preview = id;
      onInspect(id); request();
    }
    on(canvas, 'pointerdown', e => {
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      const p = point(e);
      fingers.set(e.pointerId, p);
      press = fingers.size === 1 ? { p, id: hit(p) } : null;
      if (press) inspect(press.id);
    });
    on(canvas, 'pointermove', e => {
      const p = point(e), old = fingers.get(e.pointerId);
      if (!old) {
        if (e.pointerType === 'mouse') {
          const id = hit(p);
          canvas.style.cursor = id ? 'pointer' : 'grab';
          if (id !== preview) inspect(id);
        }
        return;
      }
      if (press && distance(p, press.p) <= 5) return;
      press = null;
      fingers.set(e.pointerId, p);
      if (fingers.size === 2) {
        const other = [...fingers.entries()].find(([id]) => id !== e.pointerId)[1];
        const mid = { x: (other.x + p.x) / 2, y: (other.y + p.y) / 2 };
        x += (p.x - old.x) / 2; y += (p.y - old.y) / 2;
        zoom(distance(p, other) / Math.max(1, distance(old, other)), mid);
      } else if (fingers.size === 1) {
        x += p.x - old.x; y += p.y - old.y; bound(); request();
      }
    });
    on(canvas, 'pointerup', e => {
      if (!fingers.delete(e.pointerId)) return;
      const id = hit(point(e)), tap = press;
      press = null;
      if (id && tap?.id === id && model.reachable.has(id)) onChoose(id);
    });
    const cancel = () => { fingers.clear(); press = null; };
    on(canvas, 'pointercancel', cancel);
    on(canvas, 'lostpointercapture', e => { if (fingers.has(e.pointerId)) cancel(); });
    on(window, 'blur', cancel);
    on(canvas, 'pointerleave', () => { if (!fingers.size) inspect(null); });
    on(canvas, 'wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY / 360), point(e)); }, { passive: false });
    on(canvas, 'keydown', e => {
      if (e.key === '+' || e.key === '=') zoom(1.3);
      else if (e.key === '-') zoom(1 / 1.3);
      else if (e.key === '0') fit();
      else if (e.key.startsWith('Arrow')) {
        x += e.key === 'ArrowLeft' ? 35 : e.key === 'ArrowRight' ? -35 : 0;
        y += e.key === 'ArrowUp' ? 35 : e.key === 'ArrowDown' ? -35 : 0;
        bound(); request();
      } else return;
      e.preventDefault();
    });
    const observer = new ResizeObserver(request);
    observer.observe(canvas);
    on(window, 'resize', request);
    return {
      update(next) { model = next; request(); }, inspect, fit, zoom,
      locate(id) {
        const n = nodes[id];
        x = w / 2 - n.x * scale; y = h / 2 - n.y * scale; bound();
        inspect(id);
      },
      destroy() { events.abort(); observer.disconnect(); cancelAnimationFrame(frame); },
    };
  }
  globalThis.TrekkingCanvas = { mount, PAWNS };
})();
