import { parseDocument } from "yaml";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type DiagnosticSeverity = "error" | "warning";

export interface SkillDiagnostic {
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  field?: string;
}

export interface SkillMetadata {
  name: string;
  description: string;
  license?: string;
  compatibility?: string;
  metadata?: Record<string, string>;
  allowedTools?: string;
}

export interface ParsedSkillResult {
  valid: boolean;
  metadata?: SkillMetadata;
  body?: string;
  rawFrontmatter?: Record<string, unknown>;
  diagnostics: SkillDiagnostic[];
}

export interface ParseSkillMarkdownInput {
  content: string;
  directoryName?: string;
  sourcePath?: string;
  maxBytes?: number;
}

const NAME_RE = /^[\p{Ll}\p{Nd}]+(?:-[\p{Ll}\p{Nd}]+)*$/u;
const DEFAULT_MAX_BYTES = 1024 * 1024;

const STANDARD_FIELDS = new Set([
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
]);

function diag(
  diagnostics: SkillDiagnostic[],
  code: string,
  severity: DiagnosticSeverity,
  message: string,
  field?: string,
) {
  diagnostics.push(field ? { code, severity, message, field } : { code, severity, message });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeNewlines(s: string): string {
  return s.replace(/\r\n?/g, "\n");
}

function extractFrontmatter(
  content: string,
): { frontmatter: string; body: string } | { error: string } {
  const normalized = normalizeNewlines(content);
  if (!normalized.startsWith("---")) {
    return { error: "MISSING_FRONTMATTER" };
  }
  // Allow "---" or "---\n"
  const firstLineEnd = normalized.indexOf("\n");
  if (firstLineEnd === -1) {
    // content is just "---" or starts with --- but no newline; could be invalid
    if (normalized.trim() === "---") return { error: "INVALID_FRONTMATTER_DELIMITERS" };
  }
  const rest = normalized.slice(firstLineEnd + 1);
  // Find closing delimiter on its own line
  const lines = rest.split("\n");
  let closeIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === "---" || line === "...") {
      closeIndex = i;
      break;
    }
  }
  if (closeIndex === -1) {
    return { error: "INVALID_FRONTMATTER_DELIMITERS" };
  }
  const frontmatter = lines.slice(0, closeIndex).join("\n");
  const body = lines
    .slice(closeIndex + 1)
    .join("\n")
    .replace(/^\n/, "");
  return { frontmatter, body };
}

