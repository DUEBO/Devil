(() => {
const H = HUB, h = H.h;
const NAMES = '가나다라마바사아자차카타파하'.split('');
const CN = {b:'흑', w:'백'}, MAXT = 60;
H.css('piggy', `
.pg-banks{display:flex;gap:8px;flex-wrap:wrap}
.pg-bank{background:#e88fa6;color:#3a0f1c;border-radius:40% 40% 30% 30%;width:62px;height:52px;display:grid;place-items:center;font-weight:800;font-size:18px;opacity:.55}
.pg-bank.front{opacity:1;outline:3px solid var(--accent)}
.pg-cnt{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center}
.pg-cnt b{font-family:var(--f-num);font-size:22px;text-align:center}
.coin{display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:middle;border:1px solid #888}
.coin.b{background:#111}.coin.w{background:#f3f3f3}
`);
function replay(m, D){
  const acts = H.merge(D.A.pa, D.B.pa);
  let q = [{id:0, b:0, w:0}, {id:1, b:0, w:0}, {id:2, b:0, w:0}], nextId = 3;
  const sc = {A:0, B:0}; let turns = 0, actor = m % 2 === 1 ? 'A' : 'B', qn = 0, i = 0, lastAdd = null, lastCh = null, ans = null;
  for(;;){
    if(sc.A >= 5 || sc.B >= 5) return {over:true, sc, lastCh, winner: sc.A >= 5 ? 'A' : 'B'};
    if(turns >= MAXT) return {over:true, sc, lastCh, winner: sc.A > sc.B ? 'A' : sc.B > sc.A ? 'B' : null, capped:true};
    const bank = q[0], other = H.other(actor), color = qn % 2 === 0 ? 'b' : 'w';
    const base = {sc, q, actor, other, bank, color, lastAdd, lastCh, i, turns};
    const empty = bank.b + bank.w === 0;
    let a = acts[i];
    if(!empty && ans == null){
      if(!a || a.by !== actor || a.t !== 'ans' || !H.isInt(a.n) || a.n < 0 || a.n > 99) return {...base, stage:'answer'};
      ans = a.n; i++; a = acts[i];
      if(!a || a.by !== other || (a.t !== 'ch' && a.t !== 'ok')) return {...base, stage:'challenge', ans, i};
      i++; qn++;
      if(a.t === 'ch'){
        const right = ans === bank[color];
        let pen;
        if(right){ sc[other] = Math.max(0, sc[other] - 1); pen = other; } else { sc[other] += 1; sc[actor] = Math.max(0, sc[actor] - 1); pen = actor; }
        lastCh = {by:other, at:actor, ans, real:bank[color], color, b:bank.b, w:bank.w, bank:bank.id, right};
        q.shift(); q.unshift({id: nextId++, b:0, w:0}); actor = pen; ans = null; lastAdd = null;
        continue;
      }
      a = acts[i];
    }
    if(!a || a.by !== actor || a.t !== 'add' || !H.isInt(a.b) || !H.isInt(a.w) || a.b < 0 || a.w < 0 || a.b + a.w < 1 || a.b + a.w > 5) return {...base, stage:'add', ans, i};
    bank.b += a.b; bank.w += a.w; lastAdd = {by:actor, b:a.b, w:a.w, bank:bank.id};
    i++; ans = null; turns++; q.push(q.shift()); actor = other;
  }
}
H.pgTest = {replay};

H.register({
  id:'piggy', sec:'prison', cat:'variant', name:'돼지 저금통', blurb:'동전 기억과 의심',
  rules:[
    '불투명한 저금통에 흑·백 동전을 합쳐 1~5개 넣고, 색별 개수를 사실대로 말한 뒤 넘겨요.',
    '저금통을 받은 사람은 지정된 색(흑·백 번갈아)의 총개수를 답해요. 상대는 답을 의심할 수 있어요.',
    '의심해서 오답을 잡아내면 의심한 사람 +1, 답한 사람 −1. 의심했는데 답이 맞으면 의심한 사람 −1. 연 저금통은 버려요.',
    '5점 먼저 내면 승리.',
    '집 규칙: 점수는 0 아래로 내려가지 않아요. 동전 넣기 60번이 지나면 점수가 높은 쪽이 이겨요.',
    '집 규칙: 저금통 3개가 차례로 돌아요. 의심 뒤에는 점수를 잃은 사람이 새 빈 저금통으로 시작해요. 답 20초, 의심 10초가 지나면 자동으로 "통과"해요.'
  ],
  render(ctx){
    const g = replay(ctx.m, ctx.docs), L = ctx.L, my = ctx.my, op = ctx.op, out = [];
    out.push(H.scoreBar(ctx, g.sc, g.over ? '끝' : `5점 선승 · ${g.turns}/${MAXT}턴`));
    if(g.lastCh){ const c = g.lastCh; out.push(H.panel(h('h2', {}, `저금통 ${NAMES[c.bank % 14]} 개봉!`), h('p', {}, `${c.at === my ? '내' : '상대'} 답: ${CN[c.color]} ${c.ans}개 · 실제 ${CN[c.color]} ${c.real}개 (흑 ${c.b}, 백 ${c.w})`), H.note(c.right ? `답이 맞아서 의심한 ${c.by === my ? '내가' : '상대가'} 1점 잃었어요.` : `오답을 잡아서 의심한 ${c.by === my ? '내가' : '상대가'} 1점 얻었어요.`))); }
    if(g.over){ out.push(H.result(ctx, g.winner, `점수 나 ${g.sc[my]} : 상대 ${g.sc[op]}`)); return out; }
    out.push(h('div', {class:'pg-banks'}, ...g.q.map((b, k) => h('div', {class:'pg-bank' + (k === 0 ? ' front' : '')}, NAMES[b.id % 14]))));
    out.push(H.note('테두리가 있는 저금통이 지금 차례 저금통이에요. 나머지는 다음 순서대로 돌아요.'));
    if(g.lastAdd) out.push(H.note(`방금 ${g.lastAdd.by === my ? '내가' : '상대가'} 저금통 ${NAMES[g.lastAdd.bank % 14]}에 흑 ${g.lastAdd.b}개, 백 ${g.lastAdd.w}개를 넣었어요.`));
    const bn = NAMES[g.bank.id % 14];
    const tk = `s${g.i}-${g.stage}`; if(L.tk !== tk){ L.tk = tk; L.t0 = H.now(); }
    const wr = a => ctx.write({pa: {[g.stage === 'challenge' ? g.i : g.i]: a}});
    if(g.stage === 'answer'){
      if(g.actor === my){ L.n = L.n ?? 0;
        out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `저금통 ${bn} 안의 ${CN[g.color]} 동전은 모두 몇 개?`), H.timer(L.t0 + 20000, 20000, true)),
          h('div', {class:'pg-cnt'}, H.btn('−', () => { L.n = Math.max(0, L.n - 1); ctx.render(); }, 'ghost'), h('b', {}, String(L.n)), H.btn('+', () => { L.n++; ctx.render(); }, 'ghost')),
          H.btn('답하기', () => { wr({t:'ans', n:L.n}); L.n = 0; })));
      if(g.lastAdd && g.lastAdd.by !== my) H.onceFx('pgadd|' + ctx.key + '|' + g.i, 'coin');
      } else out.push(H.panel(h('h2', {}, `상대가 저금통 ${bn}의 ${CN[g.color]} 동전 수를 떠올리는 중`), H.timer(L.t0 + 20000, 20000)));
    } else if(g.stage === 'challenge'){
      if(g.other === my) out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `상대 답: ${CN[g.color]} ${g.ans}개`), H.timer(L.t0 + 10000, 10000, true)), H.note('틀렸다고 생각하면 의심하세요. 시간이 지나면 자동으로 통과해요.'), H.row(H.btn('의심! 열어 보기', () => wr({t:'ch'}), 'warn'), H.btn('통과', () => wr({t:'ok'}), 'ghost'))));
      else out.push(H.panel(h('h2', {}, `내 답: ${CN[g.color]} ${g.ans}개`), h('p', {class:'muted'}, '상대가 의심할지 고르는 중이에요.'), H.timer(L.t0 + 10000, 10000)));
    } else {
      if(g.actor === my){ L.b = L.b ?? 1; L.w = L.w ?? 0; const tot = L.b + L.w;
        const cnt = (k, label) => h('div', {class:'pg-cnt'}, H.btn('−', () => { L[k] = Math.max(0, L[k] - 1); ctx.render(); }, 'ghost'), h('b', {}, h('span', {class:'coin ' + k}), ` ${label} ${L[k]}`), H.btn('+', () => { if(L.b + L.w < 5){ L[k]++; ctx.render(); } }, 'ghost'));
        out.push(H.panel(h('h2', {}, `저금통 ${bn}에 동전을 넣으세요 (1~5개)`), cnt('b', '흑'), cnt('w', '백'), H.btn(`넣고 넘기기 (흑 ${L.b}, 백 ${L.w})`, () => { wr({t:'add', b:L.b, w:L.w}); L.b = 1; L.w = 0; }, '', tot < 1 || tot > 5), H.note('넣은 개수는 상대에게 그대로 알려져요.')));
      } else out.push(H.panel(h('h2', {}, `상대가 저금통 ${bn}에 동전을 넣는 중이에요`)));
    }
    return out;
  },
  tick(ctx){
    const g = replay(ctx.m, ctx.docs), L = ctx.L;
    if(g.over || g.stage !== 'challenge' || g.other !== ctx.my) return;
    if(L.tk === `s${g.i}-challenge` && H.now() - L.t0 > 10500 && L.auto !== g.i){ L.auto = g.i; ctx.write({pa: {[g.i]: {t:'ok'}}}); }
  }
});
})();
