# tinydesktop

tinydesktop 全体を1本のゲームとして作っている。
方向は `docs/game/VISION.md`（ディレクターが持つ）、作るものの候補は `docs/game/backlog.md` にある。

## チームで回す
- `/td-pitch`: 3つの柱の担当が候補を出し、候補表に足す
- `/td-build`: ディレクターが着手した候補を、作業ブランチで作って確かめる
- `/td-playtest`: ディレクターが遊んだ感想を取り込み、直す・仕上げる・見送るを決める
- `/td-qa`: main 全体を自動テストプレイで検査する

役割は `.claude/agents/td-*.md`、流れは `.claude/workflows/td-*-flow.js` にある。

## 決まり
- 作業ブランチの push と PR 作成は Claude がしてよい
    - main へのマージと push はディレクターがする
- 候補表の「着手」と「仕上げ」にないものは作らない
- 技術の方針（外部ライブラリ、ビルド、ファイル構成、作品をまたぐ共通の土台）はチームで決めず、候補表に「判断:」として出す
- 手触りの数値は紙の上で決めない
    - 迷う値は調整パネル（`js/devtune.js`、`index.html?dev`）に載せ、ディレクターが触って決める
- 作業の記録は `docs/topics/` に、1つの候補につき1トピック

## 完成の条件
- `python3 tools/playtest/run.py` が通る
    - 手触りの値やクリア時間が変わったときは、ディレクターが意図した変更であること
- ゲームはテスト用の口 `window._td.games.<id>` から状態を読め、自動プレイの経路がマップに追従している
- スマホでも遊べる
- README の機能と操作の表が新しい

## 確かめ方
- 自動テストプレイ: `python3 tools/playtest/run.py`（使い方は `tools/playtest/README.md`）
    - Chrome はサンドボックスの中では起動しない
    - クラウド（Linux）では Chrome の場所を渡す: `CHROME=/usr/bin/google-chrome python3 tools/playtest/run.py`
        - boot と mobile は `cdn.jsdelivr.net` への通信の許可が要る（ないと 3D の部屋が出ずに失敗する）
- JS の構文（Mac）: `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -e "new Function(readFile('js/x.js'))"`
- JS の構文（クラウド）: `node --check js/x.js`
