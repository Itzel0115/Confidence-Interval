/* CH5 六階 Base R 任務（R1 到 R6，外加 R5 續的一鍵交叉表）：每格 2 到 3 個帶白話副標的積木（副標只描述、不評價）。
   R1 捷徑交叉表與分組均分、R2 單欄迴歸與排列重要度、R3 港區 PPV、R4 藍廳尾機率與努兒概似比、
   R5 芬克天平與留一敏感度、R6 克羅爾補登 0 到 3 筆。只用 rmini.ts 既有函式；檢核值與 sp5_model.py／verify_sp5.R 同一套公式。 */
import { CHECK_TOL, numValue } from '../../rlab/rmini'
import type { Interp } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import { blueR, finkR, impR, midR, mimicR, regionR, sp5 } from './data'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
const tolNow = () => Math.max(1e-6, CHECK_TOL.v)
const close = (a: number, b: number, tol = tolNow()) => Math.abs(a - b) < tol
const one = (v: number[] | null) => (v && v.length === 1 ? v[0] : null)
const fmt = (v: number, d = 4) => (Number.isInteger(v) ? String(v) : v.toFixed(d))
const vecClose = (a: number[] | null, b: number[]) => !!a && a.length === b.length && a.every((x, i) => close(x, b[i]))
const chrOf = (it: Interp, name: string) => {
  const v = it.env.get(name)
  return v && v.t === 'chr' ? v.v : null
}

const GENERIC_ERR = (err: string): string | null => {
  if (/not found/.test(err)) return `R 找不到某個名字：${err.replace(/^Error.*?:\s*/, '')}。檢查一下拼字，或看看上方變數列有哪些物件。`
  if (/argument|closure|invalid/.test(err)) return '這個函式不吃這種參數。換一塊積木試試，或把滑鼠移到積木上看說明。'
  return null
}

/* ----------------------------------------------------------------- R1：捷徑交叉表 */
export function taskR1(partial: boolean): RTask {
  const t = sp5()
  return {
    id: 'ch5_r1',
    goal: '六百個人裡，哪一欄把正例和負例切得這麼乾淨？先做交叉表。',
    logTitle: 'R 實作 1｜捷徑：標籤 × GV-7 交叉表與分組均分',
    brief: {
      title: '交叉表與分組均分 ・ R 實作 1',
      lines: [
        'val＝紅隼驗證表 600 列：label 1＝薩賓娜標成情報人員，gv7_n＝過去兩年在 GV-7 帳戶下的訂位筆數。',
        partial
          ? '我們只擷取到前 266 列；斷崖以下的人由投影片 ROC 與附錄頁補齊（GV-7 一欄為推論值）。'
          : 'val$gv7_n > 0 會給每個人一個 TRUE／FALSE：有沒有用過 GV-7。',
      ],
      note: '想先看資料？切到「自由試跑」打 head(val)、summary(val$kestrel_score)；試跑不計分。',
    },
    template:
      '# 交叉表：列＝label（1＝情報人員），欄＝有沒有用過 GV-7\ntab_gv7 <- ⟦fn⟧(val$label, val$gv7_n > 0)\ntab_gv7\n# 有、沒有 GV-7 兩群各自的平均紅隼分數\nmean_gv7 <- ⟦agg⟧(val$kestrel_score, val$gv7_n > 0, mean)\nround(mean_gv7, 4)',
    blanks: [
      { id: 'fn', answer: 'table', chips: [{ v: 'table', zh: '逐格點人數' }, { v: 'sum', zh: '全部加起來' }, { v: 'mean', zh: '取平均' }] },
      { id: 'agg', answer: 'tapply', chips: [{ v: 'tapply', zh: '分組後各自套用函式' }, { v: 'table', zh: '逐格點人數' }] },
    ],
    freeStart: '# 目標：tab_gv7＝label 與 (gv7_n > 0) 的交叉表；mean_gv7＝依 gv7_n > 0 分組的平均 kestrel_score\n# 可用：val（600 列）\n',
    concept: '交叉表把兩個分類欄位排成格子，一眼看出哪一格空著。三百個負例裡，一個 GV-7 都沒有：這一欄自己就能把人分成兩堆。',
    syntax: 'table(a, b) 做兩欄交叉表；tapply(數值, 分組, 函式) 會分組各算一次。',
    check: (it) => {
      const tab = get(it, 'tab_gv7')
      const m = get(it, 'mean_gv7')
      if (!tab) return '請把交叉表存進 tab_gv7。'
      if (tab.length === 1) return `tab_gv7 只剩一個數字 ${fmt(tab[0])}：整欄被加總或平均掉了。要看的是「每一格有幾個人」。`
      if (!vecClose(tab, [t.r1.neg_nogv, t.r1.pos_nogv, t.r1.neg_gv, t.r1.pos_gv])) return 'tab_gv7 的格子數字對不上。列放 label、欄放 val$gv7_n > 0。'
      if (!m) return '請把分組平均存進 mean_gv7。'
      if (m.length !== 2) return 'mean_gv7 應該是兩個數字：沒有 GV-7 一組、有 GV-7 一組。table() 只會點人數，算不了平均。'
      if (vecClose(m, [t.r1.mean_nogv, t.r1.mean_gv])) return true
      return `mean_gv7 算出 ${m.map((x) => fmt(x)).join('、')}，跟驗證表對不上。`
    },
    explainError: (err) => (/mean|FUN|match.fun/.test(err) ? 'table() 不吃第三個「函式」參數；分組套用函式要用 tapply。' : GENERIC_ERR(err)),
    after:
      'barplot(mean_gv7, names.arg = c("沒有 GV-7", "有 GV-7"), ylim = c(0, 1), col = c("#3E6B53", "#6B2F2C"), main = "有沒有 GV-7：紅隼平均分數", ylab = "平均分數")\nabline(h = 0.5, lty = 2, col = "#8A9095")',
  }
}

