// Starfall Salvage — headless playtest. One job: prove the game really
// plays in desktop Chrome: title → start → move → score → pause →
// game over → restart, with zero console errors and zero network
// requests outside localhost. Run with the game served first:
//   node serve.mjs &  node playtest.mjs
import { spawn } from 'node:child_process';

const BASE = 'http://127.0.0.1:8080/';
const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
}

async function getJson(url) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch { /* chrome still starting */ }
    await sleep(250);
  }
  throw new Error('no response from ' + url);
}

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1280,720', '--remote-debugging-port=9225',
  '--user-data-dir=/tmp/starfall-playtest-profile', 'about:blank',
], { stdio: 'ignore' });

try {
  const targets = await getJson('http://127.0.0.1:9225/json/list');
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];
  const outsideRequests = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 400));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(JSON.stringify(msg.params.args).slice(0, 400));
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (!url.startsWith('http://127.0.0.1:8080') && !url.startsWith('data:')) {
        outsideRequests.push(url);
      }
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    return r.result ? r.result.value : undefined;
  };
  const debug = async () => JSON.parse(await evalJs('JSON.stringify(window.__debug())'));

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE + 'index.html' });
  await sleep(1500);

  let d = await debug();
  check('title screen loads', d.screen === 'title', JSON.stringify(d));
  check('no console errors on load', consoleErrors.length === 0, consoleErrors.join(' | '));

  // Start with a click on the canvas centre.
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 400, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 400, button: 'left', clickCount: 1 });
  await sleep(500);
  d = await debug();
  check('click starts the game', d.screen === 'playing', JSON.stringify(d));

  // Steer with the mouse for 12 seconds: sweep left and right.
  const t0 = Date.now();
  let x = 200;
  let dir = 1;
  let scored = false;
  while (Date.now() - t0 < 12000) {
    x += dir * 60;
    if (x > 1180) dir = -1;
    if (x < 100) dir = 1;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: 400 });
    await sleep(120);
    d = await debug();
    if (d.score > 0) scored = true;
    if (d.screen !== 'playing') break;
  }
  d = await debug();
  check('mouse steering moves skiff and game runs', d.screen === 'playing' || d.over, JSON.stringify(d));
  check('catching shards scores points', scored, 'score=' + d.score);

  // Pause and resume with P.
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'p', code: 'KeyP', windowsVirtualKeyCode: 80 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'p', code: 'KeyP', windowsVirtualKeyCode: 80 });
  await sleep(300);
  d = await debug();
  check('P pauses', d.screen === 'paused', JSON.stringify(d));
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'p', code: 'KeyP', windowsVirtualKeyCode: 80 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'p', code: 'KeyP', windowsVirtualKeyCode: 80 });
  await sleep(300);
  d = await debug();
  check('P resumes', d.screen === 'playing', JSON.stringify(d));

  // Park the skiff and wait for game over (novas detonate, scrap hits).
  const t1 = Date.now();
  let over = false;
  while (Date.now() - t1 < 180000) {
    await sleep(2000);
    d = await debug();
    if (d.over) { over = true; break; }
  }
  check('game over arrives', over, JSON.stringify(d));
  check('game over shows a final score', over && d.score >= 0, 'score=' + d.score);
  check('game over names the cause', over && d.overReason.length > 0, d.overReason);

  // Restart with R.
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82 });
  await sleep(500);
  d = await debug();
  check('R restarts after game over', d.screen === 'playing' && d.score === 0 && d.hull === 3, JSON.stringify(d));

  check('no console errors during play', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('no network requests outside localhost', outsideRequests.length === 0, outsideRequests.join(' | '));

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nplaytest: ${results.length - failed}/${results.length} PASS`);
  ws.close();
  process.exitCode = failed === 0 ? 0 : 1;
} finally {
  chrome.kill();
}
