(() => {
const H = HUB, h = H.h, S = H.S;
const MEMO = 60000, BLANK = 10000, SEARCH = 120000, N = 5, CH = 5;
const COLORS = ['#ef6f6c','#f2b13a','#4cc38a','#4a8fe0','#b388eb'], SHAPES = ['circle','square','tri','star','diamond'];
function gen(seed){
  const r = H.makeRng(seed);
  const a = Array.from({length:N * N}, () => ({s:r.int(5), c:r.int(5), rot:r.int(4)}));
  const idx = r.shuffle([...Array(N * N).keys()]).slice(0, CH);
  const b = a.map(x => ({...x}));
  idx.forEach(i => { if(r.next() < 0.5){ let s; do { s = r.int(5); } while(s === a[i].s); b[i].s = s; } else { let c; do { c = r.int(5); } while(c === a[i].c); b[i].c = c; } });
  return {a, b, idx};
}
function shape(x){
  const g = S('g', {});
  const f = COLORS[x.c];
  if(x.s === 'circle' || x.s === 0) g.append(S('circle', {cx:20, cy:20, r:13, fill:f}));
  else if(x.s === 1) g.append(S('rect', {x:8, y:8, width:24, height:24, rx:3, fill:f}));
  else if(x.s === 2) g.append(S('polygon', {points:'20,6 34,32 6,32', fill:f}));
  else if(x.s === 3) g.append(S('polygon', {points:'20,5 24,16 35,16 26,23 29,34 20,27 11,34 14,23 5,16 16,16', fill:f}));
  else g.append(S('polygon', {points:'20,5 34,20 20,35 6,20', fill:f}));
  return g;
}
function scene(cells, sel, onTap, marks){
  const svg = S('svg', {viewBox:`0 0 ${N * 40} ${N * 40}`, class:'boardsvg', role:'img', 'aria-label':'그림'});
  cells.forEach((x, i) => {
    const gx = (i % N) * 40, gy = Math.floor(i / N) * 40;
    const g = S('g', {transform:`translate(${gx},${gy})`});
    g.append(S('rect', {x:1, y:1, width:38, height:38, rx:4, fill:'var(--cell)', stroke: sel && sel.includes(i) ? 'var(--accent)' : marks && marks.has(i) ? '#4cc38a' : 'none', 'stroke-width':3}));
    g.append(shape(x)); svg.append(g);
  });
  if(onTap) svg.addEventListener('click', e => { const [sx, sy] = H.svgXY(svg, e, N * 40, N * 40); const x = Math.floor(sx / 40), y = Math.floor(sy / 40); if(x >= 0 && y >= 0 && x < N && y < N) onTap(y * N + x); });
  return svg;
}
const vSub = s => s && Array.isArray(s.c) && s.c.length <= CH && s.c.every(i => H.isInt(i) && i >= 0 && i < N * N) && H.isNum(s.t);
function timeline(ctx){
  const start = H.startAt(ctx); if(!start) return null;
  const D = ctx.docs, rounds = [], tot = {A:0, B:0};
  let rs = start;
  for(let r = 1; r <= 6; r++){
    const pz = ctx.L['pz' + r] || (ctx.L['pz' + r] = gen(`${ctx.code}|diff|${ctx.m}|${r}`));
    const ms = rs + MEMO, bs = ms + BLANK, se = bs + SEARCH;
    const sA = D.A.sub && D.A.sub[r], sB = D.B.sub && D.B.sub[r];
    const both = vSub(sA) && vSub(sB);
    const end = both ? Math.min(se, Math.max(sA.t, sB.t)) : se;
    const now = H.now();
    if(!both && now < se) return {r, pz, rs, ms, bs, se, tot, rounds};
    const sc = x => { const s = D[x].sub && D[x].sub[r]; return vSub(s) ? s.c.filter(i => pz.idx.includes(i)).length : 0; };
    const res = {A:sc('A'), B:sc('B')}; tot.A += res.A; tot.B += res.B; rounds.push({r, res, pz});
    if(r >= 3 && tot.A !== tot.B) return {over:true, tot, rounds, winner: tot.A > tot.B ? 'A' : 'B'};
    rs = end + 5000;
    if(now < rs) return {gap:true, next:rs, r:r + 1, tot, rounds};
  }
  return {over:true, tot, rounds, winner:null};
}
H.diffTest = {gen, timeline: (...a) => timeline(...a)};

H.register({
  id:'diff', sec:'exile', cat:'speed', name:'달라진 그림 찾기', blurb:'기억한 그림과 변화 비교',
  rules:[
    '원본 그림을 일정 시간 기억한 뒤 가려요. 일부가 바뀐 그림에서 달라진 곳을 표시해요.',
    '찾은 정답 수가 많은 사람이 승리, 같으면 추가 문제를 풀어요.',
    '집 규칙: 5×5 도형 그림, 기억 1분 → 대기 10초 → 찾기 2분, 바뀐 곳 5개씩 3라운드. 칸은 5개까지 고를 수 있어요.'
  ],
  render(ctx){
    const tl = timeline(ctx), L = ctx.L, out = [];
    if(!tl) return H.readyPanel(ctx, '준비를 누르면 3초 뒤 첫 그림이 1분 동안 보여요.');
    out.push(H.scoreBar(ctx, tl.tot, tl.over ? '끝' : `${tl.r}라운드`));
    if(tl.over){ out.push(H.result(ctx, tl.winner, `찾은 개수 나 ${tl.tot[ctx.my]} : 상대 ${tl.tot[ctx.op]}`)); const lr = tl.rounds[tl.rounds.length - 1]; if(lr) out.push(H.panel(h('p', {class:'muted small'}, '마지막 라운드 정답 (초록 테두리)'), scene(lr.pz.b, null, null, new Set(lr.pz.idx)))); return out; }
    if(tl.gap){ const lr = tl.rounds[tl.rounds.length - 1]; out.push(H.panel(h('h2', {}, `${lr.r}라운드: 나 ${lr.res[ctx.my]}개 · 상대 ${lr.res[ctx.op]}개`), h('p', {class:'muted'}, '다음 그림까지 ', H.timer(tl.next)), scene(lr.pz.b, null, null, new Set(lr.pz.idx)))); return out; }
    const now = H.now();
    if(now < tl.rs){ out.push(H.panel(h('h2', {}, '곧 시작'), H.timer(tl.rs))); return out; }
    if(now < tl.ms){ out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '외우세요!'), H.timer(tl.ms, MEMO, true))), h('div', {class:'panel'}, scene(tl.pz.a))); return out; }
    if(now < tl.bs){ out.push(H.panel(h('h2', {}, '잠깐 기다리세요'), H.timer(tl.bs))); return out; }
    const r = tl.r, sk = 'sel' + r; L[sk] = L[sk] || [];
    if(vSub(ctx.me.sub && ctx.me.sub[r])){ out.push(H.panel(h('h2', {}, '제출했어요'), h('p', {class:'muted'}, '상대가 끝나거나 시간이 지나면 결과가 나와요.'), H.timer(tl.se, SEARCH))); return out; }
    out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `달라진 곳을 찾으세요 (${L[sk].length} / ${CH})`), H.timer(tl.se, SEARCH, true)), H.btn('제출', () => ctx.write({sub: {[r]: {c:[...L[sk]], t:H.now()}}}))));
    out.push(h('div', {class:'panel'}, scene(tl.pz.b, L[sk], i => { const k = L[sk].indexOf(i); if(k >= 0) L[sk].splice(k, 1); else if(L[sk].length < CH) L[sk].push(i); ctx.render(); })));
    return out;
  },
  tick(ctx){
    const tl = timeline(ctx); if(!tl || tl.over || tl.gap) return;
    const r = tl.r, L = ctx.L;
    if(H.now() > tl.se - 300 && !vSub(ctx.me.sub && ctx.me.sub[r]) && L.auto !== r){ L.auto = r; ctx.write({sub: {[r]: {c:[...(L['sel' + r] || [])], t:H.now()}}}); }
  }
});
})();
