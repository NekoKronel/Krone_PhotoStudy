import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { gameById, techniqueById } from '../data'
import { PoseFigure, neutralPose, type Pose } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, pick, useGameRecord, useRounds, type Check, type Level } from './common'

type Cat = 'comp' | 'angle' | 'light' | 'palette' | 'pose' | 'bg'
const catInfo: Record<Cat, { label: string; tech: string; options: Record<string, string> }> = {
  comp: { label: '構図', tech: 'rule-of-thirds', options: { thirdsL: '三分割（左寄せ）', center: '日の丸（中央）', space: 'ネガティブスペース（小さく端に）' } },
  angle: { label: 'アングル', tech: 'camera-angle', options: { low: 'ローアングル', eye: 'アイレベル', high: 'ハイアングル' } },
  light: { label: '光', tech: 'light-direction', options: { front: '順光', oblique: '斜光', side: 'サイド光', back: '逆光（リム）' } },
  palette: { label: '配色', tech: 'color-temperature-mood', options: { sunset: '夕暮れ（暖色光×寒色影）', night: '夜の街（寒色×ネオン）', forest: '幻想の森（類似色の緑）', pastel: 'パステル（明るく可愛い）' } },
  pose: { label: 'ポーズ', tech: 'line-of-action', options: { open: '開いたV字（喜び・力）', quiet: '閉じた・うつむき', contra: '片足重心の立ち姿', turn: '振り返り（顔だけこちら）' } },
  bg: { label: '背景', tech: 'environmental-storytelling', options: { sea: '夕方の海辺', city: '夜の街', forest: '霧の森', room: '白い部屋' } },
}
const cats = Object.keys(catInfo) as Cat[]
type Sel = Record<Cat, string>
type Rule = Record<string, [2 | 1 | 0, string]> // 2=最適 1=可 0=合わない

