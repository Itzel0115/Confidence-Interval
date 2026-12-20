/* CH3 版面與收尾（製作人 2026-12-17，CH3_LAYOUT_Claude.md 第 6 節加的檢查）。
   驗：WorkstationShell 沒傳欄寬時跟 a83b2f6 一字不差（只多一個選填的 wideCols）、只有 CH3 看桌時傳；
   下注列沒有一枚一枚加的按鈕、四疊照 betAmount；畫面上沒有「弱邊」「常規」「H3 / 24」這種寫法；第 6 手推近用第 8 手的做法。 */
import { TIER_ORDER, betAmount } from '../chapters/ch3/core'
import { must, same } from './harness'
import type { Check, Ctx } from './harness'

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
const ch3 = (ctx: Ctx, f: string) => stripComments(ctx.file(`src/chapters/ch3/${f}`))
const fnv = (s: string) => {
  let h = 0x811c9dc5
  for (const c of s) {
    h ^= c.codePointAt(0)!
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16)
}
/** a83b2f6 的 src/components/WorkstationShell.tsx（換行統一成 LF）的 FNV-1a */
const SHELL_A83 = '596c0200'
/** 用 WorkstationShell 的其他畫面：都不能傳欄寬 */
const OTHER_SHELLS = ['src/chapters/ch2/Ch2Workstation.tsx', 'src/chapters/ch2/Files31.tsx', 'src/chapters/ch4/Ch4Workstation.tsx', 'src/chapters/ch5/Ch5Workstation.tsx', 'src/chapters/ch6/Ch6Shell.tsx', 'src/phases/Workstation.tsx']
/** 畫面上看得到字的 CH3 檔（匯出的 R 腳本 data.ts、逐手紀錄 replay.ts 不算） */
const SCREEN_FILES = ['BlueRoomTable.tsx', 'Ch3Comics.tsx', 'Ch3Office.tsx', 'Ch3Opening.tsx', 'Ch3Summary.tsx', 'Ch3Washroom.tsx', 'Ch3Workstation.tsx', 'Plates.tsx', 'TableFelt.tsx', 'TableSide.tsx', 'TheoCard.tsx', 'TidelineTable.tsx', 'core.ts', 'tool.ts', 'betrow.ts']

