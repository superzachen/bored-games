// Responsive Japanese ukiyo-e tabletop UI for Namiji (local pass-and-play & live online rooms).
(() => {
  const R = NamijiRules;
  const { crestSvg } = NamijiCanvas;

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
    } else if (fish.species === 'puffer') {
      // Spiky round Pufferfish (Fugu)
      shape = `
        <path d="M22 7 L24 12 L29 9 L28 14 L34 14 L31 19 L36 22 L31 25 L34 30 L28 30 L29 35 L24 32 L22 37 L20 32 L15 35 L16 30 L10 30 L13 25 L8 22 L13 19 L10 14 L16 14 L15 9 L20 12 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M35 22 L44 16 L44 28 Z" fill="${col.hex}" stroke="${col.stroke}" stroke-width="1.7" stroke-linejoin="round"/>
        <circle cx="17" cy="20" r="2.3" fill="#fbf7ec"/>
        <circle cx="16.6" cy="20" r="1.2" fill="#1b1b1b"/>`;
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
      <span class="namiji-pano-card${i < earned ? ' is-earned' : ''}" title="${esc(spec.name)} #${i + 1}: ${vp} VP">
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
    } else if (k === 'place_fish' || k === 'swap_rack' || k === 'line_match') {
      sfx.play(nextLast.points > 0 ? 'rackComplete' : 'fishCatch');
    } else if (k === 'panorama' || k === 'offering') {
      sfx.play(nextLast.bonusAwarded ? 'rackComplete' : 'fishCatch');
    } else if (k === 'trap_draw') {
      sfx.play('trapDraw');
    } else if (k === 'trap_bust' || k === 'line_miss') {
      sfx.play('trapBust');
    } else if (k === 'trap_bank' || k === 'line_stop') {
      sfx.play('fishCatch');
    } else if (k === 'pick_sacred' || k === 'line_miss_saved') {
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
            <section>
              <h4>1. Sea Route &amp; Turn Order</h4>
              <p>Sail from <strong>Kamakura Bay</strong> through <strong>3 mandatory Coastal Docks</strong> to <strong>Edo Bay Harbor</strong> (36 coastal stops across 4 legs). The <strong>furthest-back boat always moves next</strong> and may sail to any open stop up to and including the next Dock.</p>
              <p>In <strong>4–5 player games</strong>, marked double stops hold 2 boats: the 2nd boat takes the outer slot behind the 1st and therefore sails away first. At Docks, the 1st boat to arrive drafts Blue Dock Upgrades first, while the last boat to arrive sits furthest back and departs first into the next leg.</p>
            </section>
            <section>
              <h4>2. Boat 3×4 Fish Rack — Line &amp; Net Fishing</h4>
              <p>Fish come in <strong>4 species</strong> (Sea Bream, Mackerel, Pufferfish, Angelfish) and <strong>4 colors</strong> (Vermilion, Indigo, Jade, Ochre), 64 tokens total.</p>
              <ul>
                <li>${crestSvg('line')} <strong>Line Fishing:</strong> Draw <strong>1 fish</strong> from the bag and place it on your rack. You may then keep casting 1 fish at a time (up to 4 fish): any fish matching the <strong>color OR species</strong> of your first catch is placed on your rack! Drawing a fish that matches neither ends the cast (return it to the bag; keep everything already placed).</li>
                <li>${crestSvg('net')} <strong>Net Fishing:</strong> Draw <strong>2 fish</strong> from the bag and place <strong>both</strong> onto empty spaces of your 3×4 rack.</li>
                <li><strong>Immediate Scoring:</strong> Completing a <strong>Row (4 fish)</strong> of matching color <em>or</em> matching species immediately scores <strong>5 VP</strong>. Completing a <strong>Column (3 fish)</strong> of matching color <em>or</em> matching species scores <strong>3 VP</strong>. Identical fish matching both color and species score both!</li>
              </ul>
            </section>
            <section>
              <h4>3. Marine Panoramas</h4>
              <p>Collect escalating cards across three tracks: ${crestSvg('dolphin')} <strong>Dolphin</strong> (3 cards: 1, 2, 3 VP), ${crestSvg('octopus')} <strong>Octopus</strong> (4 cards: 1, 2, 3, 4 VP), and ${crestSvg('whale')} <strong>Whale</strong> (5 cards: 1, 2, 3, 4, 5 VP). The first sailor to finish each track immediately claims its <strong>+3 VP completion bonus</strong>. Once you complete a track, you cannot stop on its spaces again.</p>
            </section>
            <section>
              <h4>${crestSvg('trap')} 4. Crustacean Traps (Push-Your-Luck)</h4>
              <p>The Crustacean Bag holds <strong>24 Shrimp</strong> (10×1 VP, 8×2 VP, 6×3 VP) and <strong>6 Crabs</strong>. Draw up to <strong>5 tokens</strong> one by one (at least 1). You may <strong>Stop &amp; Bank</strong> your Shrimp for VP at any time (returning drawn Crabs to the bag), or risk another draw — drawing a <strong>2nd Crab busts</strong> and returns your entire haul to the bag!</p>
            </section>
            <section>
              <h4>${crestSvg('offering')} 5. Floating Offerings (Pink Deck &amp; 4 Tokens)</h4>
              <p>Each boat begins with <strong>4 Offering tokens</strong> in the 4 circular slots on its player board. When landing on a Floating Offering space, place <strong>1 Offering token</strong> into the central turquoise whirlpool and draw &amp; resolve the top <strong>Pink Offering card</strong> (immediate VP, fish, panorama advance, Shrimp, Sacred Rock, or rack swap). You cannot stop here once all 4 tokens are spent.</p>
            </section>
            <section>
              <h4>${crestSvg('sacred')} 6. Sacred Rocks (Red Deck — Secret Objectives)</h4>
              <p>Draw <strong>2 Sacred Rock</strong> cards, keep <strong>1 privately</strong> face-down, and return the other to the bottom of the deck. Sacred Rocks remain secret until the Final Harbor, where each completed goal scores fixed bonus VP (4–6 VP).</p>
            </section>
            <section>
              <h4>${crestSvg('dock')} 7. Docks &amp; End-of-Voyage Scoring</h4>
              <p>When the first boat reaches each of the <strong>3 intermediate Docks</strong>, <strong>Players + 1</strong> Blue Dock Upgrade cards are revealed (Fish Swap, Harbor Haul, Extra Line, Deep Net, Reinforced Trap, Extra Panorama, Whirlpool Blessing, Shrine Insight). Once all boats moor at <strong>Edo Bay Harbor</strong>, total VP combines Fish Rack, Panoramas, Completion Bonuses, Crustaceans, Offerings, Sacred Rocks, and Dock bonuses. Ties break by Sacred Rock VP, then fish on rack.</p>
            </section>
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
          <div class="namiji-controls">
            <div class="namiji-room-chip" data-part="room-chip" hidden></div>
            <label class="namiji-players-label" data-part="players-wrap" hidden>
              <span>Boats</span>
              <select class="namiji-select" data-part="players-select" aria-label="Number of players">
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4">4</option>
                <option value="5">5</option>
              </select>
            </label>
            <button type="button" class="button button-outline namiji-btn" data-act="open-rules">Rules</button>
            <button type="button" class="button button-outline namiji-btn" data-act="sound" aria-pressed="true">🔊</button>
            <button type="button" class="button button-outline namiji-btn" data-act="fullscreen">⛶</button>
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
              <ul class="namiji-log" data-part="log"></ul>
            </section>
          </aside>
        </div>

        <section class="namiji-bottom" aria-label="Active boat dashboard">
          <div class="namiji-panel namiji-rack-panel">
            <div class="namiji-panel-head">
              <h3 data-part="rack-title">3×4 Boat Fish Rack</h3>
              <span class="namiji-sub" data-part="rack-preview-note">Rows: 5 VP · Cols: 3 VP</span>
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
              <h3 data-part="secrets-title">Sacred Rocks &amp; Upgrades</h3>
              <span class="namiji-sub" data-part="shrimp-summary"></span>
            </div>
            <div class="namiji-secrets" data-part="secrets"></div>
          </div>
        </section>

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
    let selectedFishIdx = 0;
    let hoveredCell = null; // { row, col }
    let swapFrom = null; // { row, col }
    let viewedSeatOverride = null; // allows inspecting another boat's public rack/panoramas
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
        const anySecrets = ctx.state.players.some((p) => p.sacredRocks.length > 0) || ctx.state.phase === 'sacred_rock';
        if (anySecrets) {
          localHandoffOpen = true;
        } else {
          localRevealedSeat = ctx.state.turn;
        }
      }
      ctx.rerender();
    }

    const board = NamijiCanvas.create(boardCanvasEl, {
      onHover() {},
      onSelect(stopIndex) {
        if (!ctx || !canLocalOrOnlineAct()) return;
        if (ctx.state.phase !== 'sail') return;
        dispatch({ kind: 'sail', to: stopIndex });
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
        const stop = R.ROUTE[p.stop];
        const score = state.over && state.scores ? state.scores[p.seat].total : R.visibleScore(p);
        const fishCount = R.countRackFish(p.rack);
        const secretCount = p.sacredRockCount ?? p.sacredRocks.length;
        const onlineEntry = ctx.online?.room.players[p.seat];
        const offline = ctx.online && onlineEntry && !onlineEntry.connected;
        return `
          <button type="button" class="namiji-seat${isTurn ? ' is-turn' : ''}${isViewing ? ' is-viewing' : ''}" data-act="view-seat" data-seat="${p.seat}">
            <span class="namiji-seat-hull" style="background:${p.color.dark}">${p.seat + 1}</span>
            <span class="namiji-seat-info">
              <span class="namiji-seat-top">
                <strong>${esc(seatName(p.seat))}${isMe ? ' (you)' : ''}${offline ? ' · off' : ''}</strong>
                <span class="namiji-seat-vp">${score} VP</span>
              </span>
              <span class="namiji-seat-meta">
                <span>${esc(stop.name)}</span>
                <span>${crestSvg('line')}${fishCount}/12 · ${crestSvg('offering')}${p.offeringsRemaining} · ${crestSvg('trap')}${p.shrimpCount} · ${crestSvg('sacred')}${secretCount}</span>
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
          .sort((a, b) => b.total - a.total || b.sacredRocks - a.sacredRocks || b.fishCount - a.fishCount)
          .map((s) => {
            const p = state.players[s.seat];
            const isWin = state.winners.includes(s.seat);
            const sacredTip = s.sacredItems.map((item) => `${item.name}: +${item.points}`).join(', ') || 'None';
            return `
              <tr class="${isWin ? 'is-winner' : ''}">
                <td><span class="namiji-mini-dot" style="background:${p.color.hex}"></span>${esc(seatName(s.seat))}</td>
                <td>${s.fishRack}</td>
                <td>${s.panoramas + s.panoramaBonuses}</td>
                <td>${s.crustaceans}</td>
                <td>${s.offerings || 0}</td>
                <td title="${esc(sacredTip)}">${s.sacredRocks}</td>
                <td>${s.dockBonuses}</td>
                <td><strong>${s.total}</strong></td>
              </tr>`;
          }).join('');
        bodyEl.innerHTML = `
          <div class="namiji-score-wrap">
            <table class="namiji-score-table">
              <thead>
                <tr><th>Sailor</th><th>Fish</th><th>Pano</th><th>Trap</th><th>Offer</th><th>Rock</th><th>Dock</th><th>Total</th></tr>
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

      if (state.phase === 'sail') {
        const moves = R.legalMoves(state, state.turn);
        titleEl.textContent = 'Chart Your Course';
        subEl.textContent = `${moves.length} open ${moves.length === 1 ? 'stop' : 'stops'}`;
        const chips = moves.map((idx) => {
          const st = R.ROUTE[idx];
          const spec = R.STOP_TYPES[st.kind];
          return `<button type="button" class="namiji-stop-chip" data-act="sail" data-stop="${idx}">
            ${crestSvg(st.kind)}
            <span><b>${esc(spec.short)}</b> ${esc(st.name)}</span>
          </button>`;
        }).join('');
        bodyEl.innerHTML = `
          <p class="namiji-prompt">Tap any glowing buoy on the sea route or pick a destination below:</p>
          <div class="namiji-stop-list">${chips}</div>`;
        return;
      }

      if (state.phase === 'place_fish' && state.pending) {
        const pending = state.pending;
        if (selectedFishIdx >= pending.drawn.length) selectedFishIdx = 0;
        const srcMap = {
          line: ['line', 'Line Fishing'],
          net: ['net', 'Net Fishing'],
          offering: ['offering', 'Offering Catch'],
          harbor_haul: ['dock', 'Harbor Haul'],
        };
        const [crestKind, srcLabel] = srcMap[pending.source] || ['dock', 'Harbor Haul'];
        titleEl.innerHTML = `${crestSvg(crestKind)} ${esc(srcLabel)}`;
        subEl.textContent = pending.source === 'line'
          ? `Catch #${(pending.lineCaught || 0) + 1}/${pending.lineMax || R.LINE_MAX_FISH}`
          : `Place ${pending.remainingPlacements} fish`;
        const fishBtns = pending.drawn.map((fish, i) => {
          const col = colorSpec(fish.color);
          const sp = speciesSpec(fish.species);
          const sel = i === selectedFishIdx;
          return `
            <button type="button" class="namiji-fish-choice${sel ? ' is-selected' : ''}" data-act="select-fish" data-index="${i}" aria-pressed="${sel}">
              ${fishSvg(fish, 42)}
              <span><strong>${esc(sp.short)}</strong><small>${esc(col.name)}</small></span>
            </button>`;
        }).join('');
        const hint = pending.source === 'line'
          ? `Place this fish on your 3×4 rack below. Afterward you may keep casting for matching color or species!`
          : pending.returnUnused
            ? `Choose ${pending.remainingPlacements} of ${pending.drawn.length} fish, then tap an empty space on your 3×4 rack below.`
            : `Place all ${pending.remainingPlacements} fish onto empty spaces of your 3×4 rack below.`;
        bodyEl.innerHTML = `
          <p class="namiji-prompt">${hint}</p>
          <div class="namiji-fish-choices">${fishBtns}</div>`;
        return;
      }

      if (state.phase === 'line_continue' && state.pending) {
        const lc = state.pending;
        const anchorCol = colorSpec(lc.lineAnchor.color);
        const anchorSp = speciesSpec(lc.lineAnchor.species);
        const missNote = lc.lastMiss
          ? `<p class="namiji-muted">Extra Line ignored non-matching ${esc(colorSpec(lc.lastMiss.color).name)} ${esc(speciesSpec(lc.lastMiss.species).short)}.</p>`
          : '';
        titleEl.innerHTML = `${crestSvg('line')} Line Fishing`;
        subEl.textContent = `Caught ${lc.lineCaught}/${lc.lineMax}`;
        bodyEl.innerHTML = `
          <p class="namiji-prompt">Cast again to hook another <strong>${esc(anchorCol.name)}</strong> fish or <strong>${esc(anchorSp.name)}</strong>${lc.lineMulligans > 0 ? ` (${lc.lineMulligans} Extra Line save ready)` : ''}, or reel in now.</p>
          ${missNote}
          <div class="namiji-btn-row">
            <button type="button" class="button button-primary" data-act="line-draw">Cast Again</button>
            <button type="button" class="button button-outline" data-act="line-stop">Reel In &amp; Stop</button>
          </div>`;
        return;
      }

      if (state.phase === 'pick_panorama' && state.pending) {
        const crestKind = state.pending.source === 'offering' ? 'offering' : 'dock';
        titleEl.innerHTML = `${crestSvg(crestKind)} Choose Panorama`;
        subEl.textContent = 'Advance 1 track';
        const player = state.players[state.turn];
        const btns = state.pending.options.map((key) => {
          const spec = R.PANORAMAS[key];
          const next = (player.panoramas[key] || 0) + 1;
          const vp = spec.cardValues[next - 1];
          const bonus = next === spec.length && state.panoramaBonuses[key] === null ? ' +3 bonus!' : '';
          return `<button type="button" class="namiji-upgrade-choice" data-act="pick-panorama" data-panorama="${key}">
            <span class="namiji-upgrade-head"><strong>${crestSvg(key)} ${esc(spec.name)} #${next}/${spec.length}</strong><em class="namiji-timing">+${vp} VP${bonus}</em></span>
            <span>Advance your ${esc(spec.name)} panorama track.</span>
          </button>`;
        }).join('');
        bodyEl.innerHTML = `
          <p class="namiji-prompt">Pick any incomplete Marine Panorama to take its next card:</p>
          <div class="namiji-card-choices">${btns}</div>`;
        return;
      }

      if (state.phase === 'trap' && state.pending) {
        const t = state.pending;
        const bagCount = state.crustaceanBagCount ?? state.crustaceanBag.length;
        const crabsLeft = state.crustaceanCrabsRemaining ?? state.crustaceanBag.filter((x) => x.kind === 'crab').length;
        const canStop = t.drawn.length > 0 || bagCount === 0;
        const maxDraws = t.maxDraws || R.TRAP_MAX_DRAWS;
        titleEl.innerHTML = `${crestSvg('trap')} Crustacean Trap`;
        subEl.textContent = `Draws ${t.drawn.length}/${maxDraws} · Crabs ${t.crabs}/${t.crabLimit}`;
        const haulHtml = t.drawn.length
          ? t.drawn.map(crustaceanTokenHtml).join('')
          : `<span class="namiji-muted">Draw up to ${maxDraws} tokens (bust on Crab #${t.crabLimit}).</span>`;
        bodyEl.innerHTML = `
          <div class="namiji-trap-bowl">${haulHtml}</div>
          <p class="namiji-trap-meta">Current haul: <strong>+${t.shrimpValue} VP</strong> · Bag: ${bagCount} left (${crabsLeft} crabs)</p>
          <div class="namiji-btn-row">
            <button type="button" class="button button-primary" data-act="trap-draw" ${bagCount === 0 || t.drawn.length >= maxDraws ? 'disabled' : ''}>Draw Token</button>
            <button type="button" class="button button-outline" data-act="trap-stop" ${canStop ? '' : 'disabled'}>Stop &amp; Bank (+${t.shrimpValue} VP)</button>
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
          <p class="namiji-prompt">Select 1 secret objective to keep until Edo Bay (the other returns to the deck):</p>
          <div class="namiji-card-choices">${cards}</div>`;
        return;
      }

      if (state.phase === 'dock' && state.pending) {
        const dock = state.docks[state.pending.dockIndex];
        titleEl.innerHTML = `${crestSvg('dock')} ${esc(dock.name)}`;
        subEl.textContent = 'Draft 1 Dock Upgrade';
        const cards = dock.revealed.map((u) => `
          <button type="button" class="namiji-upgrade-choice" data-act="pick-upgrade" data-upgrade="${esc(u.id)}">
            <span class="namiji-upgrade-head"><strong>${crestSvg('dock')} ${esc(u.name)}</strong><em class="namiji-timing">${esc(u.timing)}</em></span>
            <span>${esc(u.summary)}</span>
          </button>`).join('');
        bodyEl.innerHTML = `
          <p class="namiji-prompt">Choose a Dock Upgrade for your boat:</p>
          <div class="namiji-card-choices">${cards}</div>`;
        return;
      }

      if (state.phase === 'swap_rack') {
        titleEl.innerHTML = `${crestSvg('dock')} Rearrange Deck`;
        subEl.textContent = swapFrom ? `Selected (${swapFrom.row + 1},${swapFrom.col + 1})` : 'Pick 2 rack spaces';
        bodyEl.innerHTML = `
          <p class="namiji-prompt">${swapFrom ? 'Now tap a second space on your 3×4 rack to swap them.' : 'Tap any space with a fish on your 3×4 rack, then tap another space to swap.'}</p>
          <div class="namiji-btn-row">
            ${swapFrom ? `<button type="button" class="button button-outline" data-act="cancel-swap">Clear pick</button>` : ''}
            <button type="button" class="button button-outline" data-act="skip-swap">Skip Swap (+2 VP)</button>
          </div>`;
      }
    }

    function renderRack(state, canAct) {
      const seat = activeViewerSeat();
      const player = state.players[seat];
      const titleEl = part('rack-title');
      const noteEl = part('rack-preview-note');
      const wrapEl = part('rack');

      const isPlacing = canAct && state.phase === 'place_fish' && state.pending && seat === state.turn;
      const isSwapping = canAct && state.phase === 'swap_rack' && seat === state.turn;
      const activeFish = isPlacing ? state.pending.drawn[selectedFishIdx] : null;

      titleEl.textContent = `${seatName(seat)}’s 3×4 Fish Rack (${player.fishScore} VP)`;

      // Compute hover preview summary
      let hoverPreview = null;
      if (hoveredCell && isPlacing && activeFish) {
        hoverPreview = R.previewRackPlacement(
          player.rack, activeFish, hoveredCell.row, hoveredCell.col,
          player.scoredRowColor, player.scoredRowSpecies, player.scoredColColor, player.scoredColSpecies,
        );
      } else if (hoveredCell && isSwapping && swapFrom) {
        hoverPreview = R.previewRackSwap(
          player.rack, swapFrom, hoveredCell,
          player.scoredRowColor, player.scoredRowSpecies, player.scoredColColor, player.scoredColSpecies,
        );
      }

      if (hoverPreview && hoverPreview.valid && hoverPreview.points > 0) {
        noteEl.textContent = `Preview: +${hoverPreview.points} VP (${hoverPreview.reasons.join(', ')})`;
        noteEl.classList.add('is-hot');
      } else if (isPlacing) {
        noteEl.textContent = 'Tap an empty slot to place fish · Rows 5 VP · Cols 3 VP';
        noteEl.classList.remove('is-hot');
      } else if (isSwapping) {
        noteEl.textContent = swapFrom ? 'Tap destination space to swap' : 'Tap a fish to swap';
        noteEl.classList.remove('is-hot');
      } else {
        noteEl.textContent = 'Rows: 5 VP · Columns: 3 VP';
        noteEl.classList.remove('is-hot');
      }

      const cellsHtml = [];
      for (let r = 0; r < R.RACK_ROWS; r++) {
        for (let c = 0; c < R.RACK_COLS; c++) {
          const fish = player.rack[r][c];
          const isHover = hoveredCell && hoveredCell.row === r && hoveredCell.col === c;
          const isSwapFrom = isSwapping && swapFrom && swapFrom.row === r && swapFrom.col === c;

          let preview = null;
          let clickable = false;
          if (isPlacing && activeFish && !fish) {
            preview = R.previewRackPlacement(
              player.rack, activeFish, r, c,
              player.scoredRowColor, player.scoredRowSpecies, player.scoredColColor, player.scoredColSpecies,
            );
            clickable = preview.valid;
          } else if (isSwapping) {
            if (!swapFrom) {
              clickable = Boolean(fish);
            } else if (!isSwapFrom) {
              preview = R.previewRackSwap(
                player.rack, swapFrom, { row: r, col: c },
                player.scoredRowColor, player.scoredRowSpecies, player.scoredColColor, player.scoredColSpecies,
              );
              clickable = preview.valid;
            }
          }

          const lineLit = hoverPreview && hoverPreview.valid && (
            (hoverPreview.rowCompletes && hoveredCell.row === r) ||
            (hoverPreview.colCompletes && hoveredCell.col === c)
          );

          const classes = [
            'namiji-cell',
            fish ? 'has-fish' : 'is-empty',
            clickable ? 'is-target' : '',
            isHover && clickable ? 'is-hovered' : '',
            preview && preview.points > 0 ? 'will-score' : '',
            lineLit ? 'is-line-lit' : '',
            isSwapFrom ? 'is-swap-from' : '',
          ].filter(Boolean).join(' ');

          let inner = '';
          if (fish) {
            const col = colorSpec(fish.color);
            const sp = speciesSpec(fish.species);
            inner = `${fishSvg(fish, 42)}<span class="namiji-cell-tag">${col.letter}·${sp.glyph}</span>`;
          } else if (isHover && isPlacing && activeFish) {
            inner = `<span class="namiji-ghost">${fishSvg(activeFish, 38)}</span>`;
          }

          if (preview && preview.points > 0) {
            inner += `<span class="namiji-score-pip">+${preview.points}</span>`;
          }

          const label = fish
            ? `Row ${r + 1} Col ${c + 1}: ${colorSpec(fish.color).name} ${speciesSpec(fish.species).name}`
            : `Row ${r + 1} Col ${c + 1}: empty${preview && preview.points > 0 ? `, scores +${preview.points} VP` : ''}`;

          cellsHtml.push(`
            <button type="button" class="${classes}" data-act="rack-cell" data-row="${r}" data-col="${c}" ${clickable || isSwapFrom ? '' : 'disabled'} aria-label="${esc(label)}">
              ${inner}
            </button>`);
        }

        // Row completion badge
        const rDone = player.scoredRowColor[r] || player.scoredRowSpecies[r];
        const rBoth = player.scoredRowColor[r] && player.scoredRowSpecies[r];
        const rWill = hoverPreview && hoverPreview.valid && hoverPreview.rowCompletes && hoveredCell.row === r;
        const rTag = rBoth ? '10' : rDone ? '✓5' : '5';
        cellsHtml.push(`<span class="namiji-line-badge${rDone ? ' is-done' : ''}${rWill ? ' is-preview' : ''}" title="Row ${r + 1}: ${R.ROW_VP} VP for 4 matching color or species">${rTag}</span>`);
      }

      // Column completion badges along bottom
      for (let c = 0; c < R.RACK_COLS; c++) {
        const cDone = player.scoredColColor[c] || player.scoredColSpecies[c];
        const cBoth = player.scoredColColor[c] && player.scoredColSpecies[c];
        const cWill = hoverPreview && hoverPreview.valid && hoverPreview.colCompletes && hoveredCell.col === c;
        const cTag = cBoth ? '6' : cDone ? '✓3' : '3';
        cellsHtml.push(`<span class="namiji-line-badge namiji-col-badge${cDone ? ' is-done' : ''}${cWill ? ' is-preview' : ''}" title="Column ${c + 1}: ${R.COL_VP} VP for 3 matching color or species">${cTag}</span>`);
      }
      cellsHtml.push(`<span class="namiji-line-corner" aria-hidden="true">VP</span>`);

      const offeringSlotsHtml = Array.from({ length: R.OFFERING_TOKENS_START }, (_, i) => {
        const filled = i < player.offeringsRemaining;
        return `<span class="namiji-offering-slot${filled ? ' is-filled' : ''}" title="${filled ? 'Offering token ready to float into the Whirlpool' : 'Offering token floated into the Whirlpool'}"></span>`;
      }).join('');

      wrapEl.innerHTML = `<div class="namiji-rack-grid" style="--hull:${player.color.hex};--hull-dark:${player.color.dark}">
        <div class="namiji-rack-prow" aria-label="${player.offeringsRemaining} of ${R.OFFERING_TOKENS_START} Offering tokens remaining">
          <div class="namiji-offering-slots">${offeringSlotsHtml}</div>
          <svg class="namiji-rack-boat" aria-hidden="true" viewBox="0 0 40 70">
            <path fill="currentColor" d="M20 2Q0 21 7 61Q20 66 33 61Q40 21 20 2"/>
            <path fill="white" d="M20 11Q7 26 12 56H28Q33 26 20 11"/>
            <path stroke="currentColor" stroke-width="4" d="M10 31H30M10 46H30"/>
          </svg>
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
            <div class="namiji-pano-strip">${panoramaStrip(key, earned)}</div>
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
      titleEl.textContent = `${seatName(seat)}’s Sacred Rocks & Upgrades`;
      shrimpEl.innerHTML = `${crestSvg('trap')} ${player.shrimpCount} (${player.crustaceanScore} VP)`;

      let sacredHtml = '';
      if (secretCount === 0) {
        sacredHtml = `<p class="namiji-muted">No Sacred Rock cards yet.</p>`;
      } else if (!canSeePrivate) {
        sacredHtml = `<div class="namiji-secret-hidden">${crestSvg('sacred')} ${secretCount} hidden Sacred Rock ${secretCount === 1 ? 'card' : 'cards'} (private until Edo Bay)</div>`;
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
        : `<p class="namiji-muted">No Dock Upgrades drafted yet.</p>`;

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
          sail: 'Choose a coastal stop',
          place_fish: 'Place fish on 3×4 rack',
          line_continue: 'Continue or stop Line Fishing',
          pick_panorama: 'Choose a Marine Panorama',
          trap: 'Haul crustacean trap',
          sacred_rock: 'Pick a secret Sacred Rock',
          dock: 'Draft a Blue Dock Upgrade',
          swap_rack: 'Swap 2 spaces on 3×4 rack',
        };
        const isYourTurn = ctx.online ? ctx.online.seat - 1 === state.turn : true;
        statusEl.textContent = `${isYourTurn && ctx.online ? 'Your turn' : `${activeName}’s turn`} · ${phaseLabels[state.phase] || ''}`;
      }

      const noticeMsg = ctx.notice?.textContent || '';
      noticeEl.textContent = noticeMsg;
      noticeEl.hidden = !noticeMsg;

      const fishBagCount = state.fishBagCount ?? state.fishBag.length;
      const trapCount = state.crustaceanBagCount ?? state.crustaceanBag.length;
      const offeringCount = state.offeringDeckCount ?? state.offeringDeck.length;
      const sacredCount = state.sacredRockDeckCount ?? state.sacredRockDeck.length;
      bagsEl.textContent = `Fish: ${fishBagCount} · Trap: ${trapCount} · Offer: ${offeringCount} · Sacred: ${sacredCount}`;
      doubleTag.textContent = state.doubleStopsEnabled ? '4–5p Double Stops Active' : '2–3p Single Stops';

      logEl.innerHTML = state.log.slice(0, 14).map((entry) => `<li>${esc(entry)}</li>`).join('');

      // Handoff veil for local pass-and-play
      if (!ctx.online && localHandoffOpen && !state.over) {
        handoffEl.hidden = false;
        part('handoff-title').textContent = `Pass the helm to ${seatName(state.turn)}`;
        part('handoff-copy').textContent = `Tap below when ${seatName(state.turn)} is ready so private Sacred Rock objectives stay hidden.`;
      } else {
        handoffEl.hidden = true;
      }

      // Reset viewed seat back to active/own seat whenever turn changes
      if (state.revision !== lastRevision) {
        viewedSeatOverride = null;
        selectedFishIdx = 0;
        hoveredCell = null;
        swapFrom = null;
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
    }

    // Delegated interactions
    function onClick(event) {
      const btn = event.target.closest('[data-act]');
      if (!btn || !ctx) return;
      const act = btn.dataset.act;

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
      if (act === 'select-fish') {
        selectedFishIdx = Number(btn.dataset.index) || 0;
        globalThis.GameSfx?.play('uiTap');
        renderUi();
        return;
      }
      if (act === 'rack-cell') {
        const row = Number(btn.dataset.row);
        const col = Number(btn.dataset.col);
        if (ctx.state.phase === 'place_fish') {
          dispatch({ kind: 'placeFish', fishIndex: selectedFishIdx, row, col });
        } else if (ctx.state.phase === 'swap_rack') {
          if (!swapFrom) {
            swapFrom = { row, col };
            globalThis.GameSfx?.play('uiTap');
            renderUi();
          } else if (swapFrom.row === row && swapFrom.col === col) {
            swapFrom = null;
            renderUi();
          } else {
            const from = swapFrom;
            swapFrom = null;
            dispatch({ kind: 'swapRack', from, to: { row, col } });
          }
        }
        return;
      }
      if (act === 'cancel-swap') {
        swapFrom = null;
        renderUi();
        return;
      }
      if (act === 'skip-swap') {
        swapFrom = null;
        dispatch({ kind: 'skipSwap' });
        return;
      }
      if (act === 'line-draw') {
        dispatch({ kind: 'lineDraw' });
        return;
      }
      if (act === 'line-stop') {
        dispatch({ kind: 'lineStop' });
        return;
      }
      if (act === 'pick-panorama') {
        dispatch({ kind: 'pickPanorama', panorama: btn.dataset.panorama });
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
      if (cell && !cell.disabled && ctx && (ctx.state.phase === 'place_fish' || ctx.state.phase === 'swap_rack')) {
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
