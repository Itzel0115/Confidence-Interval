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
import { ChoiceArea, OscarPortrait, PlatformClock, RemedyClock, SPEAKER_ZH, SceneClock, Subtitles } from '../components/Comms'
import { ASSET } from '../components/Media'
import { CandidateStrip, DualCams, MotionPanel, PlatformLive, PlatformMap, RouteMap } from '../components/Field'
import type { PickConfirm } from '../components/Field'
import { TopBar } from '../components/TopBar'
import { Seq, useEngine, useSequence } from '../engine'
import type { GS } from '../engine'
import type { Cand, Ev } from '../data/types'
import { CANDS, CAND_LABEL, CAND_SPOKEN, GT_COURIER, canRequest, clockLabel, evKey, followSequence, pct, posteriorFor, speakProb } from '../logic/sp1'
import { RTerminal } from '../rlab/RTerminal'
import { useRLab } from '../rlab/RLab'
import {
  BASELINE_BRIEF, EV_NATURAL, EXIT_FRAC, exitUpdateCode, lrText, platformBaseline, remedyChipNote, remedyNote, taskDependent, taskExitRisk, taskFirstUpdate, taskOneClick, taskTram,
} from '../rlab/tasks'
import type { RTask } from '../rlab/tasks'

const PLATFORM_PHASES = ['WORKSTATION_BOOT', 'FIRST_CONTACT', 'PLATFORM_ASSESS', 'LIFT_OK', 'LIFT_WRONG', 'REMEDY_RT']
const EXIT_PHASES = ['EXIT_SEG1', 'ROUTE_DECISION', 'EXIT_ARCADE', 'EXIT_HARBOR']
const COLS_STORY = '44fr 34fr 22fr'
const COLS_WRITE = '30fr 48fr 22fr'

const REQUEST_CARDS: { ev: Ev; who: string; cost: string; desc: ReactNode }[] = [
  { ev: 'E2', who: '米洛', cost: '1:00', desc: '調港區側進站畫面——判斷他們是不是從賭場那頭下班過來的' },
  { ev: 'E3', who: '奧斯卡', cost: '1:00', desc: '近看三人的鞋款——站整晚的軟底黑鞋，同樣指向賭場一帶的從業人員' },
  { ev: 'E4', who: '奧斯卡', cost: '1:30', desc: '假裝在三人中間掉一枚籌碼——職業習慣會讓發牌員本能看過去（須靠得很近）' },
]

