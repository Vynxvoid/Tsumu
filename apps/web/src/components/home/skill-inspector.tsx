"use client";

import { useId, useState } from "react";
import Link from "next/link";
import styles from "./home.module.css";

export interface InspectorSkill {
  canonicalId: string;
  name: string;
  description: string;
  licenseDeclared: string | null;
  versionLabel: string | null;
  isImmutable: boolean;
  providerLabel: string | null;
  refType: string | null;
  refValue: string | null;
  tags: string[];
  rawSkillMarkdown: string;
  curlCommand: string;
  sourceHref: string | null;
  isExampleFixture: boolean;
}

type InspectorTab = "parsed" | "raw" | "curl";

const TAB_ORDER: InspectorTab[] = ["parsed", "raw", "curl"];

export function HomeSkillInspector({ skill }: { skill: InspectorSkill }) {
  const [tab, setTab] = useState<InspectorTab>("parsed");
  const [copied, setCopied] = useState(false);
  const baseId = useId();

  const tabId = (t: InspectorTab) => `${baseId}-tab-${t}`;
  const panelId = (t: InspectorTab) => `${baseId}-panel-${t}`;

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, current: InspectorTab) => {
    const idx = TAB_ORDER.indexOf(current);
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length] ?? "parsed");
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setTab(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length] ?? "parsed");
    }
  };

  async function copyCurl() {
    try {
      await navigator.clipboard.writeText(skill.curlCommand);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      className={styles.sessionWell}
      aria-label={
        skill.isExampleFixture ? "Example SKILL.md session" : `Session for ${skill.canonicalId}`
      }
    >
      <div className={styles.sessionBar}>
        <div className={styles.sessionIdentity}>
          <span className={styles.promptGlyph} aria-hidden="true">
            $
          </span>
          <span className={styles.sessionPath}>tsumu inspect {skill.canonicalId}</span>
        </div>
        <div className={styles.sessionTabs} role="tablist" aria-label="Inspector view">
          <button
            id={tabId("parsed")}
            type="button"
            role="tab"
            aria-selected={tab === "parsed"}
            aria-controls={panelId("parsed")}
            className={`${styles.sessionTab} ${tab === "parsed" ? styles.sessionTabActive : ""}`}
            onClick={() => setTab("parsed")}
            onKeyDown={(e) => onKeyDown(e, "parsed")}
          >
            parsed
          </button>
          <button
            id={tabId("raw")}
            type="button"
            role="tab"
            aria-selected={tab === "raw"}
            aria-controls={panelId("raw")}
            className={`${styles.sessionTab} ${tab === "raw" ? styles.sessionTabActive : ""}`}
            onClick={() => setTab("raw")}
            onKeyDown={(e) => onKeyDown(e, "raw")}
          >
            SKILL.md
          </button>
          <button
            id={tabId("curl")}
            type="button"
            role="tab"
            aria-selected={tab === "curl"}
            aria-controls={panelId("curl")}
            className={`${styles.sessionTab} ${tab === "curl" ? styles.sessionTabActive : ""}`}
            onClick={() => setTab("curl")}
            onKeyDown={(e) => onKeyDown(e, "curl")}
          >
            curl
          </button>
        </div>
      </div>

      <div
        id={panelId("parsed")}
        role="tabpanel"
        aria-labelledby={tabId("parsed")}
        hidden={tab !== "parsed"}
        className={styles.sessionBody}
      >
        <p className={styles.sessionComment}>
          {skill.isExampleFixture ? "# Example fixture (repository file)" : "# Published record"}
        </p>
        <p className={styles.sessionDesc}>{skill.description}</p>
        <dl className={styles.kvList}>
          <div className={styles.kvRow}>
            <dt>license</dt>
            <dd>{skill.licenseDeclared ?? "undeclared"}</dd>
          </div>
          <div className={styles.kvRow}>
            <dt>version</dt>
            <dd>
              {skill.versionLabel
                ? `${skill.versionLabel} (${skill.isImmutable ? "pinned" : "mutable"})`
                : "none"}
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt>source</dt>
            <dd>{skill.providerLabel ?? "unknown"}</dd>
          </div>
          <div className={styles.kvRow}>
            <dt>ref</dt>
            <dd>
              {skill.refValue
                ? `${skill.refType && skill.refType !== "unknown" ? `${skill.refType}:` : ""}${skill.refValue.length > 16 ? skill.refValue.slice(0, 12) : skill.refValue}`
                : "unpinned"}
            </dd>
          </div>
          {skill.tags.length > 0 ? (
            <div className={styles.kvRow}>
              <dt>tags</dt>
              <dd>{skill.tags.slice(0, 4).join(", ")}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div
        id={panelId("raw")}
        role="tabpanel"
        aria-labelledby={tabId("raw")}
        hidden={tab !== "raw"}
        className={styles.sessionCodeWrap}
      >
        <pre className={styles.sessionCode}>
          <code>{skill.rawSkillMarkdown}</code>
        </pre>
      </div>

      <div
        id={panelId("curl")}
        role="tabpanel"
        aria-labelledby={tabId("curl")}
        hidden={tab !== "curl"}
        className={styles.sessionCurlWrap}
      >
        <pre className={styles.sessionCode}>
          <code>
            <span className={styles.promptGlyph} aria-hidden="true">
              {"~ $ "}
            </span>
            {skill.curlCommand}
          </code>
        </pre>
        <button type="button" className={styles.copyBtn} onClick={copyCurl}>
          {copied ? "copied" : "copy"}
        </button>
      </div>

      <div className={styles.sessionFoot}>
        <span className={styles.sessionComment}># inert parse only; never executed</span>
        {skill.sourceHref ? (
          <Link className={styles.dottedLink} href={skill.sourceHref}>
            open record
          </Link>
        ) : (
          <Link className={styles.dottedLink} href="/explore">
            browse catalog
          </Link>
        )}
      </div>
    </section>
  );
}
