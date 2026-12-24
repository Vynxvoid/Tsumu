import Link from "next/link";
import { TsumuMark } from "@/components/ui/icons";
import { GlyphArt } from "@/components/ui/glyph-art";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__ascii-wrap">
        <div className="site-footer__ascii">
          <GlyphArt variant="wordmark" ariaLabel="Interactive ASCII Tsumu wordmark" />
        </div>
      </div>
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Link className="wordmark" href="/" aria-label="Tsumu home">
            <TsumuMark />
            <span>Tsumu</span>
          </Link>
          <p>A registry for discovering Agent Skills metadata, sources, and versions.</p>
        </div>
        <nav className="site-footer__nav" aria-label="Footer">
          <Link href="/explore">Explore skills</Link>
          <Link href="/docs">API reference</Link>
          <a href="/api/openapi.json">OpenAPI JSON</a>
        </nav>
        <p className="site-footer__license">Open source under Apache 2.0.</p>
      </div>
    </footer>
  );
}
