# apps — 開発コンテキスト

## 概要
`kumacha666/apps`（public）は Honeypaw Lab. の公開アプリ置き場。GitHub Pages（カスタムドメイン `honeypawlab.com`、`CNAME` で設定）で各アプリをディレクトリ単位で公開する。
姉妹リポジトリ `kumacha666/ai-workspace`（private）でブレスト・設計を行い、本リポジトリで実装・公開する。設計・仕様検討の経緯は非公開の姉妹リポジトリ側にあり、本リポジトリからは参照できない。**本リポジトリのみにアクセスするAIエージェント（Codex等）向けの実行ルールは`AGENTS.md`（共通）＋各アプリの`AGENTS.md`（アプリ固有、存在する場合）に記載する**。従来は本ファイルがCodexの実行契約も兼ねていたが、Codex向け実行ルールと本ファイル＝Claude Code向け設計・プロジェクト知識を分離した。現時点ではCodexに必要なルールの一部がまだ本ファイル側に残っているため、CodexはAGENTS.mdに加えて本ファイルおよび対象アプリのCLAUDE.mdも引き続き参照する移行期間中の暫定運用（詳細は`AGENTS.md`参照）。本CLAUDE.mdの「AI開発ルール」セクションの内容も、この移行が完了するまでは実質的にCodex向けルールを兼ねる。

## リポジトリ構成
ルートはアプリのランディングページ（`index.html` + `logo.svg`）。各アプリは独立したトップレベルディレクトリに配置され、ビルド不要な静的PWAと、Vite+TypeScriptでビルドするアプリが混在する。

```
/index.html         ランディングページ（公開中のアプリのみカード表示）
/AGENTS.md           Codex向け実行契約（共通）
/CNAME               GitHub Pages カスタムドメイン (honeypawlab.com)
/7metch/             パズルゲーム「ナナメッチ」— Vite+TS、ビルド有
/7metch2/            ナナメッチ系列の新作（開発中）— Vite+TS、ビルド有
/7metch-tools/       7metch用デバッグ・プレビュー用の単独HTMLツール群
/combrawl/           カード×オートバトラー・ローグライク「combrawl」（開発中）— Vite+TS、ビルド有
/cpt-tracker/        CAPCOM Pro Tour 2026 Premierポイントのリアルタイム更新トラッカー（EVO France進行に合わせて8列目と出場枠の確定を更新）— 静的PWA（ユニットテスト有）＋start.gg中継GAS、トップに掲載（期間限定）
/dusty-jukebox/      Googleドライブ音楽プレイヤー「DustyJukebox」（開発中・実機で音楽再生可能、絞り込み/プレイリスト/シャッフル等まで実装済み）— Vite+TS、ビルド有、Playwright e2e有、AGENTS.md有
/dusty-jukebox-tools/ dusty-jukebox用カタログ補正ツール（表記ゆれ統一・文字化け修復・ライブラリ健全性チェック、必要な時だけ起動する管理ツール）— Vite+TS、ビルド有、Playwright e2e有、非掲載
/enblo/              ローグライクバトラー（開発中）— Vite+TS、ビルド有、Playwright e2e有
/enblo-classic/      enbloの大規模再設計前の完成形（試作品v1）を凍結・独立公開したもの — Vite+TS、ビルド有
/enblo-tools/        enblo用デバッグ・プレビュー用の単独HTMLツール群
/emoji-dm/           絵文字チャット — 静的PWA + Firebase (RTDB/Functions/FCM)
/lifelog/            ライフログ＋ライフコーチ（起動時の画面は持ち物リスト） — 静的PWA（ユニットテスト有、`logic.js`のみ）
/love-lab/           静的PWA
/marvel-checklist/   マーベル映画・ドラマチェックリスト（視聴済み管理＋見るべき度合い評価）— 静的PWA、JSONデータ駆動
/mhwilds-karikan/    モンハンワイルズ計算ツール — 静的PWA、JSONデータ駆動
/mhpuzzle-ever/      『モンスターハンターパズル アイルーアイランド いつまでも版』実機検証記事 — 単独静的HTML、ビルド不要、公開情報ページ
/mori-no-yakai/      「森の夜会」ワンナイト人狼系アプリ — Vite+TS、ビルド有、Firebase RTDB
/tapu-neko/          シンプルな単独ウィジェット（PWA化なし）
```

