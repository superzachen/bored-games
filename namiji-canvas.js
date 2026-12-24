// High-DPI Japanese ukiyo-e / watercolor coastal sea route board for Namiji.
(() => {
  const WIDTH = 1360;
  const HEIGHT = 620;

  function buildStopCoords(route) {
    const coords = [];
    const leftX = 96;
    const rightX = 1226;
    const topCount = 20; // indices 0..19 (left -> right)
    const botCount = 20; // indices 21..40 (right -> left)

    for (let i = 0; i < route.length; i++) {
      let x, y, nx = 0, ny = 1;
      if (i < topCount) {
        const t = i / (topCount - 1);
        x = leftX + t * (rightX - leftX);
        y = 188 + Math.sin(t * Math.PI * 3.0 - 0.35) * 24;
        // Secondary double-stop offset sits slightly seaward (below upper sweep)
        nx = 0;
        ny = 1;
      } else if (i === topCount) {
        x = 1282;
        y = 310;
        nx = -1;
        ny = 0;
      } else {
        const j = i - (topCount + 1); // 0..19
        const t = j / (botCount - 1);
        x = rightX - t * (rightX - leftX);
        y = 446 + Math.sin(t * Math.PI * 3.0 + 0.5) * 24;
        // Secondary double-stop offset sits seaward (above lower sweep)
        nx = 0;
        ny = -1;
      }
      coords.push({ index: i, x, y, nx, ny, stop: route[i] });
    }
    return coords;
  }

  function secondarySlotPos(coord) {
    return {
      x: coord.x + coord.nx * 36,
      y: coord.y + coord.ny * 36,
    };
  }

  function boatPosition(coord, slot, totalAtStop, stopKind) {
    if (stopKind === 'start' || stopKind === 'dock' || stopKind === 'finish') {
      // Arrange up to 5 moored boats neatly at the harbor/dock berth.
      // Slot 0 = front-most arrival; higher slot = further back (departs first).
      const count = Math.max(1, totalAtStop);
      const spread = Math.min(20, 74 / Math.max(1, count));
      const offset = (slot - (count - 1) / 2) * spread;
      const isTop = coord.index < 20;
      const dir = isTop ? -1 : 1; // higher slot sits slightly further back along approach
      return {
        x: coord.x + offset * 0.72 * dir,
        y: coord.y + (isTop ? -44 : 44) + (slot % 2 === 0 ? -4 : 5),
      };
    }
    if (slot === 1) {
      const sec = secondarySlotPos(coord);
      return { x: sec.x, y: sec.y - 2 };
    }
    return { x: coord.x, y: coord.y - 2 };
  }

  function drawSeigaiha(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 238, 245, 0.08)';
    ctx.lineWidth = 1.1;
    const stepX = 56;
    const stepY = 26;
    for (let row = 3; row < Math.ceil(h / stepY) + 1; row++) {
      const cy = row * stepY;
      const shift = (row % 2) * (stepX / 2);
      for (let col = -1; col < Math.ceil(w / stepX) + 2; col++) {
        const cx = col * stepX + shift;
        for (const r of [24, 17, 10]) {
          ctx.beginPath();
          ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawPine(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#2d4a44';
    ctx.fillRect(-1.8, -6, 3.6, 10);
    ctx.fillStyle = '#24483f';
    const tiers = [
      { y: -12, rx: 11, ry: 4.5 },
      { y: -18, rx: 8.5, ry: 4 },
      { y: -23, rx: 5.5, ry: 3.2 },
    ];
    for (const t of tiers) {
      ctx.beginPath();
      ctx.ellipse(0, t.y, t.rx, t.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWaveCrest(ctx, x, y, scale, flip = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * flip, scale);
    // Stylized Hokusai wave curl
    ctx.beginPath();
    ctx.moveTo(-46, 12);
    ctx.bezierCurveTo(-24, -14, 14, -22, 32, -6);
    ctx.bezierCurveTo(38, 0, 29, 10, 20, 5);
    ctx.bezierCurveTo(14, 1, 20, -6, 10, -7);
    ctx.bezierCurveTo(-6, -8, -18, 4, -30, 14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(24, 66, 102, 0.42)';
    ctx.fill();

    // Foam edge & droplets
    ctx.strokeStyle = 'rgba(245, 240, 224, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-40, 10);
    ctx.bezierCurveTo(-18, -12, 16, -20, 31, -5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(248, 244, 232, 0.72)';
    for (const [dx, dy, r] of [[35, -9, 2.2], [41, -3, 1.8], [26, -15, 1.7], [38, 3, 1.5]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function paintStaticBackground(ctx, coords) {
    // 1. Deep indigo-to-teal ukiyo-e watercolor sea
    const seaGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    seaGrad.addColorStop(0, '#f3e9d2');
    seaGrad.addColorStop(0.14, '#e9dcc0');
    seaGrad.addColorStop(0.18, '#2b6a82');
    seaGrad.addColorStop(0.45, '#194969');
    seaGrad.addColorStop(0.76, '#143b59');
    seaGrad.addColorStop(0.95, '#1e546d');
    seaGrad.addColorStop(1, '#10314a');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle watercolor depth washes
    const washes = [
      { x: 260, y: 260, r: 280, color: 'rgba(68, 152, 168, 0.14)' },
      { x: 680, y: 330, r: 340, color: 'rgba(15, 42, 74, 0.22)' },
      { x: 1120, y: 290, r: 290, color: 'rgba(56, 138, 156, 0.15)' },
      { x: 450, y: 510, r: 250, color: 'rgba(72, 154, 158, 0.12)' },
    ];
    for (const w of washes) {
      const g = ctx.createRadialGradient(w.x, w.y, 10, w.x, w.y, w.r);
      g.addColorStop(0, w.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    drawSeigaiha(ctx, WIDTH, HEIGHT);

    // 2. Warm parchment sky & distant Mt. Fuji along top edge
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 128);
    skyGrad.addColorStop(0, '#f5ebd3');
    skyGrad.addColorStop(0.7, '#ebd9b8');
    skyGrad.addColorStop(1, '#d8c59e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WIDTH, 118);

    // Rising crimson-vermilion sun behind mist
    ctx.save();
    const sunGrad = ctx.createRadialGradient(990, 62, 6, 990, 62, 54);
    sunGrad.addColorStop(0, 'rgba(217, 78, 60, 0.72)');
    sunGrad.addColorStop(0.55, 'rgba(217, 78, 60, 0.45)');
    sunGrad.addColorStop(1, 'rgba(217, 78, 60, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(990, 62, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mt. Fuji woodblock silhouette
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(540, 114);
    ctx.quadraticCurveTo(648, 82, 682, 26);
    ctx.lineTo(718, 26);
    ctx.quadraticCurveTo(752, 82, 864, 114);
    ctx.closePath();
    const fujiGrad = ctx.createLinearGradient(700, 24, 700, 114);
    fujiGrad.addColorStop(0, '#365678');
    fujiGrad.addColorStop(1, '#587894');
    ctx.fillStyle = fujiGrad;
    ctx.fill();

    // Snow cap
    ctx.beginPath();
    ctx.moveTo(682, 26);
    ctx.lineTo(718, 26);
    ctx.lineTo(735, 53);
    ctx.lineTo(719, 47);
    ctx.lineTo(708, 56);
    ctx.lineTo(695, 48);
    ctx.lineTo(683, 55);
    ctx.lineTo(665, 52);
    ctx.closePath();
    ctx.fillStyle = '#fbf7ec';
    ctx.fill();
    ctx.restore();

    // Distant coastal hills
    ctx.fillStyle = '#8b9b8e';
    ctx.beginPath();
    ctx.moveTo(0, 112);
    ctx.quadraticCurveTo(160, 62, 320, 96);
    ctx.quadraticCurveTo(470, 74, 590, 112);
    ctx.lineTo(0, 112);
    ctx.fill();

    ctx.fillStyle = '#7b8d82';
    ctx.beginPath();
    ctx.moveTo(810, 114);
    ctx.quadraticCurveTo(960, 72, 1120, 98);
    ctx.quadraticCurveTo(1240, 72, WIDTH, 102);
    ctx.lineTo(WIDTH, 118);
    ctx.lineTo(810, 118);
    ctx.fill();

    // Foreground warm parchment coastline along top
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.bezierCurveTo(180, 128, 350, 88, 530, 114);
    ctx.bezierCurveTo(720, 134, 910, 92, 1110, 114);
    ctx.bezierCurveTo(1230, 128, 1300, 104, WIDTH, 112);
    ctx.lineTo(WIDTH, 132);
    ctx.bezierCurveTo(1200, 124, 1060, 136, 910, 122);
    ctx.bezierCurveTo(740, 140, 560, 126, 390, 116);
    ctx.bezierCurveTo(210, 132, 90, 118, 0, 126);
    ctx.closePath();
    ctx.fillStyle = '#dfd0ad';
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 243, 228, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Pine trees along the parchment coast
    for (const [px, py, ps] of [
      [130, 108, 0.95], [156, 111, 0.78], [412, 104, 0.9], [435, 107, 0.72],
      [940, 106, 0.92], [964, 109, 0.74], [1185, 112, 0.88], [1212, 110, 0.72],
    ]) {
      drawPine(ctx, px, py, ps);
    }

    // Small parchment rocky islets in the bottom corners
    ctx.fillStyle = '#cbb892';
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    ctx.lineTo(0, HEIGHT - 48);
    ctx.quadraticCurveTo(95, HEIGHT - 64, 175, HEIGHT - 28);
    ctx.quadraticCurveTo(220, HEIGHT - 12, 265, HEIGHT);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(WIDTH, HEIGHT);
    ctx.lineTo(WIDTH, HEIGHT - 54);
    ctx.quadraticCurveTo(WIDTH - 120, HEIGHT - 68, WIDTH - 210, HEIGHT - 24);
    ctx.quadraticCurveTo(WIDTH - 250, HEIGHT - 10, WIDTH - 285, HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Center sea stylized ukiyo-e waves & delicate kanji watermark
    drawWaveCrest(ctx, 290, 316, 1.05, 1);
    drawWaveCrest(ctx, 990, 312, 1.0, -1);

    ctx.save();
    ctx.fillStyle = 'rgba(244, 236, 214, 0.14)';
    ctx.font = '700 48px "Noto Serif JP", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('波 路', 655, 308);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(244, 236, 214, 0.34)';
    ctx.fillText('COASTAL VOYAGE · KAMAKURA TO EDO BAY', 655, 342);
    ctx.restore();

    // 3. Draw the smooth coastal sea-route path connecting all 41 stops
    ctx.save();
    // Wide translucent sea current band
    ctx.beginPath();
    ctx.moveTo(coords[0].x, coords[0].y);
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const mx = (prev.x + curr.x) / 2;
      const my = (prev.y + curr.y) / 2;
      ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
    }
    const last = coords[coords.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.strokeStyle = 'rgba(244, 236, 214, 0.16)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Crisp dashed gold-parchment route line
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(248, 238, 208, 0.56)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Subtle wooden frame border
    ctx.strokeStyle = 'rgba(243, 233, 210, 0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, WIDTH - 12, HEIGHT - 12);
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
      // Leaping dolphin arc
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.quadraticCurveTo(-2, -9, 7, -2);
      ctx.quadraticCurveTo(2, -1, -2, 5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(6, -2);
      ctx.lineTo(10, 1);
      ctx.stroke();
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
      // Breaching whale tail fluke
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 0);
      ctx.quadraticCurveTo(-4, -7, -9.5, -5.5);
      ctx.quadraticCurveTo(-4.5, -1.5, 0, 1.5);
      ctx.quadraticCurveTo(4.5, -1.5, 9.5, -5.5);
      ctx.quadraticCurveTo(4, -7, 0, 0);
      ctx.fill();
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

    // Label inside pier badge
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
    const r = 17.5;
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
      ctx.font = '800 9px system-ui, sans-serif';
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
    ctx.strokeStyle = isLegal ? (isHovered ? '#ffffff' : '#fde047') : '#f3e9d2';
    ctx.lineWidth = isLegal ? (isHovered ? 3.2 : 2.5) : 1.8;
    ctx.stroke();

    // Inner parchment ring
    ctx.beginPath();
    ctx.arc(coord.x, coord.y, r - 3.2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    drawStopIcon(ctx, stop.kind, coord.x, coord.y, r);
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
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.quadraticCurveTo(-11, 10, 0, 10);
    ctx.quadraticCurveTo(12, 10, 17, 0);
    ctx.lineTo(11, 3);
    ctx.lineTo(-11, 3);
    ctx.closePath();
    ctx.fillStyle = player.color.hex;
    ctx.fill();
    ctx.strokeStyle = player.color.dark;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Mast
    ctx.strokeStyle = '#5a3b20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1, 2);
    ctx.lineTo(-1, -18);
    ctx.stroke();

    // Curved paper sail
    ctx.beginPath();
    ctx.moveTo(-1, -16);
    ctx.quadraticCurveTo(11, -11, 9, 0);
    ctx.lineTo(-1, 0);
    ctx.closePath();
    ctx.fillStyle = player.color.sail;
    ctx.fill();
    ctx.strokeStyle = player.color.hex;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();

    // Seat badge on sail (always upright, never mirrored)
    ctx.fillStyle = player.color.dark;
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.seat + 1), facingLeft ? -3.5 : 3.5, -7);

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

    function ensureBg() {
      if (bgCanvas) return bgCanvas;
      bgCanvas = document.createElement('canvas');
      bgCanvas.width = WIDTH;
      bgCanvas.height = HEIGHT;
      const bctx = bgCanvas.getContext('2d');
      paintStaticBackground(bctx, coords);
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

      ctx.drawImage(ensureBg(), 0, 0);

      const pulse = 0.5 + 0.5 * Math.sin((now - startTime) / 360);
      const activePlayer = state.players[state.turn];

      // Preview sailing wake when hovering a legal destination
      if (canAct && hoveredStop !== null && legalSet.has(hoveredStop) && activePlayer) {
        const startIdx = activePlayer.stop;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(coords[startIdx].x, coords[startIdx].y);
        for (let i = startIdx + 1; i <= hoveredStop; i++) {
          ctx.lineTo(coords[i].x, coords[i].y);
        }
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
        const facingLeft = p.stop >= 21;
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
