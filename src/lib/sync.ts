// クラウド同期（Phase 5）。同期先は SyncProvider として差し替えられる設計にしている。
// 将来、専用サーバーのアカウント機能を作る場合は、同じインターフェースの Provider を追加すればよい。
//
// 現在の実装：GitHub Gist（非公開）。利用者自身が発行したトークンを使い、このブラウザから
// 直接 GitHub API と通信する（本サイトのサーバーは存在しない）。
// 自動マージはせず、「保存（この端末→クラウド）」と「復元（クラウド→この端末）」を明示的に行う。

export interface RemoteInfo { id: string; updatedAt: string; url?: string }
export interface SyncProvider {
  id: string
  name: string
  isConfigured(): boolean
  /** 接続確認。表示用のアカウント名を返す */
  verify(): Promise<string>
  push(payload: string): Promise<RemoteInfo>
  pull(): Promise<{ payload: string; info: RemoteInfo } | null>
  /** クラウド側のバックアップの情報（内容は取得しない用途）。なければ null */
  remoteInfo(): Promise<RemoteInfo | null>
  disconnect(): void
}

const GIST_KEY = 'vva:sync:gist'
const FILE = 'vrchat-visual-academy-backup.json'
const DESC = 'VRChat Visual Academy backup (自動作成)'
const API = 'https://api.github.com'

interface GistConfig { token?: string; gistId?: string; lastPush?: string; lastPull?: string }
export function gistConfig(): GistConfig {
  try { return JSON.parse(localStorage.getItem(GIST_KEY) ?? '{}') } catch { return {} }
}
export function setGistConfig(patch: Partial<GistConfig>) {
  const next = { ...gistConfig(), ...patch }
  try { localStorage.setItem(GIST_KEY, JSON.stringify(next)) } catch { /* noop */ }
  return next
}

async function gh(path: string, init: RequestInit = {}) {
  const { token } = gistConfig()
  if (!token) throw new Error('トークンが設定されていません')
  const res = await fetch(API + path, {
    ...init,
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(init.headers ?? {}) },
  })
  if (res.status === 401) throw new Error('トークンが無効か期限切れです（401）')
  if (res.status === 403) throw new Error('権限が足りないか、利用制限に達しました（403）。トークンに Gist の権限があるか確認してください')
  if (res.status === 404) throw new Error('バックアップが見つかりません（404）')
  if (res.status === 422) throw new Error('データが大きすぎる可能性があります（422）。「画像を含める」をオフにして試してください')
  if (!res.ok) throw new Error(`GitHub API エラー（${res.status}）`)
  return res.json()
}

/** 保存先の Gist を特定する。この端末で未設定なら、別の端末で作ったバックアップを探す（重複して作らないため） */
async function findGistId(): Promise<string | undefined> {
  const { gistId } = gistConfig()
  if (gistId) return gistId
  const list = await gh('/gists?per_page=100')
  const found = (list as { id: string; description: string; files: Record<string, unknown> }[]).find((x) => x.files?.[FILE] || x.description === DESC)
  if (found) setGistConfig({ gistId: found.id })
  return found?.id
}

/**
 * クラウドに保存する前の競合チェック。この端末が最後に保存・復元した後に、別の端末がクラウドへ保存していたら警告文を返す。
 * この端末で一度も保存・復元していないのにクラウドにバックアップがある場合も警告する。
 */
export async function pushConflict(): Promise<string | null> {
  const info = await gistProvider.remoteInfo()
  if (!info) return null
  const { lastPush, lastPull } = gistConfig()
  const known = Math.max(lastPush ? Date.parse(lastPush) : 0, lastPull ? Date.parse(lastPull) : 0)
  const remote = Date.parse(info.updatedAt)
  if (!known) return `クラウドには、すでにバックアップがあります（${new Date(remote).toLocaleString('ja-JP')} 保存）。この端末からはまだ保存・復元していないため、別の端末のデータの可能性があります。上書きすると、クラウドのそのデータは失われます。`
  if (remote > known + 2000) return `クラウドのバックアップは、この端末が最後に保存・復元した後（${new Date(remote).toLocaleString('ja-JP')}）に、別の端末から更新されています。上書きすると、その端末で保存した内容は失われます。`
  return null
}

export const gistProvider: SyncProvider = {
  id: 'gist',
  name: 'GitHub Gist（非公開）',
  isConfigured: () => !!gistConfig().token,
  async verify() {
    const u = await gh('/user')
    return u.login as string
  },
  async push(payload) {
    const cfg = { ...gistConfig(), gistId: await findGistId() }
    const body = JSON.stringify({ description: DESC, files: { [FILE]: { content: payload } }, ...(cfg.gistId ? {} : { public: false }) })
    let g
    try {
      g = cfg.gistId ? await gh(`/gists/${cfg.gistId}`, { method: 'PATCH', body }) : await gh('/gists', { method: 'POST', body })
    } catch (e) {
      // 以前の Gist が削除されていた場合は作り直す
      if (cfg.gistId && /404/.test((e as Error).message)) { setGistConfig({ gistId: undefined }); return gistProvider.push(payload) }
      throw e
    }
    setGistConfig({ gistId: g.id, lastPush: g.updated_at })
    return { id: g.id, updatedAt: g.updated_at, url: g.html_url }
  },
  async remoteInfo() {
    const gistId = await findGistId()
    if (!gistId) return null
    const g = await gh(`/gists/${gistId}`)
    return { id: g.id, updatedAt: g.updated_at, url: g.html_url }
  },
  async pull() {
    const gistId = await findGistId()
    if (!gistId) return null
    const g = await gh(`/gists/${gistId}`)
    const f = g.files?.[FILE]
    if (!f) return null
    const payload = f.truncated ? await (await fetch(f.raw_url)).text() : f.content
    setGistConfig({ lastPull: g.updated_at })
    return { payload, info: { id: g.id, updatedAt: g.updated_at, url: g.html_url } }
  },
  disconnect() {
    try { localStorage.removeItem(GIST_KEY) } catch { /* noop */ }
  },
}

export const providers: SyncProvider[] = [gistProvider]
