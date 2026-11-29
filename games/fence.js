(() => {
const H = HUB, h = H.h, S = H.S;
// Edges: 'h,x,y' joins point (x,y)-(x+1,y); 'v,x,y' joins (x,y)-(x,y+1). Cell (x,y) has edges h,x,y / h,x,y+1 / v,x,y / v,x+1,y.
const cellEdges = (x, y) => [`h,${x},${y}`, `h,${x},${y + 1}`, `v,${x},${y}`, `v,${x + 1},${y}`];
function loopCheck(n, edges){
  const deg = new Map(), adj = new Map();
  const add = (a, b) => { [a, b].forEach(p => { deg.set(p, (deg.get(p) || 0) + 1); if(!adj.has(p)) adj.set(p, []); }); adj.get(a).push(b); adj.get(b).push(a); };
  for(const e of edges){ const [t, xs, ys] = e.split(','), x = +xs, y = +ys; add(`${x},${y}`, t === 'h' ? `${x + 1},${y}` : `${x},${y + 1}`); }
  if(!edges.size) return '선을 그어 주세요.';
  for(const d of deg.values()) if(d !== 2) return '끊기거나 갈라진 곳이 있어요. 모든 점은 선이 0개 또는 2개여야 해요.';
  const start = adj.keys().next().value, seen = new Set([start]), q = [start];
  while(q.length){ const p = q.pop(); adj.get(p).forEach(nb => { if(!seen.has(nb)){ seen.add(nb); q.push(nb); } }); }
  if(seen.size !== adj.size) return '고리가 하나가 아니에요.';
  return null;
}
function gen(seed, n){
  for(let t = 0; t < 300; t++){
    const r = H.makeRng(seed + '|' + t);
    const target = r.range(Math.floor(n * n * 0.35), Math.floor(n * n * 0.6));
    const reg = new Set([`${r.int(n)},${r.int(n)}`]);
    let guard = 0;
    while(reg.size < target && guard++ < 400){ const [x, y] = r.pick([...reg]).split(',').map(Number); const [dx, dy] = r.pick([[1,0],[-1,0],[0,1],[0,-1]]); const X = x + dx, Y = y + dy; if(X >= 0 && Y >= 0 && X < n && Y < n) reg.add(`${X},${Y}`); }
    const inR = (x, y) => reg.has(`${x},${y}`);
    const edges = new Set();
    for(let y = 0; y < n; y++) for(let x = 0; x < n; x++){ if(!inR(x, y)) continue;
      if(!inR(x, y - 1)) edges.add(`h,${x},${y}`); if(!inR(x, y + 1)) edges.add(`h,${x},${y + 1}`);
      if(!inR(x - 1, y)) edges.add(`v,${x},${y}`); if(!inR(x + 1, y)) edges.add(`v,${x + 1},${y}`); }
    if(loopCheck(n, edges)) continue;
    const clues = [];
    for(let y = 0; y < n; y++) for(let x = 0; x < n; x++){ const c = cellEdges(x, y).filter(e => edges.has(e)).length; clues.push(r.next() < 0.7 ? c : null); }
    return {n, clues, sol: [...edges]};
  }
  return null;
}
function check(pz, edges){
  for(let y = 0; y < pz.n; y++) for(let x = 0; x < pz.n; x++){ const c = pz.clues[y * pz.n + x]; if(c != null && cellEdges(x, y).filter(e => edges.has(e)).length !== c) return '숫자 조건과 맞지 않는 칸이 있어요.'; }
  return loopCheck(pz.n, edges);
}
H.fenceTest = {gen, check};
function draw(pz, edges, onEdge){
  const n = pz.n, C = 48, M = 14, W = n * C + 2 * M;
  const svg = S('svg', {viewBox:`0 0 ${W} ${W}`, class:'boardsvg', role:'img', 'aria-label':'울타리 퍼즐'});
  for(let y = 0; y < n; y++) for(let x = 0; x < n; x++){ const c = pz.clues[y * n + x]; if(c != null){ const k = cellEdges(x, y).filter(e => edges.has(e)).length; svg.append(S('text', {x:M + x * C + C / 2, y:M + y * C + C / 2 + 8, 'text-anchor':'middle', 'font-size':24, 'font-weight':700, fill: k > c ? '#ec6b5e' : k === c ? '#4cc38a' : '#e9eef4', 'font-family':'IBM Plex Mono, monospace'}, String(c))); } }
  edges.forEach(e => { const [t, xs, ys] = e.split(','), x = +xs, y = +ys, a = {x1:M + x * C, y1:M + y * C, x2:M + (t === 'h' ? x + 1 : x) * C, y2:M + (t === 'v' ? y + 1 : y) * C};
    const g = S('g', {class:'grow' + H.fresh('e' + e)}); g.append(S('line', {x1:a.x1 + 1.5, y1:a.y1 + 2.5, x2:a.x2 + 1.5, y2:a.y2 + 2.5, stroke:'rgba(0,0,0,.45)', 'stroke-width':7, 'stroke-linecap':'round'})); g.append(S('line', {...a, stroke:'#f2b13a', 'stroke-width':7, 'stroke-linecap':'round'})); g.append(S('line', {...a, stroke:'#ffe3a3', 'stroke-width':2, 'stroke-linecap':'round', transform: t === 'h' ? 'translate(0,-1.5)' : 'translate(-1.5,0)'})); svg.append(g); });
  for(let y = 0; y <= n; y++) for(let x = 0; x <= n; x++) svg.append(S('circle', {cx:M + x * C, cy:M + y * C, r:4.2, fill:'#c3cdd8', stroke:'rgba(0,0,0,.5)', 'stroke-width':1}));
  if(onEdge) svg.addEventListener('click', ev => {
    const [sx, sy] = H.svgXY(svg, ev, W, W), fx = (sx - M) / C, fy = (sy - M) / C;
    const gx = Math.round(fx), gy = Math.round(fy), dx = Math.abs(fx - gx), dy = Math.abs(fy - gy);
    let e = null;
    if(dy < dx){ const x = Math.floor(fx); if(x >= 0 && x < n && gy >= 0 && gy <= n) e = `h,${x},${gy}`; }
    else { const y = Math.floor(fy); if(y >= 0 && y < n && gx >= 0 && gx <= n) e = `v,${gx},${y}`; }
    if(e) onEdge(e);
  });
  return svg;
}

H.register({
  id:'fence', sec:'exile', cat:'speed', name:'울타리 치기', blurb:'숫자 조건대로 닫힌 고리',
  rules:[
    '0~3 숫자가 적힌 격자에서 이웃한 점을 가로·세로로 이어 하나의 닫힌 고리를 만들어요.',
    '숫자는 그 칸의 네 변 중 선이 지나는 개수예요. 빈칸은 제한이 없어요.',
    '선이 교차하거나 갈라지면 안 되고, 고리는 하나여야 해요. 먼저 완성하면 그 문제를 가져가요.',
    '집 규칙: 1번은 5×5, 2·3번은 6×6. 조건을 모두 만족하면 어떤 고리든 정답이에요. 3문제 중 2문제 먼저.'
  ],
  render(ctx){
    const sp = H.speed(ctx, {target:2, maxP:3}), out = [];
    if(sp.phase === 'ready') return H.readyPanel(ctx, '준비를 누르면 3초 뒤 첫 문제가 나와요.');
    out.push(...H.speedTop(ctx, sp));
    if(sp.phase === 'over'){ out.push(H.result(ctx, sp.winner, `문제 ${sp.score[ctx.my]} : ${sp.score[ctx.op]}`)); return out; }
    if(sp.phase === 'countdown'){ out.push(H.speedCountdown(ctx, sp)); return out; }
    const L = ctx.L, p = sp.p, pz = L['pz' + p] || (L['pz' + p] = gen(`${ctx.code}|fence|${ctx.m}|${p}`, p === 1 ? 5 : 6));
    if(ctx.me.done && ctx.me.done[p]){ out.push(H.panel(h('h2', {}, '완성! 상대 결과를 기다려요'))); return out; }
    if(!pz){ out.push(H.btn('문제 생성 실패 · 넘기기', () => ctx.write({gu: {[p]: H.now()}}), 'ghost')); return out; }
    const ek = 'e' + p; L[ek] = L[ek] || new Set();
    out.push(H.panel(h('h2', {}, '점과 점 사이를 눌러 선을 그으세요'), H.note('같은 자리를 다시 누르면 선이 지워져요. 숫자는 맞으면 초록, 넘치면 빨강으로 바뀌어요.'),
      H.row(H.btn('검사하기', () => { const e = check(pz, L[ek]); if(e) ctx.msg(e, 'err'); else ctx.write({done: {[p]: H.now()}}); }), H.btn('모두 지우기', () => { L[ek] = new Set(); ctx.render(); }, 'ghost sm'), H.btn('포기', () => ctx.write({gu: {[p]: H.now()}}), 'ghost sm', !!(ctx.me.gu && ctx.me.gu[p])))));
    out.push(h('div', {class:'panel'}, draw(pz, L[ek], e => { if(L[ek].has(e)) L[ek].delete(e); else L[ek].add(e); ctx.render(); })));
    return out;
  }
});
})();
