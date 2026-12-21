// Fixed, high-DPI atlas with original artwork. Native route controls mirror its choices.
(() => {
  const M = TrekkingMap, { width: W, height: H, nodes, edges, regions, islands, wraps } = M;
  const { SOUVENIRS } = TrekkingRules;
  const PAWNS = ['#c04d44', '#4c80b9', '#427b5b', '#9062a4', '#99641d'];
  const pts = outline => new Path2D('M' + outline.replaceAll(' ', ' L') + ' Z');
  const edgeKey = (a, b) => [a, b].sort().join('-');
  const wrapKeys = new Set(wraps.map(ab => edgeKey(...ab)));
  const bows = { 'moh-nia': -60, 'chr-tim': 48, 'kru-ulu': -46, 'kre-wal': 60, 'cap-mys': -44, 'hal-ree': 43, 'bor-wat': 40 };

  function mount(canvas, onInspect, onChoose) {
    const c = canvas.getContext('2d');
    const land = [...regions.map(r => [pts(r.outline), r.land]), ...islands.map(([shape, i]) => [pts(shape), regions[i].land])];
    const events = new AbortController();
    let model, preview, frame = 0, s = 1, x = 0, y = 0;
    const on = (target, name, fn) => target.addEventListener(name, fn, { signal: events.signal });
    function request() { if (!frame) frame = requestAnimationFrame(paint); }
    function disk(x, y, r, fill, outline, w = 1) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
      if (outline) { c.lineWidth = w; c.strokeStyle = outline; c.stroke(); }
    }
    function ink(color, w, dash = []) { c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash); c.stroke(); c.setLineDash([]); }
    function edge(a, b, color, w, dash) {
      const n = nodes[a], m = nodes[b], key = edgeKey(a, b);
      c.beginPath(); c.moveTo(n.x, n.y);
      if (wrapKeys.has(key)) {
        c.lineTo(n.x < W / 2 ? 13 : W - 13, n.y + (n.x < W / 2 ? 18 : -18));
        c.moveTo(m.x, m.y); c.lineTo(m.x < W / 2 ? 13 : W - 13, m.y + (m.x < W / 2 ? 18 : -18));
      } else if (bows[key]) c.quadraticCurveTo((n.x + m.x) / 2, (n.y + m.y) / 2 + bows[key], m.x, m.y);
      else c.lineTo(m.x, m.y);
      ink(color, w, dash);
    }
    function text(str, x, y, font, color, align = 'center') {
      c.font = font; c.textBaseline = 'middle'; c.textAlign = align; c.fillStyle = color; c.fillText(str, x, y);
    }
    function compass(cx, cy) {
      disk(cx, cy, 59, '#e5efdd3b', '#3159699d', 1.3);
      disk(cx, cy, 50, '#e5efdd30', '#31596960');
      for (let i = 0; i < 8; i++) {
        const size = i % 2 ? 38 : 59;
        c.save(); c.translate(cx, cy); c.rotate(i * Math.PI / 4);
        for (const side of [-1, 1]) {
          c.beginPath(); c.moveTo(0, -size); c.lineTo(9 * side, -7); c.lineTo(0, 0); c.closePath();
          c.fillStyle = side < 0 ? '#e4dab7' : i === 0 ? '#a24e38' : '#3a6060'; c.fill();
        }
        c.restore();
      }
      disk(cx, cy, 5, '#f1e1b7', '#355764');
      text('N', cx, cy - 73, 'bold 16px Georgia', '#274b57');
    }
    function paintAtlas() {
      const water = c.createLinearGradient(0, 0, W * .75, H);
      water.addColorStop(0, '#c3d7c6'); water.addColorStop(.48, '#9fbdba'); water.addColorStop(1, '#739eaa');
      c.fillStyle = water; c.fillRect(0, 0, W, H);
      // Graticule and fine offset shoreline strokes add depth without obscuring routes.
      for (let i = 32; i < W; i += 64) {
        c.beginPath(); c.moveTo(W / 2 + (i - W / 2) * .82, 12); c.quadraticCurveTo(i, H / 2, W / 2 + (i - W / 2) * .91, H - 12);
        ink('#305f682e', 1);
      }
      for (let i = 38; i < H; i += 60) {
        c.beginPath(); c.moveTo(12, i); c.quadraticCurveTo(W / 2, i + (i - H / 2) * .09, W - 12, i); ink('#305f682e', 1);
      }
      c.save(); c.beginPath(); c.roundRect(10, 10, W - 20, H - 20, 16); c.clip();
      for (const [shape, fill] of land) {
        c.lineWidth = 13; c.strokeStyle = '#e2e6cf53'; c.stroke(shape);
        c.lineWidth = 6; c.strokeStyle = '#f3edcc84'; c.stroke(shape);
        c.fillStyle = fill; c.fill(shape);
        c.lineWidth = 1.45; c.strokeStyle = '#6f6d54b8'; c.stroke(shape);
      }
      // Sparse engraved hatching and wave marks, drawn rather than embedded as an image.
      for (let i = 0; i < 1000; i++) {
        const tx = (i * 227.9) % (W - 36) + 18, ty = (i * 127.17) % (H - 36) + 18;
        c.fillStyle = i % 2 ? '#25404c16' : '#fff4ce2b'; c.fillRect(tx, ty, 2 + i % 4, 1);
      }
      compass(109, 683);
      text('A T L A N T I C', 471, 364, 'italic 18px Georgia', '#28505d');
      text('I N D I A N  O C E A N', 977, 602, 'italic 18px Georgia', '#28505d');
      text('P A C I F I C', 117, 463, 'italic 18px Georgia', '#28505d');
      text('W O R L D   A T L A S', 700, 820, 'bold 25px Georgia', '#244a57');
      text('EXPEDITION   •   FIRST EDITION', 700, 844, 'bold 10px system-ui', '#315462');
      c.restore();
      c.beginPath(); c.roundRect(10, 10, W - 20, H - 20, 16); ink('#244b5780', 1.6);
      c.beginPath(); c.roundRect(15, 15, W - 30, H - 30, 13); ink('#e7e9d4a6', 1.1);
    }
    function labels(state, reachable, radius, active) {
      // Work in atlas units, but impose a CSS-pixel readability floor. At narrow widths
      // chart labels yield to the reachable stops and the inspector's full names.
      const font = Math.max(14, 10 / s), pad = Math.max(4, 2 / s);
      c.font = `bold ${font}px system-ui`;
      const blocked = Object.values(nodes).map(n => ({ x: n.x - radius - 2, y: n.y - radius - 2, w: (radius + 2) * 2, h: (radius + 2) * 2 }));
      const rank = n => n.id === preview ? 6 : n.id === active ? 5 : reachable.has(n.id) ? 4 : n.airport ? 3 : 1;
      const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      for (const n of Object.values(nodes).sort((a, b) => rank(b) - rank(a))) {
        if (s < .3 && rank(n) === 1) continue;
        const str = n.label, w = c.measureText(str).width + pad * 2, h = font + pad;
        const gap = radius + pad * 1.5;
        const candidates = [[-w / 2, gap], [-w / 2, -gap - h], [gap, -h / 2], [-w - gap, -h / 2], [gap / 2, gap], [-w - gap / 2, -gap - h]];
        const box = candidates.map(([dx, dy]) => ({ x: n.x + dx, y: n.y + dy, w, h }))
          .find(r => r.x > 15 && r.x + r.w < W - 15 && r.y > 15 && r.y + r.h < H - 15 && !blocked.some(b => overlap(b, r)));
        if (!box) continue;
        blocked.push(box);
        c.globalAlpha = reachable.size && rank(n) <= 3 ? .55 : 1;
        c.fillStyle = n.id === preview ? '#fcffe1' : '#f7edcde8';
        c.beginPath(); c.roundRect(box.x, box.y, w, h, pad * .5); c.fill();
        text(str, box.x + w / 2, box.y + h / 2 + .5, `bold ${font}px system-ui`, '#2b332d');
        c.globalAlpha = 1;
      }
    }
    function paint() {
      frame = 0;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || !model) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      s = Math.min(w / W, h / H); x = (w - W * s) / 2; y = (h - H * s) / 2;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#799c9f'; c.fillRect(0, 0, w, h);
      c.translate(x, y); c.scale(s, s);
      c.lineJoin = c.lineCap = 'round';
      paintAtlas();
      const { state, reachable } = model;
      for (const [i, r] of regions.entries()) {
        text(r.name.toUpperCase(), r.x, r.y, 'bold 18px Georgia', '#3c392f');
        if (state.regionOwners[i] !== null) text('◆ REGION STAMP CLAIMED', r.x, r.y + 18, 'bold 10px system-ui', '#3d3530');
      }
      for (const [a, b] of edges) {
        edge(a, b, '#4b514bcc', 5);
        edge(a, b, '#e9deba', 2.7, wrapKeys.has(edgeKey(a, b)) ? [8, 6] : []);
      }
      for (const [a, b] of wraps) {
        text(`↤ ${nodes[b].label}`, 25, nodes[a].y - 14, 'bold 13px Georgia', '#254a57', 'left');
        text(`${nodes[a].label} ↦`, W - 23, nodes[b].y - 22, 'bold 13px Georgia', '#254a57', 'right');
      }
      const trails = new Set();
      for (const path of reachable.values()) {
        if (!path) continue;
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], b = path[i], key = edgeKey(a, b);
          if (trails.has(key)) continue;
          trails.add(key); edge(a, b, '#285f54', 6); edge(a, b, '#bdf2aa', 3, [9, 6]);
        }
      }
      const chosen = reachable.get(preview);
      const path = chosen || (!reachable.size && state.lastMove);
      if (path) for (let i = 1; i < path.length; i++) {
        edge(path[i - 1], path[i], '#174a51', 10);
        edge(path[i - 1], path[i], chosen ? '#fff6a4' : '#b9e0da', 5);
      }
      const radius = Math.max(9, 4 / s), active = state.players[state.turn]?.at;
      for (const n of Object.values(nodes)) {
        const legal = reachable.has(n.id), focus = preview === n.id;
        c.globalAlpha = reachable.size && !legal && n.id !== active && !focus ? .5 : 1;
        if (legal) {
          disk(n.x, n.y, radius + 9, '#c6fa8baa');
          disk(n.x, n.y, radius + 5, '#fcffb8', '#226657', 3);
        }
        if (focus) disk(n.x, n.y, radius + 7, '#fff7bd', '#29454e', 2);
        disk(n.x, n.y, radius, n.airport ? '#244f6b' : '#fbefd0', '#3b493f', 2);
        if (n.airport) text('✈', n.x, n.y + .5, `bold ${radius * 1.45}px system-ui`, '#fff9e3');
        else if (Object.hasOwn(state.souvenirs, n.id)) {
          const v = SOUVENIRS[state.souvenirs[n.id]], b = radius * 1.22;
          c.fillStyle = '#322b27a6'; c.fillRect(n.x - b / 2 + 1, n.y - b / 2 + 2, b, b);
          c.fillStyle = v.hex; c.fillRect(n.x - b / 2, n.y - b / 2, b, b);
          c.fillStyle = '#ffffff73'; c.fillRect(n.x - b / 2, n.y - b / 2, b, b * .24);
        } else disk(n.x, n.y, radius * .24, '#856c53');
        c.globalAlpha = 1;
      }
      labels(state, reachable, radius, active);
      state.players.forEach((p, i) => {
        if (!p.at) return;
        const { x, y } = nodes[p.at], r = radius * .87;
        disk(x + r, y - r, r, PAWNS[i], i === state.turn && !state.over ? '#fff6ad' : '#f7edcf', 2);
        text(i + 1, x + r, y - r, `bold ${r * 1.42}px system-ui`, '#fff');
      });
    }
    function inspect(id) { preview = id; onInspect(id); request(); }
    function hit(e) {
      const r = canvas.getBoundingClientRect(), localX = e.clientX - r.left, localY = e.clientY - r.top;
      const max = e.pointerType === 'touch' ? 23 : 17;
      let best = max, id = null;
      for (const n of Object.values(nodes)) {
        const d = Math.hypot(x + n.x * s - localX, y + n.y * s - localY);
        if (d < best) { best = d; id = n.id; }
      }
      return id;
    }
    on(canvas, 'pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const id = hit(e);
      canvas.style.cursor = model?.reachable.has(id) ? 'pointer' : 'default';
      if (preview !== id) inspect(id);
    });
    on(canvas, 'pointerleave', () => inspect(null));
    on(canvas, 'click', e => {
      const id = hit(e);
      if (id) { inspect(id); if (model?.reachable.has(id)) onChoose(id); }
    });
    const observer = new ResizeObserver(request);
    observer.observe(canvas);
    on(window, 'resize', request);
    return {
      update(next) { model = next; request(); }, inspect,
      destroy() { events.abort(); observer.disconnect(); cancelAnimationFrame(frame); },
    };
  }
  globalThis.TrekkingCanvas = { mount, PAWNS };
})();
