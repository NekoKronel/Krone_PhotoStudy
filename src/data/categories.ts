import type { Category } from './types'

const t = (label: string, techniqueId?: string, termId?: string) => ({ label, techniqueId, termId })

export const categories: Category[] = [
  {
    id: 'photo-basics', order: 1, title: '写真撮影の基礎', short: '基礎', icon: 'camera', color: '#3b82c4',
    intro: '露出・ピント・光の基本。すべての撮影の土台になる知識です。',
    overview: [
      '写真は「光を記録する」ことです。どれだけの光を（露出）、どこにピントを合わせて（フォーカス・被写界深度）、どんな色の光で（ホワイトバランス）記録するかが、写真の基本的な性質を決めます。',
      'VRChatのカメラは現実のカメラとは仕組みが異なります。現実のカメラ設定（絞り・シャッター・ISO）の多くは、VRChatではワールドの照明・カメラのズーム・画像処理のボケ・撮影後の編集が担います。このカテゴリでは、現実の仕組みを理解したうえで、VRChatでは何がそれに当たるのかを毎回明確にします。VRChatに存在しない設定を、存在するかのようには説明しません。',
    ],
    topics: [
      t('写真とは何か・露出', 'exposure-triangle'), t('ISO感度', undefined, 'iso'), t('シャッタースピード', undefined, 'shutter-speed'), t('絞り', undefined, 'aperture'),
      t('ホワイトバランス', 'white-balance'), t('焦点距離', 'focal-length'), t('ピント', undefined, 'focus'), t('被写界深度・背景ボケ', 'depth-of-field'),
      t('ノイズ', undefined, 'noise'), t('コントラスト', undefined, 'contrast'), t('ダイナミックレンジ', undefined, 'dynamic-range'), t('露出補正', undefined, 'exposure-comp'),
      t('逆光', 'backlight'), t('順光・サイド光・斜光', 'light-direction'), t('ゴールデンアワー・ブルーアワー', 'time-of-day'),
    ],
    relatedGames: ['g03'], referenceIds: ['cambridge', 'adobe-photo', 'nikon-college'],
  },
  {
    id: 'photo-composition', order: 2, title: '写真の構図・画面設計', short: '構図', icon: 'thirds', color: '#e07a2e',
    intro: '何をどこに置くか。視線を導き、感情を伝える画面の設計。',
    overview: [
      '構図は「正解のルール」ではなく、「伝えたい印象を作るための道具」です。三分割は自然さ、日の丸は強さ、対角線は動き、シンメトリーは静けさ、ネガティブスペースは余韻、と、それぞれ得意な表現があります。',
      'まずは三分割構図を基本として身につけ、そこから表現の目的に応じて他の構図を使い分けましょう。多くの名作写真は、複数の構図（三分割＋リーディングライン＋前景）を組み合わせています。',
    ],
    topics: [
      t('三分割構図', 'rule-of-thirds'), t('日の丸構図', 'center-composition'), t('対角線構図', 'diagonal'), t('三角形構図', 'triangle-composition'),
      t('黄金比・黄金螺旋', 'golden-ratio'), t('シンメトリー構図', 'symmetry'), t('リーディングライン・放射線構図・視線誘導', 'leading-lines'), t('フレーム内フレーム', 'frame-in-frame'),
      t('ネガティブスペース', 'negative-space'), t('パターン構図・視覚的重心・非対称バランス・情報整理', 'visual-weight'), t('前景・中景・背景／奥行き表現', 'fg-mg-bg'),
    ],
    relatedGames: ['g01', 'g06', 'g07'], referenceIds: ['adobe-photo', 'nikon-college'],
  },
  {
    id: 'illust-composition', order: 3, title: 'イラストの構図・画面設計', short: 'イラスト構図', icon: 'pen', color: '#a05cc0',
    intro: 'イラストやコンセプトアートの画面設計を、写真に応用する。',
    overview: [
      'イラストは画面のすべてを作者が決められるため、「なぜそこに置くのか」の理論が非常に発達しています。写真は「現実（ワールド）から選ぶ」、イラストは「ゼロから作る」という違いはありますが、見る人の目の動き方は同じです。',
      '写真との最大の共通点は「視線誘導」と「情報の優先順位」です。違いは、写真では背景や光を自由に描き換えられないこと。そのため写真では、イラストの理論を「場所選び・立ち位置・アングル・編集」に翻訳して使います。',
    ],
    topics: [
      t('サムネイル構図', 'thumbnail'), t('シルエット構図', 'silhouette'), t('ビジュアルヒエラルキー・画面の情報整理・キービジュアル設計', 'visual-hierarchy'),
      t('フォーカルポイント・コントラスト設計', 'focal-contrast'), t('ラインオブアクション', 'line-of-action'), t('視覚的リズム', undefined, 'visual-rhythm'),
      t('形状言語・大中小の形状配置', 'shape-language'), t('余白の設計', 'negative-space'), t('視線の流れ', 'leading-lines'),
    ],
    relatedGames: ['g09', 'g11', 'g08'], referenceIds: ['clip-tips', 'proko', 'ctrlpaint'],
  },
  {
    id: 'camera-lens', order: 4, title: 'カメラ・レンズ・パース', short: 'カメラ', icon: 'lens', color: '#1f9e94',
    intro: '画角・距離・高さで変わる見え方と、空間の遠近法。',
    overview: [
      '現実のレンズは焦点距離（mm）で画角が決まり、VRChatや3DCGでは主にズーム・視野角（FOV）で画角を決めます。仕組みは違いますが、「写る範囲」と「カメラと被写体の距離による遠近感」の考え方は共通です。',
      'パース（遠近法）は、写真では「カメラの位置と向き」で決まり、イラストでは消失点を作図して描きます。どちらも、アイレベル（カメラの高さ）と消失点を意識することで、空間を意図通りに見せられます。',
    ],
    topics: [
      t('焦点距離・画角・広角・標準・望遠', 'focal-length'), t('圧縮効果・遠近感', 'compression'), t('パースペクティブ・遠近法・一点／二点／三点透視・消失点', 'perspective-drawing'),
      t('カメラアングル・ハイ／ロー／アイレベル', 'camera-angle'), t('魚眼的表現', undefined, 'fisheye'),
    ],
    relatedGames: ['g02', 'g13'], referenceIds: ['cambridge', 'clip-tips'],
  },
  {
    id: 'posing', order: 5, title: 'キャラクター・ポージング', short: 'ポーズ', icon: 'person', color: '#d9507a',
    intro: 'アバターの魅力を引き出すポーズ・顔の向き・手・シルエット。',
    overview: [
      'ポーズの良し悪しは「正解・不正解」ではなく、「撮影のテーマに合っているか」で判断します。元気な写真には開いたポーズ、切ない写真には閉じたポーズ、かっこいい写真には力強いライン、というように、感情とポーズを結びつけて考えましょう。',
      'VRChatでは、フルボディトラッキング（FBT）の有無、コントローラーの種類、アバターのジェスチャー設定によって、取れるポーズが大きく変わります。このカテゴリでは、どの環境でも使える「上半身・顔・手・カメラアングル」でのポーズ作りも重視します。',
    ],
    topics: [
      t('ジェスチャードローイング・ラインオブアクション', 'line-of-action'), t('シルエット・重なり回避', 'silhouette'), t('重心設計・身体のバランス・ポーズの非対称性', 'weight-balance'),
      t('顔の向き・顔の角度・視線・表情設計', 'gaze-direction'), t('手の表情・身体のライン・衣装と髪の見せ方', 'hands-expression'),
    ],
    relatedGames: ['g05', 'g09', 'g12'], referenceIds: ['proko', 'clip-tips'],
  },
  {
    id: 'lighting', order: 6, title: 'ライティング・光と影', short: 'ライティング', icon: 'sun', color: '#d9a014',
    intro: '光の方向・強さ・硬さ・色。写真の雰囲気の大半を決める要素。',
    overview: [
      '写真は光の芸術です。同じアバター・同じ構図でも、光の方向・強さ・硬さが変わるだけで、明るく爽やかな写真にも、暗くドラマチックな写真にもなります。',
      'VRChatでは多くの場合、自分で照明を持ち込めません。つまり「ライティングする」とは「ワールドの光をよく観察し、光に対して自分をどこに置くか」を選ぶことです。ライトを配置できる撮影用ワールドや、アバター・シェーダーによる光の反応の違いについても触れます。',
    ],
    topics: [
      t('光源の種類・光の方向', 'light-direction'), t('光の強さ・キーライト・フィルライト・リムライト・バックライト', 'key-fill-rim'), t('光の硬さ・柔らかさ・バウンスライト・反射光', 'hard-soft-light'),
      t('影の種類・フォームシャドウ・キャストシャドウ・AO・明暗設計・バリュー構成・グレースケール・ハーフトーン', 'value-structure'),
      t('ハイライト', undefined, 'highlight'), t('フォグ', 'atmospheric-perspective'), t('逆光表現', 'backlight'),
    ],
    relatedGames: ['g03', 'g11'], referenceIds: ['strobist', 'cambridge', 'ctrlpaint'],
  },
  {
    id: 'color', order: 7, title: '色彩・カラーキー', short: '色彩', icon: 'palette', color: '#d24a4a',
    intro: '色の三属性・配色・面積比・色彩設計で写真の世界観を統一する。',
    overview: [
      '色は感情を最も直接的に伝える要素です。ただし、色を「たくさん使う」ほど良くなるわけではありません。使う色を絞り、量に差をつけ、主役にアクセントを置くことで、まとまりと焦点のある写真になります。',
      'VRChatでは、アバターの色（変えにくい）、ワールドの色（選べる）、照明の色（ワールド次第）、編集での色（自由）の4つを組み合わせて色彩を統一します。カラーキーで方針を決めてから、ワールドを選び、編集で仕上げるのが基本の流れです。',
    ],
    topics: [
      t('色相・明度・彩度', 'color-attributes'), t('色温度・暖色・寒色・色彩心理', 'color-temperature-mood'), t('補色・類似色・色彩調和', 'color-harmony'),
      t('ドミナントカラー・アクセントカラー・色の面積比', 'color-ratio'), t('カラーキー・カラーパレット・限定色パレット', 'color-key'),
      t('色による奥行き', 'atmospheric-perspective'), t('コントラスト', 'focal-contrast'),
    ],
    relatedGames: ['g04', 'g10'], referenceIds: ['ctrlpaint', 'clip-tips'],
  },
  {
    id: 'background', order: 8, title: '背景・空間デザイン', short: '背景', icon: 'mountain', color: '#4f9a45',
    intro: '奥行き・スケール・物語。背景を「意味のある空間」にする。',
    overview: [
      '背景は主役を置く「舞台」です。良い背景は主役を引き立て、場所・時間・物語を語ります。悪い背景は主役と競い合い、情報で画面を散らかします。',
      'VRChatのワールドは、制作者が作り込んだ美しい空間の宝庫です。背景デザインとは、そのワールドから「どこを切り取り、何を外すか」を選ぶ技術でもあります。',
    ],
    topics: [
      t('前景・中景・背景・オーバーラップ', 'fg-mg-bg'), t('空気遠近法・奥行きと空間演出', 'atmospheric-perspective'), t('消失点', 'perspective-drawing'),
      t('スケール感', 'scale'), t('ネガティブスペース', 'negative-space'), t('環境ストーリーテリング・背景の情報整理', 'environmental-storytelling'),
      t('建築物・自然物を利用した構図', 'leading-lines'), t('背景とキャラクターの色彩関係', 'color-harmony'),
    ],
    relatedGames: ['g06', 'g13'], referenceIds: ['clip-tips'],
  },
  {
    id: 'cinematic', order: 9, title: '映像・コンセプトアート的演出', short: '演出', icon: 'film', color: '#6a5ad0',
    intro: '物語・ムード・映画的な画作りとカメラワーク。',
    overview: [
      'コンセプトアートや映画の制作現場では、撮影や作画の前に「どんな雰囲気で、何を伝えるか」を、ムードボード・カラーキー・絵コンテで設計します。これを写真に取り入れると、偶然ではなく意図して印象的な一枚を作れるようになります。',
      'このカテゴリの内容は静止画と動画の両方に応用できます。写真の3枚組は映像の3カットと同じ考え方で設計でき、映像の1カットは静止画の構図の原則に従います。',
    ],
    topics: [
      t('ビジュアルストーリーテリング', 'environmental-storytelling'), t('ムードボード', 'moodboard'), t('カラーキーシート', 'color-key'), t('キービジュアル', 'visual-hierarchy'),
      t('感情表現・映画的な構図・映画的ライティング', 'cinematic-composition'), t('時間帯の演出', 'time-of-day'), t('霧や光の演出', 'backlight'),
      t('シーンの雰囲気設計', 'color-key'), t('カメラワーク・カット割り・映像の視線誘導', 'shot-list'),
    ],
    relatedGames: ['g08'], referenceIds: ['resolve', 'clip-tips'],
  },
  {
    id: 'vrchat', order: 10, title: 'VRChat特有の撮影機能', short: 'VRChat', icon: 'vr', color: '#2c8fd6',
    intro: 'VRChat標準カメラの使い方と、VRChatならではの注意点。',
    overview: [
      '⚠ VRChatのカメラ機能はアップデートで頻繁に追加・変更されます。本サイトでは、各機能の「目的」と「撮影での使い方の考え方」を解説し、具体的なメニュー名・数値範囲・操作ボタンは断定していません。実際に操作する前に、必ず公式Wiki（VRChat Wiki – Camera）で最新の仕様を確認してください。',
      'VRChat撮影の主な変数は「ワールド（光と背景）」「アバター（ポーズと表情）」「カメラの位置と画角」「撮影後の編集」の4つです。カメラの機能は、このうち「カメラの位置と画角」と、ボケなど一部の画作りを担当します。',
    ],
    topics: [
      t('標準カメラの操作・基本設定・グリッド・撮影時の便利機能', 'vrc-camera-basics'), t('ズーム', 'focal-length'), t('フォーカス・被写界深度', 'vrc-focus-dof'),
      t('カメラの固定・ドローン・ドリー', 'vrc-drone-dolly'), t('撮影解像度・画像の保存・撮影上の注意点', 'vrc-resolution-save'),
      t('フィルター・マスク', undefined, 'vrc-camera'),
    ],
    relatedGames: [], referenceIds: ['vrc-wiki-camera', 'vrc-creators', 'vrc-config'],
  },
  {
    id: 'editing', order: 11, title: '画像編集・レタッチ', short: '編集', icon: 'sliders', color: '#8a6c50',
    intro: '撮った写真を整え、雰囲気を作り、仕上げる。',
    overview: [
      '編集は「ごまかし」ではなく、撮影の続きです。現実の写真家もフィルム時代から暗室で明るさや色を調整してきました。特にVRChatでは、現実のカメラのように撮影時に細かく調整できる項目が限られる（ホワイトバランスや露出などの機能の有無は公式Wikiで確認）ため、編集の役割が大きくなります。',
      'このカテゴリでは特定のソフトに依存しない基本理論を解説します。Lightroom・Photoshop・DaVinci Resolveのほか、無料ソフトやスマートフォンアプリでも、ほぼ同じ名前の機能があります。',
    ],
    topics: [
      t('露出補正・ホワイトバランス・コントラスト・ハイライト・シャドウ', 'basic-tone-adjust'), t('トーンカーブ', 'tone-curve'),
      t('彩度・色相・カラーグレーディング', 'color-grading'), t('レタッチ・マスク・レイヤー・背景合成・グロー・ビネット・シャープネス・ノイズ除去・写真の仕上げ', 'finishing'),
    ],
    relatedGames: [], referenceIds: ['lightroom', 'photoshop', 'resolve'],
  },
  {
    id: 'project', order: 12, title: '総合的な作品制作', short: '作品制作', icon: 'star', color: '#c48a10',
    intro: '学んだ技法を組み合わせて、テーマのある作品を完成させる。',
    overview: [
      'ここまでの技法は、それぞれ単独でも効果がありますが、本当の力は「組み合わせ」で発揮されます。テーマを決め、そのテーマに奉仕する構図・光・色・ポーズ・背景を選び、編集で仕上げる――この一連の流れを、撮影課題を通して練習します。',
    ],
    topics: [t('作品制作のワークフロー', 'project-workflow')],
    relatedGames: ['g08'], referenceIds: ['nikon-college', 'clip-tips'],
  },
]

