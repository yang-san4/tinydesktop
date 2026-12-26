# スマホで全部遊べるようにする
<!-- source: docs/game/backlog.md の「作り込み: スマホで SKYHOLM と GEKKO v.1 のタッチ操作が出ていない」 -->
<!-- updated: 2026-12-26 -->
<!-- status: active -->

## 現在地
SKYHOLM と GEKKO v.1 に作ってあったタッチ操作が、スマホで出るようになった。
ディレクターの判断で、実機での試遊を省いて main に入れた（PR #5）。
実機（iPhone と Android）ではまだ確かめていない。
関連: [[261021-kage3-mountain-temple]] — 操作感の手本にする KAGE III のタッチ操作

## 次のステップ
- [ ] 実機での確認は、最後の一巡でまとめて行う
- [ ] KAGE III のタッチ操作と全画面の層を共通の土台にするか、ディレクターが決める
- [ ] 部屋のズーム、テトリス、KAGE II、KAGE の順に、足りない操作を作る
- [ ] 全部を実機で一巡する

## 経緯
### 2026-12-26
#### 計画を決めた
- ディレクターが次の区切りの目標に「スマホで全部遊べる」を選び、上の順番で進めることを認めた

#### SKYHOLM と GEKKO v.1 を直した
- スマホの判定を KAGE III と同じ方式（幅600未満、または `(hover: none) and (pointer: coarse)`）にした
- 判定を直すと出てくる不具合も直した
    - 画面のどこに触れても撃っていた
        - `js/main.js` がタッチをマウスに変えて canvas へ送り直すので、canvas で `stopPropagation` する
    - GEKKO v.1 だけの直し
        - ボタンの位置を画面の左上から測っていて、窓の中では当たらなかった
        - どの指を離しても全部のボタンが離れた
        - FIRE を押し続けても連射しなかった
        - 右端の3割では、ボタンの外で視点を回せなかった
- GEKKO v.1 に、状態を読むテスト用の口 `window._gekko1Test` を足した

#### 確かめたこと
- `tools/playtest/scenarios/fps-touch.json`: 2本とも全部 ok（平面モニター、横持ち）
- 3D の部屋の中でも、npm から取った three.js に差し替えて、横持ちで2本とも移動・視点・ジャンプ・射撃が動いた
- 通しプレイ: SKYHOLM・KAGE III・Pinball は種1〜3とも win
    - KAGE と KAGE II は変えておらず、候補表に既知の件があるので回していない
- boot と mobile は、three.js の取得が環境の通信制限で止まり FAIL
    - 平面モニターで起動した状態では、新しい例外なく全部のアプリが開いた
- perf は回していない
- `kage3-touch.json` は23項目のうち22が ok で、「flick the stick: dash」だけ失敗した
    - `js/kage3.js` は変えていない
    - 画面の遅いクラウドで素早い弾きが間に合わないためと見ているが、確かめていない

#### PR 5 をレビューした
- 差分に、外部への通信・HTML の埋め込み・保存・秘密の値はない
- SKYHOLM のボタンの位置の計算を、GEKKO v.1 と同じ `getBoundingClientRect` の幅にそろえた
    - 席に着いた画面では倍率が1なのでずれないが、画面が拡大縮小されるとずれる

#### 残っていること
- 窓の中で遊ぶので、縦持ち（390px 幅）だとゲーム画面の幅が135px ほどしかない
- 武器の切り替えは2本とも、グラップルは GEKKO v.1 で、タッチのボタンがない

#### 試遊の手順（10分）
- iPhone と Android のそれぞれで、横持ちにして遊ぶ
- 開き方: Mac のリポジトリで下を実行し、同じ Wi-Fi のスマホから `http://<Mac の IP>:8000/` を開く。終わったら `Ctrl+C` で止める
    ```bash
    git fetch origin claude/project-thread-mxvkqt
    D=$(mktemp -d) && git archive FETCH_HEAD index.html css js | tar x -C "$D" && python3 -m http.server 8000 -d "$D"
    ```
    - ゲームのファイルだけを別のフォルダに出して配る
        - リポジトリで直接 `http.server` を立てると、同じ Wi-Fi の端末から `.git`・`.hl`・`.claude` の中身や、コミットしていないファイルまで読める
- KAGE III（5分）: 浅く倒す忍び歩き、右側のドラッグでの視点、HOOK を押して滑らせて離す狙い、縦持ちと横持ちの違い
- SKYHOLM（3分）: 左で歩きながら右で視点を回す、FIRE を押したまま JUMP、GRAB
- GEKKO v.1（2分）: 同じ動き
- 見てほしいこと
    - ボタンの大きさは足りるか
    - KAGE III のような全画面を、ほかのゲームにもほしいか