interface Theme { title: string; brief: string; rules: Record<Cat, Rule>; summary: ReactNode }
const themes: Theme[] = [
  { title: '切ない別れ', brief: '夕暮れの海で、去っていく人を見送る。温かい思い出と寂しさが混ざる一枚。',
    rules: {
      comp: { space: [2, '小さな人物と広い余白が、孤独と喪失感を語ります'], thirdsL: [1, '自然ですが、余白をもっと大きくすると寂しさが増します'], center: [0, '中央配置は強さ・正面性が出て、切なさと合いにくい'] },
      angle: { eye: [2, '対等な目線で、静かに寄り添う視点'], high: [2, '見下ろすと小ささ・弱さが出て、寂しさが強まります'], low: [0, '見上げると強く堂々として、別れの切なさと逆の印象'] },
      light: { back: [2, '夕日の逆光は輪郭を光らせ、郷愁と儚さを生みます'], side: [1, '陰影でドラマは出ますが、逆光ほどの儚さはない'], oblique: [1, '自然ですが、感情の強さは控えめ'], front: [0, '順光は平坦で説明的。感情が乗りにくい'] },
      palette: { sunset: [2, '暖かい光（思い出）と寒色の影（寂しさ）の対比がテーマそのもの'], night: [1, '寂しさは出ますが、夕暮れの温かさが失われます'], forest: [0, '緑の類似色は穏やかで、別れの感情と結びつきにくい'], pastel: [0, 'パステルは明るく可愛い印象で、切なさと合わない'] },
      pose: { quiet: [2, '閉じた姿勢とうつむきが、内向的な感情を伝えます'], turn: [2, '振り返りは「去る／見送る」瞬間を感じさせます'], contra: [1, '自然ですが感情は弱め'], open: [0, '開いたV字は喜び・解放の形で、テーマと逆'] },
      bg: { sea: [2, '水平線と夕方の海は、別れと時間の経過を象徴します'], city: [1, '孤独は出ますが、夕暮れの郷愁は弱くなります'], forest: [0, '幻想的すぎて別れの現実感が薄れます'], room: [0, '情報がなく、物語（場所）が伝わりません'] },
    },
    summary: <p>「切なさ」は、余白（孤独）・逆光（儚さ）・暖色と寒色の対比（温かさと寂しさ）・閉じたポーズ（内向）の組み合わせで作られます。すべての選択が同じ感情を指しているほど、写真は強くなります。</p> },
  { title: '力強いヒーロー', brief: 'ネオンの街に立つ、頼れる主人公。見る人が「かっこいい」と感じる一枚。',
    rules: {
      comp: { center: [2, '中央配置は正面性と強さ。ヒーローの存在感を最大に'], thirdsL: [1, 'バランスは良いが、存在感はやや控えめ'], space: [0, '小さく端に置くと、弱さや孤独に見えます'] },
      angle: { low: [2, '見上げるローアングルは、被写体を大きく強く見せる定番'], eye: [1, '対等で自然だが、迫力は控えめ'], high: [0, '見下ろすと小さく弱く見えます'] },
      light: { side: [2, 'サイド光の強い陰影が、意志の強さと立体感を出します'], back: [2, 'リムライトが輪郭を際立たせ、暗い街から主人公を切り離します'], oblique: [1, '自然だがドラマ性は控えめ'], front: [0, '順光は平坦で迫力が出ません'] },
      palette: { night: [2, '寒色の夜にネオンのアクセント。都会的でクールな対比'], sunset: [1, 'ドラマはありますが、クールさより郷愁が勝ちます'], forest: [0, '穏やかな類似色は力強さと合いにくい'], pastel: [0, 'パステルは可愛さの配色で、迫力と逆'] },
      pose: { contra: [1, '余裕のある立ち姿。もう少し力強さがほしい'], open: [2, '大きく開いた形は、力と自信を示します'], quiet: [0, '閉じた姿勢は弱さ・内向に見えます'], turn: [1, 'クールさは出るが、正面の迫力は弱い'] },
      bg: { city: [2, '高い建物とネオンは、ヒーローの舞台に最適'], sea: [1, '開放感はあるが、力強さより情緒が勝ちます'], forest: [0, '霧の森は神秘的で、ヒーローの力強さと方向が違います'], room: [0, '背景に物語がなく、スケールが出ません'] },
    },
    summary: <p>力強さは、ローアングル（大きく見せる）・中央配置（正面性）・硬い陰影やリムライト（ドラマと分離）・開いたシルエット（自信）で作られます。背景のスケールも、主人公の大きさを引き立てます。</p> },
  { title: '幻想的な森の精', brief: '霧の森の奥にたたずむ、不思議な存在。息をのむような神秘的な一枚。',
    rules: {
      comp: { space: [2, '広い霧の空間に小さく置くと、神秘性と森の深さが出ます'], thirdsL: [2, '自然な配置で、森の空間も見せられます'], center: [1, '神々しさは出ますが、空間の神秘性は弱め'] },
      angle: { eye: [2, '静かにのぞき見るような視点'], low: [1, '神々しさは出るが、森の奥行きが見えにくい'], high: [1, '俯瞰は客観的で、神秘性がやや薄れます'] },
      light: { back: [2, '霧の中の逆光は光芒を生み、最も幻想的'], side: [1, '陰影は美しいが、霧の光は弱い'], oblique: [1, '自然だが神秘性は控えめ'], front: [0, '順光は霧を平坦に見せ、幻想性が消えます'] },
      palette: { forest: [2, '緑の類似色でまとめると、静かな統一感と神秘性'], night: [1, '神秘的だが森らしさは弱い'], sunset: [1, '温かい幻想にはなるが、森の静けさとは方向が違う'], pastel: [0, '明るいパステルは神秘性より可愛さが勝ちます'] },
      pose: { contra: [2, '静かでしなやかな立ち姿が、人ならざる優雅さを表します'], turn: [2, '振り返りは「見つかった」瞬間の物語を生みます'], quiet: [1, '静けさはあるが、存在感が弱い'], open: [0, '元気なV字は神秘的な雰囲気と合いません'] },
      bg: { forest: [2, '霧の森は空気遠近法と光芒の舞台'], sea: [0, '開けた海は森の精の世界観と合いません'], city: [0, '人工的な街は幻想の世界観を壊します'], room: [0, '背景がなく世界観が伝わりません'] },
    },
    summary: <p>幻想性の鍵は「空気」です。霧（空気遠近法）と逆光が光の筋を生み、類似色の限定パレットが静けさを作ります。人物は小さめに配置し、空間そのものに語らせましょう。</p> },
  { title: '爽やかなアイコン写真', brief: 'SNSのアイコンに使う、明るく親しみやすい一枚。小さく表示されても顔が分かること。',
    rules: {
      comp: { center: [2, '中央配置は正方形トリミングに強く、アイコン向き'], thirdsL: [1, '自然だが、アイコンにトリミングすると顔が端に寄ります'], space: [0, '小さく写ると、アイコンサイズでは顔が分かりません'] },
      angle: { eye: [2, '目の高さは親しみやすく自然'], high: [2, '少し見下ろすと上目遣いで可愛らしく'], low: [0, '見上げると威圧感が出て、親しみやすさと逆'] },
      light: { front: [2, '順光は顔が明るく、小さくても表情が分かります'], oblique: [2, '斜光は明るさと立体感を両立'], side: [0, '顔の半分が影になり、小さく表示すると暗く見えます'], back: [0, '逆光は顔が暗くなりがちで、アイコンには不向き'] },
      palette: { pastel: [2, '明るいパステルは爽やかで親しみやすい'], forest: [1, '爽やかさはあるが、やや落ち着いた印象'], sunset: [1, '温かいが、ドラマが強め'], night: [0, '暗い配色は小さな表示で顔が沈みます'] },
      pose: { turn: [2, '振り返りの斜め顔は立体的で魅力的'], open: [2, '開いたポーズは明るく元気'], contra: [1, '自然だが、アイコンでは上半身しか写りません'], quiet: [0, 'うつむきは顔が見えず、暗い印象'] },
      bg: { room: [2, 'シンプルな明るい背景は、主役の顔を最も目立たせます'], sea: [1, '爽やかだが、夕方の色はドラマが強め'], forest: [0, '霧の森は情報が多く、小さな表示で散らかります'], city: [0, '暗く情報量の多い背景はアイコンに不向き'] },
    },
    summary: <p>アイコンは「小さく表示しても伝わること」が最優先です。中央配置・明るい顔（順光・斜光）・シンプルな背景・明るい配色で、顔の情報を最大化します。テーマによって「正解」の構図や光が逆転することに注目しましょう。</p> },
]

