(() => {
const H = HUB, h = H.h;
const COLS = ['빨강','파랑','초록','노랑'], CC = ['#ef6f6c','#4a8fe0','#4cc38a','#f2c94c'], SH = ['●','▲','■','★'], SHN = ['원','세모','네모','별'];
const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), VOW = new Set(['A','E','I','O','U']);
H.css('scode', `
.sc-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
.sc-card{background:var(--panel2);border:2px solid var(--line);border-radius:8px;padding:4px 0;display:flex;flex-direction:column;align-items:center;font-weight:700;line-height:1.2}
.sc-card .l{font-family:var(--f-num);font-size:15px}
.sc-card .s{font-size:18px}
.sc-card.sel{border-color:var(--accent)}
.sc-clues{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px}
`);
function gen(seed){
  for(let t = 0; t < 30; t++){
    const r = H.makeRng(seed + '|' + t);
    const combos = []; for(let c = 0; c < 4; c++) for(let s = 0; s < 4; s++) for(let n = 1; n <= 3; n++) combos.push({c, s, n});
    const cards = r.shuffle(combos).slice(0, 26).map((x, i) => ({...x, L:LET[i]}));
    const tri = []; for(let a = 0; a < 26; a++) for(let b = a + 1; b < 26; b++) for(let c = b + 1; c < 26; c++) tri.push([a, b, c]);
    const target = r.pick(tri);
    const facts = [];
    const tc = target.map(i => cards[i]);
    for(let c = 0; c < 4; c++){ const n = tc.filter(x => x.c === c).length; facts.push({t:`${COLS[c]} 카드가 정확히 ${n}장`, f: cs => cs.filter(x => x.c === c).length === n}); }
    for(let s = 0; s < 4; s++){ const n = tc.filter(x => x.s === s).length; facts.push({t:`${SHN[s]} 카드가 정확히 ${n}장`, f: cs => cs.filter(x => x.s === s).length === n}); }
    const sum = H.sum(tc.map(x => x.n)); facts.push({t:`세 카드의 숫자 합은 ${sum}`, f: cs => H.sum(cs.map(x => x.n)) === sum});
    const mx = Math.max(...tc.map(x => x.n)); facts.push({t:`가장 큰 숫자는 ${mx}`, f: cs => Math.max(...cs.map(x => x.n)) === mx});
    const vw = tc.filter(x => VOW.has(x.L)).length; facts.push({t:`모음(A·E·I·O·U) 카드가 ${vw}장`, f: cs => cs.filter(x => VOW.has(x.L)).length === vw});
    const dc = new Set(tc.map(x => x.c)).size; facts.push({t: dc === 3 ? '세 카드의 색이 모두 달라요' : dc === 1 ? '세 카드의 색이 모두 같아요' : '두 장만 색이 같아요', f: cs => new Set(cs.map(x => x.c)).size === dc});
    const ds = new Set(tc.map(x => x.s)).size; facts.push({t: ds === 3 ? '세 카드의 모양이 모두 달라요' : ds === 1 ? '세 카드의 모양이 모두 같아요' : '두 장만 모양이 같아요', f: cs => new Set(cs.map(x => x.s)).size === ds});
    const first = Math.min(...target); facts.push({t: first < 13 ? '알파벳이 가장 앞선 카드는 A~M 중에 있어요' : '세 카드 모두 N~Z 중에 있어요', f: cs => (Math.min(...cs.map(x => LET.indexOf(x.L))) < 13) === (first < 13)});
    const last = Math.max(...target); facts.push({t: last >= 13 ? '알파벳이 가장 늦은 카드는 N~Z 중에 있어요' : '세 카드 모두 A~M 중에 있어요', f: cs => (Math.max(...cs.map(x => LET.indexOf(x.L))) >= 13) === (last >= 13)});
    let cand = tri; const clues = [];
    for(const fct of r.shuffle(facts)){
      const nc = cand.filter(tr => fct.f(tr.map(i => cards[i])));
      if(nc.length < cand.length){ cand = nc; clues.push(fct.t); }
      if(cand.length === 1) break;
    }
    if(cand.length === 1) return {cards, target, clues};
  }
  return null;
}
H.scodeTest = {gen};

H.register({
  id:'scode', sec:'exile', cat:'speed', name:'비밀 코드', blurb:'조건을 만족하는 카드 조합',
  rules:[
    'A~Z 카드마다 색·모양·숫자가 붙어 있어요.',
    '주어진 조건을 모두 만족하는 카드 3장을 찾아 코드로 제출해요. 먼저 맞히면 그 문제를 가져가요.',
    '집 규칙: 조건을 모두 만족하는 조합은 딱 하나예요. 틀리면 10초 동안 다시 낼 수 없어요. 3문제 중 2문제 먼저.'
  ],
  render(ctx){
    const sp = H.speed(ctx, {target:2, maxP:3}), out = [];
    if(sp.phase === 'ready') return H.readyPanel(ctx, '준비를 누르면 3초 뒤 첫 문제가 나와요.');
    out.push(...H.speedTop(ctx, sp));
    if(sp.phase === 'over'){ out.push(H.result(ctx, sp.winner, `문제 ${sp.score[ctx.my]} : ${sp.score[ctx.op]}`)); return out; }
    if(sp.phase === 'countdown'){ out.push(H.speedCountdown(ctx, sp)); return out; }
    const L = ctx.L, p = sp.p, pz = L['pz' + p] || (L['pz' + p] = gen(`${ctx.code}|scode|${ctx.m}|${p}`));
    if(ctx.me.done && ctx.me.done[p]){ out.push(H.panel(h('h2', {}, '정답! 상대 결과를 기다려요'))); return out; }
    if(!pz){ out.push(H.btn('문제 생성 실패 · 넘기기', () => ctx.write({gu: {[p]: H.now()}}), 'ghost')); return out; }
    const sk = 'sel' + p; L[sk] = L[sk] || [];
    const locked = L.lock && H.now() < L.lock;
    out.push(H.panel(h('h2', {}, '조건'), h('ol', {class:'sc-clues'}, ...pz.clues.map(c => h('li', {}, c)))));
    const grid = h('div', {class:'sc-grid'});
    pz.cards.forEach((c, i) => grid.append(h('button', {type:'button', class:'sc-card' + (L[sk].includes(i) ? ' sel' : ''), 'aria-label':`${c.L} ${COLS[c.c]} ${SHN[c.s]} ${c.n}`, onclick: () => { const k = L[sk].indexOf(i); if(k >= 0) L[sk].splice(k, 1); else { if(L[sk].length >= 3) L[sk].shift(); L[sk].push(i); } ctx.render(); }},
      h('span', {class:'l'}, c.L), h('span', {class:'s', style:{color:CC[c.c]}}, SH[c.s]), h('span', {class:'small'}, String(c.n)))));
    const code = L[sk].map(i => pz.cards[i].L).sort().join('');
    out.push(grid, H.panel(H.row(h('b', {class:'timer'}, code || '___'), H.btn('코드 제출', () => {
      const ok = L[sk].length === 3 && [...L[sk]].sort((a, b) => a - b).join() === [...pz.target].sort((a, b) => a - b).join();
      if(ok) ctx.write({done: {[p]: H.now()}}); else { L.lock = H.now() + 10000; ctx.msg(`${code}는 아니에요. 10초 뒤 다시 낼 수 있어요.`, 'err'); }
    }, '', L[sk].length !== 3 || locked), locked ? H.timer(L.lock) : null)));
    return out;
  }
});
})();
