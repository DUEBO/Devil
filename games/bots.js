// Solo-mode opponents. Each bot gets a context for seat B and returns true when it wrote a move.
// They play legal moves with simple tactics so a person can practise alone; they are not strong.
(() => {
const H = HUB, P = H.poly, R = () => Math.random();
const pick = a => a[Math.floor(R() * a.length)];
const shuffle = a => { const b = [...a]; for(let i = b.length - 1; i > 0; i--){ const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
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
  if(!ctx.L[k]) ctx.L[k] = sp.startAt + (lo + R() * (hi - lo)) * 1000;
  if(H.now() < ctx.L[k]) return false;
  ctx.write(R() < missRate ? {gu: {[p]: H.now()}} : {done: {[p]: H.now()}});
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
  const k = 'at' + r; if(!ctx.L[k]) ctx.L[k] = tl.bs + (25 + R() * 70) * 1000;
  if(H.now() < ctx.L[k]) return false;
  const right = shuffle(tl.pz.idx).slice(0, 1 + Math.floor(R() * 4));
  const wrong = shuffle([...Array(25).keys()].filter(i => !tl.pz.idx.includes(i))).slice(0, 5 - right.length - Math.floor(R() * 2));
  ctx.write({sub: {[r]: {c: [...right, ...wrong].slice(0, 5), t: H.now()}}});
  return true;
});
bot('flags', ctx => {
  if(ready(ctx)) return true;
  const tl = H.flagsTest.timeline(ctx); if(!tl || tl.over || tl.gap || H.now() < tl.qs) return false;
  const r = tl.r; if(ctx.me.sub && ctx.me.sub[r]) return false;
  const k = 'at' + r; if(!ctx.L[k]) ctx.L[k] = tl.qs + (5 + R() * 10) * 1000;
  if(H.now() < ctx.L[k]) return false;
  ctx.write({sub: {[r]: {a: tl.pz.qs.map(q => R() < .65 ? q.opts.indexOf(q.ans) : Math.floor(R() * 4)), t: H.now()}}});
  return true;
});
bot('lawn', ctx => {
  if(ready(ctx)) return true;
  const start = H.startAt(ctx); if(!start || H.now() < start || H.isNum(ctx.me.fin)) return false;
  if(!ctx.L.at) ctx.L.at = start + (100 + R() * 150) * 1000;
  if(H.now() < ctx.L.at) return false;
  const {cells, pieces} = H.lawnTest.gen(ctx), free = new Set(cells.map(c => c.join(',')));
  let score = 0;
  pieces.forEach(pc => {
    if(R() < .15) return;
    for(const rot of shuffle([0, 1, 2, 3])){
      const sh = P.rotN(pc, rot);
      for(const [cx, cy] of shuffle(cells)){
        const cs = sh.map(([x, y]) => [x + cx, y + cy]);
        if(cs.every(c => free.has(c.join(',')))){ cs.forEach(c => free.delete(c.join(','))); score += pc.length; return; }
      }
    }
  });
  ctx.write({fin: H.now(), score});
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
  const pickPair = R() < .45 ? best : (() => { const a = shuffle([...Array(16).keys()]); return [a[0], a[1]]; })();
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
bot('eq', ctx => {
  const L = ctx.L;
  if(!ctx.me.ready){
    L.pool = L.pool || eqPool(1500);
    const s = pick(L.pool); ctx.saveLocal('secret', s); L.secret = [...s];
    ctx.write({ready: H.now(), guesses: {}, marks: {}});
    return true;
  }
  const st = H.eqTest.derive(ctx); if(st.phase !== 'play') return false;
  if(ctx.me.guesses && ctx.me.guesses[st.cur] !== undefined) return false;
  L.pool = L.pool || eqPool(1500);
  const fits = c => st.rounds.every(x => !x.mg || H.eqTest.score([...x.mg], [...c]) === x.mm);
  let cand = L.pool.filter(fits);
  if(!cand.length && !L.extra){ L.extra = 1; L.pool = L.pool.concat(eqPool(1500)); cand = L.pool.filter(fits); }
  let guess = cand.length ? pick(cand) : null;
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
  if(g.step === 'pick'){
    if(g.chooser !== me) return false;
    let best = null, bs = -1;
    for(let t = 0; t < 400; t++){
      const x = Math.floor(R() * N), y = Math.floor(R() * N), [dx, dy] = pick(D4);
      const pts = [0, 1, 2].map(i => [x + dx * i, y + dy * i]);
      if(H.omokTest.pErr(pts, st.board)) continue;
      const sc = pts.reduce((s, [a, b]) => s + near(a, b, me) * 2 + near(a, b, ctx.op), 0) + R() * 3;
      if(sc > bs){ bs = sc; best = pts; }
    }
    if(!best) return false;
    ctx.write({picks: {[g.r]: best}}); return true;
  }
  const ok = me === 'A' ? g.okA : g.okB; if(ok) return false;
  const av = g.av[me], spend = Math.max(3, Math.min(av, Math.round(av * (.5 + R() * .4))));
  const w = g.pts.map(([x, y]) => 1 + near(x, y, me) + near(x, y, ctx.op) + R() * 2), tw = H.sum(w);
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
  let best = null, bs = -Infinity;
  st.ps.forEach((p, i) => { if(p.o !== me) return;
    H.wallTest.dests(st.ps, st.walls, i).forEach(([x, y]) => {
      const ps2 = st.ps.map((q, j) => j === i ? {...q, x, y} : q);
      const es = H.wallTest.edgesAround(st.walls, x, y);
      (es.length ? es : [null]).forEach(w => {
        const walls2 = new Set(st.walls); if(w) walls2.add(w);
        let sc = 0; H.wallTest.regions(ps2, walls2).forEach(r => { if(r.owners.size === 1) sc += r.owners.has(me) ? r.size : -r.size; else if(r.owners.has(me)) sc += r.size * .3; });
        sc += R() * 2;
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
    const choice = R() < .6 && above.length ? above[0] : free.sort((a, b) => arr[a] - arr[b])[0];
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
  if(g.stage === 'bid' && g.bidder === me){ wr({bid: g.pz.min + (R() < .5 ? 0 : 1)}); return true; }
  if(g.stage === 'under' && g.other === me){ wr({under: g.bid > g.pz.min && R() < .7 ? g.pz.min : 0}); return true; }
  if(g.stage === 'solve' && g.ex === me){
    const path = R() < .85 ? towerPath(g.pz.start, g.pz.target, g.n) : null;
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
    const k = pick(ks), col = k === 'W' ? ['R','G','B'].sort((a, b) => H.sum(st.ped[a]) - H.sum(st.ped[b]))[0] : null;
    const c = R() < .5 ? Math.min(...cs) : pick(cs);
    ctx.write({pk: {[st.r]: {c, k, col}}}); return true;
  }
  if(st.stage === 'decide' && st.actor === me){
    const take = H.sum(st.ped[st.col]) + st.pk[me].c >= 13 ? st.ped[st.col].length : 0;
    ctx.write({dec: {[st.r]: take >= 2 ? 'pass' : 'place'}}); return true;
  }
  return false;
});

// ---------- 돼지 저금통 ----------
bot('piggy', ctx => {
  const g = H.pgTest.replay(ctx.m, ctx.docs); if(g.over) return false;
  const me = ctx.my, wr = a => ctx.write({pa: {[g.i]: a}});
  if(g.stage === 'answer' && g.actor === me){ const real = g.bank[g.color]; wr({t:'ans', n: R() < .75 ? real : Math.max(0, real + pick([-1, 1]))}); return true; }
  if(g.stage === 'challenge' && g.other === me){ const real = g.bank[g.color]; const sure = R() < .75; wr({t: (g.ans !== real && sure) ? (R() < .7 ? 'ch' : 'ok') : (R() < .1 ? 'ch' : 'ok')}); return true; }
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
    const strong = sum <= g.limit && sum >= g.limit - 2, bust = sum > g.limit;
    if(b.toCall > 0){ act(bust && g.stage === 'bet2' ? {t:'fold'} : strong && b.maxRaise >= 1 && R() < .4 ? {t:'raise', r: Math.min(b.maxRaise, 1 + Math.floor(R() * 2))} : {t:'call'}); return true; }
    act(strong && b.maxRaise >= 1 && R() < .6 ? {t:'raise', r: Math.min(b.maxRaise, 1 + Math.floor(R() * 3))} : {t:'check'}); return true;
  }
  if(g.stage === 'draw'){
    const d = me === 'A' ? g.dA : g.dB; if(d.ended) return false;
    wr({dr: {[d.hits]: sum <= g.limit - 3 && d.hits < 4 ? 'H' : 'S'}}); return true;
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
    const proof = clinkProof(g.n, toks, 30); wr(proof ? {t:'proof', paths: proof} : {t:'concede'}); return true;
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
    ctx.write({bid: {[st.r]: {s, b: c === 0 ? 0 : Math.min(c, 2 + Math.floor(R() * 5))}}}); return true;
  }
  if(H.abTest.vPlace(ctx.me.place, bd, st.inv[me])) return false;
  const left = [...st.inv[me]], pl = Array(9).fill(0);
  [4, 0, 2, 6, 8, 1, 3, 5, 7].forEach(i => { if(left[bd[i]] > 0){ left[bd[i]]--; pl[i] = 1; } });
  ctx.write({place: pl}); return true;
});
})();
