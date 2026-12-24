(() => {
  const STORAGE_KEY = 'bored-games-sfx-muted';
  const MASTER_GAIN = 0.85;
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function isMuted() {
    return muted;
  }

  function setMuted(value) {
    muted = Boolean(value);
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      /* ignore storage errors */
    }
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, ctx.currentTime, 0.015);
    }
  }

  function toggleMute() {
    setMuted(!muted);
    if (!muted) {
      unlock();
      play('uiTap');
    }
    return muted;
  }

  function getNoiseBuffer(audioCtx) {
    if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) return noiseBuffer;
    const length = Math.floor(audioCtx.sampleRate * 0.25);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function tone(audioCtx, {
    freq = 440,
    endFreq = null,
    type = 'triangle',
    start = 0,
    duration = 0.12,
    gain = 0.3,
    attack = 0.008,
  }) {
    const t0 = audioCtx.currentTime + start;
    const t1 = t0 + duration;
    const osc = audioCtx.createOscillator();
    const env = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
    }
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, duration * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, t1);
    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }

  function noise(audioCtx, {
    start = 0,
    duration = 0.05,
    gain = 0.2,
    filterType = 'bandpass',
    freq = 1600,
    endFreq = null,
    q = 1.6,
  }) {
    const t0 = audioCtx.currentTime + start;
    const t1 = t0 + duration;
    const src = audioCtx.createBufferSource();
    src.buffer = getNoiseBuffer(audioCtx);
    const filter = audioCtx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t1);
    }
    filter.Q.value = q;
    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(t0);
    src.stop(t1 + 0.02);
  }

  function playNotes(audioCtx, notes, { type = 'triangle', gain = 0.26 } = {}) {
    for (const n of notes) {
      tone(audioCtx, {
        freq: n.f,
        endFreq: n.ef ?? null,
        type: n.type || type,
        start: n.t || 0,
        duration: n.d || 0.12,
        gain: n.g ?? gain,
      });
    }
  }

  const SOUNDS = {
    uiTap(c) {
      tone(c, { freq: 520, endFreq: 740, type: 'sine', duration: 0.055, gain: 0.18 });
    },

    tokenPick(c) {
      playNotes(c, [
        { f: 523.25, t: 0, d: 0.08, g: 0.24 },
        { f: 698.46, t: 0.06, d: 0.11, g: 0.28 },
      ], { type: 'triangle' });
    },

    countdownTick(c, opts = {}) {
      const freq = opts.urgent ? 880 : 620;
      tone(c, { freq, endFreq: freq * 0.92, type: 'square', duration: 0.045, gain: 0.12 });
    },

    gameStart(c) {
      playNotes(c, [
        { f: 523.25, t: 0.00, d: 0.09, g: 0.24 },
        { f: 659.25, t: 0.08, d: 0.09, g: 0.24 },
        { f: 783.99, t: 0.16, d: 0.09, g: 0.26 },
        { f: 1046.5, t: 0.25, d: 0.24, g: 0.30, type: 'sine' },
      ], { type: 'triangle' });
    },

    diceTick(c, opts = {}) {
      const step = Number(opts.step) || 0;
      const pitch = 900 + ((step * 190) % 550) + Math.random() * 120;
      noise(c, { duration: 0.035, gain: 0.24, freq: pitch, q: 2.2 });
      tone(c, { freq: 260 + (step % 4) * 45, endFreq: 160, type: 'triangle', duration: 0.035, gain: 0.16 });
    },

    diceLand(c, opts = {}) {
      noise(c, { duration: 0.055, gain: 0.30, freq: 720, q: 1.4 });
      tone(c, { freq: 220, endFreq: 110, type: 'triangle', duration: 0.08, gain: 0.30 });
      tone(c, { freq: 330, endFreq: 190, type: 'triangle', start: 0.05, duration: 0.07, gain: 0.22 });
      if (opts.doubles) {
        playNotes(c, [
          { f: 783.99, t: 0.10, d: 0.09, g: 0.22 },
          { f: 1046.5, t: 0.17, d: 0.11, g: 0.25 },
          { f: 1318.5, t: 0.25, d: 0.18, g: 0.26 },
        ], { type: 'sine' });
      }
    },

    hop(c, opts = {}) {
      const step = Math.min(12, Math.max(0, Number(opts.step) || 0));
      const base = 360 * Math.pow(1.045, step);
      tone(c, { freq: base, endFreq: base * 1.38, type: 'sine', duration: 0.075, gain: 0.24 });
      tone(c, { freq: base * 2, endFreq: base * 1.5, type: 'triangle', duration: 0.04, gain: 0.08 });
    },

    passGo(c) {
      playNotes(c, [
        { f: 987.77, t: 0.00, d: 0.09, g: 0.26, type: 'square' },
        { f: 1318.51, t: 0.08, d: 0.22, g: 0.28, type: 'square' },
        { f: 1318.51, t: 0.08, d: 0.24, g: 0.18, type: 'triangle' },
      ]);
    },

    buy(c) {
      playNotes(c, [
        { f: 659.25, t: 0.00, d: 0.08, g: 0.24 },
        { f: 830.61, t: 0.06, d: 0.08, g: 0.24 },
        { f: 987.77, t: 0.12, d: 0.09, g: 0.26 },
        { f: 1318.51, t: 0.18, d: 0.22, g: 0.30, type: 'sine' },
      ], { type: 'triangle' });
    },

    rentPay(c) {
      playNotes(c, [
        { f: 783.99, t: 0.00, d: 0.08, g: 0.22 },
        { f: 659.25, t: 0.07, d: 0.08, g: 0.22 },
        { f: 523.25, t: 0.14, d: 0.14, g: 0.24 },
      ], { type: 'triangle' });
    },

    tax(c) {
      playNotes(c, [
        { f: 392.0, ef: 349.23, t: 0.00, d: 0.13, g: 0.22, type: 'sawtooth' },
        { f: 311.13, ef: 246.94, t: 0.12, d: 0.20, g: 0.20, type: 'sawtooth' },
      ]);
    },

    build(c, opts = {}) {
      noise(c, { duration: 0.05, gain: 0.28, freq: 620, q: 1.2 });
      tone(c, { freq: 180, endFreq: 95, type: 'triangle', duration: 0.08, gain: 0.32 });
      const notes = opts.hotel
        ? [
          { f: 523.25, t: 0.06, d: 0.08, g: 0.24 },
          { f: 659.25, t: 0.12, d: 0.08, g: 0.24 },
          { f: 783.99, t: 0.18, d: 0.08, g: 0.26 },
          { f: 1046.5, t: 0.24, d: 0.22, g: 0.30, type: 'sine' },
        ]
        : [
          { f: 523.25, t: 0.06, d: 0.08, g: 0.22 },
          { f: 783.99, t: 0.13, d: 0.14, g: 0.26 },
        ];
      playNotes(c, notes, { type: 'triangle' });
    },

    mortgage(c, opts = {}) {
      if (opts.unmortgage) {
        playNotes(c, [
          { f: 440, t: 0.00, d: 0.07, g: 0.20 },
          { f: 587.33, t: 0.07, d: 0.11, g: 0.22 },
        ], { type: 'triangle' });
      } else {
        playNotes(c, [
          { f: 523.25, t: 0.00, d: 0.07, g: 0.20 },
          { f: 392.0, t: 0.07, d: 0.11, g: 0.22 },
        ], { type: 'triangle' });
      }
    },

    cardDraw(c, opts = {}) {
      noise(c, { duration: 0.10, gain: 0.22, filterType: 'bandpass', freq: 1100, endFreq: 2800, q: 1.5 });
      const notes = opts.deck === 'chest'
        ? [
          { f: 587.33, t: 0.06, d: 0.09, g: 0.22 },
          { f: 783.99, t: 0.14, d: 0.14, g: 0.24 },
        ]
        : [
          { f: 659.25, t: 0.06, d: 0.08, g: 0.22 },
          { f: 880.0, t: 0.13, d: 0.08, g: 0.22 },
          { f: 1174.66, t: 0.20, d: 0.15, g: 0.24 },
        ];
      playNotes(c, notes, { type: 'sine' });
    },

    jackpot(c) {
      playNotes(c, [
        { f: 523.25, t: 0.00, d: 0.07, g: 0.24 },
        { f: 659.25, t: 0.05, d: 0.07, g: 0.24 },
        { f: 783.99, t: 0.10, d: 0.07, g: 0.26 },
        { f: 1046.5, t: 0.15, d: 0.08, g: 0.28 },
        { f: 1318.5, t: 0.21, d: 0.09, g: 0.28 },
        { f: 1567.98, t: 0.28, d: 0.26, g: 0.30, type: 'sine' },
      ], { type: 'triangle' });
    },

    jail(c) {
      playNotes(c, [
        { f: 587.33, ef: 440, t: 0.00, d: 0.14, g: 0.22, type: 'sawtooth' },
        { f: 440, ef: 293.66, t: 0.13, d: 0.18, g: 0.22, type: 'sawtooth' },
      ]);
      noise(c, { start: 0.26, duration: 0.07, gain: 0.28, freq: 1400, q: 3.0 });
      tone(c, { freq: 190, endFreq: 110, type: 'square', start: 0.26, duration: 0.11, gain: 0.20 });
    },

    bailOut(c) {
      playNotes(c, [
        { f: 440, t: 0.00, d: 0.08, g: 0.22 },
        { f: 554.37, t: 0.07, d: 0.08, g: 0.22 },
        { f: 659.25, t: 0.14, d: 0.16, g: 0.26 },
      ], { type: 'triangle' });
    },

    tradeOffer(c) {
      playNotes(c, [
        { f: 698.46, t: 0.00, d: 0.09, g: 0.20 },
        { f: 880.0, t: 0.09, d: 0.14, g: 0.22 },
      ], { type: 'sine' });
    },

    tradeAccept(c) {
      playNotes(c, [
        { f: 523.25, t: 0.00, d: 0.09, g: 0.22 },
        { f: 659.25, t: 0.07, d: 0.09, g: 0.24 },
        { f: 783.99, t: 0.14, d: 0.18, g: 0.28 },
      ], { type: 'triangle' });
    },

    tradeDecline(c) {
      playNotes(c, [
        { f: 440, t: 0.00, d: 0.08, g: 0.18 },
        { f: 329.63, t: 0.08, d: 0.12, g: 0.18 },
      ], { type: 'triangle' });
    },

    turnEnd(c) {
      playNotes(c, [
        { f: 493.88, t: 0.00, d: 0.07, g: 0.18 },
        { f: 659.25, t: 0.06, d: 0.11, g: 0.20 },
      ], { type: 'sine' });
    },

    bankrupt(c) {
      playNotes(c, [
        { f: 392.0, t: 0.00, d: 0.16, g: 0.24, type: 'sawtooth' },
        { f: 369.99, t: 0.16, d: 0.16, g: 0.24, type: 'sawtooth' },
        { f: 349.23, t: 0.32, d: 0.16, g: 0.24, type: 'sawtooth' },
        { f: 329.63, ef: 220, t: 0.48, d: 0.42, g: 0.24, type: 'sawtooth' },
      ]);
    },

    win(c) {
      playNotes(c, [
        { f: 523.25, t: 0.00, d: 0.10, g: 0.26 },
        { f: 659.25, t: 0.09, d: 0.10, g: 0.26 },
        { f: 783.99, t: 0.18, d: 0.10, g: 0.28 },
        { f: 1046.5, t: 0.28, d: 0.14, g: 0.30 },
        { f: 783.99, t: 0.42, d: 0.09, g: 0.24 },
        { f: 1046.5, t: 0.52, d: 0.42, g: 0.34, type: 'sine' },
        { f: 1318.5, t: 0.52, d: 0.42, g: 0.22, type: 'triangle' },
      ], { type: 'triangle' });
    },

    tileClick(c) {
      noise(c, { start: 0, duration: 0.025, gain: 0.16, freq: 1800, endFreq: 3200, q: 2.0 });
      tone(c, { freq: 880, endFreq: 1040, type: 'triangle', duration: 0.038, gain: 0.14 });
    },

    tilePlace(c) {
      // Soft swish into a crisp Bakelite + felt clack
      noise(c, { start: 0, duration: 0.065, gain: 0.17, freq: 850, endFreq: 2500, q: 1.4 });
      noise(c, { start: 0.045, duration: 0.028, gain: 0.28, freq: 2100, endFreq: 1200, q: 2.4 });
      tone(c, { freq: 340, endFreq: 165, type: 'triangle', start: 0.045, duration: 0.06, gain: 0.22 });
    },

    tileRack(c) {
      // Warm woody knock when returning a tile to the wooden rack
      noise(c, { start: 0, duration: 0.055, gain: 0.15, freq: 1900, endFreq: 900, q: 1.5 });
      tone(c, { freq: 280, endFreq: 140, type: 'triangle', start: 0.035, duration: 0.07, gain: 0.24 });
      noise(c, { start: 0.035, duration: 0.022, gain: 0.20, freq: 1500, q: 2.6 });
    },

    tileSwish(c) {
      // Silky sweep for undo / reset / sliding tiles
      noise(c, { start: 0, duration: 0.11, gain: 0.22, freq: 2600, endFreq: 750, q: 1.3 });
      tone(c, { freq: 500, endFreq: 320, type: 'sine', start: 0.02, duration: 0.08, gain: 0.10 });
    },

    rackSort(c) {
      // Rapid 4-tile cascading clack + swish across the wooden rack
      noise(c, { start: 0, duration: 0.16, gain: 0.18, freq: 900, endFreq: 2900, q: 1.3 });
      const hits = [0.02, 0.06, 0.10, 0.14];
      hits.forEach((t, i) => {
        noise(c, { start: t, duration: 0.02, gain: 0.18, freq: 1700 + i * 240, q: 2.4 });
        tone(c, { freq: 380 + i * 65, endFreq: 260 + i * 50, type: 'triangle', start: t, duration: 0.04, gain: 0.13 });
      });
    },

    tileDraw(c) {
      // Draw from pool: silky swish + woody clack onto rack + subtle lift note
      noise(c, { start: 0, duration: 0.095, gain: 0.21, freq: 700, endFreq: 2300, q: 1.2 });
      noise(c, { start: 0.085, duration: 0.025, gain: 0.24, freq: 1850, q: 2.2 });
      tone(c, { freq: 290, endFreq: 160, type: 'triangle', start: 0.085, duration: 0.065, gain: 0.20 });
      playNotes(c, [
        { f: 440, t: 0.09, d: 0.06, g: 0.14 },
        { f: 587.33, t: 0.14, d: 0.09, g: 0.16 },
      ], { type: 'sine' });
    },

    turnCommit(c) {
      noise(c, { start: 0, duration: 0.07, gain: 0.18, freq: 1100, endFreq: 2600, q: 1.5 });
      playNotes(c, [
        { f: 493.88, t: 0.03, d: 0.07, g: 0.18 },
        { f: 659.25, t: 0.09, d: 0.12, g: 0.22 },
      ], { type: 'triangle' });
    },

    meldSuccess(c) {
      noise(c, { start: 0, duration: 0.09, gain: 0.20, freq: 950, endFreq: 2800, q: 1.3 });
      playNotes(c, [
        { f: 523.25, t: 0.02, d: 0.09, g: 0.22 },
        { f: 659.25, t: 0.09, d: 0.09, g: 0.24 },
        { f: 783.99, t: 0.16, d: 0.11, g: 0.26 },
        { f: 1046.5, t: 0.24, d: 0.22, g: 0.28, type: 'sine' },
      ], { type: 'triangle' });
    },

    invalid(c) {
      playNotes(c, [
        { f: 240, t: 0.00, d: 0.09, g: 0.18, type: 'sawtooth' },
        { f: 195, t: 0.08, d: 0.12, g: 0.18, type: 'sawtooth' },
      ]);
    },

    waveSail(c) {
      noise(c, { start: 0, duration: 0.16, gain: 0.16, filterType: 'bandpass', freq: 620, endFreq: 1350, q: 1.1 });
      playNotes(c, [
        { f: 392.0, t: 0.02, d: 0.09, g: 0.15 },
        { f: 440.0, t: 0.09, d: 0.12, g: 0.16 },
      ], { type: 'sine' });
    },

    fishCatch(c) {
      noise(c, { start: 0, duration: 0.06, gain: 0.15, filterType: 'bandpass', freq: 980, endFreq: 2100, q: 1.8 });
      playNotes(c, [
        { f: 523.25, t: 0.02, d: 0.08, g: 0.18 },
        { f: 659.25, t: 0.08, d: 0.12, g: 0.20 },
      ], { type: 'triangle' });
    },

    rackComplete(c) {
      // Pentatonic Japanese koto-inspired chime for completing a fish row/col or panorama bonus
      playNotes(c, [
        { f: 523.25, t: 0.00, d: 0.10, g: 0.20 },
        { f: 587.33, t: 0.06, d: 0.10, g: 0.20 },
        { f: 783.99, t: 0.12, d: 0.12, g: 0.24 },
        { f: 1046.5, t: 0.19, d: 0.24, g: 0.26, type: 'sine' },
      ], { type: 'triangle' });
    },

    trapDraw(c) {
      noise(c, { start: 0, duration: 0.045, gain: 0.20, freq: 1400, endFreq: 900, q: 2.0 });
      tone(c, { freq: 480, endFreq: 640, type: 'triangle', start: 0.02, duration: 0.07, gain: 0.16 });
    },

    trapBust(c) {
      noise(c, { start: 0, duration: 0.09, gain: 0.24, freq: 520, endFreq: 240, q: 1.4 });
      playNotes(c, [
        { f: 349.23, ef: 261.63, t: 0.00, d: 0.14, g: 0.22, type: 'sawtooth' },
        { f: 246.94, ef: 164.81, t: 0.13, d: 0.22, g: 0.20, type: 'sawtooth' },
      ]);
    },

    dockBell(c) {
      playNotes(c, [
        { f: 587.33, t: 0.00, d: 0.22, g: 0.22, type: 'sine' },
        { f: 880.0, t: 0.00, d: 0.14, g: 0.12, type: 'triangle' },
        { f: 1174.66, t: 0.11, d: 0.26, g: 0.18, type: 'sine' },
      ]);
    },
  };

  function play(name, opts) {
    if (muted) return;
    const fn = SOUNDS[name];
    if (!fn) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    try {
      fn(audioCtx, opts);
    } catch {
      /* ignore audio errors */
    }
  }

  if (typeof window !== 'undefined') {
    const autoUnlock = () => { unlock(); };
    window.addEventListener('pointerdown', autoUnlock, { once: true, passive: true });
    window.addEventListener('keydown', autoUnlock, { once: true, passive: true });
  }

  globalThis.GameSfx = { play, unlock, isMuted, setMuted, toggleMute };
})();
