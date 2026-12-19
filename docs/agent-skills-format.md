# Agent Skills format (Phase 1)

Authoritative spec: https://agentskills.io/specification

Tsumu Phase 1 preserves the upstream Agent Skills format. It does **not** invent a replacement for `SKILL.md`.

## Supported `SKILL.md` structure

- YAML frontmatter delimited by `---` at the start of file, followed by Markdown body.
- Frontmatter is parsed as data only (YAML 1.2, no custom tags/code execution). Duplicate keys are rejected.

### Required fields

- `name` (string, 1-64 chars): lowercase Unicode letters/numbers/hyphens; no leading/trailing/consecutive hyphens. Must match containing directory name when `directoryName` is provided.
- `description` (string, 1-1024 chars): non-empty.

### Optional fields

- `license` (string)
- `compatibility` (string, 1-500 chars)
- `metadata` (map of string -> string)
- `allowed-tools` (string, space-separated; treated as experimental metadata only)

Unknown top-level fields produce a non-blocking `UNKNOWN_FRONTMATTER_FIELD` warning and are preserved in `rawFrontmatter`.

## Parser behavior

`parseSkillMarkdown({ content, directoryName?, sourcePath?, maxBytes? })` returns:

- `valid`, `metadata` (normalized), `body`, `rawFrontmatter`, `diagnostics[]` (`error`/`warning`).

Safety:

- No URL fetching, no script execution/import/eval, no Markdown/HTML execution.
- Input size limit (default 1 MiB, configurable).
- Malformed YAML/structure returns diagnostics (no unhandled throw for normal bad input).

`validateSkillFile(path)` reads only the target `SKILL.md` and validates name against its parent directory basename.

## Diagnostic codes

`MISSING_FRONTMATTER`, `INVALID_FRONTMATTER_DELIMITERS`, `INVALID_YAML`, `FRONTMATTER_NOT_OBJECT`, `MISSING_NAME`, `INVALID_NAME_TYPE`, `INVALID_NAME_LENGTH`, `INVALID_NAME_FORMAT`, `DIRECTORY_NAME_MISMATCH`, `MISSING_DESCRIPTION`, `INVALID_DESCRIPTION_TYPE`, `INVALID_DESCRIPTION_LENGTH`, `INVALID_LICENSE_TYPE`, `INVALID_COMPATIBILITY_TYPE`, `INVALID_COMPATIBILITY_LENGTH`, `INVALID_METADATA_TYPE`, `INVALID_METADATA_ENTRY`, `INVALID_ALLOWED_TOOLS_TYPE`, `UNKNOWN_FRONTMATTER_FIELD`.

Additional implementation diagnostics:

- `INPUT_TOO_LARGE` (error) when content exceeds max bytes.
- `EMPTY_BODY` (warning) when Markdown body is empty (not a hard error).

## Deviations

None intentional from the required constraints. `EMPTY_BODY`/`INPUT_TOO_LARGE` are conservative safety/quality diagnostics; the parser does not require a non-empty body as a hard error.
