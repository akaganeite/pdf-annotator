import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { OrcaWorkerApi } from 'orca/worker'

const execFileAsync = promisify(execFile)

type AgentTarget = {
  kind: 'chat' | 'terminal'
  agent: string
  title: string
  workspace: string
  worktreeId?: string
  sessionId?: string
  terminalId?: string
  state?: string
  inFocusedWorkspace?: boolean
}

function resolveOrcaCli(): string {
  if (process.env.ORCA_CLI_COMMAND && existsSync(process.env.ORCA_CLI_COMMAND)) {
    return process.env.ORCA_CLI_COMMAND
  }
  if (process.platform === 'linux') {
    const linuxShim = join(homedir(), '.config', 'orca', 'linux-orca-cli-shim', 'orca-ide')
    if (existsSync(linuxShim)) {
      return linuxShim
    }
    return 'orca-ide'
  }
  if (process.platform === 'win32') {
    return 'orca.exe'
  }
  return 'orca'
}

async function listStructuredChats(focusedWorkspaceId?: string): Promise<AgentTarget[]> {
  try {
    const cli = resolveOrcaCli()
    const { stdout } = await execFileAsync(cli, ['agent', 'list', '--json'], {
      timeout: 8000,
      maxBuffer: 4 * 1024 * 1024,
    })
    const parsed = JSON.parse(stdout)
    const rows = parsed?.result?.agents
    if (!Array.isArray(rows)) return []
    return rows
      .filter((r: any) => r && r.kind === 'chat' && r.orcaSessionId)
      .map((r: any) => ({
        kind: 'chat' as const,
        agent: String(r.agent || 'agent'),
        title: String(r.title || ''),
        workspace: String(r.workspace || r.repo || ''),
        worktreeId: r.worktreeId ? String(r.worktreeId) : undefined,
        sessionId: String(r.orcaSessionId),
        state: r.state ? String(r.state) : undefined,
        inFocusedWorkspace: Boolean(focusedWorkspaceId && r.worktreeId === focusedWorkspaceId),
      }))
  } catch {
    return []
  }
}

export default function activate(orca: OrcaWorkerApi) {
  orca.log('pdf-annotator worker activated')

  orca.panels.handle('agents.list', async () => {
    let focusedWorkspaceId: string | undefined
    let focusedWorkspaceName = ''

    try {
      const ctx = await orca.host.call('workspace.readContext', {})
      if (ctx) {
        focusedWorkspaceId = ctx.workspaceId
        focusedWorkspaceName = ctx.displayName || ctx.branch || ''
      }
    } catch {
      // ignore if no workspace focused
    }

    const targets: AgentTarget[] = []

    // 1. Structured Chat agents via orca-ide CLI
    const chats = await listStructuredChats(focusedWorkspaceId)
    targets.push(...chats)

    // 2. Terminal agents in focused workspace via host API
    if (focusedWorkspaceId) {
      try {
        const res = await orca.host.call('agents.list', { workspaceId: focusedWorkspaceId })
        for (const a of res?.agents || []) {
          if (a.terminalId) {
            targets.push({
              kind: 'terminal',
              agent: a.agent || 'cli',
              title: a.title || '',
              workspace: focusedWorkspaceName,
              worktreeId: focusedWorkspaceId,
              terminalId: a.terminalId,
              sessionId: a.sessionId || undefined,
              state: a.state,
              inFocusedWorkspace: true,
            })
          }
        }
      } catch {
        // ignore
      }
    }

    // Sort: focused workspace first, then chat before terminal
    targets.sort((a, b) => {
      const fa = a.inFocusedWorkspace ? 0 : 1
      const fb = b.inFocusedWorkspace ? 0 : 1
      if (fa !== fb) return fa - fb
      if (a.kind !== b.kind) return a.kind === 'chat' ? -1 : 1
      return 0
    })

    return { agents: targets }
  })

  orca.panels.handle('annotations.send', async (rawInput) => {
    const input = (rawInput || {}) as {
      target?: AgentTarget
      text?: string
      count?: number
    }
    const target = input.target
    const text = typeof input.text === 'string' ? input.text.trim() : ''
    if (!target || !text) {
      return { ok: false, error: '缺少目标 Agent 或批注内容' }
    }

    if (target.kind === 'chat' && target.sessionId) {
      try {
        const cli = resolveOrcaCli()
        const { stdout } = await execFileAsync(
          cli,
          ['agent', 'send', target.sessionId, text, '--json'],
          { timeout: 15000, maxBuffer: 4 * 1024 * 1024 }
        )
        const parsed = JSON.parse(stdout)
        if (parsed?.ok) {
          await orca.host
            .call('notifications.show', {
              title: 'PDF 批注已发送',
              body: `已发送 ${input.count || ''} 条批注给 ${target.agent} (Chat)`,
            })
            .catch(() => {})
          return { ok: true, delivery: 'chat' }
        }
        return { ok: false, error: parsed?.error?.message || 'Chat 发送被拒绝' }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    }

    if (target.terminalId) {
      try {
        const res = await orca.host.call('terminal.sendText', {
          terminalId: target.terminalId,
          text,
          enter: true,
        })
        if (res?.accepted) {
          await orca.host
            .call('notifications.show', {
              title: 'PDF 批注已发送',
              body: `已发送 ${input.count || ''} 条批注给 ${target.agent} (CLI)`,
            })
            .catch(() => {})
          return { ok: true, delivery: 'terminal' }
        }
        return { ok: false, error: '终端未接受文本输入' }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    }

    return { ok: false, error: '目标 Agent 既无 Chat sessionId 也无 terminalId' }
  })
}
