import type { Reference } from './types'

// 仕様 10 の参考資料。教材本文はこれらを参照して独自に再構成したもので、転載はしていない。
export const references: Reference[] = [
  // VRChat
  { id: 'vrc-wiki-camera', name: 'VRChat Wiki – Camera（日本語）', url: 'https://wiki.vrchat.com/wiki/Camera/ja', lang: 'ja', group: 'VRChat公式・専門資料', uses: ['標準カメラ', '撮影モード', 'カメラ設定', 'フォーカス'], important: true, note: 'VRChat固有機能は必ずこちらで最新仕様を確認してください。' },
  { id: 'vrc-creators', name: 'VRChat Creator Documentation', url: 'https://creators.vrchat.com/', lang: 'en', group: 'VRChat公式・専門資料', uses: ['公式仕様', '技術的な機能', 'ワールド・アバター制作'] },
  { id: 'vrc-config', name: 'VRChat Configuration File', url: 'https://docs.vrchat.com/docs/configuration-file', lang: 'en', group: 'VRChat公式・専門資料', uses: ['設定ファイル', '撮影解像度', '保存先のカスタマイズ'] },
  // 写真
  { id: 'cambridge', name: 'Cambridge in Colour – Tutorials', url: 'https://www.cambridgeincolour.com/tutorials.htm', lang: 'en', group: '写真撮影教材', uses: ['写真理論', '露出', '焦点距離', '被写界深度', '光学'], important: true },
  { id: 'adobe-photo', name: 'Adobe – 写真撮影の基本', url: 'https://www.adobe.com/jp/creativecloud/photography/basics.html', lang: 'ja', group: '写真撮影教材', uses: ['初心者向け撮影技法', '構図', '背景ボケ'] },
  { id: 'nikon-college', name: 'ニコン カレッジ', url: 'https://nij.nikon.com/learn/nikoncollege/', lang: 'ja', group: '写真撮影教材', uses: ['ポートレート', '風景', '構図', '撮影技術'] },
  { id: 'canon-tips', name: 'キヤノン – 撮影テクニック特集', url: 'https://personal.canon.jp/articles/tips', lang: 'ja', group: '写真撮影教材', uses: ['光の向き', '自然光', 'ライティング', '被写体別の撮り方'] },
  { id: 'mit-pictures', name: 'MIT OpenCourseWare – Making Science and Engineering Pictures（Felice Frankel）', url: 'https://ocw.mit.edu/courses/res-10-001-making-science-and-engineering-pictures-a-practical-guide-to-presenting-your-work-spring-2026/', lang: 'en', group: '写真撮影教材', uses: ['写真の基本（無料の講義動画）', '構図の要素', '光源・バウンス・影', 'カメラの基本'] },
  { id: 'sony-alpha', name: 'ソニー – もっとαを楽しむ（撮影テクニック）', url: 'https://www.sony.jp/ichigan/community/', lang: 'ja', group: '写真撮影教材', uses: ['露出', 'ピント', '夜景', '被写体別の撮り方'] },
  // ライティング
  { id: 'strobist', name: 'Strobist', url: 'https://strobist.blogspot.com/', lang: 'en', group: 'ライティング教材', uses: ['光源の配置', 'キーライト', 'フィルライト', '光の硬さ'], important: true },
  { id: 'nikon-learn', name: 'Nikon – Learn & Explore（Tips & Techniques）', url: 'https://www.nikonusa.com/learn-and-explore/c/tips-and-techniques', lang: 'en', group: 'ライティング教材', uses: ['ポートレートのライティング', '窓の光', '環境光と補助光', '撮影テクニック全般'] },
  { id: 'canon-flash', name: 'キヤノン – ストロボのトリセツ', url: 'https://personal.canon.jp/articles/tips/flashguide', lang: 'ja', group: 'ライティング教材', uses: ['ストロボの基本', '直当て・バウンス・ディフューズ', '人物のライティング', '多灯ライティング', 'ライティング用語集'] },
  // 映画・映像
  { id: 'studiobinder-shots', name: 'StudioBinder – Camera Shots（ショットの種類）', url: 'https://www.studiobinder.com/blog/ultimate-guide-to-camera-shots/', lang: 'en', group: '映画・映像教材', uses: ['ショットサイズ', '寄り・引き', 'カメラワーク', 'ショットリスト'] },
  { id: 'studiobinder-angles', name: 'StudioBinder – Camera Angles（カメラアングル）', url: 'https://www.studiobinder.com/blog/types-of-camera-shot-angles-in-film/', lang: 'en', group: '映画・映像教材', uses: ['アイレベル', 'ローアングル', 'ハイアングル', 'ダッチアングル'] },
  { id: 'asc', name: 'American Cinematographer（ASC）', url: 'https://theasc.com/', lang: 'en', group: '映画・映像教材', uses: ['撮影監督の解説', '映画のライティング', '画作り', 'カラーグレーディング'] },
  { id: 'canon-movie', name: 'キヤノン – 動画撮影の技術解説', url: 'https://personal.canon.jp/articles/tips/movie-tech', lang: 'ja', group: '映画・映像教材', uses: ['シネマティックな映像とは', 'アスペクト比', '映像編集の基本', 'フィルムライクな表現'] },
  // 3DCG
  { id: 'blender-camera', name: 'Blender マニュアル – カメラ（日本語）', url: 'https://docs.blender.org/manual/ja/latest/render/cameras.html', lang: 'ja', group: '3DCG教材', uses: ['3DCGのカメラ', '焦点距離とセンサーサイズ', '被写界深度', '透視投影と平行投影'] },
  { id: 'unity-lighting', name: 'Unity マニュアル – ライティング（日本語）', url: 'https://docs.unity3d.com/ja/current/Manual/LightingOverview.html', lang: 'ja', group: '3DCG教材', uses: ['3DCGの光の仕組み', '直接光と間接光', '影', '環境光と自己発光', '反射'] },
  // 色彩
  { id: 'konica-color', name: 'コニカミノルタ – 色色雑学', url: 'https://www.konicaminolta.jp/instruments/knowledge/color/', lang: 'ja', group: '色彩教材', uses: ['色の三属性', '色の見え方', '光と色', '色の数値化'] },
  { id: 'fujifilm-design', name: '富士フイルムビジネスイノベーション – デザインの小ワザ', url: 'https://www.fujifilm.com/fb/ja/support/colorprint/howto/design', lang: 'ja', group: '色彩教材', uses: ['色の基礎知識', '統一感のある配色', '印象を連想させる配色'] },
  // イラスト
  { id: 'clip-tips', name: 'CLIP STUDIO TIPS', url: 'https://tips.clip-studio.com/ja-jp/', lang: 'ja', group: 'イラスト・コンセプトアート教材', uses: ['構図', 'シルエット', 'ポーズ', '色彩設計', '光と影', '背景美術'], important: true },
  { id: 'proko', name: 'Proko', url: 'https://www.proko.com/', lang: 'en', group: 'イラスト・コンセプトアート教材', uses: ['人体', 'ジェスチャー', 'シルエット', '光と影'], important: true },
  { id: 'line-of-action', name: 'Line of Action', url: 'https://line-of-action.com/', lang: 'en', group: 'イラスト・コンセプトアート教材', uses: ['ジェスチャードローイング', '人体のポーズ', '時間を区切った練習'] },
  { id: 'posemaniacs', name: 'POSEMANIACS（ポーズマニアックス）', url: 'https://www.posemaniacs.com/ja', lang: 'ja', group: 'イラスト・コンセプトアート教材', uses: ['人体のポーズ資料（3D）', '重心とバランス', 'いろいろな角度から見た体', 'ポーズの観察'] },
  { id: 'gurney', name: 'Gurney Journey（James Gurney）', url: 'https://gurneyjourney.blogspot.com/', lang: 'en', group: 'イラスト・コンセプトアート教材', uses: ['色と光', '空気遠近法', '色温度', '配色の制限'] },
  { id: 'ctrlpaint', name: 'Ctrl+Paint', url: 'https://www.ctrlpaint.com/', lang: 'en', group: 'イラスト・コンセプトアート教材', uses: ['明暗', '色彩', '形状', 'デジタルペイント'] },
  { id: 'krita-docs', name: 'Krita マニュアル（日本語）', url: 'https://docs.krita.org/ja/', lang: 'ja', group: 'イラスト・コンセプトアート教材', uses: ['無料のペイントソフト', '色の基礎', '透視図法', 'デジタルペイント'] },
  { id: 'tate-terms', name: 'Tate – Art Terms（美術用語集）', url: 'https://www.tate.org.uk/art/art-terms', lang: 'en', group: 'イラスト・コンセプトアート教材', uses: ['美術用語', '明暗法（キアロスクーロ）', '補色', '美術史の背景'] },
  // 編集
  { id: 'lightroom', name: 'Adobe Lightroom チュートリアル', url: 'https://helpx.adobe.com/jp/lightroom-cc/tutorials.html', lang: 'ja', group: '画像編集教材', uses: ['露出', '色彩', 'トーン'] },
  { id: 'photoshop', name: 'Adobe Photoshop チュートリアル', url: 'https://helpx.adobe.com/jp/photoshop/tutorials.html', lang: 'ja', group: '画像編集教材', uses: ['レタッチ', '合成', 'マスク', 'レイヤー'] },
  { id: 'resolve', name: 'DaVinci Resolve', url: 'https://www.blackmagicdesign.com/jp/products/davinciresolve', lang: 'ja', group: '画像編集教材', uses: ['カラーグレーディング', '映像編集'] },
  { id: 'resolve-training', name: 'DaVinci Resolve トレーニング（公式・日本語）', url: 'https://www.blackmagicdesign.com/jp/products/davinciresolve/training', lang: 'ja', group: '画像編集教材', uses: ['無料のトレーニングブック（日本語PDF）', 'カラー入門', '編集入門', 'トレーニング動画'] },
  { id: 'gimp-docs', name: 'GIMP ユーザーマニュアル（日本語）', url: 'https://docs.gimp.org/3.2/ja/', lang: 'ja', group: '画像編集教材', uses: ['無料の編集ソフト', 'レベル・トーンカーブ', '色の補正', 'レイヤー'] },
  { id: 'affinity-help', name: 'Affinity ヘルプセンター（日本語）', url: 'https://www.affinity.studio/ja_jp/help/', lang: 'ja', group: '画像編集教材', uses: ['画像編集ソフトの公式ヘルプ', 'カーブ調整（トーンカーブ）', 'レベル補正・階調の調整', 'レイヤーとマスク'] },
  // 作例
  { id: '1x', name: '1X', url: 'https://1x.com/', lang: 'en', group: '写真作品・作例サイト', uses: ['芸術写真', 'ポートレート', '光と影'] },
  { id: '500px', name: '500px', url: 'https://500px.com/', lang: 'en', group: '写真作品・作例サイト', uses: ['作品研究', '色彩', '構図'] },
  { id: 'unsplash', name: 'Unsplash', url: 'https://unsplash.com/', lang: 'multi', group: '写真作品・作例サイト', uses: ['初心者向け作例', '背景', '自然光'] },
  { id: 'pexels', name: 'Pexels', url: 'https://www.pexels.com/ja-jp/', lang: 'ja', group: '写真作品・作例サイト', uses: ['人物写真', 'ポーズ', '光'] },
]

export const refById = Object.fromEntries(references.map((r) => [r.id, r]))

/** 作例検索リンク（画像は転載せず、出典サイト上で見てもらう） */
export const exampleSearch = (q: string) => [
  { label: 'Unsplashで作例を見る', url: `https://unsplash.com/s/photos/${encodeURIComponent(q)}` },
  { label: 'Pexelsで作例を見る', url: `https://www.pexels.com/ja-jp/search/${encodeURIComponent(q)}/` },
]
