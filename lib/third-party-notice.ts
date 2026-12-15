// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) 2026 은혜로운 예배

/**
 * 앱 안 `/licenses`와 루트 NOTICE가 같은 요약을 쓰게 합니다.
 * 비밀 값·성경/가사 전문은 포함하지 않습니다.
 */
export const THIRD_PARTY_NOTICE_TITLE = "서드파티 라이선스 고지";

export const THIRD_PARTY_NOTICE_INTRO =
  "이 제품은 아래 오픈소스 구성 요소를 포함하거나 빌드에 사용합니다. 비밀 값·성경/가사 전문은 이 고지에 포함되지 않습니다.";

export const THIRD_PARTY_PACKAGES: ReadonlyArray<{
  name: string;
  license: string;
  note?: string;
  url?: string;
}> = [
  {
    name: "jszip",
    license: "MIT OR GPL-3.0-or-later",
    note: "이 프로젝트는 MIT로 사용합니다(GPL 의무 없음).",
    url: "https://github.com/Stuk/jszip",
  },
  {
    name: "cfb",
    license: "Apache-2.0",
    note: "NOTICE·저작권 고지를 유지합니다.",
    url: "https://github.com/SheetJS/js-cfb",
  },
];

export const THIRD_PARTY_OTHER =
  "그 외 주요 직접 의존성(MIT 등 허용 라이선스): next, react, react-dom, electron, electron-builder, ws, @capacitor/core, @capacitor/ios, mammoth, pako, unpdf, bonjour-service.";

export const THIRD_PARTY_FOOTER =
  "설치 프로그램(Windows NSIS) 안내에 요약본이 있습니다: desktop/license.txt. 저장소 루트 NOTICE 파일과 이 화면의 내용이 같습니다.";
