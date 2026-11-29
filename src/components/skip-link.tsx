"use client";

import { useLang } from "@/lib/i18n";

export function SkipLink() {
  const { t } = useLang();
  return (
    <a href="#main-content" className="skip-link">
      {t.header.skip}
    </a>
  );
}
