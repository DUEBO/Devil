(() => {
const H = HUB, h = H.h;
const norm = s => String(s || '').replace(/\s+/g, '').toLowerCase();
const vWord = s => typeof s === 'string' && s.trim().length >= 1 && s.trim().length <= 20;
function half(D, k, setter){
  const g = H.other(setter);
  const sd = (D[setter].hw && D[setter].hw[k]) || {}, gd = (D[g].hw && D[g].hw[k]) || {};
  const pts = {A:0, B:0}, reveals = [];
  if(!vWord(sd.secret)) return {stage:'secret', setter, g, pts, reveals};
  for(let s = 1; s <= 3; s++){
    const st = sd.st && sd.st[s];
    if(!st || !Array.isArray(st.hints) || !st.res) return {stage:'hints', s, setter, g, pts, reveals, secret:sd.secret};
    const r = st.res;
    if(r.end === 'close'){ pts[g] += 1; return {done:true, why:`힌트가 정답과 너무 가까웠어요 (${r.top}%)`, setter, g, pts, reveals, secret:sd.secret}; }
    if(r.end === 'weak'){ pts[g] += 1; return {done:true, why:`가장 가까운 힌트도 너무 멀었어요 (${r.top}%)`, setter, g, pts, reveals, secret:sd.secret}; }
    reveals.push({s, w:r.reveal, sc:r.top, manual:!!r.manual});
    const guess = gd.g && gd.g[s];
    if(!vWord(guess)) return {stage:'guess', s, setter, g, pts, reveals, secret:sd.secret};
    reveals[reveals.length - 1].guess = guess;
    if(norm(guess) === norm(sd.secret)){ pts[g] += 1; return {done:true, why:`${s}차에서 맞혔어요`, setter, g, pts, reveals, secret:sd.secret}; }
    pts[setter] += s;
  }
  return {done:true, why:'3차까지 버텼어요', setter, g, pts, reveals, secret:sd.secret};
}
function match(m, D){
  const first = m % 2 === 1 ? 'A' : 'B', total = {A:0, B:0}, halves = [];
  for(let k = 1; k <= 2; k++){
    const setter = k === 1 ? first : H.other(first), r = half(D, k, setter);
    if(!r.done) return {k, cur:r, total, halves};
    total.A += r.pts.A; total.B += r.pts.B; halves.push(r);
  }
  return {over:true, total, halves, winner: total.A > total.B ? 'A' : total.B > total.A ? 'B' : null};
}
H.hwTest = {match};

async function scoreHints(ctx, secret, hints){
  const prompt = `너는 한국어 단어의 의미 유사도를 매기는 채점기야.\n비밀 단어: "${secret}"\n힌트 단어 목록(JSON): ${JSON.stringify(hints)}\n각 힌트가 비밀 단어와 의미상 얼마나 가까운지 0부터 100 사이 정수로 매겨. 100은 같은 뜻이나 사실상 같은 단어, 95 이상은 정답을 거의 그대로 말한 수준, 50 안팎은 분명히 관련 있음, 20 이하는 거의 무관이야.\n다른 말 없이 JSON만 답해. 형식: {"scores":[숫자, ...]} (힌트 순서 그대로, 개수도 같게)`;
  const r = await ctx.sample.json(prompt, {modelTier:'quick'});
  const sc = r && Array.isArray(r.scores) ? r.scores.map(v => Math.max(0, Math.min(100, Math.round(Number(v) || 0)))) : null;
  if(!sc || sc.length !== hints.length) throw {code:'invalid_json'};
  return sc;
}

H.register({
  id:'hword', sec:'main', cat:'variant', name:'히든 워드', blurb:'단어 유사도로 추론',
  rules:[
    '출제자는 비밀 명사를 정하고, 한 차례에 한글 명사 힌트를 최대 10개 내요.',
    '힌트 중 정답과 95% 이상 비슷한 것이 있으면 즉시 종료(추리자 1점). 없으면 가장 가까운 힌트 하나만 추리자에게 공개돼요.',
    '추리자는 5분 안에 답해요. 틀리면 최대 3차 힌트까지 진행해요.',
    '추리 성공은 추리자 +1점. 출제자가 버티면 1차 1점, 2차 2점, 3차 3점. 역할을 바꿔 한 번씩 출제해요.',
    '집 규칙: 유사도는 Claude가 0~100으로 매겨요. 가장 가까운 힌트가 30% 미만이면 너무 엉뚱한 힌트로 보고 추리자가 1점을 얻어요.',
    '집 규칙: Claude를 쓸 수 없는 폰이면 출제자가 공개할 힌트를 직접 골라요. 시간 제한(출제 15분, 추리 5분)은 참고용이에요.'
  ],
  render(ctx){
    const mt = match(ctx.m, ctx.docs), L = ctx.L, out = [];
    out.push(H.scoreBar(ctx, mt.total, mt.over ? '끝' : `${mt.k} / 2 출제`));
    mt.halves.forEach((hv, i) => out.push(H.note(`${i + 1}번째 출제: 정답 "${hv.secret}" · ${hv.why}`)));
    if(mt.over){ out.push(H.result(ctx, mt.winner, `총점 나 ${mt.total[ctx.my]} : 상대 ${mt.total[ctx.op]}`)); return out; }
    const c = mt.cur, k = mt.k, iSet = c.setter === ctx.my;
    out.push(H.pill(iSet ? '이번엔 내가 출제자' : '이번엔 내가 추리자', true));
    const revBox = c.reveals.length ? H.panel(h('h2', {}, '공개된 힌트'), ...c.reveals.map(r => h('p', {}, `${r.s}차: `, h('b', {}, r.w), r.manual ? '' : ` (${r.sc}%)`, r.guess ? h('span', {class:'muted'}, ` → 추리 "${r.guess}" 오답`) : ''))) : null;
    const lk = `k${k}`;
    if(c.stage === 'secret'){
      if(iSet){
        const inp = h('input', {id:'hw-secret', placeholder:'예: 등대', maxlength:'20', autocomplete:'off'}); inp.value = L[lk + 's'] || ''; inp.addEventListener('input', () => L[lk + 's'] = inp.value);
        out.push(H.panel(h('h2', {}, '비밀 명사를 정하세요'), inp, H.btn('확정', () => { const v = (L[lk + 's'] || '').trim(); if(!vWord(v)){ ctx.msg('1~20자 명사를 적어 주세요.', 'err'); return; } ctx.write({hw: {[k]: {secret: v}}}); })));
      } else out.push(H.panel(h('h2', {}, '상대가 비밀 단어를 정하는 중이에요')));
      return out;
    }
    if(c.stage === 'hints'){
      const tk = `${lk}t${c.s}`; L[tk] = L[tk] || H.now();
      if(iSet){
        const ta = h('textarea', {id:'hw-hints', rows:'4', placeholder:'쉼표나 줄바꿈으로 구분해 최대 10개', style:{width:'100%', boxSizing:'border-box'}}); ta.value = L[lk + 'h' + c.s] || ''; ta.addEventListener('input', () => L[lk + 'h' + c.s] = ta.value); ta.addEventListener('change', () => ctx.render());
        const words = () => [...new Set((L[lk + 'h' + c.s] || '').split(/[,\n]/).map(s => s.trim()).filter(Boolean))].slice(0, 10);
        const p = H.panel(h('div', {class:'split'}, h('h2', {}, `${c.s}차 힌트 (정답: ${c.secret})`), H.timer(L[tk] + 15 * 60000, 15 * 60000, true)), ta,
          H.note('가장 가까운 힌트 하나만 상대에게 보여요. 95% 이상이면 바로 지고, 30% 미만이어도 져요.'));
        if(L.busy) p.append(h('p', {class:'muted'}, 'Claude가 유사도를 매기는 중…'));
        else if(ctx.sample && !L.noAI) p.append(H.btn('유사도 계산 후 공개', async () => {
          const ws = words(); if(!ws.length){ ctx.msg('힌트를 하나 이상 적어 주세요.', 'err'); return; }
          L.busy = true; ctx.render();
          try{
            const sc = await scoreHints(ctx, c.secret, ws);
            const top = Math.max(...sc), ti = sc.indexOf(top);
            const res = top >= 95 ? {end:'close', top} : top < 30 ? {end:'weak', top} : {reveal: ws[ti], top};
            await ctx.write({hw: {[k]: {st: {[c.s]: {hints: ws, scores: sc, res}}}}});
          }catch(e){
            if(e && (e.code === 'not_granted' || e.code === 'sampling_disabled' || e.code === 'capability_disabled' || e.code === 'capability_removed')) L.noAI = true;
            ctx.msg(e && e.code === 'rate_limited' ? '잠시 뒤 다시 눌러 주세요.' : 'Claude 유사도를 받지 못했어요. 다시 누르거나 직접 고르기를 쓰세요.', 'err');
          }
          L.busy = false; ctx.render();
        }));
        const pickRow = h('div', {class:'row'}, ...words().map(w => H.btn(w, () => ctx.write({hw: {[k]: {st: {[c.s]: {hints: words(), res: {reveal: w, top: 0, manual: true}}}}}}), 'ghost sm')));
        if(ctx.sample && !L.noAI) p.append(h('details', {}, h('summary', {class:'small muted'}, 'Claude 없이 직접 고르기'), H.note('힌트를 적은 뒤 공개할 단어를 누르세요.'), pickRow));
        else p.append(H.note('힌트를 적으면 아래에 단어가 나타나요. 상대에게 공개할 힌트를 직접 고르세요. (정답과 너무 가까운 힌트는 피하는 게 규칙이에요)'), pickRow);
        out.push(p);
      } else out.push(H.panel(h('div', {class:'split'}, h('h2', {}, `상대가 ${c.s}차 힌트를 쓰는 중이에요`), H.timer(L[tk] + 15 * 60000, 15 * 60000))));
      if(revBox) out.push(revBox);
      return out;
    }
    const tk = `${lk}g${c.s}`; L[tk] = L[tk] || H.now();
    if(!iSet){
      const inp = h('input', {id:'hw-guess', placeholder:'정답 단어', maxlength:'20', autocomplete:'off'}); inp.value = L[tk + 'v'] || ''; inp.addEventListener('input', () => L[tk + 'v'] = inp.value);
      out.push(revBox, H.panel(h('div', {class:'split'}, h('h2', {}, `${c.s}차 추리`), H.timer(L[tk] + 5 * 60000, 5 * 60000, true)), inp, H.btn('답하기', () => { const v = (L[tk + 'v'] || '').trim(); if(!vWord(v)){ ctx.msg('단어를 적어 주세요.', 'err'); return; } ctx.write({hw: {[k]: {g: {[c.s]: v}}}}); })));
    } else out.push(revBox, H.panel(h('div', {class:'split'}, h('h2', {}, '상대가 추리하는 중이에요'), H.timer(L[tk] + 5 * 60000, 5 * 60000))));
    return out;
  }
});
})();
