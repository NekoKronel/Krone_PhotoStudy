import { Icon } from '../components/Icon'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { categoryById, exampleSearch, techniqueById, techniques } from '../data'
import { markVisited, toggleCompleted, toggleFavTechnique, useStore } from '../lib/store'
import { Diagram } from '../components/diagrams'
import { RichText } from '../components/Term'
import { Quiz } from '../components/Quiz'
import { Breadcrumbs, DifficultyChip, FavButton, GameLinks, RefLinks, Section, TechLinks, TermLinks } from '../components/ui'
import NotFound from './NotFound'

const LEVELS = [['beginner', '初級'], ['intermediate', '中級'], ['advanced', '上級']] as const

const toc = [
  ['summary', '一言でいうと・効果'], ['explain', '詳しい説明'], ['diagram', '図解'], ['steps', '手順'], ['examples', '写真・イラストでの使用例'],
  ['vrchat', 'VRChatでの使用方法'], ['cautions', '注意点・失敗例'], ['exercise', '実践課題'], ['related', '関連用語・技法'], ['quiz', '理解度クイズ'], ['refs', '参考資料'],
]

// 作例検索に使う英語キーワード（外部作例サイトは英語検索の方が作例が豊富）
const exampleKeywords: Record<string, string> = {
  'rule-of-thirds': 'rule of thirds portrait', 'center-composition': 'symmetrical portrait', diagonal: 'diagonal composition', 'triangle-composition': 'group portrait',
  'golden-ratio': 'golden spiral composition', symmetry: 'symmetry architecture', 'leading-lines': 'leading lines', 'frame-in-frame': 'frame within frame',
  'negative-space': 'negative space portrait', 'fg-mg-bg': 'foreground bokeh portrait', backlight: 'backlit portrait', 'time-of-day': 'golden hour portrait',
  'light-direction': 'side light portrait', 'key-fill-rim': 'rim light portrait', 'hard-soft-light': 'soft window light portrait', 'depth-of-field': 'bokeh portrait',
  'atmospheric-perspective': 'misty mountains layers', scale: 'tiny person huge landscape', 'cinematic-composition': 'cinematic portrait', 'color-harmony': 'teal orange',
  'color-temperature-mood': 'blue hour city', silhouette: 'silhouette sunset', 'camera-angle': 'low angle portrait', compression: 'telephoto compression',
}

