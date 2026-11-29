(() => {
const H = HUB, h = H.h, S = H.S;
const N = 15, PER = 10, DIRS = [[1,0],[0,1],[1,1],[-1,1]];
H.css('omok', `
.om-wood{background:#d9a865;border-radius:8px;padding:4px}
.om-bids{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.om-bid{background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:8px;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0}
.om-bid input{width:100%;text-align:center;font-family:var(--f-num);font-size:22px;padding:6px 0}
.om-step{display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%}
.om-step button{background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 0;font-size:18px}
.stone{width:12px;height:12px;border-radius:50%;display:inline-block;border:1px solid #666}
.stone.A{background:#121212}.stone.B{background:#f7f4ee}
`);
const inB = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const emptyB = () => Array.from({length:N}, () => Array(N).fill(null));
function hasRun(b){ for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) for(const [dx, dy] of DIRS){ let ok = true; for(let i = 0; i < 3; i++){ const X = x + dx * i, Y = y + dy * i; if(!inB(X, Y) || b[Y][X]){ ok = false; break; } } if(ok) return true; } return false; }
function normP(p){ if(!Array.isArray(p) || p.length !== 3 || !p.every(q => Array.isArray(q) && q.length === 2 && H.isInt(q[0]) && H.isInt(q[1]) && inB(q[0], q[1]))) return null; return p.map(q => [q[0], q[1]]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); }
function pErr(p, b){
  const s = normP(p); if(!s) return '세 점을 골라 주세요.';
  if(s.some(([x, y]) => b[y][x])) return '이미 돌이 있는 자리는 고를 수 없어요.';
  const d1 = [s[1][0] - s[0][0], s[1][1] - s[0][1]], d2 = [s[2][0] - s[1][0], s[2][1] - s[1][1]];
  if(d1[0] !== d2[0] || d1[1] !== d2[1] || !DIRS.some(([dx, dy]) => dx === d1[0] && dy === d1[1])) return '가로·세로·대각선으로 이어진 세 점이어야 해요.';
  return null;
}
const vB = (v, av) => Array.isArray(v) && v.length === 3 && v.every(n => H.isInt(n) && n >= 1) && v[0] + v[1] + v[2] <= av;
function countOmok(b, w){ let c = 0; for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){ if(b[y][x] !== w) continue; for(const [dx, dy] of DIRS){ const px = x - dx, py = y - dy; if(inB(px, py) && b[py][px] === w) continue; let len = 0, X = x, Y = y; while(inB(X, Y) && b[Y][X] === w){ len++; X += dx; Y += dy; } if(len === 5) c++; } } return c; }
function replay(m, A, B){
  const b = emptyB(), carry = {A:0, B:0}, log = []; let r = 1, result = null, stage = null, last = [];
  const D = {A, B};
  for(;;){
    const chooser = ((r + (m % 2 === 1 ? 1 : 0)) % 2 === 0) ? 'A' : 'B', other = H.other(chooser);
    const av = {A: PER + carry.A, B: PER + carry.B};
    if(!hasRun(b)){ result = {type:'full'}; break; }
    const p = D[chooser].picks && D[chooser].picks[r];
    if(pErr(p, b)){ stage = {r, step:'pick', chooser, other, av}; break; }
    const pts = normP(p), bA = D.A.bids && D.A.bids[r], bB = D.B.bids && D.B.bids[r];
    const okA = vB(bA, av.A), okB = vB(bB, av.B);
    if(!okA || !okB){ stage = {r, step:'bid', chooser, other, av, pts, okA, okB}; break; }
    const ws = pts.map(([x, y], i) => { const w = bA[i] > bB[i] ? 'A' : bB[i] > bA[i] ? 'B' : other; b[y][x] = w; return w; });
    last = pts.map(([x, y], i) => ({x, y}));
    log.push({r, bA:[...bA], bB:[...bB], ws});
    carry.A = Math.floor((av.A - H.sum(bA)) / 2); carry.B = Math.floor((av.B - H.sum(bB)) / 2);
    const cA = countOmok(b, 'A'), cB = countOmok(b, 'B');
    if(cA || cB){ result = {type:'omok', cA, cB, winner: cA > cB ? 'A' : cB > cA ? 'B' : null}; break; }
    if(++r > 200) break;
  }
  return {board:b, carry, log, stage, result, last};
}
H.omokTest = {replay, countOmok, pErr, hasRun};

