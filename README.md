# sandbox

試作の置き場です。新しいアプリやツールのアイデアは、まずここで小さく試します。

## ルール

- **1 フォルダ＝1 試作**です。フォルダ名は試作の名前にします。
- 各フォルダの中身は GitHub Pages で `https://ryokn.github.io/sandbox/<フォルダ名>/` として公開されます（公開対象はそのフォルダの `site/`）。`site/` のないマイコン向けの試作は、ソースコードだけを置きます。
- 試作を**続けると決めたものだけ**、専用リポジトリに移して育てます。Linear でも専用プロジェクトに昇格します。
- いらなくなった試作は、**PR でそのフォルダを削除**して片付けます。

## 試作一覧

| フォルダ | 内容 | 公開ページ |
| --- | --- | --- |
| [`dont-just-approve/`](dont-just-approve/) | Claude Code 風のコマンド承認 Yes/No 判定ゲーム | https://ryokn.github.io/sandbox/dont-just-approve/ |
| [`railroad-crossing/`](railroad-crossing/) | Cardputer ADV と SG90 サーボで動かす模型の踏切（`concept.html` は構想ページ） | なし |
| [`servo/`](servo/) | Cardputer ADV のキーで SG90 サーボの角度を操作 | なし |
| [`stopwatch/`](stopwatch/) | Cardputer ADV のストップウォッチ（ラップ・操作音つき） | なし |
| [`cardputer-test/`](cardputer-test/) | Cardputer の画面とキー入力の動作確認 | なし |
| [`microbit/`](microbit/) | micro:bit の 60 秒タイマー（MicroPython） | なし |

## 公開の仕組み

main への push で `.github/workflows/pages.yml` が動き、テストのあと、ルートの `index.html` と各試作の `site/` を `<フォルダ名>/` にまとめて GitHub Pages に公開します。PR ではテストだけを実行します。

## マイコン向けの試作

Cardputer 向けの 4 つは PlatformIO でビルドします（例: `pio run -d servo`）。配線と操作キーは各 `src/main.cpp` の先頭か画面の操作ガイドにあります。詳しい手順は [`docs/verification-guide.html`](docs/verification-guide.html)、構成は [`docs/architecture.md`](docs/architecture.md) を見てください。
