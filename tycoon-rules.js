(() => {
  const TYCOON_TOKENS = [
    { id: 'cat', label: 'Cat', icon: '🐱' },
    { id: 'dog', label: 'Dog', icon: '🐶' },
    { id: 'dino', label: 'Dino', icon: '🦖' },
    { id: 'rocket', label: 'Rocket', icon: '🚀' },
    { id: 'crown', label: 'Crown', icon: '👑' },
    { id: 'fox', label: 'Fox', icon: '🦊' },
    { id: 'panda', label: 'Panda', icon: '🐼' },
    { id: 'car', label: 'Racer', icon: '🏎️' },
    { id: 'dragon', label: 'Dragon', icon: '🐉' },
    { id: 'unicorn', label: 'Unicorn', icon: '🦄' },
    { id: 'robot', label: 'Robot', icon: '🤖' },
    { id: 'ghost', label: 'Ghost', icon: '👻' },
    { id: 'shark', label: 'Shark', icon: '🦈' },
    { id: 'penguin', label: 'Penguin', icon: '🐧' },
    { id: 'hat', label: 'Top Hat', icon: '🎩' },
    { id: 'ufo', label: 'UFO', icon: '🛸' },
  ];

  const TYCOON_BOARD = [
    { type: 'go', name: 'GO' },
    { type: 'prop', name: 'Cairo', group: 'brown', price: 60, rents: [2, 10, 30, 90, 160, 250], houseCost: 50 },
    { type: 'chest', name: 'Community Chest' },
    { type: 'prop', name: 'Lima', group: 'brown', price: 60, rents: [4, 20, 60, 180, 320, 450], houseCost: 50 },
    { type: 'tax', name: 'Income Tax', amount: 200 },
    { type: 'rail', name: 'JFK Hub', price: 200 },
    { type: 'prop', name: 'Bangkok', group: 'sky', price: 100, rents: [6, 30, 90, 270, 400, 550], houseCost: 50 },
    { type: 'chance', name: 'Chance' },
    { type: 'prop', name: 'Athens', group: 'sky', price: 100, rents: [6, 30, 90, 270, 400, 550], houseCost: 50 },
    { type: 'prop', name: 'Lisbon', group: 'sky', price: 120, rents: [8, 40, 100, 300, 450, 600], houseCost: 50 },
    { type: 'jail', name: 'Jail' },
    { type: 'prop', name: 'Dublin', group: 'pink', price: 140, rents: [10, 50, 150, 450, 625, 750], houseCost: 100 },
    { type: 'util', name: 'Solar Grid', price: 150 },
    { type: 'prop', name: 'Prague', group: 'pink', price: 140, rents: [10, 50, 150, 450, 625, 750], houseCost: 100 },
    { type: 'prop', name: 'Madrid', group: 'pink', price: 160, rents: [12, 60, 180, 500, 700, 900], houseCost: 100 },
    { type: 'rail', name: 'Heathrow', price: 200 },
    { type: 'prop', name: 'Seoul', group: 'orange', price: 180, rents: [14, 70, 200, 550, 750, 950], houseCost: 100 },
    { type: 'chest', name: 'Community Chest' },
    { type: 'prop', name: 'Toronto', group: 'orange', price: 180, rents: [14, 70, 200, 550, 750, 950], houseCost: 100 },
    { type: 'prop', name: 'Berlin', group: 'orange', price: 200, rents: [16, 80, 220, 600, 800, 1000], houseCost: 100 },
    { type: 'parking', name: 'Free Parking' },
    { type: 'prop', name: 'Rome', group: 'red', price: 220, rents: [18, 90, 250, 700, 875, 1050], houseCost: 150 },
    { type: 'chance', name: 'Chance' },
    { type: 'prop', name: 'Sydney', group: 'red', price: 220, rents: [18, 90, 250, 700, 875, 1050], houseCost: 150 },
    { type: 'prop', name: 'Dubai', group: 'red', price: 240, rents: [20, 100, 300, 750, 925, 1100], houseCost: 150 },
    { type: 'rail', name: 'Haneda', price: 200 },
    { type: 'prop', name: 'Paris', group: 'yellow', price: 260, rents: [22, 110, 330, 800, 975, 1150], houseCost: 150 },
    { type: 'prop', name: 'Singapore', group: 'yellow', price: 260, rents: [22, 110, 330, 800, 975, 1150], houseCost: 150 },
    { type: 'util', name: 'Water Works', price: 150 },
    { type: 'prop', name: 'Zurich', group: 'yellow', price: 280, rents: [24, 120, 360, 850, 1025, 1200], houseCost: 150 },
    { type: 'gotojail', name: 'Go to Jail' },
    { type: 'prop', name: 'London', group: 'green', price: 300, rents: [26, 130, 390, 900, 1100, 1275], houseCost: 200 },
    { type: 'prop', name: 'New York', group: 'green', price: 300, rents: [26, 130, 390, 900, 1100, 1275], houseCost: 200 },
    { type: 'chest', name: 'Community Chest' },
    { type: 'prop', name: 'Hong Kong', group: 'green', price: 320, rents: [28, 150, 450, 1000, 1200, 1400], houseCost: 200 },
    { type: 'rail', name: 'Changi', price: 200 },
    { type: 'chance', name: 'Chance' },
    { type: 'prop', name: 'Tokyo', group: 'blue', price: 350, rents: [35, 175, 500, 1100, 1300, 1500], houseCost: 200 },
    { type: 'tax', name: 'Luxury Tax', amount: 100 },
    { type: 'prop', name: 'Monaco', group: 'blue', price: 400, rents: [50, 200, 600, 1400, 1700, 2000], houseCost: 200 },
  ];

  const CHANCE_CARDS = [
    { text: 'Advance to GO (Collect $200).', kind: 'move', target: 0 },
    { text: 'Advance to Dubai. If you pass GO, collect $200.', kind: 'move', target: 24 },
    { text: 'Advance to Dublin. If you pass GO, collect $200.', kind: 'move', target: 11 },
    { text: 'Advance token to nearest Utility. If unowned, you may buy it. If owned, roll dice and pay owner 10× the amount rolled.', kind: 'nearestUtil' },
    { text: 'Advance token to nearest Railroad. If unowned, you may buy it. If owned, pay owner 2× normal rent.', kind: 'nearestRail' },
    { text: 'Advance token to nearest Railroad. If unowned, you may buy it. If owned, pay owner 2× normal rent.', kind: 'nearestRail' },
    { text: 'Bank pays you dividend of $50.', kind: 'cash', amount: 50 },
    { text: 'Get Out of Jail Free.', kind: 'jailCard' },
    { text: 'Go Back 3 Spaces.', kind: 'back', steps: 3 },
    { text: 'Go to Jail. Go directly to Jail, do not pass GO, do not collect $200.', kind: 'jail' },
    { text: 'Make general repairs on all your property: pay $25 per house, $100 per hotel.', kind: 'repairs', house: 25, hotel: 100 },
    { text: 'Speeding fine $15.', kind: 'tax', amount: 15 },
    { text: 'Take a trip to JFK Hub. If you pass GO, collect $200.', kind: 'move', target: 5 },
    { text: 'Advance to Monaco.', kind: 'move', target: 39 },
    { text: 'You have been elected Chairman of the Board. Pay each player $50.', kind: 'payEach', amount: 50 },
    { text: 'Your building loan matures. Collect $150.', kind: 'cash', amount: 150 },
  ];

  const CHEST_CARDS = [
    { text: 'Advance to GO (Collect $200).', kind: 'move', target: 0 },
    { text: 'Bank error in your favor. Collect $200.', kind: 'cash', amount: 200 },
    { text: "Doctor's fee. Pay $50.", kind: 'tax', amount: 50 },
    { text: 'From sale of stock you get $50.', kind: 'cash', amount: 50 },
    { text: 'Get Out of Jail Free.', kind: 'jailCard' },
    { text: 'Go to Jail. Go directly to Jail, do not pass GO, do not collect $200.', kind: 'jail' },
    { text: 'Holiday fund matures. Collect $100.', kind: 'cash', amount: 100 },
    { text: 'Income tax refund. Collect $20.', kind: 'cash', amount: 20 },
    { text: 'It is your birthday. Collect $10 from every player.', kind: 'birthday', amount: 10 },
    { text: 'Life insurance matures. Collect $100.', kind: 'cash', amount: 100 },
    { text: 'Pay hospital fees of $100.', kind: 'tax', amount: 100 },
    { text: 'Pay school fees of $50.', kind: 'tax', amount: 50 },
    { text: 'Receive $25 consultancy fee.', kind: 'cash', amount: 25 },
    { text: 'You are assessed for street repairs: pay $40 per house, $115 per hotel.', kind: 'repairs', house: 40, hotel: 115 },
    { text: 'You have won second prize in a beauty contest. Collect $10.', kind: 'cash', amount: 10 },
    { text: 'You inherit $100.', kind: 'cash', amount: 100 },
  ];

  const BUYABLE_TYPES = new Set(['prop', 'rail', 'util']);

  function newTycoon(players = 2, { phase = 'tokens', now = Date.now() } = {}) {
    const count = Math.max(2, Math.min(4, Number(players) || 2));
    return {
      players: Array.from({ length: count }, (_, id) => ({
        id,
        cash: 1500,
        pos: 0,
        jail: 0,
        jailCards: 0,
        bankrupt: false,
        token: null,
      })),
      owners: Array(TYCOON_BOARD.length).fill(null),
      houses: Array(TYCOON_BOARD.length).fill(0), // 0..4 houses, 5 = hotel
      mortgaged: Array(TYCOON_BOARD.length).fill(false),
      pot: 0,
      turn: 0,
      phase, // 'lobby' | 'tokens' | 'roll' | 'buy' | 'manage' | 'over'
      tokenDeadline: phase === 'tokens' ? now + 30_000 : null,
      tokenShortened: false,
      dice: null,
      rollSeq: 0,
      lastMove: null, // { player, from, to, dice, seq }
      lastCard: null, // { deck: 'chance' | 'chest', text, player }
      doubles: 0,
      trade: null, // { from, to, offerCash, requestCash, offerProps, requestProps }
      winner: null,
      log: ['Welcome to Monopoly! Everyone starts with $1,500.'],
    };
  }

  function tycoonGroupSpaces(group) {
    const indices = [];
    for (let i = 0; i < TYCOON_BOARD.length; i++) {
      if (TYCOON_BOARD[i].group === group) indices.push(i);
    }
    return indices;
  }

  function tycoonHasMonopoly(state, playerIndex, group) {
    return tycoonGroupSpaces(group).every((idx) => state.owners[idx] === playerIndex && !state.mortgaged[idx]);
  }

  // Multiply before dividing so an exact whole-dollar cost never rounds up by $1.
  function redemptionCost(space) {
    return Math.ceil(space.price * 55 / 100);
  }

  function tycoonRent(state, index, diceSum = 7) {
    const space = TYCOON_BOARD[index];
    if (!space) return 0;
    const owner = state.owners[index];
    if (owner === null || state.mortgaged[index]) return 0;
    if (space.type === 'rail') {
      let count = 0;
      for (let i = 0; i < TYCOON_BOARD.length; i++) {
        if (TYCOON_BOARD[i].type === 'rail' && state.owners[i] === owner && !state.mortgaged[i]) count++;
      }
      return [0, 25, 50, 100, 200][count] || 25;
    }
    if (space.type === 'util') {
      let count = 0;
      for (let i = 0; i < TYCOON_BOARD.length; i++) {
        if (TYCOON_BOARD[i].type === 'util' && state.owners[i] === owner && !state.mortgaged[i]) count++;
      }
      return (count >= 2 ? 10 : 4) * diceSum;
    }
    if (space.type === 'prop') {
      const level = state.houses[index];
      if (level > 0) return space.rents[Math.min(level, 5)];
      return tycoonHasMonopoly(state, owner, space.group) ? space.rents[0] * 2 : space.rents[0];
    }
    return 0;
  }

  function startTokenSelect(state, activePlayerCount, now = Date.now()) {
    if (state.phase !== 'lobby') return 'Game has already started.';
    const count = Math.max(2, Math.min(4, Number(activePlayerCount) || state.players.length));
    state.players = Array.from({ length: count }, (_, id) => ({
      id,
      cash: 1500,
      pos: 0,
      jail: 0,
      jailCards: 0,
      bankrupt: false,
      token: null,
    }));
    state.phase = 'tokens';
    state.tokenDeadline = now + 30_000;
    state.tokenShortened = false;
    state.log.unshift('Host started the match! Pick your token (30s).');
    return null;
  }

  function pickToken(state, playerIndex, tokenId, now = Date.now()) {
    if (state.phase !== 'tokens') return 'Token selection is not active.';
    const player = state.players[playerIndex];
    if (!player) return 'Invalid player.';

    if (tokenId === null || tokenId === player.token) {
      // Deselect!
      player.token = null;
      if (state.tokenShortened) {
        state.tokenShortened = false;
        state.tokenDeadline = Math.max(state.tokenDeadline || now, now + 15_000);
      }
      return null;
    }

    if (!TYCOON_TOKENS.some((t) => t.id === tokenId)) return 'Unknown token.';
    if (state.players.some((p) => p.id !== playerIndex && p.token === tokenId)) {
      return 'Another player already picked that token.';
    }

    player.token = tokenId;
    const allPicked = state.players.every((p) => Boolean(p.token));
    if (allPicked && !state.tokenShortened) {
      state.tokenShortened = true;
      const fiveSec = now + 5_000;
      state.tokenDeadline = state.tokenDeadline ? Math.min(state.tokenDeadline, fiveSec) : fiveSec;
    }
    return null;
  }

  function finalizeTokens(state) {
    if (state.phase !== 'tokens') return false;
    const used = new Set(state.players.map((p) => p.token).filter(Boolean));
    for (const p of state.players) {
      if (!p.token) {
        const free = TYCOON_TOKENS.find((t) => !used.has(t.id)) || TYCOON_TOKENS[p.id];
        p.token = free.id;
        used.add(free.id);
      }
    }
    state.phase = 'roll';
    state.tokenDeadline = null;
    state.tokenShortened = false;
    state.turn = 0;
    state.log.unshift('All tokens locked in — roll the dice!');
    return true;
  }

  function tycoonAction(state, action, random = Math.random, actorIndex = state.turn, options = {}) {
    const lucky = Boolean(options?.lucky);
    if (state.winner !== null || state.phase === 'over') return 'This match is over.';
    if (state.phase === 'lobby' || state.phase === 'tokens') return 'Game has not started yet.';

    const addLog = (text) => {
      state.log.unshift(text);
      if (state.log.length > 10) state.log.length = 10;
    };
    const label = (i) => `Player ${i + 1}`;

    // Handle trade responses from the target player even when it's not their turn
    if (action?.kind === 'tradeAccept' || action?.kind === 'tradeDecline') {
      if (!state.trade) return 'No active trade offer.';
      if (actorIndex !== state.trade.to && actorIndex !== state.trade.from) return 'That trade is not for you.';
      if (action.kind === 'tradeDecline') {
        addLog(`${label(actorIndex)} declined the trade.`);
        state.trade = null;
        return null;
      }
      if (actorIndex !== state.trade.to) return 'Waiting for the other player to accept.';
      const { from, to, offerCash, requestCash, offerProps, requestProps } = state.trade;
      const pFrom = state.players[from];
      const pTo = state.players[to];
      if (pFrom.cash < offerCash || pTo.cash < requestCash) {
        state.trade = null;
        return 'One of the players no longer has enough cash.';
      }
      for (const idx of offerProps) {
        if (state.owners[idx] !== from || state.houses[idx] > 0) {
          state.trade = null;
          return 'Offered property is no longer tradable.';
        }
      }
      for (const idx of requestProps) {
        if (state.owners[idx] !== to || state.houses[idx] > 0) {
          state.trade = null;
          return 'Requested property is no longer tradable.';
        }
      }
      pFrom.cash = pFrom.cash - offerCash + requestCash;
      pTo.cash = pTo.cash - requestCash + offerCash;
      for (const idx of offerProps) state.owners[idx] = to;
      for (const idx of requestProps) state.owners[idx] = from;
      addLog(`${label(from)} and ${label(to)} completed a trade!`);
      state.trade = null;
      return null;
    }

    if (actorIndex !== state.turn) return 'It is not your turn yet.';
    const player = state.players[state.turn];

    function checkWinner() {
      const alive = state.players.filter((p) => !p.bankrupt);
      if (alive.length === 1) {
        state.winner = alive[0].id;
        state.phase = 'over';
        addLog(`${label(state.winner)} wins Monopoly!`);
        return true;
      }
      return false;
    }

    function bankruptPlayer(debtor, creditorId) {
      debtor.bankrupt = true;
      if (creditorId !== null && creditorId !== undefined) {
        state.players[creditorId].cash += Math.max(0, debtor.cash);
      } else {
        state.pot += Math.max(0, debtor.cash);
      }
      debtor.cash = 0;
      for (let i = 0; i < state.owners.length; i++) {
        if (state.owners[i] === debtor.id) {
          state.owners[i] = null;
          state.houses[i] = 0;
          state.mortgaged[i] = false;
        }
      }
      addLog(`${label(debtor.id)} went bankrupt!`);
      checkWinner();
    }

    function charge(debtor, amount, creditorId = null) {
      if (amount <= 0) return true;
      if (debtor.cash >= amount) {
        debtor.cash -= amount;
        if (creditorId !== null) state.players[creditorId].cash += amount;
        else state.pot += amount;
        return true;
      }
      bankruptPlayer(debtor, creditorId);
      return false;
    }

    function advanceTurn() {
      state.doubles = 0;
      state.trade = null;
      state.phase = 'roll';
      let next = (state.turn + 1) % state.players.length;
      while (state.players[next].bankrupt && next !== state.turn) {
        next = (next + 1) % state.players.length;
      }
      state.turn = next;
    }

    function sendToJail(p, reason) {
      p.pos = 10;
      p.jail = 1;
      state.doubles = 0;
      addLog(`${label(p.id)} ${reason}`);
      advanceTurn();
    }

    function landOn(p, isDoubles, diceSum) {
      const space = TYCOON_BOARD[p.pos];
      if (BUYABLE_TYPES.has(space.type)) {
        const owner = state.owners[p.pos];
        if (owner === null) {
          state.phase = 'buy';
          addLog(`${label(p.id)} landed on ${space.name} ($${space.price}).`);
          return;
        }
        if (owner !== p.id) {
          if (state.mortgaged[p.pos]) {
            addLog(`${label(p.id)} landed on mortgaged ${space.name} — no rent.`);
          } else {
            const rent = tycoonRent(state, p.pos, diceSum);
            addLog(`${label(p.id)} landed on ${space.name} and paid ${label(owner)} $${rent}.`);
            if (!charge(p, rent, owner)) {
              if (state.winner === null) advanceTurn();
              return;
            }
          }
        } else {
          addLog(`${label(p.id)} visited their own ${space.name}.`);
        }
      } else if (space.type === 'tax') {
        addLog(`${label(p.id)} paid ${space.name} ($${space.amount}).`);
        if (!charge(p, space.amount, null)) {
          if (state.winner === null) advanceTurn();
          return;
        }
      } else if (space.type === 'parking') {
        if (state.pot > 0) {
          const won = state.pot;
          p.cash += won;
          state.pot = 0;
          addLog(`${label(p.id)} hit Free Parking and collected $${won}!`);
        } else {
          addLog(`${label(p.id)} rested at Free Parking.`);
        }
      } else if (space.type === 'gotojail') {
        sendToJail(p, 'landed on Go to Jail!');
        return;
      } else if (space.type === 'chance' || space.type === 'chest') {
        const deck = space.type === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
        let card = deck[Math.floor(random() * deck.length)];
        if (lucky && ['tax', 'jail', 'payEach', 'repairs'].includes(card.kind) && random() < 0.65) {
          card = deck[Math.floor(random() * deck.length)];
        }
        state.lastCard = { deck: space.type, text: card.text, player: p.id };
        addLog(`${label(p.id)} drew ${space.name}: ${card.text}`);
        if (card.kind === 'cash') {
          p.cash += card.amount;
        } else if (card.kind === 'tax') {
          if (!charge(p, card.amount, null)) {
            if (state.winner === null) advanceTurn();
            return;
          }
        } else if (card.kind === 'jail') {
          sendToJail(p, 'was sent to Jail!');
          return;
        } else if (card.kind === 'jailCard') {
          p.jailCards++;
        } else if (card.kind === 'move') {
          if (card.target <= p.pos) p.cash += 200;
          p.pos = card.target;
          if (card.target !== 0) {
            landOn(p, isDoubles, diceSum);
            return;
          }
        } else if (card.kind === 'nearestUtil') {
          const utils = [12, 28];
          const target = utils.find((idx) => idx > p.pos) ?? utils[0];
          if (target <= p.pos) {
            p.cash += 200;
            addLog(`${label(p.id)} passed GO and collected $200.`);
          }
          p.pos = target;
          const utilSpace = TYCOON_BOARD[target];
          const owner = state.owners[target];
          if (owner === null) {
            state.phase = 'buy';
            addLog(`${label(p.id)} advanced to ${utilSpace.name} ($${utilSpace.price}).`);
            return;
          }
          if (owner !== p.id) {
            if (state.mortgaged[target]) {
              addLog(`${label(p.id)} advanced to mortgaged ${utilSpace.name} — no rent.`);
            } else {
              const ud1 = Math.floor(random() * 6) + 1;
              const ud2 = Math.floor(random() * 6) + 1;
              const utilRoll = ud1 + ud2;
              state.dice = [ud1, ud2];
              const rent = 10 * utilRoll;
              addLog(`${label(p.id)} advanced to ${utilSpace.name}, rolled ${ud1}+${ud2} (${utilRoll}), and paid ${label(owner)} $${rent}.`);
              if (!charge(p, rent, owner)) {
                if (state.winner === null) advanceTurn();
                return;
              }
            }
          } else {
            addLog(`${label(p.id)} advanced to their own ${utilSpace.name}.`);
          }
        } else if (card.kind === 'nearestRail') {
          const rails = [5, 15, 25, 35];
          const target = rails.find((idx) => idx > p.pos) ?? rails[0];
          if (target <= p.pos) {
            p.cash += 200;
            addLog(`${label(p.id)} passed GO and collected $200.`);
          }
          p.pos = target;
          const railSpace = TYCOON_BOARD[target];
          const owner = state.owners[target];
          if (owner === null) {
            state.phase = 'buy';
            addLog(`${label(p.id)} advanced to ${railSpace.name} ($${railSpace.price}).`);
            return;
          }
          if (owner !== p.id) {
            if (state.mortgaged[target]) {
              addLog(`${label(p.id)} advanced to mortgaged ${railSpace.name} — no rent.`);
            } else {
              const rent = tycoonRent(state, target, diceSum) * 2;
              addLog(`${label(p.id)} advanced to ${railSpace.name} and paid ${label(owner)} 2× rent ($${rent}).`);
              if (!charge(p, rent, owner)) {
                if (state.winner === null) advanceTurn();
                return;
              }
            }
          } else {
            addLog(`${label(p.id)} advanced to their own ${railSpace.name}.`);
          }
        } else if (card.kind === 'back') {
          p.pos = (p.pos - card.steps + TYCOON_BOARD.length) % TYCOON_BOARD.length;
          landOn(p, isDoubles, diceSum);
          return;
        } else if (card.kind === 'birthday') {
          for (const other of state.players) {
            if (other.id !== p.id && !other.bankrupt) {
              charge(other, card.amount, p.id);
              if (state.winner !== null) return;
            }
          }
        } else if (card.kind === 'payEach') {
          for (const other of state.players) {
            if (other.id !== p.id && !other.bankrupt) {
              if (!charge(p, card.amount, other.id)) {
                if (state.winner === null) advanceTurn();
                return;
              }
            }
          }
        } else if (card.kind === 'repairs') {
          let cost = 0;
          for (let i = 0; i < state.owners.length; i++) {
            if (state.owners[i] === p.id) {
              cost += state.houses[i] === 5 ? card.hotel : state.houses[i] * card.house;
            }
          }
          if (cost > 0 && !charge(p, cost, null)) {
            if (state.winner === null) advanceTurn();
            return;
          }
        }
      } else if (space.type === 'go') {
        addLog(`${label(p.id)} landed right on GO!`);
      } else {
        addLog(`${label(p.id)} is just visiting Jail.`);
      }

      if (state.winner === null) {
        state.phase = 'manage';
      }
    }

    if (action?.kind === 'bail') {
      if (state.phase !== 'roll' || !player.jail) return 'You are not in Jail.';
      if (player.cash < 50) return 'You need $50 to pay bail.';
      player.cash -= 50;
      state.pot += 50;
      player.jail = 0;
      addLog(`${label(player.id)} paid $50 bail and left Jail.`);
      return null;
    }

    if (action?.kind === 'useJailCard') {
      if (state.phase !== 'roll' || !player.jail) return 'You are not in Jail.';
      if (player.jailCards < 1) return 'You do not have a Get Out of Jail Free pass.';
      player.jailCards--;
      player.jail = 0;
      addLog(`${label(player.id)} used a Get Out of Jail Free pass!`);
      return null;
    }

    function scoreLanding(p, d1, d2) {
      const sum = d1 + d2;
      if (p.jail) return d1 === d2 ? 10 : 0;
      const target = (p.pos + sum) % TYCOON_BOARD.length;
      const space = TYCOON_BOARD[target];
      let score = target < p.pos ? 2 : 0; // passing GO bonus
      if (space.type === 'goToJail') return -12;
      if (space.type === 'tax') return -6;
      if (space.type === 'parking') return state.freeParking > 0 ? 7 : 1;
      if (space.type === 'go') return 5;
      if (space.type === 'chance' || space.type === 'chest') return 1.5;
      if (BUYABLE_TYPES.has(space.type)) {
        const owner = state.owners[target];
        if (owner === null) {
          if (p.cash < space.price) return 0;
          let bonus = 4;
          if (space.group) {
            const grp = groupIndices(space.group);
            const mine = grp.filter((i) => state.owners[i] === p.id).length;
            if (mine === grp.length - 1) bonus = 10; // completes monopoly
            else if (mine > 0) bonus = 7;
          }
          return score + bonus;
        }
        if (owner === p.id || state.mortgaged[target]) return score + 0.5;
        const rent = tycoonRent(state, target, sum);
        return -Math.min(14, Math.max(2, rent / 25));
      }
      return score;
    }

    if (action?.kind === 'roll') {
      if (state.phase !== 'roll') return 'You cannot roll right now.';
      let d1 = Math.floor(random() * 6) + 1;
      let d2 = Math.floor(random() * 6) + 1;
      if (lucky) {
        const s1 = scoreLanding(player, d1, d2);
        if (s1 < 0 || (s1 < 3 && random() < 0.45)) {
          const alt1 = Math.floor(random() * 6) + 1;
          const alt2 = Math.floor(random() * 6) + 1;
          if (scoreLanding(player, alt1, alt2) > s1) {
            d1 = alt1;
            d2 = alt2;
          }
        }
      }
      const sum = d1 + d2;
      const isDoubles = d1 === d2;
      state.dice = [d1, d2];
      state.rollSeq++;
      state.lastCard = null;
      const startPos = player.pos;

      if (player.jail) {
        if (isDoubles) {
          player.jail = 0;
          player.pos = (player.pos + sum) % TYCOON_BOARD.length;
          state.lastMove = { player: player.id, from: startPos, to: player.pos, dice: [d1, d2], seq: state.rollSeq };
          addLog(`${label(player.id)} rolled doubles (${d1}+${d2}) and broke out of Jail!`);
          landOn(player, false, sum);
          return null;
        }
        player.jail++;
        if (player.jail > 3) {
          player.jail = 0;
          addLog(`${label(player.id)} paid $50 bail after 3 tries and rolled ${d1}+${d2}.`);
          if (!charge(player, 50, null)) {
            if (state.winner === null) advanceTurn();
            return null;
          }
          player.pos = (player.pos + sum) % TYCOON_BOARD.length;
          state.lastMove = { player: player.id, from: startPos, to: player.pos, dice: [d1, d2], seq: state.rollSeq };
          landOn(player, false, sum);
          return null;
        }
        state.lastMove = { player: player.id, from: startPos, to: startPos, dice: [d1, d2], seq: state.rollSeq };
        addLog(`${label(player.id)} rolled ${d1}+${d2} and stayed in Jail.`);
        advanceTurn();
        return null;
      }

      state.doubles = 0;
      player.pos = (player.pos + sum) % TYCOON_BOARD.length;
      state.lastMove = { player: player.id, from: startPos, to: player.pos, dice: [d1, d2], seq: state.rollSeq };
      if (player.pos < startPos) {
        player.cash += 200;
        addLog(`${label(player.id)} passed GO and collected $200.`);
      }
      landOn(player, false, sum);
      return null;
    }

    if (action?.kind === 'buy') {
      if (state.phase !== 'buy') return 'No property available to buy.';
      const space = TYCOON_BOARD[player.pos];
      if (!space || !BUYABLE_TYPES.has(space.type) || state.owners[player.pos] !== null) return 'This space is not for sale.';
      if (player.cash < space.price) return `You need $${space.price} to buy ${space.name}.`;
      player.cash -= space.price;
      state.owners[player.pos] = player.id;
      addLog(`${label(player.id)} bought ${space.name} for $${space.price}.`);
      state.phase = 'manage';
      return null;
    }

    if (action?.kind === 'skip') {
      if (state.phase !== 'buy') return 'Nothing to skip right now.';
      addLog(`${label(player.id)} skipped buying ${TYCOON_BOARD[player.pos].name}.`);
      state.phase = 'manage';
      return null;
    }

    if (action?.kind === 'build') {
      if (state.phase !== 'manage' && state.phase !== 'roll') return 'Finish buying before building.';
      const idx = Number(action.space);
      const space = TYCOON_BOARD[idx];
      if (!space || space.type !== 'prop') return 'Cannot build on that space.';
      if (state.owners[idx] !== player.id) return 'You do not own that property.';
      if (!tycoonHasMonopoly(state, player.id, space.group)) return 'Own all unmortgaged cities in this color group to build.';
      if (state.houses[idx] >= 5) return 'Already has a Hotel!';
      const groupLevels = tycoonGroupSpaces(space.group).map((i) => state.houses[i]);
      if (state.houses[idx] > Math.min(...groupLevels)) return 'Build evenly across the color group.';
      if (player.cash < space.houseCost) return `You need $${space.houseCost} to build.`;
      player.cash -= space.houseCost;
      state.houses[idx]++;
      const builtLabel = state.houses[idx] === 5 ? 'a Hotel' : `house #${state.houses[idx]}`;
      addLog(`${label(player.id)} built ${builtLabel} on ${space.name} (rent: $${tycoonRent(state, idx)}).`);
      return null;
    }

    if (action?.kind === 'mortgage') {
      if (state.phase !== 'manage' && state.phase !== 'roll') return 'Finish buying first.';
      const idx = Number(action.space);
      const space = TYCOON_BOARD[idx];
      if (!space || !BUYABLE_TYPES.has(space.type) || state.owners[idx] !== player.id) return 'You do not own that property.';
      if (state.mortgaged[idx]) return 'Already mortgaged.';
      if (space.group && tycoonGroupSpaces(space.group).some((i) => state.houses[i] > 0)) {
        return 'Cannot mortgage while houses exist in this color group.';
      }
      const value = Math.floor(space.price / 2);
      state.mortgaged[idx] = true;
      player.cash += value;
      addLog(`${label(player.id)} mortgaged ${space.name} for $${value}.`);
      return null;
    }

    if (action?.kind === 'unmortgage') {
      if (state.phase !== 'manage' && state.phase !== 'roll') return 'Finish buying first.';
      const idx = Number(action.space);
      const space = TYCOON_BOARD[idx];
      if (!space || !BUYABLE_TYPES.has(space.type) || state.owners[idx] !== player.id) return 'You do not own that property.';
      if (!state.mortgaged[idx]) return 'That property is not mortgaged.';
      const cost = redemptionCost(space);
      if (player.cash < cost) return `You need $${cost} to unmortgage ${space.name}.`;
      player.cash -= cost;
      state.mortgaged[idx] = false;
      addLog(`${label(player.id)} unmortgaged ${space.name} for $${cost}.`);
      return null;
    }

    if (action?.kind === 'tradePropose') {
      if (state.phase !== 'manage' && state.phase !== 'roll') return 'Finish buying before trading.';
      const to = Number(action.to);
      if (!Number.isInteger(to) || to === player.id || !state.players[to] || state.players[to].bankrupt) {
        return 'Choose an active player to trade with.';
      }
      const offerCash = Math.max(0, Math.floor(Number(action.offerCash) || 0));
      const requestCash = Math.max(0, Math.floor(Number(action.requestCash) || 0));
      const offerProps = Array.isArray(action.offerProps) ? action.offerProps.map(Number).filter((i) => state.owners[i] === player.id && state.houses[i] === 0) : [];
      const requestProps = Array.isArray(action.requestProps) ? action.requestProps.map(Number).filter((i) => state.owners[i] === to && state.houses[i] === 0) : [];
      if (offerCash > player.cash) return 'You do not have that much cash to offer.';
      if (requestCash > state.players[to].cash) return 'That player does not have that much cash.';
      if (!offerCash && !requestCash && !offerProps.length && !requestProps.length) return 'Include cash or properties in your trade.';
      state.trade = { from: player.id, to, offerCash, requestCash, offerProps, requestProps };
      addLog(`${label(player.id)} proposed a trade to ${label(to)}.`);
      return null;
    }

    if (action?.kind === 'end') {
      if (state.phase !== 'manage') return 'Roll the dice before ending your turn.';
      advanceTurn();
      return null;
    }

    return 'Unknown action.';
  }

  const tycoon = {
    TYCOON_TOKENS,
    TYCOON_BOARD,
    CHANCE_CARDS,
    CHEST_CARDS,
    newTycoon,
    tycoonHasMonopoly,
    tycoonRent,
    redemptionCost,
    startTokenSelect,
    pickToken,
    finalizeTokens,
    tycoonAction,
  };

  if (typeof module === 'object' && module.exports) module.exports = tycoon;
  else globalThis.TycoonRules = tycoon;
})();
