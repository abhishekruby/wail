// Records real gameplay frames from Play alone at phone size (390x844 @2x) for the video.
// Usage: node capture.mjs <outDir> <url> [port]
import fs from 'node:fs';
const [outDir, url, port = '9335'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });
await send('Page.navigate', { url }); await sleep(3000);
await ev(`(async()=>{ for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); ${process.env.KEEP ? '' : 'localStorage.clear();'} return 1 })()`);
await send('Page.navigate', { url }); await sleep(3500);

// In-page driver: plays the game, solves brain rituals, never touches the clock.
await ev(`(() => {
  const vis = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const btn = (re) => [...document.querySelectorAll('button')].find(b => vis(b) && re.test(b.textContent.trim()));
  window.__stage = 'start'; window.__wins = 0;
  const solveSeq = () => {
    const items = [...document.querySelectorAll('.sequence-items > span')].map(s => s.firstChild.textContent.trim());
    const plates = [...document.querySelectorAll('.answer-plate')];
    if (!items.length || !plates.length) return null;
    let next;
    if (isNaN(+items[0])) { const c = items.map(x => x.charCodeAt(0)); next = String.fromCharCode(c[c.length-1] + (c[1]-c[0])); }
    else { const n = items.map(Number); const d = n.slice(1).map((v,i)=>v-n[i]);
      if (d.every(x => x === d[0])) next = n[n.length-1] + d[0];
      else if (n[1]/n[0] === n[2]/n[1]) next = n[n.length-1] * (n[1]/n[0]);
      else next = n[n.length-1] + d[d.length-2]; next = String(next); }
    return plates.find(p => p.textContent.trim() === next) || null;
  };
  const solveRiddle = () => {
    const q = document.querySelector('.riddle-question, .riddle-play p, .riddle-play')?.textContent || '';
    const plates = [...document.querySelectorAll('.answer-plate')];
    const n = (q.match(/\\d+/g) || []).map(Number); let a;
    if (/doubles/.test(q)) a = (n[0]-n[1])*2; else if (/triples/.test(q)) a = (n[0]-n[1])*3; else if (n.length >= 3) a = n[0]-n[1]+n[2]; else a = n[0]-n[1];
    return plates.find(p => p.textContent.trim() === String(a)) || null;
  };
  (async () => {
    for (let i = 0; i < 20000; i++) {
      await new Promise(r => setTimeout(r, 350));
      if (window.__pause) continue;
      const end = document.querySelector('.end-screen');
      if (vis(end)) { window.__stage = 'end'; await new Promise(r => setTimeout(r, 6000)); const pa = btn(/Next night|Play again/i); if (pa) pa.click(); continue; }
      const play = btn(/^Play alone$/i); if (play) { play.click(); continue; }
      const wake = btn(/wake the Ghost/i); if (wake) { wake.click(); continue; }
      const seal = document.querySelector('.envelope .wax-seal'); if (seal) { await new Promise(r => setTimeout(r, 900)); seal.click(); continue; }
      const rem = btn(/I will remember/i); if (rem) { await new Promise(r => setTimeout(r, 2500)); rem.click(); continue; }
      const cont = btn(/^Continue$/i); if (cont) { await new Promise(r => setTimeout(r, 2200)); cont.click(); continue; }
      if (document.querySelector('.answer-grid')) {
        await new Promise(r => setTimeout(r, 2500));
        const p = document.querySelector('.sequence-items') ? solveSeq() : solveRiddle();
        if (p) { p.click(); window.__wins++; } else { const ps = [...document.querySelectorAll('.answer-plate')]; ps[0] && ps[0].click(); }
        await new Promise(r => setTimeout(r, 1500)); continue;
      }
      const chBtns = [...document.querySelectorAll('.challenge-screen button')].filter(vis);
      if (chBtns.length) { const ready = chBtns.find(b => /^(Ready|Begin|Start)$/i.test(b.textContent.trim())); if (ready) { await new Promise(r => setTimeout(r, 1500)); ready.click(); continue; } await new Promise(r => setTimeout(r, 1200)); chBtns[Math.floor(Math.random()*chBtns.length)].click(); continue; }
      const voteNow = btn(/Vote now/); if (voteNow) { await new Promise(r => setTimeout(r, 3000)); voteNow.click(); continue; }
      const vb = [...document.querySelectorAll('.vote-bar button')].filter(vis); if (vb.length) { await new Promise(r => setTimeout(r, 1500)); vb[Math.floor(Math.random()*vb.length)].click(); }
    }
  })();
  return 1;
})()`);

// Recorder: screenshot every ~300 ms, log the visible text with each frame.
const log = [];
const t0 = Date.now();
const limitMs = Number(process.env.LIMIT_MS || 15 * 60 * 1000);
let n = 0;
while (Date.now() - t0 < limitMs) {
  const text = await ev(`document.body.innerText.replace(/\\s+/g,' ').slice(0,200)`);
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  const name = `f${String(n).padStart(5, '0')}.jpg`;
  fs.writeFileSync(`${outDir}/${name}`, Buffer.from(r.result.data, 'base64'));
  log.push({ n, ms: Date.now() - t0, text });
  if (n % 20 === 0) fs.writeFileSync(`${outDir}/log.json`, JSON.stringify(log));
  n++;
  await sleep(150);
}
fs.writeFileSync(`${outDir}/log.json`, JSON.stringify(log));
console.log('frames', n);
ws.close(); process.exit(0);
