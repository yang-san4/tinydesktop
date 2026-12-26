# KAGE III（雨の夜の山寺）
<!-- source: docs/game/backlog.md の「試作: KAGE III（雨の夜の山寺）」、ブランチ proto/kage3 -->
<!-- updated: 2026-12-26 -->
<!-- status: active -->

## 現在地
KAGE III は main に入り（PR #2）、ディレクターの試遊を待っている。
麓・渓谷・山寺の3ゾーン、雨と雷、鉤縄で敵を引く、提灯持ちの点け直し、スマホのタッチ操作、TinyWeb の手がかりがそろった。
自動プレイは種1〜3のどれも勝つ（101〜108秒、死亡0、2026年10月22日の run.py）。
関連: [[261003-game-team]] — チームの仕組みそのもの（`feat/game-team`）は別トピック

## 次のステップ
- [ ] ディレクターが PC と実機で遊び、`/td-playtest` で感想と調整パネルの値を取り込む
- [ ] 実機で見る: スティックの倒し幅、張り付きまでの秒数、回り込みの強さ、雨の重さ
- [ ] 遊ばれていない殿様の処理（BOSS 節）を消すか決める

## 経緯
### 2026-12-26
#### main にマージした
- Pinball（PR #1）が先に main に入っていたので、10月22日の段取りどおり main を `proto/kage3` に取り込んだ
    - 衝突は backlog.md・harness.js・run.py の3か所だけで、KAGE III、Pinball の順に両方残して解いた
    - run.py は `GAMES = ['skyholm', 'kage', 'kage2', 'kage3', 'pinball']` と `PERF_GAMES = ['kage2', 'kage3']`
- `run.py` を全部回して通った（終了コード0、perf は KAGE II・III とも PASS）
- PR #2 を作ってマージした（https://github.com/yang-san4/tinydesktop/pull/2）

### 2026-10-22
#### Pinball とのマージの段取りを決めた
- Pinball を作り直しているセッションから相談が来た。
    - proto/kage3 と proto/pinball はどちらも feat/game-team（82ec63e）から切っていて、両方とも試遊待ちにある
- 重ねてぶつかるのは backlog.md の試遊待ち、harness.js の DEFS、run.py の `GAMES` の3か所だけ。
    - README・index.html・css は自動で合わさる
- 決めたこと
    - マージの順番は決めない
        - 先にマージした方はそのままにし、後に入る方が main を取り込んで衝突を解いてから渡す
    - 解き方は両方を残す
        - backlog.md と harness.js は KAGE III、Pinball の順に並べる
        - run.py は `GAMES = ['skyholm', 'kage', 'kage2', 'kage3', 'pinball']` にし、`PERF_GAMES = ['kage2', 'kage3']` の行を残す
- Pinball 側が2本を重ねた一時的な作業ツリーで run.py を全部回し、通った。
    - boot・mobile・perf は PASS で、KAGE III の fullrun は種1〜3で105・108・101秒の win、死亡0（単独のときと同じ）

#### 試遊の手順
- PC: `index.html?dev` を開き、KAGE III を遊ぶ（右上に調整パネルが出る）
    - 麓の竹林で、雷鳴のあと右上に muffled が出ている間に走る
        - 雷光で exposed が出ている間は見つかりやすい
    - 竹林の出口で町の入口の石灯籠を `F` で消し、表通りの提灯持ちが点けに来たら背後から斬る
    - 町家の屋根に上がり、`E` で構えて通りの僧兵に照準を乗せてクリックし、引いた僧兵を斬る
    - 渓谷で、大滝の左の岩棚から水の幕を抜けて洞に入る
    - 山寺で、五重塔に鉤縄で登り、頂から南の空を見る
    - 奥の院で天狗の面の僧兵頭を越え、祭壇の巻物を取る
- スマホ: 同じページを実機で開く（Mac で `python3 -m http.server` を立て、同じ Wi-Fi から開く）
    - 縦持ちと横持ちで、浅く倒す忍び歩き・HOOK の押して滑らせて離す狙い・壁へ倒し続ける張り付きを試す
- TinyWeb: TinyTube の「KAGE III - Mountain Temple Trailer」の0:14、TinyMart の陣羽織、TinyNews の城の見出し（10月22日・25日・28日に出る）
- 調整パネルで触ってほしい値
    - `kage3-rain`: BOLT_MIN・BOLT_MAX（雷の間隔）、THUNDER_MASK、LIGHTNING_VIS、RAIN、SKY_K（暗さ）
    - `kage3-play`: HOOK_PULL_RNG、STUN_T、RELIGHT_NOTICE、HOOK_PULL_MODE（a・b）、RELIGHT_MODE（a・b）
    - `kage3-touch`: TILT_SNEAK・TILT_WALK、LOOK_SENS、CAM_FOLLOW、CLING_HOLD、DODGE_MODE（a・b）
