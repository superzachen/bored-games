const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../namiji-rules.js');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const setup = (n = 3) => R.newNamiji(n, { rng: () => 0.999 });
function play(s, kind, args = {}) {
  assert.equal(R.namijiAction(s, { kind, ...args }, s.turn, () => 0.5), null, kind);
}
const sail = (s,to,slot) => play(s,'sail',{ to, slot });
const upgrade = type => R.DOCK_CARDS.find(u => u.type === type);

test('Fleet, route in both directions, mandatory checkpoints and supplies', () => {
  assert.equal(R.ROUTE.length, 61);
  assert.deepEqual(R.ROUTE.filter(x => x.kind === 'dock').map(x => x.index), [15,30,45]);
  assert.equal(R.ROUTE[60].kind, 'finish');
  for (const n of [2,3,4,5]) {
    const s = setup(n);
    assert.equal(s.players.length, n);
    assert.equal(R.boats(s).length, Math.max(n,3));
    assert.deepEqual(s.earlyBirds, [7,5,3,2,1].slice(0,Math.max(n,3)));
    assert.deepEqual(R.legalMoves(s), Array.from({ length: 15 }, (_,i) => i+1));
    assert.ok(R.namijiAction(s,{kind:'sail',to:16}));
    assert.equal(s.revision, 0);
    assert.equal(s.sacredRockDeck.length, 20);
    assert.equal(s.upgradeDeck.length, 20);
    assert.equal(s.school.length, 1);
    assert.equal(s.fishBag.length, 47);
    assert.equal(s.netDeck.length, 12);
    for (const net of s.netDeck) {
      assert.equal([...s.fishBag,...s.school].filter(f => f.color === net.color && f.species === net.species).length, 4);
    }
    assert.equal(s.crustaceanBag.filter(t => t.kind === 'shrimp').length, 30);
    assert.equal(s.crustaceanBag.filter(t => t.kind === 'crab').length, 20);
    assert.ok(s.crustaceanBag.every(t => t.value === 1));
    play(s,'reverse');
    assert.deepEqual(R.route(s).slice(1,-1).map(x=>x.kind), R.ROUTE.slice(1,-1).reverse().map(x=>x.kind));
    play(s,'reverse');
    sail(s,3);
    assert.equal(R.legalMoves(s).includes(3), n >= 4);
    assert.ok(R.namijiAction(s,{kind:'reverse'}));
    if (n >= 4) {
      sail(s,3);
      assert.equal(s.players[1].slot,1);
      assert.ok(!R.legalMoves(s).includes(3));
      while (s.players.some(p => p.stop === 0)) sail(s,15, s.turn);
      assert.equal(s.turn,1);
      sail(s,5);
      assert.equal(s.turn,0);
    }
  }
  assert.notDeepEqual(R.boats(R.newNamiji(2,{rng:()=>0})).map(b=>b.slot), [2,1,0]);
});

test('Angling takes one visible or hidden fish, flips another and releases face up', () => {
  const s = setup(), first = s.school[0];
  sail(s,4);
  play(s,'angle',{id:first.id});
  assert.equal(s.pending.fish.id,first.id);
  assert.equal(s.school.length,1);
  assert.notEqual(s.school[0].id,first.id);
  assert.ok(R.namijiAction(s,{kind:'placeFish',row:1,col:1}));
  play(s,'release');
  assert.equal(s.school.length,2);
  assert.equal(s.school[1],first);
  sail(s,9);
  play(s,'angle',{id:'hidden'});
  assert.equal(s.school.length,3);
  assert.equal(s.fishBag.length,44);
  play(s,'placeFish',{row:0,col:0});
  assert.equal(s.phase,'sail');
  assert.equal(R.countRackFish(s.players[1].rack),1);
});

