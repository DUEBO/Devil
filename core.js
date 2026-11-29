(() => {
'use strict';
const H = window.HUB = { games: [], byId: {} };
H.register = d => { H.games.push(d); H.byId[d.id] = d; };
H.SECTIONS = [['main','메인매치'],['prison','감옥동'],['exile','유배지'],['final','결승전']];
H.CAT = { duel:'대결', speed:'속도전', variant:'변형', bonus:'번외' };

const ls = {
  get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} }
};
H.ls = ls;

// ---------- DOM helpers ----------
function h(tag, attrs, ...kids){
  const el = document.createElement(tag);
  if(attrs) for(const k in attrs){
    const v = attrs[k]; if(v == null || v === false) continue;
    if(k === 'class') el.className = v;
    else if(k === 'text') el.textContent = v;
    else if(k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if(k.slice(0,2) === 'on') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for(const c of kids.flat(Infinity)){ if(c == null || c === false) continue; el.append(c instanceof Node ? c : document.createTextNode(String(c))); }
  return el;
}
function S(tag, attrs, ...kids){
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if(attrs) for(const k in attrs){ const v = attrs[k]; if(v == null) continue; if(k.slice(0,2) === 'on') el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); }
  for(const c of kids.flat(Infinity)){ if(c == null) continue; el.append(c instanceof Node ? c : document.createTextNode(String(c))); }
  return el;
}
H.h = h; H.S = S;
H.css = (id, text) => { if(document.getElementById('css-'+id)) return; document.head.append(h('style',{id:'css-'+id}, text)); };
H.fmt = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms/1000); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };
// Countdown. With `total` it also draws a draining bar; `mine` marks a clock the viewer is racing (drives the last-10s alarm).
H.timer = (deadline, total, mine) => {
  const left = deadline - H.now(), pct = total ? Math.max(0, Math.min(100, left / total * 100)) : 0;
  return h('span', {class:'timer' + (total ? ' tm ' + (pct > 50 ? 'lv-ok' : pct > 25 ? 'lv-mid' : 'lv-low') : '') + (mine ? ' mine' : ''), 'data-deadline': String(deadline), 'data-total': total ? String(total) : null, 'data-mine': mine ? '1' : null, role:'timer'},
    h('b', {class:'tt'}, H.fmt(left)), total ? h('span', {class:'tbar', 'aria-hidden':'true'}, h('i', {style:{width: pct + '%'}})) : null);
};
H.btn = (label, onclick, cls = '', disabled = false) => h('button', {type:'button', class:'btn ' + cls, onclick, disabled}, label);
H.panel = (...kids) => h('div', {class:'panel'}, ...kids);
H.pill = (text, on) => h('span', {class:'pill' + (on ? ' on' : '')}, text);
H.row = (...kids) => h('div', {class:'row'}, ...kids);
H.note = (text) => h('p', {class:'muted small'}, text);
H.svgXY = (svg, e, W, Hh) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * Hh]; };
H.sum = a => a.reduce((x, y) => x + y, 0);
H.isNum = v => typeof v === 'number' && isFinite(v);
H.isInt = v => Number.isInteger(v);
H.other = s => s === 'A' ? 'B' : 'A';
// Shared clock: the host's phone time (the guest adds its measured offset).
H.now = () => Date.now() + (S0.role === 'B' ? S0.offset : 0);

