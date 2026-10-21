export const meta = {
  name: 'td-build-flow',
  description: 'tinydesktop: 着手した候補を作業ブランチで作り、自動テストプレイとレビューで確かめ、試遊の手順をつけて返す',
  whenToUse: '/td-build の skill から呼ぶ。args: { item: 候補表の項目, mode: proto|fix|polish, branch: 作業ブランチ, notes: ディレクターの感想や前回の報告(任意) }',
  phases: [
    { title: '仕様', detail: 'ゲームデザインが短い仮説と試作の範囲を決める（fix では省く）' },
    { title: '実装', detail: 'プログラム、必要なら絵と音・世界と中身' },
    { title: '検査', detail: 'テストが自動テストプレイを回す' },
    { title: 'レビュー', detail: 'ゲームの処理・描画と音・世界への組み込みの視点で差分を読む' },
    { title: '直し', detail: '失敗と必ず直す指摘を直す（最大2往復）' },
    { title: '報告', detail: '試遊の手順をつけてまとめる' },
  ],
}

const mode = (args && args.mode) || 'proto'
const item = (args && args.item) || ''
const branch = (args && args.branch) || ''
const notes = (args && args.notes) || ''
if (!item || !branch) return { error: 'args.item と args.branch が要る' }

const CTX =
  `候補:\n${item}\n\n作業ブランチ: ${branch}（すでに切り替えてある。main へ切り替えない。コミットはしない。進行役がまとめてコミットする）\n` +
  (notes ? `\nディレクターの感想・前回の報告:\n${notes}\n` : '')

const SPEC = {
  type: 'object',
  properties: {
    hypothesis: { type: 'string', description: '何が面白くなるはずか（1〜2文）。fix・polish では目的' },
    scope: { type: 'array', items: { type: 'string' }, description: '作るもの。遊べる最小の形' },
    out_of_scope: { type: 'array', items: { type: 'string' } },
    knobs: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, range: { type: 'string' }, why: { type: 'string' } }, required: ['name', 'range'] } },
    variants: { type: 'array', items: { type: 'string' }, description: '案A・案B の切り替え。なければ空' },
    games: { type: 'array', items: { type: 'string' }, description: '触る作品。skyholm / kage / kage2 / desktop / room / tinyweb など' },
    tasks: {
      type: 'object',
      properties: {
        code: { type: 'array', items: { type: 'string' } },
        art: { type: 'array', items: { type: 'string' } },
        world: { type: 'array', items: { type: 'string' } },
      },
      required: ['code', 'art', 'world'],
    },
    auto_checks: { type: 'array', items: { type: 'string' }, description: 'run.py の検査と、tools/playtest/scenarios/ に足す手順' },
    playtest: { type: 'array', items: { type: 'string' }, description: 'ディレクターが触る手順（10分程度）' },
  },
  required: ['hypothesis', 'scope', 'knobs', 'games', 'tasks', 'auto_checks', 'playtest'],
}

const TEST = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['PASS', 'CHANGED', 'FAIL', 'BLOCKED'] },
    commands: { type: 'array', items: { type: 'string' } },
    report_dir: { type: 'string', description: '.hl/playtest/<日時>' },
    failures: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, evidence: { type: 'string' } }, required: ['what', 'evidence'] } },
    changed: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } }, required: ['what', 'from', 'to'] } },
    screenshots: { type: 'string', description: '撮影を見て気づいたこと' },
  },
  required: ['status', 'commands', 'failures', 'changed'],
}

const REVIEW = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['must', 'should'] },
          file: { type: 'string' }, line: { type: 'number' },
          what: { type: 'string' }, why: { type: 'string' },
        },
        required: ['severity', 'file', 'what', 'why'],
      },
    },
  },
  required: ['findings'],
}

// ---- 仕様 ----
let spec = null
if (mode !== 'fix') {
  phase('仕様')
  spec = await agent(
    CTX +
    (mode === 'polish'
      ? `\nディレクターが試遊して仕上げると決めた。仕上げの範囲を決める。演出と音の仕上げ、調整パネルで決まった値の取り込み、自動プレイの経路、README の機能と操作の表、スマホでの操作を含める。`
      : `\n試作の仕様を決める。紙で数値の正解を決めず、迷う値は調整つまみ、迷う作りは案A・案B にする。`),
    { agentType: 'td-design', schema: SPEC, phase: '仕様', label: '仕様' }
  )
  if (!spec) return { error: '仕様が出なかった' }
}
const SPECTXT = spec ? `\n仕様:\n${JSON.stringify(spec, null, 1)}\n` : ''

