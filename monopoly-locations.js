// ============================================================================
// Monopoly Board Locations — Single Source of Truth
// Edit any space's `name`, `short` (compact board label), or `icon` below —
// the board, Title Deeds, Chance cards, hover previews, and log all update
// automatically. Set `icon` to any symbol or emoji (e.g. "🏰", "🚂", "⚡").
// ============================================================================
(() => {
  const MONOPOLY_LOCATIONS = [
    // Bottom side (0–10): GO → Jail
    { name: 'GO',              short: 'GO',      icon: '↑' }, // 0
    { name: 'Cairo',           short: 'Cairo',   icon: ''  }, // 1  (brown)
    { name: 'Community Chest', short: 'Chest',   icon: '◆' }, // 2
    { name: 'Lima',            short: 'Lima',    icon: ''  }, // 3  (brown)
    { name: 'Income Tax',      short: 'Tax',     icon: '$' }, // 4
    { name: 'JFK Hub',         short: 'JFK',     icon: '✈' }, // 5  (railroad)
    { name: 'Bangkok',         short: 'BKK',     icon: ''  }, // 6  (sky)
    { name: 'Chance',          short: 'Chance',  icon: '?' }, // 7
    { name: 'Athens',          short: 'Athens',  icon: ''  }, // 8  (sky)
    { name: 'Lisbon',          short: 'Lisbon',  icon: ''  }, // 9  (sky)
    { name: 'Jail',            short: 'Jail',    icon: '▥' }, // 10

    // Left side (11–20): Dublin → Free Parking
    { name: 'Dublin',          short: 'Dublin',  icon: ''  }, // 11 (pink)
    { name: 'Solar Grid',      short: 'Solar',   icon: '☀' }, // 12 (utility)
    { name: 'Prague',          short: 'Prague',  icon: ''  }, // 13 (pink)
    { name: 'Madrid',          short: 'Madrid',  icon: ''  }, // 14 (pink)
    { name: 'Heathrow',        short: 'LHR',     icon: '✈' }, // 15 (railroad)
    { name: 'Seoul',           short: 'Seoul',   icon: ''  }, // 16 (orange)
    { name: 'Community Chest', short: 'Chest',   icon: '◆' }, // 17
    { name: 'Toronto',         short: 'Toronto', icon: ''  }, // 18 (orange)
    { name: 'Berlin',          short: 'Berlin',  icon: ''  }, // 19 (orange)
    { name: 'Free Parking',    short: 'Park',    icon: 'P' }, // 20

    // Top side (21–30): Rome → Go to Jail
    { name: 'Rome',            short: 'Rome',    icon: ''  }, // 21 (red)
    { name: 'Chance',          short: 'Chance',  icon: '?' }, // 22
    { name: 'Sydney',          short: 'Sydney',  icon: ''  }, // 23 (red)
    { name: 'Dubai',           short: 'Dubai',   icon: ''  }, // 24 (red)
    { name: 'Haneda',          short: 'Haneda',  icon: '✈' }, // 25 (railroad)
    { name: 'Paris',           short: 'Paris',   icon: ''  }, // 26 (yellow)
    { name: 'Singapore',       short: 'SG',      icon: ''  }, // 27 (yellow)
    { name: 'Water Works',     short: 'Water',   icon: '≈' }, // 28 (utility)
    { name: 'Zurich',          short: 'Zurich',  icon: ''  }, // 29 (yellow)
    { name: 'Go to Jail',      short: '→ Jail',  icon: '↱' }, // 30

    // Right side (31–39): London → Monaco
    { name: 'London',          short: 'London',  icon: ''  }, // 31 (green)
    { name: 'New York',        short: 'NYC',     icon: ''  }, // 32 (green)
    { name: 'Community Chest', short: 'Chest',   icon: '◆' }, // 33
    { name: 'Hong Kong',       short: 'HK',      icon: ''  }, // 34 (green)
    { name: 'Changi',          short: 'Changi',  icon: '✈' }, // 35 (railroad)
    { name: 'Chance',          short: 'Chance',  icon: '?' }, // 36
    { name: 'Tokyo',           short: 'Tokyo',   icon: ''  }, // 37 (blue)
    { name: 'Luxury Tax',      short: 'Tax',     icon: '$' }, // 38
    { name: 'Monaco',          short: 'Monaco',  icon: ''  }, // 39 (blue)
  ];

  const MONOPOLY_GROUP_LABELS = {
    brown: 'Brown',
    sky: 'Light Blue',
    pink: 'Pink',
    orange: 'Orange',
    red: 'Red',
    yellow: 'Yellow',
    green: 'Green',
    blue: 'Dark Blue',
  };

  const api = { MONOPOLY_LOCATIONS, MONOPOLY_GROUP_LABELS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.MonopolyLocations = api;
})();