const pal: Record<string, { sky: [string, string]; ground: string; light: string; cloth: string; accent: string }> = {
  sunset: { sky: ['#f0a070', '#5a4a78'], ground: '#3a3550', light: '#ffd090', cloth: '#4a5a8a', accent: '#ffcf6a' },
  night: { sky: ['#1a2040', '#2a3260'], ground: '#141830', light: '#9ab0ff', cloth: '#2a2f48', accent: '#ff4fa8' },
  forest: { sky: ['#a8c8b0', '#5f8f78'], ground: '#3f6050', light: '#f2f0c8', cloth: '#6f9a80', accent: '#f2e6a8' },
  pastel: { sky: ['#fbe3ec', '#d9e6fb'], ground: '#f1eaf6', light: '#ffffff', cloth: '#a8bce8', accent: '#ff7aa8' },
}
const poses: Record<string, Pose> = {
  open: { ...neutralPose, torso: 3, head: -6, lUpper: -140, lLower: -155, rUpper: 140, rLower: 155, lThigh: -10, rThigh: 10 },
  quiet: { ...neutralPose, torso: -3, head: 20, lUpper: 5, lLower: 50, rUpper: -5, rLower: -50 },
  contra: { ...neutralPose, torso: -3, shoulderTilt: 10, hipTilt: -12, lThigh: -14, lShin: 4, rThigh: 2, lUpper: -14, rUpper: 30, rLower: 70 },
  turn: { ...neutralPose, torso: 6, head: -16, shoulderTilt: -6, lUpper: -10, rUpper: 25, rLower: 50 },
}

