/* CH1《換座》開場：離開柱子的時間、同一個到站事件下兩道指令的結果、照門檻數天數的 R 題。
   重點案例：門檻恰好相等（剛好慢 0.5 分鐘的日子算不算）、單位填錯（30）、兩分鐘營運標準、負門檻（只求關門前趕到）。 */
import { canRequest } from '../logic/sp1'
import { LEAVE_AT, TRAM_PLAN, arrivalFor, countDelays, needDelayS, queryText } from '../logic/tram'
import { judgeSubmission } from '../rlab/judge'
import { Interp, numValue } from '../rlab/rmini'
import { afterCode, arrivalCode, buildSessionScript, runTramQuery, fillTemplate, initialEnv, solution, taskExitRisk, taskTram } from '../rlab/tasks'
import type { RTask } from '../rlab/tasks'
import { must, near, same } from './harness'
import type { Check, Ctx } from './harness'

function run(ctx: Ctx, code: string) {
  const it = new Interp(initialEnv(ctx.sp1))
  const ok = it.run(code)
  return { it, ok }
}
const fill = (ctx: Ctx, v: Record<string, string>) => fillTemplate(taskTram(ctx.sp1).template, { need: '0.5', op: '>=', cnt: 'sum', rate: 'mean', ...v })
const verdict = (ctx: Ctx, code: string) => {
  const { it, ok } = run(ctx, code)
  must(ok, `R 沒跑完：${code}`)
  return { it, v: taskTram(ctx.sp1).check(it, code) }
}
const cells = (ctx: Ctx, code: string) => {
  const { it } = verdict(ctx, code)
  return taskTram(ctx.sp1).resultCard!(it, code)!.cells.map((c) => c.value)
}

/** 這次查詢的出圖那一段（第二輪 2.1 起跟著查詢的條件產生） */
const afterOf = afterCode
/** 圖上被標成「符合」（酒紅）的日子有幾天 */
function winePoints(ctx: Ctx, code: string): number {
  const t = taskTram(ctx.sp1)
  const { it, ok } = run(ctx, code)
  must(ok, `R 沒跑完：${code}`)
  must(it.run(afterOf(t, it, code)), '出圖那一段沒跑完')
  const xy = it.plot?.layers.find((l) => l.k === 'xy')
  must(xy && xy.k === 'xy', '應該有散點圖')
  return xy.colors.filter((c) => c.toUpperCase() === '#6B2F2C').length
}
const judge = (ctx: Ctx, t: RTask, mode: 'blocks' | 'cloze' | 'free', code: string) => judgeSubmission(t, mode, t.freshVars ? new Map(t.freshVars) : initialEnv(ctx.sp1), null, code)