const MEMO = [
  ['目標', '賭場交貨人（暗號：拿摺三折的報紙——但月台有三人拿著）'],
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
const LABEL_TO_CAND: Record<string, Cand> = { 帽子: 'A', 綠圍巾: 'B', 灰風衣: 'C' }

type Focus = 'left' | 'center' | 'right' | null
interface EscapeCard {
  title: string
  classes: ('N' | 'R')[]
  from: number
  to: number
  tag?: string
  applied: boolean
}

function Column({ on, focus, children, label, locate, className = '' }: { on: boolean; focus: boolean; children: ReactNode; label: string; locate: boolean; className?: string }) {
  return (
    <motion.section
      aria-label={label}
      className={`ws-panel relative flex min-h-0 min-w-0 flex-col gap-2.5 overflow-hidden px-0.5 py-0.5 transition-colors ${focus ? 'col-focus-line' : ''} ${className}`}
      animate={{ opacity: on ? 1 : 0.06, filter: on ? 'brightness(1)' : 'brightness(0.3)' }}
      transition={{ duration: 0.35 }}
    >
      {children}
      <AnimatePresence>
        {locate && (
          <motion.div
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#111A22]/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="border-y border-[#D6CEBE]/30 px-6 py-2 text-center">
              <div className="font-serif-tc text-[22px] tracking-[0.5em] text-[#E4DFD4]">{label}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  )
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
  if (r.length === 0) return isTop ? '數字站在他那邊' : '我有我的理由'
  return r.slice(0, 2).join('，')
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
          patch({ bootStage: 4 })
          await s.say('CH1_013', 'CH1_014', 'CH1_015', 'CH1_015b')
          await runTask(s, taskTram(truth)) // R 實作 1
          await s.ask([{ id: 'reply', label: '回覆奧斯卡 ▸', sub: `誤點 ${truth.tram_log.summary.late_count} 次・準點率 ${pct(truth.tram_log.summary.ontime_rate, 1)}`, accent: true }], '看完圖了嗎？')
          await s.say('CH1_016', 'CH1_017', 'CH1_018')
          patch({ panel: 'il_sp1_01_platform' })
          // §6.3-1 首度鎖定三人：全月台展開，隨奧斯卡點名依序斜切彈出 3 個特寫小格
          await s.comic('platform_lock')
          await s.say('CH1_019')
          eng.comicStep(1)
          await s.say('CH1_020')
          await s.comicEnd()
          patch({ acquired: ['E1'], shownAcq: ['E1'] })
          labRef.current.clearView()
          labRef.current.setBrief(BASELINE_BRIEF)
          labRef.current.exec(platformBaseline(), 'R 實作 2｜月台起點：只看口袋')
          await s.say('CH1_020b')
          go('PLATFORM_ASSESS')
          return
        }
        case 'LIFT_OK': {
          patch({ panel: 'il_sp1_02_tram_lift' })
          await s.comic('lift_ok')
          audio.tramArrive()
          await s.wait(1800)
          audio.doorPneumatic()
          await s.say('CH1_043')
          audio.doorBeeps()
          patch({ plaque: true })
          labRef.current.record('月台｜籌碼牌到手', '# 第一次就指定正確：籌碼牌到手\nround(prob, 3)')
          await s.say('CH1_044', 'CH1_045')
          await s.comicEnd()
          await s.wait(400)
          go('EXIT_SEG1')
          return
        }
        case 'LIFT_WRONG': {
          const first = g().designation ?? 'C'
          patch({ panel: 'il_sp1_02_tram_lift', wrongFirst: true })
          await s.comic('lift_wrong')
          audio.tramArrive()
          await s.wait(1200)
          audio.doorPneumatic()
          await s.say(first === 'A' ? 'CH1_047' : 'CH1_046')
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
          const r = (await s.ask(
            [
              { id: 'arcade', label: '［繞道：舊城閘口 — 拱廊（多 3 分鐘）］', sub: `「${n}。走你的後門。」` },
              { id: 'harbor', label: '［照原路：港區閘口 — 海關路］', sub: `「${n}。照原路，快。」` },
              { id: 'oscar', label: '［交給奧斯卡決定］', sub: `「${n}。你決定。」` },
            ],
            `被跟機率 ${pct(p, 1)}（警戒線 50%）——也可以直接點左邊路網`,
          )) as 'arcade' | 'harbor' | 'oscar'
          flashToast(`艾達：「${n}。${r === 'arcade' ? '走你的後門' : r === 'harbor' ? '照原路，快' : '你決定'}。」`)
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
          await escapeStep(s, { title: '回報：拱廊——無人', classes: ['N'], points: [seq[1]] })
          patch({ pinStep: 3 })
          for (let i = 0; i < 4; i++) {
            audio.footstep(true)
            await s.wait(380)
          }
          await s.say('CH1_069')
          await escapeStep(s, { title: '回報：員工走廊——無人', classes: ['N'], points: [seq[2]] })
          await s.say('CH1_070', 'CH1_070b', 'CH1_070c')
          patch({ pinStep: 4, arrival: '22:14', panel: 'il_sp1_04_plaque_reveal' })
          audio.setRain('indoor')
          await s.say('CH1_071', cautious ? 'CH1_072b' : 'CH1_072', 'CH1_073', 'CH1_074')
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
          await escapeStep(s, { title: '回報：海關路口——同一個大個子', classes: ['R'], points: [seq[1]], tag: '計畫外' })
          patch({ offPlan: true })
          await s.say('CH1_076', 'CH1_077')
          await s.ask([{ id: 'go', label: '［緊急指令：搭 11 號車，20 秒後下車］', accent: true }], '前面路口，十一號車。')
          patch({ pinStep: 3 })
          audio.tramArrive()
          await s.say('CH1_078')
          await s.ask([{ id: 'now', label: '［現在！］', accent: true }], '他一腳在車上——等車門要關的那一刻。')
          audio.doorBeeps()
          await s.say('CH1_079', 'CH1_080')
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
  useEffect(() => {
    if (!assessing) return
    fired.current = { r150: false, r180: false }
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
      patch({ clockS: Math.min(truth.platform.deadline_s, g.clockS + dt * scale) })
    }, 100)
    return () => window.clearInterval(iv)
  }, [assessing, eng.gsRef, patch, truth])

  const designate = useCallback(
    async (c: Cand | null, phrase?: string) => {
      const g = eng.gsRef.current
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
          await s.say('CH1_034')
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
  const atDeadline = gs.clockS >= truth.platform.deadline_s - 1e-6
  useEffect(() => {
    if (!assessing || gs.busy || gs.designation || gs.timedOut || writingR) return
    if (atDeadline) {
      if (!untimed) void designate(null)
      return
    }
    if (gs.clockS >= 180 && !fired.current.r180) {
      fired.current.r180 = true
      fired.current.r150 = true
      patch({ signal: 'yellow' })
      if (!eng.speaking && !eng.awaiting) void say('CH1_033', { auto: true }).catch(() => undefined)
    } else if (gs.clockS >= 150 && !fired.current.r150) {
      fired.current.r150 = true
      if (!eng.speaking && !eng.awaiting) void say('CH1_032', { auto: true }).catch(() => undefined)
    }
  }, [assessing, gs.clockS, gs.busy, gs.designation, gs.timedOut, writingR, atDeadline, untimed, truth, designate, patch, say, eng.speaking, eng.awaiting])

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
      if (g.busy || g.designation || labRef.current.task || !canRequest(truth, ev, g.clockS, g.acquired)) return
      patch({ previewEv: g.previewEv === ev ? null : ev })
      audio.uiTick()
    },
    [eng, patch, truth],
  )

  const request = useCallback(
    async (ev: Ev) => {
      const g = eng.gsRef.current
      if (g.busy || g.designation || labRef.current.task || !canRequest(truth, ev, g.clockS, g.acquired)) return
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
          await s.say('CH1_031')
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
        patch({ shownAcq: acqNow })
      } catch {
        patch({ busy: false })
      }
    },
    [eng, patch, truth],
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
    const phrases = { A: `${name}。${n}。`, B: `${name}。${reason}。`, C: `${name}${n}。你的手。` }
    audio.uiTick()
    setPickConfirm({
      c,
      title: `指定${name}（目前 ${pct(post[c], 1)}）——怎麼跟奧斯卡說？`,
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
  const focus: Focus = memo || lab.task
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
        : phase === 'REMEDY_RT'
          ? '車門關上前：丟籌碼，或在左邊監視器直接點剩下的人下手'
          : pickConfirm
            ? '在左邊監視器選一句話告訴奧斯卡'
            : idleAssess
              ? atDeadline
                ? '時間已到 22:03:30——請在左邊監視器點人物指定交貨人'
                : gs.acquired.length <= 1
                  ? '還有時間：先挑一條線索請求（右欄），或直接在左邊監視器點人物指定'
                  : topP >= 0.85
                    ? '把握夠了：在左邊監視器點人物指定交貨人'
                    : '再查一條線索，或在左邊監視器點人物指定（22:03:30 前）'
              : exitStage === 'rules'
                ? '撤離階段：看懂規則後按「開始監控」'
                : exitStage === 'judge'
                  ? '判讀左邊兩支監視器：同一個人連拍兩次，還是單次巧合？'
                  : phase === 'ROUTE_DECISION'
                    ? '被跟機率過五成就繞——選一條路'
                    : escape && !escape.applied
                      ? '逃脫實況：看完回報，按「下一段」推進'
                      : phase === 'CAFE_REVEAL'
                        ? '取得試用樣本：記憶卡＋籌碼牌背面徽記'
                        : isExit
                          ? '護送奧斯卡出站'
                          : '聽現場回報'

  const booting = phase === 'WORKSTATION_BOOT'
  const cols = writingR ? COLS_WRITE : COLS_STORY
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
  let left: ReactNode
  if (phase === 'LIFT_OK' || phase === 'LIFT_WRONG' || phase === 'CAFE_REVEAL') {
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
          <DualCams>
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

  return (
    <div
      className="desk-surface flex h-screen flex-col overflow-hidden"
      onClick={() => {
        if (booting) bootSkip.current?.()
      }}
    >
      <TopBar
        title={isExit ? '鐘樓站・出站撤離' : phase === 'CAFE_REVEAL' ? '打烊咖啡館' : '鐘樓站・三號月台'}
        subtitle="十一月十九日"
        center={eng.qa ? <QAPanel /> : undefined}
      />
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          className="grid min-h-0 flex-1 gap-4 px-5 pb-2.5 pt-1"
          style={{ gridTemplateColumns: cols, transition: 'grid-template-columns 0.55s cubic-bezier(0.22,1,0.36,1)' }}
          data-testid="ws-grid"
          data-cols={cols}
        >
          {/* ------------------------------------------------ 左：沉入暗桌的監視器與嫌疑人便籤 */}
          <Column on={gs.bootStage >= 1} focus={focus === 'left'} label="現場情報" locate={booting && gs.bootStage === 1}>
            {left}
          </Column>

          {/* ------------------------------------------------ 中：老式墨黑終端與陳舊製圖紙 */}
          <Column on={gs.bootStage >= 2} focus={focus === 'center'} label="R 分析終端" locate={booting && gs.bootStage === 2}>
            <div className="flex shrink-0 items-baseline gap-2 pb-0.5">
              <div className="min-w-0 flex-1 truncate font-serif-tc text-[13.5px] tracking-[0.06em] text-[#E5DDD0]" data-testid="goal-bar" title={goal}>
                {goal}
              </div>
              {(isPlatform || isExit) && (
                <button className="shrink-0 font-serif-tc text-[11.5px] tracking-[0.12em] text-[#8E9BA3] underline decoration-[#8E9BA3]/40 underline-offset-4 hover:text-[#F2ECE0]" onClick={() => setDetail(true)}>
                  統計明細
                </button>
              )}
            </div>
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
                    <div key={k} className="h-[26px] text-[15px] leading-[26px]" style={{ fontFamily: '"Kaiti TC","DFKai-SB","BiauKai","Noto Serif TC",serif' }}>
                      <span className="mr-2 text-[#6B2F2C]">{k}</span>
                      {v}
                    </div>
                  ))}
                  <div className="mt-2 text-[11.5px] leading-snug text-[#3a4752]">提示：終端右上角可隨時切換「積木／挖空／自由」；完整便條按 Tab。</div>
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
            <RTerminal lit={focus === 'center'} tagsFor={tagsForLabel} gridData={gridData} />
          </Column>

          {/* ------------------------------------------------ 右：頂部全寬時計 → 獨立全寬奧斯卡相紙肖像 → 前線行動與收發 */}
          <Column on={gs.bootStage >= 3} focus={focus === 'right'} label="無線電通訊" locate={booting && gs.bootStage === 3}>
            {phase === 'REMEDY_RT' && remedy.total !== null ? (
              <RemedyClock remaining={gs.remedyRemaining ?? remedy.total} total={remedy.total} untimed={gs.timeMode === 'untimed'} />
            ) : isPlatform ? (
              <PlatformClock clockS={gs.clockS} deadline={truth.platform.deadline_s} preview={gs.previewEv ? truth.platform.evidence[gs.previewEv].cost_s : null} signal={gs.signal} />
            ) : (
              <SceneClock label={phase === 'CAFE_REVEAL' ? gs.arrival ?? '22:14' : '22:05'} sub={phase === 'CAFE_REVEAL' ? '抵達咖啡館' : '出站護送'} />
            )}
            <OscarPortrait compact={(assessing && !gs.designation && !gs.timedOut) || phase === 'REMEDY_RT' || !!eng.choice} />
            {assessing && writingR && <div className="shrink-0 font-serif-tc text-[11px] tracking-[0.12em] text-[#8E9BA3]">寫程式時，現場時鐘會暫停</div>}
            <AnimatePresence>
              {toast && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="shrink-0 bg-[#1B2631] px-2.5 py-1 text-[12px] text-[#E5DDD0] shadow-md">
                  {toast}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              <ChoiceArea>
                {assessing && !gs.designation && !gs.timedOut && !eng.choice && (
                  <div className="space-y-1.5" aria-label="可請求的線索">
                    <div className="font-serif-tc text-[11px] tracking-[0.18em] text-[#9EAAB2]">
                      {atDeadline && untimed ? '時限已到：請在左邊監視器指定交貨人' : '可下達的前線行動'}
                    </div>
                    {REQUEST_CARDS.map((c) => {
                      const got = gs.acquired.includes(c.ev)
                      const ok = canRequest(truth, c.ev, gs.clockS, gs.acquired)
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
              </ChoiceArea>
              <TacticalDossier
                phase={phase}
                compact={(assessing && !gs.designation && !gs.timedOut) || phase === 'REMEDY_RT' || !!eng.choice}
              />
            </div>
          </Column>
        </div>

        {/* ------------------------------------------------ C2 專屬底部電影寬銀幕字幕帶（獨立佔位 74px，0% 遮擋任何按鈕或圖紙！） */}
        <div
          className="relative h-[74px] shrink-0"
          style={{ background: 'linear-gradient(180deg, rgba(9,14,19,0.55) 0%, #070B10 100%)' }}
          data-testid="ws-subtitles"
        >
          <Subtitles variant="cinema" idleText={goal} />
        </div>

        {/* ------------------------------------------------ 出站喘息轉場卡（1.5s 黑邊） */}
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
      </div>
      {detail && <StatsDetail onClose={() => setDetail(false)} exit={isExit} shown={shown} excluded={gs.excluded} exitP={gs.exitP} />}
    </div>
  )
}

// =============================================================================
// 右欄：前線戰術進度＋最近無線電收發速記（消滅右欄空洞感，兼顧諜報監聽沉浸感）
// =============================================================================
const OP_STEPS = [
  { id: 0, code: '壹', label: '核對列車準點' },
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

function TacticalDossier({ phase, compact }: { phase: string; compact: boolean }) {
  const { transcript, setLogOpen } = useEngine()
  const idx = stageIndexOf(phase)
  const recent = transcript.slice(-3)
  return (
    <div className="mt-auto flex flex-col gap-3 pt-1" data-testid="tactical-dossier">
      <div className="bg-[#111820]/85 px-3 py-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
        <div className="mb-1.5 flex items-baseline justify-between font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">
          <span>行動進度</span>
          <span className="font-mono text-[10.5px] text-[#C8A679]">{idx + 1} / 4</span>
        </div>
        <div className={compact ? 'grid grid-cols-2 gap-x-2 gap-y-1' : 'space-y-1.5'}>
          {OP_STEPS.map((st) => {
            const done = st.id < idx
            const cur = st.id === idx
            return (
              <div key={st.code} className={`flex items-center gap-1.5 font-serif-tc text-[12px] ${cur ? 'text-[#F0E9DC]' : done ? 'text-[#7A9C88]' : 'text-[#8E9BA3]/45'}`}>
                <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${cur ? 'bg-[#9B3430]' : done ? 'bg-[#6E9481]' : 'bg-[#36444E]'}`} />
                <span className="truncate">{st.label}</span>
              </div>
            )
          })}
        </div>
      </div>
      {!compact && (
        <div className="flex flex-1 flex-col bg-[#111820]/85 px-3 py-2.5 shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">最近無線電收發</span>
            <button
              className="font-serif-tc text-[11px] text-[#8E9BA3] underline decoration-[#4B616E] underline-offset-4 hover:text-[#F0E9DC]"
              onClick={() => setLogOpen(true)}
            >
              完整紀錄
            </button>
          </div>
          {recent.length === 0 ? (
            <div className="font-serif-tc text-[12px] leading-relaxed text-[#8E9BA3]/70">等待前線回報……</div>
          ) : (
            <div className="space-y-2">
              {recent.map((l, i) => (
                <div
                  key={`${l.id}-${i}`}
                  className={`text-[12px] leading-[1.5] ${i === recent.length - 1 ? 'text-[#EFE9DC]' : 'text-[#8E9BA3]/80'}`}
                >
                  <span className="mr-1.5 font-serif-tc text-[10.5px] tracking-[0.15em] text-[#C8A679]/85">{SPEAKER_ZH[l.speaker]}</span>
                  <span className="line-clamp-2">{l.zh}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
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
    const tot = mode === 'relaxed' ? R.accessible_total_s : R.total_s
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
          <div>「籌碼。車門口。」［車門口丟籌碼］</div>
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
  const bump = (d: number) => patch((g: GS) => ({ clockS: Math.min(g.clockS + d, 210) }))
  return (
    <div className="pointer-events-auto flex items-center gap-1 border border-[#4B616E] bg-[#17222C]/95 px-1.5 py-0.5 text-[10.5px]" data-testid="qa-panel">
      <span className="text-[#D6CEBE]">QA</span>
      <span className="font-mono">{gs.phase}</span>
      <button className="btn !py-0 !text-[10.5px]" onClick={() => bump(30)}>時鐘 +30s</button>
      <button className="btn !py-0 !text-[10.5px]" onClick={() => patch({ clockS: 205 })}>→ 22:03:25</button>
      <button className="btn !py-0 !text-[10.5px]" onClick={() => patch({ clockS: 145 })}>→ 22:02:25</button>
    </div>
  )
}
