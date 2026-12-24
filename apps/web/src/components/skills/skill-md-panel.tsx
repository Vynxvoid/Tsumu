"use client";

import { useId, useState } from "react";
import styles from "./skill-detail.module.css";

export interface SkillMdPanelProps {
  name: string;
  description: string;
  licenseDeclared: string | null;
  compatibility: string | null;
  allowedTools: string | null;
  metadata: Record<string, string>;
  rawFrontmatter: Record<string, unknown> | null;
}

type PanelTab = "preview" | "md";

function buildSkillMarkdown(props: SkillMdPanelProps): string {
  const lines: string[] = ["---"];
  lines.push(`name: ${props.name}`);
  lines.push(`description: ${JSON.stringify(props.description)}`);
  if (props.licenseDeclared) {
    lines.push(`license: ${props.licenseDeclared}`);
  }
  if (props.compatibility) {
    lines.push(`compatibility: ${JSON.stringify(props.compatibility)}`);
  }
  if (props.allowedTools) {
    lines.push(`allowed-tools: ${JSON.stringify(props.allowedTools)}`);
  }
  const metaEntries = Object.entries(props.metadata);
  if (metaEntries.length > 0) {
    lines.push("metadata:");
    for (const [k, v] of metaEntries) {
      lines.push(`  ${k}: ${JSON.stringify(v)}`);
    }
  }
  if (props.rawFrontmatter) {
    const standard = new Set([
      "name",
      "description",
      "license",
      "compatibility",
      "metadata",
      "allowed-tools",
    ]);
    for (const [k, v] of Object.entries(props.rawFrontmatter)) {
      if (!standard.has(k)) {
        lines.push(`${k}: ${JSON.stringify(v)}`);
      }
    }
  }
  lines.push("---", "", `# ${props.name}`, "", props.description);
  return lines.join("\n");
}

export function SkillMdPanel(props: SkillMdPanelProps) {
  const [tab, setTab] = useState<PanelTab>("preview");
  const [copied, setCopied] = useState(false);
  const baseId = useId();
  const markdown = buildSkillMarkdown(props);
  const metaEntries = Object.entries(props.metadata);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className={styles.mdPanel} aria-label="SKILL.md viewer">
      <div className={styles.mdBar}>
        <span className={styles.mdFilename}>SKILL.md</span>
        <div className={styles.mdControls}>
          <div className={styles.mdTabs} role="tablist" aria-label="SKILL.md view mode">
            <button
              id={`${baseId}-tab-preview`}
              type="button"
              role="tab"
              aria-selected={tab === "preview"}
              aria-controls={`${baseId}-panel-preview`}
              className={`${styles.mdTab} ${tab === "preview" ? styles.mdTabActive : ""}`}
              onClick={() => setTab("preview")}
            >
              Preview
            </button>
            <button
              id={`${baseId}-tab-md`}
              type="button"
              role="tab"
              aria-selected={tab === "md"}
              aria-controls={`${baseId}-panel-md`}
              className={`${styles.mdTab} ${tab === "md" ? styles.mdTabActive : ""}`}
              onClick={() => setTab("md")}
            >
              Markdown
            </button>
          </div>
          <button
            type="button"
            className={styles.mdCopyBtn}
            onClick={handleCopy}
            aria-label="Copy SKILL.md"
          >
            {copied ? "copied" : "copy"}
          </button>
        </div>
      </div>

      {tab === "preview" ? (
        <div
          id={`${baseId}-panel-preview`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-preview`}
          className={styles.mdPreview}
        >
          <h3 className={styles.mdPreviewTitle}>{props.name}</h3>
          <p className={styles.mdPreviewBody}>{props.description}</p>
          {props.licenseDeclared || props.compatibility || metaEntries.length > 0 ? (
            <dl className={styles.metaInline}>
              {props.licenseDeclared ? (
                <div className={styles.factItem}>
                  <dt>license</dt>
                  <dd>{props.licenseDeclared}</dd>
                </div>
              ) : null}
              {props.compatibility ? (
                <div className={styles.factItem}>
                  <dt>compatibility</dt>
                  <dd>{props.compatibility}</dd>
                </div>
              ) : null}
              {metaEntries.map(([k, v]) => (
                <div key={k} className={styles.factItem}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {props.allowedTools ? (
            <div className={styles.notes}>
              <span className={styles.notesTitle}>allowed-tools</span>
              <pre className={styles.codeBlock}>{props.allowedTools}</pre>
            </div>
          ) : null}
        </div>
      ) : (
        <div
          id={`${baseId}-panel-md`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-md`}
          className={styles.mdRawWrap}
        >
          <pre className={styles.mdRaw}>
            <code>{markdown}</code>
          </pre>
        </div>
      )}

      <div className={styles.mdFoot}>
        # Reconstructed from registry metadata; parsed as inert data.
      </div>
    </section>
  );
}