- `mhpuzzle-ever/` は実機検証記事の単独静的HTML。GitHub Pagesの直下URLで公開し、現時点ではトップページのアプリカードには追加しない。ゲーム内での観察と公式確認事項を区別し、内容が判明した際に記事を更新する。実機スクリーンショットなどの素材は必要が生じたとき追加する。
- ランディングページ（`index.html`）に掲載されているのは現状 `cpt-tracker`（2026-10-10掲載、EVO France専用の期間限定ツール。大会終了後は掲載を外すか判断）・`7metch`・`emoji-dm`・`enblo-classic`・`LifeLog`・`marvel-checklist` のみ。他のアプリは未掲載／開発中で、URLを直接踏んで動作確認する運用。`marvel-checklist`のカードアイコンは`icon-192.png`ではなく`/marvel-checklist/icon.svg`を直接参照している（PNGアイコンを持たないため）。新しいアプリを公開する際は `index.html` の `.apps` セクションにカードを追加する。`mori-no-yakai` は実機での動作確認・機能実装が完了済みだが、**身内利用アプリのため意図的に非掲載**（不特定多数への公開を想定していない、2026-07-11判断。`mori-no-yakai/CLAUDE.md`参照）。著作権的な懸念もあり、部屋の新規作成（ホスト操作）は合言葉ゲートで管理者本人に限定している（2026-07-13、`mori-no-yakai/CLAUDE.md`の「部屋作成（ホスト）の合言葉ゲート」参照）。`enblo-classic` は専用PNGアイコン（`icon-192.png`/`icon-512.png`）が未整備のため、ランディングページのカードは絵文字（⚔️）ベースのdata URI SVGアイコンを使用している（LifeLogカードと同じ手法）。`combrawl` も開発中・有料化検討前段階のため`enblo`と同様に意図的に非掲載（URLを直接踏んで確認する運用）。
- `lifelog/` は2026-07-13、単独リポジトリ `kumacha666/lifelog`（`https://kumacha666.github.io/lifelog/`）から本リポジトリに移行したもの。旧リポジトリは開発終了・クローズ済みで、以後の変更は本ディレクトリ側で行う。データはlocalStorage保存のためoriginをまたいだ自動移行はできない（利用者本人がエクスポート/インポート機能で手動移行）。
- 各アプリディレクトリに固有の `CLAUDE.md` がある場合（例: `7metch/CLAUDE.md`）は、そのアプリを変更する際に必ず参照・遵守する。アプリ固有の開発ルール・テスト方針・チェックリストはそちらに記載されている。アプリ固有の`AGENTS.md`がある場合（現状`dusty-jukebox`のみ）は、Codex向けの実行手順としてそちらも参照する。

## アプリ種別とアーキテクチャパターン

### A. 静的PWA（ビルド不要）
`emoji-dm`, `lifelog`, `love-lab`, `marvel-checklist`, `mhwilds-karikan`, `cpt-tracker` が該当。共通構成:
- `index.html` + `style.css` + `app.js`（バニラJS、フレームワーク無し）
- `manifest.json` + `sw.js`（PWA化、アイコン `icon-192.png` / `icon-512.png`）
- Service Worker はネットワーク優先設計（キャッシュはオフライン用フォールバック）。「新しいバージョンがあります」のような更新トースト通知は、ネットワーク優先では常に最新を取得するため不正確になりやすく、過去に削除された実績がある（`tapu-neko`/`mhwilds-karikan`/`love-lab` 一括追加コミット参照）
- 変更はファイルを直接編集してコミットするだけで GitHub Pages に反映される（ビルドステップなし）
- `tapu-neko` はPWA化されていない最小構成（`manifest.json`はあるが`sw.js`なし）
- `lifelog` はCSS/JSを分離せず、単一の`index.html`にインライン（`style.css`/`app.js`は無い）。**ただしロジックのみ`logic.js`に切り出してユニットテストを持つ**（`npm test`、Node標準テストランナー）。`logic.js`はインラインのonclickからグローバルを参照する構成を崩さないため、ESMではなくクラシックスクリプト（UMD、グローバル`LifeLogLogic`）。詳細は`lifelog/CLAUDE.md`参照。アイコンは`manifest.json`内のSVGデータURI（📔）のみで`icon-192.png`/`icon-512.png`ファイルは無い
- `marvel-checklist` は`icon-192.png`/`icon-512.png`のPNGファイルを持たず、単一の`icon.svg`（`sizes: "any"`）を`manifest.json`から参照する方式（PNG生成不要でスケーラブル）。データは`data/movies.json`にMCU（フェイズ別、映画＋Disney+ドラマシリーズをシーズン単位で混在）・ソニー（サム・ライミ版／アメイジング・スパイダーマン／SSU）・フォックス（X-MEN系／ファンタスティック・フォー）・その他（ブレイド等）の作品を`type`（`movie`/`series`）・`releaseDate`付きで収録し、視聴済みフラグと見るべき度合い評価（◎〇△✕、任意項目）は`localStorage`（`marvel-checklist-state-v1`）に保存。未公開作品（`releaseDate`が未来）は視聴済みチェックを無効化しつつ評価のみ設定可能。共有リンク経由で友達のリストを自分の端末にローカル保存・手動編集できる「友達」機能（バックエンド無し・自動同期無し、`marvel-checklist-friends-v1`等に保存）、`data/characters.json`（登場キャラクターの出演作収録、2作品以上に登場するキャラのみ）に基づき各作品カードに「前提作品」（登場人物の理解に先に見ておきたい作品）を表示する機能も持つ。**A系の中で唯一ユニットテストを持つ例外**（ビルドステップは無いが、公開日判定・進捗集計・インポート検証などのロジックを`logic.js`に切り出しており、`npm test`（Node標準テストランナー、`test/logic.test.mjs`）で検証する。`app.js`はDOM描画のみを担当しESモジュールとして`logic.js`を読み込む）。詳細は`marvel-checklist/CLAUDE.md`参照
- `cpt-tracker` は2026-10-10新設。`marvel-checklist`に次ぐA系のユニットテスト持ち（`logic.js`＋`npm test`）。start.ggのAPIトークンが必要なため、トークンを預かる中継をGoogle Apps Script（`gas/Code.gs`、手動デプロイ）に置き、ページは中継のURL（`data/config.json`の`apiUrl`、トークンを含まない）だけを知る。**GASの変更は既存デプロイを新バージョンで更新**する必要がある（`gas/SETUP.md`）。EVO France（Premier 8/8）専用で、大会終了後は役目終了の想定。**大会終了後の2026-10-12から固定表示**（`data/config.json`の`frozenLiveUrl`が指す`data/final.json`だけを表示し、中継へは取りに行かない）。詳細は`cpt-tracker/CLAUDE.md`参照

