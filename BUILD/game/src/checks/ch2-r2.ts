/* CH2 試玩後第二輪精修（R2，製作人 2026-12-16）。
   驗：紅隼簡報的字與定稿表一字不差、簡報上沒有別的數字與「／」、四個畫面都用同一份排印；K015 定稿；
   判讀卡三行與下半頁四種選擇的算式；中欄格點圖跟著玩家的事前；手抄接送單的內容與手寫字型的字都齊；
   index.html 擋自動翻譯。 */
import { PRIORS, cardRow, gridCaption, num1, tonightLines, CARD_SUB, CARD_TITLE, TONIGHT_PRIOR, TONIGHT_Q, CALL_PENCIL, KEEP_PENCIL } from '../chapters/ch2/ambra33'
import { DECK_COVER, DECK_FEED, DECK_FOOT, DECK_P5, DECK_PAGES, deckPageText } from '../chapters/ch2/deckText'
import { NOTES } from '../chapters/ch2/desk'
import { AMBRA_PENCIL } from '../chapters/ch2/n32view'
import { must, same } from './harness'
import type { Check, Ctx } from './harness'

interface CalRow {
  key: 'lying' | 'nervous' | 'gut'
  phrase: string
  lr_pos: number
  ci95_lo: number
  p030_point: number
}
const cal = (ctx: Ctx) => (ctx.sp2 as unknown as { calibration: CalRow[] }).calibration

/** 定稿在〈CH2 台詞工作稿〉「紅隼簡報的文字」分頁（CH2_R2_Claude.md 第 6 節的表） */
const DECK_WANT: [string, string][] = [
  ['情報員也要出差', '他們跟一般商務旅客搭同一班飛機、住同一家飯店。您的調查人員沒辦法把每一位旅客都查一遍。'],
  ['把差旅紀錄交給紅隼', '紅隼是一套 AI。您每週給它這三種紀錄，它每週給您一份名單，上面是它認出來的人。'],
  ['七個特徵，一個判斷', '紅隼不看單一欄位，它看的是行為的整體輪廓。人可以換名字、換護照，行為卻很少改。模型細節是本公司的核心技術，只在交付當天交給買家。'],
  ['它很少猶豫', '紅隼已經在港區試行。面對真正入境的商務旅客，它對每一個人都給得出明確的答案。它不用休息，也不會被收買。'],
]

/** 簡報曾經用過、R2 拿掉的字：四個畫面的原始碼裡都不能再有 */
const DECK_GONE = ['商務差旅辨識系統', '交叉比對', '辨識結果', '商務差旅紀錄', '05 / 05', '旅客辨識成效', '名單產生方式', '資料範圍']
const DECK_SCREENS = ['src/chapters/ch2/BriefDesk.tsx', 'src/chapters/ch2/FileDesk31.tsx', 'src/chapters/ch2/Files31.tsx', 'src/chapters/ch2/k31flow.tsx']

