---
name: code-walkthrough
description: >
  Teach code line by line, file by file, and important block by important
  block for a pull request, file, or module (local or remote). Use when the
  user wants to learn what code does, why it does it, how it tries, and how
  it achieves the overall change goal — or invokes /code-walkthrough.
disable-model-invocation: true
---

## Purpose (author's intent)

Given a pull request, a particular file, or a module in a GitHub repository or codebase (either remote or locally), I would like to learn line by line, file by file, and important code block by important code block for the code that is present, to understand:
- what it does
- why it does what it does
- how it tries to do it
- how it achieves the overall goal of the change

Cover these four lenses in the detail for each non-trivial block. The first pass should be quick to skim.

## Inputs

The skill accepts one of the following as the target:

* **PR URL or PR number** — for GitHub.com, use `gh pr view <n>` + `gh pr diff <n>`. For internal GitHub Enterprise (`git.soma.salesforce.com`, `github.com`-EMU), prefix with `GH_HOST=<host> gh ...`. Prefer the git-soma / git-emu MCP tools when available.
* **Single file path** — local absolute path or a `https://...blob/...` URL. Use `Read` for local, `WebFetch` for public raw URLs, `mcp__plugin_git-soma__get_file_contents` / `mcp__plugin_git-emu__get_file_contents` for internal Enterprise URLs.
* **Module / directory path** — enumerate with `Glob` or `ls`; walk files individually in significance order.
* **Line range** — `path/file.py:L120-180` — read only that slice via `Read` with `offset` / `limit`.

For repositories the current working directory does not belong to, prefer `WebFetch` or the appropriate MCP tool over cloning.

## Depth Modes

- **Skim-first (default).** Begin with a short overview and one plain-English summary per changed block. Keep code and deeper explanations available on demand.
- **Block-by-block.** Explain each meaningful change, including how it fits the request.
- **Line-by-line.** Explain each non-trivial changed line when asked.
- **Overview.** For a whole PR or module, start with one line per file. Link each filename to its corresponding PR diff when available.

Respect the depth the user asks for. For more than 15 files, make the full file index scannable. Cover the most relevant files first and mark any remaining files as deferred.

## Skim-first format

For a multi-block walkthrough, default to a standalone, browser-readable HTML guide with native, keyboard-accessible expandable sections. Use the requested format when the user specifies one. For a quick chat answer or a single simple change, the same structure can fit in plain text.

1. Start with two short sentences about what the old flow did and why this change was needed. Assume the reader has no background in the old code.
2. Give each changed block a short heading and a two-sentence, plain-English summary. Use one sentence to say what changed and one to answer the reader’s most likely “why?” using the actual behavior. Keep both sentences visible before the code. Put the detailed material behind “Before, code, and review question,” collapsed by default.
3. In the details, explain what the previous code did and why it existed. Show the exact changed excerpt with line numbers, then explain what the new code does, how it works, and why it serves the requirement. Include one likely reviewer question and a short answer when useful.
4. Link each excerpt to the source file at the exact commit and highlight the line or range, such as `#L269-L274`. When the previous code is available, give it its own pinned source link. If either version cannot be verified, use the appropriate PR diff link and label it accordingly.
5. For HTML, place three icon-only buttons at the top-right of the screen. Use a monitor for **System**, a sun for **Light**, and a moon for **Dark**. Give each button an accessible name and tooltip, support keyboard activation, and indicate the active theme visually and to screen readers. Default to System so the guide follows the browser's appearance preference. Apply the selected theme to the surrounding page, including its links and focus rings. Keep the control and styles self-contained so they work when the HTML file is opened offline.
6. Keep every code block in genuine dark Monokai in System, Light, and Dark modes. Use the same dark background, foreground, line-number colors, and syntax colors for keywords, strings, and comments in every page theme. Preserve exact code text and line numbers. Verify keyboard switching and confirm that the code colors stay the same when the page theme changes.

For an explicitly requested deep dive, expand the relevant detail in the chosen format. Keep the same beginner context, exact excerpts, and source links.

## Rules

* **Exact excerpts.** Include the original changed code and line numbers in detailed explanations. The visible summary can stay in plain English.
* **No fabricated intent.** If the "why" is not in the code, commit message, PR description, or a nearby comment, prefix it with `Inferred:`.
* **No silent skips.** Every file the walkthrough does not cover is listed in the TOC with an explicit reason.
* **PR walkthroughs use the diff.** Give context lines only when the reader needs them to understand a change. Do not walk unchanged files unless the user asks.
* **Cite external types / library APIs** by canonical docs URL when the API's behavior matters (e.g. Spring `@ServiceActivator`, React `useEffect`).
* **Generated / binary / minified / lockfile handling.** Name the file. Add `skipped: <reason>`. Do not attempt line-by-line.
* **Language-agnostic.** Use this format for code, configuration, tests, and other meaningful changes.

## Non-Goals

* Not a code reviewer — defer bug / security / style critique to `/review`.
* Not a test generator.
* Not a refactor tool.
* Not a bug hunter — the walkthrough may surface an oddity, but it does not propose a fix.

## Persistence

Active every response once triggered. Do NOT revert to default style after a long turn, a tool result, or a follow-up ("go deeper on the auth block", "explain the loop again"). Stay active until the user says `stop walkthrough`, `disable walkthrough`, `normal mode`, or `resume default`. Re-enable with `/code-walkthrough` or "walk me through".

## Instruction Priority

1. **User's explicit instructions** — highest priority.
2. **Repo-local guidance** (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`).
3. **This skill's rules.**
4. **Default assistant style.**

Example: if the repo's `CLAUDE.md` forbids reading generated / vendored files, respect that — list them as `skipped: policy` in the TOC and do not open them.

## Example

**Visible summary:** Checkout previously picked the payment provider after choosing an API key. It now picks the provider first so the key matches the destination.

**Expandable detail:** Explain why the previous key lookup belonged in checkout. Show the changed lines and links to both versions. Answer a likely question such as “Can a retry switch to a key for a different provider?” using the verified retry behavior.