/* ----------------------------------------------------------------- R2：單欄迴歸與排列重要度 */
export function taskR2(): RTask {
  const t = sp5()
  return {
    id: 'ch5_r2',
    goal: '只用 GV-7 一欄能解釋紅隼多少？七個欄位裡誰的排列重要度最大？',
    logTitle: 'R 實作 2｜消融：單欄 logit 迴歸與排列重要度',
    brief: {
      title: '單變數迴歸與排列重要度 ・ R 實作 2',
      lines: [
        'val_mid＝分數在 0.01 到 0.99 之間的 584 列：logit_s 是分數的對數勝算，gv7_cap 是 GV-7 筆數（三筆以上記 3）。',
        'imp＝技術附錄的排列重要度：perm_drop 是該欄被打亂後 AUC 掉多少。',
      ],
      note: '想先看資料？切到「自由試跑」打 head(val_mid)、imp；試跑不計分。',
    },
    setup: `${midR()}\n${impR()}`,
    template:
      '# 只用一個欄位（GV-7 筆數）解釋紅隼分數的對數勝算\nfit_gv7 <- lm(⟦y⟧ ~ ⟦x⟧, data = val_mid)\nb_gv7 <- coef(fit_gv7)\nr2_gv7 <- summary(fit_gv7)$r.squared\nround(b_gv7, 3)\nround(r2_gv7, 4)\n# 排列重要度最大的是哪一欄？\ntop_imp <- imp$feature[which.max(imp$⟦c⟧)]\ntop_imp',
    blanks: [
      { id: 'y', answer: 'logit_s', chips: [{ v: 'logit_s', zh: '分數的對數勝算' }, { v: 'gv7_cap', zh: 'GV-7 筆數' }] },
      { id: 'x', answer: 'gv7_cap', chips: [{ v: 'gv7_cap', zh: 'GV-7 筆數' }, { v: 'logit_s', zh: '分數的對數勝算' }] },
      { id: 'c', answer: 'perm_drop', chips: [{ v: 'perm_drop', zh: '打亂後 AUC 掉多少' }, { v: 'feature', zh: '欄位名稱' }] },
    ],
    freeStart: '# 目標：fit_gv7＝lm(logit_s ~ gv7_cap)；b_gv7＝係數；r2_gv7＝判定係數；top_imp＝imp 裡 perm_drop 最大的欄位\n# 可用：val_mid、imp\n',
    concept: '一個欄位就解釋了九成以上的變化，其他六個旅行特徵幾乎沒有份量。紅隼沒有學會「情報人員怎麼旅行」，它只背了一個帳戶代碼。',
    syntax: 'lm(y ~ x, data = 資料框)；summary(fit)$r.squared 取判定係數；which.max() 回傳最大值的位置。',
    check: (it) => {
      const b = get(it, 'b_gv7')
      const r2 = one(get(it, 'r2_gv7'))
      const top = chrOf(it, 'top_imp')
      if (!b || b.length !== 2) return '請把 coef(fit_gv7) 存進 b_gv7。'
      if (!close(b[1], t.r2.slope, 1e-6)) {
        if (close(b[1], 1)) return 'y 和 x 放了同一欄：自己解釋自己，斜率當然是 1。左邊放分數（logit_s），右邊放 GV-7 筆數。'
        if (b[1] > 0 && b[1] < 1) return `斜率只有 ${fmt(b[1], 3)}：y 和 x 放反了。要解釋的是分數（logit_s），拿來解釋的是 GV-7 筆數。`
        return `斜率算出 ${fmt(b[1], 3)}，跟驗證表對不上。`
      }
      if (r2 === null || !close(r2, t.r2.r2, 1e-6)) return '請把 summary(fit_gv7)$r.squared 存進 r2_gv7。'
      if (!top || top.length !== 1) return '請把排列重要度最大的欄位名存進 top_imp。'
      if (top[0] === 'gv7_n') return true
      return `top_imp 是 ${top[0]}：which.max 要找的是數字最大的那一格，請用 perm_drop。`
    },
    explainError: (err) => (/which|numeric|character/.test(err) ? 'which.max 只能比數字；欄位名稱是文字，請改用 perm_drop。' : GENERIC_ERR(err)),
    after:
      'barplot(imp$perm_drop, names.arg = imp$feature, col = c("#6B2F2C", "#8A9095", "#8A9095", "#8A9095", "#8A9095", "#8A9095", "#8A9095"), main = "排列重要度：打亂一欄，AUC 掉多少", ylab = "AUC 下降")',
  }
}

