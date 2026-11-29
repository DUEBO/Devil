(() => {
const H = HUB, h = H.h, S = H.S;
const F = [
  ['프랑스','v3',['#0055A4','#fff','#EF4135']], ['이탈리아','v3',['#009246','#fff','#CE2B37']], ['아일랜드','v3',['#169B62','#fff','#FF883E']],
  ['벨기에','v3',['#111','#FAE042','#ED2939']], ['루마니아','v3',['#002B7F','#FCD116','#CE1126']], ['말리','v3',['#14B53A','#FCD116','#CE1126']],
  ['기니','v3',['#CE1126','#FCD116','#009460']], ['나이지리아','v3',['#008751','#fff','#008751']], ['페루','v3',['#D91023','#fff','#D91023']],
  ['코트디부아르','v3',['#F77F00','#fff','#009E60']],
  ['독일','h3',['#111','#DD0000','#FFCE00']], ['네덜란드','h3',['#AE1C28','#fff','#21468B']], ['러시아','h3',['#fff','#0039A6','#D52B1E']],
  ['헝가리','h3',['#CE2939','#fff','#477050']], ['불가리아','h3',['#fff','#00966E','#D62612']], ['오스트리아','h3',['#ED2939','#fff','#ED2939']],
  ['에스토니아','h3',['#0072CE','#111','#fff']], ['리투아니아','h3',['#FDB913','#006A44','#C1272D']], ['룩셈부르크','h3',['#ED2939','#fff','#00A1DE']],
  ['예멘','h3',['#CE1126','#fff','#111']], ['시에라리온','h3',['#1EB53A','#fff','#0072C6']], ['가봉','h3',['#009E60','#FCD116','#3A75C4']],
  ['아르메니아','h3',['#D90012','#0033A0','#F2A800']],
  ['우크라이나','h2',['#0057B7','#FFD700']], ['폴란드','h2',['#fff','#DC143C']], ['인도네시아','h2',['#CE1126','#fff']],
  ['일본','disc',['#fff','#BC002D',30]], ['방글라데시','disc',['#006A4E','#F42A41',27]], ['팔라우','disc',['#4AADD6','#FFDE00',26]],
  ['스웨덴','cross',['#006AA7','#FECC00']], ['덴마크','cross',['#C8102E','#fff']], ['핀란드','cross',['#fff','#002F6C']],
  ['노르웨이','cross',['#BA0C2F','#fff','#00205B']], ['아이슬란드','cross',['#02529C','#fff','#DC1E35']]
];
H.css('flags', `
.fl-big{max-width:300px;margin:0 auto;width:100%}
.fl-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.fl-opt{background:var(--panel2);border:2px solid var(--line);border-radius:10px;padding:8px}
.fl-opt.sel{border-color:var(--accent)}
.fl-opt.right{border-color:#4cc38a}.fl-opt.wrong{border-color:#ec6b5e}
`);
function flag(i){
  const [, t, c] = F[i], svg = S('svg', {viewBox:'0 0 60 40', class:'boardsvg', role:'img', 'aria-label':'국기'});
  svg.append(S('rect', {x:0, y:0, width:60, height:40, fill:'#ccc'}));
  if(t === 'v3') c.forEach((col, k) => svg.append(S('rect', {x:k * 20, y:0, width:20.5, height:40, fill:col})));
  if(t === 'h3') c.forEach((col, k) => svg.append(S('rect', {x:0, y:k * 40 / 3, width:60, height:40 / 3 + .5, fill:col})));
  if(t === 'h2') c.forEach((col, k) => svg.append(S('rect', {x:0, y:k * 20, width:60, height:20.5, fill:col})));
  if(t === 'disc'){ svg.append(S('rect', {x:0, y:0, width:60, height:40, fill:c[0]})); svg.append(S('circle', {cx:c[2], cy:20, r:11, fill:c[1]})); }
  if(t === 'cross'){ svg.append(S('rect', {x:0, y:0, width:60, height:40, fill:c[0]})); svg.append(S('rect', {x:16, y:0, width:8, height:40, fill:c[1]})); svg.append(S('rect', {x:0, y:16, width:60, height:8, fill:c[1]}));
    if(c[2]){ svg.append(S('rect', {x:18, y:0, width:4, height:40, fill:c[2]})); svg.append(S('rect', {x:0, y:18, width:60, height:4, fill:c[2]})); } }
  svg.append(S('rect', {x:.25, y:.25, width:59.5, height:39.5, fill:'none', stroke:'#0004', 'stroke-width':.5}));
  return svg;
}
const SHOWN = 6, QN = 3, STEP = 1500, ROUNDS = 4;
function gen(seed){
  const r = H.makeRng(seed), ids = r.shuffle([...F.keys()]);
  const shown = ids.slice(0, SHOWN), rest = ids.slice(SHOWN);
  const asked = r.shuffle(shown).slice(0, QN);
  const qs = asked.map(a => {
    const same = r.shuffle(rest.filter(i => F[i][1] === F[a][1])), other = r.shuffle(rest.filter(i => F[i][1] !== F[a][1]));
    const dis = [...same, ...other].slice(0, 3);
    return {ans:a, opts: r.shuffle([a, ...dis])};
  });
  return {shown, qs};
}
const vSub = s => s && Array.isArray(s.a) && s.a.length === QN && s.a.every(x => H.isInt(x) && x >= 0 && x < 4) && H.isNum(s.t);
function timeline(ctx){
  const start = H.startAt(ctx); if(!start) return null;
  const D = ctx.docs, tot = {A:0, B:0}, rounds = [];
  let rs = start;
  for(let r = 1; r <= ROUNDS; r++){
    const pz = ctx.L['pz' + r] || (ctx.L['pz' + r] = gen(`${ctx.code}|flags|${ctx.m}|${r}`));
    const qs = rs + SHOWN * STEP;
    const sA = D.A.sub && D.A.sub[r], sB = D.B.sub && D.B.sub[r];
    if(!(vSub(sA) && vSub(sB))) return {r, pz, rs, qs, tot, rounds};
    const sc = s => s.a.filter((x, k) => pz.qs[k].opts[x] === pz.qs[k].ans).length;
    const res = {A:sc(sA), B:sc(sB)}; tot.A += res.A; tot.B += res.B; rounds.push({r, res, pz});
    rs = Math.max(sA.t, sB.t) + 4000;
    if(r < ROUNDS && H.now() < rs) return {gap:true, next:rs, tot, rounds};
  }
  return {over:true, tot, rounds, winner: tot.A > tot.B ? 'A' : tot.B > tot.A ? 'B' : null};
}
H.flagsTest = {gen, timeline: (...a) => timeline(...a)};

H.register({
  id:'flags', sec:'exile', cat:'speed', name:'만국기', blurb:'등장했던 국기 기억',
  rules:[
    '여러 국기가 차례로 지나가요. 잘 기억해 두세요.',
    '이어서 나오는 후보 중에서 앞서 등장했던 국기를 골라요.',
    '여러 라운드의 정답 수 합계가 많은 쪽이 승리해요.',
    '집 규칙: 한 라운드에 국기 6개를 1.5초씩 보여 주고 3문제(4지선다)를 내요. 4라운드, 총 12문제예요. 비슷한 모양의 국기가 함정으로 나와요.'
  ],
  render(ctx){
    const tl = timeline(ctx), L = ctx.L, out = [];
    if(!tl) return H.readyPanel(ctx, '준비를 누르면 3초 뒤 국기가 지나가기 시작해요.');
    out.push(H.scoreBar(ctx, tl.tot, tl.over ? '끝' : tl.r ? `${tl.r} / ${ROUNDS} 라운드` : ''));
    if(tl.over){ out.push(H.result(ctx, tl.winner, `정답 나 ${tl.tot[ctx.my]} : 상대 ${tl.tot[ctx.op]} (총 ${ROUNDS * QN}문제)`)); return out; }
    if(tl.gap){ const lr = tl.rounds[tl.rounds.length - 1]; out.push(H.panel(h('h2', {}, `${lr.r}라운드: 나 ${lr.res[ctx.my]} · 상대 ${lr.res[ctx.op]}`), h('p', {class:'muted'}, '다음 라운드까지 ', H.timer(tl.next)))); return out; }
    const now = H.now();
    if(now < tl.rs){ out.push(H.panel(h('h2', {}, '곧 시작'), H.timer(tl.rs))); return out; }
    if(now < tl.qs){
      const k = Math.floor((now - tl.rs) / STEP);
      out.push(H.panel(h('h2', {}, `${k + 1} / ${SHOWN}`), h('div', {class:'fl-big'}, flag(tl.pz.shown[k]))));
      if(!L.anim || L.anim.k !== `${tl.r}-${k}`){ L.anim = {k:`${tl.r}-${k}`}; setTimeout(ctx.render, tl.rs + (k + 1) * STEP - now + 20); }
      return out;
    }
    const r = tl.r;
    if(vSub(ctx.me.sub && ctx.me.sub[r])){ out.push(H.panel(h('h2', {}, '제출했어요'), h('p', {class:'muted'}, '상대가 답하면 다음 라운드로 넘어가요.'))); return out; }
    const ak = 'a' + r; L[ak] = L[ak] || Array(QN).fill(null);
    tl.pz.qs.forEach((q, qi) => out.push(H.panel(h('h2', {}, `${qi + 1}. 앞에서 나온 국기는?`), h('div', {class:'fl-opts'}, ...q.opts.map((o, oi) => h('button', {type:'button', class:'fl-opt' + (L[ak][qi] === oi ? ' sel' : ''), 'aria-label':`${oi + 1}번 보기`, onclick: () => { L[ak][qi] = oi; ctx.render(); }}, flag(o)))))));
    out.push(H.btn('답 제출', () => ctx.write({sub: {[r]: {a:[...L[ak]], t:H.now()}}}), '', L[ak].some(x => x == null)));
    return out;
  }
});
})();
