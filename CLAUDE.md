# VRChat Visual Academy — 開発メモ（引き継ぎ用）

VRChat での写真・映像撮影に必要な構図・光・色・ポーズ・背景・カメラ・編集を、写真／イラスト／映画／コンセプトアートの技法から
「VRChat で使える形」に翻訳して学ぶ学習サイト。利用者（リポジトリ所有者）から渡された「総合開発仕様書 v1.0」と
「追加仕様書：写真分解・ビジュアル分析機能（Photo Analysis Studio）v1.0」に基づいて開発している。
UI・教材・コミット以外の説明はすべて日本語。利用者とのやり取りも日本語で行う。

- リポジトリ：https://github.com/NekoKronel/krone_photostudy（旧名 KanoTaka/krone_photostudy。アカウント名変更済み）
- 公開URL：https://nekokronel.github.io/Krone_PhotoStudy/
- `main` への push で GitHub Actions（`.github/workflows/deploy-pages.yml`）がビルドして GitHub Pages に公開する。Pages の Source は「GitHub Actions」設定済み。

## コマンド

```bash
npm install
npm run dev        # 開発サーバー
npm run validate   # 教材データの整合性チェック（参照切れ・図解の有無・クイズ正答番号など）
npm run test:decompose   # 画像分解の回帰テスト（合成画像10種で期待する所見が出るか。-v で全所見）
npm run bench:decompose  # 画像分解の精度測定（合成シーン20種：注目点が人物に当たる率・主役範囲のIoU・誤検出。--png <dir> で推定を重ねた画像、--strict は build で使用）
npm run build      # validate → test:decompose → bench:decompose --strict → tsc → vite build（dist/）
npx vite preview --port 4173   # ビルド結果の配信（スモークテストの前に起動）
npm run smoke      # 全ページ巡回のスモークテスト（Playwright。h1・参照切れ・JSエラー・スマホ横スクロール・写真分解スタジオの分析→保存）
npm run smoke -- https://nekokronel.github.io/Krone_PhotoStudy/   # 公開サイトに対して実行
```

変更後は最低でも `npm run build` と `npm run smoke` を通すこと。UI を変えたら Playwright でスクリーンショットを撮って目視確認する（図解やゲームは数値だけでは崩れに気づけない）。

## 技術構成

- Vite + React 19 + TypeScript、react-router（**HashRouter**）、`vite.config.ts` の `base: './'`（どのパスに置いても動く）
- 状態：`src/lib/store.ts`（localStorage、スキーマ v1）。画像（参考画像・スケッチ・写真）は `src/lib/imageStore.tsx` で IndexedDB に縮小保存し、データ側は `idb:<id>` 参照だけを持つ
- サーバーなし。画像分析・同期を含めてすべてブラウザ内で完結する
- 依存は最小限（react, react-dom, react-router-dom。開発用に tsx, oxlint）。図解・アイコン・ゲームの描画はすべて自作 SVG / canvas

## ディレクトリ

| 場所 | 内容 |
| --- | --- |
| `src/data/` | 教材データ（コードと分離）。`techniques-1..4.ts`（技法53件・14項目構成）、`glossary-a/b/c.ts`（用語161語。c は特殊撮影技法・ギミック用語）、`categories.ts`（12カテゴリ・色/アイコン・撮影課題・おすすめ順）、`games.ts`、`references.ts`、`planner.ts`、`checklist.ts`、`types.ts` |
| `src/components/` | `diagrams.tsx`（図解69点）、`figure.tsx`（関節角度から人物を描く。目もここ）、`Term.tsx`（用語ポップアップ）、`Icon.tsx`、`AnalysisPanel.tsx`、`LearningInsights.tsx` ほか |
| `src/games/` | ミニゲーム G01〜G13。`common.tsx` に共通の枠（GameShell・ResultPanel・TaskTabs・useRounds・乱数ヘルパー） |
| `src/pages/` | 各ページ。ゲームは `GamePage.tsx` の registry に登録 |
| `src/lib/` | `store.ts` `imageStore.tsx` `plans.ts`（計画・振り返り・作品の操作と画像の参照カウント削除）`analyze.ts`（画像分析）`advice.ts`（撮影アドバイス）`insights.ts`（学習履歴の分析）`sync.ts`（クラウド同期）`backup.ts` `nav.ts`（導線の定義） |
| `src/data/`（スタジオ） | `studio.ts`（スタジオ関連の入口。メインバンドルに入れないため `index.ts` と分離）、`studio-types.ts`、`analysis-layers.ts`（9レイヤー・表示モード・確度・判断困難な項目・ポーズの確認ポイント）、`analysis-features-1/2.ts`（分析項目65件の知識：解説2段階・印象・再現手順・再現方法A/B/C・関連技法/用語/ギミック・練習課題・イラストとの関係）、`recipes.ts`（撮影レシピ18件）、`gimmicks.ts`（ギミック種別11件・BOOTH検索リンク） |
| `src/lib/`（スタジオ） | `decompose.ts`（画像分解エンジン）、`subject.ts`（主役・注目点の推定：色の差・背景らしさ（縁からの測地距離）・ピント・光源の割り引き・肌に近い色のまとまり）、`recipeGen.ts`（レシピ自動生成・レシピ照合・改善提案・Before/After比較・クイズ）、`studio.ts`（分析の保存・削除・再分析） |
| `src/components/studio/` | `Viewer`（拡大縮小・移動・レイヤー重ね・比較スライダー・クリック選択）、`Workspace`（画像＋タブ）、`FindingCard`、`RecipePanel`、`LearnPanel`、`ComparePanel`、`AnalyzeSetup` |
| `scripts/` | `validate-data.ts`（ビルド時に実行。分析エンジンが出す所見IDと知識データの対応も検査）、`test-decompose.ts`＋`decompose-fixtures.ts`（画像分解の回帰テスト）、`bench-decompose.ts`＋`scene-fixtures.ts`（VRChat 写真風の合成シーン20種での精度測定。自作のアニメ調アバターと背景）、`smoke.ts`（スモークテスト） |