### B. Vite+TypeScriptビルドアプリ
`7metch`, `7metch2`, `enblo`, `enblo-classic`, `combrawl`, `dusty-jukebox` が該当。共通構成:
- `src/` 配下にTypeScript、`vite.config.js` でビルド設定
- `package.json` の `prebuild` フックで `npm test`（Vitest）を自動実行 → テスト失敗時はビルド自体が止まる
- `npm run deploy` で「ビルド → dist/ を所定の場所にコピー → SWバージョン自動更新」まで1コマンドで完結（手動コピー・手動バージョン更新はしない方針）
- ルート直下に存在する `game.js` / `style.css` / `sw.js` は **ビルド成果物のコピー**（dist/からコピーされたもの）。ソースは常に `src/` 配下を編集すること
- `enblo`/`enblo-classic`/`combrawl`/`7metch`/`dusty-jukebox` は Playwright による E2E テスト（`e2e/`, `npm run test:e2e`）を持つ。画面遷移の疎通確認用で、ユニットテストの代替ではない（`combrawl`は加えて、特性バッジ等の見た目の重なりを座標で検証する回帰テストも持つ。`dusty-jukebox`はGoogle Identity Services/Drive/Sheets APIをPlaywrightの`context.route()`でモックし、Service Workerストリーミングは実ブラウザ機構をそのまま使う。詳細は各アプリの`CLAUDE.md`参照）。`7metch2`/`mori-no-yakai`は未整備
- **`enblo-classic`は凍結アプリ**。`enblo`の大規模再設計に着手する前の完成形をそのままコピーしたもので、以降は変更しない前提（バグ修正のみ最小対応）
- **`7metch2`は開発中につきPWA未対応**（`manifest.json`/`sw.js`なし、CSSは`index.html`にインライン）。`npm run deploy` は `dist/game.js` のコピーのみで現状の構成としては完結している。公開時にPWA化とdeployスクリプト拡充（manifest/SWコピー・SWバージョン自動更新）を行うこと
- **`dusty-jukebox`は2026-09-01、実機で実際にGoogle Driveの音楽を再生できる状態に到達した**（PWA化済み、`manifest.json`/`sw.js`あり。CSSは`index.html`にインライン、`npm run deploy` は`scripts/copy-dist-app.mjs`経由での`dist/app.js`コピー＋SWバージョン自動更新（`scripts/update-sw-version.mjs`））。2026-08-31、実クライアントID（`VITE_GOOGLE_CLIENT_ID`）を設定した環境で`npm run deploy`が実行され、OAuth認証・Drive走査・Sheets索引・`changes.list`差分同期・Service Workerストリーミング・単曲再生・絞り込み・連続再生キューまで一通り公開バンドル（`dusty-jukebox/app.js`、コミット`aaba428`）に反映されたが、**この時点ではまだ一度も再生できなかった**。**公開後に2件の実機バグが見つかり修正済み**：①PR #392（`aaba428`には反映済み）— 再生のたびに強制的に再ログインを要求される致命的な認証ループ（`sw.js`が`URLSearchParams`由来の`playbackGeneration`を文字列のまま渡し`Number.isInteger()`検証に常に失敗していた型不一致が根本原因、加えて認証継続フロー自体の設計不備）。②PR #398（2026-09-01マージ、`sw.js`は手書きソースのためマージと同時に公開反映） — 実際には再生できず「Failed to load because no supported source was found」で必ず失敗する不具合（`sw.js`が`fetch()`でGoogle Drive `alt=media`から206応答を中継する際、`Content-Range`/`Accept-Ranges`はブラウザのCORS safelist外でJavaScriptから読めず、不完全な206レスポンスをブラウザへ返していたことが原因）。**この種の不具合はfetchのモックで再現・検出可能だが、既存モックがこの欠落状態を再現していなかったため見逃されており**、実機検証で初めて判明した。外部APIをフェッチ・中継するコードでは、レスポンスヘッダーの一部がCORS safelist外で見えない可能性を意識し、その欠落状態を明示的にモックしたテストケースを用意すること（他のアプリでも留意）。
  - OAuth認証（トークンモデル、`drive.readonly`+`spreadsheets`スコープ）＋`drive.readonly`でのファイル一覧取得（`src/auth.ts`/`src/drive.ts`）、Sheets索引upsert（`src/sheets.ts`、`index`/`sync`タブ自動作成・重複行マージ）、実Drive `fetchRange`＋タグ抽出（`src/tagExtraction.ts`、`music-metadata`依存）、初回スキャンのバッチ処理・中断再開（`scanRunId`ウォーターマーク）、`changes.list`差分同期・リコンサイル（`src/differentialSync.ts`）、Service Workerストリーミングプロキシ・単曲再生（`sw.js`、PR #381）、絞り込み（artist/年/Genre）・除外・連続再生キューUI（次へ/前へ）、検索窓・Album/Composer絞り込み・アルバム単位の通し再生（PR #402）、`extractionFailed`行の再抽出リトライ導線（`src/retryExtraction.ts`、PR #404）、保存済みプレイリスト（`src/playlists.ts`、新規保存・一覧・読み込み・削除のMVP、PR #406）、起動時のフォルダパス解決キャッシュ化（`folders`タブ、PR #408）、再生リストの曲クリック再生・現在再生中の曲表示・キュー内ハイライト（`src/queue.ts`の`queueRowViews`等、開発体制#39、PR #410）、Bluetooth/OSメディアキー対応（`src/mediaSession.ts`、開発体制#39、PR #411）、検索/絞り込みUI刷新（開発体制#39④、UI-1〜UI-5、PR #413〜#416）——アーティスト/アルバム/作曲者/Genre/リリース種別のオートコンプリート、アルバム一覧のアーティスト別グルーピング＋検索、再生リストのシャッフルボタン——、シャッフルの取り消し（「シャッフルを元に戻す」）・再生リストの「再生」ボタン（開発体制#40）、再生リストの並び替え（タイトル/アーティスト/アルバム/リリース年、開発体制#42、`src/queueSort.ts`）、独自シークバーへの一本化（ネイティブ`<audio controls>`廃止、開発体制#42③、`src/seekBar.ts`）、キュー内自然終了時のクロスフェード（開発体制#42④の残り、`src/crossfade.ts`、第二の一時的な`<audio>`要素で次の曲を先読み再生し重ねて鳴らす）、アルバム一覧のページ末尾移動＋絞り込み/並び替え追加（PR #465・#466・#467）、Genreのoverride対応（`genre_override`列追加、PR #470。列追加時のマージ処理の罠・既存ユーザー向け読み取り互換・Sheets APIの行/列グリッド超過という3件のCodexレビュー指摘対応を含む。詳細は`dusty-jukebox/CLAUDE.md`「Genreのoverride対応」節参照）まで実装済み。**カタログ補正機能（表記ゆれ統一・文字化け修復等）は2026-09-06、本体のバンドルサイズ増大を避けるため`apps/dusty-jukebox-tools/`（新規、補正専用の別アプリ）へ切り離した**（本体へは一度実装・実機確認したが移設のため削除。詳細は`dusty-jukebox-tools/CLAUDE.md`参照）
  - **既知の制限（いずれもP2、データ破損・情報漏洩には該当しない稀なエッジケース）**：PlaybackQueueの`resume()`が置き換えた旧移動の巻き戻り、アプリの一時停止ボタン→ネイティブ再開での認証相関ロス、Drive上でファイルが同一fileIdのまま差し替わった場合のファイルサイズキャッシュ陳腐化。詳細・discussion linkは`dusty-jukebox/CLAUDE.md`参照
  - `music-metadata`はフォーマットごとのパーサーを内部で`dynamic import()`するため、`vite.config.js`に`inlineDynamicImports: true`を設定し単一の`dist/app.js`に強制的にまとめている（このアプリの`npm run deploy`が`dist/app.js`1本のみをコピーする前提を壊さないため）。ログイン系機能を有効にするには`VITE_GOOGLE_CLIENT_ID`（Web用OAuthクライアントID）の設定が必要（未設定時はビルドで自動的に除去され「未設定」表示になる）。**2026-09-02、Codex Cloud Environmentの環境変数として`VITE_GOOGLE_CLIENT_ID`を設定した**（秘密情報ではないため環境変数として設定可能と判断）。これにより、PR #370〜#402まで続いていた「実クライアントIDが無いためnpm run deployを見送る」という制約が解消し、以降はdusty-jukeboxも他のビルドアプリと同様、CodexがPR内で`npm run deploy`まで実行しビルド成果物をコミットする運用に戻る。**2026-09-03、Claude Code側の実行セッションにも同じ環境変数が設定されていることを確認した**（PR #408の対応中、事前確認を怠り「実クライアントIDが無い」と誤って見送ってPR #408をマージした後に発覚。デプロイのみのPR #409で追ってコミット）。以降、Claude Codeがdusty-jukeboxの実装PRを作る場合も、着手前に`env | grep VITE_GOOGLE_CLIENT_ID`等で確認したうえで、同一PR内で`npm run deploy`まで実行しビルド成果物をコミットする（他のビルドアプリと同じ標準運用）
  - **Windows環境で`npm run deploy`する際の互換性修正（PR #396, #397）**：①Node.jsのCVE-2024-27980対応により、Windowsで`.cmd`ファイル（`npx.cmd`/`npm.cmd`）を`execFileSync`で直接呼ぶ際は`shell: true`が必須になった（`scripts/test-e2e-if-chromium.mjs`で対応済み）。②Windows標準のcmd/PowerShellには`cp`コマンドが無いため、`scripts/copy-dist-app.mjs`（Node標準の`fs.copyFileSync`）に置き換えた。**他の6アプリ（7metch, 7metch2, enblo, enblo-classic, combrawl, mori-no-yakai）のdeployスクリプトも同じ`cp`依存を持ちWindows非対応のままなので、それらをWindows環境でデプロイする必要が生じた際は同様の対応が必要**
  - 詳細は`dusty-jukebox/CLAUDE.md`（アプリ固有CLAUDE.md）および`dusty-jukebox/AGENTS.md`（Codex向け実行手順）参照
