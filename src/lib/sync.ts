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

export const gistProvider: SyncProvider = {
  id: 'gist',
  name: 'GitHub Gist（非公開）',
  isConfigured: () => !!gistConfig().token,
  async verify() {
    const u = await gh('/user')
    return u.login as string
  },
  async push(payload) {
    const cfg = gistConfig()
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
  async pull() {
    let { gistId } = gistConfig()
    if (!gistId) {
      // 別の端末で作ったバックアップを探す
      const list = await gh('/gists?per_page=100')
      const found = (list as { id: string; description: string; files: Record<string, unknown> }[]).find((x) => x.files?.[FILE] || x.description === DESC)
      if (!found) return null
      gistId = found.id
      setGistConfig({ gistId })
    }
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