## 教材・機能の追加ルール

- **技法**：`techniques-*.ts` に `Technique` を追加。本文中の `{{termId}}` / `{{termId|表示名}}` は用語ポップアップになる。図解が必要なら `diagrams.tsx` に追加。追加後は `npm run validate`
- **用語**：`glossary-*.ts` に追加すれば本文の `{{id}}` から参照できる
- **ゲーム**：`src/games/Gxx*.tsx` を作り、`GamePage.tsx` の registry と `games.ts`（`implemented: true`）に登録。共通仕様（操作説明・ヒント・3段階の難易度・得点・失敗理由の解説・再挑戦・進捗記録・関連ページへのリンク）は `GameShell` / `ResultPanel` を使えば満たせる。出題のランダム性は `useRounds` の `round` を依存にして初期状態や課題のバリエーションを作り直す方式で統一している
- **分析項目（所見）**：`decompose.ts` で `add({ id: 'xxx', ... })` を出したら、同じ ID の知識を `analysis-features-*.ts` に追加する（validate が双方向に検査する）。座標は必ず 0..1 の正規化座標。結果の文章は「〜に近い」「〜の可能性があります」と書き、意図・機材を断定しない
- **検出ロジックを変えたら** `npm run test:decompose` と `npm run bench:decompose` を通す。新しい検出には `decompose-fixtures.ts` に期待（expect）と誤検出の禁止（forbid）を持つ合成画像を足す。人物写真らしい場面での当たり外れは `scene-fixtures.ts` のシーン（正解の主役範囲・顔の位置つき）で測る。`--png` の画像を目で見て確認する
- 精度の基準（bench --strict）：注目点が人物に当たる 90% 以上・主役範囲の平均IoU 0.35 以上・誤検出 0（2026年11月の改善時点で 20/20・0.59・0。改善前のエンジンは 16/20・0.29・誤検出5）
- **撮影レシピ**：`recipes.ts` に追加。`features` は分析項目IDで、写真分析の結果との照合に使う
- **更新履歴**：利用者から見て何かが変わる変更（機能の追加・改善・不具合や教材の修正）をしたら、`src/data/changelog.ts` の先頭に1件追加する（日本時間の日付・種類「追加／改善／修正」・何が変わったかを利用者向けの言葉で・関連ページへのリンク）。`/changelog` とホームの「最新の更新」に表示され、validate が日付の順とリンク先を検査する。内部だけの変更（テスト・ドキュメント・デプロイ設定）は載せない
- 未実装の機能を実装済みのように見せない（仕様の指示）。準備中のものは UI 上でも「準備中」と表示する

## これまでの決定事項（利用者の指示・合意済み）

