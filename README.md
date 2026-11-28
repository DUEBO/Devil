# 데블스플랜 게임

두 사람이 각자 폰으로 같은 링크를 열고, 방 코드로 들어와 23가지 두뇌 게임을 실시간으로 대결하는 웹 앱이에요.

- 실행: GitHub Pages 주소를 폰 브라우저로 열기
- 실시간 저장: Firebase Firestore + 익명 로그인 (`firebase-config.js`, `firestore.rules`)
- 구조: `core.js`(방·동기화·공통 화면), `games/*.js`(게임별 규칙), `fb.js`(Firebase 연결)