/* ----------------------------------------------------------------- R3：港區真實基率與 PPV */
export function taskR3(): RTask {
  const t = sp5()
  const r = t.region
  return {
    id: 'ch5_r3',
    goal: '換到港區的真實人口：門檻 0.8 會點名多少人？被點名的人裡有幾成真的是我們的人？',
    logTitle: 'R 實作 3｜港區 GV-7 持有者：混淆表與陽性預測值',
    brief: {
      title: '真實基率與陽性預測值 ・ R 實作 3',
      lines: [
        'region_gv7＝本局帳單上港區用過 GV-7 的 119 人：group 是 ours（我們的外勤）或 civil（公務員）。',
        'flagged＝紅隼分數到 0.8 門檻、會被點名的人（TRUE／FALSE）。',
      ],
      note: '想先看資料？切到「自由試跑」打 table(region_gv7$group)；試跑不計分。',
    },
    setup: regionR(),
    template:
      'tab_reg <- table(region_gv7$group, region_gv7$flagged)\ntab_reg\n# 陽性預測值：被點名的人裡，真的是我們外勤的比例\nppv_reg <- sum(region_gv7$group == ⟦who⟧ & region_gv7$flagged) / sum(⟦den⟧)\nround(ppv_reg, 4)',
    blanks: [
      { id: 'who', answer: '"ours"', chips: [{ v: '"ours"', zh: '我們的外勤' }, { v: '"civil"', zh: '公務員' }] },
      {
        id: 'den',
        answer: 'region_gv7$flagged',
        chips: [
          { v: 'region_gv7$flagged', zh: '被點名的人' },
          { v: 'region_gv7$group == "ours"', zh: '我們的外勤' },
          { v: 'region_gv7$kestrel_score >= 0', zh: '全部 119 人' },
        ],
      },
    ],
    freeStart: '# 目標：tab_reg＝group × flagged 交叉表；ppv_reg＝被點名的人裡 group 為 "ours" 的比例\n# 可用：region_gv7（119 列）\n',
    concept: '簡報上的準確率是在驗證表上算的，那裡的負例沒有一個用過 GV-7。換到真的港區，用過 GV-7 的公務員一樣被點名：分母一換，準度就塌了。',
    syntax: 'sum(條件) 會數 TRUE 有幾個；& 是「而且」。',
    check: (it) => {
      const p = one(get(it, 'ppv_reg'))
      if (p === null) return '請把陽性預測值存進 ppv_reg。'
      if (close(p, r.ppv)) return true
      if (close(p, r.flag_civil / r.flagged)) return `ppv_reg 是 ${fmt(p)}：那是被點名的公務員比例。要的是我們的人。`
      if (close(p, 1)) return 'ppv_reg 是 1：分母放成我們的外勤，那是「我們的人有幾成被抓到」。陽性預測值的分母是被點名的人。'
      if (close(p, r.flag_ours / r.holders)) return `ppv_reg 是 ${fmt(p)}：分母放了全部 119 人，沒被點名的人也算進去了。`
      return `ppv_reg 算出 ${fmt(p)}，跟帳單對不上。`
    },
    explainError: GENERIC_ERR,
    after:
      'barplot(c("我們的外勤" = sum(region_gv7$group == "ours" & region_gv7$flagged), "公務員" = sum(region_gv7$group == "civil" & region_gv7$flagged)), col = c("#6B2F2C", "#8A9095"), main = "門檻 0.8 點名的 113 人", ylab = "人數")',
  }
}

