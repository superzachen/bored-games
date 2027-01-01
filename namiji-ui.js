// Responsive Japanese ukiyo-e tabletop UI for Namiji (local pass-and-play & live online rooms).
(() => {
  const R = NamijiRules;
  const { crestSvg, pieceIcon } = NamijiCanvas;

  function esc(text) {
    return String(text ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function colorSpec(colorId) {
    return R.FISH_COLORS.find((c) => c.id === colorId) || R.FISH_COLORS[0];
  }

  function speciesSpec(speciesId) {
    return R.SPECIES.find((s) => s.id === speciesId) || R.SPECIES[0];
  }

  // Colorblind-friendly SVG fish silhouettes (4 distinct shapes x 4 distinct colors + color letter)
  function fishSvg(fish, size = 38) {
    const col = colorSpec(fish.color);
    const sp = speciesSpec(fish.species);
    let shape = '';
    if (fish.species === 'bream') {
      // Plump rounded Sea Bream (Tai)
      shape = `
        <path d="M10 22 C13 10, 29 9, 36 22 C29 35, 13 34, 10 22 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="2"/>
        <path d="M35 22 L45 13 L42 22 L45 31 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M19 12 C23 7, 29 8, 31 13" fill="none" stroke="${col.stroke}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="17" cy="20" r="2.2" fill="#fbf7ec"/>
        <circle cx="16.7" cy="20" r="1.1" fill="#1b1b1b"/>`;
    } else if (fish.species === 'mackerel') {
      // Sleek elongated torpedo Mackerel
      shape = `
        <path d="M5 22 C12 14, 29 14, 38 22 C29 30, 12 30, 5 22 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="2"/>
        <path d="M37 22 L46 14 L43 22 L46 30 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M17 17 L20 22 M23 16 L26 22 M29 17 L31 22" stroke="${col.tint}" stroke-width="1.7" stroke-linecap="round"/>
        <circle cx="12.5" cy="21" r="2" fill="#fbf7ec"/>
        <circle cx="12.2" cy="21" r="1" fill="#1b1b1b"/>`;
    } else if (fish.species === 'spiral') {
      shape = `<path d="M10 14 C-2 40 41 45 41 21 S12 4 17 21 Q21 30 29 20" fill="none" stroke="${col.hex}" stroke-width="7" stroke-linecap="round"/>
        <circle cx="10" cy="14" r="2" fill="#15243b"/>`;
    } else {
      // Tall diamond Angelfish / Flatfish
      shape = `
        <path d="M8 22 L24 6 L37 22 L24 38 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M36 22 L46 15 L43 22 L46 29 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M24 10 L24 34" stroke="${col.tint}" stroke-width="2" stroke-dasharray="3 2.5"/>
        <circle cx="16" cy="21" r="2.1" fill="#fbf7ec"/>
        <circle cx="15.7" cy="21" r="1.1" fill="#1b1b1b"/>`;
    }
    return `<svg class="namiji-fish-svg" viewBox="0 0 50 44" width="${size}" height="${Math.round(size * 0.88)}" aria-hidden="true">${shape}<title>${esc(col.name)} ${esc(sp.name)}</title></svg>`;
  }

  function panoramaStrip(kind, earned) {
    const spec = R.PANORAMAS[kind];
    return spec.cardValues.map((vp, i) => `
      <span class="namiji-pano-card${earned.includes(vp) ? ' is-earned' : ''}" title="${esc(spec.name)} #${i + 1}: ${vp} VP">
        <img src="assets/namiji/panorama-${kind}-${i + 1}.webp" alt="">
        <span class="namiji-pano-vp">${vp}</span>
      </span>`).join('');
  }

  function crustaceanTokenHtml(token) {
    const crab = token.kind === 'crab';
    const kind = crab ? 'crab' : 'shrimp';
    return `<span class="namiji-crust-token is-${kind}" title="${crab ? 'Crab (hazard)' : token.value + ' VP Shrimp'}">
      <img src="assets/namiji/${kind}.webp" alt=""><b>${crab ? 'Crab' : '+' + token.value}</b>
    </span>`;
  }

  function playTransitionSfx(prevLast, nextLast, overChanged) {
    const sfx = globalThis.GameSfx;
    if (!sfx) return;
    if (overChanged) {
      sfx.play('win');
      return;
    }
    if (!nextLast || nextLast === prevLast) return;
    const k = nextLast.kind;
    if (k === 'sail_line' || k === 'sail_net' || k === 'sail_trap' || k === 'sail_sacred' || k === 'finish_arrive') {
      sfx.play('waveSail');
    } else if (k === 'dock_arrive' || k === 'pick_upgrade') {
      sfx.play('dockBell');
    } else if (k === 'place_fish') {
      sfx.play(nextLast.points > 0 ? 'rackComplete' : 'fishCatch');
    } else if (k === 'panorama' || k === 'offering') {
      sfx.play(nextLast.bonusAwarded ? 'rackComplete' : 'fishCatch');
    } else if (k === 'trap_draw') {
      sfx.play('trapDraw');
    } else if (k === 'trap_bust') {
      sfx.play('trapBust');
    } else if (k === 'trap_bank') {
      sfx.play('fishCatch');
    } else if (k === 'pick_sacred') {
      sfx.play('uiTap');
    }
  }

  function rulesModalHtml() {
    return `
      <div class="namiji-modal-backdrop" data-part="rules-modal" hidden>
        <div class="namiji-modal" role="dialog" aria-modal="true" aria-labelledby="namiji-rules-title">
          <div class="namiji-modal-head">
            <div>
              <p class="namiji-eyebrow">波路 · BASE GAME RULES</p>
              <h3 id="namiji-rules-title">How to Play Namiji</h3>
            </div>
            <button type="button" class="icon-button" data-act="close-rules" aria-label="Close rules">×</button>
          </div>
          <div class="namiji-rules-body">
            <section><h4>Sea Route</h4>
              <p>Choose clockwise or counterclockwise before moving. Start in random order. The boat farthest back sails to any open station ahead, never past a Dock. If still last, sail again. Each of four legs has 14 stations. Only in 4–5 player games may a second boat use a marked double station; it leaves first.</p></section>
            <section><h4>Angling & Net Casting</h4>
              <p>Take one visible or hidden Fish from the School (48 Fish, one initially visible). Flip another hidden Fish if available. Place the catch or release it face up. At Net Casting reveal the top of 12 Nets instead. Place the whole matching pair horizontally or vertically, or return it face down to the bottom.</p></section>
            <section><h4>Rack</h4>
              <p>Cover the upper-left space first. Every later token must touch an existing token by an edge. Never overlap, overhang, move or remove tokens. A full line matching in shape or color scores once, even if both match. Rows top down: 5/7/9 VP. Columns left to right: 3/4/5/6 VP.</p></section>
            <section><h4>Whirlpool & Trap</h4>
              <p>Float the top Offering into the Whirlpool. No fishing or cards. With 4/3/2/1/0 left, subtract 15/10/6/3/0 VP at the end. At a Trap draw one token at a time (30 shrimp, 20 crabs). Stop after 1–5; keep each for 1 VP, including a crab. A second crab returns the whole haul to the bag for zero.</p></section>
            <section><h4>Panoramas</h4>
              <p>Collect the lowest missing section and score its number. Dolphin has 3, Octopus 4 and Whale 5 sections (60 cards in all). First to finish each earns 3 extra VP. You may work on several types but cannot revisit a completed type.</p></section>
            <section><h4>Sacred Rock</h4>
              <p>Privately draw two, keep one face down and return the other under the deck. Reveal at the end for the printed VP if fulfilled, otherwise zero.</p></section>
            <section><h4>Docks</h4>
              <p>All boats must stop at three Docks. Pick any empty slot. Once all arrive, privately draft from one more card than boats, closest slot first. Take one face up, pass the rest and put the leftover under the deck. Depart in reverse slot order. Meals score immediately. Each permanent Upgrade may be used once per matching visit; different cards can combine.</p></section>
            <section><h4>Two players</h4>
              <p>Include a randomly placed third boat. When Neutral is last, the leading human moves it. It blocks stations but collects and scores nothing. Draft four cards; discard one randomly face down on its pick. Discard the highest unclaimed Early Bird when it finishes.</p></section>
            <section><h4>Finish Port</h4>
              <p>Return to the starting port. Take the highest remaining Early Bird (7/5/3/2/1; use only as many as boats). After all arrive, add objectives and subtract the Offering penalty. Highest total wins; tied leaders share victory.</p></section>
            <section><h4>Component note</h4>
              <p>The booklet illustrates only part of the two 20-card decks. This version repeats illustrated cards to fill them and assumes an even mix of the four shapes and three colors.</p></section>
          </div>
          <div class="namiji-modal-foot">
            <button type="button" class="button button-primary" data-act="close-rules">Back to the Sea</button>
          </div>
        </div>
      </div>`;
  }

  function mount(container) {
    container.innerHTML = `
      <div class="namiji-shell">
        <header class="namiji-header">
          <div class="namiji-brand">
            <span class="namiji-seal" aria-hidden="true">波路</span>
            <div class="namiji-title-wrap">
              <div class="namiji-title-row">
                <h2>Namiji</h2>
                <span class="namiji-mode-pill" data-part="mode-pill">Local</span>
              </div>
              <p class="namiji-status" data-part="status" role="status"></p>
            </div>
          </div>
          <button type="button" class="namiji-menu" data-act="menu" aria-expanded="false" aria-controls="namiji-controls">Options</button>
          <div class="namiji-controls" id="namiji-controls">
            <div class="namiji-room-chip" data-part="room-chip" hidden></div>
            <label class="namiji-players-label" data-part="players-wrap" hidden>
              <span>Players</span>
              <select class="namiji-select" data-part="players-select" aria-label="Number of players">
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4">4</option>
                <option value="5">5</option>
              </select>
            </label>
            <button type="button" class="button button-outline namiji-btn" data-act="open-rules">Rules</button>
            <button type="button" class="button button-outline namiji-btn" data-act="sound" aria-label="Game sound" aria-pressed="true">🔊</button>
            <button type="button" class="button button-outline namiji-btn" data-act="fullscreen" aria-label="Toggle fullscreen">⛶</button>
            <button type="button" class="button button-outline namiji-btn" data-act="restart">Restart</button>
            <button type="button" class="icon-button namiji-close" data-act="exit" aria-label="Close Namiji">×</button>
          </div>
        </header>

        <div class="namiji-notice" data-part="notice" role="status" hidden></div>

        <div class="namiji-main">
          <section class="namiji-board-panel" aria-label="Coastal sea route board">
            <div class="namiji-board-frame">
              <canvas class="namiji-canvas" data-part="board-canvas" aria-label="Namiji coastal route"></canvas>
            </div>
            <div class="namiji-tools" role="group" aria-label="Board view">
              <button data-act="camera" data-view="out" aria-label="Zoom out">−</button>
              <button data-act="camera" data-view="in" aria-label="Zoom in">+</button>
              <button data-act="camera" data-view="fit">Fit</button>
              <button data-act="camera" data-view="boat" aria-label="Focus active boat">Boat</button>
            </div>
            <div class="namiji-legend">
              ${['line', 'net', 'trap', 'dolphin', 'octopus', 'whale', 'offering', 'sacred', 'dock'].map(kind =>
                `<span>${crestSvg(kind)}${esc(R.STOP_TYPES[kind].short)}</span>`).join('')}
              <span class="namiji-bags" data-part="bags"></span>
            </div>
          </section>

          <aside class="namiji-sideboard">
            <section class="namiji-panel namiji-roster-panel" aria-label="Boats and scores">
              <div class="namiji-panel-head">
                <h3>Fleet</h3>
                <span class="namiji-sub" data-part="double-tag"></span>
              </div>
              <div class="namiji-roster" data-part="roster"></div>
            </section>

            <section class="namiji-panel namiji-action-panel" aria-label="Turn actions">
              <div class="namiji-panel-head">
                <h3 data-part="action-title">Action</h3>
                <span class="namiji-sub" data-part="action-sub"></span>
              </div>
              <div class="namiji-action-body" data-part="action-body"></div>
            </section>

            <section class="namiji-panel namiji-log-panel" aria-label="Voyage log">
              <div class="namiji-panel-head"><h3>Voyage Log</h3></div>
              <span class="namiji-log-supplies namiji-sub" data-part="log-supplies"></span>
              <ul class="namiji-log" data-part="log"></ul>
            </section>
          </aside>
        </div>

        <section class="namiji-bottom" aria-label="Active boat dashboard">
          <div class="namiji-panel namiji-rack-panel">
            <div class="namiji-panel-head">
              <h3 data-part="rack-title">3×4 Boat Fish Rack</h3>
              <span class="namiji-sub" data-part="rack-preview-note">Rows 5/7/9 · Cols 3/4/5/6</span>
            </div>
            <div class="namiji-rack-wrap" data-part="rack"></div>
          </div>

          <div class="namiji-panel namiji-pano-panel">
            <div class="namiji-panel-head">
              <h3>Marine Panoramas</h3>
              <span class="namiji-sub">First to complete: +3 VP</span>
            </div>
            <div class="namiji-panoramas" data-part="panoramas"></div>
          </div>

          <div class="namiji-panel namiji-secrets-panel">
            <div class="namiji-panel-head">
              <h3 data-part="secrets-title">Sacred Rocks &amp; Dock cards</h3>
              <span class="namiji-sub" data-part="shrimp-summary"></span>
            </div>
            <div class="namiji-secrets" data-part="secrets"></div>
          </div>
        </section>

        <div class="namiji-tabs" role="group" aria-label="Boat details">
          ${[['roster','Players'],['pano','Panoramas'],['secrets','Cards'],['log','Log']].map(([key,label]) =>
            `<button data-act="panel" data-panel="${key}" aria-expanded="false">${label}</button>`).join('')}
        </div>
        <div class="namiji-handoff" data-part="handoff" hidden>
          <div class="namiji-handoff-card">
            <p class="namiji-eyebrow">LOCAL PASS-AND-PLAY</p>
            <h3 data-part="handoff-title">Pass the helm</h3>
            <p data-part="handoff-copy">Secret Sacred Rock objectives are hidden while switching sailors.</p>
            <button type="button" class="button button-primary" data-act="reveal-turn">Take the Helm →</button>
          </div>
        </div>

        ${rulesModalHtml()}
      </div>
    `;

    const part = (name) => container.querySelector(`[data-part="${name}"]`);
    const boardCanvasEl = part('board-canvas');
    let ctx = null;
    let vertical = false;
    let hoveredCell = null;
    let viewedSeatOverride = null;
    let localRevealedSeat = 0;
    let localHandoffOpen = false;
    let lastRevision = -1;
    let lastEventRef = null;
    let wasOver = false;

    function dispatch(action) {
      if (!ctx || !ctx.state) return;
      const payload = { ...action, revision: ctx.state.revision };
      if (ctx.online) {
        if (!ctx.online.room.ready) {
          globalThis.GameSfx?.play('invalid');
          return;
        }
        ctx.sendOnline({ type: 'move', ...payload });
        return;
      }
      const err = R.namijiAction(ctx.state, payload, ctx.state.turn);
      if (err) {
        globalThis.GameSfx?.play('invalid');
        ctx.notice.textContent = err;
        renderUi();
        return;
      }
      ctx.notice.textContent = '';
      // If active player changed in local play and game isn't over, engage privacy handoff
      if (!ctx.state.over && ctx.state.turn !== localRevealedSeat) {
        const anySecrets = ctx.state.players.some((p) => p.sacredRocks.length > 0) || ['sacred_rock','dock','talisman'].includes(ctx.state.phase);
        if (anySecrets) {
          localHandoffOpen = true;
        } else {
          localRevealedSeat = ctx.state.turn;
        }
      }
      ctx.rerender();
    }

    const board = NamijiCanvas.create(boardCanvasEl, {
      onHover(target) {
        const helm = part('action-body').querySelector('.namiji-helm');
        if (!helm) return;
        helm.innerHTML = target
          ? crestSvg(target.kind) + '<span><strong>' + esc(target.label) + '</strong><br>' + esc(target.hint) + '</span>'
          : helm.dataset.guide;
      },
      onSelect(index) {
        if (!canLocalOrOnlineAct()) return;
        if (ctx.state.phase === 'berth') dispatch({ kind: 'berth', slot: index });
        else if (ctx.state.phase === 'sail') dispatch({ kind: 'sail', to: index });
      },
    });

    function mySeatIndex() {
      if (!ctx || !ctx.state) return 0;
      if (ctx.online) return ctx.online.seat - 1;
      return ctx.state.turn;
    }

    function activeViewerSeat() {
      if (!ctx || !ctx.state) return 0;
      if (viewedSeatOverride !== null && viewedSeatOverride < ctx.state.players.length) {
        return viewedSeatOverride;
      }
      return mySeatIndex();
    }

    function canLocalOrOnlineAct() {
      if (!ctx || !ctx.state || ctx.state.over) return false;
      if (ctx.online) {
        return Boolean(ctx.online.room.ready && ctx.online.seat - 1 === ctx.state.turn);
      }
      return !localHandoffOpen;
    }

    function seatName(seatIdx) {
      return ctx ? ctx.seatDisplayName(seatIdx + 1) : `Player ${seatIdx + 1}`;
    }

    function renderRoster(state) {
      const rosterEl = part('roster');
      const viewing = activeViewerSeat();
      rosterEl.innerHTML = state.players.map((p) => {
        const isTurn = !state.over && state.turn === p.seat;
        const isViewing = viewing === p.seat;
        const isMe = ctx.online && ctx.online.seat - 1 === p.seat;
        const stop = R.route(state)[p.stop];
        const score = state.over && state.scores ? state.scores[p.seat].total : R.visibleScore(p);
        const fishCount = R.countRackFish(p.rack);
        const secretCount = p.sacredRockCount ?? p.sacredRocks.length;
        const onlineEntry = ctx.online?.room.players[p.seat];
        const offline = ctx.online && onlineEntry && !onlineEntry.connected;
        return `
          <button type="button" class="namiji-seat${isTurn ? ' is-turn' : ''}${isViewing ? ' is-viewing' : ''}" data-act="view-seat" data-seat="${p.seat}">
            ${pieceIcon(p, 'boat')}
            <span class="namiji-seat-info">
              <span class="namiji-seat-top">
                <strong>${esc(seatName(p.seat))}${isMe ? ' (you)' : ''}${offline ? ' · off' : ''}</strong>
                <span class="namiji-seat-vp">${pieceIcon(p, 'disc')}${score} VP</span>
              </span>
              <span class="namiji-seat-meta">
                <span>${stop.kind === 'start' ? 'Port' : esc(stop.name)}${stop.kind === 'dock' || stop.kind === 'start' ? ' · Slot ' + (p.slot + 1) : ''}</span>
                <span>${crestSvg('line')}${fishCount}/12 ${crestSvg('offering')}${p.offeringsRemaining} ${crestSvg('trap')}${p.crustaceanScore} ${crestSvg('sacred')}${secretCount}</span>
              </span>
            </span>
          </button>`;
      }).join('');
    }

    function renderActionPanel(state, canAct) {
      const titleEl = part('action-title');
      const subEl = part('action-sub');
      const bodyEl = part('action-body');

      if (ctx.online && !ctx.online.room.ready) {
        const missing = ctx.online.room.players.filter((p) => !p).length;
        titleEl.textContent = 'Harbor Waiting Room';
        subEl.textContent = `Code ${ctx.online.code}`;
        bodyEl.innerHTML = `
          <p class="namiji-prompt">Waiting for <strong>${missing}</strong> more ${missing === 1 ? 'sailor' : 'sailors'} to board. Share room code <code>${esc(ctx.online.code)}</code> or copy the invite link.</p>
          <button type="button" class="button button-primary namiji-full-btn" data-act="copy-link">Copy invite link</button>`;
        return;
      }

      if (state.over && state.scores) {
        const winnerNames = state.winners.map((w) => seatName(w)).join(' & ');
        titleEl.textContent = state.winners.length > 1 ? `Shared Victory` : `Voyage Complete`;
        subEl.textContent = `${winnerNames} won!`;
        const rows = state.scores
          .slice()
          .sort((a, b) => b.total - a.total)
          .map((s) => {
            const p = state.players[s.seat];
            const isWin = state.winners.includes(s.seat);
            const sacredTip = s.sacredItems.map((item) => `${item.name}: +${item.points}`).join(', ') || 'None';
            return `
              <tr class="${isWin ? 'is-winner' : ''}">
                <td>${pieceIcon(p, 'disc')}${esc(seatName(s.seat))}</td>
                <td>${s.fishRack}</td>
                <td>${s.panoramas + s.panoramaBonuses}</td>
                <td>${s.crustaceans}</td>
                <td>${s.offerings || 0}</td>
                <td title="${esc(sacredTip)}">${s.sacredRocks}</td>
                <td>${s.dockBonuses}</td><td>${s.earlyBird}</td>
                <td><strong>${s.total}</strong></td>
              </tr>`;
          }).join('');
        bodyEl.innerHTML = `
          <div class="namiji-score-wrap">
            <table class="namiji-score-table">
              <thead>
                <tr><th>Sailor</th><th>Fish</th><th>Pano</th><th>Trap</th><th>Offer</th><th>Rock</th><th>Meal</th><th>Bird</th><th>Total</th></tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          <button type="button" class="button button-primary namiji-full-btn" data-act="restart">Sail Again (Rematch)</button>`;
        return;
      }

      const activeName = seatName(state.turn);
      if (!canAct) {
        titleEl.textContent = `${activeName}’s Turn`;
        subEl.textContent = state.phase.replace('_', ' ');
        bodyEl.innerHTML = `<p class="namiji-prompt">Waiting for <strong>${esc(activeName)}</strong> to finish their turn…</p>`;
        return;
      }

      const button = (act, label, value = '') =>
        `<button type="button" class="button button-outline" data-act="${act}" data-value="${value}">${label}</button>`;
      const pending = state.pending;
      subEl.textContent = '';
      if (state.phase === 'sail' || state.phase === 'berth') {
        const berth = state.phase === 'berth';
        const moves = berth ? pending.slots : R.legalMoves(state, state.turn);
        titleEl.textContent = berth ? 'Choose your berth' : state.movingNeutral ? 'Neutral Helm' : 'Your Helm';
        subEl.textContent = moves.length + ' open · ' + (state.clockwise ? 'CW' : 'CCW');
        const guide = berth ? 'Drag or tap a red berth. Slot 1 drafts first; highest departs first.'
          : state.movingNeutral ? 'Drag the gold boat or tap a glowing stop. Neutral collects no rewards.'
          : 'Drag your boat along the route or tap a glowing stop on the board.';
        const chips = moves.map(idx => {
          if (berth) return button('berth', 'Slot ' + (idx+1), idx);
          const st = R.route(state)[idx];
          return `<button type="button" class="namiji-stop-chip" data-act="sail" data-stop="${idx}">
            ${crestSvg(st.kind)}<span><b>${esc(R.STOP_TYPES[st.kind].short)}</b> ${esc(st.name)}</span>
          </button>`;
        }).join('');
        bodyEl.innerHTML = `<div class="namiji-helm" data-guide="${guide}">${guide}</div>
          ${!R.boats(state).some(b => b.stop) ? button('reverse', 'Reverse route') : ''}
          <button class="namiji-picker" data-act="picker" aria-expanded="false">Show ${berth ? 'berth' : 'stop'} list</button>
          <div class="namiji-stop-list">${chips}</div>`;
        return;
      }
      if (state.phase === 'angle') {
        titleEl.textContent = pending.optional ? 'Stubborn Bait' : 'Angling';
        const hidden = state.fishBagCount ?? state.fishBag.length;
        bodyEl.innerHTML = '<p class="namiji-prompt">Take one Fish. Turn another face up.</p>'
          + (hidden ? button('angle', 'Face down (' + hidden + ')', 'hidden') : '')
          + '<div class="namiji-fish-choices">' + state.school.map(f =>
            `<button class="namiji-fish-choice" data-act="angle" data-value="${f.id}">${fishSvg(f)}${colorSpec(f.color).name} ${speciesSpec(f.species).name}</button>`).join('') + '</div>'
          + (pending.optional ? button('pass', 'Stop') : '');
        return;
      }
      if (state.phase === 'place_fish') {
        const f = pending.fish;
        titleEl.textContent = f.net ? 'Net Casting' : 'Angling';
        bodyEl.innerHTML = `<div class="namiji-btn-row">${fishSvg(f)}${f.net ? fishSvg(f) : ''}${colorSpec(f.color).name} ${speciesSpec(f.species).name}</div>
          <p class="namiji-prompt">Choose a highlighted space on your rack${f.net ? ' for the first half' : ''}.</p>
          ${f.net ? button('rotate', vertical ? '↓ Vertical · Rotate' : '→ Horizontal · Rotate') : ''}
          ${button('release', f.net ? 'Release under Net deck' : 'Release face up')}`;
        return;
      }
      if (state.phase === 'whale') {
        titleEl.textContent = 'Kokiriko';
        bodyEl.innerHTML = pending.options.map(v => button('section', 'Whale +' + v, v)).join('');
        return;
      }
      if (state.phase === 'wind') {
        titleEl.textContent = 'Windmill';
        bodyEl.innerHTML = button('float', 'Float another Offering') + button('pass', 'Stop');
        return;
      }
      if (state.phase === 'talisman') {
        titleEl.textContent = 'Talisman';
        bodyEl.innerHTML = button('search', 'Search Sacred Rock deck') + button('normal', 'Draw two');
        return;
      }

      if (state.phase === 'trap' && state.pending) {
        const t = state.pending;
        const bagCount = state.crustaceanBagCount ?? state.crustaceanBag.length;
        const crabsLeft = state.crustaceanCrabsRemaining ?? state.crustaceanBag.filter((x) => x.kind === 'crab').length;
        const canStop = t.drawn.length > 0 || bagCount === 0;
        const maxDraws = R.TRAP_MAX_DRAWS;
        titleEl.innerHTML = `${crestSvg('trap')} Crustacean Trap`;
        subEl.textContent = `Draws ${t.drawn.length}/${maxDraws} · Crabs ${t.crabs}/2`;
        const haulHtml = t.drawn.length
          ? t.drawn.map(crustaceanTokenHtml).join('')
          : `<span class="namiji-muted">Draw up to ${maxDraws} tokens (bust on Crab #2).</span>`;
        bodyEl.innerHTML = `
          <div class="namiji-trap-bowl">${haulHtml}</div>
          <p class="namiji-trap-meta">Current haul: <strong>+${t.drawn.length} VP</strong> · Bag: ${bagCount} left (${crabsLeft} crabs)</p>
          <div class="namiji-btn-row">
            <button type="button" class="button button-primary" data-act="trap-draw" ${bagCount === 0 || t.drawn.length >= maxDraws ? 'disabled' : ''}>Draw Token</button>
            <button type="button" class="button button-outline" data-act="trap-stop" ${canStop ? '' : 'disabled'}>Stop &amp; Bank (+${t.drawn.length} VP)</button>
          </div>`;
        return;
      }

      if (state.phase === 'sacred_rock' && state.pending) {
        titleEl.innerHTML = `${crestSvg('sacred')} Sacred Rock`;
        subEl.textContent = 'Choose 1 secret card';
        const cards = (state.pending.offered || []).map((card) => `
          <button type="button" class="namiji-sacred-choice" data-act="pick-sacred" data-card="${esc(card.id)}">
            <strong>${crestSvg('sacred')} ${esc(card.name)}</strong>
            <span>${esc(card.text)}</span>
          </button>`).join('');
        bodyEl.innerHTML = `
          <p class="namiji-prompt">Select 1 secret objective to keep until voyage end (return the rest under the deck):</p>
          <div class="namiji-card-choices">${cards}</div>`;
        return;
      }

      if (state.phase === 'dock' && state.pending) {
        const dock = state.docks[state.pending.dockIndex];
        titleEl.innerHTML = `${crestSvg('dock')} ${esc(dock.name)}`;
        subEl.textContent = 'Draft 1 card';
        const cards = state.pending.offered.map((u) => `
          <button type="button" class="namiji-upgrade-choice" data-act="pick-upgrade" data-upgrade="${esc(u.id)}">
            <span class="namiji-upgrade-head"><strong>${crestSvg('dock')} ${esc(u.name)}</strong><em class="namiji-timing">${esc(u.timing)}</em></span>
            <span>${esc(u.summary)}</span>
          </button>`).join('');
        bodyEl.innerHTML = `
          <p class="namiji-prompt">Keep a Meal or Upgrade face up:</p>
          <div class="namiji-card-choices">${cards}</div>`;
        return;
      }


    }

    function renderRack(state, canAct) {
      const seat = activeViewerSeat();
      const player = state.players[seat];
      const titleEl = part('rack-title');
      const noteEl = part('rack-preview-note');
      const wrapEl = part('rack');

      const isPlacing = canAct && state.phase === 'place_fish' && state.pending && seat === state.turn;
      const active = isPlacing && state.pending.fish;
      const previewAt = (r,c) => active && R.previewRackPlacement(player.rack, active, r, c, vertical);
      const hover = hoveredCell && previewAt(hoveredCell.row, hoveredCell.col);
      titleEl.textContent = seatName(seat) + ' · Fish rack';
      noteEl.textContent = hover ? '+' + hover.points + ' VP' :
        'Offerings −' + R.PENALTIES[player.offeringsRemaining] + ' · Early Bird +' + player.earlyBird;
      const cellsHtml = [];
      function badge(vp, line) {
        const done = R.matches(line(player.rack));
        const will = hover && !done && R.matches(line(hover.rack));
        cellsHtml.push(`<span class="namiji-line-badge${done ? ' is-done' : will ? ' is-preview' : ''}">${done ? '✓' : ''}${vp}</span>`);
      }
      player.rack.forEach((row,r) => {
        row.forEach((fish,c) => {
          const preview = previewAt(r,c);
          const bridge = fish?.net && row[c+1]?.id === fish.id ? 'net-right'
            : fish?.net && player.rack[r+1]?.[c]?.id === fish.id ? 'net-down' : '';
          const ghost = hover?.cells?.some(([y,x]) => y === r && x === c);
          const name = fish ? colorSpec(fish.color).name + ' ' + speciesSpec(fish.species).name : 'Empty';
          const tag = fish ? colorSpec(fish.color).letter + ' ' + speciesSpec(fish.species).glyph : '';
          cellsHtml.push(`<button type="button" class="namiji-cell ${bridge} ${fish ? 'has-fish' : 'is-empty'} ${preview ? 'is-target' : ''} ${ghost ? 'is-line-lit' : ''}"
            data-act="rack-cell" data-row="${r}" data-col="${c}" ${preview ? '' : 'disabled'} aria-label="Row ${r+1} column ${c+1}: ${name}">
            ${fish ? fishSvg(fish,42) + '<span class="namiji-cell-tag">' + tag + '</span>' : ghost ? fishSvg(active) : ''}
            ${preview?.points ? '<span class="namiji-score-pip">+' + preview.points + '</span>' : ''}
          </button>`);
        });
        badge(R.ROW_VP[r], rack => rack[r]);
      });
      R.COL_VP.forEach((vp,c) => badge(vp, rack => R.column(rack,c)));
      cellsHtml.push('<span class="namiji-line-corner">VP</span>');

      const offeringSlotsHtml = Array.from({ length: R.OFFERING_TOKENS_START }, (_, i) => {
        const filled = i >= player.offeringsSpent;
        return `<span class="namiji-offering-slot${filled ? ' is-filled' : ''}" title="${filled ? 'Offering token ready to float into the Whirlpool' : 'Offering token floated into the Whirlpool'}"></span>`;
      }).join('');

      wrapEl.innerHTML = `<div class="namiji-rack-grid" style="--hull:${player.color.hex};--hull-dark:${player.color.dark}">
        <div class="namiji-rack-prow" aria-label="${player.offeringsRemaining} of ${R.OFFERING_TOKENS_START} Offering tokens remaining">
          <div class="namiji-offering-slots">${offeringSlotsHtml}</div>
          ${pieceIcon(player, 'boat')}
        </div>
        ${cellsHtml.join('')}</div>`;
    }

    function renderPanoramas(state) {
      const seat = activeViewerSeat();
      const player = state.players[seat];
      const el = part('panoramas');
      el.innerHTML = ['dolphin', 'octopus', 'whale'].map((key) => {
        const spec = R.PANORAMAS[key];
        const earned = player.panoramas[key] || 0;
        const holder = state.panoramaBonuses[key];
        const bonusLabel = holder === null
          ? '+3 open'
          : holder === seat
            ? '+3 yours'
            : `+3 B${holder + 1}`;
        return `
          <div class="namiji-pano-row">
            <div class="namiji-pano-meta">
              <strong>${crestSvg(key)} ${esc(spec.name)}</strong>
              <small>${earned}/${spec.length}</small>
              <span class="namiji-bonus-pill${holder === seat ? ' is-mine' : holder !== null ? ' is-taken' : ''}">${esc(bonusLabel)}</span>
            </div>
            <div class="namiji-pano-strip">${panoramaStrip(key, player.sections[key])}</div>
          </div>`;
      }).join('');
    }

    function renderSecretsAndUpgrades(state) {
      const seat = activeViewerSeat();
      const player = state.players[seat];
      const titleEl = part('secrets-title');
      const shrimpEl = part('shrimp-summary');
      const el = part('secrets');

      const canSeePrivate = state.over || (ctx.online ? seat === ctx.online.seat - 1 : (!localHandoffOpen && seat === state.turn));
      const secretCount = player.sacredRockCount ?? player.sacredRocks.length;
      titleEl.textContent = `${seatName(seat)}’s Sacred Rocks & Dock cards`;
      shrimpEl.innerHTML = `${crestSvg('trap')} ${player.shrimpCount} shrimp · ${player.crustaceanScore - player.shrimpCount} crab · ${player.crustaceanScore} VP`;

      let sacredHtml = '';
      if (secretCount === 0) {
        sacredHtml = `<p class="namiji-muted">No Sacred Rock cards yet.</p>`;
      } else if (!canSeePrivate) {
        sacredHtml = `<div class="namiji-secret-hidden">${crestSvg('sacred')} ${secretCount} hidden Sacred Rock ${secretCount === 1 ? 'card' : 'cards'} (private until voyage end)</div>`;
      } else {
        sacredHtml = `<div class="namiji-secret-list">${player.sacredRocks.map((card) => {
          const pts = R.scoreSacredRock(card, player);
          return `
            <div class="namiji-secret-card">
              <div class="namiji-secret-head"><strong>${crestSvg('sacred')} ${esc(card.name)}</strong><span>${pts} VP</span></div>
              <small>${esc(card.text)}</small>
            </div>`;
        }).join('')}</div>`;
      }

      const upgradesHtml = player.upgrades.length
        ? `<div class="namiji-upgrade-tags">${player.upgrades.map((u) => `<span class="namiji-upgrade-pill" title="${esc(u.summary)}">${crestSvg('dock')} ${esc(u.name)}</span>`).join('')}</div>`
        : `<p class="namiji-muted">No Dock cards drafted yet.</p>`;

      el.innerHTML = `${sacredHtml}${upgradesHtml}`;
    }

    function renderUi() {
      if (!ctx || !ctx.state) return;
      const state = ctx.state;
      const canAct = canLocalOrOnlineAct();

      // Mode & header controls
      const modePill = part('mode-pill');
      const roomChip = part('room-chip');
      const playersWrap = part('players-wrap');
      const playersSelect = part('players-select');
      const statusEl = part('status');
      const noticeEl = part('notice');
      const bagsEl = part('bags');
      const doubleTag = part('double-tag');
      const logEl = part('log');
      const handoffEl = part('handoff');

      if (ctx.online) {
        modePill.textContent = 'Live Room';
        roomChip.hidden = false;
        roomChip.innerHTML = `<span>Room <code>${esc(ctx.online.code)}</code></span><button type="button" class="button button-outline namiji-mini-btn" data-act="copy-link">Invite</button>`;
        playersWrap.hidden = true;
      } else {
        modePill.textContent = 'Local Pass-and-Play';
        roomChip.hidden = true;
        playersWrap.hidden = state.revision > 0;
        playersSelect.value = String(ctx.players);
      }

      // Sync sound button
      const soundBtn = container.querySelector('[data-act="sound"]');
      if (soundBtn && globalThis.GameSfx) {
        const muted = GameSfx.isMuted();
        soundBtn.textContent = muted ? '🔇' : '🔊';
        soundBtn.setAttribute('aria-pressed', String(!muted));
      }

      // Status line
      if (ctx.online && !ctx.online.room.ready) {
        const missing = ctx.online.room.players.filter((p) => !p).length;
        statusEl.textContent = `Waiting for ${missing} more ${missing === 1 ? 'player' : 'players'} · Room ${ctx.online.code}`;
      } else if (state.over) {
        const winNames = state.winners.map((w) => seatName(w)).join(' & ');
        const topVp = state.scores ? state.scores[state.winners[0]].total : 0;
        statusEl.textContent = state.winners.length > 1
          ? `Tie victory at ${topVp} VP: ${winNames}`
          : `${winNames} wins the voyage with ${topVp} VP!`;
      } else {
        const activeName = seatName(state.turn);
        const phaseLabels = {
          sail: 'Choose a stop',
          place_fish: 'Place catch',
          angle: 'Take one Fish', berth: 'Choose a Dock slot', whale: 'Choose a section',
          wind: 'Float another Offering?', talisman: 'Search or draw?',
          trap: 'Haul crustacean trap',
          sacred_rock: 'Pick a secret Sacred Rock',
          dock: 'Draft a Dock card',
        };
        const isYourTurn = ctx.online ? ctx.online.seat - 1 === state.turn : true;
        statusEl.textContent = `${isYourTurn && ctx.online ? 'Your turn' : `${activeName}’s turn`} · ${state.movingNeutral ? 'Neutral · ' : ''}${phaseLabels[state.phase] || ''}`;
        statusEl.insertAdjacentHTML('afterbegin', pieceIcon(R.mover(state), 'boat', state.movingNeutral));
      }

      const noticeMsg = ctx.notice?.textContent || '';
      noticeEl.textContent = noticeMsg;
      noticeEl.hidden = !noticeMsg;

      const fishBagCount = (state.fishBagCount ?? state.fishBag.length) + state.school.length;
      const trapCount = state.crustaceanBagCount ?? state.crustaceanBag.length;
      const netCount = state.netDeckCount ?? state.netDeck.length;
      const sacredCount = state.sacredRockDeckCount ?? state.sacredRockDeck.length;
      bagsEl.textContent = `Fish: ${fishBagCount} · Trap: ${trapCount} · Nets: ${netCount} · Sacred: ${sacredCount}`;
      part('log-supplies').textContent = bagsEl.textContent;
      doubleTag.textContent = state.neutral
        ? 'Gold: Neutral · ' + R.route(state)[state.neutral.stop].name
        : state.doubleStopsEnabled ? 'Double slots active' : 'Single slots';

      logEl.innerHTML = state.log.slice(0, 14).map((entry) => `<li>${esc(entry)}</li>`).join('');

      // Handoff veil for local pass-and-play
      if (!ctx.online && localHandoffOpen && !state.over) {
        handoffEl.hidden = false;
        part('handoff-title').textContent = `Pass the helm to ${seatName(state.turn)}`;
        part('handoff-copy').textContent = `Tap below when ${seatName(state.turn)} is ready so private cards stay hidden.`;
      } else {
        handoffEl.hidden = true;
      }

      // Reset viewed seat back to active/own seat whenever turn changes
      if (state.revision !== lastRevision) {
        viewedSeatOverride = null;
        hoveredCell = null;
        vertical = false;
        lastRevision = state.revision;
      }

      playTransitionSfx(lastEventRef, state.last, !wasOver && state.over);
      lastEventRef = state.last;
      wasOver = state.over;

      renderRoster(state);
      renderActionPanel(state, canAct);
      renderRack(state, canAct);
      renderPanoramas(state);
      renderSecretsAndUpgrades(state);
      board.update(state, canAct);
      const actions = container.querySelector('.namiji-action-panel');
      if (actions.dataset.phase !== state.phase && canAct && state.phase !== 'sail'
          && matchMedia('(max-width: 959px)').matches) {
        const target = state.phase === 'place_fish' ? container.querySelector('.namiji-rack-panel') : actions;
        target.scrollIntoView({ block: state.phase === 'place_fish' ? 'center' : 'nearest', behavior: 'instant' });
      }
      actions.dataset.phase = state.phase;
    }

    // Delegated interactions
    function onClick(event) {
      const btn = event.target.closest('[data-act]');
      if (!btn || !ctx) return;
      const act = btn.dataset.act;
      if (localHandoffOpen && !['reveal-turn','exit','restart'].includes(act)) return;

      if (act === 'camera') {
        board.camera(btn.dataset.view);
        return;
      }
      if (act === 'panel') {
        const expand = btn.getAttribute('aria-expanded') !== 'true';
        for (const tab of container.querySelectorAll('[data-act="panel"]')) {
          const active = tab === btn && expand;
          tab.setAttribute('aria-expanded', String(active));
          container.querySelector('.namiji-' + tab.dataset.panel + '-panel').classList.toggle('is-expanded', active);
        }
        if (expand) btn.parentElement.scrollIntoView({ block: 'start' });
        return;
      }
      if (act === 'menu' || act === 'picker') {
        const expand = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(expand));
        if (act === 'picker') btn.textContent = btn.textContent.replace(/^(Show|Hide)/, expand ? 'Hide' : 'Show');
        if (expand && act === 'picker') btn.nextElementSibling.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (act === 'open-rules') {
        part('rules-modal').hidden = false;
        return;
      }
      if (act === 'close-rules') {
        part('rules-modal').hidden = true;
        return;
      }
      if (act === 'sound') {
        globalThis.GameSfx?.toggleMute();
        renderUi();
        return;
      }
      if (act === 'fullscreen') {
        ctx.toggleFullscreen();
        return;
      }
      if (act === 'restart') {
        board.camera('fit');
        localHandoffOpen = false;
        localRevealedSeat = 0;
        lastRevision = -1;
        ctx.restartGame();
        return;
      }
      if (act === 'exit') {
        ctx.exitGame();
        return;
      }
      if (act === 'copy-link' && ctx.online) {
        const inviteUrl = `${location.origin}/?room=${ctx.online.code}`;
        navigator.clipboard?.writeText(inviteUrl).then(() => {
          btn.textContent = 'Copied!';
          setTimeout(() => { if (btn.isConnected) btn.textContent = 'Invite'; }, 1600);
        }).catch(() => {
          ctx.notice.textContent = `Invite link: ${inviteUrl}`;
          renderUi();
        });
        return;
      }
      if (act === 'reveal-turn') {
        localHandoffOpen = false;
        localRevealedSeat = ctx.state.turn;
        globalThis.GameSfx?.play('uiTap');
        renderUi();
        return;
      }
      if (act === 'view-seat') {
        const seat = Number(btn.dataset.seat);
        if (Number.isInteger(seat)) {
          viewedSeatOverride = seat;
          renderUi();
        }
        return;
      }
      if (act === 'sail') {
        dispatch({ kind: 'sail', to: Number(btn.dataset.stop) });
        return;
      }
      if (act === 'rotate') {
        vertical = !vertical;
        hoveredCell = null;
        renderUi();
        return;
      }
      if (act === 'rack-cell') {
        dispatch({ kind: 'placeFish', row: Number(btn.dataset.row), col: Number(btn.dataset.col), vertical });
        return;
      }
      if (['angle','pass','release','float','reverse','berth','section','normal','search'].includes(act)) {
        const value = btn.dataset.value;
        dispatch({ kind: act, id: value, slot: Number(value), value: Number(value) });
        return;
      }
      if (act === 'trap-draw') {
        dispatch({ kind: 'trapDraw' });
        return;
      }
      if (act === 'trap-stop') {
        dispatch({ kind: 'trapStop' });
        return;
      }
      if (act === 'pick-sacred') {
        dispatch({ kind: 'pickSacred', cardId: btn.dataset.card });
        return;
      }
      if (act === 'pick-upgrade') {
        dispatch({ kind: 'pickUpgrade', upgradeId: btn.dataset.upgrade });
      }
    }

    function onChange(event) {
      if (event.target.matches('[data-part="players-select"]') && ctx && !ctx.online) {
        const count = Number(event.target.value);
        if (count >= 2 && count <= 5) {
          localHandoffOpen = false;
          localRevealedSeat = 0;
          lastRevision = -1;
          ctx.changePlayers(count);
        }
      }
    }

    function onPointerOver(event) {
      const chip = event.target.closest('[data-act="sail"]');
      if (chip) {
        board.setHover(Number(chip.dataset.stop));
        return;
      }
      const cell = event.target.closest('[data-act="rack-cell"]');
      if (cell && !cell.disabled && ctx && ctx.state.phase === 'place_fish') {
        const r = Number(cell.dataset.row);
        const c = Number(cell.dataset.col);
        if (!hoveredCell || hoveredCell.row !== r || hoveredCell.col !== c) {
          hoveredCell = { row: r, col: c };
          renderRack(ctx.state, canLocalOrOnlineAct());
        }
      }
    }

    function onPointerOut(event) {
      if (event.target.closest('[data-act="sail"]') && !event.relatedTarget?.closest?.('[data-act="sail"]')) {
        board.setHover(null);
      }
      if (event.target.closest('.namiji-rack-grid') && !event.relatedTarget?.closest?.('.namiji-rack-grid')) {
        if (hoveredCell) {
          hoveredCell = null;
          if (ctx) renderRack(ctx.state, canLocalOrOnlineAct());
        }
      }
    }

    container.addEventListener('click', onClick);
    container.addEventListener('change', onChange);
    container.addEventListener('pointerover', onPointerOver);
    container.addEventListener('pointerout', onPointerOut);

    return {
      update(nextCtx) {
        ctx = nextCtx;
        renderUi();
      },
      request() {
        renderUi();
      },
      destroy() {
        board.destroy();
        container.removeEventListener('click', onClick);
        container.removeEventListener('change', onChange);
        container.removeEventListener('pointerover', onPointerOver);
        container.removeEventListener('pointerout', onPointerOut);
        container.innerHTML = '';
      },
    };
  }

  globalThis.NamijiUI = { mount };
})();
