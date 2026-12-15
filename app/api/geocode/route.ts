// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) 2026 은혜로운 예배

import { NextResponse } from "next/server";
import { geocodeAddressOnServer, ServerGeocodeError } from "@/lib/geocode-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 서버 전용 지오코딩. `NEXT_SERVER=1`(npm run start:server)에서만 동작한다.
 * 정적보내기(out/) 빌드에서는 scripts/run-static-export.mjs 가 이 폴더를 잠시 치운다.
 *
 * 본문: `{ "address": "서울..." }`
 * 응답: `{ lat, lng, displayName, provider }`
 */
export async function POST(request: Request) {
  let address = "";
  try {
    const body = (await request.json()) as { address?: unknown };
    address = String(body?.address ?? "").trim();
  } catch {
    return NextResponse.json({ error: "empty", message: "주소를 입력해 주세요." }, { status: 400 });
  }

  try {
    const result = await geocodeAddressOnServer(address);
    return NextResponse.json(result);
  } catch (reason) {
    if (reason instanceof ServerGeocodeError) {
      const status = reason.code === "empty" ? 400 : reason.code === "not_found" ? 404 : reason.code === "denied" ? 403 : 502;
      return NextResponse.json({ error: reason.code, message: reason.message }, { status });
    }
    return NextResponse.json({ error: "network", message: "주소 검색에 실패했습니다." }, { status: 502 });
  }
}