test('Net Casting is atomic, constrained by both cells; refused Nets go under the deck', () => {
  const s = setup(), net = s.netDeck[0];
  sail(s,14);
  assert.equal(s.pending.fish,net);
  assert.ok(R.namijiAction(s,{kind:'placeFish',row:0,col:1}));
  play(s,'release');
  assert.equal(s.netDeck.at(-1),net);
  const rack = s.players[0].rack;
  for (const vertical of [false,true]) {
    const result = R.previewRackPlacement(rack,net,0,0,vertical);
    assert.equal(R.countRackFish(result.rack),2);
    assert.equal(result.rack[+vertical][+!vertical],net);
  }
  rack[0][0] = s.school[0];
  assert.equal(R.previewRackPlacement(rack,net,1,1),null);
  assert.equal(R.previewRackPlacement(rack,net,0,3),null);
  assert.equal(R.previewRackPlacement(rack,net,0,0),null);
  rack[0][1] = net;
  assert.ok(R.previewRackPlacement(rack,net,1,0));
  rack.forEach(row=>row.fill(net));
  assert.equal(R.rackScore(rack),5+7+9+3+4+5+6);
  rack[0][0] = {species:'other',color:'other'};
  assert.equal(R.rackScore(rack),31);
});

test('Whirlpools only float figures; penalties and shared victory', () => {
  const s = setup();
  sail(s,5);
  assert.equal(s.phase,'sail');
  assert.equal(s.whirlpoolOfferings.length,1);
  assert.equal(s.players[0].offeringsRemaining,3);
  assert.equal(s.fishBag.length,47);
  assert.equal(s.offeringDeck,undefined);
  s.players[1].upgrades.push(upgrade('wind'));
  sail(s,13);
  play(s,'float');
  assert.equal(s.players[1].offeringsRemaining,2);
  assert.equal(s.whirlpoolOfferings.length,3);
  R.computeFinalScores(s);
  assert.deepEqual(s.scores.map(x=>x.total),[-10,-6,-15]);
  const tied = setup();
  R.computeFinalScores(tied);
  assert.deepEqual(tied.winners,[0,1,2]);
});

test('Traps bank all tokens including one crab; automatic fifth draw and full bust return', () => {
  const s = setup();
  s.crustaceanBag.reverse();
  sail(s,2);
  assert.ok(R.namijiAction(s,{kind:'trapStop'}));
  play(s,'trapDraw');
  play(s,'trapStop');
  assert.equal(s.players[0].crustaceanScore,1);
  assert.equal(s.players[0].shrimpCount,0);
  sail(s,7);
  play(s,'trapDraw');
  play(s,'trapDraw');
  assert.equal(s.players[1].crustaceanScore,0);
  assert.equal(s.crustaceanBag.length,49);
  const t = setup();
  sail(t,2);
  for(let i=0;i<5;i++) play(t,'trapDraw');
  assert.equal(t.players[0].crustaceanScore,5);
  assert.equal(t.crustaceanBag.length,45);
  assert.ok(R.namijiAction(t,{kind:'trapDraw'}));
});

test('Private Dock draft follows slot order; neutral discards, farthest departs first', () => {
  const s = setup(2);
  sail(s,15);
  play(s,'berth',{slot:2});
  assert.ok(R.namijiAction(s,{kind:'sail',to:15,slot:2}));
  sail(s,15,0);
  assert.equal(s.turn,1);
  assert.ok(s.movingNeutral);
  sail(s,15);
  assert.equal(s.turn,1);
  assert.equal(s.pending.offered.length,4);
  assert.equal(R.sanitizeNamijiState(s,0).pending.offered,null);
  const [first,second,discard,last] = s.pending.offered;
  play(s,'pickUpgrade',{upgradeId:first.id});
  assert.equal(s.turn,0);
  assert.deepEqual(s.pending.offered,[second,last]);
  play(s,'pickUpgrade',{upgradeId:second.id});
  assert.equal(s.turn,0);
  assert.equal(s.upgradeDeck.at(-1),last);
  assert.ok(!s.upgradeDeck.includes(discard));
  assert.equal(s.players[0].upgrades.length,1);
  assert.ok(!R.legalMoves(s).includes(15));
});

test('Neutral blocks without rewards and consumes an Early Bird', () => {
  const s = setup(2);
  sail(s,6);
  sail(s,1);
  assert.ok(s.movingNeutral);
  assert.equal(s.turn,0);
  sail(s,8);
  assert.equal(s.phase,'sail');
  assert.equal(s.sacredRockDeck.length,20);
  assert.ok(!R.legalMoves(s).includes(8));
  assert.equal(s.turn,1);
  s.players[1].stop=46;
  s.players[0].stop=48;
  s.neutral.stop=47;
  sail(s,60);
  assert.ok(s.movingNeutral);
  assert.equal(s.turn,1);
  sail(s,60);
  sail(s,60);
  assert.ok(s.over);
  assert.deepEqual(s.players.map(p=>p.earlyBird),[3,7]);
  assert.deepEqual(s.winners,[1]);
});

