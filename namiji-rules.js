// Pure deterministic rules engine and per-seat state sanitizer for Namiji (2-5 players).
(() => {
  const RACK_ROWS = 3;
  const RACK_COLS = 4;
  const ROW_VP = 5;
  const COL_VP = 3;
  const FINISH_INDEX = 40;
  const DOCK_INDICES = [8, 16, 24, 32];

  const SPECIES = [
    { id: 'bream', name: 'Sea Bream', short: 'Bream', glyph: '●' },
    { id: 'mackerel', name: 'Mackerel', short: 'Mackerel', glyph: '◆' },
    { id: 'puffer', name: 'Pufferfish', short: 'Puffer', glyph: '✹' },
    { id: 'flatfish', name: 'Angelfish', short: 'Angel', glyph: '▲' },
  ];

  const FISH_COLORS = [
    { id: 'red', name: 'Vermilion', hex: '#d9483b', stroke: '#7f1d1d', tint: '#fee2e2', letter: 'R' },
    { id: 'blue', name: 'Indigo', hex: '#2864b8', stroke: '#172554', tint: '#dbeafe', letter: 'B' },
    { id: 'green', name: 'Jade', hex: '#248760', stroke: '#14532d', tint: '#d1fae5', letter: 'G' },
    { id: 'yellow', name: 'Ochre', hex: '#d89b1e', stroke: '#713f12', tint: '#fef3c7', letter: 'Y' },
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
    start: { label: 'Starting Harbor', short: 'Start', color: '#8b6342' },
    line: { label: 'Line Fishing', short: 'Line', color: '#2a7f9e' },
    net: { label: 'Net Fishing', short: 'Net', color: '#c48329' },
    trap: { label: 'Crustacean Trap', short: 'Trap', color: '#cf4c3a' },
    dolphin: { label: 'Dolphin Panorama', short: 'Dolphin', color: '#2b95b5' },
    octopus: { label: 'Octopus Panorama', short: 'Octopus', color: '#8450a6' },
    whale: { label: 'Whale Panorama', short: 'Whale', color: '#254a8a' },
    sacred: { label: 'Sacred Rock', short: 'Sacred', color: '#b53a32' },
    dock: { label: 'Coastal Dock', short: 'Dock', color: '#7c5534' },
    finish: { label: 'Final Harbor', short: 'Harbor', color: '#70492b' },
  };

  const ROUTE_SPEC = [
    { kind: 'start', name: 'Kamakura Bay', double: false, leg: 0 },
    // Leg 1 (1-7)
    { kind: 'line', name: 'Shichirigahama Line', double: true, leg: 1 },
    { kind: 'dolphin', name: 'Sagami Dolphins', double: true, leg: 1 },
    { kind: 'whale', name: 'Deep Channel', double: true, leg: 1 },
    { kind: 'trap', name: 'Koshigoe Reef', double: false, leg: 1 },
    { kind: 'net', name: 'Katase Shoal', double: true, leg: 1 },
    { kind: 'sacred', name: 'Benten Torii', double: false, leg: 1 },
    { kind: 'octopus', name: 'Kelp Shallows', double: true, leg: 1 },
    // Dock I (8)
    { kind: 'dock', name: 'Enoshima Pier', double: false, dockIndex: 0, leg: 1 },
    // Leg 2 (9-15)
    { kind: 'whale', name: 'Odawara Trench', double: true, leg: 2 },
    { kind: 'line', name: 'Manazuru Point', double: true, leg: 2 },
    { kind: 'trap', name: 'Atami Pots', double: true, leg: 2 },
    { kind: 'dolphin', name: 'Hatsushima Pods', double: false, leg: 2 },
    { kind: 'net', name: 'Ito Driftnet', double: true, leg: 2 },
    { kind: 'octopus', name: 'Jogasaki Rocks', double: false, leg: 2 },
    { kind: 'sacred', name: 'Izu Shrine', double: true, leg: 2 },
    // Dock II (16)
    { kind: 'dock', name: 'Izu Cove', double: false, dockIndex: 1, leg: 2 },
    // Leg 3 (17-23)
    { kind: 'octopus', name: 'Shimoda Caves', double: true, leg: 3 },
    { kind: 'line', name: 'Irozaki Cape', double: false, leg: 3 },
    { kind: 'whale', name: 'Suruga Current', double: true, leg: 3 },
    { kind: 'trap', name: 'Matsuzaki Traps', double: true, leg: 3 },
    { kind: 'net', name: 'Toi Bay Nets', double: true, leg: 3 },
    { kind: 'dolphin', name: 'Ose Spit Pods', double: true, leg: 3 },
    { kind: 'whale', name: 'Fuji Horizon', double: false, leg: 3 },
    // Dock III (24)
    { kind: 'dock', name: 'Suruga Wharf', double: false, dockIndex: 2, leg: 3 },
    // Leg 4 (25-31)
    { kind: 'sacred', name: 'Miho Pine Torii', double: true, leg: 4 },
    { kind: 'line', name: 'Shimizu Line', double: true, leg: 4 },
    { kind: 'octopus', name: 'Okitsu Reef', double: true, leg: 4 },
    { kind: 'trap', name: 'Yui Prawn Beds', double: false, leg: 4 },
    { kind: 'whale', name: 'Tagonoura Deep', double: true, leg: 4 },
    { kind: 'net', name: 'Numazu Shoal', double: true, leg: 4 },
    { kind: 'sacred', name: 'Osezaki Rock', double: false, leg: 4 },
    // Dock IV (32)
    { kind: 'dock', name: 'Miho Harbor', double: false, dockIndex: 3, leg: 4 },
    // Leg 5 (33-39)
    { kind: 'dolphin', name: 'Uraga Dolphins', double: true, leg: 5 },
    { kind: 'line', name: 'Kannonzaki Line', double: true, leg: 5 },
    { kind: 'whale', name: 'Outer Bay Swell', double: true, leg: 5 },
    { kind: 'net', name: 'Yokosuka Net', double: false, leg: 5 },
    { kind: 'octopus', name: 'Sarushima Shallows', double: true, leg: 5 },
    { kind: 'trap', name: 'Futtsu Sandbar', double: true, leg: 5 },
    { kind: 'sacred', name: 'Edo Sea Gate', double: false, leg: 5 },
    // Final Harbor (40)
    { kind: 'finish', name: 'Edo Bay Harbor', double: false, leg: 5 },
  ];

  const ROUTE = ROUTE_SPEC.map((stop, index) => ({ index, ...stop }));

  const SACRED_ROCKS = [
    { id: 'sr-red', name: 'Crimson Waters', kind: 'color', target: 'red', text: '+1 VP per Vermilion fish on rack (+2 bonus if 3+).' },
    { id: 'sr-blue', name: 'Indigo Waters', kind: 'color', target: 'blue', text: '+1 VP per Indigo fish on rack (+2 bonus if 3+).' },
    { id: 'sr-green', name: 'Jade Waters', kind: 'color', target: 'green', text: '+1 VP per Jade fish on rack (+2 bonus if 3+).' },
    { id: 'sr-yellow', name: 'Amber Waters', kind: 'color', target: 'yellow', text: '+1 VP per Ochre fish on rack (+2 bonus if 3+).' },
    { id: 'sr-bream', name: 'Bream Blessing', kind: 'species', target: 'bream', text: '+1 VP per Sea Bream on rack (+2 bonus if 3+).' },
    { id: 'sr-mackerel', name: 'Mackerel Blessing', kind: 'species', target: 'mackerel', text: '+1 VP per Mackerel on rack (+2 bonus if 3+).' },
    { id: 'sr-puffer', name: 'Fugu Blessing', kind: 'species', target: 'puffer', text: '+1 VP per Pufferfish on rack (+2 bonus if 3+).' },
    { id: 'sr-flatfish', name: 'Angelfish Blessing', kind: 'species', target: 'flatfish', text: '+1 VP per Angelfish on rack (+2 bonus if 3+).' },
    { id: 'sr-hull', name: 'Full Hull', kind: 'fish_count', text: '+5 VP for 9+ fish on rack (+2 VP for 6–8 fish).' },
    { id: 'sr-angler', name: 'Master Angler', kind: 'rack_lines', text: '+3 VP per completed matching row or column (max 9 VP).' },
    { id: 'sr-dolphin', name: 'Dolphin Shrine', kind: 'panorama', target: 'dolphin', text: '+4 VP for completed Dolphin panorama (+2 VP if 2 cards).' },
    { id: 'sr-octopus', name: 'Octopus Shrine', kind: 'panorama', target: 'octopus', text: '+5 VP for completed Octopus panorama (+2 VP if 2–3 cards).' },
    { id: 'sr-whale', name: 'Whale Shrine', kind: 'panorama', target: 'whale', text: '+6 VP for completed Whale panorama (+3 VP if 3–4 cards).' },
    { id: 'sr-horizon', name: 'Horizon Seeker', kind: 'panorama_spread', text: '+2 VP for each Panorama track with 2+ cards (max 6 VP).' },
    { id: 'sr-prawn', name: 'Prawn Offering', kind: 'shrimp', text: '+1 VP per banked Shrimp (max 6 VP), +2 bonus if 4+.' },
    { id: 'sr-patron', name: 'Harbor Patron', kind: 'upgrades', text: '+2 VP per Dock Upgrade drafted (max 8 VP).' },
  ];

  const DOCK_UPGRADES = [
    { type: 'bamboo_rod', name: 'Bamboo Rod', timing: 'Ongoing', copies: 3, summary: 'Line Fishing draws 3 fish (keep 1) instead of 2.' },
    { type: 'wide_net', name: 'Wide Net', timing: 'Ongoing', copies: 3, summary: 'Net Fishing draws 3 fish; choose 2 to place.' },
    { type: 'iron_pot', name: 'Iron Pot', timing: 'Ongoing', copies: 3, summary: 'Crustacean Traps bust on the 3rd Crab instead of 2nd.' },
    { type: 'spyglass', name: 'Spyglass', timing: 'Ongoing', copies: 3, summary: '+1 bonus VP every time you collect a Panorama card.' },
    { type: 'shrine_lantern', name: 'Shrine Lantern', timing: 'Ongoing', copies: 2, summary: 'Sacred Rocks draw 3 secret cards (keep 1) instead of 2.' },
    { type: 'rearrange', name: 'Rearrange Deck', timing: 'Immediate', copies: 3, summary: 'Swap any 2 spaces on your 3×4 fish rack (or skip for +2 VP).' },
    { type: 'harbor_catch', name: 'Harbor Catch', timing: 'Immediate', copies: 3, summary: 'Immediately draw 2 fish and place 1 on your rack.' },
    { type: 'prawn_basket', name: 'Prawn Basket', timing: 'Immediate', copies: 2, summary: 'Immediately gain +3 VP and 1 banked Shrimp.' },
    { type: 'tide_chart', name: 'Tide Chart', timing: 'End-Game', copies: 2, summary: '+2 VP per completed Panorama at voyage end (min +1 VP).' },
    { type: 'sea_chest', name: 'Sea Chest', timing: 'End-Game', copies: 2, summary: '+1 VP for every 3 fish on your rack at voyage end.' },
    { type: 'golden_rudder', name: 'Golden Rudder', timing: 'Immediate + End', copies: 2, summary: '+2 VP now, plus +2 VP at voyage end if you hold 2+ Sacred Rocks.' },
  ];

  function shuffle(items, rng = Math.random) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function createFishBag(rng = Math.random) {
    const bag = [];
    let seq = 1;
    for (const sp of SPECIES) {
      for (const col of FISH_COLORS) {
        for (let copy = 0; copy < 4; copy++) {
          bag.push({ id: `f-${seq++}`, species: sp.id, color: col.id });
        }
      }
    }
    return shuffle(bag, rng);
  }

  function createCrustaceanBag(rng = Math.random) {
    const bag = [];
    let seq = 1;
    const recipe = [
      { kind: 'shrimp', value: 1, count: 10 },
      { kind: 'shrimp', value: 2, count: 8 },
      { kind: 'shrimp', value: 3, count: 6 },
      { kind: 'crab', value: 0, count: 6 },
    ];
    for (const item of recipe) {
      for (let i = 0; i < item.count; i++) {
        bag.push({ id: `c-${seq++}`, kind: item.kind, value: item.value });
      }
    }
    return shuffle(bag, rng);
  }

  function createUpgradeDeck(rng = Math.random) {
    const deck = [];
    let seq = 1;
    for (const spec of DOCK_UPGRADES) {
      for (let i = 0; i < spec.copies; i++) {
        deck.push({
          id: `u-${seq++}`,
          type: spec.type,
          name: spec.name,
          timing: spec.timing,
          summary: spec.summary,
        });
      }
    }
    return shuffle(deck, rng);
  }

  function emptyRack() {
    return Array.from({ length: RACK_ROWS }, () => Array(RACK_COLS).fill(null));
  }

  function cloneRack(rack) {
    return rack.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  function countRackFish(rack) {
    let count = 0;
    for (let r = 0; r < RACK_ROWS; r++) {
      for (let c = 0; c < RACK_COLS; c++) {
        if (rack[r][c]) count += 1;
      }
    }
    return count;
  }

  function emptyRackSlots(rack) {
    return RACK_ROWS * RACK_COLS - countRackFish(rack);
  }

  function hasUpgrade(player, type) {
    return player.upgrades.some((u) => u.type === type);
  }

  function upgradeCount(player, type) {
    return player.upgrades.filter((u) => u.type === type).length;
  }

  function evaluateLine(cells) {
    if (cells.some((cell) => !cell)) return { full: false, sameColor: false, sameSpecies: false };
    const first = cells[0];
    return {
      full: true,
      sameColor: cells.every((cell) => cell.color === first.color),
      sameSpecies: cells.every((cell) => cell.species === first.species),
    };
  }

  function previewRackPlacement(rack, fish, row, col, scoredRowColor, scoredRowSpecies, scoredColColor, scoredColSpecies) {
    if (!fish || !Number.isInteger(row) || !Number.isInteger(col)) {
      return { valid: false, points: 0, rowPoints: 0, colPoints: 0, reasons: [] };
    }
    if (row < 0 || row >= RACK_ROWS || col < 0 || col >= RACK_COLS || rack[row][col]) {
      return { valid: false, points: 0, rowPoints: 0, colPoints: 0, reasons: [] };
    }
    const next = cloneRack(rack);
    next[row][col] = fish;
    const rowEval = evaluateLine(next[row]);
    const colEval = evaluateLine([next[0][col], next[1][col], next[2][col]]);
    let rowPoints = 0;
    let colPoints = 0;
    const reasons = [];
    if (rowEval.full) {
      if (rowEval.sameColor && !(scoredRowColor && scoredRowColor[row])) {
        rowPoints += ROW_VP;
        reasons.push(`Row ${row + 1} color (+${ROW_VP})`);
      }
      if (rowEval.sameSpecies && !(scoredRowSpecies && scoredRowSpecies[row])) {
        rowPoints += ROW_VP;
        reasons.push(`Row ${row + 1} species (+${ROW_VP})`);
      }
    }
    if (colEval.full) {
      if (colEval.sameColor && !(scoredColColor && scoredColColor[col])) {
        colPoints += COL_VP;
        reasons.push(`Col ${col + 1} color (+${COL_VP})`);
      }
      if (colEval.sameSpecies && !(scoredColSpecies && scoredColSpecies[col])) {
        colPoints += COL_VP;
        reasons.push(`Col ${col + 1} species (+${COL_VP})`);
      }
    }
    return {
      valid: true,
      points: rowPoints + colPoints,
      rowPoints,
      colPoints,
      rowCompletes: rowPoints > 0,
      colCompletes: colPoints > 0,
      rowColor: rowEval.full && rowEval.sameColor && !(scoredRowColor && scoredRowColor[row]),
      rowSpecies: rowEval.full && rowEval.sameSpecies && !(scoredRowSpecies && scoredRowSpecies[row]),
      colColor: colEval.full && colEval.sameColor && !(scoredColColor && scoredColColor[col]),
      colSpecies: colEval.full && colEval.sameSpecies && !(scoredColSpecies && scoredColSpecies[col]),
      reasons,
    };
  }

  function previewRackSwap(rack, from, to, scoredRowColor, scoredRowSpecies, scoredColColor, scoredColSpecies) {
    if (!from || !to) return { valid: false, points: 0, reasons: [] };
    const { row: r1, col: c1 } = from;
    const { row: r2, col: c2 } = to;
    if (![r1, r2].every((r) => Number.isInteger(r) && r >= 0 && r < RACK_ROWS)) return { valid: false, points: 0, reasons: [] };
    if (![c1, c2].every((c) => Number.isInteger(c) && c >= 0 && c < RACK_COLS)) return { valid: false, points: 0, reasons: [] };
    if (r1 === r2 && c1 === c2) return { valid: false, points: 0, reasons: [] };
    if (!rack[r1][c1] && !rack[r2][c2]) return { valid: false, points: 0, reasons: [] };

    const next = cloneRack(rack);
    [next[r1][c1], next[r2][c2]] = [next[r2][c2], next[r1][c1]];

    const touchedRows = [...new Set([r1, r2])];
    const touchedCols = [...new Set([c1, c2])];
    let points = 0;
    const reasons = [];
    const newRowColor = [];
    const newRowSpecies = [];
    const newColColor = [];
    const newColSpecies = [];

    for (const r of touchedRows) {
      const ev = evaluateLine(next[r]);
      if (ev.full && ev.sameColor && !(scoredRowColor && scoredRowColor[r])) {
        points += ROW_VP;
        newRowColor.push(r);
        reasons.push(`Row ${r + 1} color (+${ROW_VP})`);
      }
      if (ev.full && ev.sameSpecies && !(scoredRowSpecies && scoredRowSpecies[r])) {
        points += ROW_VP;
        newRowSpecies.push(r);
        reasons.push(`Row ${r + 1} species (+${ROW_VP})`);
      }
    }
    for (const c of touchedCols) {
      const ev = evaluateLine([next[0][c], next[1][c], next[2][c]]);
      if (ev.full && ev.sameColor && !(scoredColColor && scoredColColor[c])) {
        points += COL_VP;
        newColColor.push(c);
        reasons.push(`Col ${c + 1} color (+${COL_VP})`);
      }
      if (ev.full && ev.sameSpecies && !(scoredColSpecies && scoredColSpecies[c])) {
        points += COL_VP;
        newColSpecies.push(c);
        reasons.push(`Col ${c + 1} species (+${COL_VP})`);
      }
    }

    return { valid: true, points, reasons, newRowColor, newRowSpecies, newColColor, newColSpecies };
  }

  function scoreSacredRock(card, player) {
    if (!card || !player) return 0;
    const fish = [];
    for (let r = 0; r < RACK_ROWS; r++) {
      for (let c = 0; c < RACK_COLS; c++) {
        if (player.rack[r][c]) fish.push(player.rack[r][c]);
      }
    }
    if (card.kind === 'color') {
      const count = fish.filter((f) => f.color === card.target).length;
      return count + (count >= 3 ? 2 : 0);
    }
    if (card.kind === 'species') {
      const count = fish.filter((f) => f.species === card.target).length;
      return count + (count >= 3 ? 2 : 0);
    }
    if (card.kind === 'fish_count') {
      if (fish.length >= 9) return 5;
      if (fish.length >= 6) return 2;
      return 0;
    }
    if (card.kind === 'rack_lines') {
      let lines = 0;
      for (let r = 0; r < RACK_ROWS; r++) {
        if (player.scoredRowColor[r] || player.scoredRowSpecies[r]) lines += 1;
      }
      for (let c = 0; c < RACK_COLS; c++) {
        if (player.scoredColColor[c] || player.scoredColSpecies[c]) lines += 1;
      }
      return Math.min(9, lines * 3);
    }
    if (card.kind === 'panorama') {
      const count = player.panoramas[card.target] || 0;
      const spec = PANORAMAS[card.target];
      if (!spec) return 0;
      if (card.target === 'dolphin') return count >= 3 ? 4 : count >= 2 ? 2 : 0;
      if (card.target === 'octopus') return count >= 4 ? 5 : count >= 2 ? 2 : 0;
      if (card.target === 'whale') return count >= 5 ? 6 : count >= 3 ? 3 : 0;
      return 0;
    }
    if (card.kind === 'panorama_spread') {
      let tracks = 0;
      for (const key of ['dolphin', 'octopus', 'whale']) {
        if ((player.panoramas[key] || 0) >= 2) tracks += 1;
      }
      return Math.min(6, tracks * 2);
    }
    if (card.kind === 'shrimp') {
      const count = player.shrimpCount || 0;
      return Math.min(6, count) + (count >= 4 ? 2 : 0);
    }
    if (card.kind === 'upgrades') {
      return Math.min(8, player.upgrades.length * 2);
    }
    return 0;
  }

  function scoreEndGameDockBonuses(player) {
    let bonus = 0;
    const completedPanoramas = ['dolphin', 'octopus', 'whale']
      .filter((k) => (player.panoramas[k] || 0) >= PANORAMAS[k].length).length;
    const fishCount = countRackFish(player.rack);
    const sacredCount = player.sacredRocks ? player.sacredRocks.length : (player.sacredRockCount || 0);
    for (const u of player.upgrades) {
      if (u.type === 'tide_chart') bonus += Math.max(1, completedPanoramas * 2);
      else if (u.type === 'sea_chest') bonus += Math.floor(fishCount / 3);
      else if (u.type === 'golden_rudder' && sacredCount >= 2) bonus += 2;
    }
    return bonus;
  }

  function visibleScore(player) {
    return (
      player.fishScore +
      player.panoramaScore +
      player.panoramaBonusScore +
      player.crustaceanScore +
      player.dockImmediateScore
    );
  }

  function computeFinalScores(state) {
    const scores = state.players.map((player) => {
      const sacredItems = player.sacredRocks.map((card) => ({
        id: card.id,
        name: card.name,
        text: card.text,
        points: scoreSacredRock(card, player),
      }));
      const sacredRocks = sacredItems.reduce((sum, item) => sum + item.points, 0);
      const dockEndGame = scoreEndGameDockBonuses(player);
      const dockBonuses = player.dockImmediateScore + dockEndGame;
      const total =
        player.fishScore +
        player.panoramaScore +
        player.panoramaBonusScore +
        player.crustaceanScore +
        sacredRocks +
        dockBonuses;
      return {
        seat: player.seat,
        fishRack: player.fishScore,
        panoramas: player.panoramaScore,
        panoramaBonuses: player.panoramaBonusScore,
        crustaceans: player.crustaceanScore,
        sacredRocks,
        sacredItems,
        dockBonuses,
        dockImmediate: player.dockImmediateScore,
        dockEndGame,
        fishCount: countRackFish(player.rack),
        total,
      };
    });

    const maxTotal = Math.max(...scores.map((s) => s.total));
    let candidates = scores.filter((s) => s.total === maxTotal);
    if (candidates.length > 1) {
      const maxSacred = Math.max(...candidates.map((s) => s.sacredRocks));
      candidates = candidates.filter((s) => s.sacredRocks === maxSacred);
    }
    if (candidates.length > 1) {
      const maxFish = Math.max(...candidates.map((s) => s.fishCount));
      candidates = candidates.filter((s) => s.fishCount === maxFish);
    }
    const winners = candidates.map((s) => s.seat);
    return { scores, winners };
  }

  function nextTurnIndex(state) {
    let best = null;
    for (const player of state.players) {
      if (player.stop >= FINISH_INDEX) continue;
      if (
        !best ||
        player.stop < best.stop ||
        (player.stop === best.stop && player.slot > best.slot)
      ) {
        best = player;
      }
    }
    return best ? best.seat : null;
  }

  function stopCapacity(state, stopIndex) {
    const stop = ROUTE[stopIndex];
    if (!stop) return 0;
    if (stop.kind === 'start' || stop.kind === 'dock' || stop.kind === 'finish') {
      return state.players.length;
    }
    return state.doubleStopsEnabled && stop.double ? 2 : 1;
  }

  function occupantsAt(state, stopIndex) {
    return state.players
      .filter((p) => p.stop === stopIndex)
      .sort((a, b) => a.slot - b.slot);
  }

  function nextBarrierAfter(stopIndex) {
    for (const dockStop of DOCK_INDICES) {
      if (dockStop > stopIndex) return dockStop;
    }
    return FINISH_INDEX;
  }

  function legalMoves(state, playerIndex = state.turn) {
    if (state.over || state.phase !== 'sail') return [];
    const player = state.players[playerIndex];
    if (!player || player.stop >= FINISH_INDEX) return [];
    const limit = nextBarrierAfter(player.stop);
    const moves = [];
    for (let idx = player.stop + 1; idx <= limit; idx++) {
      const stop = ROUTE[idx];
      const occ = occupantsAt(state, idx);
      if (occ.length >= stopCapacity(state, idx)) continue;
      // Cannot visit a panorama stop if you already completed that panorama
      if (PANORAMAS[stop.kind] && player.panoramas[stop.kind] >= PANORAMAS[stop.kind].length) {
        continue;
      }
      moves.push(idx);
    }
    return moves;
  }

  function pushLog(state, text) {
    state.log.unshift(text);
    if (state.log.length > 40) state.log.length = 40;
  }

  function cleanupCompletedDocks(state) {
    for (const dock of state.docks) {
      if (!dock.completed && dock.arrivals.length >= state.players.length && state.phase === 'sail') {
        dock.revealed = [];
        dock.completed = true;
      }
    }
  }

  function finishTurn(state) {
    state.pending = null;
    state.phase = 'sail';
    cleanupCompletedDocks(state);
    const next = nextTurnIndex(state);
    if (next === null) {
      state.over = true;
      state.phase = 'over';
      const { scores, winners } = computeFinalScores(state);
      state.scores = scores;
      state.winners = winners;
      pushLog(state, 'All boats reached Edo Bay Harbor. Final voyage scoring complete!');
      return;
    }
    state.turn = next;
  }

  function drawFromFishBag(state, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      if (state.fishBag.length === 0) break;
      drawn.push(state.fishBag.pop());
    }
    return drawn;
  }

  function returnToFishBag(state, fishList, rng = Math.random) {
    if (!fishList.length) return;
    state.fishBag.push(...fishList);
    state.fishBag = shuffle(state.fishBag, rng);
  }

  function startFishPlacement(state, player, source, drawCount, placementsWanted, returnUnused, rng) {
    const openSlots = emptyRackSlots(player.rack);
    if (openSlots <= 0 || state.fishBag.length === 0) {
      pushLog(state, `Boat ${player.seat + 1} has a full rack and releases the catch.`);
      state.last = { kind: 'fish_full', player: player.seat, source };
      finishTurn(state);
      return;
    }
    const drawn = drawFromFishBag(state, drawCount);
    const placements = Math.min(placementsWanted, openSlots, drawn.length);
    if (placements <= 0) {
      returnToFishBag(state, drawn, rng);
      finishTurn(state);
      return;
    }
    state.phase = 'place_fish';
    state.pending = {
      source,
      drawn,
      remainingPlacements: placements,
      returnUnused: returnUnused || placements < drawn.length,
    };
  }

  function newNamiji(playerCount = 2, opts = {}) {
    const count = Math.min(5, Math.max(2, Math.floor(Number(playerCount) || 2)));
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;

    const players = Array.from({ length: count }, (_, seat) => ({
      seat,
      color: BOAT_COLORS[seat],
      stop: 0,
      // Furthest-back slot goes first: Seat 0 starts at slot (count - 1), Seat (count - 1) at slot 0.
      slot: count - 1 - seat,
      rack: emptyRack(),
      scoredRowColor: Array(RACK_ROWS).fill(false),
      scoredRowSpecies: Array(RACK_ROWS).fill(false),
      scoredColColor: Array(RACK_COLS).fill(false),
      scoredColSpecies: Array(RACK_COLS).fill(false),
      fishScore: 0,
      panoramas: { dolphin: 0, octopus: 0, whale: 0 },
      panoramaScore: 0,
      panoramaBonusScore: 0,
      crustaceanScore: 0,
      shrimpCount: 0,
      shrimpTokens: [],
      dockImmediateScore: 0,
      sacredRocks: [],
      upgrades: [],
    }));

    const docks = DOCK_INDICES.map((stopIndex, index) => ({
      index,
      stopIndex,
      name: ROUTE[stopIndex].name,
      arrivals: [],
      revealed: [],
      completed: false,
    }));

    return {
      playerCount: count,
      doubleStopsEnabled: count >= 4,
      revision: 0,
      turn: 0,
      phase: 'sail',
      pending: null,
      players,
      docks,
      panoramaBonuses: { dolphin: null, octopus: null, whale: null },
      fishBag: createFishBag(rng),
      crustaceanBag: createCrustaceanBag(rng),
      sacredRockDeck: shuffle(SACRED_ROCKS.map((card) => ({ ...card })), rng),
      upgradeDeck: createUpgradeDeck(rng),
      over: false,
      scores: null,
      winners: [],
      last: { kind: 'start' },
      log: [`Voyage departs Kamakura Bay with ${count} fishing boats.`],
    };
  }

  function namijiAction(state, action, actorIndex = state.turn, rng = Math.random) {
    if (!state || typeof action !== 'object' || !action) return 'Invalid action.';
    if (state.over) return 'This voyage has already ended.';
    if (actorIndex !== state.turn) return 'It is not your turn yet.';
    if (action.revision !== undefined && action.revision !== state.revision) {
      return 'The table changed — please review and try again.';
    }

    const player = state.players[actorIndex];
    const kind = action.kind;

    if (kind === 'sail') {
      if (state.phase !== 'sail') return 'Finish resolving your current stop first.';
      const target = Number(action.to);
      const legal = legalMoves(state, actorIndex);
      if (!Number.isInteger(target) || !legal.includes(target)) {
        return 'That stop is not reachable right now.';
      }

      const stop = ROUTE[target];
      const existing = occupantsAt(state, target);
      player.stop = target;
      player.slot = existing.length; // 0 = front/primary, 1+ = behind previous arrivals
      state.revision += 1;

      if (stop.kind === 'finish') {
        pushLog(state, `Boat ${actorIndex + 1} moored at ${stop.name}.`);
        state.last = { kind: 'finish_arrive', player: actorIndex, stop: target };
        finishTurn(state);
        return null;
      }

      if (stop.kind === 'dock') {
        const dock = state.docks[stop.dockIndex];
        dock.arrivals.push(actorIndex);
        if (dock.revealed.length === 0 && !dock.completed) {
          const revealCount = Math.min(state.players.length + 1, state.upgradeDeck.length);
          for (let i = 0; i < revealCount; i++) {
            dock.revealed.push(state.upgradeDeck.pop());
          }
        }
        pushLog(state, `Boat ${actorIndex + 1} docked at ${stop.name} (#${dock.arrivals.length} to arrive).`);
        state.last = { kind: 'dock_arrive', player: actorIndex, stop: target, dockIndex: stop.dockIndex };
        if (dock.revealed.length > 0) {
          state.phase = 'dock';
          state.pending = { dockIndex: stop.dockIndex };
        } else {
          finishTurn(state);
        }
        return null;
      }

      if (PANORAMAS[stop.kind]) {
        const spec = PANORAMAS[stop.kind];
        const nextCard = player.panoramas[stop.kind] + 1;
        player.panoramas[stop.kind] = nextCard;
        const cardVp = spec.cardValues[nextCard - 1];
        const spyglassBonus = upgradeCount(player, 'spyglass');
        player.panoramaScore += cardVp + spyglassBonus;
        let bonusAwarded = 0;
        if (nextCard === spec.length && state.panoramaBonuses[stop.kind] === null) {
          state.panoramaBonuses[stop.kind] = actorIndex;
          player.panoramaBonusScore += spec.bonus;
          bonusAwarded = spec.bonus;
        }
        const totalGain = cardVp + spyglassBonus + bonusAwarded;
        pushLog(
          state,
          `Boat ${actorIndex + 1} admired ${spec.name} #${nextCard}/${spec.length} (+${totalGain} VP${bonusAwarded ? ', first-to-complete bonus!' : ''}).`,
        );
        state.last = {
          kind: 'panorama',
          player: actorIndex,
          stop: target,
          panorama: stop.kind,
          card: nextCard,
          points: totalGain,
          bonusAwarded: bonusAwarded > 0,
        };
        finishTurn(state);
        return null;
      }

      if (stop.kind === 'line') {
        const drawCount = 2 + upgradeCount(player, 'bamboo_rod');
        pushLog(state, `Boat ${actorIndex + 1} cast a fishing line at ${stop.name}.`);
        state.last = { kind: 'sail_line', player: actorIndex, stop: target };
        startFishPlacement(state, player, 'line', drawCount, 1, true, rng);
        return null;
      }

      if (stop.kind === 'net') {
        const wide = hasUpgrade(player, 'wide_net');
        const drawCount = wide ? 3 : 2;
        pushLog(state, `Boat ${actorIndex + 1} cast a net at ${stop.name}.`);
        state.last = { kind: 'sail_net', player: actorIndex, stop: target };
        startFishPlacement(state, player, 'net', drawCount, 2, wide, rng);
        return null;
      }

      if (stop.kind === 'trap') {
        const crabLimit = hasUpgrade(player, 'iron_pot') ? 3 : 2;
        pushLog(state, `Boat ${actorIndex + 1} hauled traps at ${stop.name}.`);
        state.last = { kind: 'sail_trap', player: actorIndex, stop: target };
        if (state.crustaceanBag.length === 0) {
          pushLog(state, 'The crustacean bag is empty.');
          finishTurn(state);
          return null;
        }
        state.phase = 'trap';
        state.pending = {
          drawn: [],
          shrimpValue: 0,
          shrimpCount: 0,
          crabs: 0,
          crabLimit,
        };
        return null;
      }

      if (stop.kind === 'sacred') {
        const drawCount = 2 + upgradeCount(player, 'shrine_lantern');
        const offered = [];
        for (let i = 0; i < drawCount; i++) {
          if (state.sacredRockDeck.length === 0) break;
          offered.push(state.sacredRockDeck.pop());
        }
        if (offered.length === 0) {
          player.dockImmediateScore += 2;
          pushLog(state, `Boat ${actorIndex + 1} prayed at ${stop.name} (+2 VP; no Sacred Rock cards left).`);
          state.last = { kind: 'sacred_empty', player: actorIndex, stop: target };
          finishTurn(state);
          return null;
        }
        pushLog(state, `Boat ${actorIndex + 1} meditated at ${stop.name}.`);
        state.last = { kind: 'sail_sacred', player: actorIndex, stop: target };
        state.phase = 'sacred_rock';
        state.pending = { offered };
        return null;
      }

      return 'Unknown stop type.';
    }

    if (kind === 'placeFish') {
      if (state.phase !== 'place_fish' || !state.pending) return 'You are not placing a fish right now.';
      const fishIndex = Number(action.fishIndex ?? 0);
      const row = Number(action.row);
      const col = Number(action.col);
      if (!Number.isInteger(fishIndex) || fishIndex < 0 || fishIndex >= state.pending.drawn.length) {
        return 'Choose one of your drawn fish.';
      }
      const fish = state.pending.drawn[fishIndex];
      const preview = previewRackPlacement(
        player.rack,
        fish,
        row,
        col,
        player.scoredRowColor,
        player.scoredRowSpecies,
        player.scoredColColor,
        player.scoredColSpecies,
      );
      if (!preview.valid) return 'Choose an empty space on your 3×4 fish rack.';

      player.rack[row][col] = fish;
      if (preview.rowColor) player.scoredRowColor[row] = true;
      if (preview.rowSpecies) player.scoredRowSpecies[row] = true;
      if (preview.colColor) player.scoredColColor[col] = true;
      if (preview.colSpecies) player.scoredColSpecies[col] = true;
      player.fishScore += preview.points;

      state.pending.drawn.splice(fishIndex, 1);
      state.pending.remainingPlacements -= 1;
      state.revision += 1;

      const spName = SPECIES.find((s) => s.id === fish.species)?.short || fish.species;
      const colName = FISH_COLORS.find((c) => c.id === fish.color)?.name || fish.color;
      pushLog(
        state,
        `Boat ${actorIndex + 1} placed ${colName} ${spName} at (${row + 1},${col + 1})${preview.points ? ` (+${preview.points} VP!)` : ''}.`,
      );
      state.last = {
        kind: 'place_fish',
        player: actorIndex,
        fish,
        row,
        col,
        points: preview.points,
        reasons: preview.reasons,
      };

      const morePossible =
        state.pending.remainingPlacements > 0 &&
        state.pending.drawn.length > 0 &&
        emptyRackSlots(player.rack) > 0;
      if (!morePossible) {
        if (state.pending.drawn.length > 0) {
          returnToFishBag(state, state.pending.drawn, rng);
        }
        finishTurn(state);
      }
      return null;
    }

    if (kind === 'discardFish') {
      if (state.phase !== 'place_fish' || !state.pending) return 'You are not placing a fish right now.';
      if (emptyRackSlots(player.rack) > 0) return 'You still have empty spaces on your fish rack.';
      returnToFishBag(state, state.pending.drawn, rng);
      state.revision += 1;
      state.last = { kind: 'fish_full', player: actorIndex };
      finishTurn(state);
      return null;
    }

    if (kind === 'trapDraw') {
      if (state.phase !== 'trap' || !state.pending) return 'You are not hauling a crustacean trap.';
      if (state.crustaceanBag.length === 0) return 'The crustacean bag is empty — stop and bank your haul.';
      const token = state.crustaceanBag.pop();
      state.pending.drawn.push(token);
      state.revision += 1;

      if (token.kind === 'crab') {
        state.pending.crabs += 1;
        if (state.pending.crabs >= state.pending.crabLimit) {
          const lost = state.pending.shrimpValue;
          const allReturned = state.pending.drawn.slice();
          state.crustaceanBag.push(...allReturned);
          state.crustaceanBag = shuffle(state.crustaceanBag, rng);
          pushLog(
            state,
            `Boat ${actorIndex + 1} drew Crab #${state.pending.crabs} and busted (lost ${lost} VP haul)!`,
          );
          state.last = {
            kind: 'trap_bust',
            player: actorIndex,
            crabs: state.pending.crabs,
            lostValue: lost,
            token,
          };
          finishTurn(state);
          return null;
        }
        pushLog(state, `Boat ${actorIndex + 1} pulled a Crab (${state.pending.crabs}/${state.pending.crabLimit} before bust).`);
        state.last = { kind: 'trap_draw', player: actorIndex, token };
        return null;
      }

      state.pending.shrimpValue += token.value;
      state.pending.shrimpCount += 1;
      pushLog(state, `Boat ${actorIndex + 1} pulled a ${token.value}-VP Shrimp (haul: ${state.pending.shrimpValue} VP).`);
      state.last = { kind: 'trap_draw', player: actorIndex, token };
      return null;
    }

    if (kind === 'trapStop') {
      if (state.phase !== 'trap' || !state.pending) return 'You are not hauling a crustacean trap.';
      if (state.pending.drawn.length === 0 && state.crustaceanBag.length > 0) {
        return 'Draw at least one token from the crustacean bag first.';
      }
      const bankedShrimp = state.pending.drawn.filter((t) => t.kind === 'shrimp');
      const returnedCrabs = state.pending.drawn.filter((t) => t.kind === 'crab');
      const gained = bankedShrimp.reduce((sum, t) => sum + t.value, 0);
      player.crustaceanScore += gained;
      player.shrimpCount += bankedShrimp.length;
      for (const s of bankedShrimp) player.shrimpTokens.push(s.value);
      if (returnedCrabs.length > 0) {
        state.crustaceanBag.push(...returnedCrabs);
        state.crustaceanBag = shuffle(state.crustaceanBag, rng);
      }
      state.revision += 1;
      pushLog(
        state,
        gained > 0
          ? `Boat ${actorIndex + 1} banked ${bankedShrimp.length} Shrimp for +${gained} VP.`
          : `Boat ${actorIndex + 1} pulled back empty-handed (+0 VP).`,
      );
      state.last = { kind: 'trap_bank', player: actorIndex, points: gained, count: bankedShrimp.length };
      finishTurn(state);
      return null;
    }

    if (kind === 'pickSacred') {
      if (state.phase !== 'sacred_rock' || !state.pending) return 'You are not choosing a Sacred Rock card.';
      const idx = state.pending.offered.findIndex((c) => c.id === action.cardId);
      if (idx === -1) return 'Select one of the offered Sacred Rock cards.';
      const [chosen] = state.pending.offered.splice(idx, 1);
      player.sacredRocks.push(chosen);
      // Put unchosen cards back on the bottom of the deck (index 0 is bottom, pop draws from end)
      if (state.pending.offered.length > 0) {
        state.sacredRockDeck.unshift(...state.pending.offered);
      }
      state.revision += 1;
      // Never log the private card name!
      pushLog(state, `Boat ${actorIndex + 1} kept a secret Sacred Rock objective.`);
      state.last = { kind: 'pick_sacred', player: actorIndex };
      finishTurn(state);
      return null;
    }

    if (kind === 'pickUpgrade') {
      if (state.phase !== 'dock' || !state.pending) return 'You are not drafting a Dock Upgrade.';
      const dock = state.docks[state.pending.dockIndex];
      const idx = dock.revealed.findIndex((u) => u.id === action.upgradeId);
      if (idx === -1) return 'Select one of the available Dock Upgrades.';
      const [upgrade] = dock.revealed.splice(idx, 1);
      player.upgrades.push(upgrade);
      state.revision += 1;

      pushLog(state, `Boat ${actorIndex + 1} drafted ${upgrade.name} at ${dock.name}.`);
      state.last = { kind: 'pick_upgrade', player: actorIndex, upgrade };

      if (upgrade.type === 'prawn_basket') {
        player.dockImmediateScore += 3;
        player.shrimpCount += 1;
        player.shrimpTokens.push(3);
        finishTurn(state);
        return null;
      }
      if (upgrade.type === 'golden_rudder') {
        player.dockImmediateScore += 2;
        finishTurn(state);
        return null;
      }
      if (upgrade.type === 'harbor_catch') {
        if (emptyRackSlots(player.rack) > 0 && state.fishBag.length > 0) {
          startFishPlacement(state, player, 'harbor_catch', 2, 1, true, rng);
        } else {
          player.dockImmediateScore += 2;
          pushLog(state, `Boat ${actorIndex + 1} gained +2 VP from Harbor Catch (rack full).`);
          finishTurn(state);
        }
        return null;
      }
      if (upgrade.type === 'rearrange') {
        if (countRackFish(player.rack) >= 1) {
          state.phase = 'swap_rack';
          state.pending = { source: 'rearrange' };
        } else {
          player.dockImmediateScore += 2;
          pushLog(state, `Boat ${actorIndex + 1} gained +2 VP from Rearrange Deck (empty rack).`);
          finishTurn(state);
        }
        return null;
      }

      finishTurn(state);
      return null;
    }

    if (kind === 'swapRack') {
      if (state.phase !== 'swap_rack' || !state.pending) return 'You are not rearranging your rack.';
      const preview = previewRackSwap(
        player.rack,
        action.from,
        action.to,
        player.scoredRowColor,
        player.scoredRowSpecies,
        player.scoredColColor,
        player.scoredColSpecies,
      );
      if (!preview.valid) return 'Choose two different spaces (at least one with a fish) to swap.';
      const { row: r1, col: c1 } = action.from;
      const { row: r2, col: c2 } = action.to;
      [player.rack[r1][c1], player.rack[r2][c2]] = [player.rack[r2][c2], player.rack[r1][c1]];
      for (const r of preview.newRowColor) player.scoredRowColor[r] = true;
      for (const r of preview.newRowSpecies) player.scoredRowSpecies[r] = true;
      for (const c of preview.newColColor) player.scoredColColor[c] = true;
      for (const c of preview.newColSpecies) player.scoredColSpecies[c] = true;
      player.fishScore += preview.points;
      state.revision += 1;
      pushLog(
        state,
        `Boat ${actorIndex + 1} rearranged rack (${r1 + 1},${c1 + 1}) ↔ (${r2 + 1},${c2 + 1})${preview.points ? ` (+${preview.points} VP!)` : ''}.`,
      );
      state.last = { kind: 'swap_rack', player: actorIndex, points: preview.points, reasons: preview.reasons };
      finishTurn(state);
      return null;
    }

    if (kind === 'skipSwap') {
      if (state.phase !== 'swap_rack' || !state.pending) return 'You are not rearranging your rack.';
      player.dockImmediateScore += 2;
      state.revision += 1;
      pushLog(state, `Boat ${actorIndex + 1} skipped rearranging for +2 VP.`);
      state.last = { kind: 'skip_swap', player: actorIndex, points: 2 };
      finishTurn(state);
      return null;
    }

    return 'Unknown Namiji action.';
  }

  function sanitizeNamijiState(state, viewerIndex = -1) {
    const revealAll = Boolean(state.over);
    const players = state.players.map((p, idx) => {
      const canSeeSecrets = revealAll || idx === viewerIndex;
      return {
        seat: p.seat,
        color: { ...p.color },
        stop: p.stop,
        slot: p.slot,
        rack: cloneRack(p.rack),
        scoredRowColor: p.scoredRowColor.slice(),
        scoredRowSpecies: p.scoredRowSpecies.slice(),
        scoredColColor: p.scoredColColor.slice(),
        scoredColSpecies: p.scoredColSpecies.slice(),
        fishScore: p.fishScore,
        panoramas: { ...p.panoramas },
        panoramaScore: p.panoramaScore,
        panoramaBonusScore: p.panoramaBonusScore,
        crustaceanScore: p.crustaceanScore,
        shrimpCount: p.shrimpCount,
        shrimpTokens: p.shrimpTokens.slice(),
        dockImmediateScore: p.dockImmediateScore,
        sacredRockCount: p.sacredRocks.length,
        sacredRocks: canSeeSecrets ? p.sacredRocks.map((c) => ({ ...c })) : [],
        upgrades: p.upgrades.map((u) => ({ ...u })),
      };
    });

    let pending = null;
    if (state.pending) {
      if (state.phase === 'sacred_rock') {
        const canSeeOffer = revealAll || viewerIndex === state.turn;
        pending = {
          offeredCount: state.pending.offered.length,
          offered: canSeeOffer ? state.pending.offered.map((c) => ({ ...c })) : null,
        };
      } else if (state.phase === 'place_fish') {
        pending = {
          source: state.pending.source,
          drawn: state.pending.drawn.map((f) => ({ ...f })),
          remainingPlacements: state.pending.remainingPlacements,
          returnUnused: state.pending.returnUnused,
        };
      } else if (state.phase === 'trap') {
        pending = {
          drawn: state.pending.drawn.map((t) => ({ ...t })),
          shrimpValue: state.pending.shrimpValue,
          shrimpCount: state.pending.shrimpCount,
          crabs: state.pending.crabs,
          crabLimit: state.pending.crabLimit,
        };
      } else {
        pending = { ...state.pending };
      }
    }

    const crabsRemaining = state.crustaceanBag.filter((t) => t.kind === 'crab').length;

    return {
      playerCount: state.playerCount,
      doubleStopsEnabled: state.doubleStopsEnabled,
      revision: state.revision,
      turn: state.turn,
      phase: state.phase,
      pending,
      players,
      docks: state.docks.map((d) => ({
        index: d.index,
        stopIndex: d.stopIndex,
        name: d.name,
        arrivals: d.arrivals.slice(),
        revealed: d.revealed.map((u) => ({ ...u })),
        completed: d.completed,
      })),
      panoramaBonuses: { ...state.panoramaBonuses },
      fishBagCount: state.fishBag.length,
      crustaceanBagCount: state.crustaceanBag.length,
      crustaceanCrabsRemaining: crabsRemaining,
      sacredRockDeckCount: state.sacredRockDeck.length,
      upgradeDeckCount: state.upgradeDeck.length,
      over: state.over,
      scores: state.scores ? state.scores.map((s) => ({ ...s, sacredItems: s.sacredItems.map((i) => ({ ...i })) })) : null,
      winners: state.winners.slice(),
      last: state.last ? { ...state.last } : null,
      log: state.log.slice(),
    };
  }

  const api = {
    RACK_ROWS,
    RACK_COLS,
    ROW_VP,
    COL_VP,
    FINISH_INDEX,
    DOCK_INDICES,
    SPECIES,
    FISH_COLORS,
    BOAT_COLORS,
    PANORAMAS,
    STOP_TYPES,
    ROUTE,
    SACRED_ROCKS,
    DOCK_UPGRADES,
    newNamiji,
    legalMoves,
    stopCapacity,
    occupantsAt,
    nextTurnIndex,
    countRackFish,
    emptyRackSlots,
    visibleScore,
    previewRackPlacement,
    previewRackSwap,
    scoreSacredRock,
    scoreEndGameDockBonuses,
    computeFinalScores,
    namijiAction,
    sanitizeNamijiState,
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.NamijiRules = api;
})();
