(() => {
const H = HUB, h = H.h;
const N = 7, SUM = 175;
H.css('magic', `
.mg-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px}
.mg-c{aspect-ratio:1;border-radius:5px;background:var(--cell);display:grid;place-items:center;font-family:var(--f-num);font-weight:600;font-size:clamp(12px,3.8vw,17px);border:2px solid transparent;padding:0}
.mg-c.given{background:transparent;color:var(--muted)}
.mg-c.sel{border-color:var(--accent)}
.mg-c.dup{color:#ec6b5e}
.mg-sums{font-size:12px}
`);
function gen(seed){
  const r = H.makeRng(seed), sq = Array.from({length:N}, () => Array(N).fill(0));
  let i = 0, j = Math.floor(N / 2);
  for(let k = 1; k <= N * N; k++){ sq[i][j] = k; const ni = (i - 1 + N) % N, nj = (j + 1) % N; if(sq[ni][nj]){ i = (i + 1) % N; } else { i = ni; j = nj; } }
  let g = sq;
  const rot = m => m[0].map((_, c) => m.map(row => row[c]).reverse());
  for(let t = r.int(4); t > 0; t--) g = rot(g);
  if(r.next() < .5) g = g.map(row => [...row].reverse());
  if(r.next() < .5) g = g.map(row => row.map(v => N * N + 1 - v));
  const flat = g.flat();
  const given = new Set(r.shuffle([...Array(N * N).keys()]).slice(0, 30));
  return {sol: flat, given};
}
function lines(v){
  const L = [];
  for(let i = 0; i < N; i++){ L.push([...Array(N).keys()].map(j => i * N + j)); L.push([...Array(N).keys()].map(j => j * N + i)); }
  L.push([...Array(N).keys()].map(k => k * N + k)); L.push([...Array(N).keys()].map(k => k * N + (N - 1 - k)));
  return L;
}
const LINES = lines();
function check(v){
  if(v.some(x => !H.isInt(x))) return '빈칸이 남아 있어요.';
  if(new Set(v).size !== N * N || v.some(x => x < 1 || x > N * N)) return '1부터 49까지 한 번씩만 써야 해요.';
  for(const l of LINES) if(H.sum(l.map(i => v[i])) !== SUM) return '합이 175가 아닌 줄이 있어요.';
  return null;
}
H.magicTest = {gen, check};

H.register({
  id:'magic', sec:'exile', cat:'bonus', name:'신의 시험', blurb:'7×7 마방진 시간 경쟁',
  rules:[
    '7×7 격자에 1~49를 한 번씩 써서 가로·세로·두 대각선의 합이 모두 175가 되게 해요.',
    '같은 문제를 두 사람이 풀고 먼저 완성한 사람이 승리해요.',
    '집 규칙: 49칸 중 30칸을 미리 채워 줘요. 조건만 맞으면 어떤 답이든 정답이에요.'
  ],
  render(ctx){
    const sp = H.speed(ctx, {target:1, maxP:1}), out = [];
    if(sp.phase === 'ready') return H.readyPanel(ctx, '준비를 누르면 3초 뒤 마방진이 나와요.');
    if(sp.phase === 'over'){ out.push(H.result(ctx, sp.winner, sp.winner ? (sp.winner === ctx.my ? '먼저 완성했어요!' : '상대가 먼저 완성했어요.') : '둘 다 포기했어요.')); return out; }
    if(sp.phase === 'countdown'){ out.push(H.speedCountdown(ctx, sp)); return out; }
    const L = ctx.L, pz = L.pz || (L.pz = gen(`${ctx.code}|magic|${ctx.m}`));
    if(ctx.me.done && ctx.me.done[1]){ out.push(H.panel(h('h2', {}, '완성!'))); return out; }
    L.v = L.v || pz.sol.map((x, i) => pz.given.has(i) ? x : null);
    const v = L.v, counts = {}; v.forEach(x => { if(x != null) counts[x] = (counts[x] || 0) + 1; });
    const grid = h('div', {class:'mg-grid'});
    v.forEach((x, i) => grid.append(pz.given.has(i) ? h('div', {class:'mg-c given'}, String(x)) : h('button', {type:'button', class:'mg-c' + (L.sel === i ? ' sel' : '') + (x != null && counts[x] > 1 ? ' dup' : ''), 'aria-label':`${Math.floor(i / N) + 1}행 ${i % N + 1}열`, onclick: () => { L.sel = i; L.buf = ''; ctx.render(); }}, x != null ? String(x) : '')));
    const missing = [...Array(N * N).keys()].map(k => k + 1).filter(k => !counts[k]);
    const pad = h('div', {class:'keys'});
    const type = d => { if(L.sel == null) return; L.buf = ((L.buf || '') + d).slice(-2); const n = parseInt(L.buf, 10); v[L.sel] = n >= 1 && n <= 49 ? n : null; if(L.buf.length === 2) L.buf = ''; ctx.render(); };
    '1234567890'.split('').forEach(d => pad.append(h('button', {type:'button', class:'k', onclick: () => type(d)}, d)));
    pad.append(h('button', {type:'button', class:'k', onclick: () => { if(L.sel != null){ v[L.sel] = null; L.buf = ''; ctx.render(); } }}, '⌫'));
    pad.append(h('button', {type:'button', class:'k', onclick: () => { L.buf = ''; ctx.render(); }}, '다음'));
    out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '합 175 마방진'), H.btn('검사하기', () => { const e = check(v); if(e) ctx.msg(e, 'err'); else ctx.write({done: {1: H.now()}}); })), H.note(`아직 안 쓴 수: ${missing.join(', ') || '없음'}`)));
    out.push(grid, H.note('칸을 누르고 숫자를 두 자리까지 입력하세요. 한 자리 수는 입력 뒤 "다음"을 누르세요.'), pad);
    const rs = LINES.map(l => l.map(i => v[i]).every(x => x != null) ? H.sum(l.map(i => v[i])) : null);
    out.push(H.note('줄 합: ' + rs.map((s, k) => s == null ? '·' : s === SUM ? '✓' : s).join(' ')));
    out.push(H.btn('포기', () => ctx.write({gu: {1: H.now()}}), 'ghost sm'));
    return out;
  }
});
})();