/* ----------------------------------------------------------------- R4：藍廳放水 */
export function taskR4(): RTask {
  const t = sp5()
  const b = t.blue
  return {
    id: 'ch5_r4',
    goal: '十二手想輸的局贏了九手：公平發牌下有多不可能？努兒的手法說得比較通嗎？',
    logTitle: 'R 實作 4｜藍廳：Poisson-binomial 尾機率與努兒模型概似比',
    brief: {
      title: '放水檢定與概似比 ・ R 實作 4',
      lines: [
        'blue_hands＝藍廳十二手：p_fair 是公平發牌下他喊的那邊成立的機率，每手都不一樣；q_noor 是照努兒手法他贏的機率。',
        'pb_blue 已逐手累加好：pb_blue[m + 1] 是十二手裡剛好贏 m 手的機率。',
      ],
      note: '想先看資料？切到「自由試跑」打 blue_hands、sum(blue_hands$won)；試跑不計分。',
    },
    setup: blueR(),
    template:
      '# 天真版：把每手都當五成勝率\np_naive <- 1 - pbinom(8, 12, 0.5)\n# 每手的公平勝率不同：期望勝場\nexp_wins <- ⟦f1⟧(blue_hands$p_fair)\n# 精確尾機率：至少贏 9 手\ntail_exact <- sum(pb_blue[⟦idx⟧])\n# 努兒模型對公平的概似比：贏的那手看 q / p，輸的那手看 (1 - q) / (1 - p)\nlr_vec <- ifelse(blue_hands$won == 1, blue_hands$q_noor / blue_hands$p_fair, (1 - blue_hands$q_noor) / (1 - blue_hands$p_fair))\nlr_noor <- ⟦f2⟧(lr_vec)\nround(c(p_naive = p_naive, exp_wins = exp_wins, tail_exact = tail_exact, lr_noor = lr_noor), 6)',
    blanks: [
      { id: 'f1', answer: 'sum', chips: [{ v: 'sum', zh: '全部加起來' }, { v: 'mean', zh: '取平均' }, { v: 'length', zh: '數有幾手' }] },
      { id: 'idx', answer: '10:13', chips: [{ v: '10:13', zh: '贏 9 到 12 手' }, { v: '10', zh: '剛好贏 9 手' }, { v: '1:9', zh: '贏 0 到 8 手' }] },
      { id: 'f2', answer: 'prod', chips: [{ v: 'prod', zh: '全部乘起來' }, { v: 'sum', zh: '全部加起來' }, { v: 'mean', zh: '取平均' }] },
    ],
    freeStart: '# 目標：p_naive、exp_wins＝sum(p_fair)、tail_exact＝至少贏 9 手的精確機率、lr_noor＝努兒模型對公平的概似比\n# 可用：blue_hands、pb_blue、main_hands、pb_main\n',
    concept: '他每次都挑比較難贏的那一邊，所以不能當丟硬幣。十二手勝率各不相同，「至少贏九手」要逐手累加（Poisson-binomial）。尾機率回答「公平說得通嗎」，概似比回答「哪一個說得比較通」。',
    syntax: 'sum() 加總、prod() 連乘；向量 [10:13] 取第 10 到第 13 格。',
    check: (it) => {
      const e = one(get(it, 'exp_wins'))
      const tl = one(get(it, 'tail_exact'))
      const lr = one(get(it, 'lr_noor'))
      if (e === null) return '請把期望勝場存進 exp_wins。'
      if (!close(e, b.exp_wins)) {
        if (close(e, 12)) return 'exp_wins 是 12：那是手數。期望勝場是每手勝率加起來。'
        if (close(e, b.exp_wins / 12)) return `exp_wins 是 ${fmt(e, 3)}：那是平均每手的勝率。十二手合起來要加總。`
        return `exp_wins 算出 ${fmt(e, 3)}，跟手牌紀錄對不上。`
      }
      if (tl === null) return '請把尾機率存進 tail_exact。'
      if (!close(tl, b.tail)) {
        if (close(tl, b.p_eq9)) return `tail_exact 是 ${fmt(tl, 5)}：那是剛好贏 9 手。贏 10 手更不可能，應該一起算進去。`
        if (tl > 0.9) return `tail_exact 是 ${fmt(tl, 4)}：那是贏不到 9 手的機率。要的是至少 9 手。`
        return `tail_exact 算出 ${fmt(tl, 5)}，跟分布對不上。`
      }
      if (lr === null) return '請把概似比存進 lr_noor。'
      if (close(lr, b.lr, 1e-6)) return true
      return `lr_noor 算出 ${fmt(lr, 3)}：每手的概似比要連乘，不是加總或平均。`
    },
    explainError: GENERIC_ERR,
    after:
      'plot(blue_hands$hand, cumprod(lr_vec), type = "b", pch = 19, col = "#6B2F2C", main = "藍廳十二手：努兒模型的累積概似比", xlab = "第幾手", ylab = "累積概似比")\nabline(h = 1, lty = 2, col = "#8A9095")\n# 對照組：主賭廳 21 注，至少贏 11 注的精確尾機率\nmain_tail <- sum(pb_main[12:22])\nround(main_tail, 3)',
  }
}

