(() => {
const H = HUB, h = H.h, P = H.poly;
const SET_COL = ['#ef6f6c', '#4a8fe0', '#4cc38a'], SET_NAME = ['빨강', '파랑', '초록'];
const SB = 7;
function symShape(r, halfSize){
  for(let t = 0; t < 50; t++){
    const half = P.grow(r, halfSize, [2, r.int(4)], ([x, y]) => x >= 0 && x <= 2 && y >= 0 && y <= 4);
    if(!half.some(c => c[0] === 2)) continue;
    const full = [...half, ...half.map(([x, y]) => [5 - x, y])];
    return P.norm(full);
  }
  return P.norm([[2,0],[3,0],[2,1],[3,1]]);
}
function gen(seed, p){
  const r = H.makeRng(seed);
  const sets = [];
  for(let s = 0; s < 3; s++){
    let pieces = null, shape = null;
    for(let t = 0; t < 40 && !pieces; t++){ shape = symShape(r, r.range(3, p === 1 ? 4 : 5)); const parts = P.partition(r, shape, 2, 4); if(parts && parts.length >= 2 && parts.length <= 4 && parts.every(q => q.length >= 2)) pieces = parts; }
    if(!pieces) pieces = [shape.slice(0, Math.ceil(shape.length / 2)), shape.slice(Math.ceil(shape.length / 2))];
    sets.push(r.shuffle(pieces).map(q => P.rotN(q, r.int(4))));
  }
  return sets;
}
function symmetric(cells){
  if(!cells.length) return false;
  const k = new Set(cells.map(c => c.join(',')));
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const maps = [([x, y]) => [x0 + x1 - x, y], ([x, y]) => [x, y0 + y1 - y]];
  if(x1 - x0 === y1 - y0){ maps.push(([x, y]) => [x0 + (y - y0), y0 + (x - x0)]); maps.push(([x, y]) => [x0 + (y1 - y), y0 + (x1 - x)]); }
  return maps.some(f => cells.every(c => k.has(f(c).join(','))));
}
function connected(cells){
  const k = new Set(cells.map(c => c.join(','))), seen = new Set([cells[0].join(',')]), q = [cells[0]];
  while(q.length){ const [x, y] = q.pop(); [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx, dy]) => { const n = (x + dx) + ',' + (y + dy); if(k.has(n) && !seen.has(n)){ seen.add(n); q.push([x + dx, y + dy]); } }); }
  return seen.size === cells.length;
}
H.symTest = {gen, symmetric, connected};

H.register({
  id:'sym', sec:'exile', cat:'speed', name:'대칭 퍼즐', blurb:'조각으로 선대칭 완성',
  rules:[
    '색깔별 조각 세트가 주어져요. 같은 색 조각을 전부 이어 붙여 선대칭 도형을 만들어요.',
    '조각끼리 겹치면 안 돼요. 회전은 되고 뒤집기는 안 돼요.',
    '세 가지 색을 모두 먼저 완성하면 그 문제를 가져가요.',
    '집 규칙: 대칭축은 세로·가로·대각선 어느 것이든 인정해요. 3문제 중 2문제 먼저.'
  ],
  render(ctx){
    const sp = H.speed(ctx, {target:2, maxP:3}), out = [];
    if(sp.phase === 'ready') return H.readyPanel(ctx, '준비를 누르면 3초 뒤 첫 문제가 나와요.');
    out.push(...H.speedTop(ctx, sp));
    if(sp.phase === 'over'){ out.push(H.result(ctx, sp.winner, `문제 ${sp.score[ctx.my]} : ${sp.score[ctx.op]}`)); return out; }
    if(sp.phase === 'countdown'){ out.push(H.speedCountdown(ctx, sp)); return out; }
    const L = ctx.L, p = sp.p, sets = L['pz' + p] || (L['pz' + p] = gen(`${ctx.code}|sym|${ctx.m}|${p}`, p));
    if(ctx.me.done && ctx.me.done[p]){ out.push(H.panel(h('h2', {}, '완성! 상대 결과를 기다려요'))); return out; }
    const sts = L['st' + p] || (L['st' + p] = sets.map(() => ({placed:{}, rot:{}, sel:0})));
    L.tab = L.tab || 0;
    const sandbox = []; for(let y = 0; y < SB; y++) for(let x = 0; x < SB; x++) sandbox.push([x, y]);
    const status = sets.map((pcs, i) => {
      const b = P.board({W:SB, Hh:SB, cells:sandbox, pieces:pcs, st:sts[i], onChange(){}});
      if(!b.placedAll) return 'todo';
      const cells = []; pcs.forEach((_, j) => cells.push(...b.placedCells(j)));
      return connected(cells) && symmetric(cells) ? 'ok' : 'bad';
    });
    out.push(H.row(...sets.map((_, i) => H.btn(`${SET_NAME[i]} ${status[i] === 'ok' ? '✓' : status[i] === 'bad' ? '✗' : ''}`, () => { L.tab = i; ctx.render(); }, 'ghost sm' + (L.tab === i ? ' on' : '')))));
    const i = L.tab;
    const b = P.board({W:SB, Hh:SB, cells:sandbox, pieces:sets[i], st:sts[i], cell:34, label:`${SET_NAME[i]} 조각 작업판`, onChange: err => {
      const ok = sets.every((pcs, k) => { const bb = P.board({W:SB, Hh:SB, cells:sandbox, pieces:pcs, st:sts[k], onChange(){}}); if(!bb.placedAll) return false; const cs = []; pcs.forEach((_, j) => cs.push(...bb.placedCells(j))); return connected(cs) && symmetric(cs); });
      if(ok && !L['sent' + p]){ L['sent' + p] = 1; ctx.write({done: {[p]: H.now()}}); }
      ctx.msg(err || '', err ? 'err' : '');
    }});
    out.push(H.panel(h('h2', {style:{color:SET_COL[i]}}, `${SET_NAME[i]} 조각 ${sets[i].length}개를 이어 대칭 도형 만들기`),
      H.note(status[i] === 'bad' ? '모두 놓았지만 이어져 있지 않거나 대칭이 아니에요.' : status[i] === 'ok' ? '이 색은 완성! 다른 색으로 넘어가세요.' : '조각을 모두 놓으면 자동으로 검사해요.')), ...b.nodes);
    out.push(H.btn('이 문제 포기', () => ctx.write({gu: {[p]: H.now()}}), 'ghost sm', !!(ctx.me.gu && ctx.me.gu[p])));
    return out;
  }
});
})();