// ---------- seeded random ----------
function hashStr(s){
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for(let i = 0; i < s.length; i++){ const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}
H.makeRng = seedStr => {
  let a = hashStr(seedStr);
  const next = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const r = {
    next,
    int: n => Math.floor(next() * n),
    range: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: arr => arr[Math.floor(next() * arr.length)],
    shuffle: arr => { const b = [...arr]; for(let i = b.length - 1; i > 0; i--){ const j = Math.floor(next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  };
  return r;
};

// ---------- shared game helpers ----------
// Merge two per-player action maps {index: action} into one ordered list; stops at the first gap or clash.
H.merge = (a, b) => { const out = []; for(let i = 0; ; i++){ const x = a && a[i], y = b && b[i]; if(x && !y) out.push({...x, by:'A'}); else if(y && !x) out.push({...y, by:'B'}); else break; } return out; };
H.startAt = ctx => { const a = ctx.docs.A.ready, b = ctx.docs.B.ready; return H.isNum(a) && H.isNum(b) ? Math.max(a, b) + 3000 : null; };
H.readyPanel = (ctx, text) => H.panel(
  h('p', {}, text || '두 사람 모두 준비를 누르면 3초 뒤에 시작해요.'),
  H.row(H.pill(ctx.me.ready ? '나: 준비 완료' : '나: 대기 중', !!ctx.me.ready), H.pill(ctx.opp.ready ? '상대: 준비 완료' : '상대: 대기 중', !!ctx.opp.ready)),
  h('p', {class:'muted small'}, H.syncNote()),
  ctx.me.ready ? null : H.btn('준비 완료', () => ctx.write({ready: H.now()}))
);
H.outcome = (ctx, w) => w == null ? 'draw' : w === ctx.my ? 'win' : 'lose';
// ---------- feel: sounds (synthesised, no files), haptics, one-shot animations ----------
const FX = H.fx = {sound: ls.get('hub:snd') !== '0', vib: ls.get('hub:vib') !== '0', ac: null, lastTap: 0, once: new Set()};
function audio(){
  if(!FX.ac){ try{ FX.ac = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ return null; } }
  if(FX.ac.state === 'suspended') FX.ac.resume().catch(() => {});
  return FX.ac;
}
function tone(f, d, type = 'sine', v = .1, at = 0, f2){
  const c = audio(); if(!c) return;
  const t = c.currentTime + at + (FX.off || 0), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if(f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .03);
}
let noiseBuf = null;
function noise(t, d, v, type, f, f2, q = 1){
  const c = audio(); if(!c) return;
  if(!noiseBuf){ const n = c.sampleRate * .6; noiseBuf = c.createBuffer(1, n, c.sampleRate); const ch = noiseBuf.getChannelData(0); for(let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), at = c.currentTime + t + (FX.off || 0);
  s.buffer = noiseBuf; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, at); if(f2) fl.frequency.exponentialRampToValueAtTime(f2, at + d);
  g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0001, at + d);
  s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(at, Math.random() * .3); s.stop(at + d + .02);
}
const SFX = {
  tap:    () => tone(1100, .035, 'triangle', .045),
  place:  () => { noise(0, .05, .5, 'bandpass', 2600, 1800, 2.5); tone(180, .09, 'sine', .22, 0, 90); noise(.012, .03, .12, 'highpass', 5000); },
  flip:   () => { noise(0, .14, .22, 'bandpass', 1400, 4200, 1.2); tone(900, .04, 'triangle', .03, .1); },
  coin:   () => { tone(1800, .09, 'triangle', .07); tone(2400, .12, 'triangle', .05, .05); noise(0, .03, .1, 'highpass', 6000); },
  bot:    () => { tone(520, .07, 'sine', .07); tone(780, .09, 'sine', .06, .06); },
  opp:    () => { tone(700, .06, 'sine', .06); tone(560, .08, 'sine', .05, .05); },
  err:    () => { tone(190, .13, 'sawtooth', .05); tone(150, .16, 'sawtooth', .045, .1); },
  ok:     () => { tone(660, .08, 'sine', .08); tone(990, .12, 'sine', .07, .07); },
  reveal: () => [523, 659, 784].forEach((f, i) => tone(f, .13, 'triangle', .07, i * .07)),
  win:    () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .2, 'triangle', .09, i * .1)),
  lose:   () => [392, 330, 262].forEach((f, i) => tone(f, .25, 'sine', .08, i * .15)),
  draw:   () => { tone(440, .15, 'triangle', .07); tone(440, .15, 'triangle', .07, .18); },
  tick:   () => tone(1500, .022, 'square', .022),
  beat:   () => { tone(70, .12, 'sine', .32, 0, 50); tone(65, .14, 'sine', .26, .16, 45); }
};
// iPhone Safari has no vibrate(); toggling a hidden switch control gives a light tap instead (only inside a touch).
let iosSwitch = null;
function haptic(pattern, inGesture){
  if(!FX.vib) return;
  if(typeof navigator !== 'undefined' && navigator.vibrate){ try{ navigator.vibrate(pattern); }catch(e){} return; }
  if(!inGesture || typeof document === 'undefined' || !document.body) return;
  try{
    if(!iosSwitch){ const lab = document.createElement('label'), inp = document.createElement('input'); inp.type = 'checkbox'; inp.setAttribute('switch', ''); lab.append(inp); lab.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; document.body.append(lab); iosSwitch = lab; }
    iosSwitch.click();
  }catch(e){}
}
H.sfx = (name, pattern) => {
  if(FX.sound && SFX[name]){ try{ SFX[name](); }catch(e){} }
  if(pattern) haptic(pattern, Date.now() - FX.lastTap < 600);
};
H.onceFx = (id, name, pattern) => { if(FX.once.has(id)) return false; FX.once.add(id); H.sfx(name, pattern); return true; };
// New-element animation: returns ' fresh' the first time an id is drawn in the current game, except on the very first paint.
// Redraws rebuild the DOM, so an element keeps its 'fresh' class for a short window and the animation
// is resumed at the right point (negative delay) instead of restarting or being cut off.
H.fresh = id => {
  const key = (S0.curKey || '') + '|' + id;
  let f = S0.freshAt.get(key);
  if(!f){ f = {t: S0.freshOK ? Date.now() : -1, tok: 'fk' + (++S0.freshN)}; S0.freshAt.set(key, f); if(f.t > 0) S0.freshTok[f.tok] = f.t; }
  if(f.t < 0 || Date.now() - f.t > 1500) return '';
  return ' fresh ' + f.tok;
};
function resumeAnimations(){
  const now = Date.now();
  document.querySelectorAll('#app .fresh').forEach(el => {
    const tok = [...el.classList].find(c => c.startsWith('fk')), t0 = tok && S0.freshTok[tok];
    if(!t0) return;
    const base = parseFloat(el.style.animationDelay) || 0, age = now - t0;
    if(age > base + 1000){ el.classList.remove('fresh'); return; }
    if(age > 16) el.style.animationDelay = (base - age) + 'ms';
  });
}
function confetti(){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const cols = ['#f2b13a', '#2bb39a', '#4a8fe0', '#ec6b5e', '#b388eb', '#e9eef4'];
  for(let i = 0; i < 70; i++){ const p = document.createElement('i'); p.style.left = (Math.random() * 100) + '%'; p.style.background = cols[i % cols.length]; p.style.animationDelay = (Math.random() * .35) + 's'; p.style.setProperty('--dx', ((Math.random() - .5) * 160) + 'px'); p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg'); box.append(p); }
  document.body.append(box); setTimeout(() => box.remove(), 2600);
}
// ---------- background music: generated live, three moods (lobby / game / hurry) ----------
const MUS = H.music = {on: ls.get('hub:bgm') !== '0', mood: 'lobby', step: 0, next: 0, bus: null, timer: null};
const MOOD = {
  lobby: {bpm: 78, prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]},
  game:  {bpm: 100, prog: [[45, 48, 52], [45, 48, 52], [41, 45, 48], [40, 44, 47]]},
  hurry: {bpm: 138, prog: [[45, 48, 52], [46, 49, 53], [45, 48, 52], [40, 44, 47]]}
};
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function mvoice(type, f, t, d, v, cut){
  const c = FX.ac, o = c.createOscillator(), g = c.createGain(); let node = o;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if(cut){ const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; o.connect(fl); node = fl; }
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(.04, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  node.connect(g); g.connect(MUS.bus); o.start(t); o.stop(t + d + .05);
}
function mkick(t, v){ const c = FX.ac, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .13); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g); g.connect(MUS.bus); o.start(t); o.stop(t + .22); }
function mhat(t, v){ const c = FX.ac; if(!noiseBuf) noise(0, .001, .0001, 'highpass', 8000); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7500; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .045); s.connect(f); f.connect(g); g.connect(MUS.bus); s.start(t, Math.random() * .4); s.stop(t + .05); }
function playStep(step, t, spb){
  const m = MOOD[MUS.mood] || MOOD.lobby, bar = Math.floor(step / 16) % 4, s = step % 16, ch = m.prog[bar];
  if(MUS.mood === 'lobby'){
    if(s === 0) ch.forEach(n => mvoice('triangle', hz(n), t, spb * 16 * .98, .055, 1600));
    if(s % 2 === 0) mvoice('sine', hz(ch[(s / 2) % 3] + 12 + (s >= 8 ? 12 : 0)), t, spb * 3, .07);
    if(s === 0 || s === 8) mvoice('sine', hz(ch[0] - 12), t, spb * 8, .08);
    return;
  }
  const hurry = MUS.mood === 'hurry';
  if(s === 0) ch.forEach(n => mvoice('sawtooth', hz(n + 12), t, spb * 16 * .95, .009, hurry ? 1800 : 900));
  if(s % 2 === 0){ const bass = [0, 0, 12, 0, 7, 0, 12, 3][(s / 2) % 8]; mvoice('sawtooth', hz(ch[0] - 12 + bass), t, spb * 1.6, .05, hurry ? 900 : 520); }
  if(hurry ? s % 4 === 0 : (s === 0 || s === 6 || s === 8)) mkick(t, .22);
  if(hurry ? true : s % 4 === 2) mhat(t, hurry ? .028 : .022);
  if(hurry && [0, 3, 6, 10, 13].includes(s)) mvoice('square', hz(ch[s % 3] + 24), t, spb * .9, .012, 3000);
}
function musTick(){
  const c = FX.ac; if(!c || c.state !== 'running') return;
  if(!MUS.bus){ MUS.bus = c.createGain(); MUS.bus.gain.value = .0001; MUS.bus.connect(c.destination); }
  const want = MUS.on && FX.sound && !document.hidden ? 1 : .0001;
  MUS.bus.gain.setTargetAtTime(want, c.currentTime, .35);
  if(want < .01){ MUS.next = 0; return; }
  if(!MUS.next || MUS.next < c.currentTime - .3) MUS.next = c.currentTime + .08;
  while(MUS.next < c.currentTime + .15){
    const spb = 60 / (MOOD[MUS.mood] || MOOD.lobby).bpm / 4;
    playStep(MUS.step, MUS.next, spb);
    MUS.next += spb; MUS.step = (MUS.step + 1) % 64;
  }
}
// Offline render of a mood or a list of effects to a WAV (used to preview sounds outside the app).
H.music.renderWav = async (plan, secs) => {
  const sr = 44100, off = new OfflineAudioContext(1, sr * secs, sr), keep = {ac: FX.ac, bus: MUS.bus, mood: MUS.mood, off: FX.off, nb: noiseBuf};
  FX.ac = off; noiseBuf = null; MUS.bus = off.createGain(); MUS.bus.gain.value = 1; MUS.bus.connect(off.destination);
  if(typeof plan === 'string'){ MUS.mood = plan; const spb = 60 / MOOD[plan].bpm / 4; for(let i = 0, t = .05; t < secs - .3; i++, t += spb) playStep(i, t, spb); }
  else plan.forEach(([name, at]) => { FX.off = at; try{ SFX[name](); }catch(e){} });
  FX.off = 0;
  const buf = await off.startRendering();
  FX.ac = keep.ac; MUS.bus = keep.bus; MUS.mood = keep.mood; FX.off = keep.off; noiseBuf = keep.nb;
  const d = buf.getChannelData(0), n = d.length, out = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, str) => [...str].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 2, true);
  let peak = 0; for(let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  const gain = peak > .9 ? .9 / peak : 1;
  for(let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i] * gain)) * 32767, true);
  return new Uint8Array(out.buffer);
};
function startMusic(){ if(!MUS.timer && FX.ac){ MUS.timer = setInterval(musTick, 30); } }
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('button, summary, .tpiece');
  FX.lastTap = Date.now();
  audio(); startMusic();
  if(b && !b.disabled){ H.sfx('tap'); haptic(8, true); }
}, true);
H.result = (ctx, w, sub, label) => {
  const k = H.outcome(ctx, w);
  H.record(ctx.key, w);
  if(S0.freshOK !== false && H.onceFx('res|' + ctx.key, k, k === 'win' ? [40, 60, 40, 60, 120] : k === 'lose' ? [200] : [60, 60, 60])){ if(k === 'win') setTimeout(confetti, 50); }
  return H.panel(h('div', {class:'banner ' + k + H.fresh('banner')}, label || {win:'승리!', lose:'패배', draw:'무승부'}[k]), sub ? h('p', {class:'muted center'}, sub) : null, H.btn('한 판 더', () => ctx.rematch()));
};
// Round-result checkpoint: when `count` grows, show the result and wait for "확인 · 다음" before the next input.
H.ack = (ctx, name, count, ...content) => {
  const k = 'ack_' + name;
  if(ctx.L[k] == null) ctx.L[k] = Math.max(0, count - 1);
  if(ctx.L[k] > count){ ctx.L[k] = count; return null; }
  if(count <= ctx.L[k]) return null;
  H.onceFx('ack|' + ctx.key + '|' + name + count, 'reveal', [20, 40, 20]);
  return h('div', {class:'panel ackp' + H.fresh('ack' + name + count)}, h('span', {class:'ackhead'}, '결과'), ...content, H.btn('확인 · 다음', () => { ctx.L[k] = count; ctx.render(); window.scrollTo(0, 0); }));
};
H.scoreBar = (ctx, sc, label) => h('div', {class:'scorebar'},
  h('div', {class:'sc me'}, h('span', {}, '나'), h('b', {class:'pop' + H.fresh('scm' + sc[ctx.my])}, String(sc[ctx.my]))),
  h('div', {class:'sc-mid muted small'}, label || ''),
  h('div', {class:'sc'}, h('span', {}, '상대'), h('b', {class:'pop' + H.fresh('sco' + sc[ctx.op])}, String(sc[ctx.op]))));

