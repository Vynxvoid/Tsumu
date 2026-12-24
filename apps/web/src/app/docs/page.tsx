import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/site-shell";
import { DocsShell } from "@/components/docs/docs-shell";
import { canonicalAlternates } from "@/lib/site";
import styles from "@/components/docs/docs.module.css";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Documentation for Tsumu will be updated shortly.",
  ...canonicalAlternates("/docs"),
};

export default function DocsPage() {
  return (
    <SiteShell>
      <DocsShell>
        <section id="overview" className={styles.docSection}>
          <header className={styles.docHeader}>
            <h1 className={styles.docTitle}>Documentation</h1>
            <p className={styles.docLead}>Docs will be updated shortly.</p>
          </header>
        </section>
      </DocsShell>
    </SiteShell>
  );
}
