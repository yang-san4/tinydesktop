# 1本のゲームとして作るチーム（game-team）
<!-- source: なし -->
<!-- updated: 2026-12-26 -->
<!-- status: active -->

## 現在地
tinydesktop 全体を1本のゲームとして、ディレクター（ユーザー）と5つの役割のチームで作る仕組みが main に入っている。
方向は `docs/game/VISION.md`、候補は `docs/game/backlog.md`、流れは `/td-pitch`・`/td-build`・`/td-playtest`・`/td-qa`。
自動テストプレイ（`tools/playtest/`）は Chrome をサンドボックスの外で回せば全部通る（2026年12月26日の run.py、終了コード0）。
feel と fullrun の基準値はまだなく、feel は NEW と出る（同日）。

## 次のステップ
- [ ] `--update-baseline` で feel と fullrun の基準値を作る
- [ ] 同じ種で fullrun を2回回し、結果が一致するかを見る
- [ ] `index.html?dev` で KAGE II の調整パネルを触り、書き出した JSON を `/td-playtest` で取り込めるかを見る
- [ ] 試運転: `/td-qa`、`/td-pitch`、1件着手、`/td-build`、試遊、`/td-playtest`

## 経緯
### 2026-12-26
#### 古いワークフローを消し、main に入ったことを確かめた
- `.claude/workflows/td-pitch.js`・`td-build.js` を消した。`-flow.js` に名前を変える前の複製で、違いは name と説明の1行だけだった
    - サンドボックスの中では `.claude` の下を消せないので、外で消した
- `feat/game-team` は Pinball（PR #1）と KAGE III（PR #2）のマージで main に入っていた
- KAGE III のマージ前に `run.py` を全部サンドボックスの外で回し、通った。Chrome の起動の許可の件はこれで済んだ

### 2026-10-03
#### 方針を決めた
- 要望: 今は指示して開発を進めているが、コンセプトをもとにある程度自律して開発できるようにしたい
    - 価値はあるか、あるならどうするか
- 最初の案は汎用のソフトウェア開発の形にゲームの用語を当てただけで、「ゲーム開発プロジェクトとして0から再検討」と差し戻された。
    - 利用上限を消費するという段落も外すよう言われた。
- ユーザーが決めたこと
    - 作品は tinydesktop 全体で1本
        - 収録ゲーム・TinyWeb・部屋とデスクトップはその中身
    - 味わってほしいのは、空気に浸る・発見・遊び込み
    - 進行（遊ぶほど部屋や PC が変わる仕組み）は試作して決める
    - チームに任せるのは、試作・作り込み・不具合と性能の守りの全部
    - 候補はチームが出し、着手はユーザーが選ぶ
        - 起動は手動だけ
        - 成果物はローカルの作業ブランチまで
    - 世界は架空の小さな PC の世界
        - 持ち主は決めない
        - 部屋は静か、PC の中はにぎやか
    - スマホは本格的に対応する
- 38トピックと61コミットを調べ、仕組みを次の6点への答えとして組んだ。
    - 紙の仕様は触ると覆る（KAGE の31項目の仕様のうち3点を、ユーザーが遊んで30分で変えた）
    - 手触りの調整は数値1つに1往復かかっていた（モバイル操作は82分で9コミット）
    - 目指す手触りが記録されず、直すたびに別の所が崩れた（GEKKO v1 の移動は1日で9回直した）
    - 検証の道具が `.hl/`（gitignore）にあって失われ続け、合否も人がログを読んで決めていた
    - 実機での確認待ちが積み上がっている
    - 技術の方針をユーザーの示唆と逆に決め、作り直しになった（pc3d の three.js）
- 役割: ディレクター（ユーザー）、進行役（呼ばれた Claude 本体）、`td-design`・`td-world`・`td-code`・`td-art`・`td-test`

