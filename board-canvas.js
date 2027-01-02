// Shared stage for board games. Layout, drawing and input use CSS pixels.
(() => {
  const rect = (x, y, w, h) => ({ x, y, w, h });
  const contains = (r, p) => r && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ink = '#f4f7ff', muted = '#a8b9d4', blue = '#98c4ff', gold = '#ffda8c';

  // The first and last tracks are deeper than the interior tracks. Use the
  // same boundaries for rendering, pointer targets and camera destinations.
  function perimeterGrid(square, tracks, depthRatio) {
    const step = square.w / (tracks - 2 + 2 * depthRatio);
    const depth = step * depthRatio;
    const inset = i => i === 0 ? 0 : i === tracks ? square.w : depth + (i - 1) * step;
    const inner = rect(square.x + depth, square.y + depth, square.w - 2 * depth, square.w - 2 * depth);
    function cell(row, col) {
      const left = inset(col - 1), top = inset(row - 1);
      return rect(square.x + left, square.y + top, inset(col) - left, inset(row) - top);
    }
    return { step, inner, cell };
  }

  function mount(canvas, scene) {
    const c = canvas.getContext('2d');
    const controller = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: controller.signal });
    const pointers = new Map();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let ctx, frame, timer, press, pinch, restoreSquare, controls = [], focus = -1, lastLabels = '';
    const ui = { c, rect, contains, clamp, ink, muted, blue, gold, request, box, circle, text, wrap, button, row, hit, gradient, reduced };
    function request() {
      if (!frame && !controller.signal.aborted) frame = requestAnimationFrame(paint);
    }
    function gradient(r, a, b) {
      const fill = c.createLinearGradient(0, r.y, 0, r.y + r.h);
      fill.addColorStop(0, a); fill.addColorStop(1, b);
      return fill;
    }
    function box(r, fill, edge, radius = 10) {
      c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, radius);
      c.fillStyle = fill; c.fill();
      if (edge) { c.strokeStyle = edge; c.stroke(); }
    }
    function circle(x, y, radius, fill, edge) {
      c.beginPath(); c.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
      c.fillStyle = fill; c.fill();
      if (edge) { c.strokeStyle = edge; c.stroke(); }
    }
    function font(size, weight) { c.font = `${weight} ${size}px system-ui, sans-serif`; }
    function text(value, x, y, size = 14, color = ink, align = 'left', max = Infinity, weight = 650) {
      if (max <= 0) return;
      font(size, weight);
      let str = String(value);
      if (Number.isFinite(max) && c.measureText(str).width > max) {
        while (str.length && c.measureText(str + '…').width > max) str = str.slice(0, -1);
        str += '…';
      }
      c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
      c.fillText(str, x, y);
    }
    function wrap(value, r, size = 13, color = muted, maxLines = 3) {
      const words = String(value).split(' ');
      font(size, 600);
      let y = r.y;
      for (let i = 1; words.length && i <= maxLines; i++) {
        let line = words.shift();
        while (words.length && (i === maxLines || c.measureText(line + ' ' + words[0]).width <= r.w)) line += ' ' + words.shift();
        text(line, r.x, y + size / 2, size, color, 'left', r.w, 600);
        y += size + 5;
      }
      return y;
    }
    function hit(r, name, action, data) {
      if (action) controls.push({ ...r, name, action, data });
    }
    function button(r, label, action, primary = false, name = label) {
      const size = Math.min(r.h * .4, r.w < 110 ? 12 : 14);
      c.save();
      if (!action) c.globalAlpha = .48;
      box(r, primary ? blue : '#1b2942', primary ? '#bbdbff' : '#374d6d', 8);
      text(label, r.x + r.w / 2, r.y + r.h / 2, size, primary ? '#08182b' : ink, 'center', r.w - 6, 750);
      c.restore();
      hit(r, name, action);
    }
    function row(r, items) {
      const w = (r.w + 6) / items.length - 6;
      items.forEach((args, i) => button(rect(r.x + i * (w + 6), r.y, w, r.h), ...args));
    }
    async function copyInvite() {
      const code = ctx.online.code;
      let message;
      try {
        await navigator.clipboard.writeText(location.origin + '/?room=' + code);
        message = 'Invite copied';
      } catch { message = 'Room code: ' + code; }
      if (controller.signal.aborted) return;
      ui.toast = message; request(); clearTimeout(timer);
      timer = setTimeout(() => { ui.toast = ''; request(); }, 2000);
    }
    function paint(now) {
      frame = null;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(3, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const css = getComputedStyle(canvas);
      const inset = side => parseFloat(css.getPropertyValue('--' + side)) || 0;
      const pad = w < 600 ? 8 : 16;
      const left = Math.max(pad + inset('left'), (w - 1450) / 2);
      const right = Math.min(w - pad - inset('right'), left + 1450);
      const top = 6 + inset('top'), bottom = h - 7 - inset('bottom');
      const bar = h < 500 ? 30 : 40;
      const gap = ctx.online?.connection ? 60 : 8;
      const r = rect(left, top + bar + gap, right - left, bottom - top - bar - gap);
      box(rect(0, 0, w, h), gradient(rect(0, 0, w, h), '#101d33', '#060b14'), null, 0);
      controls = [];
      const compact = r.w < 490;
      let x = right;
      function tool(label, width, action, name) {
        x -= width;
        button(rect(x, top, width, bar), label, action, false, name);
        x -= 6;
      }
      tool('Exit', 47, ctx.exitGame);
      if (document.fullscreenEnabled) tool(compact ? '⛶' : document.fullscreenElement ? 'Restore' : 'Fullscreen', compact ? 40 : 92, ctx.toggleFullscreen, 'Toggle fullscreen');
      const mute = GameSfx.isMuted();
      tool(compact ? (mute ? '🔇' : '🔊') : mute ? 'Unmute' : 'Sound', compact ? 40 : 68, () => GameSfx.toggleMute(), mute ? 'Unmute' : 'Mute');
      if (ctx.online?.connection === 'offline') tool('Retry', 66, ctx.retry);
      else if (ctx.online) tool('⧉ ' + ctx.online.code, 89, copyInvite, 'Copy invite ' + ctx.online.code);
      text(ctx.title, left, top + bar / 2, compact ? 15 : 21, ink, 'left', x - left, 840);
      // Let scenes use the spare header space without covering the title or system tools.
      ui.header = rect(left + 140, top, Math.max(0, x - left - 146), bar);
      ui.drag = press?.moved ? press : null;
      ui.status = '';
      scene.paint(ui, ctx, r, now);
      const message = ctx.notice.textContent || ui.toast;
      if (message) {
        const mw = Math.min(540, r.w);
        const alert = rect(left + (r.w - mw) / 2, top + bar + 8, mw, 49);
        // Never trigger a covered control through a transient message.
        if (!ctx.online?.connection) hit(alert, 'Dismiss message', () => { ui.toast = ''; });
        box(alert, '#302516', gold);
        wrap(message, rect(alert.x + 10, alert.y + 9, mw - 20), 12, gold, 2);
      }
      if (restoreSquare != null) {
        focus = controls.findIndex(b => b.data === restoreSquare);
        restoreSquare = null;
      }
      if (focus >= controls.length) focus = -1;
      const current = controls[focus];
      if (current) {
        c.strokeStyle = gold; c.lineWidth = 2;
        c.strokeRect(current.x, current.y, current.w, current.h); c.lineWidth = 1;
      }
      const status = [ui.status, message, current?.name].filter(Boolean).join('. ');
      if (canvas.nextElementSibling.textContent !== status) canvas.nextElementSibling.textContent = status;
      // Native fallback semantics for assistive technology, never visible over the canvas.
      const labels = JSON.stringify(controls.map(b => b.name));
      if (labels !== lastLabels) {
        lastLabels = labels;
        canvas.replaceChildren(...controls.map((b, i) => {
          const el = document.createElement('button');
          el.textContent = b.name; el.tabIndex = -1;
          el.onclick = () => activate(controls[i]);
          return el;
        }));
      }
    }
    const at = p => controls.findLast(b => contains(b, p));
    function point(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function activate(b) {
      if (!b) return;
      if (!ctx.online?.connection) ctx.notice.textContent = '';
      b.action(); request();
    }
    function cancel() { pointers.clear(); press = pinch = null; request(); }
    on(canvas, 'pointerdown', e => {
      if (e.button !== 0) return;
      scene.hover?.(null);
      canvas.setPointerCapture(e.pointerId);
      const p = point(e);
      pointers.set(e.pointerId, p); focus = -1;
      if (pointers.size === 1) press = { start: p, p, button: at(p) };
      else {
        press = null;
        const [a, b] = pointers.values();
        pinch = dist(a, b);
      }
      request();
    });
    on(canvas, 'pointerleave', () => scene.hover?.(null));
    on(canvas, 'pointermove', e => {
      const p = point(e);
      if (!pointers.has(e.pointerId)) {
        if (e.pointerType !== 'touch') scene.hover?.(p);
        canvas.style.cursor = at(p) ? 'pointer' : 'default';
        return;
      }
      pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const [a, b] = pointers.values(), span = dist(a, b);
        scene.zoom?.(span / pinch, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        pinch = span;
      } else if (press && (press.moved || dist(p, press.start) > 5)) {
        scene.pan?.(press.start, p.x - press.p.x, p.y - press.p.y);
        press.p = p; press.moved = true;
      }
      request();
    });
    on(canvas, 'pointerup', e => {
      if (!pointers.delete(e.pointerId)) return;
      const g = press, target = at(point(e));
      press = pinch = null;
      if (g?.moved) scene.drop?.(g.button?.data, target?.data);
      else if (target && g?.button?.name === target.name) activate(target);
      request();
    });
    on(canvas, 'pointercancel', cancel);
    on(window, 'blur', cancel);
    on(canvas, 'contextmenu', e => e.preventDefault());
    on(canvas, 'wheel', e => {
      if (!scene.zoom) return;
      e.preventDefault(); scene.zoom(Math.exp(-e.deltaY / 360), point(e)); request();
    });
    on(canvas.parentElement, 'keydown', e => {
      if (!controls.length) return;
      if (e.key === 'Tab' || e.key.startsWith('Arrow')) {
        const back = e.shiftKey || e.key === 'ArrowLeft' || e.key === 'ArrowUp';
        focus = (Math.max(back ? 0 : -1, focus) + (back ? -1 : 1) + controls.length) % controls.length;
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (!e.repeat) activate(controls[focus]);
      } else return;
      e.preventDefault(); request();
    });
    const observer = new ResizeObserver(request);
    observer.observe(canvas);
    on(window, 'resize', request);
    on(document, 'fullscreenchange', request);
    return {
      update(next) {
        // A selection repaints the board. Keep keyboard focus on its square,
        // but never carry a toolbar action over to an unrelated screen.
        restoreSquare = controls[focus]?.data;
        focus = -1;
        ctx = next; controls = []; cancel();
        scene.sync(ctx, ui);
        request();
      },
      request,
      destroy() {
        controller.abort(); observer.disconnect(); clearTimeout(timer);
        cancelAnimationFrame(frame); scene.destroy?.();
        canvas.replaceChildren(); canvas.nextElementSibling.textContent = '';
        c.clearRect(0, 0, canvas.width, canvas.height);
      },
    };
  }
  globalThis.BoardCanvas = { mount, perimeterGrid };
})();
