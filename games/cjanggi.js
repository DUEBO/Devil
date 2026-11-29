(() => {
const H = HUB, h = H.h, S = H.S;
const BW = 5, BH = 6, C = 50, M = 6;
const COL = {A:'#f2b13a', B:'#4a8fe0'};
const CARDS = ['R','H','M','E','G'], CN = {R:'쥐', H:'말', M:'원숭이', E:'코끼리', G:'기린'};
const CD = {R:'직선 1칸', H:'직선 2칸 + 직각 1칸 (뛰어넘기)', M:'8방향 1칸', E:'대각선 1~2칸', G:'직선 2칸 (뛰어넘기)'};
H.css('cj', `
.cj-cards{display:flex;gap:6px;flex-wrap:wrap}
.cj-card{background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:6px 10px;font-weight:600}
.cj-card.sel{border-color:var(--accent);color:var(--accent)}
.cj-card.cur{background:var(--accent);color:#231603}
.cj-card.used{opacity:.35}
`);
const inB = (x, y) => x >= 0 && y >= 0 && x < BW && y < BH;
function initial(){ return [
  {o:'A', big:true, x:2, y:5}, {o:'A', x:1, y:5}, {o:'A', x:3, y:5}, {o:'A', x:2, y:4},
  {o:'B', big:true, x:2, y:0}, {o:'B', x:1, y:0}, {o:'B', x:3, y:0}, {o:'B', x:2, y:1}]; }
const START = {A:[2, 5], B:[2, 0]};
const at = (ps, x, y) => ps.findIndex(p => p.alive !== false && p.x === x && p.y === y);
function targets(ps, i, card){
  const p = ps[i], out = [];
  const add = (x, y) => { if(!inB(x, y)) return; const j = at(ps, x, y); if(j >= 0 && ps[j].o === p.o) return; out.push([x, y]); };
  const O = [[1,0],[-1,0],[0,1],[0,-1]], D = [[1,1],[1,-1],[-1,1],[-1,-1]];
  if(card === 'R') O.forEach(([dx, dy]) => add(p.x + dx, p.y + dy));
  if(card === 'G') O.forEach(([dx, dy]) => add(p.x + 2 * dx, p.y + 2 * dy));
  if(card === 'M') [...O, ...D].forEach(([dx, dy]) => add(p.x + dx, p.y + dy));
  if(card === 'H') [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].forEach(([dx, dy]) => add(p.x + dx, p.y + dy));
  if(card === 'E') D.forEach(([dx, dy]) => { add(p.x + dx, p.y + dy); if(inB(p.x + dx, p.y + dy) && at(ps, p.x + dx, p.y + dy) < 0) add(p.x + 2 * dx, p.y + 2 * dy); });
  return out;
}
const anyMove = (ps, who, card) => ps.some((p, i) => p.alive !== false && p.o === who && targets(ps, i, card).length);
const vOrd = (o, n) => Array.isArray(o) && o.length === n && new Set(o).size === n && o.every(c => CARDS.includes(c));
function playGame(D, k, first){
  const ps = initial(); const acts = H.merge(D.A.mv && D.A.mv[k], D.B.mv && D.B.mv[k]);
  const q = {A:[], B:[]}, usedNow = {A:[], B:[]};
  let i = 0, c = 0;
  for(;;){
    if(!q.A.length && !q.B.length){
      c++;
      const second = H.other(first);
      const need = {[first]: 5, [second]: c === 1 ? 4 : 5};
      const oA = D.A.ord && D.A.ord[k] && D.A.ord[k][c], oB = D.B.ord && D.B.ord[k] && D.B.ord[k][c];
      const okA = vOrd(oA, need.A), okB = vOrd(oB, need.B);
      if(!okA || !okB) return {ps, stage:'order', c, need, okA, okB, usedNow:{A:[], B:[]}};
      q.A = [...oA]; q.B = [...oB]; usedNow.A = []; usedNow.B = [];
    }
    let actor = i % 2 === 0 ? first : H.other(first);
    if(!q[actor].length) actor = H.other(actor);
    const card = q[actor][0], a = acts[i];
    if(!a || a.by !== actor) return {ps, stage:'move', actor, card, i, c, q, usedNow};
    if(a.pass){ if(anyMove(ps, actor, card)) return {ps, stage:'move', actor, card, i, c, q, usedNow}; }
    else {
      const fi = Array.isArray(a.f) ? at(ps, a.f[0], a.f[1]) : -1;
      if(fi < 0 || ps[fi].o !== actor || !Array.isArray(a.t) || !targets(ps, fi, card).some(([x, y]) => x === a.t[0] && y === a.t[1])) return {ps, stage:'move', actor, card, i, c, q, usedNow};
      const ti = at(ps, a.t[0], a.t[1]);
      let win = null;
      if(ti >= 0){ ps[ti].alive = false; if(ps[ti].big) win = actor; }
      ps[fi].x = a.t[0]; ps[fi].y = a.t[1];
      const os = START[H.other(actor)];
      if(ps[fi].big && ps[fi].x === os[0] && ps[fi].y === os[1]) win = actor;
      if(win){ return {ps, stage:'done', winner:win, last:a}; }
    }
    usedNow[actor].push(q[actor].shift()); i++;
  }
}
function series(m, D){
  const wins = {A:0, B:0}, games = [];
  for(let k = 1; k <= 5; k++){
    const first = (k + (m % 2 === 1 ? 1 : 0)) % 2 === 0 ? 'A' : 'B';
    const g = playGame(D, k, first);
    if(g.stage !== 'done') return {k, first, g, wins, games};
    wins[g.winner]++; games.push(g.winner);
    if(wins.A >= 2 || wins.B >= 2) return {over:true, wins, games, winner: wins.A > wins.B ? 'A' : 'B', g, k};
  }
  return {over:true, wins, games, winner:null};
}
H.cjTest = {series, targets, initial, anyMove};

function draw(ps, sel, tg, onCell){
  const W = BW * C + 2 * M, Hh = BH * C + 2 * M;
  const svg = S('svg', {viewBox:`0 0 ${W} ${Hh}`, class:'boardsvg', role:'img', 'aria-label':'카드 장기 판'}); H.defs(svg);
  for(let y = 0; y < BH; y++) for(let x = 0; x < BW; x++){ svg.append(H.cell(M + x * C + 1, M + y * C + 1, C - 2, C - 2)); if(x === 2 && (y === 0 || y === 5)) svg.append(S('rect', {x:M + x * C + 4, y:M + y * C + 4, width:C - 8, height:C - 8, rx:4, fill:'none', stroke: y === 5 ? COL.A : COL.B, 'stroke-width':1.5, 'stroke-dasharray':'3 3', opacity:.7})); }
  (tg || []).forEach(([x, y]) => svg.append(S('circle', {cx:M + x * C + C / 2, cy:M + y * C + C / 2, r:8, fill:'var(--accent)', opacity:.75})));
  ps.forEach((p, i) => { if(p.alive === false) return; const cx = M + p.x * C + C / 2, cy = M + p.y * C + C / 2;
    const pg = H.piece('circle', {cx, cy, r: p.big ? 20 : 14, fill:COL[p.o], stroke: sel === i ? '#fff' : 'rgba(0,0,0,.4)', 'stroke-width': sel === i ? 3 : 1}, 'drop' + H.fresh('c' + i + '@' + p.x + ',' + p.y));
    if(p.big) pg.append(S('text', {x:cx, y:cy + 6, 'text-anchor':'middle', 'font-size':17, 'font-weight':800, fill:'#0f141b'}, '왕'));
    svg.append(pg); });
  if(onCell) svg.addEventListener('click', e => { const [sx, sy] = H.svgXY(svg, e, W, Hh); const x = Math.floor((sx - M) / C), y = Math.floor((sy - M) / C); if(inB(x, y)) onCell(x, y); });
  return svg;
}
const cardChip = (c, cls = '') => h('span', {class:'cj-card ' + cls}, CN[c]);

H.register({
  id:'cjanggi', sec:'final', cat:'duel', name:'카드 장기', blurb:'미리 정한 행마 순서로 대결',
  rules:[
    '6×5 판. 각자 큰 말(왕) 1개, 작은 말 3개, 행마 카드 5장(쥐·말·원숭이·코끼리·기린)을 가져요.',
    '카드 순서를 몰래 정해요. 맨 첫 번째 순환에서 후공은 4장만 써요.',
    '첫 카드를 동시에 공개하고, 번갈아 그 카드대로 말 하나를 움직인 뒤 다음 카드를 공개해요.',
    '쥐: 직선 1칸 · 말: 직선 2칸+직각 1칸 · 원숭이: 8방향 1칸 · 코끼리: 대각선 1~2칸 · 기린: 직선 2칸.',
    '카드를 다 쓰면 순서를 다시 정해요. 상대 왕을 잡거나 내 왕이 상대 왕의 시작 칸에 닿으면 승리. 3전 2선승.',
    '집 규칙: 말과 기린은 뛰어넘을 수 있고 코끼리는 막히면 2칸을 못 가요. 움직일 수 없으면 패스해요. 방장은 아래쪽(주황)이에요. 90초 제한은 참고용이에요.'
  ],
  render(ctx){
    const sr = series(ctx.m, ctx.docs), L = ctx.L, out = [];
    out.push(H.scoreBar(ctx, sr.wins, sr.over ? '끝' : `${sr.k}번째 게임`));
    if(sr.over){ out.push(H.result(ctx, sr.winner, `게임 승수 나 ${sr.wins[ctx.my]} : 상대 ${sr.wins[ctx.op]}`)); if(sr.g) out.push(draw(sr.g.ps)); return out; }
    if(sr.games.length){
      const gw = sr.games[sr.games.length - 1];
      const gate = H.ack(ctx, 'g', sr.games.length, h('h2', {}, `${sr.games.length}번째 게임: ${gw === ctx.my ? '내 승리!' : '상대 승리'}`), H.note(`게임 승수 나 ${sr.wins[ctx.my]} : 상대 ${sr.wins[ctx.op]} · 3전 2선승`));
      if(gate){ out.push(gate); return out; }
    }
    const g = sr.g, k = sr.k;
    out.push(H.note(`이번 게임 선공: ${sr.first === ctx.my ? '나' : '상대'} · 나는 ${ctx.my === 'A' ? '아래쪽 주황' : '위쪽 파랑'}`));
    if(g.stage === 'order'){
      const n = g.need[ctx.my], mine = ctx.my === 'A' ? g.okA : g.okB, theirs = ctx.my === 'A' ? g.okB : g.okA;
      const lk = `o${k}-${g.c}`; L[lk] = L[lk] || [];
      const sel = L[lk];
      if(!mine){
        L[lk + 't'] = L[lk + 't'] || H.now();
        out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `카드 순서 정하기 (${n}장)`), H.timer(L[lk + 't'] + 180000, 180000, true)),
          h('div', {class:'cj-cards'}, ...CARDS.map(c => h('button', {type:'button', class:'cj-card' + (sel.includes(c) ? ' sel' : ''), onclick: () => { const j = sel.indexOf(c); if(j >= 0) sel.splice(j, 1); else if(sel.length < n) sel.push(c); ctx.render(); }}, CN[c]))),
          h('p', {}, '순서: ', sel.length ? sel.map((c, i) => `${i + 1}.${CN[c]}`).join('  ') : '카드를 쓸 순서대로 누르세요'),
          n === 4 ? H.note('첫 순환의 후공이라 4장만 골라요.') : null,
          h('div', {class:'log'}, ...CARDS.map(c => h('div', {}, `${CN[c]}: ${CD[c]}`))),
          H.btn('이 순서로 확정', () => ctx.write({ord: {[k]: {[g.c]: [...sel]}}}), '', sel.length !== n)));
      } else out.push(H.panel(h('h2', {}, theirs ? '곧 시작해요' : '상대가 카드 순서를 정하는 중이에요')));
      out.push(draw(g.ps));
      return out;
    }
    const myTurn = g.actor === ctx.my;
    const tk = `t${k}-${g.i}`; if(!L[tk]) L[tk] = H.now();
    if(L.ti !== tk){ L.ti = tk; L.sel = null; }
    const nextOf = who => g.q[who][0];
    const cardsRow = who => h('div', {class:'cj-cards'}, ...g.usedNow[who].map(c => cardChip(c, 'used')), nextOf(who) ? cardChip(nextOf(who), who === g.actor ? 'cur' : 'sel') : null, ...Array(Math.max(0, g.q[who].length - 1)).fill(0).map(() => h('span', {class:'cj-card used'}, '?')));
    out.push(H.panel(h('div', {class:'split'}, h('h2', {}, myTurn ? `내 차례 · ${CN[g.card]} (${CD[g.card]})` : `상대 차례 · ${CN[g.card]}`), H.timer(L[tk] + 90000, 90000, myTurn)),
      h('p', {class:'muted small'}, '내 카드'), cardsRow(ctx.my), h('p', {class:'muted small'}, '상대 카드'), cardsRow(ctx.op),
      myTurn && !anyMove(g.ps, ctx.my, g.card) ? H.btn('움직일 수 없어요 · 패스', () => ctx.write({mv: {[k]: {[g.i]: {pass:true}}}})) : null));
    const tg = myTurn && L.sel != null ? targets(g.ps, L.sel, g.card) : null;
    out.push(draw(g.ps, L.sel, tg, myTurn ? (x, y) => {
      if(L.sel != null && tg.some(([a, b]) => a === x && b === y)){ const p = g.ps[L.sel]; ctx.write({mv: {[k]: {[g.i]: {f:[p.x, p.y], t:[x, y]}}}}); L.sel = null; return; }
      const j = at(g.ps, x, y); if(j >= 0 && g.ps[j].o === ctx.my){ L.sel = j; ctx.render(); }
    } : null));
    return out;
  }
});
})();
