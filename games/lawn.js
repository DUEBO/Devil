(() => {
const H = HUB, h = H.h, P = H.poly;
const SIZES = [3, 4, 6, 7, 9, 11, 13], LIMIT = 5 * 60 * 1000, W = 8, HH = 7;
function gen(ctx){
  if(ctx.L.g) return ctx.L.g;
  const rng = ctx.rand('lawn');
  const all = []; for(let y = 0; y < HH; y++) for(let x = 0; x < W; x++) all.push([x, y]);
  const trees = new Set(); while(trees.size < 6){ const c = rng.pick(all); trees.add(c.join(',')); }
  const cells = all.filter(c => !trees.has(c.join(',')));
  const pieces = SIZES.map(s => P.norm(P.grow(rng, s)));
  return (ctx.L.g = {cells, pieces});
}
H.lawnTest = {gen: c => gen(c)};
const scoreOf = (st, pieces) => H.sum(Object.keys(st.placed).map(i => pieces[+i].length));

H.register({
  id:'lawn', sec:'main', cat:'variant', name:'잔디 깔기', blurb:'타일 배치로 점수 획득',
  rules:[
    '공원 판에 3·4·6·7·9·11·13칸 타일을 작은 번호부터 차례로 놓아요.',
    '회전은 되고 뒤집기·겹치기·판 밖 배치는 안 돼요. 놓은 타일은 번호만큼 점수.',
    '집 규칙: 두 사람이 똑같은 판(나무 6그루가 있는 8×7)과 똑같은 타일로 각자 5분 동안 놓아요. 못 놓을 타일은 건너뛸 수 있어요.',
    '집 규칙: 총점이 높은 쪽 승리, 같으면 먼저 끝낸 쪽이 이겨요.'
  ],
  render(ctx){
    const {cells, pieces} = gen(ctx), L = ctx.L, start = H.startAt(ctx), now = H.now();
    if(!start) return H.readyPanel(ctx, '준비를 누르면 3초 뒤 같은 판과 타일이 주어지고 5분 타이머가 시작돼요.');
    if(now < start) return H.panel(h('h2', {}, '곧 시작해요'), H.timer(start));
    const fA = ctx.docs.A.fin, fB = ctx.docs.B.fin;
    if(H.isNum(fA) && H.isNum(fB)){
      const sA = ctx.docs.A.score || 0, sB = ctx.docs.B.score || 0;
      const w = sA !== sB ? (sA > sB ? 'A' : 'B') : fA !== fB ? (fA < fB ? 'A' : 'B') : null;
      return [H.result(ctx, w, `점수 나 ${ctx.docs[ctx.my].score || 0} · 상대 ${ctx.docs[ctx.op].score || 0}`)];
    }
    if(H.isNum(ctx.me.fin)) return [H.panel(h('h2', {}, `끝냈어요 · ${ctx.me.score}점`), h('p', {class:'muted'}, '상대가 끝나기를 기다리는 중이에요.'), H.timer(start + LIMIT, LIMIT))];
    L.st = L.st || {placed:{}, rot:{}, sel:0}; L.skip = L.skip || []; L.hist = L.hist || [];
    const st = L.st;
    const cur = pieces.findIndex((_, i) => !st.placed[i] && !L.skip.includes(i));
    st.sel = cur >= 0 ? cur : null;
    const before = Object.keys(st.placed).length;
    const b = P.board({W, Hh:HH, cells, pieces, st, cell:34, noRemove:true, only: cur >= 0 ? cur : -1, label:'공원 판', onChange: err => {
      if(Object.keys(st.placed).length > before) L.hist.push({t:'p', i:cur});
      ctx.msg(err || '', err ? 'err' : '');
    }});
    const sc = scoreOf(st, pieces);
    return [
      H.panel(h('div', {class:'split'}, h('h2', {}, cur >= 0 ? `${SIZES[cur]}번 타일을 놓으세요` : '모든 타일을 처리했어요'), H.timer(start + LIMIT, LIMIT, true)),
        H.row(H.pill(`내 점수 ${sc}`, true), H.pill(H.isNum(ctx.opp.fin) ? '상대: 완료' : '상대: 진행 중', H.isNum(ctx.opp.fin)))),
      ...b.nodes,
      H.row(
        cur >= 0 ? H.btn('이 타일 건너뛰기', () => { L.skip.push(cur); L.hist.push({t:'s', i:cur}); ctx.render(); }, 'ghost sm') : null,
        H.btn('되돌리기', () => { const x = L.hist.pop(); if(!x) return; if(x.t === 'p') delete st.placed[x.i]; else L.skip = L.skip.filter(i => i !== x.i); ctx.render(); }, 'ghost sm', !L.hist.length),
        H.btn(`${sc}점으로 끝내기`, () => ctx.write({fin: H.now(), score: sc})))
    ];
  },
  tick(ctx){
    const start = H.startAt(ctx); if(!start || H.isNum(ctx.me.fin) || ctx.L.autoFin) return;
    if(H.now() > start + LIMIT){ ctx.L.autoFin = 1; const g = gen(ctx); ctx.write({fin: H.now(), score: ctx.L.st ? scoreOf(ctx.L.st, g.pieces) : 0}); }
  }
});
})();
