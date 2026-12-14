# PDF Annotator for Orca

An [Orca](https://github.com/stablyai/orca) plugin that opens any `.pdf` file in an offline `pdf.js` viewer with **select-to-quote popovers**, a **persistent batch annotation queue**, and **one-click delivery to your active Orca Chat or CLI agent** (Codex, Antigravity, Claude Code, etc.).

一款面向 Orca 的轻量级 `.pdf` 批注插件：离线渲染 PDF，鼠标划词自动弹出 Quote 批注浮窗，支持**先攒一批批注再一键发送**给当前工作区活跃的 Chat 或 CLI Agent。

## Features / 功能特性

- **Offline PDF Rendering**：Bundles `pdfjs-dist` (`4.10.38`) locally with zero external network requests, auto fit-to-width, zoom controls, page jump, and Orca light/dark theme sync.
- **Select-to-Quote Popover**：Select any text on a PDF page to pop up a floating quote & comment box (`Ctrl+Enter` / `Cmd+Enter` to add to queue).
- **Batch Annotation Queue（「先攒一批批注再一键发送」）**：
  - Collect multiple page-anchored quotes (`P1`, `P2`, ...) and edit comments inline.
  - Click any queued annotation to jump back to its exact page.
  - Persists per-document queues in plugin storage (`storage:own`).
- **Direct Agent Delivery**：
  - Auto-discovers active **Chat agents** and **CLI terminal agents** in your current Orca workspace.
  - One-click **Send to Agent** sends all queued annotations as structured Markdown, plus a **Copy All** clipboard fallback.

## Install / 安装

```bash
orca plugin install akaganeite/pdf-annotator
```

On Linux outside an Orca terminal, use `orca-ide`:

```bash
orca-ide plugin install akaganeite/pdf-annotator
```

Orca will print the requested permissions and an `--approve <fingerprint>` command to confirm installation.

## Permissions / 权限说明

- `workspace:read` — Read the focused workspace context.
- `agent:read` — List active agents in the current workspace.
- `terminal:send` — Send formatted annotations to a selected CLI terminal agent.
- `storage:own` — Persist unsent annotation queues per PDF document.
- `notifications:show` — Show a desktop confirmation when annotations are delivered.

## License

[MIT](./LICENSE)