// Speed-race series: problems p = 1.., each won by the earliest `done[p]`; `gu[p]` = gave up / locked out.
H.speed = (ctx, o = {}) => {
  const target = o.target || 2, maxP = o.maxP || 5, limit = o.limit || 0, now = H.now();
  const s1 = H.startAt(ctx); if(!s1) return {phase:'ready', score:{A:0,B:0}, results:[]};
  const D = ctx.docs, score = {A:0, B:0}, results = [];
  let s = s1;
  for(let p = 1; p <= maxP; p++){
    if(now < s) return {phase:'countdown', p, startAt:s, score, results};
    const t = k => { const v = D[k].done && D[k].done[p]; return H.isNum(v) && v >= s - 10000 ? v : null; };
    const g = k => { const v = D[k].gu && D[k].gu[p]; return H.isNum(v) ? v : null; };
    const dA = t('A'), dB = t('B'), gA = g('A'), gB = g('B');
    let winner = null, end = null;
    if(dA != null || dB != null){ winner = dB == null || (dA != null && dA <= dB) ? 'A' : 'B'; end = Math.min(dA ?? Infinity, dB ?? Infinity); }
    else if(gA != null && gB != null) end = Math.max(gA, gB);
    else if(limit && now >= s + limit) end = s + limit;
    if(end == null) return {phase:'solve', p, startAt:s, deadline: limit ? s + limit : null, score, results};
    if(winner) score[winner]++;
    results.push({p, winner});
    if(score.A >= target || score.B >= target) return {phase:'over', score, results, winner: score.A > score.B ? 'A' : 'B'};
    s = end + 4000;
  }
  return {phase:'over', score, results, winner: score.A > score.B ? 'A' : score.B > score.A ? 'B' : null};
};
H.speedTop = (ctx, sp, label) => {
  const kids = [H.scoreBar(ctx, sp.score, label || (sp.p ? `${sp.p}번 문제` : ''))];
  return kids;
};
H.speedCountdown = (ctx, sp) => {
  const last = sp.results[sp.results.length - 1];
  let t = sp.p === 1 ? '곧 시작해요' : last && last.winner ? (last.winner === ctx.my ? '내가 먼저 풀었어요!' : '상대가 먼저 풀었어요') : '이번 문제는 둘 다 못 풀었어요';
  if(last) H.onceFx('sp|' + ctx.key + '|' + last.p, last.winner === ctx.my ? 'ok' : 'opp', last.winner === ctx.my ? [20, 30, 40] : 30);
  return H.panel(h('h2', {}, t), h('p', {class:'muted'}, `${sp.p}번 문제가 `, H.timer(sp.startAt), ' 뒤에 나와요.'));
};

// ---------- depth helpers for boards: gradients, glossy pieces with contact shadows ----------
H.defs = svg => {
  const st = (o, c, a = 1) => S('stop', {offset: o, style: `stop-color:${c};stop-opacity:${a}`});
  svg.append(S('defs', {},
    S('radialGradient', {id:'d-gloss', cx:'35%', cy:'28%', r:'75%'}, st('0', '#fff', .6), st('.4', '#fff', .1), st('1', '#000', .28)),
    S('radialGradient', {id:'d-stB', cx:'35%', cy:'30%', r:'75%'}, st('0', '#7a7a7a'), st('.45', '#222'), st('1', '#050505')),
    S('radialGradient', {id:'d-stW', cx:'35%', cy:'30%', r:'75%'}, st('0', '#ffffff'), st('.6', '#eee9de'), st('1', '#b3ac9c')),
    S('linearGradient', {id:'d-cell', x1:0, y1:0, x2:0, y2:1}, st('0', '#1b2532'), st('.15', '#253244'), st('1', '#2c3b50'))));
};
// A raised piece: soft shadow under it, the body, then a gloss overlay. Returns a group (animatable as one).
H.piece = (shape, a, cls) => {
  const g = S('g', {class: cls || null});
  if(shape === 'circle'){
    g.append(S('ellipse', {cx: a.cx + 1, cy: a.cy + a.r * .32, rx: a.r * .98, ry: a.r * .8, fill:'rgba(0,0,0,.38)'}));
    g.append(S('circle', a));
    if(a.gloss !== false) g.append(S('circle', {cx: a.cx, cy: a.cy, r: a.r, fill:'url(#d-gloss)', 'pointer-events':'none'}));
  } else {
    g.append(S('rect', {x: a.x + 1.5, y: a.y + 3, width: a.width, height: a.height, rx: a.rx || 3, fill:'rgba(0,0,0,.38)'}));
    g.append(S('rect', a));
    g.append(S('rect', {x: a.x, y: a.y, width: a.width, height: a.height, rx: a.rx || 3, fill:'url(#d-gloss)', 'pointer-events':'none'}));
  }
  return g;
};
// A recessed board cell.
H.cell = (x, y, w, hh, extra = {}) => S('rect', {x, y, width: w, height: hh, rx: 5, fill:'url(#d-cell)', stroke:'rgba(0,0,0,.35)', 'stroke-width':1, ...extra});