export default function TechniquePage() {
  const { tid = '' } = useParams()
  const t = techniqueById[tid]
  const s = useStore((x) => ({ done: !!x.completed[tid], fav: x.favTechniques.includes(tid) }))
  const [level, setLevel] = useState<(typeof LEVELS)[number][0]>('beginner')

  useEffect(() => {
    if (t) markVisited(t.id)
    setLevel('beginner')
  }, [tid, t])

  if (!t) return <NotFound />
  const cat = categoryById[t.category]
  const idx = techniques.findIndex((x) => x.id === t.id)
  const prev = techniques[idx - 1]
  const next = techniques[idx + 1]
  const kw = exampleKeywords[t.id]

  return (
    <div className="page tech-page" style={{ '--c': cat.color } as React.CSSProperties}>
      <div className="tech-main">
        <Breadcrumbs items={[{ to: '/learn', label: '学習' }, { to: `/learn/${cat.id}`, label: cat.title }, { label: t.name }]} />
        <header className="tech-head">
          <div className="chips"><Link to={`/learn/${cat.id}`} className="chip cat-chip"><Icon name={cat.icon} size={14} />{cat.title}</Link><DifficultyChip d={t.difficulty} />{t.tags.map((g) => <span key={g} className="chip small">#{g}</span>)}</div>
          <h1>{t.name}</h1>
          <div className="tech-actions">
            <FavButton on={s.fav} onClick={() => toggleFavTechnique(t.id)} />
            <button type="button" className={`btn small ${s.done ? 'ok' : 'ghost'}`} onClick={() => toggleCompleted(t.id)} aria-pressed={s.done}>
              {s.done ? '✓ 学習済み' : '学習済みにする'}
            </button>
          </div>
        </header>

        <Section id="summary" title="一言でいうと">
          <p className="one-line"><RichText text={t.oneLine} /></p>
          <h3>どのような効果があるか</h3>
          <ul>{t.effects.map((e, i) => <li key={i}>{e}</li>)}</ul>
          <h3>使用場面</h3>
          <div className="chips">{t.scenes.map((e, i) => <span key={i} className="chip">{e}</span>)}</div>
        </Section>

        <Section id="explain" title="詳しい説明">
          <div className="level-tabs" role="tablist" aria-label="説明レベル">
            {LEVELS.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={level === k} className={level === k ? 'active' : ''} onClick={() => setLevel(k)}>{l}</button>
            ))}
          </div>
          <div className="level-body" role="tabpanel">
            <p><RichText text={t.levels[level]} /></p>
            <p className="muted small">
              {level === 'beginner' && '専門用語を少なめにした入門説明です。'}
              {level === 'intermediate' && '仕組みと具体的な使い方の説明です。'}
              {level === 'advanced' && '理論的背景・応用・技法の組み合わせの説明です。'}
            </p>
          </div>
        </Section>

        <Section id="diagram" title="図解">
          <Diagram id={t.diagram} caption={t.diagramCaption} />
          {t.compare && (
            <div className="compare">
              <Diagram id={t.compare.good} caption={t.compare.goodCaption} />
              <Diagram id={t.compare.bad} caption={t.compare.badCaption} />
            </div>
          )}
        </Section>

        <Section id="steps" title="手順">
          <ol className="steps">{t.steps.map((e, i) => <li key={i}><RichText text={e} /></li>)}</ol>
        </Section>

        <Section id="examples" title="写真・イラストでの使用例">
          <div className="grid-2">
            <div className="card example"><h3>現実の写真では</h3><p><RichText text={t.photoExample} /></p></div>
            <div className="card example"><h3>イラストでは</h3><p><RichText text={t.illustExample} /></p></div>
          </div>
          {kw && (
            <p className="muted small">
              実際の写真作例（外部サイト・各サイトのライセンスに従って閲覧してください）：
              {exampleSearch(kw).map((l) => <a key={l.url} className="ext" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
            </p>
          )}
        </Section>

        <Section id="vrchat" title="VRChatでの使用方法">
          <div className="card vrc">
            <p><RichText text={t.vrchat} /></p>
            {t.vrchatLimits && <p className="limit"><strong>VRChatで難しい点と代替手段：</strong><RichText text={t.vrchatLimits} /></p>}
            {t.category === 'vrchat' && (
              <p className="small">⚠ VRChatの機能は更新されます。操作前に <a href="https://wiki.vrchat.com/wiki/Camera/ja" target="_blank" rel="noopener noreferrer">VRChat Wiki – Camera</a> で最新仕様を確認してください。</p>
            )}
          </div>
        </Section>

        <Section id="cautions" title="使用するときの注意点・よくある失敗">
          <ul>{t.cautions.map((e, i) => <li key={i}><RichText text={e} /></li>)}</ul>
          <div className="failures">
            {t.failures.map((f, i) => (
              <div key={i} className="failure">
                <p className="ng-line"><span className="chip small ng">失敗</span> {f.mistake}</p>
                <p className="ok-line"><span className="chip small ok">改善</span> {f.fix}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="exercise" title="実践課題">
          <div className="card exercise"><p><RichText text={t.exercise} /></p></div>
          <h3>関連するミニゲーム</h3>
          <GameLinks ids={t.relatedGames} />
          {['focal-length', 'compression', 'camera-angle', 'perspective-drawing'].includes(t.id) && (
            <p><Link className="btn ghost small" to="/simulator/lens">焦点距離・画角シミュレーターで試す</Link></p>
          )}
        </Section>

        <Section id="related" title="関連用語・関連技法">
          <h3>関連用語</h3><TermLinks ids={t.relatedTerms} />
          <h3>関連技法</h3><TechLinks ids={t.relatedTechniques} />
        </Section>

        <Section id="quiz" title="理解度クイズ">
          <Quiz questions={t.quiz} />
        </Section>

        <Section id="refs" title="参考資料">
          <RefLinks ids={t.referenceIds} />
          <p className="muted small">本ページの内容は上記の資料などを参考に独自に再構成したものです。</p>
        </Section>

        <div className="pager">
          {prev ? <Link to={`/technique/${prev.id}`}>← {prev.name}</Link> : <span />}
          {next ? <Link to={`/technique/${next.id}`}>{next.name} →</Link> : <span />}
        </div>
      </div>
      <aside className="toc" aria-label="目次">
        <p className="nav-head">目次</p>
        <ul>{toc.map(([id, l]) => <li key={id}><a href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }) }}>{l}</a></li>)}</ul>
      </aside>
    </div>
  )
}