/* Batch 2.1：ChatGPT 獨立驗收找到的三個案例。這三項拿 b56a0cb 的判題跑都會失敗。 */
export const CH1_QUERY_REGRESSION: Check[] = [
  {
    name: 'ch1 回歸 2.1-1：宣告的門檻跟實際拿來比的條件不同，不能通過',
    run: (ctx) => {
      const bad = (code: string, why: string) => {
        const v = taskTram(ctx.sp1).check(run(ctx, code).it, code)
        must(v !== true, `不該通過（${why}）：${code.replace(/\n/g, '；')}`)
        must(!String(v).includes('——'), `回饋裡有破折號：${v}`)
        return String(v)
      }
      // 宣告 0.5，實際拿 2 去比：舊版通過，結果卡把 2 天標成「≥ 0.5」
      bad('need_min <- 0.5\nhit <- tram_log$delay_min >= 2\ndays <- sum(hit)\nshare <- mean(hit)', '門檻 0.5、實際比 2')
      // 方向寫反：恰好也是 45 天，選到的卻是另一批日子
      must(bad('need_min <- 0.5\nhit <- tram_log$delay_min < need_min\ndays <- sum(hit)\nshare <- mean(hit)', '比反了').includes('need_min'), '比反了的回饋要提到 need_min')
      bad('need_min <- 0.5\ndays <- sum(tram_log$delay_min < need_min)\nshare <- days / 90', '不留 hit、比反了')
      bad('need_min <- 0.5\ndays <- 45\nshare <- 0.5', '數字不是從紀錄數出來的')
      // 合理的等價寫法照樣通過，條件跟著程式實際的行為
      const good = (code: string, cond: string, days: string) => {
        const { it, v } = verdict(ctx, code)
        same(v, true, `等價寫法：${code.replace(/\n/g, '；')}`)
        const c = taskTram(ctx.sp1).resultCard!(it, code)!.cells.map((x) => x.value)
        same([c[0], c[1]], [cond, days], `結果卡：${code.replace(/\n/g, '；')}`)
      }
      good('need_min <- 30 / 60\ndays <- sum(tram_log$delay_min >= need_min)\nshare <- days / length(tram_log$delay_min)', '慢 ≥ 0.5 分鐘', '45 天')
      good('need_min <- 0.5\nhit <- !(tram_log$delay_min < need_min)\ndays <- sum(hit)\nshare <- mean(hit)', '慢 ≥ 0.5 分鐘', '45 天')
      good('need_min <- 0.5\nhit <- !(tram_log$delay_min <= need_min)\ndays <- length(which(hit))\nshare <- days / nrow(tram_log)', '慢 > 0.5 分鐘', '41 天')
      good('need_min <- 2\nhit <- !(tram_log$delay_min <= need_min)\ndays <- sum(hit)\nshare <- mean(hit)', '慢 > 2 分鐘', '2 天')
      good('need_min <- 2\nlate <- tram_log$delay_min[tram_log$delay_min >= need_min]\ndays <- length(late)\nshare <- days / 90', '慢 ≥ 2 分鐘', '2 天')
    },
  },
  {
    name: 'ch1 回歸 2.1-2：> 和 >= 從結果卡、圖、到站對帳到匯出都是同一個',
    run: (ctx) => {
      // 查 > 0.5：卡片 41／90，圖上標的也要是 41 天（舊版用 >= 標了 45 天）
      same(cells(ctx, fill(ctx, { op: '>' })).slice(0, 2), ['慢 > 0.5 分鐘', '41 天'], '結果卡')
      same(winePoints(ctx, fill(ctx, { op: '>' })), 41, '圖上標成符合的天數（> 0.5）')
      same(winePoints(ctx, fill(ctx, {})), 45, '圖上標成符合的天數（≥ 0.5）')
      same(winePoints(ctx, fill(ctx, { need: '0.3', op: '>' })), countDelays(ctx.sp1.tram_log.delay_min, 0.3, true).days, '圖上標成符合的天數（> 0.3）')
      // 查 > 0.3，今晚剛好慢 0.3 分鐘：今晚不在她查的條件裡（舊版匯出仍回 TRUE）
      const tonight = (need: string, op: string) => {
        const code = fill(ctx, { need, op })
        const { it } = verdict(ctx, code)
        const days = numValue(it.env.get('days'))![0]
        const q = { need: Number(need), strict: op === '>', days, n: 90, share: days / 90 }
        must(it.run(arrivalCode('22:04:18', 18, q)), '到站對帳那一段沒跑完')
        const lv = it.lastVisible
        must(lv && lv.t === 'lgl', '到站對帳最後要印出 TRUE／FALSE')
        return lv.v[0]
      }
      same(tonight('0.3', '>'), false, '查 > 0.3，今晚剛好 0.3')
      same(tonight('0.3', '>='), true, '查 ≥ 0.3，今晚剛好 0.3')
      same(tonight('0.5', '>='), false, '查 ≥ 0.5，今晚 0.3')
      // 下令、存讀檔讀的也是同一份：把送出的那一段單獨重跑，條件、天數、比例都一樣
      for (const [need, op, text] of [['0.5', '>', '慢 > 0.5 分鐘：41／90 天'], ['0.5', '>=', '慢 ≥ 0.5 分鐘：45／90 天'], ['2', '>', '慢 > 2 分鐘：2／90 天'], ['30 / 60', '>=', '慢 ≥ 0.5 分鐘：45／90 天']] as const) {
        const r = runTramQuery(ctx.sp1, fill(ctx, { need, op }))
        must(r.ok, `重跑應該讀得出查詢：${need} ${op}`)
        same(queryText(r.q), text, `重跑讀出的查詢（${need} ${op}）`)
        same(JSON.parse(JSON.stringify(r.q)), r.q, '查詢存進存檔再讀回來不變')
      }
      must(!runTramQuery(ctx.sp1, 'need_min <- 0.5\nhit <- tram_log$delay_min >= 2\ndays <- sum(hit)\nshare <- mean(hit)').ok, '對不上的查詢重跑也讀不出來')
      // 行動本身另外算：同時到就算站定，跟她查的是 > 還是 >= 無關
      same(arrivalFor('late', 30).inPlace, true, '車剛好慢 30 秒：同時到算站定')
    },
  },
  {
    name: 'ch1 回歸 2.1-3：近似數值不會把玩家的查詢換成預設解答',
    run: (ctx) => {
      const t = taskTram(ctx.sp1)
      for (const mode of ['cloze', 'free'] as const)
        for (const [need, op] of [['2', '>='], ['0.5', '>'], ['1', '>=']] as const) {
          // 0.022、0.456、0.167 進了近似分支之後，舊版整份換成 ≥ 0.5、45／90
          const code = fill(ctx, { need, op }).replace('share    <- mean(hit)', 'share    <- round(mean(hit), 3)')
          const j = judge(ctx, t, mode, code)
          same(j.code, code, `${mode}：算數的程式必須是玩家送出的那一段（need ${need} ${op}）`)
          same(j.approx, false, `${mode}：查詢題不走近似替換`)
          if (j.status === 'ok') same(numValue(j.sandbox.env.get('need_min'))?.[0], Number(need), '門檻沒被換掉')
          else must(String(j.message).includes('四捨五入'), `沒通過時要告訴她只在輸出時四捨五入：${j.message}`)
        }
      // 完整精度、只在印出來時四捨五入：照樣通過，門檻和比法都是她的
      const ok = judge(ctx, t, 'free', 'need_min <- 2\nhit <- tram_log$delay_min >= need_min\ndays <- sum(hit)\nshare <- mean(hit)\nround(share, 3)')
      same([ok.status, numValue(ok.sandbox.env.get('need_min'))?.[0], numValue(ok.sandbox.env.get('days'))?.[0]], ['ok', 2, 2], '只在輸出時四捨五入')
      // 固定答案題的近似小數照舊：3.333 算對，並改用精確分數重算
      const exit = taskExitRisk(ctx.sp1, 'R')
      const env = initialEnv(ctx.sp1)
      const approx = judgeSubmission(exit, 'cloze', env, null, fillTemplate(exit.template, { lr: '3.333', norm: 'sum' }))
      same([approx.status, approx.approx, approx.code.includes('10/3')], ['ok', true, true], '出站倍率 3.333（挖空）')
      same(judgeSubmission(exit, 'blocks', env, null, fillTemplate(exit.template, { lr: '3.333', norm: 'sum' })).status, 'rejected', '積木不放寬')
    },
  },
]

