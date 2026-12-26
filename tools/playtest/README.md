# 自動テストプレイ

ヘッドレス Chrome でゲームを遊ばせ、壊れ・処理落ち・手触りの変化を見つける道具。
標準ライブラリの Python だけで動く。

## 回し方

```bash
python3 tools/playtest/run.py                 # 全部
python3 tools/playtest/run.py boot feel       # 選んで回す
python3 tools/playtest/run.py fullrun --games kage2 --seeds 1
python3 tools/playtest/run.py feel --update-baseline   # 今の値を基準値にする
```

結果は `.hl/playtest/<日時>/index.html` に出る。
撮影と数値を1枚のページに並べてある。

終了コードは、全部通れば0、失敗か基準値とのずれがあれば1、Chrome を起動できなければ2。

## 検査の種類

- boot
    - `index.html?pc3d=home` を開き、デスクトップに着くまでの秒数を測る
    - アイコンのアプリを全部開いて撮り、例外が出ないかを見る
- mobile
    - スマホの画面（390×844、タッチあり）で boot と同じことをする
    - 画面の幅・タッチの有無・`pointer: coarse` の判定も記録する
    - デスクトップの上に全画面で出るアプリ（KAGE III のスマホの層）は、画面全体を撮る
- fullrun
    - 各ゲームの自動プレイ（AI TEST）に最後まで遊ばせる
    - 結果（win・dead・timeout）、クリア時間、死亡数、一番長く進まなかった地点を出す
    - 種ごとに回し、同じ種なら同じ結果になる
- feel
    - 歩く速さ、ジャンプの高さと滞空時間、二段ジャンプ、ダッシュを測る
    - 基準値から1%以上ずれたら CHANGED にする
- perf
    - 着席した部屋と、KAGE II・KAGE III を自動プレイさせた状態で、フレーム時間を測る
    - p95 が20ms 以下、20ms 超のフレームが5%以下なら通す

## 基準値 `baseline.json`

- `known_errors`: 分かっていて許している例外で、直したら消す
- `perf`: 処理落ちの上限
- `feel`・`fullrun`: `--update-baseline` で書く
    - 手触りや通しプレイの結果を意図して変えたときだけ更新する

## 仕組み

- `harness.js` をページの最初に差し込む
    - `?seed=N` で `Math.random` を種付きにする
    - `?pump=1` で requestAnimationFrame を止め、`_td.pump(n)` で n コマ進める
    - ゲームは時刻を requestAnimationFrame からしか取らないので、これで結果が再現する
- `stage.html?game=<id>` はゲーム1本だけを載せたページで、fullrun と feel が使う
- `cdp.py` は Chrome を操作する部品で、単体でも手順の JSON を回せる
    - 手順は `scenarios/` に置く
    - 例: `python3 tools/playtest/cdp.py "file://$PWD/index.html?pc3d=home" tools/playtest/scenarios/pc3d-tab-focus.json`
    - `CDP_MOBILE=1 CDP_SIZE=390,844` でスマホの画面とタッチになり、手順 `touch`・`touchjs`・`tap`・`viewport` で指を送れる
    - 例: `CDP_MOBILE=1 CDP_SIZE=390,844 python3 tools/playtest/cdp.py "file://$PWD/index.html?pc3d=home&dev" tools/playtest/scenarios/kage3-touch.json`
        - KAGE III のタッチ操作を一通り試し、手順ごとに `ok` を出す（`?dev` は回避の案A・案Bの切り替えに使う）
    - `fps-touch.json` は同じやり方で SKYHOLM と GEKKO v.1 のタッチ操作を試す（`CDP_SIZE=844,390`）

## ゲームを足すとき

ゲームの側で `window._td.games.<id>` に次を登録する。

- `state()`: `gameState`・`x`・`y`・`z`・`hp`・`zone` を含む状態
- `bot(on)`: 自動プレイの切り替え
- `key(code, down)`・`lock(v)`・`aim(yaw, pitch)`・`warp(x, y, z)`
- `start()`: タイトルから遊べる状態にする

`harness.js` の `DEFS` に窓と canvas の id を足すと、`stage.html` と fullrun・feel で回せる。

## 動かす場所

Chrome は Claude Code のサンドボックスの中では起動できない（ソケットを作れずに止まる）。
サンドボックスの外で回す許可が要る。
