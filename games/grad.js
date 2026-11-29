(() => {
const H = HUB, h = H.h;
const SH = [0, 1, 2, 3, 2, 1, 0], SHC = ['#26306b', '#4657a8', '#7f95e2', '#c9d6ff'], SHN = ['가장 어두움', '어두움', '밝음', '가장 밝음'];
H.css('grad', `
.gr-row{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
.gr-box{aspect-ratio:3/4;border-radius:8px;display:grid;place-items:center;font-family:var(--f-num);font-weight:600;font-size:clamp(16px,5vw,22px);border:2px solid transparent;color:#0f141b}
.gr-box.dark{color:#e9eef4}
.gr-box.used{opacity:.35}
.gr-box.sel{border-color:var(--accent)}
.gr-pick{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px}
`);
const vArr = a => Array.isArray(a) && a.length === 7 && a.every(v => H.isInt(v) && v >= 0 && v <= 9) && a.every((v, i) => i === 0 || a[i - 1] <= v) && H.sum(a) <= 30 && [...Array(10).keys()].every(d => a.filter(v => v === d).length <= 2);
function arrErr(a){
  if(a.length !== 7) return '7칸을 모두 채워 주세요.';
  if(!a.every((v, i) => i === 0 || a[i - 1] <= v)) return '왼쪽부터 같거나 커지는 순서여야 해요.';
  if(H.sum(a) > 30) return `합이 30 이하여야 해요. 지금 ${H.sum(a)}.`;
  for(let d = 0; d <= 9; d++) if(a.filter(v => v === d).length > 2) return `숫자 ${d}는 두 번까지만 쓸 수 있어요.`;
  return null;
}
function replay(m, D){
  let leader = m % 2 === 1 ? 'A' : 'B';
  const sc = {A:0, B:0}, used = {A:new Set(), B:new Set()}, log = [];
  for(let r = 1; r <= 7; r++){
    const f = H.other(leader), lp = D[leader].play && D[leader].play[r], fp = D[f].play && D[f].play[r];
    const ok = (p, who) => H.isInt(p) && p >= 0 && p < 7 && !used[who].has(p);
    if(!ok(lp, leader)) return {r, step:'lead', leader, sc, used, log};
    if(!ok(fp, f)) return {r, step:'follow', leader, lp, sc, used, log};
    const v = {[leader]: D[leader].arr[lp], [f]: D[f].arr[fp]};
    const w = v.A > v.B ? 'A' : v.B > v.A ? 'B' : null;
    if(w) sc[w]++;
    used[leader].add(lp); used[f].add(fp);
    log.push({r, leader, pos:{[leader]:lp, [f]:fp}, v, w});
    if(w) leader = w;
  }
  return {r:8, step:'over', sc, used, log, winner: sc.A > sc.B ? 'A' : sc.B > sc.A ? 'B' : null};
}
const box = (i, txt, extra = '', onclick) => h(onclick ? 'button' : 'div', {type: onclick ? 'button' : null, class:'gr-box ' + (SH[i] < 2 ? 'dark ' : '') + extra, style:{background:SHC[SH[i]]}, onclick}, txt);

H.register({
  id:'grad', sec:'prison', cat:'duel', name:'그라데이션', blurb:'숫자 배치 후 색만 보고 대결',
  rules:[
    '각자 통 7개에 0~9 숫자 블록(숫자마다 2개)을 놓아요. 통 색은 어두움→밝음→어두움으로 대칭이에요.',
    '왼쪽부터 같거나 커지는 순서, 합 30 이하로 7개를 배치해요 (예: 0, 1, 2, 3, 5, 7, 9).',
    '선이 통 하나를 내면 상대는 그 통의 색만 보고 자기 통 하나를 골라요. 숫자를 공개해 큰 쪽이 1점.',
    '한 번 쓴 통은 다시 못 써요. 7라운드 다득점 승리, 직전 승자가 선, 무승부면 선 유지. 총점 같으면 재대결.',
    '집 규칙: 첫 판 선은 방장, 판마다 번갈아요. 배치 시간 5분은 참고용이에요.'
  ],
  render(ctx){
    const L = ctx.L, D = ctx.docs, out = [];
    if(!vArr(ctx.me.arr)){
      L.a = L.a || []; L.setup = L.setup || H.now();
      const err = L.a.length === 7 ? arrErr(L.a) : null;
      const row = h('div', {class:'gr-row'}); for(let i = 0; i < 7; i++) row.append(box(i, L.a[i] != null ? String(L.a[i]) : ''));
      const pick = h('div', {class:'gr-pick'}); for(let d = 0; d <= 9; d++) pick.append(h('button', {type:'button', class:'k', disabled: L.a.filter(v => v === d).length >= 2 || L.a.length >= 7, onclick: () => { L.a.push(d); ctx.render(); }}, String(d)));
      out.push(H.panel(h('div', {class:'split'}, h('h2', {}, '숫자 배치'), H.timer(L.setup + 300000, 300000, true)), row, pick,
        H.row(H.btn('⌫ 지우기', () => { L.a.pop(); ctx.render(); }, 'ghost sm'), h('span', {class:'muted small'}, `합 ${H.sum(L.a)} / 30`)),
        err ? h('p', {class:'msg err'}, err) : null,
        H.btn('이대로 확정', () => { if(!arrErr(L.a)) ctx.write({arr:[...L.a]}); }, '', L.a.length !== 7 || !!err)));
      out.push(H.note(vArr(ctx.opp.arr) ? '상대는 배치를 마쳤어요.' : '상대도 배치 중이에요.'));
      return out;
    }
    if(!vArr(ctx.opp.arr)){ out.push(H.panel(h('h2', {}, '상대가 숫자를 배치하는 중이에요'), myRow(ctx, new Set()))); return out; }
    const st = replay(ctx.m, D);
    out.push(H.scoreBar(ctx, st.sc, st.step === 'over' ? '끝' : `${st.r} / 7 라운드`));
    if(st.step !== 'over' && st.log.length){
      const e = st.log[st.log.length - 1];
      const gate = H.ack(ctx, 'r', st.log.length, h('h2', {}, `${e.r}라운드: 나 ${e.v[ctx.my]} : 상대 ${e.v[ctx.op]}`), h('p', {}, e.w ? (e.w === ctx.my ? '내가 1점!' : '상대가 1점') : '같은 숫자라 무승부'), H.note(`다음 라운드 선: ${st.leader === ctx.my ? '나' : '상대'}`));
      if(gate){ out.push(gate); return out; }
    }
    if(st.step === 'over') out.push(H.result(ctx, st.winner, '총점이 같으면 "한 판 더"로 재대결해요.'));
    else if(st.step === 'lead'){
      if(st.leader === ctx.my) out.push(H.panel(h('h2', {}, '내가 선이에요. 낼 통을 고르세요'), H.note('상대는 통의 색만 보고 응수해요.')), myRow(ctx, st.used[ctx.my], i => ctx.write({play: {[st.r]: i}})));
      else out.push(H.panel(h('h2', {}, '상대가 통을 고르는 중이에요')), myRow(ctx, st.used[ctx.my]));
    } else {
      const sh = SH[st.lp];
      if(st.leader === ctx.my) out.push(H.panel(h('h2', {}, `내가 낸 통: ${st.lp + 1}번 (${ctx.me.arr[st.lp]})`), h('p', {class:'muted'}, '상대가 응수하는 중이에요.')), myRow(ctx, st.used[ctx.my]));
      else out.push(H.panel(h('h2', {}, '상대가 낸 통의 색'), h('div', {class:'gr-row'}, box(sh === 3 ? 3 : sh, '?')), h('p', {class:'muted small'}, `${SHN[sh]} 색이에요. 내 통 하나로 응수하세요.`)), myRow(ctx, st.used[ctx.my], i => ctx.write({play: {[st.r]: i}})));
    }
    const opRow = h('div', {class:'gr-row'});
    for(let i = 0; i < 7; i++){ const e = st.log.find(x => x.pos[ctx.op] === i); opRow.append(box(i, e ? String(e.v[ctx.op]) : '?', e ? 'used flip' + H.fresh('ob' + i) : '')); }
    out.push(H.panel(h('p', {class:'muted small'}, '상대 통 (쓴 통은 숫자가 보여요)'), opRow));
    if(st.log.length){ const lg = h('div', {class:'log'}); [...st.log].reverse().forEach(e => lg.append(h('div', {}, `R${e.r} 나 ${e.v[ctx.my]} : 상대 ${e.v[ctx.op]} → ${e.w ? (e.w === ctx.my ? '내 점수' : '상대 점수') : '무승부'}`))); out.push(H.panel(h('h2', {}, '기록'), lg)); }
    return out;
  }
});
function myRow(ctx, used, onPick){
  const row = h('div', {class:'gr-row'});
  ctx.me.arr.forEach((v, i) => row.append(box(i, String(v), used.has(i) ? 'used' : '', onPick && !used.has(i) ? () => onPick(i) : null)));
  return H.panel(h('p', {class:'muted small'}, '내 통'), row);
}
H.gradTest = {replay, vArr};
})();
