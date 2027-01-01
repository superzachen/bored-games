// Opt in with CHROMIUM_BIN=/path/to/chromium npm test. No browser package required.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { WebSocket } = require('ws');
const { createAppServer } = require('../server.js');

async function until(fn, description) {
  for (let i = 0; i < 100; i++) {
    const result = await fn();
    if (result) return result;
    await delay(30);
  }
  throw Error('Timed out: ' + description);
}
async function tab(debugUrl, url, errors) {
  const { webSocketDebuggerUrl } = await (await fetch(`${debugUrl}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(webSocketDebuggerUrl);
  await once(socket, 'open');
  let sequence = 0;
  const pending = new Map();
  socket.on('message', raw => {
    const data = JSON.parse(raw);
    if (data.id) {
      const [resolve, reject] = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(Error(data.error.message));
      else resolve(data.result);
    } else if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') errors.push(data.params.args);
    else if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
    else if (data.method === 'Network.responseReceived' && data.params.response.status >= 400 && data.params.response.url.startsWith(url)) {
      errors.push(`${data.params.response.status} ${data.params.response.url}`);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++sequence, [resolve, reject]);
    socket.send(JSON.stringify({ id: sequence, method, params }));
  });
  const run = async expression => {
    const value = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (value.exceptionDetails) throw Error(value.exceptionDetails.exception?.description || value.exceptionDetails.text);
    return value.result.value;
  };
  const wait = expression => until(() => run(expression), expression);
  const click = selector => run(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
  await send('Page.navigate', { url }); await wait('!!globalThis.BoardGameMultiplayer');
  return { run, wait, click, send, close: () => socket.close() };
}

test('Chromium: tabletop layout, unsquished board, local privacy, mobile taps, live sync and offline play', {
  skip: !process.env.CHROMIUM_BIN && 'Set CHROMIUM_BIN to run the browser smoke test', timeout: 30_000,
}, async () => {
  const app = createAppServer();
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const dir = await mkdtemp(join(tmpdir(), 'bored-games-chromium-'));
  const chromium = spawn(process.env.CHROMIUM_BIN, ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  const stopped = new Promise(resolve => { chromium.once('error', resolve); chromium.once('exit', () => resolve(null)); });
  const tabs = [];
  const errors = [];
  try {
    const port = await until(async () => {
      if (!chromium.pid) throw await stopped;
      try { return (await readFile(join(dir, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch { return null; }
    }, 'Chromium debugging port');
    // Load the second tab before hosting. A subsequently opened tab can intentionally resume the saved seat.
    for (let i = 0; i < 2; i++) tabs.push(await tab(`http://127.0.0.1:${port}`, url, errors));
    const [host, guest] = tabs;
    const { run, wait, click, send } = host;
    const viewport = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile });
    await viewport(1440, 900);
    // Record the actual printed lines and their backing-pixel boxes, not just the data.
    await run(`(()=>{const proto=CanvasRenderingContext2D.prototype, draw=proto.fillText, clear=proto.clearRect;
      const frames=new WeakMap(), main=()=>document.querySelector('#trekking-stage .trek-board canvas');
      const frame=canvas=>frames.get(canvas ?? main());
      Object.defineProperties(window,{
        atlasText:{get:()=>frame()?.lines}, pawnOrder:{get:()=>frame()?.pawns},
      });
      window.atlasPrint=(canvas)=>Object.values(TrekkingMap.nodes)
        .flatMap(n=>n.print.lines.map(line=>({id:n.id,line,...frame(canvas)?.lines.get(line)})));
      proto.clearRect=function(...args){
        if(this.canvas.closest('.trek-board')) frames.set(this.canvas,{lines:new Map(),pawns:[]});
        return clear.apply(this,args);
      };
      proto.fillText=function(t,x,y,...args){
        const frame=frames.get(this.canvas);
        if(frame) {
          const matrix=this.getTransform(), point=matrix.transformPoint({x,y});
          if(!frame.lines.has(t)) frame.lines.set(t,{x:point.x,y:point.y,w:(this.measureText(t).width+4)*matrix.a,h:20*matrix.d});
          if(typeof t==='number') frame.pawns.push(t);
          if(t===1 && window.travelSample && this.canvas===main()) travelSample.add(Math.round(point.x)+','+Math.round(point.y));
        }
        return draw.call(this,t,x,y,...args);
      };})()`);
    const select = async id => run(`(()=>{const p=document.querySelector('#trek-stop');p.value=${JSON.stringify(id)};p.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await click('[data-game="6"]');
    const labels = `atlasPrint().every(row=>Number.isFinite(row.x))`;
    const fittingBuffer = `(()=>{const c=document.querySelector('.trek-board canvas');if(!c)return false;
      const r=c.getBoundingClientRect(), d=devicePixelRatio;
      return c.width===Math.round(r.width*d) && c.height===Math.round(r.height*d);
    })()`;
    const checkLayout = async (width, height, mobile = false, cardsInHand = false) => {
      await wait(`innerWidth === ${width} && innerHeight === ${height} && (${fittingBuffer}) && (${labels})`);
      const l = await run(`(()=>Object.fromEntries(['header','rail','market','passport','itinerary','tour-shelf','sideboard','log','bottom','board canvas'].map(q=>{
        const e=document.querySelector('.trek-'+q), {x,y,right,bottom,width,height}=e.getBoundingClientRect();
        return [q,{x,y,right,bottom,width,height,client:e.clientHeight,scroll:e.scrollHeight}];
      })))()`), board = l['board canvas'];
      assert.ok(Math.abs(board.width / board.height - 1440 / 836) < .003);
      const collisions = await run(`(()=>{
        const rows=atlasPrint(), canvas=document.querySelector('.trek-board canvas');
        const sx=canvas.width/TrekkingMap.width, sy=canvas.height/TrekkingMap.height;
        const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2 && Math.abs(a.y-b.y)<(a.h+b.h)/2;
        const markers=Object.values(TrekkingMap.nodes).flatMap(n=>[
          {id:n.id+' marker',x:n.x*sx,y:n.y*sy,w:20*sx,h:20*sy},
          ...(n.cubesAt>2?[{id:n.id+' setup badge',x:(n.x+15)*sx,y:(n.y+15.5)*sy,w:20*sx,h:13*sy}]:[]),
        ]);
        return rows.flatMap((a,i)=>[
          ...rows.slice(i+1).filter(b=>a.id!==b.id && overlap(a,b)).map(b=>[a.line,b.line]),
          ...markers.filter(m=>overlap(a,m)).map(m=>[a.line,m.id]),
        ]);
      })()`);
      assert.deepEqual(collisions, [], `no overlapping stop labels or markers at ${width}×${height}`);
      assert.ok(l['tour-shelf'].bottom <= board.y && board.bottom < l.passport.y && board.bottom < l.market.y);
      const page = await run(`(()=>{const dialog=document.querySelector('#canvas-stage');return {html:document.documentElement.scrollHeight, tabletop:dialog.scrollHeight, width:dialog.scrollWidth};})()`);
      assert.ok(page.width <= width);
      if (mobile) {
        assert.ok(board.width > width - 24);
        assert.ok(await run(`[...document.querySelectorAll('.trek-camera button,.trek-tour button,.trek-guide button')].every(b=>b.offsetWidth>=40 && b.offsetHeight>=40)`));
        assert.ok(page.tabletop > height && l.log.y >= board.bottom && l.rail.y >= l.log.bottom);
        assert.ok(l.passport.bottom < l.market.y && l.market.bottom < l.itinerary.y);
      } else {
        assert.ok(page.html <= height && page.tabletop <= height, `no page or dialog scrolling at ${width}×${height}: ${JSON.stringify(page)}`);
        assert.ok(board.height / height >= .56 && board.height / height <= .68, `board gets a generous height at ${width}×${height}`);
        assert.ok(l.rail.right < board.x && l.sideboard.x > board.right);
        assert.ok(l.passport.right < l.market.x && l.market.right <= l.itinerary.x && l.bottom.bottom <= height);
        assert.ok(Math.abs(l.market.y - l.itinerary.y) <= 1 && Math.abs(l.market.y - l.passport.y) <= 5);
        for (const key of ['rail','sideboard','market','itinerary']) assert.ok(l[key].scroll <= l[key].client + 1, `${key} needs no internal vertical scrolling at ${width}×${height}`);
        const hidden = await run(`(()=>Array.from(document.querySelectorAll('.trek-tour button, .trek-market button, .trek-itinerary [data-act=card], .trek-passport .trek-slot, .trek-journey button')).filter(e=>{
          const r=e.getBoundingClientRect(), target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return !r.height || r.y<0 || r.bottom>innerHeight || !e.contains(target);
        }).map(e=>e.getAttribute('aria-label') || e.textContent.trim()))()`);
        assert.deepEqual(hidden, [], `no blocked cards, buttons or suitcase slots at ${width}×${height}`);
        if (cardsInHand) assert.equal(await run(`document.querySelectorAll('.trek-itinerary [data-act="card"]:not(:disabled)').length`), 3);
      }
    };
    await checkLayout(1440, 900);
    for (const [width,height] of [[1536,864], [1920,1080], [1280,720], [1280,800]]) {
      await run('atlasText.clear()'); await viewport(width, height); await checkLayout(width, height);
    }
    assert.ok(await run(`document.querySelectorAll('.trek-market .trek-face').length===4 && document.querySelectorAll('.trek-tray:not(.gifts)').length===4 && document.querySelectorAll('.trek-poster img').length===4 && document.querySelectorAll('.trek-award').length===4 && document.querySelectorAll('.trek-bonus').length===2 && document.querySelector('.trek-tour-deck').textContent.includes('44 cards')`));
    await wait(`[...document.querySelectorAll('.trek-poster img,.trek-award-art img')].every(img => img.complete && img.naturalWidth > 0)`);
    const center = await run(`(()=>{const r=document.querySelector('.trek-board canvas').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    const first = await run('atlasPrint()[0]');
    await send('Input.dispatchMouseEvent',{type:'mouseWheel',...center,deltaX:0,deltaY:-200});
    await wait(`atlasPrint()[0].w > ${first.w*1.2}`);
    const zoomed = await run('atlasPrint()[0]');
    await send('Input.dispatchMouseEvent',{type:'mousePressed',...center,button:'left',buttons:1});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...center,x:center.x+45,buttons:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',...center,x:center.x+45,button:'left'});
    await wait(`atlasPrint()[0].x > ${zoomed.x+60}`);
    await click('.trek-camera [data-act=fit]');
    await wait(`atlasPrint()[0].w === ${first.w}`);
    await click('[data-act="players"][data-id="5"]');
    assert.equal(await run(`document.querySelectorAll('.trek-seat').length`), 5);
    for (const id of ['na', 'sa', 'eu', 'as', 'af']) { await select(id); await click('[data-act="route"]'); }
    assert.equal(await run(`document.querySelectorAll('[data-act="card"]').length`), 0);
    assert.match(await run(`document.querySelector('.trek-guide p[data-part="hint"]').textContent`), /Pass the screen/);
    assert.equal(await run(`document.querySelectorAll('.trek-pip.marked').length`), 0);
    await wait(`atlasText.has('P1 HERE')`);
    assert.equal(await run(`document.querySelector('[data-act="ping-self"]').hidden`), true);
    await click('.trek-guide [data-act="reveal"]');
    await wait(`atlasText.has('YOU') && pawnOrder.length===5`);
    const standing = await run(`(()=>{
      const c=document.querySelector('.trek-board canvas'), n=TrekkingMap.nodes.na;
      const badge=atlasText.get(1), tag=atlasText.get('YOU');
      return {order:pawnOrder,onStop:Math.abs(badge.x-c.width*n.x/TrekkingMap.width)<1,
        badgeAboveBase:badge.y<c.height*n.y/TrekkingMap.height-8, tagClear:tag.y<badge.y || Math.abs(tag.x-badge.x)>tag.w/2+12};
    })()`);
    assert.deepEqual(standing, { order: [3,1,4,5,2], onStop:true, badgeAboveBase:true, tagClear:true });
    const startingAt = 'At: North America Airport (North America)';
    assert.equal(await run(`document.querySelector('.trek-turn [data-part="selfPosition"]').textContent`), startingAt);
    assert.equal(await run(`document.querySelector('.trek-seat.active .trek-seat-position').textContent`), startingAt);
    // With reduced motion, the beacon is stationary but a self-ping still adds a brief bright ring.
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await wait(`matchMedia('(prefers-reduced-motion: reduce)').matches`);
    const pixels = `document.querySelector('.trek-board canvas').toDataURL()`;
    const afterPaint = js => run(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(${js}))))`);
    await afterPaint(`void (window.beforePing = ${pixels})`);
    const legalBefore = await run(`document.querySelector('#trek-stop').innerHTML`);
    await click('.trek-header [data-act="ping-self"]');
    assert.equal(await afterPaint(`${pixels} !== beforePing`), true);
    await wait(`${pixels} === beforePing`);
    assert.equal(await run(`document.querySelector('#trek-stop').innerHTML`), legalBefore);
    await send('Emulation.setEmulatedMedia', { features: [] });
    assert.match(await run(`document.querySelector('.trek-phases [aria-current]').textContent`), /Fly/);
    await click('.trek-guide [data-act="skip"]');
    assert.match(await run(`document.querySelector('.trek-phases [aria-current]').textContent`), /Move/);
    for (const lift of [37, 0]) {
      await run(`(()=>{const c=document.querySelector('#trekking-stage canvas'), r=c.getBoundingClientRect(), n=TrekkingMap.nodes.na;
        const {width:w,height:h}=TrekkingMap, s=Math.min(r.width/w,r.height/h);
        document.querySelector('.trek-notice').hidden=true;
        c.dispatchEvent(new MouseEvent('click',{clientX:r.x+(r.width-w*s)/2+n.x*s,clientY:r.y+(r.height-h*s)/2+(n.y-${lift})*s}));})()`);
      assert.match(await run(`document.querySelector('.trek-notice:not([hidden])')?.textContent`), /Select Trek cards/);
    }
    assert.equal(await run(`document.querySelectorAll('.trek-itinerary .trek-face').length`), 3);
    await click('[data-act="card"]');
    assert.match(await run(`document.querySelector('.trek-selection').textContent`), /Selected: \d+ legs? · \d+ reachable/);
    const goal = await run(`document.querySelector('#trek-stop').options[1].value`);
    await select(goal);
    assert.match(await run(`document.querySelector('.trek-mapkey').textContent`), /legs?: .* → /);
    await checkLayout(1280, 800, false, true);
    await run('atlasText.clear()'); await viewport(1440, 900);
    await checkLayout(1440, 900, false, true);
    await run('atlasText.clear()');
    await viewport(390, 844, true);
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    await wait(`innerWidth===390 && (${labels}) && atlasText.has('YOU')`);
    await checkLayout(390, 844, true);
    const mobilePrint = await run('atlasPrint()');
    const touch = (type,...touchPoints)=>send('Input.dispatchTouchEvent',{type,touchPoints});
    const spread = radius => [-1,1].map((side,id)=>({id,x:195+side*radius,y:422}));
    await run("document.querySelector('.trek-board canvas').scrollIntoView({block:'center',behavior:'instant'})");
    await touch('touchStart',...spread(40));
    await touch('touchMove',...spread(85));
    await touch('touchEnd');
    await wait(`atlasPrint()[0].w > ${mobilePrint[0].w*1.5}`);
    await click('.trek-camera [data-act=fit]');
    await wait(`atlasPrint()[0].w === ${mobilePrint[0].w}`);
    const point = await run(`(()=>{const c=document.querySelector('#trekking-stage canvas');c.scrollIntoView({block:'center',behavior:'instant'});
      const n=TrekkingMap.nodes[${JSON.stringify(goal)}], r=c.getBoundingClientRect();
      const {x,y}=atlasText.get(n.print.lines[0]);
      return {x:r.x+x*r.width/c.width, y:r.y+y*r.height/c.height};})()`);
    await run('void (window.travelSample=new Set())');
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(`document.querySelector('.trek-turn strong').textContent.includes('Choose an action')`);
    await wait('travelSample.size >= 3');
    await run('delete window.travelSample');
    assert.deepEqual(await afterPaint('atlasPrint()'), mobilePrint, 'the printed map is unchanged after tapping a label to move');
    assert.equal(await run(`(()=>{const n=TrekkingMap.nodes[${JSON.stringify(goal)}];return document.querySelector('.trek-seat.active .trek-seat-position').textContent === 'At: '+n.name+' ('+TrekkingMap.regions[n.region].name+')';})()`), true);
    assert.match(await run(`document.querySelector('.trek-phases [aria-current]').textContent`), /Take 1 Action/);
    await click('[data-act="index"]');
    assert.ok(await run(`document.querySelector('.trek-index').open && document.querySelector('.trek-index').textContent.includes('Sydney Opera House')`));
    await click('.trek-index form button');
    assert.equal(await run(`document.querySelectorAll('.trek-itinerary [aria-pressed="true"]').length`), 0);
    assert.match(await run(`document.querySelector('[data-part="hint"]').textContent`), /draw 2 Trek cards.*Tour.*Journey/);
    await click('[data-act="blind"]');
    assert.match(await run(`document.querySelector('[data-part="hint"]').textContent`), /Draw one more card/);
    assert.ok(await run(`Array.from(document.querySelectorAll('.trek-journey button, .trek-tour button')).every(b=>b.disabled)`));
    await click('[data-act="blind"]');
    assert.equal(await run(`document.querySelectorAll('[data-act="card"]').length`), 0);
    assert.ok(await run(`/Pass to Player 2/.test(document.querySelector('.trek-itinerary').textContent)`));
    await click('[data-act="help"]');
    assert.equal(await run(`document.querySelector('.trek-help').open`), true);
    await click('.trek-help form button'); await click('[data-act="exit"]');
    await wait(`!document.querySelector('#trekking-stage').firstChild`);
    await click('[data-room="create"]');
    assert.equal(await run(`document.querySelector('#room-players option[value="5"]').disabled`), true);
    const trekkingFive = await run(`(()=>{const g=document.querySelector('#room-game');g.value='trekking';g.dispatchEvent(new Event('change'));return !document.querySelector('#room-players option[value="5"]').disabled;})()`);
    assert.ok(trekkingFive);
    await run(`document.querySelector('#room-dialog').close()`);
    // Full five-seat broadcasts/reconnects are exercised in server.test.js. Use
    // two live tabs here to prove state updates reach the actual browser UI.
    const code = await run(`BoardGameMultiplayer.createRoom({game:'trekking',maxPlayers:2,playerName:'Ada'}).then(x=>x.code)`);
    const seat = await guest.run(`BoardGameMultiplayer.joinRoom({code:'${code}',playerName:'Bert'}).then(x=>x.seat)`);
    assert.equal(seat, 2);
    await wait(`document.querySelector('#trek-stop')?.options.length === 7`);
    await select('na'); await click('[data-act="route"]');
    await guest.wait(`document.querySelector('#trek-stop')?.options.length === 6`);
    await guest.run(`(()=>{const p=document.querySelector('#trek-stop');p.value='as';p.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('[data-act="route"]').click();})()`);
    await wait(`document.querySelectorAll('[data-act="card"]').length === 3`);
    await click('[data-act="skip"]');
    await wait(`document.querySelector('.trek-turn strong').textContent.includes('Plot your route')`);
    await click('[data-act="card"]');
    await click('[data-act="card"]:nth-child(2)');
    const [home, end] = await run(`(()=>{
      const canvas=document.querySelector('.trek-board canvas');
      canvas.scrollIntoView({block:'center',behavior:'instant'});
      const r=canvas.getBoundingClientRect();
      return ['na',document.querySelector('#trek-stop').options[1].value].map(id=>{
        const n=TrekkingMap.nodes[id];
        return {x:r.x+n.x*r.width/1440,y:r.y+n.y*r.height/836};
      });
    })()`);
    await touch('touchStart',home);
    await touch('touchMove',end);
    await wait(`document.querySelector('.trek-mapkey').textContent.includes('→')`);
    await touch('touchMove',home);
    await touch('touchEnd');
    assert.equal(await run(`document.querySelectorAll('.trek-hand [aria-pressed=true]').length`),2);
    await touch('touchStart',home);
    await touch('touchMove',end);
    await touch('touchEnd');
    await wait(`document.querySelector('.trek-turn strong').textContent.includes('Choose an action')`);
    await click('[data-act="blind"]');
    await wait(`document.querySelector('.trek-turn strong').textContent.includes('Draw one more')`);
    await click('[data-act="blind"]');
    await guest.wait(`document.querySelector('.trek-turn strong').textContent.includes('Bert · Optional flight')`);
    assert.equal(await guest.run(`document.querySelectorAll('[data-act="card"]').length`), 3);
    await wait(`document.querySelector('[data-act="ping-self"]').hidden`);
    assert.equal(await run(`document.querySelector('[data-part="otherPosition"]').textContent`), 'At: Asia Airport (Asia)');
    assert.equal(await guest.run(`document.querySelector('[data-act="ping-self"]').hidden`), false);
    assert.deepEqual(errors, []);
    await guest.click('[data-act="exit"]');
    await guest.wait(`!document.querySelector('#trekking-stage').firstChild && !!navigator.serviceWorker.controller`);
    assert.ok(await guest.run(`Promise.all(['map','rules','canvas','ui'].map(n=>caches.match('/trekking-'+n+'.js'))).then(files=>files.every(Boolean))`));
    assert.equal(await guest.run(`caches.keys().then(async ([key]) => (await (await caches.open(key)).keys())
      .filter(request => request.url.includes('/assets/trekking/') && request.url.endsWith('.webp')).length)`), 61);
    await guest.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await guest.send('Page.reload');
    await guest.wait(`!!globalThis.TrekkingUI && !!document.querySelector('[data-game="6"]')`);
    await guest.click('[data-game="6"]');
    await guest.wait(`document.querySelector('.trek-turn strong')?.textContent.includes('Choose an airport')`);
    await guest.wait(`[...document.querySelectorAll('.trek-poster img,.trek-award-art img')].every(img => img.complete && img.naturalWidth > 0)`);
    assert.ok(await guest.run(`(()=>{const atlas=new Image();atlas.src='/assets/trekking/atlas.webp';return atlas.decode().then(()=>atlas.naturalWidth===2880);})()`));
    // Banff's center sits under the projected neck of a Trekker at Yellowstone.
    // Clicking the printed marker must still select Banff, not Yellowstone.
    assert.equal(await run(`(async()=>{
      const canvas=document.createElement('canvas');
      canvas.style.cssText='position:fixed;left:0;top:0;width:720px;height:418px';
      document.body.append(canvas);
      let choice;
      const chart=TrekkingCanvas.mount(canvas,()=>{},id=>{choice=id;});
      const state=TrekkingRules.newTrekking(2,()=>.42);
      state.players[0].at='can'; state.players[1].at='yel';
      chart.update({state,own:true,reachable:new Map()});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const r=canvas.getBoundingClientRect(), n=TrekkingMap.nodes.ban;
      canvas.dispatchEvent(new MouseEvent('click',{clientX:r.x+n.x/2,clientY:r.y+n.y/2}));
      chart.destroy(); canvas.remove(); return choice;
    })()`), 'ban');
    // Sample every drawn line through hover, two actual moves, and the intervening turn change.
    const prints = await run(`(async()=>{
      const wrap=document.createElement('div'), canvas=document.createElement('canvas');
      wrap.className='trek-board'; wrap.append(canvas); document.body.append(wrap);
      canvas.style.cssText='position:fixed;left:0;top:0;width:720px;height:418px';
      let viewed;
      const chart=TrekkingCanvas.mount(canvas,id=>{viewed=id;},()=>{});
      const state=TrekkingRules.newTrekking(2,()=>.42);
      state.phase='move'; state.turnNumber=1;
      state.players[0].at='eif'; state.players[1].at='wal';
      state.players.forEach((p,i)=>{p.hand=[{id:'card'+i,color:'b',value:1}];});
      const redraw=()=>chart.update({state,own:true,reachable:state.phase==='move' ? TrekkingRules.routesFrom(state,state.turn,1) : new Map()});
      const after=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(atlasPrint(canvas)))));
      const act=action=>{
        const problem=TrekkingRules.trekkingAction(state,action);
        if(problem) throw Error(problem);
        redraw();
      };
      const hover=(x,y)=>{
        const r=canvas.getBoundingClientRect();
        canvas.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:r.x+x,clientY:r.y+y}));
      };
      try {
        redraw();
        const start=await after();
        const target=start.find(({line})=>line==='Sagrada');
        hover(target.x*720/canvas.width,target.y*418/canvas.height);
        const pointer=viewed, hovered=await after();
        act({kind:'move',to:'sag',cards:['card0'],path:['eif','sag']});
        const a=await after();
        act({kind:'draw',card:'blind'}); act({kind:'draw',card:'blind'});
        const handoff=await after();
        act({kind:'move',to:'fuj',cards:['card1'],path:['wal','fuj']});
        const b=await after();
        return {start,hovered,a,handoff,b,pointer,stops:state.players.map(p=>p.at)};
      } finally { chart.destroy(); wrap.remove(); }
    })()`);
    assert.equal(prints.pointer, 'sag');
    assert.deepEqual(prints.stops, ['sag','fuj']);
    assert.equal(new Set(prints.start.map(row=>row.id)).size, 54);
    assert.ok(prints.start.every(row=>Number.isFinite(row.x) && Number.isFinite(row.y)));
    for (const [point, snapshot] of Object.entries(prints).filter(([k]) => ['hovered', 'a', 'handoff', 'b'].includes(k))) {
      assert.deepEqual(snapshot, prints.start, `unchanged label coordinates at ${point}`);
    }
    assert.deepEqual(errors, []);
    // Deterministic payment cases without relying on the random market or hand.
    assert.deepEqual(await run(`(()=>{
      const root=document.createElement('div'); document.body.append(root);
      const state=TrekkingRules.newTrekking(2,()=>.42);
      state.phase='choose'; state.turnNumber=1; state.players[0].at='can'; state.players[1].at='as';
      state.tourMarket=['ban','can','mac','fuj']; state.journeys=['exchange','catch'];
      state.players[0].hand=[{id:'a',color:'y',value:1},{id:'b',color:'y',value:1}];
      const ui=TrekkingUI.mount(root);
      const ctx={state,notice:document.createElement('p'),seatDisplayName:i=>'Player '+i,rerender:()=>ui.update(ctx)};
      const click=q=>root.querySelector(q).click();
      ui.update(ctx); click('[data-act=reveal]');
      const shortage=root.querySelector('#tour-reason-can').textContent;
      state.players[0].hand.push({id:'c',color:'b',value:1}); state.revision++; ui.update(ctx);
      const instruction=root.querySelector('#tour-reason-can').textContent;
      click('[data-id=a]'); click('[data-id=b]');
      const pairReady=!root.querySelector('.trek-log [data-act=journey]').disabled && root.querySelector('.trek-pair-hint').textContent === 'Matching pair ready';
      click('[data-id=c]');
      const tourReady=!root.querySelector('[data-id=can]').disabled;
      const pairLocked=root.querySelector('[data-act=journey]').disabled;
      click('[data-id=c]'); click('[data-id=exchange]');
      const effect=root.querySelector('[data-part=hint]').textContent.startsWith('Effect 1 of 2');
      const cleared=root.querySelectorAll('.trek-hand [aria-pressed=true]').length===0;
      ui.destroy(); root.remove();
      return {shortage,instruction,pairReady,tourReady,pairLocked,effect,cleared};
    })()`), { shortage: 'Need 1 Water', instruction: 'Select 3 matching icons', pairReady: true, tourReady: true, pairLocked: true, effect: true, cleared: true });
  } finally {
    for (const t of tabs) t.close();
    if (chromium.exitCode === null) chromium.kill();
    await stopped;
    for (const ws of app.wss.clients) ws.terminate();
    await new Promise(resolve => app.wss.close(() => app.server.close(resolve)));
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
