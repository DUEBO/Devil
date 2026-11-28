(() => {
const H = HUB, h = H.h, S = H.S;
function gen(seed, p){
  const r = H.makeRng(seed), n = p === 1 ? 3 : 4, maxH = p === 1 ? 3 : 4;
  const hg = Array.from({length:n}, () => Array(n).fill(0));
  for(let i = n - 1; i >= 0; i--) for(let j = n - 1; j >= 0; j--){
    const near = (i + j) / (2 * n - 2);
    const raw = r.next() < 0.15 + 0.3 * near ? 0 : r.range(1, Math.max(1, Math.round(maxH * (1 - 0.5 * near))));
    hg[i][j] = Math.min(maxH, Math.max(raw, i + 1 < n ? hg[i + 1][j] : 0, j + 1 < n ? hg[i][j + 1] : 0));
  }
  let total = 0; hg.forEach(row => row.forEach(v => total += v));
  return {n, hg, total};
}
function draw(pz){
  const s = 26, c = s * 0.866, d = s * 0.5, n = pz.n, maxH = 5;
  const P = (x, y, z) => [(x - y) * c, (x + y) * d - z * s];
  const minX = -n * c - 4, maxX = n * c + 4, minY = -maxH * s - 4, maxY = 2 * n * d + 4;
  const svg = S('svg', {viewBox:`${minX} ${minY} ${maxX - minX} ${maxY - minY}`, class:'boardsvg', role:'img', 'aria-label':'쌓인 정육면체'});
  const poly = (pts, fill) => svg.append(S('polygon', {points: pts.map(p => P(...p).join(',')).join(' '), fill, stroke:'#0f141b', 'stroke-width':1.2, 'stroke-linejoin':'round'}));
  const cubes = []; for(let i = 0; i < n; i++) for(let j = 0; j < n; j++) for(let z = 0; z < pz.hg[i][j]; z++) cubes.push([i, j, z]);
  cubes.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[2] - b[2]);
  for(let i = 0; i <= n; i++){ svg.append(S('line', {x1:P(i, 0, 0)[0], y1:P(i, 0, 0)[1], x2:P(i, n, 0)[0], y2:P(i, n, 0)[1], stroke:'var(--line)'})); svg.append(S('line', {x1:P(0, i, 0)[0], y1:P(0, i, 0)[1], x2:P(n, i, 0)[0], y2:P(n, i, 0)[1], stroke:'var(--line)'})); }
  cubes.forEach(([i, j, z]) => {
    poly([[i + 1, j, z], [i + 1, j + 1, z], [i + 1, j + 1, z + 1], [i + 1, j, z + 1]], '#5b8fd6');
    poly([[i, j + 1, z], [i + 1, j + 1, z], [i + 1, j + 1, z + 1], [i, j + 1, z + 1]], '#3e6bb0');
    poly([[i, j, z + 1], [i + 1, j, z + 1], [i + 1, j + 1, z + 1], [i, j + 1, z + 1]], '#a9c8f2');
  });
  return svg;
}
H.cubesTest = {gen};

H.register({
  id:'cubes', sec:'main', cat:'speed', name:'큐브 세기', blurb:'입체 큐브 총개수 계산',
  rules:[
    '쌓인 정육면체 그림을 보고 보이는 큐브와 가려진 큐브를 모두 세요.',
    '먼저 정확한 개수를 맞힌 사람이 그 문제를 가져가요. 틀리면 20초 동안 다시 답할 수 없어요.',
    '집 규칙: 큐브는 공중에 뜨지 않고, 뒤쪽 기둥이 앞쪽보다 낮지 않아서 답이 하나로 정해져요. 3문제 중 2문제 먼저.'
  ],
  render(ctx){
    const sp = H.speed(ctx, {target:2, maxP:3}), out = [];
    if(sp.phase === 'ready') return H.readyPanel(ctx, '준비를 누르면 3초 뒤 첫 그림이 나와요.');
    out.push(...H.speedTop(ctx, sp));
    if(sp.phase === 'over'){ out.push(H.result(ctx, sp.winner, `문제 ${sp.score[ctx.my]} : ${sp.score[ctx.op]}`)); return out; }
    if(sp.phase === 'countdown'){ out.push(H.speedCountdown(ctx, sp)); return out; }
    const L = ctx.L, p = sp.p, pz = L['pz' + p] || (L['pz' + p] = gen(`${ctx.code}|cubes|${ctx.m}|${p}`, p));
    if(ctx.me.done && ctx.me.done[p]){ out.push(H.panel(h('h2', {}, '정답! 상대 결과를 기다려요'))); return out; }
    const locked = L.lock && H.now() < L.lock;
    const inp = h('input', {type:'number', class:'num', id:'cb-ans', inputmode:'numeric', min:'0', 'aria-label':'큐브 개수', disabled: locked}); inp.value = L.v ?? ''; inp.addEventListener('input', () => L.v = inp.value);
    const submit = () => { const v = parseInt(L.v, 10); if(!H.isInt(v)) return; if(v === pz.total){ L.v = ''; ctx.write({done: {[p]: H.now()}}); } else { L.lock = H.now() + 20000; L.v = ''; ctx.msg(`${v}개는 아니에요. 20초 뒤 다시 답할 수 있어요.`, 'err'); } };
    inp.addEventListener('keydown', e => { if(e.key === 'Enter') submit(); });
    out.push(H.panel(h('h2', {}, '큐브는 모두 몇 개일까요?'), H.row(inp, h('span', {}, '개'), H.btn('답하기', submit, '', locked), locked ? h('span', {class:'muted small'}, '잠김 ', H.timer(L.lock)) : null)));
    out.push(h('div', {class:'panel'}, draw(pz)));
    return out;
  }
});
})();