- 仕様書の Phase 1〜5 はすべて実装済み
- **仕様書の GAME 09「撮影設定クイズ」は作らない**。番号は詰めて、仕様書の GAME 10〜14 が本サイトの GAME 09〜13（ID も `g09`〜`g13`）
- 色とアイコンで導線を整理済み：メニューは「学ぶ／練習する／撮る・振り返る／記録・設定」の4グループ（`src/lib/nav.ts`）、カテゴリごとに色とアイコン（`categories.ts`）
- 作例写真は転載せず、Unsplash / Pexels の検索リンクで紹介（画像の権利のため）。図解はすべて自作
- クラウド同期は `SyncProvider` インターフェース＋ GitHub Gist（シークレット）実装。利用者自身のトークンをブラウザ内にだけ保存し、保存・復元は明示的な操作のみ（自動マージなし）。将来サーバー型アカウントに差し替え可能
- 画像分析はヒューリスティックな「目安」で、顔認識はしていない。UI 上でもそう明記している
- **実際の VRChat の写真（スクリーンショット）は使わない**（規約違反の危険があるため。利用者の指示）。作例・図解・テスト画像はすべて自作の図や合成画像にする。開発中の動作確認・検出の調整も合成画像で行う（利用者がスタジオで自分の写真を分析するのは、利用者のブラウザ内だけで完結する利用者自身の操作）
- **VRChat の実際の UI も使わない**（今後大きく変わる可能性があるため。利用者の指示）。画面・メニューの再現図やスクリーンショットは作らず、文章でも特定のメニュー名・ボタン・画面構成に頼らない。機能は「ズーム（画角）」「フォーカス」「グリッド」など目的で説明し、操作は「公式Wikiで確認」と案内する
- **写真分解スタジオ（追加仕様）**：Phase 1〜5 をすべて実装済み（`/studio`・`/studio/:id`・`/recipes`・`/gimmicks`）。旧「写真分析」`/analyze` は `/studio` へ転送
  - 分析は**ブラウザ内の推定のみ**（外部AIサービスには送らない。利用者と合意）。結果は「高い確度／推定／判断困難」に分ける
  - 「Photo Recipe Finder」は既存になかったため、今回 `/recipes` として新設（利用者と合意）
  - ギミックは**検索リンク方式**（種類ごとの解説＋BOOTH検索リンク。実在の商品名は載せない。利用者と合意）。仕様書の「関連商品ID」は保存データの `gimmickIds`（ギミック種別ID）に相当
  - 分析結果は `AppState.analyses`（`PhotoAnalysisRecord`）に、画像とは分離して保存。画像は IndexedDB、削除は `plans.ts` の `gcImages`（参照カウント）
  - ポーズ・顔・視線の向きは自動判定しない（判断困難として目視の確認ポイントを出す）
  - 画像の種類（写真／イラスト）で分析そのものが変わる（`decompose(data, layers, kind)`）。イラストでは主線 `il-lineart`・塗り方 `il-shading` を判定し、レンズ由来の所見は `ILLUST_READING` で「描き方」の文に読み替えて確度を推定までにし、線の曲がりからの魚眼は判定しない。判断困難の固定項目は `unknownItems` の `only` で出し分ける。再現写真（Before/After）は元画像と同じ種類で分析する

## 既知の制約・注意点

- **VRChat 公式仕様は未確認**：開発環境から wiki.vrchat.com / docs.vrchat.com に接続できなかったため、VRChat 固有の機能（カメラのメニュー名・数値範囲・操作）は断定せず「公式Wikiで確認」と案内する書き方にしている。確認できたら `techniques-4.ts`（VRChat の4技法）と `glossary-b.ts`（VRChat 用語）の機能の説明を正確にする（UI のメニュー名・配置は UI 方針により載せない）
- クラウド同期は GitHub API を模擬したテストでのみ確認済み。本物の GitHub Gist での動作は未確認
- 学習データはブラウザがURL（オリジン）ごとに保存するため、公開URLが変わるとデータは引き継がれない
- 「VRChat」の名称を使っている。フッターに非公式である旨を表示済み

## 品質監査（2026年11月）

- 全体監査のレポートとロードマップは `docs/AUDIT-2026-11.md`（成果物A〜F）。次に進めるときは、まずその「成果物F：ロードマップ」を見る
- 教材の専門性の要点：遠近感は距離で決まる（焦点距離は写る範囲）、ライティング比とハイキー/ローキーは別概念、編集ソフトの色温度スライダーは光の色温度と向きが逆に見える。要約・用語・図解キャプションが本文と食い違わないよう注意する
- データ保存の安全策：復元前に現在の状態を `vva:state:before-restore` に退避し「復元を取り消す」で戻せる（`lib/backup.ts`）。保存失敗は `useSaveError` で検知して画面上部に警告（`App.tsx`）。クラウド保存の前に `pushConflict`（`lib/sync.ts`）で別端末の更新を確認する。読み込むデータは `sanitize`（`lib/store.ts`）で型を整える

## 今後の候補

- VRChat 公式仕様の確認と反映（上記。ただし UI の具体的な名前・配置は載せない方針）
- 独自ドメインの設定（利用者に手順は説明済み。コードの変更は不要）
- 本物の GitHub Gist での同期動作確認
- 画像分析の精度向上。実際の VRChat 写真は使わない方針なので、検証は `decompose-fixtures.ts` の合成画像（必要なら自作の3D風・イラスト風の合成シーン）を増やして行う
- 主役の推定（`subject.ts`）は色の差・背景らしさ・ピント・肌に近い色のまとまりによるもので、人物・顔を認識していない。白飛びした光源は主役候補から割り引いている。主役の領域の中の線・白飛びは、魚眼・あおり/ふかん・フレアの判定に使わない。寄りの写真では魚眼を判定しない（判断困難に出す）
- 主役推定の既知の弱点：服や髪が背景とほぼ同じ色だと主役の範囲が顔だけになる（白背景に白い服など）。人型でないアバターでは肌の手がかりが使えず、面積だけで距離感を判断する

## Git

- 作業ブランチは `main`。push すると公開されるので、ビルドとスモークテストを通してから push する
- `git push` は `.claude/settings.json` の許可ルールで確認なしに実行できる（利用者の指示）。確認がないぶん、push の前に必ず `npm run build` と `npm run smoke` を通すこと
- コミットメッセージは英語で、変更内容を具体的に書く
