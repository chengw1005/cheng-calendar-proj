"use client";

import Link from "next/link";

import { useI18n } from "@/lib/i18n-context";

export function LayoutShell({ children }: { children: React.ReactNode }) {
  const { locale, setLocale, t } = useI18n();

  function toggleLocale() {
    setLocale(locale === "en" ? "zh" : "en");
  }

  return (
    <div className="container">
      <header className="topBar">
        <button
          type="button"
          className="secondary"
          style={{ fontSize: "0.8rem", padding: "0.35rem 0.7rem", marginRight: "auto" }}
          onClick={toggleLocale}
        >
          {locale === "en" ? "中文" : "EN"}
        </button>
      </header>

      {children}

      <nav className="card bottomNav" style={{ marginTop: "1rem" }}>
        <Link href="/calendar">{t("nav.calendar")}</Link>
        <Link href="/activities">{t("nav.activities")}</Link>
        <Link href="/search">{t("nav.search")}</Link>
        <Link href="/stats">{t("nav.stats")}</Link>
      </nav>
    </div>
  );
}
