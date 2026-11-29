(() => {
const H = HUB, h = H.h;
const SH = ['●','▲','■','★','◆'], SC = ['#ef6f6c','#f2b13a','#4a8fe0','#b388eb','#4cc38a'];
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
H.css('abingo', `
.ab-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;max-width:260px}
.ab-cell{aspect-ratio:1;border-radius:10px;background:var(--cell);display:grid;place-items:center;font-size:34px;border:2px solid transparent;opacity:.45}
.ab-cell.on{opacity:1;border-color:currentColor}
.ab-sh{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.ab-sh button{font-size:26px;background:var(--panel2);border:2px solid var(--line);border-radius:10px;padding:6px 0}
.ab-sh button.sel{border-color:var(--accent)}
`);
const board = ctx => ctx.L.board || (ctx.L.board = (() => { const r = ctx.rand('board'); const b = r.shuffle([0,1,2,3,4]); while(b.length < 9) b.push(r.int(5)); return r.shuffle(b); })());
function replay(D){
  const coins = {A:30, B:30}, inv = {A:[0,0,0,0,0], B:[0,0,0,0,0]}, log = [];
  for(let r = 1; r <= 7; r++){
    const ok = who => { const c = D[who].bid && D[who].bid[r]; return c && H.isInt(c.s) && c.s >= 0 && c.s < 5 && H.isInt(c.b) && (coins[who] === 0 ? c.b === 0 : c.b >= 1 && c.b <= coins[who]) ? c : null; };
    const a = ok('A'), b = ok('B');
    if(!a || !b) return {r, coins, inv, log, okA:!!a, okB:!!b};
    coins.A -= a.b; coins.B -= b.b;
    let gA = 0, gB = 0;
    if(a.s === b.s){ if(a.b > b.b) gA = 2; else if(b.b > a.b) gB = 2; else { gA = 1; gB = 1; } }
    else { gA = a.b > 0 ? 1 : 0; gB = b.b > 0 ? 1 : 0; }
    inv.A[a.s] += gA; inv.B[b.s] += gB;
    log.push({r, a, b, gA, gB});
  }
  return {r:8, coins, inv, log};
}
function vPlace(p, bd, inv){ if(!Array.isArray(p) || p.length !== 9 || !p.every(v => v === 0 || v === 1)) return false; for(let s = 0; s < 5; s++){ if(p.filter((v, i) => v && bd[i] === s).length > inv[s]) return false; } return true; }
const tally = (p, coins) => [LINES.filter(l => l.every(i => p[i])).length, H.sum(p), coins];
H.abTest = {replay, vPlace, tally};

H.register({
  id:'abingo', sec:'main', cat:'variant', name:'경매 빙고', blurb:'비공개 입찰로 빙고',
  rules:[
    '3×3 도형 빙고판과 30코인으로 시작해요.',
    '7라운드 동안 도형 하나를 고르고 1코인 이상 몰래 입찰해요. 도형별 최고 입찰자가 그 도형을 고른 인원 수만큼 가져가요.',
    '낙찰에 실패해도 코인은 사라져요. 마지막에 가진 도형을 판에 배치해요.',
    '승리 기준: 빙고 줄 수 → 채운 칸 수 → 남은 코인 순.',
    '집 규칙: 두 사람이 같은 도형을 고르면 높은 쪽이 2개, 동점이면 1개씩 나눠요. 다른 도형이면 각자 1개씩. 판의 칸마다 정해진 도형만 놓을 수 있어요.'
  ],
  render(ctx){
    const bd = board(ctx), D = ctx.docs, st = replay(D), L = ctx.L, out = [], my = ctx.my, op = ctx.op;
    const grid = (fill) => { const g = h('div', {class:'ab-grid'}); bd.forEach((s, i) => g.append(h('div', {class:'ab-cell' + (fill && fill[i] ? ' on' : ''), style:{color:SC[s]}}, SH[s]))); return g; };
    const invRow = inv => h('div', {class:'row'}, ...SH.map((s, i) => h('span', {class:'pill', style:{color:SC[i]}}, `${s} ${inv[i]}`)));
    out.push(H.row(H.pill(`내 코인 ${st.coins[my]}`, true), H.pill(`상대 코인 ${st.coins[op]}`)));
    const bothPlaced = st.r > 7 && vPlace(ctx.me.place, bd, st.inv[my]) && vPlace(ctx.opp.place, bd, st.inv[op]);
    if(st.log.length && !bothPlaced){
      const e = st.log[st.log.length - 1], m = my === 'A' ? e.a : e.b, o = my === 'A' ? e.b : e.a, gm = my === 'A' ? e.gA : e.gB, go = my === 'A' ? e.gB : e.gA;
      const gate = H.ack(ctx, 'r', st.log.length, h('h2', {}, `${e.r}라운드 결과`), h('p', {}, `나: ${SH[m.s]}에 ${m.b}코인 → ${gm}개 획득`), h('p', {}, `상대: ${SH[o.s]}에 ${o.b}코인 → ${go}개 획득`));
      if(gate){ out.push(gate); return out; }
    }
    if(st.r <= 7){
      const mine = my === 'A' ? st.okA : st.okB, theirs = my === 'A' ? st.okB : st.okA;
      L.s = L.s ?? null; L.b = L.b ?? 1;
      const p = H.panel(h('div', {class:'split'}, h('h2', {}, `${st.r} / 7 라운드`), H.row(H.pill(mine ? '나: 완료' : '나: 고르는 중', mine), H.pill(theirs ? '상대: 완료' : '상대: 고르는 중', theirs))));
      if(!mine){
        const zero = st.coins[my] === 0;
        p.append(h('div', {class:'ab-sh'}, ...SH.map((s, i) => h('button', {type:'button', class: L.s === i ? 'sel' : '', style:{color:SC[i]}, onclick: () => { L.s = i; ctx.render(); }}, s))));
        const inp = h('input', {type:'number', class:'num', id:'ab-bid', min: zero ? '0' : '1', max:String(st.coins[my]), inputmode:'numeric', 'aria-label':'입찰 코인'}); inp.value = zero ? 0 : L.b;
        inp.addEventListener('input', () => { L.b = parseInt(inp.value || '0', 10) || 0; });
        p.append(H.row(h('span', {}, '입찰 코인'), inp, H.btn('몰래 입찰', () => {
          const b = zero ? 0 : L.b; if(L.s == null){ ctx.msg('도형을 골라 주세요.', 'err'); return; }
          if(!zero && (b < 1 || b > st.coins[my])){ ctx.msg(`1부터 ${st.coins[my]} 사이로 입찰해 주세요.`, 'err'); return; }
          ctx.write({bid: {[st.r]: {s: L.s, b}}}); L.s = null; L.b = 1; })));
        if(zero) p.append(H.note('코인이 없어서 이번 라운드는 도형을 받을 수 없어요. 도형만 고르고 제출하세요.'));
      } else p.append(h('p', {class:'muted'}, '상대 입찰을 기다리는 중이에요.'));
      out.push(p);
    } else {
      const placed = vPlace(ctx.me.place, bd, st.inv[my]), oPlaced = vPlace(ctx.opp.place, bd, st.inv[op]);
      if(placed && oPlaced){
        const tA = tally(D.A.place, st.coins.A), tB = tally(D.B.place, st.coins.B);
        let w = null; for(let i = 0; i < 3; i++){ if(tA[i] !== tB[i]){ w = tA[i] > tB[i] ? 'A' : 'B'; break; } }
        const tm = my === 'A' ? tA : tB, to = my === 'A' ? tB : tA;
        out.push(H.result(ctx, w, `빙고 ${tm[0]}:${to[0]} · 칸 ${tm[1]}:${to[1]} · 코인 ${tm[2]}:${to[2]}`));
        out.push(H.panel(h('p', {class:'muted small'}, '내 판'), grid(ctx.me.place), h('p', {class:'muted small'}, '상대 판'), grid(ctx.opp.place)));
      } else if(placed){ out.push(H.panel(h('h2', {}, '배치 완료'), h('p', {class:'muted'}, '상대 배치를 기다리는 중이에요.'), grid(ctx.me.place))); }
      else {
        L.p = L.p || Array(9).fill(0);
        const used = s => L.p.filter((v, i) => v && bd[i] === s).length;
        const g = h('div', {class:'ab-grid'});
        bd.forEach((s, i) => g.append(h('button', {type:'button', class:'ab-cell' + (L.p[i] ? ' on' : ''), style:{color:SC[s]}, onclick: () => { if(L.p[i]) L.p[i] = 0; else if(used(s) < st.inv[my][s]) L.p[i] = 1; ctx.render(); }}, SH[s])));
        out.push(H.panel(h('h2', {}, '가진 도형을 판에 배치하세요'), H.note('칸을 누르면 같은 도형이 남아 있을 때 채워져요.'), invRow(st.inv[my]), g, H.btn('배치 확정', () => ctx.write({place: [...L.p]}))));
      }
    }
    if(st.r <= 7){ out.push(H.panel(h('p', {class:'muted small'}, '빙고판 (두 사람 같음)'), grid(null), h('p', {class:'muted small'}, '내 도형'), invRow(st.inv[my]), h('p', {class:'muted small'}, '상대 도형'), invRow(st.inv[op]))); }
    if(st.log.length){ const lg = h('div', {class:'log'}); [...st.log].reverse().forEach(e => { const m = my === 'A' ? e.a : e.b, o = my === 'A' ? e.b : e.a, gm = my === 'A' ? e.gA : e.gB, go = my === 'A' ? e.gB : e.gA; lg.append(h('div', {}, `R${e.r} 나 ${SH[m.s]}${m.b}코인 → ${gm}개 · 상대 ${SH[o.s]}${o.b}코인 → ${go}개`)); }); out.push(H.panel(h('h2', {}, '기록'), lg)); }
    return out;
  }
});
})();
