// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) 2026 은혜로운 예배

import Link from "next/link";
import { PRODUCT_NAME } from "@/lib/brand";
import {
  THIRD_PARTY_FOOTER,
  THIRD_PARTY_NOTICE_INTRO,
  THIRD_PARTY_NOTICE_TITLE,
  THIRD_PARTY_OTHER,
  THIRD_PARTY_PACKAGES,
} from "@/lib/third-party-notice";
import { COPYRIGHT_LINES } from "@/lib/copyright";

export default function LicensesPage() {
  return (
    <div className="page max-w-2xl">
      <p className="text-sm font-semibold text-gold">{PRODUCT_NAME}</p>
      <h1 className="mt-1 font-serif text-4xl">{THIRD_PARTY_NOTICE_TITLE}</h1>
      <p className="mt-2 text-muted">{THIRD_PARTY_NOTICE_INTRO}</p>

      <ul className="mt-8 space-y-4 text-sm leading-relaxed">
        {THIRD_PARTY_PACKAGES.map((pkg) => (
          <li key={pkg.name} className="border-b border-black/10 pb-4">
            <p className="font-semibold text-ink">
              {pkg.url ? (
                <a className="underline underline-offset-2" href={pkg.url} target="_blank" rel="noreferrer">
                  {pkg.name}
                </a>
              ) : (
                pkg.name
              )}
            </p>
            <p className="mt-1 text-muted">License: {pkg.license}</p>
            {pkg.note ? <p className="mt-1 text-ink">{pkg.note}</p> : null}
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm leading-relaxed text-ink">{THIRD_PARTY_OTHER}</p>
      <p className="mt-4 text-sm text-muted">{THIRD_PARTY_FOOTER}</p>

      <section className="mt-10 space-y-2">
        <h2 className="font-serif text-2xl">성경·가사 고지</h2>
        {COPYRIGHT_LINES.map((line) => (
          <p key={line} className="text-sm leading-relaxed text-ink">
            {line}
          </p>
        ))}
      </section>

      <p className="mt-10 text-sm">
        <Link className="underline underline-offset-2" href="/settings">
          설정으로
        </Link>
        {" · "}
        <Link className="underline underline-offset-2" href="/login">
          로그인
        </Link>
      </p>
    </div>
  );
}
