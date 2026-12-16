# sandbox

試作の置き場です。新しいアプリやツールのアイデアは、まずここで小さく試します。

## ルール

- **1 フォルダ＝1 試作**です。フォルダ名は試作の名前にします。
- 各フォルダの中身は GitHub Pages で `https://ryokn.github.io/sandbox/<フォルダ名>/` として公開されます（公開対象はそのフォルダの `site/`）。
- 試作を**続けると決めたものだけ**、専用リポジトリに移して育てます。Linear でも専用プロジェクトに昇格します。
- いらなくなった試作は、**PR でそのフォルダを削除**して片付けます。

## 試作一覧

| フォルダ | 内容 | 公開ページ |
| --- | --- | --- |
| [`dont-just-approve/`](dont-just-approve/) | Claude Code 風のコマンド承認 Yes/No 判定ゲーム | https://ryokn.github.io/sandbox/dont-just-approve/ |

## 公開の仕組み

main への push で `.github/workflows/pages.yml` が動き、テストのあと、ルートの `index.html` と各試作の `site/` を `<フォルダ名>/` にまとめて GitHub Pages に公開します。PR ではテストだけを実行します。