- 詳細なテスト方針・難易度パラメータ・変更時チェックリストはアプリごとの `CLAUDE.md`（例: `7metch/CLAUDE.md`, `7metch2/CLAUDE.md`, `enblo/CLAUDE.md`, `enblo-classic/CLAUDE.md`, `combrawl/CLAUDE.md`）を参照
- **`vitest`は全B系アプリ（本節記載の6アプリ＋`dusty-jukebox-tools`）で`^3.2.7`を使う（2026-09-16、緊急修正）**。`^4.1.9`はnpm（Arborist）側のバグで`npm install`が高確率でクラッシュする（`Cannot read properties of null (reading 'edgesOut')`、vitest 4.1.x固有のピア依存解決に起因、`vite`のバージョンが要件を満たしていても発生する）。`package-lock.json`はリポジトリ全体でgitignore対象（固定していない）ため、この種の依存関係ドリフトは今後も起こりうる。新しいB系アプリを作る際・既存アプリの`vitest`を更新する際は、着手前にクリーンな`npm install`が通ることを確認すること（詳細な経緯は`dusty-jukebox/CLAUDE.md`「2026-09-16、緊急修正」参照。PR #460〈dusty-jukebox/dusty-jukebox-tools〉・PR #461〈7metch/7metch2/enblo/enblo-classic/combrawl/mori-no-yakai〉）

