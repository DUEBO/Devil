(() => {
const H = HUB, h = H.h, S = H.S;
const N = 7, C = 40, M = 10, W = N * C + 2 * M;
const COL = {A:'#f2b13a', B:'#4a8fe0'};
const DIR = [[1,0],[-1,0],[0,1],[0,-1]];
const inB = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const edgeKey = (x, y, dx, dy) => dx === 1 ? `v,${x},${y}` : dx === -1 ? `v,${x - 1},${y}` : dy === 1 ? `h,${x},${y}` : `h,${x},${y - 1}`;
const validEdge = k => { const m = /^([hv]),(\d),(\d)$/.exec(k || ''); if(!m) return false; const x = +m[2], y = +m[3]; return m[1] === 'v' ? x < N - 1 && y < N : x < N && y < N - 1; };

function initial(){ return [{o:'A', t:'c', x:1, y:1}, {o:'A', t:'c', x:5, y:5}, {o:'B', t:'c', x:5, y:1}, {o:'B', t:'c', x:1, y:5}]; }
function occAt(ps, x, y){ return ps.findIndex(p => p.x === x && p.y === y); }
function dests(ps, walls, i){
  const p = ps[i], out = [[p.x, p.y]];
  const can = (x, y, dx, dy) => { const X = x + dx, Y = y + dy; return inB(X, Y) && !walls.has(edgeKey(x, y, dx, dy)) && occAt(ps, X, Y) < 0; };
  DIR.forEach(([dx, dy]) => {
    if(!can(p.x, p.y, dx, dy)) return;
    const x1 = p.x + dx, y1 = p.y + dy; out.push([x1, y1]);
    if(p.t === 's'){ if(can(x1, y1, dx, dy)) out.push([x1 + dx, y1 + dy]); }
    else { [[dy, dx], [-dy, -dx]].forEach(([ex, ey]) => { if(can(x1, y1, ex, ey)) out.push([x1 + ex, y1 + ey]); }); }
  });
  const seen = new Set(); return out.filter(([x, y]) => { const k = x + ',' + y; if(seen.has(k)) return false; seen.add(k); return true; });
}
function edgesAround(walls, x, y){ return DIR.filter(([dx, dy]) => inB(x + dx, y + dy)).map(([dx, dy]) => edgeKey(x, y, dx, dy)).filter(k => !walls.has(k)); }
function regions(ps, walls){
  const id = Array.from({length:N}, () => Array(N).fill(-1)), regs = [];
  for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){
    if(id[y][x] >= 0) continue;
    const r = {size:0, owners:new Set()}, q = [[x, y]]; id[y][x] = regs.length;
    while(q.length){ const [cx, cy] = q.pop(); r.size++; const pi = occAt(ps, cx, cy); if(pi >= 0) r.owners.add(ps[pi].o);
      DIR.forEach(([dx, dy]) => { const X = cx + dx, Y = cy + dy; if(inB(X, Y) && id[Y][X] < 0 && !walls.has(edgeKey(cx, cy, dx, dy))){ id[Y][X] = regs.length; q.push([X, Y]); } }); }
    regs.push(r);
  }
  return regs;
}
const MAXM = 100;
// A move may skip its wall only when no reachable square of any own piece has a free edge.
function canWallAny(ps, walls, who){ return ps.some((p, i) => p.o === who && dests(ps, walls, i).some(([x, y]) => edgesAround(walls, x, y).length)); }
function territory(ps, walls){
  const sc = {A:0, B:0}, big = {A:0, B:0};
  regions(ps, walls).forEach(r => { if(r.owners.size === 1) r.owners.forEach(o => { sc[o] += r.size; big[o] = Math.max(big[o], r.size); }); });
  return {sc, big, winner: sc.A !== sc.B ? (sc.A > sc.B ? 'A' : 'B') : big.A !== big.B ? (big.A > big.B ? 'A' : 'B') : null};
}
function replay(m, docs){
  const first = m % 2 === 1 ? 'A' : 'B';
  const acts = H.merge(docs.A.acts, docs.B.acts);
  const ps = initial(), walls = new Set(), wallBy = {}; let i = 0, over = null, last = null;
  const actor = k => (k % 2 === 0 ? first : H.other(first));
  for(; i < acts.length; i++){
    const a = acts[i];
    if(a.by !== actor(i)) break;
    if(i < 4){
      if(a.t !== 'place' || !inB(a.x, a.y) || occAt(ps, a.x, a.y) >= 0) break;
      ps.push({o:a.by, t:'s', x:a.x, y:a.y}); last = {x:a.x, y:a.y}; continue;
    }
    if(a.t !== 'move' || !H.isInt(a.p) || !ps[a.p] || ps[a.p].o !== a.by) break;
    const ds = dests(ps, walls, a.p); if(!ds.some(([x, y]) => x === a.x && y === a.y)) break;
    if(!a.w && canWallAny(ps, walls, a.by)) break;
    ps[a.p] = {...ps[a.p], x:a.x, y:a.y};
    const avail = edgesAround(walls, a.x, a.y);
    if(a.w){ if(!validEdge(a.w) || !avail.includes(a.w)) break; walls.add(a.w); wallBy[a.w] = a.by; }
    else if(avail.length) break;
    last = {x:a.x, y:a.y, w:a.w};
    const regs = regions(ps, walls);
    if(regs.every(r => r.owners.size <= 1)){
      const sc = {A:0, B:0}, big = {A:0, B:0};
      regs.forEach(r => r.owners.forEach(o => { sc[o] += r.size; big[o] = Math.max(big[o], r.size); }));
      over = {sc, big, winner: sc.A !== sc.B ? (sc.A > sc.B ? 'A' : 'B') : big.A !== big.B ? (big.A > big.B ? 'A' : 'B') : null};
      i++; break;
    }
    if(i - 3 >= MAXM){ over = {...territory(ps, walls), capped:true}; i++; break; }
  }
  return {ps, walls, wallBy, n: i, turn: actor(i), phase: i < 4 ? 'place' : 'move', over, last};
}
H.wallTest = {replay, dests, regions, edgesAround, canWallAny};

function draw(st, ctx, sel, dsts, edges, onCell, onEdge){
  const svg = S('svg', {viewBox:`0 0 ${W} ${W}`, class:'boardsvg', role:'img', 'aria-label':'벽바둑 판'}); H.defs(svg);
  for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) svg.append(H.cell(M + x * C + 1, M + y * C + 1, C - 2, C - 2));
  (dsts || []).forEach(([x, y]) => svg.append(S('circle', {cx:M + x * C + C / 2, cy:M + y * C + C / 2, r:6, fill:'var(--accent)', opacity:.7})));
  st.walls.forEach(k => { const [t, xs, ys] = k.split(','), x = +xs, y = +ys;
    const a = t === 'v' ? {x1:M + (x + 1) * C, y1:M + y * C + 2, x2:M + (x + 1) * C, y2:M + (y + 1) * C - 2} : {x1:M + x * C + 2, y1:M + (y + 1) * C, x2:M + (x + 1) * C - 2, y2:M + (y + 1) * C};
    const wg = S('g', {class:'grow' + H.fresh('w' + k)});
    wg.append(S('line', {x1:a.x1 + 1.5, y1:a.y1 + 2.5, x2:a.x2 + 1.5, y2:a.y2 + 2.5, stroke:'rgba(0,0,0,.45)', 'stroke-width':6, 'stroke-linecap':'round'}));
    const owner = st.wallBy && st.wallBy[k], wc = owner ? COL[owner] : '#c9d3de', isNew = st.last && st.last.w === k;
    if(isNew) wg.append(S('line', {...a, stroke: wc, 'stroke-width':13, 'stroke-linecap':'round', opacity:.35, class:'wglow'}));
    wg.append(S('line', {...a, stroke: wc, 'stroke-width':6, 'stroke-linecap':'round'}));
    wg.append(S('line', {...a, stroke:'rgba(255,255,255,.75)', 'stroke-width':1.8, 'stroke-linecap':'round', transform: t === 'v' ? 'translate(-1.2,0)' : 'translate(0,-1.2)'}));
    svg.append(wg); });
  st.ps.forEach((p, i) => {
    const cx = M + p.x * C + C / 2, cy = M + p.y * C + C / 2, f = COL[p.o];
    const fr = 'drop' + H.fresh('p' + i + '@' + p.x + ',' + p.y);
    if(p.t === 'c') svg.append(H.piece('circle', {cx, cy, r:13, fill:f, stroke: sel === i ? '#fff' : 'rgba(0,0,0,.35)', 'stroke-width': sel === i ? 3 : 1}, fr));
    else svg.append(H.piece('rect', {x:cx - 12, y:cy - 12, width:24, height:24, rx:4, fill:f, stroke: sel === i ? '#fff' : 'rgba(0,0,0,.35)', 'stroke-width': sel === i ? 3 : 1}, fr));
  });
  if(st.last) svg.append(S('circle', {cx:M + st.last.x * C + C / 2, cy:M + st.last.y * C + C / 2, r:3, fill:'#0f141b'}));
  (edges || []).forEach(k => { const [t, xs, ys] = k.split(','), x = +xs, y = +ys;
    const a = t === 'v' ? {x1:M + (x + 1) * C, y1:M + y * C + 4, x2:M + (x + 1) * C, y2:M + (y + 1) * C - 4} : {x1:M + x * C + 4, y1:M + (y + 1) * C, x2:M + (x + 1) * C - 4, y2:M + (y + 1) * C};
    svg.append(S('line', {...a, stroke:'var(--accent)', 'stroke-width':5, 'stroke-dasharray':'4 4'}));
    const hit = S('line', {...a, stroke:'transparent', 'stroke-width':18, style:'cursor:pointer'}); hit.addEventListener('click', e => { e.stopPropagation(); onEdge(k); }); svg.append(hit); });
  if(onCell) svg.addEventListener('click', e => { const [sx, sy] = H.svgXY(svg, e, W, W); const x = Math.floor((sx - M) / C), y = Math.floor((sy - M) / C); if(inB(x, y)) onCell(x, y); });
  return svg;
}