/* ----------------------------------------------------------------- R5：芬克天平 */
export function taskR5(withEv4: boolean): RTask {
  const t = sp5()
  const f = t.fink
  const all = withEv4 ? f.post_four : f.post_all
  const no1 = withEv4 ? f.post4_no1 : f.post_no1
  return {
    id: 'ch5_r5',
    goal: '把卡片放上天平：假說一的事後機率是多少？拿掉最強的第一張，還站得住嗎？',
    logTitle: 'R 實作 5｜芬克審查：貝氏因子與留一敏感度',
    brief: {
      title: '假說天平 ・ R 實作 5',
      lines: [
        `ev_fink＝天平上的 ${withEv4 ? '四' : '三'} 張卡：p_h1 是假說一（他已被吸收）成立時看到這張卡的機率，p_h2 是假說二（羅許要他當活招牌）時的機率。`,
        '事前芬克給假說一三成：odds0＝0.30 / 0.70。每張卡的概似比越大，越偏向假說二。',
      ],
      note: '想先看資料？切到「自由試跑」打 ev_fink、ev_fink$p_h2 / ev_fink$p_h1；試跑不計分。',
    },
    setup: finkR(withEv4),
    template:
      '# 每張卡的概似比（假說二對假說一）\nlr_f <- ev_fink$⟦num⟧ / ev_fink$⟦den⟧\nodds0 <- 0.30 / 0.70\npost_all <- (odds0 / prod(lr_f)) / (1 + odds0 / prod(lr_f))\n# 芬克擔心第一張和第二張不獨立：最壞情況，把最強的第一張整個拿掉\nlr_rest <- lr_f[⟦drop⟧]\npost_no1 <- (odds0 / prod(lr_rest)) / (1 + odds0 / prod(lr_rest))\nround(c(post_all = post_all, post_no1 = post_no1), 4)',
    blanks: [
      { id: 'num', answer: 'p_h2', chips: [{ v: 'p_h2', zh: '假說二下的機率' }, { v: 'p_h1', zh: '假說一下的機率' }] },
      { id: 'den', answer: 'p_h1', chips: [{ v: 'p_h1', zh: '假說一下的機率' }, { v: 'p_h2', zh: '假說二下的機率' }] },
      { id: 'drop', answer: '-1', chips: [{ v: '-1', zh: '拿掉第一張' }, { v: '1', zh: '只留第一張' }, { v: '-3', zh: '拿掉第三張' }] },
    ],
    freeStart: '# 目標：post_all＝全部卡片下假說一的事後機率；post_no1＝拿掉第一張後的事後機率\n# 可用：ev_fink。提示：事後勝算＝事前勝算 ÷ 概似比連乘\n',
    concept: '概似比相乘的前提是證據彼此獨立。芬克說得對，第一張和第二張可能是同一個安排；最保守的做法是只留其中一張，看最壞情況會不會翻盤。',
    syntax: '向量 [-1] 是「拿掉第一格」；prod() 連乘。',
    check: (it) => {
      const pa = one(get(it, 'post_all'))
      const p1 = one(get(it, 'post_no1'))
      if (pa === null) return '請把事後機率存進 post_all。'
      if (!close(pa, all)) {
        if (close(pa, 0.3)) return 'post_all 還是 0.30：分子分母放了同一欄，每張卡的概似比都變成 1，等於沒放卡。'
        if (pa > 0.5) return `post_all 算出 ${fmt(pa, 3)}：天平翻反了。分子分母對調，等於替芬克做了相反的結論。`
        return `post_all 算出 ${fmt(pa, 4)}，跟卡片對不上。`
      }
      if (p1 === null) return '請把拿掉第一張後的事後機率存進 post_no1。'
      if (close(p1, no1)) return true
      if (p1 > 0.2) return `post_no1 算出 ${fmt(p1, 4)}：只留了第一張。要的是把第一張拿掉、其餘留下。`
      return `post_no1 算出 ${fmt(p1, 4)}：拿掉的不是第一張。芬克懷疑的是最強的那張藍廳放水。`
    },
    explainError: GENERIC_ERR,
    after: `barplot(c("${withEv4 ? '四' : '三'}張全算" = post_all, "拿掉第一張" = post_no1), ylim = c(0, 0.2), col = c("#3E6B53", "#B87333"), main = "假說一（他已被吸收）的事後機率", ylab = "事後機率")\nabline(h = 0.10, lty = 2, col = "#6B2F2C")`,
  }
}

