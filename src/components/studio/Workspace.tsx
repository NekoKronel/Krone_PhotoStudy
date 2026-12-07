import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Decomposition, Finding } from '../../lib/decompose'
import { analysisLayers, certaintyMeta, layerById, unknownItems, viewModes } from '../../data/studio'
import type { LayerId } from '../../data/studio-types'
import { Icon } from '../Icon'
import { Viewer } from './Viewer'
import { FindingCard, type Level } from './FindingCard'
import { RecipePanel } from './RecipePanel'
import { LearnPanel } from './LearnPanel'
import { ComparePanel, type AfterState } from './ComparePanel'

const LEVEL_KEY = 'vva:studio:level'
const readLevel = (): Level => { try { return localStorage.getItem(LEVEL_KEY) === 'expert' ? 'expert' : 'beginner' } catch { return 'beginner' } }
const ORDER: LayerId[] = ['comp', 'camera', 'light', 'color', 'depth', 'gaze', 'fx', 'illust', 'mood']

type Tab = 'cards' | 'recipe' | 'learn' | 'compare'

export interface WorkspaceProps {
  src: string
  pixels: ImageData | null
  result: Decomposition
  kind: 'photo' | 'illust'
  source: 'own' | 'reference'
  title: string
  after?: AfterState
  onSetAfter: (dataUrl: string, result: Decomposition) => Promise<void> | void
  onClearAfter: () => void
  onPose: (v: boolean | null) => void
  quizBest?: number
  onQuizDone?: (score: number) => void
}

