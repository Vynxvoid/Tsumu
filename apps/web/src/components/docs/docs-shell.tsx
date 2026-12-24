"use client";

import { useEffect, useState, type ReactNode } from "react";
import { DOC_NAV_GROUPS, DOC_TOC_ITEMS } from "@/lib/docs-content";
import styles from "./docs.module.css";

export function DocsShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>("overview");

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash) setActiveId(hash);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  return (
    <div className={styles.docsPage}>
      <div className={styles.layout}>
        <aside className={styles.sidebar} aria-label="Documentation navigation">
          <button
            type="button"
            className={styles.mobileToggle}
            aria-expanded={menuOpen}
            aria-controls="docs-sidebar-nav"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span>Menu</span>
            <span aria-hidden="true">{menuOpen ? "[-]" : "[+]"}</span>
          </button>

          <nav
            id="docs-sidebar-nav"
            className={`${styles.sidebarInner} ${menuOpen ? "" : styles.sidebarCollapsed}`}
            aria-label="Documentation sections"
          >
            <div className={styles.versionCard}>
              <span className={styles.versionBadge} aria-hidden="true">
                v1
              </span>
              <div className={styles.versionMeta}>
                <span className={styles.versionTitle}>Tsumu Registry</span>
                <span className={styles.versionSub}>Phase 1 · v0.1.0</span>
              </div>
            </div>

            {DOC_NAV_GROUPS.map((group) => (
              <div key={group.title} className={styles.navGroup}>
                <h2 className={styles.navGroupTitle}>{group.title}</h2>
                <ul className={styles.navList}>
                  {group.items.map((item) => {
                    const isActive = !item.external && activeId === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={item.href}
                          className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                          aria-current={isActive ? "true" : undefined}
                          onClick={() => {
                            if (!item.external) setActiveId(item.id);
                            setMenuOpen(false);
                          }}
                        >
                          <span>{item.label}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        <article className={styles.content}>
          <div className={styles.article}>{children}</div>
        </article>

        <aside className={styles.toc} aria-label="On this page">
          <div className={styles.tocInner}>
            <div>
              <h2 className={styles.tocTitle}>On this page</h2>
              <ul className={styles.tocList}>
                {DOC_TOC_ITEMS.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className={`${styles.tocLink} ${activeId === item.id ? styles.tocLinkActive : ""}`}
                      onClick={() => setActiveId(item.id)}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className={styles.tocActions}>
              <a className={styles.tocActionLink} href="/api/openapi.json">
                OpenAPI JSON
              </a>
              <a
                className={styles.tocActionLink}
                href="https://github.com/Vynxvoid/Tsumu"
                target="_blank"
                rel="noopener noreferrer"
              >
                Edit this page on GitHub
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
