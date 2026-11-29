// Solo-mode opponents. Each bot gets a context for seat B and returns true when it wrote a move.
// They play legal moves; ctx.level ('easy' | 'normal' | 'hard') sets how fast, accurate and far-sighted they are.
(() => {
const H = HUB, P = H.poly, R = () => Math.random();
const pick = a => a[Math.floor(R() * a.length)];
const shuffle = a => { const b = [...a]; for(let i = b.length - 1; i > 0; i--){ const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const LV = ctx => ({normal:1, hard:2})[ctx.level] || 0;
const by = (ctx, a) => a[LV(ctx)];
const bot = (id, fn) => { if(H.byId[id]) H.byId[id].bot = fn; };
const ready = ctx => { if(!ctx.me.ready){ ctx.write({ready: H.now()}); return true; } return false; };
H.byId.hword && (H.byId.hword.noSolo = true);

// ---------- speed races: the bot "solves" after a random time ----------
const speedBot = (opts, lo, hi, missRate = 0) => ctx => {
  if(ready(ctx)) return true;
  const sp = H.speed(ctx, opts); if(sp.phase !== 'solve') return false;
  const p = sp.p, me = ctx.me;
  if((me.done && me.done[p]) || (me.gu && me.gu[p])) return false;
  const k = 'at' + p;
  const f = by(ctx, [1, .6, .35]);
  if(!ctx.L[k]) ctx.L[k] = sp.startAt + (lo + R() * (hi - lo)) * f * 1000;
  if(H.now() < ctx.L[k]) return false;
  ctx.write(R() < missRate * by(ctx, [1, .6, .2]) ? {gu: {[p]: H.now()}} : {done: {[p]: H.now()}});
  return true;
};
bot('cubes', speedBot({target:2, maxP:3}, 18, 50));
bot('rects', speedBot({target:2, maxP:5, limit:300000}, 70, 200, .25));
bot('pieces', speedBot({target:2, maxP:3}, 45, 140));
bot('scode', speedBot({target:2, maxP:3}, 60, 170));
bot('fence', speedBot({target:2, maxP:3}, 80, 220));
bot('sym', speedBot({target:2, maxP:3}, 80, 210));
bot('magic', speedBot({target:1, maxP:1}, 240, 480));

bot('diff', ctx => {
  if(ready(ctx)) return true;
  const tl = H.diffTest.timeline(ctx); if(!tl || tl.over || tl.gap) return false;
  const r = tl.r; if(ctx.me.sub && ctx.me.sub[r]) return false;
  const k = 'at' + r; if(!ctx.L[k]) ctx.L[k] = tl.bs + (25 + R() * 70) * by(ctx, [1, .7, .45]) * 1000;
  if(H.now() < ctx.L[k]) return false;
  const lo = by(ctx, [1, 2, 4]), hi = by(ctx, [4, 5, 5]);
  const right = shuffle(tl.pz.idx).slice(0, lo + Math.floor(R() * (hi - lo + 1)));
  const wrong = shuffle([...Array(25).keys()].filter(i => !tl.pz.idx.includes(i))).slice(0, 5 - right.length - Math.floor(R() * 2));
  ctx.write({sub: {[r]: {c: [...right, ...wrong].slice(0, 5), t: H.now()}}});
  return true;
});
bot('flags', ctx => {
  if(ready(ctx)) return true;
  const tl = H.flagsTest.timeline(ctx); if(!tl || tl.over || tl.gap || H.now() < tl.qs) return false;
  const r = tl.r; if(ctx.me.sub && ctx.me.sub[r]) return false;
  const k = 'at' + r; if(!ctx.L[k]) ctx.L[k] = tl.qs + (5 + R() * 10) * by(ctx, [1, .7, .5]) * 1000;
  if(H.now() < ctx.L[k]) return false;
  const acc = by(ctx, [.65, .82, .95]);
  ctx.write({sub: {[r]: {a: tl.pz.qs.map(q => R() < acc ? q.opts.indexOf(q.ans) : Math.floor(R() * 4)), t: H.now()}}});
  return true;
});
bot('lawn', ctx => {
  if(ready(ctx)) return true;
  const start = H.startAt(ctx); if(!start || H.now() < start || H.isNum(ctx.me.fin)) return false;
  if(!ctx.L.at) ctx.L.at = start + (100 + R() * 150) * by(ctx, [1, .75, .55]) * 1000;
  if(H.now() < ctx.L.at) return false;
  const {cells, pieces} = H.lawnTest.gen(ctx);
  let best = 0;
  for(let trial = 0; trial < by(ctx, [1, 4, 25]); trial++){
  const free = new Set(cells.map(c => c.join(',')));
  let score = 0;
  pieces.forEach(pc => {
    if(R() < by(ctx, [.15, .05, 0])) return;
    for(const rot of shuffle([0, 1, 2, 3])){
      const sh = P.rotN(pc, rot);
      for(const [cx, cy] of shuffle(cells)){
        const cs = sh.map(([x, y]) => [x + cx, y + cy]);
        if(cs.every(c => free.has(c.join(',')))){ cs.forEach(c => free.delete(c.join(','))); score += pc.length; return; }
      }
    }
  });
  best = Math.max(best, score);
  }
  ctx.write({fin: H.now(), score: best});
  return true;
});
bot('mpoker', ctx => {
  if(ready(ctx)) return true;
  const start = H.startAt(ctx); if(!start || H.now() < start + 23000 || ctx.me.pick) return false;
  const deck = ctx.L.deck || (ctx.L.deck = ctx.rand('deck').shuffle([...Array(52).keys()]));
  const g = deck.slice(0, 16), comm = deck.slice(16, 19).map(H.pokerTest.card);
  let best = null, bv = null;
  for(let i = 0; i < 16; i++) for(let j = i + 1; j < 16; j++){
    const v = H.pokerTest.evalHand([H.pokerTest.card(g[i]), H.pokerTest.card(g[j]), ...comm]);
    if(!bv || H.pokerTest.cmp(v, bv) > 0){ bv = v; best = [i, j]; }
  }
  const pickPair = R() < by(ctx, [.45, .75, .95]) ? best : (() => { const a = shuffle([...Array(16).keys()]); return [a[0], a[1]]; })();
  ctx.write({pick: pickPair});
  return true;
});

// ---------- 수식 신호등: secret from a generated pool, guesses filtered by feedback ----------
const OPS = ['+', '−', '×', '÷', '^'];
function eqPool(n){
  const out = new Set(); let guard = 0;
  while(out.size < n && guard++ < 40000){
    const k = 5 + Math.floor(R() * 3), lhs = [];
    while(lhs.length < k){
      const num = String(1 + Math.floor(R() * (R() < .7 ? 9 : 99)));
      if(lhs.length + num.length > k) break;
      lhs.push(...num);
      if(lhs.length < k - 1) lhs.push(pick(OPS));
    }
    if(lhs.length !== k || OPS.includes(lhs[lhs.length - 1])) continue;
    const v = H.eqTest.valueOf(lhs); if(!v || v.d !== 1n || v.n < 0n) continue;
    const rhs = String(v.n); if(k + 1 + rhs.length !== 9) continue;
    const cs = [...lhs, '=', ...rhs];
    if(!H.eqTest.checkSecret(cs)) out.add(cs.join(''));
  }
  return [...out];
}
function chooseGuess(cand, n){
  if(n <= 1 || cand.length <= 2) return pick(cand);
  const sample = shuffle(cand).slice(0, n), ref = cand.length > 300 ? shuffle(cand).slice(0, 300) : cand;
  let best = null, bs = Infinity;
  for(const g of sample){ const m = new Map(); for(const c of ref){ const k = H.eqTest.score([...g], [...c]); m.set(k, (m.get(k) || 0) + 1); } let e = 0; m.forEach(v => e += v * v); if(e < bs){ bs = e; best = g; } }
  return best;
}
bot('eq', ctx => {
  const L = ctx.L, size = by(ctx, [1500, 2500, 4000]);
  if(!ctx.me.ready){
    L.pool = L.pool || eqPool(size);
    const s = pick(L.pool); ctx.saveLocal('secret', s); L.secret = [...s];
    ctx.write({ready: H.now(), guesses: {}, marks: {}});
    return true;
  }
  const st = H.eqTest.derive(ctx); if(st.phase !== 'play') return false;
  if(ctx.me.guesses && ctx.me.guesses[st.cur] !== undefined) return false;
  L.pool = L.pool || eqPool(size);
  const fits = c => st.rounds.every(x => !x.mg || H.eqTest.score([...x.mg], [...c]) === x.mm);
  let cand = L.pool.filter(fits);
  if(!cand.length && !L.extra){ L.extra = 1; L.pool = L.pool.concat(eqPool(1500)); cand = L.pool.filter(fits); }
  let guess = cand.length ? chooseGuess(cand, by(ctx, [1, 8, 40])) : null;
  if(!guess){
    // Out of known candidates: keep every green in place and fill the rest from yellow/unknown symbols (a guess may be a false equation).
    const green = Array(9).fill(null), bad = new Set(), maybe = new Set();
    st.rounds.forEach(x => { if(!x.mg) return; [...x.mg].forEach((ch, i) => { if(x.mm[i] === 'G') green[i] = ch; else if(x.mm[i] === 'Y') maybe.add(ch); else bad.add(ch); }); });
    const syms = ['0','1','2','3','4','5','6','7','8','9','+','−','×','÷','^','='].filter(ch => !bad.has(ch) || maybe.has(ch));
    guess = green.map(g => g || pick([...maybe].length && R() < .5 ? [...maybe] : syms)).join('');
  }
  ctx.write({guesses: {[st.cur]: guess}});
  return true;
});

// ---------- 포인트 오목 ----------
bot('omok', ctx => {
  const st = H.omokTest.replay(ctx.m, ctx.docs.A, ctx.docs.B); if(st.result) return false;
  const g = st.stage, me = ctx.my, N = 15, D4 = [[1,0],[0,1],[1,1],[-1,1]];
  const near = (x, y, who) => { let c = 0; for(let dy = -2; dy <= 2; dy++) for(let dx = -2; dx <= 2; dx++){ const X = x + dx, Y = y + dy; if(X >= 0 && Y >= 0 && X < N && Y < N && st.board[Y][X] === who) c++; } return c; };
  const line = (x, y, who) => { let b = 1; for(const [dx, dy] of D4){ let c = 1; for(const sg of [1, -1]){ let X = x + dx * sg, Y = y + dy * sg; while(X >= 0 && Y >= 0 && X < N && Y < N && st.board[Y][X] === who){ c++; X += dx * sg; Y += dy * sg; } } b = Math.max(b, c); } return b; };
  const lv = LV(ctx);
  const val = (x, y) => lv === 0 ? 1 + near(x, y, me) + near(x, y, ctx.op) : Math.pow(line(x, y, me), 2) + .9 * Math.pow(line(x, y, ctx.op), 2) + (line(x, y, me) >= 5 ? 200 : 0) + (line(x, y, ctx.op) >= 5 ? 150 : 0) + .3 * near(x, y, me);
  if(g.step === 'pick'){
    if(g.chooser !== me) return false;
    let best = null, bs = -1;
    for(let t = 0; t < by(ctx, [400, 900, 2500]); t++){
      const x = Math.floor(R() * N), y = Math.floor(R() * N), [dx, dy] = pick(D4);
      const pts = [0, 1, 2].map(i => [x + dx * i, y + dy * i]);
      if(H.omokTest.pErr(pts, st.board)) continue;
      const sc = (lv === 0 ? pts.reduce((s, [a, b]) => s + near(a, b, me) * 2 + near(a, b, ctx.op), 0) : pts.reduce((s, [a, b]) => s + val(a, b), 0)) + R() * by(ctx, [3, 1.5, .3]);
      if(sc > bs){ bs = sc; best = pts; }
    }
    if(!best) return false;
    ctx.write({picks: {[g.r]: best}}); return true;
  }
  const ok = me === 'A' ? g.okA : g.okB; if(ok) return false;
  const av = g.av[me], spend = Math.max(3, Math.min(av, Math.round(av * (by(ctx, [.5, .6, .65]) + R() * .3))));
  const w = g.pts.map(([x, y]) => val(x, y) + R() * by(ctx, [2, 1, .3])), tw = H.sum(w);
  let b = w.map(v => Math.max(1, Math.floor(spend * v / tw)));
  while(H.sum(b) > av){ const i = b.indexOf(Math.max(...b)); b[i]--; }
  ctx.write({bids: {[g.r]: b}}); return true;
});

// ---------- 벽바둑 2 ----------
bot('wallgo', ctx => {
  const st = H.wallTest.replay(ctx.m, ctx.docs); if(st.over || st.turn !== ctx.my) return false;
  const me = ctx.my, wr = a => ctx.write({acts: {[st.n]: a}});
  if(st.phase === 'place'){
    const mine = st.ps.filter(p => p.o === me);
    const cand = []; for(let y = 0; y < 7; y++) for(let x = 0; x < 7; x++) if(!st.ps.some(p => p.x === x && p.y === y)) cand.push([x, y, Math.min(...mine.map(p => Math.abs(p.x - x) + Math.abs(p.y - y)))]);
    cand.sort((a, b) => b[2] - a[2]);
    const [x, y] = pick(cand.slice(0, 8)); wr({t:'place', x, y}); return true;
  }
  // Territory estimate: each square belongs to whoever's piece reaches it first (walls respected); finished regions count double.
  const evalPos = (ps2, walls2, who) => {
    const N7 = 7, dist = {A: Array(49).fill(99), B: Array(49).fill(99)};
    ['A','B'].forEach(o => { const q = []; ps2.forEach(p => { if(p.o === o){ dist[o][p.y * N7 + p.x] = 0; q.push([p.x, p.y]); } });
      while(q.length){ const [x, y] = q.shift(), d = dist[o][y * N7 + x];
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx, dy]) => { const X = x + dx, Y = y + dy; if(X < 0 || Y < 0 || X >= N7 || Y >= N7) return;
          const k = dx === 1 ? `v,${x},${y}` : dx === -1 ? `v,${x - 1},${y}` : dy === 1 ? `h,${x},${y}` : `h,${x},${y - 1}`;
          if(walls2.has(k) || dist[o][Y * N7 + X] <= d + 1) return; dist[o][Y * N7 + X] = d + 1; q.push([X, Y]); }); } });
    let sc = 0; const op = who === 'A' ? 'B' : 'A';
    for(let i = 0; i < 49; i++){ if(dist[who][i] < dist[op][i]) sc++; else if(dist[op][i] < dist[who][i]) sc--; }
    H.wallTest.regions(ps2, walls2).forEach(r => { if(r.owners.size === 1) sc += r.owners.has(who) ? r.size : -r.size; });
    return sc;
  };
  const movesOf = (ps0, walls0, who) => { const out = [], must = H.wallTest.canWallAny(ps0, walls0, who); ps0.forEach((p, i) => { if(p.o !== who) return; H.wallTest.dests(ps0, walls0, i).forEach(([x, y]) => { const ps2 = ps0.map((q, j) => j === i ? {...q, x, y} : q); const es = H.wallTest.edgesAround(walls0, x, y); if(must && !es.length) return; (es.length ? es : [null]).forEach(w => { const walls2 = new Set(walls0); if(w) walls2.add(w); out.push({a:{t:'move', p:i, x, y, w}, ps2, walls2}); }); }); }); return out; };
  if(LV(ctx) === 2){
    const mine = movesOf(st.ps, st.walls, me).map(m => ({...m, s: evalPos(m.ps2, m.walls2, me)})).sort((a, b) => b.s - a.s).slice(0, 10);
    let bestH = null, bh = -Infinity;
    mine.forEach(m => { const reps = movesOf(m.ps2, m.walls2, ctx.op); let worst = 0; reps.forEach(r => { worst = Math.max(worst, evalPos(r.ps2, r.walls2, ctx.op)); }); const sc = m.s - .8 * worst + R() * .1; if(sc > bh){ bh = sc; bestH = m.a; } });
    if(bestH){ wr(bestH); return true; }
  }
  let best = null, bs = -Infinity; const must = H.wallTest.canWallAny(st.ps, st.walls, me);
  st.ps.forEach((p, i) => { if(p.o !== me) return;
    H.wallTest.dests(st.ps, st.walls, i).forEach(([x, y]) => {
      const ps2 = st.ps.map((q, j) => j === i ? {...q, x, y} : q);
      const es = H.wallTest.edgesAround(st.walls, x, y);
      if(must && !es.length) return;
      (es.length ? es : [null]).forEach(w => {
        const walls2 = new Set(st.walls); if(w) walls2.add(w);
        let sc = 0;
        if(LV(ctx) === 0) H.wallTest.regions(ps2, walls2).forEach(r => { if(r.owners.size === 1) sc += r.owners.has(me) ? r.size : -r.size; else if(r.owners.has(me)) sc += r.size * .3; });
        else sc = evalPos(ps2, walls2, me);
        sc += R() * by(ctx, [2, .6, .1]);
        if(sc > bs){ bs = sc; best = {t:'move', p:i, x, y, w}; }
      });
    });
  });
  if(!best) return false;
  wr(best); return true;
});

// ---------- 그라데이션 ----------
const GRAD = [[0,1,2,3,5,7,9],[1,2,3,4,5,6,9],[0,0,1,5,7,8,9],[1,1,2,4,6,7,9],[0,2,3,4,5,7,8],[2,2,3,4,5,6,7],[0,1,1,2,8,9,9]];
bot('grad', ctx => {
  if(!H.gradTest.vArr(ctx.me.arr)){ ctx.write({arr: pick(GRAD.filter(H.gradTest.vArr))}); return true; }
  if(!H.gradTest.vArr(ctx.opp.arr)) return false;
  const st = H.gradTest.replay(ctx.m, ctx.docs); if(st.step === 'over') return false;
  const me = ctx.my, free = [0,1,2,3,4,5,6].filter(i => !st.used[me].has(i));
  if(st.step === 'lead' && st.leader === me){ ctx.write({play: {[st.r]: pick(free)}}); return true; }
  if(st.step === 'follow' && st.leader !== me){
    const SH = [0,1,2,3,2,1,0], sh = SH[st.lp];
    const guess = sh === 0 ? 4.5 : sh === 1 ? 3.5 : sh === 2 ? 4 : 4.5;
    const arr = ctx.me.arr, above = free.filter(i => arr[i] > guess).sort((a, b) => arr[a] - arr[b]);
    const choice = R() < by(ctx, [.6, .8, .95]) && above.length ? above[0] : free.sort((a, b) => arr[a] - arr[b])[0];
    ctx.write({play: {[st.r]: choice}}); return true;
  }
  return false;
});

// ---------- 수식의 탑 ----------
const TMOVES = []; for(let k = 1; k <= 6; k++) TMOVES.push(['m', k]); for(let k = 2; k <= 7; k++) TMOVES.push(['f', k]);
function towerPath(start, target, maxD){
  const prev = new Map([[start, null]]), q = [[start, 0]];
  while(q.length){ const [s, d] = q.shift(); if(H.towerTest.value(s) === target){ const path = []; let c = s; while(prev.get(c)){ const [p, mv] = prev.get(c); path.unshift(mv); c = p; } return path; }
    if(d >= maxD) continue; for(const mv of TMOVES){ const n = H.towerTest.apply(s, mv); if(!prev.has(n)){ prev.set(n, [s, mv]); q.push([n, d + 1]); } } }
  return null;
}
bot('tower', ctx => {
  const g = H.towerTest.replay(ctx); if(g.over) return false;
  const me = ctx.my, wr = patch => ctx.write({tw: {[g.r]: patch}});
  if(g.stage === 'bid' && g.bidder === me){ wr({bid: g.pz.min + (R() < by(ctx, [.5, .7, 1]) ? 0 : 1)}); return true; }
  if(g.stage === 'under' && g.other === me){ wr({under: g.bid > g.pz.min && R() < by(ctx, [.7, .9, 1]) ? g.pz.min : 0}); return true; }
  if(g.stage === 'solve' && g.ex === me){
    const path = R() < by(ctx, [.85, .95, 1]) ? towerPath(g.pz.start, g.pz.target, g.n) : null;
    wr(path ? {sol: path} : {giveup: true}); return true;
  }
  return false;
});

// ---------- 무거운 13 ----------
bot('heavy13', ctx => {
  const st = H.h13Test.replay(ctx.m, ctx.docs); if(st.over) return false;
  const me = ctx.my;
  if(st.stage === 'pick'){
    if(me === 'A' ? st.okA : st.okB) return false;
    const cs = [0,1,2,3,4,5,6].filter(c => !st.usedC[me].has(c)), ks = ['R','G','B','W'].filter(k => st.usedK[me][k] < ({R:2, G:2, B:2, W:1})[k]);
    if(LV(ctx) === 0){
      const k = pick(ks), col = k === 'W' ? ['R','G','B'].sort((a, b) => H.sum(st.ped[a]) - H.sum(st.ped[b]))[0] : null;
      const c = R() < .5 ? Math.min(...cs) : pick(cs);
      ctx.write({pk: {[st.r]: {c, k, col}}}); return true;
    }
    let best = null, bs = Infinity;
    cs.forEach(c => ks.forEach(k => (k === 'W' ? ['R','G','B'] : [k]).forEach(col => {
      const sum = H.sum(st.ped[col]), take = sum + c >= 13 ? st.ped[col].length : 0;
      const risk = take * 10 - (take ? 0 : (sum + c) / 13 * (13 - sum - c < 3 ? -2 : 1)) + (k === 'W' ? 1.5 : 0) + (take ? 0 : -c * .3) + R() * by(ctx, [0, 2, .4]);
      if(risk < bs){ bs = risk; best = {c, k, col: k === 'W' ? col : null}; }
    })));
    ctx.write({pk: {[st.r]: best}}); return true;
  }
  if(st.stage === 'decide' && st.actor === me){
    const take = H.sum(st.ped[st.col]) + st.pk[me].c >= 13 ? st.ped[st.col].length : 0;
    ctx.write({dec: {[st.r]: take >= by(ctx, [2, 2, 1]) ? 'pass' : 'place'}}); return true;
  }
  return false;
});

// ---------- 돼지 저금통 ----------
bot('piggy', ctx => {
  const g = H.pgTest.replay(ctx.m, ctx.docs); if(g.over) return false;
  const me = ctx.my, wr = a => ctx.write({pa: {[g.i]: a}});
  const mem = by(ctx, [.75, .88, .97]);
  if(g.stage === 'answer' && g.actor === me){ const real = g.bank[g.color]; wr({t:'ans', n: R() < mem ? real : Math.max(0, real + pick([-1, 1]))}); return true; }
  if(g.stage === 'challenge' && g.other === me){ const real = g.bank[g.color]; const sure = R() < mem; wr({t: (g.ans !== real && sure) ? (R() < by(ctx, [.7, .85, .95]) ? 'ch' : 'ok') : (R() < by(ctx, [.1, .05, .02]) ? 'ch' : 'ok')}); return true; }
  if(g.stage === 'add' && g.actor === me){ const n = 1 + Math.floor(R() * 5), b = Math.floor(R() * (n + 1)); wr({t:'add', b, w:n - b}); return true; }
  return false;
});

// ---------- HIT, STAY ----------
bot('hitstay', ctx => {
  const D = {A:ctx.docs.A, B:ctx.docs.B, seed:`${ctx.code}|hitstay|${ctx.m}`};
  const g = H.hsTest.replay(ctx.m, D); if(g.over) return false;
  const me = ctx.my, hn = g.hn, hp = (ctx.me.hs && ctx.me.hs[hn]) || {}, wr = patch => ctx.write({hs: {[hn]: patch}});
  const sum = H.sum(g.hand[me]) + H.sum(g.hits ? g.hits[me] : []);
  if(g.stage === 'reveal'){ if(H.isInt(hp.rv)) return false; const h3 = g.hand[me]; wr({rv: h3.indexOf(Math.min(...h3))}); return true; }
  if(g.stage === 'bet1' || g.stage === 'bet2'){
    const b = g.bet; if(b.turn !== me) return false;
    const key = g.stage === 'bet1' ? 'b1' : 'b2', act = a => wr({[key]: {[b.i]: a}});
    const strong = sum <= g.limit && sum >= g.limit - 2, bust = sum > g.limit, lv = LV(ctx);
    if(lv === 2){
      const weak = g.stage === 'bet2' && (bust || sum <= g.limit - 4);
      if(b.toCall > 0){ act(weak && (bust || b.toCall > 2) ? {t:'fold'} : strong && b.maxRaise >= 1 && R() < .5 ? {t:'raise', r: Math.min(b.maxRaise, 2 + Math.floor(R() * 3))} : {t:'call'}); return true; }
      act(strong && b.maxRaise >= 1 ? {t:'raise', r: Math.min(b.maxRaise, g.stage === 'bet2' ? 3 + Math.floor(R() * 3) : 1 + Math.floor(R() * 2))} : R() < .12 && b.maxRaise >= 1 ? {t:'raise', r:1} : {t:'check'}); return true;
    }
    if(b.toCall > 0){ act(bust && g.stage === 'bet2' ? {t:'fold'} : strong && b.maxRaise >= 1 && R() < .4 ? {t:'raise', r: Math.min(b.maxRaise, 1 + Math.floor(R() * 2))} : {t:'call'}); return true; }
    act(strong && b.maxRaise >= 1 && R() < .6 ? {t:'raise', r: Math.min(b.maxRaise, 1 + Math.floor(R() * 3))} : {t:'check'}); return true;
  }
  if(g.stage === 'draw'){
    const d = me === 'A' ? g.dA : g.dB; if(d.ended) return false;
    let hit;
    if(LV(ctx) === 0) hit = sum <= g.limit - 3 && d.hits < 4;
    else {
      const BASE = [7,6,6,5,5,5,4,4,4,4,3,3,3,3,3,2,2,2,2,2,2,1,1,1,1,1,1,1,-1,-1,-1,-1,-1,-1,-1];
      const seen = [...g.hand[me], ...(g.hits ? g.hits[me] : []), ...(g.hits ? g.hits[ctx.op] : [])];
      const rv = g.rv && g.rv[ctx.op]; if(H.isInt(rv)) seen.push(g.hand[ctx.op][rv]);
      const left = [...BASE]; seen.forEach(v => { const i = left.indexOf(v); if(i >= 0) left.splice(i, 1); });
      const safe = left.filter(v => sum + v <= g.limit).length / Math.max(1, left.length);
      const gain = left.filter(v => sum + v <= g.limit && v > 0).length / Math.max(1, left.length);
      hit = sum < g.limit && d.hits < 5 && safe >= by(ctx, [0, .62, .5]);
    }
    wr({dr: {[d.hits]: hit ? 'H' : 'S'}}); return true;
  }
  return false;
});

// ---------- 카드 장기 ----------
bot('cjanggi', ctx => {
  const sr = H.cjTest.series(ctx.m, ctx.docs); if(sr.over) return false;
  const g = sr.g, k = sr.k, me = ctx.my;
  if(g.stage === 'order'){
    if(me === 'A' ? g.okA : g.okB) return false;
    ctx.write({ord: {[k]: {[g.c]: shuffle(['R','H','M','E','G']).slice(0, g.need[me])}}}); return true;
  }
  if(g.actor !== me) return false;
  const opts = [], oppStart = me === 'A' ? [2, 0] : [2, 5];
  g.ps.forEach((p, i) => { if(p.alive === false || p.o !== me) return;
    H.cjTest.targets(g.ps, i, g.card).forEach(t => {
      const victim = g.ps.find(q => q.alive !== false && q.x === t[0] && q.y === t[1]);
      let sc = R();
      if(victim) sc += victim.big ? 100 : 10;
      if(p.big && t[0] === oppStart[0] && t[1] === oppStart[1]) sc += 100;
      if(p.big) sc -= 2;
      if(LV(ctx) >= 1){
        const ps2 = g.ps.map(q => ({...q})), mi = ps2.findIndex(q => q.alive !== false && q.x === p.x && q.y === p.y), vi = ps2.findIndex(q => q.alive !== false && q.x === t[0] && q.y === t[1]);
        if(vi >= 0) ps2[vi].alive = false; ps2[mi].x = t[0]; ps2[mi].y = t[1];
        const nextCards = g.q[ctx.op] && g.q[ctx.op].length ? [g.q[ctx.op][0]] : ['R','H','M','E','G'];
        let danger = 0;
        ps2.forEach((q, j) => { if(q.alive === false || q.o !== ctx.op) return; nextCards.forEach(cd => H.cjTest.targets(ps2, j, cd).forEach(tt => { const hit = ps2.find(z => z.alive !== false && z.o === me && z.x === tt[0] && z.y === tt[1]); if(hit) danger = Math.max(danger, hit.big ? 1000 : 8); })); });
        sc -= danger * by(ctx, [0, .3, 1]);
      }
      opts.push({f:[p.x, p.y], t, sc});
    });
  });
  if(!opts.length){ ctx.write({mv: {[k]: {[g.i]: {pass:true}}}}); return true; }
  const best = opts.sort((a, b) => b.sc - a.sc)[0];
  ctx.write({mv: {[k]: {[g.i]: {f:best.f, t:best.t}}}}); return true;
});

// ---------- 컬러 링크 ----------
function clinkProof(n, toks, tries = 8){
  const colors = [...new Set(toks.map(t => t.c))];
  const tokAt = new Map(toks.map(t => [t.x + ',' + t.y, t.c]));
  for(let attempt = 0; attempt < tries; attempt++){
    const used = new Set(), paths = {}; let ok = true, budget = 6000;
    for(const c of shuffle(colors)){
      const mine = toks.filter(t => t.c === c), s = [mine[0].x, mine[0].y], goal = mine[1] ? [mine[1].x, mine[1].y] : null;
      let found = null; const path = [s], seen = new Set([s.join(',')]);
      const dfs = () => {
        if(--budget < 0 || found) return;
        const [x, y] = path[path.length - 1];
        if(path.length >= 6){ if(goal ? (x === goal[0] && y === goal[1]) : !tokAt.has(x + ',' + y)){ found = path.map(p => [...p]); return; } }
        if(goal && x === goal[0] && y === goal[1]) return;
        for(const [dx, dy] of shuffle([[1,0],[-1,0],[0,1],[0,-1]])){
          const X = x + dx, Y = y + dy, key = X + ',' + Y;
          if(X < 0 || Y < 0 || X >= n || Y >= n || seen.has(key) || used.has(key)) continue;
          if(tokAt.has(key) && !(goal && X === goal[0] && Y === goal[1])) continue;
          seen.add(key); path.push([X, Y]); dfs(); path.pop(); seen.delete(key);
          if(found) return;
        }
      };
      dfs();
      if(!found){ ok = false; break; }
      found.forEach(p => used.add(p.join(','))); paths[c] = found;
    }
    if(ok) return paths;
  }
  return null;
}
bot('clink', ctx => {
  const sr = H.clinkTest.series(ctx.m, ctx.docs); if(sr.over) return false;
  const g = sr.g, r = sr.r, me = ctx.my, wr = a => ctx.write({ac: {[r]: {[g.i]: a}}});
  const toks = []; g.acts.forEach(a => { if(a.t === 'place') a.cells.forEach(([x, y, c]) => toks.push({x, y, c})); });
  if(g.stage === 'prove'){
    if(g.prover !== me) return false;
    const proof = clinkProof(g.n, toks, by(ctx, [6, 15, 30])); wr(proof ? {t:'proof', paths: proof} : {t:'concede'}); return true;
  }
  if(g.actor !== me) return false;
  if(g.i > 0 && !clinkProof(g.n, toks)){ wr({t:'claim'}); return true; }
  const empty = []; for(let y = 0; y < g.n; y++) for(let x = 0; x < g.n; x++) if(!toks.some(t => t.x === x && t.y === y)) empty.push([x, y]);
  const cols = [...Array(14).keys()].filter(c => toks.filter(t => t.c === c).length < 2);
  for(let t = 0; t < 10; t++){
    const cs = shuffle(cols).slice(0, g.need), es = shuffle(empty).slice(0, g.need);
    if(cs.length < g.need || es.length < g.need) break;
    const trial = [...toks, ...es.map((e, j) => ({x:e[0], y:e[1], c:cs[j]}))];
    if(t < 9 && !clinkProof(g.n, trial, 3)) continue;
    wr({t:'place', cells: es.map((e, j) => [e[0], e[1], cs[j]])}); return true;
  }
  wr({t:'claim'}); return true;
});

// ---------- 경매 빙고 ----------
bot('abingo', ctx => {
  const st = H.abTest.replay(ctx.docs), me = ctx.my;
  const bd = ctx.L.board || (ctx.L.board = (() => { const r = ctx.rand('board'); const b = r.shuffle([0,1,2,3,4]); while(b.length < 9) b.push(r.int(5)); return r.shuffle(b); })());
  if(st.r <= 7){
    if(me === 'A' ? st.okA : st.okB) return false;
    const need = [0,1,2,3,4].map(s => bd.filter(x => x === s).length - st.inv[me][s]);
    const s = need.some(v => v > 0) && R() < .8 ? need.indexOf(Math.max(...need)) : Math.floor(R() * 5);
    const c = st.coins[me];
    const amt = LV(ctx) === 2 ? Math.ceil(c / (8 - st.r)) + Math.floor(R() * 3) : by(ctx, [2, 3, 3]) + Math.floor(R() * 5);
    ctx.write({bid: {[st.r]: {s, b: c === 0 ? 0 : Math.max(1, Math.min(c, amt))}}}); return true;
  }
  if(H.abTest.vPlace(ctx.me.place, bd, st.inv[me])) return false;
  const left = [...st.inv[me]], pl = Array(9).fill(0);
  [4, 0, 2, 6, 8, 1, 3, 5, 7].forEach(i => { if(left[bd[i]] > 0){ left[bd[i]]--; pl[i] = 1; } });
  ctx.write({place: pl}); return true;
});
})();

