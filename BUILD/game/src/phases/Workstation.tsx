// 動態三欄工作站＋ CH1 主狀態機。
// v2.3 §7：三欄平滑動態權重——敘事／觀察／指定／出站實況 [44fr 34fr 22fr] ↔ 寫 R 任務 [30fr 48fr 22fr]；
//          字幕移到左＋中欄底部電影浮層（無人講話即隱藏）；右欄瘦身為精簡通訊指令台。
//          左欄實景監視器為主舞台：目標框＋機率柱＋望遠微距＋就地確認話術；CCTV 空鏡取代 NO FEED。
// v2.3 §6.3：5 個關鍵決定由左監視器原位展開全螢幕動態漫畫（精簡模式不展開）。
// v2.3 §9：出站方案 1——喘息轉場＋白話規則卡＋雙鏡頭判讀＋只寫 1 次同款向量 R＋玩家點擊推進的逃脫實況。
// v2.3 §10-3：開機 1.8s（可點擊略過）。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../audio/AudioManager'
import { StatsDetail } from '../components/Analysis'
import { CctvFeed, STAIRS_CROP } from '../components/Comic'
import { PlatformClock, RemedyClock, SceneClock } from '../components/Comms'
import { ASSET } from '../components/Media'
import { CandidateStrip, DualCams, MotionPanel, PlatformArrivalView, PlatformLive, PlatformMap, PlatformPlanView, RouteMap, TramFacts, preloadArrival } from '../components/Field'
import type { PickConfirm } from '../components/Field'
import { WorkstationShell } from '../components/WorkstationShell'
import type { DossierStep, WorkstationFocus } from '../components/WorkstationShell'
import { Seq, useEngine, useSequence } from '../engine'
import type { GS } from '../engine'
import type { Cand, Ev } from '../data/types'
import { CANDS, CAND_LABEL, CAND_SPOKEN, GT_COURIER, canRequest, clockLabel, evKey, followSequence, pct, posteriorFor, speakProb } from '../logic/sp1'
import { LEAVE_AT, TRAM_PLAN, arrivalFor, needText, queryText } from '../logic/tram'
import type { LeavePlan, TramQuery } from '../logic/tram'
import { saveCh1Checkpoint } from './ch1save'
import { useRLab } from '../rlab/RLab'
import type { RSpot } from '../rlab/RLab'
import {
  BASELINE_BRIEF, EV_NATURAL, arrivalCode, EXIT_FRAC, exitUpdateCode, lrText, platformBaseline, remedyChipNote, remedyNote, runTramQuery, taskDependent, taskExitRisk, taskFirstUpdate, taskOneClick, taskTram,
} from '../rlab/tasks'
import type { RTask } from '../rlab/tasks'

/** 這一局奧斯卡離開柱子的時間＝月台查證的截止（第二輪起由玩家下令；沒下過令的舊流程與 QA 跳關用 truth 的 22:03:30） */
const deadlineOf = (g: Pick<GS, 'leavePlan'>, fallback: number) => (g.leavePlan ? LEAVE_AT[g.leavePlan] : fallback)

const PLATFORM_PHASES = ['WORKSTATION_BOOT', 'FIRST_CONTACT', 'PLATFORM_ASSESS', 'LIFT_OK', 'LIFT_WRONG', 'REMEDY_RT']
const EXIT_PHASES = ['EXIT_SEG1', 'ROUTE_DECISION', 'EXIT_ARCADE', 'EXIT_HARBOR']

const REQUEST_CARDS: { ev: Ev; who: string; cost: string; desc: ReactNode }[] = [
  { ev: 'E2', who: '米洛', cost: '1:00', desc: '調港區側進站畫面：判斷他們是不是從賭場那頭下班過來的' },
  { ev: 'E3', who: '奧斯卡', cost: '1:00', desc: '近看三人的鞋款：站整晚的軟底黑鞋，同樣指向賭場一帶的從業人員' },
  { ev: 'E4', who: '奧斯卡', cost: '1:30', desc: '假裝在三人中間掉一枚籌碼：職業習慣會讓發牌員本能看過去（須靠得很近）' },
]

const MEMO = [
  ['目標', '賭場交貨人（暗號：拿摺三折的報紙，但月台有三人拿著）'],
  ['時限', '22:04 七號車進站，車門只開 40 秒'],
  ['出站', '被跟的機率過五成，就繞路'],
]

/** 每條線索在每個人身上的觀察結果（望遠微距與圖表 Hover 共用）。 */
const OBS_TAG: Record<Ev, [string, string]> = {
  E1: ['沒摸口袋', '一直摸內袋'],
  E2: ['舊城側進站', '港區側進站'],
  E3: ['硬底皮鞋', '久站軟底鞋'],
  E4: ['沒看籌碼', '看了籌碼'],
}
/** 說出口的叫法：讀起來要像一個人（圖表和 R 裡仍是「帽子／綠圍巾／灰風衣」） */
const CAND_WHO: Record<Cand, string> = { A: '戴帽子的', B: '圍綠圍巾的', C: '穿灰風衣的' }
const LABEL_TO_CAND: Record<string, Cand> = { 帽子: 'A', 綠圍巾: 'B', 灰風衣: 'C' }

interface EscapeCard {
  title: string
  classes: ('N' | 'R')[]
  from: number
  to: number
  tag?: string
  applied: boolean
}

/** 指定理由：嚴格依候選人與「實際取得的線索」組合（不臆造證據）。 */
function designationReason(c: Cand, acq: Ev[], isTop: boolean): string {
  const r: string[] = []
  if (c === 'B') {
    if (acq.includes('E4')) r.push('他看了籌碼')
    if (acq.includes('E2')) r.push('他從港區進站')
    if (acq.includes('E3')) r.push('他穿久站的軟底鞋')
  } else if (c === 'C') {
    r.push('他一直摸口袋')
    if (acq.includes('E2')) r.push('又是港區進站')
    else if (acq.includes('E3')) r.push('又穿軟底鞋')
  }
  if (r.length === 0) return isTop ? '算出來他最有可能' : '我有我的理由'
  // 兩個理由連成一句：第二個不再重複「他」
  return r.slice(0, 2).map((x, i) => (i ? x.replace(/^他/, '又') : x)).join('，')
}

