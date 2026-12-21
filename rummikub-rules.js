(() => {
  const COLORS = ['red', 'blue', 'amber', 'black'];
  const COLOR_ORDER = { red: 0, blue: 1, amber: 2, black: 3 };
  const INITIAL_MELD_MIN = 30;
  const INITIAL_HAND_SIZE = 14;

  const JOKER_KINDS = ['classic', 'double', 'color', 'mirror'];

  function jokerType(tile) {
    if (!tile || !tile.joker) return null;
    return tile.jokerKind || 'classic';
  }

  function createTileDeck() {
    const tiles = [];
    let id = 0;
    for (let copy = 0; copy < 2; copy++) {
      for (const color of COLORS) {
        for (let number = 1; number <= 13; number++) {
          tiles.push({ id: id++, color, number, joker: false });
        }
      }
    }
    // Rummikub With a Twist: 8 Jokers (2 Classic, 2 Double, 2 Color Change, 2 Mirror)
    tiles.push({ id: id++, color: 'red', number: 0, joker: true, jokerKind: 'classic' });
    tiles.push({ id: id++, color: 'black', number: 0, joker: true, jokerKind: 'classic' });
    tiles.push({ id: id++, color: 'blue', number: 0, joker: true, jokerKind: 'double' });
    tiles.push({ id: id++, color: 'amber', number: 0, joker: true, jokerKind: 'double' });
    tiles.push({ id: id++, color: 'red', number: 0, joker: true, jokerKind: 'color' });
    tiles.push({ id: id++, color: 'blue', number: 0, joker: true, jokerKind: 'color' });
    tiles.push({ id: id++, color: 'amber', number: 0, joker: true, jokerKind: 'mirror' });
    tiles.push({ id: id++, color: 'black', number: 0, joker: true, jokerKind: 'mirror' });
    return tiles;
  }

  function shuffle(items, random = Math.random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function sortRackByNumber(rack) {
    return [...rack].sort((a, b) => {
      if (a.joker !== b.joker) return a.joker ? 1 : -1;
      if (a.number !== b.number) return a.number - b.number;
      if (COLOR_ORDER[a.color] !== COLOR_ORDER[b.color]) {
        return COLOR_ORDER[a.color] - COLOR_ORDER[b.color];
      }
      return a.id - b.id;
    });
  }

  function sortRackByColor(rack) {
    return [...rack].sort((a, b) => {
      if (a.joker !== b.joker) return a.joker ? 1 : -1;
      if (COLOR_ORDER[a.color] !== COLOR_ORDER[b.color]) {
        return COLOR_ORDER[a.color] - COLOR_ORDER[b.color];
      }
      if (a.number !== b.number) return a.number - b.number;
      return a.id - b.id;
    });
  }

  function newRummikub(playerCount = 2, random = Math.random) {
    const count = Math.max(2, Math.min(4, Math.floor(Number(playerCount) || 2)));
    const deck = shuffle(createTileDeck(), random);
    const racks = [];
    for (let p = 0; p < count; p++) {
      racks.push(sortRackByNumber(deck.splice(0, INITIAL_HAND_SIZE)));
    }
    return {
      playerCount: count,
      pool: deck,
      racks,
      table: [],
      melded: Array(count).fill(false),
      turn: 0,
      turnNumber: 1,
      consecutivePasses: 0,
      over: false,
      winner: null,
      winners: [],
      scores: null,
      lastAction: null,
    };
  }

  function checkMirrorSet(tiles) {
    const n = tiles.length;
    if (n < 3 || n % 2 === 0) return null;
    const mid = (n - 1) / 2;
    if (jokerType(tiles[mid]) !== 'mirror') return null;
    let points = 0;
    for (let k = 0; k < mid; k++) {
      const left = tiles[mid - 1 - k];
      const right = tiles[mid + 1 + k];
      const lt = jokerType(left);
      const rt = jokerType(right);
      if ((lt && lt !== 'classic') || (rt && rt !== 'classic')) return null;
      if (!lt && !rt) {
        if (left.number !== right.number || left.color !== right.color) return null;
        points += left.number * 2;
      } else if (!lt && rt === 'classic') {
        points += left.number * 2;
      } else if (lt === 'classic' && !rt) {
        points += right.number * 2;
      } else {
        return null;
      }
    }
    return {
      valid: true,
      kind: 'mirror',
      points,
      orderedTiles: [...tiles],
    };
  }

  function checkGroup(tiles) {
    if (tiles.some((t) => jokerType(t) === 'color' || jokerType(t) === 'mirror')) return null;
    const effectiveSize = tiles.reduce((sum, t) => sum + (jokerType(t) === 'double' ? 2 : 1), 0);
    if (effectiveSize < 3 || effectiveSize > 4) return null;
    const regulars = tiles.filter((t) => !t.joker);
    if (regulars.length === 0) return null;
    const num = regulars[0].number;
    const seenColors = new Set();
    for (const tile of regulars) {
      if (tile.number !== num) return null;
      if (seenColors.has(tile.color)) return null;
      seenColors.add(tile.color);
    }
    const orderedTiles = [
      ...regulars.sort((a, b) => COLOR_ORDER[a.color] - COLOR_ORDER[b.color]),
      ...tiles.filter((t) => t.joker),
    ];
    return {
      valid: true,
      kind: 'group',
      points: num * effectiveSize,
      orderedTiles,
    };
  }

  function checkOrderedRun(tiles) {
    if (tiles.some((t) => jokerType(t) === 'mirror')) return null;
    const totalSpan = tiles.reduce((sum, t) => sum + (jokerType(t) === 'double' ? 2 : 1), 0);
    if (totalSpan < 3 || totalSpan > 13) return null;
    const regulars = tiles.filter((t) => !t.joker);
    if (regulars.length === 0) return null;

    let pos = 0;
    let start = null;
    let segColor = null;
    let prevSegColor = null;
    let afterColorChange = false;

    for (const tile of tiles) {
      const jt = jokerType(tile);
      if (jt === 'color') {
        if (segColor !== null) prevSegColor = segColor;
        segColor = null;
        afterColorChange = true;
        pos += 1;
        continue;
      }
      if (jt === 'double') {
        pos += 2;
        continue;
      }
      if (jt === 'classic') {
        pos += 1;
        continue;
      }
      const impliedStart = tile.number - pos;
      if (start === null) start = impliedStart;
      else if (start !== impliedStart) return null;

      if (segColor === null) {
        if (afterColorChange && prevSegColor && tile.color === prevSegColor) return null;
        segColor = tile.color;
      } else if (tile.color !== segColor) {
        return null;
      }
      pos += 1;
    }

    if (start === null || start < 1 || start + totalSpan - 1 > 13) return null;
    const points = ((2 * start + totalSpan - 1) * totalSpan) / 2;
    return {
      valid: true,
      kind: 'run',
      points,
      orderedTiles: [...tiles],
    };
  }

  function checkUnorderedRun(tiles) {
    if (tiles.some((t) => jokerType(t) === 'color' || jokerType(t) === 'mirror')) return null;
    const totalSpan = tiles.reduce((sum, t) => sum + (jokerType(t) === 'double' ? 2 : 1), 0);
    if (totalSpan < 3 || totalSpan > 13) return null;
    const regulars = tiles.filter((t) => !t.joker);
    if (regulars.length === 0) return null;
    const color = regulars[0].color;
    const byNumber = new Map();
    let minNum = 14;
    let maxNum = 0;
    for (const tile of regulars) {
      if (tile.color !== color) return null;
      if (byNumber.has(tile.number)) return null;
      byNumber.set(tile.number, tile);
      if (tile.number < minNum) minNum = tile.number;
      if (tile.number > maxNum) maxNum = tile.number;
    }
    if (maxNum - minNum + 1 > totalSpan) return null;

    const doubles = tiles.filter((t) => jokerType(t) === 'double');
    const classics = tiles.filter((t) => jokerType(t) === 'classic');
    const maxStart = Math.min(minNum, 13 - totalSpan + 1);
    const minStart = Math.max(1, maxNum - totalSpan + 1);

    // Pick the highest legal starting value where all Double Jokers fit into 2-slot gaps.
    for (let start = maxStart; start >= minStart; start--) {
      let doubleCapacity = 0;
      let runGap = 0;
      for (let v = start; v < start + totalSpan; v++) {
        if (byNumber.has(v)) {
          doubleCapacity += Math.floor(runGap / 2);
          runGap = 0;
        } else {
          runGap += 1;
        }
      }
      doubleCapacity += Math.floor(runGap / 2);
      if (doubleCapacity < doubles.length) continue;

      const orderedTiles = [];
      let dIdx = 0;
      let cIdx = 0;
      let v = start;
      while (v < start + totalSpan) {
        if (byNumber.has(v)) {
          orderedTiles.push(byNumber.get(v));
          v += 1;
        } else if (dIdx < doubles.length && v + 1 < start + totalSpan && !byNumber.has(v + 1)) {
          orderedTiles.push(doubles[dIdx++]);
          v += 2;
        } else {
          orderedTiles.push(classics[cIdx++]);
          v += 1;
        }
      }
      const points = ((2 * start + totalSpan - 1) * totalSpan) / 2;
      return {
        valid: true,
        kind: 'run',
        points,
        orderedTiles,
      };
    }
    return null;
  }

  function validateSet(tiles) {
    if (!Array.isArray(tiles) || tiles.length === 0) {
      return { valid: false, reason: 'Needs at least 3 tiles' };
    }
    const effectiveSize = tiles.reduce((sum, t) => sum + (jokerType(t) === 'double' ? 2 : 1), 0);
    if (effectiveSize < 3) {
      return { valid: false, reason: 'Needs at least 3 tiles' };
    }
    if (effectiveSize > 13) {
      return { valid: false, reason: 'Set cannot exceed 13 tiles' };
    }
    const regulars = tiles.filter((t) => !t.joker);
    if (regulars.length === 0) {
      return { valid: false, reason: 'Needs at least 1 numbered tile' };
    }

    if (tiles.some((t) => jokerType(t) === 'mirror')) {
      const mirrorRes = checkMirrorSet(tiles);
      if (mirrorRes) return mirrorRes;
      return { valid: false, reason: 'Mirror Joker needs matching tiles on both sides' };
    }

    const groupRes = checkGroup(tiles);
    const orderedRun = checkOrderedRun(tiles);
    const runRes = orderedRun || checkUnorderedRun(tiles);

    if (groupRes && runRes) {
      return runRes.points >= groupRes.points ? runRes : groupRes;
    }
    if (orderedRun) return orderedRun;
    if (groupRes) return groupRes;
    if (runRes) return runRes;

    // Produce a helpful reason for UI feedback.
    if (tiles.some((t) => jokerType(t) === 'color')) {
      return { valid: false, reason: 'Color Change Joker connects a run across two different colors' };
    }
    const sameNumber = regulars.every((t) => t.number === regulars[0].number);
    const sameColor = regulars.every((t) => t.color === regulars[0].color);
    if (sameNumber) {
      if (effectiveSize > 4) return { valid: false, reason: 'Groups can have at most 4 tiles' };
      return { valid: false, reason: 'Group colors must be distinct' };
    }
    if (sameColor) {
      const nums = regulars.map((t) => t.number);
      if (new Set(nums).size !== nums.length) {
        return { valid: false, reason: 'Run cannot have duplicate numbers' };
      }
      return { valid: false, reason: 'Run numbers must be consecutive' };
    }
    return { valid: false, reason: 'Must be same number (different colors) or same-color run' };
  }

  function rackPenalty(rack) {
    let total = 0;
    for (const tile of rack) {
      total += tile.joker ? 30 : tile.number;
    }
    return total;
  }

  function setSignature(ids) {
    return [...ids].sort((a, b) => a - b).join(',');
  }

  function normalizeSetIdInput(nextTableSets) {
    if (!Array.isArray(nextTableSets)) return null;
    const cleaned = [];
    for (const set of nextTableSets) {
      if (!Array.isArray(set)) return null;
      if (set.length === 0) continue;
      const ids = [];
      for (const item of set) {
        const id = typeof item === 'object' && item !== null ? item.id : item;
        if (!Number.isInteger(id)) return null;
        ids.push(id);
      }
      cleaned.push(ids);
    }
    return cleaned;
  }

  function validateTurn(state, playerIdx, nextTableSets) {
    if (state.over) return { ok: false, error: 'This match is over.' };
    if (playerIdx !== state.turn) return { ok: false, error: 'It is not your turn yet.' };
    const setsOfIds = normalizeSetIdInput(nextTableSets);
    if (!setsOfIds) return { ok: false, error: 'Invalid table arrangement.' };

    const tileById = new Map();
    const prevTableIds = new Set();
    for (const set of state.table) {
      for (const tile of set) {
        tileById.set(tile.id, tile);
        prevTableIds.add(tile.id);
      }
    }
    const rackIds = new Set();
    for (const tile of state.racks[playerIdx]) {
      tileById.set(tile.id, tile);
      rackIds.add(tile.id);
    }

    const seenIds = new Set();
    const orderedSets = [];
    const setResults = [];
    for (let i = 0; i < setsOfIds.length; i++) {
      const idList = setsOfIds[i];
      const tiles = [];
      for (const id of idList) {
        if (seenIds.has(id)) {
          return { ok: false, error: 'Duplicate tile detected on the table.' };
        }
        const tile = tileById.get(id);
        if (!tile) {
          return { ok: false, error: 'Unknown tile on the table.' };
        }
        seenIds.add(id);
        tiles.push(tile);
      }
      const res = validateSet(tiles);
      if (!res.valid) {
        return { ok: false, error: `Set ${i + 1}: ${res.reason}.` };
      }
      orderedSets.push(res.orderedTiles);
      setResults.push(res);
    }

    for (const id of prevTableIds) {
      if (!seenIds.has(id)) {
        return { ok: false, error: 'All tiles already on the table must stay on the table.' };
      }
    }

    const playedIds = new Set();
    for (const id of seenIds) {
      if (rackIds.has(id)) playedIds.add(id);
    }
    if (playedIds.size === 0) {
      return { ok: false, error: 'Play at least one tile from your rack, or draw a tile.' };
    }

    let meldPoints = 0;
    if (!state.melded[playerIdx]) {
      // Initial meld: existing table sets must remain completely untouched, and new sets use only rack tiles totaling >= 30 pts.
      const prevSigs = state.table.map((set) => setSignature(set.map((t) => t.id)));
      const remainingPrev = new Map();
      for (const sig of prevSigs) {
        remainingPrev.set(sig, (remainingPrev.get(sig) || 0) + 1);
      }

      for (let i = 0; i < setsOfIds.length; i++) {
        const ids = setsOfIds[i];
        const sig = setSignature(ids);
        const count = remainingPrev.get(sig) || 0;
        if (count > 0) {
          remainingPrev.set(sig, count - 1);
          continue;
        }
        // Must be a brand-new set made exclusively from rack tiles.
        if (ids.some((id) => !rackIds.has(id))) {
          return {
            ok: false,
            error: 'Before your 30-point initial meld, you cannot rearrange or add to existing table sets.',
          };
        }
        meldPoints += setResults[i].points;
      }

      for (const left of remainingPrev.values()) {
        if (left > 0) {
          return {
            ok: false,
            error: 'Before your 30-point initial meld, existing table sets must stay intact.',
          };
        }
      }

      if (meldPoints < INITIAL_MELD_MIN) {
        return {
          ok: false,
          error: `Initial meld must total at least ${INITIAL_MELD_MIN} points (currently ${meldPoints}).`,
        };
      }
    }

    return { ok: true, orderedSets, playedIds, meldPoints };
  }

  function finishWithWinner(state, winnerIdx) {
    const penalties = state.racks.map((rack) => rackPenalty(rack));
    const totalOpponentPenalty = penalties.reduce((sum, p, i) => (i === winnerIdx ? sum : sum + p), 0);
    const scores = penalties.map((p, i) => (i === winnerIdx ? totalOpponentPenalty : -p));
    state.over = true;
    state.winner = winnerIdx;
    state.winners = [winnerIdx];
    state.scores = scores;
  }

  function finishBlocked(state) {
    const penalties = state.racks.map((rack) => rackPenalty(rack));
    const minPenalty = Math.min(...penalties);
    const winners = penalties.flatMap((p, i) => (p === minPenalty ? [i] : []));
    const scores = penalties.map((p) => -p);
    if (winners.length === 1) {
      const w = winners[0];
      const othersSum = penalties.reduce((sum, p, i) => (i === w ? sum : sum + (p - minPenalty)), 0);
      scores[w] = othersSum;
    }
    state.over = true;
    state.winner = winners.length === 1 ? winners[0] : null;
    state.winners = winners;
    state.scores = scores;
  }

  function commitTurn(state, playerIdx, nextTableSets) {
    const check = validateTurn(state, playerIdx, nextTableSets);
    if (!check.ok) return check.error;

    const wasFirstMeld = !state.melded[playerIdx];
    state.table = check.orderedSets;
    state.racks[playerIdx] = state.racks[playerIdx].filter((t) => !check.playedIds.has(t.id));
    if (wasFirstMeld) state.melded[playerIdx] = true;
    state.consecutivePasses = 0;
    state.lastAction = {
      type: 'play',
      player: playerIdx,
      count: check.playedIds.size,
      initialMeld: wasFirstMeld ? check.meldPoints : null,
    };

    if (state.racks[playerIdx].length === 0) {
      finishWithWinner(state, playerIdx);
      return null;
    }

    state.turn = (state.turn + 1) % state.playerCount;
    state.turnNumber += 1;
    return null;
  }

  function tileSynergy(rack, candidate, needsMeld) {
    if (candidate.joker) return 9;
    let score = 0;
    let sameNumDiffColor = 0;
    let nearSameColor = 0;
    for (const t of rack) {
      if (t.joker) continue;
      if (t.number === candidate.number && t.color !== candidate.color) sameNumDiffColor++;
      if (t.color === candidate.color) {
        const diff = Math.abs(t.number - candidate.number);
        if (diff === 1) nearSameColor += 2;
        else if (diff === 2) nearSameColor += 1;
      }
    }
    score += Math.min(3, sameNumDiffColor) * 3.5 + Math.min(4, nearSameColor) * 2.2;
    if (needsMeld && candidate.number >= 8) score += 1.5;
    return score;
  }

  function nudgeLuckyRack(state, playerIdx, random = Math.random) {
    const rack = state.racks[playerIdx];
    if (!rack || state.pool.length < 10) return;
    const needsMeld = !state.melded[playerIdx];
    for (let swaps = 0; swaps < 2; swaps++) {
      // Find a low-synergy non-joker tile in rack
      let worstIdx = -1;
      let worstScore = Infinity;
      for (let i = 0; i < rack.length; i++) {
        if (rack[i].joker) continue;
        const without = rack.filter((_, idx) => idx !== i);
        const sc = tileSynergy(without, rack[i], needsMeld);
        if (sc < worstScore) {
          worstScore = sc;
          worstIdx = i;
        }
      }
      if (worstIdx === -1 || worstScore >= 6) break;
      const without = rack.filter((_, idx) => idx !== worstIdx);
      // Sample up to 8 non-joker candidates from the pool
      let bestPoolIdx = -1;
      let bestScore = worstScore + 1.5;
      for (let k = 0; k < 8; k++) {
        const pIdx = Math.floor(random() * state.pool.length);
        const cand = state.pool[pIdx];
        if (cand.joker) continue;
        const sc = tileSynergy(without, cand, needsMeld);
        if (sc > bestScore) {
          bestScore = sc;
          bestPoolIdx = pIdx;
        }
      }
      if (bestPoolIdx !== -1) {
        const tmp = rack[worstIdx];
        rack[worstIdx] = state.pool[bestPoolIdx];
        state.pool[bestPoolIdx] = tmp;
      }
    }
    state.racks[playerIdx] = sortRackByNumber(rack);
  }

  function drawTile(state, playerIdx, { lucky = false, random = Math.random } = {}) {
    if (state.over) return 'This match is over.';
    if (playerIdx !== state.turn) return 'It is not your turn yet.';

    if (state.pool.length > 0) {
      let drawn;
      if (lucky && state.pool.length > 3 && random() < 0.7) {
        const sampleCount = Math.min(5, state.pool.length);
        const rack = state.racks[playerIdx];
        const needsMeld = !state.melded[playerIdx];
        let bestIdx = state.pool.length - 1;
        let bestScore = -1;
        for (let k = 0; k < sampleCount; k++) {
          const idx = Math.floor(random() * state.pool.length);
          const sc = tileSynergy(rack, state.pool[idx], needsMeld);
          if (sc > bestScore) {
            bestScore = sc;
            bestIdx = idx;
          }
        }
        [drawn] = state.pool.splice(bestIdx, 1);
      } else {
        drawn = state.pool.pop();
      }
      state.racks[playerIdx].push(drawn);
      state.consecutivePasses = 0;
      state.lastAction = { type: 'draw', player: playerIdx, tile: drawn };
    } else {
      state.consecutivePasses += 1;
      state.lastAction = { type: 'pass', player: playerIdx };
      if (state.consecutivePasses >= state.playerCount) {
        finishBlocked(state);
        return null;
      }
    }

    state.turn = (state.turn + 1) % state.playerCount;
    state.turnNumber += 1;
    return null;
  }

  function sanitizeRummikubState(state, viewerIdx) {
    const lastAction = state.lastAction
      ? (state.lastAction.type === 'draw' && !state.over && state.lastAction.player !== viewerIdx
        ? { type: 'draw', player: state.lastAction.player }
        : state.lastAction)
      : null;
    return {
      playerCount: state.playerCount,
      poolCount: state.pool.length,
      racks: state.racks.map((rack, i) => (state.over || i === viewerIdx ? rack : null)),
      rackCounts: state.racks.map((rack) => rack.length),
      table: state.table,
      melded: state.melded,
      turn: state.turn,
      turnNumber: state.turnNumber,
      consecutivePasses: state.consecutivePasses,
      over: state.over,
      winner: state.winner,
      winners: state.winners,
      scores: state.scores,
      lastAction,
    };
  }

  const api = {
    COLORS,
    INITIAL_MELD_MIN,
    INITIAL_HAND_SIZE,
    createTileDeck,
    newRummikub,
    validateSet,
    validateTurn,
    commitTurn,
    drawTile,
    nudgeLuckyRack,
    rackPenalty,
    sortRackByNumber,
    sortRackByColor,
    sanitizeRummikubState,
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.RummikubRules = api;
})();
