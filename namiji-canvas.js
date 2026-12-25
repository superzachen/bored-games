// High-DPI Japanese ukiyo-e / watercolor coastal sea route board for Namiji.
(() => {
  const WIDTH = 1360;
  const HEIGHT = 620;

  // March clockwise by distance, not angle: equal angles crowd the two
  // narrow ends of an ellipse. Leave an unsailed channel between the ports.
  const bay = { x: WIDTH / 2, y: 363, rx: 551, ry: 178 };
  const harbors = {
    // Plaque and midpoint of the inlaid mooring row, on the inside shore.
    0:  { plaque: [245, 318], row: [430, 330] },
    8:  { plaque: [599, 239], row: [599, 286] },
    16: { plaque: [1020, 287], row: [976, 334] },
    24: { plaque: [1020, 439], row: [976, 392] },
    32: { plaque: [599, 487], row: [599, 440] },
    40: { plaque: [245, 408], row: [430, 396] },
  };

  function buildStopCoords(route) {
    const { x, y, rx, ry } = bay;
    const step = Math.PI / 512;
    const lengths = [0];
    for (let i = 1; i <= 1024; i++) {
      const mid = (i - 0.5) * step;
      lengths.push(lengths[i - 1] + step * Math.hypot(rx * Math.sin(mid), ry * Math.cos(mid)));
    }
    const portGap = 148;
    const spacing = (lengths.at(-1) - portGap) / (route.length - 1);
    let i = 1;
    return route.map((stop, index) => {
      const distance = portGap / 2 + index * spacing;
      while (lengths[i] < distance) i++;
      const fraction = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
      const angle = Math.PI + (i - 1 + fraction) * step;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const normal = Math.hypot(cos / rx, sin / ry);
      return {
        index, stop, angle, x: x + rx * cos, y: y + ry * sin,
        nx: cos / rx / normal, ny: sin / ry / normal,
      };
    });
  }

  function secondarySlotPos(coord) {
    return { x: coord.x + coord.nx * 51, y: coord.y + coord.ny * 51 };
  }

  function boatPosition(coord, slot, count) {
    const harbor = harbors[coord.index];
    if (harbor) {
      const [x, y] = harbor.row;
      const offset = ((count - 1) / 2 - slot) * 49;
      return { x: x + (coord.index < 20 ? offset : -offset), y };
    }
    return slot === 1 ? secondarySlotPos(coord) : coord;
  }

  function traceRoute(ctx, coords, start, end) {
    ctx.beginPath();
    ctx.ellipse(bay.x, bay.y, bay.rx, bay.ry, 0, coords[start].angle, coords[end].angle);
  }

  function drawCurrents(ctx, coords) {
    // Paired brush strokes just inside the track point along its tangent.
    for (let i = 2; i < coords.length; i += 4) {
      const { x, y, nx, ny } = coords[i];
      ctx.save();
      ctx.translate(x - 41 * nx, y - 41 * ny);
      ctx.rotate(Math.atan2(nx, -ny));
      const wake = new Path2D('M-11 -7 Q-5 -2 0 0 Q-5 2 -11 7 L-6 0 Z M-2 -7 Q6 -2 12 0 Q6 2 -2 7 L4 0 Z');
      ctx.strokeStyle = '#fffdf5cc';
      ctx.lineWidth = 2;
      ctx.stroke(wake);
      ctx.fillStyle = '#306f74';
      ctx.fill(wake);
      ctx.restore();
    }
  }

  function paintStaticBackground(ctx, coords, board) {
    if (board.naturalWidth) {
      ctx.drawImage(board, 0, 0, WIDTH, HEIGHT);
    } else {
      const wash = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      wash.addColorStop(0, '#fffdf8');
      wash.addColorStop(1, '#72caca');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    ctx.strokeStyle = '#ffffff88';
    ctx.lineWidth = 1.5;
    for (const { x, y } of coords) {
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 30, 10, 0, 0, Math.PI);
      ctx.stroke();
    }
    traceRoute(ctx, coords, 0, coords.length - 1);
    ctx.strokeStyle = '#fffdf4';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = '#528e92';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawCurrents(ctx, coords);
  }

  // One 32-unit engraving per station. Solid cuts and hairlines are shared
  // verbatim between the printed canvas pieces and the inline SVG key.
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

  function porcelain(ctx, radius, ink, legal, hovered) {
    if (legal || hovered) {
      const wash = ctx.createRadialGradient(0, 0, radius, 0, 0, radius + 12);
      wash.addColorStop(0, hovered ? '#72bea9' : '#eebd58');
      wash.addColorStop(1, hovered ? '#72bea900' : '#eebd5800');
      disc(ctx, radius + 12, wash, 'transparent');
      disc(ctx, radius + 3, null, hovered ? '#236d61' : '#ac742a', 1.6);
    }
    ctx.save();
    ctx.shadowColor = '#16393766';
    ctx.shadowOffsetY = hovered ? 5 : 3;
    ctx.shadowBlur = 5;
    disc(ctx, radius, '#fdfbf5', '#8c734a', 1.1);
    ctx.restore();
    disc(ctx, radius - 3, null, ink + '80', 1.25);
  }

  function drawHarbor(ctx, coord, state) {
    const { x, y, stop } = coord;
    // Keep each inlay centered beneath its boat as the harbor fills.
    const boats = NamijiRules.occupantsAt(state, coord.index);
    for (const boat of boats) {
      const berth = boatPosition(coord, boat.slot, boats.length);
      ctx.save();
      ctx.translate(berth.x, berth.y);
      disc(ctx, 23, '#fdfbf5cc', '#9e7441', 1.5);
      disc(ctx, 20, '#58958d45', '#7a6047aa');
      ctx.restore();
    }

    ctx.save();
    ctx.font = 'bold 13px Georgia, serif';
    const half = Math.ceil(ctx.measureText(stop.name).width / 2) + 10;
    const [px, py] = harbors[coord.index].plaque;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(px, py);
    ctx.strokeStyle = '#fff9e8';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#ab8547';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.translate(px, py);
    const wood = ctx.createLinearGradient(0, -13, 0, 13);
    wood.addColorStop(0, '#ffe3ae');
    wood.addColorStop(0.5, '#e2b274');
    wood.addColorStop(1, '#ae7440');
    for (const inset of [0, 3]) {
      const w = half - inset, h = 13 - inset;
      ctx.beginPath();
      ctx.moveTo(-w + 5, -h);
      ctx.lineTo(w - 5, -h);
      ctx.lineTo(w, -h + 5);
      ctx.lineTo(w, h - 5);
      ctx.lineTo(w - 5, h);
      ctx.lineTo(-w + 5, h);
      ctx.lineTo(-w, h - 5);
      ctx.lineTo(-w, -h + 5);
      ctx.closePath();
      ctx.fillStyle = inset ? '#fdfbf5' : wood;
      ctx.fill();
      ctx.strokeStyle = inset ? '#c7a364' : '#805b33';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#45331e';
    ctx.fillText(stop.name, 0, 1);
    ctx.restore();
  }

  function drawStation(ctx, coord, state, legal, hovered) {
    const { x, y, stop } = coord;
    const crest = crests[stop.kind] || crests.dock;
    const double = state.doubleStopsEnabled && stop.double;
    const occupied = NamijiRules.occupantsAt(state, coord.index).length;
    const secondOpen = double && legal && occupied === 1;
    if (harbors[coord.index]) drawHarbor(ctx, coord, state);
    if (double) {
      const sec = secondarySlotPos(coord);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(sec.x, sec.y);
      ctx.strokeStyle = '#58827b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#fffaf0';
      ctx.lineWidth = 3;
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(sec.x, sec.y);
      porcelain(ctx, occupied === 2 ? 23 : 12, crest.ink, secondOpen, hovered && secondOpen);
      if (occupied < 2) disc(ctx, 4, crest.ink + '28', crest.ink);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y - (hovered && !occupied ? 3 : legal && !secondOpen ? 1 : 0));
    porcelain(ctx, 24, crest.ink, legal && !secondOpen, hovered && !secondOpen);
    if (!occupied || harbors[coord.index]) drawCrest(ctx, crest);
    ctx.restore();
  }

  // A front-facing carved miniature stays upright throughout the voyage.
  // The outermost points of the prow and finial fit within a 22-unit radius.
  function drawBoat(ctx, x, y, player, isActive) {
    const { hex, dark, sail } = player.color;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = ctx.lineCap = 'round';
    const paint = (d, fill, edge, width = 1) => {
      const path = new Path2D(d);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill(path);
      }
      if (edge) {
        ctx.strokeStyle = edge;
        ctx.lineWidth = width;
        ctx.stroke(path);
      }
    };
    const bevel = (shade, light) => {
      const g = ctx.createLinearGradient(-20, 0, 20, 0);
      g.addColorStop(0, shade);
      g.addColorStop(0.48, light);
      g.addColorStop(1, shade);
      return g;
    };

    if (isActive) disc(ctx, 21.5, '#fce6a4', '#bc8329', 1.6);
    ctx.beginPath();
    ctx.ellipse(0, 14, 17, 6, 0, 0, 2 * Math.PI);
    ctx.fillStyle = '#17494d38';
    ctx.fill();
    ctx.strokeStyle = '#ffffffda';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Hinoki keel, enamel strake, then the inset planked deck.
    const rim = '#57351f';
    ctx.save();
    ctx.shadowColor = '#133c4277';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 3;
    paint('M-20 6 Q0 1 20 6 Q17 14 10 17 Q0 19 -10 17 Q-17 14 -20 6Z',
      bevel('#94502a', '#ffce81'), rim, 1.4);
    ctx.restore();
    paint('M-19 8 Q0 13 19 8 L15 13 Q0 18 -15 13Z', bevel(dark, hex), dark, 0.8);
    paint('M-20 5 Q0 1 20 5 Q0 15 -20 5Z', bevel('#c08244', '#ffe4ab'), rim, 1.4);
    paint('M-13 5 L-11 7 M-8 5 L-7 8 M-3 5 V9 M3 5 V9 M8 5 L7 8 M13 5 L11 7', null, '#996035', 0.75);

    // Lacquered yard and round brass mast cap above a bowed square sail.
    paint('M-16 5 L-11 -14 M16 5 L11 -14', null, '#805938', 0.9);
    paint('M0 -19 V7 M-13 -15 H13', null, rim, 2);
    paint('M-11 -15 Q0 -14 11 -15 Q15 -6 11 3 Q0 1 -11 3 Q-15 -6 -11 -15Z',
      bevel('#dbbf92', sail), dark, 1.2);
    paint('M-9 -12 Q-11 -6 -9 1 M9 -12 Q11 -6 9 1', null, '#af864d70', 0.8);
    paint('M-11 -15 Q0 -14 11 -15 L12 -12 Q0 -11 -12 -12Z', hex);
    paint('M-11 1 Q0 -1 11 1', null, hex, 1.5);
    ctx.save();
    ctx.translate(0, -18.5);
    disc(ctx, 1.9, '#ecc16a', rim);
    ctx.restore();
    ctx.translate(0, -6);
    disc(ctx, 5.8, hex, dark, 0.8);
    ctx.fillStyle = '#fffdf5';
    ctx.font = 'bold 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.seat + 1), 0, 0.6);
    ctx.restore();
  }

  function create(canvas, { onHover, onSelect } = {}) {
    const coords = buildStopCoords(NamijiRules.ROUTE);
    let bgCanvas = null;
    let state = null;
    let canAct = false;
    let legalSet = new Set();
    let hoveredStop = null;
    let animFrame = null;
    let boatVisuals = new Map(); // seat -> { x, y, fromX, fromY, toX, toY, t0 }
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
      const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      // Integral multiples of 68:31 keep both backing-store axes at one scale.
      const units = Math.ceil(rect.width * dpr / 68);
      const targetW = units * 68;
      const targetH = units * 31;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return true;
    }

    function targetBoatPos(s, player) {
      const coord = coords[player.stop];
      const occ = NamijiRules.occupantsAt(s, player.stop);
      return boatPosition(coord, player.slot, occ.length);
    }

    function updateState(nextState, nextCanAct) {
      const prevState = state;
      state = nextState;
      canAct = Boolean(nextCanAct);
      const legal = canAct && state && state.phase === 'sail' && !state.over
        ? NamijiRules.legalMoves(state, state.turn)
        : [];
      legalSet = new Set(legal);
      if (hoveredStop !== null && !legalSet.has(hoveredStop)) {
        // Still allow hovering any stop for inspection
      }

      if (state) {
        const now = performance.now();
        const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        for (const p of state.players) {
          const target = targetBoatPos(state, p);
          const prev = boatVisuals.get(p.seat);
          if (!prev || !prevState || prevState.playerCount !== state.playerCount || reduced) {
            boatVisuals.set(p.seat, { x: target.x, y: target.y, fromX: target.x, fromY: target.y, toX: target.x, toY: target.y, t0: 0 });
          } else if (Math.hypot(target.x - prev.toX, target.y - prev.toY) > 2) {
            boatVisuals.set(p.seat, {
              x: prev.x,
              y: prev.y,
              fromX: prev.x,
              fromY: prev.y,
              toX: target.x,
              toY: target.y,
              t0: now,
            });
          }
        }
      }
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

      ctx.drawImage(ensureBg(), 0, 0, WIDTH, HEIGHT);

      const activePlayer = state.players[state.turn];

      // Preview sailing wake when hovering a legal destination
      if (canAct && hoveredStop !== null && legalSet.has(hoveredStop) && activePlayer) {
        const startIdx = activePlayer.stop;
        ctx.save();
        traceRoute(ctx, coords, startIdx, hoveredStop);
        ctx.strokeStyle = '#e5bb69';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw all 41 stops
      for (const coord of coords) {
        const isLegal = legalSet.has(coord.index);
        const isHovered = hoveredStop === coord.index;
        drawStation(ctx, coord, state, isLegal, isHovered);
      }

      // Update & draw boats (active boat drawn last so it stands out)
      let animating = false;
      const order = state.players.slice().sort((a, b) => {
        if (a.seat === state.turn) return 1;
        if (b.seat === state.turn) return -1;
        return a.slot - b.slot;
      });
      for (const p of order) {
        const vis = boatVisuals.get(p.seat);
        if (!vis) continue;
        if (vis.t0 > 0) {
          const elapsed = (now - vis.t0) / 360;
          if (elapsed >= 1) {
            vis.x = vis.toX;
            vis.y = vis.toY;
            vis.t0 = 0;
          } else {
            const ease = 1 - Math.pow(1 - elapsed, 3);
            vis.x = vis.fromX + (vis.toX - vis.fromX) * ease;
            vis.y = vis.fromY + (vis.toY - vis.fromY) * ease;
            animating = true;
          }
        }
        drawBoat(ctx, vis.x, vis.y, p, !state.over && p.seat === state.turn);
      }

      // Hover tooltip pill near hovered stop
      if (hoveredStop !== null) {
        const c = coords[hoveredStop];
        const spec = NamijiRules.STOP_TYPES[c.stop.kind];
        const label = `${c.stop.name} · ${spec.label}${legalSet.has(hoveredStop) ? ' (Sail here)' : ''}`;
        ctx.save();
        ctx.font = '700 12px system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 20;
        const tx = Math.max(tw / 2 + 12, Math.min(WIDTH - tw / 2 - 12, c.x));
        const ty = c.y > 300 ? c.y - 48 : c.y + 48;
        ctx.fillStyle = 'rgba(13, 27, 42, 0.92)';
        ctx.beginPath();
        ctx.roundRect(tx - tw / 2, ty - 14, tw, 28, 8);
        ctx.fill();
        ctx.strokeStyle = legalSet.has(hoveredStop) ? '#deb871' : 'rgba(243, 233, 210, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#fbf7ec';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tx, ty + 0.5);
        ctx.restore();
      }

      ctx.restore();

      if (animating) {
        animFrame = requestAnimationFrame(draw);
      }
    }

    function schedule() {
      if (animFrame !== null) return;
      animFrame = requestAnimationFrame(draw);
    }

    function pointToLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        x: ((clientX - rect.left) / rect.width) * WIDTH,
        y: ((clientY - rect.top) / rect.height) * HEIGHT,
      };
    }

    function stopAtPoint(clientX, clientY) {
      const pt = pointToLogical(clientX, clientY);
      if (!pt) return null;
      let best = null;
      let bestDist = 34;
      for (const c of coords) {
        const plaque = harbors[c.index]?.plaque;
        if (plaque && Math.abs(pt.x - plaque[0]) < 48 && Math.abs(pt.y - plaque[1]) < 14) return c.index;
        const d1 = Math.hypot(pt.x - c.x, pt.y - c.y);
        if (d1 < bestDist) {
          bestDist = d1;
          best = c.index;
        }
        if (state && state.doubleStopsEnabled && c.stop.double) {
          const sec = secondarySlotPos(c);
          const d2 = Math.hypot(pt.x - sec.x, pt.y - sec.y);
          if (d2 < bestDist) {
            bestDist = d2;
            best = c.index;
          }
        }
      }
      return best;
    }

    function handleMove(event) {
      const idx = stopAtPoint(event.clientX, event.clientY);
      if (idx !== hoveredStop) {
        hoveredStop = idx;
        canvas.style.cursor = idx !== null && legalSet.has(idx) ? 'pointer' : 'default';
        onHover?.(idx);
        schedule();
      }
    }

    function handleLeave() {
      if (hoveredStop !== null) {
        hoveredStop = null;
        canvas.style.cursor = 'default';
        onHover?.(null);
        schedule();
      }
    }

    function handleClick(event) {
      const idx = stopAtPoint(event.clientX, event.clientY);
      if (idx !== null && legalSet.has(idx)) {
        onSelect?.(idx);
      }
    }

    const resizeObs = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => schedule())
      : null;
    resizeObs?.observe(canvas);

    canvas.addEventListener('pointermove', handleMove);
    canvas.addEventListener('pointerleave', handleLeave);
    canvas.addEventListener('click', handleClick);

    return {
      width: WIDTH,
      height: HEIGHT,
      coords,
      update: updateState,
      setHover(idx) {
        if (hoveredStop !== idx) {
          hoveredStop = idx;
          schedule();
        }
      },
      request: schedule,
      destroy() {
        board.onload = null;
        if (animFrame !== null) cancelAnimationFrame(animFrame);
        animFrame = null;
        resizeObs?.disconnect();
        canvas.removeEventListener('pointermove', handleMove);
        canvas.removeEventListener('pointerleave', handleLeave);
        canvas.removeEventListener('click', handleClick);
      },
    };
  }

  globalThis.NamijiCanvas = { WIDTH, HEIGHT, create, buildStopCoords, crestSvg };
})();
