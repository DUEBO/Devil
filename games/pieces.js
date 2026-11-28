(() => {
const H = HUB, h = H.h, P = H.poly;
function gen(seed, p){
  const size = [12, 16, 20][p - 1] || 20;
  for(let t = 0; t < 80; t++){
    const r = H.makeRng(seed + '|' + t);
    const region = P.norm(P.grow(r, size, [0, 0], ([x, y]) => Math.abs(x) <= 3 && Math.abs(y) <= 3));
    if(region.length !== size) continue;
    const parts = P.partition(r, region, 3, 5);
    if(!parts || parts.some(q => q.length < 3)) continue;
    const pieces = r.shuffle(parts).map(q => P.rotN(q, r.int(4)));
    const W = Math.max(...region.map(c => c[0])) + 1, Hh = Math.max(...region.map(c => c[1])) + 1;
    return {region, pieces, W, Hh};
  }
  return null;
}
H.piecesTest = {gen};

H.register({
  id:'pieces', sec:'exile', cat:'speed', name:'피스 퍼즐', blurb:'조각으로 목표 모양 재현',
  rules:[
    '목표 모양과 똑같은 조각 세트를 두 사람이 받아요. 조각을 회전·조합해 목표 모양을 빈틈없이 채워요.',
    '먼저 정확히 완성한 사람이 그 문제를 가져가요.',
    '집 규칙: 방송의 입체 조각 대신 평면 조각(3~5칸)으로 바꿨어요. 뒤집기 없이 회전만 돼요. 3문제 중 2문제 먼저.'
  ],
  render(ctx){
    const sp = H.speed(ctx, {target:2, maxP:3}), out = [];
    if(sp.phase === 'ready') return H.readyPanel(ctx, '준비를 누르면 3초 뒤 첫 퍼즐이 나와요.');
    out.push(...H.speedTop(ctx, sp));
    if(sp.phase === 'over'){ out.push(H.result(ctx, sp.winner, `문제 ${sp.score[ctx.my]} : ${sp.score[ctx.op]}`)); return out; }
    if(sp.phase === 'countdown'){ out.push(H.speedCountdown(ctx, sp)); return out; }
    const L = ctx.L, p = sp.p, pz = L['pz' + p] || (L['pz' + p] = gen(`${ctx.code}|pieces|${ctx.m}|${p}`, p));
    if(ctx.me.done && ctx.me.done[p]){ out.push(H.panel(h('h2', {}, '완성! 상대 결과를 기다려요'))); return out; }
    if(!pz){ out.push(H.panel(h('p', {}, '퍼즐을 만들지 못했어요. 포기를 눌러 다음 문제로 넘어가 주세요.')), H.btn('포기', () => ctx.write({gu: {[p]: H.now()}}), 'ghost')); return out; }
    const st = L['st' + p] || (L['st' + p] = {placed:{}, rot:{}, sel:0});
    const b = P.board({W:pz.W, Hh:pz.Hh, cells:pz.region, pieces:pz.pieces, st, cell:36, label:'목표 모양', onChange: err => {
      if(P.board({W:pz.W, Hh:pz.Hh, cells:pz.region, pieces:pz.pieces, st, onChange(){}}).placedAll && !L['sent' + p]){ L['sent' + p] = 1; ctx.write({done: {[p]: H.now()}}); }
      ctx.msg(err || '', err ? 'err' : '');
    }});
    out.push(H.panel(h('h2', {}, `조각 ${pz.pieces.length}개로 회색 칸을 모두 채우세요`), H.note(ctx.opp.gu && ctx.opp.gu[p] ? '상대는 이 문제를 포기했어요.' : '')), ...b.nodes);
    out.push(H.btn('이 문제 포기', () => ctx.write({gu: {[p]: H.now()}}), 'ghost sm', !!(ctx.me.gu && ctx.me.gu[p])));
    return out;
  }
});
})();
