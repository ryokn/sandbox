# sandbox 設計書（docs/architecture.md）

最終更新: 2026-12-28 / 対象: マイコン向け試作 5 つの追加

## 1. 概要（目的・スコープ）

- 目的: 試作を 1 フォルダ＝1 試作で置く。
- 対象範囲: Web の試作 1 つ（`dont-just-approve`）と、マイコン向けの試作 5 つ。
- 対象外: マイコン向け試作の GitHub Pages 公開、CI でのファームウェアのビルド、ビルド済み `.bin` の配布。
- 試作どうしに依存関係はない。

## 2. 全体構成・処理フロー

```mermaid
flowchart LR
  Web[dont-just-approve/site] --> CI[pages.yml]
  Index[index.html] --> CI
  CI --> Pages[GitHub Pages]
  Cpp[Cardputer 向け src/main.cpp] --> Pio[PlatformIO] --> Card[Cardputer]
  Py[microbit/timer60.py] --> Uflash[uflash / py2hex] --> MB[micro:bit]
```

`railroad-crossing` の状態遷移:

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> WARNING: Space / G0 / 自動モードで 15 秒経過
  WARNING --> LOWERING: 3 秒経過
  LOWERING --> CLOSED: 下り角度に到達
  CLOSED --> RAISING: 3 秒経過（列車通過）
  RAISING --> IDLE: 上り角度に到達
  IDLE --> CALIB: C
  CALIB --> IDLE: 2 つの角度を保存 / Del
```

`CALIB` 以外の状態で Del を押すと、警報を止めて遮断機を上げ、`IDLE` に戻る。

## 3. モジュール責務一覧

| ファイルパス | 役割 | 依存先 |
| --- | --- | --- |
| `railroad-crossing/src/main.cpp` | 警報音・画面・サーボを連動させる踏切 | M5Cardputer, Preferences |
| `railroad-crossing/concept.html` | 踏切の構想ページ（フェーズ 2 以降は未実装の計画） | Google Fonts |
| `servo/src/main.cpp` | サーボの手動操作と往復動作 | M5Cardputer |
| `stopwatch/src/main.cpp` | 計測・ラップ・リセット | M5Cardputer |
| `cardputer-test/src/main.cpp` | 画面とキー入力の確認 | M5Cardputer |
| `*/platformio.ini` | Cardputer 向けのビルド設定 | espressif32, `m5stack-stamps3` |
| `microbit/timer60.py` | LED 25 個で進み具合を示す 60 秒タイマー | micro:bit 用 MicroPython |
| `dont-just-approve/` | コマンド承認の判定ゲーム（詳細は同フォルダの README） | Node.js 22（テスト） |
| `.github/workflows/pages.yml` | `dont-just-approve` のテストと Pages 公開 | GitHub Actions |

## 4. データ構造・永続化・主要設定

- `railroad-crossing` は本体の Preferences（名前空間 `crossing`）に `up`・`down`（遮断機の角度）と `rev`（回転方向）を保存する。
- `servo`・`stopwatch`・`cardputer-test`・`microbit` は何も保存しない。
- 環境変数や認証情報は使わない。

| 設定名 | 場所 | 値 |
| --- | --- | --- |
| `SERVO_PIN` | `servo`, `railroad-crossing` | 6（G6） |
| `PULSE_MIN_US` / `PULSE_MAX_US` | 同上 | 500 / 2400 |
| `WARN_BEFORE_MS` / `TRAIN_MS` | `railroad-crossing` | 3000 / 3000 |
| `AUTO_INTERVAL_MS` | `railroad-crossing` | 15000 |
| `upload_port` / `monitor_port` | `servo`, `stopwatch`, `cardputer-test` の `platformio.ini` | 作者の環境のポート。別の環境では変更する |

## 5. 仕様外の判断事項

| 項目 | 決めた内容 | 理由 |
| --- | --- | --- |
| ビルド済み `.bin` | リポジトリに入れない | ソースから作り直せるため |
| ソースコード | 手元の試作を変更せずに取り込む | 動作を変えないため |
| Pages | マイコン向け試作は公開対象に加えない | `site/` がないため |

## 6. レビューの読み順

1. まず読む: `README.md`、`railroad-crossing/src/main.cpp`
2. 重点: `updateState()` の状態遷移と `emergencyStop()`、サーボのパルス幅
3. 流し見可: `cardputer-test/`、`platformio.ini`、`concept.html`、`docs/`
