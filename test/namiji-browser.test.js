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

    // Inspect the previous player's public rack after the turn advances.
    // Place a Net vertically as a single token. Player 1 will steer Neutral after Player 2.
    await host.click('#namiji-stage [data-act="sail"][data-stop="14"]');
    await host.click('#namiji-stage [data-act="rotate"]');
    await host.click('#namiji-stage [data-act="rack-cell"][data-row="0"][data-col="0"]');
    await host.click('#namiji-stage [data-act="view-seat"][data-seat="0"]');
    assert.equal(await host.run(`document.querySelectorAll('#namiji-stage .namiji-cell.has-fish[data-col="0"]').length`), 2);
    await host.wait(`document.querySelector('#namiji-stage [data-part="status"]').textContent.includes('Player 2')`);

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
      const main = stage.querySelector('.namiji-main').getBoundingClientRect();
      const bottom = stage.querySelector('.namiji-bottom').getBoundingClientRect();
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
    await host.wait(`document.querySelector('#namiji-stage [data-part="action-title"]')?.textContent.includes('Chart Your Course')`);
    await guest.wait(`document.querySelector('#namiji-stage [data-part="status"]')?.textContent.includes('Hana')`);

    // Host sails to Sacred Rock and picks a secret card
    await host.click('#namiji-stage [data-act="sail"][data-stop="8"]');
    await host.wait(`document.querySelectorAll('#namiji-stage [data-act="pick-sacred"]').length === 2`);
    const secretTitle = await host.run(`document.querySelector('#namiji-stage [data-act="pick-sacred"] strong').textContent.replace('⛩ ', '').trim()`);
    // Guest cannot see offered cards in DOM
    assert.equal(await guest.run(`document.querySelectorAll('#namiji-stage [data-act="pick-sacred"]').length`), 0);
    await host.click('#namiji-stage [data-act="pick-sacred"]');
    await guest.wait(`document.querySelector('#namiji-stage [data-part="action-title"]')?.textContent.includes('Chart Your Course')`);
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
