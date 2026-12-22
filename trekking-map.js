// First-edition (2020) destination graph. Region membership follows the printed board,
// including Petra (Africa) and several Southeast Asian stops (Oceania).
(() => {
  const width = 1440, height = 836;
  // Printed colors are also used on the card region badges.
  const regions = [
    { name: 'North America', land: '#cb5734' },
    { name: 'South America', land: '#238053' },
    { name: 'Europe', land: '#754398' },
    { name: 'Africa', land: '#b73a49' },
    { name: 'Asia', land: '#bf891e' },
    { name: 'Oceania', land: '#326eaa' },
  ];
  // WGS84 longitude/latitude and Robinson-projected anchors in atlas pixels.
  // The six region airports use representative real airfields (DFW, VVI, BER,
  // ADD, KTM, PER). Short offsets separate crowded play pieces from their anchors.
  const geography = {
    ban: [-115.57, 51.18, 345.1, 196.6],
    yel: [-110.59, 44.6, 345.4, 223.9],
    can: [-112.14, 36.06, 323.2, 260.1],
    teo: [-98.84, 19.69, 353.8, 330],
    chi: [-88.57, 20.68, 392.4, 325.7],
    hav: [-82.35, 23.14, 416.8, 315.2],
    mal: [-77.03, 38.89, 450.9, 248.1],
    nia: [-79.07, 43.08, 449.8, 230.3],
    na: [-96.85, 32.9, 373, 273.6],
    gal: [-90.35, -0.61, 379.4, 416.6],
    ang: [-62.54, 5.97, 484.7, 388.5],
    len: [-43.12, -2.51, 557.5, 424.7],
    chr: [-43.21, -22.95, 560.9, 511.9],
    igu: [-54.44, -25.69, 520.6, 523.6],
    tor: [-73.1, -50.94, 482.4, 630.4],
    sal: [-67.49, -20.13, 470.2, 499.9],
    mac: [-72.55, -13.16, 448.6, 470.2],
    sa: [-63.14, -17.64, 485.3, 489.3],
    moh: [-9.43, 52.97, 689.8, 189.3],
    pre: [6.19, 58.99, 738.8, 165.1],
    fis: [19.03, 47.5, 783.3, 211.8],
    eif: [2.295, 48.858, 727.6, 206.2],
    sag: [2.174, 41.404, 727.5, 237.4],
    col: [12.49, 41.89, 763, 235.4],
    alh: [-3.59, 37.18, 707.4, 255.3],
    acr: [23.73, 37.97, 803.3, 252],
    eu: [13.5, 52.37, 763.4, 191.7],
    jem: [-7.99, 31.63, 691.2, 279],
    tim: [-3, 16.77, 708.8, 342.4],
    giz: [31.13, 29.98, 832.7, 286.1],
    pet: [35.44, 30.33, 848.1, 284.6],
    ser: [34.83, -2.33, 851.3, 423.9],
    vic: [25.86, -17.93, 816.1, 490.5],
    kru: [31.55, -24, 836, 516.4],
    tab: [18.41, -33.96, 785.7, 558.9],
    af: [38.8, 8.98, 865.7, 375.7],
    kre: [37.62, 55.75, 837.7, 178],
    cap: [34.83, 38.64, 841.8, 249.1],
    wal: [116.57, 40.43, 1124.1, 241.5],
    ter: [109.28, 34.38, 1109.3, 267.3],
    fuj: [138.73, 35.36, 1212.3, 263.1],
    zha: [110.48, 29.35, 1120.6, 288.7],
    taj: [78.04, 27.18, 1004.7, 298],
    mys: [76.66, 12.3, 1007, 361.5],
    as: [85.36, 27.7, 1031, 295.8],
    bag: [94.86, 21.17, 1070.5, 323.7],
    hal: [107.08, 20.91, 1115.9, 324.8],
    wat: [103.87, 13.41, 1108.4, 356.8],
    bor: [110.2, -7.61, 1134.3, 446.5],
    ulu: [131.04, -25.34, 1200.3, 522.1],
    ree: [147.7, -19.28, 1267.6, 496.3],
    syd: [151.22, -33.86, 1259.9, 558.5],
    mil: [167.92, -44.67, 1288.5, 604.4],
    oc: [115.97, -31.94, 1137, 550.3],
  };
  const offsets = {
    nia: [-12, -11], mal: [13, 4], hav: [8, -6],
    sa: [14, -12], sal: [-8, 13],
    moh: [-12, -9], pre: [-5, -6], eu: [10, -9], sag: [-1, 5], alh: [-11, 1],
    col: [6, 17], fis: [10, 1], acr: [12, 13],
    giz: [-10, 13], pet: [12, 8], ter: [-11, 1], zha: [-9, 7],
  };
  // Printed lettering: fixed dx/dy from the play marker to the text block's center.
  // The optional strings are hard line breaks, not width-dependent wrapping.
  const print = {
    ban: [-19, -22],
    yel: [-61, -27],
    can: [-47, 23, 'Grand', 'Canyon'],
    teo: [-72, 14],
    chi: [-1, 34],
    hav: [65, 5],
    mal: [68, 0],
    nia: [22, -40],
    na: [37, -29],

    gal: [-61, 19, 'Galápagos', 'Islands'],
    ang: [-5, 30],
    len: [81, -2, 'Lençóis', 'Maranhenses'],
    chr: [56, 12, 'Christ the', 'Redeemer'],
    igu: [-1, 28],
    tor: [-66, 4, 'Torres', 'del Paine'],
    sal: [-56, -13, 'Salar de', 'Uyuni'],
    mac: [-68, -4],
    sa: [9, -32],

    moh: [-86, 11, 'Cliffs of', 'Moher'],
    pre: [4, -34],
    fis: [42, -88, "Fisherman's", 'Bastion'],
    eif: [-60, 2],
    sag: [-74, -4, 'Sagrada', 'Família'],
    col: [-14, 59],
    alh: [-55, 10],
    acr: [105, -16, 'Acropolis', 'of Athens'],
    eu: [1, -31],

    jem: [-67, 15],
    tim: [-55, 1],
    giz: [-28, 38, 'Pyramids', 'of Giza'],
    pet: [50, 17],
    ser: [71, 4],
    vic: [-65, -11, 'Victoria', 'Falls'],
    kru: [50, -1],
    tab: [-52, 19, 'Table', 'Mountain'],
    af: [66, 18],

    kre: [56, -16, 'Kremlin &', 'Red Square'],
    cap: [82, -61],
    wal: [48, -47, 'Great Wall', 'of China'],
    ter: [-22, -78, 'Terracotta', 'Army'],
    fuj: [44, -27],
    zha: [69, -1],
    taj: [-55, -9],
    mys: [-57, 3, 'Mysore', 'Palace'],
    as: [3, -26],

    bag: [-2, 44, 'Bagan', 'Temples'],
    hal: [64, 18],
    wat: [-56, 36],
    bor: [-61, 9],
    ulu: [12, -21],
    ree: [51, -13, 'Great Barrier', 'Reef'],
    syd: [76, -8, 'Sydney', 'Opera House'],
    mil: [-55, 15, 'Milford', 'Sound'],
    oc: [-33, 24],
  };
  // id, title, short label, minimum players for a cube, Tour pips, VP.
  // Trek pips: b water, g nature, p culture, r photo, y adventure.
  const list = [
    ['ban', 'Banff', 'Banff', 2, 'bb', 12],
    ['yel', 'Yellowstone', 'Yellowstone', 4, 'ggg', 20],
    ['can', 'Grand Canyon', 'Grand Canyon', 2, 'yyb', 18],
    ['teo', 'Teotihuacan', 'Teotihuacan', 2, 'pr', 10],
    ['chi', 'Chichén Itzá', 'Chichén Itzá', 3, 'ppy', 18],
    ['hav', 'Old Havana', 'Old Havana', 2, 'yp', 10],
    ['mal', 'National Mall', 'National Mall', 2, 'rr', 12],
    ['nia', 'Niagara Falls', 'Niagara', 2, 'bry', 16],
    ['na', 'North America Airport', 'N. America ✈'],

    ['gal', 'Galápagos Islands', 'Galápagos', 2, 'byr', 16],
    ['ang', 'Angel Falls', 'Angel Falls', 2, 'bb', 12],
    ['len', 'Lençóis Maranhenses', 'Lençóis', 3, 'byg', 16],
    ['chr', 'Christ the Redeemer', 'Christ the Redeemer', 2, 'py', 10],
    ['igu', 'Iguazú Falls', 'Iguazú', 2, 'bg', 10],
    ['tor', 'Torres del Paine', 'Torres del Paine', 4, 'yyy', 20],
    ['sal', 'Salar de Uyuni', 'Salar de Uyuni', 2, 'yy', 12],
    ['mac', 'Machu Picchu', 'Machu Picchu', 2, 'ggy', 18],
    ['sa', 'South America Airport', 'S. America ✈'],

    ['moh', 'Cliffs of Moher', 'Cliffs of Moher', 2, 'bbb', 20],
    ['pre', 'Preikestolen', 'Preikestolen', 2, 'gb', 10],
    ['fis', "Fisherman's Bastion", 'Fisherman’s Bastion', 2, 'pr', 10],
    ['eif', 'Eiffel Tower', 'Eiffel Tower', 3, 'rrp', 18],
    ['sag', 'Sagrada Familia', 'Sagrada Familia', 2, 'rr', 12],
    ['col', 'Colosseum', 'Colosseum', 4, 'ppp', 20],
    ['alh', 'Alhambra', 'Alhambra', 2, 'gp', 10],
    ['acr', 'Acropolis of Athens', 'Acropolis', 2, 'ypg', 16],
    ['eu', 'Europe Airport', 'Europe ✈'],

    ['jem', 'Jemaa el-Fna', 'Jemaa el-Fna', 2, 'rr', 12],
    ['tim', 'Timbuktu', 'Timbuktu', 2, 'yp', 10],
    ['giz', 'Pyramids of Giza', 'Giza', 2, 'rpy', 16],
    ['pet', 'Petra', 'Petra', 2, 'ppg', 18],
    ['ser', 'Serengeti', 'Serengeti', 4, 'ggg', 20],
    ['vic', 'Victoria Falls', 'Victoria Falls', 2, 'bb', 12],
    ['kru', 'Kruger', 'Kruger', 2, 'yg', 10],
    ['tab', 'Table Mountain', 'Table Mountain', 3, 'ggb', 18],
    ['af', 'Africa Airport', 'Africa ✈'],

    ['kre', 'Kremlin & Red Square', 'Red Square', 2, 'ryp', 16],
    ['cap', 'Cappadocia', 'Cappadocia', 2, 'gr', 10],
    ['wal', 'Great Wall of China', 'Great Wall', 4, 'yyy', 20],
    ['ter', 'Terracotta Army', 'Terracotta Army', 2, 'pp', 12],
    ['fuj', 'Mount Fuji', 'Mount Fuji', 2, 'gg', 12],
    ['zha', 'Zhangjiajie', 'Zhangjiajie', 2, 'gy', 10],
    ['taj', 'Taj Mahal', 'Taj Mahal', 2, 'rpb', 16],
    ['mys', 'Mysore Palace', 'Mysore Palace', 3, 'ppr', 18],
    ['as', 'Asia Airport', 'Asia ✈'],

    ['bag', 'Bagan Temples', 'Bagan Temples', 2, 'pg', 10],
    ['hal', 'Ha Long Bay', 'Ha Long Bay', 2, 'bb', 12],
    ['wat', 'Angkor Wat', 'Angkor Wat', 4, 'rrr', 20],
    ['bor', 'Borobudur', 'Borobudur', 2, 'prg', 16],
    ['ulu', 'Uluru', 'Uluru', 2, 'gy', 10],
    ['ree', 'Great Barrier Reef', 'Barrier Reef', 2, 'bbr', 18],
    ['syd', 'Sydney Opera House', 'Sydney Opera', 2, 'rr', 12],
    ['mil', 'Milford Sound', 'Milford Sound', 3, 'bbb', 20],
    ['oc', 'Oceania Airport', 'Oceania ✈'],
  ];
  const nodes = Object.fromEntries(list.map(([id, name, label, cubesAt, pips, vp], i) => {
    const [lon, lat, anchorX, anchorY] = geography[id], [dx, dy] = offsets[id] ?? [0, 0];
    const [labelDx, labelDy, ...lines] = print[id];
    return [id, {
      print: { dx: labelDx, dy: labelDy, lines: lines.length ? lines : [cubesAt ? name : label.replace(' ✈', '')] },
      id, name, lon, lat, anchorX, anchorY, x: anchorX + dx, y: anchorY + dy, label, cubesAt, pips, vp,
      region: Math.floor(i / 9), airport: !cubesAt, neighbors: [],
    }];
  }));
  const lines = [
    'ban yel can teo na mal nia ban', 'teo chi hav mal', 'nia moh', 'hav ang',
    'gal ang len chr igu tor sal mac gal', 'mac sa igu', 'chr tim',
    'moh pre fis acr col sag eif moh', 'pre eu col', 'sag alh jem', 'fis kre',
    'jem giz pet ser vic kru tab tim jem', 'giz af vic', 'pet cap', 'kru ulu',
    'kre cap as ter fuj wal kre', 'ter zha taj mys cap', 'taj bag',
    'bag hal ree syd mil ulu bor wat bag', 'bor oc ree',
  ];
  const wraps = [['can', 'fuj'], ['sal', 'syd']];
  const edges = [...lines.flatMap(line => {
    const stops = line.split(' ');
    return stops.slice(1).map((next, i) => [stops[i], next]);
  }), ...wraps];
  for (const [a, b] of edges) { nodes[a].neighbors.push(b); nodes[b].neighbors.push(a); }
  const api = { width, height, regions, nodes, edges, wraps };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.TrekkingMap = api;
})();
