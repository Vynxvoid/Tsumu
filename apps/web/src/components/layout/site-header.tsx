import Link from "next/link";
import { ThemeControl } from "@/components/theme/theme-control";
import { GitHubIcon, TsumuMark } from "@/components/ui/icons";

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
        <div className="site-header__left">
          <Link className="wordmark" href="/" aria-label="Tsumu home">
            <TsumuMark />
            <span>Tsumu</span>
          </Link>
          <nav
            className="site-nav"
            aria-label="Primary navigation"
            itemScope
            itemType="https://schema.org/SiteNavigationElement"
          >
            <Link href="/docs#mcp" itemProp="url">
              <span itemProp="name">Connect MCP</span>
            </Link>
            <Link href="/explore" itemProp="url">
              <span itemProp="name">Explore</span>
            </Link>
            <Link href="/docs" itemProp="url">
              <span itemProp="name">Docs</span>
            </Link>
          </nav>
        </div>
        <div className="site-header__right">
          <ThemeControl />
          <a
            className="site-header__github"
            href="https://github.com/Vynxvoid/Tsumu"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Tsumu source code on GitHub"
          >
            <GitHubIcon />
            <span className="site-header__github-label">GitHub</span>
          </a>
        </div>
      </div>
    </header>
  );
}