test('All three panoramas: numbered sections, first bonus only, no revisiting completed types', () => {
  for (const [kind,index] of [['dolphin',1],['octopus',3],['whale',6]]) {
    const s = setup(4);
    const values = R.PANORAMAS[kind].cardValues;
    for (const p of s.players) {
      p.sections[kind] = values.slice(0,-1);
      p.panoramas[kind] = values.length-1;
    }
    sail(s,index);
    assert.equal(R.visibleScore(s.players[0]),values.reduce((a,b)=>a+b)+3);
    s.players[0].stop=15;
    sail(s,index);
    assert.equal(s.players[1].panoramaBonuses,0);
    s.players[2].panoramas[kind]++;
    assert.ok(!R.legalMoves(s).includes(index));
  }
});

test('Sacred Rocks keep secret objectives redacted per seat until voyage end and return the other card under the deck', () => {
  const rng = mulberry32(707);
  const s = setup();

  // Seat 0 sails to Sacred Rock (stop 8)
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 8 }, 0, rng), null);
  assert.equal(s.phase, 'sacred_rock');
  assert.equal(s.pending.offered.length, 2);

  // Sanitizer shows offered cards ONLY to seat 0, hides them from seats 1 & 2, and hides all decks/bags
  const view0 = R.sanitizeNamijiState(s, 0);
  const view1 = R.sanitizeNamijiState(s, 1);
  assert.equal(view0.pending.offered.length, 2);
  assert.equal(view1.pending.offered, null);
  assert.equal(view1.pending.offeredCount, 2);
  for (const secretField of ['fishBag', 'netDeck', 'crustaceanBag', 'sacredRockDeck', 'offeringDeck', 'upgradeDeck']) {
    assert.equal(view0[secretField], undefined);
    assert.equal(view1[secretField], undefined);
  }

  for (const viewer of [2, -1]) {
    const snapshot = R.sanitizeNamijiState(s, viewer);
    assert.equal(snapshot.pending.offered, null);
    for (const card of s.pending.offered) {
      assert.ok(!JSON.stringify(snapshot).includes(card.name));
    }
  }

  const [chosen, other] = s.pending.offered;
  assert.equal(R.namijiAction(s, { kind: 'pickSacred', cardId: chosen.id }, 0, rng), null);
  assert.equal(s.players[0].sacredRocks.length, 1);

  // After pick, Seat 0 sees their Sacred Rock; Seat 1 sees only sacredRockCount === 1
  const after0 = R.sanitizeNamijiState(s, 0);
  const after1 = R.sanitizeNamijiState(s, 1);
  assert.equal(after0.players[0].sacredRocks.length, 1);
  assert.equal(after0.players[0].sacredRocks[0].id, chosen.id);
  assert.equal(after1.players[0].sacredRocks.length, 0);
  assert.equal(after1.players[0].sacredRockCount, 1);
  assert.ok(!JSON.stringify(after1).includes(chosen.name));
  assert.equal(s.sacredRockDeck.at(-1),other);
  R.computeFinalScores(s);
  assert.deepEqual(R.sanitizeNamijiState(s,-1).players[0].sacredRocks,[chosen]);
});

test('Illustrated objectives pay only on fulfillment; Meals score immediately', () => {
  const p = setup().players[0];
  for (const card of R.SACRED_ROCKS) assert.equal(R.scoreSacredRock(card,p),0);
  p.rack = Array.from({length:3},()=>R.SPECIES.map(sp=>({color:'green',species:sp.id})));
  p.rack[2][3].species = 'bream';
  p.earlyBird = 5;
  p.shrimpCount = 5;
  p.offeringsRemaining = 0;
  p.upgrades.push(...R.DOCK_CARDS.filter(u=>u.type==='meal'));
  assert.equal(R.visibleScore(p),5+7+9+3+4+5+6+5+5+4+4);
  assert.deepEqual(R.SACRED_ROCKS.map(c=>R.scoreSacredRock(c,p)),[3,5,4,4,3,4,4,4,4]);
});