// ---------- polyomino helpers ----------
const P = H.poly = {};
P.norm = cells => { const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1])); return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
P.rot = cells => P.norm(cells.map(([x, y]) => [-y, x]));
P.rotN = (cells, n) => { let c = P.norm(cells); for(let i = 0; i < ((n % 4) + 4) % 4; i++) c = P.rot(c); return c; };
P.key = cells => P.norm(cells).map(c => c.join(',')).join(';');
P.grow = (rng, size, start = [0, 0], allowed) => {
  const set = new Map([[start.join(','), start]]);
  let guard = 0;
  while(set.size < size && guard++ < 500){
    const cur = rng.pick([...set.values()]);
    const [dx, dy] = rng.pick([[1,0],[-1,0],[0,1],[0,-1]]);
    const n = [cur[0] + dx, cur[1] + dy], k = n.join(',');
    if(set.has(k) || (allowed && !allowed(n))) continue;
    set.set(k, n);
  }
  return [...set.values()];
};
// Split a set of cells into connected pieces of size lo..hi; returns null if it fails.
P.partition = (rng, cells, lo, hi) => {
  const free = new Map(cells.map(c => [c.join(','), c]));
  const pieces = [];
  let guard = 0;
  while(free.size && guard++ < 200){
    const seed = [...free.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0];
    const want = rng.range(lo, hi);
    const piece = [seed]; free.delete(seed.join(','));
    while(piece.length < want){
      const cand = [];
      piece.forEach(([x, y]) => [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx, dy]) => { const k = (x + dx) + ',' + (y + dy); if(free.has(k)) cand.push(free.get(k)); }));
      if(!cand.length) break;
      const c = rng.pick(cand); piece.push(c); free.delete(c.join(','));
    }
    pieces.push(piece);
  }
  if(free.size) return null;
  if(pieces.some(p => p.length < Math.min(lo, 2))) return null;
  return pieces;
};
P.COLORS = ['#e07a5f','#3d9be9','#81b29a','#f2cc8f','#b388eb','#ef6f9b','#5ec4c4','#c9a227','#8d99ae','#f28c28'];
// Piece placement board. st = {placed:{i:{r,x,y}}, sel, rot:{i:r}}; returns {nodes, occ, placedAll}
P.board = (o) => {
  const {W, Hh, cells, pieces, st, onChange, cell = 30, label} = o;
  const inside = new Set(cells.map(c => c.join(',')));
  const occ = new Map();
  const shapeOf = i => P.rotN(pieces[i], (st.rot[i] || 0));
  const placedCells = i => { const p = st.placed[i]; if(!p) return null; const sh = P.rotN(pieces[i], p.r); return sh.map(([x, y]) => [x + p.x, y + p.y]); };
  Object.keys(st.placed).forEach(i => { (placedCells(+i) || []).forEach(c => occ.set(c.join(','), +i)); });
  const tryPlace = (i, tx, ty) => {
    const sh = shapeOf(i), [ax, ay] = sh[0], ox = tx - ax, oy = ty - ay;
    const cs = sh.map(([x, y]) => [x + ox, y + oy]);
    if(cs.some(c => !inside.has(c.join(',')))) return '판 밖이나 막힌 칸에는 놓을 수 없어요.';
    if(cs.some(c => occ.has(c.join(',')) && occ.get(c.join(',')) !== i)) return '다른 조각과 겹쳐요.';
    st.placed[i] = {r: st.rot[i] || 0, x: ox, y: oy};
    const left = pieces.map((_, j) => j).filter(j => !st.placed[j]);
    st.sel = left.length ? left[0] : null;
    return null;
  };
  const svgW = W * cell, svgH = Hh * cell;
  const svg = S('svg', {viewBox:`0 0 ${svgW} ${svgH}`, class:'pboard', role:'img', 'aria-label': label || '퍼즐 판'});
  H.defs(svg);
  for(let y = 0; y < Hh; y++) for(let x = 0; x < W; x++){
    const k = x + ',' + y;
    const owner = occ.get(k);
    if(owner != null){
      svg.append(S('rect', {x: x * cell + 1, y: y * cell + 1, width: cell - 2, height: cell - 2, rx: 3, fill: P.COLORS[owner % P.COLORS.length]}));
      svg.append(S('rect', {x: x * cell + 2, y: y * cell + 2, width: cell - 4, height: (cell - 4) * .4, rx: 2, fill:'rgba(255,255,255,.22)', 'pointer-events':'none'}));
      svg.append(S('rect', {x: x * cell + 1, y: y * cell + cell - 5, width: cell - 2, height: 4, rx: 2, fill:'rgba(0,0,0,.28)', 'pointer-events':'none'}));
    } else if(inside.has(k)) svg.append(H.cell(x * cell + 1, y * cell + 1, cell - 2, cell - 2));
  }
  svg.addEventListener('click', e => {
    const [sx, sy] = H.svgXY(svg, e, svgW, svgH); const x = Math.floor(sx / cell), y = Math.floor(sy / cell);
    const k = x + ',' + y;
    if(occ.has(k)){ if(o.noRemove) return; delete st.placed[occ.get(k)]; st.sel = occ.get(k); onChange(null); return; }
    if(st.sel == null) return;
    onChange(tryPlace(st.sel, x, y));
  });
  const tray = h('div', {class:'tray'});
  pieces.forEach((pc, i) => {
    if(st.placed[i] || (o.only != null && i !== o.only)) return;
    const sh = shapeOf(i), w = Math.max(...sh.map(c => c[0])) + 1, hh = Math.max(...sh.map(c => c[1])) + 1, u = 12;
    const s = S('svg', {viewBox:`0 0 ${w * u} ${hh * u}`, width: w * u, height: hh * u});
    sh.forEach(([x, y]) => s.append(S('rect', {x: x * u + .5, y: y * u + .5, width: u - 1, height: u - 1, rx: 2, fill: P.COLORS[i % P.COLORS.length]})));
    tray.append(h('button', {type:'button', class:'tpiece' + (st.sel === i ? ' sel' : ''), 'aria-label': `${i + 1}번 조각 (${pc.length}칸)`, onclick: () => { st.sel = i; onChange(null); }}, s, o.showSize ? h('span', {class:'tsz'}, String(pc.length)) : null));
  });
  const ctrl = H.row(
    H.btn('↻ 회전', () => { if(st.sel == null) return; st.rot[st.sel] = ((st.rot[st.sel] || 0) + 1) % 4; onChange(null); }, 'ghost sm', st.sel == null),
    o.noRemove ? null : H.btn('모두 빼기', () => { st.placed = {}; st.sel = 0; onChange(null); }, 'ghost sm'));
  return {nodes: [h('div', {class:'pwrap'}, svg), h('p', {class:'muted small'}, o.noRemove ? '판을 누르면 조각의 맨 윗줄 왼쪽 칸이 그 자리에 놓여요.' : '조각을 고르고 판을 누르면 조각의 맨 윗줄 왼쪽 칸이 그 자리에 놓여요. 놓인 조각을 누르면 다시 빠져요.'), tray, ctrl], occ, placedAll: pieces.every((_, i) => st.placed[i]), placedCells};
};

// ---------- app state ----------
const S0 = { freshAt:new Map(), freshTok:{}, freshN:0, painted:new Set(), freshOK:false, offset:0, rtt:Infinity, role:null, lastChange:{}, sig:{}, recSent:{}, db:null, sample:null, cid:null, uid:null, state:'loading', readOnly:false, code:null, room:null, seats:{}, unsubs:[], slow:false, msg:'', kind:'', homeCode:'', confirm:false };
const locals = {};
H.S0 = S0;

function setMsg(t, k = ''){ if(t && (t !== S0.msg || k !== S0.kind)){ if(k === 'err'){ H.sfx('err', [30, 40, 30]); S0.shake = true; } else if(k === 'ok') H.sfx('ok', 15); } S0.msg = t; S0.kind = k; }
async function guard(fn){
  try{ await fn(); return true; }
  catch(e){
    if(e && e.code === 'invalid_argument'){ S0.readOnly = true; setMsg('기록할 권한이 없어요. 만든 사람이 공유 메뉴에서 편집자로 초대해야 해요.', 'err'); }
    else setMsg('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.', 'err');
    render(); return false;
  }
}
const queues = {}, created = new Set();
function writeSeat(id, patch){
  const ref = S0.db.doc(`rooms/${S0.code}/seats/${id}`);
  const run = () => guard(async () => {
    if(S0.seats[id] || created.has(id)) await ref.update(patch);
    else { await ref.set(patch); created.add(id); }
  });
  const p = (queues[id] || Promise.resolve()).then(run);
  queues[id] = p.catch(() => {});
  return p;
}
// ---------- per-game local progress, saved on this phone ----------
const NOSAVE = /^(pz|deck$|g$|board$|anim$|busy$|pool$)/;
function loadLocals(lk){
  try{ const s = ls.get('hub:L:' + lk + ':' + S0.cid); if(!s) return {}; return JSON.parse(s, (k, v) => v && typeof v === 'object' && Array.isArray(v.__set) ? new Set(v.__set) : v) || {}; }catch(e){ return {}; }
}
let saveT = null;
function saveLocals(now){
  clearTimeout(saveT);
  const run = () => {
    Object.keys(locals).forEach(lk => { if(!lk.startsWith(S0.code + ':')) return;
      try{ const o = {}; Object.keys(locals[lk]).forEach(k => { if(!NOSAVE.test(k)) o[k] = locals[lk][k]; });
        ls.set('hub:L:' + lk + ':' + S0.cid, JSON.stringify(o, (k, v) => v instanceof Set ? {__set:[...v]} : v)); }catch(e){} });
  };
  if(now) run(); else saveT = setTimeout(run, 150);
}
window.addEventListener('pagehide', () => saveLocals(true));
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') saveLocals(true); });
function curKey(){ const r = S0.room; return r && r.gameId ? `${r.gameId}-m${r.match || 1}` : null; }
function makeCtx(asRole){
  const r = S0.room, gid = r.gameId, m = r.match || 1;
  const my = asRole || (r.A === S0.cid ? 'A' : 'B'), op = H.other(my);
  const who = asRole && S0.solo && asRole === 'B' ? 'bot' : S0.cid;
  const key = `${gid}-m${m}`;
  const docs = {A: S0.seats[key + '-A'] || {}, B: S0.seats[key + '-B'] || {}};
  const lk = `${S0.code}:${key}` + (who === 'bot' ? ':bot' : '');
  const L = locals[lk] || (locals[lk] = loadLocals(lk));
  return {
    id: gid, m, my, op, host: my === 'A', me: docs[my], opp: docs[op], docs, L, code: S0.code, key,
    rand: salt => H.makeRng(`${S0.code}|${gid}|${m}|${salt}`),
    write: patch => { if(who !== 'bot' && Date.now() - FX.lastTap < 1500) H.sfx('place', 12); return writeSeat(key + '-' + my, patch); },
    render, msg: (t, k = '') => { setMsg(t, k); render(); },
    saveLocal: (k, v) => ls.set(`hub:${S0.code}:${key}:${who}:${k}`, JSON.stringify(v)),
    loadLocal: k => { try{ return JSON.parse(ls.get(`hub:${S0.code}:${key}:${who}:${k}`)); }catch(e){ return null; } },
    rematch: requestRematch, sample: who === 'bot' ? null : S0.sample, uid: S0.uid, bot: who === 'bot', solo: !!S0.solo, level: S0.level || 'easy'
  };
}

