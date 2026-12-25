// Namiji base voyage. Keep private draws in pending.offered or in the hidden supplies.
(() => {
  const RACK_ROWS = 3, RACK_COLS = 4;
  const ROW_VP = [5, 7, 9], COL_VP = [3, 4, 5, 6];
  const FINISH_INDEX = 60, DOCK_INDICES = [15, 30, 45];
  const OFFERING_TOKENS_START = 4, TRAP_MAX_DRAWS = 5;
  const PENALTIES = [0, 3, 6, 10, 15];
  const EARLY_BIRDS = [7, 5, 3, 2, 1];

  const SPECIES = [
    { id: 'bream', name: 'Sea Bream', short: 'Bream', glyph: '●' },
    { id: 'mackerel', name: 'Mackerel', short: 'Mackerel', glyph: '◆' },
    { id: 'spiral', name: 'Spiral', short: 'Spiral', glyph: '↻' },
    { id: 'flatfish', name: 'Angelfish', short: 'Angel', glyph: '▲' },
  ];

  const FISH_COLORS = [
    { id: 'orange', name: 'Orange', hex: '#ee9225', stroke: '#964511', tint: '#fff4c9', letter: '★' },
    { id: 'blue', name: 'Blue', hex: '#2864b8', stroke: '#172554', tint: '#dbeafe', letter: '●' },
    { id: 'green', name: 'Green', hex: '#248760', stroke: '#14532d', tint: '#d1fae5', letter: '♣' },
  ];

  const BOAT_COLORS = [
    { id: 'vermilion', name: 'Vermilion', hex: '#d94b3d', dark: '#8c281f', sail: '#fff4ec' },
    { id: 'indigo', name: 'Indigo', hex: '#2e66b2', dark: '#1c3d70', sail: '#edf5ff' },
    { id: 'ochre', name: 'Ochre', hex: '#d69e2e', dark: '#8a6113', sail: '#fffbeb' },
    { id: 'pine', name: 'Pine', hex: '#2f855a', dark: '#1c5237', sail: '#ecfdf5' },
    { id: 'plum', name: 'Plum', hex: '#8b4c9e', dark: '#542a63', sail: '#faf5ff' },
  ];

  const PANORAMAS = {
    dolphin: { id: 'dolphin', name: 'Dolphin', length: 3, bonus: 3, cardValues: [1, 2, 3], color: '#2b95b5' },
    octopus: { id: 'octopus', name: 'Octopus', length: 4, bonus: 3, cardValues: [1, 2, 3, 4], color: '#8450a6' },
    whale: { id: 'whale', name: 'Whale', length: 5, bonus: 3, cardValues: [1, 2, 3, 4, 5], color: '#254a8a' },
  };

  const STOP_TYPES = {
    start: { label: 'Starting Port', short: 'Start', color: '#8b6342' },
    line: { label: 'Angling', short: 'Line', color: '#2a7f9e' },
    net: { label: 'Net Casting', short: 'Net', color: '#c48329' },
    trap: { label: 'Crustacean Trap', short: 'Trap', color: '#cf4c3a' },
    dolphin: { label: 'Dolphin Panorama', short: 'Dolphin', color: '#2b95b5' },
    octopus: { label: 'Octopus Panorama', short: 'Octopus', color: '#8450a6' },
    whale: { label: 'Whale Panorama', short: 'Whale', color: '#254a8a' },
    sacred: { label: 'Sacred Rock', short: 'Sacred', color: '#b53a32' },
    offering: { label: 'Whirlpool', short: 'Whirlpool', color: '#d64b78' },
    dock: { label: 'Coastal Dock', short: 'Dock', color: '#7c5534' },
    finish: { label: 'Finish Port', short: 'Harbor', color: '#70492b' },
  };

  // Board diagram, counterclockwise from the fleet. Capitals mark secondary berths.
  const kinds = { d: 'dolphin', o: 'octopus', w: 'whale', a: 'line', n: 'net',
    t: 'trap', r: 'sacred', f: 'offering' };
  const legs = ['dtOafwtRAWarfn', 'TRWaoAFNDrwOFA', 'TwaRdAFWnOwFAT', 'adONrtDnrWFAoa'];
  function routeFor(clockwise) {
    const codes = legs.join('|').split('');
    if (clockwise) codes.reverse();
    return ['^', ...codes, '$'].map((code, index) => {
      const kind = kinds[code.toLowerCase()] || (index === 0 ? 'start' : index === FINISH_INDEX ? 'finish' : 'dock');
      const name = kind === 'dock' ? 'Dock ' + index / 15 : ['start','finish'].includes(kind)
        ? STOP_TYPES[kind].label : '#' + index;
      return { kind, index, name, double: /[A-Z]/.test(code) };
    });
  }
  const ROUTE = routeFor(false), reverseRoute = routeFor(true);
  const route = s => s.clockwise ? reverseRoute : ROUTE;

  function shuffle(items, rng = Math.random) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }


  // The booklet illustrates only part of both decks. Repeat illustrated cards
  // to fill the printed supply sizes rather than inventing additional powers.
  const SACRED_ROCKS = [
    ['light', 'Lighthearted', 3, 'Arrive first or second at the Finish Port.'],
    ['master', 'Master Angler', 5, 'Fill the rack, regardless of shape or color.'],
    ['fed', 'Well-Fed Fisherman', 4, 'Collect at least one Meal.'],
    ['agile', 'Agile Fingers', 4, 'Collect at least five shrimp.'],
    ['color', 'Very Colorful Fisherman', 3, 'Collect five or more fish of one color.'],
    ['shape', 'Fisherman in Good Shape', 4, 'Collect four or more fish of one shape.'],
    ['skilled', 'Skilled Fisherman', 4, 'Collect all four shapes.'],
    ['organized', 'Organized Fisherman', 4, 'Fill one column with identical fish.'],
    ['spirit', 'Reverent Spirit', 4, 'Float all four Offerings.'],
  ].map(([type, name, vp, text]) => ({ type, name, vp, text: text + ' +' + vp + ' VP' }));

  const DOCK_CARDS = [
    ['whale', 'Kokiriko', 'Whale', 'Choose any missing Whale section and score its number.'],
    ['bait', 'Stubborn Bait', 'Angling', 'After catching a spiral fish, you may angle again.'],
    ['wind', 'Windmill', 'Whirlpool', 'You may float one more Offering.'],
    ['talisman', 'Talisman', 'Sacred Rock', 'Search the deck instead of drawing two.'],
    ['meal', 'Maki', 'Meal', 'Score 5 VP now.', 5],
    ['meal', 'Dango', 'Meal', 'Score 4 VP now.', 4],
    ['meal', 'Onigiri', 'Meal', 'Score 4 VP now.', 4],
  ].map(([type, name, timing, summary, vp = 0]) => ({ type, name, timing, summary, vp }));

  function deck(cards, rng) {
    return shuffle(Array.from({ length: 20 }, (_, i) => ({ ...cards[i % cards.length], id: 'card' + i })), rng);
  }

  const countRackFish = rack => rack.flat().filter(Boolean).length;
  const column = (rack, c) => rack.map(row => row[c]);
  const same = (line, key) => line.every(f => f && f[key] === line[0][key]);
  const matches = line => same(line, 'color') || same(line, 'species');
  function rackScore(rack) {
    return rack.reduce((sum, row, i) => sum + (matches(row) ? ROW_VP[i] : 0), 0)
      + COL_VP.reduce((sum, vp, i) => sum + (matches(column(rack, i)) ? vp : 0), 0);
  }

  function previewRackPlacement(rack, fish, row, col, vertical = false) {
    if (!fish || !Number.isInteger(row) || !Number.isInteger(col)) return null;
    const cells = [[row, col]];
    if (fish.net) cells.push(vertical ? [row + 1, col] : [row, col + 1]);
    if (cells.some(([r, c]) => rack[r]?.[c] !== null)) return null;
    const touches = cells.some(([r, c]) => rack[r-1]?.[c] || rack[r+1]?.[c] || rack[r][c-1] || rack[r][c+1]);
    if (countRackFish(rack) ? !touches : row || col) return null;
    const next = rack.map(line => line.slice());
    for (const [r,c] of cells) next[r][c] = fish;
    return { rack: next, cells, points: rackScore(next) - rackScore(rack) };
  }

  function scoreSacredRock(card, p) {
    const fish = p.rack.flat().filter(Boolean);
    const group = (key, n) => fish.some(f => fish.filter(g => g[key] === f[key]).length >= n);
    const met = {
      light: p.earlyBird >= 5, master: fish.length === 12, fed: p.upgrades.some(u => u.type === 'meal'),
      agile: p.shrimpCount >= 5, color: group('color', 5), shape: group('species', 4),
      skilled: new Set(fish.map(f => f.species)).size === 4, spirit: !p.offeringsRemaining,
      organized: COL_VP.some((_, i) => same(column(p.rack, i), 'species') && same(column(p.rack, i), 'color')),
    };
    return met[card.type] ? card.vp : 0;
  }

  function breakdown(p) {
    const fishRack = rackScore(p.rack), crustaceans = p.crustaceanScore;
    const panoramas = Object.values(p.sections).flat().reduce((a,b) => a+b, 0);
    const dockBonuses = p.upgrades.reduce((sum,u) => sum + u.vp, 0);
    const { seat, panoramaBonuses, earlyBird } = p;
    return { seat, fishRack, crustaceans, panoramas, panoramaBonuses, dockBonuses, earlyBird,
      total: fishRack + crustaceans + panoramas + panoramaBonuses + dockBonuses + earlyBird };
  }
  const visibleScore = p => breakdown(p).total;
  function computeFinalScores(s) {
    s.scores = s.players.map(p => {
      const sacredItems = p.sacredRocks.map(card => ({ name: card.name, points: scoreSacredRock(card,p) }));
      const sacredRocks = sacredItems.reduce((sum,item) => sum + item.points, 0);
      const offerings = -PENALTIES[p.offeringsRemaining];
      return { ...breakdown(p), sacredItems, sacredRocks, offerings, total: visibleScore(p) + sacredRocks + offerings };
    });
    const high = Math.max(...s.scores.map(x => x.total));
    s.winners = s.scores.filter(x => x.total === high).map(x => x.seat);
    s.over = true;
    s.phase = 'over';
  }

  const boats = s => s.neutral ? [...s.players, s.neutral] : s.players;
  const occupantsAt = (s, i) => boats(s).filter(b => b.stop === i);
  // Slot 0 is nearest the route. Farther slots depart first, even on a tie at the start.
  const behind = (a,b) => a.stop - b.stop || b.slot - a.slot;
  const mover = s => s.movingNeutral ? s.neutral : s.players[s.turn];
  function nextTurn(s) {
    s.pending = null;
    s.phase = 'sail';
    const last = boats(s).slice().sort(behind)[0];
    if (last.stop === FINISH_INDEX) return computeFinalScores(s);
    s.movingNeutral = last === s.neutral;
    s.turn = s.movingNeutral ? s.players.slice().sort(behind).at(-1).seat : last.seat;
  }
  function stopCapacity(s, index) {
    const stop = route(s)[index];
    if (['dock','finish','start'].includes(stop.kind)) return boats(s).length;
    return s.doubleStopsEnabled && stop.double ? 2 : 1;
  }
  function legalMoves(s, actor = s.turn) {
    if (s.over || s.phase !== 'sail' || actor !== s.turn) return [];
    const p = mover(s), moves = [];
    for (const st of route(s).slice(p.stop + 1)) {
      if (occupantsAt(s, st.index).length < stopCapacity(s, st.index)
          && (!PANORAMAS[st.kind] || p === s.neutral || p.panoramas[st.kind] < PANORAMAS[st.kind].length)) moves.push(st.index);
      if (st.kind === 'dock') break;
    }
    return moves;
  }

  function newNamiji(playerCount = 2, { rng = Math.random, clockwise = false } = {}) {
    if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 5) throw new RangeError('Expected 2–5 players');
    const n = Math.max(3, playerCount);
    const slots = shuffle(Array.from({ length: n }, (_, i) => n-i-1), rng);
    const boat = seat => ({ seat, color: BOAT_COLORS[seat], stop: 0, slot: slots[seat] });
    const players = Array.from({ length: playerCount }, (_, seat) => ({
      ...boat(seat), rack: Array.from({ length: 3 }, () => Array(4).fill(null)),
      offeringsRemaining: 4, offeringsSpent: 0, earlyBird: 0, upgrades: [], sacredRocks: [],
      sections: { dolphin: [], octopus: [], whale: [] }, panoramas: { dolphin: 0, octopus: 0, whale: 0 },
      panoramaBonuses: 0, shrimpCount: 0, crustaceanScore: 0,
    }));
    const shapes = SPECIES.flatMap(sp => FISH_COLORS.map(c => ({ species: sp.id, color: c.id })));
    const fishBag = shuffle(Array.from({ length: 48 }, (_, i) => ({ ...shapes[i % 12], id: 'fish' + i })), rng);
    const s = {
      playerCount, players, neutral: playerCount === 2 ? boat(2) : null, clockwise, doubleStopsEnabled: n >= 4,
      docks: DOCK_INDICES.map((index,i) => ({ index, name: 'Dock ' + (i+1) })),
      earlyBirds: EARLY_BIRDS.slice(0,n), whirlpoolOfferings: [], fishBag, school: [fishBag.pop()],
      netDeck: shuffle(shapes.map((shape,i) => ({ ...shape, id: 'net' + i, net: true })), rng),
      crustaceanBag: shuffle(Array.from({ length: 50 }, (_, i) => ({ kind: i < 20 ? 'crab' : 'shrimp', value: 1 })), rng),
      sacredRockDeck: deck(SACRED_ROCKS, rng), upgradeDeck: deck(DOCK_CARDS, rng),
      panoramaBonuses: { dolphin: null, octopus: null, whale: null },
      revision: 0, over: false, winners: [], scores: null, log: [], last: null,
    };
    nextTurn(s);
    return s;
  }

  function prompt(s, phase, pending) {
    s.phase = phase;
    s.pending = pending;
  }
  function draft(s, pending, rng) {
    while (pending.order.length) {
      const seat = pending.order.shift();
      if (seat < s.playerCount) {
        s.turn = seat;
        s.movingNeutral = false;
        return prompt(s, 'dock', pending);
      }
      pending.offered.splice(Math.floor(rng() * pending.offered.length), 1);
    }
    s.upgradeDeck.push(...pending.offered);
    nextTurn(s);
  }
  function berth(s, p, slot, rng) {
    p.slot = slot;
    const group = occupantsAt(s, p.stop);
    if (group.length !== boats(s).length) return nextTurn(s);
    draft(s, {
      dockIndex: DOCK_INDICES.indexOf(p.stop),
      order: group.sort((a,b) => a.slot - b.slot).map(b => b.seat),
      offered: s.upgradeDeck.splice(0, group.length + 1),
    }, rng);
  }
  function panorama(s, p, kind, value) {
    p.sections[kind].push(value);
    const count = ++p.panoramas[kind];
    const bonusAwarded = count === PANORAMAS[kind].length && s.panoramaBonuses[kind] === null;
    if (bonusAwarded) {
      s.panoramaBonuses[kind] = p.seat;
      p.panoramaBonuses += 3;
    }
    s.last = { kind: 'panorama', bonusAwarded };
    s.log.unshift(PANORAMAS[kind].name + ' +' + value + (bonusAwarded ? ' and +3 first completion' : '') + ' VP');
    nextTurn(s);
  }
  function float(s,p) {
    if (!p.offeringsRemaining) return;
    p.offeringsRemaining--;
    p.offeringsSpent++;
    s.whirlpoolOfferings.push({ seat: p.seat, dark: p.color.dark });
  }
  function sacred(s, search) {
    if (!s.sacredRockDeck.length) return nextTurn(s);
    const offered = s.sacredRockDeck.splice(0, search ? s.sacredRockDeck.length : 2);
    prompt(s, 'sacred_rock', { offered, search });
  }
  function sail(s, a, rng) {
    if (!legalMoves(s).includes(a.to)) return 'Choose an available station before or at the next Dock.';
    const p = mover(s), st = route(s)[a.to];
    const occupied = occupantsAt(s, a.to);
    const slots = boats(s).map((_,i) => i).filter(i => !occupied.some(b => b.slot === i));
    if (st.kind === 'dock' && a.slot !== undefined && !slots.includes(a.slot)) return 'Invalid Dock slot.';
    p.stop = a.to;
    p.slot = slots[0];
    const who = s.movingNeutral ? 'Neutral' : 'Boat ' + (p.seat + 1);
    s.log.unshift(who + ' → ' + STOP_TYPES[st.kind].label + ' · ' + st.index);
    s.log.length = Math.min(s.log.length, 30);
    s.last = { kind: 'sail_' + st.kind };
    if (st.kind === 'dock') {
      s.last.kind = 'dock_arrive';
      if (slots.length > 1 && a.slot === undefined) return prompt(s, 'berth', { slots });
      return berth(s, p, a.slot ?? slots[0], rng);
    }
    if (st.kind === 'finish') {
      const value = s.earlyBirds.shift();
      if (!s.movingNeutral) p.earlyBird = value;
      s.log.unshift(who + (s.movingNeutral ? ' discards ' : ' earns ') + value + ' Early Bird VP');
      return nextTurn(s);
    }
    if (s.movingNeutral) return nextTurn(s);
    const copies = type => p.upgrades.filter(u => u.type === type).length;
    switch (st.kind) {
      case 'offering':
        float(s,p);
        if (copies('wind') && p.offeringsRemaining) return prompt(s, 'wind', { remaining: copies('wind') });
        break;
      case 'line':
        if (s.school.length || s.fishBag.length) return prompt(s, 'angle', { bait: copies('bait') });
        break;
      case 'net':
        if (s.netDeck.length) return prompt(s, 'place_fish', { fish: s.netDeck.shift() });
        break;
      case 'trap':
        if (s.crustaceanBag.length) return prompt(s, 'trap', { drawn: [], crabs: 0 });
        break;
      case 'sacred':
        if (copies('talisman')) return prompt(s, 'talisman', {});
        return sacred(s, false);
      default: {
        const options = PANORAMAS[st.kind].cardValues.filter(v => !p.sections[st.kind].includes(v));
        if (st.kind === 'whale' && copies('whale')) return prompt(s, 'whale', { options });
        return panorama(s, p, st.kind, options[0]);
      }
    }
    nextTurn(s);
  }

  function resolve(s, a, rng) {
    const t = s.pending, p = s.players[s.turn];
    switch (s.phase) {
      case 'sail':
        if (a.kind === 'reverse' && !boats(s).some(b => b.stop)) {
          s.clockwise = !s.clockwise;
          return;
        }
        if (a.kind === 'sail') return sail(s, a, rng);
        break;
      case 'berth':
        if (a.kind === 'berth' && t.slots.includes(a.slot)) return berth(s, mover(s), a.slot, rng);
        break;
      case 'dock': {
        const i = t.offered.findIndex(c => c.id === a.upgradeId);
        if (a.kind !== 'pickUpgrade' || i < 0) break;
        const [card] = t.offered.splice(i, 1);
        p.upgrades.push(card);
        s.log.unshift('Boat ' + (p.seat+1) + ' took ' + card.name);
        return draft(s, t, rng);
      }
      case 'talisman':
        if (a.kind === 'search' || a.kind === 'normal') return sacred(s, a.kind === 'search');
        break;
      case 'sacred_rock': {
        const i = t.offered.findIndex(c => c.id === a.cardId);
        if (a.kind !== 'pickSacred' || i < 0) break;
        p.sacredRocks.push(...t.offered.splice(i,1));
        s.sacredRockDeck.push(...t.offered);
        return nextTurn(s);
      }
      case 'whale':
        if (a.kind === 'section' && t.options.includes(a.value)) return panorama(s,p,'whale',a.value);
        break;
      case 'wind':
        if (a.kind === 'float') {
          float(s,p);
          if (--t.remaining && p.offeringsRemaining) return;
        } else if (a.kind !== 'pass') break;
        return nextTurn(s);
      case 'angle': {
        if (a.kind === 'pass' && t.optional) return nextTurn(s);
        if (a.kind !== 'angle') break;
        const i = s.school.findIndex(f => f.id === a.id);
        if (i < 0 && !(a.id === 'hidden' && s.fishBag.length)) break;
        const fish = i < 0 ? s.fishBag.pop() : s.school.splice(i,1)[0];
        if (s.fishBag.length) s.school.push(s.fishBag.pop());
        return prompt(s, 'place_fish', { fish, bait: t.bait });
      }
      case 'place_fish': {
        const { fish } = t;
        if (a.kind === 'release') {
          if (fish.net) s.netDeck.push(fish);
          else s.school.push(fish);
        } else if (a.kind === 'placeFish') {
          const preview = previewRackPlacement(p.rack, fish, a.row, a.col, a.vertical === true);
          if (!preview) return 'Illegal rack placement.';
          p.rack = preview.rack;
          s.last = { kind: 'place_fish', points: preview.points };
          if (preview.points) s.log.unshift('Boat ' + (p.seat+1) + ' scored ' + preview.points + ' rack VP.');
        } else break;
        if (t.bait && fish.species === 'spiral' && (s.school.length || s.fishBag.length)) {
          return prompt(s, 'angle', { optional: true, bait: t.bait - 1 });
        }
        return nextTurn(s);
      }
      case 'trap':
        if (a.kind === 'trapDraw') {
          const token = s.crustaceanBag.pop();
          t.drawn.push(token);
          s.last = { kind: 'trap_draw' };
          if (token.kind === 'crab' && ++t.crabs === 2) {
            s.crustaceanBag = shuffle([...s.crustaceanBag, ...t.drawn], rng);
            s.last.kind = 'trap_bust';
            s.log.unshift('Second crab: all ' + t.drawn.length + ' tokens returned.');
            return nextTurn(s);
          }
          if (t.drawn.length < TRAP_MAX_DRAWS && s.crustaceanBag.length) return;
        } else if (a.kind !== 'trapStop' || !t.drawn.length) break;
        p.shrimpCount += t.drawn.length - t.crabs;
        p.crustaceanScore += t.drawn.length;
        s.log.unshift('Boat ' + (p.seat+1) + ' banked ' + t.drawn.length + ' crustacean VP.');
        s.last = { kind: 'trap_bank' };
        return nextTurn(s);
    }
    return 'Invalid action for this station.';
  }
  function namijiAction(s, action, actorIndex = s.turn, rng = Math.random) {
    if (s.over) return 'Voyage complete.';
    if (!action || typeof action.kind !== 'string') return 'Invalid action.';
    if (actorIndex !== s.turn) return 'Not your turn.';
    if (action.revision !== undefined && action.revision !== s.revision) return 'Game changed. Try again.';
    const error = resolve(s, action, rng);
    if (error) return error;
    s.revision++;
    return null;
  }

  function sanitizeNamijiState(s, viewer) {
    const { fishBag, netDeck, crustaceanBag, sacredRockDeck, upgradeDeck } = s;
    const view = {};
    for (const key of ['playerCount', 'neutral', 'movingNeutral', 'clockwise', 'doubleStopsEnabled',
      'docks', 'earlyBirds', 'whirlpoolOfferings', 'school', 'panoramaBonuses', 'turn', 'phase',
      'pending', 'revision', 'over', 'winners', 'scores', 'log', 'last']) view[key] = s[key];
    for (const [key, supply] of Object.entries({ fishBag, netDeck, crustaceanBag, sacredRockDeck, upgradeDeck })) {
      view[key + 'Count'] = supply.length;
    }
    view.crustaceanCrabsRemaining = crustaceanBag.filter(t => t.kind === 'crab').length;
    view.players = s.players.map(p => ({ ...p, sacredRockCount: p.sacredRocks.length,
      sacredRocks: s.over || p.seat === viewer ? p.sacredRocks : [] }));
    if (s.pending?.offered && viewer !== s.turn) {
      view.pending = { ...s.pending, offeredCount: s.pending.offered.length, offered: null };
    }
    return structuredClone(view);
  }

  const api = { RACK_ROWS, RACK_COLS, ROW_VP, COL_VP, FINISH_INDEX, DOCK_INDICES, OFFERING_TOKENS_START,
    TRAP_MAX_DRAWS, PENALTIES, EARLY_BIRDS, SPECIES, FISH_COLORS, BOAT_COLORS, PANORAMAS, STOP_TYPES,
    ROUTE, route, boats, mover, SACRED_ROCKS, DOCK_CARDS, newNamiji, legalMoves, stopCapacity, occupantsAt,
    countRackFish, visibleScore, matches, column, rackScore, previewRackPlacement, scoreSacredRock,
    computeFinalScores, namijiAction, sanitizeNamijiState };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.NamijiRules = api;
})();
