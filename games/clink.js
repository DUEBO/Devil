(() => {
const H = HUB, h = H.h, S = H.S;
const PAL = ['#e6194b','#3cb44b','#ffe119','#4363d8','#f58231','#911eb4','#46f0f0','#f032e6','#bcf60c','#fabebe','#008080','#e6beff','#9a6324','#fffac8'];
const DARKTXT = new Set([2,6,8,9,11,13]);
const C = 40, M = 6;
H.css('clink', `
.cl-pal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
.cl-c{border-radius:8px;padding:7px 0;font-family:var(--f-num);font-weight:700;border:2px solid transparent}
.cl-c.sel{border-color:#fff}
.cl-c:disabled{opacity:.25}
`);
const sizeOf = r => r === 1 ? 6 : 7;
function tokensOf(acts){ const t = []; acts.forEach(a => { if(a.t === 'place') a.cells.forEach(([x, y, c]) => t.push({x, y, c})); }); return t; }
function proofErr(n, toks, paths){
  if(!paths || typeof paths !== 'object') return '경로가 없어요.';
  const colors = [...new Set(toks.map(t => t.c))];
  const used = new Map(), tokAt = new Map(toks.map(t => [t.x + ',' + t.y, t.c]));
  for(const c of colors){
    const p = paths[c], mine = toks.filter(t => t.c === c);
    if(!Array.isArray(p) || p.length < 6) return `${c + 1}번 색 경로가 6칸(양끝 포함)보다 짧아요.`;
    for(let i = 0; i < p.length; i++){
      const q = p[i]; if(!Array.isArray(q) || !H.isInt(q[0]) || !H.isInt(q[1]) || q[0] < 0 || q[1] < 0 || q[0] >= n || q[1] >= n) return `${c + 1}번 색 경로가 판을 벗어나요.`;
      if(i && Math.abs(q[0] - p[i - 1][0]) + Math.abs(q[1] - p[i - 1][1]) !== 1) return `${c + 1}번 색 경로가 끊겼어요.`;
      const k = q[0] + ',' + q[1];
      if(used.has(k)) return `${c + 1}번 색과 ${used.get(k) + 1}번 색 경로가 겹쳐요.`;
      used.set(k, c);
      if(tokAt.has(k) && tokAt.get(k) !== c) return `${c + 1}번 색 경로가 다른 색 칸을 지나요.`;
    }
    const s = p[0], e = p[p.length - 1];
    const isTok = q => mine.some(t => t.x === q[0] && t.y === q[1]);
    if(!isTok(s)) return `${c + 1}번 색 경로는 그 색 칸에서 시작해야 해요.`;
    if(mine.length === 2){ if(!isTok(e) || (e[0] === s[0] && e[1] === s[1])) return `${c + 1}번 색 경로가 짝과 이어지지 않았어요.`; }
    else if(tokAt.has(e[0] + ',' + e[1])) return `${c + 1}번 색(짝 없음)은 빈칸에서 끝나야 해요.`;
  }
  return null;
}
function playRound(D, r, first){
  const n = sizeOf(r), acts = H.merge(D.A.ac && D.A.ac[r], D.B.ac && D.B.ac[r]), ok = [];
  for(let i = 0; i < acts.length; i++){
    const a = acts[i], expect = i % 2 === 0 ? first : H.other(first);
    const prev = ok[ok.length - 1];
    if(prev && prev.t === 'claim'){
      if(a.by === prev.by) break;
      if(a.t === 'concede') return {done:true, winner: prev.by, why:'상대가 증명을 포기했어요', acts:ok, n};
      if(a.t === 'proof'){ const e = proofErr(n, tokensOf(ok), a.paths); return {done:true, winner: e ? prev.by : a.by, why: e ? '증명이 맞지 않았어요' : '연결 가능함을 증명했어요', proof:a.paths, acts:ok, n}; }
      break;
    }
    if(a.by !== expect) break;
    if(a.t === 'claim'){ if(!prev || prev.t !== 'place') break; ok.push(a); continue; }
    if(a.t !== 'place' || !Array.isArray(a.cells)) break;
    const need = ok.length === 0 ? 1 : 2;
    const toks = tokensOf(ok);
    const valid = a.cells.length === need && a.cells.every(q => Array.isArray(q) && q.length === 3 && q.every(H.isInt) && q[0] >= 0 && q[1] >= 0 && q[0] < n && q[1] < n && q[2] >= 0 && q[2] < 14)
      && new Set(a.cells.map(q => q[2])).size === need && new Set(a.cells.map(q => q[0] + ',' + q[1])).size === need
      && a.cells.every(q => !toks.some(t => t.x === q[0] && t.y === q[1]) && toks.filter(t => t.c === q[2]).length < 2);
    if(!valid) break;
    ok.push(a);
  }
  const last = ok[ok.length - 1];
  if(last && last.t === 'claim') return {stage:'prove', prover: H.other(last.by), claimer: last.by, acts:ok, n, i: ok.length};
  return {stage:'place', actor: ok.length % 2 === 0 ? first : H.other(first), need: ok.length === 0 ? 1 : 2, acts:ok, n, i: ok.length};
}
function series(m, D){
  const sc = {A:0, B:0}, hist = [];
  for(let r = 1; r <= 9; r++){
    const first = (r + (m % 2 === 1 ? 1 : 0)) % 2 === 0 ? 'A' : 'B';
    const g = playRound(D, r, first);
    if(!g.done) return {r, g, sc, hist, first};
    sc[g.winner]++; hist.push(g);
    if(sc.A >= 3 || sc.B >= 3) return {over:true, sc, hist, winner: sc.A > sc.B ? 'A' : 'B'};
  }
  return {over:true, sc, hist, winner: sc.A > sc.B ? 'A' : sc.B > sc.A ? 'B' : null};
}
H.clinkTest = {series, proofErr};

function draw(n, toks, staged, paths, onCell){
  const W = n * C + 2 * M;
  const svg = S('svg', {viewBox:`0 0 ${W} ${W}`, class:'boardsvg', role:'img', 'aria-label':'컬러 링크 판'}); H.defs(svg);
  for(let y = 0; y < n; y++) for(let x = 0; x < n; x++) svg.append(H.cell(M + x * C + 1, M + y * C + 1, C - 2, C - 2));
  Object.entries(paths || {}).forEach(([c, p]) => { if(!Array.isArray(p) || p.length < 1) return; const pts = p.map(([x, y]) => `${M + x * C + C / 2},${M + y * C + C / 2}`).join(' ');
    svg.append(S('polyline', {points:pts, fill:'none', stroke:'rgba(0,0,0,.4)', 'stroke-width':11, 'stroke-linecap':'round', 'stroke-linejoin':'round', transform:'translate(1.5,2.5)'}));
    svg.append(S('polyline', {points:pts, fill:'none', stroke:PAL[c], 'stroke-width':10, 'stroke-linecap':'round', 'stroke-linejoin':'round', opacity:.92})); });
  const tok = (t, dashed) => { const cx = M + t.x * C + C / 2, cy = M + t.y * C + C / 2;
    const tg = dashed ? S('g', {}) : H.piece('circle', {cx, cy, r:15, fill:PAL[t.c], stroke:'rgba(0,0,0,.45)', 'stroke-width':1}, 'pop' + H.fresh('t' + t.x + ',' + t.y));
    if(dashed) tg.append(S('circle', {cx, cy, r:15, fill:PAL[t.c], stroke:'#fff', 'stroke-width':2.5, 'stroke-dasharray':'4 3', opacity:.85}));
    tg.append(S('text', {x:cx, y:cy + 5, 'text-anchor':'middle', 'font-size':14, 'font-weight':800, fill: DARKTXT.has(t.c) ? '#111' : '#fff'}, String(t.c + 1)));
    svg.append(tg); };
  toks.forEach(t => tok(t)); (staged || []).forEach(t => tok(t, true));
  if(onCell) svg.addEventListener('click', e => { const [sx, sy] = H.svgXY(svg, e, W, W); const x = Math.floor((sx - M) / C), y = Math.floor((sy - M) / C); if(x >= 0 && y >= 0 && x < n && y < n) onCell(x, y); });
  return svg;
}

H.register({
  id:'clink', sec:'final', cat:'duel', name:'컬러 링크', blurb:'경로 연결 가능성 공방',
  rules:[
    '격자판에 14가지 색 칸(색마다 2개)을 번갈아 놓아요. 첫 선공은 1개, 그다음부터는 서로 다른 색 2개씩.',
    '같은 색 쌍은 상하좌우로 이을 수 있어야 하고, 경로는 양끝 포함 6칸 이상, 서로 교차·겹침 불가예요. 짝이 없는 색도 짝이 올 자리까지 생각해야 해요.',
    '상대 배치 때문에 연결이 불가능해졌다고 생각되면 "불가능 선언"을 해요. 상대는 모든 경로를 그려 증명해야 해요.',
    '증명 성공은 증명한 사람, 실패는 선언한 사람이 1점. 3점 먼저 내면 승리.',
    '집 규칙: 1라운드는 6×6, 그 뒤는 7×7. 짝이 없는 색은 자기 칸에서 시작해 빈칸에서 끝나는 6칸 이상 경로로 증명해요. 시간 제한은 참고용이에요.'
  ],
  render(ctx){
    const sr = series(ctx.m, ctx.docs), L = ctx.L, out = [];
    out.push(H.scoreBar(ctx, sr.sc, sr.over ? '끝' : `${sr.r}라운드`));
    const lastH = sr.hist[sr.hist.length - 1];
    if(lastH) out.push(H.note(`지난 라운드: ${lastH.winner === ctx.my ? '내 점수' : '상대 점수'} · ${lastH.why}`));
    if(sr.over){ out.push(H.result(ctx, sr.winner, `최종 ${sr.sc[ctx.my]} : ${sr.sc[ctx.op]}`)); if(lastH) out.push(draw(lastH.n, tokensOf(lastH.acts), null, lastH.proof)); return out; }
    if(lastH){
      const gate = H.ack(ctx, 'r', sr.hist.length, h('h2', {}, `${sr.hist.length}라운드: ${lastH.winner === ctx.my ? '내 점수!' : '상대 점수'}`), h('p', {}, lastH.why), draw(lastH.n, tokensOf(lastH.acts), null, lastH.proof));
      if(gate){ out.push(gate); return out; }
    }
    const g = sr.g, r = sr.r, toks = tokensOf(g.acts);
    const key = `r${r}-${g.i}`; if(L.key !== key){ L.key = key; L.stage = []; L.paths = {}; L.pc = null; L.t0 = H.now(); }
    const write = a => ctx.write({ac: {[r]: {[g.i]: a}}});
    if(g.stage === 'place'){
      const mine = g.actor === ctx.my;
      if(!mine){ out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '상대가 놓는 중이에요'), H.timer(L.t0 + 180000, 180000)))); out.push(draw(g.n, toks)); return out; }
      const cnt = c => toks.filter(t => t.c === c).length + L.stage.filter(t => t.c === c).length;
      const pal = h('div', {class:'cl-pal'});
      PAL.forEach((col, c) => pal.append(h('button', {type:'button', class:'cl-c' + (L.pc === c ? ' sel' : ''), style:{background:col, color: DARKTXT.has(c) ? '#111' : '#fff'}, disabled: cnt(c) >= 2, onclick: () => { L.pc = c; ctx.render(); }}, String(c + 1))));
      const canConfirm = L.stage.length === g.need && new Set(L.stage.map(t => t.c)).size === g.need;
      out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `내 차례 · 서로 다른 색 ${g.need}개를 놓으세요`), H.timer(L.t0 + 180000, 180000, true)), pal,
        H.note('색을 고르고 빈칸을 누르세요. 놓은 칸을 다시 누르면 취소돼요.'),
        H.row(H.btn('배치 확정', () => write({t:'place', cells: L.stage.map(t => [t.x, t.y, t.c])}), '', !canConfirm),
          g.i > 0 ? H.btn('불가능 선언', () => write({t:'claim'}), 'warn') : null)));
      out.push(draw(g.n, toks, L.stage, null, (x, y) => {
        const si = L.stage.findIndex(t => t.x === x && t.y === y); if(si >= 0){ L.stage.splice(si, 1); ctx.render(); return; }
        if(toks.some(t => t.x === x && t.y === y) || L.pc == null || cnt(L.pc) >= 2 || L.stage.length >= g.need) return;
        L.stage.push({x, y, c:L.pc}); ctx.render(); }));
      return out;
    }
    if(g.prover !== ctx.my){ out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '불가능을 선언했어요. 상대가 증명하는 중'), H.timer(L.t0 + 300000, 300000)))); out.push(draw(g.n, toks)); return out; }
    const colors = [...new Set(toks.map(t => t.c))].sort((a, b) => a - b);
    if(L.pc == null || !colors.includes(L.pc)) L.pc = colors[0];
    const err = proofErr(g.n, toks, L.paths);
    const pal = h('div', {class:'cl-pal'});
    colors.forEach(c => { const p = L.paths[c] || []; pal.append(h('button', {type:'button', class:'cl-c' + (L.pc === c ? ' sel' : ''), style:{background:PAL[c], color: DARKTXT.has(c) ? '#111' : '#fff'}, onclick: () => { L.pc = c; ctx.render(); }}, `${c + 1}${p.length ? '·' + p.length : ''}`)); });
    out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '상대가 불가능을 선언했어요. 경로를 그려 증명하세요'), H.timer(L.t0 + 300000, 300000, true)), pal,
      H.note('색을 고르고 그 색 칸부터 이어지는 칸을 차례로 누르세요. 마지막 칸을 다시 누르면 지워져요.'),
      h('p', {class:'msg ' + (err ? 'err' : 'ok')}, err || '모든 경로가 규칙에 맞아요.'),
      H.row(H.btn('증명 제출', () => write({t:'proof', paths: L.paths}), '', !!err), H.btn('이 색 지우기', () => { delete L.paths[L.pc]; ctx.render(); }, 'ghost sm'), H.btn('포기', () => write({t:'concede'}), 'ghost sm'))));
    out.push(draw(g.n, toks, null, L.paths, (x, y) => {
      const c = L.pc, p = L.paths[c] || (L.paths[c] = []);
      const lastP = p[p.length - 1];
      if(lastP && lastP[0] === x && lastP[1] === y){ p.pop(); ctx.render(); return; }
      if(!p.length){ if(toks.some(t => t.c === c && t.x === x && t.y === y)) p.push([x, y]); ctx.render(); return; }
      if(Math.abs(lastP[0] - x) + Math.abs(lastP[1] - y) === 1 && !p.some(q => q[0] === x && q[1] === y)) p.push([x, y]);
      ctx.render(); }));
    return out;
  }
});
})();