- 遊んだら `/td-playtest` で感想と、調整パネルの「書き出し」の JSON を渡す

#### 4人に並行で作らせて取り込んだ
- 同じ `js/kage3.js` を、受け持ちの節を分けて別々のワークツリーで作らせ、git でまとめた。
    - 雨と雷（絵と音）: WEATHER 節
        - 雨筋、濡れ・水たまり・提灯の映り込み、雷光（敵の視界1.6倍）と雷鳴（2.5秒は足音が聞こえない）、遠くの城、品質の段
    - スマホ操作（プログラム）: TOUCH 節
        - canvas を body 直下の全画面の層へ移し、スティック・視点のドラッグ・ボタン5つ（SLASH・JUMP・HOOK・STAR・DODGE）
    - 遊び（プログラム）: HOOK PULL 節と RELIGHT 節
        - 山寺の敵3種（sohei・chochin・kashira）
    - TinyWeb の手がかり（世界）: `js/browser.js`
- ぶつかったのは `startGame` の数の初期化の1行だけだった。
    - `visionRange` は2人が別の行を触り、どちらも残った（消えた灯のそばの `SNUFF_VIS` と雷光の `wxVisMul()`）。
- 調整パネルのグループは4つ: `kage3`（移動）、`kage3-rain`、`kage3-play`、`kage3-touch`
    - 案A・案B は、鉤縄（引き寄せる・自分が飛ぶ）、点け直し（提灯持ちだけ・近くの敵みな）、スマホの回避（弾く・ボタン）

#### ゾーンを作った
- 麓 FUMOTO: 竹林の飛び石の道、門前町の表通り（石灯籠と吊り提灯）、総門と番所のレバー
    - 出口は y=26.5
- 渓谷 KEIKOKU: 東岸から石段で橋のたもと（z4）、吊り橋、西の段（z4）、石段2つで z12 の台地、山門
    - 出口は y=67
- 山寺 YAMADERA: 参道、懸造りの本堂（舞台は x[6,24]、x>16 は谷の上）、五重塔（頂の軒は z10.2）、鐘楼、奥の院
    - 祭壇の巻物を取ると勝つ
- 隠し要素（遊ぶ人には見せない）
    - 渓谷の大滝の裏の洞（0,56,z4）に KAGE II の殿様の金の陣羽織がある
        - 滝の左の岩棚（x=-2.75）から水の幕を抜けて入る
        - TinyTube「KAGE III - Mountain Temple Trailer」の0:14の落雷で洞に金の光が見え、コメント「0:14 look behind the falls」が指す
        - TinyMart の「Gold Jinbaori (pre-owned)」の「Small tear in the back.」は、KAGE II で背後から斬った跡
        - 三日月の前立ては KAGE II の第2形態でも兜に残るので、置かなかった
    - 山寺の五重塔の頂から南の稜線の上に、KAGE II の天守の影と最上階の窓の灯りが見える（カメラが z10を超えたとき）
        - TinyNews の見出し「Castle Lights Left On. Lord "just sleeping".」が指す
            - 日替わりの11本から4本なので、出るのは4割ほどの日（10月22日は出る）
    - TinyTube の同じ動画の0:15.5から、五重塔の頂に赤い襟巻きの忍びが立つ

#### 自動テストプレイ
- fullrun は種1〜3とも win（101〜108秒、死亡0）。
    - どの種でも鉤縄で引く・気絶・灯を消すが1回ずつ起きる。
    - 点け直しは自動プレイでは0回で、提灯持ちが来る前に自動プレイが斬ってしまう。
    - 忍を遠ざけて灯を消すと、6か所のうち5か所で提灯持ちが点け直しに来た（残る1か所は灯まで12.1で、`RELIGHT_DIST` の12を超えた）。
- feel は KAGE III で、歩く4.2、ジャンプの頂点1.34、二段2.19、ダッシュの最高速11。
- `run.py` を全部回すと、boot・mobile・perf は PASS で、KAGE III の perf の p95 は16.7ms。
    - fullrun と feel は基準値が空なので NEW。
    - KAGE は死亡で止まり、KAGE II は種1で時間切れで、どちらも候補表の既知の件どおり。