// ---------- clock sync: the guest measures its offset to the host's clock through the database ----------
function ping(){
  if(S0.role !== 'B' || !S0.code) return;
  S0.pings = (S0.pings || 0) + 1; S0.pingN = Date.now(); S0.pingT0 = S0.pingN; S0.gotPong = false;
  S0.db.doc(`rooms/${S0.code}/sync/B`).set({n:S0.pingN, t0:S0.pingT0}).catch(() => {});
}
function onSync(qs){
  const d = {}; qs.docs.forEach(x => { d[x.id] = x.data(); });
  if(S0.role === 'A' && d.B && H.isNum(d.B.n) && d.B.n !== S0.lastPong){
    S0.lastPong = d.B.n;
    S0.db.doc(`rooms/${S0.code}/sync/A`).set({n:d.B.n, t0:d.B.t0, th:Date.now()}).catch(() => {});
  }
  if(S0.role === 'B' && d.A && d.A.n === S0.pingN && !S0.gotPong){
    S0.gotPong = true;
    const t1 = Date.now(), rtt = t1 - S0.pingT0;
    if(rtt >= 0 && rtt < S0.rtt){ S0.rtt = rtt; S0.offset = d.A.th - (S0.pingT0 + t1) / 2; }
    if(S0.pings < 6) setTimeout(ping, 300);
  }
}
H.syncNote = () => S0.role === 'A' ? '시간 기준: 이 폰' : S0.rtt < Infinity ? `시계 맞춤 완료 (오차 ±${Math.max(1, Math.round(S0.rtt / 2))}ms)` : '방장 폰과 시계를 맞추는 중…';
setInterval(() => { if(S0.role === 'B' && S0.code && S0.room && S0.room.A){ S0.pings = 0; S0.rtt = Infinity; ping(); } }, 180000);

// ---------- in-phone database for solo play (same surface as the network db) ----------
function makeLocalDb(){
  let store = {}; try{ store = JSON.parse(ls.get('hub:solo-db') || '{}') || {}; }catch(e){ store = {}; }
  const subs = new Set(); let saveT = null;
  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const snap = (p, d) => ({id: p.split('/').pop(), exists: d != null, data: () => clone(d) || undefined, metadata: {fromCache:false, hasPendingWrites:false}});
  const deliver = sub => {
    if(sub.t === 'doc') sub.next(snap(sub.p, store[sub.p]));
    else { const depth = sub.p.split('/').length + 1; const docs = Object.keys(store).filter(k => k.startsWith(sub.p + '/') && k.split('/').length === depth).map(k => snap(k, store[k])); sub.next({docs, size:docs.length, empty:!docs.length, docChanges: () => [], metadata:{fromCache:false}}); }
  };
  const changed = () => { clearTimeout(saveT); saveT = setTimeout(() => ls.set('hub:solo-db', JSON.stringify(store)), 200); setTimeout(() => subs.forEach(deliver), 0); };
  const merge = (a, b) => { for(const k in b){ const v = b[k]; if(v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], v); else a[k] = clone(v); } return a; };
  const sub = (t, p, next) => { const s = {t, p, next}; subs.add(s); setTimeout(() => subs.has(s) && deliver(s), 0); return () => subs.delete(s); };
  const doc = p => ({path:p, id:p.split('/').pop(),
    get: async () => snap(p, store[p]),
    set: async d => { store[p] = clone(d); changed(); },
    update: async d => { if(!store[p]) throw {code:'invalid_argument', message:'missing'}; merge(store[p], d); changed(); },
    onSnapshot: next => sub('doc', p, next),
    collection: c => col(p + '/' + c)});
  const col = p => ({path:p, doc: id => doc(p + '/' + id), onSnapshot: next => sub('col', p, next)});
  return {doc, collection: col, reset(){ store = {}; changed(); }};
}
const LEVELS = [['easy','쉬움'], ['normal','보통'], ['hard','어려움']];
S0.level = ls.get('hub:level') || 'easy';
async function enterSolo(level){
  if(level){ S0.level = level; ls.set('hub:level', level); }
  if(!S0.localDb) S0.localDb = makeLocalDb();
  if(!S0.solo){ S0.netDb = S0.db; }
  S0.solo = true; S0.browse = false; S0.db = S0.localDb;
  const id = S0.level === 'easy' ? 'SOLO' : 'SOLO-' + S0.level, ref = S0.db.doc('rooms/' + id), s = await ref.get();
  if(!s.exists) await ref.set({A:S0.cid, B:'bot', gameId:null, match:0, seq:0, last:{}, done:{}, ff:{}, req:null, created:Date.now()});
  else await ref.update({A:S0.cid, B:'bot'});
  enterRoom(id);
}
const levelName = () => (LEVELS.find(l => l[0] === S0.level) || LEVELS[0])[1];
function levelPicker(onPick){
  return h('div', {class:'row'}, ...LEVELS.map(([k, n]) => H.btn(n, () => onPick(k), 'sm ' + (S0.level === k ? '' : 'ghost'))));
}
function exitSolo(){ if(S0.solo){ S0.db = S0.netDb; S0.solo = false; } }
function openBrowse(){ S0.browse = true; S0.open = null; setMsg(''); render(); window.scrollTo(0, 0); }