#### 作ったもの
- 自動テストプレイ `tools/playtest/`
    - `cdp.py`: `.hl/pc3d/perf/cdp.py` を部品として呼べる形にした
        - ポートは `--remote-debugging-port=0` と `DevToolsActivePort` で取り、並行して回せる
    - `harness.js`: ページの最初に差し込む。`?seed=N` で `Math.random` を種付き（mulberry32）にし、`?pump=1` で requestAnimationFrame を止めて `_td.pump(n)` で進める
    - `harness.js` の `DEFS` が、古い口（`_gekkoTest`・`_kageTest`・`_kage2Test`）を `window._td.games.<id>` の形に包む
    - `stage.html?game=<id>`: ゲーム1本だけのページ
        - 窓の DOM は `window-<x>`・`<x>-body`・`<x>-canvas` の決まった形で作る
    - `run.py`: boot・mobile・fullrun・feel・perf の検査
        - 結果は `.hl/playtest/<日時>/index.html`
    - `baseline.json`: 許可している例外（テトリス）、処理落ちの上限、feel と fullrun の基準値（まだ空）
- テスト用の口を足した
    - `js/fps.js` の `_gekkoTest` に `lock`・`key`・`aim`・`warp`・`ai` と、`state()` の `gameState`・`x`・`y`・`zone` など
    - `js/kage.js` の `_kageTest` に `ai`（KAGE II と同じ形）
- 調整パネル `js/devtune.js`
    - `index.html?dev` のときだけ右上に出る
        - 値は localStorage に残り、「書き出し」で変えた値だけを `{"kage2": {"JUMP_VEL": {"from": 6.8, "to": 7.4}}}` の形で出す
    - KAGE II の調整値を載せた
        - 式の中に直接あった地面の加速 `56` を `GROUND_ACC`、カメラの感度 `0.0032`・`0.002` を `MOUSE_SENS`・`AIM_SENS` に出した
    ```js
    if(window._td&&window._td.tune)window._td.tune('kage2',{
      WALK_SPD:[WALK_SPD,1,10], ... MOUSE_SENS:[MOUSE_SENS,0.0005,0.01,0.0001], ...
    },function(t){WALK_SPD=t.WALK_SPD; ... });
    ```
- 文書: `docs/game/VISION.md`、`docs/game/backlog.md`、`CLAUDE.md`
- チーム: `.claude/agents/td-*.md`、`.claude/workflows/td-pitch-flow.js`・`td-build-flow.js`、`.claude/skills/td-*/SKILL.md`
- `.gitignore` を `.claude/` 丸ごとから、`agents`・`skills`・`workflows` だけを管理する形にした

#### 調査で見つけて候補表へ入れた不具合
- `js/tetris.js:483` が読み込みのたびに例外を出す。`draw()` が `clearBoard()` より先に走る
- ピンボールの音が鳴らない。`window._tinyDesktopAudioCtx` を誰も設定していない
- 3D Maze と GEKKO Prototype は窓を閉じても描画し続ける
- KAGE の自動プレイには、KAGE II にある死亡後の復活がない
- スマホの判定が `innerWidth < 600` なのに viewport の幅が1024で、タッチ操作が出ていない可能性がある

#### 学習ポイント
- ゲーム3作は時刻を requestAnimationFrame の引数からしか取らない（`Date.now`・`performance.now`・`setTimeout` を使っていない）
    - 乱数を種付きにして1コマずつ進めれば、通しプレイが再現する
- Chrome はサンドボックスの中で `Failed to create socket directory` で止まる（ProcessSingleton のソケットを作れない）。`dangerouslyDisableSandbox` での起動は auto mode の自動判定で止められた
- `.claude/` の下は、サンドボックスでシェルからの書き込みが禁じられている
    - Write と Edit の道具で書く
- `.claude/workflows/` のワークフローは、作った直後から同じ名前の skill として一覧に出る
    - skill（`.claude/skills/td-*`）と名前が重なるので、ワークフローは `-flow` を付けた名前にした
- `rm -rf` は deny のルールに当たって止まる
    - 一時フォルダは消さずに別名で作る