// ---- 実装 ----
phase('実装')
await agent(
  CTX + SPECTXT +
  (mode === 'fix'
    ? `\n不具合を直す。原因をコードで突き止めてから直し、原因と直し方を最後に3行で書く。`
    : `\n仕様の tasks.code を実装する。調整つまみは window._td.tune で登録し、テスト用の口と自動プレイの経路を追従させる。仕様の auto_checks にある手順を tools/playtest/scenarios/ に書く。`) +
  `\n最後に、変えたファイルと、自分で回した確認（jsc の構文確認、run.py の検査）を書く。`,
  { agentType: 'td-code', phase: '実装', label: 'プログラム' }
)
if (spec && spec.tasks.art.length) {
  await agent(CTX + SPECTXT + `\n仕様の tasks.art を実装する。最後に変えたファイルを書く。`,
    { agentType: 'td-art', phase: '実装', label: '絵と音' })
}
if (spec && spec.tasks.world.length) {
  await agent(CTX + SPECTXT + `\n仕様の tasks.world を実装する。置いた隠し要素は最後に「どこに何があり、何とつながるか」で書く。`,
    { agentType: 'td-world', phase: '実装', label: '世界と中身' })
}

// ---- 検査・レビュー・直し ----
const LENSES = mode === 'fix'
  ? [{ type: 'td-code', lens: 'ゲームの処理（正しさ、壊れ、自動プレイとテスト用の口）' }]
  : [
      { type: 'td-code', lens: 'ゲームの処理（正しさ、壊れ、自動プレイとテスト用の口、スマホでの操作）' },
      { type: 'td-art', lens: '描画と音（描画の誤り、重さ、テーマ追従、音の止め忘れ）' },
      { type: 'td-world', lens: '世界への組み込み（VISION.md の世界の決まり、デスクトップ・窓・アイコン・README）' },
    ]
const games = spec ? spec.games.filter(g => ['skyholm', 'kage', 'kage2'].includes(g)) : []
let test = null, reviews = [], round = 0, must = []
while (true) {
  phase('検査')
  const both = await parallel([
    () => agent(
      CTX + SPECTXT +
      `\n自動テストプレイで確かめる。python3 tools/playtest/run.py boot mobile を回し、` +
      (games.length ? `fullrun と feel を --games ${games.join(',')} で回す。` : `触った作品に合う検査を選んで回す。`) +
      `描画や3D の部屋を触っていれば perf も回す。仕様の auto_checks の手順も回す。撮影は Read で見る。` +
      (mode === 'polish' ? `\nFAIL がなく、変化が仕様どおりなら、触った作品について --update-baseline で基準値を更新し、何を更新したかを changed に書く。` : ''),
      { agentType: 'td-test', schema: TEST, phase: '検査', label: '検査' + (round ? ' ' + (round + 1) : '') }),
    () => parallel(LENSES.map(l => () => agent(
      CTX + SPECTXT +
      `\ngit diff main...HEAD と作業中の差分（git diff）を、${l.lens} の視点で読む。コードは直さない。` +
      `must は直さないと壊れる・遊べない・決まりに反するもの、should はそれ以外。見つからなければ空で返す。`,
      { agentType: l.type, schema: REVIEW, phase: 'レビュー', label: 'レビュー: ' + l.type })))
  ])
  test = both[0]
  reviews = (both[1] || []).filter(Boolean)
  must = reviews.flatMap(r => r.findings).filter(f => f.severity === 'must')
  if (!test || test.status === 'BLOCKED') break
  if ((test.status !== 'FAIL' && !must.length) || round >= 2) break
  round++
  phase('直し')
  log(`直し ${round} 回目: 失敗 ${test.failures.length} 件、必ず直す指摘 ${must.length} 件`)
  await agent(
    CTX + SPECTXT +
    `\n次の失敗と指摘を直す。直せないものは理由を書く。\n失敗:\n${JSON.stringify(test.failures, null, 1)}\n指摘:\n${JSON.stringify(must, null, 1)}`,
    { agentType: 'td-code', phase: '直し', label: '直し ' + round })
}

// ---- 報告 ----
phase('報告')
const report = await agent(
  CTX + SPECTXT +
  `\nディレクターへの報告をまとめる。git diff main...HEAD と作業中の差分を読む。\n` +
  `検査:\n${JSON.stringify(test, null, 1)}\n残った指摘:\n${JSON.stringify(reviews.flatMap(r => r.findings), null, 1)}\n` +
  `playtest には、index.html?dev で開いてから何を触り、何を見ればよいかを10分程度の手順で書く。調整つまみがあれば、どれをどちらへ動かして試すとよいかも書く。`,
  {
    agentType: 'td-design', phase: '報告', label: '報告',
    schema: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: '何を作ったか（2〜3文）' },
        playtest: { type: 'array', items: { type: 'string' } },
        knobs: { type: 'array', items: { type: 'string' } },
        auto: { type: 'string', description: '自動テストプレイの結果（PASS/CHANGED/FAIL/BLOCKED と要点）' },
        open: { type: 'array', items: { type: 'string' }, description: '直しきれなかったこと、ディレクターに決めてほしいこと' },
      },
      required: ['summary', 'playtest', 'auto', 'open'],
    },
  }
)
return { mode, branch, rounds: round, spec, test, findings: reviews.flatMap(r => r.findings), report }