// ---------- room actions ----------
function genCode(){ const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for(let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
async function createRoom(){
  let c = genCode();
  try{ for(let i = 0; i < 5; i++){ const s = await S0.db.doc('rooms/' + c).get(); if(!s.exists) break; c = genCode(); } }catch(e){}
  if(await guard(() => S0.db.doc('rooms/' + c).set({A:S0.cid, B:null, gameId:null, match:0, seq:0, last:{}, done:{}, ff:{}, req:null, created:Date.now()}))) enterRoom(c);
}
async function joinRoom(c){
  c = (c || '').trim().toUpperCase();
  if(!/^[A-Z0-9]{4}$/.test(c)){ setMsg('방 코드는 4글자예요.', 'err'); render(); return; }
  let s; try{ s = await S0.db.doc('rooms/' + c).get(); }catch(e){ setMsg('방을 확인하지 못했어요. 다시 시도해 주세요.', 'err'); render(); return; }
  if(!s.exists){ setMsg('그 코드의 방이 없어요.', 'err'); render(); return; }
  const m = s.data();
  if(m.A === S0.cid || m.B === S0.cid){ enterRoom(c); return; }
  if(!m.B){ if(await guard(() => S0.db.doc('rooms/' + c).update({B:S0.cid}))) enterRoom(c); return; }
  enterRoom(c);
}
function enterRoom(c){
  leaveRoom(true); S0.code = c; if(!S0.solo) ls.set('hub:last', c); setMsg('');
  S0.rtt = Infinity; S0.offset = 0; S0.syncStarted = false;
  S0.slow = false; clearTimeout(S0.lt); S0.lt = setTimeout(() => { S0.slow = true; render(); }, 10000);
  S0.unsubs.push(S0.db.doc('rooms/' + c).onSnapshot(snap => {
    const prev = S0.room && `${S0.room.gameId}|${S0.room.match}`;
    S0.room = snap.exists ? snap.data() : null;
    if(!snap.metadata.fromCache){ clearTimeout(S0.lt); S0.slow = false; if(!snap.exists){ setMsg('방이 사라졌어요.', 'err'); leaveRoom(); return; } }
    const r = S0.room;
    S0.role = r ? (r.A === S0.cid ? 'A' : r.B === S0.cid ? 'B' : null) : null;
    if(S0.role === 'B' && r.A && !S0.syncStarted){ S0.syncStarted = true; S0.pings = 0; ping(); }
    if(r && prev !== `${r.gameId}|${r.match}`){ setMsg(''); S0.confirm = null; window.scrollTo(0, 0); const k = curKey(); if(k && !S0.lastChange[k]) S0.lastChange[k] = H.now(); }
    render();
  }, () => { setMsg('방 연결이 끊겼어요. 페이지를 다시 열어 주세요.', 'err'); render(); }));
  S0.unsubs.push(S0.db.collection(`rooms/${c}/seats`).onSnapshot(qs => {
    const m = {}; qs.docs.forEach(d => { m[d.id] = d.data(); }); S0.seats = m;
    { const kk = curKey(), op = S0.role ? H.other(S0.role) : null;
      if(kk && op && !S0.solo){ const sig = JSON.stringify(m[kk + '-' + op] || null); if(S0.oppSig && S0.oppSig.k === kk && S0.oppSig.s !== sig) H.sfx('opp', 15); S0.oppSig = {k: kk, s: sig}; } }
    const k = curKey();
    if(k){ const sig = JSON.stringify([m[k + '-A'] || null, m[k + '-B'] || null]); if(S0.sig[k] !== sig){ S0.sig[k] = sig; S0.lastChange[k] = H.now(); } }
    render();
  }, () => { setMsg('게임 기록 연결이 끊겼어요. 페이지를 다시 열어 주세요.', 'err'); render(); }));
  if(!S0.solo) S0.unsubs.push(S0.db.collection(`rooms/${c}/sync`).onSnapshot(onSync, () => {}));
  render();
}
function leaveRoom(silent){
  S0.unsubs.forEach(u => { try{ u(); }catch(e){} }); S0.unsubs = [];
  if(!silent){ S0.code = null; if(!S0.solo) ls.del('hub:last'); exitSolo(); }
  S0.room = null; S0.seats = {}; S0.role = null; render();
}
const roomUpdate = patch => guard(() => S0.db.doc('rooms/' + S0.code).update(patch));
const isDone = (r, k) => !!(r.done && r.done[k]);
function newMatch(gid){ const r = S0.room, nm = Math.max(r.seq || 0, r.match || 0) + 1; return roomUpdate({gameId: gid, match: nm, seq: nm, last: {[gid]: nm}, req: null}); }
function pickGame(gid){
  const r = S0.room, last = r.last && r.last[gid];
  if(last && !isDone(r, `${gid}-m${last}`)) return roomUpdate({gameId: gid, match: last, req: null});
  return newMatch(gid);
}
const toLobby = () => roomUpdate({gameId: null, req: null});
function requestRematch(){
  const r = S0.room, k = curKey();
  if(S0.solo || isDone(r, k) || S0.recSent[k]) return newMatch(r.gameId);
  return roomUpdate({req: {by: S0.role, key: k}});
}
// Record a finished game once (called from H.result); w = 'A' | 'B' | null.
H.record = (key, w) => {
  const r = S0.room; if(!r || isDone(r, key) || S0.recSent[key]) return;
  S0.recSent[key] = 1; setTimeout(() => roomUpdate({done: {[key]: w || 'D'}}), 0);
};
function forfeit(loser, why){
  const k = curKey(); if(!k) return;
  roomUpdate({done: {[k]: H.other(loser)}, ff: {[k]: {loser, why}}, req: null});
}

// ---------- render ----------
function brand(){
  const tog = (on, onLabel, offLabel, key, prop) => h('button', {type:'button', class:'fxbtn' + (on ? '' : ' off'), 'aria-pressed': on ? 'true' : 'false', 'aria-label': on ? onLabel : offLabel, title: on ? onLabel : offLabel, onclick: () => { FX[prop] = !FX[prop]; ls.set(key, FX[prop] ? '1' : '0'); if(FX[prop] && prop === 'sound') H.sfx('ok'); render(); }}, on ? onLabel.split(' ')[0] : offLabel.split(' ')[0]);
  return h('div', {class:'brand'}, h('div', {class:'mark', 'aria-hidden':'true'}, h('i'), h('i'), h('i'), h('i')), h('h1', {}, '두뇌 대결 리그'),
    h('div', {class:'fxtog'}, tog(FX.sound, '🔊 소리 켜짐', '🔇 소리 꺼짐', 'hub:snd', 'sound'), tog(FX.vib, '📳 진동 켜짐', '📴 진동 꺼짐', 'hub:vib', 'vib'),
      h('button', {type:'button', class:'fxbtn' + (MUS.on ? '' : ' off'), 'aria-pressed': MUS.on ? 'true' : 'false', 'aria-label': MUS.on ? '배경음악 켜짐' : '배경음악 꺼짐', title: MUS.on ? '배경음악 켜짐' : '배경음악 꺼짐', onclick: () => { MUS.on = !MUS.on; ls.set('hub:bgm', MUS.on ? '1' : '0'); audio(); startMusic(); render(); }}, '🎵')));
}
const msgEl = () => { const sh = S0.shake; S0.shake = false; return h('p', {class:'msg ' + S0.kind + (sh ? ' shake' : ''), role:'status'}, S0.msg); };

function render(){
  const ae = document.activeElement, fid = ae && ae.id; let ss = null, se = null;
  try{ ss = ae.selectionStart; se = ae.selectionEnd; }catch(e){}
  const app = document.getElementById('app'); app.textContent = '';
  app.append(brand());
  if(S0.state === 'loading'){ app.append(H.panel(h('p', {class:'muted'}, '연결 중…'))); return; }
  if(S0.browse) renderBrowse(app);
  else if(S0.state === 'none' && !S0.solo){
    app.append(H.panel(h('h2', {}, '지금은 둘이 하는 대결을 쓸 수 없어요'), h('p', {class:'muted'}, window.__netError || '인터넷 연결을 확인하고 새로고침해 주세요.')));
    app.append(H.panel(h('h2', {}, '혼자 하기'), h('p', {class:'muted small'}, '인터넷 없이 이 폰에서 봇과 대결해요.'), levelPicker(k => { S0.level = k; ls.set('hub:level', k); render(); }), H.btn(`봇과 대결하기 (${levelName()})`, () => enterSolo())));
    app.append(H.btn('게임 둘러보기', openBrowse, 'ghost'));
  }
  else if(!S0.code) renderHome(app);
  else renderRoom(app);
  if(fid){ const el = document.getElementById(fid); if(el && el !== document.activeElement){ try{ el.focus({preventScroll:true}); if(ss != null) el.setSelectionRange(ss, se); }catch(e){} } }
  resumeAnimations();
  saveLocals();
}
H.render = render;

function renderHome(app){
  const inp = h('input', {class:'code', id:'joincode', maxlength:'4', placeholder:'코드', autocomplete:'off', autocapitalize:'characters', 'aria-label':'방 코드'});
  inp.value = S0.homeCode; inp.addEventListener('input', () => { S0.homeCode = inp.value; });
  inp.addEventListener('keydown', e => { if(e.key === 'Enter') joinRoom(inp.value); });
  app.append(H.panel(h('p', {}, '둘이서 하는 두뇌 서바이벌 게임 모음이에요. 방을 하나 만들어 두면 그 안에서 게임을 골라가며 계속 대결하고, 전적이 쌓여요.'),
    h('div', {class:'legend'}, ...['duel','speed','variant','bonus'].map(c => h('span', {class:'badge ' + c}, H.CAT[c]))),
    H.note(`게임 ${H.games.length}종 · 대결은 직접 맞붙기, 속도전은 같은 문제 먼저 풀기, 변형은 2인용으로 바꾼 규칙이에요.`)));
  app.append(H.panel(h('h2', {}, '둘이 하기'), H.btn('방 만들기', createRoom, '', S0.readOnly), h('p', {class:'muted small'}, '또는 상대가 알려준 코드로 참가'), H.row(inp, H.btn('참가', () => joinRoom(inp.value), 'ghost'))));
  app.append(H.panel(h('h2', {}, '혼자 하기'), h('p', {class:'muted small'}, '봇과 대결해요. 인터넷 없이도 되고, 기록은 이 폰에 난이도별로 쌓여요.'),
    h('p', {class:'small'}, '난이도'), levelPicker(k => { S0.level = k; ls.set('hub:level', k); render(); }),
    H.btn(`봇과 대결하기 (${levelName()})`, () => enterSolo())));
  app.append(H.btn('게임 종류와 규칙 둘러보기', openBrowse, 'ghost'));
  app.append(msgEl());
}
function renderBrowse(app){
  app.append(h('div', {class:'split'}, H.btn('← 처음으로', () => { S0.browse = false; render(); window.scrollTo(0, 0); }, 'ghost sm'), h('span', {class:'muted small'}, `게임 ${H.games.length}종`)));
  app.append(H.panel(h('p', {}, '게임을 누르면 규칙이 펼쳐져요.'), h('div', {class:'legend'}, ...[['duel','직접 맞붙기'],['speed','같은 문제 먼저 풀기'],['variant','2인용으로 바꾼 규칙'],['bonus','번외']].map(([c, t]) => h('span', {class:'row', style:{gap:'4px'}}, h('span', {class:'badge ' + c}, H.CAT[c]), h('span', {class:'small muted'}, t))))));
  H.SECTIONS.forEach(([sec, title]) => {
    const list = H.games.filter(g => g.sec === sec); if(!list.length) return;
    app.append(h('h2', {class:'sec'}, title));
    list.forEach(g => {
      const d = h('details', {class:'rules'}, h('summary', {}, h('span', {class:'row', style:{display:'inline-flex', gap:'8px'}}, h('span', {class:'badge ' + g.cat}, H.CAT[g.cat]), h('b', {}, g.name), h('span', {class:'muted small'}, g.blurb))),
        h('ul', {}, ...g.rules.map(t => h('li', {class: t.startsWith('집 규칙') ? 'muted' : null}, t))),
        g.noSolo ? h('p', {class:'muted small', style:{marginTop:'6px'}}, '둘이서만 할 수 있어요.') : h('p', {class:'muted small', style:{marginTop:'6px'}}, '혼자 하기(봇)도 돼요.'));
      if(S0.open === g.id) d.open = true;
      d.addEventListener('toggle', () => { if(d.open) S0.open = g.id; });
      app.append(d);
    });
  });
}
function renderRoom(app){
  const r = S0.room;
  const top = h('div', {class:'split'}, h('span', {class:'pill'}, S0.solo ? `혼자 하기 · 봇 ${levelName()}` : `방 ${S0.code}`), H.btn(S0.solo ? '나가기' : '방 나가기', () => leaveRoom(), 'ghost sm'));
  app.append(top);
  if(!r){ app.append(H.panel(h('p', {class:'muted'}, S0.slow ? '연결이 늦어지고 있어요. 잠시만 기다려 주세요.' : '방 불러오는 중…'))); app.append(msgEl()); return; }
  const my = S0.role;
  if(!my){
    app.append(H.panel(h('h2', {}, '이 방은 이미 두 명이 있어요'), h('p', {class:'muted'}, '다른 기기에서 하던 방이라면 내 자리를 골라 이어서 할 수 있어요.'),
      H.row(H.btn('방장 자리로', () => roomUpdate({A:S0.cid}), 'ghost wide'), H.btn('참가자 자리로', () => roomUpdate({B:S0.cid}), 'ghost wide'))));
    app.append(msgEl()); return;
  }
  if(!r[H.other(my)]){
    app.append(H.panel(h('p', {class:'muted'}, '상대에게 이 코드를 알려주세요'), h('div', {class:'bigcode'}, S0.code), H.note('상대가 같은 링크를 열고 코드를 입력하면 게임 목록이 열려요.')));
    app.append(msgEl()); return;
  }
  if(!r.gameId || !H.byId[r.gameId]) return renderLobby(app);
  renderGame(app);
}
function tally(){
  const r = S0.room, my = S0.role, op = H.other(my), all = {w:0, l:0, d:0}, per = {};
  Object.entries(r.done || {}).forEach(([k, v]) => {
    const gid = k.split('-m')[0]; const p = per[gid] || (per[gid] = {w:0, l:0, d:0});
    const t = v === my ? 'w' : v === op ? 'l' : 'd'; p[t]++; all[t]++;
  });
  return {all, per};
}
function renderLobby(app){
  const r = S0.room, t = tally();
  app.append(h('div', {class:'record'},
    h('div', {class:'rc me'}, h('span', {}, '나'), h('b', {}, String(t.all.w))),
    h('div', {class:'rc-mid'}, h('span', {class:'muted small'}, '리그 전적'), h('span', {class:'small'}, `무승부 ${t.all.d}`)),
    h('div', {class:'rc'}, h('span', {}, S0.solo ? '봇' : '상대'), h('b', {}, String(t.all.l)))));
  if(S0.solo) app.append(H.panel(h('div', {class:'split'}, h('span', {class:'small'}, '봇 난이도 (전적은 난이도별로 따로)'), levelPicker(k => { if(k !== S0.level) enterSolo(k); }))));
  app.append(h('p', {class:'muted small'}, S0.solo ? '봇과 대결할 게임을 고르세요.' : '게임을 누르면 두 사람 화면이 함께 그 게임으로 넘어가요. 하다 만 게임은 이어서 해요.'));
  H.SECTIONS.forEach(([sec, title]) => {
    const list = H.games.filter(g => g.sec === sec); if(!list.length) return;
    app.append(h('h2', {class:'sec'}, title));
    const grid = h('div', {class:'cards'});
    list.forEach(g => {
      const last = r.last && r.last[g.id], live = last && !isDone(r, `${g.id}-m${last}`), p = t.per[g.id];
      const off = S0.solo && g.noSolo;
      grid.append(h('button', {type:'button', class:'gcard', disabled: off, style: off ? {opacity:.45} : null, onclick: () => pickGame(g.id)},
        h('div', {class:'row'}, h('span', {class:'badge ' + g.cat}, H.CAT[g.cat]), live ? h('span', {class:'badge live'}, '진행 중') : null, off ? h('span', {class:'small muted'}, '둘이서만') : null),
        h('b', {}, g.name), h('span', {class:'muted small'}, g.blurb),
        p ? h('span', {class:'small gstat'}, `${p.w}승 ${p.l}패` + (p.d ? ` ${p.d}무` : '')) : null));
    });
    app.append(grid);
  });
  app.append(msgEl());
}
function rulesBox(g){
  return h('details', {class:'rules'}, h('summary', {}, '규칙 보기'), h('ul', {}, ...g.rules.map(t => h('li', {class: t.startsWith('집 규칙') ? 'muted' : null}, t))));
}
const STALL = 5 * 60 * 1000;
function renderGame(app){
  const ctx = makeCtx(), g = H.byId[ctx.id], r = S0.room, k = ctx.key, done = isDone(r, k);
  app.append(h('div', {class:'gamehead'},
    H.btn('← 목록', toLobby, 'ghost sm'),
    h('div', {class:'gtitle'}, h('h2', {}, g.name), h('span', {class:'badge ' + g.cat}, H.CAT[g.cat])),
    H.btn(done || S0.solo ? '새 판' : '새 판 요청', requestRematch, 'ghost sm', !done && !!(r.req && r.req.key === k))));
  if(S0.solo){
    app.append(h('p', {class:'muted small center'}, `🤖 봇(${levelName()})과 대결 중 · 화면의 "상대"는 봇이에요`));
    if(S0.botThinking === k) app.append(h('div', {class:'botline thinking'}, h('span', {class:'dots', 'aria-hidden':'true'}, h('i'), h('i'), h('i')), '봇이 생각 중…'));
    if(S0.botLog && S0.botLog.key === k && S0.botLog.items.length){
      const it = S0.botLog.items;
      app.append(h('div', {class:'botlog', role:'status'}, ...it.map((t, i) => h('div', {class: i === it.length - 1 ? 'now' + H.fresh('botlog' + S0.botLog.n) : 'old'}, (i === it.length - 1 ? '🤖 봇: ' : '· ') + t))));
    }
  }
  if(!done && r.req && r.req.key === k){
    app.append(r.req.by === ctx.my
      ? H.panel(h('p', {}, '상대에게 새 판을 요청했어요. 수락하면 지금 판은 기록 없이 끝나요.'), H.btn('요청 취소', () => roomUpdate({req:null}), 'ghost sm'))
      : H.panel(h('h2', {}, '상대가 새 판을 요청했어요'), h('p', {class:'muted small'}, '수락하면 지금 판은 기록 없이 끝나고 새로 시작해요.'), H.row(H.btn('수락', () => newMatch(r.gameId)), H.btn('거절', () => roomUpdate({req:null}), 'ghost'))));
  }
  const ff = r.ff && r.ff[k];
  S0.curKey = k; S0.freshOK = S0.painted.has(k);
  let nodes;
  if(ff){ const w = H.other(ff.loser); nodes = H.panel(h('div', {class:'banner ' + (w === ctx.my ? 'win' : 'lose')}, w === ctx.my ? '승리!' : '패배'), h('p', {class:'muted center'}, ff.loser === ctx.my ? (ff.why === 'timeout' ? '시간 초과로 졌어요' : '기권했어요') : (ff.why === 'timeout' ? '상대가 시간 초과했어요' : '상대가 기권했어요')), H.btn('한 판 더', () => newMatch(r.gameId))); }
  else {
    try{ nodes = g.render(ctx); }
    catch(e){ console.error(e); nodes = H.panel(h('p', {class:'msg err'}, '화면을 그리다 문제가 생겼어요. "새 판 요청"으로 다시 시작해 주세요.'), h('p', {class:'muted small'}, String(e && e.message))); }
  }
  [].concat(nodes).flat(Infinity).forEach(n => n && app.append(n));
  S0.painted.add(k);
  app.append(msgEl());
  if(!done && !ff && !S0.solo){
    const idle = H.now() - (S0.lastChange[k] || H.now());
    if(idle > STALL){
      const c = S0.confirm === 'stall';
      app.append(H.panel(h('p', {}, `${Math.floor(idle / 60000)}분째 진행이 없어요.`), H.note('상대가 자리를 비웠다면 시간 초과로 내 승리 처리할 수 있어요. 내가 둘 차례라면 먼저 두세요.'),
        H.btn(c ? '정말 승리 처리할까요?' : '시간 초과 승리', () => { if(c){ S0.confirm = null; forfeit(ctx.op, 'timeout'); } else { S0.confirm = 'stall'; render(); } }, c ? 'warn sm' : 'ghost sm')));
    }
  }
  const fc = S0.confirm === 'forfeit';
  app.append(rulesBox(g));
  if(!done && !ff) app.append(h('div', {class:'row', style:{justifyContent:'flex-end'}}, H.btn(fc ? '정말 기권할까요?' : '기권하기', () => { if(fc){ S0.confirm = null; forfeit(ctx.my, 'forfeit'); } else { S0.confirm = 'forfeit'; render(); setTimeout(() => { if(S0.confirm === 'forfeit'){ S0.confirm = null; render(); } }, 4000); } }, fc ? 'warn sm' : 'ghost sm')));
}

// ---------- ticking ----------
setInterval(() => {
  const now = H.now();
  let urgent = null;
  document.querySelectorAll('[data-deadline]').forEach(el => {
    const left = +el.getAttribute('data-deadline') - now, total = +el.getAttribute('data-total') || 0;
    const tt = el.querySelector('.tt') || el; tt.textContent = H.fmt(left);
    el.classList.toggle('warn', left < 30000);
    if(total){
      const pct = Math.max(0, Math.min(100, left / total * 100)), bar = el.querySelector('.tbar i');
      if(bar) bar.style.width = pct + '%';
      el.classList.toggle('lv-ok', pct > 50); el.classList.toggle('lv-mid', pct <= 50 && pct > 25); el.classList.toggle('lv-low', pct <= 25 || left <= 10000);
    }
    if(el.dataset.mine && left > 0 && left <= 10000 && (urgent == null || left < urgent)) urgent = left;
    if(left <= 0 && !el.dataset.fired){ el.dataset.fired = '1'; setTimeout(render, 50); }
  });
  document.body.classList.toggle('hurry', urgent != null);
  document.body.classList.toggle('hurry5', urgent != null && urgent <= 5000);
  { const r = S0.room, k = curKey(), playing = r && r.gameId && k && !(r.done && r.done[k]) && !(r.ff && r.ff[k]);
    MUS.mood = playing ? (urgent != null ? 'hurry' : 'game') : 'lobby'; }
  if(urgent != null){
    const sec = Math.ceil(urgent / 1000);
    if(S0.tickSec !== sec){ S0.tickSec = sec; if(sec <= 5){ H.sfx('beat'); if(FX.vib && typeof navigator !== 'undefined' && navigator.vibrate) try{ navigator.vibrate(25); }catch(e){} } else H.sfx('tick'); }
  } else S0.tickSec = null;
  if((S0.state === 'ready' || S0.solo) && S0.room && S0.room.gameId && H.byId[S0.room.gameId] && S0.room.B && S0.room.A && S0.role){
    const g = H.byId[S0.room.gameId], k = curKey();
    if(g.tick){ try{ g.tick(makeCtx()); }catch(e){ console.error(e); } }
    if(S0.solo && !isDone(S0.room, k) && !(S0.room.ff && S0.room.ff[k])){
      if(g.tick){ try{ g.tick(makeCtx('B')); }catch(e){ console.error(e); } }
      if(g.bot && !S0.botPending && Date.now() >= (S0.botNext || 0)){
        const bc = makeCtx('B'), patches = [];
        bc.write = p => { patches.push(p); return Promise.resolve(true); };
        let acted = false; try{ acted = g.bot(bc); }catch(e){ console.error(e); }
        if(acted && patches.length){
          const key = k, commit = () => {
            S0.botPending = false; S0.botThinking = null;
            if(curKey() !== key){ S0.botNext = Date.now() + 400; render(); return; }
            const real = makeCtx('B'); patches.forEach(p => writeSeat(real.key + '-B', p));
            if(!quiet) H.sfx('bot', 15);
            const text = H.botSay ? H.botSay(g.id, patches[patches.length - 1]) : null;
            if(text){ S0.botLog = S0.botLog && S0.botLog.key === key ? S0.botLog : {key, items: [], n: 0}; S0.botLog.items.push(text); S0.botLog.n++; S0.botLog.items = S0.botLog.items.slice(-3); }
            S0.botNext = Date.now() + 700; render();
          };
          const quiet = patches.every(p => p.ready != null && Object.keys(p).length === 1) || g.cat === 'speed' || g.cat === 'bonus' || g.id === 'lawn';
          if(quiet) commit();
          else { S0.botPending = true; S0.botThinking = key; render(); setTimeout(commit, 1200 + Math.random() * 1300); }
        } else S0.botNext = Date.now() + 400;
      }
    }
    const idle = H.now() - (S0.lastChange[k] || H.now());
    if(idle > STALL && !S0.stallShown){ S0.stallShown = true; render(); }
    if(idle <= STALL) S0.stallShown = false;
  }
}, 500);

// ---------- boot ----------
H.boot = async () => {
  render();
  S0.cid = ls.get('hub:cid');
  if(!S0.cid){ S0.cid = 'd' + Math.random().toString(36).slice(2, 12); ls.set('hub:cid', S0.cid); }
  const c = window.claude;
  if(!c || !c.use){ S0.state = 'none'; render(); return; }
  let user = null;
  try{ S0.db = await c.use('db'); }catch(e){ S0.db = null; }
  try{ user = await c.use('user'); }catch(e){}
  try{ S0.sample = await c.use('sample'); }catch(e){ S0.sample = null; }
  if(!S0.db){ S0.state = 'none'; render(); return; }
  try{ S0.uid = user ? await user.id() : null; }catch(e){}
  if(S0.uid) S0.cid = S0.uid;
  try{ if(user && (await user.can('data.write')) === false){ S0.readOnly = true; setMsg('보기 전용이라 게임에 참가할 수 없어요. 만든 사람에게 편집자로 초대해 달라고 해 주세요.', 'err'); } }catch(e){}
  S0.state = 'ready';
  const last = ls.get('hub:last');
  if(last) enterRoom(last); else render();
};
})();
