// High-DPI Japanese ukiyo-e / watercolor coastal sea route board for Namiji.
(() => {
  const WIDTH = 1360;
  const HEIGHT = 620;

  function buildStopCoords(route) {
    // Follow the painted bay, keeping the cliffs and mountain clear.
    const points = [
      [103,400],[163,386],[215,352],[253,303],[287,251],[335,214],[393,199],[454,205],
      [516,222],[573,244],[632,253],[693,246],[750,223],[805,198],[865,187],[925,198],
      [975,236],[1007,289],[1042,339],[1096,372],[1157,383],[1217,401],[1250,449],[1206,491],
      [1145,501],[1085,492],[1027,474],[969,454],[909,443],[848,446],[790,466],[735,492],
      [676,509],[615,512],[555,501],[497,479],[439,460],[378,456],[318,468],[262,493],[205,517],
    ];
    return route.map((stop, index) => {
      const [x, y] = points[index];
      // Fan the second berths outward around the tight eastern turn.
      if (index === 21) return { index, stop, x, y, nx: 0.6, ny: -0.8 };
      if (index === 22) return { index, stop, x, y, nx: 1, ny: 0 };
      return { index, stop, x, y, nx: 0, ny: Math.sign(22 - index) };
    });
  }

  function secondarySlotPos(coord) {
    return {
      x: coord.x + coord.nx * 41,
      y: coord.y + coord.ny * 41,
    };
  }

  function boatPosition(coord, slot, totalAtStop, stopKind) {
    if (stopKind === 'start' || stopKind === 'dock' || stopKind === 'finish') {
      // Arrange up to 5 moored boats neatly at the harbor/dock berth.
      // Slot 0 = front-most arrival; higher slot = further back (departs first).
      const count = Math.max(1, totalAtStop);
      const offset = (slot - (count - 1) / 2) * 34;
      const isTop = coord.index < 20;
      const dir = isTop ? -1 : 1; // higher slot sits slightly further back along approach
      return {
        x: coord.x + offset * dir,
        y: coord.y + (isTop ? -54 : 54) + (slot % 2 === 0 ? -4 : 5),
      };
    }
    if (slot === 1) {
      const sec = secondarySlotPos(coord);
      return { x: sec.x, y: sec.y - 2 };
    }
    return { x: coord.x, y: coord.y - 2 };
  }

  function traceRoute(ctx, coords, start, end) {
    ctx.beginPath();
    ctx.moveTo(coords[start].x, coords[start].y);
    for (let i = start; i < end; i++) {
      const a = coords[i], b = coords[i + 1];
      const prev = coords[i - 1] || a, next = coords[i + 2] || b;
      ctx.bezierCurveTo(a.x + (b.x - prev.x) / 6, a.y + (b.y - prev.y) / 6,
        b.x - (next.x - a.x) / 6, b.y - (next.y - a.y) / 6, b.x, b.y);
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
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = '#429ca7';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  function drawStopIcon(ctx, kind, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#fbf7ec';
    ctx.fillStyle = '#fbf7ec';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (kind === 'line') {
      // Fishing hook
      ctx.beginPath();
      ctx.moveTo(3, -r * 0.55);
      ctx.lineTo(3, r * 0.22);
      ctx.arc(-1.5, r * 0.22, 4.5, 0, Math.PI, false);
      ctx.lineTo(-6, -r * 0.05);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -r * 0.05);
      ctx.lineTo(-2.5, r * 0.08);
      ctx.stroke();
    } else if (kind === 'net') {
      // Cross-hatched fishing net diamond
      const s = r * 0.48;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.5);
      ctx.lineTo(s * 0.5, s * 0.5);
      ctx.moveTo(s * 0.5, -s * 0.5);
      ctx.lineTo(-s * 0.5, s * 0.5);
      ctx.stroke();
    } else if (kind === 'trap') {
      // Stylized curled shrimp silhouette
      ctx.beginPath();
      ctx.arc(0, 1, r * 0.36, Math.PI * 0.85, Math.PI * 2.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-4.5, -3.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-6, -5);
      ctx.lineTo(-9, -8);
      ctx.moveTo(-5, -6);
      ctx.lineTo(-7, -9);
      ctx.stroke();
    } else if (kind === 'dolphin') {
      ctx.fill(new Path2D('M-8 4 Q-6 -3 -3 -4 L-4 -8 Q0 -8 2 -5 Q7 -5 9 0 L12 2 Q9 3 6 1 Q3 -1 1 0 L2 4 L-2 1 Q-5 2 -6 5 L-5 9 L-9 6 L-12 6 Z'));
    } else if (kind === 'octopus') {
      // Octopus dome + tentacles
      ctx.beginPath();
      ctx.arc(0, -3, 5.2, Math.PI, Math.PI * 2);
      ctx.lineTo(5.2, 1);
      ctx.lineTo(-5.2, 1);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.5;
      for (const dx of [-5, -1.7, 1.7, 5]) {
        ctx.beginPath();
        ctx.moveTo(dx * 0.7, 1);
        ctx.quadraticCurveTo(dx * 1.15, 5, dx * 0.9, 8);
        ctx.stroke();
      }
    } else if (kind === 'whale') {
      ctx.fill(new Path2D('M-3 7 Q-1 2 -6 0 Q-10 -1 -11 -7 Q-4 -8 0 -3 Q4 -8 11 -7 Q10 -1 6 0 Q1 2 3 7 Z'));
    } else if (kind === 'sacred') {
      // Vermilion-accented Torii gate
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.quadraticCurveTo(0, -4, 9, -6);
      ctx.moveTo(-7, -2);
      ctx.lineTo(7, -2);
      ctx.moveTo(-4.5, -5);
      ctx.lineTo(-5, 7);
      ctx.moveTo(4.5, -5);
      ctx.lineTo(5, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHarborNode(ctx, coord, isLegal, isHovered, stop) {
    const { x, y } = coord;
    const isTop = coord.index < 20;
    ctx.save();

    if (isLegal) {
      ctx.beginPath();
      ctx.roundRect(x - 30, y - 22, 60, 44, 12);
      ctx.fillStyle = isHovered ? 'rgba(253, 224, 71, 0.34)' : 'rgba(250, 204, 21, 0.22)';
      ctx.fill();
      ctx.strokeStyle = isHovered ? '#fef08a' : '#facc15';
      ctx.lineWidth = isHovered ? 3 : 2.2;
      ctx.stroke();
    }

    // Wooden pier badge
    ctx.beginPath();
    ctx.roundRect(x - 24, y - 16, 48, 32, 9);
    const grad = ctx.createLinearGradient(x, y - 16, x, y + 16);
    if (stop.kind === 'start') {
      grad.addColorStop(0, '#a17548');
      grad.addColorStop(1, '#6b4728');
    } else if (stop.kind === 'finish') {
      grad.addColorStop(0, '#b54a3a');
      grad.addColorStop(1, '#7a2c22');
    } else {
      grad.addColorStop(0, '#8d6640');
      grad.addColorStop(1, '#593d24');
    }
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = isLegal ? '#fde047' : '#f2e5c6';
    ctx.lineWidth = isLegal ? 2.4 : 1.8;
    ctx.stroke();

    ctx.fillStyle = '#edbb73';
    for (const dx of [-21, 17]) {
      ctx.fillRect(x + dx, y - 19, 4, 38);
      ctx.strokeStyle = '#785130';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + dx, y - 19, 4, 38);
    }
    ctx.fillStyle = '#fbf7ec';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (stop.kind === 'start') {
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.fillText('START', x, y + 0.5);
    } else if (stop.kind === 'finish') {
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.fillText('EDO', x, y + 0.5);
    } else {
      const numerals = ['I', 'II', 'III', 'IV'];
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.fillText('DOCK', x, y - 4.5);
      ctx.font = '800 11px Georgia, serif';
      ctx.fillText(numerals[stop.dockIndex] || '', x, y + 7);
    }

    // Parchment name ribbon slightly below/above pier
    const labelY = isTop ? y + 29 : y - 29;
    ctx.font = '700 10px system-ui, sans-serif';
    const tw = ctx.measureText(stop.name).width + 12;
    ctx.fillStyle = 'rgba(246, 238, 217, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, labelY - 8, tw, 16, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 65, 38, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#2d2116';
    ctx.fillText(stop.name, x, labelY + 0.5);

    ctx.restore();
  }

  function drawRegularStop(ctx, coord, state, isLegal, isHovered, pulse) {
    const stop = coord.stop;
    const spec = NamijiRules.STOP_TYPES[stop.kind];
    const r = 21;
    const occ = NamijiRules.occupantsAt(state, coord.index);
    const hasDouble = state.doubleStopsEnabled && stop.double;

    ctx.save();

    // Draw secondary double-stop buoy in 4-5p games
    if (hasDouble) {
      const sec = secondarySlotPos(coord);
      ctx.beginPath();
      ctx.moveTo(coord.x, coord.y);
      ctx.lineTo(sec.x, sec.y);
      ctx.strokeStyle = 'rgba(245, 237, 216, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      const secOpen = occ.length === 1 && isLegal;
      if (secOpen) {
        ctx.beginPath();
        ctx.arc(sec.x, sec.y, 16 + pulse * 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(sec.x, sec.y, 13.5, 0, Math.PI * 2);
      ctx.fillStyle = spec.color;
      ctx.fill();
      ctx.strokeStyle = secOpen ? '#fde047' : 'rgba(248, 241, 224, 0.85)';
      ctx.lineWidth = secOpen ? 2.4 : 1.6;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×2', sec.x, sec.y + 0.5);
    }

    // Pulse glow for legal destinations
    if (isLegal) {
      ctx.beginPath();
      ctx.arc(coord.x, coord.y, r + 5 + pulse * 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isHovered ? 'rgba(254, 240, 138, 0.38)' : 'rgba(250, 204, 21, 0.24)';
      ctx.fill();
      ctx.shadowColor = '#ffae00';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = isHovered ? '#c84231' : '#cb8110';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Stop drop shadow
    ctx.beginPath();
    ctx.arc(coord.x, coord.y + 2, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(5, 18, 32, 0.42)';
    ctx.fill();

    // Main circular buoy medallion
    ctx.beginPath();
    ctx.arc(coord.x, coord.y, r, 0, Math.PI * 2);
    ctx.fillStyle = spec.color;
    ctx.fill();
    const glaze = ctx.createLinearGradient(0, coord.y - r, 0, coord.y + r);
    glaze.addColorStop(0, '#ffffff3b');
    glaze.addColorStop(1, '#10284455');
    ctx.fillStyle = glaze;
    ctx.fill();
    ctx.strokeStyle = '#fffdf4';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner parchment ring
    ctx.beginPath();
    ctx.arc(coord.x, coord.y, r - 3.2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.translate(coord.x, coord.y);
    ctx.scale(1.3, 1.3);
    drawStopIcon(ctx, stop.kind, 0, 0, 17);
    ctx.restore();
  }

  function drawBoat(ctx, x, y, player, isActive, facingLeft) {
    ctx.save();
    ctx.translate(x, y);

    // Subtle water ripple under boat
    ctx.beginPath();
    ctx.ellipse(0, 9, 17, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? 'rgba(253, 224, 71, 0.36)' : 'rgba(232, 245, 250, 0.22)';
    ctx.fill();

    if (isActive) {
      ctx.beginPath();
      ctx.ellipse(0, 9, 20, 7.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.save();
    if (facingLeft) ctx.scale(-1, 1);

    // Wooden hull (traditional Japanese wasen fishing boat)
    ctx.scale(1.18, 1.18);
    const paint = (path, fill, stroke = '#52351f') => {
      const shape = new Path2D(path);
      ctx.fillStyle = fill;
      ctx.fill(shape);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = stroke;
      ctx.stroke(shape);
    };
    ctx.shadowColor = '#14384988';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;
    paint('M-18 -2 Q0 4 20 -4 L11 8 Q0 11 -12 7 Z', '#b96c37');
    ctx.shadowBlur = ctx.shadowOffsetY = 0;
    paint('M-17 -2 Q0 3 19 -4 L16 0 Q0 7 -15 1Z', '#ffda89');
    paint('M-3 0 V-25 H-1 V0Z', '#714528');
    paint('M-3 -24 L-17 -22 L-12 -19 L-16 -16 L-3 -17Z', player.color.hex, player.color.dark);
    paint('M-1 -22 Q14 -19 13 -3 L-1 -2Z', player.color.sail, player.color.dark);
    paint('M-1 -22 Q12 -19 13 -4 L10 -4 Q10 -16 -1 -19Z', player.color.hex, player.color.hex);
    paint('M-5 -14 L-14 -3 H-5Z', player.color.hex, player.color.dark);
    ctx.restore();

    // Seat badge on sail (always upright, never mirrored)
    ctx.fillStyle = player.color.dark;
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.seat + 1), facingLeft ? -5 : 5, -11);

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
    let startTime = performance.now();
    let boatVisuals = new Map(); // seat -> { x, y, fromX, fromY, toX, toY, t0 }
    let dpr = 1;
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
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return true;
    }

    function targetBoatPos(s, player) {
      const coord = coords[player.stop];
      const occ = NamijiRules.occupantsAt(s, player.stop);
      return boatPosition(coord, player.slot, occ.length, coord.stop.kind);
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
      ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);

      ctx.drawImage(ensureBg(), 0, 0, WIDTH, HEIGHT);

      const pulse = 0.5 + 0.5 * Math.sin((now - startTime) / 360);
      const activePlayer = state.players[state.turn];

      // Preview sailing wake when hovering a legal destination
      if (canAct && hoveredStop !== null && legalSet.has(hoveredStop) && activePlayer) {
        const startIdx = activePlayer.stop;
        ctx.save();
        traceRoute(ctx, coords, startIdx, hoveredStop);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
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
        const k = coord.stop.kind;
        if (k === 'start' || k === 'dock' || k === 'finish') {
          drawHarborNode(ctx, coord, isLegal, isHovered, coord.stop);
        } else {
          drawRegularStop(ctx, coord, state, isLegal, isHovered, pulse);
        }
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
        const facingLeft = p.stop >= 22;
        drawBoat(ctx, vis.x, vis.y, p, !state.over && p.seat === state.turn, facingLeft);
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
        ctx.strokeStyle = legalSet.has(hoveredStop) ? '#fde047' : 'rgba(243, 233, 210, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#fbf7ec';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, tx, ty + 0.5);
        ctx.restore();
      }

      ctx.restore();

      if (animating || (canAct && legalSet.size > 0)) {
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

  globalThis.NamijiCanvas = { WIDTH, HEIGHT, create, buildStopCoords };
})();