### C. 補助ツール
`7metch-tools`（7metch用）、`enblo-tools`（enblo用、音確認ツール等）は本体アプリのデバッグ・プレビュー用に単独で動作するHTMLファイル群。ビルド不要、ブラウザで直接開いて使う。

`dusty-jukebox-tools`（dusty-jukebox用、2026-09-06新設）は同じ命名規則だが上記2つと異なりVite+TypeScriptビルドアプリ（B系と同じ構成、`npm test`→`npm run deploy`）。本体プレイヤーアプリのカタログ補正機能（表記ゆれ統一・文字化け修復）を、普段使わない機能のためバンドルサイズ増大を避けて分離したもの。OAuthクライアントIDは本体と共用（Google Identity Servicesのトークンモデルは JSオリジン単位の認可のため、同一ドメイン配下の別パスは追加設定不要で共用できる）。本体と同様に非掲載・URL直踏み運用。**2026-09-07、実ユーザーライブラリ（約1万曲）への文字化け対応を実施した結果、当初想定していた文字化けの発生方向（UTF-8→SJIS誤デコード）が実データでは逆（SJIS→Latin-1誤読）だったことが判明**（実際の対応はこのアプリ外の使い捨てスクリプトで実施）。続けて読み取り専用の**ライブラリ健全性チェック機能**（文字化け疑い・欠落フィールド・同一フォルダ内タイトル重複・同一アルバム内リリース年の外れ値の4項目）を追加。**2026-09-07、Playwright E2Eを新規整備し3機能すべての実ブラウザ動作確認を実施済み**（本体`dusty-jukebox`と同じくprebuild経由で`npm run build`/`npm run deploy`に組み込み）。続けて**欠落フィールドの一括見直しUI**（title/artist/albumの手入力保存、genreは対象外のまま）を追加。**2026-09-19、本体`dusty-jukebox`のPR #470で`genre_override`列が追加されたことを受け、Genreのトークン単位（`" / "`区切り）の大文字小文字表記ゆれ統一機能をPR #471として追加**（1曲に複数の正規化対象トークンが含まれる場合も曲単位で1回の書き込みにまとめる設計が既存の表記ゆれ統一機能との構造的な違い）。**2026-11-03、アルバムアートの収集を追加**（埋め込み画像のあるアルバムはそれを、無ければWeb〈MusicBrainz・iTunes〉から探した表紙を、512pxに縮めてDriveの専用フォルダへ置き、索引の`albumArt`タブに記録する。本体・アプリ版がこのタブを読んで一覧に表紙を出す。これに伴いスコープに`drive.readonly`・`drive.file`を追加）。詳細は`dusty-jukebox-tools/CLAUDE.md`参照。

### D. Vite+TypeScriptビルド + Firebase RTDB（B系とemoji-dmのハイブリッド）
`mori-no-yakai` が該当。ゲームロジック（役職構成・投票集計・勝敗判定）を持つためB系と同じVite+TS+Vitest構成（`prebuild`でテスト自動実行）を採るが、リアルタイム同期は`emoji-dm`と同じFirebase Realtime Databaseを使う（認証・Cloud Functionsは無し、役職の秘密性は信頼ベース）。Firebaseプロジェクトの新規作成・`firebaseConfig`取得は人間の手作業が必要（詳細は`mori-no-yakai/CLAUDE.md`）。詳細は`mori-no-yakai/CLAUDE.md`を参照。

## emoji-dm の特記事項
- Firebase（Realtime Database / Cloud Functions v1 / Cloud Messaging）を使用するアプリ。フロントエンド (`app.js`, `sw.js`) は静的ホスティング（GitHub Pages）、バックエンド (`functions/index.js`) は別途 `firebase deploy` が必要（GitHub Pagesへのpushでは反映されない）
- `sw.js` 内にFirebase設定（apiKey等）がハードコードされているが、これはクライアント向け公開鍵であり機密情報ではない（Firebase Web SDKの仕様）
- プッシュ通知は `database.ref("/rooms/{roomId}/messages/{messageId}").onCreate` トリガーで送信者以外のメンバーにFCM送信。無効化されたトークンは自動的にDBから削除される
- `version.json` でアプリバージョンを管理し、SW更新確認に利用

## Codex実装運用

**appsリポジトリの実装コードはCodexが担い、Claude Codeは書かない**（設計と、実装指示文の作成、PRの最終チェックのみ担当。背景は`ai-workspace/CLAUDE.md`の「AIオーケストレーション」参照）。**この原則は一時的にClaude Code側へ切り替わっている場合がある**：本ファイルは実装体制の現在値を複製・追記せず、非公開の`ai-workspace/CLAUDE.md`「AIオーケストレーション」内の「実装体制の切り替え状態」ブロックを常に一次情報として参照する（本ファイルの本セクション以下のうち、Codexへの実装依頼・担当割り当て・Codex固有の実行フロー（ブランチ命名・レビュー再トリガー方法等）に関する記述は、その状態ブロックが「Codex標準」を示している場合にのみ適用される。テスト・レビュー・ビルド・成果物確認・最終HEAD確認等の品質およびMerge Gateに関するルールは、実装担当がClaude CodeかCodexかによらず適用される。**Codexはこの状態を自ら判定する必要はない**：appsリポジトリのみにアクセスするCodexは非公開の状態ブロックを参照できないが、参照する必要も無い。実装をCodexに依頼するかどうかは常にClaude Codeとユーザーが事前に判断してから個別のCodex Cloudタスクを作成し、Codexはそのタスク指示に従って実行するのみで、本状態を参照して自律的に判断する場面は無い）。実装の起動はユーザーがClaude Codeの作った実装指示文を正式なCodex Cloudタスク画面（`chatgpt.com/codex`）へ直接貼り付ける形で行う（Claude Codeからの直接タスク割当APIは無いため）。**ChatGPT Workは開発フローに使わない**（2026-08-31、v3運用。`kumacha666/apps`のCodex Cloud EnvironmentへのGitHub PAT設定により、Codexタスクから直接git push・PR作成・実ブラウザE2Eが動作することを実証できたため、中継役だったChatGPT Workを廃止した）。**Codexの自動レビュー（Automatic reviews）は2026-09-02よりOFF**：PRの作成・pushだけではCodexレビューは起動せず、GitHub PRコメントに`@codex review`と明示的に投稿した時のみ起動する（Code review機能自体はON、詳細・運用は非公開の`ai-workspace/CLAUDE.md`「Codexコードレビューの起動状態」参照）。以降「Codexの自動レビュー」と書かれている箇所は、この状態が続く間は「Claude Codeが明示的に依頼するCodexレビュー」と読み替える。