/** R5 續：芬克問「標準答案從哪來」，一鍵打開 label_src */
export function taskR5b(): RTask {
  return {
    id: 'ch5_r5b',
    goal: '薩賓娜那三百個正確答案是從哪裡來的？把隱藏欄位打開。',
    logTitle: 'R 實作 5（續）｜循環標籤：label_src × GV-7',
    oneClick: true,
    runLabel: '打開 label_src',
    template:
      '# 正例的標籤來源（C＝公開確認、P＝專屬來源）× 有沒有用過 GV-7\npos_src <- val$label_src[val$label == 1]\ntab_src <- table(pos_src, val$gv7_n[val$label == 1] > 0)\ntab_src',
    blanks: [],
    concept: 'P 類兩百五十四個，全部有 GV-7：標準答案本身就是用 GV-7 篩出來的。只看公開確認的 C 類，GV-7 的命中就掉到一半左右。',
    check: (it) => (get(it, 'tab_src') ? true : '請執行這段，打開 label_src。'),
  }
}

/* ----------------------------------------------------------------- R6：克羅爾補登 */
export function taskR6(): RTask {
  const t = sp5()
  const k = t.kroll.mimic
  return {
    id: 'ch5_r6',
    goal: '替克羅爾補登 0 到 3 筆 GV-7：紅隼會給他幾分？第幾筆跨過 0.8？',
    logTitle: 'R 實作 6｜反下毒：仿製品替克羅爾補登 0 到 3 筆',
    brief: {
      title: '仿製品外推 ・ R 實作 6',
      lines: [
        'mimic_coef＝仿製品的十個係數：gv7_1、gv7_2、gv7_3p 是一筆、兩筆、三筆以上各自的加分。',
        'kroll＝保全主管克羅爾的檔案：一年 3 趟、單程 0.10、不是公司付款、提前 20 天訂位，原本零筆 GV-7。',
      ],
      note: '想先看資料？切到「自由試跑」打 mimic_coef、kroll；試跑不計分。',
    },
    setup: mimicR(),
    template:
      '# 克羅爾原本的對數勝算（零筆 GV-7）\nbase_l <- mimic_coef["intercept"] + mimic_coef["trips_12m"] * kroll["trips_12m"] + mimic_coef["oneway_ratio"] * kroll["oneway_ratio"] + mimic_coef["lead_days"] * kroll["lead_days"]\n# 補登 0、1、2、3 筆時各自多拿的加分\nadd_gv7 <- c(0, mimic_coef["gv7_1"], mimic_coef["gv7_2"], mimic_coef["gv7_3p"])\nkroll_scores <- 1 / (1 + exp(-(base_l + ⟦a⟧)))\nround(kroll_scores, 3)\n# 第幾筆開始跨過門檻\ncross_at <- which(kroll_scores >= ⟦thr⟧)[1] - 1\ncross_at',
    blanks: [
      {
        id: 'a',
        answer: 'add_gv7',
        chips: [
          { v: 'add_gv7', zh: '一、二、三筆各自的加分' },
          { v: '0:3 * mimic_coef["gv7_1"]', zh: '每多一筆加一樣多' },
        ],
      },
      { id: 'thr', answer: '0.80', chips: [{ v: '0.80', zh: '晚宴示範的門檻' }, { v: '0.5', zh: '一半' }, { v: '0.978', zh: '奧斯卡的分數' }] },
    ],
    freeStart: '# 目標：kroll_scores＝補登 0、1、2、3 筆的仿製分數；cross_at＝第一個到 0.80 的筆數\n# 可用：mimic_coef、kroll\n',
    concept: '仿製品跟原版誤差不到千分之一，所以可以拿它預先排練：替一個絕不可能是我們的人補登三筆舊紀錄，他就會跨過門檻，在買家面前被紅隼當場點名。',
    syntax: 'mimic_coef["gv7_1"] 用名字取係數；1 / (1 + exp(-x)) 把對數勝算換回分數。',
    check: (it) => {
      const s = get(it, 'kroll_scores')
      const c = one(get(it, 'cross_at'))
      if (!s) return '請把四個分數存進 kroll_scores。'
      if (s.length !== 4) return `kroll_scores 只有 ${s.length} 個數字：要的是 0、1、2、3 筆各一個。`
      if (!vecClose(s, k)) {
        if (close(s[0], k[0]) && close(s[1], k[1])) return `兩筆變成 ${fmt(s[2], 3)}、三筆 ${fmt(s[3], 3)}：GV-7 的加分不是每筆一樣多。第一筆跳很大，後面才慢慢加，請用各自的係數。`
        return `kroll_scores 算出 ${s.map((x) => fmt(x, 3)).join('、')}，跟仿製品對不上。`
      }
      if (c === null || Number.isNaN(c)) return '門檻設得太高，四個分數都沒跨過去。晚宴示範的門檻是 0.80。'
      if (c === t.kroll.cross_at) return true
      return `cross_at 是 ${c}：這個門檻不是晚宴示範用的那條線。`
    },
    explainError: GENERIC_ERR,
    after:
      'barplot(kroll_scores, names.arg = c("0 筆", "1 筆", "2 筆", "3 筆"), ylim = c(0, 1), col = c("#8A9095", "#8A9095", "#B87333", "#6B2F2C"), main = "克羅爾補登 GV-7：紅隼會給他幾分", ylab = "紅隼分數")\nabline(h = 0.80, lty = 2, col = "#6B2F2C")',
  }
}
