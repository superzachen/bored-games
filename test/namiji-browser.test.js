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

async function openTab(debugUrl, url, errors) {
  const { webSocketDebuggerUrl } = await (await fetch(`${debugUrl}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(webSocketDebuggerUrl);
  await once(socket, 'open');
  let sequence = 0;
  const pending = new Map();
  socket.on('message', (raw) => {
    const data = JSON.parse(raw);
    if (data.id) {
      const [resolve, reject] = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(Error(data.error.message));
      else resolve(data.result);
    } else if (data.method === 'Runtime.exceptionThrown') {
      errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
    } else if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
      errors.push(data.params.args.map(arg => arg.value ?? arg.description).join(' '));
    } else if (data.method === 'Network.responseReceived' && data.params.response.status >= 400 && data.params.response.url.startsWith(url)) {
      errors.push(`${data.params.response.status} ${data.params.response.url}`);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++sequence, [resolve, reject]);
    socket.send(JSON.stringify({ id: sequence, method, params }));
  });
  const run = async (expression) => {
    const value = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (value.exceptionDetails) throw Error(value.exceptionDetails.exception?.description || value.exceptionDetails.text);
    return value.result.value;
  };
  const wait = (expression) => until(() => run(expression), expression);
  const click = (selector) => run(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Page.navigate', { url });
  await wait('!!globalThis.BoardGameMultiplayer && !!globalThis.NamijiUI');
  return { run, wait, click, send, close: () => socket.close() };
}

test('Chromium: Namiji desktop/mobile layout, local pass-and-play handoff, rack placement, Rules modal, and live sync', {
  skip: !process.env.CHROMIUM_BIN && 'Set CHROMIUM_BIN to run the browser smoke test',
  timeout: 30_000,
}, async () => {
  const app = createAppServer();
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const dir = await mkdtemp(join(tmpdir(), 'bored-games-namiji-'));
  const chromium = spawn(
    process.env.CHROMIUM_BIN,
    ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'],
    { stdio: 'ignore' },
  );
  const stopped = new Promise((resolve) => {
    chromium.once('error', resolve);
    chromium.once('exit', () => resolve(null));
  });
  const tabs = [];
  const errors = [];
  try {
    const port = await until(async () => {
      if (!chromium.pid) throw await stopped;
      try {
        return (await readFile(join(dir, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
      } catch {
        return null;
      }
    }, 'Chromium debugging port');

    for (let i = 0; i < 2; i++) tabs.push(await openTab(`http://127.0.0.1:${port}`, url, errors));
    const [host, guest] = tabs;
    const viewport = (t, width, height, mobile = false) => t.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile });

    // 1. Desktop single-viewport check (1440x900)
    await viewport(host, 1440, 900);
    await host.run('window.savedRandom = Math.random; Math.random = () => 0.999');
    await host.click('[data-game="7"]');
    await host.run('Math.random = window.savedRandom');
    await host.wait(`!document.querySelector('#namiji-stage').hidden && document.querySelector('#namiji-stage canvas')?.width > 0`);

    const desktopMetrics = await host.run(`(() => {
      const stage = document.querySelector('#namiji-stage');
      const shell = stage.querySelector('.namiji-shell').getBoundingClientRect();
      const canvas = stage.querySelector('.namiji-canvas').getBoundingClientRect();
      const rack = stage.querySelector('.namiji-rack-grid').getBoundingClientRect();
      return {
        stageOverflowY: stage.scrollHeight - stage.clientHeight,
        shellBottom: shell.bottom,
        canvasRatio: canvas.width / canvas.height,
        canvasW: canvas.width,
        rackCells: stage.querySelectorAll('.namiji-cell').length,
        offeringSlots: stage.querySelectorAll('.namiji-offering-slot.is-filled').length,
        rackBottom: rack.bottom,
      };
    })()`);
    assert.ok(desktopMetrics.stageOverflowY <= 2, `Desktop stage should fit in one viewport (overflow=${desktopMetrics.stageOverflowY})`);
    assert.ok(desktopMetrics.shellBottom <= 902, `Shell bottom ${desktopMetrics.shellBottom} exceeds 900px`);
    assert.ok(Math.abs(desktopMetrics.canvasRatio - 1) < 0.04, `Unexpected canvas ratio ${desktopMetrics.canvasRatio}`);
    assert.equal(desktopMetrics.rackCells, 12);
    assert.equal(desktopMetrics.offeringSlots, 4);

    // 2. Open and close Rules modal
    await host.click('#namiji-stage [data-act="open-rules"]');
    assert.equal(await host.run(`document.querySelector('#namiji-stage [data-part="rules-modal"]').hidden`), false);
    await host.click('#namiji-stage [data-act="close-rules"]');
    assert.equal(await host.run(`document.querySelector('#namiji-stage [data-part="rules-modal"]').hidden`), true);

    // Compact layouts use the dialog as their sole scroll surface.
    const compact = async (width, height) => {
      await viewport(host, width, height, width < 960);
      await host.wait(`innerWidth === ${width} && innerHeight === ${height}`);
      const metrics = await host.run(`(() => {
        const stage = document.querySelector('#namiji-stage');
        const canvas = stage.querySelector('canvas');
        const rect = canvas.getBoundingClientRect();
        const targets = [...stage.querySelectorAll('button, select')].filter(el => el.offsetWidth);
        return {
          overflow: Math.max(stage.scrollWidth-stage.clientWidth, stage.parentElement.scrollWidth-stage.parentElement.clientWidth),
          board: rect.width, square: Math.abs(rect.width-rect.height),
          clipped: targets.filter(el => el.scrollWidth > el.clientWidth+1 || el.offsetHeight < 40 || el.offsetWidth < 40)
            .map(el => el.outerHTML.slice(0,120)),
          nested: [...stage.querySelectorAll('.namiji-action-body,.namiji-roster,.namiji-secrets')]
            .some(el => el.scrollHeight > el.clientHeight+1),
          action: stage.querySelector('.namiji-action-panel').getBoundingClientRect().top,
          boardBottom: rect.bottom,
        };
      })()`);
      assert.ok(metrics.overflow <= 0 && metrics.square < 1, JSON.stringify(metrics));
      assert.ok(metrics.board >= Math.min(width-24, 530), JSON.stringify(metrics));
      assert.deepEqual(metrics.clipped, [], 'Tap targets at ' + width);
      assert.equal(metrics.nested, false);
      if (width < 960) assert.ok(metrics.action >= metrics.boardBottom);
    };
    for (const [w,h] of [[1280,720],[1024,768],[768,1024],[390,844],[360,740]]) await compact(w,h);
    const clickAct = act => host.click('#namiji-stage [data-act="' + act + '"]');
    await clickAct('menu');
    await compact(360,740);
    await clickAct('menu');
    for (const key of ['roster','pano','secrets','log']) {
      const selector = '#namiji-stage [data-panel="' + key + '"]';
      await host.click(selector);
      assert.equal(await host.run(`document.querySelectorAll('#namiji-stage .is-expanded').length`),1);
      await compact(360,740);
      await host.click(selector);
    }
    await clickAct('picker');
    await compact(360,740);
    await clickAct('picker');
    await host.run("document.querySelector('#namiji-stage').closest('dialog').scrollTop = 0");
    const camera = async view => {
      await host.click('#namiji-stage [data-view="' + view + '"]');
      await delay(230);
    };
    const zoom = () => host.run("Number(document.querySelector('.namiji-canvas').dataset.zoom)");
    await camera('boat');
    assert.ok(await zoom() >= 2);
    await camera('out');
    assert.ok(await zoom() < 2);
    await camera('in');
    await camera('fit');
    assert.equal(await zoom(),1);

    const boardRect = () => host.run("document.querySelector('.namiji-canvas').getBoundingClientRect().toJSON()");
    const phone = await boardRect();
    const x = phone.x + phone.width/2, y = phone.y + phone.height/2;
    await host.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
    const touch = (type, points) => host.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    const phoneBoat = {x:phone.left+phone.width*.907,y:phone.top+phone.height*.141};
    const shrine = {x:phone.left+phone.width*.478,y:phone.top+phone.height*.071};
    await touch('touchStart',[phoneBoat]);
    await touch('touchMove',[shrine]);
    await host.wait("document.querySelector('.namiji-helm').textContent.includes('Sacred Rock')");
    await touch('touchMove',[phoneBoat]);
    await touch('touchEnd',[]);
    await touch('touchStart',[{x:x-35,y},{x:x+35,y}]);
    await touch('touchMove',[{x:x-80,y},{x:x+80,y}]);
    await touch('touchEnd',[]);
    assert.ok(await zoom() > 1);
    await camera('fit');
    await host.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await compact(1024,768);
    await delay(100);
    const rect = await boardRect();
    const mouse = (type, opts) => host.send('Input.dispatchMouseEvent',{
      type, x:rect.left+rect.width/2, y:rect.top+rect.height/2, ...opts
    });
    await mouse('mouseWheel',{deltaX:0,deltaY:-1000});
    await host.wait("document.querySelector('.namiji-canvas').dataset.zoom === '2.60'");
    await delay(250);
    // Drag to the upper-left limit. A drag must not dispatch a sail.
    const start = { x:rect.left+10, y:rect.top+10, button:'left',buttons:1 };
    const end = { x:rect.right-10, y:rect.bottom-10, button:'left' };
    await mouse('mousePressed',start);
    await mouse('mouseMoved',{...end,buttons:1});
    await mouse('mouseReleased',end);
    // Select Net #14 using its transformed center, not the destination button.
    const net = await host.run('NamijiCanvas.buildStopCoords(NamijiRules.ROUTE,false)[14]');
    const point = {x:rect.left+rect.width*net.x*2.6/1000,y:rect.top+rect.height*net.y*2.6/1000,button:'left'};
    await mouse('mousePressed',{...point,buttons:1});
    await mouse('mouseReleased',point);
    await host.wait("!!document.querySelector('#namiji-stage [data-act=rotate]')");
    await compact(360,740);
    await camera('fit');
    await clickAct('rotate');
    await host.click('#namiji-stage [data-act="rack-cell"][data-row="0"][data-col="0"]');
    await host.click('#namiji-stage [data-panel="roster"]');
    await host.click('#namiji-stage [data-act="view-seat"][data-seat="0"]');
    assert.equal(await host.run(`document.querySelectorAll('#namiji-stage .namiji-cell.has-fish[data-col="0"]').length`), 2);
    await host.wait(`document.querySelector('#namiji-stage [data-part="status"]').textContent.includes('Player 2')`);
    await clickAct('picker');

    // Player 2 chooses privately before handing off to Player 1.
    await host.click('#namiji-stage [data-act="sail"][data-stop="8"]');
    await host.wait(`document.querySelectorAll('#namiji-stage [data-act="pick-sacred"]').length === 2`);
    const privateTitles = await host.run(`Array.from(document.querySelectorAll('#namiji-stage [data-act="pick-sacred"] strong'), el => el.textContent.replace('⛩ ', '').trim())`);
    await host.click('#namiji-stage [data-act="pick-sacred"]');
    await host.wait(`!document.querySelector('#namiji-stage [data-part="handoff"]').hidden`);
    const handoffText = await host.run(`document.querySelector('#namiji-stage').textContent`);
    for (const title of privateTitles) assert.ok(!handoffText.includes(title));
    await host.click('#namiji-stage [data-act="reveal-turn"]');
    assert.equal(await host.run(`document.querySelector('#namiji-stage [data-part="handoff"]').hidden`), true);

    // 4. Mobile responsive layout check (390x844)
    await viewport(host, 390, 844, true);
    await host.wait(`innerWidth === 390 && innerHeight === 844`);
    const mobileMetrics = await host.run(`(() => {
      const stage = document.querySelector('#namiji-stage');
      const main = stage.querySelector('.namiji-action-panel').getBoundingClientRect();
      const bottom = stage.querySelector('.namiji-rack-panel').getBoundingClientRect();
      const canvas = stage.querySelector('.namiji-canvas').getBoundingClientRect();
      return {
        horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
        canvasWidth: canvas.width,
        stackedBottom: bottom.top >= main.bottom - 2,
      };
    })()`);
    assert.ok(mobileMetrics.horizontalOverflow <= 2, `Mobile horizontal overflow: ${mobileMetrics.horizontalOverflow}`);
    assert.ok(mobileMetrics.canvasWidth > 320 && mobileMetrics.canvasWidth <= 390);
    assert.equal(mobileMetrics.stackedBottom, true);

    // Exit local game cleanly
    await host.click('#namiji-stage [data-act="exit"]');
    await host.wait(`!document.querySelector('#namiji-stage').firstChild`);

    // 5. Live 2-tab online multiplayer sync + Sacred Rock privacy
    await viewport(host, 1280, 800);
    await viewport(guest, 1280, 800);
    const code = await host.run(`BoardGameMultiplayer.createRoom({ game: 'namiji', maxPlayers: 2, playerName: 'Hana' }).then(x => x.code)`);
    const state = app.rooms.get(code).state;
    state.players[0].slot = 2;
    state.players[1].slot = 1;
    state.neutral.slot = 0;
    state.turn = 0;
    state.movingNeutral = false;
    await guest.run(`BoardGameMultiplayer.joinRoom({ code: ${JSON.stringify(code)}, playerName: 'Kenji' })`);
    await host.wait(`document.querySelector('#namiji-stage [data-part="action-title"]')?.textContent.includes('Your Helm')`);
    await guest.wait(`document.querySelector('#namiji-stage [data-part="status"]')?.textContent.includes('Hana')`);

    // Grab the last boat at the starting port and sail to Sacred Rock.
    assert.equal(await host.run("document.querySelector('.namiji-stop-list').offsetHeight"), 0);
    const board = await boardRect();
    const at = ({x,y}) => ({x:board.left+board.width*x/1000,y:board.top+board.height*y/1000,button:'left'});
    const sacred = at(await host.run('NamijiCanvas.buildStopCoords(NamijiRules.ROUTE,false)[8]'));
    const origin = at({x:907,y:141});
    await mouse('mouseMoved',sacred);
    await host.wait("document.querySelector('.namiji-helm').textContent.includes('Sacred Rock')");
    await mouse('mousePressed',{...origin,buttons:1});
    await mouse('mouseMoved',{...sacred,buttons:1});
    await mouse('mouseMoved',{...origin,buttons:1});
    await mouse('mouseReleased',origin);
    await delay(260);
    assert.equal(state.players[0].stop,0,'returning to port cancels a drag');
    await mouse('mousePressed',{...origin,buttons:1});
    await mouse('mouseMoved',{...sacred,buttons:1});
    await host.wait("document.querySelector('.namiji-helm').textContent.includes('Sacred Rock')");
    assert.equal(await host.run("document.querySelector('.namiji-canvas').style.cursor"), 'grabbing');
    await mouse('mouseReleased',sacred);
    await until(() => state.players[0].stop === 8, 'drag commits stop 8');
    await host.wait(`document.querySelectorAll('#namiji-stage [data-act="pick-sacred"]').length === 2`);
    const secretTitle = await host.run(`document.querySelector('#namiji-stage [data-act="pick-sacred"] strong').textContent.replace('⛩ ', '').trim()`);
    // Guest cannot see offered cards in DOM
    assert.equal(await guest.run(`document.querySelectorAll('#namiji-stage [data-act="pick-sacred"]').length`), 0);
    await host.click('#namiji-stage [data-act="pick-sacred"]');
    await guest.wait(`document.querySelector('#namiji-stage [data-part="action-title"]')?.textContent.includes('Your Helm')`);
    // Host sees their secret card; Guest does NOT see the secret card title anywhere in #namiji-stage!
    assert.equal(await host.run(`document.querySelector('#namiji-stage').textContent.includes(${JSON.stringify(secretTitle)})`), true);
    assert.equal(await guest.run(`document.querySelector('#namiji-stage').textContent.includes(${JSON.stringify(secretTitle)})`), false);

    assert.deepEqual(errors, [], `Browser errors encountered: ${errors.join('; ')}`);
  } finally {
    for (const t of tabs) t.close();
    if (chromium.exitCode === null) chromium.kill();
    await stopped;
    for (const ws of app.wss.clients) ws.terminate();
    await new Promise((resolve) => app.wss.close(() => app.server.close(resolve)));
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
