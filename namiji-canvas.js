// High-DPI Japanese ukiyo-e / watercolor coastal sea route board for Namiji.
(() => {
  const WIDTH = 1000;
  const HEIGHT = 1000;

  // Four sides with fourteen stations each; one shared starting and finishing port.
  function knot(index, clockwise) {
    const side = Math.floor(index / 15), step = index % 15;
    let x = step ? 782 - (step - 1) * 564 / 13 : 883;
    let y = 117;
    for (let i = 0; i < side; i++) [x, y] = [y, 1000 - x];
    return clockwise ? [1000 - y, 1000 - x] : [x, y];
  }

  function buildStopCoords(route, doubles, clockwise = false) {
    return route.map((stop, index) => {
      const [px, py] = knot(index, clockwise);
      const [ax, ay] = knot((index + 59) % 60, clockwise);
      const [bx, by] = knot((index + 1) % 60, clockwise);
      const angle = Math.atan2(by - ay, bx - ax);
      const nx = -Math.sin(angle), ny = Math.cos(angle);
      const harbor = ['start', 'dock', 'finish'].includes(stop.kind);
      const offset = harbor ? 0 : (doubles && stop.double || index % 2 ? -46 : 46);
      return { index, stop, px, py, nx, ny, harbor, angle,
        x: px + nx * offset, y: py + ny * offset };
    });
  }

  function secondarySlotPos(c) {
    return { x: c.px + c.nx * 46, y: c.py + c.ny * 46 };
  }

  function boatPosition(c, slot, count) {
    if (!c.harbor) return slot === 1 ? secondarySlotPos(c) : c;
    const offset = ((count - 1) / 2 - slot) * 34;
    return { x: c.x + c.ny * offset, y: c.y - c.nx * offset };
  }

  function traceRoute(ctx, coords, start, end) {
    ctx.beginPath();
    ctx.moveTo(coords[start].px, coords[start].py);
    for (let i = start; i < end; i++) {
      const a = coords[i], b = coords[i + 1];
      const step = Math.hypot(b.px - a.px, b.py - a.py) / 3;
      ctx.bezierCurveTo(a.px + a.ny * step, a.py - a.nx * step,
        b.px - b.ny * step, b.py + b.nx * step, b.px, b.py);
    }
  }

  function scorePoint(n) {
    const step = (n % 25) * 960 / 25;
    if (n < 25) return [980 - step, 20];
    if (n < 50) return [20, 20 + step];
    if (n < 75) return [20 + step, 980];
    return [980, 980 - step];
  }

  function paintStaticBackground(ctx, coords, board) {
    ctx.fillStyle = '#fcfdfb';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (board.naturalWidth) ctx.drawImage(board, 0, 0, WIDTH, HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 16px system-ui';
    for (let i = 0; i < 100; i++) {
      const [x, y] = scorePoint(i);
      ctx.fillStyle = i % 5 ? '#e0f2f8' : '#b7e1ef';
      ctx.fillRect(x - 17, y - 17, 34, 34);
      ctx.fillStyle = '#42748d';
      ctx.fillText(i, x, y);
    }
    traceRoute(ctx, coords, 0, coords.length - 1);
    ctx.strokeStyle = '#64baba';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const [kind, x, y, color] of [
      ['dolphin',315,319,'#23b497'], ['octopus',466,269,'#f37768'],
      ['whale',708,353,'#4287c7'], ['dock',314,686,'#dc4e36'],
      ['sacred',500,722,'#e77da2'], ['net',686,686,'#3d88bd'],
    ]) {
      ctx.save();
      ctx.translate(x,y);
      ctx.shadowColor = '#26496255';
      ctx.shadowOffsetY = 5;
      ctx.shadowBlur = 9;
      for (let i = 3; i >= 0; i--) {
        ctx.beginPath();
        ctx.roundRect(-32, i * 2 - 43, 64, 86, 6);
        ctx.fillStyle = 'white';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#a7c3d0';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.fillRect(-28,-39,56,78);
      ctx.fillStyle = '#ffffff40';
      for (let j = 0; j < 5; j++) {
        ctx.fill(new Path2D('M-28 0 Q-14 -9 0 0 T28 0 V9 H-28Z'));
        ctx.translate(0,9);
      }
      ctx.translate(0,-51);
      disc(ctx,21,'white',color);
      drawCrest(ctx,crests[kind]);
      ctx.restore();
    }
  }

  const crests = {
    line: {
      ink: '#20557b',
      fill: 'M3 24 Q6 4 24 5 Q9 7 6 25 Z M2 28 L3 25 L6 26 L5 29Z',
      stroke: 'M24 5 Q26 5 26 7 V21 C26 29 16 29 16 22 V19 L19 22',
      weight: 1.7,
    },
    net: {
      ink: '#14655f',
      stroke: 'M16 3 L2 22 Q16 30 30 22 Z M12.5 8 L25 24 M9 12.5 L19 26 M5.5 17 L12 25 M19.5 8 L7 24 M23 12.5 L13 26 M26.5 17 L20 25',
      weight: 1.45,
      fill: 'M14 2 H18 L17 5 H15Z ' +
        [[2,23],[9,26],[16,27.5],[23,26],[30,23]].map(([x,y]) =>
          `M${x - 1.5} ${y}a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0`).join(''),
    },
    dolphin: {
      ink: '#087c80',
      fill: 'M5 21 Q5 13 11 9 Q11 6 8 4 Q13 4 16 7 C23 6 26 10 28 14 L31 16 Q31 18 26 16 Q22 13 18 14 Q17 17 13 18 L14 15 Q9 16 7 21 Q9 22 9 25 L5 23 L1 24 Q2 21 5 21Z',
      stroke: 'M3 28 C10 24 21 31 29 26',
    },
    octopus: {
      ink: '#b64e3e',
      fill: 'M12 16 C12 13 9 12 9 8 A7 7 0 0 1 23 8 C23 12 20 13 20 16 Q16 14 12 16Z',
      stroke: 'M16 14 C11 14 11 22 5 22 C0 22 1 15 5 16 Q8 17 6 19 M16 14 C21 14 21 22 27 22 C32 22 31 15 27 16 Q24 17 26 19 M16 15 C12 19 16 29 9 29 C4 29 6 23 9 25 M16 15 C20 19 16 29 23 29 C28 29 26 23 23 25',
      weight: 2.1,
    },
    whale: {
      ink: '#303f67',
      fill: 'M12 23 C14 17 10 17 6 14 Q2 11 1 4 C6 7 12 4 16 12 C20 4 26 7 31 4 Q30 11 26 14 C22 17 18 17 20 23 Q16 21 12 23Z',
      stroke: 'M3 26 Q9 27 16 26 T29 26',
    },
    trap: {
      ink: '#9e5726',
      fill: 'M7 5 Q16 3 25 5 L24 8 Q16 7 8 8Z M6 26 H26 L25 29 H7Z',
      stroke: 'M10 8 Q3 15 6 26 H26 Q29 15 22 8 M13 8 Q9 16 11 26 M19 8 Q23 16 21 26 M16 8 V26 M7 13 Q16 12 25 13 M5 20 Q16 19 27 20',
    },
    sacred: {
      ink: '#b33928',
      fill: 'M1 4 Q16 7 31 4 L29 8 Q16 10 3 8Z M8 9 H11 L10 25 H6Z M21 9 H24 L26 25 H22Z M4 13 H28 V15 H4Z M15 8 H17 V14 H15Z',
      stroke: 'M4 28 Q10 27 16 28 T28 28',
    },
    offering: {
      ink: '#c93b6b',
      fill: 'M16 4 C12 9 11 16 16 22 C21 16 20 9 16 4Z M9 10 C6 15 8 21 15 22 C13 17 12 13 9 10Z M23 10 C20 13 19 17 17 22 C24 21 26 15 23 10Z M4 16 C4 21 9 24 14 23 C10 20 7 18 4 16Z M28 16 C25 18 22 20 18 23 C23 24 28 21 28 16Z',
      stroke: 'M4 27 Q10 25 16 27 T28 27',
      weight: 1.8,
    },
    dock: {
      ink: '#79502e',
      stroke: 'M16 9 V27 M9 13 H23 M4 19 Q6 26 16 28 Q26 26 28 19 M16 3 A3 3 0 1 1 15.99 3',
      weight: 2.3,
      fill: 'M2 23 L3 16 L9 20Z M30 23 L29 16 L23 20Z',
    },
  };

  function crestSvg(kind) {
    const { ink, fill, stroke, weight = 1.8 } = crests[kind] || crests.dock;
    return `<svg class="namiji-crest" viewBox="-2 -2 36 36" aria-hidden="true" style="color:${ink}">
      <path fill="currentColor" d="${fill}"/>
      <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${weight}" d="${stroke}"/>
    </svg>`;
  }

  function drawCrest(ctx, crest) {
    crest.solid ??= new Path2D(crest.fill);
    crest.lines ??= new Path2D(crest.stroke);
    ctx.save();
    ctx.scale(0.94, 0.94);
    ctx.translate(-16, -16);
    ctx.fillStyle = ctx.strokeStyle = crest.ink;
    ctx.lineWidth = crest.weight || 1.8;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.fill(crest.solid);
    ctx.stroke(crest.lines);
    ctx.restore();
  }

  function disc(ctx, radius, fill, edge, width = 1) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  const paints = ['#ef5971','#438fea','#f9b927','#28b78b','#a566bc'];

  function drawWhirlpoolOfferings(ctx, state) {
    const tokens = state.whirlpoolOfferings || [];
    if (!tokens.length) return;
    for (let i = 0; i < tokens.length; i++) {
      const o = tokens[i];
      const angle = i * 0.78 - 0.55;
      const radius = 50 + (i % 3) * 26 + Math.floor(i / 8) * 14;
      const x = 500 + Math.cos(angle) * radius;
      const y = 500 + Math.sin(angle) * radius;
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = '#14384a66';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;
      disc(ctx, 11, o.dark || '#4a2b3d', '#ffffffcc', 1.6);
      ctx.shadowColor = 'transparent';
      ctx.translate(0, -2);
      disc(ctx, 10, paints[o.seat] || o.color || '#e77da2', '#ffffffdd', 1.4);
      disc(ctx, 4.2, '#fff5f8', '#c93b6b', 1.1);
      ctx.restore();
    }
  }

  // Small supersampled pieces shared by the board and dashboard.
  const pieces = new Map();
  function piece(player, kind, neutral = false) {
    const key = `${kind}:${neutral ? 'neutral' : player.color.id}`;
    if (!pieces.has(key)) {
      const marker = kind === 'disc';
      const size = marker ? 32 : 56;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size * 5;
      const ctx = canvas.getContext('2d');
      ctx.scale(5, 5);
      ctx.translate(size / 2, size / 2);
      if (marker) paintDisc(ctx, player.color);
      else paintWasen(ctx, neutral ? null : player.color);
      pieces.set(key, { canvas });
    }
    return pieces.get(key);
  }

  function pieceIcon(player, kind, neutral = false) {
    const sprite = piece(player, kind, neutral);
    sprite.url ??= sprite.canvas.toDataURL();
    return `<img class="namiji-${kind}-icon" alt="" src="${sprite.url}">`;
  }

  function gradient(ctx, x, y, dx, dy, ...colors) {
    const g = ctx.createLinearGradient(x, y, dx, dy);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function ink(ctx, path, fill, stroke, width = 0.5) {
    const shape = typeof path === 'string' ? new Path2D(path) : path;
    if (fill) { ctx.fillStyle = fill; ctx.fill(shape); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(shape); }
  }

  function oval(ctx, x, y, rx, ry, ...style) {
    const path = new Path2D();
    path.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    ink(ctx, path, ...style);
  }

  function kamon(ctx, x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    oval(ctx, 0, 0, 1, 1, null, color, 0.12);
    for (let i = 0; i < 5; i++) {
      oval(ctx, 0, -0.5, 0.24, 0.32, color);
      ctx.rotate(Math.PI * 2 / 5);
    }
    oval(ctx, 0, 0, 0.12, 0.12, color);
    ctx.restore();
  }

  function paintDisc(ctx, { hex, dark, sail }) {
    const gold = gradient(ctx, -9, -5, 9, 6, '#fffbd8', '#cf9141', '#fff4ae', '#cd8530');
    oval(ctx, 0, 2.8, 13.5, 8.9, '#30150e60');
    ink(ctx, 'M-13 -1A13 8.6 0 0 0 13 -1V2A13 8.6 0 0 1 -13 2Z',
      gradient(ctx, -13, 0, 13, 0, dark, hex, hex, dark, hex, dark), '#291822', 0.65);
    oval(ctx, 0, -1, 13, 8.6, gradient(ctx, -4, -10, 2, 8, sail, hex, hex, dark), dark, 0.7);
    oval(ctx, 0, -1, 12.6, 8.25, null, '#fff3bf99', 0.35);
    oval(ctx, 0, -1, 10.4, 6.7, null, gold, 0.7);
    oval(ctx, 0, -1, 9.2, 5.9, null, gold, 0.25);
    ctx.translate(0, -1);
    ctx.scale(1, 0.68);
    kamon(ctx, 0, 0, 5.6, gold);
    ink(ctx, 'M-11 -3Q-8 -12 5 -10Q-6 -9 -11 -3', '#ffffffa8');
  }

  function drawScores(ctx, state) {
    const stacks = new Map();
    for (const p of state.players) {
      const score = state.scores?.[p.seat]?.total ?? NamijiRules.visibleScore(p);
      const mark = (score % 100 + 100) % 100;
      if (!stacks.has(mark)) stacks.set(mark, []);
      stacks.get(mark).push(p);
    }
    for (const [mark, stack] of stacks) {
      const [x, y] = scorePoint(mark);
      // Center the complete silhouette, including the four exposed rims at five players.
      const base = y + (stack.length - 1) * 1.55 - 0.8;
      oval(ctx, x + 0.5, base + 4.2, 16.5, 9.6, '#18334144');
      stack.forEach((p, i) => ctx.drawImage(piece(p, 'disc').canvas, x - 19, base - i * 3.1 - 19, 38, 38));
    }
  }

  function drawStation(ctx, c, state, legal, hovered) {
    ctx.save();
    if (c.harbor) {
      ctx.translate(c.x,c.y);
      ctx.rotate(c.angle + (c.ny < 0 ? Math.PI : 0));
      ctx.font = 'bold 16px Georgia';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#344f62';
      ctx.fillText(c.stop.name,0, c.py < 500 ? 45 : -36);
      if (legal) {
        ctx.fillStyle = hovered ? '#ffe195' : '#fff1c2';
        ctx.fillRect(-84,-30,168,60);
      }
      const half = (NamijiRules.boats(state).length - 1) / 2;
      for (let i = -half; i <= half; i++) {
        ctx.fillStyle = c.stop.kind === 'dock' ? '#e44930' : '#be8053';
        ctx.fillRect(i*34-5,-24,10,48);
        ctx.fillStyle = '#ffffff80';
        ctx.fillRect(i*34-4,-23,2,45);
        ctx.fillRect(i*34-2,16,4,4);
      }
    } else {
      const crest = crests[c.stop.kind];
      const positions = [c];
      if (state.doubleStopsEnabled && c.stop.double) positions.push(secondarySlotPos(c));
      const occupied = NamijiRules.occupantsAt(state,c.index).length;
      for (const [slot, pos] of positions.entries()) {
        ctx.save();
        ctx.strokeStyle = '#399697';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([3,4]);
        ctx.beginPath();
        ctx.moveTo(c.px,c.py);
        ctx.lineTo(pos.x,pos.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.translate(c.px,c.py);
        disc(ctx,3,'white','#399697',2);
        ctx.translate(pos.x-c.px,pos.y-c.py);
        if (legal && occupied === slot) disc(ctx,20,'#fff3c4',hovered ? '#d97815' : '#efb732',3);
        disc(ctx,18,crest.ink+'20',crest.ink,2);
        ctx.scale(0.87,0.87);
        drawCrest(ctx,crest);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function paintWasen(ctx, color) {
    const { hex, dark } = color || { hex: '#788c94', dark: '#344555' };
    const timber = color ? '#542c20' : '#38363a';
    const wood = color ? ['#fff0b6', '#db9247', '#965023', '#572e20']
      : ['#eee7d4', '#afa89d', '#736864', '#423d40'];
    const brass = gradient(ctx, 0, 4, 2, 9, '#fff6b7', '#da972c', '#985320');
    const paint = gradient(ctx, -16, 2, 20, 0, dark, hex, hex, dark);
    ctx.lineJoin = ctx.lineCap = 'round';
    const path = (...args) => ink(ctx, ...args);
    const line = (d, stroke, width) => path(d, null, stroke, width);

    // Waterline, reflected light and trailing foam.
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0, '#102431ca');
    shade.addColorStop(1, '#15344400');
    ctx.save();
    ctx.translate(-1, 18);
    ctx.scale(27, 7);
    oval(ctx, 0, 0, 1, 1, shade);
    ctx.restore();
    line('M-26 13Q-6 18 21 12Q7 21 -25 23M-20 20Q-8 21 7 18', '#f4ffffce', 1);
    line('M-24 17L-13 18M-9 24Q8 22 14 18', '#cff7ff', 0.6);

    // Hinoki strakes, painted sheer and open foredeck.
    path('M-23 7Q-5 16 25 3Q20 14 10 18Q-6 22 -18 16Z', gradient(ctx, 0, 10, 1, 20, ...wood), timber, 1.2);
    line('M-19 14Q1 22 19 12', wood[0], 0.55);
    path('M-22 9Q0 17 24 5L21 10Q1 21 -20 13Z', paint, dark);
    path('M-23 7Q-10 1 25 3Q6 18 -23 7', gradient(ctx, 0, 4, 0, 12, ...wood), timber, 1.2);
    line('M-20 7Q-7 10 20 5M-17 8Q-3 12 16 7', timber, 0.45);
    for (const x of [-15, -9, -3, 4, 11]) {
      line(`M${x} 5l4 ${x > 8 ? 3 : 5}`, timber, 1.9);
      line(`M${x} 5l4 ${x > 8 ? 3 : 5}`, wood[0], 1);
    }
    line('M-23 7Q4 18 25 3', '#2d1d20', 1.7);
    line('M-23 6.6Q4 17.6 25 2.6', wood[0], 0.65);
    path('M19 6L26 1L24 7L20 10Z', brass, timber, 0.7);
    line('M21 6L24 4', '#fff7c2', 0.8);

    // Spar, stays, split pennant and stern lantern.
    line('M-20 6L-4 -20L22 4', timber, 0.65);
    path('M-5 9L-5 -23H-3.7L-2 9Z', wood[1], timber, 0.75);
    path('M-5 -23C-10 -25 -13 -21 -22 -24L-18 -21L-21 -19C-14 -17 -11 -21 -5 -19Z', hex, dark, 0.75);
    oval(ctx, -4.3, -24, 1.4, 1.5, '#ffd56b', timber);
    line('M-18 7V-4H-14', timber, 1);
    oval(ctx, -16, 1, 2.4, 3.3, gradient(ctx, -18, 0, -14, 0, '#d95225', '#ffe898', '#ba3820'), timber);
    line('M-17 -2H-15M-17 4H-15', timber, 1);

    // A bowed square sail with a dyed central panel and bamboo ribs.
    const sail = new Path2D('M-14 -17Q-2 -16 10 -20Q19 -9 15 4Q4 9 -12 5Q-9 -6 -14 -17Z');
    ctx.save();
    ctx.clip(sail);
    ink(ctx, sail, gradient(ctx, -12, 0, 17, -4, ...(color
      ? ['#bd8d58', '#fff2cb', '#fffdf0', '#ffebbd', '#c59864']
      : ['#809198', '#dfebeb', '#fff', '#d2ddd9', '#72838b'])));
    path('M-11 -13Q1 -11 16 -17L19 -2Q3 5 -13 1Z', paint);
    for (let i = 0; i < 5; i++) {
      const y = -18 + i * 4.9;
      path(`M-15 ${y}q16 4 33 -4v5q-17 8 -33 4Z`, gradient(ctx, 0, y, 0, y + 5, '#48251544', '#ffffff1a', '#fff8bf33'));
      line(`M-15 ${y}q16 4 33 -4`, '#66381999', 0.53);
      line(`M-15 ${y + 0.5}q16 4 33 -4`, '#fff6d4a8', 0.42);
    }
    kamon(ctx, 2, -5.5, 5.2, '#fff6db');
    ctx.restore();
    ink(ctx, sail, null, timber, 0.95);
    line('M-15 -17Q-2 -16 11 -20', timber, 1.35);
    line('M-14 -17Q-2 -16 10 -20', wood[0], 0.5);
  }

  const hints = {
    line: 'Choose a single fish', net: 'Land a fish pair', trap: 'Draw shrimp and crabs',
    sacred: 'Choose a secret card', offering: 'Float an offering',
    dock: 'Choose your draft order', finish: 'Collect an Early Bird',
  };
  const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);

  // A legal sail never passes a Dock. Bend into the sea lane and back
  // out to the station, sharing the same curve for preview and motion.
  function course(from, to, start, end) {
    const a = { x: from.x, y: from.y };
    const b = start === end ? a : { x: start.px, y: start.py };
    const c = start === end ? to : { x: end.px, y: end.py };
    return t => {
      const u = 1-t;
      const axis = k => u**3*a[k] + 3*u*u*t*b[k] + 3*u*t*t*c[k] + t**3*to[k];
      return { x: axis('x'), y: axis('y') };
    };
  }

  function wake(ctx, path, progress, preview = false) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const p = path(progress*i/48);
      ctx.lineTo(p.x,p.y);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = preview ? '#163e54ac' : '#1e999c99';
    ctx.lineWidth = preview ? 5 : 10;
    ctx.shadowColor = '#baffff';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.setLineDash(preview ? [1,10] : [12,5]);
    ctx.strokeStyle = preview ? '#ffda80' : '#efffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function ripple(ctx, point, radius, opacity) {
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.globalAlpha = opacity;
    disc(ctx, radius, 'transparent', '#248e99', 5);
    disc(ctx, radius, 'transparent', '#fffbe3', 2.5);
    ctx.restore();
  }

  function drawBoat(ctx, x, y, player, isActive, berth, state, lift = 0, heading = 0) {
    const sprite = piece(player, 'boat', player === state.neutral).canvas;
    const size = berth ? 54 : (state.doubleStopsEnabled ? 72 : 86);
    const half = size / 2;
    ctx.save();
    ctx.translate(x, y - lift*7);
    ctx.rotate(heading);
    ctx.scale(1 + lift*.18, 1 + lift*.18);
    if (isActive) {
      ctx.shadowColor = 'rgba(245, 184, 46, 0.92)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.drawImage(sprite, -half, -half, size, size);
    }
    ctx.shadowColor = 'rgba(16, 36, 49, 0.44)';
    ctx.shadowBlur = 7 + lift*14;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4 + lift*12;
    ctx.drawImage(sprite, -half, -half, size, size);
    ctx.restore();
  }

  function create(canvas, { onHover, onSelect } = {}) {
    let coords = buildStopCoords(NamijiRules.ROUTE, false);
    let bgCanvas = null;
    let state = null;
    let canAct = false;
    const targets = new Map();
    const boatVisuals = new Map();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let held = null, hoveredStop = null, animFrame = null;
    let revision;
    const board = new Image();
    board.onload = () => {
      bgCanvas = null;
      schedule();
    };
    board.src = 'assets/namiji/board.webp';

    function ensureBg() {
      if (bgCanvas) return bgCanvas;
      bgCanvas = document.createElement('canvas');
      bgCanvas.width = WIDTH * 2;
      bgCanvas.height = HEIGHT * 2;
      const bctx = bgCanvas.getContext('2d');
      bctx.scale(2, 2);
      paintStaticBackground(bctx, coords, board);
      return bgCanvas;
    }

    function syncSize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const dpr = Math.max(2, window.devicePixelRatio || 1);
      const targetW = Math.ceil(rect.width * dpr);
      const targetH = targetW;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return true;
    }

    // Camera offsets are in viewport units. Render into a fixed DPR backing
    // store, not a CSS-scaled bitmap or a giant offscreen zoom surface.
    const fit = { z: 1, x: 0, y: 0 };
    let view = fit, goal = fit, transition = null;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    function moveCamera(z, x, y, animate = false) {
      goal = { z, x: clamp(x, WIDTH * (1-z), 0), y: clamp(y, HEIGHT * (1-z), 0) };
      transition = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches
        ? { from: view, start: performance.now() } : null;
      if (!transition) view = goal;
      canvas.dataset.zoom = z.toFixed(2);
      handleLeave();
      schedule();
    }
    function zoom(factor, anchor, destination = anchor, animate = false) {
      const z = clamp(goal.z * factor, 1, 2.6);
      moveCamera(z, destination.x - (anchor.x - goal.x) * z / goal.z,
        destination.y - (anchor.y - goal.y) * z / goal.z, animate);
    }
    function camera(action) {
      if (action === 'fit') moveCamera(1, 0, 0, true);
      else if (action === 'boat') {
        const p = targetBoatPos(state, NamijiRules.mover(state));
        const z = Math.max(2.2, goal.z);
        moveCamera(z, 500 - z * p.x, 500 - z * p.y, true);
      } else zoom(action === 'in' ? 1.3 : 1 / 1.3, { x: 500, y: 500 }, undefined, true);
    }

    function targetBoatPos(s, player) {
      const coord = coords[player.stop];
      return boatPosition(coord, player.slot, NamijiRules.boats(s).length);
    }

    function updateState(nextState, nextCanAct) {
      if (nextState.doubleStopsEnabled !== state?.doubleStopsEnabled || coords[1].stop !== NamijiRules.route(nextState)[1]) {
        coords = buildStopCoords(NamijiRules.route(nextState), nextState.doubleStopsEnabled, nextState.clockwise);
        bgCanvas = null;
      }
      state = nextState;
      canAct = nextCanAct && !state.over && ['sail','berth'].includes(state.phase);
      if (revision !== state.revision || !canAct) {
        if (held) release(null);
        handleLeave();
      }
      revision = state.revision;
      const fleet = NamijiRules.boats(state);
      const mover = NamijiRules.mover(state);
      targets.clear();
      const berth = state.phase === 'berth';
      const choices = !canAct ? [] : berth ? state.pending.slots : NamijiRules.legalMoves(state, state.turn);
      for (const key of choices) {
        const c = coords[berth ? mover.stop : key];
        const { kind, name } = c.stop;
        const occupied = NamijiRules.occupantsAt(state,c.index);
        const slot = berth ? key : fleet.findIndex((_,i) => !occupied.some(p => p.slot === i));
        const pos = boatPosition(c, slot, fleet.length);
        targets.set(key, { key, c, kind, x: pos.x, y: pos.y,
          label: berth ? name + ' · Slot ' + (key+1) : c.harbor ? name : NamijiRules.STOP_TYPES[kind].label + ' ' + name,
          hint: berth ? 'Set down your boat' : state.movingNeutral ? 'Block without collecting rewards'
            : hints[kind] || 'Expand your panorama' });
      }
      for (const p of fleet) {
        const to = targetBoatPos(state,p);
        const prev = boatVisuals.get(p.seat);
        if (!prev || prev.count !== fleet.length || prev.stop > p.stop || reduced.matches) {
          boatVisuals.set(p.seat, { x:to.x, y:to.y, to, stop:p.stop, count:fleet.length, heading:0 });
        } else if (distance(prev.to,to) > 1 || prev.stop !== p.stop) {
          // A dragged piece has already covered the sea lane. Only sail
          // the remaining distance, never loop back through its old stop.
          const dropped = prev.drop === p.stop && distance(prev,to) < 95;
          const path = dropped ? course(prev,to,null,null) : course(prev,to,coords[prev.stop],coords[p.stop]);
          Object.assign(prev, { path, to, stop:p.stop, since:performance.now(),
            duration:dropped ? 220 : clamp(350 + distance(prev,to)*.26,350,550), splash:true, dropped, drop:null });
        }
      }
      onHover?.(targets.get(hoveredStop));
      schedule();
    }

    function draw(now = performance.now()) {
      animFrame = null;
      if (!state || !syncSize()) return;
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = canvas.width / WIDTH;
      ctx.scale(scale, scale);

      if (transition) {
        const { from, start } = transition;
        const t = clamp((now - start) / 180, 0, 1);
        const mix = key => goal[key] + (from[key] - goal[key]) * (1-t) ** 3;
        view = { z: mix('z'), x: mix('x'), y: mix('y') };
        if (t === 1) transition = null;
      }
      ctx.translate(view.x, view.y);
      ctx.scale(view.z, view.z);
      if (view.z === 1) ctx.drawImage(ensureBg(), 0, 0, WIDTH, HEIGHT);
      else paintStaticBackground(ctx, coords, board);

      drawWhirlpoolOfferings(ctx, state);
      drawScores(ctx, state);
      const activePlayer = NamijiRules.mover(state);

      const target = targets.get(hoveredStop);
      const origin = targetBoatPos(state,activePlayer);
      const idle = canAct && !reduced.matches;
      const pulse = idle ? Math.sin(now/330) : 0;
      const starting = NamijiRules.boats(state).some(b => b.stop === 0);
      for (const coord of coords) {
        if (coord.index === (starting ? NamijiRules.FINISH_INDEX : 0)) continue;
        const isLegal = state.phase !== 'berth' && targets.has(coord.index);
        drawStation(ctx, coord, state, isLegal, target?.c === coord);
      }
      if (state.phase === 'berth') {
        for (const slot of targets.values()) ripple(ctx,slot,15,.85);
      }
      if (target) {
        ripple(ctx,target,(held ? 42 : 29) + pulse*3,1);
        if (!held) {
          wake(ctx,course(origin,target,coords[activePlayer.stop],target.c),1,true);
          ctx.save();
          ctx.globalAlpha = .38;
          drawBoat(ctx,target.x,target.y,activePlayer,false,target.c.harbor,state);
          ctx.restore();
        }
      }

      let animating = idle;
      const order = NamijiRules.boats(state).slice().sort((a, b) => {
        if (a === activePlayer) return 1;
        if (b === activePlayer) return -1;
        return a.slot - b.slot;
      });
      for (const p of order) {
        const vis = boatVisuals.get(p.seat);
        if (!vis) continue;
        const active = p === activePlayer;
        let lift = 0, angle = 0;
        if (held && active) {
          const dest = target || held.point;
          const c = target?.c || coords[p.stop];
          const follow = reduced.matches ? 1 : .38;
          vis.x += (dest.x-vis.x)*follow;
          vis.y += (dest.y-vis.y)*follow;
          wake(ctx,course(origin,vis,coords[p.stop],c),1);
          angle = Math.atan2(dest.y-origin.y,dest.x-origin.x);
          lift = 1;
        } else if (vis.path) {
          const t = clamp((now-vis.since)/vis.duration,0,1);
          const progress = t*t*(3-2*t);
          Object.assign(vis,vis.path(progress));
          if (vis.dropped) {
            lift = 1-t;
          } else if (vis.splash) {
            ctx.save();
            ctx.globalAlpha = 1-t**4;
            wake(ctx,vis.path,progress);
            ctx.restore();
            const ahead = vis.path(Math.min(1,progress+.04));
            angle = Math.atan2(ahead.y-vis.y,ahead.x-vis.x);
            lift = .45*Math.sin(t*Math.PI);
          }
          if (t === 1) {
            vis.path = null;
            if (vis.splash) vis.arrival = now;
            vis.drop = null;
            vis.dropped = false;
          }
          animating = true;
        }
        if (now-vis.arrival < 380) {
          const t = (now-vis.arrival)/380;
          ripple(ctx,vis,20+t*34,1-t);
          ripple(ctx,vis,14+t*23,1-t);
          animating = true;
        }
        // Keep the side-on wooden sprite upright on westbound legs.
        if (Math.cos(angle) < 0) angle -= Math.sign(angle)*Math.PI;
        if (Math.abs(angle-vis.heading) > Math.PI*.7) angle = -angle;
        vis.heading += (angle-vis.heading)*.22;
        const bob = active && !lift ? pulse*2 : 0;
        drawBoat(ctx,vis.x,vis.y+bob,p,active && !state.over,!lift && coords[p.stop].harbor,state,lift,vis.heading);
      }

      if (target) {
        const c = target;
        const label = c.label + ' · ' + c.hint;
        ctx.save();
        // Keep the tooltip in CSS pixels even on a phone at Fit.
        const size = canvas.clientWidth;
        const ratio = canvas.width / size;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.font = '700 13px system-ui, sans-serif';
        const tw = Math.min(size-12,ctx.measureText(label).width + 46);
        const tx = clamp((c.x * view.z + view.x) * size / WIDTH, tw/2 + 6, size - tw/2 - 6);
        const anchorY = (c.y * view.z + view.y) * size / HEIGHT;
        const gap = 22 + 47 * size * view.z / HEIGHT;
        const ty = clamp(anchorY + (anchorY > size/2 ? -gap : gap), 18, size - 18);
        ctx.fillStyle = 'rgba(13, 27, 42, 0.92)';
        ctx.beginPath();
        ctx.roundRect(tx - tw / 2, ty - 14, tw, 28, 8);
        ctx.fill();
        ctx.strokeStyle = '#deb871';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#fbf7ec';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tx+12, ty + 0.5, tw-44);
        ctx.translate(tx-tw/2+17,ty);
        disc(ctx,11,'#fff5d6','#deb871');
        ctx.scale(.58,.58);
        drawCrest(ctx,crests[c.kind] || crests.dock);
        ctx.restore();
      }

      ctx.restore();

      if (animating || transition) {
        animFrame = requestAnimationFrame(draw);
      }
    }

    function schedule() {
      if (animFrame !== null) return;
      animFrame = requestAnimationFrame(draw);
    }

    function viewportPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        x: ((clientX - rect.left) / rect.width) * WIDTH,
        y: ((clientY - rect.top) / rect.height) * HEIGHT,
      };
    }

    function world(point) {
      return { x:(point.x-view.x)/view.z, y:(point.y-view.y)/view.z };
    }
    function boatAt(point) {
      if (!canAct) return false;
      const p = NamijiRules.mover(state);
      return distance(point,boatVisuals.get(p.seat)) < (coords[p.stop].harbor ? 24 : 31);
    }
    function nearest(point, sailing) {
      let key = null;
      let radius = state.phase === 'berth' ? 25 : sailing ? 70 : 34;
      if (sailing && distance(point,held.origin) < (state.phase === 'berth' ? 15 : 35)) return null;
      for (const t of targets.values()) {
        const d = distance(point,t);
        if (d < radius) {
          key = t.key;
          radius = d;
        }
      }
      if (key === null && state.phase === 'sail') {
        for (const t of targets.values()) {
          if (t.c.harbor && distance(point,t.c) < 68) return t.key;
        }
      }
      return key;
    }
    function hover(key) {
      if (hoveredStop === key) return;
      hoveredStop = key;
      onHover?.(targets.get(key));
      schedule();
    }
    function release(key) {
      const { vis, origin } = held;
      held = null;
      handleLeave();
      const destination = targets.get(key);
      vis.drop = destination?.c.index;
      const quickSail = destination && distance(vis,destination) >= 95;
      vis.path = quickSail ? course(vis,destination,coords[vis.stop],destination.c)
        : course(vis,destination || origin,null,null);
      vis.since = performance.now();
      vis.duration = reduced.matches ? 1 : quickSail ? 420 : 220;
      vis.dropped = !quickSail;
      vis.splash = !!destination;
      schedule();
      if (destination) onSelect?.(key);
    }

    const pointers = new Map();
    let drag = false;
    function gesture() {
      const [a,b = a] = pointers.values();
      return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, distance: Math.hypot(a.x-b.x,a.y-b.y) };
    }
    function handleDown(event) {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      const point = viewportPoint(event.clientX, event.clientY);
      pointers.set(event.pointerId, { ...point, start: point });
      drag = pointers.size > 1;
      if (transition) moveCamera(view.z, view.x, view.y);
      if (drag && held) release(null);
      if (drag) handleLeave();
      else if (boatAt(world(point))) {
        const p = NamijiRules.mover(state);
        const vis = boatVisuals.get(p.seat);
        held = { vis, origin:targetBoatPos(state,p), point:{ x:vis.x, y:vis.y } };
        hover(null);
        canvas.style.cursor = 'grabbing';
        schedule();
      }
    }
    function handleMove(event) {
      const old = pointers.get(event.pointerId);
      if (old) {
        const next = viewportPoint(event.clientX, event.clientY);
        if (!drag && Math.hypot(next.x-old.start.x,next.y-old.start.y) * canvas.clientWidth / WIDTH < 5) return;
        drag = true;
        if (held) {
          held.point = world(next);
          hover(nearest(held.point,true));
          schedule();
          return;
        }
        const before = gesture();
        pointers.set(event.pointerId, next);
        const after = gesture();
        zoom(before.distance ? after.distance / before.distance : 1, before, after);
        return;
      }
      if (event.pointerType === 'touch') return;
      const point = world(viewportPoint(event.clientX,event.clientY));
      const key = nearest(point,false);
      canvas.style.cursor = boatAt(point) ? 'grab' : key !== null ? 'pointer' : '';
      hover(key);
    }
    function handleLeave() {
      canvas.style.cursor = '';
      hover(null);
    }
    function handleUp(event) {
      if (!pointers.delete(event.pointerId)) return;
      const up = event.type === 'pointerup';
      const point = world(viewportPoint(event.clientX,event.clientY));
      if (held) {
        const key = up && (drag || state.phase === 'berth') ? nearest(point,drag) : null;
        release(key);
      } else if (up && !drag) {
        const key = nearest(point,false);
        if (key !== null) onSelect?.(key);
      }
    }
    function wheel(event) {
      if (held) {
        event.preventDefault();
        return;
      }
      if (!event.deltaY || (goal.z === 1 && event.deltaY > 0) || (goal.z === 2.6 && event.deltaY < 0)) return;
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode ? 16 : 1);
      const anchor = viewportPoint(event.clientX, event.clientY);
      zoom(Math.exp(-delta * 0.003), anchor, anchor, true);
    }

    const resizeObs = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => schedule())
      : null;
    resizeObs?.observe(canvas);

    // At Fit only a boat pickup or pinch should claim native scrolling.
    function touchstart(event) {
      if ((held || event.touches.length > 1) && event.cancelable) event.preventDefault();
    }
    const events = { touchstart, pointerdown: handleDown, pointermove: handleMove, pointerup: handleUp,
      pointercancel: handleUp, lostpointercapture: handleUp, pointerleave: handleLeave, wheel };
    for (const [type, fn] of Object.entries(events)) canvas.addEventListener(type, fn, { passive: false });
    canvas.dataset.zoom = '1.00';

    return {
      width: WIDTH,
      height: HEIGHT,
      coords,
      camera,
      update: updateState,
      setHover(idx) {
        hover(idx);
      },
      request: schedule,
      destroy() {
        board.onload = null;
        if (animFrame !== null) cancelAnimationFrame(animFrame);
        animFrame = null;
        resizeObs?.disconnect();
        for (const [type, fn] of Object.entries(events)) canvas.removeEventListener(type, fn);
      },
    };
  }

  globalThis.NamijiCanvas = { WIDTH, HEIGHT, create, buildStopCoords, crestSvg, pieceIcon };
})();
