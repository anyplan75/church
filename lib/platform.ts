// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) 2026 은혜로운 예배

import { normalizeRoles, type Role } from "./roles";

/**
 * 부트스트랩·호환용 이메일. 인가의 본선은 `church/platform/adminUid`와
 * Firebase Custom Claim `platformAdmin` 이다. 클라이언트·규칙에서 이메일은 최후 폴백.
 */
export const PLATFORM_EMAIL = "anyplan@me.com";

/** Auth Custom Claim 이름(규칙·토큰에서 동일). 콘솔/Admin SDK로 부여. */
export const PLATFORM_ADMIN_CLAIM = "platformAdmin";

const BANNED_IDS = new Set(["live-interpret", "cheil", "jifc", "church"]);

export type Actor = {
  kind: "platform" | "church";
  churchId: string | null;
};

export function isPlatformEmail(email: string): boolean {
  return email.trim().toLowerCase() === PLATFORM_EMAIL;
}

/** ID 토큰 payload에 platformAdmin claim이 있는지(서명 검증 없이 클라이언트 힌트). */
export function idTokenHasPlatformClaim(idToken: string): boolean {
  const part = idToken.split(".")[1];
  if (!part) return false;
  try {
    const base = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base.padEnd(base.length + ((4 - (base.length % 4)) % 4), "=");
    const text = typeof atob === "function" ? atob(padded) : Buffer.from(padded, "base64").toString("utf8");
    const payload = JSON.parse(text) as Record<string, unknown>;
    return payload[PLATFORM_ADMIN_CLAIM] === true;
  } catch {
    return false;
  }
}

/** adminUid 일치·claim·(부트스트랩) 이메일 순으로 플랫폼 여부를 본다. */
export function looksLikePlatformLogin(input: {
  accountId: string;
  email: string;
  idToken: string;
  adminUid: string | null | undefined;
}): boolean {
  if (input.adminUid && input.adminUid === input.accountId) return true;
  if (idTokenHasPlatformClaim(input.idToken)) return true;
  if (!input.adminUid && isPlatformEmail(input.email)) return true;
  return false;
}

export function isChurchId(id: string): boolean {
  return /^c[a-z0-9]{6,16}$/.test(id) && !BANNED_IDS.has(id);
}

export function makeChurchId(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let body = "";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  for (const byte of bytes) body += alphabet[byte % alphabet.length];
  const id = `c${body}`;
  return isChurchId(id) ? id : `c${Date.now().toString(36)}${alphabet[bytes[0] % alphabet.length]}`;
}

export function canAddChurch(actor: Actor): boolean {
  return actor.kind === "platform";
}

export function canSeeChurch(actor: Actor, churchId: string): boolean {
  if (!isChurchId(churchId)) return false;
  if (actor.kind === "platform") return true;
  return actor.churchId === churchId;
}

export function visibleChurchIds(actor: Actor, ids: readonly string[]): string[] {
  return ids.filter((id) => canSeeChurch(actor, id));
}

export function rolesToMap(roles: readonly Role[]): Record<string, true> {
  return Object.fromEntries(normalizeRoles(roles).map((role) => [role, true as const]));
}

export function rolesFromMap(value: unknown): Role[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return normalizeRoles(Object.keys(value as Record<string, unknown>));
}
