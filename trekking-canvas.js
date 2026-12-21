// Fixed, high-DPI atlas with original artwork. Native route controls mirror its choices.
(() => {
  const M = TrekkingMap, { width: W, height: H, nodes, edges, regions, islands, wraps } = M;
  const { SOUVENIRS } = TrekkingRules;
  const PAWNS = ['#c04d44', '#4c80b9', '#427b5b', '#9062a4', '#99641d'];
  // Round the surveyed coastline corners while retaining the inlets, capes and islands.
  function coastline(outline) {
    const points = outline.split(' ').map(pair => pair.split(',').map(Number));
    const path = new Path2D();
    const near = (a, b) => a.map((v, i) => v + (b[i] - v) * .32);
    for (const [i, point] of points.entries()) {
      const entry = near(point, points.at(i - 1)), exit = near(point, points[(i + 1) % points.length]);
      if (i) path.lineTo(...entry); else path.moveTo(...entry);
      path.quadraticCurveTo(...point, ...exit);
    }
    path.closePath(); return path;
  }
  const edgeKey = (a, b) => [a, b].sort().join('-');
  const wrapKeys = new Set(wraps.map(ab => edgeKey(...ab)));
  const bows = { 'moh-nia': -66, 'chr-tim': 65, 'kru-ulu': 61, 'kre-wal': 60, 'cap-mys': -44, 'hal-ree': 43, 'bor-wat': 37, 'ang-hav': -22, 'ang-gal': -26, 'fuj-ter': 29, 'mil-syd': -46, 'bor-ulu': 26, 'moh-pre': -35 };
  const sea = new Set(['moh-nia', 'chr-tim', 'kru-ulu', 'hal-ree', 'bor-wat', 'ang-hav', 'ang-gal', 'fuj-ter', 'mil-syd', 'bor-ulu', 'moh-pre', ...wrapKeys]);

  function mount(canvas, onInspect, onChoose) {
    const land = [...regions.map(r => [coastline(r.outline), r.land]), ...islands.map(([shape, i]) => [coastline(shape), regions[i].land])];
    const events = new AbortController();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const paper = document.createElement('canvas');
    let c = paper.getContext('2d');
    let model, preview, picked, frame = 0, s = 1, sx = 1, x = 0, y = 0, layout, lastDraw = 0;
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
        for (const p of [n, m]) {
          const left = p.x < W / 2, end = left ? 13 : W - 13;
          c.moveTo(p.x, p.y); c.quadraticCurveTo((p.x + end) / 2, p.y + (left ? 40 : -42), end, p.y + (left ? 18 : -18));
        }
      } else if (bows[key]) c.quadraticCurveTo((n.x + m.x) / 2, (n.y + m.y) / 2 + bows[key], m.x, m.y);
      else c.lineTo(m.x, m.y);
      ink(color, w, dash);
    }
    function text(str, x, y, font, color, align = 'center') {
      c.font = font; c.textBaseline = 'middle'; c.textAlign = align; c.fillStyle = color; c.fillText(str, x, y);
    }
    function compass(cx, cy) {
      disk(cx, cy, 61, '#f2e3bb2b', '#3e645c', 1.5);
      disk(cx, cy, 53, '#f2e3bb30', '#3e645c8c');
      for (let i = 0; i < 32; i++) {
        const a = i * Math.PI / 16;
        c.beginPath(); c.moveTo(cx + 56 * Math.cos(a), cy + 56 * Math.sin(a));
        c.lineTo(cx + 61 * Math.cos(a), cy + 61 * Math.sin(a)); ink('#43675b', 1);
      }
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
      for (const [letter, dx, dy] of [['N',0,-75], ['E',75,0], ['S',0,75], ['W',-75,0]]) text(letter, cx + dx, cy + dy, 'bold 16px Georgia', '#274b57');
    }
    function paintAtlas() {
      const water = c.createRadialGradient(W * .48, 0, 140, W * .49, H * .25, W * .79);
      water.addColorStop(0, '#cfdbbe'); water.addColorStop(.6, '#9abbb0'); water.addColorStop(1, '#669090');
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
      for (const [width, color] of [[33,'#5d897c36'], [23,'#deebc345'], [13,'#e2e6b073'], [5,'#f4e5b9b0']]) {
        c.lineWidth = width; c.strokeStyle = color;
        for (const [shape] of land) c.stroke(shape);
      }
      for (const [shape, fill] of land) {
        c.fillStyle = fill; c.fill(shape);
        c.save(); c.clip(shape);
        const wash = c.createLinearGradient(0, 22, W * .22, H * .62);
        wash.addColorStop(0, '#fff5c881'); wash.addColorStop(.65, '#fbebc024'); wash.addColorStop(1, '#85613430');
        c.fillStyle = wash; c.fillRect(0, 0, W, H);
        c.lineWidth = 7; c.strokeStyle = '#faf0cb7c'; c.stroke(shape); c.restore();
        c.lineWidth = 1.45; c.strokeStyle = '#685e42bd'; c.stroke(shape);
      }
      // Sparse engraved hatching and wave marks, drawn rather than embedded as an image.
      for (let i = 0; i < 1000; i++) {
        const tx = (i * 227.9) % (W - 36) + 18, ty = (i * 127.17) % (H - 36) + 18;
        c.fillStyle = i % 2 ? '#25404c16' : '#fff4ce2b'; c.fillRect(tx, ty, 2 + i % 4, 1);
      }
      for (let i = 0; i < 24; i++) {
        const wx = (i * 317) % 1260 + 90, wy = (i * 173) % 675 + 90;
        if (land.some(([shape]) => c.isPointInPath(shape, wx, wy))) continue;
        c.beginPath(); c.moveTo(wx - 9, wy); c.quadraticCurveTo(wx - 4, wy - 4, wx, wy);
        c.quadraticCurveTo(wx + 4, wy + 4, wx + 9, wy); ink('#38656050', 1.2);
      }
      compass(109, 682);
      for (const [title, lx, ly] of M.oceanNames) text([...title].join(' '), lx, ly, 'italic 16px Georgia', '#2d575d');
      for (const r of regions) text([...r.name.toUpperCase()].join(' '), r.x, r.y, 'bold 19px Georgia', '#504832a8');
      text('✦   T H E   W O R L D   ✦', 700, 810, 'bold 30px Georgia', '#214943');
      text('EXPEDITION CHART   /   FIRST EDITION', 700, 840, 'bold 12px system-ui', '#315462');
      c.restore();
      c.beginPath(); c.roundRect(10, 10, W - 20, H - 20, 16); ink('#244b5780', 1.6);
      c.beginPath(); c.roundRect(15, 15, W - 30, H - 30, 13); ink('#e7e9d4a6', 1.1);
    }
    paper.width = W; paper.height = H; paintAtlas();
    c = canvas.getContext('2d');
    function labels(state, reachable, radius, active, path) {
      // Work in atlas units, but impose a CSS-pixel readability floor. At narrow widths
      // chart labels yield to the reachable stops and the inspector's full names.
      const font = Math.max(14, 10 / s), pad = Math.max(4, 2 / s);
      const type = `650 ${font}px system-ui`;
      c.font = type;
      const blocked = Object.values(nodes).map(n => ({ x: n.x - radius - 2, y: n.y - radius - 2, w: (radius + 2) * 2, h: (radius + 2) * 2 }));
      for (const p of state.players) if (p.at) {
        const n = nodes[p.at]; blocked.push({ x: n.x + radius * .35, y: n.y - radius * 2.8, w: radius * 2.5, h: radius * 2.8 });
      }
      if (path) for (const id of path.slice(1)) {
        const n = nodes[id]; blocked.push({ x: n.x + radius * .3, y: n.y - radius * 2.25, w: radius * 2, h: radius * 2.1 });
      }
      const rank = n => n.id === preview ? 6 : n.id === active ? 5 : reachable.has(n.id) ? 4 : n.airport ? 3 : 1;
      const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      if (!layout) {
        layout = [];
        for (const n of Object.values(nodes).sort((a, b) => rank(b) - rank(a))) {
          if (s < .32 && rank(n) === 1) continue; // Full names remain available in the inspector and legal-stop picker.
          const str = n.label, w = (c.measureText(str).width + pad * 2) * s / sx, h = font + pad;
          const candidates = [];
          for (const extra of [0, 9, 20, 35, 53, 75, 100]) {
            const g = radius + pad * 1.5 + extra;
            candidates.push([-w / 2, g], [-w / 2, -g - h], [g, -h / 2], [-w - g, -h / 2]);
            for (const dx of [pad, -w - pad, -w * .25, -w * .75, g / 2, -w - g / 2]) candidates.push([dx, g], [dx, -g - h]);
            if (s < .32 && extra >= 20 && rank(n) <= 4) break;
          }
          const box = candidates.map(([dx, dy]) => ({ x: n.x + dx, y: n.y + dy, w, h }))
            .find(r => r.x > 16 && r.x + r.w < W - 16 && r.y > 16 && r.y + r.h < H - 16 && !blocked.some(b => overlap(b, r)));
          if (!box) continue;
          blocked.push({ x: box.x - 2, y: box.y - 2, w: box.w + 4, h: box.h + 4 });
          layout.push({ n, box, str });
        }
      }
      for (const { n, box: {x, y, w, h} } of layout) {
        const bx = Math.max(x, Math.min(n.x, x + w)), by = Math.max(y, Math.min(n.y, y + h));
        if (Math.hypot(bx - n.x, by - n.y) > radius + 6) {
          c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(bx, by); ink('#fff0d389', 3); ink('#444a3cb0', 1.35);
        }
      }
      for (const { n, box: {x, y, w, h}, str } of layout) {
        const legal = reachable.has(n.id), focused = n.id === preview;
        c.globalAlpha = reachable.size && rank(n) <= 3 ? .68 : 1;
        c.fillStyle = focused ? '#fff4bd' : legal ? '#e8f6ca' : '#fcf0d7ec';
        c.beginPath(); c.roundRect(x, y, w, h, Math.min(4, pad)); c.fill();
        c.save(); c.translate(x + w / 2, y + h / 2); c.scale(s / sx, 1);
        text(str, 0, 0, type, '#233b34'); c.restore();
        c.globalAlpha = 1;
      }
    }
    function paint(time) {
      frame = 0;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || !model) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      const scale = Math.min(w / W, h / H);
      // Wider displays use a slightly broader atlas projection, never a zoom or pan.
      const across = Math.min(w / W, scale * 1.24);
      if (scale !== s || across !== sx) layout = null;
      s = scale; sx = across; x = (w - W * sx) / 2; y = (h - H * s) / 2;
      const { state, reachable, pulse, origin } = model;
      const animate = pulse && reachable.size && !motion.matches;
      if (animate && layout && time - lastDraw < 32) { request(); return; }
      lastDraw = time;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mat = c.createLinearGradient(0, 0, w, h);
      mat.addColorStop(0, '#294b43'); mat.addColorStop(1, '#173632');
      c.fillStyle = mat; c.fillRect(0, 0, w, h);
      if (x > 38) {
        // Bind the inset chart with a quiet engraved folio pattern instead of empty sidebars.
        c.save(); c.strokeStyle = '#a9b28c35'; c.lineWidth = 1;
        for (const cx of [x / 2, w - x / 2]) {
          for (let iy = 15; iy < h; iy += 28) {
            c.beginPath(); c.moveTo(cx - 17, iy); c.quadraticCurveTo(cx - 8, iy - 7, cx, iy);
            c.quadraticCurveTo(cx + 8, iy + 7, cx + 17, iy); c.stroke();
          }
          c.strokeRect(cx - x * .34, 7, x * .68, h - 14);
        }
        c.restore();
      }
      c.translate(x, y); c.scale(sx, s);
      c.lineJoin = c.lineCap = 'round';
      c.drawImage(paper, 0, 0);
      for (const [i, r] of regions.entries()) {
        if (state.regionOwners[i] !== null) text('✦ STAMP CLAIMED', r.x, r.y + 21, 'bold 11px system-ui', '#66513d');
      }
      for (const [a, b] of edges) {
        const crossing = sea.has(edgeKey(a, b));
        edge(a, b, '#fff0c8ad', crossing ? 5 : 4.5);
        edge(a, b, crossing ? '#2e6265' : '#6e6450', crossing ? 2.2 : 2, crossing ? [7, 6] : []);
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
      if (origin && reachable.has(preview) && !chosen) {
        const a = nodes[origin], b = nodes[preview], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - Math.min(135, Math.abs(a.x - b.x) * .28 + 40);
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y);
        ink('#f9edb9', 8); ink('#176458', 4, [11, 9]);
        text('✈', mx, my / 2 + (a.y + b.y) / 4, 'bold 25px system-ui', '#174c47');
      }
      if (path) for (let i = 1; i < path.length; i++) {
        edge(path[i - 1], path[i], '#174a51', 10);
        edge(path[i - 1], path[i], chosen ? '#fff6a4' : '#b9e0da', 5);
      }
      const radius = Math.max(9, 4 / s), active = state.players[state.turn]?.at;
      for (const n of Object.values(nodes)) {
        const legal = reachable.has(n.id), focus = preview === n.id;
        c.globalAlpha = reachable.size && !legal && n.id !== active && !focus ? .5 : 1;
        if (legal) {
          const wave = animate ? (Math.sin(time / 245) + 1) / 2 : .45;
          const glow = c.createRadialGradient(n.x, n.y, radius, n.x, n.y, radius + 13 + wave * 6);
          glow.addColorStop(0, '#edffb3'); glow.addColorStop(.62, '#8cf093a2'); glow.addColorStop(1, '#8cf09300');
          disk(n.x, n.y, radius + 13 + wave * 6, glow);
          disk(n.x, n.y, radius + 5, '#f2ffc7', '#217a51', 3);
        }
        if (focus) disk(n.x, n.y, radius + 7, '#fff7bd', '#29454e', 2);
        disk(n.x + 1, n.y + 3, radius + 1, '#20373154');
        disk(n.x, n.y, radius, n.airport ? '#244f60' : '#ffefc8', n.airport ? '#fff2cd' : '#574f3e', 2);
        if (n.airport) text('✈', n.x, n.y + .5, `bold ${radius * 1.45}px system-ui`, '#fff9e3');
        else if (Object.hasOwn(state.souvenirs, n.id)) {
          const {hex} = SOUVENIRS[state.souvenirs[n.id]], r = radius * .64;
          c.save(); c.translate(n.x, n.y + 1);
          c.fillStyle = '#34291758'; c.fillRect(-r + 2, -r + 3, r * 2, r * 2);
          c.fillStyle = hex; c.fillRect(-r, -r, r * 2, r * 2);
          c.fillStyle = '#462a285e'; c.fillRect(r * .42, -r, r * .58, r * 2);
          c.fillStyle = '#fff3bc9c'; c.fillRect(-r, -r, r * 2, r * .54);
          c.strokeStyle = '#503e2e87'; c.lineWidth = 1; c.strokeRect(-r, -r, r * 2, r * 2); c.restore();
        } else disk(n.x, n.y, radius * .24, '#856c53');
        c.globalAlpha = 1;
      }
      labels(state, reachable, radius, active, chosen);
      if (chosen) chosen.slice(1).forEach((id, index) => {
        const n = nodes[id], r = radius * .82;
        // If a trail revisits a stop, show the final visit's step number there.
        if (chosen.lastIndexOf(id) !== index + 1) return;
        disk(n.x + r * 1.6, n.y - r * 1.6, r, '#215346', '#fff6ba', 2);
        text(index + 1, n.x + r * 1.6, n.y - r * 1.6, `bold ${r * 1.2}px system-ui`, '#fffada');
      });
      state.players.forEach((p, i) => {
        if (!p.at) return;
        const { x, y } = nodes[p.at], r = radius * .97;
        c.save(); c.translate(x + r * 1.45, y - r * .38);
        c.beginPath(); c.ellipse(2, 2, r * 1.13, r * .43, 0, 0, Math.PI * 2); c.fillStyle = '#182a287a'; c.fill();
        const trim = i === state.turn && !state.over ? '#fff2a6' : '#fdf0d4';
        const lacquer = c.createLinearGradient(-r, -r, r, 0);
        lacquer.addColorStop(0, '#fff4d5'); lacquer.addColorStop(.31, PAWNS[i]); lacquer.addColorStop(1, '#262e35');
        c.beginPath(); c.moveTo(-r, -r * .07); c.quadraticCurveTo(-r, -r * .78, -r * .37, -r * 1.25);
        c.lineTo(r * .37, -r * 1.25); c.quadraticCurveTo(r, -r * .78, r, -r * .07);
        c.quadraticCurveTo(0, r * .54, -r, -r * .07); c.closePath(); c.fillStyle = lacquer; c.fill(); ink(trim, 1.5);
        disk(0, -r * 1.55, r * .63, lacquer, trim, 1.5);
        text(i + 1, 0, -r * .54, `bold ${r * 1.04}px system-ui`, '#fff'); c.restore();
      });
      if (animate) request();
    }
    function inspect(id) { preview = id; layout = null; onInspect(id); request(); }
    function hit(e) {
      const r = canvas.getBoundingClientRect(), localX = e.clientX - r.left, localY = e.clientY - r.top;
      const px = (localX - x) / sx, py = (localY - y) / s;
      const label = layout?.find(({ box: b }) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
      if (label) return label.n.id;
      const max = e.pointerType === 'touch' ? 23 : 17;
      let best = max, id = null;
      for (const n of Object.values(nodes)) {
        const d = Math.hypot(x + n.x * sx - localX, y + n.y * s - localY);
        if (d < best) { best = d; id = n.id; }
      }
      return id;
    }
    on(canvas, 'pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const id = hit(e);
      canvas.style.cursor = model?.reachable.has(id) ? 'pointer' : 'default';
      if (preview !== (id || picked)) inspect(id || picked);
    });
    on(canvas, 'pointerleave', () => inspect(picked));
    on(canvas, 'click', e => {
      const id = hit(e);
      if (id) { inspect(id); if (model) onChoose(id); }
    });
    const observer = new ResizeObserver(request);
    observer.observe(canvas);
    on(window, 'resize', request);
    on(motion, 'change', request);
    return {
      update(next) { model = next; layout = null; request(); },
      inspect(id) { picked = id; inspect(id); },
      destroy() { events.abort(); observer.disconnect(); cancelAnimationFrame(frame); },
    };
  }
  globalThis.TrekkingCanvas = { mount, PAWNS };
})();
