// Firebase backend: provides the same `claude.use('db' | 'user')` surface the game core expects,
// backed by Cloud Firestore with anonymous sign-in (each phone gets its own id, no account needed).
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
const ORDER = ['mpoker','cubes','rects','lawn','abingo','hword','hitstay','wallgo','grad','tower','heavy13','piggy','pieces','diff','scode','fence','sym','flags','omok','magic','cjanggi','clink','eq'];
const app = document.getElementById('app');
const fail = (title, body) => { app.innerHTML = ''; const p = document.createElement('div'); p.className = 'panel'; const h = document.createElement('h2'); h.textContent = title; const t = document.createElement('p'); t.className = 'muted'; t.textContent = body; p.append(h, t); app.append(p); };

// Firestore cannot store an array directly inside another array; wrap inner arrays on the way in and unwrap on the way out.
const enc = v => Array.isArray(v) ? v.map(x => Array.isArray(x) ? {__a: enc(x)} : enc(x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) : v;
const dec = v => Array.isArray(v) ? v.map(dec) : v && typeof v === 'object' ? (Object.keys(v).length === 1 && Array.isArray(v.__a) ? dec(v.__a) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v;
const errCode = e => ({code: e && e.code === 'permission-denied' ? 'invalid_argument' : 'unavailable', message: String(e && e.message)});

(async () => {
  const cfg = window.FIREBASE_CONFIG;
  if(!cfg || !cfg.projectId || /붙여넣/.test(cfg.projectId)){ fail('Firebase 설정이 필요해요', 'firebase-config.js 파일에 Firebase 프로젝트 설정값을 붙여넣어 주세요.'); return; }
  let A, F, Au;
  try{
    [A, Au, F] = await Promise.all([import(SDK + '/firebase-app.js'), import(SDK + '/firebase-auth.js'), import(SDK + '/firebase-firestore.js')]);
  }catch(e){ fail('연결 도구를 불러오지 못했어요', '인터넷 연결을 확인하고 새로고침해 주세요.'); return; }
  const fbApp = A.initializeApp(cfg);
  const auth = Au.getAuth(fbApp);
  const fs = F.initializeFirestore(fbApp, {ignoreUndefinedProperties: true});
  if(window.FIREBASE_EMULATOR){ F.connectFirestoreEmulator(fs, '127.0.0.1', window.FIREBASE_EMULATOR.firestore); Au.connectAuthEmulator(auth, 'http://127.0.0.1:' + window.FIREBASE_EMULATOR.auth, {disableWarnings: true}); }
  let uid;
  try{ uid = (await Au.signInAnonymously(auth)).user.uid; }
  catch(e){ fail('익명 로그인이 꺼져 있어요', 'Firebase 콘솔 → Authentication → 로그인 방법에서 "익명"을 사용 설정해 주세요.'); return; }

  const wrapDoc = s => ({id: s.id, exists: s.exists(), data: () => s.exists() ? dec(s.data()) : undefined, metadata: {fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites}});
  const docRef = p => {
    const ref = F.doc(fs, p);
    return {
      path: p, id: ref.id,
      get: async () => { try{ return wrapDoc(await F.getDoc(ref)); }catch(e){ throw errCode(e); } },
      set: async d => { try{ await F.setDoc(ref, enc(d)); }catch(e){ throw errCode(e); } },
      update: async d => { try{ await F.setDoc(ref, enc(d), {merge: true}); }catch(e){ throw errCode(e); } },
      onSnapshot: (next, err) => F.onSnapshot(ref, s => next(wrapDoc(s)), e => err && err(errCode(e))),
      collection: sub => colRef(p + '/' + sub)
    };
  };
  const colRef = p => {
    const ref = F.collection(fs, p);
    return {
      path: p, doc: id => docRef(p + '/' + id),
      onSnapshot: (next, err) => F.onSnapshot(ref, qs => next({docs: qs.docs.map(wrapDoc), size: qs.size, empty: qs.empty, docChanges: () => [], metadata: {fromCache: qs.metadata.fromCache}}), e => err && err(errCode(e)))
    };
  };
  const db = {doc: docRef, collection: colRef};
  const user = {id: async () => uid, can: async () => true, isOwner: async () => false, canEdit: async () => false};
  window.claude = {use: async n => n === 'db' ? db : n === 'user' ? user : null};
  HUB.games.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  HUB.boot();
})();
