// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) 2026 은혜로운 예배

import { desktopApi } from "./desktop-api";

/** 웹(브라우저·Capacitor)은 localStorage 폴백. Electron은 safeStorage 암호문. */
export const SESSION_STORAGE_NOTE =
  "웹·Capacitor는 localStorage에 세션을 둡니다. Electron 데스크톱은 OS 키체인 계열(safeStorage)로 암호화해 userData에 둡니다.";

export async function readSecureSessionRaw(key: string): Promise<string | null> {
  const desktop = desktopApi();
  if (desktop?.secureGet) {
    try {
      const value = await desktop.secureGet(key);
      if (typeof value === "string" && value) return value;
    } catch {
      // 데스크톱 암호 저장 실패 시 웹 폴백
    }
  }
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function writeSecureSessionRaw(key: string, value: string): Promise<void> {
  const desktop = desktopApi();
  if (desktop?.secureSet) {
    try {
      await desktop.secureSet(key, value);
      if (typeof localStorage !== "undefined") {
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
      }
      return;
    } catch {
      // 폴백
    }
  }
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(key, value);
}

export async function clearSecureSessionRaw(key: string): Promise<void> {
  const desktop = desktopApi();
  if (desktop?.secureRemove) {
    try {
      await desktop.secureRemove(key);
    } catch {
      /* ignore */
    }
  }
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}
