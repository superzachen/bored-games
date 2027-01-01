// Interactive high-DPI atlas. Native controls mirror the available destinations.
(() => {
  const M = TrekkingMap, { width: W, height: H, nodes, edges, regions, wraps } = M;
  const { SOUVENIRS } = TrekkingRules;
  const PAWNS = ['#c04d44', '#4c80b9', '#427b5b', '#9062a4', '#99641d'];
  let backdrop; // Shared across tables; only requested when Trekking is opened.
  const edgeKey = (a, b) => [a, b].sort().join('-');
  const wrapKeys = new Set(wraps.map(ab => edgeKey(...ab)));
  const bows = { 'moh-nia': -66, 'chr-tim': 65, 'kru-ulu': 61, 'kre-wal': 60, 'cap-mys': -44, 'hal-ree': 43, 'bor-wat': 37, 'ang-hav': -22, 'ang-gal': -26, 'fuj-ter': 29, 'mil-syd': -46, 'bor-ulu': 26, 'moh-pre': -35 };

  // The print stays square to the viewer. Reserve the front margin for an extruded
  // edge and shadow, not a transform of the chart or its hit targets.
  const oval = new Path2D('M302 9H1138C1266 9 1428 157 1428 410S1266 808 1138 808H302C174 808 10 663 10 410S174 9 302 9Z');
  const depth = 15;
  const foot = new Path2D('M-12 -3C-12 -10 12 -10 12 -3V1C12 8 -12 8 -12 1Z');
  const body = new Path2D('M-11 -5 L-9 -13 Q-16 -24 -5 -27 H5 Q16 -24 9 -13 L11 -5 Q0 0 -11 -5Z');
  const pack = new Path2D('M-7 -20 Q-7 -25 0 -24 Q7 -25 7 -20 V-8 Q0 -4 -7 -8Z');
  const hat = new Path2D('M-9 -37 Q-9 -47 -5 -46 L5 -46 Q9 -47 9 -37 C21 -32 7 -30 0 -30 C-7 -30 -21 -32 -9 -37Z');
  const trekkerShape = new Path2D();
  for (const shape of [foot,body,hat]) trekkerShape.addPath(shape);
  trekkerShape.moveTo(8,-30); trekkerShape.arc(0,-30,8,0,Math.PI*2);
  const tabs = [
    ['can', '← Mount Fuji', 31, 317], ['sal', '← Sydney Opera House', 48, 588],
    ['fuj', 'Grand Canyon →', 1406, 317], ['syd', 'Salar de Uyuni →', 1377, 656],
  ];
  const tilePositions = [[222,221],[558,588],[658,119],[783,392],[1001,201],[1165,615]];
  const regionNames = [[250,151],[364,584],[699,94],[761,367],[1000,154],[1167,675]];
  const oceanNames = [['PACIFIC OCEAN', 125, 407], ['NORTH ATLANTIC', 510, 358], ['SOUTH ATLANTIC', 621, 553], ['INDIAN OCEAN', 947, 593], ['PACIFIC OCEAN', 1294, 390]];
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // Small screen-printed motifs. All are original paths, with no runtime art dependencies.
  const motifs = {
    whale: 'M0 21Q23 2 58 14Q68 16 79 10L90 0L91 12L106 6Q103 20 86 24Q73 43 36 41Q13 40 0 21Z M45 32L63 44L62 31Z',
    ship: 'M0 44H85L71 57H15Z M17 40H68V33H54V25H45V33H17Z M29 28V0H33V28Z M35 3L54 19H35Z',
    penguin: 'M12 50Q0 45 9 24Q12 21 17 18Q14 4 25 2Q37 0 39 11L50 16L40 19Q34 23 39 30Q47 48 36 52L42 57L32 57L28 53H18L17 57H7Z',
    elk: 'M0 21Q18 13 40 21L50 6L59 8L61 18L54 24L50 20L46 40H40L41 27L21 29L14 40H9L12 28Z M51 9L44 2L45 0L53 5L57 0L60 1L56 10Z',
    elephant: 'M0 37L4 16Q9 4 33 6Q47 4 55 14Q72 7 79 18L79 39Q83 45 90 36Q91 46 80 49Q71 50 70 39L66 29L59 32L59 51H51L48 34H25L22 50H14L14 30L8 32L4 39Z',
    bear: 'M3 35Q3 22 14 19Q21 6 35 9Q54 7 67 17L75 15Q75 7 82 12Q89 9 90 18L101 24L101 31L87 34L77 31L72 42L66 50H56L59 39L48 37L44 50H31L34 42L22 38L15 49H5L10 37Z',
    llama: 'M5 23L14 29Q25 22 44 26L53 27Q58 18 60 9L62 0L66 7L70 0L72 8L82 11L83 17L70 19L69 34L59 43L61 64H53L51 47L32 47L28 64H22L24 44L16 39Z',
    panda: 'M3 38Q-1 21 16 16Q28 10 45 19Q46 12 54 11Q50 4 57 1Q63 -3 67 7Q77 6 82 11Q89 5 92 10Q96 15 89 21Q93 37 81 41L77 52H66L63 43L43 42L38 50H29L28 40L18 39L17 49H5Z M66 22Q60 20 60 25Q63 31 68 27Z M79 24Q83 21 85 25Q84 32 79 30Z',
    roo: 'M0 38Q31 38 39 26Q37 18 46 14L57 6L57 0L62 6L66 2L66 11L76 17L71 22L60 18L54 31L64 39L61 43L49 39L43 47L55 49L55 53H30L35 42Q20 44 0 38Z',
  };
  const silhouette = Object.fromEntries(Object.entries(motifs).map(([key, d]) => [key, new Path2D(d)]));
  const cubeFaces = [
    ['M-7.5 -8L0 -4V5L-7.5 1Z', '#78401c23'],
    ['M0 -4L7.5 -8V1L0 5Z', '#351e3f75'],
    ['M-7.5 -8L0 -12L7.5 -8L0 -4Z', '#fff0c69c'],
  ].map(([d, shade]) => [new Path2D(d), shade]);
  const depthOrder = Object.values(nodes).sort((a, b) => a.y - b.y);

  function mount(canvas, onInspect, onChoose) {
    if (!backdrop) {
      backdrop = new Image();
      backdrop.src = '/assets/trekking/atlas.webp';
    }
    const events = new AbortController();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const paper = document.createElement('canvas');
    const atlasContext = paper.getContext('2d');
    let c = canvas.getContext('2d');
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
    const trips = new Map();
    const flightBow = (a,b) => -Math.min(135,Math.abs(a.x-b.x)*.28+40);
    function exitPoint(n) {
      const port = ports.find(t => t.id === n.id);
      return {x:port.x + (port.x<W/2 ? port.w : -port.w),y:port.y};
    }
    function routePath(a, b) {
      const n = nodes[a], m = nodes[b], key = edgeKey(a, b), path = new Path2D();
      path.moveTo(n.x, n.y);
      if (wrapKeys.has(key)) {
        for (const p of [n, m]) {
          const exit = exitPoint(p);
          path.moveTo(p.x,p.y); path.quadraticCurveTo((p.x+exit.x)/2,p.y,exit.x,exit.y);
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
      // Composite the immutable print once at 2×, then reuse it under the live pieces.
      const live = c; c = atlasContext;
      c.save(); c.scale(2, 2);
      paintBoardEdge();
      c.clip(oval);
      c.fillStyle = '#297f91'; c.fillRect(0, 0, W, H);
      if (backdrop.naturalWidth) c.drawImage(backdrop, 0, 0, W, H);
      for (const [key, x, y, k] of [
        ['bear',264,174,.82], ['llama',532,546,.72], ['elk',735,133,.55],
        ['elephant',734,432,.7], ['panda',1036,239,.76], ['roo',1166,514,.63],
        ['ship',574,367,.78], ['ship',1285,321,.58],
        ['whale',91,483,.94], ['whale',955,608,.74],
        ['penguin',770,680,.76], ['penguin',817,701,.47], ['penguin',850,686,.65],
      ]) {
        c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#19394686';
        c.fill(silhouette[key], 'evenodd'); c.restore();
      }
      compass(213, 687);
      for (const [title, lx, ly] of oceanNames) text([...title].join(' '), lx, ly, 'italic 15px Georgia', '#d5ead899');
      for (const [i, r] of regions.entries()) {
        const [x, y] = regionNames[i];
        text(r.name.toUpperCase(), x, y, 'bold 23px Georgia', '#2b4248bf');
        text(r.name.toUpperCase(), x, y - 1, 'bold 23px Georgia', '#fff2cb');
      }
      text('A N T A R C T I C A', 685, 721, 'bold 17px Georgia', '#456166');
      text('✦   T H E   W O R L D   ✦', 720, 770, 'bold 23px Georgia', '#fff2cb');
      text('R O B I N S O N   P R O J E C T I O N', 720, 791, '600 10px system-ui', '#f1e2bf');
      for (const [w, color] of [[20,'#224b58'], [13,'#f6d58f'], [7,'#8d573a'], [3,'#f4ddab']]) {
        c.lineWidth = w; c.strokeStyle = color; c.stroke(oval);
      }
      c.restore();
      c = live;
    }
    function paintBoardEdge() {
      c.save(); c.translate(5, depth);
      c.shadowColor = '#24140eda'; c.shadowBlur = 18; c.shadowOffsetX = 8; c.shadowOffsetY = 7;
      c.fillStyle = '#4f3021'; c.fill(oval); c.restore();
      // Successive strata read as the exposed fibres of pressed chipboard.
      const strata = ['#613821', '#8a5536', '#a67545', '#bc8b58', '#986339', '#d2a571'];
      for (const [i, color] of strata.entries()) {
        const y = depth * (1 - i / strata.length);
        c.save(); c.translate(y / 3, y); c.fillStyle = color; c.fill(oval); c.restore();
      }
    }
    paper.width = W * 2; paper.height = H * 2; paintAtlas();
    on(backdrop, 'load', () => { paintAtlas(); request(); });
    c.font = 'bold 14px system-ui';
    for (const port of ports) port.w = Math.ceil(c.measureText(port.label).width) + 16;
    const routes = new Map(edges.map(([a, b]) => [edgeKey(a, b), routePath(a, b)]));
    const routeNetwork = new Path2D();
    for (const path of routes.values()) routeNetwork.addPath(path);
    atlasContext.lineWidth = 12; // Includes a small margin around printed routes for tag placement.
    // Compute hit rectangles from the fixed print once. Pawn silhouettes, route
    // state, pointer state and viewport scale never enter the lettering geometry.
    const lettering = depthOrder.map(n => {
      const { dx, dy, lines } = n.print;
      const x = n.x + dx, y = n.y + dy, leading = 20;
      const font = n.airport ? 'italic 700 18px system-ui' : '700 19px system-ui';
      c.font = font;
      const widths = lines.map(line => c.measureText(line).width + 4);
      const rows = lines.map((line, i) => {
        const center = y + (i - (lines.length - 1) / 2) * leading;
        return { line, center, box: { x:x - widths[i] / 2, y:center - leading / 2, w:widths[i], h:leading } };
      });
      const w = Math.max(...widths), h = lines.length * leading;
      const box = { x:x - w / 2, y:y - h / 2, w, h };
      const bx = Math.max(box.x, Math.min(n.x, box.x + w)), by = Math.max(box.y, Math.min(n.y, box.y + h));
      const d = Math.hypot(bx - n.x, by - n.y);
      const leader = d > 16 ? [n.x + (bx - n.x) * 11 / d, n.y + (by - n.y) * 11 / d, bx, by] : null;
      return { n, font, x, rows, box, leader };
    });
    // Keep the bevel beside the pin without obscuring its printed name.
    const cubeSpots = new Map(depthOrder.map(n => {
      const options = [[17,-5],[-17,-5],[0,-16],[16,12],[-16,12],[0,21]]
        .map(([dx,dy]) => ({x:n.x+dx,y:n.y+dy}));
      const clear = p => !lettering.some(label => overlap(label.box,{x:p.x-10,y:p.y-15,w:20,h:22}));
      return [n.id,options.find(clear) || options[0]];
    }));
    const tagObstacles = [
      ...lettering.map(entry => entry.box),
      ...ports.map(portBox),
      ...tilePositions.map(([x, y]) => ({ x:x - 44, y:y - 12, w:88, h:49 })),
      ...depthOrder.flatMap(n => [
        { x:n.x - 13, y:n.y - 13, w:26, h:26 },
        { x:n.x - 24, y:n.y - 22, w:18, h:18 },
        ...(n.cubesAt > 2 ? [{ x:n.x + 4, y:n.y + 8, w:22, h:16 }] : []),
      ]),
      ...regionNames.map(([x, y], i) => {
        c.font = 'bold 23px Georgia';
        const w = c.measureText(regions[i].name.toUpperCase()).width;
        return { x:x - w / 2, y:y - 11, w, h:22 };
      }),
    ];
    function innerBoard({ x, y, w, h }) {
      return [[x - 4, y - 4], [x + w + 4, y - 4], [x - 4, y + h + 4], [x + w + 4, y + h + 4]]
        .every(([px, py]) => atlasContext.isPointInPath(oval, px, py));
    }
    function wrapTab(port) {
      const { x, y, w, h } = portBox(port);
      c.fillStyle = '#faecd0e8'; c.beginPath(); c.roundRect(x, y + 2, w, h - 4, 2); c.fill();
      text(port.label, x + w / 2, y + h / 2, '650 14px system-ui', '#203840');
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
    function standingPawns() {
      return model.state.players.flatMap(({ at }, seat) => {
        const city = nodes[at];
        if (!city) return [];
        const group = model.state.players.filter(p=>p.at===at);
        const slot = group.indexOf(model.state.players[seat]);
        const active = beacon?.seat === seat;
        const scale = Math.max(active ? 1.42 : 1.21, (active ? 24 : 17)/(52*s)) / Math.sqrt(group.length);
        const n = {...city, x:city.x+(slot-(group.length-1)/2)*22*scale};
        const bounds = { x:n.x-15*scale, y:n.y-47*scale, w:30*scale, h:54*scale };
        return [{ n, seat, active, scale, bounds }];
      }).sort((a, b) => a.n.y - b.n.y);
    }
    function beaconLayout(pawn, blocked) {
      if (!pawn) return null;
      const { n, scale } = pawn, { label } = beacon;
      const caption = s < .38 && label !== 'YOU' ? `P${beacon.seat + 1}` : label;
      const size = Math.max(17, 10 / s), type = `850 ${size}px system-ui`;
      c.font = type;
      const w = Math.ceil(c.measureText(caption).width + size * 1.02), h = size * 1.40;
      const hx = n.x, hy = n.y - 36 * scale;
      const offsets = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8];
      const candidates = [8, 16, 27, 42, 63, 90, 126].flatMap(extra => offsets.map(a => {
        const theta = a * Math.PI / 8 - Math.PI / 2, dx = Math.cos(theta), dy = Math.sin(theta);
        const gap = scale * 8 + extra + Math.min(w / (2 * Math.abs(dx)), h / (2 * Math.abs(dy)));
        return {x:hx + dx * gap - w / 2, y:hy + dy * gap - h / 2, w, h};
      })).filter(box => innerBoard(box) && !blocked.some(b => overlap(box, b)));
      function clearLeader(box) {
        const [x, y] = leaderStart(box, hx, hy);
        const count = Math.ceil(Math.hypot(hx - x, hy - y) / 4);
        for (let i = 1; i < count; i++) {
          const step = i / count;
          const point = { x:x + step * (hx - x) - 2, y:y + step * (hy - y) - 2, w:4, h:4 };
          if (lettering.some(entry => overlap(point, entry.box))) return false;
        }
        return true;
      }
      const distance = box => {
        const [x, y] = leaderStart(box, hx, hy);
        return Math.hypot(hx - x, hy - y);
      };
      candidates.sort((a, b) => distance(a) - distance(b));
      const near = candidates.filter(box => distance(box) < 56);
      const clear = near.filter(clearLeader);
      const above = clear.filter(box => box.y + h <= pawn.bounds.y);
      const box = above.find(avoidsRoutes) ?? above[0] ?? clear.find(avoidsRoutes) ?? clear[0] ?? near[0] ?? candidates[0];
      return { tag: box && { box, type, caption, hx, hy, leader:clear.includes(box) } };
    }
    function pieceLayout() {
      const pawns = standingPawns();
      const active = beaconLayout(pawns.find(p => p.active), [...tagObstacles, ...pawns.map(p => p.bounds)]);
      return { pawns, active };
    }
    function printStops() {
      for (const { leader } of lettering) {
        if (!leader) continue;
        c.beginPath(); c.moveTo(leader[0], leader[1]); c.lineTo(leader[2], leader[3]);
        ink('#f9ebcebf', 1.8); ink('#27434b9e', .85);
      }
      c.textBaseline = 'middle'; c.textAlign = 'center';
      c.fillStyle = '#132f3a'; c.strokeStyle = '#fff6dd'; c.lineWidth = 4; c.lineJoin = 'round';
      for (const { font, x, rows } of lettering) {
        c.font = font;
        for (const { line, center } of rows) {
          c.strokeText(line, x, center);
          c.fillText(line, x, center);
        }
      }
    }
    function regionTiles(state) {
      for (const [i, [tx, ty]] of tilePositions.entries()) {
        const owner = state.regionOwners[i], fill = owner == null ? '#f5dd9b' : '#a7cb9c';
        c.save(); c.translate(tx, ty); c.rotate(i % 2 ? .1 : -.1);
        c.beginPath(); c.moveTo(-26, 1); c.lineTo(-10, -4); c.lineTo(8, 1); c.lineTo(25, -4); c.lineTo(25, 19); c.lineTo(8, 24); c.lineTo(-10, 19); c.lineTo(-26, 24); c.closePath();
        c.save(); c.shadowColor = '#14313a91'; c.shadowBlur = 4; c.shadowOffsetY = 3;
        c.fillStyle = fill; c.fill(); c.restore(); ink('#775435', 1.5);
        c.fillStyle = '#6f4c2c3a'; c.fill(new Path2D('M-10 -4L8 1V24L-10 19Z'));
        c.fillStyle = '#fff9db66'; c.fill(new Path2D('M9 2L24 -3V18L9 22Z'));
        c.beginPath(); c.moveTo(-10, -4); c.lineTo(-10, 19); c.moveTo(8, 1); c.lineTo(8, 24); ink('#8c6949', 1.1);
        text('✦', 0, 10, 'bold 15px Georgia', '#825026');
        c.restore();
        text(owner == null ? 'REGION BONUS' : `PLAYER ${owner + 1} ✓`, tx, ty + 30, '800 10px system-ui', '#fff8dd');
      }
    }
    function radar(time, pawn) {
      const { x, y } = pawn.n, base = Math.max(20 * pawn.scale, 7 / s);
      const pinging = time - pingAt < pingDuration;
      const ring = (r, color, width) => { c.beginPath(); c.ellipse(x, y, r, r * .55, 0, 0, 2 * Math.PI); ink(color, width); };

      if (pinging) {
        const t = motion.matches ? .36 : Math.max(0, (time - pingAt) / pingDuration);
        ring(base * (1.23 + t * 1.78), `rgba(255,252,219,${1 - t * .82})`, 4.5);
        ring(base * (1.05 + t * 1.18), `rgba(255,191,76,${.96 - t * .73})`, 3.5);
      }
    }
    function leaderStart({ x, y, w, h }, hx, hy) {
      return [Math.max(x + 3, Math.min(x + w - 3, hx)), Math.max(y + 3, Math.min(y + h - 3, hy))];
    }
    function tagLeader() {
      const tag = layout.active?.tag;
      if (!tag?.leader) return;
      const { box, hx, hy } = tag;
      c.beginPath(); c.moveTo(...leaderStart(box, hx, hy));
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
    function castShadow(x, y, height, width) {
      c.save(); c.translate(x, y);
      // Top-left light: every piece throws its shadow down and right on the print.
      c.rotate(.49);
      const reach = height * .83;
      const shadow = c.createLinearGradient(0, 0, reach, 0);
      shadow.addColorStop(0, '#211c24a8'); shadow.addColorStop(.40, '#27202a67');
      shadow.addColorStop(1, '#29212a06');
      c.fillStyle = shadow;
      c.beginPath(); c.moveTo(-width * .2, -width * .76);
      c.quadraticCurveTo(reach * .51, -width * .56, reach * .84, -width * .39);
      c.quadraticCurveTo(reach * 1.10, -width * .04, reach * .87, width * .40);
      c.quadraticCurveTo(reach * .38, width * .61, -width * .22, width * .55);
      c.closePath(); c.fill();
      c.restore();
      c.save(); c.translate(x + 1, y + 1.8); c.scale(1, .53);
      const contact = c.createRadialGradient(0, 0, width * .45, 0, 0, width * 1.28);
      contact.addColorStop(0, '#2a20268c'); contact.addColorStop(1, '#2a202600');
      disk(0, 0, width * 1.28, contact); c.restore();
    }
    function pawn({ n, seat, active, scale }) {
      c.save(); c.translate(n.x, n.y); c.scale(scale, scale);
      const tint = PAWNS[seat];
      const enamel = (...colors) => {
        const g = c.createLinearGradient(-13, 0, 13, 0);
        colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
        return g;
      };
      const coat = enamel('#291e24', tint, '#ffffffab', tint, tint, '#291e24');
      const brass = enamel('#704421','#fff4ac','#c18137','#ffda7a','#673920');
      const shape = (path, paint, outline = '#392221') => {
        c.fillStyle = paint; c.fill(path); c.strokeStyle = outline; c.lineWidth = 1; c.stroke(path);
      };
      c.save();
      if (active) {
        c.shadowColor = '#ffcb44'; c.shadowBlur = 9 * s;
        c.strokeStyle = '#fff09a'; c.lineWidth = 4; c.stroke(trekkerShape);
      }
      c.fillStyle = tint; c.fill(trekkerShape); c.restore();
      shape(foot, brass);
      c.beginPath(); c.ellipse(0,-3,12,4.6,0,0,Math.PI*2);
      c.fillStyle = '#462826'; c.fill(); ink('#ffe8a4', 1);
      shape(body, coat);
      shape(pack, brass);
      c.fillStyle = '#573023'; c.beginPath(); c.roundRect(-6,-21,12,14,3); c.fill();
      text(seat + 1, 0, -14, '900 11px system-ui', '#fff5c1');
      disk(0,-30,7.8,brass,'#492b23');
      shape(hat, coat);
      c.beginPath(); c.moveTo(-9,-37); c.quadraticCurveTo(0,-34,9,-37); ink('#482321',3); ink('#ffdc85',1);
      c.restore();
    }
    // Interpolate the printed quadratics, including the two disjoint Pacific exits.
    function travelPoint({ path, flight }, progress) {
      const leg = progress * (path.length - 1), i = Math.min(path.length - 2, Math.floor(leg));
      let t = leg - i, a = nodes[path[i]], b = nodes[path[i+1]];
      const key = edgeKey(a.id,b.id);
      let bow = flight ? flightBow(a,b) : bows[key] || 0;
      if (!flight && wrapKeys.has(key)) {
        if (t > .5) { a = b; t = 1 - t; }
        t *= 2;
        b = exitPoint(a);
        bow = (a.y - b.y) / 2;
      }
      return { x:a.x + (b.x-a.x)*t, y:a.y + (b.y-a.y)*t + 2*bow*t*(1-t) };
    }
    function traveling(p, time) {
      const trip = trips.get(p.seat);
      if (!trip) return p;
      const elapsed = Math.max(0, time - trip.start);
      const t = Math.min(1, elapsed / 490);
      if (t === 1) {
        const fade = (elapsed - 490) / 310;
        if (fade >= 1) trips.delete(p.seat);
        else {
          c.beginPath(); c.ellipse(p.n.x,p.n.y,16+30*fade,9+17*fade,0,0,Math.PI*2);
          ink(`rgba(255,244,172,${1-fade})`,4);
        }
        return p;
      }
      const ease = u => u*u*(3-2*u);
      for (let i=1; i<=6; i++) {
        const dot = travelPoint(trip,ease(Math.max(0,t-i*.027)));
        disk(dot.x,dot.y,5-i*.6,'#fff1a6');
      }
      return { ...p, n:travelPoint(trip,ease(t)) };
    }
    function pill(n, w, h) {
      const info = model.describe?.(n.id);
      if (!info) return;
      c.save(); c.scale(1/s,1/s); c.translate(-x,-y);
      const title = 'bold 15px Georgia', small = '600 11px system-ui';
      c.font = title;
      const nameWidth = c.measureText(n.name).width;
      c.font = small;
      const width = Math.min(w-10, Math.max(nameWidth,c.measureText(info).width)+30);
      const cx = clamp(x+n.x*s,width/2+5,w-width/2-5), base = y+n.y*s;
      const route = model.reachable.get(n.id);
      const approach = nodes[route?.at(-2) || model.origin];
      const below = base < 75 + 86*s || (approach?.y < n.y && base+80<h);
      const top = clamp(below ? base+21 : base-72-86*s,4,h-56);
      c.beginPath(); c.roundRect(cx-width/2,top,width,51,17);
      c.shadowColor = '#24170899'; c.shadowBlur = 10; c.shadowOffsetY = 4;
      c.fillStyle = '#123739'; c.fill(); c.shadowColor = 'transparent'; ink('#f3cd83',1.5);
      text(n.name,cx,top+17,title,'#fff4d8'); text(info,cx,top+35,small,'#f5d38c');
      c.restore();
    }
    function cube({ n, tint }) {
      c.save(); c.translate(n.x, n.y); c.scale(1.27,1.27);
      for (const [face, shade] of cubeFaces) {
        c.fillStyle = tint; c.fill(face); c.fillStyle = shade; c.fill(face);
        c.strokeStyle = '#4a283099'; c.lineWidth = .7; c.stroke(face);
      }
      c.beginPath(); c.moveTo(-7, -8); c.lineTo(0, -4.2); c.lineTo(7, -8); ink('#fff3ccba', .72);
      c.beginPath(); c.moveTo(-5.8, -3.7); c.quadraticCurveTo(-3.35, -3.4, -1, -1.4); ink('#6d39265a', .6);
      c.restore();
    }
    function paint(time) {
      frame = 0;
      const { width: w, height: h } = canvas.getBoundingClientRect();
      if (!w || !h || !model) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      // Uniform scale in atlas units. The backing-store rounding is device-pixel only.
      tween?.(time);
      panX = clamp(panX,w*(1-zoom),0);
      panY = clamp(panY,h*(1-zoom),0);
      const scale = Math.min(w / W, h / H)*zoom;
      if (scale !== s) layout = null;
      s = scale; x = (w*zoom-W*s)/2+panX; y = (h*zoom-H*s)/2+panY;
      const { state, reachable, pulse, origin } = model;
      const movePulse = pulse && reachable.size && !motion.matches;
      const animate = visible && !motion.matches && (movePulse || time-pingAt<pingDuration);
      if (!drag && !gesture && !tween && !trips.size && animate && layout && time - lastDraw < 32) { request(); return; }
      lastDraw = time;
      c.setTransform(bw / w, 0, 0, bh / h, 0, 0);
      c.clearRect(0, 0, w, h);
      c.translate(x, y); c.scale(s, s);
      c.lineJoin = c.lineCap = 'round';
      c.drawImage(paper, 0, 0, W, H);
      c.save(); c.clip(oval);
      regionTiles(state);
      for (const [a, b] of edges) {
        edge(a, b, '#24404c', 5);
        edge(a, b, '#ffedc6', 2.7);
      }
      for (const n of Object.values(nodes)) {
        if (n.x === n.anchorX && n.y === n.anchorY) continue;
        c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(n.anchorX, n.anchorY);
        ink('#243c45', 1.8, [2, 2]); disk(n.anchorX, n.anchorY, 2.6, '#ffedcb', '#243c45');
      }
      const trails = new Set();
      for (const path of reachable.values()) {
        if (!path || reachable.has(preview)) continue;
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], b = path[i], key = edgeKey(a, b);
          if (trails.has(key)) continue;
          trails.add(key); edge(a, b, '#285f54', 6); edge(a, b, '#bdf2aa', 3, [9, 6]);
        }
      }
      const chosen = reachable.get(preview);
      const path = chosen || (!reachable.size && state.lastMove);
      if (origin && reachable.has(preview) && !chosen) {
        const a = nodes[origin], b = nodes[preview], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + flightBow(a,b);
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y);
        ink('#f9edb9', 8); ink('#176458', 4, [11, 9]);
        text('✈', mx, my / 2 + (a.y + b.y) / 4, 'bold 25px system-ui', '#174c47');
      }
      if (path) for (let i = 1; i < path.length; i++) {
        edge(path[i - 1], path[i], '#174a51', 10);
        c.save(); c.shadowColor = '#ffe47b'; c.shadowBlur = chosen ? 8 : 0;
        edge(path[i - 1], path[i], chosen ? '#fff6a4' : '#b9e0da', 5, chosen ? [1,10] : []);
        c.restore();
      }
      layout ??= pieceLayout();
      const active = layout.pawns.find(p=>p.active);
      const parked = beacon && !drag && !trips.has(beacon.seat);
      const pieces = layout.pawns.filter(p=>!drag || !p.active).map(p=>traveling(p,time));
      for (const n of depthOrder) {
        if (Object.hasOwn(state.souvenirs,n.id)) pieces.push({n:cubeSpots.get(n.id),tint:SOUVENIRS[state.souvenirs[n.id]].hex});
      }
      pieces.sort((a,b)=>a.n.y-b.n.y);
      for (const port of ports) wrapTab(port);
      if (parked) { radar(time,active); tagLeader(); }
      printStops();
      for (const n of depthOrder) {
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
        if (!Object.hasOwn(state.souvenirs, n.id)) disk(n.x, n.y, radius * .24, '#856c53');
      }
      for (const p of pieces) castShadow(p.n.x, p.n.y, p.scale ? 42 * p.scale : 15, p.scale ? 12 * p.scale : 7.5);
      for (const p of pieces) { if (p.scale) pawn(p); else cube(p); }
      if (chosen) chosen.slice(1).forEach((id, index) => {
        const n = nodes[id], r = radius * .82;
        // If a trail revisits a stop, show the final visit's step number there.
        if (chosen.lastIndexOf(id) !== index + 1) return;
        disk(n.x - r * 1.8, n.y - r * 1.7, r, '#215346', '#fff6ba', 2);
        text(index + 1, n.x - r * 1.8, n.y - r * 1.7, `bold ${r * 1.2}px system-ui`, '#fffada');
      });
      if (parked) beaconTag();
      if (active && drag) {
        const lift = motion.matches ? 1 : clamp((time-drag.start)/130,0,1);
        castShadow(drag.n.x+5,drag.n.y+6,75*active.scale,18*active.scale);
        pawn({...active,n:{x:drag.n.x,y:drag.n.y-12*lift/s},scale:active.scale*(1+.18*lift)});
        if (lift<1) request();
      } else if (active && reachable.has(preview) && !model.collect) {
        c.save(); c.globalAlpha=.48;
        pawn({...active,n:nodes[preview],active:false}); c.restore();
      }
      c.restore();
      if (reachable.has(preview)) pill(nodes[preview],w,h);
      if (animate || trips.size) request();
    }
    function inspect(id) { preview = id; onInspect(id); request(); }
    function hit(e) {
      const r = canvas.getBoundingClientRect(), localX = e.clientX - r.left, localY = e.clientY - r.top;
      const px = (localX - x) / s, py = (localY - y) / s;
      if (!atlasContext.isPointInPath(oval, px, py)) return null;
      const contains = b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
      const tag = !drag && layout?.active?.tag;
      if (tag && contains(tag.box)) return beacon.node.id;
      const label = lettering.find(({ rows }) => rows.some(({ box }) => contains(box)));
      if (label) return label.n.id;
      const max = Math.min(e.pointerType === 'touch' ? 23 : 17, Math.max(9, s * 24));
      let best = max, id = null;
      for (const n of depthOrder) {
        const d = Math.hypot(n.x - px, n.y - py) * s;
        if (d < best) { best = d; id = n.id; }
      }
      // A tall figure can project over a neighboring stop. A direct hit on a
      // printed stop center always wins, even if part of its cube is obscured.
      if (best < radius * .72 * s) return id;
      // Else a hit on the actual silhouette selects that figure's stop. Check
      // front pieces first; shadows never intercept a click.
      for (let i = (layout?.pawns.length ?? 0) - 1; i >= 0; i--) {
        const p = layout.pawns[i];
        if (contains(p.bounds) && atlasContext.isPointInPath(trekkerShape, (px - p.n.x) / p.scale, (py - p.n.y) / p.scale)) return p.n.id;
      }
      return id;
    }
    const pointers = new Map();
    const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
    let zoom = 1, panX = 0, panY = 0, tween, gesture, drag, suppressClick = false;
    function camera(z, left, top) {
      zoom = clamp(z,1,2.6);
      panX = clamp(left,canvas.clientWidth*(1-zoom),0);
      panY = clamp(top,canvas.clientHeight*(1-zoom),0);
      request();
    }
    function zoomAt(z, anchor, dest = anchor, smooth = false) {
      z = clamp(z,1,2.6);
      const left = dest.x - (anchor.x-panX)*z/zoom, top = dest.y - (anchor.y-panY)*z/zoom;
      tween = null;
      if (!smooth || motion.matches) return camera(z,left,top);
      const start = performance.now(), old = zoom, px = panX, py = panY;
      tween = time => {
        const t = 1 - (1-clamp((time-start)/210,0,1))**3;
        camera(old+(z-old)*t,px+(left-px)*t,py+(top-py)*t);
        if (t===1) tween = null;
      };
      request();
    }
    function control(action) {
      const center = {x:canvas.clientWidth/2,y:canvas.clientHeight/2};
      if (action === 'locate' && beacon) {
        zoomAt(2.2,{x:x+beacon.node.x*s,y:y+beacon.node.y*s},center,true);
      } else zoomAt(action==='fit' ? 1 : zoom*(action==='in'?1.4:1/1.4),center,center,true);
    }
    function local(e) {
      const rect = canvas.getBoundingClientRect();
      return {x:e.clientX-rect.left,y:e.clientY-rect.top};
    }
    const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
    function pinch() {
      const [a,b] = pointers.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.max(1,distance(a,b))};
    }
    function snap(e, pt) {
      if (pt.x<0 || pt.y<0 || pt.x>canvas.clientWidth || pt.y>canvas.clientHeight) return null;
      const id = hit(e);
      if (distance(pt,gesture.start)<6 || id===beacon.node.id ||
          distance(pt,{x:x+beacon.node.x*s,y:y+beacon.node.y*s})<Math.max(6,10*s)) return null;
      let best = Math.max(20,30*s), target = null;
      for (const key of model.reachable.keys()) {
        const n = nodes[key], d = distance(pt,{x:x+n.x*s,y:y+n.y*s});
        if (d<best) { best=d; target=key; }
      }
      return best<10 ? target : model.reachable.has(id) ? id : target;
    }
    on(canvas,'wheel',e => {
      if (gesture || (zoom===1 && e.deltaY>0)) return;
      e.preventDefault();
      zoomAt(zoom*Math.exp(-e.deltaY*(e.deltaMode ? .05 : .002)),local(e));
    });
    on(canvas,'pointerdown',e => {
      if (e.button!==0 || !model || pointers.size>=2) return;
      tween = null; suppressClick = false;
      canvas.setPointerCapture(e.pointerId);
      const pt = local(e);
      pointers.set(e.pointerId,pt);
      if (pointers.size===2) {
        gesture = { pinch:pinch(), moved:true };
        drag = null; inspect(null); return;
      }
      const p = layout?.pawns.find(p=>p.active);
      const grab = p && model.own && model.reachable.size && !model.collect &&
        Math.abs(pt.x-x-p.n.x*s)<Math.max(17,17*p.scale*s) &&
        pt.y-y-p.n.y*s >= -48*p.scale*s && pt.y-y-p.n.y*s <= 10;
      gesture = { start:pt, px:panX, py:panY };
      if (grab) {
        trips.delete(p.seat);
        drag = {start:performance.now(),n:p.n};
        inspect(null); canvas.style.cursor = 'grabbing';
      }
    });
    on(canvas,'pointermove',e => {
      const pt = local(e);
      if (!gesture) {
        if (e.pointerType!=='mouse') return;
        const id = hit(e);
        canvas.style.cursor = model?.reachable.has(id) ? 'pointer' : zoom>1 || id && id===beacon?.node.id ? 'grab' : 'default';
        if (preview !== (id || picked)) inspect(id || picked);
        return;
      }
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId,pt);
      if (gesture.pinch) {
        const pair = pinch();
        zoomAt(zoom*pair.gap/gesture.pinch.gap,gesture.pinch,pair);
        gesture.pinch = pair; return;
      }
      if (!gesture.start) return;
      gesture.moved ||= distance(pt,gesture.start)>4;
      if (!gesture.moved) return;
      if (drag) {
        const id = snap(e,pt);
        drag.n = nodes[id] || {x:(pt.x-x)/s,y:(pt.y-y)/s};
        if (preview!==id) inspect(id);
        request();
      } else {
        if (preview) inspect(null);
        camera(zoom,gesture.px+pt.x-gesture.start.x,gesture.py+pt.y-gesture.start.y);
      }
    });
    function release(e) {
      if (!pointers.delete(e.pointerId)) return;
      suppressClick = !!gesture.moved || e.type !== 'pointerup';
      const id = drag && gesture.moved && e.type==='pointerup' ? snap(e,local(e)) : null;
      if (drag && !gesture.moved && hit(e)===beacon.node.id) suppressClick = true;
      gesture = pointers.size ? {moved:true} : null;
      drag = null; canvas.style.cursor = 'default';
      inspect(picked);
      if (id) onChoose(id);
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) on(canvas,type,release);
    on(canvas,'pointerleave',()=>{ if (!gesture) inspect(picked); });
    on(canvas,'click',e=>{
      if (!suppressClick && model) {
        const id = hit(e);
        if (id) onChoose(id);
      }
      suppressClick = false;
    });
    const observer = new ResizeObserver(() => { layout = null; request(); });
    observer.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; request(); });
    intersection.observe(canvas);
    on(window, 'resize', request);
    on(motion, 'change', request);
    return {
      control,
      update(next) {
        model = next;
        const { state, own } = next, seat = state.turn;
        if (!next.reachable.size) drag = null;
        const nextPositions = state.players.map(p=>p.at);
        nextPositions.forEach((to,i)=>{
          const from = positions?.[i];
          if (!to || motion.matches) trips.delete(i);
          else if (from && from!==to) {
            const route = state.lastMove;
            const connected = route?.[0]===from && route.at(-1)===to;
            trips.set(i,{start:performance.now(),path:connected ? route : [from,to],flight:!connected});
          }
        });
        if (positions?.join()!==nextPositions.join()) layout = null;
        positions = nextPositions;
        for (const seat of trips.keys()) if (!positions[seat]) trips.delete(seat);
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
          if (zoom>1) control('locate');
          const at = board.top + (zoom>1 ? board.height/2 : board.height*beacon.node.y/H);
          // Scroll the table only if the pawn is offscreen. Keep the current table scroll otherwise.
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
