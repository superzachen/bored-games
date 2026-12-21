(() => {
  const { nodes, regions } = typeof module === 'object' && module.exports ? require('./trekking-map.js') : globalThis.TrekkingMap;
  const COLORS = [
    { name: 'Coral', symbol: '●', hex: '#e77971' }, { name: 'Jade', symbol: '▲', hex: '#7bd4ac' },
    { name: 'Azure', symbol: '◆', hex: '#84baf2' }, { name: 'Amber', symbol: '■', hex: '#f1c36f' },
  ];
  const JOURNEYS = {
    express: { name: 'Express Route', text: 'Move exactly 2 steps without spending Trek cards. Collect on landing.' },
    supplies: { name: 'Travel Supplies', text: 'Draw up to 2 blind Trek cards.' },
    exchange: { name: 'Trading Post', text: 'Trade a souvenir for a different color from the reserve.' },
    journal: { name: 'Travel Journal', text: 'At game end, score 1 VP per souvenir color in your suitcase.' },
  };
  const ACTIONS = 2, HAND_LIMIT = 12, REGION_VP = 5, TOUR_TARGET = 5, REGION_TARGET = 5;
  const DESTINATIONS = Object.values(nodes).filter(n => !n.airport);
  const TOURS = Object.fromEntries(DESTINATIONS.map((node, i) => {
    const cost = [i % 4, (i + 1 + (Math.floor(i / 4) % 3)) % 4];
    if (i % 2 === 0) cost.push((i + 2) % 4);
    return [node.id, { id: node.id, cost, vp: cost.length * 2 + 1, bonus: i % 5 === 0 ? 'draw' : null }];
  }));
  const counts = () => COLORS.map(() => 0);
  const total = values => values.reduce((sum, n) => sum + n, 0);
  const distinct = values => values.filter(n => n > 0).length;
  const shuffle = (items, random) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };

  function newTrekking(playerCount = 2, random = Math.random) {
    if (![2, 3, 4].includes(playerCount)) throw new RangeError('Trekking requires 2–4 players.');
    const deck = COLORS.flatMap((_, color) => [1, 2, 3, 4, 5].flatMap(value =>
      Array.from({ length: 6 - value }, (_, copy) => ({ id: `${color}-${value}-${copy}`, color, value }))));
    shuffle(deck, random);
    // Nearly even color totals, with the two extra cubes chosen at random.
    const colorOrder = shuffle(COLORS.map((_, color) => color), random);
    const cubes = shuffle(DESTINATIONS.map((_, i) => colorOrder[i % COLORS.length]), random);
    const tourDeck = shuffle(Object.keys(TOURS), random);
    // Spread starting seats around the map, rotating the first airport each game.
    const first = Math.floor(random() * regions.length);
    const players = Array.from({ length: playerCount }, (_, i) => ({
      at: `${(first + Math.floor(i * regions.length / playerCount)) % regions.length}hub`,
      hand: deck.splice(-3), suitcase: counts(), tours: [], regions: [], journeys: [],
    }));
    return {
      players, deck, discard: [], market: deck.splice(-5), tourDeck, tourMarket: tourDeck.splice(-4),
      journeys: shuffle(Object.keys(JOURNEYS), random).slice(0, 3), reserve: COLORS.map(() => 2),
      souvenirs: Object.fromEntries(DESTINATIONS.map((node, i) => [node.id, cubes[i]])),
      regionOwners: regions.map(() => null), turn: 0, turnNumber: 1, round: 1,
      actions: ACTIONS, revision: 0, finale: null, over: false, last: null, lastMove: null,
      scores: null, winners: [],
    };
  }

  function routesFrom(state, actor, steps) {
    const routes = new Map();
    if (!Number.isInteger(steps) || steps < 1 || steps >= Object.keys(nodes).length) return routes;
    const start = state.players[actor].at;
    const visited = new Set([start]);
    const path = [start];
    const occupied = new Set(state.players.filter((_, i) => i !== actor).map(p => p.at));
    // Transit through pawns is allowed. Only the endpoint must be empty.
    function walk(at, remaining) {
      if (!remaining) {
        if (!occupied.has(at) && !routes.has(at)) routes.set(at, [...path]);
        return;
      }
      for (const next of nodes[at].neighbors) {
        if (visited.has(next)) continue;
        visited.add(next); path.push(next);
        walk(next, remaining - 1);
        path.pop(); visited.delete(next);
      }
    }
    walk(start, steps);
    return routes;
  }

  function selectedCards(hand, ids) {
    if (!Array.isArray(ids) || ids.length > hand.length || new Set(ids).size !== ids.length) return null;
    const cards = ids.map(id => hand.find(c => c.id === id));
    return cards.every(Boolean) ? cards : null;
  }

  function tourPayment(hand, id) {
    if (!Object.hasOwn(TOURS, id)) return null;
    const available = [...hand].sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
    const payment = [];
    for (const color of TOURS[id].cost) {
      const index = available.findIndex(c => c.color === color);
      if (index < 0) return null;
      payment.push(available.splice(index, 1)[0]);
    }
    return payment;
  }

  function journeyAvailable(state, actor, id) {
    const p = state.players[actor];
    if (!state.journeys.includes(id) || p.journeys.includes(id)) return false;
    if (id === 'express') return routesFrom(state, actor, 2).size > 0;
    if (id === 'supplies') return (state.deckCount ?? state.deck.length) + (state.discardCount ?? state.discard.length) > 0;
    if (id === 'exchange') return p.suitcase.some((n, from) => n && state.reserve.some((supply, to) => supply && to !== from));
    return id === 'journal';
  }

  function takeBlind(state, random) {
    if (!state.deck.length) state.deck = shuffle(state.discard.splice(0), random);
    return state.deck.pop();
  }

  function spend(state, player, cards, random) {
    const ids = new Set(cards.map(c => c.id));
    player.hand = player.hand.filter(c => !ids.has(c.id));
    state.discard.push(...cards);
    // If the supply ran short, new discards can replenish empty display slots.
    while (state.market.length < 5 && (state.deck.length || state.discard.length)) {
      state.market.push(takeBlind(state, random));
    }
  }

  function land(state, actor, path, event) {
    const p = state.players[actor];
    p.at = path.at(-1);
    state.lastMove = path;
    event.at = p.at;
    if (!Object.hasOwn(state.souvenirs, p.at)) return;
    const color = state.souvenirs[p.at], region = nodes[p.at].region;
    delete state.souvenirs[p.at];
    p.suitcase[color]++;
    event.cube = color;
    if (state.regionOwners[region] === null && !Object.keys(state.souvenirs).some(id => nodes[id].region === region)) {
      state.regionOwners[region] = actor;
      p.regions.push(region);
      event.region = region;
    }
  }

  function scoreGame(state) {
    // Tied players share the points for the places they occupy, rounded down.
    // Empty suitcases don't place, and a two-player table only pays first.
    const prizes = state.players.length === 2 ? [5] : [5, 3];
    const scores = state.players.map(p => ({
      tours: total(p.tours.map(id => TOURS[id].vp)), regions: p.regions.length * REGION_VP,
      journeys: p.journeys.includes('journal') ? distinct(p.suitcase) : 0, majorities: counts(),
    }));
    COLORS.forEach((_, color) => {
      const rank = state.players.map((p, i) => ({ i, n: p.suitcase[color] })).filter(p => p.n > 0).sort((a, b) => b.n - a.n);
      for (let start = 0, end; start < Math.min(rank.length, prizes.length); start = end) {
        end = start + 1;
        while (end < rank.length && rank[end].n === rank[start].n) end++;
        const share = Math.floor(total(prizes.slice(start, end)) / (end - start));
        for (let i = start; i < end; i++) scores[rank[i].i].majorities[color] = share;
      }
    });
    const ranking = scores.map((s, i) => {
      s.total = s.tours + s.regions + s.journeys + total(s.majorities);
      return { i, vp: s.total, tours: state.players[i].tours.length, cubes: total(state.players[i].suitcase) };
    });
    const compare = (a, b) => b.vp - a.vp || b.tours - a.tours || b.cubes - a.cubes;
    ranking.sort(compare);
    const winners = ranking.filter(p => compare(p, ranking[0]) === 0).map(p => p.i);
    return { scores, winners };
  }

  function trekkingAction(state, action, actor = state.turn, random = Math.random) {
    if (state.over) return 'This expedition is over.';
    if (actor !== state.turn) return 'It is not your turn yet.';
    if (!action || typeof action.kind !== 'string') return 'Choose a Trekking action.';
    if (action.revision !== undefined && action.revision !== state.revision) return 'The table has changed. Try again.';
    const p = state.players[actor];
    const event = { kind: action.kind, player: actor };
    if (action.kind === 'end') {
      const excess = Math.max(0, p.hand.length - HAND_LIMIT);
      const cards = selectedCards(p.hand, action.cards ?? []);
      if (!cards || cards.length !== excess) return `Select exactly ${excess} Trek cards to discard before ending your turn.`;
      spend(state, p, cards, random);
      state.actions = 0;
      if (actor === state.players.length - 1 && state.finale) {
        Object.assign(state, scoreGame(state), { over: true });
      } else {
        state.turn = (actor + 1) % state.players.length;
        state.turnNumber++;
        if (state.turn === 0) state.round++;
        state.actions = ACTIONS;
      }
    } else {
      if (state.actions === 0) return 'No actions left. End your turn.';
      switch (action.kind) {
        case 'draw': {
          if (action.card === 'blind') {
            const card = takeBlind(state, random);
            if (!card) return 'No blind Trek cards are available.';
            p.hand.push(card);
          } else {
            const i = state.market.findIndex(card => card.id === action.card);
            if (i < 0) return 'That Trek card is not in the display.';
            const replacement = takeBlind(state, random);
            p.hand.push(state.market[i]);
            if (replacement) state.market[i] = replacement;
            else state.market.splice(i, 1);
          }
          break;
        }
        case 'move': {
          const cards = selectedCards(p.hand, action.cards);
          const path = cards?.length && routesFrom(state, actor, total(cards.map(c => c.value))).get(action.to);
          if (!path) return 'Choose a reachable stop at the exact distance of your selected Trek cards.';
          spend(state, p, cards, random);
          land(state, actor, path, event);
          break;
        }
        case 'tour': {
          const id = action.tour;
          if (id !== p.at || !state.tourMarket.includes(id)) return 'You must be at a destination with a face-up Tour.';
          const payment = tourPayment(p.hand, id);
          if (!payment) return 'You do not have the required Trek colors.';
          spend(state, p, payment, random);
          p.tours.push(id);
          event.at = id;
          const slot = state.tourMarket.indexOf(id), next = state.tourDeck.pop();
          if (next) state.tourMarket[slot] = next;
          else state.tourMarket.splice(slot, 1);
          if (TOURS[id].bonus === 'draw') {
            const bonus = takeBlind(state, random);
            if (bonus) p.hand.push(bonus);
          }
          break;
        }
        case 'journey': {
          const id = action.journey;
          if (!journeyAvailable(state, actor, id)) return 'That Journey is not available to you.';
          if (id === 'express') {
            const path = routesFrom(state, actor, 2).get(action.to);
            if (!path) return 'Choose a reachable stop exactly 2 steps away.';
            land(state, actor, path, event);
          } else if (id === 'supplies') {
            for (let i = 0; i < 2; i++) {
              const card = takeBlind(state, random);
              if (card) p.hand.push(card);
            }
          } else if (id === 'exchange') {
            const { from, to } = action;
            if (!Number.isInteger(from) || !Number.isInteger(to) || from === to || !p.suitcase[from] || !state.reserve[to]) {
              return 'Select a souvenir you have and a different color from the reserve.';
            }
            p.suitcase[from]--; state.reserve[from]++;
            p.suitcase[to]++; state.reserve[to]--;
          }
          p.journeys.push(id);
          event.journey = id;
          break;
        }
        default: return 'Unknown Trekking action.';
      }
      state.actions--;
      if (!state.finale) {
        const reason = p.tours.length >= TOUR_TARGET ? 'tours'
          : state.regionOwners.filter(owner => owner !== null).length >= REGION_TARGET ? 'regions'
            : !state.tourDeck.length ? 'deck' : null;
        if (reason) state.finale = { reason, player: actor, round: state.round };
      }
    }
    state.last = event;
    state.revision++;
    return null;
  }

  function sanitizeTrekkingState(state, viewer = -1) {
    const { players, deck, discard, tourDeck, market, tourMarket, journeys, reserve, souvenirs, regionOwners,
      turn, turnNumber, round, actions, revision, finale, over, last, lastMove, scores, winners } = state;
    return structuredClone({
      players: players.map(({ at, hand, suitcase, tours, regions, journeys }, i) => ({
        at, hand: viewer === i ? hand : [], handCount: hand.length, suitcase, tours, regions, journeys,
      })),
      deckCount: deck.length, discardCount: discard.length, tourDeckCount: tourDeck.length,
      market, tourMarket, journeys, reserve, souvenirs, regionOwners, turn, turnNumber, round, actions,
      revision, finale, over, last, lastMove, scores, winners,
    });
  }

  const api = { COLORS, JOURNEYS, TOURS, ACTIONS, HAND_LIMIT, REGION_VP, TOUR_TARGET, REGION_TARGET,
    newTrekking, routesFrom, tourPayment, journeyAvailable, scoreGame, trekkingAction, sanitizeTrekkingState };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.TrekkingRules = api;
})();
