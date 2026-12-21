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

  // Flattened poles and curved meridians echo the printed Robinson chart.
  const oval = new Path2D('M302 7H1138C1266 7 1433 158 1433 418S1266 829 1138 829H302C174 829 7 678 7 418S174 7 302 7Z');
  const tabs = [
    ['can', '← Mount Fuji', 31, 317], ['sal', '← Sydney Opera House', 48, 588],
    ['fuj', 'Grand Canyon →', 1406, 317], ['syd', 'Salar de Uyuni →', 1377, 656],
  ];
  const tilePositions = [[268,143],[417,574],[672,94],[650,481],[935,148],[1149,694]];
  const regionNames = [[241,104],[392,475],[612,76],[620,448],[915,108],[1155,801]];
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // Small screen-printed motifs. All are original paths, with no runtime art dependencies.
  const motifs = {
    whale: 'M0 21Q23 2 58 14Q68 16 79 10L90 0L91 12L106 6Q103 20 86 24Q73 43 36 41Q13 40 0 21Z M45 32L63 44L62 31Z',
    ship: 'M0 44H85L71 57H15Z M17 40H68V33H54V25H45V33H17Z M29 28V0H33V28Z M35 3L54 19H35Z',
    penguin: 'M12 50Q0 45 9 24Q12 21 17 18Q14 4 25 2Q37 0 39 11L50 16L40 19Q34 23 39 30Q47 48 36 52L42 57L32 57L28 53H18L17 57H7Z',
    elk: 'M0 21Q18 13 40 21L50 6L59 8L61 18L54 24L50 20L46 40H40L41 27L21 29L14 40H9L12 28Z M51 9L44 2L45 0L53 5L57 0L60 1L56 10Z',
    palm: 'M36 55Q40 27 34 15Q24 18 10 35Q7 18 25 12Q9 8 0 15Q9 0 27 6Q36 0 47 5Q56 7 64 19Q54 14 44 14Q55 23 55 38Q43 20 38 18Q46 29 46 55Z',
    castle: 'M0 49V11H8V5H14V11H21V26H35V13H39L47 0L55 13H59V25H72V11H79V5H85V11H93V49H53V38Q47 31 41 38V49Z',
    elephant: 'M0 37L4 16Q9 4 33 6Q47 4 55 14Q72 7 79 18L79 39Q83 45 90 36Q91 46 80 49Q71 50 70 39L66 29L59 32L59 51H51L48 34H25L22 50H14L14 30L8 32L4 39Z',
    pagoda: 'M0 50H86L63 40L57 30H73L55 21L51 14H64L48 8L43 0L38 8L22 14H35L30 21L13 30H29L23 40Z',
    roo: 'M0 38Q31 38 39 26Q37 18 46 14L57 6L57 0L62 6L66 2L66 11L76 17L71 22L60 18L54 31L64 39L61 43L49 39L43 47L55 49L55 53H30L35 42Q20 44 0 38Z',
  };
  const silhouette = Object.fromEntries(Object.entries(motifs).map(([key, d]) => [key, new Path2D(d)]));

  function mount(canvas, onInspect, onChoose) {
    const land = [...regions.map(r => [coastline(r.outline), r.land]), ...islands.map(([shape, i]) => [coastline(shape), regions[i].land])];
    const events = new AbortController();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const paper = document.createElement('canvas');
    const atlasContext = paper.getContext('2d');
    let c = atlasContext;
    let model, beacon, positions, visible = true, pingAt = -Infinity, pingTimer, preview, picked;
    let frame = 0, s = 1, x = 0, y = 0, layout, lastDraw = 0;
    const pingDuration = 1250;
    const ports = tabs.map(([id, label, x, y]) => ({ id, label, x, y, w: 0 }));
    const radius = 10;
    const on = (target, name, fn) => target.addEventListener(name, fn, { signal: events.signal });
    function request() { if (!frame) frame = requestAnimationFrame(paint); }
    function disk(x, y, r, fill, outline, w = 1) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
      if (outline) { c.lineWidth = w; c.strokeStyle = outline; c.stroke(); }
    }
    function ink(color, w, dash = []) { c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash); c.stroke(); c.setLineDash([]); }
    function routePath(a, b) {
      const n = nodes[a], m = nodes[b], key = edgeKey(a, b), path = new Path2D();
      path.moveTo(n.x, n.y);
      if (wrapKeys.has(key)) {
        for (const p of [n, m]) {
          const port = ports.find(t => t.id === p.id), exit = port.x < W / 2 ? port.x + port.w : port.x - port.w;
          path.moveTo(p.x, p.y); path.quadraticCurveTo((p.x + exit) / 2, p.y, exit, port.y);
        }
      } else if (bows[key]) path.quadraticCurveTo((n.x + m.x) / 2, (n.y + m.y) / 2 + bows[key], m.x, m.y);
      else path.lineTo(m.x, m.y);
      return path;
    }
    function edge(a, b, color, w, dash = []) {
      c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash);
      c.stroke(routes.get(edgeKey(a, b))); c.setLineDash([]);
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
      c.save(); c.clip(oval);
      const water = c.createRadialGradient(W * .48, H * .38, 125, W * .49, H * .42, W * .61);
      water.addColorStop(0, '#64b7cc'); water.addColorStop(.54, '#4aa3be'); water.addColorStop(1, '#2d7d99');
      c.fillStyle = water; c.fillRect(0, 0, W, H);
      // Graticule and fine offset shoreline strokes add depth without obscuring routes.
      for (let i = 32; i < W; i += 64) {
        c.beginPath(); c.moveTo(W / 2 + (i - W / 2) * .82, 12); c.quadraticCurveTo(i, H / 2, W / 2 + (i - W / 2) * .91, H - 12);
        ink('#194a712d', 1);
      }
      for (let i = 38; i < H; i += 60) {
        c.beginPath(); c.moveTo(12, i); c.quadraticCurveTo(W / 2, i + (i - H / 2) * .09, W - 12, i); ink('#305f682e', 1);
      }
      for (const [width, color] of [[40,'#a0dfd728'], [25,'#a0dfd733'], [13,'#aadfd74d'], [4,'#ffeab18a']]) {
        c.lineWidth = width; c.strokeStyle = color;
        for (const [shape] of land) c.stroke(shape);
      }
      for (const [shape, fill] of land) {
        c.fillStyle = fill; c.fill(shape);
        c.save(); c.clip(shape);
        const wash = c.createLinearGradient(0, 22, W * .22, H * .62);
        wash.addColorStop(0, '#fff5c841'); wash.addColorStop(.65, '#fbebc010'); wash.addColorStop(1, '#461f481d');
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
      for (const [key, x, y, k] of [['elk',121,148,1.2], ['palm',387,521,.8], ['castle',661,155,.68], ['elephant',608,545,1], ['pagoda',875,226,1], ['roo',1212,647,.92], ['ship',454,353,.66], ['ship',1280,443,.9], ['whale',83,522,1.05], ['whale',871,638,.8], ['penguin',776,767,.72], ['penguin',813,779,.48]]) {
        c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#133e5747'; c.fill(silhouette[key]); c.restore();
      }
      compass(199, 655);
      for (const [title, lx, ly] of M.oceanNames) text([...title].join(' '), lx, ly, 'italic 16px Georgia', '#143c53');
      for (const [i, r] of regions.entries()) {
        const [x, y] = regionNames[i];
        text(r.name.toUpperCase(), x, y, 'bold 23px Georgia', i === 4 ? '#5c4314' : '#fff2cb');
      }
      text('✦  T H E   W O R L D  ✦', 719, 813, 'bold 20px Georgia', '#edf5da');
      c.lineWidth = 8; c.strokeStyle = '#ecda9bd9'; c.stroke(oval);
      c.restore();
      c.lineWidth = 2; c.strokeStyle = '#173c48'; c.stroke(oval);
      c.font = 'bold 14px system-ui';
      for (const port of ports) port.w = Math.ceil(c.measureText(port.label).width) + 16;
    }
    paper.width = W; paper.height = H; paintAtlas();
    const routes = new Map(edges.map(([a, b]) => [edgeKey(a, b), routePath(a, b)]));
    const routeNetwork = new Path2D();
    for (const path of routes.values()) routeNetwork.addPath(path);
    atlasContext.lineWidth = 12; // Includes a small margin around printed routes for tag placement.
    c = canvas.getContext('2d');
    function innerBoard({ x, y, w, h }) {
      return [[x - 4, y - 4], [x + w + 4, y - 4], [x - 4, y + h + 4], [x + w + 4, y + h + 4]]
        .every(([px, py]) => atlasContext.isPointInPath(oval, px, py));
    }
    function banner(str, x, y, w, h, fill, type = '650 15px system-ui') {
      c.fillStyle = '#15364070'; c.beginPath(); c.roundRect(x, y + 2, w, h, 3); c.fill();
      c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 3); c.fill();
      text(str, x + w / 2, y + h / 2, type, '#1d3039');
    }
    function portBox(port) {
      return { x: port.x - (port.x > W / 2 ? port.w : 0), y: port.y - 11, w: port.w, h: 22 };
    }
    function avoidsRoutes(box) {
      const cols = Math.ceil(box.w / 6), rows = Math.ceil(box.h / 6);
      for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
        if (atlasContext.isPointInStroke(routeNetwork, box.x + box.w * col / cols, box.y + box.h * row / rows)) return false;
      }
      return true;
    }
    function beaconLayout(markers, reserved, occupied) {
      if (!beacon) return null;
      const { node: n, label } = beacon, r = Math.max(13, 4.5 / s);
      const pawnBox = (x, y) => ({ x:x - r - 3, y:y - r * 2.2 - 3, w:2 * r + 6, h:r * 2.65 + 6 });
      // Pieces stay upright, but can sit to the left or below the stop at an edge or an inset.
      const pawn = [[1.35,-.35],[-1.35,-.35],[1.35,1.5],[-1.35,1.5],[0,2.8]].map(([dx, dy]) => ({ x:n.x + r * dx, y:n.y + r * dy, r }))
        .find(p => {
          const box = pawnBox(p.x, p.y);
          return innerBoard(box) && !reserved.some(b => overlap(box, b)) && !Object.values(nodes).some(other =>
            other !== n && overlap(box, {x:other.x - 11, y:other.y - 11, w:22, h:22}));
        }) ?? { x:n.x, y:n.y + r * .45, r };
      const pawnBounds = pawnBox(pawn.x, pawn.y);
      const blocked = [...markers, ...reserved, ...occupied, pawnBounds];
      // Fit the tag at a readable screen size on phones without covering neighbors or the cutout.
      const caption = s < .38 && label !== 'YOU' ? `P${beacon.seat + 1}` : label;
      const size = Math.max(16, 10 / s), type = `850 ${size}px system-ui`;
      c.font = type;
      const w = Math.ceil(c.measureText(caption).width + size * .82), h = size * 1.38;
      const hx = pawn.x, hy = pawn.y - r * 1.6;
      const angles = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8];
      const candidates = [4, 11, 20, 32, 46, 65, 86, 114, 150].flatMap(extra => angles.map(a => {
        const theta = a * Math.PI / 8 - Math.PI / 2, dx = Math.cos(theta), dy = Math.sin(theta);
        const gap = r * .78 + extra + Math.min(w / (2 * Math.abs(dx)), h / (2 * Math.abs(dy)));
        return {x:hx + dx * gap - w / 2, y:hy + dy * gap - h / 2, w, h};
      })).filter(box => innerBoard(box) && !blocked.some(b => overlap(box, b)));
      const box = candidates.find(avoidsRoutes) ?? candidates[0];
      return { pawn, pawnBounds, tag: box && { box, type, caption, hx, hy } };
    }
    function labelLayout() {
      // Keep space for pawns, setup badges, step numbers, tabs and live HTML overprints.
      const stops = Object.values(nodes);
      const markers = stops.flatMap(n => [
        {x:n.x - 13, y:n.y - 13, w:26, h:26},
        {x:n.x - 24, y:n.y - 22, w:18, h:18},
        ...(n.cubesAt > 2 ? [{x:n.x + 4, y:n.y + 8, w:22, h:16}] : []),
      ]);
      const reserved = [...ports.map(portBox), ...tilePositions.map(([x, y]) => ({x:x - 44, y:y - 12, w:88, h:49}))];
      c.font = 'bold 23px Georgia';
      for (const [i, [x, y]] of regionNames.entries()) {
        const w = c.measureText(regions[i].name.toUpperCase()).width;
        reserved.push({ x: x - w / 2, y: y - 11, w, h: 22 });
      }
      const occupied = model.state.players.flatMap((p, i) => {
        const n = nodes[p.at];
        return n && i !== beacon?.seat ? [{x:n.x + 4, y:n.y - 27, w:23, h:29}] : [];
      });
      const active = beaconLayout(markers, reserved, occupied);
      const fixed = [...markers, ...reserved, ...occupied];
      if (active) fixed.push(active.pawnBounds);
      if (active?.tag) {
        const { x, y, w, h } = active.tag.box;
        fixed.push({x:x - 3, y:y - 3, w:w + 6, h:h + 6});
      }
      // Let desktop labels grow on a shorter chart. If a hub is too crowded, give its
      // missing labels first choice of positions before reducing the lettering a little.
      const preferred = s >= .39 ? Math.max(15, Math.min(20, 9.5 / s)) : 15;
      const rank = n => n.id === 'mil' ? 100 : n.name.length;
      const ordered = stops.sort((a, b) => rank(b) - rank(a));
      let best;
      for (const size of new Set([preferred, Math.max(15, preferred - 1), 15, 14])) {
        const first = placeLabels(ordered, fixed, size);
        if (first.entries.length === stops.length) return { ...first, active };
        const retry = placeLabels([...first.missing, ...first.entries.map(({ n }) => n)], fixed, size);
        if (retry.entries.length === stops.length) return { ...retry, active };
        for (const attempt of [first, retry]) if (!best || attempt.entries.length > best.entries.length) best = attempt;
      }
      return { ...best, active };
    }
    function placeLabels(ordered, fixed, size) {
      const entries = [], missing = [], blocked = [...fixed];
      const type = `650 ${size}px system-ui`;
      c.font = type;
      for (const n of ordered) {
        const str = n.airport ? n.label.replace(' ✈', '') : n.name;
        const w = Math.ceil(c.measureText(str).width) + 12, h = Math.ceil(size + 6);
        const candidates = n.id === 'mil' ? [[-w - 27, -h / 2]] : [];
        for (const extra of [0, 10, 22, 39, 59, 88, 123, 155, 185, 215]) {
          const g = radius + 6 + extra;
          candidates.push([-w / 2, g], [-w / 2, -g - h], [g, -h / 2], [-w - g, -h / 2]);
          for (const dx of [10, -w - 10, -w * .25, -w * .75, g / 2, -w - g / 2]) candidates.push([dx, g], [dx, -g - h]);
        }
        const box = candidates.map(([dx, dy]) => ({ x: n.x + dx, y: n.y + dy, w, h }))
          .find(r => innerBoard(r) && !blocked.some(b => overlap(b, r)));
        if (!box) { missing.push(n); continue; }
        blocked.push({ x: box.x - 3, y: box.y - 3, w: box.w + 6, h: box.h + 6 });
        entries.push({ n, box, str });
      }
      return { entries, missing, type };
    }
    function labels(reachable) {
      for (const { n, box: {x, y, w, h} } of layout.entries) {
        const bx = Math.max(x, Math.min(n.x, x + w)), by = Math.max(y, Math.min(n.y, y + h));
        const d = Math.hypot(bx - n.x, by - n.y);
        c.beginPath(); c.moveTo(n.x + (bx - n.x) * 11 / d, n.y + (by - n.y) * 11 / d);
        c.lineTo(bx, by); ink('#163748a0', 2.5); ink('#eff7e8c9', 1);
      }
      for (const { n, box: {x, y, w, h}, str } of layout.entries) {
        banner(str, x, y, w, h, preview === n.id ? '#fff3a6' : reachable.has(n.id) ? '#efffb8' : '#fffefa', layout.type);
      }
    }
    function regionTiles(state) {
      for (const [i, [tx, ty]] of tilePositions.entries()) {
        const owner = state.regionOwners[i], fill = owner == null ? '#f5dd9b' : '#a7cb9c';
        c.save(); c.translate(tx, ty); c.rotate(i % 2 ? .1 : -.1);
        c.beginPath(); c.moveTo(-26, 1); c.lineTo(-10, -4); c.lineTo(8, 1); c.lineTo(25, -4); c.lineTo(25, 19); c.lineTo(8, 24); c.lineTo(-10, 19); c.lineTo(-26, 24); c.closePath();
        c.fillStyle = fill; c.fill(); ink('#775435', 1.5);
        c.beginPath(); c.moveTo(-10, -4); c.lineTo(-10, 19); c.moveTo(8, 1); c.lineTo(8, 24); ink('#8c6949', 1.1);
        text('✦', 0, 10, 'bold 15px Georgia', '#825026');
        c.restore();
        text(owner == null ? 'REGION BONUS' : `PLAYER ${owner + 1} ✓`, tx, ty + 30, '800 10px system-ui', '#fff8dd');
      }
    }
    function radar(time) {
      const { x, y } = beacon.node, base = Math.max(radius + 7, 5.8 / s);
      const pinging = time - pingAt < pingDuration;
      const ring = (r, color, width) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); ink(color, width); };
      const glow = c.createRadialGradient(x, y, radius * .65, x, y, base * 2.2);
      glow.addColorStop(0, pinging ? '#fffad3ee' : '#fef2a8b0');
      glow.addColorStop(.55, '#ffcf6b58'); glow.addColorStop(1, '#ffcf6b00');
      disk(x, y, base * 2.2, glow);
      ring(base, '#52321f', 5); ring(base, '#fff3b5', 2.5);
      const phase = motion.matches ? .38 : (time % 1650) / 1650;
      ring(base * (1.13 + phase * .85), `rgba(255,222,122,${.75 * (1 - phase)})`, 3);
      if (pinging) {
        const t = motion.matches ? .36 : Math.max(0, (time - pingAt) / pingDuration);
        ring(base * (1.23 + t * 1.78), `rgba(255,252,219,${1 - t * .82})`, 4.5);
        ring(base * (1.05 + t * 1.18), `rgba(255,191,76,${.96 - t * .73})`, 3.5);
      }
    }
    function tagLeader() {
      const tag = layout.active?.tag;
      if (!tag) return;
      const { box: {x, y, w, h}, hx, hy } = tag;
      c.beginPath(); c.moveTo(Math.max(x + 3, Math.min(x + w - 3, hx)), Math.max(y + 3, Math.min(y + h - 3, hy)));
      c.lineTo(hx, hy); ink('#263037', Math.max(5, 2.2 / s)); ink('#ffe199', Math.max(2.2, 1.1 / s));
    }
    function beaconTag() {
      const tag = layout.active?.tag;
      if (!tag) return;
      const { box: {x, y, w, h}, type, caption } = tag;
      c.fillStyle = '#16242788'; c.beginPath(); c.roundRect(x, y + 3, w, h, h / 2); c.fill();
      c.fillStyle = '#18292e'; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); ink('#ffe29c', Math.max(2.2, .85 / s));
      text(caption, x + w / 2, y + h / 2, type, '#fff1ba');
    }
    function pawn(node, i, active) {
      const { x, y, r } = active || { x:node.x + radius * 1.4, y:node.y - radius * .37, r:radius * .97 };
      c.save(); c.translate(x, y);
      c.beginPath(); c.ellipse(2, active ? 4 : 2, r * (active ? 1.35 : 1.13), r * .45, 0, 0, Math.PI * 2);
      if (active) { c.shadowColor = '#10181d'; c.shadowBlur = 5; }
      c.fillStyle = active ? '#101a20a6' : '#182a287a'; c.fill(); c.shadowBlur = 0;
      const trim = active ? '#fff5c8' : '#dfd5bd';
      const lacquer = c.createLinearGradient(-r, -r, r, 0);
      lacquer.addColorStop(0, active ? '#fff6df' : '#dbd1bb'); lacquer.addColorStop(.31, PAWNS[i]); lacquer.addColorStop(1, '#262e35');
      c.beginPath(); c.moveTo(-r, -r * .07); c.quadraticCurveTo(-r, -r * .78, -r * .37, -r * 1.25);
      c.lineTo(r * .37, -r * 1.25); c.quadraticCurveTo(r, -r * .78, r, -r * .07);
      c.quadraticCurveTo(0, r * .54, -r, -r * .07); c.closePath(); c.fillStyle = lacquer; c.fill();
      if (active) ink('#573821', 5.5);
      ink(trim, active ? 2.9 : 1.4);
      if (active) disk(0, -r * 1.55, r * .73, '#604329');
      disk(0, -r * 1.55, r * .63, lacquer, trim, active ? 2.7 : 1.4);
      text(i + 1, 0, -r * .54, `bold ${r * 1.04}px system-ui`, '#fff'); c.restore();
    }
    function paint(time) {
      frame = 0;
      const { width: w, height: h } = canvas.getBoundingClientRect();
      if (!w || !h || !model) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      // Uniform scale in atlas units. The backing-store rounding is device-pixel only.
      const scale = Math.min(w / W, h / H);
      if (scale !== s) layout = null;
      s = scale; x = (w - W * s) / 2; y = (h - H * s) / 2;
      const { state, reachable, pulse, origin } = model;
      const movePulse = pulse && reachable.size && !motion.matches;
      const animate = visible && !motion.matches && (movePulse || beacon);
      if (animate && layout && time - lastDraw < 32) { request(); return; }
      lastDraw = time;
      c.setTransform(bw / w, 0, 0, bh / h, 0, 0);
      c.clearRect(0, 0, w, h);
      c.translate(x, y); c.scale(s, s);
      c.lineJoin = c.lineCap = 'round';
      c.drawImage(paper, 0, 0);
      c.save(); c.clip(oval);
      regionTiles(state);
      for (const [a, b] of edges) {
        edge(a, b, '#163c50', 6);
        edge(a, b, '#fff9e9', 3.2);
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
      layout ??= labelLayout();
      if (beacon) { radar(time); tagLeader(); }
      for (const port of ports) {
        const b = portBox(port);
        banner(port.label, b.x, b.y, b.w, b.h, '#fffefa');
      }
      labels(reachable);
      for (const n of Object.values(nodes)) {
        const legal = reachable.has(n.id), focus = preview === n.id;
        if (legal) {
          const wave = movePulse ? (Math.sin(time / 245) + 1) / 2 : .45;
          const glow = c.createRadialGradient(n.x, n.y, radius, n.x, n.y, radius + 13 + wave * 6);
          glow.addColorStop(0, '#edffb3'); glow.addColorStop(.62, '#8cf093a2'); glow.addColorStop(1, '#8cf09300');
          disk(n.x, n.y, radius + 13 + wave * 6, glow);
          disk(n.x, n.y, radius + 5, '#f2ffc7', '#217a51', 3);
        }
        if (focus) disk(n.x, n.y, radius + 7, '#fff7bd', '#29454e', 2);
        disk(n.x + 1, n.y + 3, radius + 1, '#20373154');
        if (n.airport) {
          c.beginPath(); c.roundRect(n.x - 10, n.y - 10, 20, 20, 3);
          c.fillStyle = '#087ab7'; c.fill(); ink('#fffef0', 2);
          text('✈', n.x, n.y + .5, 'bold 16px system-ui', '#fffef0');
          continue;
        }
        disk(n.x, n.y, radius, '#fff5d7', '#253846', 2);
        if (n.cubesAt > 2) {
          c.beginPath(); c.roundRect(n.x + 5, n.y + 9, 20, 13, 4);
          c.fillStyle = '#294458'; c.fill(); ink('#fff0ca', 1);
          text(n.cubesAt + '+', n.x + 15, n.y + 15.5, '800 10px system-ui', '#fff8e1');
        }
        if (Object.hasOwn(state.souvenirs, n.id)) {
          const {hex} = SOUVENIRS[state.souvenirs[n.id]], r = radius * .64;
          c.save(); c.translate(n.x, n.y + 1);
          c.fillStyle = '#34291758'; c.fillRect(-r + 2, -r + 3, r * 2, r * 2);
          c.fillStyle = hex; c.fillRect(-r, -r, r * 2, r * 2);
          c.fillStyle = '#462a285e'; c.fillRect(r * .42, -r, r * .58, r * 2);
          c.fillStyle = '#fff3bc9c'; c.fillRect(-r, -r, r * 2, r * .54);
          c.strokeStyle = '#503e2e87'; c.lineWidth = 1; c.strokeRect(-r, -r, r * 2, r * 2); c.restore();
        } else disk(n.x, n.y, radius * .24, '#856c53');
      }
      if (chosen) chosen.slice(1).forEach((id, index) => {
        const n = nodes[id], r = radius * .82;
        // If a trail revisits a stop, show the final visit's step number there.
        if (chosen.lastIndexOf(id) !== index + 1) return;
        disk(n.x - r * 1.8, n.y - r * 1.7, r, '#215346', '#fff6ba', 2);
        text(index + 1, n.x - r * 1.8, n.y - r * 1.7, `bold ${r * 1.2}px system-ui`, '#fffada');
      });
      state.players.forEach((p, i) => { if (p.at && i !== beacon?.seat) pawn(nodes[p.at], i); });
      if (beacon) { pawn(beacon.node, beacon.seat, layout.active.pawn); beaconTag(); }
      c.restore();
      if (animate) request();
    }
    function inspect(id) { preview = id; onInspect(id); request(); }
    function hit(e) {
      const r = canvas.getBoundingClientRect(), localX = e.clientX - r.left, localY = e.clientY - r.top;
      const px = (localX - x) / s, py = (localY - y) / s;
      if (!atlasContext.isPointInPath(oval, px, py)) return null;
      const label = layout?.entries.find(({ box: b }) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
      if (label) return label.n.id;
      const max = Math.min(e.pointerType === 'touch' ? 23 : 17, Math.max(9, s * 24));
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
      if (preview !== (id || picked)) inspect(id || picked);
    });
    on(canvas, 'pointerleave', () => inspect(picked));
    on(canvas, 'click', e => {
      const id = hit(e);
      if (id) { inspect(id); if (model) onChoose(id); }
    });
    const observer = new ResizeObserver(() => { layout = null; request(); });
    observer.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; request(); });
    intersection.observe(canvas);
    on(window, 'resize', request);
    on(motion, 'change', request);
    return {
      update(next) {
        model = next;
        const { state, own } = next, seat = state.turn;
        const nextPositions = state.players.map(p => p.at).join(',');
        if (positions !== nextPositions) { positions = nextPositions; layout = null; }
        const node = state.over ? undefined : nodes[state.players[seat].at];
        const label = own ? 'YOU' : `P${seat + 1} HERE`;
        const moved = node !== beacon?.node || (node && seat !== beacon?.seat);
        if (moved || (node && label !== beacon?.label)) {
          pingAt = -Infinity;
          beacon = node ? { node, seat, label } : undefined;
          layout = null;
        }
        request();
      },
      pingSelf() {
        if (!model?.own || !beacon) return;
        const viewport = canvas.closest('.canvas-stage');
        if (viewport) {
          const board = canvas.getBoundingClientRect(), bounds = viewport.getBoundingClientRect();
          const at = board.top + board.height * beacon.node.y / H;
          // Scroll the table only if the pawn is offscreen. The board itself never pans or zooms.
          if (at < bounds.top + 48 || at > bounds.bottom - 48) {
            viewport.scrollBy({ top: at - (bounds.top + bounds.height / 2), behavior: 'instant' });
            canvas.tabIndex = -1; canvas.focus({ preventScroll: true });
          }
        }
        pingAt = performance.now();
        clearTimeout(pingTimer);
        pingTimer = setTimeout(request, pingDuration + 32); // Also clear the static flash in reduced-motion mode.
        request();
      },
      inspect(id) { picked = id; inspect(id); },
      destroy() { events.abort(); observer.disconnect(); intersection.disconnect(); cancelAnimationFrame(frame); clearTimeout(pingTimer); },
    };
  }
  globalThis.TrekkingCanvas = { mount, PAWNS };
})();
