(() => {
const H = HUB, h = H.h;
const SHOW = {'-':'−', '*':'×', '+':'+'};
H.css('tower', `
.tw-stack{display:flex;flex-direction:column;gap:4px;align-items:center}
.tw-b{width:140px;max-width:100%;height:34px;border-radius:6px;display:grid;place-items:center;font-family:var(--f-num);font-weight:700;font-size:20px;background:var(--cell);border:1px solid var(--line)}
.tw-b.op{background:#2a2140;color:#d4c2ff}
.tw-moves{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
`);
const isD = c => c >= '1' && c <= '9';
function value(s){
  for(let i = 0; i < 7; i++){ if((i % 2 === 0) !== isD(s[i])) return null; }
  const nums = [+s[0]], ops = [];
  for(let i = 1; i < 7; i += 2){ const o = s[i], n = +s[i + 1]; if(o === '*') nums.push(nums.pop() * n); else { ops.push(o); nums.push(n); } }
  let v = nums[0]; ops.forEach((o, i) => { v = o === '+' ? v + nums[i + 1] : v - nums[i + 1]; });
  return v;
}
const MOVES = []; for(let k = 1; k <= 6; k++) MOVES.push(['m', k]); for(let k = 2; k <= 7; k++) MOVES.push(['f', k]);
const apply = (s, [t, k]) => t === 'm' ? s.slice(k) + s.slice(0, k) : s.slice(0, k).split('').reverse().join('') + s.slice(k);
function bfs(start){ const dist = new Map([[start, 0]]), q = [start]; while(q.length){ const s = q.shift(), d = dist.get(s); if(d >= 6) continue; for(const mv of MOVES){ const n = apply(s, mv); if(!dist.has(n)){ dist.set(n, d + 1); q.push(n); } } } return dist; }
function gen(seed){
  for(let t = 0; t < 40; t++){
    const r = H.makeRng(seed + '|' + t);
    const ds = [r.range(1, 9), r.range(1, 9), r.range(1, 9), r.range(1, 9)].map(String), os = [r.pick(['+','-','*']), r.pick(['+','-','*']), r.pick(['+','-','*'])];
    const start = r.shuffle([...ds, ...os]).join('');
    const dist = bfs(start), best = new Map();
    dist.forEach((d, s) => { const v = value(s); if(v == null) return; if(!best.has(v) || best.get(v) > d) best.set(v, d); });
    const cands = [...best.entries()].filter(([v, d]) => d >= 2 && d <= 4);
    if(!cands.length) continue;
    const [target, min] = r.pick(cands);
    return {start, target, min};
  }
  return {start:'1+2*3-4', target: value('1+2*3-4'), min: 0};
}
const vMoves = a => Array.isArray(a) && a.length <= 12 && a.every(m => Array.isArray(m) && (m[0] === 'm' ? H.isInt(m[1]) && m[1] >= 1 && m[1] <= 6 : m[0] === 'f' && H.isInt(m[1]) && m[1] >= 2 && m[1] <= 7));
function replay(ctx){
  const D = ctx.docs, sc = {A:0, B:0}, log = [];
  for(let r = 1; r <= 15; r++){
    const pz = ctx.L['pz' + r] || (ctx.L['pz' + r] = gen(`${ctx.code}|tower|${ctx.m}|${r}`));
    const bidder = (r + (ctx.m % 2 === 1 ? 1 : 0)) % 2 === 0 ? 'A' : 'B', other = H.other(bidder);
    const t = x => (D[x].tw && D[x].tw[r]) || {};
    const bid = t(bidder).bid;
    if(!H.isInt(bid) || bid < 1) return {r, pz, bidder, other, stage:'bid', sc, log};
    const under = t(other).under;
    if(!H.isInt(under) || under < 0 || (under > 0 && under >= bid)) return {r, pz, bidder, other, bid, stage:'under', sc, log};
    const ex = under > 0 ? other : bidder, n = under > 0 ? under : bid, pts = under > 0 ? 2 : 1;
    const sol = t(ex).sol;
    if(!(vMoves(sol) || t(ex).giveup === true)) return {r, pz, bidder, other, bid, under, ex, n, stage:'solve', sc, log};
    let s = pz.start; let ok = false;
    if(vMoves(sol) && sol.length <= n){ sol.forEach(m => { s = apply(s, m); }); ok = value(s) === pz.target; }
    sc[ex] += ok ? pts : -pts;
    log.push({r, ex, n, ok, pts, min:pz.min, target:pz.target});
    if(sc.A >= 7 || sc.B >= 7) return {over:true, sc, log, winner: sc.A > sc.B ? 'A' : 'B'};
  }
  return {over:true, sc, log, winner: sc.A > sc.B ? 'A' : sc.B > sc.A ? 'B' : null};
}
H.towerTest = {gen, value, apply, bfs, replay};
const stack = s => h('div', {class:'tw-stack'}, h('span', {class:'muted small'}, '▲ 꼭대기'), ...s.split('').map(c => h('div', {class:'tw-b' + (isD(c) ? '' : ' op')}, SHOW[c] || c)), h('span', {class:'muted small'}, '바닥'));
const exprText = s => s.split('').map(c => SHOW[c] || c).join(' ');

H.register({
  id:'tower', sec:'prison', cat:'variant', name:'수식의 탑', blurb:'최소 이동으로 목표 수식',
  rules:[
    '숫자·연산 블록으로 된 탑과 목표 값이 주어져요. 위에서 아래로 읽은 수식이 목표 값이 되게 만들어야 해요(맨 위는 숫자).',
    '한 번의 이동: 꼭대기부터 연속된 블록 묶음을 탑 바닥으로 옮기거나, 꼭대기 묶음을 통째로 뒤집어요.',
    '입찰자가 최소 이동 횟수를 부르고, 상대는 더 적은 횟수를 한 번 부를 수 있어요. 가장 낮게 부른 사람이 그 횟수 안에 직접 만들어야 해요.',
    '처음 부른 사람이 성공/실패하면 ±1점, 낮춰 부른 사람이 성공/실패하면 ±2점. 7점 먼저 내면 승리.',
    '집 규칙: 블록은 숫자 4개(1~9)와 + − × 3개, 곱셈 먼저 계산해요. 부른 횟수보다 적게 써도 성공으로 쳐요. 시간 제한(입찰 5분, 낮추기 2분, 풀이 2분)은 참고용이에요.'
  ],
  render(ctx){
    const g = replay(ctx), L = ctx.L, my = ctx.my, out = [];
    out.push(H.scoreBar(ctx, g.sc, g.over ? '끝' : `${g.r}번째 탑`));
    const last = g.log[g.log.length - 1];
    if(last) out.push(H.note(`지난 탑: ${last.ex === my ? '내가' : '상대가'} ${last.n}번에 ${last.ok ? '성공' : '실패'} (${last.ok ? '+' : '−'}${last.pts}) · 실제 최소 ${last.min}번`));
    if(g.over){ out.push(H.result(ctx, g.winner, `점수 나 ${g.sc[my]} : 상대 ${g.sc[ctx.op]}`)); return out; }
    if(last){
      const gate = H.ack(ctx, 'r', g.log.length, h('h2', {}, `${last.r}번째 탑 결과`), h('p', {}, `${last.ex === my ? '내가' : '상대가'} ${last.n}번 안에 ${last.ok ? '성공' : '실패'} (${last.ok ? '+' : '−'}${last.pts}점)`), H.note(`실제 최소 이동 ${last.min}번 · 목표 값 ${last.target}`));
      if(gate){ out.push(gate); return out; }
    }
    const tk = `t${g.r}-${g.stage}`; L[tk] = L[tk] || H.now();
    const wr = patch => ctx.write({tw: {[g.r]: patch}});
    const head = H.panel(h('div', {class:'split'}, h('h2', {}, `목표 값 ${g.pz.target}`), H.timer(L[tk] + (g.stage === 'bid' ? 300000 : 120000), g.stage === 'bid' ? 300000 : 120000, (g.stage === 'bid' && g.bidder === my) || (g.stage === 'under' && g.other === my) || (g.stage === 'solve' && g.ex === my))), H.note(`높이 7 · 지금 탑: ${exprText(g.pz.start)}`));
    if(g.stage === 'bid'){
      out.push(head);
      if(g.bidder === my){ L.bid = L.bid || 3; const inp = h('input', {type:'number', class:'num', id:'tw-bid', min:'1', inputmode:'numeric', 'aria-label':'이동 횟수'}); inp.value = L.bid; inp.addEventListener('input', () => L.bid = parseInt(inp.value || '1', 10) || 1);
        out.push(H.panel(h('h2', {}, '최소 몇 번이면 될까요?'), H.row(inp, h('span', {}, '번'), H.btn('입찰', () => wr({bid: Math.max(1, L.bid)})))));
      } else out.push(H.note('상대가 이동 횟수를 부르는 중이에요.'));
      out.push(stack(g.pz.start)); return out;
    }
    if(g.stage === 'under'){
      out.push(head);
      if(g.other === my){ L.un = L.un || Math.max(1, g.bid - 1); const inp = h('input', {type:'number', class:'num', id:'tw-un', min:'1', max:String(g.bid - 1), inputmode:'numeric', 'aria-label':'낮춘 횟수'}); inp.value = L.un; inp.addEventListener('input', () => L.un = parseInt(inp.value || '1', 10) || 1);
        out.push(H.panel(h('h2', {}, `상대가 ${g.bid}번을 불렀어요`), g.bid > 1 ? H.row(inp, h('span', {}, '번'), H.btn('더 낮게 부르기', () => { const v = Math.max(1, Math.min(g.bid - 1, L.un)); wr({under: v}); })) : H.note('1번보다 낮출 수 없어요.'), H.btn('넘기기 (상대가 풀어요)', () => wr({under: 0}), 'ghost')));
      } else out.push(H.panel(h('h2', {}, `${g.bid}번을 불렀어요`), h('p', {class:'muted'}, '상대가 더 낮게 부를지 고르는 중이에요.')));
      out.push(stack(g.pz.start)); return out;
    }
    out.push(head);
    if(g.ex !== my){ out.push(H.panel(h('h2', {}, `상대가 ${g.n}번 안에 푸는 중이에요`)), stack(g.pz.start)); return out; }
    L.mv = L.mv || [];
    let s = g.pz.start; L.mv.forEach(m => { s = apply(s, m); });
    const v = value(s);
    const add = m => { if(L.mv.length >= g.n) { ctx.msg(`${g.n}번까지만 움직일 수 있어요.`, 'err'); return; } L.mv.push(m); ctx.msg(''); };
    const grid = h('div', {class:'tw-moves'});
    for(let k = 1; k <= 6; k++) grid.append(H.btn(`위 ${k}개 → 바닥`, () => add(['m', k]), 'ghost sm'));
    for(let k = 2; k <= 7; k++) grid.append(H.btn(`위 ${k}개 뒤집기`, () => add(['f', k]), 'ghost sm'));
    out.push(H.panel(h('h2', {}, `내가 풀 차례 · ${L.mv.length} / ${g.n}번 사용`), h('p', {}, v == null ? '아직 올바른 수식이 아니에요.' : `지금 값: ${v}` + (v === g.pz.target ? ' ✓ 목표 달성' : '')), grid,
      H.row(H.btn('한 번 되돌리기', () => { L.mv.pop(); ctx.render(); }, 'ghost sm', !L.mv.length), H.btn('이대로 제출', () => wr({sol: L.mv.map(m => [...m])}), '', v !== g.pz.target), H.btn('포기', () => wr({giveup: true}), 'ghost sm'))));
    out.push(stack(s));
    return out;
  }
});
})();
