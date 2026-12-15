# Firebase App Check (계획·비활성 기본)

은혜로운 예배 본 앱은 **Auth REST + RTDB REST**와 정적보내기(`out/`)를 씁니다.
App Check는 남용 클라이언트 완화에 도움이 되지만, 콘솔·제공자 설정 전에는 **켜지 않습니다**.

## 현재 코드

- `lib/app-check.ts` — 사이트 키 유무만 보고, 없으면 헤더를 붙이지 않음(no-op).
- 환경 변수 이름(값 금지): `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` (공개 사이트 키).

## 켜는 순서(운영)

1. Firebase 콘솔 → App Check에서 앱 등록.
2. 웹: reCAPTCHA v3 / Enterprise 사이트 키.
3. iOS(Capacitor): DeviceCheck 또는 App Attest.
4. RTDB·Auth에 App Check enforcement를 **단계적으로** 적용(먼저 Monitor만).
5. 클라이언트에서 토큰을 받아 REST 호출에 `X-Firebase-AppCheck` 헤더 연결(`appCheckHeaders()` 확장).

Electron 패키지는 웹 제공자와 별도 검토가 필요합니다. 강제(enforcement) 전에 데스크톱·크롬 폴백·iOS 리모컨을 모두 스모크하세요.

## 하지 말 것

- 서버 비밀·App Check debug 토큰을 `NEXT_PUBLIC_`이나 저장소에 넣지 말 것.
- `live-interpret` / `cheil` / `jifc` 경로와 무관하게 church만 대상으로 할 것.
