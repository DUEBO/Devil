(() => {
const H = HUB, h = H.h;
const BASE = [7, 6,6, 5,5,5, 4,4,4,4, 3,3,3,3,3, 2,2,2,2,2,2, 1,1,1,1,1,1,1, -1,-1,-1,-1,-1,-1,-1];
H.css('hitstay', `
.hs-cards{display:flex;gap:6px;flex-wrap:wrap}
.hs-c{width:46px;height:62px;border-radius:8px;background:#f5f1e8;color:#1a1a1a;display:grid;place-items:center;font-family:var(--f-num);font-weight:700;font-size:22px;border:2px solid transparent}
.hs-c.neg{color:#c2352b}
.hs-c.back{background:repeating-linear-gradient(45deg,#3b2a5e 0 6px,#33244f 6px 12px);color:#d7c9f2;font-size:14px}
.hs-c.pub{border-color:var(--accent)}
button.hs-c{cursor:pointer}
`);
function betRound(acts, first, st){
  const c = {A:0, B:0}; let turn = first, checks = 0;
  const rem = x => st[x] - c[x];
  if(rem('A') === 0 || rem('B') === 0) return {done:true, c, folded:null};
  for(let i = 0; ; i++){
    const a = acts[i], other = H.other(turn), toCall = c[other] - c[turn], maxRaise = Math.max(0, Math.min(rem(turn) - toCall, rem(other) - 0));
    const wait = {done:false, turn, toCall, maxRaise, c, i};
    if(!a || a.by !== turn) return wait;
    if(a.t === 'fold') return {done:true, c, folded:turn};
    if(a.t === 'check'){ if(toCall !== 0) return wait; if(++checks === 2) return {done:true, c, folded:null}; }
    else if(a.t === 'call'){ if(toCall <= 0) return wait; c[turn] += Math.min(toCall, rem(turn)); return {done:true, c, folded:null}; }
    else if(a.t === 'raise'){ if(!H.isInt(a.r) || a.r < 1 || a.r > maxRaise) return wait; c[turn] += toCall + a.r; checks = 0; }
    else return wait;
    turn = other;
  }
}
const drawSeq = d => { const out = []; if(!d) return {hits:0, ended:false}; for(let k = 0; k < 9; k++){ const v = d[k]; if(v === 'H') out.push('H'); else if(v === 'S') return {hits: out.length, ended:true}; else break; } return {hits: out.length, ended: out.length >= 8}; };
function replay(m, D){
  const chips = {A:30, B:30}, log = [];
  for(let hn = 1; hn <= 200; hn++){
    if(chips.A <= 0 || chips.B <= 0) return {over:true, chips, log, winner: chips.A > 0 ? 'A' : 'B'};
    const ante = 1 + Math.floor((hn - 1) / 10);
    const st = {...chips}; const a0 = {A: Math.min(ante, st.A), B: Math.min(ante, st.B)};
    st.A -= a0.A; st.B -= a0.B; let pot = a0.A + a0.B;
    const deck = H.makeRng(`${D.seed}|deck${hn}`).shuffle(BASE), limit = H.makeRng(`${D.seed}|lim${hn}`).range(5, 12);
    const hand = {A: deck.slice(0, 3), B: deck.slice(3, 6)};
    const first = (hn + (m % 2 === 1 ? 1 : 0)) % 2 === 0 ? 'A' : 'B';
    const hs = x => (D[x].hs && D[x].hs[hn]) || {};
    const base = {hn, ante, limit, hand, first, pot, st, deck};
    const rv = {A: hs('A').rv, B: hs('B').rv}, vr = v => H.isInt(v) && v >= 0 && v < 3;
    if(!vr(rv.A) || !vr(rv.B)) return {...base, chips, log, stage:'reveal', rv, okA: vr(rv.A), okB: vr(rv.B)};
    const finish = (w, why, extra = {}) => {
      if(w){ st[w] += pot; } else { const half = Math.floor(pot / 2); st.A += half; st.B += half; st[H.other(first)] += pot - 2 * half; }
      log.push({hn, w, why, pot, limit, ...extra}); chips.A = st.A; chips.B = st.B;
    };
    const b1 = betRound(H.merge(hs('A').b1, hs('B').b1), first, st);
    if(!b1.done) return {...base, chips, log, stage:'bet1', rv, bet:b1};
    st.A -= b1.c.A; st.B -= b1.c.B; pot += b1.c.A + b1.c.B; base.pot = pot;
    if(b1.folded){ finish(H.other(b1.folded), '상대가 포기'); continue; }
    const dA = drawSeq(hs('A').dr), dB = drawSeq(hs('B').dr);
    const hits = {A: deck.slice(6, 6 + dA.hits), B: [...Array(dB.hits).keys()].map(k => deck[34 - k])};
    if(!dA.ended || !dB.ended) return {...base, chips, log, stage:'draw', rv, hits, dA, dB};
    const b2 = betRound(H.merge(hs('A').b2, hs('B').b2), first, st);
    if(!b2.done) return {...base, chips, log, stage:'bet2', rv, hits, bet:b2};
    st.A -= b2.c.A; st.B -= b2.c.B; pot += b2.c.A + b2.c.B;
    if(b2.folded){ finish(H.other(b2.folded), '상대가 포기', {hits}); continue; }
    const all = {A:[...hand.A, ...hits.A], B:[...hand.B, ...hits.B]}, sum = {A:H.sum(all.A), B:H.sum(all.B)};
    const ok = {A: sum.A <= limit, B: sum.B <= limit};
    let w = null;
    if(ok.A && ok.B){ w = sum.A !== sum.B ? (sum.A > sum.B ? 'A' : 'B') : all.A.length !== all.B.length ? (all.A.length < all.B.length ? 'A' : 'B') : null; }
    else if(ok.A) w = 'A'; else if(ok.B) w = 'B';
    finish(w, w ? '카드 합 승부' : '무승부로 나눔', {sum, all, show:true});
  }
  return {over:true, chips, log, winner: chips.A > chips.B ? 'A' : chips.B > chips.A ? 'B' : null};
}
H.hsTest = {replay, betRound};

const cardEl = (v, cls = '') => h('div', {class:'hs-c ' + (v < 0 ? 'neg ' : '') + cls}, v > 0 ? String(v) : String(v));

H.register({
  id:'hitstay', sec:'main', cat:'variant', name:'HIT, STAY', blurb:'한계 이하 최대 카드 합',
  rules:[
    '카드 35장: 7×1장, 6×2장, 5×3장, 4×4장, 3×5장, 2×6장, 1×7장, −1×7장. 각자 칩 30개.',
    '기본 칩을 내면 한계(5~12)가 무작위로 정해지고, 카드 3장 중 1장을 공개해요.',
    '콜·레이즈·포기로 1차 베팅 → HIT(카드 1장 추가 공개) 또는 STAY → 2차 베팅 → 공개.',
    '한계 이하에서 합이 가장 큰 쪽이 판돈을 가져가요. 같으면 카드 수가 적은 쪽, 그래도 같거나 둘 다 넘으면 나눠요. 칩이 0개면 패배.',
    '10판마다 기본 칩이 1씩 올라요. 베팅은 상대가 가진 칩 이내로만 할 수 있어요.',
    '집 규칙: 받은 3장 중 어느 것을 공개할지는 각자 골라요. 판마다 먼저 베팅하는 사람이 바뀌어요.'
  ],
  render(ctx){
    const D = {A:ctx.docs.A, B:ctx.docs.B, seed:`${ctx.code}|hitstay|${ctx.m}`};
    const g = replay(ctx.m, D), L = ctx.L, my = ctx.my, op = ctx.op, out = [];
    out.push(H.scoreBar(ctx, g.chips, g.over ? '끝' : `${g.hn}판 · 칩`));
    const last = g.log[g.log.length - 1];
    if(last) out.push(H.note(`지난 판(${last.hn}): ${last.w ? (last.w === my ? '내가' : '상대가') + ` ${last.pot}칩 획득` : '판돈을 나눴어요'} · ${last.why}` + (last.show ? ` · 합 나 ${last.sum[my]} / 상대 ${last.sum[op]} (한계 ${last.limit})` : '')));
    if(g.over){ out.push(H.result(ctx, g.winner, `칩 나 ${g.chips[my]} : 상대 ${g.chips[op]}`)); return out; }
    if(last){
      const gate = H.ack(ctx, 'h', g.log.length, h('h2', {}, `${last.hn}판 결과`), h('p', {}, last.w ? (last.w === my ? `내가 판돈 ${last.pot}칩을 가져왔어요` : `상대가 판돈 ${last.pot}칩을 가져갔어요`) : '판돈을 나눴어요'), H.note(last.why + ` · 한계 ${last.limit}`),
        last.show ? h('p', {}, `내 카드 ${last.all[my].join(', ')} = ${last.sum[my]}`) : null, last.show ? h('p', {}, `상대 카드 ${last.all[op].join(', ')} = ${last.sum[op]}`) : null);
      if(gate){ out.push(gate); return out; }
    }
    const hp = x => (ctx.docs[x].hs && ctx.docs[x].hs[g.hn]) || {};
    const wr = patch => ctx.write({hs: {[g.hn]: patch}});
    const myHits = g.hits ? g.hits[my] : [], opHits = g.hits ? g.hits[op] : [];
    const mySum = H.sum(g.hand[my]) + H.sum(myHits);
    out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `한계 ${g.limit}`), h('span', {class:'muted'}, `판돈 ${g.pot + (g.bet ? g.bet.c.A + g.bet.c.B : 0)} · 기본 ${g.ante}`)),
      h('p', {class:'muted small'}, `내 카드 (합 ${mySum})`),
      h('div', {class:'hs-cards'}, ...g.hand[my].map((v, i) => g.stage === 'reveal' && !H.isInt(hp(my).rv) ? h('button', {type:'button', class:'hs-c' + (v < 0 ? ' neg' : '') + (L.rv === i ? ' pub' : ''), onclick: () => { L.rv = i; ctx.render(); }}, String(v)) : cardEl(v, g.rv && g.rv[my] === i ? 'pub' : '')), ...myHits.map((v, i) => { const fr = H.fresh('mh' + g.hn + '-' + i); if(fr) H.sfx('flip'); return cardEl(v, 'pub flip' + fr); })),
      h('p', {class:'muted small'}, '상대 카드'),
      h('div', {class:'hs-cards'}, ...g.hand[op].map((v, i) => g.rv && H.isInt(g.rv[op]) && g.rv[op] === i && g.stage !== 'reveal' ? cardEl(v, 'pub flip' + H.fresh('orv' + g.hn)) : h('div', {class:'hs-c back'}, '?')), ...opHits.map((v, i) => { const fr = H.fresh('oh' + g.hn + '-' + i); if(fr) H.sfx('flip'); return cardEl(v, 'pub flip' + fr); }))));
    if(g.stage === 'reveal'){
      const mine = my === 'A' ? g.okA : g.okB;
      if(!mine) out.push(H.panel(h('h2', {}, '공개할 카드 1장을 고르세요'), H.btn('이 카드 공개', () => { if(L.rv == null) return; wr({rv: L.rv}); L.rv = null; }, '', L.rv == null)));
      else out.push(H.note('상대가 공개할 카드를 고르는 중이에요.'));
    } else if(g.stage === 'bet1' || g.stage === 'bet2'){
      const b = g.bet, key = g.stage === 'bet1' ? 'b1' : 'b2', act = a => wr({[key]: {[b.i]: a}});
      const title = g.stage === 'bet1' ? '1차 베팅' : '2차 베팅';
      if(b.turn === my){
        L.r = L.r || 1;
        const inp = h('input', {type:'number', class:'num', id:'hs-raise', min:'1', max:String(b.maxRaise), inputmode:'numeric', 'aria-label':'레이즈 칩'}); inp.value = Math.min(L.r, Math.max(1, b.maxRaise)); inp.addEventListener('input', () => L.r = parseInt(inp.value || '1', 10) || 1);
        out.push(H.panel(h('h2', {}, `${title} · 내 차례`), h('p', {class:'muted small'}, b.toCall > 0 ? `${b.toCall}칩을 더 내야 콜이에요.` : '아무도 안 걸었어요.'),
          H.row(b.toCall > 0 ? H.btn(`콜 (${b.toCall})`, () => act({t:'call'})) : H.btn('체크', () => act({t:'check'})), H.btn('포기', () => act({t:'fold'}), 'ghost')),
          b.maxRaise >= 1 ? H.row(h('span', {}, '레이즈'), inp, H.btn('올리기', () => { const r = Math.max(1, Math.min(b.maxRaise, L.r)); act({t:'raise', r}); })) : H.note('더 올릴 수 있는 칩이 없어요.')));
      } else out.push(H.panel(h('h2', {}, `${title} · 상대 차례`), b.toCall > 0 ? H.note(`내가 ${b.toCall}칩 더 걸었어요. 상대가 콜·레이즈·포기 중에 골라요.`) : null));
    } else if(g.stage === 'draw'){
      const d = my === 'A' ? g.dA : g.dB, od = my === 'A' ? g.dB : g.dA;
      if(!d.ended) out.push(H.panel(h('h2', {}, `HIT 또는 STAY · 지금 합 ${mySum}`), H.row(H.btn('HIT (1장 더)', () => wr({dr: {[d.hits]: 'H'}})), H.btn('STAY', () => wr({dr: {[d.hits]: 'S'}}), 'ghost')), H.note('HIT로 받은 카드는 상대에게도 보여요.')));
      else out.push(H.note(od.ended ? '' : '상대가 카드를 더 받을지 고르는 중이에요.'));
    }
    return out;
  }
});
})();
