# PoE JP Regex

Path of Exile / Path of Exile 2 の日本語Regex作成ツールです。

- [サイトを開く](https://ochi3.github.io/poe-jp-regex/)
- [PoE1](https://ochi3.github.io/poe-jp-regex/poe1.html)
- [PoE2](https://ochi3.github.io/poe-jp-regex/poe2.html)

このリポジトリには公開HTML・CSS・JavaScript・データ、`src/` 内のTypeScriptソース、および自動更新に必要な処理を置いています。
価格はGitHub Actionsで4時間ごとに更新します。Actionsから手動実行もできます。
公開データの検証は `node .github/scripts/check-site.mjs` で実行できます（Node.js 24）。

サイトはビルド済みの `assets/js/` を読み込みます。`src/` を置いてもページ表示時にソースが追加で読み込まれることはありません。

抽出ツール、テスト、開発資料、ビルド環境はローカルの別フォルダで管理しています。