/* Batch 2.1.1：ChatGPT 複驗找到的三種誤判（自由輸入）。這三項拿 ee79e0b 的判題跑都會失敗。 */
const BASE3 = 'need_min <- 0.5\nhit <- tram_log$delay_min >= need_min\ndays <- sum(hit)'
export const CH1_QUERY_REGRESSION_2: Check[] = [
  {
    name: 'ch1 回歸 2.1.1-1：比例算到反邊或寫死，碰巧一樣也不能通過',
    run: (ctx) => {
      const t = taskTram(ctx.sp1)
      const bad = (tail: string, why: string) => {
        const code = `${BASE3}\n${tail}`
        const j = judge(ctx, t, 'free', code)
        must(j.status === 'rejected', `不該通過（${why}）：${tail}`)
        must(!runTramQuery(ctx.sp1, code).ok, `重跑也不該讀得出查詢（${why}）`)
        must(!String(j.message).includes('——'), `回饋裡有破折號：${j.message}`)
        return String(j.message)
      }
      // 符合與不符合恰好都是 45 天：mean(!hit) 也是 0.5
      must(bad('share <- mean(!hit)', '算到不符合的那一邊').includes('share'), '回饋要指出是 share')
      bad('share <- 0.5', '比例寫死')
      bad('share <- 1 - mean(hit)', '一減掉符合的比例')
      // 正確的寫法照樣通過
      for (const tail of ['share <- mean(hit)', 'share <- days / length(hit)', 'share <- days / nrow(tram_log)', 'share <- sum(hit) / 90', 'share <- mean(tram_log$delay_min >= need_min)'])
        same(judge(ctx, t, 'free', `${BASE3}\n${tail}`).status, 'ok', `正確寫法：${tail}`)
    },
  },
  {
    name: 'ch1 回歸 2.1.1-2：NaN、無限大、超出範圍的門檻、天數、比例都不能通過',
    run: (ctx) => {
      const t = taskTram(ctx.sp1)
      const bad = (code: string, word: string) => {
        const j = judge(ctx, t, 'free', code)
        must(j.status === 'rejected', `不該通過：${code.replace(/\n/g, '；')}`)
        must(String(j.message).includes(word), `回饋要提到 ${word}：${j.message}`)
        must(t.resultCard!(j.sandbox, code) === null, `沒通過就不該有結果卡：${code.replace(/\n/g, '；')}`)
        must(!runTramQuery(ctx.sp1, code).ok, '重跑也讀不出查詢')
      }
      bad(`${BASE3}\nshare <- 0/0`, 'share')
      bad(`${BASE3}\nshare <- 1/0`, 'share')
      bad(`${BASE3}\nshare <- days`, 'share')
      bad('need_min <- 0/0\nhit <- tram_log$delay_min >= need_min\ndays <- sum(hit)\nshare <- mean(hit)', 'need_min')
      bad('need_min <- 0.5\nhit <- tram_log$delay_min >= need_min\ndays <- 0/0\nshare <- mean(hit)', 'days')
      bad('need_min <- 0.5\nhit <- tram_log$delay_min >= need_min\ndays <- sum(hit) + 0.5\nshare <- mean(hit)', 'days')
      // 零天與全部符合都是有效結果
      same(cells(ctx, fill(ctx, { need: '30' })).slice(1), ['0 天', '90 天', '0.0%'], '零天')
      same(cells(ctx, fill(ctx, { need: '0' })).slice(1), ['90 天', '90 天', '100.0%'], '全部符合')
      same(cells(ctx, fill(ctx, { need: '0', op: '>' })).slice(0, 2), ['慢 > 0 分鐘', `${countDelays(ctx.sp1.tram_log.delay_min, 0, true).days} 天`], '超過零分鐘')
    },
  },
  {
    name: 'ch1 回歸 2.1.1-3：手填的天數撞到探針資料的固定天數，不能被當成某一種比法',
    run: (ctx) => {
      const t = taskTram(ctx.sp1)
      const d = ctx.sp1.tram_log.delay_min
      same([countDelays(d, 0.6, true).days, countDelays(d, 0.6).days, countDelays(d, 1.1, true).days, countDelays(d, 1.1).days], [35, 41, 22, 25], '0.6 與 1.1 兩種比法的天數')
      // 舊版：35 剛好等於探針的「等於也算」→ 判成 ≥ 0.6、35 天，圖卻標 41 天；25 剛好等於探針的「超過才算」→ 判成 > 1.1、25 天，其實只有 22 天
      for (const [need, days] of [['0.6', 35], ['1.1', 25], ['0.6', 41], ['1.1', 22], ['0.5', 38], ['0.5', 31]] as const) {
        const code = `need_min <- ${need}\ndays <- ${days}\nshare <- days / 90`
        const j = judge(ctx, t, 'free', code)
        must(j.status === 'rejected', `手填 ${days} 天（門檻 ${need}）不該通過`)
        must(String(j.message).includes('days'), `回饋要指出 days：${j.message}`)
        must(!runTramQuery(ctx.sp1, code).ok, '重跑也讀不出查詢')
      }
      // 真的去比、去數的程式：兩個門檻、兩種比法都可用，卡片、重跑讀出的查詢與圖上標的天數一致
      const forms = (need: string, op: string) => [
        fill(ctx, { need, op }),
        `need_min <- ${need}\ndays <- sum(tram_log$delay_min ${op} need_min)\nshare <- days / length(tram_log$delay_min)`,
        `need_min <- ${need}\nhit <- !(tram_log$delay_min ${op === '>' ? '<=' : '<'} need_min)\ndays <- length(which(hit))\nshare <- mean(hit)\nround(share, 3)`,
      ]
      for (const [need, op, n] of [['0.6', '>', 35], ['0.6', '>=', 41], ['1.1', '>', 22], ['1.1', '>=', 25]] as const)
        for (const code of forms(need, op)) {
          const what = `${need} ${op}：${code.replace(/\n/g, '；')}`
          same(judge(ctx, t, 'free', code).status, 'ok', `應該通過 ${what}`)
          same(cells(ctx, code).slice(0, 2), [`慢 ${op === '>' ? '>' : '≥'} ${need} 分鐘`, `${n} 天`], `結果卡 ${what}`)
          const r = runTramQuery(ctx.sp1, code)
          must(r.ok && r.q.strict === (op === '>') && r.q.days === n, `重跑讀出的查詢 ${what}`)
          same(winePoints(ctx, code), n, `圖上標的天數 ${what}`)
        }
    },
  },
]