**Codex向けの固定実行ルール（source of truth、リモート反映経路、完了条件、テスト方針、preflight証跡、デプロイ、PR運用等）は`AGENTS.md`（共通）＋各アプリの`AGENTS.md`（アプリ固有）に記載する。以下の記述は主にClaude Code側の運用手順であり、Codexへの実装指示文はAGENTS.mdの内容を前提として目的・対象・受け入れ条件等のみを書く。**

- appsの実装全般（新規機能・局所的なバグ修正・テスト追加・リファクタリング・CI修正）は Codex が担当する。新規・曖昧な仕様、認証/秘密情報、データ移行、セキュリティ、複数リポジトリの整合は Claude Code の設計判断を先に得てから Codex に渡す
- Codexへの実装指示文の本文は、`AGENTS.md`のExecution Contractを前提に、**目的／対象／非対象／expected HEAD／Acceptance Criteria／Tests**の6項目のみで構成する（expected HEADは作業開始時のremote HEAD取り違え防止のため省略しない）。参照すべきアプリ固有CLAUDE.md（およびAGENTS.mdがあれば併記）やタスク固有の補足制約・未決事項は、独立した追加項目にせず対象／非対象またはAcceptance Criteriaに書き込む。非公開の背景は実装に必要な最小限だけ handoff または実装指示文に渡す
- **冒頭の対象repository（`kumacha666/apps`）・対象branch（既存PRへの追加commitか、新規branch作成か）の1〜2行と、末尾の「完了したら、最終remote HEADのSHAとPR番号/URLをここに書いてください」旨は、6項目本文を挟む付随情報（envelope）であり、6項目には数えない**。ChatGPT Work時代の「このタスクはCodexにディスパッチしてください」等のディスパッチ指示は、Codex Cloudタスクに直接貼り付ける運用になったため不要（Codex自身に「ディスパッチしてください」と指示すると、実行すべきタスクを委譲・中継してよいものと誤解させかねない）。ユーザーが正式なCodex Cloudタスクへ直接貼り付けるだけの運用のため、リポジトリ名を隠す必要もない
- Codexが作るブランチ名は `codex/<topic>`。`claude/<topic>`はClaude Codeが例外的にドキュメント修正等で直接コミットする場合のみ使う（通常の実装では使わない）。いずれも機能ごとに1PRへ絞る
- **PR作成後、テスト・ビルド・必要なUI検証の結果は最終HEADのSHAと対応付けてPR本文またはコメントに記録する**（本リポジトリはGitHub Actions等のCIが無く、これが無いと「最終HEADのテスト結果を確認する」というマージゲートの手順自体が検証できない）
- Codexレビュー指摘のうち**軽微なもの**は、Codex自身の修正提案機能とユーザーの確認・適用で一次対応する。設計変更・アーキテクチャ判断が要る指摘はユーザーが適用ボタンを押さずClaude Codeへ相談する。修正pushの後は必ず`@codex review`をPRコメントで明示的に再依頼し、それが完了してから最終チェックに進む（Automatic reviewsがOFFのため、pushしただけでは再レビューされない）
- **既存PRのレビュー再トリガー（`@codex review`）はPRコメントで直接行える**（コード修正を伴わないため問題ない）。**ただしコードの修正を伴う依頼（`@codex address that feedback`等）は、標準フローとしてはPRコメント経由では行わない**：正式なCodex Cloudタスクとして新規に実行する経路が確立しているため、PRコメントへの`@codex`メンションで修正を依頼する必要が無い。修正が必要な場合は、Claude Codeが新しい実装指示文を作り、ユーザーが正式なCodex Cloudの**新規タスク**として対象PRのbranchへ依頼する。Claude CodeがCodexのPRに関与するのは、①軽微な指摘そのものへの一次対応（ユーザーの確認・適用）には関与しない、②レビューコメントを伴わない通常のCI失敗、③設計判断を要しない実装上の重大な不具合（correctnessバグ等）はClaude Codeが新しい実装指示文を作り新規Codex Cloudタスクとして再対応を依頼する、④Codex側の環境要因で対応できない場合の検知、⑤レビューが片付いた後の最終チェック。設計変更を伴う大きな指摘・アーキテクチャ判断はユーザーに戻す。**再対応依頼のpush後は、CIの再実行（本リポジトリはCIが無いため対象外）と最終HEADに対する再レビューの両方が完了するまで最終チェックへ進まない**
- **Codexの自動レビュー（Codex Review Bot）はGitHubのformal review／review threadではなく、PRトップレベルコメントとして投稿される場合がある。**トップレベルコメントには解決済み状態が無いため、直近1件だけでなく、それまでにCodexが投稿した全レビューコメントのうち未対応のcorrectness／regression／data loss・corruption／security／テストのfalse positive・false negativeに該当する指摘が最終HEADに対して残っていないかを確認する。加えて、SHA付きのレビューコメント（「Reviewed commit: `<SHA>`」を含むコメント）のうち**少なくとも1件**が判定時点の最終HEADのSHAと一致することを確認する（一致するものが無ければMerge Readyとしない。過去のSHA付きコメントが古いSHAのままでも、最新HEADに対する一致したコメントが別に存在すれば問題ない）。CodexのP1/P2等のラベルは参考情報として扱い、それ自体を最終判断基準にしない。

  最終HEADのSHAと一致するSHA付きコメントが1件も無い場合（SHA付きコメント自体が0件の場合も、過去の別コミット向けのSHA付きコメントしか無くいずれも最終HEADと不一致の場合も含む。指摘が解消され再レビューがクリーンだと👍リアクションのみでSHA付きコメントが付かないことがあるため、後者は珍しくない）は、PRレベルの👍リアクション（`search_pull_requests`等の`reactions`で件数のみ取得可能）はコミット単位の証跡になり得ないため、件数・反応者のいずれで見てもclean判定の根拠に使わない。`@codex review`を明示的に再依頼した上で、対象HEADに対するSHA付きコメントが新たに投稿されるのを待つ。投稿されない場合はレビュー未確定として扱い、マージ判断が必要であればユーザーへ状況を報告し判断を仰ぐ。