export const categoryById = Object.fromEntries(categories.map((c) => [c.id, c])) as Record<string, Category>

/** 初心者向けのおすすめ学習順序（仕様 9） */
export const recommendedPath: string[] = [
  'vrc-camera-basics', 'rule-of-thirds', 'light-direction', 'depth-of-field', 'focal-length', 'camera-angle',
  'gaze-direction', 'color-attributes', 'color-ratio', 'negative-space', 'fg-mg-bg', 'line-of-action',
  'backlight', 'basic-tone-adjust', 'project-workflow',
]

/** 総合撮影課題（仕様 4-12） */
export const challenges = [
  { id: 'c1', title: '綺麗なポートレートを撮影する', hint: '斜光＋三分割＋顔の向きを斜め45°＋背景ボケ', techniques: ['light-direction', 'rule-of-thirds', 'gaze-direction', 'depth-of-field'] },
  { id: 'c2', title: 'エモーショナルな写真を撮影する', hint: '逆光＋ネガティブスペース＋寒色または夕景＋目線外し', techniques: ['backlight', 'negative-space', 'color-temperature-mood', 'time-of-day'] },
  { id: 'c3', title: '映画のワンシーンのような写真を作る', hint: '横長トリミング＋動機のある光＋ローキー＋2〜3色のグレーディング', techniques: ['cinematic-composition', 'key-fill-rim', 'color-grading'] },
  { id: 'c4', title: '幻想的な写真を作る', hint: 'フォグ＋光芒＋空気遠近法＋グロー', techniques: ['atmospheric-perspective', 'backlight', 'finishing'] },
  { id: 'c5', title: 'キャラクターの魅力を最大限に引き出す', hint: 'シルエット＋ラインオブアクション＋手の表情＋アクセントカラー', techniques: ['silhouette', 'line-of-action', 'hands-expression', 'color-ratio'] },
  { id: 'c6', title: '色彩を統一した作品を作る', hint: 'カラーキー→ワールド選び→グレーディングの順で', techniques: ['color-key', 'color-harmony', 'color-grading'] },
  { id: 'c7', title: '物語性のある写真を制作する', hint: '環境ストーリーテリング＋視線の先＋時間帯', techniques: ['environmental-storytelling', 'gaze-direction', 'time-of-day'] },
  { id: 'c8', title: '複数枚の写真で一つのテーマを表現する', hint: '引き・中・寄りの3枚組＋共通のカラーキー', techniques: ['shot-list', 'color-key', 'project-workflow'] },
]