// ---------- what the bot just did, in one sentence (shown in solo mode) ----------
(() => {
const H = HUB;
const leaf = o => { while(o && typeof o === 'object' && !Array.isArray(o)){ const ks = Object.keys(o); if(ks.length !== 1) break; const v = o[ks[0]]; if(!v || typeof v !== 'object' || Array.isArray(v)) break; o = v; } return o; };
const CN = {b:'흑', w:'백'}, CARD = {R:'쥐', H:'말', M:'원숭이', E:'코끼리', G:'기린'};
H.botSay = (gid, p) => {
  if(!p) return null;
  const top = Object.keys(p)[0], x = leaf(p[top]);
  switch(gid){
    case 'eq': return top === 'ready' ? '비밀 수식을 정했어요. 이제 추리를 시작하세요.' : top === 'guesses' ? '이번 차례 추측을 냈어요.' : null;
    case 'omok': return top === 'picks' ? '세 점을 골랐어요. 주황 고리를 보고 입찰하세요.' : top === 'bids' ? '몰래 입찰했어요.' : null;
    case 'wallgo': return x.t === 'place' ? `사각 말을 놓았어요 (${x.x + 1}열 ${x.y + 1}행).` : x.t === 'move' ? `말을 ${x.x + 1}열 ${x.y + 1}행으로 옮기고 ` + (x.w ? '벽을 세웠어요.' : '벽 없이 끝냈어요.') : null;
    case 'grad': return top === 'arr' ? '숫자 배치를 마쳤어요.' : top === 'play' ? '통을 골랐어요.' : null;
    case 'tower': return x.bid != null ? `"${x.bid}번이면 돼요"라고 불렀어요.` : x.under != null ? (x.under ? `${x.under}번으로 낮춰 불렀어요. 봇이 풀어요.` : '넘겼어요. 처음 부른 사람이 풀어요.') : x.sol ? `${x.sol.length}번 움직여 풀이를 냈어요.` : x.giveup ? '풀이를 포기했어요.' : null;
    case 'heavy13': return top === 'pk' ? '숫자 카드와 칩을 골랐어요.' : top === 'dec' ? (x === 'pass' || p.dec && Object.values(p.dec)[0] === 'pass' ? '이번엔 패스했어요.' : '바위를 놓았어요.') : null;
    case 'piggy': return x.t === 'ans' ? `답: 저금통 안에 ${x.n}개` : x.t === 'ch' ? '의심했어요! 저금통을 열어요.' : x.t === 'ok' ? '통과했어요.' : x.t === 'add' ? `흑 ${x.b}개, 백 ${x.w}개를 넣었어요.` : null;
    case 'hitstay': {
      const h = leaf(p.hs), a = h && h.t ? h : null;
      if(a) return a.t === 'check' ? '체크.' : a.t === 'call' ? '콜.' : a.t === 'fold' ? '포기했어요.' : a.t === 'raise' ? `${a.r}칩 레이즈!` : null;
      const v = p.hs && Object.values(p.hs)[0];
      if(v && v.rv != null) return '카드 한 장을 공개했어요.';
      if(v && v.dr) return Object.values(v.dr)[0] === 'H' ? 'HIT! 한 장 더 받았어요.' : 'STAY.';
      return null;
    }
    case 'cjanggi': return top === 'ord' ? '카드 순서를 정했어요.' : top === 'mv' ? (x.pass ? '움직일 수 있는 말이 없어 패스했어요.' : `말을 ${x.f[0] + 1}열 ${x.f[1] + 1}행에서 ${x.t[0] + 1}열 ${x.t[1] + 1}행으로 옮겼어요.`) : null;
    case 'clink': return x.t === 'place' ? `칸 ${x.cells.length}개를 놓았어요.` : x.t === 'claim' ? '불가능 선언! 연결 경로를 증명하세요.' : x.t === 'proof' ? '연결 경로를 증명했어요.' : x.t === 'concede' ? '증명을 포기했어요.' : null;
    case 'abingo': return top === 'bid' ? '몰래 입찰했어요.' : top === 'place' ? '도형 배치를 마쳤어요.' : null;
    case 'mpoker': return top === 'pick' ? '카드 두 장을 골랐어요.' : null;
    case 'diff': case 'flags': return top === 'sub' ? '답을 냈어요.' : null;
    case 'lawn': return top === 'fin' ? `${p.score}점으로 끝냈어요.` : null;
    default: return top === 'done' ? '문제를 풀었어요!' : top === 'gu' ? '이번 문제를 놓쳤어요.' : null;
  }
};
})();
