(() => {
const H = HUB, h = H.h;
H.css('rects', `
.rc-grid{display:grid;gap:4px}
.rc-c{aspect-ratio:1;border-radius:6px;background:var(--cell);display:grid;place-items:center;font-family:var(--f-num);font-weight:600;font-size:clamp(16px,5vw,24px)}
.rc-c.z{background:transparent;border:1px dashed var(--line)}
.buzz{font-size:22px;padding:18px;border-radius:14px}
`);
function count(g, n, T){ let c = 0; for(let r1 = 0; r1 < n; r1++) for(let r2 = r1; r2 < n; r2++) for(let c1 = 0; c1 < n; c1++) for(let c2 = c1; c2 < n; c2++){ let s = 0; for(let y = r1; y <= r2; y++) for(let x = c1; x <= c2; x++) s += g[y][x]; if(s === T) c++; } return c; }
function gen(seed, p){
  for(let t = 0; t < 50; t++){
    const r = H.makeRng(seed + '|' + t), n = p === 1 ? 4 : 5;
    const g = Array.from({length:n}, () => Array.from({length:n}, () => r.next() < 0.2 ? 0 : r.range(1, 5)));
    const opts = []; for(let T = 4; T <= 15; T++){ const c = count(g, n, T); if(c >= 3 && c <= (p === 1 ? 7 : 10)) opts.push([T, c]); }
    if(opts.length){ const [T, c] = r.pick(opts); return {n, g, T, ans:c}; }
  }
  return {n:3, g:[[1,2,3],[2,0,1],[3,1,2]], T:3, ans:count([[1,2,3],[2,0,1],[3,1,2]], 3, 3)};
}
H.rectsTest = {gen, count};

H.register({
  id:'rects', sec:'main', cat:'speed', name:'네모 세기', blurb:'목표 합 직사각형 개수',
  rules:[
    '숫자 격자판과 목표 합이 주어져요. 칸들의 합이 목표와 같은 가로·세로 직사각형을 모두 세요.',
    '1칸짜리, 정사각형, 서로 겹치는 네모도 모두 포함해요. 빈칸은 0이에요.',
    '5분 안에 버저를 누르고 10초 안에 답해요. 틀리면 그 문제는 다시 도전할 수 없어요.',
    '2문제 먼저 맞히면 승리.'
  ],
  render(ctx){
    const sp = H.speed(ctx, {target:2, maxP:5, limit:300000}), out = [];
    if(sp.phase === 'ready') return H.readyPanel(ctx, '준비를 누르면 3초 뒤 첫 문제가 나와요.');
    out.push(...H.speedTop(ctx, sp));
    if(sp.phase === 'over'){ out.push(H.result(ctx, sp.winner, `문제 ${sp.score[ctx.my]} : ${sp.score[ctx.op]}`)); return out; }
    if(sp.phase === 'countdown'){ out.push(H.speedCountdown(ctx, sp)); return out; }
    const L = ctx.L, p = sp.p, pz = L['pz' + p] || (L['pz' + p] = gen(`${ctx.code}|rects|${ctx.m}|${p}`, p));
    const grid = h('div', {class:'rc-grid', style:{gridTemplateColumns:`repeat(${pz.n},minmax(0,1fr))`}});
    pz.g.forEach(row => row.forEach(v => grid.append(h('div', {class:'rc-c' + (v ? '' : ' z')}, v ? String(v) : ''))));
    const head = H.panel(h('div', {class:'split'}, h('h2', {}, `목표 합 ${pz.T}`), H.timer(sp.deadline, 300000, !(ctx.me.gu && ctx.me.gu[p]))), H.note(ctx.opp.gu && ctx.opp.gu[p] ? '상대는 이 문제에서 탈락했어요.' : ''));
    out.push(head, grid);
    if(ctx.me.gu && ctx.me.gu[p]){ out.push(H.panel(h('p', {}, '이번 문제는 탈락이에요. 상대 결과를 기다려요.'))); return out; }
    const bk = 'buzz' + p;
    if(!L[bk]){ out.push(H.btn('버저!', () => { L[bk] = H.now() + 10000; ctx.render(); }, 'buzz')); return out; }
    const inp = h('input', {type:'number', class:'num', id:'rc-ans', inputmode:'numeric', min:'0', 'aria-label':'개수'}); inp.value = L.v ?? ''; inp.addEventListener('input', () => L.v = inp.value);
    const submit = () => { const v = parseInt(L.v, 10); if(!H.isInt(v)) return; L.v = ''; if(v === pz.ans) ctx.write({done: {[p]: H.now()}}); else { ctx.write({gu: {[p]: H.now()}}); ctx.msg(`${v}개가 아니었어요. 이 문제는 탈락이에요.`, 'err'); } };
    inp.addEventListener('keydown', e => { if(e.key === 'Enter') submit(); });
    out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '몇 개일까요?'), H.timer(L[bk], 10000, true)), H.row(inp, h('span', {}, '개'), H.btn('답하기', submit))));
    return out;
  },
  tick(ctx){
    const L = ctx.L, sp = H.speed(ctx, {target:2, maxP:5, limit:300000});
    if(sp.phase !== 'solve') return; const p = sp.p, bk = 'buzz' + p;
    if(L[bk] && H.now() > L[bk] && !(ctx.me.gu && ctx.me.gu[p]) && !(ctx.me.done && ctx.me.done[p]) && L.to !== p){ L.to = p; ctx.write({gu: {[p]: H.now()}}); ctx.msg('10초가 지나 이 문제는 탈락이에요.', 'err'); }
  }
});
})();
