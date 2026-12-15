# PDF Annotator for Orca

An [Orca](https://github.com/stablyai/orca) plugin that opens any `.pdf` file in an offline `pdf.js` viewer with **select-to-quote popovers**, a **persistent batch annotation queue**, and **one-click delivery to your active Orca Chat or CLI agent** (Codex, Antigravity, Claude Code, etc.).

## Features

- **Offline PDF Rendering**: Bundles `pdfjs-dist` (`4.10.38`) locally with zero external network requests, automatic fit-to-width on open, zoom controls, page navigation, and automatic Orca light/dark theme sync.
- **Select-to-Quote Popover**: Highlight any text on a PDF page to open a floating quote and comment box (press `Enter` to add immediately, `Shift+Enter` for a newline, `Esc` to cancel).
- **Persistent PDF Highlights**: Every queued annotation highlights the exact quoted passage directly on the PDF page with a numbered pin (`#1`, `#2`, ...), scales cleanly with zoom, persists across reloads, and supports bidirectional click-to-jump between highlights and queue cards.
- **Locale-Aware UI**: Automatically follows Orca's configured UI language (`orca.locale`, supporting English and Chinese).
- **Batch Annotation Queue**:
  - Collect multiple page-anchored quotes (`P1`, `P2`, ...) and edit comments inline before sending.
  - Click any queued annotation card to jump directly back to its page.
  - Persists unsent queues per document in plugin storage (`storage:own`).
  - Customize the shared top-level instruction prepended to the batch.
- **Direct Agent Delivery**:
  - Automatically discovers active **structured Chat agents** and **CLI terminal agents** in your current Orca workspace.
  - One-click **Send to Agent** delivers all queued annotations as structured Markdown, alongside a one-click **Copy All** clipboard fallback.

## Installation

```bash
orca plugin install akaganeite/pdf-annotator
```

On Linux outside an Orca-managed terminal, use `orca-ide`:

```bash
orca-ide plugin install akaganeite/pdf-annotator
```

Orca will display the requested permissions and an `--approve <fingerprint>` command to confirm installation.

## Usage

1. Open any `.pdf` file inside an Orca workspace — **PDF Annotator** opens it by default.
2. Drag to select text on any page; a floating popover appears above your selection.
3. Optionally type a comment and press `Enter` (or click **Add to Queue**; use `Shift+Enter` for a newline).
4. Repeat across pages to build your batch of annotations in the right-hand queue.
5. Select your target **Chat** or **CLI** agent at the bottom right and click **Send to Agent** (or **Copy All** to paste manually).

## Permissions

- `workspace:read` — Read the focused workspace context.
- `agent:read` — List active agents in the current workspace.
- `terminal:send` — Send formatted annotations to a selected CLI terminal agent.
- `storage:own` — Persist unsent annotation queues per PDF document.
- `notifications:show` — Show a desktop notification when annotations are delivered.

## License

[MIT](./LICENSE)
