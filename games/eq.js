(() => {
const H = HUB, h = H.h;
const SYM = ['1','2','3','4','5','6','7','8','9','0','+','−','×','÷','^','='];
const SYMSET = new Set(SYM), OPS = new Set(['+','−','×','÷','^','=']);
const TURN = 5 * 60 * 1000, SETUP = 5 * 60 * 1000, ALL_G = 'GGGGGGGGG';
H.css('eq', `
.eq-tiles{display:grid;grid-template-columns:repeat(9,1fr);gap:4px}
.eq-t{aspect-ratio:1;max-width:100%;display:grid;place-items:center;border-radius:6px;background:var(--cell);font-family:var(--f-num);font-weight:600;font-size:clamp(15px,5vw,22px);border:1px solid transparent}
.eq-t.typed{border-color:var(--muted)} .eq-t.cur{border-color:var(--accent)}
.eq-t.G{background:#35b76a;color:#06170d}.eq-t.Y{background:#e2ad2b;color:#1d1503}.eq-t.R{background:#c9483f;color:#fff}
.eq-t.to{background:transparent;border:1px dashed var(--line);color:var(--muted);font-size:11px}
.eq-mini .eq-t{font-size:clamp(11px,3.2vw,14px);border-radius:4px}
.eq-board{display:flex;flex-direction:column;gap:4px}
.k.G{background:#35b76a;color:#06170d}.k.Y{background:#e2ad2b;color:#1d1503}.k.R{background:#3a2422;color:#b78c88}
.k.span2{grid-column:span 2}.k.go{background:var(--accent);color:#231603}
`);

// exact rational arithmetic
const ab = x => x < 0n ? -x : x;
function gcd(a, b){ a = ab(a); b = ab(b); while(b){ [a, b] = [b, a % b]; } return a || 1n; }
function F(n, d = 1n){ if(d === 0n) throw new Error('0으로 나눌 수 없어요'); if(d < 0n){ n = -n; d = -d; } const g = gcd(n, d); return {n: n / g, d: d / g}; }
const add = (a, b) => F(a.n * b.d + b.n * a.d, a.d * b.d), sub = (a, b) => F(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => F(a.n * b.n, a.d * b.d), div = (a, b) => { if(b.n === 0n) throw new Error('0으로 나눌 수 없어요'); return F(a.n * b.d, a.d * b.n); };
function pow(a, e){
  if(e.d !== 1n || e.n < 0n) throw new Error('지수는 0 이상의 정수여야 해요');
  if(e.n > 64n) throw new Error('지수가 너무 커요 (64 이하)');
  if(a.n === 0n && e.n === 0n) throw new Error('0^0은 쓸 수 없어요');
  return F(a.n ** e.n, a.d ** e.n);
}
const fmt = f => f.d === 1n ? String(f.n) : `${f.n}/${f.d}`;
function tokenize(cs){ const t = []; let num = ''; for(const c of cs){ if(c >= '0' && c <= '9') num += c; else { if(num){ t.push(num); num = ''; } t.push(c); } } if(num) t.push(num); return t; }
function evalSide(toks){
  const nums = [], ops = [];
  toks.forEach((t, i) => { if(i % 2 === 0) nums.push(F(BigInt(t))); else ops.push(t); });
  for(let i = ops.length - 1; i >= 0; i--) if(ops[i] === '^'){ nums.splice(i, 2, pow(nums[i], nums[i + 1])); ops.splice(i, 1); }
  const n2 = [nums[0]], o2 = [];
  ops.forEach((o, i) => { const b = nums[i + 1]; if(o === '×') n2.push(mul(n2.pop(), b)); else if(o === '÷') n2.push(div(n2.pop(), b)); else { o2.push(o); n2.push(b); } });
  let v = n2[0]; o2.forEach((o, i) => { v = o === '+' ? add(v, n2[i + 1]) : sub(v, n2[i + 1]); });
  return v;
}
function checkSecret(cs){
  if(cs.length !== 9) return '9칸을 모두 채워주세요.';
  const eqs = cs.filter(c => c === '=').length;
  if(!eqs) return '등호(=)가 꼭 들어가야 해요.';
  if(eqs > 1) return '등호는 한 번만 쓸 수 있어요.';
  const toks = tokenize(cs);
  if(OPS.has(toks[0]) || OPS.has(toks[toks.length - 1])) return '맨 앞과 맨 뒤는 숫자여야 해요.';
  for(let i = 0; i < toks.length - 1; i++) if(OPS.has(toks[i]) && OPS.has(toks[i + 1])) return '기호를 연달아 쓸 수 없어요.';
  for(const t of toks) if(!OPS.has(t) && t.length > 1 && t[0] === '0') return '0으로 시작하는 수(예: 05)는 쓸 수 없어요.';
  const k = toks.indexOf('=');
  try{ const L = evalSide(toks.slice(0, k)), R = evalSide(toks.slice(k + 1)); if(L.n !== R.n || L.d !== R.d) return `참인 등식이 아니에요. (왼쪽 ${fmt(L)}, 오른쪽 ${fmt(R)})`; }
  catch(e){ return e.message; }
  return null;
}
function score(g, s){
  const res = Array(9).fill('R'), cnt = {};
  for(let i = 0; i < 9; i++){ if(g[i] === s[i]) res[i] = 'G'; else cnt[s[i]] = (cnt[s[i]] || 0) + 1; }
  for(let i = 0; i < 9; i++){ if(res[i] !== 'G' && cnt[g[i]] > 0){ res[i] = 'Y'; cnt[g[i]]--; } }
  return res.join('');
}
const S0key = () => (window.HUB && HUB.S0 && HUB.S0.curKey) || '';
const vG = s => s === '' || (typeof s === 'string' && [...s].length === 9 && [...s].every(c => SYMSET.has(c)));
const vM = m => m === '' || (typeof m === 'string' && /^[GYR]{9}$/.test(m));
H.eqTest = {checkSecret, score, valueOf: cs => { try{ return evalSide(tokenize(cs)); }catch(e){ return null; } }};

function tiles(chars, marks, cur, fid){
  const fr = fid && marks ? H.fresh(fid) : '';
  const row = h('div', {class:'eq-tiles'});
  if(chars === '' && !cur){ for(let i = 0; i < 9; i++) row.append(h('div', {class:'eq-t to'}, i === 4 ? '시간' : '')); return row; }
  const a = [...(chars || '')];
  for(let i = 0; i < 9; i++){ let c = 'eq-t'; const m = marks && marks[i]; if(m) c += ' ' + m + ' flip' + fr; else if(a[i]) c += ' typed'; if(cur && i === a.length) c += ' cur' + H.fresh('cur' + a.length); row.append(h('div', {class:c, style: fr ? {animationDelay: (i * 70) + 'ms'} : null}, a[i] || '')); }
  if(fr) H.onceFx('eqflip|' + fid + (S0key()), 'flip');
  return row;
}
function derive(ctx){
  const md = ctx.me, od = ctx.opp;
  if(!md.ready || !od.ready) return {phase:'setup'};
  const rounds = []; let r = 1;
  for(;;){ const mg = md.guesses && md.guesses[r], og = od.guesses && od.guesses[r], mm = od.marks && od.marks[r], om = md.marks && md.marks[r];
    if(!vG(mg) || !vG(og) || !vM(mm) || !vM(om)) break; rounds.push({r, mg, og, mm, om}); r++; }
  let result = null;
  for(const x of rounds){ const iw = x.mm === ALL_G, ow = x.om === ALL_G; if(iw || ow){ result = iw && ow ? 'draw' : iw ? 'win' : 'lose'; break; } }
  return {phase: result ? 'over' : 'play', rounds, cur: r, result};
}
H.eqTest.derive = (...a) => derive(...a);
const secretOf = ctx => { if(ctx.L.secret) return ctx.L.secret; const s = ctx.loadLocal('secret'); if(typeof s === 'string' && [...s].length === 9){ ctx.L.secret = [...s]; return ctx.L.secret; } return null; };

function press(ctx, sym){
  const st = derive(ctx), L = ctx.L;
  L.draft = L.draft || []; L.sd = L.sd || [];
  if(st.phase === 'setup' && !ctx.me.ready){
    if(sym === '⌫') L.sd.pop(); else if(sym === 'C') L.sd = []; else if(sym === 'OK'){
      const err = checkSecret(L.sd); if(err){ ctx.msg(err, 'err'); return; }
      const s = L.sd.join(''); ctx.saveLocal('secret', s); L.secret = [...s];
      ctx.write({ready: H.now(), guesses: {}, marks: {}}).then(ok => ok && ctx.msg('비밀 수식을 정했어요.', 'ok')); return;
    } else if(L.sd.length < 9) L.sd.push(sym);
    ctx.msg(''); return;
  }
  if(st.phase === 'play' && !(ctx.me.guesses && ctx.me.guesses[st.cur] !== undefined)){
    if(sym === '⌫') L.draft.pop(); else if(sym === 'C') L.draft = []; else if(sym === 'OK'){
      if(L.draft.length !== 9){ ctx.msg('9칸을 모두 채워야 제출할 수 있어요.', 'err'); return; }
      const v = L.draft.join(''); L.draft = []; ctx.write({guesses: {[st.cur]: v}}); ctx.msg(''); return;
    } else if(L.draft.length < 9) L.draft.push(sym);
    ctx.msg('');
  }
}
function keypad(ctx, states = {}){
  const pad = h('div', {class:'keys'});
  SYM.forEach(s => pad.append(h('button', {type:'button', class:'k ' + (states[s] || ''), onclick: () => press(ctx, s)}, s)));
  pad.append(h('button', {type:'button', class:'k span2', 'aria-label':'한 칸 지우기', onclick: () => press(ctx, '⌫')}, '⌫'));
  pad.append(h('button', {type:'button', class:'k span2', 'aria-label':'모두 지우기', onclick: () => press(ctx, 'C')}, 'C'));
  pad.append(h('button', {type:'button', class:'k span2 go', onclick: () => press(ctx, 'OK')}, '제출'));
  return pad;
}

H.register({
  id:'eq', sec:'final', cat:'duel', name:'수식 신호등', blurb:'9칸 비밀 등식을 색 신호로 추리',
  rules:[
    '각자 9칸짜리 참인 등식을 비밀로 만들어요. 기호: 0–9, + − × ÷ ^ =',
    '등호는 꼭 한 번, 0으로 시작하는 수·연속 기호·생략 곱셈은 금지예요. 맨 앞은 숫자여야 해요.',
    '계산 순서는 ^ → × ÷ → + − 이고, ^는 오른쪽부터, 나눗셈은 분수로 정확히 계산해요.',
    '매 차례 둘이 동시에 9글자를 추측해요(틀린 식도 가능). 차례당 5분, 시간이 지나면 그 차례 힌트는 없어요.',
    '초록 = 위치까지 맞음, 노랑 = 있지만 위치가 다름, 빨강 = 없거나 개수보다 많이 씀.',
    '9칸 모두 초록이면 승리, 같은 차례에 둘 다 맞히면 무승부예요.',
    '집 규칙: 0^0 금지, 지수는 64 이하. 비밀 수식은 정한 폰에만 저장되니 같은 폰으로 끝까지 해 주세요.'
  ],
  render(ctx){
    const st = derive(ctx), L = ctx.L, out = [];
    if(st.phase === 'setup'){
      L.setupAt = L.setupAt || H.now();
      const mine = !!ctx.me.ready;
      out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '비밀 수식 정하기'), H.timer(L.setupAt + SETUP, SETUP, !mine)), H.row(H.pill(mine ? '나: 완료' : '나: 작성 중', mine), H.pill(ctx.opp.ready ? '상대: 완료' : '상대: 작성 중', !!ctx.opp.ready))));
      if(!mine){ out.push(tiles((L.sd || []).join(''), null, true), keypad(ctx), H.note('제출하면 식이 맞는지 바로 검사해요. 예: 12+3×4=24')); }
      else { const s = secretOf(ctx); out.push(H.panel(h('p', {class:'muted'}, '내 비밀 수식'), tiles(s ? s.join('') : '?????????'), H.note('상대가 정하면 바로 추리가 시작돼요.'))); }
      return out;
    }
    const over = st.phase === 'over';
    const rk = 'r' + st.cur; if(!over && !L[rk]) L[rk] = H.now();
    const myDone = !over && ctx.me.guesses && ctx.me.guesses[st.cur] !== undefined;
    const opDone = !over && ctx.opp.guesses && ctx.opp.guesses[st.cur] !== undefined;
    if(over){
      const w = st.result === 'draw' ? null : st.result === 'win' ? ctx.my : ctx.op;
      const s = secretOf(ctx);
      out.push(H.result(ctx, w, `${st.rounds.length}번째 차례에서 끝났어요.`));
      out.push(H.panel(h('p', {class:'muted small'}, '내 비밀 수식'), tiles(s ? s.join('') : '?????????'), h('p', {class:'muted small'}, '상대 비밀 수식'), tiles(vG(ctx.opp.revealed) && ctx.opp.revealed ? ctx.opp.revealed : '?????????')));
    } else {
      out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `${st.cur}번째 차례`), H.timer(L[rk] + TURN, TURN, !myDone)), H.row(H.pill(myDone ? '나: 제출함' : '나: 추리 중', myDone), H.pill(opDone ? '상대: 제출함' : '상대: 추리 중', opDone))));
    }
    const board = h('div', {class:'eq-board'});
    st.rounds.forEach(x => board.append(tiles(x.mg, x.mm || '', false, 'my' + x.r)));
    if(!over) board.append(myDone ? tiles(ctx.me.guesses[st.cur]) : tiles((L.draft || []).join(''), null, true));
    out.push(h('p', {class:'muted small'}, '내 추리 → 상대 수식'), board);
    if(!over){
      if(myDone) out.push(H.note('제출했어요. 상대가 제출하면 색 신호가 켜져요.'));
      else { const best = {}, rank = {R:1, Y:2, G:3}; st.rounds.forEach(x => { if(x.mg) [...x.mg].forEach((c, i) => { const m = x.mm[i]; if(!best[c] || rank[m] > rank[best[c]]) best[c] = m; }); }); out.push(keypad(ctx, best)); }
    }
    if(st.rounds.length){ const ob = h('div', {class:'eq-board eq-mini'}); st.rounds.forEach(x => ob.append(tiles(x.og, x.om || '', false, 'op' + x.r))); out.push(h('p', {class:'muted small'}, '상대 추리 → 내 수식'), ob); }
    return out;
  },
  tick(ctx){
    const st = derive(ctx), L = ctx.L;
    if(st.phase !== 'play' && st.phase !== 'over') return;
    const sec = secretOf(ctx);
    if(!sec){ if(!L.warned){ L.warned = 1; ctx.msg('이 폰에 내 비밀 수식이 없어 상대 추리를 채점할 수 없어요. 수식을 정한 폰에서 열어 주세요.', 'err'); } return; }
    const og = ctx.opp.guesses || {}, mm = ctx.me.marks || {}, todo = {};
    for(const r in og){ if(mm[r] === undefined && vG(og[r])) todo[r] = og[r] === '' ? '' : score([...og[r]], sec); }
    const tk = Object.keys(todo).join(',');
    if(tk && L.marking !== tk){ L.marking = tk; ctx.write({marks: todo}); }
    if(st.phase === 'over' && !ctx.me.revealed && !L.revealed){ L.revealed = 1; ctx.write({revealed: sec.join('')}); }
    if(st.phase === 'play'){
      const rk = 'r' + st.cur;
      if(L[rk] && H.now() - L[rk] > TURN && !(ctx.me.guesses && ctx.me.guesses[st.cur] !== undefined) && L.timedOut !== st.cur){ L.timedOut = st.cur; ctx.write({guesses: {[st.cur]: ''}}); }
    }
  }
});
})();
