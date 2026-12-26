// Drives an installed Chrome, Edge or Chromium through a pipe, to see a page the way a visitor does. No dependencies.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browser } from '../visibility/crawl.mjs';

export const hasBrowser = () => Boolean(browser());
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const atMost = (ms) => new Promise((r) => { setTimeout(r, ms).unref(); });

export async function launch() {
  const exe = browser(); if (!exe) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcvance-browser-'));
  const p = spawn(exe, ['--headless', '--remote-debugging-pipe', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--mute-audio', '--hide-scrollbars', `--user-data-dir=${dir}`, ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const [, , , input, output] = p.stdio; let n = 0; let rest = Buffer.alloc(0); let dead = null; const open = new Map(); const listeners = new Set();
  const end = (why) => { dead ??= new Error(why); for (const { no } of open.values()) no(dead); open.clear(); };
  const gone = new Promise((ok) => { p.on('exit', ok); p.on('error', ok); }); p.on('error', (e) => end(e.message)); p.on('exit', () => end('The browser closed')); input.on('error', () => {}); output.on('error', () => {});
  output.on('data', (b) => {
    rest = Buffer.concat([rest, b]); let i;
    while ((i = rest.indexOf(0)) >= 0) { let m; try { m = JSON.parse(rest.subarray(0, i).toString('utf8')); } catch { m = {}; } rest = rest.subarray(i + 1); if (m.id && open.has(m.id)) { const w = open.get(m.id); open.delete(m.id); clearTimeout(w.t); if (m.error) w.no(new Error(m.error.message)); else w.yes(m.result); } else if (m.method) for (const f of listeners) f(m); }
  });
  const send = (method, params = {}, sessionId, ms = 30_000) => new Promise((yes, no) => { if (dead) return no(dead); const id = ++n; const t = setTimeout(() => { open.delete(id); no(new Error(`The browser did not answer (${method})`)); }, ms); open.set(id, { yes, no, t }); input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`); });
  const close = async () => { await Promise.race([send('Browser.close').catch(() => {}), atMost(3000)]); await Promise.race([gone, atMost(1000)]); p.kill('SIGKILL'); await wait(100); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* a left over folder in the system's temp must not cost a finished check */ } };

  async function page({ width = 1280, height = 900, phone = false, calm = false, slow = false, scale = 1 } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
    const c = (m, a, ms) => send(m, a, s, ms); let errors = []; let requests = new Map(); let loaded = null; let last = 0;
    const hear = (m) => {
      if (m.sessionId !== s) return; const a = m.params; last = Date.now();
      if (m.method === 'Page.loadEventFired') loaded?.();
      if (m.method === 'Runtime.exceptionThrown') errors.push({ kind: 'script', text: (a.exceptionDetails.exception?.description ?? a.exceptionDetails.text ?? '').split('\n')[0].slice(0, 200) });
      if (m.method === 'Network.requestWillBeSent') requests.set(a.requestId, { url: a.request.url, bytes: 0, type: a.type });
      if (m.method === 'Network.responseReceived') { const r = requests.get(a.requestId); if (r) r.status = a.response.status; }
      if (m.method === 'Network.loadingFinished') { const r = requests.get(a.requestId); if (r) r.bytes = a.encodedDataLength; }
      if (m.method === 'Network.loadingFailed') { const r = requests.get(a.requestId); if (r && !a.canceled && a.errorText !== 'net::ERR_ABORTED') r.failed = a.errorText; }
      if (m.method === 'Page.javascriptDialogOpening') c('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
    };
    listeners.add(hear); await Promise.all(['Page', 'Runtime', 'Network'].map((d) => c(`${d}.enable`)));
    const size = (w, h, mobile = phone) => c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile });
    await size(width, height); if (calm) await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    // An ordinary phone on an ordinary mobile line, the same numbers Google's Lighthouse uses.
    if (slow) { await c('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1_638_400 / 8, uploadThroughput: 750_000 / 8 }); await c('Emulation.setCPUThrottlingRate', { rate: 4 }); }
    const evaluate = async (fn, ...args) => { const r = await c('Runtime.evaluate', { expression: typeof fn === 'string' ? fn : `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text); return r.result.value; };
    return {
      size, evaluate,
      async goto(url, { before } = {}) {
        errors = []; requests = new Map(); if (before) await c('Page.addScriptToEvaluateOnNewDocument', { source: `(${before})()` });
        const done = new Promise((r) => { loaded = r; }); const r = await c('Page.navigate', { url }, 45_000); if (r.errorText) throw new Error(r.errorText);
        await Promise.race([done, atMost(slow ? 45_000 : 20_000)]); const until = Date.now() + 5000; last = Date.now(); while (Date.now() - last < 500 && Date.now() < until) await wait(100);
      },
      key: async (key) => { const k = { key, code: key, windowsVirtualKeyCode: { Tab: 9, Escape: 27, Enter: 13 }[key] }; await c('Input.dispatchKeyEvent', { type: 'keyDown', ...k }); await c('Input.dispatchKeyEvent', { type: 'keyUp', ...k }); },
      // The clip stays inside the window: drawing beyond it sometimes repeats a strip of the page.
      shot: async (file, clip) => { const r = await c('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { x: 0, y: 0, scale: 1, ...clip } } : {}) }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
      get errors() { return errors; }, get requests() { return [...requests.values()]; },
      close: async () => { listeners.delete(hear); await send('Target.closeTarget', { targetId }).catch(() => {}); },
    };
  }
  await send('Browser.getVersion', {}, undefined, 20_000); return { page, close };
}
