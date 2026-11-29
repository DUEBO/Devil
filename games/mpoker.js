(() => {
const H = HUB, h = H.h;
H.css('mpoker', `
.pk-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.pk{aspect-ratio:5/7;border-radius:8px;background:#f5f1e8;color:#1a1a1a;display:grid;place-items:center;font-family:var(--f-num);font-weight:600;font-size:clamp(16px,5.4vw,24px);border:2px solid transparent;position:relative}
.pk.red{color:#c2352b}
.pk.back{background:repeating-linear-gradient(45deg,#2a4a6e 0 6px,#244263 6px 12px);color:#cfe0f3;font-size:14px}
.pk.mine{border-color:var(--accent)} .pk.theirs{box-shadow:inset 0 0 0 3px var(--speed)}
.pk-comm{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
`);
const SUITS = ['♠','♥','♦','♣'], RN = {11:'J', 12:'Q', 13:'K', 14:'A'};
const card = id => ({r: 2 + (id % 13), s: Math.floor(id / 13)});
const label = c => (RN[c.r] || String(c.r)) + SUITS[c.s];
const NAMES = ['하이카드','원페어','투페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시','로열 스트레이트 플러시'];
function evalHand(cs){
  const rs = cs.map(c => c.r).sort((a, b) => b - a), flush = cs.every(c => c.s === cs[0].s);
  let sh = 0; if(new Set(rs).size === 5){ if(rs[0] - rs[4] === 4) sh = rs[0]; else if(rs.join() === '14,5,4,3,2') sh = 5; }
  const cnt = {}; rs.forEach(r => cnt[r] = (cnt[r] || 0) + 1);
  const g = Object.entries(cnt).map(([r, c]) => [c, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), kick = g.map(x => x[1]);
  if(sh && flush) return [sh === 14 ? 9 : 8, sh];
  if(g[0][0] === 4) return [7, ...kick];
  if(g[0][0] === 3 && g[1][0] === 2) return [6, ...kick];
  if(flush) return [5, ...rs];
  if(sh) return [4, sh];
  if(g[0][0] === 3) return [3, ...kick];
  if(g[0][0] === 2 && g[1][0] === 2) return [2, ...kick];
  if(g[0][0] === 2) return [1, ...kick];
  return [0, ...rs];
}
const cmp = (a, b) => { for(let i = 0; i < Math.max(a.length, b.length); i++){ const d = (a[i] || 0) - (b[i] || 0); if(d) return d; } return 0; };
H.pokerTest = {evalHand, cmp, card};
const vPick = p => Array.isArray(p) && p.length === 2 && p.every(i => H.isInt(i) && i >= 0 && i < 16) && p[0] !== p[1];
const cardEl = (id, cls = '') => { const c = card(id); return h('div', {class:'pk ' + (c.s === 1 || c.s === 2 ? 'red ' : '') + cls}, label(c)); };

H.register({
  id:'mpoker', sec:'main', cat:'duel', name:'기억 포커', blurb:'카드 16장 기억 → 포커 족보',
  rules:[
    '트럼프 16장을 4×4로 20초 동안 보여준 뒤 모두 뒤집어요.',
    '남은 덱에서 공용 카드 3장을 공개해요. 뒤집힌 16장 중 각자 2장을 골라 5장 족보를 만들어요.',
    '더 높은 족보가 승리. 무늬끼리 서열은 없어요.',
    '집 규칙: 두 사람이 같은 자리를 골라도 돼요. 족보와 숫자까지 같으면 무승부예요.'
  ],
  render(ctx){
    const deck = ctx.L.deck || (ctx.L.deck = ctx.rand('deck').shuffle([...Array(52).keys()]));
    const grid16 = deck.slice(0, 16), comm = deck.slice(16, 19);
    const start = H.startAt(ctx), now = H.now();
    if(!start) return H.readyPanel(ctx, '준비를 누르면 3초 뒤 카드 16장이 20초 동안 공개돼요. 위치를 잘 외워 두세요.');
    if(now < start) return H.panel(h('h2', {}, '곧 공개돼요'), h('p', {class:'muted'}, H.timer(start), ' 뒤 시작'));
    const memoEnd = start + 20000;
    if(now < memoEnd){
      const g = h('div', {class:'pk-grid'}); grid16.forEach(id => g.append(cardEl(id)));
      return [H.panel(h('div', {class:'split'}, h('h2', {}, '외우세요!'), H.timer(memoEnd, 20000, true))), g];
    }
    const myP = ctx.me.pick, opP = ctx.opp.pick, both = vPick(myP) && vPick(opP);
    const comEl = h('div', {class:'pk-comm'}); comm.forEach(id => comEl.append(cardEl(id))); comEl.append(h('div', {class:'pk back'}, '?'), h('div', {class:'pk back'}, '?'));
    const out = [];
    if(!both){
      const L = ctx.L; L.sel = L.sel || [];
      const g = h('div', {class:'pk-grid'});
      grid16.forEach((id, i) => {
        const chosen = vPick(myP) ? myP.includes(i) : L.sel.includes(i);
        g.append(h('button', {type:'button', class:'pk back' + (chosen ? ' mine' : ''), 'aria-label':`${i + 1}번 카드`, onclick: () => { if(vPick(myP)) return; const k = L.sel.indexOf(i); if(k >= 0) L.sel.splice(k, 1); else { if(L.sel.length >= 2) L.sel.shift(); L.sel.push(i); } ctx.render(); }}, String(i + 1)));
      });
      out.push(H.panel(h('h2', {}, '공용 카드 3장'), comEl, H.row(H.pill(vPick(myP) ? '나: 선택 완료' : '나: 고르는 중', vPick(myP)), H.pill(vPick(opP) ? '상대: 선택 완료' : '상대: 고르는 중', vPick(opP)))));
      out.push(g);
      if(!vPick(myP)) out.push(H.btn('이 두 장으로 결정', () => { if(L.sel.length === 2) ctx.write({pick: [...L.sel]}); }, '', L.sel.length !== 2));
      else out.push(H.note('상대가 고르면 결과가 공개돼요.'));
      return out;
    }
    const hand = p => [...p.map(i => card(grid16[i])), ...comm.map(card)];
    const eA = evalHand(hand(ctx.docs.A.pick)), eB = evalHand(hand(ctx.docs.B.pick)), c = cmp(eA, eB);
    const w = c > 0 ? 'A' : c < 0 ? 'B' : null, me = ctx.my === 'A' ? eA : eB, op = ctx.my === 'A' ? eB : eA;
    out.push(H.result(ctx, w, `나: ${NAMES[me[0]]} · 상대: ${NAMES[op[0]]}`));
    const showHand = (p, title) => { const r = h('div', {class:'pk-comm'}); p.forEach(i => r.append(cardEl(grid16[i], 'mine'))); comm.forEach(id => r.append(cardEl(id))); return [h('p', {class:'muted small'}, title), r]; };
    out.push(H.panel(...showHand(myP, '내 패'), ...showHand(opP, '상대 패')));
    const g = h('div', {class:'pk-grid'}); H.onceFx('mpflip|' + ctx.key, 'flip');
    grid16.forEach((id, i) => { const el = cardEl(id, (myP.includes(i) ? 'mine ' : '') + (opP.includes(i) ? 'theirs ' : '') + 'flip' + H.fresh('rv' + i)); el.style.animationDelay = (i * 40) + 'ms'; g.append(el); });
    out.push(H.panel(h('p', {class:'muted small'}, '전체 16장 (주황 테두리: 내 선택, 파란 테두리: 상대 선택)'), g));
    return out;
  }
});
})();
