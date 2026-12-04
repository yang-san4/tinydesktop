export const meta = {
  name: 'td-pitch-flow',
  description: 'tinydesktop: 3つの柱の担当が並行に遊びの案を出し、ゲームデザインが候補にまとめる',
  whenToUse: '/td-pitch の skill から呼ぶ。args: { count: 候補の数(既定5), focus: 絞りたい話題(任意) }',
  phases: [
    { title: '案出し', detail: 'ゲームデザイン・世界と中身・絵と音が並行に案を出す' },
    { title: 'まとめ', detail: 'ゲームデザインが重複を除き、候補表に入れる形にする' },
  ],
}

const count = (args && args.count) || 5
const focus = (args && args.focus) || ''

const IDEAS = {
  type: 'object',
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: '1行の題。頭に「試作:」「作り込み:」「守り:」「判断:」のどれか' },
          pillar: { type: 'string', enum: ['空気に浸る', '発見', '遊び込み', '守り'] },
          why: { type: 'string', description: 'なぜやるか。今の目標とのつながり' },
          hypothesis: { type: 'string', description: '何が面白くなるはずか（1〜2文）' },
          scope: { type: 'string', description: '試作で作る最小の範囲' },
          auto_check: { type: 'string', description: '自動で確かめる方法（run.py の検査、足す手順）' },
          human_check: { type: 'string', description: 'ディレクターが触って見ること' },
          knobs: { type: 'string', description: '調整つまみや案A・案B にする所。なければ空' },
        },
        required: ['title', 'pillar', 'why', 'hypothesis', 'scope', 'auto_check', 'human_check'],
      },
    },
  },
  required: ['ideas'],
}

const LENSES = [
  { type: 'td-design', lens: '遊び込み（収録ゲームの遊び、遊ぶほど部屋や PC が変わる進行の仕組み）' },
  { type: 'td-world', lens: '発見（隠し要素、作品同士のつながり、部屋・デスクトップ・TinyWeb の中身）' },
  { type: 'td-art', lens: '空気に浸る（光、音、演出、触っているだけで心地よいこと）' },
]

phase('案出し')
const batches = await parallel(LENSES.map(l => () => agent(
  `tinydesktop の次の候補を、あなたの柱「${l.lens}」から最大3件出す。\n` +
  `- docs/game/VISION.md の「今の目標」に沿うものを優先する\n` +
  `- docs/game/backlog.md の「提案」「着手」にある候補と重ねない。「見送り」の理由に当たる方向は出さない\n` +
  `- 1件は1本の作業ブランチで遊べる形まで作れる大きさにする。大きい構想は、最初に試す1歩に切る\n` +
  `- 技術の方針を変える必要があるものは「判断:」として出す\n` +
  (focus ? `- 今回はこの話題に絞る: ${focus}\n` : '') +
  `コードは書かない。読むだけにする。`,
  { agentType: l.type, schema: IDEAS, phase: '案出し', label: l.type }
)))

const all = batches.filter(Boolean).flatMap(b => b.ideas)
log(`案は ${all.length} 件`)
if (!all.length) return { items: [], note: '案が出なかった' }

phase('まとめ')
const merged = await agent(
  `3つの柱の担当から出た案を、tinydesktop の候補として ${count} 件以内にまとめる。\n` +
  `- 重なる案は1つにまとめる\n` +
  `- docs/game/VISION.md の「今の目標」に沿うものを優先し、柱が偏りすぎないようにする\n` +
  `- 「判断:」は1件までにする\n` +
  `- 選ばなかった案は dropped に題だけ残す\n\n` +
  `案:\n${JSON.stringify(all, null, 1)}`,
  {
    agentType: 'td-design', phase: 'まとめ', label: 'まとめ',
    schema: {
      type: 'object',
      properties: {
        items: IDEAS.properties.ideas,
        dropped: { type: 'array', items: { type: 'string' } },
      },
      required: ['items', 'dropped'],
    },
  }
)
return merged
