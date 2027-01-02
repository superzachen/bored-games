// Opt in with CHROMIUM_BIN=/path/to/chromium npm test. No browser package required.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { spawn } = require('node:child_process');
const { until, openTab } = require('./chromium.cjs');
const { setTimeout: delay } = require('node:timers/promises');
const { createAppServer } = require('../server.js');

test(
  'Chromium: Monopoly responsive board, pointer inspection, zoom and bounded pan',
  {
    skip: !process.env.CHROMIUM_BIN,
    timeout: 30_000,
  },
  async () => {
    const app = createAppServer();
    await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${app.server.address().port}`;
    const dir = await mkdtemp(join(tmpdir(), 'bored-games-tycoon-'));
    const chromium = spawn(
      process.env.CHROMIUM_BIN,
      [
        '--headless',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--remote-debugging-port=0',
        `--user-data-dir=${dir}`,
        'about:blank',
      ],
      { stdio: 'ignore' },
    );
    const stopped = new Promise(resolve => {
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

      const tab = await openTab('http://127.0.0.1:' + port, url, errors);
      tabs.push(tab);
      const { send, run, wait } = tab;
      const frame = () => run('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
      const resize = async (width, height) => {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
        await frame();
      };
      const mouse = (type, x, y, params = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...params });
      const choose = async label => {
        await run(`[...canvas.children].find(b=>b.textContent===${JSON.stringify(label)}).click()`);
        await frame();
      };
      await resize(1440, 900);
      // Seed a late-game table through the scene boundary, not the rules.
      await run(`window.canvas=document.querySelector('#game-canvas');
      const create=TycoonUI.create;
      TycoonUI.create=()=>{
        const scene=create(), sync=scene.sync, paint=scene.paint;
        scene.paint=(ui,...args)=>{
          const hit=ui.hit;
          window.tiles=[];
          ui.hit=(r,label,...rest)=>{
            if(label.startsWith('Inspect ')) tiles.push(r);
            hit(r,label,...rest);
          };
          try { paint(ui,...args); } finally { ui.hit=hit; }
        };
        scene.sync=(ctx,ui)=>{
          const s=window.position=ctx.state;
          if(s.phase==='lobby'){
            Object.assign(s,TycoonRules.newTycoon(4,{phase:'roll'}));
            s.players.forEach((p,i)=>p.token=['cat','rocket','hat','crown'][i]);
            for(const i of [1,3,11,13,14]) s.owners[i]=0;
            s.houses[11]=5; s.houses[13]=4; s.houses[14]=4;
          }
          sync(ctx,ui);
        };
        return scene;
      }`);
      await tab.click('[data-game="4"]');
      await wait('canvas.textContent.includes("Roll dice")');
      await frame();
      for (const [width, height] of [
        [1440, 900],
        [1280, 720],
        [390, 844],
      ]) {
        await resize(width, height);
        const [corner, left, top] = await run('[tiles[0],tiles[1],tiles[11]]');
        const side = width < 600 ? width - 16 : height - 61;
        const near = (a, b) => assert.ok(Math.abs(a - b) < .01, a + ' vs ' + b);
        near(corner.w, corner.h);
        near(2 * corner.w + 9 * top.w, side);
        near(2 * corner.h + 9 * left.h, side);
        near(top.h / top.w, 1.55);
        near(left.w / left.h, 1.55);
        for (const label of ['Deeds', 'Trade', 'Players', 'Log']) {
          await choose(label);
          assert.equal(await run('canvas.textContent.includes("Inspect ")'), false);
          await choose('Back');
        }
        assert.deepEqual(await run('[canvas.clientWidth,canvas.clientHeight,document.documentElement.scrollWidth]'), [
          width,
          height,
          width,
        ]);
        assert.equal(await run('[...canvas.children].filter(b=>b.textContent.startsWith("Inspect ")).length'), 40);
      }
      // A two-finger gesture must zoom without activating a tile.
      const touch = (type, xs) =>
        send('Input.dispatchTouchEvent', {
          type,
          touchPoints: xs.map((x, id) => ({ id, x, y: 200 })),
        });
      await touch('touchStart', [155, 235]);
      await touch('touchMove', [85, 305]);
      await touch('touchEnd', []);
      await wait('canvas.textContent.includes("Fit") && !canvas.textContent.includes("Inspect Pass Go")');
      await choose('Fit');
      await wait('canvas.textContent.includes("Inspect Pass Go")');
      await delay(180);
      await resize(1440, 900);
      const count = () => run('[...canvas.children].filter(b=>b.textContent.startsWith("Inspect ")).length');
      await mouse('mouseMoved', 285, 738);
      await frame();
      const click = async (x, y) => {
        for (const type of ['mousePressed', 'mouseReleased']) await mouse(type, x, y, { button: 'left', clickCount: 1 });
        await frame();
      };
      // Probe the inner part of each deeper edge and the enlarged GO corner.
      for (const [x, y, index] of [[285, 738, 1], [331, 155, 11], [918, 206, 21], [870, 790, 31], [285, 790, 0]]) {
        await click(x, y);
        assert.equal(await run('canvas.nextElementSibling.textContent'), await run('TycoonRules.TYCOON_BOARD[' + index + '].name'));
        await choose('Back');
      }
      await wait('canvas.textContent.includes("Me")');
      await choose('Me');
      await wait('!canvas.textContent.includes("Inspect Jail ·")');
      assert.ok((await count()) < 40);
      await choose('Fit');
      await wait('canvas.textContent.includes("Inspect Jail ·")');
      await delay(180);
      await mouse('mouseWheel', 220, 85, { deltaX: 0, deltaY: -500 });
      await wait('!canvas.textContent.includes("Inspect Pass Go")');
      await frame();
      await delay(220);
      assert.equal(await run('canvas.textContent.includes("Inspect Jail ·")'), true);
      await mouse('mousePressed', 850, 700, { button: 'left' });
      for (let i = 1; i <= 3; i++) await mouse('mouseMoved', 850 - i * 220, 700 - i * 180, { buttons: 1 });
      await mouse('mouseReleased', 190, 160, { button: 'left' });
      await frame();
      assert.equal(await run('canvas.textContent.includes("Inspect Jail ·")'), false);
      await choose('Fit');
      await wait('[...canvas.children].filter(b=>b.textContent.startsWith("Inspect ")).length===40');
      assert.equal(await count(), 40);
      // Roll 3+4 onto Chance and draw Advance to Monaco (index 13 of 16).
      await run('window.savedRandom=Math.random; window.roll=[.35,.52,.82]; Math.random=()=>roll.shift()??.82');
      await choose('Roll dice');
      await run('Math.random=savedRandom');
      assert.deepEqual(await run('[position.lastMove.to,position.players[0].pos]'), [7, 39]);
      await wait('canvas.textContent.includes("Dismiss")');
      await choose('Dismiss');
      await choose('Buy $400');
      assert.deepEqual(await run('[position.owners[39],position.players[0].cash]'), [0, 1100]);
      await choose('End turn');
      assert.equal(await run('position.turn'), 1);
      assert.deepEqual(errors, [], `Browser errors encountered: ${errors.join('; ')}`);
    } finally {
      for (const t of tabs) t.close();
      if (chromium.exitCode === null) chromium.kill();
      await stopped;
      for (const ws of app.wss.clients) ws.terminate();
      await new Promise(resolve => app.wss.close(() => app.server.close(resolve)));
      await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  },
);
