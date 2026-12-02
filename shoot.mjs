// Starfall Salvage — screenshot driver. One job: drive local headless
// Chrome over CDP, open each scene in shots.json, wait until the game
// raises window.__shotReady, and save a real render as a JPEG.
// Run with the game served first:  node serve.mjs &  node shoot.mjs
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const REPO = new URL('./', import.meta.url).pathname;
const SHOTS = JSON.parse(readFileSync(REPO + 'shots.json', 'utf8'));
const BASE = 'http://127.0.0.1:8080/';
const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  '--window-size=1280,720',
  '--remote-debugging-port=9224',
  '--user-data-dir=/tmp/starfall-chrome-profile',
  'about:blank',
], { stdio: 'ignore' });

try {
  const targets = await getJson('http://127.0.0.1:9224/json/list');
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];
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
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send('Runtime.enable');
  await send('Page.enable');

  for (const shot of SHOTS) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 720, deviceScaleFactor: 1, mobile: false,
    });
    await send('Page.navigate', { url: BASE + 'index.html' + shot.query });
    let ready = false;
    let state = '';
    for (let i = 0; i < 60; i++) {
      await sleep(250);
      const r = await send('Runtime.evaluate', {
        expression: 'JSON.stringify({ready: !!window.__shotReady, score: (window.__debug && window.__debug()) || null})',
        returnByValue: true,
      });
      if (r.result && r.result.value) {
        const parsed = JSON.parse(r.result.value);
        state = JSON.stringify(parsed.score);
        if (parsed.ready) { ready = true; break; }
      }
    }
    if (!ready) console.log('WARN shot not ready:', shot.name);
    await sleep(150);
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    const out = REPO + 'screenshots/' + shot.name;
    writeFileSync(out, Buffer.from(data, 'base64'));
    console.log('saved', shot.name, 'ready=' + ready, 'state=' + state);
  }
  console.log('console errors:', consoleErrors.length ? consoleErrors : 'none');
  ws.close();
} finally {
  chrome.kill();
}