function boardSvg(st, marks, onTap){
  const M = 12, ST = 20, W = M * 2 + ST * (N - 1);
  const svg = S('svg', {viewBox:`0 0 ${W} ${W}`, class:'boardsvg', role:'img', 'aria-label':'오목판'}); H.defs(svg);
  for(let i = 0; i < N; i++){ svg.append(S('line', {x1:M, y1:M + i * ST, x2:M + ST * (N - 1), y2:M + i * ST, stroke:'#4a2c10', 'stroke-width':.9})); svg.append(S('line', {x1:M + i * ST, y1:M, x2:M + i * ST, y2:M + ST * (N - 1), stroke:'#4a2c10', 'stroke-width':.9})); }
  [[3,3],[11,3],[7,7],[3,11],[11,11]].forEach(([x, y]) => svg.append(S('circle', {cx:M + x * ST, cy:M + y * ST, r:2.4, fill:'#5b3d1e'})));
  const last = new Set((st.last || []).map(p => p.x + ',' + p.y));
  for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){ const w = st.board[y][x]; if(!w) continue; const cx = M + x * ST, cy = M + y * ST;
    svg.append(H.piece('circle', {cx, cy, r:8.6, fill: w === 'A' ? 'url(#d-stB)' : 'url(#d-stW)', stroke: w === 'A' ? '#000' : '#8f8676', 'stroke-width':.6, gloss:false}, 'drop' + H.fresh('st' + x + ',' + y)));
    if(last.has(x + ',' + y)) svg.append(S('circle', {cx, cy, r:2.6, fill:'#e0783a'})); }
  (marks || []).forEach(([x, y], i) => { const cx = M + x * ST, cy = M + y * ST; svg.append(S('circle', {cx, cy, r:8.6, fill:'none', stroke:'#e0783a', 'stroke-width':2.2})); svg.append(S('text', {x:cx, y:cy + 3.8, 'text-anchor':'middle', 'font-size':11, 'font-weight':700, fill:'#7a2f06'}, String(i + 1))); });
  if(onTap) svg.addEventListener('click', e => { const [sx, sy] = H.svgXY(svg, e, W, W); const x = Math.round((sx - M) / ST), y = Math.round((sy - M) / ST); if(inB(x, y)) onTap(x, y); });
  return h('div', {class:'om-wood'}, svg);
}

