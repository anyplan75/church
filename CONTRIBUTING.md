# 기여 안내 (짧은 요약)

은혜로운 예배(`anyplan75/church`)에 손댈 때 아래만 먼저 지킵니다. 전체 규칙은 `AGENTS.md`와 `전체구조안내서.md`에 있습니다.

## 필수

- `live-interpret` / `cheil` / `jifc`는 읽지도 쓰지도 않습니다.
- 비밀 값(키·토큰·서비스계정)은 코드·커밋·문서에 넣지 않습니다. 이름만 적습니다.
- 정적보내기·Electron·Capacitor 번들에 서버 전용 비밀을 넣지 않습니다.
- 성경·가사 전문은 조작 PC 로컬만. Firebase·배포물에 올리지 않습니다.
- 역할 변경 시 `lib/roles.ts`와 `firebase/church.rules.json`을 함께 맞춥니다.

## SPDX·저작권 헤더

신규·실질 수정 소스 파일 맨 위:

```text
// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) <연도> 은혜로운 예배
```

서드파티 고지: 루트 `NOTICE`, `desktop/license.txt`, 앱 `/licenses`. jszip은 MIT로 사용합니다. 전체 트리 일괄 소급은 하지 않아도 됩니다.

## 검사

```bash
npm test
npm run check:deploy   # 배포 env·잔존 검사(환경에 따라)
```

작업이 끝나면 `작업일지.md`·`작업인계.md`를 갱신하고 PR로 `main`에 합칩니다.
