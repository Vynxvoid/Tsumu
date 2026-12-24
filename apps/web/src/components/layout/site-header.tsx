import Link from "next/link";
import { ThemeControl } from "@/components/theme/theme-control";
import { TsumuMark } from "@/components/ui/icons";

export function SkipLink() {
  return (
    <a className="skip-link" href="#main">
      Skip to content
    </a>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="wordmark" href="/" aria-label="Tsumu home">
          <TsumuMark />
          <span>Tsumu</span>
        </Link>
        <nav className="site-nav" aria-label="Primary">
          <Link href="/explore">Explore</Link>
          <Link href="/docs">API docs</Link>
        </nav>
        <ThemeControl />
      </div>
    </header>
  );
}
