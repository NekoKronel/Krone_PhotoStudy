# VRChat Visual Academy

VRChatでの写真・映像撮影に必要な構図・ライティング・色彩・ポージング・背景演出・カメラ・編集を、
写真／イラスト／映画／コンセプトアートの技法からVRChatへ「翻訳」して学ぶ学習サイト。

## 起動

```bash
npm install
npm run dev        # 開発サーバー
npm run build      # データ検証 → 型チェック → 本番ビルド（dist/）
npm run validate   # 教材データの整合性チェックのみ
npm run test:decompose   # 写真分解エンジンの回帰テスト
npm run smoke      # 全ページ巡回テスト（先に npx vite preview --port 4173 を起動）
```

`dist/` は静的ファイルのみ（HashRouter・相対パス）なので、GitHub Pages などにそのまま配置できます。

### 公開（GitHub Pages）

`.github/workflows/deploy-pages.yml` が `main` への push ごとにビルドして公開します（Actions タブから手動実行も可）。
初回のみ、リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定してください。
公開URL：https://nekokronel.github.io/Krone_PhotoStudy/

## 構成

| 場所 | 内容 |
| --- | --- |
| `src/data/` | 教材データ（コードと分離）。技法 `techniques-*.ts`、用語 `glossary-*.ts`、カテゴリ・撮影課題 `categories.ts`、参考資料 `references.ts`、ゲーム一覧 `games.ts`、型 `types.ts` |
| `src/components/diagrams.tsx` | 図解（すべて自作SVG）。ID で技法データから参照 |
| `src/components/figure.tsx` | 関節角度から人物を描く部品（図解とポージング研究室で共用） |
| `src/components/Term.tsx` | 用語ポップアップ。本文中の `{{termId}}` / `{{termId|表示名}}` を変換 |
| `src/games/` | ミニゲーム。`pages/GamePage.tsx` の registry に登録し、`games.ts` で `implemented: true` にする |
| `src/lib/store.ts` | localStorage 保存（スキーマ v1）。クラウド同期時は load/save を差し替え |
| `scripts/validate-data.ts` | 全IDの相互参照・図解の存在・未定義用語・クイズ正答番号などを検査 |

## 教材の追加

- **技法**：`techniques-*.ts` に `Technique` を追加（14項目構成：一言・効果・3段階説明・図解・手順・写真/イラスト例・VRChat・注意点・失敗例・課題・関連・クイズ・参考資料）。必要なら `diagrams.tsx` に図解を追加。
- **用語**：`glossary-*.ts` に追加すると、本文で `{{id}}` と書くだけでポップアップになる。
- 追加後は `npm run validate` で参照切れを確認。

## VRChat固有情報について

開発時点で公式Wiki（wiki.vrchat.com / docs.vrchat.com）を開発環境から取得できなかったため、
VRChat固有の機能は「目的と使い方の考え方」を中心に記述し、メニュー名・数値範囲・操作ボタンは断定していません。
公式情報で確認でき次第、`techniques-4.ts` の VRChat 項目と `glossary-b.ts` の VRChat 用語を更新してください。
仕様書のGAME 09「撮影設定クイズ」は作らない方針とし、以降のゲーム番号を繰り上げています（仕様書のGAME 10〜14 → 本サイトのGAME 09〜13）。

## 実装状況

- Phase 1（ホーム・カリキュラム・技法ページ・技法図鑑・用語辞典・ポップアップ・参考資料・進捗）：実装済み
- Phase 2（GAME 01〜07）：実装済み
- Phase 3（GAME 09〜13）：実装済み
- Phase 4（ビジュアルプランナー・ムードボード・ラフスケッチ・撮影計画の保存／編集／複製／削除・完成写真の紐付け・振り返り・撮影課題・GAME 08）：実装済み
- Phase 5：実装済み
  - 画像分析（`src/lib/analyze.ts`）：輝度ヒストグラム・白飛び/黒つぶれ・k-means による主要色と配色分類・暖色/寒色比・投影プロファイル法による水平の傾き推定・簡易顕著性マップ（視線が集まりやすい場所）・周辺部のごちゃつき。すべてブラウザ内の canvas で計算し、画像は外部に送らない。結果は振り返りチェックリストの自動判定（推定）に反映できる
  - 撮影アドバイス（`src/lib/advice.ts`）：撮影前（計画の雰囲気と構図・光・アングル・配色の矛盾チェック）と撮影後（分析結果・計画配色との一致度）
  - 作品管理：作品ギャラリー（タグ・ワールド名・撮影日・計画/振り返りとの紐付け）
  - 学習履歴：活動カレンダー、連続学習日数、カテゴリ別理解度、ゲーム成績の推移、おすすめの次の一歩（`src/lib/insights.ts`）
  - クラウド同期（`src/lib/sync.ts`）：`SyncProvider` インターフェース＋ GitHub Gist（シークレット）実装。利用者自身のトークンでブラウザから直接保存・復元し、自動マージはしない。将来サーバー型アカウントに置き換え可能

仕様書のGAME 09「撮影設定クイズ」は作らない方針とし、以降のゲーム番号を繰り上げています（仕様書のGAME 10〜14 → 本サイトのGAME 09〜13）。

## 保存データ

- 学習進捗・計画・振り返りなどのテキストは localStorage（`src/lib/store.ts`、スキーマ v1）。
- 参考画像・ラフスケッチ・完成写真は IndexedDB（`src/lib/imageStore.tsx`）に長辺960pxへ縮小して保存し、計画側には `idb:<id>` の参照のみを持つ。外部URLの画像は参照のみ。
- バックアップ（`src/lib/backup.ts`）は `{ format, savedAt, state, images }` 形式で、画像も含めて1つのJSONに書き出し・復元できる（旧形式のファイルも復元可能）。ファイル保存とクラウド同期で共用。
- 学習履歴（閲覧・学習済み・クイズ・ゲーム・計画・振り返り・作品の記録）は最大3000件まで保持。
- 振り返りのチェック項目（`src/data/checklist.ts`）は ID と自動判定方法の候補（`auto`）を持ち、Phase 5 の画像解析で置き換えられる設計。

## 写真分解スタジオ（追加仕様：Photo Analysis Studio）

写真やイラストを構図・視点/カメラ・光と影・色彩・奥行き・視線誘導・特殊撮影技法・イラスト技法に分解し、画像上に分析箇所を重ねて学ぶ機能（`/studio`）。

- 分析はブラウザ内の画像処理（明暗・色・輪郭・直線・シャープネスの統計）で行い、外部のAIサービスには送信しない。結果は「高い確度／推定／判断困難」に分けて表示し、意図や機材を断定しない
- 表示モード（元画像・構図・カメラ・光源・色彩・奥行き・視線・特殊技法・イラスト・全分析）、拡大縮小・移動、元画像との比較スライダー、画像クリックでの解説表示
- 分析結果カード：印象・再現方法・再現方法A（標準機能）/B（ギミック）/C（編集）・関連技法・用語・ギミック・レシピ・練習課題、初心者向け／専門的の切り替え
- 撮影レシピの自動生成と、撮影レシピ集（Photo Recipe Finder、`/recipes`）との照合。レシピから撮影計画を作成できる
- 学習モード：分解して学ぶ・クイズ・改善提案（複数の方向性）・再現チャレンジ（Before / After 比較）
- ギミック図鑑（`/gimmicks`）：ギミックの種類ごとの解説と、BOOTH の検索リンク（商品名は掲載しない）