- 撮影の手順: `kage3-zones.json`（各ゾーンの見せ場12枚と城）、`kage3-rain.json`、`kage3-touch.json`（タッチ23項目）、`kage3-hook-pull.json`、`kage3-relight.json`

#### 学習ポイント
- `Agent` のワークツリーは、今のブランチではなく main から切られた。
    - しかもサンドボックスがワークツリーの中に `.claude/` を作れないので、切り替えも止まる。
    - `.claude/` を除いて取り出すと、`.claude/` が消えたように git status に出る。
        - コミットは足すファイルを名指しし、`git add -A` を使わせない。
- `stoneStairsY` の段は宙に浮いた箱なので、2段目より上は下に背丈1.0ぶんの隙間がある。
    - 横から入ると段の下へ潜り込める。
    - 種2の自動プレイが奥の院の石段の下から出られなくなった。
        - 地面まで詰めた `stoneStairsFull` に変えた。
    ```js
    for(var i=0;i<n;i++)S(x,y0+dirY*i*0.75,z0,wid||1.6,1.0,(i+1)*0.5,C_ROCK,C_STONE);
    ```
- 提灯持ちは灯へまっすぐ歩き、建物を挟むと3秒であきらめる。
    - 灯の並ぶ通りを巡回させないと点け直しが起きない。
- 雨が降らない屋根の格子は、当たり判定のある箱（S・SCOL）から焼く。
    - 見た目だけの屋根（D・gableRoof）の下には雨が降る。
- KAGE II の feel はジャンプとダッシュが0、滞空4秒と出る。
    - 出発点の近くで測れていない。
    - KAGE III は出発点が竹林の道の上なので測れる。
- `run.py` は、ゲームが例外を出すと結果ページを作る所で落ちていた（`r['runs']` がない）。

### 2026-10-21
#### 何を作るかを決めた
- ディレクターの依頼は「Kage をアップデートして欲しい」。
    - 候補表の KAGE 関連の4件を示すと、「初代じゃなくて、今回最新版を作って欲しい」と返った。
    - GEKKO と同じく旧版を残し、新しい版を別ファイルで作る形にした。
- 3つの柱の担当に案を出させ、次のように組んだ。
    - 絵と音: 雨の夜
        - 雷光の0.2秒は敵の視界が伸び、雷鳴の間は足音が聞こえない
        - 雪は白い地面がブルームで白飛びしやすく、霧は KAGE II と近く、朝焼けは闇に隠れる遊びを崩すので外した。
    - ゲームデザイン: 鉤縄で敵を引いて気絶させる、消した灯を提灯持ちが点け直しに来る
        - 候補表の「KAGE で削った鉤縄での気絶・提灯持ちの差分」を KAGE III で試す。
        - 畳返しはボス戦の1手で潜入の遊びを変えないので使わない。
    - 世界と中身: 霊山の山寺
        - 麓（竹林と門前町）、渓谷（吊り橋と大滝）、山寺（懸造りの本堂と五重塔、奥の院）の順に登る
        - 殿様を討つ城の話を3度繰り返さないため、奥の院の巻物を盗む話にした。
- ゲームデザイン担当は KAGE II の外町と御殿を写す案だったが、最新版として遊ぶ場所を新しくするため、世界の担当の山寺を採った。
- ボスは作らず、奥の院の前に天狗の面の僧兵頭を置く。

#### 写して登録した
- `js/kage2.js` を写し、id と CSS の接頭辞を `kage3`・`kg3` に、テスト用の口を `_kage3Test` にした。
- アイコンの枠とグリフは `var(--accent3)` にし、テーマに追従させた（KAGE は accent、KAGE II は accent2）。
- `run.py perf` は KAGE II だけを測っていたので、`PERF_GAMES` で KAGE II と KAGE III を順に測るようにした。
- 並行で作る人が同じ所を触らないよう、共有する変数を先に置いた。
    - `quietZones`: 滝の近くで足音が消える範囲で、ゾーンが入れ、敵の聴覚が読む
    - `skyCastle`: 空に遠くの城を描くかどうかで、ゾーンが入れ、空のシェーダが読む

#### 学習ポイント
- KAGE II の自動プレイは、種1で660秒の時間切れになった（3回死亡）。
    - 外町の経路は y=-50 から始まるが、外町を南へ広げたときに出発点を y=-110 へ動かしている。
    - KAGE III では経路をゾーンと一緒に作り直し、このずれを持ち込まない。
- Chrome はサンドボックスの外で起動できた（`dangerouslyDisableSandbox`）。
    - `.hl/playtest/` の report.json を python で読む操作は自動判定で止められたので、結果は run.py の出力で見る。