export function Workspace(p: WorkspaceProps) {
  const { result: d } = p
  const [mode, setMode] = useState('all')
  const [enabled, setEnabled] = useState<LayerId[]>(['comp', 'light', 'gaze', 'camera'])
  const [overlay, setOverlay] = useState(true)
  const [compare, setCompare] = useState(false)
  const [level, setLevelS] = useState<Level>(readLevel)
  const [tab, setTab] = useState<Tab>('cards')
  const [selected, setSelected] = useState<string>()
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [pinned, setPinned] = useState(true)
  // 画像エリア全体（モード切替・画像・表示切替）が画面の高さに収まるよう、画像の最大の高さを決める。
  // PC：上に固定した画像エリアが画面からはみ出すと、解析を一番下までスクロールしないと画像の下側や操作が見えなくなるため。
  // スマホ：画像を上部に固定するので、解析結果を読む領域を残すため画面の約3割に抑える。
  const pinRef = useRef<HTMLDivElement>(null)
  // 画像の欄の最大の高さ。PC：上部に固定した画像が画面の高さいっぱいに収まるように。
  // スマホ・タブレット：画像を上部に固定するときは、下で解析結果を読めるよう画面の約45%に抑える。
  useLayoutEffect(() => {
    const el = pinRef.current
    if (!el) return
    const calc = () => {
      const stage = el.querySelector('.viewer-stage') as HTMLElement | null
      if (!stage) return
      const wide = window.matchMedia('(min-width: 1001px)').matches
      const extra = el.scrollHeight - stage.offsetHeight // 比較スライダーなど画像以外の高さ
      const avail = wide ? window.innerHeight - 64 - extra - 12 : window.innerHeight * 0.45 - extra
      el.style.setProperty('--viewer-max-h', `${Math.round(Math.max(180, avail))}px`)
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    window.addEventListener('resize', calc)
    return () => { ro.disconnect(); window.removeEventListener('resize', calc) }
  }, [])
  const setLevel = (l: Level) => { setLevelS(l); try { localStorage.setItem(LEVEL_KEY, l) } catch { /* 保存できなくても動作は続ける */ } }

  useEffect(() => { setSelected(undefined); setOpen({}) }, [d])
  const vm = viewModes.find((v) => v.id === mode)!
  const visibleLayers = mode === 'all' ? enabled : vm.layers
  const sorted = useMemo(() => [...d.findings].sort((a, b) => ORDER.indexOf(a.layer) - ORDER.indexOf(b.layer)), [d])
  const drawn = sorted.filter((f) => visibleLayers.includes(f.layer) || f.id === selected)
  const cardLayers = mode === 'all' || mode === 'photo' ? ORDER : vm.layers
  const present = new Set(d.findings.map((f) => f.layer))

  const select = (f: Finding | string | undefined, scroll = true) => {
    const id = typeof f === 'string' ? f : f?.id
    setSelected(id)
    if (!id) return
    const ff = d.findings.find((x) => x.id === id)
    if (ff && ff.layer !== 'mood' && mode !== 'all' && !viewModes.find((v) => v.id === mode)!.layers.includes(ff.layer)) setMode(ff.layer)
    if (ff && ff.layer !== 'mood' && mode === 'all' && !enabled.includes(ff.layer)) setEnabled((e) => [...e, ff.layer])
    if (scroll && tab === 'cards') setTimeout(() => document.getElementById(`finding-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50)
  }

  return (
    <div className="studio">
      <div className={`studio-view ${pinned ? 'pinned' : ''}`}>
        <div className="seg modes" role="tablist" aria-label="表示モード">
          {viewModes.map((v) => {
            const n = v.layers.filter((l) => present.has(l)).length
            return <button key={v.id} type="button" role="tab" aria-selected={mode === v.id} className={mode === v.id ? 'active' : ''} disabled={v.layers.length > 0 && n === 0} onClick={() => setMode(v.id)}>{v.name}</button>
          })}
        </div>
        {mode === 'all' && (
          <div className="layer-toggles" aria-label="表示する分析レイヤー">
            {analysisLayers.filter((l) => l.id !== 'mood' && present.has(l.id)).map((l) => (
              <label key={l.id} className="layer-chip" style={{ '--c': l.color } as React.CSSProperties}>
                <input type="checkbox" checked={enabled.includes(l.id)} onChange={(e) => setEnabled((x) => (e.target.checked ? [...x, l.id] : x.filter((y) => y !== l.id)))} />
                <span>{l.short}</span>
              </label>
            ))}
          </div>
        )}
        <div className="toggle-row small">
          <label className="check"><input type="checkbox" checked={overlay} onChange={(e) => setOverlay(e.target.checked)} /> 分析ポイントを表示</label>
          <label className="check"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> 元画像と比較</label>
          <label className="check mobile-only"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> 画像を上に固定</label>
          <span className="muted hint-text">画像をクリックすると、近くの分析箇所の解説を開きます。右上のボタン・Ctrl＋ホイール・ピンチで拡大。</span>
        </div>
        <p className="small muted map-note">{vm.map === 'tone3' ? '背景：明暗を3階調にした表示。' : vm.map === 'palette' ? '背景：主要な色だけに置き換えた表示。' : vm.map === 'depth' ? '背景：前景（橙）・中景（緑）・背景（青）の推定。' : vm.map === 'heat' ? '背景：目を引きやすい場所ほど赤い表示（推定）。' : vm.map === 'gray' ? '背景：グレースケール（明暗だけを見る）。' : ''}</p>
        {/* 固定するのは画像だけ（操作・説明はページと一緒にスクロールし、画像を最大限大きく表示する） */}
        <div ref={pinRef} className="viewer-pin">
          <Viewer src={p.src} pixels={p.pixels} result={d} map={vm.map} findings={drawn} selected={selected} onSelect={(id) => select(id)} showOverlay={overlay} compare={compare} alt={`${p.title}（分析中の画像）`} />
        </div>
      </div>

      <div className="studio-side">
        <div className="studio-tabs" role="tablist" aria-label="分析結果">
          {([['cards', '分析結果', 'analyze'], ['recipe', '撮影レシピ', 'plan'], ['learn', '学ぶ', 'learn'], ['compare', '再現・Before/After', 'review']] as const).map(([k, l, ic]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}><Icon name={ic} size={16} />{l}</button>
          ))}
        </div>
        {tab === 'cards' && (
          <div>
            <div className="toggle-row small level-row">
              <span className="muted">解説：</span>
              <span className="seg" role="group" aria-label="解説の詳しさ">
                <button type="button" className={level === 'beginner' ? 'active' : ''} onClick={() => setLevel('beginner')}>初心者向け</button>
                <button type="button" className={level === 'expert' ? 'active' : ''} onClick={() => setLevel('expert')}>専門的</button>
              </span>
              <span className="cert-legend">{(['high', 'estimate'] as const).map((c) => <span key={c} className={`cert cert-${c}`} title={certaintyMeta[c].desc}>{certaintyMeta[c].label}</span>)}</span>
            </div>
            <p className="small muted">{level === 'beginner'
              ? '初心者向け：各項目を開いたとき、その特徴が「何か」「どう見えるか」をやさしい言葉で説明します。'
              : '専門的：各項目を開いたとき、その特徴が「なぜそう見えるのか（仕組み）」と「使い方のコツ」を説明し、判断の根拠（画像から測った数値など）も表示します。'}
              {' '}切り替わるのは解説の文章だけで、分析結果の項目は同じです。</p>
            <p className="small muted">「高い確度」は明るさ・色・比率など画像上で測れる特徴、「推定」は画像から可能性を判断した特徴です。撮影者の意図や実際の機材を断定するものではありません。</p>
            {cardLayers.filter((l) => present.has(l)).map((l) => (
              <section key={l} className="layer-sec">
                <h3 style={{ color: layerById[l].color }}><Icon name={layerById[l].icon} size={18} /> {layerById[l].name}</h3>
                {sorted.filter((f) => f.layer === l).map((f) => (
                  <FindingCard key={f.id} f={f} level={level} kind={p.kind} selected={selected === f.id} open={!!open[f.id] || selected === f.id}
                    onToggle={() => setOpen((o) => ({ ...o, [f.id]: !(o[f.id] || selected === f.id) }))} onShow={() => select(selected === f.id ? undefined : f, false)} />
                ))}
              </section>
            ))}
            <section className="layer-sec unknown-sec">
              <h3><span className="cert cert-unknown">判断困難</span> 画像だけでは判断できない情報</h3>
              <ul className="small">
                {d.unknown.map((u) => <li key={u.id}>{u.why}</li>)}
                {unknownItems.filter((u) => (!u.only || u.only === p.kind) && (!['pose', 'light-setting', 'world-name'].includes(u.id) || !d.unknown.length)).map((u) => <li key={u.id}><strong>{u.label}：</strong>{u.note}</li>)}
              </ul>
            </section>
          </div>
        )}
        {tab === 'recipe' && <RecipePanel d={d} kind={p.kind} title={p.title} />}
        {tab === 'learn' && <LearnPanel d={d} findings={sorted.filter((f) => f.layer !== 'mood')} level={level} source={p.source} onSelect={(f) => select(f, false)} quizBest={p.quizBest} onQuizDone={p.onQuizDone} />}
        {tab === 'compare' && <ComparePanel before={d} beforeSrc={p.src} beforePixels={p.pixels} layers={ORDER} kind={p.kind} map={vm.map} after={p.after} onSetAfter={p.onSetAfter} onClear={p.onClearAfter} onPose={p.onPose} />}
      </div>
    </div>
  )
}