export const CH2_R2_CHECKS: Check[] = [
  {
    name: 'ch2 R2：紅隼簡報的字與定稿表一字不差（封面、五頁、頁尾、第 2 頁三個小字）',
    run: () => {
      same(DECK_COVER, { brand: 'KESTREL', name: '紅隼', lines: ['旅客行為辨識 AI', '只看差旅紀錄，就能認出情報員'] }, '封面')
      same(DECK_PAGES.map((p) => [p.title, p.body]), DECK_WANT, '第 1～4 頁')
      same(DECK_P5.title, '港區試行成績', '第 5 頁大標')
      same(DECK_P5.rates.map((r) => [r.label, r.value]), [['情報人員辨識率', '93%'], ['一般旅客誤報率', '0.2%']], '第 5 頁兩個比率（R 題選項同名）')
      same(DECK_P5.claim, '每週名單，兩名調查人員可核對完畢', '第 5 頁那句賣方宣稱（K049 的根據）')
      same(DECK_P5.seal, '經嚴格驗證', '徽章旁（K140 處長會念）')
      same(DECK_FOOT, '僅供受邀買家閱覽', '頁尾')
      same(DECK_FEED.map((f) => f.label), ['入境紀錄', '飯店訂房', '付款紀錄'], '第 2 頁三條線起點的小字')
      for (let n = 1; n <= 5; n++) must(deckPageText(n).at(-1) === String(n), `第 ${n} 頁的頁碼只留一個數字`)
      return '封面＋5 頁'
    },
  },
  {
    name: 'ch2 R2：簡報上沒有「／」，除了頁碼只有 93% 與 0.2% 兩個數字',
    run: () => {
      const nums: string[] = []
      for (let n = 0; n <= 5; n++) {
        const t = deckPageText(n)
        const body = n ? t.slice(0, -1) : t // 最後一格是頁碼
        for (const s of body) {
          must(!s.includes('／') && !s.includes('/'), `第 ${n} 頁出現斜線：${s}`)
          nums.push(...(s.match(/[0-9０-９][0-9０-９.,]*%?/g) ?? []))
        }
      }
      same(nums, ['93%', '0.2%'], '簡報上的數字')
    },
  },
  {
    name: 'ch2 R2：四個畫面都用 KestrelDeck 共用元件，舊的小標與「KESTREL 05 / 05」不再出現',
    run: (ctx) => {
      for (const f of DECK_SCREENS) {
        const src = ctx.file(f)
        must(src.includes("from './KestrelDeck'"), `${f} 沒有用 KestrelDeck`)
        for (const w of DECK_GONE) must(!src.includes(w), `${f} 還有舊字「${w}」`)
      }
      const deck = ctx.file('src/chapters/ch2/KestrelDeck.tsx')
      for (const id of ['desk-p5', 'desk-p5-claim', 'k31-p5-claim', 'k31-p5-ink']) must(deck.includes(`'${id}'`), `testid ${id} 不見了`)
      return `${DECK_SCREENS.length} 個檔案`
    },
  },
  {
    name: 'ch2 R2：CH2_K015 改成定稿那一句，兩份劇本一致',
    run: (ctx) => {
      const k = ctx.ch2Script.lines.find((l) => l.id === 'CH2_K015')
      must(k, 'CH2_K015 不在劇本裡')
      same(k.zh, '艾達，如果妳是星期天那幾位客人，妳會買紅隼嗎？', 'CH2_K015')
      must(ctx.ch2ScriptContract === ctx.ch2ScriptPublic, '合約與 public 的 ch2_script.json 不一致')
    },
  },
  {
    name: 'ch2 R2：判讀卡三行（說法、倍數、白話）由 calibration 算，與定稿表一致',
    run: (ctx) => {
      same(CARD_TITLE, '奧斯卡說的話有多準', '標題')
      same(CARD_SUB, '他說完之後，我的懷疑要乘幾倍', '副標')
      same(
        cal(ctx).map((c) => cardRow(c)),
        [
          { saying: '他在說謊', times: '4 倍', plain: '保守算也有 1.3 倍，可以照著行動' },
          { saying: '他很緊張', times: '1.5 倍', plain: '保守算不到 1 倍，只能參考' },
          { saying: '我就是知道', times: '1 倍', plain: '等於沒說' },
        ],
        '三行',
      )
      same([num1(4), num1(1.5), num1(1.04), num1(1.3431)], ['4', '1.5', '1', '1.3'], '倍數取到小數一位、整數不帶小數點')
    },
  },
  {
    name: 'ch2 R2：判讀卡下半頁四種選擇的算式（勝算約到最簡、乘完不約分；現在與保守算沿用 cardNumbers）',
    run: (ctx) => {
      const row = cal(ctx)[0]
      same(TONIGHT_Q, '夜班禮賓在說謊嗎', '第一行')
      same(TONIGHT_PRIOR, '我原本覺得', '第二行')
      same(
        PRIORS.map((p) => tonightLines(p, row)).map((t) => [t.odds, t.now, t.cons]),
        [
          ['勝算 1 比 9，乘 4，變成 4 比 9', '現在 31%', '保守算 13%'],
          ['勝算 1 比 4，乘 4，變成 4 比 4', '現在 50%', '保守算 25%'],
          ['勝算 3 比 7，乘 4，變成 12 比 7', '現在 63%', '保守算 37%'],
          ['勝算 1 比 1，乘 4，變成 4 比 1', '現在 80%', '保守算 57%'],
        ],
        '10%、20%、30%、50%',
      )
      // 「現在」要和 C003 四個變體念的數字一樣
      for (const p of PRIORS) {
        const t = tonightLines(p, row)
        const line = ctx.ch2Script.lines.find((l) => l.id === `CH2_C003_${p}`)
        must(line && line.zh.includes(`現在是 ${t.post}%`), `CH2_C003_${p} 念的數字和卡上不同`)
      }
    },
  },
  {
    name: 'ch2 R2：中欄格點圖跟著玩家選的事前（還沒選照舊三成）',
    run: (ctx) => {
      const row = cal(ctx)[0]
      same(gridCaption(null, row).caption, `事前三成，他說「他在說謊」之後：每 1,000 次約 ${Math.round(row.p030_point * 1000)} 次是真的`, '還沒選')
      same(PRIORS.map((p) => gridCaption(p, row).caption.match(/事前(.)成.*約 (\d+) 次/)!.slice(1)), [['一', '308'], ['兩', '500'], ['三', '632'], ['五', '800']], '四種選擇')
      must(Math.abs(gridCaption(30, row).p - row.p030_point) < 1e-12, '選 30% 時和原本的 30% 一樣')
    },
  },
  {
    name: 'ch2 R2：手抄接送單：三張的飯店與時間、時間不留空格；手寫字型的子集涵蓋所有手寫的字',
    run: (ctx) => {
      same(NOTES.map((n) => [n.hotel, n.time]), [['安布拉大飯店', '17:30'], ['北岸酒店', '17:45'], ['維斯特飯店', '18:10']], '三張抄件')
      for (const n of NOTES) same([n.port, n.dest, n.room], ['國際機場', '九號碼頭', '—'], `${n.hotel} 的路線與房號`)
      const chars = new Set(ctx.file('src/chapters/ch2/fonts/chars.txt').replace(/\n/g, ''))
      const row = cal(ctx)[0]
      const hand = [
        ...NOTES.flatMap((n) => [n.hotel, n.date, n.time, n.port, '→', n.dest, `房號　${n.room}`]),
        AMBRA_PENCIL, ...CALL_PENCIL, KEEP_PENCIL, '試 1%',
        TONIGHT_Q, TONIGHT_PRIOR, ...PRIORS.map((p) => `${p}%`),
        ...PRIORS.flatMap((p) => { const t = tonightLines(p, row); return [t.odds, t.now, t.cons] }),
      ].join('')
      const missing = [...new Set(hand)].filter((c) => !chars.has(c))
      same(missing, [], '手寫字型缺的字（補進 fonts/chars.txt 後重做子集）')
      must(ctx.file('src/chapters/ch2/fonts/OFL.txt').includes('SIL OPEN FONT LICENSE Version 1.1'), '字型授權檔 OFL.txt 要跟著字型')
      return `${new Set(hand).size} 個字`
    },
  },
  {
    name: 'ch2 R2：index.html 擋瀏覽器自動翻譯（html、meta、#root）',
    run: (ctx) => {
      const h = ctx.file('index.html')
      must(/<html[^>]*\blang="zh-Hant"[^>]*\btranslate="no"/.test(h), '<html> 沒有 translate="no"')
      must(/<html[^>]*class="notranslate"/.test(h), '<html> 沒有 notranslate class')
      must(h.includes('<meta name="google" content="notranslate"'), '少了 <meta name="google" content="notranslate">')
      must(/<div id="root"[^>]*translate="no"/.test(h), '#root 沒有 translate="no"')
    },
  },
]
