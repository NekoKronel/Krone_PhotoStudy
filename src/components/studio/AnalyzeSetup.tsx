import { analysisLayers } from '../../data/studio'
import type { LayerId } from '../../data/studio-types'
import { ALL_LAYERS, BASIC_LAYERS } from '../../lib/studio'

export interface SetupValue { kind: 'photo' | 'illust'; source: 'own' | 'reference'; layers: LayerId[] }

/** 分析の種類と分析項目の選択（追加仕様 2 の手順 2） */
export function AnalyzeSetup({ value, onChange }: { value: SetupValue; onChange: (v: SetupValue) => void }) {
  const set = (p: Partial<SetupValue>) => onChange({ ...value, ...p })
  const toggle = (l: LayerId) => set({ layers: value.layers.includes(l) ? value.layers.filter((x) => x !== l) : [...value.layers, l] })
  return (
    <div className="setup">
      <div className="setup-row">
        <span className="field-label">画像の種類</span>
        <span className="seg" role="group" aria-label="画像の種類">
          <button type="button" className={value.kind === 'photo' ? 'active' : ''} onClick={() => set({ kind: 'photo' })}>写真</button>
          <button type="button" className={value.kind === 'illust' ? 'active' : ''} onClick={() => set({ kind: 'illust' })}>イラスト</button>
        </span>
        <span className="small muted">
          {value.kind === 'illust'
            ? 'イラスト：主線（輪郭線）と塗り方（アニメ塗り／グラデーションの多い塗り）も判定します。広角・望遠・ボケ・周辺減光・フレアなどレンズ由来の項目は「そう見える描き方」として判定し、確度は「推定」までにします。手描きの線と区別できないため、線の曲がりからの魚眼の判定はしません。解説では「イラストの技法をVRChat撮影に応用する」を最初に出します。'
            : '写真：レンズ・カメラによる効果として判定します。主線や塗り方の判定はしません。解説の最後に「イラストとの関係」を補足として出します。'}
        </span>
      </div>
      <div className="setup-row">
        <span className="field-label">画像の出どころ</span>
        <span className="seg" role="group" aria-label="画像の出どころ">
          <button type="button" className={value.source === 'own' ? 'active' : ''} onClick={() => set({ source: 'own' })}>自分の作品</button>
          <button type="button" className={value.source === 'reference' ? 'active' : ''} onClick={() => set({ source: 'reference' })}>参考作品（好きな写真・イラスト）</button>
        </span>
        <span className="small muted">{value.source === 'own' ? '改善提案を中心に表示します。' : '分解して学ぶ・再現チャレンジを中心に表示します。他の人の作品は自分の学習用にとどめ、無断で公開しないでください。'}</span>
      </div>
      <div className="setup-row">
        <span className="field-label">分析項目</span>
        <span className="btn-row tight">
          <button type="button" className={`chip ${sameSet(value.layers, BASIC_LAYERS) ? 'active' : ''}`} onClick={() => set({ layers: BASIC_LAYERS })}>基本（構図・色彩・光と影）</button>
          <button type="button" className={`chip ${sameSet(value.layers, ALL_LAYERS) ? 'active' : ''}`} onClick={() => set({ layers: ALL_LAYERS })}>すべて</button>
        </span>
      </div>
      <div className="layer-toggles">
        {analysisLayers.map((l) => (
          <label key={l.id} className="layer-chip" style={{ '--c': l.color } as React.CSSProperties} title={l.desc}>
            <input type="checkbox" checked={value.layers.includes(l.id)} onChange={() => toggle(l.id)} />
            <span>{l.name}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
