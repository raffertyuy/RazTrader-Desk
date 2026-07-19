"use client";

import { Binoculars, BriefcaseBusiness, FileUp, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import styles from "./desktop-shell.module.css";

function primaryDestination(pathname: string): "watchlist" | "portfolio" | "import" {
  if (pathname === "/portfolio/import" || pathname.startsWith("/portfolio/import/")) {
    return "import";
  }
  return pathname === "/portfolio" || pathname.startsWith("/portfolio/")
    ? "portfolio"
    : "watchlist";
}

export function DesktopNavigation() {
  const pathname = usePathname();
  const active = primaryDestination(pathname);

  return (
    <nav className={styles.navigation} aria-label="Primary workspace" data-workspace-navigation="">
      <div className={styles.brand}>
        <span className={styles.brandMark} aria-hidden="true">
          R
        </span>
        <span>
          <strong>RazTrader Desk</strong>
          <small>
            <LockKeyhole size={11} aria-hidden="true" /> Local workspace
          </small>
        </span>
      </div>

      <div className={styles.primaryLinks}>
        <Link href="/watchlist" aria-current={active === "watchlist" ? "page" : undefined}>
          <Binoculars size={17} aria-hidden="true" />
          <span>Watchlist</span>
        </Link>
        <Link href="/portfolio" aria-current={active === "portfolio" ? "page" : undefined}>
          <BriefcaseBusiness size={17} aria-hidden="true" />
          <span>Portfolio</span>
        </Link>
        <Link href="/portfolio/import" aria-current={active === "import" ? "page" : undefined}>
          <FileUp size={17} aria-hidden="true" />
          <span>Import</span>
        </Link>
      </div>
    </nav>
  );
}