H.register({
  id:'wallgo', sec:'prison', cat:'duel', name:'벽바둑 2', blurb:'이동과 벽 설치로 영역 확보',
  rules:[
    '7×7 판. 각자 원형 말 2개(고정 시작 위치)와 사각 말 2개를 가져요. 사각 말은 번갈아 빈칸에 배치해요.',
    '내 차례에 말 하나를 움직이고(제자리도 가능), 도착한 칸의 네 변 중 하나에 벽을 세워요.',
    '사각 말은 직선 1~2칸, 원형 말은 1칸 이동 후 직각으로 1칸 더 갈 수 있어요. 말과 벽은 통과할 수 없어요.',
    '모든 영역이 한 사람 말만 들어 있게 나뉘면 끝. 내 말이 든 영역의 칸 수 합이 큰 쪽이 승리, 같으면 가장 큰 단일 영역으로 비교해요.',
    '집 규칙: 벽을 세울 수 있는 칸으로 갈 수 있으면 반드시 벽을 세워야 해요. 100수가 지나면 확정된 영역(한 사람 말만 있는 영역)으로 승부를 가려요.',
    '집 규칙: 방장이 주황, 참가자가 파랑. 판마다 먼저 두는 사람이 바뀌어요. 90초 타이머는 참고용이에요.'
  ],
  render(ctx){
    const st = replay(ctx.m, ctx.docs), L = ctx.L, out = [];
    const myTurn = !st.over && st.turn === ctx.my;
    const tk = 't' + st.n; if(!L[tk]) L[tk] = H.now();
    if(L.n !== st.n){ L.n = st.n; L.sel = null; L.dest = null; }
    const nAct = st.n;
    const writeAct = a => ctx.write({acts: {[nAct]: a}});
    const legend = H.row(h('span', {class:'pill'}, h('span', {style:{color:COL[ctx.my]}}, '■ ● ┃'), ' 내 말·벽'), h('span', {class:'pill'}, h('span', {style:{color:COL[ctx.op]}}, '■ ● ┃'), ' 상대 말·벽'), h('span', {class:'pill'}, '반짝임 = 방금 세운 벽'));
    if(st.over){
      const o = st.over;
      out.push(H.result(ctx, o.winner, (o.capped ? '100수가 지나 확정된 영역으로 판정했어요. ' : '') + `영역 나 ${o.sc[ctx.my]}칸 · 상대 ${o.sc[ctx.op]}칸`));
      out.push(legend, draw(st, ctx));
      return out;
    }
    if(st.phase === 'place'){
      out.push(H.panel(h('h2', {}, myTurn ? '사각 말을 놓을 빈칸을 누르세요' : '상대가 사각 말을 놓는 중'), legend));
      out.push(draw(st, ctx, null, null, null, myTurn ? (x, y) => { if(occAt(st.ps, x, y) < 0) writeAct({t:'place', x, y}); } : null));
      return out;
    }
    let dsts = null, edges = null;
    const wallable = myTurn && canWallAny(st.ps, st.walls, ctx.my);
    if(myTurn && L.sel != null) dsts = dests(st.ps, st.walls, L.sel).filter(([x, y]) => !wallable || edgesAround(st.walls, x, y).length);
    if(myTurn && L.dest) edges = edgesAround(st.walls, L.dest[0], L.dest[1]);
    const head = myTurn ? (L.dest ? '벽을 세울 변을 누르세요' : L.sel != null ? '도착할 칸을 누르세요 (제자리도 가능)' : '움직일 내 말을 누르세요') : '상대 차례예요';
    out.push(H.panel(h('div', {class:'split'}, h('h2', {}, head), H.timer(L[tk] + 90000, 90000, myTurn)), legend,
      myTurn && L.dest && edges && !edges.length ? H.btn('벽 없이 끝내기 (세울 곳 없음)', () => writeAct({t:'move', p:L.sel, x:L.dest[0], y:L.dest[1], w:null})) : null,
      myTurn && (L.sel != null) ? H.btn('다시 고르기', () => { L.sel = null; L.dest = null; ctx.render(); }, 'ghost sm') : null));
    const showDest = L.dest ? [L.dest] : dsts;
    const sim = L.dest ? {...st, ps: st.ps.map((p, i) => i === L.sel ? {...p, x:L.dest[0], y:L.dest[1]} : p)} : st;
    out.push(draw(sim, ctx, L.sel, showDest, edges, myTurn ? (x, y) => {
      if(L.dest) return;
      const pi = occAt(st.ps, x, y);
      if(L.sel != null && dsts.some(([a, b]) => a === x && b === y)){ L.dest = [x, y]; ctx.render(); return; }
      if(pi >= 0 && st.ps[pi].o === ctx.my){ L.sel = pi; L.dest = null; ctx.render(); }
    } : null, k => writeAct({t:'move', p:L.sel, x:L.dest[0], y:L.dest[1], w:k})));
    const regs = regions(st.ps, st.walls), sc = {A:0, B:0};
    regs.forEach(r => { if(r.owners.size === 1) r.owners.forEach(o => sc[o] += r.size); });
    out.push(H.note(`확정된 영역: 나 ${sc[ctx.my]}칸 · 상대 ${sc[ctx.op]}칸`));
    return out;
  }
});
})();
