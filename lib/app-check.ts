/**
 * Firebase App Check 안내·훅(기본 비활성).
 *
 * 정적보내기 + Auth REST + RTDB REST 구조라서, App Check를 켜려면
 * Firebase 콘솔에서 제공자(웹: reCAPTCHA v3 / Enterprise, iOS: DeviceCheck/App Attest)를
 * 등록한 뒤, REST 호출에 `X-Firebase-AppCheck` 헤더를 붙여야 한다.
 * 콘솔·키·제공자 설정 전에는 아무 것도 하지 않는다(배포 회귀 없음).
 *
 * 환경 변수 이름만 예약: `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY`
 * (값은 공개 사이트 키; 비밀 서버 키는 쓰지 않음).
 */

export function appCheckSiteKeyConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY?.trim());
}

/**
 * 향후 App Check 토큰을 REST 헤더로 붙일 때 사용.
 * 사이트 키가 없거나 토큰 교환이 준비되지 않으면 빈 객체(호출부 no-op).
 */
export async function appCheckHeaders(): Promise<Record<string, string>> {
  if (!appCheckSiteKeyConfigured()) return {};
  // 제공자 SDK·토큰 교환은 콘솔 설정 후 P2에서 연결. 지금은 헤더를 붙이지 않음.
  return {};
}