export function Workstation() {
  const eng = useEngine()
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const { gs, truth, patch, go, say } = eng
  const phase = gs.phase
  const [detail, setDetail] = useState(false)
  const [pendingDes, setPendingDes] = useState<Cand | null>(null)
  const [pickConfirm, setPickConfirm] = useState<PickConfirm | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [activeCams, setActiveCams] = useState<string[]>([])
  const [secondScarf, setSecondScarf] = useState(false)
  const [memo, setMemo] = useState(false)
  const [platView, setPlatView] = useState<'live' | 'blueprint'>('live')
  const [exitStage, setExitStage] = useState<null | 'transition' | 'rules' | 'cams' | 'judge'>(null)
  const [escape, setEscape] = useState<EscapeCard | null>(null)
  /** 開場：0＝只有實景；1＝標出上車處與步行時間；2＝現場備忘與時間軸也出來 */
  const [planStage, setPlanStage] = useState(0)
  /** 七號車進站那一刻的實景（同一個到站事件，奧斯卡走到哪裡跟著指令不同） */
  const [arriveView, setArriveView] = useState<{ walked: number; caption: string; glow: boolean; art: boolean; inPlace: boolean } | null>(null)
  const deadline = deadlineOf(gs, truth.platform.deadline_s)
  const memoDone = useRef<(() => void) | null>(null)
  const exitPick = useRef<((v: string) => void) | null>(null)
  const escapeNext = useRef<(() => void) | null>(null)
  const bootSkip = useRef<(() => void) | null>(null)
  const isPlatform = PLATFORM_PHASES.includes(phase)
  const isExit = EXIT_PHASES.includes(phase)

  // 左監視器：全螢幕動態漫畫的展開起點／縮回終點
  const monitorRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (el) eng.monitorRef.current = el
    },
    [eng.monitorRef],
  )
  useEffect(() => () => void (eng.monitorRef.current = null), [eng.monitorRef])

  const flashToast = useCallback((t: string) => {
    setToast(t)
    window.setTimeout(() => setToast((x) => (x === t ? null : x)), 2600)
  }, [])
  const runTask = (s: Seq, t: RTask) => s.until(labRef.current.request(t))
  const waitFor = (s: Seq, ref: React.MutableRefObject<((v: string) => void) | null>) => s.until(new Promise<string>((res) => (ref.current = res)))

  // ================================================================ 演出序列
  useSequence(
    async (s) => {
      const g = () => eng.gsRef.current
      switch (phase) {
        case 'WORKSTATION_BOOT': {
          eng.clearLine()
          audio.setRain('indoor')
          patch({ bootStage: 0, panel: null, leftMode: 'platform', acquired: [], shownAcq: [] })
          labRef.current.setBrief(null)
          // 開機 1.8s：三欄依序亮起（各自短暫浮現定位標題），可點擊略過；全亮後才開口
          let skipped = false
          const step = (ms: number) =>
            skipped
              ? Promise.resolve()
              : s.until(
                  new Promise<void>((res) => {
                    const t = window.setTimeout(res, ms)
                    bootSkip.current = () => {
                      skipped = true
                      window.clearTimeout(t)
                      res()
                    }
                  }),
                )
          await step(200)
          patch({ bootStage: 1 })
          await step(500)
          patch({ bootStage: 2 })
          await step(500)
          patch({ bootStage: 3 })
          await step(600)
          patch({ bootStage: 4 })
          bootSkip.current = null
          await s.say('CH1_011', 'CH1_012')
          setMemo(true)
          await s.until(new Promise<void>((res) => (memoDone.current = res)))
          setMemo(false)
          go('FIRST_CONTACT')
          return
        }
        case 'FIRST_CONTACT': {
          patch({ bootStage: 4, leavePlan: null, tramQuery: null })
          setPlanStage(0)
          setArriveView(null)
          await s.say('CH1_013', 'CH1_014', 'CH1_015')
          // 先有現場的麻煩：他躲的柱子看得到三個人的手，可是車只停在販賣機那頭
          patch({ panel: 'plan' })
          await s.say('CH1_015R')
          setPlanStage(1)
          await s.say('CH1_015S')
          setPlanStage(2)
          await s.say('CH1_015T', 'CH1_015U')
          // R 實作 1：門檻她自己訂、可以改了再查；查完由她下令，也可以回終端再查一次
          let code: string | undefined
          let plan: LeavePlan = 'late'
          for (;;) {
            code = await runTask(s, taskTram(truth, code))
            const q = readTramQuery(code)
            patch({ tramQuery: q })
            const r = await s.ask(
              [
                { id: 'early', label: '「22:03 整離開柱子。」', sub: '查證到 22:03:00' },
                { id: 'late', label: '「留到 22:03:30 再走。」', sub: '查證到 22:03:30' },
                { id: 'again', label: '再查一次紀錄', sub: '回終端改門檻' },
              ],
              q ? `妳查到的是：${queryText(q)}。叫他幾點離開柱子？` : '叫他幾點離開柱子？',
            )
            if (r !== 'again') {
              plan = r as LeavePlan
              break
            }
          }
          // 時鐘同時撥到查證起點：不然會先停在 22:00:00，進月台查證再倒退回 21:59:40
          patch({ leavePlan: plan, clockS: TRAM_PLAN.assessStartS })
          labRef.current.record('月台｜下令：幾點離開柱子', leaveOrderCode(plan))
          await s.say(...(plan === 'early' ? ['CH1_016A', 'CH1_017A'] : ['CH1_016B', 'CH1_017B']))
          setPlanStage(0)
          patch({ panel: 'il_sp1_01_platform' })
          // §6.3-1 首度鎖定三人：全月台展開，隨奧斯卡點名依序斜切彈出 3 個特寫小格
          await s.comic('platform_lock')
          await s.say('CH1_019R')
          eng.comicStep(1)
          await s.say('CH1_020')
          await s.comicEnd()
          patch({ acquired: ['E1'], shownAcq: ['E1'] })
          labRef.current.clearView()
          labRef.current.setBrief(BASELINE_BRIEF)
          labRef.current.exec(platformBaseline(), 'R 實作 2｜月台起點：只看口袋')
          await s.say('CH1_020c')
          saveCh1Checkpoint({ plan, query: eng.gsRef.current.tramQuery, code: code ?? '', rlog: labRef.current.log })
          patch({ clockS: TRAM_PLAN.assessStartS })
          go('PLATFORM_ASSESS')
          return
        }
        case 'LIFT_OK': {
          const arr = await arrivalBeat(s)
          patch({ panel: 'il_sp1_02_tram_lift' })
          await s.comic('lift_ok')
          await s.wait(900)
          audio.doorPneumatic()
          await s.say('CH1_043')
          audio.doorBeeps()
          patch({ plaque: true })
          labRef.current.record('月台｜籌碼牌到手', '# 第一次就指定正確：籌碼牌到手\nround(prob, 3)')
          await s.say('CH1_044', 'CH1_045')
          if (arr && !arr.inPlace) await s.say('CH1_045L')
          await s.comicEnd()
          await s.wait(400)
          go('EXIT_SEG1')
          return
        }
        case 'LIFT_WRONG': {
          const first = g().designation ?? 'C'
          await arrivalBeat(s)
          patch({ panel: 'il_sp1_02_tram_lift', wrongFirst: true })
          await s.comic('lift_wrong')
          await s.wait(600)
          audio.doorPneumatic()
          await s.say(first === 'A' ? 'CH1_047R' : 'CH1_046R')
          await s.comicEnd({ autoMs: 150 })
          patch({ excluded: [first], panel: 'il_sp1_01_platform' })
          labRef.current.clearView()
          labRef.current.exec(remedyNote(truth, first), '車門口補救｜排除')
          go('REMEDY_RT')
          return
        }
        case 'EXIT_SEG1': {
          patch({ panel: null, leftMode: 'route', exitP: truth.exit.p0, exitHist: [], routeLit: null, pinStep: 0 })
          labRef.current.clearView()
          labRef.current.setBrief(null) // §10-6：立即清除中欄舊的相依陷阱簡報
          setEscape(null)
          // 喘息過場：1.5s 黑邊轉場卡 → 白話規則卡（按開始監控才進場）
          setExitStage('transition')
          audio.setRain('street')
          await s.wait(1500)
          setExitStage('rules')
          await waitFor(s, exitPick)
          setExitStage('cams')
          await s.say('CH1_056', 'CH1_057', 'CH1_058', 'CH1_059')
          if (secondScarf) await s.say('CH1_059b', 'CH1_059c', 'CH1_059d')
          setActiveCams(['stairs', 'concourse'])
          await s.say('CH1_060', 'CH1_061', 'CH1_061b')
          setExitStage('judge')
          const cls = (await waitFor(s, exitPick)) as 'R' | 'S'
          patch({ seg1Class: cls })
          setExitStage('cams')
          await runTask(s, taskExitRisk(truth, cls)) // 出站唯一一次親手寫 R
          const p1 = followSequence(truth, 'arcade', cls)[0]
          patch({ exitP: p1, exitHist: [p1] })
          setActiveCams([])
          await s.say('CH1_062', 'CH1_063')
          go('ROUTE_DECISION')
          return
        }
        case 'ROUTE_DECISION': {
          setExitStage(null)
          const p = g().exitP ?? truth.exit.p0
          const n = speakProb(p)
          const routeSay = { arcade: `現在是${n}，你走飯店後門吧。`, harbor: `現在是${n}，照原來的路走，快一點。`, oscar: `現在是${n}，你自己決定吧。` }
          const r = (await s.ask(
            [
              { id: 'arcade', label: '［繞道：舊城閘口 — 拱廊（多 3 分鐘）］', sub: `「${routeSay.arcade}」` },
              { id: 'harbor', label: '［照原路：港區閘口 — 海關路］', sub: `「${routeSay.harbor}」` },
              { id: 'oscar', label: '［交給奧斯卡決定］', sub: `「${routeSay.oscar}」` },
            ],
            `被跟機率 ${pct(p, 1)}（警戒線 50%）。也可以直接點左邊路網`,
          )) as 'arcade' | 'harbor' | 'oscar'
          flashToast(`艾達：「${routeSay[r]}」`)
          const route = r === 'arcade' ? 'arcade' : 'harbor'
          patch({ routeChoice: r })
          const cautious = r === 'arcade' && p < truth.exit.threshold
          await s.say(r === 'arcade' ? (cautious ? 'CH1_064b' : 'CH1_064') : r === 'harbor' ? 'CH1_065' : 'CH1_066')
          patch({ routeLit: route })
          await s.wait(400)
          // §6.3-4 選路：路線圖展開全螢幕 → 交叉溶解成拱廊雨夜
          await s.comic('route_escape', route)
          await s.wait(3200)
          await s.comicEnd({ autoMs: 1600 })
          go(route === 'arcade' ? 'EXIT_ARCADE' : 'EXIT_HARBOR')
          return
        }
        case 'EXIT_ARCADE': {
          const seq = followSequence(truth, 'arcade', g().seg1Class ?? 'R')
          const cautious = (g().exitHist[0] ?? truth.exit.p0) < truth.exit.threshold
          patch({ pinStep: 1 })
          await s.say('CH1_067')
          patch({ pinStep: 2, panel: 'il_sp1_03_arcade_escape' })
          await s.say('CH1_068')
          await escapeStep(s, { title: '回報：拱廊，無人', classes: ['N'], points: [seq[1]] })
          patch({ pinStep: 3 })
          for (let i = 0; i < 4; i++) {
            audio.footstep(true)
            await s.wait(380)
          }
          await s.say('CH1_069')
          await escapeStep(s, { title: '回報：員工走廊，無人', classes: ['N'], points: [seq[2]] })
          await s.say('CH1_070', 'CH1_070b', 'CH1_070c')
          patch({ pinStep: 4, arrival: '22:14', panel: 'il_sp1_04_plaque_reveal' })
          audio.setRain('indoor')
          await s.say('CH1_071', cautious ? 'CH1_072b' : 'CH1_072', 'CH1_073')
          go('CAFE_REVEAL')
          return
        }
        case 'EXIT_HARBOR': {
          const seq = followSequence(truth, 'harbor', g().seg1Class ?? 'R')
          patch({ pinStep: 1 })
          await s.wait(700)
          patch({ pinStep: 2 })
          setActiveCams(['customs'])
          // 海關路遇跟蹤：1.8 秒雙格緊迫閃切
          await s.comic('harbor_tail')
          await s.say('CH1_075')
          await s.comicEnd({ autoMs: 300 })
          await escapeStep(s, { title: '回報：海關路口，同一個大個子', classes: ['R'], points: [seq[1]], tag: '計畫外' })
          patch({ offPlan: true })
          await s.say('CH1_076', 'CH1_077')
          await s.ask([{ id: 'go', label: '［緊急指令：搭 11 號車，20 秒後下車］', accent: true }], '前面路口有 11 號電車。')
          patch({ pinStep: 3 })
          audio.tramArrive()
          await s.say('CH1_078')
          await s.ask([{ id: 'now', label: '［現在！］', accent: true }], '他上車了，車門快關了，按「現在！」喊他下車。')
          audio.doorBeeps()
          // 079 自動接 080：玩家按了「現在！」就往下走，不用再點一次對話
          await s.sayAuto('CH1_079')
          await s.say('CH1_080')
          setActiveCams([])
          await escapeStep(s, { title: '回報：沒有人跟下車', classes: ['N'], points: [seq[2]] })
          patch({ pinStep: 5, panel: 'il_sp1_03_arcade_escape' })
          await s.say('CH1_081')
          await escapeStep(s, { title: '回報：拱廊無人＋員工走廊無人', classes: ['N', 'N'], points: [seq[3], seq[4]] })
          patch({ pinStep: 7, arrival: '22:18', panel: 'il_sp1_04_plaque_reveal' })
          audio.setRain('indoor')
          await s.say('CH1_082', 'CH1_083', 'CH1_084')
          go('CAFE_REVEAL')
          return
        }
        case 'CAFE_REVEAL': {
          patch({ panel: 'il_sp1_04_plaque_reveal' })
          setEscape(null)
          audio.setRain('indoor')
          // §6.3-5 全章高潮：真正全螢幕終幕
          await s.comic('cafe')
          await s.wait(900)
          audio.plaqueSnap()
          eng.comicStep(1)
          await s.wait(500)
          if (g().wrongFirst) await s.say('CH1_085')
          await s.say('CH1_086')
          audio.duckRain(0, 100)
          await s.wait(2000) // 兩秒純雨聲
          await s.say('CH1_087', 'CH1_088', 'CH1_089', 'CH1_090', 'CH1_091', 'CH1_092')
          await s.wait(900)
          go('TITLE_CARD')
          return
        }
      }
    },
    [phase],
  )

  /** 她最後一次查詢留下的條件與結果：把送出的那一段在乾淨環境重跑一次讀出來，跟終端判題、結果卡、圖用的是同一份 */
  function readTramQuery(code: string): TramQuery | null {
    const r = runTramQuery(truth, code)
    return r.ok ? r.q : null
  }

  /** 寫進匯出腳本的指令紀錄：把這道指令換算成「車至少要慢幾秒」，下載後可以跟她當時查的門檻對帳（遊戲中不顯示） */
  function leaveOrderCode(plan: LeavePlan): string {
    const leave = LEAVE_AT[plan]
    return [
      `# 指令：${clockLabel(leave)} 離開柱子（從 22:00:00 起算第 ${leave} 秒）`,
      `leave_s <- ${leave}`,
      `at_spot <- leave_s + ${TRAM_PLAN.walkS}   # 柱子走到上車處 ${TRAM_PLAN.walkS} 秒`,
      `need_in_place <- at_spot - ${TRAM_PLAN.schedS}   # 表定 22:04:00 進站：要比車先站定，車至少得慢這麼多秒（0 以下＝準點也先到；同時到算先到）`,
      `need_door     <- need_in_place - ${TRAM_PLAN.dwellS}   # 只求關門前趕到：車門停 ${TRAM_PLAN.dwellS} 秒`,
      'c("先站定(秒)" = need_in_place, "先站定(分)" = need_in_place / 60, "關門前(秒)" = need_door)',
    ].join('\n')
  }

  /** 進站那一刻中欄的對帳卡。上半：她最後一次有效的查詢跟今晚這一班比（符號、門檻、判定都跟著那次查詢）。
      下半：她下的指令跟他實際到的時間。兩件事分開擺，R 的 TRUE／FALSE 不拿來當任務成敗。 */
  function arrivalSpot(plan: LeavePlan, q: TramQuery | null): RSpot {
    const a = arrivalFor(plan)
    const lateS = TRAM_PLAN.tonightDelayS
    const tonightMin = lateS / 60
    const sections: RSpot['sections'] = [
      {
        head: '妳的查詢 ・ 今晚這一班',
        lines: [
          { text: `今晚慢 ${lateS} 秒（${needText(tonightMin)} 分鐘）`, tone: 'key' },
          ...(q
            ? [
                { text: `妳查的是 ${q.strict ? '>' : '≥'} ${needText(q.need)} 分鐘，今晚${(q.strict ? tonightMin > q.need : tonightMin >= q.need) ? '符合' : '未符合'}`, tone: 'key' as const },
                { text: `過去 ${q.n} 天有 ${q.days} 天符合（${pct(q.share, 1)}）。今晚這一班不在那 ${q.n} 天裡。`, tone: 'dim' as const },
              ]
            : []),
        ],
      },
      {
        head: '妳的指令 ・ 他到了沒',
        lines: [
          { text: `${clockLabel(LEAVE_AT[plan])} 離開柱子，${clockLabel(a.atSpotS)} 走到販賣機` },
          { text: a.inPlace ? `車 ${clockLabel(a.tramS)} 進站，他早 ${a.leadS} 秒站定` : `車 ${clockLabel(a.tramS)} 進站，他還差 ${-a.leadS} 秒的路` },
        ],
      },
    ]
    return { title: `七號車進站 ・ ${clockLabel(a.tramS)}`, sections, foot: q ? 'R 印出的原始比較在「紀錄」，也會寫進匯出的腳本。' : undefined }
  }

  /** 七號車進站：兩道指令遇到同一個到站事件（今晚慢 18 秒），差別是那一刻奧斯卡走到哪裡。 */
  async function arrivalBeat(s: Seq) {
    const plan = eng.gsRef.current.leavePlan
    if (!plan) {
      audio.tramArrive()
      return null
    }
    const a = arrivalFor(plan)
    const lateS = TRAM_PLAN.tonightDelayS
    labRef.current.clearView()
    // 先預載到站那一張；車聲響起之前畫面留在原本的月台，不先露出電車、也不先顯示到站時間
    const loading = preloadArrival(a.inPlace)
    await s.wait(500)
    const art = await s.until(loading)
    const caption = a.inPlace ? `七號車進站時，奧斯卡已經等了 ${a.leadS} 秒。` : `車先到了。他還得走 ${-a.leadS} 秒，走到時只剩 ${a.doorLeftS} 秒。`
    if (!art) {
      // 新圖缺失或載入失敗：退回原圖與舊標記（先擺在出發前的位置，車聲響起再走到定位）
      setArriveView({ walked: plan === 'early' ? 1 : 0.35, caption: '', glow: false, art: false, inPlace: a.inPlace })
      patch({ panel: 'arrive' })
      await s.wait(300)
    }
    audio.tramArrive()
    setArriveView({ walked: a.walked, glow: true, caption, art, inPlace: a.inPlace })
    patch({ panel: 'arrive' })
    const q = labRef.current.hasVar('need_min') ? eng.gsRef.current.tramQuery : null
    // 原始的 TRUE／FALSE 照樣印進「紀錄」與匯出；畫面上這一刻改看整理過的對帳卡（查詢歸查詢，行動歸行動）
    labRef.current.exec(arrivalCode(clockLabel(a.tramS), lateS, q), '月台｜七號車進站', { keepResult: true })
    labRef.current.setSpot(arrivalSpot(plan, q))
    await s.wait(1500)
    await s.say(a.inPlace ? 'CH1_042A' : 'CH1_042B')
    // 離開進站畫面：對帳卡收掉，試跑編輯器、簡報與圖照常回來
    labRef.current.setSpot(null)
    return a
  }

  /** 逃脫實況：玩家點擊推進；背景靜默把同款向量更新寫進 Console 與 sp1_session.R，風險折線／安全條同步跳動。 */
  async function escapeStep(s: Seq, c: { title: string; classes: ('N' | 'R')[]; points: number[]; tag?: string }) {
    const from = eng.gsRef.current.exitP ?? truth.exit.p0
    const to = c.points[c.points.length - 1]
    setEscape({ title: c.title, classes: c.classes, from, to, tag: c.tag, applied: false })
    await s.until(new Promise<void>((res) => (escapeNext.current = res)))
    labRef.current.exec(exitUpdateCode(truth, c.tag ? `${c.title}（${c.tag}）` : c.title, c.classes), `出站實況｜${c.title}`)
    patch((g) => ({ exitP: to, exitHist: [...g.exitHist, ...c.points] }))
    setEscape((e) => (e ? { ...e, applied: true } : e))
    await s.wait(900)
  }

  // ================================================================ 月台：時鐘
  const assessing = phase === 'PLATFORM_ASSESS'
  const writingR = !!lab.task
  const fired = useRef({ r150: false, r180: false })
  const requestSeq = useRef<Seq | null>(null)
  /** 最後一條線索查完時思考餘裕幾乎用完：至少留一小段真實時間讓她拿這個結果指認，不然那條線索等於白查。
      這段時間裡時鐘停在截止前一格，過了才算逾時。standard 12 秒、relaxed 24 秒（真實時間）。 */
  const graceUntil = useRef(0)
  /** 保底期間還剩幾秒真實時間（向上取整）；null＝不在保底期間。到期只有一個時點：這裡歸零的同時把時鐘撥到截止 */
  const [graceLeft, setGraceLeft] = useState<number | null>(null)
  const graceOn = graceLeft !== null
  const grantGrace = useCallback(() => {
    const g = eng.gsRef.current
    const scale = g.timeMode === 'standard' ? truth.platform.think_scale : g.timeMode === 'relaxed' ? truth.platform.think_scale / 2 : 0
    if (scale === 0) return
    const ms = g.timeMode === 'relaxed' ? 24000 : 12000
    const leftMs = ((deadlineOf(g, truth.platform.deadline_s) - g.clockS) / scale) * 1000
    if (leftMs >= ms) return
    graceUntil.current = performance.now() + ms
    setGraceLeft(Math.ceil(ms / 1000))
  }, [eng.gsRef, truth])
  useEffect(() => {
    if (!graceOn) return
    const iv = window.setInterval(() => {
      const left = graceUntil.current - performance.now()
      if (left > 0) {
        setGraceLeft(Math.ceil(left / 1000))
        return
      }
      window.clearInterval(iv)
      graceUntil.current = 0
      const g = eng.gsRef.current
      // 到期：還沒指定就把時鐘撥到截止，逾時流程由下面那一個 effect 觸發（只會有一次）
      if (!g.designation && !g.timedOut) patch({ clockS: deadlineOf(g, truth.platform.deadline_s) })
      setGraceLeft(null)
    }, 200)
    return () => window.clearInterval(iv)
  }, [graceOn, eng.gsRef, patch, truth])
  useEffect(() => {
    if (!assessing) return
    fired.current = { r150: false, r180: false }
    graceUntil.current = 0
    setGraceLeft(null)
    return () => requestSeq.current?.abort()
  }, [assessing])

  useEffect(() => {
    if (!assessing) return
    let last = performance.now()
    const iv = window.setInterval(() => {
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      const g = eng.gsRef.current
      const scale = g.timeMode === 'standard' ? truth.platform.think_scale : g.timeMode === 'relaxed' ? truth.platform.think_scale / 2 : 0
      // 寫 R 時暫停現場時鐘（§5-1）
      if (g.busy || g.designation || g.timedOut || scale === 0 || labRef.current.task) return
      const dl = deadlineOf(g, truth.platform.deadline_s)
      // 保底時間內時鐘停在截止前一格
      const cap = now < graceUntil.current ? Math.max(g.clockS, dl - 0.05) : dl
      patch({ clockS: Math.min(cap, g.clockS + dt * scale) })
    }, 100)
    return () => window.clearInterval(iv)
  }, [assessing, eng.gsRef, patch, truth])

  const designate = useCallback(
    async (c: Cand | null, phrase?: string) => {
      const g = eng.gsRef.current
      // 已經指定或已經逾時就不再處理：保底到期與玩家最後一刻的點選只會有一個生效
      if (g.designation || g.timedOut) return
      graceUntil.current = 0
      setGraceLeft(null)
      requestSeq.current?.abort()
      setPendingDes(null)
      setPickConfirm(null)
      eng.clearChoice()
      if (labRef.current.task) {
        labRef.current.cancel(true) // 保險：系統代填尚未完成的 R 更新，腳本保持一致
        patch({ shownAcq: [...eng.gsRef.current.acquired] })
      }
      const acq = [...g.acquired]
      if (c === null) {
        patch({ designation: null, timedOut: true, designatedAcq: acq, previewEv: null, busy: false })
        const s = new Seq(eng)
        requestSeq.current = s
        try {
          await s.say(g.leavePlan === 'early' ? 'CH1_034A' : g.leavePlan === 'late' ? 'CH1_034B' : 'CH1_034')
          patch({ designation: null })
          go('LIFT_WRONG')
        } catch {
          /* aborted */
        }
        return
      }
      patch({ designation: c, designatedAcq: acq, previewEv: null })
      if (phrase) flashToast(`艾達：「${phrase}」`)
      labRef.current.record('月台｜指定', `# 指定：${CAND_SPOKEN[c]}（當下 ${pct(posteriorFor(truth, acq)[c], 1)}）\nnames(which.max(prob))`)
      const hasE4 = acq.includes('E4')
      const s = new Seq(eng)
      requestSeq.current = s
      try {
        await s.wait(900)
        if (c === 'B' && hasE4) {
          await s.say('CH1_035', 'CH1_036', 'CH1_037')
          setSecondScarf(true)
          await s.say('CH1_038')
        } else if (c === 'B') await s.say('CH1_039')
        else if (c === 'C') await s.say(hasE4 ? 'CH1_041' : 'CH1_040')
        else await s.say('CH1_042')
        go(c === GT_COURIER ? 'LIFT_OK' : 'LIFT_WRONG')
      } catch {
        /* aborted */
      }
    },
    [eng, patch, go, flashToast, truth],
  )

  // 時間事件：22:02:30 提醒、22:03:00 黃燈＋廣播、22:03:30 逾時（寫 R 時不觸發；不計時模式不強制逾時）
  const untimed = gs.timeMode === 'untimed'
  const atDeadline = gs.clockS >= deadline - 1e-6
  useEffect(() => {
    if (!assessing || gs.busy || gs.designation || gs.timedOut || writingR) return
    if (atDeadline) {
      if (!untimed && !graceOn) void designate(null)
      return
    }
    // 22:03:00 站務廣播（只有留到 22:03:30 的局聽得到；22:03 整離開的局這時已經動身）；離開柱子前一分鐘奧斯卡提醒一次
    if (gs.clockS >= 180 && deadline > 180 && !fired.current.r180) {
      fired.current.r180 = true
      fired.current.r150 = true
      patch({ signal: 'yellow' })
      if (!eng.speaking && !eng.awaiting) void say('CH1_033', { auto: true }).catch(() => undefined)
    } else if (gs.clockS >= deadline - 60 && !fired.current.r150) {
      fired.current.r150 = true
      if (!eng.speaking && !eng.awaiting) void say(gs.leavePlan ? 'CH1_032R' : 'CH1_032', { auto: true }).catch(() => undefined)
    }
  }, [assessing, gs.clockS, gs.busy, gs.designation, gs.timedOut, gs.leavePlan, writingR, atDeadline, deadline, untimed, graceOn, truth, designate, patch, say, eng.speaking, eng.awaiting])

  const tweenClock = (s: Seq, add: number, ms = 1300) =>
    new Promise<void>((resolve, reject) => {
      const start = eng.gsRef.current.clockS
      const t0 = performance.now()
      const step = () => {
        if (s.aborted) return reject(new Error('aborted'))
        const k = Math.min(1, (performance.now() - t0) / ms)
        patch({ clockS: start + add * k })
        if (k < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })

  /** 點線索卡：預覽時間成本（右側滑出確認鈕，不擠動版面）。 */
  const preview = useCallback(
    (ev: Ev) => {
      const g = eng.gsRef.current
      if (g.busy || g.designation || labRef.current.task || !canRequest(truth, ev, g.clockS, g.acquired, deadlineOf(g, truth.platform.deadline_s))) return
      patch({ previewEv: g.previewEv === ev ? null : ev })
      audio.uiTick()
    },
    [eng, patch, truth],
  )

  const request = useCallback(
    async (ev: Ev) => {
      const g = eng.gsRef.current
      if (g.busy || g.designation || labRef.current.task || !canRequest(truth, ev, g.clockS, g.acquired, deadlineOf(g, truth.platform.deadline_s))) return
      setPendingDes(null)
      setPickConfirm(null)
      eng.clearChoice()
      patch({ busy: true, previewEv: null })
      const s = new Seq(eng)
      requestSeq.current = s
      const cost = truth.platform.evidence[ev].cost_s
      const add = (e: Ev) => patch((x) => ({ acquired: [...x.acquired, e] }))
      try {
        if (ev === 'E2') {
          await s.say('CH1_021')
          await tweenClock(s, cost)
          add('E2')
          await s.say('CH1_022')
          if (eng.gsRef.current.acquired.includes('E3')) await s.say('CH1_023', 'CH1_031b')
        } else if (ev === 'E3') {
          await s.say('CH1_024', 'CH1_025')
          await tweenClock(s, cost)
          add('E3')
          await s.say('CH1_026')
          if (eng.gsRef.current.acquired.includes('E2')) await s.say('CH1_027', 'CH1_031b')
        } else {
          await s.say('CH1_028', 'CH1_029')
          const t = tweenClock(s, cost, 1800)
          await s.wait(500)
          audio.chipDrop(false)
          await t
          add('E4')
          // §6.3-2 高光線索：籌碼落地漣漪＋綠圍巾低頭特寫，點擊即刻收回進 R 更新
          await s.comic('chip_flash')
          await s.say('CH1_030')
          await s.comicEnd({ autoMs: 250 })
          await s.say('CH1_031R')
        }
        // 現場回報播完 → 才在 R 定義這條線索的倍率並更新（第一次 2–3 格；之後 which.max；閘口＋鞋子 → 相依陷阱）
        const acqNow = [...eng.gsRef.current.acquired]
        const key = evKey(acqNow)
        const prevKey = evKey(acqNow.filter((e) => e !== ev))
        const bought = acqNow.filter((e) => e !== 'E1').length
        const trap = (ev === 'E2' || ev === 'E3') && acqNow.includes('E2') && acqNow.includes('E3')
        const task = trap
          ? taskDependent(truth, ev, key, prevKey, acqNow.includes('E4'))
          : bought === 1
            ? taskFirstUpdate(truth, ev, key, prevKey)
            : taskOneClick(truth, ev, key)
        patch({ busy: false })
        await s.until(labRef.current.request(task))
        grantGrace()
        patch({ shownAcq: acqNow })
      } catch {
        patch({ busy: false })
      }
    },
    [eng, patch, truth, grantGrace],
  )

  /** 點月台上的人物：就地彈出精簡確認話術。 */
  const onPickPlatform = (c: Cand) => {
    const g = eng.gsRef.current
    if (g.busy || g.designation || labRef.current.task) return
    setPendingDes(c)
    patch({ previewEv: null })
    const post = posteriorFor(truth, g.shownAcq)
    const top = CANDS.reduce((a, x) => ((post[x] ?? 0) > (post[a] ?? 0) ? x : a), 'A' as Cand)
    const n = speakProb(post[c] ?? 0)
    const reason = designationReason(c, g.shownAcq, c === top)
    const name = CAND_SPOKEN[c]
    const who = CAND_WHO[c]
    const phrases = { A: `${who}，我${(post[c] ?? 0) < 0.5 ? '只' : ''}有${n}把握。`, B: `${who}，${reason}。`, C: `${who}，我${(post[c] ?? 0) < 0.5 ? '只' : ''}有${n}把握，你自己決定。` }
    audio.uiTick()
    setPickConfirm({
      c,
      title: `指定${name}（目前 ${pct(post[c], 1)}）：怎麼跟奧斯卡說？`,
      options: [
        { id: 'A', label: `〔只給結論〕「${phrases.A}」`, accent: true },
        { id: 'B', label: `〔給理由〕「${phrases.B}」` },
        { id: 'C', label: `〔交給他〕「${phrases.C}」` },
        { id: 'cancel', label: '— 再想一下' },
      ],
      onChoose: (id) => {
        setPickConfirm(null)
        if (id === 'cancel') {
          setPendingDes(null)
          return
        }
        void designate(c, phrases[id as 'A' | 'B' | 'C'])
      },
    })
  }
  useEffect(() => {
    if (!pickConfirm) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickConfirm(null)
        setPendingDes(null)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [pickConfirm])

  // ================================================================ 6B 真即時補救
  const remedy = useRemedy(phase === 'REMEDY_RT')

  // ================================================================ 數值（月台顯示 R 已解完的機率）
  const shown = phase === 'REMEDY_RT' || gs.plaque ? gs.acquired : gs.shownAcq
  const platformPost = useMemo(() => {
    if (shown.length === 0) return truth.platform.posteriors.NONE
    return posteriorFor(truth, shown, gs.excluded)
  }, [truth, shown, gs.excluded])
  const tagsFor = useCallback(
    (c: Cand) => shown.map((e) => OBS_TAG[e][truth.platform.evidence[e].obs[c]]),
    [shown, truth],
  )
  const tagsForLabel = useCallback((label: string) => (LABEL_TO_CAND[label] ? tagsFor(LABEL_TO_CAND[label]) : []), [tagsFor])

  // ================================================================ 單一焦點＋目標條
  const idleAssess = assessing && !gs.designation && !gs.timedOut && !gs.busy && !lab.task && !eng.choice
  const topP = Math.max(...CANDS.map((c) => platformPost[c] ?? 0))
  const focus: WorkstationFocus = memo || lab.task
    ? 'center'
    : phase === 'REMEDY_RT' || pickConfirm || exitStage === 'rules' || exitStage === 'judge' || escape
      ? 'left'
      : eng.choice
        ? phase === 'ROUTE_DECISION' ? 'left' : 'right'
        : idleAssess
          ? (gs.acquired.length <= 1 || topP < 0.85) && !atDeadline ? 'right' : 'left'
          : null
  const goal = memo
    ? '先看一眼提奧多的便條重點，確認後開始值班'
    : lab.task
      ? lab.task.goal
      : phase === 'WORKSTATION_BOOT'
        ? '工作站開機中'
        : phase === 'FIRST_CONTACT'
          ? gs.leavePlan
            ? '聽現場回報'
            : eng.choice
            ? '告訴奧斯卡幾點離開柱子（右欄），或回終端再查一次'
            : planStage >= 2
              ? '奧斯卡在等：他最晚幾點得離開柱子？'
              : '聽奧斯卡說他卡在哪裡'
        : phase === 'REMEDY_RT'
          ? '車門關上前：丟籌碼，或在左邊監視器直接點剩下的人下手'
          : pickConfirm
            ? '在左邊監視器選一句話告訴奧斯卡'
            : idleAssess
              ? atDeadline
                ? `${clockLabel(deadline)} 到了，他得走了：在左邊監視器點人物指定交貨人`
                : gs.acquired.length <= 1
                  ? '還有時間：先挑一條線索請求（右欄），或直接在左邊監視器點人物指定'
                  : topP >= 0.85
                    ? '把握夠了：在左邊監視器點人物指定交貨人'
                    : !(['E2', 'E3', 'E4'] as Ev[]).some((e) => canRequest(truth, e, gs.clockS, gs.acquired, deadline))
                      ? `剩下的時間查不了別的了：在左邊監視器點人物指定（${clockLabel(deadline)} 前）`
                    : `再查一條線索，或在左邊監視器點人物指定（${clockLabel(deadline)} 前）`
              : exitStage === 'rules'
                ? '撤離階段：看懂規則後按「開始監控」'
                : exitStage === 'judge'
                  ? '判讀左邊兩支監視器：同一個人連拍兩次，還是單次巧合？'
                  : phase === 'ROUTE_DECISION'
                    ? '被跟機率過五成就繞：選一條路'
                    : escape && !escape.applied
                      ? '逃脫實況：看完回報，按「下一段」推進'
                      : phase === 'CAFE_REVEAL'
                        ? '取得試用樣本：記憶卡＋籌碼牌背面徽記'
                        : isExit
                          ? '護送奧斯卡出站'
                          : '聽現場回報'

  const booting = phase === 'WORKSTATION_BOOT'
  const exitP = gs.exitP ?? truth.exit.p0
  const gridData = useMemo(() => {
    if (isPlatform && shown.length > 0) {
      return {
        probs: [platformPost.A ?? 0, platformPost.B ?? 0, platformPost.C ?? 0],
        labels: ['帽子', '綠圍巾', '灰風衣'],
        colors: ['#5E727F', '#3E6B53', '#7E7F85'],
        seed: 20261119,
        caption: '如果今晚這樣的月台重來 1,000 次，機率落點分布：',
      }
    }
    if (isExit && gs.seg1Class !== null) {
      return {
        probs: [exitP, 1 - exitP],
        labels: ['有人跟蹤', '沒被盯上'],
        colors: ['#8B3A35', '#3E6B53'],
        seed: 20261120,
        caption: '如果同樣的出站路口重演 1,000 次，被跟與安全的格數：',
      }
    }
    return null
  }, [isPlatform, isExit, shown.length, platformPost, gs.seg1Class, exitP])

  // ================================================================ 左欄內容（依階段）
  /** 七號車進站那一刻（兩道指令、答對／指錯／逾時／續玩都走這裡）：依他有沒有站定選 A82 或 A83；新圖用不了就退回原圖與舊標記 */
  const stamp = clockLabel(TRAM_PLAN.schedS + TRAM_PLAN.tonightDelayS)
  const arriveNode = (
    <div ref={monitorRef} className="relative min-h-0 flex-1">
      {arriveView?.art ? (
        <PlatformArrivalView inPlace={arriveView.inPlace} stamp={stamp} caption={arriveView.caption || undefined} onError={() => setArriveView((v) => (v ? { ...v, art: false } : v))} />
      ) : (
        <PlatformPlanView mode="arrive" walked={arriveView?.walked ?? 1} stamp={arriveView?.glow ? stamp : undefined} caption={arriveView?.caption || undefined} glow={!!arriveView?.glow} />
      )}
    </div>
  )
  let left: ReactNode
  if (gs.panel === 'arrive') {
    left = arriveNode
  } else if (phase === 'LIFT_OK' || phase === 'LIFT_WRONG' || phase === 'CAFE_REVEAL') {
    left = (
      <div ref={monitorRef} className="min-h-0 flex-1">
        <MotionPanel panel={gs.panel} />
      </div>
    )
  } else if (phase === 'EXIT_SEG1') {
    left = (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col gap-1.5">
        {exitStage === 'rules' ? (
          <RulesCard onStart={() => exitPick.current?.('start')} />
        ) : (
          <DualCams marked={activeCams.length > 0}>
            <div className="shrink-0 space-y-1" aria-label="雙鏡頭判讀">
              {exitStage === 'judge' ? (
                <>
                  <div className="text-[12px] text-[#8FA1AB]">CAM-01 與 CAM-02 拍到的，妳怎麼判讀？</div>
                  <button className="choice choice-accent !py-1.5" data-judge="R" onClick={() => exitPick.current?.('R')}>
                    同一個人連拍兩次<span className="ml-1 text-[#8FA1AB]">（重複目擊，風險 ×3.3 倍）</span>
                  </button>
                  <button className="choice !py-1.5" data-judge="S" onClick={() => exitPick.current?.('S')}>
                    當作單次巧合<span className="ml-1 text-[#8FA1AB]">（單次可疑，風險 ×1.4 倍）</span>
                  </button>
                </>
              ) : gs.seg1Class ? (
                <RiskBar p={exitP} label={`判讀：${truth.exit.class_label[gs.seg1Class]} ${lrText(EXIT_FRAC[gs.seg1Class])}`} />
              ) : (
                <div className="text-[12px] text-[#8FA1AB]">{activeCams.length ? '米洛切到兩支監視器……' : '奧斯卡沿樓梯往地面出口走。'}</div>
              )}
            </div>
          </DualCams>
        )}
      </div>
    )
  } else if (phase === 'ROUTE_DECISION') {
    left = (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col justify-center gap-1.5">
        <RouteMap lit={gs.routeLit} step={gs.pinStep} activeCams={activeCams} onRoute={eng.choice ? (r) => eng.choice?.resolve(r) : undefined} />
        <RiskBar p={exitP} label="目前被跟機率" />
      </div>
    )
  } else if (phase === 'EXIT_ARCADE' || phase === 'EXIT_HARBOR') {
    left = (
      <>
        <div ref={monitorRef} className="relative min-h-0 flex-1">
          {gs.panel ? (
            <MotionPanel panel={gs.panel} />
          ) : activeCams.includes('customs') ? (
            <CctvFeed src={ASSET.illustration('il_sp1_02_tram_lift')} crop={STAIRS_CROP} label="CAM-07 海關路口" baseTime="22:07" alert className="h-full w-full" />
          ) : (
            <div className="flex h-full items-center">
              <RouteMap lit={gs.routeLit} step={gs.pinStep} activeCams={activeCams} />
            </div>
          )}
        </div>
        <EscapeLive card={escape} p={exitP} onNext={() => escapeNext.current?.()} />
      </>
    )
  } else if (gs.panel === 'plan') {
    left = (
      <>
        <div ref={monitorRef} className="relative min-h-0 flex-[7]">
          <PlatformPlanView mode="plan" showSpot={planStage >= 1} />
        </div>
        {planStage >= 2 && <TramFacts picked={gs.leavePlan} />}
      </>
    )
  } else if (gs.panel === 'il_sp1_01_platform') {
    const remedyOn = phase === 'REMEDY_RT'
    const showProb = shown.length > 0
    const pick = assessing ? onPickPlatform : remedyOn ? remedy.pick : undefined
    const disabled = remedyOn ? !remedy.canAct : gs.busy || !!gs.designation || !!lab.task
    const target = remedyOn ? null : gs.designation ?? pendingDes
    left = (
      <>
        <div ref={monitorRef} className="relative min-h-0 flex-[7]">
          {platView === 'live' ? (
            <PlatformLive
              post={platformPost}
              excluded={gs.excluded}
              onPick={pick}
              disabled={disabled}
              pickLabel={remedyOn ? '下手' : '指定'}
              target={target}
              tagsFor={tagsFor}
              confirm={pickConfirm}
              secondScarf={secondScarf}
              showProb={showProb}
            />
          ) : (
            <div className="h-full overflow-y-auto">
              <PlatformMap post={platformPost} excluded={gs.excluded} signal={gs.signal} target={target} secondScarf={secondScarf} pickLabel={remedyOn ? '下手' : '指定'} disabled={disabled} onPick={pick} />
            </div>
          )}
          <div className="absolute right-1.5 top-1 z-20 flex" role="radiogroup" aria-label="左監視器檢視">
            {(
              [
                ['live', '實景'],
                ['blueprint', '平面藍圖'],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                role="radio"
                aria-checked={platView === v}
                data-platview={v}
                onClick={() => setPlatView(v)}
                className={`border px-1.5 py-px text-[10.5px] ${platView === v ? 'border-[#D6CEBE]/50 bg-[#283743] text-[#D6CEBE]' : 'border-[#2F404B] bg-[#111A22]/80 text-[#8FA1AB] hover:text-[#E4DFD4]'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {showProb && platView === 'live' && <CandidateStrip post={platformPost} excluded={gs.excluded} onPick={pick} disabled={disabled} pickLabel={remedyOn ? '下手' : '指定'} target={target} />}
        {shown.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-1 text-[11.5px]" aria-label="已取得線索" data-testid="clue-strip">
            <span className="text-[#8FA1AB]">已取得線索</span>
            {shown.map((e) => (
              <span key={e} className="file-tag !text-[11.5px]">
                <span className="mr-1 inline-block h-1.5 w-1.5 rotate-45 bg-[#6E9481]" />
                {EV_NATURAL[e]}
              </span>
            ))}
            {shown.includes('E2') && shown.includes('E3') && <span className="text-[#D0837B]">閘口＋鞋子相依</span>}
          </div>
        )}
      </>
    )
  } else {
    left = (
      <div ref={monitorRef} className="min-h-0 flex-1">
        <MotionPanel panel={gs.panel} />
      </div>
    )
  }

  const rightCompact = (assessing && !gs.designation && !gs.timedOut) || phase === 'REMEDY_RT' || !!eng.choice

  const clockNode =
    phase === 'REMEDY_RT' && remedy.total !== null ? (
      <RemedyClock remaining={gs.remedyRemaining ?? remedy.total} total={remedy.total} untimed={gs.timeMode === 'untimed'} />
    ) : gs.panel === 'arrive' && arriveView?.glow ? (
      <SceneClock label={clockLabel(TRAM_PLAN.schedS + TRAM_PLAN.tonightDelayS)} sub="七號車進站" progress={1} />
    ) : (phase === 'WORKSTATION_BOOT' || phase === 'FIRST_CONTACT') && !gs.leavePlan ? (
      <SceneClock label="21:59" sub="七號車表定 22:04 進站" />
    ) : isPlatform ? (
      <PlatformClock clockS={gs.clockS} deadline={deadline} preview={gs.previewEv ? truth.platform.evidence[gs.previewEv].cost_s : null} signal={gs.signal} grace={assessing && !gs.designation && !gs.timedOut ? graceLeft : null} />
    ) : (
      <SceneClock label={gs.arrival ?? (phase === 'CAFE_REVEAL' ? '22:14' : phase === 'EXIT_HARBOR' ? '22:07' : '22:05')} sub={phase === 'CAFE_REVEAL' ? '抵達咖啡館' : '出站護送'} />
    )

  const rightActions = (
    <>
      {assessing && !gs.designation && !gs.timedOut && !eng.choice && (
        <div className="space-y-1.5" aria-label="可請求的線索">
          <div className="font-serif-tc text-[11px] tracking-[0.18em] text-[#9EAAB2]">
            {atDeadline && untimed ? '時限已到：請在左邊監視器指定交貨人' : '可下達的前線行動'}
          </div>
          {REQUEST_CARDS.map((c) => {
            const got = gs.acquired.includes(c.ev)
            const ok = canRequest(truth, c.ev, gs.clockS, gs.acquired, deadline)
            const sel = gs.previewEv === c.ev
            const blocked = got || !ok || gs.busy || !!pendingDes || !!lab.task
            const paper = sel && !blocked
            return (
              <div key={c.ev} className="relative overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
                <button
                  data-request={c.ev}
                  disabled={blocked}
                  onClick={() => preview(c.ev)}
                  className={`block w-full px-2.5 py-1.5 text-left transition-all ${
                    paper ? 'paper-sheet pr-[92px]' : 'bg-[#161F28] text-[#DDD6C8] hover:bg-[#1D2834]'
                  } ${blocked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                >
                  <div className="flex items-baseline justify-between gap-1 text-[13px]">
                    <span className="font-serif-tc font-bold tracking-[0.06em]">
                      {paper && <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#7A2926] align-middle" />}
                      {EV_NATURAL[c.ev]}
                      <span className={`ml-1 font-sans text-[10px] font-normal ${paper ? 'text-[#5A534B]' : 'text-[#8E9BA3]'}`}>・{c.who}</span>
                    </span>
                    {!sel && (
                      <span className={`shrink-0 font-mono text-[10.5px] ${!got && !ok ? 'text-[#D0837B]' : 'text-[#8E9BA3]'}`}>{got ? '已取得' : !ok ? '逾時' : c.cost}</span>
                    )}
                  </div>
                  <div className={`mt-0.5 text-[10.5px] leading-snug ${paper ? 'text-[#3F464D]' : 'text-[#8E9BA3]'}`}>{c.desc}</div>
                </button>
                <AnimatePresence>
                  {paper && (
                    <motion.button
                      key="confirm"
                      initial={{ x: '100%' }}
                      animate={{ x: 0 }}
                      exit={{ x: '100%' }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      onClick={() => void request(c.ev)}
                      data-confirm={c.ev}
                      className="absolute inset-y-0 right-0 flex w-[86px] flex-col items-center justify-center bg-[#7A2926] text-[#F2ECE0] transition-colors hover:bg-[#91322F]"
                    >
                      <span className="font-serif-tc text-[12px] tracking-[0.08em]">確認 −{c.cost}</span>
                      <span className="font-mono text-[9.5px] text-[#E8CFCB]">→ {clockLabel(gs.clockS + truth.platform.evidence[c.ev].cost_s)}</span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      )}
      {phase === 'REMEDY_RT' && remedy.panel}
    </>
  )

  return (
    <WorkstationShell
      title={isExit ? '鐘樓站・出站撤離' : phase === 'CAFE_REVEAL' ? '打烊咖啡館' : '鐘樓站・3 號月台'}
      subtitle="十一月十九日"
      topCenter={eng.qa ? <QAPanel /> : undefined}
      onDeskClick={() => {
        if (booting) bootSkip.current?.()
      }}
      bootStage={gs.bootStage}
      booting={booting}
      focus={focus}
      writingR={writingR || (phase === 'FIRST_CONTACT' && !!lab.plot && !gs.panel)}
      left={left}
      goal={goal}
      goalAction={
        (isPlatform || isExit) ? (
          <button className="shrink-0 font-serif-tc text-[11.5px] tracking-[0.12em] text-[#8E9BA3] underline decoration-[#8E9BA3]/40 underline-offset-4 hover:text-[#F2ECE0]" onClick={() => setDetail(true)}>
            統計明細
          </button>
        ) : undefined
      }
      centerBeforeTerminal={
        <AnimatePresence>
          {memo && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="shrink-0 px-5 pb-3 shadow-[0_14px_34px_rgba(0,0,0,0.6)]"
              style={{ background: 'repeating-linear-gradient(#e2dccd 0 25px, #bfb7a6 25px 26px)', color: '#25303a', paddingTop: 26 }}
              data-testid="brief"
            >
              <div className="h-[26px] text-[11px] leading-[26px] tracking-[0.25em] text-[#5F463B]">提奧多的便條 — 三行重點</div>
              {MEMO.map(([k, v]) => (
                // 行高要能長：窄視窗或 Mac 的楷體-繁會讓第一行換行，固定 26px 時第二行會疊到下一行上。
                // 行距 26px 與橫線同距，換行後仍落在線上；值另成一欄，換行時對齊在標籤右邊。
                <div key={k} className="flex min-h-[26px] text-[15px] leading-[26px]" style={{ fontFamily: '"Kaiti TC","DFKai-SB","BiauKai","Noto Serif TC",serif' }}>
                  <span className="mr-2 shrink-0 text-[#6B2F2C]">{k}</span>
                  <span className="min-w-0">{v}</span>
                </div>
              ))}
              <div className="text-[11.5px] leading-[26px] text-[#3a4752]">提示：終端右上角可隨時切換「積木／挖空／自由」；完整便條按 Tab。</div>
              <div className="mt-2 flex justify-end">
                <button
                  className="bg-[#1E2730] px-4 py-1 font-serif-tc text-[13px] tracking-[0.2em] text-[#EFE9DC] shadow-sm transition-colors hover:bg-[#7A2926]"
                  onClick={() => memoDone.current?.()}
                  data-testid="brief-ok"
                >
                  確認，開始值班 ▸
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      }
      tagsForLabel={tagsForLabel}
      gridData={gridData}
      clock={clockNode}
      portraitCompact={rightCompact}
      statusNote={
        assessing && writingR ? (
          <div className="shrink-0 font-serif-tc text-[11px] tracking-[0.12em] text-[#8E9BA3]">寫程式時，現場時鐘會暫停</div>
        ) : assessing && graceOn && !gs.designation && !gs.timedOut ? (
          <div className="shrink-0 font-serif-tc text-[11.5px] tracking-[0.08em] text-[#D0837B]" data-testid="grace-note">現在指定，時間到就由奧斯卡選。</div>
        ) : phase === 'REMEDY_RT' && gs.leavePlan === 'late' && !arrivalFor('late').inPlace ? (
          <div className="shrink-0 font-serif-tc text-[11px] tracking-[0.08em] text-[#D0837B]" data-testid="remedy-late-note">他比車晚到 {-arrivalFor('late').leadS} 秒，車門開著的時間少了這一段</div>
        ) : undefined
      }
      toast={toast}
      rightActions={rightActions}
      dossierSteps={OP_STEPS}
      dossierIndex={stageIndexOf(phase)}
      dossierCompact={rightCompact}
      stageOverlay={
        <AnimatePresence>
          {exitStage === 'transition' && (
            <motion.div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0D141A]/92" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} data-testid="exit-transition">
              <motion.div className="absolute inset-x-0 top-0 bg-[#0D141A]" initial={{ height: 0 }} animate={{ height: '14%' }} transition={{ duration: 0.4 }} />
              <motion.div className="absolute inset-x-0 bottom-0 bg-[#0D141A]" initial={{ height: 0 }} animate={{ height: '14%' }} transition={{ duration: 0.4 }} />
              <div className="text-center">
                <div className="font-mono text-[15px] tracking-[0.4em] text-[#D6CEBE]">22:05</div>
                <div className="font-serif-tc mt-2 text-[30px] tracking-[0.3em] text-[#E4DFD4]">撤離階段：擺脫跟蹤</div>
                <div className="mx-auto mt-4 h-px w-12 bg-[#C89A5B]/60" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      }
      modal={detail ? <StatsDetail onClose={() => setDetail(false)} exit={isExit} shown={shown} excluded={gs.excluded} exitP={gs.exitP} /> : undefined}
    />
  )
}

// =============================================================================
// CH1 行動進度步驟（供共用 WorkstationShell 的 TacticalDossier 呈現）
// =============================================================================
const OP_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '回覆奧斯卡的問題' },
  { id: 1, code: '貳', label: '月台鎖定交貨人' },
  { id: 2, code: '參', label: '出站反跟監撤離' },
  { id: 3, code: '肆', label: '咖啡館檢視樣本' },
]

function stageIndexOf(phase: string): number {
  if (phase === 'WORKSTATION_BOOT' || phase === 'FIRST_CONTACT') return 0
  if (phase === 'PLATFORM_ASSESS' || phase === 'LIFT_OK' || phase === 'LIFT_WRONG' || phase === 'REMEDY_RT') return 1
  if (phase === 'EXIT_SEG1' || phase === 'ROUTE_DECISION' || phase === 'EXIT_ARCADE' || phase === 'EXIT_HARBOR') return 2
  return 3
}

// =============================================================================
// 出站：白話規則卡、風險安全條、逃脫實況卡
// =============================================================================
function RulesCard({ onStart }: { onStart: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-1 flex-col justify-center border border-[#2F404B] bg-[#111A22] px-6 py-5" data-testid="exit-rules">
      <div className="text-[11px] tracking-[0.35em] text-[#8FA1AB]">撤離簡報 ・ 22:05</div>
      <div className="font-serif-tc mt-3 space-y-2 text-[16px] leading-[1.75] text-[#E4DFD4]">
        <p>奧斯卡已得手。起始假設 <b className="font-bold text-[#D6CEBE]">25% 已被盯上</b>。</p>
        <p>經過每支監視器時，拍到同一個人 → 風險上升；沒拍到 → 風險下降。</p>
        <p>
          只要衝破 <b className="font-bold text-[#D0837B]">50% 警戒線</b>，就必須繞遠路。
        </p>
      </div>
      <RiskBar p={0.25} label="起點" className="mt-4" />
      <button className="r-run mt-5 self-start !px-5 !py-1.5 !font-sans !text-[14px]" onClick={onStart} data-testid="exit-start">
        開始監控 ▸
      </button>
    </motion.div>
  )
}

function RiskBar({ p, label, className = '' }: { p: number; label?: string; className?: string }) {
  const over = p >= 0.5
  return (
    <div className={`shrink-0 ${className}`} data-testid="risk-bar">
      <div className="mb-0.5 flex items-baseline justify-between text-[11.5px]">
        <span className="text-[#8FA1AB]">{label ?? '被跟機率'}</span>
        <span className={`font-mono text-[15px] tabular ${over ? 'text-[#D0837B]' : 'text-[#E4DFD4]'}`}>{pct(p, 1)}</span>
      </div>
      <div className="relative h-2.5 bg-[#202D38]">
        <motion.div className="absolute inset-y-0 left-0" style={{ background: over ? '#964641' : '#6E9481' }} initial={false} animate={{ width: `${p * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 16 }} />
        <div className="absolute -inset-y-1 left-1/2 w-0.5 bg-[#D0837B]" />
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-[#8FA1AB]">
        <span>安全</span>
        <span className="text-[#D0837B]">50% 警戒線</span>
        <span>被盯上</span>
      </div>
    </div>
  )
}

function EscapeLive({ card, p, onNext }: { card: EscapeCard | null; p: number; onNext: () => void }) {
  return (
    <div className="shrink-0 border border-[#2F404B] bg-[#111A22] p-2" data-testid="escape-live">
      <AnimatePresence mode="wait">
        {card ? (
          <motion.div key={card.title} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="flex items-baseline gap-2">
              <span className="text-[10.5px] tracking-[0.3em] text-[#8FA1AB]">逃脫實況</span>
              {card.tag && <span className="bg-[#6B2F2C] px-1 text-[10.5px] text-[#E4DFD4]">{card.tag}</span>}
            </div>
            <div className="mt-0.5 text-[14px] text-[#E4DFD4]">{card.title}</div>
            <div className="text-[11.5px] text-[#8FA1AB]">
              {card.classes.map((c) => (c === 'N' ? `無異常 ${lrText('4/7')}` : `重複目擊 ${lrText('10/3')}`)).join(' → ')}
              <span className="ml-1.5 font-mono">
                {pct(card.from, 1)} → {pct(card.to, 1)}
              </span>
            </div>
          </motion.div>
        ) : (
          <motion.div key="none" className="text-[12px] text-[#8FA1AB]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            聽現場回報……
          </motion.div>
        )}
      </AnimatePresence>
      <div className="mt-1.5 flex items-end gap-2">
        <RiskBar p={p} className="flex-1" />
        {card && !card.applied && (
          <button className="r-run shrink-0 !font-sans !text-[13px]" onClick={onNext} data-testid="escape-next">
            下一段 ▸
          </button>
        )}
      </div>
    </div>
  )
}

// =============================================================================
// 6B 補救控制器（BUILD_SPEC §3.3；與 sp1_model.remedy_run 同一套時間帳）
// =============================================================================
type RAction = { kind: 'chip' | 'pick' | 'probe' | 'oscarPick'; target?: Cand; end: number }

function useRemedy(active: boolean) {
  const eng = useEngine()
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const { truth, patch, go } = eng
  const R = truth.remedy
  const st = useRef<{ remaining: number; action: RAction | null; locked: boolean; done: boolean; started: boolean; untimed: boolean }>({
    remaining: R.total_s,
    action: null,
    locked: false,
    done: false,
    started: false,
    untimed: false,
  })
  const [, force] = useState(0)
  const [total, setTotal] = useState<number | null>(null)
  const rerender = () => force((x) => x + 1)
  const seqRef = useRef<Seq | null>(null)

  const sayFree = (id: string) => void eng.say(id, { auto: true }).catch(() => undefined)

  const finish = useCallback(
    async (by: 'player' | 'oscar') => {
      const s = st.current
      s.done = true
      s.locked = true
      patch({ plaque: true, remedyBy: by })
      labRef.current.record('車門口補救｜籌碼牌到手', `# 籌碼牌到手（${by === 'player' ? '艾達指揮下手' : '奧斯卡自行接手'}）\nround(prob, 3)`)
      audio.doorBeeps()
      rerender()
      const q = new Seq(eng)
      seqRef.current = q
      try {
        if (by === 'player') {
          await q.wait(1200)
          await q.sayAuto('CH1_054')
        } else {
          await q.wait(400)
          await q.sayAuto('CH1_055')
        }
        await q.wait(600)
        go('EXIT_SEG1')
      } catch {
        /* aborted */
      }
    },
    [eng, go, patch],
  )

  const startAction = useCallback((a: RAction) => {
    const s = st.current
    s.action = a
    rerender()
    if (s.untimed) {
      window.setTimeout(() => {
        if (!st.current.action || st.current.action !== a) return
        st.current.remaining = a.end
        patch({ remedyRemaining: a.end })
        complete(a)
      }, 1400)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const takeover = useCallback(
    (reason: 'timeout' | 'second_wrong') => {
      const s = st.current
      s.locked = true
      if (reason === 'timeout') sayFree('CH1_052')
      const g = eng.gsRef.current
      const twoLeft = CANDS.filter((c) => !g.excluded.includes(c)).length === 2
      if (!g.acquired.includes('E4') && twoLeft && s.remaining >= R.auto_takeover_at_s - 1e-9) {
        startAction({ kind: 'probe', end: Math.max(0, s.remaining - R.probe_s) })
        window.setTimeout(() => audio.chipDrop(true), s.untimed ? 400 : 1500)
      } else {
        startAction({ kind: 'oscarPick', target: 'B', end: Math.max(0, s.remaining - R.pick_s) })
        window.setTimeout(() => sayFree('CH1_053'), 600)
      }
      rerender()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eng, startAction, R],
  )

  const complete = useCallback(
    (a: RAction) => {
      const s = st.current
      s.action = null
      s.remaining = a.end
      patch({ remedyRemaining: a.end })
      if (a.kind === 'chip' || a.kind === 'probe') {
        patch((g) => ({ acquired: g.acquired.includes('E4') ? g.acquired : [...g.acquired, 'E4'] }))
        // 用 exec() 同步刷新中欄圖表（不只是寫進腳本）
        labRef.current.exec(remedyChipNote(truth), a.kind === 'chip' ? '車門口補救｜丟籌碼' : '車門口補救｜奧斯卡落地試探')
        sayFree('CH1_049')
        if (a.kind === 'probe') {
          startAction({ kind: 'oscarPick', target: 'B', end: Math.max(0, s.remaining - R.pick_s) })
          sayFree('CH1_053')
        }
      } else if (a.kind === 'pick') {
        if (a.target === GT_COURIER) void finish('player')
        else {
          patch((g) => ({ excluded: [...g.excluded, a.target!] }))
          labRef.current.exec(remedyNote(truth, a.target!), '車門口補救｜排除')
          sayFree(a.target === 'A' ? 'CH1_050' : 'CH1_051')
          takeover('second_wrong')
        }
      } else if (a.kind === 'oscarPick') {
        void finish('oscar')
      }
      rerender()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [finish, patch, R, truth],
  )

  // 啟動與即時倒數
  useEffect(() => {
    if (!active) return
    const mode = eng.gsRef.current.timeMode
    // 留到 22:03:30 才走、車又沒慢到半分鐘：他到上車處時車門已經開了一會兒，補救的時間少掉這一段
    const plan = eng.gsRef.current.leavePlan
    const lateBy = plan === 'late' ? Math.max(0, -arrivalFor('late').leadS) : 0
    const tot = (mode === 'relaxed' ? R.accessible_total_s : R.total_s) - lateBy
    st.current = { remaining: tot, action: null, locked: false, done: false, started: true, untimed: mode === 'untimed' }
    setTotal(tot)
    patch({ remedyRemaining: tot, remedyTotal: tot })
    if (st.current.untimed) return () => seqRef.current?.abort()
    let last = performance.now()
    let raf = 0
    const loop = () => {
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      const s = st.current
      if (!s.done) {
        s.remaining = Math.max(0, s.remaining - dt)
        if (s.action && s.remaining <= s.action.end + 1e-9) complete(s.action)
        else if (!s.action && !s.done && !s.locked && s.remaining <= R.auto_takeover_at_s) {
          s.remaining = R.auto_takeover_at_s
          takeover('timeout')
        }
        patch({ remedyRemaining: s.remaining })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      seqRef.current?.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const s = st.current
  const g = eng.gsRef.current
  const canAct = active && !s.locked && !s.action && !s.done && s.remaining >= R.player_action_min_s - 1e-9
  const hasE4 = g.acquired.includes('E4')

  const pick = (c: Cand) => {
    if (!canAct || g.excluded.includes(c)) return
    if (c === GT_COURIER) sayFree('CH1_053')
    startAction({ kind: 'pick', target: c, end: st.current.remaining - R.pick_s })
  }
  const chip = () => {
    if (!canAct || hasE4) return
    sayFree('CH1_048')
    startAction({ kind: 'chip', end: st.current.remaining - R.chip_s })
    window.setTimeout(() => audio.chipDrop(true), s.untimed ? 400 : 1800)
  }

  const statusText = s.done
    ? '已取得籌碼牌'
    : s.action
      ? { chip: '車門口丟籌碼中…（6 秒）', pick: `下手 ${CAND_LABEL[s.action.target ?? 'B']}…（6 秒）`, probe: '奧斯卡順手落地試探…（4 秒）', oscarPick: '奧斯卡下手綠圍巾…（6 秒）' }[s.action.kind]
      : s.locked
        ? '奧斯卡接管中'
        : s.remaining < R.player_action_min_s
          ? '剩不到 12 秒：玩家動作停用，奧斯卡就位中'
          : '真即時：選一個動作'

  const panel = (
    <div className="space-y-1.5" aria-label="車門口補救">
      <div className="text-[13px] text-[#D0837B]">{statusText}</div>
      {!hasE4 && (
        <button className="choice choice-accent" data-remedy="chip" disabled={!canAct} onClick={chip}>
          <div>「在車門口丟籌碼！」</div>
          <div className="text-[11px] text-[#8FA1AB]">耗時 6 秒；剩 &lt; 12 秒停用</div>
        </button>
      )}
      <div className="text-[11px] text-[#8FA1AB]">或在左邊監視器，直接點剩下的人「下手」（耗時 6 秒）。</div>
      {s.untimed && !s.done && (
        <button className="choice" disabled={s.locked || !!s.action} onClick={() => takeover('timeout')}>
          ［交給奧斯卡：容我自己來］
        </button>
      )}
    </div>
  )

  return { canAct, pick, panel, total }
}

// =============================================================================
// QA 面板（?qa=1）：置於頂欄中央，不遮蓋圖表角落
// =============================================================================
function QAPanel() {
  const { gs, patch } = useEngine()
  const cap = gs.leavePlan ? LEAVE_AT[gs.leavePlan] : 210
  const bump = (d: number) => patch((g: GS) => ({ clockS: Math.min(g.clockS + d, cap) }))
  return (
    <div className="pointer-events-auto flex items-center gap-1 border border-[#4B616E] bg-[#17222C]/95 px-1.5 py-0.5 text-[10.5px]" data-testid="qa-panel">
      <span className="text-[#D6CEBE]">QA</span>
      <span className="font-mono">{gs.phase}</span>
      <button className="btn !py-0 !text-[10.5px]" onClick={() => bump(30)}>時鐘 +30s</button>
      <button className="btn !py-0 !text-[10.5px]" onClick={() => patch({ clockS: cap - 5 })}>→ 截止前 5 秒</button>
      <button className="btn !py-0 !text-[10.5px]" onClick={() => patch({ clockS: cap - 65 })}>→ 截止前 65 秒</button>
    </div>
  )
}