- **Codexの完了報告は、行番号・リンク付きの詳細な記述であっても実装に反映されていない場合がある**。報告文言だけで完了と判断せず、Claude Codeは対象ブランチをローカルへfetch/worktree checkoutし、`npm test`・`npm run build`を実際に実行し、指摘箇所のソースコードを直接読んで確認してから完了扱いにする
- **レビュースレッドはCodexが指摘に対応しても自動では解決済みにならない**。Claude Codeが実コード照合で解消を確認した上で`resolve_thread`する
- **ビルド成果物をコミットするアプリでは、テスト・ビルドの合否だけでなく成果物自体の差分（サイズ・内容）も確認する**。`.env`等の秘密情報が無い実行環境での`npm run deploy`実行は、既存の正しいビルド成果物を劣化ビルドで上書きしうる
- **完了根拠はGitHub上の実体のみ**とする。対象PRブランチにコミットSHAと差分が実在することを確認してから完了扱いにする（Codexの自己申告・ローカル作業・未pushコミットは完了扱いにしない）。マージゲートは必ず最終HEADのSHA基準で判定し（最終HEADのレビュー結果〈最終HEADと一致するSHA付きReviewコメントが1件以上ある場合はそれをもって確認済みとし、無い場合は上記フォールバック手順の結果を確認する〉／未解決のスレッド0件〈outdated化しても最終HEADでの解消根拠が無ければ未解決扱い〉／最終HEADに対応したテスト結果／ビルド成果物差分を確認）、古いコミットへのレビュー結果を流用しない（詳細な経緯・マージゲートの手順は`ai-workspace/CLAUDE.md`の「CodexのPR監視」参照）
- **ユーザーがClaude Codeの入力・判断待ちで先に進めなくなった時点（大きな指摘の判断依頼／要件の曖昧さ等の通常の設計相談／Codex側の環境要因のエスカレーション／マージゲート通過でユーザーのマージ待ちになった時／`/code-review`等AIが自分で起動できずユーザーの直接操作が要る時）は、チャット報告に加えて必ず`PushNotification`を送る**。進捗・完了報告・軽微な自律対応では送らない

## AI開発ルール

2026-06-25のインシデント（1日32PRの高速開発で9件のバグ修正PRが発生）を踏まえた開発ルール。

※本セクションのルール本文は姉妹リポジトリ `ai-workspace/CLAUDE.md` の「AI開発ルール」1〜6と同期管理している。片方を変更する場合は必ず両方を更新すること（両リポジトリにアクセスできるエージェントの責務）。**このルール本文は`AGENTS.md`「5. テスト・検証」等にも要点が復元されているが、詳細な経緯・背景はこちらを正とする。**

### 原則: 速度を落とすのではなく、速度に耐えるガードレールを先に構築する

### 1. テストなしの変更は禁止
- ゲームロジック・ビジネスロジックを変更する場合、**該当箇所のユニットテストが存在すること**を確認してから変更する
- テストが存在しない場合は、先にテストを書いてから変更する
- 「テスト通過」は品質の証明ではなく、**テスト範囲の証明**。未テスト領域の変更は特に注意する
- **時系列・順序が絡むロジック（誰が先に死んだか、判定の順序、途中で状態が変わる処理等）を「DOM操作を含むから」という理由だけでテスト対象外にしない**。UI描画と切り離せる部分は関数として切り出し、必ずテストする

### 2. 大規模リファクタリングのルール
- モジュール分割・言語移行などの大規模リファクタリングは、**テスト・ガードレールを先に構築してから**実施する
- 1PRに複数の大きな変更を詰め込まない
- リファクタリング後は必ずビルド成果物の動作確認（ビルドチェック・シミュレーション等）を行う

### 3. ビルド・デプロイは完全自動化
- 手動ステップは省略・ミスの原因になる。`npm run deploy` 等の1コマンドで完結させる
- ビルド前にテストを自動実行する（prebuild hook）
- 手動コピー・手動バージョン更新を残さない

### 4. 型システムをAIへのチェックリストとして活用
- union型の分岐は `default: never` で網羅性を保証する（exhaustive check）
- 新しい値を追加した際にコンパイルエラーで更新箇所を検出できるようにする
- AIはセッション間で記憶を持たないが、コンパイラエラーは毎回確実にチェックされる

