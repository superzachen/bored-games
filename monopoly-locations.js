// ============================================================================
// Monopoly Board & Money — Single Source of Truth
// Edit currency, starting bankroll, GO salary, bail, or any space's `name`,
// `short`, `icon`, `price`, `rent`, `houseCost`, or tax `amount` below —
// the board, Title Deeds, Chance/Chest cards, bills, and log all update
// automatically.
// ============================================================================
(() => {
  const MONOPOLY_MONEY = {
    symbol: '$',
    startingCash: 1500,
    goSalary: 200,
    jailBail: 50,
    denominations: [
      { value: 500, color: '#f4b942', border: '#a36f14', ink: '#4d3004' }, // warm gold/orange
      { value: 100, color: '#e8d8bc', border: '#8f7b58', ink: '#3d311c' }, // classic beige/cream
      { value: 50,  color: '#8cc4ea', border: '#356c96', ink: '#12334d' }, // sky blue
      { value: 20,  color: '#94d692', border: '#3b7a39', ink: '#163b15' }, // mint green
      { value: 10,  color: '#f5e57e', border: '#9c8a21', ink: '#473e09' }, // butter yellow
      { value: 5,   color: '#f4a9ba', border: '#9c435a', ink: '#4d1826' }, // rose pink
      { value: 1,   color: '#f8f6ef', border: '#968f7d', ink: '#36322a' }, // crisp ivory
    ],
  };

  function formatMonopolyMoney(amount) {
    const n = Math.round(Number(amount) || 0);
    const sign = n < 0 ? '-' : '';
    return `${sign}${MONOPOLY_MONEY.symbol}${Math.abs(n).toLocaleString('en-US')}`;
  }

  const RAIL_RENTS = [25, 50, 100, 200];

  const MONOPOLY_LOCATIONS = [
    // Bottom side (0–10): GO → Jail
    { name: 'Pass Go',              short: 'GO',      icon: '↑' }, // 0
    { name: 'Mediterranean Avenue',           short: 'Mediterranean Avenue',   icon: '',  price: 60,  rent: [2, 10, 30, 90, 160, 250],     houseCost: 50  }, // 1  (brown)
    { name: 'Community Chest', short: 'Community Chest',   icon: '🪎' }, // 2
    { name: 'Baltic Avenue',            short: 'Baltic Avenue',    icon: '',  price: 60,  rent: [4, 20, 60, 180, 320, 450],    houseCost: 50  }, // 3  (brown)
    { name: 'Income Tax',      short: 'Income Tax',     icon: '◆', amount: 200 }, // 4
    { name: 'Reading Railroad',         short: 'Reading Railroad',     icon: '🚂', price: 200, rent: [...RAIL_RENTS] }, // 5  (railroad)
    { name: 'Oriental Avenue',         short: 'Oriental Avenue',     icon: '',  price: 100, rent: [6, 30, 90, 270, 400, 550],    houseCost: 50  }, // 6  (sky)
    { name: 'Chance',          short: 'Chance',  icon: '❓' }, // 7
    { name: 'Vermont Avenue',          short: 'Vermont Avenue',  icon: '',  price: 100, rent: [6, 30, 90, 270, 400, 550],    houseCost: 50  }, // 8  (sky)
    { name: 'Conneticut Avenue',          short: 'Conneticut Avenue',  icon: '',  price: 120, rent: [8, 40, 100, 300, 450, 600],   houseCost: 50  }, // 9  (sky)
    { name: 'Jail',            short: 'Jail',    icon: '▥' }, // 10

    // Left side (11–20): Dublin → Free Parking
    { name: 'Dublin',          short: 'Dublin',  icon: '',  price: 140, rent: [10, 50, 150, 450, 625, 750],  houseCost: 100 }, // 11 (pink)
    { name: 'Solar Grid',      short: 'Solar',   icon: '☀', price: 150 }, // 12 (utility)
    { name: 'Prague',          short: 'Prague',  icon: '',  price: 140, rent: [10, 50, 150, 450, 625, 750],  houseCost: 100 }, // 13 (pink)
    { name: 'Madrid',          short: 'Madrid',  icon: '',  price: 160, rent: [12, 60, 180, 500, 700, 900],  houseCost: 100 }, // 14 (pink)
    { name: 'Heathrow',        short: 'LHR',     icon: '✈', price: 200, rent: [...RAIL_RENTS] }, // 15 (railroad)
    { name: 'Seoul',           short: 'Seoul',   icon: '',  price: 180, rent: [14, 70, 200, 550, 750, 950],  houseCost: 100 }, // 16 (orange)
    { name: 'Community Chest', short: 'Chest',   icon: '◆' }, // 17
    { name: 'Toronto',         short: 'Toronto', icon: '',  price: 180, rent: [14, 70, 200, 550, 750, 950],  houseCost: 100 }, // 18 (orange)
    { name: 'Berlin',          short: 'Berlin',  icon: '',  price: 200, rent: [16, 80, 220, 600, 800, 1000], houseCost: 100 }, // 19 (orange)
    { name: 'Free Parking',    short: 'Park',    icon: 'P' }, // 20

    // Top side (21–30): Rome → Go to Jail
    { name: 'Rome',            short: 'Rome',    icon: '',  price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150 }, // 21 (red)
    { name: 'Chance',          short: 'Chance',  icon: '?' }, // 22
    { name: 'Sydney',          short: 'Sydney',  icon: '',  price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150 }, // 23 (red)
    { name: 'Dubai',           short: 'Dubai',   icon: '',  price: 240, rent: [20, 100, 300, 750, 925, 1100], houseCost: 150 }, // 24 (red)
    { name: 'Haneda',          short: 'Haneda',  icon: '✈', price: 200, rent: [...RAIL_RENTS] }, // 25 (railroad)
    { name: 'Paris',           short: 'Paris',   icon: '',  price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150 }, // 26 (yellow)
    { name: 'Singapore',       short: 'SG',      icon: '',  price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150 }, // 27 (yellow)
    { name: 'Water Works',     short: 'Water',   icon: '≈', price: 150 }, // 28 (utility)
    { name: 'Zurich',          short: 'Zurich',  icon: '',  price: 280, rent: [24, 120, 360, 850, 1025, 1200], houseCost: 150 }, // 29 (yellow)
    { name: 'Go to Jail',      short: '→ Jail',  icon: '↱' }, // 30

    // Right side (31–39): London → Monaco
    { name: 'London',          short: 'London',  icon: '',  price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200 }, // 31 (green)
    { name: 'New York',        short: 'NYC',     icon: '',  price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200 }, // 32 (green)
    { name: 'Community Chest', short: 'Chest',   icon: '◆' }, // 33
    { name: 'Hong Kong',       short: 'HK',      icon: '',  price: 320, rent: [28, 150, 450, 1000, 1200, 1400], houseCost: 200 }, // 34 (green)
    { name: 'Changi',          short: 'Changi',  icon: '✈', price: 200, rent: [...RAIL_RENTS] }, // 35 (railroad)
    { name: 'Chance',          short: 'Chance',  icon: '?' }, // 36
    { name: 'Tokyo',           short: 'Tokyo',   icon: '',  price: 350, rent: [35, 175, 500, 1100, 1300, 1500], houseCost: 200 }, // 37 (blue)
    { name: 'Luxury Tax',      short: 'Tax',     icon: '$', amount: 100 }, // 38
    { name: 'Monaco',          short: 'Monaco',  icon: '',  price: 400, rent: [50, 200, 600, 1400, 1700, 2000], houseCost: 200 }, // 39 (blue)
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

  const api = {
    MONOPOLY_MONEY,
    formatMonopolyMoney,
    MONOPOLY_LOCATIONS,
    MONOPOLY_GROUP_LABELS,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.MonopolyLocations = api;
})();
