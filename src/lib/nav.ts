// サイト全体の導線。目的別に4つのグループに分け、色とアイコンで区別する。
export interface NavItem { to: string; label: string; icon: string; desc: string; end?: boolean }
export interface NavGroup { id: string; title: string; color: string; icon: string; lead: string; items: NavItem[] }

export const navGroups: NavGroup[] = [
  { id: 'learn', title: '学ぶ', color: '#3b82c4', icon: 'learn', lead: '技法の知識を身につける', items: [
    { to: '/learn', label: '学習カリキュラム', icon: 'learn', desc: '12カテゴリを順番に学ぶ' },
    { to: '/techniques', label: '技法図鑑', icon: 'search', desc: '技法を検索・お気に入り' },
    { to: '/glossary', label: '用語辞典', icon: 'dict', desc: '専門用語を調べる' },
    { to: '/gimmicks', label: 'ギミック図鑑', icon: 'lens', desc: '撮影ギミックの種類と探し方' },
  ] },
  { id: 'practice', title: '練習する', color: '#e07a2e', icon: 'game', lead: '触って体で覚える', items: [
    { to: '/games', label: 'ミニゲーム・練習室', icon: 'game', desc: '13種類の体験型ゲーム' },
    { to: '/simulator/lens', label: '焦点距離シミュレーター', icon: 'lens', desc: '画角と距離の違いを比べる' },
  ] },
  { id: 'shoot', title: '撮る・振り返る', color: '#3f9a5a', icon: 'camera', lead: '計画して撮影し、作品を見直す', items: [
    { to: '/planner', label: 'ビジュアルプランナー', icon: 'plan', desc: '撮影前に計画を立てる' },
    { to: '/studio', label: '写真分解スタジオ', icon: 'analyze', desc: '写真・イラストを分解して学ぶ' },
    { to: '/recipes', label: '撮影レシピ', icon: 'recipe', desc: '撮りたい表現の再現方法を探す' },
    { to: '/review', label: '作品分析・振り返り', icon: 'review', desc: 'チェックリストで振り返る' },
    { to: '/works', label: '作品ギャラリー', icon: 'gallery', desc: '作品を整理する' },
  ] },
  { id: 'record', title: '記録・設定', color: '#7a6ac8', icon: 'progress', lead: '進み具合とデータ', items: [
    { to: '/progress', label: '学習進捗', icon: 'progress', desc: '記録とおすすめ' },
    { to: '/sync', label: 'アカウント・同期', icon: 'sync', desc: '別の端末と同期' },
    { to: '/references', label: '参考資料', icon: 'refs', desc: '外部の教材サイト' },
    { to: '/changelog', label: '更新履歴', icon: 'history', desc: '追加・改善・修正の記録' },
  ] },
]

/** パスからグループを引く（ページ見出しの色付けに使う） */
export function groupForPath(path: string): NavGroup | undefined {
  if (path.startsWith('/technique/') || path.startsWith('/learn')) return navGroups[0]
  return navGroups.find((g) => g.items.some((i) => path === i.to || path.startsWith(i.to + '/')))
}
