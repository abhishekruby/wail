// Renders comp.html frame by frame in headless Chrome and pipes the frames into ffmpeg.
// Usage: node render.mjs <port> <url> stills <t1,t2,...> <outDir>
//        node render.mjs <port> <url> video <out.mp4> [fps]
import fs from 'node:fs';
import { spawn } from 'node:child_process';
const [port, url, mode, a, b] = process.argv.slice(2);
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result?.value;
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url }); await new Promise((r) => setTimeout(r, 2500));
console.log('ready', await ev('window.ready'));
const shot = async (t) => { await ev(`window.seek(${t}); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`); return Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 93 })).result.data, 'base64'); };

if (mode === 'stills') {
  fs.mkdirSync(b, { recursive: true });
  for (const t of a.split(',').map(Number)) fs.writeFileSync(`${b}/t${String(t).padStart(6, '0')}.jpg`, await shot(t));
  console.log('stills done');
} else {
  const fps = Number(b || 30);
  const dur = await ev('window.DURATION');
  const n = Math.round(dur * fps);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-i', process.env.SOUND || 'soundtrack.wav', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', a], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = 0; f < n; f++) {
    const buf = await shot(f / fps);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 300 === 0) console.log(`frame ${f}/${n} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('video done', a);
}
ws.close(); process.exit(0);