function Preview({ s }: { s: Sel }) {
  const p = pal[s.palette]
  const hz = s.angle === 'low' ? 150 : s.angle === 'high' ? 55 : 110
  const size = s.comp === 'space' ? 60 : s.angle === 'low' ? 175 : s.angle === 'high' ? 120 : 150
  const x = s.comp === 'center' ? 150 : s.comp === 'thirdsL' ? 100 : 235
  const footY = s.comp === 'space' ? Math.max(hz + 30, 170) : s.angle === 'high' ? 195 : 215
  const back = s.light === 'back'
  const lx = { front: 150, oblique: 60, side: 0, back: x + 40 }[s.light as 'front'] ?? 150
  return (
    <svg viewBox="0 0 300 200">
      <defs>
        <linearGradient id="g8sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.sky[1]} /><stop offset="1" stopColor={p.sky[0]} /></linearGradient>
        <radialGradient id="g8light" cx={lx / 300} cy={back ? 0.35 : 0.2} r="0.6"><stop offset="0" stopColor={p.light} stopOpacity={back ? 0.85 : 0.45} /><stop offset="1" stopColor={p.light} stopOpacity="0" /></radialGradient>
        <linearGradient id="g8fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.1" /><stop offset="0.6" stopColor="#fff" stopOpacity="0.45" /><stop offset="1" stopColor="#fff" stopOpacity="0.1" /></linearGradient>
      </defs>
      <rect width={300} height={200} fill={s.bg === 'room' ? '#f4f1ec' : 'url(#g8sky)'} />
      {s.bg === 'sea' && <rect y={hz} width={300} height={200 - hz} fill={p.ground} opacity={0.85} />}
      {s.bg === 'city' && <>{[[0, 40], [50, 15], [95, 55], [150, 25], [205, 45], [250, 10]].map(([bx, by], i) => <rect key={i} x={bx} y={hz - 90 + by} width={46} height={200} fill={p.ground} />)}<rect x={110} y={hz - 40} width={8} height={5} fill={p.accent} /><rect x={215} y={hz - 30} width={8} height={5} fill={p.accent} /></>}
      {s.bg === 'forest' && <>{Array.from({ length: 8 }).map((_, i) => <rect key={i} x={i * 40 + 5} y={0} width={10 + (i % 3) * 4} height={200} fill={p.ground} opacity={0.5 + (i % 2) * 0.3} />)}<rect width={300} height={200} fill="url(#g8fog)" /></>}
      {s.bg !== 'sea' && <rect y={Math.min(hz + 40, 185)} width={300} height={60} fill={s.bg === 'room' ? '#e6e0d8' : p.ground} opacity={0.9} />}
      <rect width={300} height={200} fill="url(#g8light)" />
      {back && <circle cx={lx} cy={70} r={14} fill={p.light} />}
      <g opacity={1}>
        <PoseFigure pose={poses[s.pose]} x={x} y={footY - size * 0.5} h={size} cloth={p.cloth} fill={back ? '#6a5a58' : s.light === 'side' ? '#c8a898' : '#ecd5c4'} hair="#2a2430" />
      </g>
      {back && <ellipse cx={x} cy={footY - size * 0.9} rx={size * 0.1} ry={size * 0.1} fill="none" stroke={p.light} strokeWidth={2} opacity={0.9} />}
      {s.light === 'side' && <rect x={x} y={footY - size} width={size * 0.2} height={size} fill="#000" opacity={0.25} />}
      <circle cx={x + size * 0.05} cy={footY - size * 0.62} r={Math.max(2, size * 0.02)} fill={p.accent} />
    </svg>
  )
}

export default function G08Challenge() {
  const game = gameById.g08
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(themes)
  const [s, setS] = useState<Sel>({ comp: 'thirdsL', angle: 'eye', light: 'front', palette: 'pastel', pose: 'contra', bg: 'room' })
  useEffect(() => {
    setS(Object.fromEntries(cats.map((c) => [c, pick(Object.keys(catInfo[c].options))])) as Sel)
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g08')
  const t = r.task
  // 難易度：やさしい＝「可」も高めに評価、むずかしい＝最適のみ満点
  const partial = level === 1 ? 0.7 : level === 2 ? 0.5 : 0.25
  const evaluate = () => {
    const per = cats.map((c) => { const [v, why] = t.rules[c][s[c]] ?? [0, '']; return { c, v, why } })
    const score = (per.reduce((a, x) => a + (x.v === 2 ? 1 : x.v === 1 ? partial : 0), 0) / cats.length) * 100
    return { per, score }
  }
  const res = r.done ? evaluate() : null
  const checks: Check[] = res ? res.per.map(({ c, v, why }) => ({ label: `${catInfo[c].label}：${catInfo[c].options[s[c]]}${v === 1 ? '（可）' : ''}`, ok: v === 2, detail: why })) : []

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['テーマ（撮影の依頼）を読み、構図・アングル・光・配色・ポーズ・背景を1つずつ選びます。', 'プレビューで組み合わせの雰囲気を確認できます。', '「判定する」で、各選択がテーマに合っているかと、その理由が表示されます。']}
      hints={['まずテーマの「感情」を一言で考え、すべての選択がその感情を向いているか確認しましょう。', 'テーマが変わると、同じ選択肢の評価が逆転することがあります。']}>
      <TaskTabs labels={themes.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>テーマ：{t.title}</h2><p>{t.brief}</p></div>
      <div className="stage-wrap">
        <div className="stage"><Preview s={s} /></div>
        <div className="controls card">
          {cats.map((c) => (
            <label key={c} className="ctrl"><span className="ctrl-row"><span>{catInfo[c].label}</span><Link className="small" to={`/technique/${catInfo[c].tech}`} target="_blank">？</Link></span>
              <select value={s[c]} onChange={(e) => setS({ ...s, [c]: e.target.value })}>
                {Object.entries(catInfo[c].options).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select></label>
          ))}
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); record(evaluate().score) }}>判定する</button></div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={checks} explain={<>{t.summary}<p className="small">関連：{cats.map((c) => <Link key={c} to={`/technique/${catInfo[c].tech}`} style={{ marginRight: '.6em' }}>{techniqueById[catInfo[c].tech].name}</Link>)}</p><p className="small"><Link to="/planner">このテーマでビジュアルプランナーに撮影計画を作る →</Link></p></>} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} nextLabel="次のテーマへ" />}
    </GameShell>
  )
}