export const CH1_TRAM_CHECKS: Check[] = [
  {
    name: 'ch1 換位：兩道指令對同一班車，位置不同',
    run: () => {
      same(needDelayS(LEAVE_AT.early, 'in_place'), 0, '22:03:00 離開、要先站定，車至少要慢幾秒')
      same(needDelayS(LEAVE_AT.late, 'in_place'), 30, '22:03:30 離開、要先站定')
      same(needDelayS(LEAVE_AT.late, 'door'), -10, '22:03:30 離開、只求關門前趕到')
      const e = arrivalFor('early')
      const l = arrivalFor('late')
      same(e.tramS, l.tramS, '兩條路的到站時間')
      same(e.tramS, TRAM_PLAN.schedS + 18, '今晚進站（22:04:18）')
      same([e.inPlace, e.leadS, e.doorLeftS, e.walked], [true, 18, 40, 1], '22:03:00 離開：先到 18 秒、車門整段 40 秒')
      same([l.inPlace, l.leadS, l.doorLeftS], [false, -12, 28], '22:03:30 離開：晚 12 秒、車門剩 28 秒')
      near(l.walked, 0.8, '進站那一刻走完的路')
      const tie = arrivalFor('late', 30)
      same([tie.inPlace, tie.leadS, tie.doorLeftS], [true, 0, 40], '車剛好慢 30 秒：同時到算先到')
      same(arrivalFor('late', 29).inPlace, false, '車慢 29 秒：差一秒')
    },
  },
  {
    name: 'ch1 換位：查證時間跟著指令走',
    run: ({ sp1 }) => {
      const cost = (e: 'E2' | 'E3' | 'E4') => sp1.platform.evidence[e].cost_s
      same([cost('E2'), cost('E3'), cost('E4')], [60, 60, 90], '三條線索的時間')
      // 22:03:30：三條都查得完；22:03:00：查完兩條（150 秒）之後第三條放不進去
      must(canRequest(sp1, 'E4', 120, ['E1', 'E2', 'E3'], LEAVE_AT.late), '留到 22:03:30 應該查得完三條')
      must(!canRequest(sp1, 'E4', 120, ['E1', 'E2', 'E3'], LEAVE_AT.early), '22:03:00 離開不該查得完三條')
      must(canRequest(sp1, 'E4', 60, ['E1', 'E2'], LEAVE_AT.early), '22:03:00 離開應該還能查兩條')
      must(canRequest(sp1, 'E3', 120, ['E1', 'E2'], sp1.platform.deadline_s) === canRequest(sp1, 'E3', 120, ['E1', 'E2']), '沒給截止時間時沿用 truth 的 22:03:30')
      // 實際開局：查證從 21:59:40 起算，時鐘在玩家思考時還會慢慢走。留到 22:03:30 的局，三條查完前最多可以再晃掉 20 秒
      const t0 = TRAM_PLAN.assessStartS
      const afterTwo = t0 + cost('E2') + cost('E3')
      for (const drift of [0, 10, 20]) must(canRequest(sp1, 'E4', afterTwo + drift, ['E1', 'E2', 'E3'], LEAVE_AT.late), `留到 22:03:30：晃掉 ${drift} 秒還查得完第三條`)
      must(!canRequest(sp1, 'E4', afterTwo + 21, ['E1', 'E2', 'E3'], LEAVE_AT.late), '留到 22:03:30：晃掉超過 20 秒就查不完')
      must(!canRequest(sp1, 'E4', afterTwo, ['E1', 'E2', 'E3'], LEAVE_AT.early), '22:03:00 離開：一秒都沒浪費也查不完第三條')
      must(canRequest(sp1, 'E2', t0 + cost('E4') + 40, ['E1', 'E4'], LEAVE_AT.early), '22:03:00 離開：兩條線索還有 40 秒以上的餘裕')
    },
  },
  {
    name: 'ch1 門檻：恰好相等、單位、營運標準',
    run: ({ sp1 }) => {
      const d = sp1.tram_log.delay_min
      same(d.length, 90, '紀錄天數')
      same([countDelays(d, 0.5).days, countDelays(d, 0.5, true).days], [45, 41], '慢 ≥0.5 與 >0.5 的天數（剛好 0.5 的有 4 天）')
      same(countDelays(d, 0.5).share, 0.5, '慢 ≥0.5 的比例')
      same([countDelays(d, 2).days, countDelays(d, 0).days, countDelays(d, 30).days, countDelays(d, -10 / 60).days], [2, 90, 0, 90], '兩分鐘標準、零、單位填錯、負門檻')
    },
  },
  {
    name: 'ch1 門檻：遊戲裡的 R 跟直接數的一樣（0 到 4.3 每 0.1，兩種比法）',
    run: (ctx) => {
      const d = ctx.sp1.tram_log.delay_min
      let n = 0
      for (let k = 0; k <= 43; k++)
        for (const op of ['>=', '>'] as const) {
          const need = k / 10
          const { it, ok } = run(ctx, `need_min <- ${k} / 10\nhit <- tram_log$delay_min ${op} need_min\ndays <- sum(hit)\nshare <- mean(hit)`)
          must(ok, `R 沒跑完 need=${need}`)
          const want = countDelays(d, need, op === '>')
          same(numValue(it.env.get('days'))?.[0], want.days, `need=${need} ${op} 的天數`)
          near(numValue(it.env.get('share'))![0], want.share, `need=${need} ${op} 的比例`)
          n++
        }
      return `${n} 組`
    },
  },
  {
    name: 'ch1 R 題：只驗有沒有照自己的門檻數對，不指定門檻',
    run: (ctx) => {
      const t = taskTram(ctx.sp1)
      same(verdict(ctx, solution(t)).v, true, '範本解答')
      same(cells(ctx, fill(ctx, {})), ['慢 ≥ 0.5 分鐘', '45 天', '90 天', '50.0%'], '結果卡：≥ 0.5')
      same(cells(ctx, fill(ctx, { op: '>' })), ['慢 > 0.5 分鐘', '41 天', '90 天', '45.6%'], '結果卡：> 0.5')
      same(cells(ctx, fill(ctx, { need: '2' })), ['慢 ≥ 2 分鐘', '2 天', '90 天', '2.2%'], '結果卡：營運標準')
      same(cells(ctx, fill(ctx, { need: '2', op: '>' }))[0], '慢 > 2 分鐘', '天數相同時運算子看程式碼')
      same(cells(ctx, fill(ctx, { need: '30' })), ['慢 ≥ 30 分鐘', '0 天', '90 天', '0.0%'], '結果卡：單位填錯也照實顯示')
      same(cells(ctx, fill(ctx, { need: '-10 / 60' }))[0], '慢 ≥ -0.167 分鐘', '結果卡：負門檻只顯示三位小數')
      const wrongUnit = verdict(ctx, fill(ctx, { need: '30' }))
      same(wrongUnit.v, true, '單位填錯不擋（結果卡會顯示 30 分鐘、0 天）')
      must(taskTram(ctx.sp1).resultCard!(wrongUnit.it, fill(ctx, { need: '30' }))!.note!.includes('4.2'), '門檻超過最慢的一天時要提醒最大值')
      for (const need of ['0', '0.25', '18 / 60', '-10 / 60', '1.5']) same(verdict(ctx, fill(ctx, { need })).v, true, `門檻 ${need}`)
      same(verdict(ctx, 'need_min <- 30 / 60\ndays <- sum(tram_log$delay_min >= need_min)\nshare <- days / length(tram_log$delay_min)').v, true, '自由輸入：不用 hit 也可以')
      same(verdict(ctx, 'need_min <- 0.5\ndays <- sum(tram_log$delay_min > need_min)\nshare <- mean(tram_log$delay_min > need_min)').v, true, '自由輸入：超過才算')
    },
  },
  {
    name: 'ch1 R 題：算錯給的是對得上的回饋',
    run: (ctx) => {
      const msg = (code: string) => {
        const v = verdict(ctx, code).v
        must(v !== true, `不該通過：${code}`)
        must(!String(v).includes('——'), `回饋裡有破折號：${v}`)
        return String(v)
      }
      must(msg(fill(ctx, { cnt: 'mean' })).includes('比例'), 'days 用 mean 應該說這是比例')
      must(msg(fill(ctx, { cnt: 'length' })).includes('全部 90 天'), 'days 用 length 應該說數到全部')
      must(msg(fill(ctx, { rate: 'sum' })).includes('這是天數'), 'share 用 sum 應該說這是天數')
      must(msg(fill(ctx, { rate: 'length' })).includes('length()'), 'share 用 length')
      must(msg('k <- 1').includes('need_min'), '沒留 need_min')
      must(msg('need_min <- 0.5\ndays <- 7\nshare <- 7 / 90').includes('對不上'), '天數亂填')
      must(msg('need_min <- 0.5').includes('days'), '沒留 days')
    },
  },
  {
    name: 'ch1 R 題：出圖與匯出腳本',
    run: (ctx) => {
      const t = taskTram(ctx.sp1)
      const after = afterCode(t, run(ctx, solution(t)).it, solution(t))
      const { it, ok } = run(ctx, [solution(t), after].join('\n'))
      must(ok, '解答加上出圖那一段在遊戲的 R 裡要跑得完')
      must(it.plot, '應該有圖')
      const script = buildSessionScript(ctx.sp1, [{ title: t.logTitle, code: [solution(t), after].join('\n') }], { mode: 'blocks', when: 'check' })
      must(script.includes('need_min <- 0.5') && script.includes('tram_log <- data.frame('), '匯出腳本要有資料和她的查詢')
      must(script.includes('need_min'), '匯出表頭要說明 need_min')
    },
  },
  {
    name: 'ch1 台詞：新句都在、舊的答案句停用',
    run: ({ ch1Script }) => {
      const by = new Map(ch1Script.lines.map((l) => [l.id, l]))
      for (const id of ['CH1_015R', 'CH1_015S', 'CH1_015T', 'CH1_015U', 'CH1_016A', 'CH1_017A', 'CH1_016B', 'CH1_017B', 'CH1_019R', 'CH1_020c', 'CH1_032R', 'CH1_034A', 'CH1_042A', 'CH1_042B', 'CH1_045L']) {
        const l = by.get(id)
        must(l, `缺台詞 ${id}`)
        must(l.en_final === null && l.en_draft === '', `${id} 是試讀稿，英文欄位應該留空`)
        must(!l.zh.includes('——'), `${id} 有破折號`)
      }
      for (const id of ['CH1_034B', 'CH1_031R', 'CH1_046R', 'CH1_047R']) {
        const l = by.get(id)
        must(l, `缺連戲句 ${id}`)
        must(l.en_final === null && l.en_draft === '', `${id} 英文欄位應該留空`)
        must(!l.zh.includes('——') && !/\d+\s*秒/.test(l.zh), `${id} 不該有破折號或自己報秒數`)
      }
      same(by.get('CH1_015U')?.zh, '提奧多本來叫我 22 點 03 分整就走，可是我想多看半分鐘，妳幫我查一下紀錄，這班電車平常會不會晚到？', 'CH1_015U 試讀稿')
      same(by.get('CH1_034B')?.zh, '22 點 03 分半了，我不能再等了，我去跟那個穿灰風衣的。', 'CH1_034B')
      same(by.get('CH1_031R')?.zh, '籌碼撿回來了，我也回到柱子這裡了。', 'CH1_031R')
      same(by.get('CH1_046R')?.zh, '穿灰風衣的口袋裡是小費，還真不少，他應該是酒保。我塞回去了，快，下一個找誰？', 'CH1_046R')
      same(by.get('CH1_047R')?.zh, '戴帽子的口袋裡只有一支鋼筆跟一張沙拉的收據，我都放回去了，下一個找誰？', 'CH1_047R')
      for (const id of ['CH1_015b', 'CH1_016', 'CH1_017', 'CH1_018', 'CH1_019', 'CH1_020b', 'CH1_031', 'CH1_046', 'CH1_047']) same(by.get(id)?.branch, 'retired_round2', `${id} 的分支`)
      // 舊句停用但原稿與既有英文都還在
      must(by.get('CH1_020b')!.en_final && by.get('CH1_046')!.en_final, '停用的舊句要保留既有英文')
      must(![...by.values()].some((l) => l.branch !== 'retired_round2' && /準點率|98%/.test(l.zh)), '現役台詞不該再替玩家宣布準點率')
    },
  },
]