### 5. CLAUDE.mdに暗黙知を明示する
- AIが参照できない暗黙知は存在しないのと同じ
- 新機能追加時のチェックリスト、依存関係、変更時の注意事項をCLAUDE.mdに記載する
- 変更時チェックリストが存在する場合は必ず参照・遵守する

### 6. AIの検証能力の限界を認識する
- AIは「テストが通る」コードを書けるが、「テストがない仕様が守られている」ことは保証できない
- AIはゲームを「プレイ」しない。ゲームバランスの確認にはシミュレーションテストを使う
- 「Playwrightで確認」「ビルド成功」は必要条件であって十分条件ではない
- **ハッピーパスの通しプレイ（例：最後までクリアできるか）だけでなく、境界ケース（同時死亡・相討ち・処理中に対象が入れ替わる等）を意図的に狙ったテストシナリオを別途用意する**。カード・ルールの説明文と実装を最後に突き合わせる確認も忘れない

## 開発ワークフロー
- ブランチ：機能ごとに切る（Claude Code: `claude/<topic>`、Codex: `codex/<topic>`）
- AIはPR作成までを行う。**mainへのマージは人間がレビューして実行する**（本リポジトリはpublicかつmainへのマージ=即本番デプロイのため）
- PR作成後、ドラフト状態のままにせずready for review状態に変換する（作成ツールがドラフトPRを作る場合）
- 例外: 軽微な修正（typo・ドキュメント・自明な小バグ修正等）に限り、**人間がそのPRを名指しでマージを指示した場合のみ**AIがsquash mergeしてよい。指示なしにAIが自発的にマージすることは禁止
- mainへのマージで GitHub Pages に自動デプロイ（**GitHub Actionsワークフローは存在しない** — Pages設定がmainブランチ直下を直接配信するシンプルな静的ホスティング構成のため、push即反映）
- ビルドが必要なアプリ（7metch, 7metch2, enblo, enblo-classic, combrawl, mori-no-yakai, dusty-jukebox, dusty-jukebox-tools）は、コミット前に `npm run deploy` を実行してビルド成果物をルート直下に反映させてからコミットする
- **コードレビュー**：Automatic reviewsはOFFのため、PRの作成・pushだけではCodexレビューは付かない。**Claude Codeが収束後の最終ゲートとして`@codex review`をPRコメントで明示的に依頼する**（詳細は非公開の`ai-workspace/CLAUDE.md`「Codexコードレビューの起動状態」参照）。appsの実装PRは基本的にCodexが作成するため、`/code-review`はClaude Codeが例外的に直接コミットした場合や高リスク変更の追加セルフレビューとしてのみ使う（通常のCodex実装PRは明示的に依頼するCodexレビュー＋Claude CodeのException Handler／最終Merge Gateとしての確認でカバーする）。実行した場合はPR本文のTest planに実行有無を明記する。実行を強制する仕組みは無いため、マージ判断をする人間がPR本文で確認する
  - `/code-review`を行う場合、AIは自分自身で起動できない（`disable-model-invocation`設定）。PR作成後、AIはユーザーに「プロンプト欄への直接入力」を依頼する（コピペでは起動しない）
  - 出力は英語になるため、AIは結果を日本語で要約してから対応方針を提示する
  - `--comment`はGitHub関連ツールにアクセスできず機能しないため付けない。PRへの反映は出力を見たAIが`mcp__github__`ツールで手動投稿する
- **視覚的なUI崩れの検証**：CSS/DOM構造/アニメーションに関わる変更を含むPRで、対象アプリにPlaywright E2Eがある場合は、境界ケース（要素の重なりが起きやすい状態）を実際にレンダリングして検証する。E2Eが無いアプリで見た目に関わる変更をした場合は、その旨をPR本文に明記する。**`enblo`/`enblo-classic`/`combrawl`/`7metch`/`dusty-jukebox`は`npm run build`に`npm run test:e2e`が組み込み済み（`enblo`/`enblo-classic`/`combrawl`は2026-07-22〜23対応`scripts/build.mjs`経由、`7metch`は2026-07-24対応・`prebuild`スクリプト経由、`dusty-jukebox`は2026-08-27対応・`prebuild`スクリプト経由の`scripts/test-e2e-if-chromium.mjs`で、安定パスにChromiumが無い場合は`npx playwright install chromium`を試みてから実行し、インストール自体が失敗した場合もビルドを失敗させるfail-closed設計。いずれもテスト失敗時はビルドが止まる）。E2Eがまだ無いアプリ（`7metch2`, `mori-no-yakai`）は今後整備予定で、それまではPR本文に「E2E未整備」である旨を明記する**
- 1PRに複数アプリ・複数の大きな変更を詰め込まない（上記「AI開発ルール」参照）
- **新しいアプリディレクトリ（`apps/<name>/`）を追加したら、本CLAUDE.mdの「リポジトリ構成」「アプリ種別とアーキテクチャパターン」セクションに反映し、テスト・ビルド構成があればアプリ固有の`CLAUDE.md`を作成する**（`ai-workspace`の`save-tokens`スキル参照。過去にenblo追加時にこれを怠り、CLAUDE.mdが実態とズレた実績がある）

## コミュニケーション
- 日本語でやりとり
- 実装前の相談は相談として受け、勝手に実装しない
- 判断に迷う場合は選択肢を提示して確認する
- 実装指示文・PRコメント案等、ユーザーがそのままコピペする文章は、単一のコードブロックで囲んで渡す（ボタン一つでコピペできるようにするため）