H.register({
  id:'omok', sec:'exile', cat:'duel', name:'포인트 오목', blurb:'세 점 경매로 오목 완성',
  rules:[
    '15×15 판. 매 라운드 두 사람 모두 10포인트를 새로 받아요.',
    '선택자가 가로·세로·대각선으로 이어진 빈 세 점을 고르고, 둘이 세 점 각각에 1포인트 이상 몰래 걸어요.',
    '점마다 더 많이 건 쪽 돌이 동시에 놓이고, 동점이면 선택자가 아닌 사람이 가져가요.',
    '남은 포인트는 절반(내림)만 다음 라운드로 넘어가요. 선택자는 라운드마다 번갈아요.',
    '정확히 5개 연결하면 승리, 6목 이상은 무효. 둘 다 오목이면 개수 비교, 같으면 무승부. 빈 세 점이 없어도 무승부예요.',
    '집 규칙: 방장이 흑, 참가자가 백. 판마다 먼저 고르는 사람이 바뀌어요.'
  ],
  render(ctx){
    const L = ctx.L; L.sel = L.sel || [];
    const st = replay(ctx.m, ctx.docs.A, ctx.docs.B), sg = st.stage, out = [];
    const av = sg ? sg.av : {A: PER + st.carry.A, B: PER + st.carry.B};
    out.push(h('div', {class:'scorebar'},
      h('div', {class:'sc' + (ctx.my === 'A' ? ' me' : '')}, h('span', {}, h('span', {class:'stone A'}), ' 흑', ctx.my === 'A' ? ' (나)' : ''), h('b', {}, st.result ? '' : av.A + 'P')),
      h('div', {class:'sc-mid muted small'}, sg ? `R${sg.r}` : ''),
      h('div', {class:'sc' + (ctx.my === 'B' ? ' me' : '')}, h('span', {}, h('span', {class:'stone B'}), ' 백', ctx.my === 'B' ? ' (나)' : ''), h('b', {}, st.result ? '' : av.B + 'P'))));
    if(!st.result && st.log.length){
      const e = st.log[st.log.length - 1], mine = i => ctx.my === 'A' ? e.bA[i] : e.bB[i], theirs = i => ctx.my === 'A' ? e.bB[i] : e.bA[i];
      const gate = H.ack(ctx, 'r', st.log.length, h('h2', {}, `${e.r}라운드 결과`), ...e.ws.map((w, i) => h('p', {}, `${i + 1}번 점: 나 ${mine(i)} : 상대 ${theirs(i)} → ${w === ctx.my ? '내 돌' : '상대 돌'}`)));
      if(gate){ out.push(gate, boardSvg(st, [])); return out; }
    }
    if(st.result){
      const R = st.result;
      out.push(H.result(ctx, R.type === 'omok' ? R.winner : null, R.type === 'full' ? '이어진 빈 세 점이 더 없어요.' : `오목 개수 흑 ${R.cA} · 백 ${R.cB}`));
      out.push(boardSvg(st, []));
    } else if(sg.step === 'pick'){
      const mine = sg.chooser === ctx.my;
      if(mine){
        const err = L.sel.length === 3 ? pErr(L.sel, st.board) : null;
        out.push(H.panel(h('h2', {}, `${sg.r}라운드 · 내가 세 점을 고를 차례`), H.note('이어진 빈 점 세 개를 누르세요. 다시 누르면 취소돼요.'), err ? h('p', {class:'msg err'}, err) : null,
          H.btn('이 세 점으로 결정', () => { if(pErr(L.sel, st.board)) return; const v = L.sel.map(p => [p[0], p[1]]); L.sel = []; ctx.write({picks: {[sg.r]: v}}); }, '', L.sel.length !== 3 || !!err)));
        out.push(boardSvg(st, L.sel, (x, y) => { if(st.board[y][x]) return; const i = L.sel.findIndex(([a, b]) => a === x && b === y); if(i >= 0) L.sel.splice(i, 1); else { if(L.sel.length >= 3) L.sel.shift(); L.sel.push([x, y]); } ctx.render(); }));
      } else { out.push(H.panel(h('h2', {}, `${sg.r}라운드`), h('p', {class:'muted'}, '상대가 세 점을 고르는 중이에요.'))); out.push(boardSvg(st, [])); }
    } else {
      const myOk = ctx.my === 'A' ? sg.okA : sg.okB, opOk = ctx.my === 'A' ? sg.okB : sg.okA;
      const k = 'bid' + sg.r; if(!L[k]) L[k] = [1, 1, 1];
      const d = L[k], my = av[ctx.my];
      const p = H.panel(h('div', {class:'split'}, h('h2', {}, `${sg.r}라운드 · 입찰`), H.row(H.pill(myOk ? '나: 완료' : '나: 입찰 중', myOk), H.pill(opOk ? '상대: 완료' : '상대: 입찰 중', opOk))));
      if(!myOk){
        const used = H.sum(d.map(v => +v || 0));
        const left = h('span', {class:'timer' + (used > my ? ' warn' : '')}, `남는 포인트 ${my - used} / ${my}`);
        const grid = h('div', {class:'om-bids'});
        d.forEach((v, i) => {
          const inp = h('input', {type:'number', inputmode:'numeric', min:'1', id:`om-b${i}`, 'aria-label':`${i + 1}번 점 입찰`}); inp.value = v;
          inp.addEventListener('input', () => { d[i] = Math.max(0, parseInt(inp.value || '0', 10) || 0); const u = H.sum(d); left.textContent = `남는 포인트 ${my - u} / ${my}`; left.classList.toggle('warn', u > my); });
          const bump = dd => { d[i] = Math.max(1, (d[i] || 1) + dd); ctx.render(); };
          grid.append(h('div', {class:'om-bid'}, h('span', {class:'small', style:{color:'#e0783a'}}, `${i + 1}번 점`), inp, h('div', {class:'om-step'}, h('button', {type:'button', 'aria-label':'1 줄이기', onclick: () => bump(-1)}, '−'), h('button', {type:'button', 'aria-label':'1 늘리기', onclick: () => bump(1)}, '+'))));
        });
        p.append(grid, left, H.btn('몰래 입찰하기', () => { const v = d.map(Number); if(!vB(v, my)){ ctx.msg(`각 점에 1 이상, 합계 ${my} 이하로 걸어 주세요.`, 'err'); return; } ctx.write({bids: {[sg.r]: v}}); }), H.note(sg.chooser === ctx.my ? '동점이면 상대가 가져가요.' : '동점이면 내가 가져가요.'));
      } else p.append(h('p', {class:'muted'}, `입찰했어요 (${(ctx.me.bids[sg.r] || []).join(' · ')}). 상대가 입찰하면 돌이 놓여요.`));
      out.push(p, boardSvg(st, sg.pts));
    }
    if(st.log.length){ const lg = h('div', {class:'log'}); [...st.log].reverse().forEach(e => lg.append(h('div', {}, `R${e.r} 흑:백 ` + e.ws.map((w, i) => `${i + 1}번 ${e.bA[i]}:${e.bB[i]}→${w === 'A' ? '흑' : '백'}`).join(', ')))); out.push(H.panel(h('h2', {}, '라운드 기록'), lg)); }
    return out;
  }
});
})();
