(() => {
  const { nodes, regions, edges } = typeof module === 'object' && module.exports ? require('./trekking-map.js') : TrekkingMap;
  const TREK = {
    b: { name: 'Blue', icon: 'Water', hex: '#68bbdd' }, g: { name: 'Green', icon: 'Nature', hex: '#82c591' },
    p: { name: 'Purple', icon: 'Culture', hex: '#c596ce' }, r: { name: 'Red', icon: 'Camera', hex: '#ea8e88' },
    y: { name: 'Yellow', icon: 'Adventure', hex: '#eec762' },
  };
  const SOUVENIRS = [
    { name: 'Crafts', color: 'Yellow', hex: '#edc44a', vp: [7, 12] },
    { name: 'Figurines', color: 'Blue', hex: '#4d9bd7', vp: [6, 11] },
    { name: 'Clothing', color: 'Red', hex: '#db594a', vp: [5, 10] },
    { name: 'Postcards', color: 'White', hex: '#fff2dd', vp: [4, 9] },
  ];
  const TOURS = Object.fromEntries(Object.values(nodes).filter(n => !n.airport).map(n => [n.id, { cost: [...n.pips], vp: n.vp }]));
  const JOURNEYS = {
    exchange: { face: 'A', name: 'Exchange Rate', steps: [{ tour: 1 }, { token: 3 }] },
    stay: { face: 'A', name: 'Staycation', steps: [{ blind: 2 }, { token: 5 }] },
    places: { face: 'A', name: "Oh the Places You'll Go", steps: [{ jump: 'empty' }, { tour: 1 }] },
    sky: { face: 'A', name: "Sky's the Limit", steps: [{ tour: 1 }, { jump: 'airport' }] },
    inclusive: { face: 'A', name: 'All-Inclusive', steps: [{ tour: 2 }] },
    ships: { face: 'A', name: 'Ships in the Night', steps: [{ swap: true }, { blind: 3 }] },
    wish: { face: 'B', name: 'Wish You Were Here', steps: [{ jump: 'any' }] },
    catch: { face: 'B', name: 'Catch Me If You Can', steps: [{ walk: 4 }, { blind: 2 }] },
    bumpy: { face: 'B', name: 'A Bumpy Ride', steps: [{ recolor: true }, { blind: 3 }] },
    wander: { face: 'B', name: 'Wanderlust', steps: [{ walk: 6 }, { token: 3 }] },
    passport: { face: 'B', name: 'Passport to My Heart', steps: [{ jump: 'airport' }, { blind: 3 }] },
    baggage: { face: 'B', name: 'Baggage Claim', steps: [{ jump: 'regional' }, { collect: true }] },
  };
  const SET_POINTS = [[0, 3, 6, 10, 15], [0, 5, 10, 17, 25]];
  const AIRPORTS = Object.values(nodes).filter(n => n.airport).map(n => n.id);
  const NODE_IDS = Object.keys(nodes);
  const NODE_INDEX = Object.fromEntries(NODE_IDS.map((id, i) => [id, i]));
  const LINKS = NODE_IDS.map(() => []);
  edges.forEach(([a, b], index) => {
    LINKS[NODE_INDEX[a]].push([NODE_INDEX[b], index]);
    LINKS[NODE_INDEX[b]].push([NODE_INDEX[a], index]);
  });
  const MAX_LEGS = edges.length;
  const sum = values => values.reduce((a, b) => a + b, 0);
  const counts = () => [0, 0, 0, 0];
  function shuffle(items, random) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  function newTrekking(playerCount = 2, random = Math.random) {
    if (![2, 3, 4, 5].includes(playerCount)) throw new RangeError('Trekking requires 2–5 players.');
    const deck = shuffle(Object.keys(TREK).flatMap(color => [1, 2, 3].flatMap(value =>
      Array.from({ length: [7, 5, 3][value - 1] }, (_, copy) => ({ id: `${color}${value}-${copy}`, color, value })))), random);
    const tourDeck = shuffle(Object.keys(TOURS), random);
    const sites = Object.values(nodes).filter(n => n.cubesAt <= playerCount);
    // The board has 42 legal cube spaces at three players. Use the corrected
    // three-player recipe: remove 2 yellow, 1 blue, 1 red and 2 white.
    const quantities = playerCount === 2 ? [9, 9, 9, 9] : playerCount === 3 ? [10, 11, 11, 10] : [12, 12, 12, 12];
    const cubes = shuffle(quantities.flatMap((n, c) => Array(n).fill(c)), random);
    const regionTokens = shuffle([2, 2, 3, 3, 4, 4, 5, 5, 6, 6], random).slice(0, regions.length);
    const journeys = ['A', 'B'].map(face => shuffle(Object.keys(JOURNEYS).filter(id => JOURNEYS[id].face === face), random)[0]);
    const players = Array.from({ length: playerCount }, () => ({ at: null, hand: deck.splice(-3), suitcase: counts(), tours: [], regions: [], tokens: 0 }));
    return {
      players, souvenirs: Object.fromEntries(sites.map((n, i) => [n.id, cubes[i]])), journeys,
      deck, discard: [], market: deck.splice(-4), tourDeck, tourMarket: tourDeck.splice(-4),
      regionTokens, regionOwners: regions.map(() => null), majorities: SOUVENIRS.map(() => null),
      tokens: { 3: 18, 5: 12 }, firstPlayer: 0, turn: 0, turnNumber: 0, round: 1, phase: 'setup',
      drawLeft: 0, journey: null, revision: 0, finale: null, over: false, last: null, lastMove: null,
      scores: null, winners: [],
    };
  }
  const occupied = (s, actor) => new Set(s.players.flatMap((p, i) => i !== actor && p.at ? [p.at] : []));
  const openAirports = (s, actor) => {
    const blocked = occupied(s, actor);
    return AIRPORTS.filter(id => !blocked.has(id) && s.players[actor].at !== id);
  };
  const road = (a, b) => a < b ? a + ':' + b : b + ':' + a;
  function validPath(s, actor, path, steps) {
    if (!Array.isArray(path) || path.length !== steps + 1 || path[0] !== s.players[actor].at || path.at(-1) === path[0]) return false;
    const blocked = occupied(s, actor), used = new Set();
    return path.slice(1).every((id, i) => {
      const from = path[i];
      if (!nodes[from]?.neighbors.includes(id) || blocked.has(id)) return false;
      const key = road(from, id);
      if (used.has(key)) return false;
      used.add(key);
      return true;
    });
  }
  function routesFrom(s, actor, steps, { upTo = false, first = false, to = null } = {}) {
    const routes = new Map(), start = NODE_INDEX[s.players[actor].at];
    if (start === undefined || !Number.isInteger(steps) || steps < 1 || steps > MAX_LEGS) return routes;
    if (to !== null && (typeof to !== 'string' || !Object.hasOwn(NODE_INDEX, to))) return routes;
    const target = to === null ? null : NODE_INDEX[to];
    const blocked = new Uint8Array(NODE_IDS.length);
    for (const id of occupied(s, actor)) blocked[NODE_INDEX[id]] = 1;
    // A shortest path already suffices for "up to" moves, and is a lower
    // bound on how many legs are needed to reach each possible exact stop.
    const distance = new Int8Array(NODE_IDS.length).fill(-1), from = new Int8Array(NODE_IDS.length).fill(-1);
    const queue = [start];
    distance[start] = 0;
    for (const id of queue) {
      if (id !== start && upTo && (target === null || id === target)) {
        const path = [];
        for (let p = id; p >= 0; p = from[p]) path.push(NODE_IDS[p]);
        routes.set(NODE_IDS[id], path.reverse());
        if (first || target !== null) return routes;
      }
      if (distance[id] === steps) continue;
      for (const [n] of LINKS[id]) if (!blocked[n] && distance[n] < 0) {
        distance[n] = distance[id] + 1;
        from[n] = id;
        queue.push(n);
      }
    }
    if (upTo || queue.length === 1 || (target !== null && (target === start || distance[target] < 0))) return routes;
    const used = new Uint8Array(MAX_LEGS), path = [start];
    const seen = new Uint32Array(NODE_IDS.length), work = new Uint8Array(NODE_IDS.length);
    let visit = 0;
    function canExtend(at, remaining) {
      work[0] = at; seen[at] = ++visit;
      let degree = 0, odd = 0, count = 1;
      for (let i = 0; i < count; i++) {
        const id = work[i];
        let neighbors = 0;
        for (const [n, edge] of LINKS[id]) if (!blocked[n] && !used[edge]) {
          if (seen[n] !== visit) { seen[n] = visit; work[count++] = n; }
          neighbors++;
        }
        degree += neighbors;
        odd += neighbors % 2;
      }
      // A trail can include at most two odd-degree endpoints; excluding an
      // edge can fix at most two odd vertices.
      return degree / 2 - Math.max(0, (odd - 2) / 2) >= remaining && (target === null || seen[target] === visit);
    }
    function walk(at, remaining) {
      if (!remaining) {
        if (at !== start && (target === null || target === at)) {
          const id = NODE_IDS[at];
          if (!routes.has(id)) routes.set(id, path.map(i => NODE_IDS[i]));
          return first || target !== null || routes.size === queue.length - 1;
        }
        return false;
      }
      if (remaining >= 12 && !canExtend(at, remaining)) return false;
      for (const [next, edge] of LINKS[at]) {
        if (blocked[next] || used[edge]) continue;
        used[edge] = 1; path.push(next);
        if (walk(next, remaining - 1)) return true;
        path.pop(); used[edge] = 0;
      }
      return false;
    }
    walk(start, steps);
    return routes;
  }
  function mustMove(s, actor) {
    // If any longer legal walk exists, its prefix also works with the smallest card.
    const hand = s.players[actor].hand;
    return hand.length > 0 && routesFrom(s, actor, Math.min(...hand.map(c => c.value)), { first: true }).size > 0;
  }
  function selectedCards(hand, ids) {
    if (!Array.isArray(ids) || ids.length > hand.length || new Set(ids).size !== ids.length) return null;
    const cards = ids.map(id => hand.find(c => c.id === id));
    return cards.every(Boolean) ? cards : null;
  }
  function tourPayment(cards, id, discount = 0, exact = false) {
    if (!Object.hasOwn(TOURS, id)) return false;
    const need = [...TOURS[id].cost];
    const length = Math.max(0, need.length - discount);
    if (exact && cards.length !== length) return false;
    let matched = 0;
    for (const c of cards) {
      const i = need.indexOf(c.color);
      if (i === -1) { if (exact) return false; }
      else { need.splice(i, 1); matched++; }
    }
    return matched >= length;
  }
  const journeyPayment = cards => cards.length === 2 && cards[0].color === cards[1].color;
  const canJourney = hand => hand.some((c, i) => hand.findIndex(d => d.color === c.color) !== i);
  const currentStep = s => s.journey ? JOURNEYS[s.journey.id].steps[s.journey.step] : null;
  const canPassAction = (s, actor = s.turn) => {
    const p = s.players[actor];
    return s.phase === 'choose' && !blindAvailable(s) && !s.market.length && !canJourney(p.hand) &&
      !(s.tourMarket.includes(p.at) && tourPayment(p.hand, p.at));
  };
  const setsVP = (s, p) => SET_POINTS[s.players.length === 2 ? 0 : 1][Math.min(4, ...p.suitcase)];
  const majorityVP = (s, color) => SOUVENIRS[color].vp[s.players.length === 2 ? 0 : 1];
  const tourSlotBonus = (s, index) => {
    const slot = index + 4 - s.tourMarket.length; // Remaining cards still slide towards the right edge.
    return slot === 3 ? s.tokens[5] ? 5 : s.tokens[3] ? 3 : 0 : slot === 2 && s.tokens[3] && s.tokens[5] ? 3 : 0;
  };
  function scoreGame(s) {
    const scores = s.players.map((p, i) => {
      const tours = sum(p.tours.map(id => TOURS[id].vp));
      const regions = sum(p.regions.map(r => s.regionTokens[r]));
      const majorities = SOUVENIRS.map((_, c) => s.majorities[c] === i ? majorityVP(s, c) : 0);
      const sets = setsVP(s, p);
      return { tours, regions, tokens: p.tokens, sets, majorities, total: tours + regions + p.tokens + sets + sum(majorities) };
    });
    const compare = (a, b) => scores[b].total - scores[a].total || sum(s.players[b].suitcase) - sum(s.players[a].suitcase);
    const rank = scores.map((_, i) => i).sort(compare);
    return { scores, winners: rank.filter(i => compare(i, rank[0]) === 0) };
  }
  function takeBlind(s, random) {
    if (!s.deck.length) s.deck = shuffle(s.discard.splice(0), random);
    return s.deck.pop();
  }
  function takeFromDeck(s, p, random, count) {
    for (let i = 0; i < count; i++) {
      const card = takeBlind(s, random);
      if (card) p.hand.push(card);
    }
  }
  function spend(s, p, cards, random) {
    const ids = new Set(cards.map(c => c.id));
    p.hand = p.hand.filter(c => !ids.has(c.id));
    s.discard.push(...cards);
    // A depleted row can be replenished once new discards are available.
    while (s.market.length < 4 && (s.deck.length || s.discard.length)) s.market.push(takeBlind(s, random));
  }
  function updateMajority(s, color) {
    const values = s.players.map(p => p.suitcase[color]);
    const high = Math.max(...values), holder = s.majorities[color];
    const leads = values.flatMap((n, i) => n === high ? [i] : []);
    // In a tie an incumbent keeps the tile; a strictly larger collection steals it.
    s.majorities[color] = high < 2 ? null : leads.includes(holder) ? holder : leads.length === 1 ? leads[0] : null;
  }
  function collect(s, actor, id, event) {
    if (!Object.hasOwn(s.souvenirs, id)) return;
    const p = s.players[actor], region = nodes[id].region, color = s.souvenirs[id];
    delete s.souvenirs[id];
    p.suitcase[color]++;
    event.cube = color;
    updateMajority(s, color);
    if (s.regionOwners[region] === null && !Object.keys(s.souvenirs).some(site => nodes[site].region === region)) {
      s.regionOwners[region] = actor;
      p.regions.push(region);
      event.region = region;
      if (!s.finale && s.regionOwners.filter(owner => owner !== null).length === 5) s.finale = { reason: 'regions', player: actor };
    }
  }
  function land(s, actor, id, event, path = null) {
    s.players[actor].at = id;
    event.at = id;
    s.lastMove = path;
    collect(s, actor, id, event);
  }
  function takeToken(s, p, value) {
    if (!s.tokens[value]) return;
    s.tokens[value]--;
    p.tokens += value;
  }
  function claimTour(s, p, cards, discount, event, random) {
    const slot = s.tourMarket.indexOf(p.at);
    if (slot === -1) return 'Stand at one of the face-up Tour destinations.';
    if (!cards || !tourPayment(cards, p.at, discount, true)) return 'Select the matching Trek icons for this Tour.';
    spend(s, p, cards, random);
    takeToken(s, p, tourSlotBonus(s, slot));
    p.tours.push(p.at);
    const next = s.tourDeck.pop();
    s.tourMarket.splice(slot, 1);
    if (next) s.tourMarket.unshift(next);
    event.tour = p.at;
    if (!s.finale && p.tours.length === 5) s.finale = { reason: 'tours', player: s.turn };
    return null;
  }
  function beginMove(s) { s.phase = mustMove(s, s.turn) ? 'move' : 'choose'; }
  function beginTurn(s) {
    s.turnNumber++;
    s.phase = 'move';
    s.lastMove = null;
    if (nodes[s.players[s.turn].at].airport && openAirports(s, s.turn).length) s.phase = 'fly';
    else beginMove(s);
  }
  function finishTurn(s) {
    s.drawLeft = 0;
    s.journey = null;
    if (s.finale) { Object.assign(s, scoreGame(s), { over: true, phase: 'over' }); return; }
    s.turn = (s.turn + 1) % s.players.length;
    if (s.turn === s.firstPlayer) s.round++;
    beginTurn(s);
  }
  function jumpOptions(s, actor, kind) {
    const p = s.players[actor], blocked = occupied(s, actor);
    return NODE_IDS.filter(id => p.at !== id && !blocked.has(id) && (
      kind === 'airport' ? nodes[id].airport : kind === 'regional' ? nodes[id].airport && nodes[id].region === nodes[p.at].region
        : kind === 'any' || !Object.hasOwn(s.souvenirs, id)));
  }
  function executeJourney(s, actor, action, event, random) {
    const p = s.players[actor], step = currentStep(s);
    if (action.kind !== 'skip') {
      if (step.tour) {
        const err = claimTour(s, p, selectedCards(p.hand, action.cards), step.tour, event, random);
        if (err) return err;
      } else if (step.blind) {
        if (!blindAvailable(s)) return 'No blind cards remain. Skip this effect.';
        takeFromDeck(s, p, random, step.blind);
      } else if (step.token) {
        if (!s.tokens[step.token]) return 'No matching VP tokens remain. Skip this effect.';
        takeToken(s, p, step.token);
      } else if (step.swap) {
        const other = action.player;
        if (!Number.isInteger(other) || other === actor || !s.players[other]) return 'Choose another traveler to swap with.';
        [p.at, s.players[other].at] = [s.players[other].at, p.at];
        collect(s, actor, p.at, event);
        event.at = p.at;
        s.lastMove = null;
      } else if (step.recolor) {
        const { from, to } = action;
        if (!Number.isInteger(from) || !Number.isInteger(to) || !SOUVENIRS[to] || from === to || !p.suitcase[from]) return 'Choose two different suitcase rows.';
        p.suitcase[from]--; p.suitcase[to]++;
        updateMajority(s, from); updateMajority(s, to);
      } else if (step.collect) {
        const id = action.to;
        if (!Object.hasOwn(s.souvenirs, id) || nodes[id].region !== nodes[p.at].region) return 'Choose a cube in your current region.';
        collect(s, actor, id, event);
      } else if (step.jump) {
        if (!jumpOptions(s, actor, step.jump).includes(action.to)) return 'That stop is not available for this Journey.';
        land(s, actor, action.to, event);
      } else if (step.walk) {
        const path = action.path || routesFrom(s, actor, step.walk, { upTo: true, to: action.to }).get(action.to);
        if (!Array.isArray(path) || path.length < 2 || path.length > step.walk + 1 || path.at(-1) !== action.to || !validPath(s, actor, path, path.length - 1)) {
          return `Choose a reachable stop up to ${step.walk} legs away.`;
        }
        land(s, actor, action.to, event, path);
      }
    }
    if (++s.journey.step === JOURNEYS[s.journey.id].steps.length) finishTurn(s);
    return null;
  }
  function blindAvailable(s) { return (s.deckCount ?? s.deck.length) + (s.discardCount ?? s.discard.length) > 0; }
  function trekkingAction(s, action, actor = s.turn, random = Math.random) {
    if (s.over) return 'This expedition is over.';
    if (actor !== s.turn) return 'It is not your turn yet.';
    if (!action || typeof action.kind !== 'string') return 'Choose a Trekking action.';
    if (action.revision !== undefined && action.revision !== s.revision) return 'The table has changed. Try again.';
    const p = s.players[actor], event = { kind: action.kind, player: actor };
    switch (s.phase) {
      case 'setup':
        if (action.kind === 'lead' && s.revision === 0 && actor === 0) {
          if (!Number.isInteger(action.player) || !s.players[action.player]) return 'Choose a traveler to go first.';
          s.turn = s.firstPlayer = action.player;
          if (action.beginner === true) s.journeys = ['exchange', 'catch'];
          break;
        }
        if (action.kind !== 'start' || !openAirports(s, actor).includes(action.to)) return 'Choose an unoccupied starting airport.';
        p.at = action.to; event.at = action.to;
        s.turn = (actor + 1) % s.players.length;
        if (s.turn === s.firstPlayer) beginTurn(s);
        break;
      case 'fly':
        if (action.kind !== 'skip') {
          if (action.kind !== 'fly' || !openAirports(s, actor).includes(action.to)) return 'Fly to another empty airport or skip flying.';
          p.at = action.to; event.at = action.to;
        }
        beginMove(s);
        break;
      case 'move': {
        if (action.kind !== 'move') return 'You must move before choosing an action.';
        const cards = selectedCards(p.hand, action.cards), steps = cards?.length ? sum(cards.map(c => c.value)) : 0;
        const path = action.path || (steps && routesFrom(s, actor, steps, { to: action.to }).get(action.to));
        if (!steps || !Array.isArray(path) || path.at(-1) !== action.to || !validPath(s, actor, path, steps)) return 'Select cards for a legal route of the exact distance.';
        spend(s, p, cards, random); land(s, actor, action.to, event, path);
        s.phase = 'choose';
        break;
      }
      case 'draw':
      case 'choose':
        if (action.kind === 'draw') {
          if (action.card === 'blind') {
            const card = takeBlind(s, random);
            if (!card) return 'The blind stack is empty.';
            p.hand.push(card);
          } else {
            const slot = s.market.findIndex(c => c.id === action.card);
            if (slot < 0) return 'That Trek card is not in the display.';
            p.hand.push(s.market[slot]);
            const next = takeBlind(s, random);
            if (next) s.market[slot] = next; else s.market.splice(slot, 1);
          }
          const left = (s.phase === 'draw' ? s.drawLeft : 2) - 1;
          if (left && (blindAvailable(s) || s.market.length)) { s.drawLeft = left; s.phase = 'draw'; }
          else finishTurn(s);
        } else if (s.phase === 'draw') return 'Finish drawing your second Trek card.';
        else if (action.kind === 'tour') {
          const err = claimTour(s, p, selectedCards(p.hand, action.cards), 0, event, random);
          if (err) return err;
          finishTurn(s);
        } else if (action.kind === 'journey') {
          const cards = selectedCards(p.hand, action.cards);
          if (!s.journeys.includes(action.journey) || !cards || !journeyPayment(cards)) return 'Spend two cards with matching icons on a face-up Journey.';
          spend(s, p, cards, random);
          s.journey = { id: action.journey, step: 0 };
          s.phase = 'journey';
          event.journey = action.journey;
        } else if (action.kind === 'end' && canPassAction(s)) finishTurn(s);
        else return 'Choose Draw Two, Take a Tour or a Journey.';
        break;
      case 'journey': {
        if (action.kind !== 'effect' && action.kind !== 'skip') return 'Finish resolving this Journey first.';
        event.journey = s.journey.id;
        const err = executeJourney(s, actor, action, event, random);
        if (err) return err;
        break;
      }
      default: return 'This turn is not available.';
    }
    s.last = event;
    s.revision++;
    return null;
  }
  function sanitizeTrekkingState(s, viewer = -1) {
    const { players, deck, discard, tourDeck, regionTokens, ...publicData } = s;
    return structuredClone({ ...publicData,
      players: players.map(({ hand, ...p }, i) => ({ ...p, hand: viewer === i ? hand : [], handCount: hand.length })),
      regionTokens: regionTokens.map((value, i) => s.over || (viewer >= 0 && s.regionOwners[i] === viewer) ? value : null),
      deckCount: deck.length, discardCount: discard.length, tourDeckCount: tourDeck.length,
    });
  }
  const api = { TREK, SOUVENIRS, TOURS, JOURNEYS, SET_POINTS, newTrekking, openAirports, mustMove, routesFrom,
    jumpOptions, tourPayment, journeyPayment, canJourney, currentStep, setsVP, majorityVP, tourSlotBonus,
    blindAvailable, canPassAction, scoreGame, trekkingAction, sanitizeTrekkingState };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.TrekkingRules = api;
})();
