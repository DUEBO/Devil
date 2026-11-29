(() => {
const H = HUB, h = H.h;
const COLS = ['R','G','B'], CN = {R:'빨강', G:'초록', B:'파랑', W:'레인보우'}, CC = {R:'#ec6b5e', G:'#4cc38a', B:'#4a8fe0', W:'#d6a5ff'};
const CHIPS = {R:2, G:2, B:2, W:1};
H.css('heavy13', `
.h13-peds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.h13-ped{border-radius:10px;padding:8px;display:flex;flex-direction:column;align-items:center;gap:4px;background:var(--panel2);border:2px solid}
.h13-rock{font-family:var(--f-num);font-weight:700;background:#59606b;color:#fff;border-radius:999px;padding:1px 10px}
.h13-sum{font-family:var(--f-num);font-size:20px;font-weight:700}
.h13-btns{display:flex;flex-wrap:wrap;gap:6px}
.h13-btns button{min-width:44px;padding:8px 10px;border-radius:8px;background:var(--panel2);border:2px solid var(--line);font-weight:700}
.h13-btns button.sel{border-color:var(--accent)}
`);
function replay(m, D){
  const ped = {R:[], G:[], B:[]}, pen = {A:0, B:0}, passUsed = {A:false, B:false}, log = [];
  let leader = m % 2 === 1 ? 'A' : 'B';
  const usedC = {A:new Set(), B:new Set()}, usedK = {A:{R:0, G:0, B:0, W:0}, B:{R:0, G:0, B:0, W:0}};
  for(let r = 1; r <= 14; r++){
    if(r === 8){ usedC.A.clear(); usedC.B.clear(); usedK.A = {R:0, G:0, B:0, W:0}; usedK.B = {R:0, G:0, B:0, W:0}; }
    const ok = x => { const p = D[x].pk && D[x].pk[r]; if(!p || !H.isInt(p.c) || p.c < 0 || p.c > 6 || usedC[x].has(p.c) || !(p.k in CHIPS) || usedK[x][p.k] >= CHIPS[p.k]) return null; if(p.k === 'W' && !COLS.includes(p.col)) return null; return p; };
    const pA = ok('A'), pB = ok('B');
    const base = {r, ped, pen, passUsed, leader, usedC, usedK, log};
    if(!pA || !pB) return {...base, stage:'pick', okA:!!pA, okB:!!pB};
    const pk = {A:pA, B:pB};
    const order = pA.c !== pB.c ? (pA.c > pB.c ? ['A', 'B'] : ['B', 'A']) : [leader, H.other(leader)];
    let lastPen = null; const evs = [];
    for(const x of order){
      const col = pk[x].k === 'W' ? pk[x].col : pk[x].k;
      let dec = 'place';
      if(!passUsed[x]){
        const d = D[x].dec && D[x].dec[r];
        if(d !== 'place' && d !== 'pass') return {...base, stage:'decide', actor:x, pk, order, col, evs};
        dec = d;
      }
      if(dec === 'pass'){ passUsed[x] = true; evs.push({x, pass:true}); continue; }
      const s = H.sum(ped[col]) + pk[x].c;
      if(s >= 13){ pen[x] += ped[col].length; evs.push({x, col, c:pk[x].c, took:ped[col].length}); ped[col] = [pk[x].c]; if(evs[evs.length - 1].took > 0) lastPen = x; }
      else { ped[col].push(pk[x].c); evs.push({x, col, c:pk[x].c, took:0}); }
    }
    ['A','B'].forEach(x => { usedC[x].add(pk[x].c); usedK[x][pk[x].k]++; });
    log.push({r, pk, evs});
    if(lastPen) leader = lastPen;
  }
  return {over:true, ped, pen, log, winner: pen.A < pen.B ? 'A' : pen.B < pen.A ? 'B' : null};
}
H.h13Test = {replay};

H.register({
  id:'heavy13', sec:'prison', cat:'variant', name:'무거운 13', blurb:'받침대 합 13 이상 회피',
  rules:[
    '각자 0~6 숫자 카드와 빨강·초록·파랑 칩 2개씩, 레인보우 칩 1개를 가져요.',
    '매 라운드 숫자 카드와 색 칩을 몰래 고른 뒤 동시에 공개해요. 레인보우를 낸 사람은 색을 정해요.',
    '높은 숫자부터 그 색 받침대에 바위(숫자)를 올려요. 받침대 합이 13 이상이 되면 기존 바위를 모두 가져가고(벌점) 새 바위만 남겨요.',
    '가져간 바위 1개당 벌점 1. 7라운드마다 카드와 칩을 다시 채우고, 14라운드 뒤 벌점이 적은 쪽이 승리.',
    '게임 중 한 번은 놓지 않고 패스할 수 있어요. 받침대는 계속 유지되고, 마지막으로 벌점을 받은 사람이 다음 선공이에요.',
    '집 규칙: 숫자가 같으면 선공이 먼저 놓아요. 패스를 아직 안 쓴 사람은 놓을 차례마다 놓기/패스를 골라요.'
  ],
  render(ctx){
    const g = replay(ctx.m, ctx.docs), L = ctx.L, my = ctx.my, op = ctx.op, out = [];
    out.push(H.scoreBar(ctx, g.pen, g.over ? '끝 · 벌점' : `${g.r} / 14 라운드 · 벌점`));
    const peds = h('div', {class:'h13-peds'}, ...COLS.map(c => h('div', {class:'h13-ped', style:{borderColor:CC[c]}}, h('span', {style:{color:CC[c], fontWeight:700}}, CN[c]), h('span', {class:'h13-sum'}, String(H.sum(g.ped[c]))), h('div', {class:'row', style:{justifyContent:'center'}}, ...g.ped[c].map((v, i) => h('span', {class:'h13-rock' + (i === g.ped[c].length - 1 && g.log.length && g.log[g.log.length - 1].evs.some(e => e.col === c && !e.pass) ? ' drop' + H.fresh('rk' + g.log.length + c) : '')}, String(v)))))));
    const lastLog = g.log[g.log.length - 1];
    const evText = ev => ev.map(e => `${e.x === my ? '나' : '상대'}: ` + (e.pass ? '패스' : `${CN[e.col]}에 ${e.c}` + (e.took ? ` → 바위 ${e.took}개 가져감` : ''))).join(' · ');
    if(g.over){ out.push(H.result(ctx, g.winner, `벌점 나 ${g.pen[my]} : 상대 ${g.pen[op]} (적을수록 좋아요)`), peds); return out; }
    if(lastLog){
      const pvl = x => `${lastLog.pk[x].c} (${lastLog.pk[x].k === 'W' ? '레인보우→' + CN[lastLog.pk[x].col] : CN[lastLog.pk[x].k]})`;
      const gate = H.ack(ctx, 'r', g.log.length, h('h2', {}, `${lastLog.r}라운드 결과`), h('p', {}, `공개: 나 ${pvl(my)} · 상대 ${pvl(op)}`), h('p', {}, evText(lastLog.evs)));
      if(gate){ out.push(gate, peds); return out; }
      out.push(H.note(`지난 라운드: ${evText(lastLog.evs)}`));
    }
    out.push(peds);
    out.push(H.note(`선공: ${g.leader === my ? '나' : '상대'} · 패스 ${g.passUsed[my] ? '사용함' : '남음'} (상대 ${g.passUsed[op] ? '사용함' : '남음'})`));
    if(g.stage === 'pick'){
      const mine = my === 'A' ? g.okA : g.okB;
      if(mine){ out.push(H.panel(h('h2', {}, '상대가 고르는 중이에요'))); return out; }
      const rk = 'p' + g.r; L[rk] = L[rk] || {};
      const p = L[rk];
      const cards = h('div', {class:'h13-btns'}, ...[0,1,2,3,4,5,6].map(c => h('button', {type:'button', class: p.c === c ? 'sel' : '', disabled: g.usedC[my].has(c), onclick: () => { p.c = c; ctx.render(); }}, String(c))));
      const chips = h('div', {class:'h13-btns'}, ...Object.keys(CHIPS).map(k => h('button', {type:'button', class: p.k === k ? 'sel' : '', style:{color:CC[k]}, disabled: g.usedK[my][k] >= CHIPS[k], onclick: () => { p.k = k; ctx.render(); }}, `${CN[k]} ${CHIPS[k] - g.usedK[my][k]}`)));
      const wcol = p.k === 'W' ? h('div', {class:'h13-btns'}, ...COLS.map(c => h('button', {type:'button', class: p.col === c ? 'sel' : '', style:{color:CC[c]}, onclick: () => { p.col = c; ctx.render(); }}, CN[c]))) : null;
      const ready = H.isInt(p.c) && p.k && (p.k !== 'W' || p.col);
      out.push(H.panel(h('h2', {}, '숫자 카드와 색 칩을 몰래 고르세요'), h('p', {class:'muted small'}, '숫자 카드'), cards, h('p', {class:'muted small'}, '색 칩'), chips, wcol ? h('p', {class:'muted small'}, '레인보우로 쓸 색') : null, wcol,
        H.btn('공개 준비 완료', () => ctx.write({pk: {[g.r]: {c:p.c, k:p.k, col: p.k === 'W' ? p.col : null}}}), '', !ready)));
      return out;
    }
    const pv = x => `${g.pk[x].c} (${g.pk[x].k === 'W' ? '레인보우→' + CN[g.pk[x].col] : CN[g.pk[x].k]})`;
    out.push(H.panel(h('h2', {}, `공개: 나 ${pv(my)} · 상대 ${pv(op)}`), g.evs.length ? H.note(evText(g.evs)) : null));
    if(g.actor === my){
      const s = H.sum(g.ped[g.col]) + g.pk[my].c;
      out.push(H.panel(h('h2', {}, `${CN[g.col]} 받침대에 ${g.pk[my].c}을(를) 놓을까요?`), H.note(s >= 13 ? `놓으면 합 ${s}가 되어 바위 ${g.ped[g.col].length}개를 가져가요.` : `놓으면 합 ${s}가 돼요.`),
        H.row(H.btn('놓기', () => ctx.write({dec: {[g.r]: 'place'}})), H.btn('패스 (한 번만)', () => ctx.write({dec: {[g.r]: 'pass'}}), 'ghost'))));
    } else out.push(H.note('상대가 놓을지 패스할지 고르는 중이에요.'));
    return out;
  }
});
})();