export function parseSkillMarkdown(input: ParseSkillMarkdownInput): ParsedSkillResult {
  const diagnostics: SkillDiagnostic[] = [];
  const maxBytes = input.maxBytes ?? DEFAULT_MAX_BYTES;
  const byteLength = Buffer.byteLength(input.content, "utf8");
  if (byteLength > maxBytes) {
    diag(
      diagnostics,
      "INPUT_TOO_LARGE",
      "error",
      `SKILL.md content exceeds maximum size of ${maxBytes} bytes`,
    );
    return { valid: false, diagnostics };
  }

  const extracted = extractFrontmatter(input.content);
  if ("error" in extracted) {
    const code = extracted.error;
    const message =
      code === "MISSING_FRONTMATTER"
        ? "SKILL.md must begin with YAML frontmatter delimited by ---"
        : "SKILL.md frontmatter delimiters are invalid or missing a closing ---";
    diag(diagnostics, code, "error", message);
    return { valid: false, diagnostics };
  }

  const { frontmatter, body } = extracted;

  const doc = parseDocument(frontmatter, {
    prettyErrors: false,
    strict: true,
    uniqueKeys: true,
    // Do not use custom tags / schemas that could construct arbitrary objects.
    version: "1.2",
  });

  if (doc.errors.length > 0) {
    const first = doc.errors[0];
    diag(
      diagnostics,
      "INVALID_YAML",
      "error",
      `Invalid YAML frontmatter: ${first?.message ?? "parse error"}`,
    );
    return { valid: false, body, diagnostics };
  }

  // Also surface warnings as diagnostics? YAML warnings (like duplicate keys in non-strict modes) are errors above.
  const raw = doc.toJS() as unknown;
  if (!isPlainObject(raw)) {
    diag(
      diagnostics,
      "FRONTMATTER_NOT_OBJECT",
      "error",
      "Frontmatter must be a YAML mapping/object",
    );
    return { valid: false, body, diagnostics };
  }

  const rawFrontmatter: Record<string, unknown> = { ...raw };

  // Unknown top-level fields
  for (const key of Object.keys(rawFrontmatter)) {
    if (!STANDARD_FIELDS.has(key)) {
      diag(
        diagnostics,
        "UNKNOWN_FRONTMATTER_FIELD",
        "warning",
        `Unknown frontmatter field "${key}" was preserved but is not part of the standard Agent Skills fields`,
        key,
      );
    }
  }

  // name
  let name: string | undefined;
  if (!Object.prototype.hasOwnProperty.call(rawFrontmatter, "name")) {
    diag(diagnostics, "MISSING_NAME", "error", "Frontmatter field 'name' is required", "name");
  } else if (typeof rawFrontmatter.name !== "string") {
    diag(
      diagnostics,
      "INVALID_NAME_TYPE",
      "error",
      "Frontmatter field 'name' must be a string",
      "name",
    );
  } else {
    name = rawFrontmatter.name;
    if (name.length < 1 || name.length > 64) {
      diag(diagnostics, "INVALID_NAME_LENGTH", "error", "name must be 1-64 characters", "name");
    }
    if (!NAME_RE.test(name)) {
      // distinguish common cases for clearer messages but keep code stable
      if (name.startsWith("-") || name.endsWith("-")) {
        diag(
          diagnostics,
          "INVALID_NAME_FORMAT",
          "error",
          "name must not begin or end with a hyphen",
          "name",
        );
      } else if (name.includes("--")) {
        diag(
          diagnostics,
          "INVALID_NAME_FORMAT",
          "error",
          "name must not contain consecutive hyphens",
          "name",
        );
      } else {
        diag(
          diagnostics,
          "INVALID_NAME_FORMAT",
          "error",
          "name must contain only lowercase Unicode letters, numbers, and hyphens",
          "name",
        );
      }
    }
    if (input.directoryName !== undefined && name !== input.directoryName) {
      diag(
        diagnostics,
        "DIRECTORY_NAME_MISMATCH",
        "error",
        `name "${name}" does not match directory name "${input.directoryName}"`,
        "name",
      );
    }
  }

  // description
  let description: string | undefined;
  if (!Object.prototype.hasOwnProperty.call(rawFrontmatter, "description")) {
    diag(
      diagnostics,
      "MISSING_DESCRIPTION",
      "error",
      "Frontmatter field 'description' is required",
      "description",
    );
  } else if (typeof rawFrontmatter.description !== "string") {
    diag(
      diagnostics,
      "INVALID_DESCRIPTION_TYPE",
      "error",
      "Frontmatter field 'description' must be a string",
      "description",
    );
  } else {
    description = rawFrontmatter.description;
    if (description.trim().length === 0 || description.length < 1 || description.length > 1024) {
      diag(
        diagnostics,
        "INVALID_DESCRIPTION_LENGTH",
        "error",
        "description must be 1-1024 characters and not empty/whitespace-only",
        "description",
      );
    }
  }

  // license
  let license: string | undefined;
  if (Object.prototype.hasOwnProperty.call(rawFrontmatter, "license")) {
    if (typeof rawFrontmatter.license !== "string") {
      diag(
        diagnostics,
        "INVALID_LICENSE_TYPE",
        "error",
        "license must be a string when present",
        "license",
      );
    } else {
      license = rawFrontmatter.license;
    }
  }

  // compatibility
  let compatibility: string | undefined;
  if (Object.prototype.hasOwnProperty.call(rawFrontmatter, "compatibility")) {
    if (typeof rawFrontmatter.compatibility !== "string") {
      diag(
        diagnostics,
        "INVALID_COMPATIBILITY_TYPE",
        "error",
        "compatibility must be a string when present",
        "compatibility",
      );
    } else {
      compatibility = rawFrontmatter.compatibility;
      if (compatibility.length < 1 || compatibility.length > 500) {
        diag(
          diagnostics,
          "INVALID_COMPATIBILITY_LENGTH",
          "error",
          "compatibility must be 1-500 characters when present",
          "compatibility",
        );
      }
    }
  }

  // metadata
  let metadata: Record<string, string> | undefined;
  if (Object.prototype.hasOwnProperty.call(rawFrontmatter, "metadata")) {
    const m = rawFrontmatter.metadata;
    if (!isPlainObject(m)) {
      diag(
        diagnostics,
        "INVALID_METADATA_TYPE",
        "error",
        "metadata must be a mapping of string keys to string values",
        "metadata",
      );
    } else {
      metadata = {};
      for (const [k, v] of Object.entries(m)) {
        if (typeof v !== "string") {
          diag(
            diagnostics,
            "INVALID_METADATA_ENTRY",
            "error",
            `metadata value for "${k}" must be a string`,
            "metadata",
          );
        } else {
          metadata[k] = v;
        }
      }
    }
  }

  // allowed-tools
  let allowedTools: string | undefined;
  if (Object.prototype.hasOwnProperty.call(rawFrontmatter, "allowed-tools")) {
    const at = rawFrontmatter["allowed-tools"];
    if (typeof at !== "string") {
      diag(
        diagnostics,
        "INVALID_ALLOWED_TOOLS_TYPE",
        "error",
        "allowed-tools must be a space-separated string when present",
        "allowed-tools",
      );
    } else {
      allowedTools = at;
    }
  }

  // empty body warning (not error)
  if (body.trim().length === 0) {
    diag(diagnostics, "EMPTY_BODY", "warning", "Markdown body is empty");
  }

  const hasErrors = diagnostics.some((d) => d.severity === "error");
  if (hasErrors || name === undefined || description === undefined) {
    return {
      valid: false,
      body,
      rawFrontmatter,
      diagnostics,
    };
  }

  const result: ParsedSkillResult = {
    valid: true,
    metadata: {
      name,
      description,
      ...(license !== undefined ? { license } : {}),
      ...(compatibility !== undefined ? { compatibility } : {}),
      ...(metadata !== undefined ? { metadata } : {}),
      ...(allowedTools !== undefined ? { allowedTools } : {}),
    },
    body,
    rawFrontmatter,
    diagnostics,
  };
  return result;
}

export async function validateSkillFile(
  skillMdPath: string,
  options?: { maxBytes?: number },
): Promise<ParsedSkillResult> {
  const content = await readFile(skillMdPath, "utf8");
  const directoryName = path.basename(path.dirname(path.resolve(skillMdPath)));
  return parseSkillMarkdown({
    content,
    directoryName,
    sourcePath: skillMdPath,
    ...(options?.maxBytes !== undefined ? { maxBytes: options.maxBytes } : {}),
  });
}
