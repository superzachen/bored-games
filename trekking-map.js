// Original schematic atlas. Coordinates and connections are for play, not navigation.
(() => {
  const width = 1200, height = 680;
  const regions = [
    { name: 'North America', x: 183, y: 82, land: '#dbc99e', outline: '52,108 112,63 238,46 330,83 397,93 353,144 331,198 293,244 275,290 292,314 273,337 232,303 214,251 156,228 115,178 56,157 30,131' },
    { name: 'South America', x: 306, y: 648, land: '#c6c795', outline: '264,336 311,324 373,356 426,390 424,458 385,508 355,569 336,630 307,625 287,562 282,508 250,429 238,383' },
    { name: 'Europe', x: 548, y: 84, land: '#e0c48e', outline: '464,172 473,130 511,116 541,66 591,52 632,104 678,99 688,181 654,240 604,250 560,229 518,256 484,232 461,214' },
    { name: 'Africa', x: 556, y: 577, land: '#e0bf90', outline: '496,288 544,267 609,270 657,293 693,365 657,445 624,480 613,543 577,565 543,535 520,479 512,427 466,383 461,327' },
    { name: 'Asia', x: 875, y: 84, land: '#cec596', outline: '639,99 688,65 772,54 853,62 909,40 1014,61 1109,87 1155,120 1095,150 1077,193 1047,206 1032,268 983,295 973,351 945,418 916,394 869,350 831,331 795,293 746,291 721,326 682,293 654,239 688,181 678,99' },
    { name: 'Oceania', x: 1018, y: 633, land: '#dfbc93', outline: '891,507 960,467 1011,467 1051,436 1088,471 1108,531 1082,590 1047,607 995,579 930,589 884,562' },
  ];
  const islands = [
    ['341,59 372,32 435,40 415,77 385,95 363,86', 0], ['462,135 464,163 443,182 436,155 447,127', 2],
    ['650,484 664,450 675,465 669,502 655,521', 3], ['1085,203 1101,179 1111,199 1102,236 1077,255', 4],
    ['921,418 972,422 994,442 956,453 913,437', 4], ['1101,393 1157,405 1165,432 1129,443 1094,425', 5],
    ['1164,554 1181,563 1177,582 1152,616 1136,619 1142,597', 5],
  ];
  // Each region has an airport and five destinations. The first character of a node id is its region.
  const places = [
    ['0hub', 'Chicago Airport', 244, 156, 'Chicago', 1],
    ['0ban', 'Banff', 139, 121, 'Banff', -1], ['0yel', 'Yellowstone', 169, 170, 'Yellowstone', 1],
    ['0can', 'Grand Canyon', 130, 214, 'Grand Canyon', -1], ['0nia', 'Niagara Falls', 310, 131, 'Niagara', -1],
    ['0chi', 'Chichén Itzá', 242, 266, 'Chichén Itzá', 1],
    ['1hub', 'Lima Airport', 261, 444, 'Lima', -1],
    ['1car', 'Cartagena', 284, 359, 'Cartagena', -1], ['1mac', 'Machu Picchu', 323, 448, 'Machu Picchu', -1],
    ['1ama', 'Amazon Rainforest', 365, 392, 'Amazon', -1], ['1igu', 'Iguazú Falls', 362, 510, 'Iguazú Falls', 1],
    ['1pat', 'Patagonia', 310, 590, 'Patagonia', -1],
    ['2hub', 'Paris Airport', 533, 174, 'Paris', 1],
    ['2sto', 'Stonehenge', 463, 140, 'Stonehenge', -1], ['2sag', 'Sagrada Família', 505, 231, 'Sagrada Família', -1],
    ['2col', 'Colosseum', 571, 218, 'Colosseum', 1], ['2nor', 'Norwegian Fjords', 565, 113, 'Norwegian Fjords', 1],
    ['2acr', 'Acropolis', 630, 239, 'Acropolis', 1],
    ['3hub', 'Nairobi Airport', 641, 414, 'Nairobi', -1],
    ['3mar', 'Marrakesh', 487, 311, 'Marrakesh', -1], ['3giz', 'Pyramids of Giza', 607, 304, 'Pyramids of Giza', 1],
    ['3ser', 'Serengeti', 587, 411, 'Serengeti', -1], ['3vic', 'Victoria Falls', 561, 474, 'Victoria Falls', 1],
    ['3tab', 'Table Mountain', 581, 536, 'Table Mountain', 1],
    ['4hub', 'Bangkok Airport', 907, 335, 'Bangkok', -1],
    ['4pet', 'Petra', 709, 277, 'Petra', -1], ['4taj', 'Taj Mahal', 810, 275, 'Taj Mahal', -1],
    ['4wal', 'Great Wall of China', 978, 176, 'Great Wall', -1], ['4fuj', 'Mount Fuji', 1090, 226, 'Mt. Fuji', 1],
    ['4ang', 'Angkor Wat', 955, 377, 'Angkor Wat', 1],
    ['5hub', 'Sydney Airport', 1084, 568, 'Sydney', 1],
    ['5ulu', 'Uluru', 974, 529, 'Uluru', -1], ['5ree', 'Great Barrier Reef', 1070, 470, 'Great Barrier Reef', 1],
    ['5kok', 'Kokoda Track', 1131, 419, 'Kokoda Track', -1], ['5mil', 'Milford Sound', 1157, 602, 'Milford Sound', 1],
    ['5grt', 'Great Ocean Road', 1015, 574, 'Great Ocean Road', 1],
  ];
  const nodes = Object.fromEntries(places.map(([id, name, x, y, label, align]) => [id, {
    id, name, x, y, label, align, region: Number(id[0]), airport: id.endsWith('hub'), neighbors: [],
  }]));
  const routes = [
    '0hub 0ban 0yel 0can 0chi 0hub 0nia 0yel 0hub',
    '1hub 1car 1ama 1mac 1igu 1pat 1hub 1mac',
    '2hub 2sto 2nor 2col 2sag 2hub 2col 2acr 2nor',
    '3hub 3giz 3mar 3ser 3vic 3tab 3hub 3ser',
    '4hub 4taj 4pet 4wal 4fuj 4ang 4hub 4wal',
    '5hub 5ree 5kok 5ulu 5grt 5hub 5mil 5ree 5ulu',
    '1hub 0hub 2hub 3hub 4hub 5hub',
  ];
  const edges = [];
  for (const route of routes) {
    const stops = route.split(' ');
    for (let i = 1; i < stops.length; i++) {
      const a = nodes[stops[i - 1]], b = nodes[stops[i]];
      a.neighbors.push(b.id);
      b.neighbors.push(a.id);
      edges.push([a.id, b.id]);
    }
  }
  const api = { width, height, regions, islands, nodes, edges };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.TrekkingMap = api;
})();