test('Whale choice, Talisman search and one extra Angling per matching Bait', () => {
  const s = setup();
  s.players[0].upgrades.push(upgrade('whale'));
  sail(s,6);
  play(s,'section',{value:5});
  assert.equal(R.visibleScore(s.players[0]),5);
  s.players[1].upgrades.push(upgrade('talisman'));
  sail(s,8);
  play(s,'search');
  assert.equal(s.pending.offered.length,20);
  assert.equal(R.sanitizeNamijiState(s,0).pending.offered,null);
  play(s,'pickSacred',{cardId:s.pending.offered[15].id});
  assert.equal(s.sacredRockDeck.length,19);
  s.players[2].upgrades.push(upgrade('bait'));
  s.school[0].species='spiral';
  sail(s,4);
  for (let i=0;i<2;i++) {
    play(s,'angle',{id:s.school.at(-1).id});
    play(s,'release');
  }
  assert.equal(s.phase,'sail');
  assert.equal(s.turn,2);
});

test('End-of-voyage worked examples: Musubi 36 and Tami 59', () => {
  const s = setup(5);
  const [musubi, tami] = s.players;
  const fish = (species='spiral', color='green') => ({species,color});
  const goals = (...types) => types.map(type => R.SACRED_ROCKS.find(c => c.type === type));
  const meal = name => R.DOCK_CARDS.find(c => c.name === name);
  Object.assign(musubi, {
    rack: [
      [fish(),fish('bream'),fish(),fish()],
      [fish('spiral','orange'),fish('flatfish'),null,null],
      [fish('spiral','blue'),null,null,null],
    ],
    sections: { whale:[1,2,3], dolphin:[1,2], octopus:[] },
    sacredRocks: goals('color','shape','skilled','agile'),
    upgrades:[meal('Maki')], earlyBird:3, crustaceanScore:6, shrimpCount:5, offeringsRemaining:2,
  });
  Object.assign(tami, {
    rack: [
      [fish('bream','orange'),null,null,null],
      [fish('bream','orange'),fish('bream'),fish('bream','blue'),fish('bream','blue')],
      [fish('bream','orange'),fish('spiral','orange'),fish('spiral','orange'),fish('bream','orange')],
    ],
    sections: { dolphin:[], whale:[1,2], octopus:[1,2,3,4] }, panoramaBonuses:3,
    sacredRocks: goals('organized','fed','spirit'),
    upgrades:[meal('Dango'),meal('Onigiri')], earlyBird:1, crustaceanScore:3, offeringsRemaining:0,
  });
  R.computeFinalScores(s);
  assert.deepEqual(s.scores.slice(0,2).map(x=>x.total),[36,59]);
  assert.deepEqual(s.winners,[1]);
});

test('Complete simulated games for 2–5 players in both directions', () => {
  for (const n of [2,3,4,5]) for (const clockwise of [false,true]) {
    const rng = mulberry32(200+n);
    const s = R.newNamiji(n,{rng,clockwise});
    while (!s.over) {
      assert.ok(s.revision<800);
      const t = s.pending;
      switch (s.phase) {
        case 'sail': sail(s,R.legalMoves(s)[0]); break;
        case 'angle': play(s,'angle',{id:s.school[0]?.id ?? 'hidden'}); break;
        case 'place_fish': play(s,'release'); break;
        case 'trap': play(s,'trapDraw'); break;
        case 'whale': play(s,'section',{value:t.options.at(-1)}); break;
        case 'wind': play(s,'float'); break;
        case 'talisman': play(s,'normal'); break;
        case 'sacred_rock': play(s,'pickSacred',{cardId:t.offered[0].id}); break;
        case 'berth': play(s,'berth',{slot:t.slots.at(-1)}); break;
        case 'dock': play(s,'pickUpgrade',{upgradeId:t.offered[0].id}); break;
        default: assert.fail(s.phase);
      }
    }
    assert.equal(s.earlyBirds.length,0);
    assert.ok(R.boats(s).every(b=>b.stop===60));
    assert.ok(s.players.every(p=>p.upgrades.length===3));
    assert.equal(s.scores.length,n);
    assert.ok(s.winners.length);
  }
});
