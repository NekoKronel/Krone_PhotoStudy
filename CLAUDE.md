# VRChat Visual Academy — 開発メモ（引き継ぎ用）

VRChat での写真・映像撮影に必要な構図・光・色・ポーズ・背景・カメラ・編集を、写真／イラスト／映画／コンセプトアートの技法から
「VRChat で使える形」に翻訳して学ぶ学習サイト。利用者（リポジトリ所有者）から渡された「総合開発仕様書 v1.0」に基づいて開発している。
UI・教材・コミット以外の説明はすべて日本語。利用者とのやり取りも日本語で行う。

- リポジトリ：https://github.com/NekoKronel/krone_photostudy（旧名 KanoTaka/krone_photostudy。アカウント名変更済み）
- 公開URL：https://nekokronel.github.io/Krone_PhotoStudy/
- `main` への push で GitHub Actions（`.github/workflows/deploy-pages.yml`）がビルドして GitHub Pages に公開する。Pages の Source は「GitHub Actions」設定済み。

## コマンド

```bash
npm install
npm run dev        # 開発サーバー
npm run validate   # 教材データの整合性チェック（参照切れ・図解の有無・クイズ正答番号など）
npm run build      # validate → tsc → vite build（dist/）
npx vite preview --port 4173   # ビルド結果の配信（スモークテストの前に起動）
npm run smoke      # 全ページ巡回のスモークテスト（Playwright。h1・参照切れ・JSエラー・スマホ横スクロール）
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
| `src/data/` | 教材データ（コードと分離）。`techniques-1..4.ts`（技法53件・14項目構成）、`glossary-a/b.ts`（用語148語）、`categories.ts`（12カテゴリ・色/アイコン・撮影課題・おすすめ順）、`games.ts`、`references.ts`、`planner.ts`、`checklist.ts`、`types.ts` |
| `src/components/` | `diagrams.tsx`（図解69点）、`figure.tsx`（関節角度から人物を描く。目もここ）、`Term.tsx`（用語ポップアップ）、`Icon.tsx`、`AnalysisPanel.tsx`、`LearningInsights.tsx` ほか |
| `src/games/` | ミニゲーム G01〜G13。`common.tsx` に共通の枠（GameShell・ResultPanel・TaskTabs・useRounds・乱数ヘルパー） |
| `src/pages/` | 各ページ。ゲームは `GamePage.tsx` の registry に登録 |
| `src/lib/` | `store.ts` `imageStore.tsx` `plans.ts`（計画・振り返り・作品の操作と画像の参照カウント削除）`analyze.ts`（画像分析）`advice.ts`（撮影アドバイス）`insights.ts`（学習履歴の分析）`sync.ts`（クラウド同期）`backup.ts` `nav.ts`（導線の定義） |
| `scripts/` | `validate-data.ts`（ビルド時に実行）、`smoke.ts`（スモークテスト） |

## 教材・機能の追加ルール

- **技法**：`techniques-*.ts` に `Technique` を追加。本文中の `{{termId}}` / `{{termId|表示名}}` は用語ポップアップになる。図解が必要なら `diagrams.tsx` に追加。追加後は `npm run validate`
- **用語**：`glossary-*.ts` に追加すれば本文の `{{id}}` から参照できる
- **ゲーム**：`src/games/Gxx*.tsx` を作り、`GamePage.tsx` の registry と `games.ts`（`implemented: true`）に登録。共通仕様（操作説明・ヒント・3段階の難易度・得点・失敗理由の解説・再挑戦・進捗記録・関連ページへのリンク）は `GameShell` / `ResultPanel` を使えば満たせる。出題のランダム性は `useRounds` の `round` を依存にして初期状態や課題のバリエーションを作り直す方式で統一している
- 未実装の機能を実装済みのように見せない（仕様の指示）。準備中のものは UI 上でも「準備中」と表示する

## これまでの決定事項（利用者の指示・合意済み）

- 仕様書の Phase 1〜5 はすべて実装済み
- **仕様書の GAME 09「撮影設定クイズ」は作らない**。番号は詰めて、仕様書の GAME 10〜14 が本サイトの GAME 09〜13（ID も `g09`〜`g13`）
- 色とアイコンで導線を整理済み：メニューは「学ぶ／練習する／撮る・振り返る／記録・設定」の4グループ（`src/lib/nav.ts`）、カテゴリごとに色とアイコン（`categories.ts`）
- 作例写真は転載せず、Unsplash / Pexels の検索リンクで紹介（画像の権利のため）。図解はすべて自作
- クラウド同期は `SyncProvider` インターフェース＋ GitHub Gist（シークレット）実装。利用者自身のトークンをブラウザ内にだけ保存し、保存・復元は明示的な操作のみ（自動マージなし）。将来サーバー型アカウントに差し替え可能
- 画像分析はヒューリスティックな「目安」で、顔認識はしていない。UI 上でもそう明記している

## 既知の制約・注意点

- **VRChat 公式仕様は未確認**：開発環境から wiki.vrchat.com / docs.vrchat.com に接続できなかったため、VRChat 固有の機能（カメラのメニュー名・数値範囲・操作）は断定せず「公式Wikiで確認」と案内する書き方にしている。確認できたら `techniques-4.ts`（VRChat の4技法）と `glossary-b.ts`（VRChat 用語）を正確な内容に更新する
- クラウド同期は GitHub API を模擬したテストでのみ確認済み。本物の GitHub Gist での動作は未確認
- 学習データはブラウザがURL（オリジン）ごとに保存するため、公開URLが変わるとデータは引き継がれない
- 「VRChat」の名称を使っている。フッターに非公式である旨を表示済み

## 今後の候補

- VRChat 公式仕様の確認と反映（上記）
- 独自ドメインの設定（利用者に手順は説明済み。コードの変更は不要）
- 本物の GitHub Gist での同期動作確認
- 画像分析の精度向上（実際の VRChat 写真での検証）

## Git

- 作業ブランチは `main`。push すると公開されるので、ビルドとスモークテストを通してから push する
- コミットメッセージは英語で、変更内容を具体的に書く
