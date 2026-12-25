// Pure deterministic rules engine and per-seat state sanitizer for Namiji (2-5 players).
// Aligned 1:1 with the official published Namiji (Antoine Bauza / Funforge) base-game rulebook.
(() => {
  const RACK_ROWS = 3;
  const RACK_COLS = 4;
  const ROW_VP = 5;
  const COL_VP = 3;
  const FINISH_INDEX = 40;
  const DOCK_INDICES = [10, 20, 30];
  const OFFERING_TOKENS_START = 4;
  const TRAP_MAX_DRAWS = 5;
  const LINE_MAX_FISH = 4;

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
    offering: { label: 'Floating Offering', short: 'Offering', color: '#d64b78' },
    dock: { label: 'Coastal Dock', short: 'Dock', color: '#7c5534' },
    finish: { label: 'Final Harbor', short: 'Harbor', color: '#70492b' },
  };

  // Official 4-leg sea route: Starting Harbor + 3 intermediate Docks (10, 20, 30) + Final Harbor (40).
  const ROUTE_SPEC = [
    { kind: 'start', name: 'Kamakura Bay', double: false, leg: 0 },
    // Leg 1 (1-9)
    { kind: 'line', name: 'Shichirigahama Line', double: true, leg: 1 },
    { kind: 'dolphin', name: 'Sagami Dolphins', double: true, leg: 1 },
    { kind: 'offering', name: 'Lantern Drift', double: true, leg: 1 },
    { kind: 'whale', name: 'Deep Channel', double: true, leg: 1 },
    { kind: 'trap', name: 'Koshigoe Reef', double: false, leg: 1 },
    { kind: 'sacred', name: 'Benten Torii', double: false, leg: 1 },
    { kind: 'net', name: 'Katase Shoal', double: true, leg: 1 },
    { kind: 'octopus', name: 'Kelp Shallows', double: true, leg: 1 },
    { kind: 'line', name: 'Enoshima Point', double: true, leg: 1 },
    // Dock I (10)
    { kind: 'dock', name: 'Enoshima Pier', double: false, dockIndex: 0, leg: 1 },
    // Leg 2 (11-19)
    { kind: 'whale', name: 'Odawara Trench', double: true, leg: 2 },
    { kind: 'offering', name: 'Lotus Current', double: true, leg: 2 },
    { kind: 'trap', name: 'Atami Pots', double: true, leg: 2 },
    { kind: 'dolphin', name: 'Hatsushima Pods', double: true, leg: 2 },
    { kind: 'net', name: 'Ito Driftnet', double: true, leg: 2 },
    { kind: 'octopus', name: 'Jogasaki Rocks', double: false, leg: 2 },
    { kind: 'sacred', name: 'Izu Shrine', double: true, leg: 2 },
    { kind: 'line', name: 'Manazuru Line', double: true, leg: 2 },
    { kind: 'whale', name: 'Shimoda Swell', double: false, leg: 2 },
    // Dock II (20)
    { kind: 'dock', name: 'Izu Cove', double: false, dockIndex: 1, leg: 2 },
    // Leg 3 (21-29)
    { kind: 'octopus', name: 'Shimoda Caves', double: true, leg: 3 },
    { kind: 'offering', name: 'Tidal Lanterns', double: true, leg: 3 },
    { kind: 'line', name: 'Irozaki Cape', double: false, leg: 3 },
    { kind: 'trap', name: 'Matsuzaki Traps', double: true, leg: 3 },
    { kind: 'dolphin', name: 'Ose Spit Pods', double: true, leg: 3 },
    { kind: 'net', name: 'Toi Bay Nets', double: true, leg: 3 },
    { kind: 'sacred', name: 'Miho Pine Torii', double: true, leg: 3 },
    { kind: 'whale', name: 'Suruga Current', double: true, leg: 3 },
    { kind: 'octopus', name: 'Okitsu Reef', double: true, leg: 3 },
    // Dock III (30)
    { kind: 'dock', name: 'Suruga Wharf', double: false, dockIndex: 2, leg: 3 },
    // Leg 4 (31-39)
    { kind: 'offering', name: 'Moonlit Offering', double: true, leg: 4 },
    { kind: 'line', name: 'Kannonzaki Line', double: true, leg: 4 },
    { kind: 'dolphin', name: 'Uraga Dolphins', double: true, leg: 4 },
    { kind: 'trap', name: 'Futtsu Sandbar', double: true, leg: 4 },
    { kind: 'whale', name: 'Outer Bay Swell', double: true, leg: 4 },
    { kind: 'net', name: 'Yokosuka Net', double: false, leg: 4 },
    { kind: 'octopus', name: 'Sarushima Shallows', double: true, leg: 4 },
    { kind: 'offering', name: 'Harbor Lanterns', double: false, leg: 4 },
    { kind: 'sacred', name: 'Edo Sea Gate', double: false, leg: 4 },
    // Final Harbor (40)
    { kind: 'finish', name: 'Edo Bay Harbor', double: false, leg: 4 },
  ];

  const ROUTE = ROUTE_SPEC.map((stop, index) => ({ index, ...stop }));

  // Official Pink Offering deck (20 cards) — resolved when placing an Offering token into the central whirlpool.
  const OFFERING_CARDS = [
    { id: 'of-1', name: 'Calm Current', effect: 'vp', vp: 2, summary: 'Immediately gain +2 VP.' },
    { id: 'of-2', name: 'Calm Current', effect: 'vp', vp: 2, summary: 'Immediately gain +2 VP.' },
    { id: 'of-3', name: 'Drifting Lantern', effect: 'vp', vp: 3, summary: 'Immediately gain +3 VP.' },
    { id: 'of-4', name: 'Drifting Lantern', effect: 'vp', vp: 3, summary: 'Immediately gain +3 VP.' },
    { id: 'of-5', name: 'Drifting Lantern', effect: 'vp', vp: 3, summary: 'Immediately gain +3 VP.' },
    { id: 'of-6', name: 'Moonlit Wave', effect: 'vp', vp: 4, summary: 'Immediately gain +4 VP.' },
    { id: 'of-7', name: 'Moonlit Wave', effect: 'vp', vp: 4, summary: 'Immediately gain +4 VP.' },
    { id: 'of-8', name: 'Bountiful Tide', effect: 'fish', draw: 2, place: 1, summary: 'Draw 2 fish from the bag and place 1 on your rack.' },
    { id: 'of-9', name: 'Bountiful Tide', effect: 'fish', draw: 2, place: 1, summary: 'Draw 2 fish from the bag and place 1 on your rack.' },
    { id: 'of-10', name: 'Silver Shoal', effect: 'fish', draw: 1, place: 1, vp: 1, summary: 'Gain +1 VP, draw 1 fish, and place it on your rack.' },
    { id: 'of-11', name: 'Silver Shoal', effect: 'fish', draw: 1, place: 1, vp: 1, summary: 'Gain +1 VP, draw 1 fish, and place it on your rack.' },
    { id: 'of-12', name: 'Clear Horizon', effect: 'panorama', summary: 'Advance any 1 incomplete Marine Panorama by 1 card.' },
    { id: 'of-13', name: 'Clear Horizon', effect: 'panorama', summary: 'Advance any 1 incomplete Marine Panorama by 1 card.' },
    { id: 'of-14', name: 'Clear Horizon', effect: 'panorama', summary: 'Advance any 1 incomplete Marine Panorama by 1 card.' },
    { id: 'of-15', name: 'Prawn Blessing', effect: 'shrimp', vp: 2, summary: 'Immediately gain 1 banked Shrimp (+2 VP).' },
    { id: 'of-16', name: 'Prawn Blessing', effect: 'shrimp', vp: 3, summary: 'Immediately gain 1 banked Shrimp (+3 VP).' },
    { id: 'of-17', name: 'Whispering Shrine', effect: 'sacred', summary: 'Draw 2 Sacred Rock cards and keep 1 privately.' },
    { id: 'of-18', name: 'Whispering Shrine', effect: 'sacred', summary: 'Draw 2 Sacred Rock cards and keep 1 privately.' },
    { id: 'of-19', name: 'Steady Hands', effect: 'swap', summary: 'Swap any 2 spaces on your 3×4 fish rack (or skip for +2 VP).' },
    { id: 'of-20', name: 'Steady Hands', effect: 'swap', summary: 'Swap any 2 spaces on your 3×4 fish rack (or skip for +2 VP).' },
  ];

  // Official Red Sacred Rock deck (16 secret end-game goal cards).
  const SACRED_ROCKS = [
    { id: 'sr-red', name: 'Crimson Waters', kind: 'color_min', target: 'red', min: 3, vp: 5, text: '+5 VP if you have 3+ Vermilion fish on your rack.' },
    { id: 'sr-blue', name: 'Indigo Waters', kind: 'color_min', target: 'blue', min: 3, vp: 5, text: '+5 VP if you have 3+ Indigo fish on your rack.' },
    { id: 'sr-green', name: 'Jade Waters', kind: 'color_min', target: 'green', min: 3, vp: 5, text: '+5 VP if you have 3+ Jade fish on your rack.' },
    { id: 'sr-yellow', name: 'Amber Waters', kind: 'color_min', target: 'yellow', min: 3, vp: 5, text: '+5 VP if you have 3+ Ochre fish on your rack.' },
    { id: 'sr-bream', name: 'Bream Blessing', kind: 'species_min', target: 'bream', min: 3, vp: 5, text: '+5 VP if you have 3+ Sea Bream on your rack.' },
    { id: 'sr-mackerel', name: 'Mackerel Blessing', kind: 'species_min', target: 'mackerel', min: 3, vp: 5, text: '+5 VP if you have 3+ Mackerel on your rack.' },
    { id: 'sr-puffer', name: 'Fugu Blessing', kind: 'species_min', target: 'puffer', min: 3, vp: 5, text: '+5 VP if you have 3+ Pufferfish on your rack.' },
    { id: 'sr-flatfish', name: 'Angelfish Blessing', kind: 'species_min', target: 'flatfish', min: 3, vp: 5, text: '+5 VP if you have 3+ Angelfish on your rack.' },
    { id: 'sr-hull', name: 'Full Hull', kind: 'fish_count', min: 9, vp: 6, text: '+6 VP if you have 9+ fish on your 3×4 rack.' },
    { id: 'sr-angler', name: 'Master Angler', kind: 'rack_lines', min: 3, vp: 6, text: '+6 VP if you completed 3+ matching rows or columns.' },
    { id: 'sr-dolphin', name: 'Dolphin Shrine', kind: 'panorama', target: 'dolphin', vp: 4, text: '+4 VP if you completed the Dolphin panorama.' },
    { id: 'sr-octopus', name: 'Octopus Shrine', kind: 'panorama', target: 'octopus', vp: 5, text: '+5 VP if you completed the Octopus panorama.' },
    { id: 'sr-whale', name: 'Whale Shrine', kind: 'panorama', target: 'whale', vp: 6, text: '+6 VP if you completed the Whale panorama.' },
    { id: 'sr-horizon', name: 'Horizon Seeker', kind: 'panorama_completed', min: 2, vp: 6, text: '+6 VP if you completed 2+ Marine Panoramas.' },
    { id: 'sr-prawn', name: 'Prawn Harvest', kind: 'shrimp_min', min: 4, vp: 5, text: '+5 VP if you banked 4+ Shrimp tokens.' },
    { id: 'sr-offering', name: 'Whirlpool Devotion', kind: 'offerings_min', min: 3, vp: 5, text: '+5 VP if you placed 3+ Offering tokens in the Whirlpool.' },
  ];

  // Official Blue Dock Upgrade deck (18 cards across 3 intermediate Docks).
  const DOCK_UPGRADES = [
    { type: 'fish_swap', name: 'Fish Swap', timing: 'Immediate', copies: 3, summary: 'Immediately swap any 2 spaces on your 3×4 fish rack (or skip for +2 VP).' },
    { type: 'harbor_haul', name: 'Harbor Haul', timing: 'Immediate', copies: 3, summary: 'Immediately draw 2 fish from the bag and place 1 on your rack (or +2 VP if full).' },
    { type: 'extra_line', name: 'Extra Line', timing: 'Ongoing', copies: 2, summary: 'Line Fishing ignores 1 non-matching fish per stop and raises max chain by +1.' },
    { type: 'deep_net', name: 'Deep Net', timing: 'Ongoing', copies: 2, summary: 'Net Fishing draws 3 fish from the bag; choose 2 to place on your rack.' },
    { type: 'reinforced_trap', name: 'Reinforced Trap', timing: 'Ongoing', copies: 2, summary: 'Crustacean Traps allow up to 6 draws and bust on the 3rd Crab instead of 2nd.' },
    { type: 'extra_panorama', name: 'Extra Panorama', timing: 'Immediate', copies: 2, summary: 'Immediately take the next card of any 1 incomplete Marine Panorama (or +3 VP).' },
    { type: 'whirlpool_blessing', name: 'Whirlpool Blessing', timing: 'Immediate', copies: 2, summary: 'Immediately place 1 Offering token in the Whirlpool & draw a Pink Offering card (or +3 VP).' },
    { type: 'shrine_insight', name: 'Shrine Insight', timing: 'Immediate', copies: 2, summary: 'Immediately draw 2 Sacred Rock cards and keep 1 privately (or +2 VP if empty).' },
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

  function createOfferingDeck(rng = Math.random) {
    return shuffle(OFFERING_CARDS.map((card) => ({ ...card })), rng);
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

  function incompletePanoramas(player) {
    return ['dolphin', 'octopus', 'whale'].filter((k) => (player.panoramas[k] || 0) < PANORAMAS[k].length);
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
    if (card.kind === 'color_min') {
      return fish.filter((f) => f.color === card.target).length >= card.min ? card.vp : 0;
    }
    if (card.kind === 'species_min') {
      return fish.filter((f) => f.species === card.target).length >= card.min ? card.vp : 0;
    }
    if (card.kind === 'fish_count') {
      return fish.length >= card.min ? card.vp : 0;
    }
    if (card.kind === 'rack_lines') {
      let lines = 0;
      for (let r = 0; r < RACK_ROWS; r++) {
        if (player.scoredRowColor[r] || player.scoredRowSpecies[r]) lines += 1;
      }
      for (let c = 0; c < RACK_COLS; c++) {
        if (player.scoredColColor[c] || player.scoredColSpecies[c]) lines += 1;
      }
      return lines >= card.min ? card.vp : 0;
    }
    if (card.kind === 'panorama') {
      const spec = PANORAMAS[card.target];
      return spec && (player.panoramas[card.target] || 0) >= spec.length ? card.vp : 0;
    }
    if (card.kind === 'panorama_completed') {
      const done = ['dolphin', 'octopus', 'whale'].filter((k) => (player.panoramas[k] || 0) >= PANORAMAS[k].length).length;
      return done >= card.min ? card.vp : 0;
    }
    if (card.kind === 'shrimp_min') {
      return (player.shrimpCount || 0) >= card.min ? card.vp : 0;
    }
    if (card.kind === 'offerings_min') {
      return (player.offeringsSpent || 0) >= card.min ? card.vp : 0;
    }
    return 0;
  }

  function scoreEndGameDockBonuses() {
    // Official Namiji Blue Dock Upgrades are immediate or ongoing powers (no hidden end-game VP formula).
    return 0;
  }

  function visibleScore(player) {
    return (
      player.fishScore +
      player.panoramaScore +
      player.panoramaBonusScore +
      player.crustaceanScore +
      player.offeringScore +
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
        player.offeringScore +
        sacredRocks +
        dockBonuses;
      return {
        seat: player.seat,
        fishRack: player.fishScore,
        panoramas: player.panoramaScore,
        panoramaBonuses: player.panoramaBonusScore,
        crustaceans: player.crustaceanScore,
        offerings: player.offeringScore,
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
      // Cannot visit a Floating Offering stop if you have no Offering tokens left
      if (stop.kind === 'offering' && player.offeringsRemaining <= 0) {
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

  function startFishPlacement(state, player, source, drawCount, placementsWanted, returnUnused, rng, extraPending = null) {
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
      ...(extraPending || {}),
    };
  }

  function awardPanoramaCard(state, player, kind, stopTarget = null) {
    const spec = PANORAMAS[kind];
    const nextCard = player.panoramas[kind] + 1;
    player.panoramas[kind] = nextCard;
    const cardVp = spec.cardValues[nextCard - 1];
    player.panoramaScore += cardVp;
    let bonusAwarded = 0;
    if (nextCard === spec.length && state.panoramaBonuses[kind] === null) {
      state.panoramaBonuses[kind] = player.seat;
      player.panoramaBonusScore += spec.bonus;
      bonusAwarded = spec.bonus;
    }
    const totalGain = cardVp + bonusAwarded;
    pushLog(
      state,
      `Boat ${player.seat + 1} admired ${spec.name} #${nextCard}/${spec.length} (+${totalGain} VP${bonusAwarded ? ', first-to-complete bonus!' : ''}).`,
    );
    state.last = {
      kind: 'panorama',
      player: player.seat,
      stop: stopTarget,
      panorama: kind,
      card: nextCard,
      points: totalGain,
      bonusAwarded: bonusAwarded > 0,
    };
  }

  function startSacredRockOffer(state, player, fallbackVp = 2, stopTarget = null) {
    const offered = [];
    for (let i = 0; i < 2; i++) {
      if (state.sacredRockDeck.length === 0) break;
      offered.push(state.sacredRockDeck.pop());
    }
    if (offered.length === 0) {
      player.dockImmediateScore += fallbackVp;
      pushLog(state, `Boat ${player.seat + 1} gained +${fallbackVp} VP (no Sacred Rock cards left).`);
      state.last = { kind: 'sacred_empty', player: player.seat, stop: stopTarget };
      finishTurn(state);
      return;
    }
    state.phase = 'sacred_rock';
    state.pending = { offered };
  }

  function resolveFloatingOffering(state, player, rng, stopTarget = null) {
    if (player.offeringsRemaining <= 0) {
      player.offeringScore += 3;
      pushLog(state, `Boat ${player.seat + 1} had no Offering tokens left and gained +3 VP.`);
      state.last = { kind: 'offering', player: player.seat, stop: stopTarget, points: 3 };
      finishTurn(state);
      return;
    }
    player.offeringsRemaining -= 1;
    player.offeringsSpent += 1;

    if (state.offeringDeck.length === 0 && state.offeringDiscard.length > 0) {
      state.offeringDeck = shuffle(state.offeringDiscard, rng);
      state.offeringDiscard = [];
    }
    const card = state.offeringDeck.pop() || { id: 'of-fallback', name: 'Calm Current', effect: 'vp', vp: 2, summary: 'Gain +2 VP.' };
    state.offeringDiscard.push(card);
    state.whirlpoolOfferings.push({
      seat: player.seat,
      color: player.color.hex,
      dark: player.color.dark,
      cardName: card.name,
    });

    pushLog(state, `Boat ${player.seat + 1} floated an Offering into the Whirlpool: ${card.name} (${card.summary})`);
    state.last = { kind: 'offering', player: player.seat, stop: stopTarget, card };

    if (card.effect === 'vp') {
      player.offeringScore += card.vp;
      finishTurn(state);
      return;
    }
    if (card.effect === 'shrimp') {
      player.crustaceanScore += card.vp;
      player.shrimpCount += 1;
      player.shrimpTokens.push(card.vp);
      finishTurn(state);
      return;
    }
    if (card.effect === 'fish') {
      if (card.vp) player.offeringScore += card.vp;
      if (emptyRackSlots(player.rack) > 0 && state.fishBag.length > 0) {
        startFishPlacement(state, player, 'offering', card.draw, card.place, card.draw > card.place, rng);
      } else {
        player.offeringScore += 2;
        pushLog(state, `Boat ${player.seat + 1} gained +2 VP instead (fish rack full).`);
        finishTurn(state);
      }
      return;
    }
    if (card.effect === 'panorama') {
      const open = incompletePanoramas(player);
      if (open.length === 0) {
        player.offeringScore += 3;
        pushLog(state, `Boat ${player.seat + 1} gained +3 VP (all Panoramas complete).`);
        finishTurn(state);
      } else if (open.length === 1) {
        awardPanoramaCard(state, player, open[0], stopTarget);
        finishTurn(state);
      } else {
        state.phase = 'pick_panorama';
        state.pending = { source: 'offering', options: open };
      }
      return;
    }
    if (card.effect === 'sacred') {
      startSacredRockOffer(state, player, 3, stopTarget);
      return;
    }
    if (card.effect === 'swap') {
      if (countRackFish(player.rack) >= 1) {
        state.phase = 'swap_rack';
        state.pending = { source: 'offering' };
      } else {
        player.offeringScore += 2;
        pushLog(state, `Boat ${player.seat + 1} gained +2 VP (rack empty).`);
        finishTurn(state);
      }
      return;
    }
    finishTurn(state);
  }

  function bankTrapHaul(state, player, actorIndex, rng) {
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
    pushLog(
      state,
      gained > 0
        ? `Boat ${actorIndex + 1} banked ${bankedShrimp.length} Shrimp for +${gained} VP.`
        : `Boat ${actorIndex + 1} pulled back empty-handed (+0 VP).`,
    );
    state.last = { kind: 'trap_bank', player: actorIndex, points: gained, count: bankedShrimp.length };
    finishTurn(state);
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
      offeringsRemaining: OFFERING_TOKENS_START,
      offeringsSpent: 0,
      offeringScore: 0,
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
      whirlpoolOfferings: [],
      fishBag: createFishBag(rng),
      crustaceanBag: createCrustaceanBag(rng),
      sacredRockDeck: shuffle(SACRED_ROCKS.map((card) => ({ ...card })), rng),
      offeringDeck: createOfferingDeck(rng),
      offeringDiscard: [],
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
        awardPanoramaCard(state, player, stop.kind, target);
        finishTurn(state);
        return null;
      }

      if (stop.kind === 'offering') {
        resolveFloatingOffering(state, player, rng, target);
        return null;
      }

      if (stop.kind === 'line') {
        const extraLines = upgradeCount(player, 'extra_line');
        pushLog(state, `Boat ${actorIndex + 1} cast a fishing line at ${stop.name}.`);
        state.last = { kind: 'sail_line', player: actorIndex, stop: target };
        startFishPlacement(state, player, 'line', 1, 1, false, rng, {
          lineAnchor: null,
          lineCaught: 0,
          lineMax: LINE_MAX_FISH + extraLines,
          lineMulligans: extraLines,
        });
        return null;
      }

      if (stop.kind === 'net') {
        const deep = hasUpgrade(player, 'deep_net');
        const drawCount = deep ? 3 : 2;
        pushLog(state, `Boat ${actorIndex + 1} cast a net at ${stop.name}.`);
        state.last = { kind: 'sail_net', player: actorIndex, stop: target };
        startFishPlacement(state, player, 'net', drawCount, 2, deep, rng);
        return null;
      }

      if (stop.kind === 'trap') {
        const reinforced = hasUpgrade(player, 'reinforced_trap');
        const crabLimit = reinforced ? 3 : 2;
        const maxDraws = reinforced ? TRAP_MAX_DRAWS + 1 : TRAP_MAX_DRAWS;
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
          maxDraws,
        };
        return null;
      }

      if (stop.kind === 'sacred') {
        pushLog(state, `Boat ${actorIndex + 1} meditated at ${stop.name}.`);
        state.last = { kind: 'sail_sacred', player: actorIndex, stop: target };
        startSacredRockOffer(state, player, 2, target);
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

      // Official Line Fishing chain: after placing a fish, may cast again to match color or species of the 1st fish!
      if (state.pending.source === 'line') {
        const anchor = state.pending.lineAnchor || { species: fish.species, color: fish.color };
        const caught = (state.pending.lineCaught || 0) + 1;
        const max = state.pending.lineMax || LINE_MAX_FISH;
        const mulligans = state.pending.lineMulligans || 0;
        if (caught < max && emptyRackSlots(player.rack) > 0 && state.fishBag.length > 0) {
          state.phase = 'line_continue';
          state.pending = {
            source: 'line',
            lineAnchor: anchor,
            lineCaught: caught,
            lineMax: max,
            lineMulligans: mulligans,
            lastMiss: null,
          };
          return null;
        }
        finishTurn(state);
        return null;
      }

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

    if (kind === 'lineDraw') {
      if (state.phase !== 'line_continue' || !state.pending) return 'You are not Line Fishing right now.';
      if (state.fishBag.length === 0 || emptyRackSlots(player.rack) <= 0) {
        finishTurn(state);
        return null;
      }
      const [drawn] = drawFromFishBag(state, 1);
      const anchor = state.pending.lineAnchor;
      const matches = drawn.color === anchor.color || drawn.species === anchor.species;
      state.revision += 1;
      const spName = SPECIES.find((s) => s.id === drawn.species)?.short || drawn.species;
      const colName = FISH_COLORS.find((c) => c.id === drawn.color)?.name || drawn.color;

      if (matches) {
        pushLog(state, `Boat ${actorIndex + 1} hooked a matching ${colName} ${spName}!`);
        state.last = { kind: 'line_match', player: actorIndex, fish: drawn };
        state.phase = 'place_fish';
        state.pending = {
          source: 'line',
          drawn: [drawn],
          remainingPlacements: 1,
          returnUnused: false,
          lineAnchor: anchor,
          lineCaught: state.pending.lineCaught,
          lineMax: state.pending.lineMax,
          lineMulligans: state.pending.lineMulligans,
        };
        return null;
      }

      returnToFishBag(state, [drawn], rng);
      if (state.pending.lineMulligans > 0) {
        state.pending.lineMulligans -= 1;
        state.pending.lastMiss = { species: drawn.species, color: drawn.color };
        pushLog(state, `Boat ${actorIndex + 1} released non-matching ${colName} ${spName} (Extra Line keeps fishing!).`);
        state.last = { kind: 'line_miss_saved', player: actorIndex, fish: drawn };
        return null;
      }

      pushLog(state, `Boat ${actorIndex + 1} drew non-matching ${colName} ${spName} and reeled in the line.`);
      state.last = { kind: 'line_miss', player: actorIndex, fish: drawn };
      finishTurn(state);
      return null;
    }

    if (kind === 'lineStop') {
      if (state.phase !== 'line_continue' || !state.pending) return 'You are not Line Fishing right now.';
      state.revision += 1;
      pushLog(state, `Boat ${actorIndex + 1} reeled in the line after catching ${state.pending.lineCaught} fish.`);
      state.last = { kind: 'line_stop', player: actorIndex, caught: state.pending.lineCaught };
      finishTurn(state);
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
      if (state.pending.drawn.length >= state.pending.maxDraws) {
        return `Maximum ${state.pending.maxDraws} tokens drawn — stop and bank your haul.`;
      }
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
        if (state.pending.drawn.length >= state.pending.maxDraws) {
          bankTrapHaul(state, player, actorIndex, rng);
          return null;
        }
        state.last = { kind: 'trap_draw', player: actorIndex, token };
        return null;
      }

      state.pending.shrimpValue += token.value;
      state.pending.shrimpCount += 1;
      pushLog(state, `Boat ${actorIndex + 1} pulled a ${token.value}-VP Shrimp (haul: ${state.pending.shrimpValue} VP).`);
      if (state.pending.drawn.length >= state.pending.maxDraws) {
        bankTrapHaul(state, player, actorIndex, rng);
        return null;
      }
      state.last = { kind: 'trap_draw', player: actorIndex, token };
      return null;
    }

    if (kind === 'trapStop') {
      if (state.phase !== 'trap' || !state.pending) return 'You are not hauling a crustacean trap.';
      if (state.pending.drawn.length === 0 && state.crustaceanBag.length > 0) {
        return 'Draw at least one token from the crustacean bag first.';
      }
      state.revision += 1;
      bankTrapHaul(state, player, actorIndex, rng);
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

    if (kind === 'pickPanorama') {
      if (state.phase !== 'pick_panorama' || !state.pending) return 'You are not choosing a Panorama card.';
      const pano = action.panorama;
      if (!state.pending.options.includes(pano)) return 'Choose one of your incomplete Panoramas.';
      state.revision += 1;
      awardPanoramaCard(state, player, pano, null);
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

      if (upgrade.type === 'harbor_haul') {
        if (emptyRackSlots(player.rack) > 0 && state.fishBag.length > 0) {
          startFishPlacement(state, player, 'harbor_haul', 2, 1, true, rng);
        } else {
          player.dockImmediateScore += 2;
          pushLog(state, `Boat ${actorIndex + 1} gained +2 VP from Harbor Haul (rack full).`);
          finishTurn(state);
        }
        return null;
      }
      if (upgrade.type === 'fish_swap') {
        if (countRackFish(player.rack) >= 1) {
          state.phase = 'swap_rack';
          state.pending = { source: 'fish_swap' };
        } else {
          player.dockImmediateScore += 2;
          pushLog(state, `Boat ${actorIndex + 1} gained +2 VP from Fish Swap (empty rack).`);
          finishTurn(state);
        }
        return null;
      }
      if (upgrade.type === 'extra_panorama') {
        const open = incompletePanoramas(player);
        if (open.length === 0) {
          player.dockImmediateScore += 3;
          pushLog(state, `Boat ${actorIndex + 1} gained +3 VP from Extra Panorama (all complete).`);
          finishTurn(state);
        } else if (open.length === 1) {
          awardPanoramaCard(state, player, open[0], null);
          finishTurn(state);
        } else {
          state.phase = 'pick_panorama';
          state.pending = { source: 'dock', options: open };
        }
        return null;
      }
      if (upgrade.type === 'whirlpool_blessing') {
        resolveFloatingOffering(state, player, rng, null);
        return null;
      }
      if (upgrade.type === 'shrine_insight') {
        startSacredRockOffer(state, player, 2, null);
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
        `Boat ${actorIndex + 1} swapped rack (${r1 + 1},${c1 + 1}) ↔ (${r2 + 1},${c2 + 1})${preview.points ? ` (+${preview.points} VP!)` : ''}.`,
      );
      state.last = { kind: 'swap_rack', player: actorIndex, points: preview.points, reasons: preview.reasons };
      finishTurn(state);
      return null;
    }

    if (kind === 'skipSwap') {
      if (state.phase !== 'swap_rack' || !state.pending) return 'You are not rearranging your rack.';
      if (state.pending.source === 'offering') player.offeringScore += 2;
      else player.dockImmediateScore += 2;
      state.revision += 1;
      pushLog(state, `Boat ${actorIndex + 1} skipped swapping for +2 VP.`);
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
        offeringsRemaining: p.offeringsRemaining,
        offeringsSpent: p.offeringsSpent,
        offeringScore: p.offeringScore,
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
          lineAnchor: state.pending.lineAnchor ? { ...state.pending.lineAnchor } : null,
          lineCaught: state.pending.lineCaught ?? 0,
          lineMax: state.pending.lineMax ?? LINE_MAX_FISH,
          lineMulligans: state.pending.lineMulligans ?? 0,
        };
      } else if (state.phase === 'line_continue') {
        pending = {
          source: 'line',
          lineAnchor: { ...state.pending.lineAnchor },
          lineCaught: state.pending.lineCaught,
          lineMax: state.pending.lineMax,
          lineMulligans: state.pending.lineMulligans,
          lastMiss: state.pending.lastMiss ? { ...state.pending.lastMiss } : null,
        };
      } else if (state.phase === 'trap') {
        pending = {
          drawn: state.pending.drawn.map((t) => ({ ...t })),
          shrimpValue: state.pending.shrimpValue,
          shrimpCount: state.pending.shrimpCount,
          crabs: state.pending.crabs,
          crabLimit: state.pending.crabLimit,
          maxDraws: state.pending.maxDraws,
        };
      } else if (state.phase === 'pick_panorama') {
        pending = {
          source: state.pending.source,
          options: state.pending.options.slice(),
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
      whirlpoolOfferings: state.whirlpoolOfferings.map((o) => ({ ...o })),
      fishBagCount: state.fishBag.length,
      crustaceanBagCount: state.crustaceanBag.length,
      crustaceanCrabsRemaining: crabsRemaining,
      sacredRockDeckCount: state.sacredRockDeck.length,
      offeringDeckCount: state.offeringDeck.length,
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
    OFFERING_TOKENS_START,
    TRAP_MAX_DRAWS,
    LINE_MAX_FISH,
    SPECIES,
    FISH_COLORS,
    BOAT_COLORS,
    PANORAMAS,
    STOP_TYPES,
    ROUTE,
    OFFERING_CARDS,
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