export const CH3_LAYOUT_CHECKS: Check[] = [
  {
    name: 'ch3 版面 1：WorkstationShell 沒傳欄寬時跟 a83b2f6 一樣（只多選填的 wideCols）；其他章都沒傳',
    run: (ctx) => {
      const now = ctx.file('src/components/WorkstationShell.tsx').replace(/\r\n/g, '\n')
      for (const c of ["COLS_STORY = '44fr 34fr 22fr'", "COLS_WRITE = '30fr 48fr 22fr'", "COLS_WIDE = '76fr 24fr'"]) must(now.includes(c), `欄寬常數變了：${c}`)
      must(now.includes('const cols = ch4Cols ?? (hideCenter ? (wideCols ?? COLS_WIDE) : isWriting ? COLS_WRITE : COLS_STORY)'), '欄寬不是「沒傳就用原本的」')
      const back = now
        .replace('  /** 可選：置於頂部工具列右側「提奧多的便條 [Tab]」旁的插槽（預設空，不影響其他章節） */\n  topRightExtra?: ReactNode\n  /** 可選：CH4 專用欄寬覆寫（問答拓寬右欄 66fr 34fr、寫 R 平衡三欄 35fr 45fr 20fr；預設不設，不影響其他章節） */\n  ch4Cols?: string\n', '')
        .replace('  topRightExtra,\n  ch4Cols,\n', '')
        .replace('  const cols = ch4Cols ?? (hideCenter ? (wideCols ?? COLS_WIDE) : isWriting ? COLS_WRITE : COLS_STORY)', '  const cols = hideCenter ? (wideCols ?? COLS_WIDE) : isWriting ? COLS_WRITE : COLS_STORY')
        .replace(' rightExtra={topRightExtra}', '')
        .replace('  /** 選填：hideCenter 時的兩欄欄寬（沒傳＝76fr 24fr，跟原本一樣） */\n  wideCols?: string\n', '')
        .replace('  wideCols,\n', '')
        .replace('(wideCols ?? COLS_WIDE)', 'COLS_WIDE')
      same(fnv(back), SHELL_A83, '拿掉可選 props（wideCols／CH4 專屬 props）之後的 WorkstationShell 跟 a83b2f6')
      for (const f of OTHER_SHELLS) must(!/wideCols/.test(ctx.file(f)), `${f} 傳了欄寬`)
      for (const f of [...OTHER_SHELLS.filter((p) => !p.includes('ch4')), 'src/chapters/ch3/Ch3Workstation.tsx'])
        must(!/ch4Cols|topRightExtra/.test(ctx.file(f)), `${f} 傳了 CH4 專屬 prop`)
      const w = ch3(ctx, 'Ch3Workstation.tsx')
      must(/wideCols=\{tableView \? '66fr 34fr' : undefined\}/.test(w), 'CH3 看桌時沒有傳 66:34')
      must(/const tableView = !showR && \(act === 'main' \|\| act === 'blue'\)/.test(w), '看桌的條件不是「沒在寫程式、在主賭廳或藍廳」')
      return `其他 ${OTHER_SHELLS.length} 個畫面都沒傳`
    },
  },
  {
    name: 'ch3 版面 2：下注列沒有一枚一枚加的按鈕；四疊籌碼是最低、小、中、大，金額照 betAmount',
    run: (ctx) => {
      const w = ch3(ctx, 'Ch3Workstation.tsx')
      for (const old of ['data-bet-chip', 'chip-undo', 'chip-clear', '拿回一枚', '全收', 'CHIP_VALUES', '疊一枚', 'chipsFor']) must(!w.includes(old), `下注列還有一枚一枚加的東西：${old}`)
      must(/const stacksOf = \(bank: number\) => TIER_ORDER\.map\(\(tr\) => \(\{ tr, amt: betAmount\(tr, bank\)\.amt \}\)\)/.test(w), '四疊籌碼不是照 TIER_ORDER 和 betAmount')
      same(TIER_ORDER, ['min', 'small', 'mid', 'big'], '四疊的順序')
      // 籌碼越多，疊的金額不會倒過來
      for (const bank of [5000, 6260, 12000, 20400]) {
        const a = TIER_ORDER.map((t) => betAmount(t, bank).amt)
        must(a.every((x, i) => i === 0 || x >= a[i - 1]), `籌碼 ${bank} 時四疊的金額沒有由小到大：${a}`)
      }
      // 還沒選用押一百；選了或滑到哪一疊就用那一疊
      must(/const shown = lock \? lock\.amt : hovTier !== null \? stacks\[hovTier\]\.amt : amt \|\| MIN_BET/.test(w), '三塊的金額不是「滑到的 → 選了的 → 一百」')
      // 通訊鍵選了方向和籌碼疊才能按
      must(/const ready = !!kind && amt >= MIN_BET/.test(w), '通訊鍵沒選方向或籌碼也能按')
    },
  },
  {
    name: 'ch3 版面 3：畫面上沒有「弱邊」「常規」和「H3 / 24」這種寫法；改過的字都在',
    run: (ctx) => {
      const bad: string[] = []
      for (const f of SCREEN_FILES) {
        let s = ch3(ctx, f)
        // 報告卡的 lineDesc 只寫進匯出的 R 腳本開頭（匯出的 R 腳本不改），不在畫面上
        if (f === 'Ch3Summary.tsx') s = s.replace(/const lineDesc = \[[\s\S]*?\]\.join\(' ・ '\)/, '')
        for (const [re, what] of [
          [/弱邊/, '弱邊'],
          [/常規/, '常規'],
          [/H\{[^}]*\}\s*\/\s*24|\bH\d+\s*\/\s*24/, 'H3 / 24'],
          [/R\{[^}]*\}\s*\/\s*12|\bR\d+\s*\/\s*12/, 'R2 / 12'],
          [/>\s*R\{|`R\$\{/, 'R1'],
          [/['`]H\d+[：:\s]|`H\$\{|>\s*H\{/, 'H8：'],
        ] as [RegExp, string][])
          if (re.test(s)) bad.push(`${f}：${what}`)
      }
      must(!bad.length, `還有舊寫法：${bad.join('、')}`)
      const w = ch3(ctx, 'Ch3Workstation.tsx')
      const t = ch3(ctx, 'TidelineTable.tsx')
      const b = ch3(ctx, 'BlueRoomTable.tsx')
      must(w.includes("'照說明卡喊，讓夫人贏；哪一手想問，就留著'"), '藍廳目標沒改')
      must(w.includes('快轉：奧斯卡照妳的程式押') && t.includes('快轉：奧斯卡照妳的程式押'), '快轉標示沒改')
      must(t.includes('第 {Math.max(1, v.hand)} 手，共 24 手'), '主賭廳手數沒改成「第 3 手，共 24 手」')
      for (const n of [8, 11, 13, 14, 15, 18, 20]) must(w.includes(`prompt: '第 ${n} 手：押什麼、押多少？'`), `第 ${n} 手的下令提示沒改`)
      must(w.includes('prompt: `第 ${q.hand} 手：押什麼、押多少？`'), '第 21 手起的下令提示沒改')
      must(b.includes('第 {Math.min(12, v.round + 1)} 手，共 12 手') && b.includes('第 {r.round} 手'), '藍廳手數沒改成「第 2 手，共 12 手」「第 1 手」')
      must(t.includes('右側的牌格記著每個點數還剩幾張。勝算要妳自己算，下面三塊的數字一開始是空的。'), '規則卡第 2 條沒改')
      must(!t.includes('分析欄一開始是空的'), '規則卡第 2 條還是舊的')
    },
  },
  {
    name: 'ch3 版面 4：第 6 手鏡頭推近到多推的那一枚（第 8 手同一個做法）；輸了的路線不演',
    run: (ctx) => {
      const w = ch3(ctx, 'Ch3Workstation.tsx')
      const i = w.indexOf("!beat('h6-chip')")
      const j = w.indexOf("mark('h6-chip')", i)
      must(i > 0 && j > i, '找不到第 6 手那一段')
      const h6 = w.slice(i, j)
      must(h6.includes('if (h6 && h6.net > 0)'), '第 6 手輸了的路線也演了')
      for (const want of ["setExtra('out')", 'setZoom(EXTRA_CHIP)', "setExtra('back')", 'setZoom(null)', "s.say('CH3_036', 'CH3_037', 'CH3_038')"]) must(h6.includes(want), `第 6 手少了 ${want}`)
      must(h6.indexOf('setZoom(EXTRA_CHIP)') < h6.indexOf("setExtra('back')") && h6.indexOf('setZoom(null)') < h6.indexOf("s.say('CH3_036'"), '推近、推回去、拉回來、036 的順序不對')
      const f = ch3(ctx, 'TableFelt.tsx')
      const z = f.match(/export const EXTRA_CHIP: CamZoom = \{ x: (\d+), y: (\d+), k: ([\d.]+) \}/)
      const at = f.match(/const EXTRA_AT = \{ x: (\d+), y: (\d+) \}/)
      must(z && at, '找不到推近的焦點或那一枚的位置')
      must(Math.abs(+z![1] - +at![1]) <= 40 && Math.abs(+z![2] - +at![2]) <= 40, `推近的焦點 ${z![1]},${z![2]} 不在那一枚 ${at![1]},${at![2]} 上`)
      must(+z![3] > 1.5, '推近的倍率太小')
    },
  },
]
