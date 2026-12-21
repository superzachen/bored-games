// First-edition (2020) destination graph. Region membership follows the printed board,
// including Petra (Africa) and several Southeast Asian stops (Oceania).
(() => {
  const width = 1440, height = 865;
  // Engraving ink is intentionally softer than destination and movement layers.
  const oceanNames = [['PACIFIC OCEAN', 116, 467], ['NORTH ATLANTIC', 446, 311], ['SOUTH ATLANTIC', 475, 696], ['INDIAN OCEAN', 943, 622], ['PACIFIC OCEAN', 1290, 417]];
  const regions = [
    { name: 'North America', x: 212, y: 121, land: '#dcaa83', outline: '63,156 80,121 108,119 133,96 174,87 206,73 246,81 268,63 307,76 339,61 380,86 423,81 455,106 449,146 432,157 450,171 427,189 433,208 399,229 383,249 353,267 327,315 307,329 289,359 277,380 248,376 231,355 211,370 191,362 180,335 162,322 157,299 130,282 122,250 127,230 110,219 115,196 88,182 44,175' },
    { name: 'South America', x: 335, y: 480, land: '#a7bf97', outline: '302,444 327,445 350,428 380,445 408,461 441,478 467,479 499,503 494,527 470,550 473,572 460,593 439,626 404,648 383,668 377,692 362,713 359,742 342,772 328,757 324,722 312,685 313,649 296,606 283,588 288,564 263,539 245,517 255,489 277,479' },
    { name: 'Europe', x: 592, y: 105, land: '#ccb6c7', outline: '550,166 572,144 593,151 608,127 618,103 642,86 661,67 684,75 678,95 655,120 658,147 686,133 710,158 745,162 767,181 775,212 752,230 754,255 730,280 707,303 687,288 667,280 668,257 644,245 651,273 633,292 611,272 600,290 568,316 551,307 546,282 565,256 578,233 566,223 564,195' },
    { name: 'Africa', x: 629, y: 510, land: '#cb947f', outline: '541,336 564,319 602,323 619,311 649,329 685,324 719,338 740,327 759,347 778,330 813,333 839,369 816,395 797,408 789,439 812,450 800,477 784,499 764,516 775,541 758,570 761,605 744,646 725,654 724,690 708,726 684,751 660,739 641,707 634,668 628,630 611,588 606,547 583,516 558,487 535,460 508,450 500,416 511,383' },
    { name: 'Asia', x: 908, y: 114, land: '#d9be80', outline: '685,75 704,85 720,65 742,71 759,49 796,57 827,39 859,57 878,41 915,48 934,31 971,46 1008,50 1037,66 1060,49 1100,62 1141,69 1176,60 1200,79 1252,77 1287,88 1320,84 1359,112 1338,134 1314,136 1295,162 1281,180 1270,172 1261,205 1270,228 1237,239 1226,272 1199,283 1187,314 1170,332 1149,355 1120,381 1103,377 1084,351 1067,360 1049,343 1025,365 1013,395 994,446 979,453 959,424 954,401 924,365 879,342 858,316 824,315 804,292 777,295 754,281 729,258 746,228 760,202 734,168 704,156 683,137 661,146 657,125 678,95' },
    { name: 'Oceania', x: 1129, y: 758, land: '#a9c3c2', outline: '1170,619 1200,614 1217,598 1244,600 1257,576 1279,590 1290,622 1303,643 1305,677 1284,702 1270,738 1248,755 1224,744 1203,719 1185,723 1160,737 1121,724 1101,702 1110,678 1107,654 1136,632' },
  ];
  const islands = [
    ['446,65 478,48 508,37 549,49 570,62 545,88 532,111 509,119 498,148 480,137 476,116 461,101 467,83', 0],
    ['219,60 239,45 262,51 254,65 232,69', 0], ['270,54 293,38 320,42 330,55 298,62', 0],
    ['310,70 343,53 359,61 350,75 328,80', 0], ['373,44 397,50 429,48 427,65 397,73 380,61', 0],
    ['277,340 300,335 320,346 295,351', 0], ['320,352 340,352 351,360 325,361', 0],
    ['542,111 562,105 581,114 571,125 549,124', 2], ['535,164 541,177 535,190 548,203 539,217 523,208 527,193 519,181', 2],
    ['507,175 517,179 519,193 508,204 496,196 501,181', 2], ['771,643 787,607 797,606 794,634 785,658 773,680 762,675', 3],
    ['1225,296 1243,280 1255,259 1266,264 1265,280 1250,296 1242,313 1228,320', 4],
    ['1067,350 1089,347 1100,365 1120,380 1130,408 1122,429 1105,431 1096,456 1086,481 1077,464 1077,435 1066,421 1054,390', 5],
    ['1096,475 1116,485 1127,505 1146,518 1132,536 1123,524 1108,509', 5], ['1137,533 1165,540 1183,552 1168,559 1146,551', 5],
    ['1160,493 1175,472 1203,478 1217,491 1208,516 1184,529 1161,521', 5], ['1222,443 1237,461 1239,479 1224,470 1215,454', 5],
    ['1240,519 1265,517 1290,532 1321,542 1315,562 1283,555 1255,542', 5], ['1252,770 1272,761 1280,777 1268,788', 5],
    ['1354,707 1364,702 1371,720 1368,743 1354,756 1345,750 1353,731', 5], ['1346,756 1355,763 1332,791 1310,804 1293,795 1310,782', 5],
    ['183,515 205,507 224,510 230,521 212,528 197,525', 1],
  ];
  // id, title, chart coordinates, short label, minimum players for a cube, Tour pips, VP, illustration.
  // Trek pips: b water, g nature, p culture, r photo, y adventure.
  const list = [
    ['ban', 'Banff', 193, 195, 'Banff', 2, 'bb', 12, 'peak'],
    ['yel', 'Yellowstone', 170, 240, 'Yellowstone', 4, 'ggg', 20, 'geyser'],
    ['can', 'Grand Canyon', 147, 282, 'Grand Canyon', 2, 'yyb', 18, 'canyon'],
    ['teo', 'Teotihuacan', 177, 362, 'Teotihuacan', 2, 'pr', 10, 'pyramid'],
    ['chi', 'Chichén Itzá', 228, 385, 'Chichén Itzá', 3, 'ppy', 18, 'pyramid'],
    ['hav', 'Old Havana', 280, 350, 'Old Havana', 2, 'yp', 10, 'town'],
    ['mal', 'National Mall', 318, 266, 'National Mall', 2, 'rr', 12, 'obelisk'],
    ['nia', 'Niagara Falls', 331, 225, 'Niagara', 2, 'bry', 16, 'falls'],
    ['na', 'North America Airport', 221, 297, 'N. America ✈'],

    ['gal', 'Galápagos Islands', 214, 500, 'Galápagos', 2, 'byr', 16, 'island'],
    ['ang', 'Angel Falls', 354, 453, 'Angel Falls', 2, 'bb', 12, 'falls'],
    ['len', 'Lençóis Maranhenses', 449, 511, 'Lençóis', 3, 'byg', 16, 'island'],
    ['chr', 'Christ the Redeemer', 457, 605, 'Christ the Redeemer', 2, 'py', 10, 'statue'],
    ['igu', 'Iguazú Falls', 395, 640, 'Iguazú', 2, 'bg', 10, 'falls'],
    ['tor', 'Torres del Paine', 342, 744, 'Torres del Paine', 4, 'yyy', 20, 'peak'],
    ['sal', 'Salar de Uyuni', 330, 592, 'Salar de Uyuni', 2, 'yy', 12, 'island'],
    ['mac', 'Machu Picchu', 295, 548, 'Machu Picchu', 2, 'ggy', 18, 'peak'],
    ['sa', 'South America Airport', 374, 553, 'S. America ✈'],

    ['moh', 'Cliffs of Moher', 534, 179, 'Cliffs of Moher', 2, 'bbb', 20, 'cliff'],
    ['pre', 'Preikestolen', 623, 142, 'Preikestolen', 2, 'gb', 10, 'cliff'],
    ['fis', "Fisherman's Bastion", 700, 214, 'Fisherman’s Bastion', 2, 'pr', 10, 'town'],
    ['eif', 'Eiffel Tower', 594, 224, 'Eiffel Tower', 3, 'rrp', 18, 'tower'],
    ['sag', 'Sagrada Familia', 583, 278, 'Sagrada Familia', 2, 'rr', 12, 'temple'],
    ['col', 'Colosseum', 649, 272, 'Colosseum', 4, 'ppp', 20, 'amphi'],
    ['alh', 'Alhambra', 556, 308, 'Alhambra', 2, 'gp', 10, 'town'],
    ['acr', 'Acropolis of Athens', 722, 300, 'Acropolis', 2, 'ypg', 16, 'temple'],
    ['eu', 'Europe Airport', 643, 210, 'Europe ✈'],

    ['jem', 'Jemaa el-Fna', 544, 352, 'Jemaa el-Fna', 2, 'rr', 12, 'town'],
    ['tim', 'Timbuktu', 578, 417, 'Timbuktu', 2, 'yp', 10, 'town'],
    ['giz', 'Pyramids of Giza', 739, 356, 'Giza', 2, 'rpy', 16, 'pyramid'],
    ['pet', 'Petra', 794, 350, 'Petra', 2, 'ppg', 18, 'temple'],
    ['ser', 'Serengeti', 816, 553, 'Serengeti', 4, 'ggg', 20, 'savanna'],
    ['vic', 'Victoria Falls', 738, 638, 'Victoria Falls', 2, 'bb', 12, 'falls'],
    ['kru', 'Kruger', 771, 675, 'Kruger', 2, 'yg', 10, 'savanna'],
    ['tab', 'Table Mountain', 700, 745, 'Table Mountain', 3, 'ggb', 18, 'cliff'],
    ['af', 'Africa Airport', 776, 474, 'Africa ✈'],

    ['kre', 'Kremlin & Red Square', 778, 156, 'Red Square', 2, 'ryp', 16, 'town'],
    ['cap', 'Cappadocia', 788, 283, 'Cappadocia', 2, 'gr', 10, 'canyon'],
    ['wal', 'Great Wall of China', 1164, 222, 'Great Wall', 4, 'yyy', 20, 'wall'],
    ['ter', 'Terracotta Army', 1142, 290, 'Terracotta Army', 2, 'pp', 12, 'statue'],
    ['fuj', 'Mount Fuji', 1291, 283, 'Mount Fuji', 2, 'gg', 12, 'peak'],
    ['zha', 'Zhangjiajie', 1140, 331, 'Zhangjiajie', 2, 'gy', 10, 'peak'],
    ['taj', 'Taj Mahal', 980, 357, 'Taj Mahal', 2, 'rpb', 16, 'temple'],
    ['mys', 'Mysore Palace', 968, 455, 'Mysore Palace', 3, 'ppr', 18, 'town'],
    ['as', 'Asia Airport', 1002, 261, 'Asia ✈'],

    ['bag', 'Bagan Temples', 1065, 382, 'Bagan Temples', 2, 'pg', 10, 'temple'],
    ['hal', 'Ha Long Bay', 1131, 390, 'Ha Long Bay', 2, 'bb', 12, 'island'],
    ['wat', 'Angkor Wat', 1086, 438, 'Angkor Wat', 4, 'rrr', 20, 'temple'],
    ['bor', 'Borobudur', 1114, 543, 'Borobudur', 2, 'prg', 16, 'temple'],
    ['ulu', 'Uluru', 1160, 632, 'Uluru', 2, 'gy', 10, 'canyon'],
    ['ree', 'Great Barrier Reef', 1274, 590, 'Barrier Reef', 2, 'bbr', 18, 'island'],
    ['syd', 'Sydney Opera House', 1248, 701, 'Sydney Opera', 2, 'rr', 12, 'sails'],
    ['mil', 'Milford Sound', 1297, 778, 'Milford Sound', 3, 'bbb', 20, 'peak'],
    ['oc', 'Oceania Airport', 1208, 580, 'Oceania ✈'],
  ];
  const nodes = Object.fromEntries(list.map(([id, name, x, y, label, cubesAt, pips, vp, art], i) => [id, {
    id, name, x, y, label, cubesAt, pips, vp, art, region: Math.floor(i / 9), airport: !cubesAt, neighbors: [],
  }]));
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
  const api = { width, height, regions, islands, nodes, edges, wraps, oceanNames };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.TrekkingMap = api;
})();
