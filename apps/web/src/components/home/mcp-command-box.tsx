"use client";

import { useState } from "react";
import styles from "./home.module.css";

const MCP_COMMAND = "npx @tsumu/mcp connect";

export function McpCommandBox() {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(MCP_COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.cmdWell} role="region" aria-label="MCP connection command">
      <div className={styles.cmdMeta}>
        <span className={styles.cmdNote}># Connect an MCP agent (preview)</span>
      </div>
      <div className={styles.cmdRow}>
        <code className={styles.cmdCode}>
          <span className={styles.promptGlyph} aria-hidden="true">
            {"~ $ "}
          </span>
          {MCP_COMMAND}
        </code>
        <button
          type="button"
          className={styles.copyBtn}
          onClick={handleCopy}
          aria-label="Copy MCP connection command"
        >
          {copied ? "copied" : "copy"}
        </button>
      </div>
    </div>
  );
}
